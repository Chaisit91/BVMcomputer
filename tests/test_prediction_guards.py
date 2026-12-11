"""Inference fault injection and domain guards, not another accuracy experiment."""
import copy
import json
import math
from pathlib import Path
import sys
import unittest

REPO = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(REPO / 'scripts/pc_builder'))
from scoring import Scorer


class PredictionGuards(unittest.TestCase):
    def setUp(self):
        try:
            import catboost
        except ImportError:self.skipTest('Install requirements-ml.txt for native-feature inference tests')
        self.scorer = Scorer.__new__(Scorer)
        cohort = 'cpu|4.5.0|CPU|scene|Linux|script'
        self.scorer.contexts = {'fixture': dict(workload_id='fixture', cohort=cohort, kind='cpu', version='4.5.0', backend='CPU', scene='scene', os='Linux')}
        self.scorer.manifest = []; self.scorer.extra_benchmarks = []
        actual = json.loads((REPO / 'data/pc-builder-starter/10_ml/scorer/metadata.json').read_text(encoding='utf-8'))
        self.scorer.metadata = dict(contexts=[cohort], features=actual['features'], numeric=actual['numeric'], categorical=actual['categorical'],
            domains={'cpu': dict(signatures=[['AMD', 'Zen 2', 'not_applicable', 'CPU']], numeric={'cores': [1, 64], 'threads': [1, 128], 'release_year': [2010, 2026]})})
        self.feature = dict(cores=6, threads=12, base_clock=3.6, boost_clock=4.2, tdp=65, vram=None, bus=None, release_year=2020, memory_clock=None,
                            kind='cpu', maker='AMD', architecture='Zen 2', memory_type='not_applicable')
        self.scorer.models = [dict(hardware_id='cpu:fixture', features=self.feature, part_ids=['fixture-part'])]
        class Model:
            calls = 0
            value = math.log1p(123)
            def predict(inner, frame, **kwargs):inner.calls += 1; return [inner.value] * len(frame)
        self.scorer.model = Model()

    def test_pred01_log_prediction_returns_original_units(self):
        result = self.scorer.score('cpu', 'fixture')['fixture-part']
        self.assertAlmostEqual(result['score'], 123); self.assertEqual(result['source'], 'predicted')

    def test_regression_pred02_nonfinite_prediction_must_not_become_a_fake_score(self):
        """โมเดลคืน NaN/Infinity ต้องไม่สร้างคะแนนศูนย์หรือคะแนนสูงปลอมหลัง clamp"""
        for value in (float('nan'), float('inf'), float('-inf')):
            self.scorer.model.value = value
            self.assertNotIn('fixture-part', self.scorer.score('cpu', 'fixture'))

    def test_pred03_essential_missing_and_ood_values_skip_inference(self):
        for field, value in [('cores', None), ('release_year', 2030), ('architecture', 'unseen-architecture')]:
            original = self.feature[field]; self.feature[field] = value
            self.assertEqual(self.scorer.score('cpu', 'fixture'), {}); self.assertEqual(self.scorer.model.calls, 0)
            self.feature[field] = original

    def test_pred04_measurement_wins_and_unknown_context_does_not_predict(self):
        cohort = self.scorer.contexts['fixture']['cohort']
        self.scorer.manifest = [dict(cohort=cohort, part_ids=['fixture-part'], target_median=777, hardware_id='cpu:fixture', n_measurements=5)]
        result = self.scorer.score('cpu', 'fixture')
        self.assertEqual(result['fixture-part']['score'], 777); self.assertEqual(self.scorer.model.calls, 0)
        self.scorer.manifest = []; self.scorer.metadata['contexts'] = []
        self.assertEqual(self.scorer.score('cpu', 'fixture'), {})


if __name__ == '__main__':unittest.main()
