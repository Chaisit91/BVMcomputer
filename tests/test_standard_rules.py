"""Manufacturer-guided policy regressions; synthetic, not hardware certification."""
import sys
import unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts/pc_builder'))
from engine import evaluate, recommend
from storage import match_m2


class StandardRulesTests(unittest.TestCase):
    def test_gpu_16pin_cross_generation_is_not_rejected_or_certified(self):
        for gpu_suffix,own,other,code in (
            ('12_v_2x6','12v_2x6','12vhpwr','gpu_12v_2x6'),
            ('12_vhpwr','12vhpwr','12v_2x6','gpu_12vhpwr')):
            gpu=dict(part_id='g',category='gpu',name='GPU')
            gpu.update({'power_connectors__pcie_'+s:0 for s in ('6_pin','8_pin','12_vhpwr','12_v_2x6')})
            gpu['power_connectors__pcie_'+gpu_suffix]=1
            psu=dict(part_id='p',category='psu',connectors__pcie_6_plus_2_pin=0,wattage_w=1000)
            psu['connectors__pcie_'+own]=0
            for alternate,expected in ((1,'unknown'),(None,'unknown'),(0,'fail')):
                with self.subTest(gpu=gpu_suffix,alternate=alternate):
                    psu['connectors__pcie_'+other]=alternate
                    check=next(c for c in evaluate([gpu,psu])['checks'] if c['code']==code)
                    self.assertEqual(check['status'],expected)
                    self.assertEqual(bool(recommend([gpu],[psu],'gpu')),expected!='fail')
                    self.assertEqual(recommend([gpu],[psu],'gpu',include_unknown=False),[])

    def test_pcie_fewer_electrical_lanes_do_not_prove_physical_incompatibility(self):
        board=dict(part_id='b',category='motherboard',pcie_slots=[dict(lanes=4,quantity=1)])
        gpu=dict(part_id='g',category='gpu',interface='PCIe 4.0 x16')
        checks={c['code']:c['status'] for c in evaluate([board,gpu])['checks']}
        self.assertEqual(checks['gpu_pcie_slot'],'unknown')
        self.assertEqual(checks['gpu_slot_resources'],'advisory')

    def test_m2_shape_does_not_imply_protocol_support(self):
        drive=dict(part_id='d',form_factor='M.2-2280',interface_family='SATA')
        self.assertEqual(match_m2([drive],[dict(size='2280',interface='PCIe')])['status'],'fail')
        self.assertEqual(match_m2([drive],[dict(size='2280',interface='PCIe/SATA')])['status'],'pass')
        self.assertEqual(match_m2([drive],[dict(size='2280',interface=None)])['status'],'unknown')


if __name__=='__main__':unittest.main()
