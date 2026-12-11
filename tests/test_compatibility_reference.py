"""Reference evaluator must count abstentions and unsafe decisions honestly."""
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts/testing'))
from evaluate_compatibility_reference import summarize, run


class ReferenceEvaluationTests(unittest.TestCase):
    def test_unknown_is_not_a_correct_binary_prediction(self):
        result = summarize([dict(expected='pass', observed='unknown'),
                            dict(expected='fail', observed='pass'),
                            dict(expected='pass', observed='fail'),
                            dict(expected='unknown', observed='unknown')])
        self.assertEqual(result['correct'], 0)
        self.assertEqual(result['false_accept'], 1)
        self.assertEqual(result['false_reject'], 1)
        self.assertEqual(result['unknown_on_labelled'], 1)
        self.assertEqual(result['labelled_constraints'], 3)
        self.assertEqual(result['abstention_policy_correct'], 1)
        self.assertAlmostEqual(result['decision_coverage'], 2 / 3)

    def test_no_binary_cases_does_not_report_perfect_accuracy(self):
        result = summarize([dict(expected='unknown', observed='unknown')])
        self.assertIsNone(result['agreement_on_labelled'])
        self.assertIsNone(result['accuracy_on_decided'])

    def test_missing_rule_is_counted_not_silently_skipped(self):
        result = summarize([dict(expected='pass', observed='missing_check')])
        self.assertEqual(result['missing_or_error'], 1)
        self.assertEqual(result['agreement_on_labelled'], 0)

    def test_reference_cases_run_against_real_catalog(self):
        report = run()
        self.assertTrue(report['reference_sha256'])
        self.assertTrue(all(row['sources'] for row in report['cases']))
        self.assertEqual(report['summary']['missing_or_error'], 0)
        for row in report['cases']:
            with self.subTest(case=row['id']):
                # Advisory never decides pass/fail, so it satisfies an abstention label.
                self.assertIn(row['observed'], ('unknown', 'advisory') if row['expected'] == 'unknown' else (row['expected'],))


if __name__ == '__main__':
    unittest.main()
