"""Year limits must not discard records or invent launch dates."""
import json
from pathlib import Path
import sys
import unittest

REPO=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(REPO/'scripts/data'))
sys.path.insert(0,str(REPO/'scripts/pc_builder'))
from active_catalog import CATEGORIES
from catalog_years import year_group,load_main,generate,MAIN,ARCHIVE
from service import BuilderService

ROOT=REPO/'data/pc-builder-starter'


class YearCatalogTests(unittest.TestCase):
    def test_inclusive_bounds_and_no_year_guessing(self):
        for value in (2020,2021,2025,2026):self.assertEqual(year_group(value),'main_2020_2026')
        for value in (2019,2027,2030):self.assertEqual(year_group(value),'outside_2020_2026')
        for value in (None,True,False,'2024',2024.0,'Ryzen 2024',''):
            self.assertEqual(year_group(value),'unknown_release_year')

    def test_every_source_id_preserved_exactly_once(self):
        main,summary=load_main(ROOT)
        archive=json.loads((ROOT/ARCHIVE/'catalog.json').read_text(encoding='utf-8'))
        source=[p for c in CATEGORIES for p in json.loads((ROOT/'08_cleaned'/c/'parts.json').read_text(encoding='utf-8'))]
        main_ids={p['part_id'] for p in main};archive_ids={p['part_id'] for p in archive}
        self.assertFalse(main_ids&archive_ids)
        self.assertEqual(main_ids|archive_ids,{p['part_id'] for p in source})
        self.assertEqual(len(main)+len(archive),len(source))
        self.assertEqual(len(main),summary['main_count'])
        self.assertTrue(all(type(p['metadata__release_year']) is int and 2020<=p['metadata__release_year']<=2026 for p in main))
        source_index={p['part_id']:p for p in source}
        self.assertTrue(all(p.get('metadata__release_year')==source_index[p['part_id']].get('metadata__release_year') for p in main+archive))

    def test_unknown_and_old_parts_are_stored_but_not_served(self):
        service=BuilderService(ROOT)
        archive=json.loads((ROOT/ARCHIVE/'catalog.json').read_text(encoding='utf-8'))
        ids=[next(p['part_id'] for p in archive if p['archive_reason']==reason) for reason in ('unknown_release_year','outside_2020_2026')]
        self.assertTrue(all(pid not in service.index for pid in ids))
        self.assertEqual(service.resolve(dict(selected_ids=ids))['removed_ids'],ids)
        with self.assertRaises(ValueError):service.request('evaluate',dict(selected_ids=ids))
        self.assertEqual(service.health()['year_range'],[2020,2026])
        for c in CATEGORIES:
            page=service.parts(c,limit=100)
            self.assertTrue(page['parts'])
            self.assertTrue(all(2020<=p['release_year']<=2026 for p in page['parts']))

    def test_age_partition_regenerates_without_changing_sources(self):
        generate(ROOT,check=True)


if __name__=='__main__':unittest.main()
