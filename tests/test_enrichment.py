import copy
import sys
import unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts/data'))
from enrichment import enrich

class EnrichmentTests(unittest.TestCase):
    def test_reference_catalog_requires_complete_unambiguous_configuration(self):
        import json
        path=Path(__file__).resolve().parents[1]/'data/pc-builder-starter/05_manual_data/gpu_reference_rules.json'
        rules=json.loads(path.read_text(encoding='utf-8'))
        seen={}
        for rule in rules:
            self.assertEqual(rule['field'],'memory_bus')
            self.assertEqual(set(rule['match']),{'chipset_manufacturer','chipset','memory','memory_type'})
            self.assertTrue(all(rule['match'].values()))
            key=json.dumps(rule['match'],sort_keys=True)
            self.assertNotIn(key,seen,'Duplicate/ambiguous reference configuration')
            seen[key]=rule['value']
            self.assertIsInstance(rule['value'],int)
            self.assertGreater(rule['value'],0)
            self.assertEqual(rule['value']%32,0)
            self.assertTrue(rule['source_url'].startswith('https://'))

    def gpu(self,pid,mpn,length):
        return {'opendb_id':pid,'metadata':{'name':'GPU '+pid,'manufacturer':'Maker','part_numbers':[mpn]},'length':length}

    def test_exact_identity_fill_keeps_input_unchanged(self):
        original={'gpu':[self.gpu('a','SKU-123',0),self.gpu('b','SKU-123',240)]}
        before=copy.deepcopy(original)
        rows,proof,conflicts=enrich(original,[])
        self.assertEqual(rows['gpu'][0]['length'],240)
        self.assertEqual(original,before)
        self.assertFalse(proof[0]['manufacturer_verified'])
        self.assertEqual(conflicts,[])

    def test_conflicting_donors_stay_unknown(self):
        data={'gpu':[self.gpu('a','SKU-123',None),self.gpu('b','SKU-123',240),self.gpu('c','SKU-123',280)]}
        rows,proof,conflicts=enrich(data,[])
        self.assertIsNone(rows['gpu'][0]['length'])
        self.assertTrue(conflicts)
        self.assertFalse(proof)

    def test_support_list_order_does_not_create_donor_conflict(self):
        def case(pid,forms):
            return dict(opendb_id=pid,metadata={'manufacturer':'Maker','part_numbers':['CASE-123']},supported_power_supply_form_factors=forms)
        rows,proof,conflicts=enrich({'case':[case('a',[]),case('b',['SFX','SFX-L']),case('c',['SFX-L','SFX','SFX'])]},[])
        self.assertEqual(rows['case'][0]['supported_power_supply_form_factors'],['SFX','SFX-L'])
        self.assertFalse(conflicts)
        self.assertTrue(proof)

    def test_same_name_different_part_is_not_donor(self):
        a=self.gpu('a','SKU-123',None);b=self.gpu('b','SKU-456',240)
        a['metadata']['name']=b['metadata']['name']='same marketing name'
        rows,proof,_=enrich({'gpu':[a,b]},[])
        self.assertIsNone(rows['gpu'][0]['length']);self.assertFalse(proof)

    def test_reference_rule_respects_memory_variant_and_existing_values(self):
        rule={'field':'memory_bus','match':{'chipset':'GeForce RTX 3060','memory':12,'memory_type':'GDDR6'},'value':192,'source_url':'https://www.nvidia.com/','checked_on':'2026-10-23','note':'fixture'}
        a=self.gpu('a','SKU-123',240);a.update(rule['match']);a['memory_bus']=0
        b=copy.deepcopy(a);b['opendb_id']='b';b['memory']=8;b['metadata']['part_numbers']=['SKU-456']
        c=copy.deepcopy(a);c['opendb_id']='c';c['memory_bus']=128;c['metadata']['part_numbers']=['SKU-789']
        rows,proof,conflicts=enrich({'gpu':[a,b,c]},[],[rule])
        self.assertEqual(rows['gpu'][0]['memory_bus'],192)
        self.assertEqual(rows['gpu'][1]['memory_bus'],0)
        self.assertEqual(rows['gpu'][2]['memory_bus'],128)
        self.assertEqual(len(proof),1);self.assertEqual(len(conflicts),1)

    def test_manufacturer_override_rejects_wrong_sku(self):
        correction={'part_id':'a','expected_mpns':['OTHER-123'],'field':'length','value':999,'source_url':'https://manufacturer.example/spec','checked_on':'2026-10-23','note':'fixture'}
        with self.assertRaises(ValueError):enrich({'gpu':[self.gpu('a','SKU-123',240)]},[correction])

    def test_cpu_tdp_requires_complete_variant_signature(self):
        def cpu(pid,socket,cores,tdp):
            return {'opendb_id':pid,'metadata':{'manufacturer':'Maker','part_numbers':['CPU-123']},
                    'socket':socket,'cores':{'total':cores},'specifications':{'tdp':tdp}}
        data={'cpu':[cpu('a','AM4',8,0),cpu('b','AM4',8,65),cpu('c','AM5',8,0),cpu('d','AM4',None,0)]}
        rows,proof,_=enrich(data,[])
        self.assertEqual(rows['cpu'][0]['specifications']['tdp'],65)
        self.assertEqual(rows['cpu'][2]['specifications']['tdp'],0)
        self.assertEqual(rows['cpu'][3]['specifications']['tdp'],0)

    def test_connector_map_preserves_zero_counts_and_variant_guard(self):
        a=self.gpu('a','SKU-123',240);a.update(chipset='Chip',memory=8,memory_type='GDDR6',power_connectors={})
        b=copy.deepcopy(a);b['opendb_id']='b';b['power_connectors']={'pcie_6_pin':0,'pcie_8_pin':1}
        c=copy.deepcopy(a);c['opendb_id']='c';c['memory']=16
        d=copy.deepcopy(a);d['opendb_id']='d';d['power_connectors']={'pcie_6_pin':0,'pcie_8_pin':0}
        rows,_,_=enrich({'gpu':[a,b,c,d]},[])
        self.assertEqual(rows['gpu'][0]['power_connectors'],b['power_connectors'])
        self.assertEqual(rows['gpu'][2]['power_connectors'],{})
        self.assertEqual(rows['gpu'][3]['power_connectors'],d['power_connectors'])

if __name__=='__main__':unittest.main()

