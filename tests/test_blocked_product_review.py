"""Exact-product regressions from official/vendor documentary review."""
import sys
import unittest
from pathlib import Path
REPO=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(REPO/'scripts/pc_builder'))
from service import BuilderService
from engine import evaluate


class BlockedProductReview(unittest.TestCase):
    @classmethod
    def setUpClass(cls):cls.service=BuilderService(REPO/'data/pc-builder-starter')

    def test_h570_capacity_is_128gb_not_one(self):
        board=self.service.index['3537f62e-e312-482c-abca-da4b227e91a6']
        ram=self.service.index['38b0687e-02a1-4863-b1b3-af0eab884a05']
        self.assertEqual(board['max_memory_gb'],128)
        check=next(c for c in evaluate([board,ram])['checks'] if c['code']=='board_memory_capacity')
        self.assertEqual(check['status'],'pass')
        oversized=dict(ram,kit_capacity_gb=256)
        check=next(c for c in evaluate([board,oversized])['checks'] if c['code']=='board_memory_capacity')
        self.assertEqual(check['status'],'fail')
        self.assertTrue(any(e['field']=='max_memory_gb' and e['value']==128 and 'kingston.com' in e['source_url'] for e in board['compatibility_evidence']))

    def test_g12_mounting_form_and_sfx_are_not_conflated(self):
        psu=self.service.index['cd89fd83-3211-4c64-9d87-b5c4d673462a']
        self.assertEqual(psu['form_factor'],'ATX')
        case=next(p for p in self.service.catalog if p['category']=='case' and p.get('supported_power_supply_form_factors')==['ATX'])
        check=next(c for c in evaluate([psu,case])['checks'] if c['code']=='psu_case_form')
        self.assertEqual(check['status'],'pass')
        sfx=self.service.index['0a55c5e5-9b5b-4193-ba37-1301473175a7']
        check=next(c for c in evaluate([sfx,case])['checks'] if c['code']=='psu_case_form')
        self.assertEqual(check['status'],'fail')


if __name__=='__main__':unittest.main()
