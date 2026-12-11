"""Customer workflows and boundary oracles, using synthetic reference components."""
import copy
import json
import math
from pathlib import Path
import random
import sys
import tempfile
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts/pc_builder'))
from engine import CATEGORIES, evaluate, recommend
from service import BuilderService
from storage import match_m2
from builder_fixture import catalog, write_root, PRICES


class GoalWorkflows(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.temp = tempfile.TemporaryDirectory(); cls.root = Path(cls.temp.name)
        cls.rows = write_root(cls.root); cls.service = BuilderService(cls.root, catalog_policy='archive')

    @classmethod
    def tearDownClass(cls):cls.temp.cleanup()

    def observe(self, request, actual, expected):
        self.observation = dict(data='synthetic fixture', request=request, expected=expected,
            actual=dict(selection_status=actual['selection']['status'], budget=actual['budget'],
                        selected_checks={r['code']: r['status'] for r in actual['selection']['checks']},
                        candidates=[dict(part_id=r['part_id'], status=r['status'], score=r['performance_score'], source=r['score_detail']['source'])
                                    for r in actual.get('candidates', [])]))

    def test_goal01_build_step_by_step_recomputes_all_components(self):
        """เพิ่มครบ 9 หมวด: ทุกกฎที่ตัดสินได้ผ่าน → pass; ข้อที่ต้องตรวจตอนประกอบเป็น advisory ไม่นับในสถานะรวม"""
        selected = []
        for category in ('case', 'motherboard', 'cpu', 'ram', 'gpu', 'psu', 'cpu_cooler', 'ssd', 'hdd'):
            request = dict(category=category, selected_ids=selected, installed_bios={'motherboard': '1001'} if 'motherboard' in selected else {})
            response = self.service.request('recommend', request)
            self.assertEqual([r['part_id'] for r in response['candidates']], [category])
            selected.append(category)
        request = dict(selected_ids=selected, installed_bios={'motherboard': '1001'}, budget_thb=30000)
        response = self.service.request('evaluate', request)
        self.observe(request, response, dict(known_power_w=389, psu_power_status='pass', budget_total_thb=26000, overall_status='pass'))
        self.assertEqual(response['selection']['power']['known_max_load_w'], 389)
        self.assertEqual(response['selection']['missing_categories'], [])
        self.assertEqual(response['budget']['known_total_thb'], 26000)
        checks = {r['code']: r['status'] for r in response['selection']['checks']}
        self.assertEqual(checks['psu_power_budget'], 'pass')
        self.assertEqual(checks['cpu_support_bios'], 'pass')
        self.assertEqual(response['selection']['status'], 'pass')
        self.assertNotIn('unknown', checks.values())
        self.assertIn('advisory', checks.values())

    def test_goal02_fastest_incompatible_gpu_is_never_recommended(self):
        """GPU คะแนน 999 แต่ยาวเกินเคสต้องหายจากผลลัพธ์; ตัวที่ใส่ได้เรียง 240 > 200"""
        with tempfile.TemporaryDirectory() as temp:
            rows = catalog(); base = next(r for r in rows if r['category'] == 'gpu')
            rows += [dict(base, part_id='fast', name='Fast'), dict(base, part_id='too-long', name='Too long', length_mm=350)]
            root = Path(temp); write_root(root, rows, gpu_scores={'gpu': 200, 'fast': 240, 'too-long': 999})
            service = BuilderService(root, catalog_policy='archive')
            request = dict(category='gpu', selected_ids=['case', 'psu'], workload_id='fixture-render')
            response = service.request('recommend', request)
            self.observe(request, response, dict(candidate_ids=['fast', 'gpu'], excluded='too-long'))
            self.assertEqual([r['part_id'] for r in response['candidates']], ['fast', 'gpu'])
            self.assertEqual([r['performance_score'] for r in response['candidates']], [240, 200])

    def test_goal03_replacement_does_not_double_charge_budget(self):
        """เปลี่ยน GPU ราคา 7,000 เป็น 9,000: รวม 28,000 และเหลือ 2,000 ไม่คิด GPU เก่าซ้ำ"""
        with tempfile.TemporaryDirectory() as temp:
            rows = catalog(); base = next(r for r in rows if r['category'] == 'gpu')
            rows.append(dict(base, part_id='fast', name='Fast'))
            root = Path(temp); write_root(root, rows, gpu_scores={'gpu': 200, 'fast': 240})
            service = BuilderService(root, catalog_policy='archive')
            request = dict(category='gpu', selected_ids=list(PRICES), budget_thb=30000, workload_id='fixture-render')
            response = service.request('recommend', request)
            self.observe(request, response, dict(fast_total_thb=28000, remaining_thb=2000))
            fast = next(r for r in response['candidates'] if r['part_id'] == 'fast')
            self.assertEqual(fast['budget']['known_total_thb'], 28000)
            self.assertEqual(fast['budget']['remaining_from_known_prices_thb'], 2000)
            self.assertEqual(self.service.request('evaluate', dict(selected_ids=list(PRICES)))['budget']['known_total_thb'], 26000)

    def test_goal04_strict_filter_does_not_certify_unknown_full_build(self):
        """strict ซ่อนตัวที่ยังมี unknown; advisory ไม่นับ จึงเหลือ GPU ที่กฎตัดสินได้ผ่านครบ; pass ของชุดย่อยยังรายงานหมวดที่ขาด"""
        request = dict(category='gpu', selected_ids=[p for p in PRICES if p != 'gpu'], include_unknown=False)
        response = self.service.request('recommend', request)
        self.observe(request, response, dict(candidate_ids=['gpu'], reason='decidable rules pass; clearances/thermal/shared resources are advisories'))
        self.assertEqual([r['part_id'] for r in response['candidates']], ['gpu'])
        self.assertEqual(response['candidates'][0]['status'], 'pass')
        partial = self.service.request('evaluate', dict(selected_ids=['motherboard', 'case']))
        self.assertEqual(partial['selection']['status'], 'pass')
        self.assertIn('cpu', partial['selection']['missing_categories'])

    def test_goal05_order_and_input_immutability(self):
        """เปลี่ยนลำดับการเลือก 30 แบบได้ผลเดิมและไม่แก้สเปก/รายการเดิม"""
        source = copy.deepcopy(self.service.catalog)
        expected = evaluate(self.service.catalog, {'motherboard': '1001'})
        rng = random.Random(2026)
        for _ in range(30):
            rows = self.service.catalog[:]; rng.shuffle(rows)
            self.assertEqual(evaluate(rows, {'motherboard': '1001'}), expected)
        self.assertEqual(source, self.service.catalog)


def start_case(start, target):
    def test(self):
        request = dict(category=target, selected_ids=[start])
        response = self.service.request('recommend', request)
        self.observe(request, response, dict(candidate_ids=[target], no_conflict=True))
        self.assertEqual([r['part_id'] for r in response['candidates']], [target])
        self.assertNotEqual(response['candidates'][0]['status'], 'fail')
    test.__doc__ = f'เริ่มจาก {start} แล้วเลือก {target}: ต้องคืนชิ้นที่ผ่านกฎที่ตรวจได้'
    return test


for _start in sorted(CATEGORIES):
    for _target in sorted(CATEGORIES - {_start}):
        setattr(GoalWorkflows, f'test_start_{_start}_to_{_target}', start_case(_start, _target))


class BoundaryAndRegressionTests(unittest.TestCase):
    def setUp(self):self.parts = {p['category']: p for p in catalog()}

    def status(self, code, rows):
        return next(c['status'] for c in evaluate(rows)['checks'] if c['code'] == code)

    def test_regression01_ram_clearance_checked_before_case_selected(self):
        """เลือก RAM สูง 45 mm กับ cooler รองรับ 40 mm ต้องตัดออกได้แม้ยังไม่เลือกเคส"""
        self.parts['ram']['height_mm'] = 45
        rows = recommend([self.parts['cpu_cooler']], [self.parts['ram']], 'cpu_cooler')
        self.assertEqual(rows, [])

    def test_regression02_board_filters_cooler_without_cpu(self):
        """เลือกบอร์ด AM5 ก่อน: cooler ที่รองรับเฉพาะ LGA1700 ต้องไม่ปรากฏ"""
        self.parts['cpu_cooler']['cpu_sockets'] = ['LGA1700']
        self.assertEqual(recommend([self.parts['cpu_cooler']], [self.parts['motherboard']], 'cpu_cooler'), [])

    def test_power_exact_headroom_boundary_and_missing_load(self):
        """โหลด 389W เผื่อ 25% ต้องการ 487W; 486W fail และข้อมูลขาดต้อง unknown"""
        rows = list(self.parts.values())
        self.parts['psu']['wattage_w'] = 487
        self.assertEqual(self.status('psu_power_budget', rows), 'pass')
        self.parts['psu']['wattage_w'] = 486
        self.assertEqual(self.status('psu_power_budget', rows), 'fail')
        self.parts['ram']['max_power_w'] = None
        self.assertEqual(self.status('psu_power_budget', rows), 'unknown')

    def test_power_profile_not_assumed_active(self):
        """configured_limit/measured_peak ไม่ถือเป็นกำลังไฟโรงงานที่ยืนยันแล้ว"""
        for profile in ('configured_limit', 'measured_peak'):
            self.parts['cpu']['power_profile'] = profile
            result = evaluate(list(self.parts.values()))
            self.assertIn('cpu', result['power']['missing_load_part_ids'])
            self.assertEqual(next(c['status'] for c in result['checks'] if c['code'] == 'psu_power_budget'), 'unknown')

    def test_missing_power_connector_counts_not_treated_as_zero(self):
        for field in ('power_connectors__pcie_6_pin', 'power_connectors__pcie_8_pin', 'power_connectors__pcie_12_vhpwr', 'power_connectors__pcie_12_v_2x6'):
            gpu = dict(self.parts['gpu'], **{field: None})
            self.assertEqual(self.status('gpu_power_connectors', [gpu, self.parts['psu']]), 'unknown')

    def test_cpu_memory_capacity_aggregate_and_module_format(self):
        self.parts['motherboard']['max_memory_gb'] = 256
        self.parts['ram']['kit_capacity_gb'] = 192
        self.assertEqual(self.status('cpu_memory_capacity', [self.parts['cpu'], self.parts['ram']]), 'fail')
        self.parts['ram']['module_format'] = 'SO_DIMM'
        self.assertEqual(self.status('ram_module_format', [self.parts['motherboard'], self.parts['ram']]), 'fail')

    def test_display_path_and_required_gpu_are_not_fabricated(self):
        rows = [self.parts['cpu'], self.parts['motherboard']]
        self.assertEqual(self.status('display_path', rows), 'pass')
        self.parts['cpu']['has_integrated_graphics'] = False
        self.assertEqual(self.status('display_path', rows), 'unknown')

    def test_m2_assignment_against_independent_bruteforce_oracle(self):
        """ตรวจ 216 แบบของ SSD 3 ลูก/ช่อง 3 ช่อง เทียบการไล่ permutation อย่างอิสระ"""
        import itertools
        slot_types = ('PCIe', 'SATA', 'PCIe / SATA')
        for families in itertools.product(('PCIE', 'SATA'), repeat=3):
            drives = [dict(part_id=str(i), form_factor='M.2-2280', interface_family=f) for i, f in enumerate(families)]
            for interfaces in itertools.product(slot_types, repeat=3):
                expected = any(all(families[i] in interfaces[j].upper() for i, j in enumerate(perm)) for perm in itertools.permutations(range(3)))
                slots = [dict(size='2280', interface=value) for value in interfaces]
                self.assertEqual(match_m2(drives, slots)['status'], 'pass' if expected else 'fail', (families, interfaces))


BOUNDARIES = [
    ('gpu_length', 'gpu', 'length_mm', 'case', 300),
    ('gpu_slots', 'gpu', 'total_slot_width', 'case', 4),
    ('psu_length', 'psu', 'length_mm', 'case', 160),
    ('cooler_height', 'cpu_cooler', 'height_mm', 'case', 160),
    ('ram_slot_count', 'ram', 'module_count', 'motherboard', 4),
    ('board_memory_capacity', 'ram', 'kit_capacity_gb', 'motherboard', 128),
]


def boundary_case(code, category, field, owner, threshold, delta):
    def test(self):
        self.parts[category][field] = threshold + delta
        self.assertEqual(self.status(code, [self.parts[category], self.parts[owner]]), 'pass' if delta <= 0 else 'fail')
    test.__doc__ = f'{code}: ค่า {threshold + delta} เทียบขีดจำกัด {threshold} ต้อง {"pass" if delta <= 0 else "fail"}'
    return test


for _code, _cat, _field, _owner, _threshold in BOUNDARIES:
    for _delta, _label in [(-1, 'below'), (0, 'equal'), (1, 'above')]:
        setattr(BoundaryAndRegressionTests, f'test_boundary_{_code}_{_label}', boundary_case(_code, _cat, _field, _owner, _threshold, _delta))


if __name__ == '__main__':unittest.main()
