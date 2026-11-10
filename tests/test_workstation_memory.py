import sys
import unittest
from pathlib import Path
REPO=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(REPO/'scripts/pc_builder'))
from service import BuilderService
from engine import evaluate


class WorkstationMemory(unittest.TestCase):
    @classmethod
    def setUpClass(cls):cls.s=BuilderService(REPO/'data/pc-builder-starter')

    def test_capacity_fix_does_not_admit_unbuffered_ddr5(self):
        for pid,code in [('cd030ee7-8539-4b8a-8fa8-1738ad51e50b','cpu_ram_registration'),('7dd5b755-3458-4f95-99a1-1e9a2f6d824d','motherboard_ram_registration')]:
            owner=self.s.index[pid]
            self.assertEqual(owner['max_memory_gb'],1024)
            ram=self.s.index['3fd33b36-daa5-419c-b14f-dfdd3714fbc8']
            self.assertEqual(ram['registered'],'Unbuffered')
            result=evaluate([owner,ram])
            self.assertEqual(next(c['status'] for c in result['checks'] if c['code']==code),'fail')
            for buffering,expected in [('Registered','pass'),(None,'unknown')]:
                checks=evaluate([owner,dict(ram,registered=buffering)])['checks']
                self.assertEqual(next(c['status'] for c in checks if c['code']==code),expected)
            # Matching buffering does not establish complete platform compatibility.
            self.assertNotEqual(evaluate([owner,dict(ram,registered='Registered')])['status'],'fail')

    def test_ordinary_cpu_does_not_gain_an_unverified_buffering_requirement(self):
        owner=self.s.index['4dcfffec-423b-4052-8aca-db6c0f84bb43']
        ram=self.s.index['3fd33b36-daa5-419c-b14f-dfdd3714fbc8']
        self.assertNotIn('cpu_ram_registration',[c['code'] for c in evaluate([owner,ram])['checks']])


if __name__=='__main__':unittest.main()
