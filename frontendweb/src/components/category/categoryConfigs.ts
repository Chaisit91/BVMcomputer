import type { IconType } from 'react-icons';
import { BsCpu, BsDeviceSsd, BsGpuCard, BsHdd, BsMemory, BsMotherboard, BsPcDisplay, BsPlug, BsShieldCheck, BsDropletHalf, BsFan, BsSnow2, BsWindow } from 'react-icons/bs';
import { FiActivity, FiLayout, FiZap } from 'react-icons/fi';
import { PiComputerTower } from 'react-icons/pi';
import { joinFilled } from '../../lib/format';
import type { CategoryIconKey } from '../../types';
import type { CategoryProductMap, ProductCategorySlug } from '../../data/catalog/catalog';
import {
  applyCpuFilters,
  cpuProcessorLine,
  cpuSeriesEra,
  cpuSocketValue,
  CPU_PRICE_CEILING,
  defaultCpuFilters,
  type CpuFilterState,
} from '../../data/products/cpuProducts';
import { applyGpuFilters, defaultGpuFilters, GPU_PRICE_CEILING, type GpuFilterState } from '../../data/products/gpuProducts';
import {
  applyMotherboardFilters,
  defaultMotherboardFilters,
  MOTHERBOARD_PRICE_CEILING,
  type MotherboardFilterState,
} from '../../data/products/motherboardProducts';
import { applyRamFilters, defaultRamFilters, RAM_PRICE_CEILING, type RamFilterState } from '../../data/products/ramProducts';
import {
  applyStorageFilters,
  defaultStorageFilters,
  STORAGE_PRICE_CEILING,
  type StorageFilterState,
} from '../../data/products/storageProducts';
import { applyPsuFilters, defaultPsuFilters, PSU_PRICE_CEILING, type PsuFilterState } from '../../data/products/psuProducts';
import { applyCaseFilters, CASE_PRICE_CEILING, defaultCaseFilters, type CaseFilterState } from '../../data/products/caseProducts';
import { applyCoolingFilters, COOLING_PRICE_CEILING, defaultCoolingFilters, type CoolingFilterState } from '../../data/products/coolingProducts';
import {
  applyDesktopPcFilters,
  DESKTOP_PC_PRICE_CEILING,
  defaultDesktopPcFilters,
  type DesktopPcFilterState,
} from '../../data/products/desktopPcProducts';
import {
  applyPcSetFilters,
  defaultPcSetFilters,
  PC_SET_PRICE_CEILING,
  type PcSetFilterState,
} from '../../data/products/pcSetProducts';

/** Filter state shape per category slug (each category's own `XxxFilterState`). */
export interface CategoryFilterMap {
  cpu: CpuFilterState;
  gpu: GpuFilterState;
  motherboard: MotherboardFilterState;
  ram: RamFilterState;
  storage: StorageFilterState;
  psu: PsuFilterState;
  case: CaseFilterState;
  'air-cooler': CoolingFilterState;
  'liquid-cooler': CoolingFilterState;
  cooling: CoolingFilterState;
  'desktop-pc': DesktopPcFilterState;
  'pc-sets': PcSetFilterState;
}

/** Keys of F whose value is a list of checkbox values (brands, sockets, ...). */
export type ListFilterKey<F> = { [P in keyof F]: F[P] extends readonly string[] ? P : never }[keyof F];

export type FilterOption = string | { value: string; label: string };

/** One collapsible checkbox group in the filter sidebar, options already resolved. */
export interface FilterSectionConfig<F> {
  field: ListFilterKey<F>;
  title: string;
  options: readonly FilterOption[];
  defaultOpen?: boolean;
}

/**
 * A category config's checkbox group: `valueOf` reads the raw spec off a loaded
 * product, and CategoryListingPage turns the distinct values actually present into
 * that section's options — not a hand-maintained guess list that drifts from what
 * admins actually type into the spec (see data/*.ts's old `xxxOptions` exports).
 */
export interface FilterSectionSource<F, P> {
  field: ListFilterKey<F>;
  title: string;
  defaultOpen?: boolean;
  valueOf: (product: P) => string | null | undefined;
}

export interface SpecChipConfig {
  icon: IconType;
  label: string;
}

/**
 * Everything that differs between category pages. The shared components
 * (CategoryHeroBanner, CategoryFilterSidebar, CategoryProductCard, CategoryProductListRow)
 * render from this, so adding a category = one entry here + data file + route.
 */
export interface CategoryConfig<K extends ProductCategorySlug> {
  /** Heading shown in the sidebar, e.g. "ซีพียู". */
  title: string;
  sectionId: string;
  /** Placeholder when a product has no photo, and the large glyph in the hero banner. */
  icon: IconType;
  /** Category key stored on cart items. */
  cartCategory: CategoryIconKey;
  hero: { tag: string; title: string; subtitle: string; description: string };
  /** Grid card: main spec line + small meta line. */
  cardSpec: (product: CategoryProductMap[K]) => string;
  cardMeta: (product: CategoryProductMap[K]) => string;
  /** List row: meta line under the name + spec chips. */
  rowMeta: (product: CategoryProductMap[K]) => string;
  rowChips: (product: CategoryProductMap[K]) => SpecChipConfig[];
  /** When set, the price shows the struck-through original price too (PriceTag). */
  originalPrice?: (product: CategoryProductMap[K]) => number | undefined;
  filters: {
    defaults: CategoryFilterMap[K];
    apply: (products: CategoryProductMap[K][], filters: CategoryFilterMap[K]) => CategoryProductMap[K][];
    /** Fallback ceiling before real data loads — CategoryListingPage raises it if real prices go higher. */
    priceCeiling: number;
    sections: FilterSectionSource<CategoryFilterMap[K], CategoryProductMap[K]>[];
  };
}

export const categoryConfigs: { [K in ProductCategorySlug]: CategoryConfig<K> } = {
  cpu: {
    title: 'ซีพียู',
    sectionId: 'cpu-products',
    icon: BsCpu,
    cartCategory: 'cpu',
    hero: {
      tag: 'CPU',
      title: 'CPU',
      subtitle: 'The Brain of Your PC',
      description:
        'พลังประมวลผลที่มากกว่า เพื่อทุกการใช้งาน เล่นเกม ทำงาน สตรีมมิ่ง ไม่มีสะดุด เลือกซีพียู Intel และ AMD ของแท้ ประกันศูนย์ไทย',
    },
    cardSpec: (p) => joinFilled(' | ', `${p.cores}C/${p.threads}T`, p.clock),
    cardMeta: (p) => joinFilled(' · ', p.socket, p.brand),
    rowMeta: (p) => joinFilled(' | ', p.brand, p.series),
    rowChips: (p) => [
      { icon: BsCpu, label: `${p.cores}C/${p.threads}T` },
      { icon: FiZap, label: p.clock },
      { icon: BsMotherboard, label: p.socket },
    ],
    filters: {
      defaults: defaultCpuFilters,
      apply: applyCpuFilters,
      priceCeiling: CPU_PRICE_CEILING,
      sections: [
        { field: 'brands', title: 'Brand', defaultOpen: true, valueOf: (p) => p.brand },
        { field: 'series', title: 'Series', valueOf: (p) => cpuSeriesEra(p.series) },
        { field: 'processorLines', title: 'Processor', valueOf: (p) => cpuProcessorLine(p.name) },
        { field: 'sockets', title: 'Socket', valueOf: (p) => cpuSocketValue(p.socket) },
      ],
    },
  },
  gpu: {
    title: 'การ์ดจอ',
    sectionId: 'gpu-products',
    icon: BsGpuCard,
    cartCategory: 'gpu',
    hero: {
      tag: 'GPU',
      title: 'การ์ดจอ',
      subtitle: 'Power Every Frame',
      description:
        'ภาพลื่นไหล คมชัด เฟรมเรตสูง เพื่อทุกการเล่นเกมและงานกราฟิก เลือกการ์ดจอ NVIDIA และ AMD ของแท้ ประกันศูนย์ไทย',
    },
    cardSpec: (p) => joinFilled(' | ', p.memorySize, p.boostClock),
    cardMeta: (p) => joinFilled(' · ', p.model, p.brand),
    rowMeta: (p) => joinFilled(' | ', p.brand, p.model),
    rowChips: (p) => [
      { icon: BsMemory, label: p.memorySize },
      { icon: FiActivity, label: p.boostClock },
      { icon: FiZap, label: p.power },
    ],
    filters: {
      defaults: defaultGpuFilters,
      apply: applyGpuFilters,
      priceCeiling: GPU_PRICE_CEILING,
      sections: [
        { field: 'brands', title: 'Brand', defaultOpen: true, valueOf: (p) => p.brand },
        { field: 'series', title: 'GPU Series', valueOf: (p) => p.series },
        { field: 'models', title: 'GPU Model', valueOf: (p) => p.model },
        { field: 'memorySizes', title: 'Memory Size', valueOf: (p) => p.memorySize },
        { field: 'powers', title: 'Power Requirement', valueOf: (p) => p.power },
      ],
    },
  },
  motherboard: {
    title: 'เมนบอร์ด',
    sectionId: 'motherboard-products',
    icon: BsMotherboard,
    cartCategory: 'motherboard',
    hero: {
      tag: 'MOTHERBOARD',
      title: 'เมนบอร์ด',
      subtitle: 'The Foundation of Your Build',
      description:
        'รองรับซีพียูและอุปกรณ์รุ่นใหม่ล่าสุด เสถียร ทนทาน ขยายได้เต็มศักยภาพ เลือกเมนบอร์ดของแท้ ประกันศูนย์ไทย',
    },
    cardSpec: (p) => joinFilled(' | ', p.chipset, p.memoryType),
    cardMeta: (p) => joinFilled(' · ', p.socket, p.brand),
    rowMeta: (p) => joinFilled(' | ', p.brand, p.socket),
    rowChips: (p) => [
      { icon: BsMotherboard, label: p.chipset },
      { icon: BsMemory, label: p.memoryType },
      { icon: FiLayout, label: p.formFactor },
    ],
    filters: {
      defaults: defaultMotherboardFilters,
      apply: applyMotherboardFilters,
      priceCeiling: MOTHERBOARD_PRICE_CEILING,
      sections: [
        { field: 'brands', title: 'Brand', defaultOpen: true, valueOf: (p) => p.brand },
        { field: 'cpuSupports', title: 'CPU Support', valueOf: (p) => p.cpuSupport },
        { field: 'sockets', title: 'CPU Socket', valueOf: (p) => p.socket },
        { field: 'chipsets', title: 'Chipset', valueOf: (p) => p.chipset },
        { field: 'formFactors', title: 'Mainboard Support', valueOf: (p) => p.formFactor },
        { field: 'memorySlots', title: 'Memory Slots', valueOf: (p) => p.memorySlots },
        { field: 'memoryTypes', title: 'Memory Type', valueOf: (p) => p.memoryType },
        { field: 'maxMemories', title: 'Max Memory', valueOf: (p) => p.maxMemory },
      ],
    },
  },
  ram: {
    title: 'แรม',
    sectionId: 'ram-products',
    icon: BsMemory,
    cartCategory: 'ram',
    hero: {
      tag: 'RAM',
      title: 'แรม',
      subtitle: 'Speed Up Every Task',
      description: 'เพิ่มความเร็วในการประมวลผล รองรับมัลติทาสก์ได้ลื่นไหล เลือกแรม DDR4 และ DDR5 ของแท้ ประกันศูนย์ไทย',
    },
    cardSpec: (p) => joinFilled(' | ', joinFilled(' ', p.capacity, p.memoryType), p.speed),
    cardMeta: (p) => p.brand,
    rowMeta: (p) => p.brand,
    rowChips: (p) => [
      { icon: BsMemory, label: p.capacity },
      { icon: FiActivity, label: p.memoryType },
      { icon: FiZap, label: p.speed },
    ],
    filters: {
      defaults: defaultRamFilters,
      apply: applyRamFilters,
      priceCeiling: RAM_PRICE_CEILING,
      sections: [
        { field: 'brands', title: 'Brand', defaultOpen: true, valueOf: (p) => p.brand },
        { field: 'series', title: 'Memory Series', valueOf: (p) => p.series },
        { field: 'capacities', title: 'Memory Capacity', valueOf: (p) => p.capacity },
        { field: 'speeds', title: 'Speed', valueOf: (p) => p.speed },
        { field: 'memoryTypes', title: 'Memory Type', valueOf: (p) => p.memoryType },
      ],
    },
  },
  storage: {
    title: 'ฮาร์ดดิสก์ และ เอสเอสดี',
    sectionId: 'storage-products',
    icon: BsDeviceSsd,
    cartCategory: 'storage',
    hero: {
      tag: 'STORAGE',
      title: 'ฮาร์ดดิสก์ และ เอสเอสดี',
      subtitle: 'Store More, Load Faster',
      description: 'บันทึกข้อมูลได้มากขึ้น เปิดไฟล์และเกมได้เร็วขึ้น เลือก SSD และ HDD ของแท้ ประกันศูนย์ไทย',
    },
    cardSpec: (p) => joinFilled(' | ', p.capacity, p.readSpeed),
    cardMeta: (p) => joinFilled(' · ', p.type, p.brand),
    rowMeta: (p) => joinFilled(' | ', p.brand, p.type),
    rowChips: (p) => [
      { icon: BsHdd, label: p.capacity },
      { icon: FiZap, label: p.readSpeed },
      { icon: BsDeviceSsd, label: p.type },
    ],
    filters: {
      defaults: defaultStorageFilters,
      apply: applyStorageFilters,
      priceCeiling: STORAGE_PRICE_CEILING,
      sections: [
        { field: 'brands', title: 'Brand', defaultOpen: true, valueOf: (p) => p.brand },
        { field: 'capacities', title: 'Capacity', valueOf: (p) => p.capacity },
        { field: 'types', title: 'Type', valueOf: (p) => p.type },
      ],
    },
  },
  psu: {
    title: 'พาวเวอร์ซัพพลาย',
    sectionId: 'psu-products',
    icon: BsPlug,
    cartCategory: 'psu',
    hero: {
      tag: 'PSU',
      title: 'พาวเวอร์ซัพพลาย',
      subtitle: 'Reliable Power, Every Time',
      description: 'จ่ายไฟเสถียร ปลอดภัย รองรับการ์ดจอและซีพียูรุ่นใหม่ เลือกพาวเวอร์ซัพพลายของแท้ ประกันศูนย์ไทย',
    },
    cardSpec: (p) => joinFilled(' | ', p.wattage, p.modular),
    cardMeta: (p) => joinFilled(' · ', p.certification, p.brand),
    rowMeta: (p) => p.brand,
    rowChips: (p) => [
      { icon: BsPlug, label: p.wattage },
      { icon: BsShieldCheck, label: p.certification },
      { icon: FiLayout, label: p.modular },
    ],
    filters: {
      defaults: defaultPsuFilters,
      apply: applyPsuFilters,
      priceCeiling: PSU_PRICE_CEILING,
      sections: [
        { field: 'brands', title: 'Brand', defaultOpen: true, valueOf: (p) => p.brand },
        { field: 'wattages', title: 'Continuous Power W', valueOf: (p) => p.wattage },
      ],
    },
  },
  case: {
    title: 'เคส',
    sectionId: 'case-products',
    icon: PiComputerTower,
    cartCategory: 'case',
    hero: {
      tag: 'CASE',
      title: 'เคส',
      subtitle: 'Build the Perfect Home',
      description: 'ระบายอากาศดี พื้นที่ติดตั้งครบ ดีไซน์สวยงาม เลือกเคสของแท้ ประกันศูนย์ไทย',
    },
    cardSpec: (p) => joinFilled(' | ', p.caseType, p.sidePanel),
    cardMeta: (p) => joinFilled(' · ', p.formFactor, p.brand),
    rowMeta: (p) => joinFilled(' | ', p.brand, p.formFactor),
    rowChips: (p) => [
      { icon: PiComputerTower, label: p.caseType },
      { icon: FiLayout, label: p.formFactor },
      { icon: BsWindow, label: p.sidePanel },
    ],
    filters: {
      defaults: defaultCaseFilters,
      apply: applyCaseFilters,
      priceCeiling: CASE_PRICE_CEILING,
      sections: [
        { field: 'brands', title: 'Brand', defaultOpen: true, valueOf: (p) => p.brand },
        { field: 'formFactors', title: 'Mainboard Support', valueOf: (p) => p.formFactor },
      ],
    },
  },
  'air-cooler': {
    title: 'ซิงค์ลม',
    sectionId: 'air-cooler-products',
    icon: BsFan,
    cartCategory: 'cooling',
    hero: {
      tag: 'AIR COOLER',
      title: 'ซิงค์ลม',
      subtitle: 'Quiet, Simple, Reliable',
      description: 'ชุดระบายความร้อน CPU แบบลม ติดตั้งง่าย ดูแลง่าย เช็กซ็อกเก็ตที่รองรับได้ในทุกรุ่น ประกันศูนย์ไทย',
    },
    cardSpec: (p) => [p.type, p.fanSize].filter(Boolean).join(' | '),
    cardMeta: (p) => [p.socket, p.brand].filter(Boolean).join(' · '),
    rowMeta: (p) => [p.brand, p.type].filter(Boolean).join(' | '),
    rowChips: (p) => [
      { icon: BsFan, label: p.fanSize },
      { icon: BsMotherboard, label: p.socket },
    ],
    filters: {
      defaults: defaultCoolingFilters,
      apply: applyCoolingFilters,
      priceCeiling: COOLING_PRICE_CEILING,
      sections: [{ field: 'brands', title: 'Brands', defaultOpen: true, valueOf: (p) => p.brand }],
    },
  },
  'liquid-cooler': {
    title: 'ชุดน้ำ',
    sectionId: 'liquid-cooler-products',
    icon: BsDropletHalf,
    cartCategory: 'cooling',
    hero: {
      tag: 'LIQUID COOLER',
      title: 'ชุดน้ำ',
      subtitle: 'Stay Cool Under Pressure',
      description: 'ชุดระบายความร้อน CPU แบบน้ำ เย็นและเงียบ รองรับการโอเวอร์คล็อก เช็กซ็อกเก็ตและขนาดหม้อน้ำได้ในทุกรุ่น ประกันศูนย์ไทย',
    },
    cardSpec: (p) => [p.type, p.fanSize].filter(Boolean).join(' | '),
    cardMeta: (p) => [p.socket, p.brand].filter(Boolean).join(' · '),
    rowMeta: (p) => [p.brand, p.type].filter(Boolean).join(' | '),
    rowChips: (p) => [
      { icon: BsDropletHalf, label: p.fanSize },
      { icon: BsMotherboard, label: p.socket },
    ],
    filters: {
      defaults: defaultCoolingFilters,
      apply: applyCoolingFilters,
      priceCeiling: COOLING_PRICE_CEILING,
      sections: [{ field: 'brands', title: 'Brands', defaultOpen: true, valueOf: (p) => p.brand }],
    },
  },
  cooling: {
    title: 'พัดลม',
    sectionId: 'cooling-products',
    icon: BsSnow2,
    cartCategory: 'cooling',
    hero: {
      tag: 'FAN',
      title: 'พัดลม',
      subtitle: 'Keep the Air Moving',
      description: 'พัดลมระบายความร้อนสำหรับเคส เพิ่มการไหลเวียนอากาศ เงียบ และมีไฟ ARGB ให้เลือก ประกันศูนย์ไทย',
    },
    cardSpec: (p) => [p.type, p.fanSize].filter(Boolean).join(' | '),
    cardMeta: (p) => p.brand,
    rowMeta: (p) => [p.brand, p.type].filter(Boolean).join(' | '),
    rowChips: (p) => [{ icon: BsSnow2, label: p.fanSize }],
    filters: {
      defaults: defaultCoolingFilters,
      apply: applyCoolingFilters,
      priceCeiling: COOLING_PRICE_CEILING,
      sections: [{ field: 'brands', title: 'Brands', defaultOpen: true, valueOf: (p) => p.brand }],
    },
  },
  'desktop-pc': {
    title: 'คอมพิวเตอร์ตั้งโต๊ะ',
    sectionId: 'desktop-pc-products',
    icon: PiComputerTower,
    cartCategory: 'desktop',
    hero: {
      tag: 'DESKTOP PC',
      title: 'คอมพิวเตอร์ตั้งโต๊ะ',
      subtitle: 'Ready to Play, Ready to Work',
      description:
        'คอมพิวเตอร์ตั้งโต๊ะประกอบพร้อมใช้งาน เลือกสเปคที่เหมาะกับคุณ ทั้งเล่นเกม ทำงาน และสร้างสรรค์ผลงาน ของแท้ ประกันศูนย์ไทย',
    },
    cardSpec: (p) => joinFilled(' | ', p.cpu, p.gpu),
    cardMeta: (p) => joinFilled(' · ', p.ram, p.brand),
    rowMeta: (p) => joinFilled(' | ', p.brand, p.usageType),
    rowChips: (p) => [
      { icon: BsCpu, label: p.cpu },
      { icon: BsGpuCard, label: p.gpu },
      { icon: BsMemory, label: p.ram },
    ],
    filters: {
      defaults: defaultDesktopPcFilters,
      apply: applyDesktopPcFilters,
      priceCeiling: DESKTOP_PC_PRICE_CEILING,
      sections: [
        { field: 'brands', title: 'Brand', defaultOpen: true, valueOf: (p) => p.brand },
        { field: 'usageTypes', title: 'Usage Type', valueOf: (p) => p.usageType },
        { field: 'cpuPlatforms', title: 'CPU Platform', valueOf: (p) => p.cpuPlatform },
      ],
    },
  },
  'pc-sets': {
    title: 'คอมพิวเตอร์เซตโปรโมชั่น',
    sectionId: 'pc-set-products',
    icon: BsPcDisplay,
    cartCategory: 'desktop',
    hero: {
      tag: 'PROMOTION',
      title: 'คอมพิวเตอร์เซตโปรโมชั่น',
      subtitle: 'Great Specs, Better Price',
      description:
        'คอมพิวเตอร์เซตจัดโปรราคาพิเศษ สเปคครบ พร้อมใช้งานทันที คุ้มค่าที่สุดในราคานี้ ของแท้ ประกันศูนย์ไทย',
    },
    cardSpec: (p) => joinFilled(' | ', p.cpu, p.gpu),
    cardMeta: (p) => joinFilled(' · ', p.ram, p.brand),
    rowMeta: (p) => joinFilled(' | ', p.brand, p.usageType),
    rowChips: (p) => [
      { icon: BsCpu, label: p.cpu },
      { icon: BsGpuCard, label: p.gpu },
      { icon: BsMemory, label: p.ram },
    ],
    originalPrice: (p) => p.originalPrice,
    filters: {
      defaults: defaultPcSetFilters,
      apply: applyPcSetFilters,
      priceCeiling: PC_SET_PRICE_CEILING,
      sections: [
        { field: 'brands', title: 'Brand', defaultOpen: true, valueOf: (p) => p.brand },
        { field: 'usageTypes', title: 'Usage Type', valueOf: (p) => p.usageType },
        { field: 'cpuPlatforms', title: 'CPU Platform', valueOf: (p) => p.cpuPlatform },
      ],
    },
  },
};
