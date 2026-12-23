import type { ProductSummary } from './types';

/**
 * Per-category copy and card lines — the same text as the storefront's
 * frontendweb/src/components/category/categoryConfigs.ts.
 */
export interface CategoryInfo {
  title: string;
  tag: string;
  subtitle: string;
  description: string;
  /** Short spec line under the product name, e.g. "16C/32T | 4.3 - 5.7 GHz". */
  cardSpec: (p: ProductSummary) => string;
}

const s = (v: unknown) => (v === null || v === undefined || v === '' ? '' : String(v));
const join = (...parts: unknown[]) => parts.map(s).filter(Boolean).join(' | ');

export const CATEGORY_INFO: Record<string, CategoryInfo> = {
  cpu: {
    title: 'ซีพียู',
    tag: 'CPU',
    subtitle: 'The Brain of Your PC',
    description: 'พลังประมวลผลที่มากกว่า เพื่อทุกการใช้งาน เล่นเกม ทำงาน สตรีมมิ่ง ไม่มีสะดุด เลือกซีพียู Intel และ AMD ของแท้ ประกันศูนย์ไทย',
    cardSpec: (p) => join(p.cores && p.threads ? `${p.cores}C/${p.threads}T` : '', p.clock),
  },
  gpu: {
    title: 'การ์ดจอ',
    tag: 'GPU',
    subtitle: 'Power Every Frame',
    description: 'ภาพลื่นไหล คมชัด เฟรมเรตสูง เพื่อทุกการเล่นเกมและงานกราฟิก เลือกการ์ดจอ NVIDIA และ AMD ของแท้ ประกันศูนย์ไทย',
    cardSpec: (p) => join(p.memorySize, p.boostClock),
  },
  motherboard: {
    title: 'เมนบอร์ด',
    tag: 'MOTHERBOARD',
    subtitle: 'The Foundation of Your Build',
    description: 'รองรับซีพียูและอุปกรณ์รุ่นใหม่ล่าสุด เสถียร ทนทาน ขยายได้เต็มศักยภาพ เลือกเมนบอร์ดของแท้ ประกันศูนย์ไทย',
    cardSpec: (p) => join(p.socket, p.chipset, p.memoryType),
  },
  ram: {
    title: 'แรม',
    tag: 'RAM',
    subtitle: 'Speed Up Every Task',
    description: 'เพิ่มความเร็วในการประมวลผล รองรับมัลติทาสก์ได้ลื่นไหล เลือกแรม DDR4 และ DDR5 ของแท้ ประกันศูนย์ไทย',
    cardSpec: (p) => join([s(p.capacity), s(p.memoryType)].filter(Boolean).join(' '), p.speed),
  },
  storage: {
    title: 'ฮาร์ดดิสก์ และ เอสเอสดี',
    tag: 'STORAGE',
    subtitle: 'Store More, Load Faster',
    description: 'บันทึกข้อมูลได้มากขึ้น เปิดไฟล์และเกมได้เร็วขึ้น เลือก SSD และ HDD ของแท้ ประกันศูนย์ไทย',
    cardSpec: (p) => join(p.capacity, p.readSpeed),
  },
  psu: {
    title: 'พาวเวอร์ซัพพลาย',
    tag: 'PSU',
    subtitle: 'Reliable Power, Every Time',
    description: 'จ่ายไฟเสถียร ปลอดภัย รองรับการ์ดจอและซีพียูรุ่นใหม่ เลือกพาวเวอร์ซัพพลายของแท้ ประกันศูนย์ไทย',
    cardSpec: (p) => join(p.wattage, p.certification),
  },
  case: {
    title: 'เคส',
    tag: 'CASE',
    subtitle: 'Build the Perfect Home',
    description: 'ระบายอากาศดี พื้นที่ติดตั้งครบ ดีไซน์สวยงาม เลือกเคสของแท้ ประกันศูนย์ไทย',
    cardSpec: (p) => join(p.caseType, p.sidePanel),
  },
  'air-cooler': {
    title: 'ซิงค์ลม',
    tag: 'AIR COOLER',
    subtitle: 'Quiet, Simple, Reliable',
    description: 'ชุดระบายความร้อน CPU แบบลม ติดตั้งง่าย ดูแลง่าย เช็กซ็อกเก็ตที่รองรับได้ในทุกรุ่น ประกันศูนย์ไทย',
    cardSpec: (p) => join(p.type, p.fanSize),
  },
  'liquid-cooler': {
    title: 'ชุดน้ำ',
    tag: 'LIQUID COOLER',
    subtitle: 'Stay Cool Under Pressure',
    description: 'ชุดระบายความร้อน CPU แบบน้ำ เย็นและเงียบ รองรับการโอเวอร์คล็อก เช็กซ็อกเก็ตและขนาดหม้อน้ำได้ในทุกรุ่น ประกันศูนย์ไทย',
    cardSpec: (p) => join(p.type, p.fanSize),
  },
  cooling: {
    title: 'พัดลม',
    tag: 'FAN',
    subtitle: 'Keep the Air Moving',
    description: 'พัดลมระบายความร้อนสำหรับเคส เพิ่มการไหลเวียนอากาศ เงียบ และมีไฟ ARGB ให้เลือก ประกันศูนย์ไทย',
    cardSpec: (p) => join(p.type, p.fanSize),
  },
  'desktop-pc': {
    title: 'คอมพิวเตอร์ตั้งโต๊ะ',
    tag: 'DESKTOP PC',
    subtitle: 'Ready to Play, Ready to Work',
    description: 'คอมพิวเตอร์ตั้งโต๊ะประกอบพร้อมใช้งาน เลือกสเปคที่เหมาะกับคุณ ทั้งเล่นเกม ทำงาน และสร้างสรรค์ผลงาน ของแท้ ประกันศูนย์ไทย',
    cardSpec: (p) => join(p.cpu, p.gpu),
  },
  'pc-sets': {
    title: 'คอมพิวเตอร์เซตโปรโมชั่น',
    tag: 'PROMOTION',
    subtitle: 'Great Specs, Better Price',
    description: 'คอมพิวเตอร์เซตจัดโปรราคาพิเศษ สเปคครบ พร้อมใช้งานทันที คุ้มค่าที่สุดในราคานี้ ของแท้ ประกันศูนย์ไทย',
    cardSpec: (p) => join(p.cpu, p.gpu),
  },
};

/** Spec line for a card; '' when the category is unknown or the fields are missing. */
export function cardSpec(category: string, product: ProductSummary): string {
  try {
    return CATEGORY_INFO[category]?.cardSpec(product) ?? '';
  } catch {
    return '';
  }
}
