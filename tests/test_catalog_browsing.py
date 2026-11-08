"""Category/brand filtering must precede pagination and recommendation counts."""
import copy
from pathlib import Path
import sys
import tempfile
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts/pc_builder'))
from service import BuilderService
from builder_fixture import catalog, write_root


class CatalogBrowsingTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        rows = catalog()
        cpu = next(p for p in rows if p['category'] == 'cpu')
        cpu.update(manufacturer=' AMD ', name='AMD Model One')
        second = copy.deepcopy(cpu)
        second.update(part_id='cpu-two', manufacturer='amd', name='AMD Model Two')
        third = copy.deepcopy(cpu)
        third.update(part_id='cpu-three', manufacturer='Intel', name='Intel Model Three')
        rows.extend([second, third])
        root = Path(self.temp.name)
        write_root(root, rows=rows)
        self.service = BuilderService(root, catalog_policy='archive')

    def test_brands_group_case_and_whitespace_without_using_product_name(self):
        brands = self.service.brands('cpu')['brands']
        self.assertEqual({b['key']: b['count'] for b in brands}, {'amd': 2, 'intel': 1})
        self.assertEqual(self.service.brands('gpu')['brands'][0]['key'], '__unknown__')

    def test_brand_search_then_pagination(self):
        first = self.service.parts('cpu', limit=1, brand='AMD')
        second = self.service.parts('cpu', offset=1, limit=1, brand='amd')
        self.assertEqual(first['total'], 2)
        self.assertEqual(second['total'], 2)
        self.assertNotEqual(first['parts'][0]['part_id'], second['parts'][0]['part_id'])
        result = self.service.parts('cpu', q='two', brand='amd')
        self.assertEqual([r['part_id'] for r in result['parts']], ['cpu-two'])
        self.assertEqual(self.service.parts('cpu', brand='not-a-brand')['total'], 0)

    def test_recommendation_does_not_escape_selected_brand(self):
        result = self.service.request('recommend', {'category': 'cpu', 'brand': 'amd', 'q': 'Two', 'limit': 1})
        self.assertEqual(result['candidate_count'], 1)
        self.assertEqual(result['candidates'][0]['part_id'], 'cpu-two')
        self.assertEqual(self.service.request('recommend', {'category': 'cpu', 'brand': 'intel', 'q': 'AMD'})['candidate_count'], 0)

    def test_rejects_invalid_filters(self):
        with self.assertRaises(ValueError):
            self.service.brands('unknown')
        for brand in [[], 4, 'x' * 201]:
            with self.subTest(brand=brand), self.assertRaises(ValueError):
                self.service.parts('cpu', brand=brand)
            with self.subTest(recommend=brand), self.assertRaises(ValueError):
                self.service.request('recommend', {'category': 'cpu', 'brand': brand})
