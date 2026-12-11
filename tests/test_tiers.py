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


    def test_purpose_spec_proxies(self):
        cpus = [dict(part_id=f'p{i}', category='cpu', name=f'CPU {i}') for i in range(4)]
        specs = {'p0': dict(performance_boost_clock_ghz=5.0, cache__l3=96, core_count=8, thread_count=16),   # X3D-like
                 'p1': dict(performance_boost_clock_ghz=5.0, cache__l3=32, core_count=8, thread_count=16),
                 'p2': dict(performance_boost_clock_ghz=4.4, cache__l3=32, core_count=16, thread_count=32),
                 'p3': dict(performance_boost_clock_ghz=3.6, cache__l3=8, core_count=2, thread_count=4)}
        gpus = [dict(part_id=f'g{i}', category='gpu', name='GeForce RTX') for i in range(4)]
        specs.update({'g0': dict(chipset='A', core_count=16000, boost_clock_mhz=2500, vram_gb=24),
                      'g1': dict(chipset='B', core_count=8000, boost_clock_mhz=2500, vram_gb=6),
                      'g1b': dict(chipset='B', core_count=8000, boost_clock_mhz=2600, vram_gb=6),
                      'g2': dict(chipset='C', core_count=4000, boost_clock_mhz=2500, vram_gb=8),
                      'g3': dict(chipset='D', core_count=2000, boost_clock_mhz=2000, vram_gb=8)})
        gpus.append(dict(part_id='g1b', category='gpu', name='GeForce RTX OC'))
        tiers = Tiers(FakeScorer(), cpus + gpus, specs)
        lvl = lambda p, u: (tiers.tier(p, u) or {}).get('level')
        # Gaming favours cache over cores; editing favours threads.
        self.assertGreater(tiers.tier(cpus[0], 'gaming')['percentile'], tiers.tier(cpus[2], 'gaming')['percentile'])
        self.assertEqual(lvl(cpus[2], 'editing'), 'high')
        self.assertEqual([lvl(c, 'general') for c in cpus], ['high', 'high', 'high', 'mid'])
        self.assertIsNone(tiers.tier(gpus[0], 'general'))
        # Variants of chip B count once and share a tier; VRAM < 8 GB drops one level.
        self.assertEqual(tiers.tier(gpus[1], 'gaming')['group_size'], 4)
        self.assertEqual(lvl(gpus[1], 'gaming'), 'mid')
        self.assertIn('VRAM', tiers.tier(gpus[1], 'gaming')['adjustment'])
        self.assertEqual(tiers.build([cpus[3], gpus[0]], 'gaming')['bottleneck']['category'], 'cpu')
        self.assertIsNone(tiers.build([cpus[3], gpus[0]], 'general')['bottleneck'])
        with self.assertRaises(ValueError):
            tiers.tier(cpus[0], 'mining')

    def test_cpu_gaming_colour_is_share_of_best_with_single_ccd_cache_cap(self):
        cpus = [dict(part_id=n, category='cpu', name=n) for n in ('x3d', 'tr', 'i5', 'i3')]
        specs = {'x3d': dict(performance_boost_clock_ghz=5.2, cache__l3=96, core_count=8),
                 'tr': dict(performance_boost_clock_ghz=5.2, cache__l3=256, core_count=32),   # multi-CCD total
                 'i5': dict(performance_boost_clock_ghz=4.7, cache__l3=20, core_count=10),
                 'i3': dict(performance_boost_clock_ghz=3.0, cache__l3=8, core_count=4)}
        tiers = Tiers(FakeScorer(), cpus, specs)
        t = {c['part_id']: tiers.tier(c, 'gaming') for c in cpus}
        # 256 MB total is capped to one CCD's 96 MB, so it does not beat the X3D part.
        self.assertEqual(t['tr']['relative_to_best'], t['x3d']['relative_to_best'])
        # A mid-range i5 (~60% of best) is yellow even though it ranks low in the catalog.
        self.assertEqual(t['i5']['level'], 'mid')
        self.assertEqual(t['i3']['level'], 'low')


if __name__ == '__main__':
    unittest.main()
