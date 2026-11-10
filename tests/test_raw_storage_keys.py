import sys
import unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts/pc_builder'))
from storage import match_m2,non_storage_slot
from engine import evaluate


class RawStorageKeyTests(unittest.TestCase):
    def test_wireless_key_never_accepts_ssd_even_when_size_and_pcie_match(self):
        drive=dict(part_id='s',category='ssd',form_factor='M.2-2230',interface_family='PCIE')
        for key in ('E','A','A+E','Key E'):
            slot=dict(size='2230',interface='PCIe',key=key)
            self.assertTrue(non_storage_slot(slot))
            self.assertEqual(match_m2([drive],[slot])['status'],'fail')
            result=evaluate([drive,dict(part_id='b',category='motherboard',m2_slots=[slot])])
            self.assertEqual(next(c['comparison']['available'] for c in result['checks'] if c['code']=='m2_slot_count'),0)

    def test_index_preserved_and_unknown_key_not_silently_removed(self):
        drive=dict(part_id='s',form_factor='M.2-2280',interface_family='PCIE')
        slots=[dict(size='2280',interface='PCIe',key='E'),dict(size='2280',interface='PCIe',key='M')]
        self.assertEqual(match_m2([drive],slots)['assignment'],[dict(part_id='s',slot_index=1)])
        self.assertFalse(non_storage_slot(dict(key=None)))

    def test_assigned_slot_cannot_bypass_key_check(self):
        drive=dict(part_id='s',category='ssd',form_factor='M.2-2230',interface_family='PCIE')
        board=dict(part_id='b',category='motherboard',m2_slots=[dict(size='2230',interface='PCIe',key='E')],slot_layout=[dict(slot_id='wifi',kind='M2',supported_sizes=['2230'],interfaces=['PCIE'],key='E')])
        result=evaluate([drive,board],build_options=dict(motherboard_id='b',slot_assignments={'s':'wifi'}))
        self.assertEqual(next(c['status'] for c in result['checks'] if c['code']=='assigned_m2_interface_size'),'fail')


if __name__=='__main__':unittest.main()
