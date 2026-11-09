"""Regression coverage for actual defects found by the main-catalog audit."""
from pathlib import Path
import sys
import tempfile
import unittest

REPO=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(REPO/'scripts/pc_builder'))
sys.path.insert(0,str(REPO/'scripts/testing'))
from engine import evaluate
from service import BuilderService
from evaluate_main_reference import run


class MainAuditRegression(unittest.TestCase):
    @classmethod
    def setUpClass(cls):cls.service=BuilderService(REPO/'data/pc-builder-starter')

    def test_real_rm650x_does_not_reject_a_single_eight_pin_gpu(self):
        psu=self.service.index['099aa583-5c2c-4d87-a163-b257d9b7d8cf']
        gpu=self.service.index['e92b889c-6c80-41a8-9006-bdc6dce764b3']
        self.assertEqual(psu['connectors__pcie_6_plus_2_pin'],4)
        result=evaluate([gpu,psu]);checks={c['code']:c['status'] for c in result['checks']}
        self.assertEqual(checks['gpu_6_8_pin'],'pass')
        self.assertEqual(checks['psu_power_budget'],'unknown')
        rows=self.service.request('recommend',dict(selected_ids=[psu['part_id']],category='gpu',q='3060 Ventus 2X'))['candidates']
        self.assertIn(gpu['part_id'],[p['part_id'] for p in rows])

    def test_all_zero_gpu_cables_do_not_claim_verified_compatibility(self):
        fields=['power_connectors__pcie_'+key for key in ('6_pin','8_pin','12_vhpwr','12_v_2x6')]
        gpu=next(p for p in self.service.catalog if p['category']=='gpu' and all(p.get(f)==0 for f in fields) and p.get('tdp_w',0)>75)
        psu=self.service.index['099aa583-5c2c-4d87-a163-b257d9b7d8cf']
        checks={c['code']:c['status'] for c in evaluate([gpu,psu])['checks']}
        self.assertEqual(checks['gpu_power_connectors'],'unknown')
        self.assertNotIn('gpu_6_8_pin',checks)

    def test_frozen_documentary_cases_and_sources_remain_consistent(self):
        with tempfile.TemporaryDirectory() as folder:report=run(Path(folder)/'reference.json')
        self.assertEqual(report['summary']['field_disagreements'],0)
        self.assertEqual(report['summary']['correct'],report['summary']['labelled_constraints'])
        self.assertEqual(report['summary']['abstention_policy_correct'],report['summary']['abstention_policy_cases'])
        self.assertEqual(report['summary']['missing_checks'],0)


if __name__=='__main__':unittest.main()
