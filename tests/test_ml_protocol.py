"""ML test cases: matching, measured targets, leakage guards and model count."""
import copy
import csv
import json
import math
from pathlib import Path
import sys
import tempfile
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts/ml'))
from prepare_dataset import catalog_index, extract_entry, normalize_name
from compare_models import FEATURES, model_count_decision, split_hardware

ARTIFACTS = Path(__file__).resolve().parents[1] / 'data/pc-builder-starter/10_ml'


class MLProtocolTests(unittest.TestCase):
    def fixture(self, kind='gpu'):
        name = 'NVIDIA GeForce RTX 4090' if kind == 'gpu' else 'Intel Core i7-7700K CPU @ 4.20GHz'
        backend = 'OPTIX' if kind == 'gpu' else 'CPU'
        key = normalize_name(name, kind)
        model = dict(hardware_id=kind + ':' + key, features=dict(kind=kind, threads=8), part_ids=['fixture'], display_name=name)
        entry = dict(blender_version={'version': '4.5.0'},
                     device_info=dict(device_type=backend, num_cpu_threads=8, compute_devices=[dict(name=name, type=backend)]),
                     system_info=dict(system='Windows', num_cpu_sockets=1),
                     scene=dict(checksum='scene-sha', label='monster'),
                     benchmark_script=dict(checksum='script-sha'), stats=dict(samples_per_minute=123.45))
        return entry, {(kind, key): model}

    def test_ml01_name_matching_preserves_meaningful_model_suffixes(self):
        self.assertEqual(normalize_name('13th Gen Intel(R) Core(TM) i7-13700K @ 3.40GHz', 'cpu'),
                         normalize_name('Intel Core i7 13700K OEM/Tray', 'cpu'))
        self.assertEqual(normalize_name('AMD Ryzen 5 5600G 6-Core Processor with Radeon Graphics', 'cpu'),
                         normalize_name('AMD Ryzen 5 5600G', 'cpu'))
        self.assertNotEqual(normalize_name('GeForce GTX 1080', 'gpu'), normalize_name('GeForce GTX 1080 Ti', 'gpu'))

    def test_ml02_gpu_ambiguity_checked_against_all_source_variants(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            files = {'02_catalog/gpu/parts.json': [dict(chipset='GeForce RTX 4060 Ti', memory=8, memory_type='GDDR6'), dict(chipset='GeForce RTX 4060 Ti', memory=16, memory_type='GDDR6')],
                     '08_cleaned/gpu/parts.json': [dict(part_id='only-retained-8gb', name='board', chipset='GeForce RTX 4060 Ti', vram_gb=8, memory_type='GDDR6')],
                     '08_cleaned/cpu/parts.json': []}
            for name, rows in files.items():
                path = root / name; path.parent.mkdir(parents=True, exist_ok=True)
                path.write_text(json.dumps(rows), encoding='utf-8')
            index, rejected = catalog_index(root)
            self.assertFalse(index)
            self.assertIn('ambiguous_gpu_capacity_or_memory_type', rejected.values())

    def test_ml03_target_is_measured_throughput_not_a_spec_formula(self):
        entry, index = self.fixture()
        result, reason = extract_entry(entry, index, '4.5.0')
        self.assertIsNone(reason)
        self.assertEqual(result['score'], 123.45)
        del entry['stats']['samples_per_minute']
        entry['stats']['total_render_time'] = 10
        self.assertEqual(extract_entry(entry, index, '4.5.0')[1], 'invalid_samples_per_minute')

    def test_ml04_multi_gpu_results_are_not_single_card_labels(self):
        entry, index = self.fixture()
        entry['device_info']['compute_devices'] *= 2
        self.assertEqual(extract_entry(entry, index, '4.5.0')[1], 'multi_gpu')

    def test_ml05_cpu_thread_and_socket_controls(self):
        entry, index = self.fixture('cpu')
        entry['device_info']['num_cpu_threads'] = 4
        self.assertEqual(extract_entry(entry, index, '4.5.0')[1], 'cpu_thread_count_mismatch')
        entry['system_info']['num_cpu_sockets'] = 2
        self.assertEqual(extract_entry(entry, index, '4.5.0')[1], 'unknown_or_multiple_cpu_sockets')

    def test_ml06_versions_and_incomplete_context_are_rejected(self):
        entry, index = self.fixture()
        entry['blender_version']['version'] = '3.6.0'
        self.assertEqual(extract_entry(entry, index, '4.5.0')[1], 'different_blender_version')
        entry['blender_version']['version'] = '4.5.0'
        del entry['scene']['checksum']
        self.assertEqual(extract_entry(entry, index, '4.5.0')[1], 'incomplete_measurement_context')

    def test_ml07_group_split_is_reproducible_and_disjoint(self):
        rows = [dict(kind=kind, hardware_id=f'{kind}:{i}', cohort=scene)
                for kind in ('cpu', 'gpu') for i in range(20) for scene in ('a', 'b', 'c')]
        assignment = split_hardware(rows, 42)
        self.assertEqual(assignment, split_hardware(rows, 42))
        self.assertNotEqual(assignment, split_hardware(rows, 173))
        partitions = {part: {r['hardware_id'] for r in rows if assignment[r['hardware_id']] == part}
                      for part in ('train', 'validation', 'test')}
        self.assertFalse(partitions['train'] & partitions['validation'])
        self.assertFalse(partitions['train'] & partitions['test'])
        self.assertFalse(partitions['validation'] & partitions['test'])
        self.assertEqual(sum(map(len, partitions.values())), 40)

    def test_ml08_features_exclude_targets_and_identity(self):
        self.assertFalse(set(FEATURES) & {'hardware_id', 'part_id', 'name', 'target', 'n_measurements', 'cohort', 'target_median'})

    def test_ml09_second_model_requires_predeclared_validation_gain(self):
        self.assertEqual(model_count_decision(1., .98)['models'], 1)
        self.assertEqual(model_count_decision(1., .94)['models'], 2)
        self.assertEqual(model_count_decision(1., 1.2)['models'], 1)

    def test_ml10_nonpositive_or_nonfinite_targets_are_rejected(self):
        entry, index = self.fixture()
        for value in (0, -1, float('nan'), float('inf'), True):
            with self.subTest(value=value):
                sample = copy.deepcopy(entry); sample['stats']['samples_per_minute'] = value
                self.assertEqual(extract_entry(sample, index, '4.5.0')[1], 'invalid_samples_per_minute')

    @unittest.skipUnless((ARTIFACTS / 'results/experiment_report.json').exists(), 'Run the real ML experiment first')
    def test_ml11_experiment_contains_all_requested_models_and_metrics(self):
        report = json.loads((ARTIFACTS / 'results/experiment_report.json').read_text(encoding='utf-8'))
        trials = json.loads((ARTIFACTS / 'results/trials.json').read_text(encoding='utf-8'))
        self.assertEqual(report['features'], FEATURES)
        expected = {(seed, 'regression', scope, model) for seed in report['seeds']
                    for scope in ('cpu', 'gpu', 'pooled')
                    for model in ('Dummy', 'Ridge', 'KNN', 'RandomForest', 'CatBoost', 'LightGBM')}
        expected |= {(seed, 'ranking', 'pooled', model) for seed in report['seeds']
                     for model in ('CatBoostRanker', 'LightGBMRanker')}
        actual = [(t['seed'], t['task'], t['scope'], t['model']) for t in trials]
        self.assertEqual(len(actual), len(set(actual)))
        self.assertEqual(set(actual), expected)
        for trial in trials:
            if trial['task'] == 'regression':
                for field in ('mae', 'rmse', 'log_rmse', 'r2'):
                    self.assertTrue(math.isfinite(trial['test'][field]))
            else:
                self.assertNotIn('mae', trial['test'])
                self.assertGreaterEqual(trial['test']['ndcg10'], 0)
                self.assertLessEqual(trial['test']['ndcg10'], 1)

    @unittest.skipUnless((ARTIFACTS / 'results/splits.json').exists(), 'Run the real ML experiment first')
    def test_ml12_saved_predictions_only_use_the_declared_holdout(self):
        rows = json.loads((ARTIFACTS / 'dataset.json').read_text(encoding='utf-8'))
        splits = json.loads((ARTIFACTS / 'results/splits.json').read_text(encoding='utf-8'))
        trials = json.loads((ARTIFACTS / 'results/trials.json').read_text(encoding='utf-8'))
        hardware = {r['hardware_id'] for r in rows}
        for assignment in splits.values():
            self.assertEqual(set(assignment), hardware)
            self.assertEqual(set(assignment.values()), {'train', 'validation', 'test'})
        for trial in trials:
            if trial['task'] != 'regression': continue
            assignment = splits[str(trial['seed'])]
            expected = {(r['hardware_id'], r['cohort']): r['target'] for r in rows
                        if assignment[r['hardware_id']] == 'test'
                        and (trial['scope'] == 'pooled' or r['kind'] == trial['scope'])}
            path = ARTIFACTS / 'results' / f"predictions_{trial['seed']}_{trial['scope']}_{trial['model']}.csv"
            with path.open(encoding='utf-8', newline='') as handle:
                predictions = list(csv.DictReader(handle))
            self.assertEqual(len(predictions), len(expected))
            self.assertEqual({(r['hardware_id'], r['cohort']) for r in predictions}, set(expected))
            for row in predictions:
                self.assertTrue(math.isclose(float(row['target']), expected[row['hardware_id'], row['cohort']], rel_tol=1e-12))
                self.assertTrue(math.isfinite(float(row['prediction'])))


if __name__ == '__main__':
    unittest.main(verbosity=2)
