"""Read-only acceptance cases for the generated, filtered catalog."""
import csv
import json
import unittest
import uuid
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1] / 'data/pc-builder-starter'


def read_json(path):
    return json.loads(path.read_text(encoding='utf-8'))


class CleanedDatasetTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.summary = read_json(ROOT / '09_reports/summary.json')
        cls.manifest = read_json(ROOT / 'manifest.json')
        cls.datasets = {
            path.parent.name: read_json(path)
            for path in sorted((ROOT / '08_cleaned').glob('*/parts.json'))
        }
        cls.rows = [row for rows in cls.datasets.values() for row in rows]
        cls.excluded = read_json(ROOT / '09_reports/excluded_records.json')
        cls.issues = read_json(ROOT / '09_reports/issues.json')
        cls.source = [
            (path.parent.name, row)
            for path in sorted((ROOT / '02_catalog').glob('*/parts.json'))
            for row in read_json(path)
        ]

    def test_tc01_counts_match_summary(self):
        """TC01: Retained category counts and totals match the report."""
        actual = {category: len(rows) for category, rows in self.datasets.items()}
        expected = {category: count for category, count in self.summary['counts'].items() if count}
        self.assertEqual(actual, expected)
        self.assertEqual(len(self.rows), self.summary['output_rows'])
        self.assertEqual(len(self.excluded), self.summary['removed_records'])
        self.assertEqual(len(self.source), self.summary['input_rows'])
        self.assertEqual(len(self.source), len(self.rows) + len(self.excluded))

    def test_tc02_partition_has_no_lost_or_repeated_ids(self):
        """TC02: Every source ID occurs once in retained or excluded data."""
        source_ids = [row['opendb_id'] for _, row in self.source]
        retained_ids = [row['part_id'] for row in self.rows]
        excluded_ids = [row['part_id'] for row in self.excluded]
        for label, ids in [('source', source_ids), ('retained', retained_ids), ('excluded', excluded_ids)]:
            duplicates = [pid for pid, count in Counter(ids).items() if count > 1]
            self.assertEqual(duplicates, [], label)
        self.assertFalse(set(retained_ids) & set(excluded_ids))
        self.assertEqual(set(source_ids), set(retained_ids) | set(excluded_ids))

    def test_tc03_retained_records_have_no_quality_flags(self):
        """TC03: No flagged record remains in the active catalog."""
        self.assertTrue(self.rows, 'The active catalog must not be empty')
        for category, rows in self.datasets.items():
            for row in rows:
                self.assertEqual(row['category'], category, row['part_id'])
                self.assertEqual(row['quality_status'], 'no_issues_detected', row['part_id'])
                self.assertEqual(row['quality_issue_codes'], [], row['part_id'])

    def test_tc04_exclusions_have_matching_audit_reasons(self):
        """TC04: Every exclusion is explained by the issue audit, and vice versa."""
        reasons = defaultdict(set)
        for issue in self.issues:
            reasons[issue['part_id']].add(issue['code'])
        self.assertEqual(set(reasons), {row['part_id'] for row in self.excluded})
        for row in self.excluded:
            self.assertTrue(row['quality_issue_codes'], row['part_id'])
            self.assertEqual(set(row['quality_issue_codes']), reasons[row['part_id']], row['part_id'])
        self.assertEqual(len(reasons), self.summary['records_with_issues'])

    def test_tc05_records_conform_to_published_schema(self):
        """TC05: All rows have the declared columns and allowed JSON types."""
        types = {type(None): 'null', bool: 'boolean', int: 'integer', float: 'number',
                 str: 'string', list: 'array', dict: 'object'}
        for category, rows in self.datasets.items():
            schema = read_json(ROOT / '08_cleaned' / category / 'schema.json')
            self.assertFalse(schema['additionalProperties'])
            self.assertEqual(set(schema['required']), set(schema['properties']))
            for row in rows:
                self.assertEqual(set(row), set(schema['properties']), row['part_id'])
                for field, value in row.items():
                    allowed = schema['properties'][field]['type']
                    actual = types[type(value)]
                    self.assertTrue(actual in allowed or (actual == 'integer' and 'number' in allowed),
                                    f"{row['part_id']}: {field} has type {actual}, expected {allowed}")

    def test_tc06_csv_matches_json_without_losing_lists_or_zeroes(self):
        """TC06: CSV cells preserve JSON values, ordering, lists and objects."""
        for category, rows in self.datasets.items():
            with (ROOT / '08_cleaned' / category / 'parts.csv').open(encoding='utf-8-sig', newline='') as handle:
                reader = csv.DictReader(handle)
                self.assertEqual(reader.fieldnames, list(rows[0]))
                csv_rows = list(reader)
            self.assertEqual(len(csv_rows), len(rows), category)
            for original, exported in zip(rows, csv_rows):
                for field, value in original.items():
                    cell = exported[field]
                    if isinstance(value, (list, dict)):
                        self.assertEqual(json.loads(cell), value, f"{original['part_id']}: {field}")
                    else:
                        expected = '' if value is None else str(value)
                        self.assertEqual(cell, expected, f"{original['part_id']}: {field}")

    def test_tc07_provenance_points_to_original_records(self):
        """TC07: IDs, source category, commit and raw references stay traceable."""
        source_categories = {row['opendb_id']: category for category, row in self.source}
        for row in self.rows:
            self.assertEqual(str(uuid.UUID(row['part_id'])), row['part_id'])
            self.assertEqual(row['source_category'], source_categories[row['part_id']])
            self.assertEqual(row['source_commit'], self.manifest['commit'])
            self.assertEqual(row['pipeline_version'], self.summary['pipeline_version'])
            self.assertTrue(row['source_record'].startswith('01_raw/buildcores/'))
            self.assertTrue(row['source_record'].endswith('/' + row['part_id'] + '.json'))

    def test_tc08_no_stale_or_partial_category_outputs(self):
        """TC08: Generated JSON/CSV/schema files exist for the same categories."""
        active = set(self.datasets)
        for filename in ('parts.json', 'parts.csv', 'schema.json'):
            categories = {path.parent.name for path in (ROOT / '08_cleaned').glob('*/' + filename)}
            self.assertEqual(categories, active, filename)
        self.assertTrue(all(self.datasets.values()), 'Empty categories must have no generated files')


if __name__ == '__main__':
    unittest.main(verbosity=2)
