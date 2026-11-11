"""Optional field schema, sourced relations and conditional assembly cases."""
import copy
import json
from pathlib import Path
import sys
import tempfile
import unittest

REPO = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(REPO / 'scripts/data'))
sys.path.insert(0, str(REPO / 'scripts/pc_builder'))
from catalog_extensions import EXTRA, apply_evidence, validate
from relation_tables import SCHEMAS, assemble, apply_support, generate, schema
from engine import evaluate, recommend
from service import BuilderService


def evidence(pid, name, field, value):
    return dict(part_id=pid, expected_name=name, field=field, value=value, source_url='https://manufacturer.example/spec',
                checked_at='2026-10-28', note='Synthetic test fixture; not real manufacturer data')


class ExtensionTests(unittest.TestCase):
    def test_ext01_nullable_fields_have_real_contract_and_reject_invalid_values(self):
        for fields in EXTRA.values():
            for name, spec in fields.items():
                validate([] if name == 'compatibility_evidence' else None, spec)
        for name, bad in [('height_mm', 0), ('thickness_mm', True), ('max_power_w', float('nan'))]:
            with self.assertRaises(ValueError):validate(bad, EXTRA['gpu'][name])
        with self.assertRaises(ValueError):validate(3.1, EXTRA['psu']['atx_version'])
        validate('3.1', EXTRA['psu']['atx_version'])

    def test_ext02_ram_rate_never_inferred_and_sodimm_canonical(self):
        ram = dict(part_id='ram', category='ram', name='RAM', source_speed_mhz=6400, speed_mts=None)
        board = dict(part_id='board', category='motherboard', name='Board')
        result = apply_evidence([ram, board], dict(format_version=1, entries=[evidence('board', 'Board', 'supported_module_formats', ['SODIMM'])]))
        self.assertIsNone(result[0]['speed_mts'])
        self.assertEqual(result[1]['supported_module_formats'], ['SO_DIMM'])
        self.assertNotIn('supported_module_formats', board)

    def test_ext03_nested_evidence_identity_and_idempotence(self):
        case = dict(part_id='case', category='case', name='Case')
        mount = dict(mount_id='front', position='front', supported_sizes_mm=[240], max_stack_thickness_mm=55)
        doc = dict(format_version=1, entries=[evidence('case', 'Case', 'radiator_mounts', [mount])])
        first = apply_evidence([case], doc)
        self.assertEqual(apply_evidence(first, doc), first)
        bad = copy.deepcopy(doc); bad['entries'][0]['value'][0]['max_stack_thickness_mm'] = -1
        with self.assertRaises(ValueError):apply_evidence([case], bad)
        bad = copy.deepcopy(doc); bad['entries'][0]['value'] *= 2
        with self.assertRaises(ValueError):apply_evidence([case], bad)

    def test_ext04_selected_radiator_layout_changes_fit(self):
        case = dict(part_id='case', name='Case', category='case', max_gpu_length_mm=350, expansion_slots=7,
                    radiator_mounts=[dict(mount_id='front', position='front', supported_sizes_mm=[240], max_stack_thickness_mm=50)],
                    clearance_rules=[dict(radiator_mount_id='front', max_gpu_length_mm=280)])
        cooler = dict(part_id='cooler', category='cpu_cooler', water_cooled=True, radiator_size_mm=240,
                      radiator_thickness_mm=30, fan_thickness_mm=25)
        gpu = dict(part_id='gpu', category='gpu', length_mm=300, total_slot_width=2)
        options = dict(case_id='case', radiator_mount_id='front')
        checks = {c['code']: c['status'] for c in evaluate([case, cooler, gpu], build_options=options)['checks']}
        self.assertEqual(checks['gpu_length'], 'pass')
        self.assertEqual(checks['gpu_length_with_radiator'], 'fail')
        self.assertEqual(checks['radiator_stack_thickness'], 'fail')
        self.assertEqual(recommend([gpu], [case, cooler], 'gpu', build_options=options), [])
        # A layout for a different case must not apply.
        self.assertNotEqual(evaluate([case, cooler, gpu], build_options=dict(options, case_id='other'))['status'], 'fail')

    def test_ext05_ram_cooler_clearance_and_12v_connector(self):
        case = dict(part_id='case', category='case', max_cpu_cooler_height_mm=160)
        cooler = dict(part_id='cooler', category='cpu_cooler', water_cooled=False, height_mm=150, ram_clearance_mm=35)
        ram = dict(part_id='ram', category='ram', height_mm=45, module_count=2, kit_capacity_gb=32)
        check = next(c for c in evaluate([case, cooler, ram])['checks'] if c['code'] == 'cooler_ram_clearance')
        self.assertEqual(check['status'], 'fail')
        gpu = dict(part_id='gpu', category='gpu', power_connectors__pcie_6_pin=0, power_connectors__pcie_8_pin=0,
                   power_connectors__pcie_12_vhpwr=0, power_connectors__pcie_12_v_2x6=1)
        psu = dict(part_id='psu', category='psu', wattage_w=1000, connectors__pcie_6_plus_2_pin=0, connectors__pcie_12v_2x6=0, connectors__pcie_12vhpwr=0)
        self.assertEqual(next(c['status'] for c in evaluate([gpu, psu])['checks'] if c['code'] == 'gpu_12v_2x6'), 'fail')
        gpu.update(max_power_w=100, power_profile='configured_limit')
        self.assertIn('gpu', evaluate([gpu, psu])['power']['missing_load_part_ids'])


class RelationTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(); self.addCleanup(self.temp.cleanup); self.root = Path(self.temp.name)
        self.catalog = [dict(part_id='cpu', category='cpu', name='CPU', socket='AM5'),
                        dict(part_id='board', category='motherboard', name='Board', socket='AM5', m2_slots=[dict(size='2280', interface='PCIe', key='M')])]
        self.manual = self.root / '05_manual_data/relations'; self.manual.mkdir(parents=True)

    def write(self, name, rows):
        (self.manual / (name + '.json')).write_text(json.dumps(rows), encoding='utf-8')

    def test_rel01_missing_tables_do_not_invent_cpu_support(self):
        tables = assemble(self.root, self.catalog)
        self.assertEqual(tables['cpu_motherboard_support'], [])
        row = tables['motherboard_slots'][0]
        self.assertEqual(row['slot_id'], 'm2_0')
        self.assertIsNone(row['physical_lanes'])
        self.assertEqual(row['verification_status'], 'source_catalog')

    def test_rel02_qvl_minimum_is_not_lexicographically_compared(self):
        row = dict(motherboard_id='board', cpu_id='cpu', supported=True, minimum_bios_version='1000', compatible_bios_versions=['1001'],
                   source_url='https://manufacturer.example/qvl', checked_at='2026-10-28', note='Fixture')
        self.write('cpu_motherboard_support', [row])
        tables = assemble(self.root, self.catalog)
        parts = apply_support(self.catalog, tables['cpu_motherboard_support'])
        for bios, expected in [('1000', 'pass'), ('1001', 'pass'), ('9999', 'advisory')]:
            check = next(c for c in evaluate(parts, {'board': bios})['checks'] if c['code'] == 'cpu_support_bios')
            self.assertEqual(check['status'], expected)
        row['cpu_id'] = 'missing'; self.write('cpu_motherboard_support', [row])
        with self.assertRaises(ValueError):assemble(self.root, self.catalog)

    def test_rel03_slot_disabled_and_double_booking(self):
        board = self.catalog[1]
        board['slot_layout'] = [dict(slot_id='m2_0', kind='M2', supported_sizes=['2280'], size_expression='2280', interfaces=['PCIE']),
                                dict(slot_id='m2_1', kind='M2', supported_sizes=['2280'], size_expression='2280', interfaces=['PCIE'])]
        board['slot_resource_rules'] = [dict(rule_id='r1', occupied_slot_ids=['m2_0'], affected_slot_id='m2_1', effect='disabled', available_lanes=None)]
        drives = [dict(part_id=str(i), category='ssd', form_factor='M.2-2280', interface_family='PCIE') for i in range(2)]
        options = dict(motherboard_id='board', slot_assignments={'0': 'm2_0', '1': 'm2_1'})
        self.assertEqual(next(c['status'] for c in evaluate([board] + drives, build_options=options)['checks'] if c['code'] == 'slot_shared_resource'), 'fail')
        options['slot_assignments']['1'] = 'm2_0'
        self.assertEqual(next(c['status'] for c in evaluate([board] + drives, build_options=options)['checks'] if c['code'] == 'slot_double_booking'), 'fail')

    def test_rel04_empty_tables_export_schema_json_csv(self):
        for part in self.catalog:
            path = self.root / '08_cleaned' / part['category'] / 'parts.json'; path.parent.mkdir(parents=True)
            path.write_text(json.dumps([part]), encoding='utf-8')
        tables = generate(self.root)
        for name in SCHEMAS:
            path = self.root / '11_relations' / name
            self.assertTrue((path / 'rows.csv').exists())
            self.assertEqual(json.loads((path / 'rows.json').read_text(encoding='utf-8')), tables[name])
            self.assertEqual(json.loads((path / 'schema.json').read_text(encoding='utf-8')), schema(SCHEMAS[name]))

    def test_rel05_generic_benchmark_rejects_mixed_context(self):
        row = dict(benchmark_id='b1', hardware_id='cpu:model', workload_id='custom', category='cpu', score=50, unit='milliseconds', higher_is_better=False,
                   measurement_context=dict(test='latency', version='1'), n_measurements=5, part_ids=['cpu'],
                   source_url='https://manufacturer.example/benchmark', checked_at='2026-10-28', note='Fixture')
        self.write('benchmark_results', [row])
        self.assertEqual(assemble(self.root, self.catalog)['benchmark_results'][0]['unit'], 'milliseconds')
        other = dict(row, hardware_id='cpu:other', benchmark_id='b2', unit='FPS')
        self.write('benchmark_results', [row, other])
        with self.assertRaises(ValueError):assemble(self.root, self.catalog)
        other['unit'] = row['unit']; self.write('benchmark_results', [row, other])
        with self.assertRaisesRegex(ValueError, 'Ambiguous benchmark mapping'):assemble(self.root, self.catalog)

    def test_rel06_api_can_rank_storage_with_verified_lower_is_better_score(self):
        # Build all nine category files as the API expects, without any real claims.
        from engine import CATEGORIES
        drives = [dict(part_id='fast', category='ssd', name='Fast', form_factor='M.2-2280', interface_family='PCIE'),
                  dict(part_id='slow', category='ssd', name='Slow', form_factor='M.2-2280', interface_family='PCIE')]
        for category in CATEGORIES:
            path = self.root / '08_cleaned' / category / 'parts.json'; path.parent.mkdir(parents=True)
            path.write_text(json.dumps([p for p in self.catalog + drives if p['category'] == category]), encoding='utf-8')
        path = self.root / '10_ml/join_manifest.json'; path.parent.mkdir(); path.write_text('[]', encoding='utf-8')
        rows = [dict(benchmark_id=pid, hardware_id='ssd:' + pid, workload_id='latency', category='ssd', score=score,
                     unit='milliseconds', higher_is_better=False, measurement_context=dict(test='latency', version='1'),
                     n_measurements=5, part_ids=[pid], source_url='https://manufacturer.example/benchmark', checked_at='2026-10-28', note='Fixture')
                for pid, score in [('slow', 20), ('fast', 4)]]
        self.write('benchmark_results', rows)
        service = BuilderService(self.root, catalog_policy='archive')
        result = service.request('recommend', dict(category='ssd', workload_id='latency'))
        self.assertEqual([r['part_id'] for r in result['candidates']], ['fast', 'slow'])
        self.assertEqual([r['performance_score'] for r in result['candidates']], [4, 20])
        self.assertFalse(result['ranking_context']['higher_is_better'])


if __name__ == '__main__':unittest.main()
