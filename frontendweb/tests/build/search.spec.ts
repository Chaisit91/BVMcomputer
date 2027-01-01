import { test, expect } from '@playwright/test';
import { applyBrowse, buildFilterDefs, collectFilterOptions, emptyBrowseState, matchesSearch, type ProductFilterDef } from '../../src/data/catalog/buildFilters';

// The PC builder's search box and filters, as plain functions.
test('search finds every word in any order, whatever the spacing and dashes', () => {
  const i5 = 'CPU INTEL 1700 CORE I5-14400F 2.5GHz 10C 16T';
  for (const query of ['i5 14400', '14400 i5', 'i5-14400f', 'I514400', 'intel 14400']) expect(matchesSearch(i5, query), query).toBe(true);
  expect(matchesSearch(i5, 'i7 14400')).toBe(false);
  expect(matchesSearch('RADEON RX 9070 XT - 16GB', '9070xt')).toBe(true);
  expect(matchesSearch('RYZEN 7 9850X3D', 'x3d')).toBe(true);
  expect(matchesSearch('RAM TEAM 5600MHz', 'am5')).toBe(false);
  expect(matchesSearch('B760 Micro-ATX', 'matx')).toBe(true);
  expect(matchesSearch('VGA(การ์ดจอ) MSI', 'จอ')).toBe(true);
});

test('parts that cannot be added stay last when sorting by price', () => {
  const items = [{ id: 'a', name: 'a', price: 1 }, { id: 'b', name: 'b', price: 3 }, { id: 'c', name: 'c', price: 2 }];
  expect(applyBrowse(items, [], { ...emptyBrowseState, sort: 'price-asc' }, (p) => p.id === 'a').map((p) => p.id)).toEqual(['c', 'b', 'a']);
});

test('the same RAM kit written two ways is one choice, and "N/A" is none', () => {
  const capacity = buildFilterDefs.ram.find((def) => def.key === 'capacity') as unknown as ProductFilterDef<{ capacity: string }>;
  expect(collectFilterOptions(capacity, [{ capacity: '32GB (16GBx2)' }, { capacity: '32GB  (2x 16GB)' }])).toEqual(['32GB (16GBx2)']);
  const modular = buildFilterDefs.psu.find((def) => def.key === 'modular') as unknown as ProductFilterDef<{ modular: string }>;
  expect(collectFilterOptions(modular, [{ modular: 'N/A' }, { modular: 'Non Modular' }])).toEqual(['Non Modular']);
});
