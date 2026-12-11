"""Scopes and whole-build witnesses must never promote unknown evidence to pass."""
import copy
from pathlib import Path
import sys
import unittest
REPO=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(REPO/'scripts/pc_builder'))
sys.path.insert(0,str(REPO/'scripts/testing'))
from evaluation_scope import assess_selection
from count_compatible_products import find_build
from builder_fixture import catalog


class EvaluationScopeTests(unittest.TestCase):
    def test_pair_defers_whole_system_power_but_retains_cable_checks(self):
        parts={p['category']:p for p in catalog()}
        result=assess_selection([parts['gpu'],parts['psu']],pair=True)
        a=result['assessment']
        self.assertEqual([c['code'] for c in a['deferred_checks']],['psu_power_budget'])
        self.assertIn('gpu_6_8_pin',[c['code'] for c in a['applicable_checks']])
        self.assertEqual(result['status'],'unknown')
        self.assertFalse(a['complete'])

    def test_full_build_missing_load_remains_unknown_not_deferred(self):
        parts=catalog();parts[0].pop('max_power_w')
        a=assess_selection(parts)['assessment']
        self.assertTrue(a['complete'])
        self.assertFalse(a['deferred_checks'])
        self.assertEqual(next(c['status'] for c in a['applicable_checks'] if c['code']=='psu_power_budget'),'unknown')

    def test_known_power_failure_never_deferred(self):
        parts={p['category']:p for p in catalog()};parts['psu']['wattage_w']=10
        a=assess_selection([parts['gpu'],parts['psu']],pair=True)['assessment']
        self.assertEqual(a['status'],'fail')

    def test_storage_required_and_absent_radiator_not_a_failure(self):
        a=assess_selection([p for p in catalog() if p['category'] not in ('ssd','hdd')])['assessment']
        self.assertFalse(a['complete']);self.assertIn('storage',a['missing_categories'])
        self.assertNotIn('radiator_fit',[c['code'] for c in a['applicable_checks']])

    def test_witness_is_one_actual_complete_combination(self):
        parts=catalog();original=copy.deepcopy(parts)
        for anchor in parts:
            result=find_build(anchor,parts,max_evaluations=100)
            # Fixture specs resolve every decidable rule; only advisories remain.
            self.assertEqual(result['status'],'verified_rules')
            self.assertIn(anchor['part_id'],result['witness_part_ids'])
            witness=[p for p in parts if p['part_id'] in result['witness_part_ids']]
            checked=assess_selection(witness)
            self.assertTrue(checked['assessment']['complete'])
            self.assertNotEqual(checked['status'],'fail')
        self.assertEqual(parts,original)

    def test_search_limit_is_not_incompatibility(self):
        parts=catalog()
        result=find_build(parts[0],parts,max_evaluations=1)
        self.assertEqual(result['status'],'not_found_within_search')
        self.assertTrue(result['budget_exhausted'])
        self.assertEqual(result['witness_part_ids'],[])

    def test_seed_replacement_rechecks_entire_build(self):
        parts=catalog();bad=dict(parts[0],part_id='other_cpu',socket='OTHER')
        result=find_build(bad,parts+[bad],seeds=[parts],max_evaluations=100)
        self.assertEqual(result['status'],'not_found_within_search')
        self.assertFalse(result['witness_part_ids'])


if __name__=='__main__':unittest.main()
