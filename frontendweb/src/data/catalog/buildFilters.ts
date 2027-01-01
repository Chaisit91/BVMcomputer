import type { StepId } from '../../types/build';
import type { CpuProduct } from '../products/cpuProducts';
import type { MotherboardProduct } from '../products/motherboardProducts';
import type { GpuProduct } from '../products/gpuProducts';
import type { RamProduct } from '../products/ramProducts';
import type { StorageProduct } from '../products/storageProducts';
import type { PsuProduct } from '../products/psuProducts';
import type { CaseProduct } from '../products/caseProducts';
import type { CoolingProduct } from '../products/coolingProducts';

/*
 * Search + dropdown filters of the PC-builder page. Filter names are in English on purpose (the
 * spec terms customers see on boxes and spec sheets); the choices inside come from the product data.
 * Each filter is read from the product's own data and the dropdown
 * choices are the distinct values found in the loaded catalog, so they follow whatever the backend returns.
 * Two filters have no field of their own and are read out of one that does (never invented):
 *   Price Range (every category)  ← the product's price, grouped into fixed ranges
 *   GPU "VRAM" / "Memory Type" ← the memory size text ("16GB GDDR7" → "16GB" / "GDDR7")
 * A product the value can't be read from simply doesn't match that filter.
 * Values that differ only in spacing or letter case ("LGA 1700" / "LGA1700") are one choice: the
 * spec data is typed in by hand, so the same value isn't always written the same way.
 */

export type BuildSort = 'default' | 'price-asc' | 'price-desc';

export const buildSortOptions: { value: BuildSort; label: string }[] = [
  { value: 'default', label: 'แนะนำ' },
  { value: 'price-asc', label: 'ราคา: ต่ำ-สูง' },
  { value: 'price-desc', label: 'ราคา: สูง-ต่ำ' },
];

/** Heading of the search card = the category being browsed. */
export const buildStepTitles: Record<StepId, string> = {
  cpu: 'ซีพียู',
  motherboard: 'เมนบอร์ด',
  gpu: 'การ์ดจอ',
  ram: 'แรม',
  storage: 'อุปกรณ์จัดเก็บข้อมูล',
  psu: 'พาวเวอร์ซัพพลาย',
  case: 'เคส',
  cooling: 'ซิงค์ลม / ชุดน้ำ',
};

/** The least a product needs for the engine below; the real product types all have these. */
export interface BrowseItem {
  id: string;
  name: string;
  price: number;
}

export interface ProductFilterDef<T> {
  key: string;
  label: string;
  /** The value(s) this product has for the filter — a list because e.g. one cooler fits several sockets. */
  values: (product: T) => string[];
  /** Fixed order of the dropdown choices (e.g. price ranges low → high); otherwise they're sorted naturally. */
  optionOrder?: string[];
}

const single = <T>(key: string, label: string, pick: (product: T) => string | undefined): ProductFilterDef<T> => ({
  key,
  label,
  values: (product) => {
    const value = pick(product)?.trim();
    return value && !/^(n\/?a|-+)$/i.test(value) ? [value] : [];
  },
});

/** "16GB GDDR7" → { size: "16GB", type: "GDDR7" }. */
const splitVram = (text: string) => {
  const match = text.trim().match(/^(\d+\s*(?:GB|MB))\s*(.*)$/i);
  return { size: match?.[1].replace(/\s+/g, '').toUpperCase(), type: match?.[2].trim().toUpperCase() || undefined };
};

/** "32GB  (2x 16GB)" and "32GB (16GBx2)" are the same kit, written two ways. */
const ramCapacity = (text: string) =>
  text.replace(/\s+/g, ' ').replace(/\(\s*(\d+)\s*x\s*(\d+\s*GB)\s*\)/i, (_, sticks: string, size: string) => `(${size.replace(/\s/g, '')}x${sticks})`);

/** Shop data says "Liquid Cooler" for some and "CPU Liquid Cooler" for others. */
const coolerType = (text: string) => text.trim().replace(/^CPU\s+/i, '');

const PRICE_RANGES: { label: string; below: number }[] = [
  { label: 'ต่ำกว่า ฿5,000', below: 5_000 },
  { label: '฿5,000 - ฿10,000', below: 10_000 },
  { label: '฿10,000 - ฿20,000', below: 20_000 },
  { label: '฿20,000 - ฿50,000', below: 50_000 },
  { label: 'มากกว่า ฿50,000', below: Infinity },
];

/** "Price Range" — available on every category. */
const priceRange = <T extends BrowseItem>(): ProductFilterDef<T> => ({
  key: 'priceRange',
  label: 'Price Range',
  optionOrder: PRICE_RANGES.map((range) => range.label),
  values: (product) => [PRICE_RANGES.find((range) => product.price < range.below)!.label],
});

export interface StepProducts {
  cpu: CpuProduct;
  motherboard: MotherboardProduct;
  gpu: GpuProduct;
  ram: RamProduct;
  storage: StorageProduct;
  psu: PsuProduct;
  case: CaseProduct;
  cooling: CoolingProduct;
}

export const buildFilterDefs: { [K in StepId]: ProductFilterDef<StepProducts[K]>[] } = {
  cpu: [
    single('brand', 'Brand', (p) => p.brand),
    single('socket', 'Socket', (p) => p.socket),
    single('series', 'Series', (p) => p.series),
    priceRange(),
  ],
  motherboard: [
    single('brand', 'Brand', (p) => p.brand),
    single('socket', 'Socket', (p) => p.socket),
    single('chipset', 'Chipset', (p) => p.chipset),
    single('formFactor', 'Form Factor', (p) => p.formFactor),
    single('memoryType', 'Memory Type', (p) => p.memoryType),
    priceRange(),
  ],
  gpu: [
    single('brand', 'Brand', (p) => p.brand),
    single('series', 'GPU Series', (p) => p.series),
    single('model', 'GPU Chipset', (p) => p.model),
    single('vram', 'VRAM', (p) => splitVram(p.memorySize).size),
    single('memoryType', 'Memory Type', (p) => splitVram(p.memorySize).type),
    priceRange(),
  ],
  ram: [
    single('brand', 'Brand', (p) => p.brand),
    single('series', 'Series', (p) => p.series),
    single('memoryType', 'Memory Type', (p) => p.memoryType),
    single('capacity', 'Capacity', (p) => ramCapacity(p.capacity)),
    single('speed', 'Speed', (p) => p.speed),
    priceRange(),
  ],
  storage: [
    single('brand', 'Brand', (p) => p.brand),
    single('type', 'Type', (p) => p.type),
    single('capacity', 'Capacity', (p) => p.capacity),
    priceRange(),
  ],
  psu: [
    single('brand', 'Brand', (p) => p.brand),
    single('wattage', 'Wattage', (p) => p.wattage),
    single('certification', 'Certification', (p) => p.certification),
    single('modular', 'Modular', (p) => p.modular),
    priceRange(),
  ],
  case: [
    single('brand', 'Brand', (p) => p.brand),
    single('formFactor', 'Form Factor', (p) => p.formFactor),
    single('caseType', 'Case Type', (p) => p.caseType),
    single('sidePanel', 'Side Panel', (p) => p.sidePanel),
    priceRange(),
  ],
  cooling: [
    single('brand', 'Brand', (p) => p.brand),
    single('type', 'Type', (p) => coolerType(p.type)),
    {
      key: 'socket',
      label: 'Socket',
      values: (p) =>
        p.socket
          .split(/[,\n]/)
          .map((socket) => socket.trim())
          .filter(Boolean),
    },
    single('fanSize', 'Fan Size', (p) => p.fanSize),
    priceRange(),
  ],
};

export interface BrowseState {
  query: string;
  /** filter key → chosen value ('' / missing = no filter). */
  filters: Record<string, string>;
  sort: BuildSort;
}

export const emptyBrowseState: BrowseState = { query: '', filters: {}, sort: 'default' };

/** Anything narrowing the list (search text or a chosen filter) — the sort order alone doesn't count. */
export const hasActiveBrowse = (state: BrowseState) => state.query.trim() !== '' || Object.values(state.filters).some(Boolean);

/** One value however it was typed: "LGA 1700", "lga1700" and "LGA1700" are the same. */
const sameValue = (value: string) => value.replace(/\s+/g, '').toUpperCase();

/**
 * Distinct values of one filter across the whole category, in natural order ("8GB" before "16GB").
 * Spellings of the same value are merged, shown as the one most products use.
 */
export function collectFilterOptions<T>(def: ProductFilterDef<T>, items: T[]): string[] {
  const spellings = new Map<string, Map<string, number>>();
  for (const item of items) {
    for (const value of def.values(item)) {
      const counts = spellings.get(sameValue(value)) ?? new Map<string, number>();
      counts.set(value, (counts.get(value) ?? 0) + 1);
      spellings.set(sameValue(value), counts);
    }
  }
  const shown = [...spellings.values()].map((counts) => [...counts].sort((a, b) => b[1] - a[1])[0][0]);
  if (def.optionOrder) return def.optionOrder.filter((value) => spellings.has(sameValue(value)));
  return shown.sort((a, b) => a.localeCompare(b, 'en', { numeric: true, sensitivity: 'base' }));
}

/**
 * Whether every word typed is found in the text, in any order: "i5 14400" finds "CORE I5-14400F".
 * Spaces and dashes don't count ("9070xt" finds "9070 XT"), and a word has to match from the start of a
 * word or number, so "am5" doesn't find "TEAM 5600". Thai has no spaces between words: it matches anywhere.
 */
export function matchesSearch(text: string, query: string): boolean {
  const words = query.toLowerCase().split(/\s+/).map((word) => word.replace(/[^\p{L}\p{N}\p{M}]/gu, '')).filter(Boolean);
  if (!words.length) return true;
  const parts = text.toLowerCase().match(/[a-z]+|\d+|[^\p{P}\p{S}\sa-z\d]+/gu) ?? [];
  const joined = parts.join('');
  const starts: number[] = [];
  parts.reduce((at, part) => (starts.push(at), at + part.length), 0);
  const found = (word: string) =>
    /[^a-z\d]/.test(word) ? joined.includes(word) : starts.some((at) => joined.startsWith(word, at));
  return words.every((word) => found(word) || (word === 'matx' && found('microatx')));
}

/**
 * Search → dropdown filters → sort. "default" sort keeps the incoming order (compatibility / the shop's own).
 * `isLast` products stay at the end whatever the sort (parts that can't be added).
 */
export function applyBrowse<T extends BrowseItem>(items: T[], defs: ProductFilterDef<T>[], state: BrowseState, isLast: (item: T) => boolean = () => false): T[] {
  let result = items.filter((item) => {
    for (const def of defs) {
      const wanted = state.filters[def.key];
      if (wanted && !def.values(item).some((value) => sameValue(value) === sameValue(wanted))) return false;
    }
    return matchesSearch([item.name, ...defs.flatMap((def) => def.values(item))].join(' '), state.query);
  });
  if (state.sort !== 'default') {
    const direction = state.sort === 'price-asc' ? 1 : -1;
    result = [...result].sort((a, b) => Number(isLast(a)) - Number(isLast(b)) || (a.price - b.price) * direction);
  }
  return result;
}

/** Per-step entry points so the page can stay type-safe without juggling the union of product types. */
export function browseStep<K extends StepId>(step: K, items: StepProducts[K][], state: BrowseState, isLast?: (item: BrowseItem) => boolean): StepProducts[K][] {
  return applyBrowse(items as BrowseItem[], buildFilterDefs[step] as ProductFilterDef<BrowseItem>[], state, isLast) as StepProducts[K][];
}

export function filterOptionsFor<K extends StepId>(step: K, items: StepProducts[K][]): { key: string; label: string; options: string[] }[] {
  return (buildFilterDefs[step] as ProductFilterDef<BrowseItem>[]).map((def) => ({
    key: def.key,
    label: def.label,
    options: collectFilterOptions(def, items as BrowseItem[]),
  })).filter((field) => field.options.length > 0);
}
