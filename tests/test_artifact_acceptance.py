"""Acceptance checks over every current row, relation and model input artifact."""
import contextlib
import csv
import hashlib
import io
import json
import math
from pathlib import Path
import shutil
import sys
import tempfile
import unittest

REPO = Path(__file__).resolve().parents[1]; ROOT = REPO / 'data/pc-builder-starter'
sys.path.insert(0, str(REPO / 'scripts/data'))
sys.path.insert(0, str(REPO / 'scripts/pc_builder'))
from catalog_extensions import EXTRA, validate
from relation_tables import SCHEMAS, generate
from engine import recommend
from service import BuilderService


def load(path):return json.loads(path.read_text(encoding='utf-8'))


class RealArtifactAcceptance(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.datasets = {p.parent.name: load(p) for p in (ROOT / '08_cleaned').glob('*/parts.json')}
        cls.index = {r['part_id']: r for rows in cls.datasets.values() for r in rows}
        cls.tables = {name: load(ROOT / '11_relations' / name / 'rows.json') for name in SCHEMAS}

    def test_art01_all_optional_fields_and_nested_values_match_declared_schema(self):
        """ตรวจ optional fields ทุกแถวทั้ง 20,961 รายการ รวม nested array และหน่วยที่ยังไม่ทราบ"""
        for category, rows in self.datasets.items():
            properties = load(ROOT / '08_cleaned' / category / 'schema.json')['properties']
            for field, contract in EXTRA[category].items():
                self.assertEqual(properties[field], contract)
                for row in rows:
                    self.assertIn(field, row)
                    validate(row[field], contract, row['part_id'] + '.' + field)
                    if row[field] is not None and field != 'compatibility_evidence':
                        self.assertTrue(any(e['field'] == field and e['part_id'] == row['part_id'] for e in row['compatibility_evidence']), field)

    def test_art02_dictionary_and_coverage_have_every_column_exactly_once(self):
        """ทุกคอลัมน์มี dictionary และ coverage ตรงกับค่าจริง ไม่ตกหล่นหรือซ้ำ"""
        dictionary = load(ROOT / '08_cleaned/data_dictionary.json')
        keys = [(r['category'], r['column']) for r in dictionary]
        expected = {(cat, col) for cat, rows in self.datasets.items() for col in rows[0]}
        self.assertEqual(len(keys), len(set(keys))); self.assertEqual(set(keys), expected)
        with (ROOT / '09_reports/column_coverage.csv').open(encoding='utf-8-sig', newline='') as stream:
            coverage = list(csv.DictReader(stream))
        self.assertEqual({(r['category'], r['column']) for r in coverage}, expected)
        self.assertEqual(len(coverage), len(expected))
        for row in coverage:
            values = [r[row['column']] for r in self.datasets[row['category']]]
            nonempty = sum(v is not None and v not in ('', [], {}) for v in values)
            self.assertEqual(int(row['nonempty_rows']), nonempty)

    def test_art03_all_relation_schemas_keys_and_foreign_keys(self):
        """ตรวจทุกแถวของตารางความสัมพันธ์ พร้อม foreign key และไม่เดา lanes จาก source catalog"""
        for name, rows in self.tables.items():
            contract = load(ROOT / '11_relations' / name / 'schema.json')
            for row in rows:validate(row, contract, name)
        slots = [(r['motherboard_id'], r['slot_id']) for r in self.tables['motherboard_slots']]
        self.assertEqual(len(slots), len(set(slots)))
        for row in self.tables['motherboard_slots']:
            self.assertEqual(self.index[row['motherboard_id']]['category'], 'motherboard')
            if row['verification_status'] == 'source_catalog':
                self.assertIsNone(row['physical_lanes']); self.assertIsNone(row['electrical_lanes'])
        for row in self.tables['cpu_motherboard_support']:
            self.assertEqual(self.index[row['motherboard_id']]['category'], 'motherboard')
            self.assertEqual(self.index[row['cpu_id']]['category'], 'cpu')
        observations = set()
        for row in self.tables['benchmark_results']:
            self.assertTrue(math.isfinite(row['score']))
            for pid in row['part_ids']:
                self.assertEqual(self.index[pid]['category'], row['category'])
                self.assertNotIn((pid, row['workload_id']), observations)
                observations.add((pid, row['workload_id']))

    def test_art04_every_relation_csv_cell_matches_json(self):
        """CSV/JSON ของทุกตารางตรงกัน รวม list/object/null/boolean และ schema ของตารางว่าง"""
        for name, rows in self.tables.items():
            with (ROOT / '11_relations' / name / 'rows.csv').open(encoding='utf-8-sig', newline='') as stream:
                reader = csv.DictReader(stream); self.assertEqual(reader.fieldnames, list(SCHEMAS[name])); exported = list(reader)
            self.assertEqual(len(exported), len(rows))
            for original, actual in zip(rows, exported):
                for field, value in original.items():
                    if isinstance(value, (list, dict)):self.assertEqual(json.loads(actual[field]), value)
                    else:self.assertEqual(actual[field], '' if value is None else str(value))

    def test_art05_relation_input_hashes_and_counts_are_current(self):
        """ผล relation ไม่เก่ากว่า input และจำนวนแถวตรง summary"""
        summary = load(ROOT / '11_relations/summary.json')
        self.assertEqual(summary['counts'], {k: len(v) for k, v in self.tables.items()})
        for relative, expected in summary['input_sha256'].items():
            self.assertEqual(hashlib.sha256((ROOT / relative).read_bytes()).hexdigest(), expected, relative)

    def test_art06_relations_regenerate_deterministically_in_temp(self):
        """สร้าง relation ใหม่ใน temp แล้วได้ JSON/CSV/schema ตรงทุก byte โดยไม่ทับชุดจริง"""
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            for p in (ROOT / '08_cleaned').glob('*/parts.json'):
                target = root / p.relative_to(ROOT); target.parent.mkdir(parents=True, exist_ok=True); shutil.copy2(p, target)
            for name in ('05_manual_data/relations',):shutil.copytree(ROOT / name, root / name)
            (root / '10_ml').mkdir(); shutil.copy2(ROOT / '10_ml/join_manifest.json', root / '10_ml/join_manifest.json')
            shutil.copy2(ROOT / 'manifest.json', root / 'manifest.json')
            with contextlib.redirect_stdout(io.StringIO()):generate(root)
            for name in SCHEMAS:
                for filename in ('rows.json', 'rows.csv', 'schema.json'):
                    relative = Path('11_relations') / name / filename
                    self.assertEqual(hashlib.sha256((root / relative).read_bytes()).digest(), hashlib.sha256((ROOT / relative).read_bytes()).digest(), str(relative))


class RealRecommendationAcceptance(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.service = BuilderService(ROOT, ROOT / '10_ml/scorer')
        cls.case=next(p for p in cls.service.catalog if p['category']=='case')

    def test_real01_all_nine_categories_filter_against_real_case(self):
        """คัดทุกหมวดจาก catalog จริง ตรวจทุก candidate ว่าไม่มี fail และ GPU ไม่เกินความยาวเคส"""
        case = self.case
        observations = {}
        from engine import CATEGORIES
        for category in sorted(CATEGORIES):
            rows = recommend(self.service.catalog, [case], category)
            observations[category] = dict(returned=len(rows), unknown=sum(r['status'] == 'unknown' for r in rows), passed=sum(r['status'] == 'pass' for r in rows))
            self.assertTrue(rows, category)
            for row in rows:
                self.assertEqual(row['category'], category)
                self.assertNotEqual(row['status'], 'fail')
                self.assertFalse(any(c['status'] == 'fail' for c in row['checks']))
                if category == 'gpu':
                    length = self.service.index[row['part_id']].get('length_mm')
                    if length is not None:self.assertLessEqual(length, case['max_gpu_length_mm'])
        self.observation = dict(data='real retained catalog', expected='All returned candidates satisfy evaluated constraints; unknown stays explicit', actual=observations)

    def test_real02_measured_and_predicted_rankings_in_comparable_context(self):
        """CPU/GPU จริง: คะแนนเรียงถูก มีที่มา ค่า finite และไม่เอาคนละ workload มาเรียงรวม"""
        observations = {}
        for category in ('cpu', 'gpu'):
            workload = next(w for w in self.service.scorer.workloads() if w['kind'] == category)
            result = self.service.request('recommend', dict(category=category, selected_ids=[self.case['part_id']], workload_id=workload['workload_id'], limit=100))
            scores = [r['performance_score'] for r in result['candidates'] if r['performance_score'] is not None]
            self.assertEqual(scores, sorted(scores, reverse=True))
            self.assertTrue(all(math.isfinite(v) and v >= 0 for v in scores))
            self.assertEqual(result['ranking_context'], workload)
            self.assertTrue(all(r['score_detail']['source'] in ('measured', 'predicted', 'unscored') for r in result['candidates']))
            observations[category] = dict(workload=workload, candidate_count=result['candidate_count'], first=result['candidates'][0]['part_id'])
        self.observation = dict(data='real catalog + actual CatBoost artifact', expected='Sorted within one context, finite scores, source labels', actual=observations)


if __name__ == '__main__':unittest.main()
