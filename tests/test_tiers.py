import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts/pc_builder'))
from tiers import Tiers, gpu_backend


class FakeScorer:
    """Two CPU workloads and one OPTIX/HIP workload each; scores are synthetic."""
    def __init__(self):
        self.data = {
            'cpu-a': {f'c{i}': i * 10 for i in range(1, 7)},           # 6 CPUs, 1 measured
            'cpu-b': {f'c{i}': i for i in range(1, 7)},                # same CPUs, all measured
            'optix': {'n1': 100, 'n2': 200, 'n3': 300, 'n3b': 300},    # tie: board-partner variant
            'hip': {'a1': 5, 'a2': 50, 'a3': 500},
        }
        self.measured = {'cpu-a': {'c1'}}

    def workloads(self):
        return [dict(workload_id='cpu-a', kind='cpu', backend='CPU', scene='s', os='w'),
                dict(workload_id='cpu-b', kind='cpu', backend='CPU', scene='s', os='w'),
                dict(workload_id='optix', kind='gpu', backend='OPTIX', scene='s', os='w'),
                dict(workload_id='hip', kind='gpu', backend='HIP', scene='s', os='w')]

    def score(self, kind, wid):
        measured = self.measured.get(wid)
        return {pid: dict(score=v, source='measured' if measured is None or pid in measured else 'predicted')
                for pid, v in self.data[wid].items()}


def cpu(i):
    return dict(part_id=f'c{i}', category='cpu', name=f'CPU {i}')


def gpu(pid, name):
    return dict(part_id=pid, category='gpu', name=name)


CATALOG = [cpu(i) for i in range(1, 7)] + [
    gpu('n1', 'GeForce RTX A'), gpu('n2', 'GeForce RTX B'), gpu('n3', 'GeForce RTX C'), gpu('n3b', 'GeForce RTX C OC'),
    gpu('a1', 'Radeon RX A'), gpu('a2', 'Radeon RX B'), gpu('a3', 'Radeon RX C'), gpu('x', 'Arc A770'),
    dict(part_id='r', category='ram', name='RAM')]


class TierTests(unittest.TestCase):
    def setUp(self):
        self.tiers = Tiers(FakeScorer(), CATALOG)
        self.index = {p['part_id']: p for p in CATALOG}

    def level(self, pid):
        t = self.tiers.tier(self.index[pid])
        return t and t['level']

    def test_cpu_uses_most_measured_workload_and_tertiles(self):
        self.assertEqual(self.tiers.tier(self.index['c1'])['workload']['workload_id'], 'cpu-b')
        self.assertEqual([self.level(f'c{i}') for i in range(1, 7)], ['low', 'low', 'mid', 'mid', 'high', 'high'])

    def test_vendors_ranked_separately_and_ties_share_tier(self):
        self.assertEqual(self.level('a3'), 'high')   # top of HIP even though below OPTIX scores
        self.assertEqual(self.level('n3'), self.level('n3b'))
        self.assertEqual(self.tiers.tier(self.index['n1'])['group'], 'gpu:OPTIX')

    def test_unscored_or_unsupported_parts_get_no_tier(self):
        self.assertIsNone(self.level('x'))
        self.assertIsNone(self.level('r'))
        self.assertIsNone(gpu_backend(self.index['x']))

    def test_bottleneck_marks_weaker_side_only_when_far_apart(self):
        result = self.tiers.build([self.index['c1'], self.index['a3']])
        self.assertEqual(result['bottleneck']['category'], 'cpu')
        self.assertEqual(result['bottleneck']['part_id'], 'c1')
        self.assertIsNone(self.tiers.build([self.index['c6'], self.index['a3']])['bottleneck'])
        self.assertIsNone(self.tiers.build([self.index['c1'], self.index['x']])['bottleneck'])


if __name__ == '__main__':
    unittest.main()
