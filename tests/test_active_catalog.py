"""Active data must be useful to the evaluator, not merely have populated columns."""
import copy
import json
from pathlib import Path
import sys
import tempfile
import unittest

REPO = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(REPO / 'scripts/pc_builder'))
sys.path.insert(0, str(REPO / 'scripts/data'))
from active_catalog import build, load_active, REQUIRED, MINIMUM, missing_minimum, supported_storage
from assessment import assess
from service import BuilderService

ROOT = REPO / 'data/pc-builder-starter'


class ActiveCatalogTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.service = BuilderService(ROOT)

    def test_every_restored_product_has_useful_checks_and_unknowns_stay_visible(self):
        report = self.service.catalog_assessment
        self.assertGreater(report['checks_tested'], 0)
        self.assertEqual(report['evaluable_count'], len(self.service.catalog))
        self.assertGreater(report['unresolved_core_checks'],0)
        self.assertGreater(report['partial_count'],0)
        self.assertEqual(report['fully_evaluable_count']+report['partial_count'],len(self.service.catalog))
        self.assertEqual(len(self.service.catalog),self.service.catalog_review['main_count'])
        self.assertTrue(all(2020<=p['metadata__release_year']<=2026 for p in self.service.catalog))
        for row in report['parts']:
            with self.subTest(part=row['name']):
                self.assertTrue(row['evaluable'])
                self.assertGreater(row['checks_tested'], 0)
                self.assertTrue(row['evaluated_rules'])

    def test_evaluability_detects_missing_real_inputs(self):
        parts = copy.deepcopy(self.service.catalog)
        changed=next(p for p in parts if p['category'] == 'gpu');changed['length_mm'] = None
        report = assess(parts)
        row=next(p for p in report['parts'] if p['part_id']==changed['part_id'])
        self.assertNotIn('gpu_length',row['evaluated_rules'])
        self.assertTrue(any(c['code']=='gpu_length' and c['status']=='unknown' for c in row['issues']))

    def test_minimum_specs_and_review_labels_are_truthful(self):
        for p in self.service.catalog:
            with self.subTest(part=p['name']):
                self.assertEqual(missing_minimum(p),[])
                if p['review_status']=='manufacturer_fields_reviewed':self.assertTrue(p['compatibility_evidence'])
                else:self.assertEqual(p['review_status'],'source_catalog')
                if p['category'] in ('ssd','hdd'):self.assertTrue(supported_storage(p))

    def test_unreviewed_and_unscored_cpu_is_restored_without_fake_score(self):
        cpu=self.service.index['01c38047-7ff9-4c99-9e81-402b8aa3bb58']
        workload=next(w['workload_id'] for w in self.service.scorer.workloads() if w['kind']=='cpu')
        result=self.service.request('recommend',dict(category='cpu',q='13900T',workload_id=workload))
        row=next(r for r in result['candidates'] if r['part_id']==cpu['part_id'])
        self.assertIsNone(row['performance_score'])
        self.assertEqual(row['score_detail']['source'],'unscored')
        self.assertTrue(any(p['category']=='cpu' and p['review_status']=='source_catalog' for p in self.service.catalog))

    def test_liquid_coolers_and_partially_known_boards_are_restored(self):
        liquid=next(p for p in self.service.catalog if p['category']=='cpu_cooler' and p.get('water_cooled') is True and p.get('height_mm') is None)
        board=next(p for p in self.service.catalog if p['category']=='motherboard' and not p.get('supported_module_formats'))
        case=next(p for p in self.service.catalog if p['category']=='case')
        result=self.service.request('evaluate',dict(selected_ids=[liquid['part_id'],case['part_id']]))
        checks={c['code']:c['status'] for c in result['selection']['checks']}
        self.assertEqual(checks['radiator_fit'],'advisory')
        self.assertNotIn('cooler_height',checks)
        ram=next(p for p in self.service.catalog if p['category']=='ram')
        result=self.service.request('evaluate',dict(selected_ids=[board['part_id'],ram['part_id']]))
        self.assertEqual(next(c['status'] for c in result['selection']['checks'] if c['code']=='ram_module_format'),'unknown')

    def test_removed_products_are_unselectable_and_saved_build_is_salvaged(self):
        kept = next(iter(self.service.index))
        removed = json.loads((ROOT/'12_verified/excluded.json').read_text(encoding='utf-8'))[0]['part_id']
        self.assertNotIn(removed, self.service.index)
        result = self.service.resolve(dict(selected_ids=[kept, removed]))
        self.assertEqual([p['part_id'] for p in result['parts']], [kept])
        self.assertEqual(result['removed_ids'], [removed])
        with self.assertRaises(ValueError):
            self.service.request('evaluate', dict(selected_ids=[removed]))

    def test_missing_reviewed_catalog_never_falls_back_to_archive(self):
        with tempfile.TemporaryDirectory() as folder:
            root=Path(folder)
            for category in REQUIRED:
                path=root/'08_cleaned'/category/'parts.json'
                path.parent.mkdir(parents=True)
                path.write_text('[]',encoding='utf-8')
            with self.assertRaises(FileNotFoundError):
                BuilderService(root)

    def test_published_catalog_is_reproducible_and_preserves_archive(self):
        expected, excluded, summary = build(ROOT)
        actual, published = load_active(ROOT)
        self.assertEqual(expected, actual)
        self.assertEqual(summary['assessment'], published['assessment'])
        self.assertEqual(len(expected) + len(excluded), self.service.archive_count)
        reasons = {p['part_id']: p['reason'] for p in excluded}
        self.assertNotIn('01c38047-7ff9-4c99-9e81-402b8aa3bb58',reasons)
        archive_ids={p['part_id'] for c in REQUIRED for p in json.loads((ROOT/'08_cleaned'/c/'parts.json').read_text(encoding='utf-8'))}
        self.assertEqual({p['part_id'] for p in actual}|set(reasons),archive_ids)
        self.assertEqual(len(actual)+len(reasons),len(archive_ids))

    def test_coverage_is_paginated(self):
        page=self.service.coverage('ram',limit=3,offset=3)
        self.assertEqual(len(page['parts']),3)
        self.assertGreater(page['total_parts'],3)
        self.assertTrue(all(p['category']=='ram' for p in page['parts']))

    def test_all_builder_examples_use_active_ids_and_intended_verdicts(self):
        examples = json.loads((REPO / 'tests/fixtures/builder_examples.json').read_text(encoding='utf-8'))
        for example, code, expected in zip(examples, ['cpu_socket', 'cpu_socket', 'ram_generation'], ['pass', 'fail', 'fail']):
            result = self.service.request('evaluate', dict(selected_ids=[p['part_id'] for p in example['parts']]))
            checks = {c['code']: c['status'] for c in result['selection']['checks']}
            self.assertEqual(checks[code], expected)


if __name__ == '__main__':
    unittest.main()
