import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts/ml'))
sys.path.insert(0, str(ROOT / 'scripts/pc_builder'))
from gaming_scores import cpu_key, gpu_key, gpu_family, label_tables, match
from tiers import Tiers

DATA = dict(cpus=[dict(name='Intel Core i5-14400', gaming_score=78), dict(name='Intel Core i5-14400F', gaming_score=79),
                  dict(name='Intel Core i7-12700K', gaming_score=81), dict(name='AMD Ryzen 7 9800X3D', gaming_score=99),
                  dict(name='Intel Celeron G6900', gaming_score=15)],
            gpus=[dict(name='NVIDIA RTX 3050', gaming_score=38), dict(name='NVIDIA RTX 3050 6GB', gaming_score=33),
                  dict(name='NVIDIA RTX 4060 Ti 8GB', gaming_score=64), dict(name='NVIDIA RTX 4060 Ti 16GB', gaming_score=66)])


class GamingScoreMatchTests(unittest.TestCase):
    def setUp(self):
        self.cpus, self.gpus = label_tables(DATA)

    def test_keys(self):
        self.assertEqual(cpu_key('Intel Core i5 14400F OEM/Tray'), 'INTEL:14400F')
        self.assertEqual(cpu_key('Intel Celeron G6900'), 'INTEL:G6900')
        self.assertEqual(cpu_key('AMD Ryzen 9 9950X3D2'), 'AMD:9950X3D2')
        self.assertEqual(gpu_key('GeForce RTX 4060 Ti'), ('RTX4060TI', None))
        self.assertEqual(gpu_key('NVIDIA RTX 3050 6GB'), ('RTX3050', 6))
        self.assertEqual(gpu_family('GeForce RTX 4070'), 'RTX40')
        self.assertEqual(gpu_family('Radeon RX 7900 XTX'), 'RX7')
        self.assertEqual(gpu_family('Arc B580'), 'ARCB')

    def test_cpu_exact_and_intel_f_fallback(self):
        self.assertEqual(match(dict(category='cpu', name='Intel Core i5 14400F'), self.cpus, self.gpus)[0], 79)
        # 12700KF is not listed: same silicon as 12700K.
        self.assertEqual(match(dict(category='cpu', name='Intel Core i7 12700KF'), self.cpus, self.gpus)[0], 81)
        self.assertIsNone(match(dict(category='cpu', name='AMD Ryzen 5 7600X3D'), self.cpus, self.gpus))

    def test_gpu_vram_variants(self):
        g = lambda chipset, vram: match(dict(category='gpu', chipset=chipset, vram_gb=vram), self.cpus, self.gpus)[0]
        self.assertEqual(g('GeForce RTX 3050', 6), 33)
        self.assertEqual(g('GeForce RTX 3050', 8), 38)          # unlabelled VRAM = base entry
        self.assertEqual(g('GeForce RTX 4060 Ti', 12), 65)      # unlisted variant = mean of variants


class GamingTierTests(unittest.TestCase):
    def test_score_thresholds_shared_across_categories_and_vendors(self):
        parts = [dict(part_id='c', category='cpu', name='CPU'), dict(part_id='g', category='gpu', name='Arc B580'),
                 dict(part_id='n', category='gpu', name='GeForce RTX')]
        gaming = dict(c=dict(score=79, source='bottleneckpc'), g=dict(score=50, source='bottleneckpc'),
                      n=dict(score=82, source='predicted', cv_mae=4.1))
        tiers = Tiers(None, parts, {}, gaming)
        self.assertEqual(tiers.tier(parts[0], 'gaming')['level'], 'mid')
        self.assertEqual(tiers.tier(parts[1], 'gaming')['level'], 'low')   # Intel Arc now coloured
        self.assertEqual(tiers.tier(parts[2], 'gaming')['typical_error'], 4.1)
        self.assertIsNone(tiers.build([parts[0], parts[2]], 'gaming')['bottleneck'])


if __name__ == '__main__':
    unittest.main()
