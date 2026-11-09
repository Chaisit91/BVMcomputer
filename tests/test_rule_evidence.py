import copy
import sys
import unittest
from pathlib import Path
REPO=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(REPO/'scripts/pc_builder'))
sys.path.insert(0,str(REPO/'scripts/testing'))
from evaluation_scope import assess_selection
from count_compatible_products import find_build
from builder_fixture import catalog


class RuleEvidenceTests(unittest.TestCase):
    def parts(self):
        return [dict(part_id='c',category='cpu',socket='AM5'),dict(part_id='b',category='motherboard',socket='LGA1700')]

    def socket_check(self,parts):
        return next(c for c in assess_selection(parts)['assessment']['applicable_checks'] if c['code']=='cpu_socket')

    def test_catalog_conflict_stays_fail_and_clearly_identified(self):
        c=self.socket_check(self.parts())
        self.assertEqual(c['status'],'fail')
        self.assertEqual(c['conflict_class'],'catalog_conflict_needs_review')
        self.assertEqual(len(c['input_evidence']),2)

    def test_review_requires_every_actual_field_not_product_badge(self):
        parts=self.parts()
        for p in parts:
            p['review_status']='manufacturer_fields_reviewed'
            p['compatibility_evidence']=[dict(part_id=p['part_id'],field='socket',value=p['socket'],source_url='https://fixture.example/spec',checked_at='2026-11-09',note='Synthetic regression only')]
        self.assertEqual(self.socket_check(parts)['conflict_class'],'reviewed_input_conflict')
        parts[0]['compatibility_evidence'][0]['value']='AM4'
        self.assertEqual(self.socket_check(parts)['evidence_level'],'mixed_inputs')
        self.assertEqual(self.socket_check(parts)['conflict_class'],'catalog_conflict_needs_review')

    def test_unknown_never_promoted_and_inputs_unchanged(self):
        parts=self.parts();parts[0]['socket']=None;before=copy.deepcopy(parts)
        c=self.socket_check(parts)
        self.assertEqual(c['status'],'unknown')
        self.assertIsNone(c['conflict_class'])
        self.assertEqual(parts,before)

    def test_search_compares_complete_seeds_and_chooses_fewer_unknowns(self):
        known=catalog();unknown=copy.deepcopy(known)
        next(p for p in unknown if p['category']=='cpu_cooler').pop('ram_clearance_mm')
        anchor=next(p for p in known if p['category']=='ssd')
        result=find_build(anchor,known,seeds=[unknown,known],max_evaluations=10)
        self.assertEqual(result['feasible_seed_builds_compared'],2)
        self.assertNotIn('cooler_ram_clearance',[c['code'] for c in result['pending_checks']])
        self.assertEqual(result['status'],'needs_confirmation')


if __name__=='__main__':unittest.main()
