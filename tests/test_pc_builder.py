"""PC configurator cases: constraints, cumulative selection and honest ranking."""
import copy
import itertools
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts/pc_builder'))
from engine import evaluate, recommend


def part(category, **fields):
    return dict(category=category, part_id=category, name=category, **fields)


class PCBuilderTests(unittest.TestCase):
    def test_structured_comparison_exposes_actual_limit_without_changing_verdict(self):
        result = evaluate([dict(part_id='psu', category='psu', length_mm=200, form_factor='ATX'),
                           dict(part_id='case', category='case', max_psu_length_mm=175, supported_power_supply_form_factors=['ATX'])])
        check = next(c for c in result['checks'] if c['code'] == 'psu_length')
        self.assertEqual(check['status'], 'fail')
        self.assertEqual(check['comparison'], dict(required=200, available=175))
        result = evaluate([dict(part_id='cooler', category='cpu_cooler', cpu_sockets=['LGA1200']),
                           dict(part_id='cpu', category='cpu', socket='AM5')])
        check = next(c for c in result['checks'] if c['code'] == 'cooler_socket')
        self.assertEqual(check['observed_values'], [['LGA1200'], 'AM5'])
        self.assertEqual(check['status'], 'fail')
    def setUp(self):
        self.cpu = part('cpu', socket='AM5', max_memory_gb=128, tdp_w=120,
                        specifications__memory__types=['DDR5'])
        self.board = part('motherboard', socket='AM5', ram_type='DDR5', memory_slot_count=2,
                          max_memory_gb=64, form_factor='MICRO_ATX', supported_module_formats=['DIMM'],
                          pcie_slots=[dict(lanes=16, quantity=1)],
                          power_connectors__main_power='24-pin', power_connectors__cpu_power=['8-pin'])
        self.ram = part('ram', ram_type='DDR5', module_count=2, kit_capacity_gb=32, module_format='DIMM')
        self.case = part('case', supported_motherboard_form_factors=['MICRO_ATX'],
                         supported_power_supply_form_factors=['ATX'], max_gpu_length_mm=300,
                         expansion_slots=4, max_psu_length_mm=160, max_cpu_cooler_height_mm=160,
                         internal_3_5_bays=1)
        self.gpu = part('gpu', interface='PCIe x16', length_mm=280, total_slot_width=3, tdp_w=300,
                        power_connectors__pcie_6_pin=0, power_connectors__pcie_8_pin=2,
                        power_connectors__pcie_12_vhpwr=0, power_connectors__pcie_12_v_2x6=0)
        self.psu = part('psu', wattage_w=750, form_factor='ATX', length_mm=150,
                        connectors__atx_24_pin=1, connectors__eps_8_pin=1,
                        connectors__pcie_6_plus_2_pin=2, connectors__sata=3)
        self.cooler = part('cpu_cooler', cpu_sockets=['AM5'], water_cooled=False, height_mm=155)

    def check(self, code, parts):
        return next(c['status'] for c in evaluate(parts)['checks'] if c['code'] == code)

    def test_pc01_socket_mismatch_and_bios_unknown(self):
        self.assertEqual(self.check('cpu_support_bios', [self.cpu, self.board]), 'advisory')
        self.board['socket'] = 'LGA1700'
        self.assertEqual(evaluate([self.cpu, self.board])['status'], 'fail')

    def test_pc02_ram_generation_slots_and_capacity(self):
        for field, value, code in [('ram_type', 'DDR4', 'ram_generation'),
                                    ('module_count', 4, 'ram_slot_count'),
                                    ('kit_capacity_gb', 96, 'board_memory_capacity')]:
            ram = dict(self.ram, **{field: value})
            self.assertEqual(self.check(code, [ram, self.board]), 'fail')

    def test_pc03_case_rejects_large_board_gpu_and_psu(self):
        for item, field, value, code in [(self.board, 'form_factor', 'ATX', 'board_case_form'),
                                          (self.gpu, 'length_mm', 301, 'gpu_length'),
                                          (self.gpu, 'total_slot_width', 5, 'gpu_slots'),
                                          (self.psu, 'length_mm', 161, 'psu_length')]:
            self.assertEqual(self.check(code, [dict(item, **{field: value}), self.case]), 'fail')

    def test_pc04_cooler_mount_height_and_liquid_unknown(self):
        self.assertEqual(self.check('cooler_socket', [self.cpu, self.cooler]), 'pass')
        self.cooler['height_mm'] = 161
        self.assertEqual(self.check('cooler_height', [self.case, self.cooler]), 'fail')
        self.cooler['water_cooled'] = True
        self.assertEqual(self.check('radiator_fit', [self.case, self.cooler]), 'advisory')
        # A missing liquid flag keeps the height limit instead of skipping it.
        self.cooler['water_cooled'] = None
        self.assertEqual(self.check('cooler_height', [self.case, self.cooler]), 'fail')

    def test_pc05_psu_tdp_is_not_maximum_and_connectors_count(self):
        self.assertEqual(self.check('psu_power_budget', [self.cpu, self.gpu, self.psu]), 'unknown')
        self.psu['connectors__pcie_6_plus_2_pin'] = 1
        self.assertEqual(self.check('gpu_6_8_pin', [self.gpu, self.psu]), 'fail')
        self.psu['wattage_w'] = 400
        self.assertEqual(evaluate([self.cpu, self.gpu, self.psu])['status'], 'fail')

    def test_pc06_full_build_power_with_verified_loads_headroom(self):
        parts = [self.cpu, self.board, self.ram, self.gpu, self.case, self.cooler, self.psu]
        for p in parts:
            p['max_power_w'] = 100 if p['category'] in ('cpu', 'gpu') else 25
        self.psu['wattage_w'] = 375  # (200 + 4*25) * 1.25
        self.assertEqual(self.check('psu_power_budget', parts), 'pass')
        self.psu['wattage_w'] = 374
        self.assertEqual(self.check('psu_power_budget', parts), 'fail')

    def test_pc07_sata_resources_aggregate(self):
        self.board.update(storage_devices__sata_3_gb_s=0, storage_devices__sata_6_gb_s=1)
        drives = [dict(part('hdd', interface_family='SATA', form_factor='3.5"'), part_id=str(i)) for i in range(2)]
        for code, owner in [('sata_ports', self.board), ('drive_bays_3.5', self.case)]:
            self.assertEqual(self.check(code, drives + [owner]), 'fail')

    def test_pc08_missing_measurement_never_passes(self):
        for value in (None, float('nan'), -1):
            self.gpu['length_mm'] = value
            self.assertEqual(self.check('gpu_length', [self.gpu, self.case]), 'unknown')

    def test_pc09_selection_order_invariant(self):
        expected = evaluate([self.cpu, self.board, self.ram])
        for rows in itertools.permutations([self.cpu, self.board, self.ram]):
            self.assertEqual(evaluate(rows), expected)

    def test_pc10_candidates_check_whole_build_and_replace(self):
        bad = dict(self.gpu, part_id='fast-too-long', length_mm=350)
        good = dict(self.gpu, part_id='fits')
        original = copy.deepcopy([self.case, self.psu, self.gpu])
        rows = recommend([bad, good], original, 'gpu', {'fast-too-long': 999, 'fits': 100})
        self.assertEqual([r['part_id'] for r in rows], ['fits'])
        self.assertEqual(original, [self.case, self.psu, self.gpu])

    def test_pc11_sort_scores_unknown_separate_strict_and_null(self):
        candidates = [dict(self.gpu, part_id=str(i)) for i in range(3)]
        rows = recommend(candidates, [self.case], 'gpu', {'0': 20, '1': 30})
        self.assertEqual([r['part_id'] for r in rows], ['1', '0', '2'])
        self.assertIsNone(rows[-1]['performance_score'])
        # Advisory reminders (gpu_clearance) alone do not block a strict pass.
        self.assertEqual(len(recommend(candidates, [self.case], 'gpu', include_unknown=False)), 3)
        self.case['max_gpu_length_mm'] = None
        self.assertEqual(recommend(candidates, [self.case], 'gpu', include_unknown=False), [])

    def test_pc12_input_validation_and_empty_selection(self):
        self.assertEqual(evaluate([])['status'], 'unknown')
        for rows in ([self.cpu, self.cpu], [self.cpu, dict(self.cpu, part_id='other')], [part('unknown')]):
            with self.assertRaises(ValueError):
                evaluate(rows)

    def test_pc13_mixed_kits_and_back_connector_unknown(self):
        self.assertEqual(self.check('mixed_memory_kits', [self.ram, dict(self.ram, part_id='second')]), 'advisory')
        self.board['back_connect_connectors'] = True
        self.assertEqual(self.check('rear_connectors', [self.board, self.case]), 'unknown')

    def test_pc14_m2_count_and_interface_pending(self):
        self.board['m2_slots'] = []
        ssd = part('ssd', form_factor='M.2-2280', interface_family='PCIE')
        self.assertEqual(self.check('m2_slot_count', [self.board, ssd]), 'fail')
        self.board['m2_slots'] = [dict(size='2280', interface='PCIe 4.0 x4')]
        self.assertEqual(self.check('m2_interface_size', [self.board, ssd]), 'pass')
        self.assertEqual(self.check('m2_key_shared_resources', [self.board, ssd]), 'advisory')


    def test_pc15_cpu_qvl_evidence_and_bios_both_required(self):
        self.board['verified_cpu_support'] = {'cpu': dict(supported=True)}
        self.assertEqual(self.check('cpu_support_bios', [self.cpu, self.board]), 'advisory')
        self.board['verified_cpu_support']['cpu']['bios_verified'] = True
        self.assertEqual(self.check('cpu_support_bios', [self.cpu, self.board]), 'pass')
        self.board['verified_cpu_support']['cpu']['supported'] = False
        self.assertEqual(self.check('cpu_support_bios', [self.cpu, self.board]), 'fail')

    def test_pc16_start_from_psu_and_electrical_lanes_not_physical_size(self):
        self.psu['connectors__pcie_6_plus_2_pin'] = 1
        self.assertEqual(recommend([self.gpu], [self.psu], 'gpu'), [])
        self.board['pcie_slots'] = [dict(lanes=4, quantity=1)]
        self.assertEqual(self.check('gpu_pcie_slot', [self.board, self.gpu]), 'unknown')

    def test_pc17_m2_assignment_not_greedy_and_interface_mismatch(self):
        pcie = part('ssd', form_factor='M.2-2280', interface_family='PCIE')
        sata = dict(pcie, part_id='sata', interface_family='SATA')
        self.board['m2_slots'] = [dict(size='2280', interface='PCIe / SATA'), dict(size='2280', interface='PCIe')]
        self.assertEqual(self.check('m2_interface_size', [self.board, pcie, sata]), 'pass')
        self.board['m2_slots'][0]['interface'] = 'PCIe'
        self.assertEqual(self.check('m2_interface_size', [self.board, pcie, sata]), 'fail')

    def test_pc18_partial_known_power_and_bios_versions(self):
        self.cpu['max_power_w'] = 800
        self.assertEqual(self.check('psu_verified_load_exceeds_rating', [self.cpu, self.psu]), 'fail')
        self.board['verified_cpu_support'] = {'cpu': dict(supported=True, compatible_bios_versions=['2001', '3001'])}
        result = evaluate([self.cpu, self.board], {'motherboard': '3001'})
        self.assertEqual(next(c['status'] for c in result['checks'] if c['code'] == 'cpu_support_bios'), 'pass')
        result = evaluate([self.cpu, self.board], {'motherboard': '9999'})
        self.assertEqual(next(c['status'] for c in result['checks'] if c['code'] == 'cpu_support_bios'), 'advisory')

    def test_pc19_replace_one_storage_and_display_path(self):
        old = part('hdd', interface_family='SATA', form_factor='3.5"')
        new = dict(old, part_id='new')
        self.assertEqual(recommend([new], [old, self.case], 'hdd'), [])
        self.assertEqual(len(recommend([new], [old, self.case], 'hdd', replace_part_id='hdd')), 1)
        self.cpu['has_integrated_graphics'] = True
        self.board['has_display_output'] = True
        self.assertEqual(self.check('display_path', [self.cpu, self.board]), 'pass')

    def test_pc20_additional_eps_is_not_automatically_required(self):
        self.board['power_connectors__cpu_power'] = ['8-pin', '8-pin']
        self.assertEqual(self.check('cpu_power_connectors', [self.board, self.psu]), 'unknown')
        self.board['required_cpu_power_connectors'] = 2
        self.assertEqual(self.check('cpu_power_connectors', [self.board, self.psu]), 'fail')
        self.board['required_cpu_power_connectors'] = 1
        self.assertEqual(self.check('cpu_power_connectors', [self.board, self.psu]), 'pass')

    def test_pc20c_zero_demand_rules_are_not_emitted(self):
        codes = lambda parts: {c['code'] for c in evaluate(parts)['checks']}
        m2_sata = part('ssd', form_factor='M.2-2280', interface_family='SATA')
        self.psu['connectors__sata'] = None
        self.assertNotIn('sata_ports', codes([self.board, m2_sata]))
        self.assertNotIn('sata_power', codes([self.psu, m2_sata]))
        self.assertIn('sata_shared_resources', codes([self.board, m2_sata]))
        self.gpu.update(power_connectors__pcie_8_pin=0, power_connectors__pcie_12_v_2x6=1)
        self.psu['connectors__pcie_6_plus_2_pin'] = None
        self.assertNotIn('gpu_6_8_pin', codes([self.gpu, self.psu]))

    def test_pc20d_2_5_drives_may_use_spare_3_5_bays(self):
        self.case.update(internal_2_5_bays=1, internal_3_5_bays=1)
        ssds = [dict(part('ssd', form_factor='2.5"', interface_family='SATA'), part_id='s%d' % i) for i in range(3)]
        self.assertEqual(self.check('drive_bays_2.5', [self.case] + ssds[:1]), 'pass')
        self.assertEqual(self.check('drive_bays_2.5', [self.case] + ssds[:2]), 'unknown')
        self.assertEqual(self.check('drive_bays_2.5', [self.case] + ssds), 'fail')
        hdd = part('hdd', form_factor='3.5"', interface_family='SATA')
        self.assertEqual(self.check('drive_bays_2.5', [self.case, hdd] + ssds[:2]), 'fail')

    def test_pc20e_cooler_board_socket_only_when_not_implied_by_cpu(self):
        codes = lambda parts: [c['code'] for c in evaluate(parts)['checks']]
        self.assertIn('cooler_board_socket', codes([self.cooler, self.board]))
        self.assertNotIn('cooler_board_socket', codes([self.cooler, self.board, self.cpu]))
        self.cpu['socket'] = 'LGA1700'
        self.assertIn('cooler_board_socket', codes([self.cooler, self.board, self.cpu]))

    def test_pc20f_power_policy_estimate_clears_but_never_fails(self):
        self.cpu.update(name='AMD Ryzen 7 7800X3D', tdp_w=120)  # PPT 162W
        self.gpu['tdp_w'] = 200
        build = [self.cpu, self.board, self.ram, self.case, self.cooler, self.gpu, self.psu]
        check = next(c for c in evaluate(build)['checks'] if c['code'] == 'psu_power_budget')
        # 162 + 200 + (75 + 10 RAM) = 447W; x1.25 = 559W <= 750W
        self.assertEqual((check['status'], check['basis'], check['estimate']['required_w']), ('pass', 'estimate', 559))
        self.psu['wattage_w'] = 550
        check = next(c for c in evaluate(build)['checks'] if c['code'] == 'psu_power_budget')
        self.assertEqual(check['status'], 'unknown')
        self.gpu['tdp_w'] = 0  # missing GPU power is not an estimate input
        self.psu['wattage_w'] = 1500
        self.assertNotIn('basis', next(c for c in evaluate(build)['checks'] if c['code'] == 'psu_power_budget'))
        self.cpu.update(name='Intel Core i9 14900K', socket='LGA1700', tdp_w=125)
        from engine import cpu_power_limit
        self.assertEqual(cpu_power_limit(self.cpu), (253, 'intel_max_turbo_power_group_max'))
        self.cpu['tdp_w'] = 95  # unknown Intel group: no guess
        self.assertEqual(cpu_power_limit(self.cpu), (None, None))

    def test_pc20g_psu_wattage_filter_hides_underpowered_psu(self):
        self.cpu.update(name='AMD Ryzen 7 7800X3D', tdp_w=120)  # PPT 162W
        self.gpu['tdp_w'] = 300
        # 162 + 300 + 75 = 537W; x1.25 = 672W
        self.assertEqual(self.check('psu_recommended_wattage', [self.cpu, self.gpu, self.psu]), 'pass')
        small = dict(self.psu, part_id='small', wattage_w=550)
        rows = recommend([self.psu, small], [self.cpu, self.gpu], 'psu')
        self.assertEqual([r['part_id'] for r in rows], ['psu'])
        # Without a usable CPU power figure the filter is skipped, not guessed.
        self.cpu['tdp_w'] = None
        self.assertNotIn('psu_recommended_wattage', [c['code'] for c in evaluate([self.cpu, self.gpu, small])['checks']])

    def test_pc20h_ram_clearance_without_data_is_advisory(self):
        self.ram['height_mm'] = 44
        self.assertEqual(self.check('cooler_ram_clearance', [self.cooler, self.ram]), 'advisory')
        self.cooler['ram_clearance_mm'] = 40
        self.assertEqual(self.check('cooler_ram_clearance', [self.cooler, self.ram]), 'fail')
        self.cooler['ram_clearance_unlimited'] = True
        self.assertEqual(self.check('cooler_ram_clearance', [self.cooler, self.ram]), 'pass')

    def test_pc20b_eps_8_plus_4_and_zero_leads(self):
        self.board['power_connectors__cpu_power'] = ['8-pin', '4-pin']
        self.assertEqual(self.check('cpu_power_connectors', [self.board, self.psu]), 'unknown')
        self.psu['connectors__eps_8_pin'] = 2
        self.assertEqual(self.check('cpu_power_connectors', [self.board, self.psu]), 'pass')
        # No EPS lead at all is a definite conflict even when extra sockets are optional.
        self.psu['connectors__eps_8_pin'] = 0
        self.assertEqual(self.check('cpu_power_connectors', [self.board, self.psu]), 'fail')
        self.board['power_connectors__cpu_power'] = ['8-pin', '8-pin']
        self.assertEqual(self.check('cpu_power_connectors', [self.board, self.psu]), 'fail')


if __name__ == '__main__':
    unittest.main()
