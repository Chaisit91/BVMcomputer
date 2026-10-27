"""ตรวจข้อจำกัดข้อมูลที่มีผลต่อ compatibility และความครบของชุด cleaned"""
import contextlib
import importlib.util
import io
import json
from pathlib import Path
import tempfile
import unittest

REPO=Path(__file__).resolve().parents[1]
spec=importlib.util.spec_from_file_location('clean_catalog',REPO/'scripts/data/clean_catalog.py')
clean=importlib.util.module_from_spec(spec);spec.loader.exec_module(clean)
ROOT=REPO/'data/pc-builder-starter'

class CleaningTests(unittest.TestCase):
    def test_release_year_rejects_typo_zero_and_wrong_types(self):
        for value in (0,4,20117,20225,-1,True,'2020',2028):
            self.assertIsNone(clean.release_year(value,2026))
        for value in (2009,2026,2027):
            self.assertEqual(clean.release_year(value,2026),value)
        self.assertIsNone(clean.release_year(None,2026))

    def test_socket_does_not_merge_different_platforms(self):
        self.assertEqual(clean.socket(' LGA 1700 '),'LGA1700')
        self.assertNotEqual(clean.socket('LGA2011-3'),clean.socket('LGA2011'))
        self.assertEqual(clean.form('Micro ATX'),'MICRO_ATX')
        self.assertEqual(clean.form('Thin Mini-ITX'),'THIN_MINI_ITX')
        self.assertEqual(clean.form('XL ATX'),'XL_ATX')
        self.assertEqual(clean.form('Mini DTX'),'MINI_DTX')

    def test_zero_measurement_and_connector_multiplicity(self):
        with tempfile.TemporaryDirectory() as temp:
            root=Path(temp)
            (root/'02_catalog/gpu').mkdir(parents=True);(root/'03_schemas').mkdir()
            row={'opendb_id':'11111111-1111-4111-8111-111111111111','length':0,'tdp':150,'total_slot_width':2,
                 'power_connectors':{'pcie_6_pin':0},'metadata':{'name':' Test   GPU ','releaseYear':20117},'cpu_power':['8-pin','8-pin']}
            (root/'02_catalog/gpu/parts.json').write_text(json.dumps([row]))
            (root/'03_schemas/GPU.schema.json').write_text(json.dumps({'properties':{'length':{'type':['number','null']},'optional_field':{'type':['string','null']}}}))
            (root/'manifest.json').write_text(json.dumps({'commit':'fixture'}))
            with contextlib.redirect_stdout(io.StringIO()):clean.run(root)
            result=json.loads((root/'08_cleaned/gpu/parts.json').read_text())[0]
            self.assertIsNone(result['length_mm'])
            self.assertEqual(result['power_connectors__pcie_6_pin'],0)
            self.assertEqual(result['cpu_power'],['8-pin','8-pin'])
            self.assertEqual(result['name'],'Test GPU')
            self.assertIn('optional_field',result)
            self.assertIsNone(result['optional_field'])
            self.assertIn('nonpositive_measurement',result['quality_issue_codes'])
            self.assertIsNone(result['metadata__release_year'])
            issues=json.loads((root/'09_reports/issues.json').read_text())
            self.assertTrue(any(i['code']=='invalid_release_year' and i['source_value']==20117 for i in issues))

    def test_actual_catalog_integrity(self):
        ids=set();summary=json.loads((ROOT/'09_reports/summary.json').read_text())
        for p in (ROOT/'08_cleaned').glob('*/parts.json'):
            rows=json.loads(p.read_text(encoding='utf-8'));keys=set(rows[0])
            self.assertEqual(len(rows),summary['counts'][p.parent.name])
            for row in rows:
                self.assertEqual(set(row),keys)
                self.assertNotIn(row['part_id'],ids);ids.add(row['part_id'])
                self.assertEqual(row['category'],p.parent.name)
                self.assertEqual(row['quality_status']=='needs_review',bool(row['quality_issue_codes']))
        self.assertEqual(len(ids),26264)
        self.assertEqual(summary['counts']['sshd'],22)
        self.assertEqual(summary['counts'].get('storage_unknown',0),0)
        self.assertEqual(summary['removed_records'],0)

    def test_reclassification_removes_stale_generated_files_only(self):
        with tempfile.TemporaryDirectory() as temp:
            root=Path(temp)
            (root/'02_catalog/storage_other').mkdir(parents=True)
            (root/'03_schemas').mkdir()
            (root/'manifest.json').write_text(json.dumps({'commit':'fixture'}))
            (root/'03_schemas/Storage.schema.json').write_text(json.dumps({'properties':{}}))
            p=root/'02_catalog/storage_other/parts.json'
            row={'opendb_id':'11111111-1111-4111-8111-111111111111','metadata':{'name':'fixture'}}
            p.write_text(json.dumps([row]))
            with contextlib.redirect_stdout(io.StringIO()):clean.run(root)
            stale=root/'08_cleaned/storage_unknown'
            (stale/'review_notes.md').write_text('preserve')
            row.update(storage_type='HDD',capacity=1000,form_factor='3.5"',interface='SATA')
            p.write_text(json.dumps([row]))
            with contextlib.redirect_stdout(io.StringIO()):summary=clean.run(root)
            self.assertEqual(summary['input_rows'],summary['output_rows'])
            self.assertTrue((root/'08_cleaned/hdd/parts.json').exists())
            for name in ('parts.json','parts.csv','schema.json'):self.assertFalse((stale/name).exists())
            self.assertEqual((stale/'review_notes.md').read_text(),'preserve')

    def test_conditional_cooler_issues_use_source_field_paths(self):
        with tempfile.TemporaryDirectory() as temp:
            root=Path(temp)
            (root/'02_catalog/cpu_cooler').mkdir(parents=True)
            (root/'03_schemas').mkdir()
            (root/'manifest.json').write_text(json.dumps({'commit':'fixture'}))
            (root/'03_schemas/CPUCooler.schema.json').write_text(json.dumps({'properties':{}}))
            row={'opendb_id':'11111111-1111-4111-8111-111111111111','metadata':{'name':'fixture'},'water_cooled':False,'height':0,'cpu_sockets':['AM4']}
            (root/'02_catalog/cpu_cooler/parts.json').write_text(json.dumps([row]))
            with contextlib.redirect_stdout(io.StringIO()):clean.run(root)
            queue=json.loads((root/'09_reports/review_queue.json').read_text())
            tasks=[x for x in queue if 'missing_conditional_measurement' in x['issue_codes']]
            self.assertEqual(len(tasks),1)
            self.assertEqual(tasks[0]['field'],'height')
            self.assertIn('nonpositive_measurement',tasks[0]['issue_codes'])

if __name__=='__main__':unittest.main()
