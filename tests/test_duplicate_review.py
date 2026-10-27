import sys
import unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts/data'))
from duplicate_review import review

class DuplicateReviewTests(unittest.TestCase):
    def classify(self,a,b):
        rows={pid:dict(part_id=pid,name=pid,category='ssd',**spec)
              for pid,spec in [('a',a),('b',b)]}
        decisions,counts=review([dict(manufacturer='maker',part_number='family',part_ids=['a','b'])],rows)
        self.assertEqual(sum(counts.values()),1)
        self.assertEqual(decisions[0]['action'],'keep_all_records')
        return decisions[0]

    def test_family_number_does_not_merge_capacities(self):
        d=self.classify({'capacity_gb':500},{'capacity_gb':1000})
        self.assertEqual(d['status'],'different_specs_keep_separate')
        self.assertEqual(d['conflicting_fields'],['capacity_gb'])

    def test_missing_value_is_not_confirmed_variant(self):
        self.assertEqual(self.classify({'capacity_gb':None},{'capacity_gb':500})['status'],'incomplete_specs_review')

    def test_metadata_differences_do_not_change_spec_comparison(self):
        d=self.classify({'capacity_gb':500,'metadata__name':'A'},{'capacity_gb':500,'metadata__name':'B'})
        self.assertEqual(d['status'],'equivalent_specs_review_identity')

    def test_missing_value_and_equal_objects_are_not_a_conflict(self):
        for values in ([None,{'a':1,'b':2},{'b':2,'a':1}], [None,1,1.0]):
            rows={str(i):dict(part_id=str(i),name=str(i),category='gpu',spec=v)
                  for i,v in enumerate(values)}
            decisions,_=review([dict(manufacturer='maker',part_number='sku',part_ids=list(rows))],rows)
            self.assertEqual(decisions[0]['status'],'incomplete_specs_review')
            self.assertEqual(decisions[0]['conflicting_fields'],[])

if __name__=='__main__':unittest.main()
