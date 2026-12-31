import type { IconType } from 'react-icons';
import { BsCpu, BsGpuCard, BsMemory } from 'react-icons/bs';
import type { CategoryProductMap } from '../catalog/catalog';

export type GuideCategory = 'gpu' | 'cpu' | 'ram';

/** A suggestion group. Products, prices and counts always come from the shop's live stock, never from this file. */
export interface GuidePick<K extends GuideCategory> {
  title: string;
  suits: string;
  match: (product: CategoryProductMap[K]) => boolean;
  /** One card per value, so a group shows different models instead of four versions of one. */
  variant: (product: CategoryProductMap[K]) => string;
}

export interface UpgradeGuide<K extends GuideCategory = GuideCategory> {
  id: string;
  category: K;
  categoryName: string;
  icon: IconType;
  /** `\n` marks the line break on the card (max 2 lines). */
  title: string;
  description: string;
  gradient: string;
  tips: { title: string; text: string }[];
  picks: GuidePick<K>[];
  checklist: string[];
}

const plain = (text: string) => text.replace(/[™®]/g, '').replace(/\s+/g, ' ').trim();
const gpuModel = (p: CategoryProductMap['gpu']) => plain(p.model);
const isGpu = (pattern: RegExp) => (p: CategoryProductMap['gpu']) => pattern.test(gpuModel(p));
const gb = (p: CategoryProductMap['ram']) => Number(/(\d+)\s*GB/i.exec(p.capacity)?.[1] ?? 0);
const ramVariant = (p: CategoryProductMap['ram']) => `${plain(p.capacity)} ${p.memoryType} ${p.speed}`;
const isX3d = (p: CategoryProductMap['cpu']) => /X3D/i.test(p.name);
const isWorkstation = (p: CategoryProductMap['cpu']) => /threadripper/i.test(p.name);
/** "CPU (ซีพียู) AMD AM5 RYZEN 7 7800X3D 4.2 GHz ..." -> "7800X3D": boxed and tray versions count as one. */
const cpuVariant = (p: CategoryProductMap['cpu']) =>
  /(?:RYZEN \d+|CORE I\d-?|ULTRA \d)[\s-]*([\w]+(?: PLUS)?)/i.exec(p.name)?.[1]?.toUpperCase() ?? p.name;

const gpuGuide: UpgradeGuide<'gpu'> = {
  id: 'gpu',
  category: 'gpu',
  categoryName: 'การ์ดจอ',
  icon: BsGpuCard,
  title: 'วิธีเลือกการ์ดจอ\nให้เหมาะกับการใช้งาน',
  description: 'เริ่มจากความละเอียดจอที่ใช้ แล้วค่อยดูงบ จะได้การ์ดจอที่พอดี ไม่จ่ายเกินและไม่คอขวด',
  gradient: 'from-ink-light via-chrome to-chrome-deep',
  tips: [
    { title: 'ดูความละเอียดจอก่อน', text: 'จอ Full HD ไม่จำเป็นต้องใช้การ์ดจอตัวท็อป แต่ถ้าใช้จอ 1440p หรือ 4K การ์ดจอคือชิ้นที่ควรลงงบมากที่สุด' },
    { title: 'หน่วยความจำ (VRAM)', text: '8GB พอสำหรับเกม Full HD ส่วนใหญ่ ถ้าเล่น 1440p ขึ้นไป เปิดกราฟิกสูง หรือทำงาน 3D และ AI ควรมองที่ 12–16GB' },
    { title: 'เช็กพาวเวอร์ซัพพลาย', text: 'การ์ดจอแต่ละรุ่นระบุกำลังไฟขั้นต่ำของ PSU ไว้ในหน้าสินค้า ถ้าของเดิมไม่ถึงต้องเปลี่ยน PSU พร้อมกัน' },
    { title: 'วัดพื้นที่ในเคส', text: 'การ์ดจอรุ่นใหม่ยาวและหนาหลายสล็อต เทียบความยาวการ์ดกับพื้นที่ที่เคสรองรับก่อนสั่งซื้อ' },
  ],
  picks: [
    { title: 'เกม Full HD และใช้งานทั่วไป', suits: 'เกมออนไลน์ เกมทั่วไปที่ปรับกราฟิกกลาง และงานตัดต่อเบา ๆ', match: isGpu(/RTX 3050|RTX 3060|RTX 5050|RX 7600|RX 9050|RX 6500/i), variant: gpuModel },
    { title: 'Full HD ปรับสูง ถึง 1440p', suits: 'เกมใหม่ ๆ ที่อยากเปิดกราฟิกสูง จอรีเฟรชเรตสูง และงานตัดต่อวิดีโอ', match: isGpu(/RTX 5060|RX 9060/i), variant: (p) => `${gpuModel(p)} ${p.memorySize}` },
    { title: '1440p แบบลื่น ๆ', suits: 'เล่นเกมจอ 1440p เป็นหลัก หรือทำงาน 3D เป็นประจำ', match: isGpu(/RTX 5070$|RX 9070$/i), variant: (p) => `${gpuModel(p)} ${p.brand}` },
    { title: '4K งานเรนเดอร์ และงาน AI', suits: 'จอ 4K งานเรนเดอร์หนัก หรือรันโมเดล AI ในเครื่องที่ต้องใช้ VRAM มาก', match: isGpu(/RTX 5070 Ti|RTX 5080|RTX 5090|RX 9070 XT/i), variant: gpuModel },
  ],
  checklist: ['กำลังไฟ PSU ถึงตามที่การ์ดจอต้องการ', 'มีหัวต่อไฟเลี้ยงการ์ดจอตรงรุ่น', 'ความยาวการ์ดไม่เกินที่เคสรองรับ', 'ซีพียูไม่เก่าเกินไปจนดึงประสิทธิภาพการ์ดจอลง'],
};

const cpuGuide: UpgradeGuide<'cpu'> = {
  id: 'cpu',
  category: 'cpu',
  categoryName: 'ซีพียู',
  icon: BsCpu,
  title: 'เปรียบเทียบ CPU ยอดนิยม\nสำหรับเกมเมอร์',
  description: 'ซีพียูต้องตรงซ็อกเก็ตกับเมนบอร์ด เช็กข้อนี้ก่อน แล้วเลือกจากเกมและงานที่ทำ',
  gradient: 'from-ink-light via-chrome to-chrome-deep',
  tips: [
    { title: 'ซ็อกเก็ตต้องตรงกับเมนบอร์ด', text: 'AM4 ใช้แรม DDR4, AM5 และ LGA1851 ใช้ DDR5 ส่วน LGA1700 มีทั้งบอร์ด DDR4 และ DDR5 ถ้าเปลี่ยนซ็อกเก็ตต้องเปลี่ยนเมนบอร์ดด้วย' },
    { title: 'เล่นเกมเน้นแคช ไม่ใช่แค่จำนวนคอร์', text: 'Ryzen ตระกูล X3D มีแคช L3 ขนาดใหญ่ซึ่งช่วยเรื่องเฟรมเรตในเกม ส่วนงานเรนเดอร์และสตรีมไปด้วยจะได้ประโยชน์จากจำนวนคอร์มากกว่า' },
    { title: 'รหัส F ไม่มีกราฟิกในตัว', text: 'รุ่นที่ลงท้ายด้วย F เช่น 12400F หรือ 7500F ต้องมีการ์ดจอแยก ถ้ายังไม่มีการ์ดจอให้เลือกรุ่นที่ไม่มี F หรือรุ่น G' },
    { title: 'TRAY กับ BOX ต่างกันที่แพ็กเกจ', text: 'ตัวซีพียูเหมือนกัน แต่ TRAY ไม่มีกล่องและปกติไม่มีพัดลมแถม ควรเผื่องบชุดระบายความร้อน และดูระยะประกันในหน้าสินค้า' },
  ],
  picks: [
    { title: 'เริ่มต้นเล่นเกม', suits: 'เกมออนไลน์และเกม Full HD คู่กับการ์ดจอระดับเริ่มต้นถึงกลาง', match: (p) => !isX3d(p) && p.price < 6500, variant: cpuVariant },
    { title: 'เล่นเกมและทำงานไปด้วย', suits: 'เล่นเกมพร้อมสตรีม ตัดต่อวิดีโอ หรือเปิดหลายโปรแกรมพร้อมกัน', match: (p) => !isX3d(p) && !isWorkstation(p) && p.price >= 6500, variant: cpuVariant },
    { title: 'เน้นเฟรมเรตสูงสุด (X3D)', suits: 'เกมแข่งขันและจอรีเฟรชเรตสูง คู่กับการ์ดจอระดับสูง', match: isX3d, variant: cpuVariant },
  ],
  checklist: ['ซ็อกเก็ตตรงกับเมนบอร์ดที่ใช้อยู่', 'อัปเดต BIOS เมนบอร์ดให้รองรับซีพียูรุ่นใหม่', 'ชุดระบายความร้อนรองรับซ็อกเก็ตและความร้อนของรุ่นนั้น', 'รุ่นที่ลงท้าย F ต้องมีการ์ดจอแยก'],
};

const ramGuide: UpgradeGuide<'ram'> = {
  id: 'ram',
  category: 'ram',
  categoryName: 'แรม',
  icon: BsMemory,
  title: 'เลือก RAM อย่างไร\nให้คุ้มค่าและแรงพอ',
  description: 'เลือกชนิดให้ตรงกับเมนบอร์ด ความจุให้พอกับงาน แล้วค่อยดูความเร็ว',
  gradient: 'from-ink-light via-chrome to-chrome-deep',
  tips: [
    { title: 'DDR4 กับ DDR5 ใช้แทนกันไม่ได้', text: 'ร่องเสียบคนละตำแหน่ง ต้องดูว่าเมนบอร์ดรองรับชนิดไหน เช่น AM4 ใช้ DDR4 ส่วน AM5 ใช้ DDR5' },
    { title: 'ความจุเท่าไรถึงพอ', text: '16GB พอสำหรับใช้งานทั่วไปและเกมส่วนใหญ่ 32GB เหมาะกับเกมใหม่และงานตัดต่อ ส่วน 64GB ขึ้นไปสำหรับงานวิดีโอและ 3D ขนาดใหญ่' },
    { title: 'ซื้อเป็นคู่ดีกว่าแถวเดียว', text: 'แรม 2 แถวทำงานแบบ Dual Channel ได้ รับส่งข้อมูลได้มากกว่าแถวเดียวที่ความจุเท่ากัน เห็นผลชัดกับเครื่องที่ใช้กราฟิกในซีพียู' },
    { title: 'ความเร็วต้องเปิดใช้เอง', text: 'แรมความเร็วสูงมักต้องเปิดโปรไฟล์ XMP หรือ EXPO ใน BIOS ก่อน ไม่อย่างนั้นจะวิ่งที่ความเร็วพื้นฐาน' },
  ],
  picks: [
    { title: 'อัปเกรดเครื่องเดิมที่ใช้ DDR4', suits: 'เครื่อง AM4 หรือ Intel ที่ใช้บอร์ด DDR4 เพิ่มความจุโดยไม่ต้องเปลี่ยนเมนบอร์ด', match: (p) => p.memoryType === 'DDR4', variant: ramVariant },
    { title: 'DDR5 สำหรับใช้งานทั่วไปและเล่นเกม', suits: 'เครื่อง AM5, LGA1851 หรือ LGA1700 ที่ใช้บอร์ด DDR5', match: (p) => p.memoryType === 'DDR5' && gb(p) <= 32, variant: ramVariant },
    { title: 'DDR5 ความจุสูงสำหรับงานหนัก', suits: 'ตัดต่อวิดีโอความละเอียดสูง งาน 3D และเปิดเครื่องเสมือนหลายตัว', match: (p) => p.memoryType === 'DDR5' && gb(p) >= 64, variant: ramVariant },
  ],
  checklist: ['ชนิดแรมตรงกับเมนบอร์ด (DDR4 หรือ DDR5)', 'ความจุรวมไม่เกินที่เมนบอร์ดรองรับ', 'มีช่องเสียบแรมว่างพอ', 'ถ้าใส่เพิ่มกับของเดิม ควรใช้รุ่นและความเร็วเดียวกัน'],
};

export const upgradeGuides = [gpuGuide, cpuGuide, ramGuide] as unknown as UpgradeGuide[];

const PICKS_PER_GROUP = 4;

/** The group's in-stock products in the shop: the cheapest of each variant, how many there are, and the lowest price. */
export function resolvePick<K extends GuideCategory>(pick: GuidePick<K>, products: CategoryProductMap[K][]) {
  const inStock = products.filter((p) => p.inStock && pick.match(p)).sort((a, b) => a.price - b.price);
  const seen = new Set<string>();
  const shown = inStock.filter((p) => {
    const key = pick.variant(p);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  return { count: inStock.length, fromPrice: inStock[0]?.price ?? 0, shown: shown.slice(0, PICKS_PER_GROUP) };
}
