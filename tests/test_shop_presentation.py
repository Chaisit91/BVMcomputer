"""Shop filters must work before paging and only expose supported server facts."""
from pathlib import Path
import sys
import unittest

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts/pc_builder'))
from service import BuilderService
from presentation import ordered


class ShopTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.service=BuilderService(Path(__file__).resolve().parents[1]/'data/pc-builder-starter')

    def test_exact_spec_filter_before_pagination(self):
        page=self.service.parts('motherboard',limit=1,filter_key='socket',filter_value='AM5')
        self.assertGreater(page['total'],1)
        self.assertTrue(any(s['key']=='socket' and s['value']=='AM5' for s in page['parts'][0]['specs']))
        self.assertNotEqual(self.service.parts('motherboard',offset=1,limit=1,filter_key='socket',filter_value='AM5')['parts'],page['parts'])

    def test_same_filters_on_recommendation_and_category_facets(self):
        facets=self.service.filters('motherboard')['filters']
        self.assertTrue({'AM5','LGA1700'}<=set(next(f for f in facets if f['key']=='socket')['values']))
        response=self.service.request('recommend',dict(category='motherboard',filter_key='socket',filter_value='AM5'))
        self.assertGreater(response['candidate_count'],1)
        self.assertTrue(response['candidates'][0]['specs'])

    def test_sort_then_page_and_unknown_prices_always_last(self):
        all_rows=self.service.parts('psu',limit=100,sort='name_desc')['parts']
        self.assertEqual([p['name'].casefold() for p in all_rows],sorted([p['name'].casefold() for p in all_rows],reverse=True))
        self.assertEqual(self.service.parts('psu',offset=1,limit=1,sort='name_desc')['parts'],all_rows[1:2])
        rows=[dict(part_id=i,name=i) for i in ['unknown','cheap','expensive']]
        offers=dict(cheap=dict(price_thb=100),expensive=dict(price_thb=200))
        self.assertEqual([r['part_id'] for r in ordered(rows,'price_desc',offers)],['expensive','cheap','unknown'])

    def test_reject_untrusted_filters_and_sort(self):
        for fields in [dict(filter_key='max_power_w',filter_value='10'),dict(filter_key=['socket'],filter_value='AM5'),dict(sort=[]),dict(filter_key='socket')]:
            with self.subTest(fields=fields),self.assertRaises(ValueError):
                self.service.request('recommend',dict(category='cpu',**fields))


if __name__=='__main__':unittest.main()
