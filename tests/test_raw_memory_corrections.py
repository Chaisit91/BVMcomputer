import json
import unittest
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]/'data/pc-builder-starter'


class RawMemoryCorrections(unittest.TestCase):
    def test_source_retained_but_cleaned_values_corrected_before_runtime(self):
        for category,pid,value in [('cpu','cd030ee7-8539-4b8a-8fa8-1738ad51e50b',1024),('motherboard','7dd5b755-3458-4f95-99a1-1e9a2f6d824d',1024),('motherboard','3537f62e-e312-482c-abca-da4b227e91a6',128)]:
            raw=next(p for p in json.loads((ROOT/'02_catalog'/category/'parts.json').read_text(encoding='utf-8')) if p['opendb_id']==pid)
            old=raw['specifications']['memory']['maxSupport'] if category=='cpu' else raw['memory']['max']
            self.assertEqual(old,1)
            clean=next(p for p in json.loads((ROOT/'08_cleaned'/category/'parts.json').read_text(encoding='utf-8')) if p['part_id']==pid)
            self.assertEqual(clean['max_memory_gb'],value)

    def test_two_pro_corrections_do_not_override_other_exclusions(self):
        corrections=json.loads((ROOT/'05_manual_data/verified_corrections.json').read_text(encoding='utf-8'))
        excluded={p['part_id'] for p in json.loads((ROOT/'09_reports/excluded_records.json').read_text(encoding='utf-8'))}
        for pid in ('247c298b-6d94-4740-ac2f-ff7171d70499','b5cbaa67-8991-4ab6-9a7c-8fbcb1609861'):
            correction=next(p for p in corrections if p['part_id']==pid and p['field']=='specifications.memory.maxSupport')
            self.assertEqual(correction['value'],2048)
            self.assertTrue(correction['expected_mpns'])
            self.assertIn(pid,excluded)


if __name__=='__main__':unittest.main()
