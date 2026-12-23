import {
  ChipArt,
  DesktopSetArt,
  FanArt,
  GpuArt,
  MonitorUpArt,
  RamArt,
  ToolsArt,
  TowerArt,
  type PromoArtComponent,
} from '../components/home/promoArt';

/**
 * One campaign in a mini promo slider. Shaped so it can later come from the backend: swap `art` and
 * `gradient` for an `image` URL and the banner shows the photo (object-cover) instead.
 */
export interface MiniPromoSlide {
  id: string;
  badge: string;
  /**
   * Heading. A '|' marks where it may wrap on narrow screens (it is not shown), so Thai words such as
   * "โปรโมชั่น" never break in the middle. Without '|' the browser decides.
   */
  title: string;
  subtitle: string;
  linkLabel: string;
  /** An existing route. */
  to: string;
  /** Tailwind gradient classes used when there is no image. */
  gradient: string;
  art: PromoArtComponent;
  image?: string;
}

// Left box: parts. Right box: ready-made PCs. Each box has its own list (counts may differ).
export const leftMiniPromoSlides: MiniPromoSlide[] = [
  {
    id: 'gpu',
    badge: 'GRAPHICS CARD',
    title: 'การ์ดจอ|รุ่นใหม่',
    subtitle: 'เล่นเกมลื่น ทำงานกราฟิกได้เต็มที่',
    linkLabel: 'ดูการ์ดจอ',
    to: '/category/gpu',
    gradient: 'from-[#450A0A] via-[#991B1B] to-[#DC2626]',
    art: GpuArt,
  },
  {
    id: 'cpu',
    badge: 'PROCESSOR',
    title: 'ซีพียู|แรงทุกงาน',
    subtitle: 'เลือก Intel หรือ AMD ให้เหมาะกับงานของคุณ',
    linkLabel: 'ดูซีพียู',
    to: '/category/cpu',
    gradient: 'from-[#09090B] via-[#18181B] to-[#3F3F46]',
    art: ChipArt,
  },
  {
    id: 'ram',
    badge: 'MEMORY',
    title: 'แรม|เพิ่มความลื่น',
    subtitle: 'เปิดหลายโปรแกรมพร้อมกันได้สบาย',
    linkLabel: 'ดูแรม',
    to: '/category/ram',
    gradient: 'from-[#1E1B4B] via-[#312E81] to-[#4338CA]',
    art: RamArt,
  },
  {
    id: 'cooling',
    badge: 'COOLING',
    title: 'ระบบระบาย|ความร้อน',
    subtitle: 'ซิงค์ลม ชุดน้ำ และพัดลม',
    linkLabel: 'ดูพัดลม',
    to: '/category/cooling',
    gradient: 'from-[#042F2E] via-[#115E59] to-[#0F766E]',
    art: FanArt,
  },
];

export const rightMiniPromoSlides: MiniPromoSlide[] = [
  {
    id: 'desktop-pc',
    badge: 'DESKTOP PC',
    title: 'คอมพิวเตอร์|ตั้งโต๊ะ',
    subtitle: 'ประกอบเสร็จ พร้อมใช้งานทันที',
    linkLabel: 'ดูคอมตั้งโต๊ะ',
    to: '/category/desktop-pc',
    gradient: 'from-[#0B1220] via-[#172554] to-[#1D4ED8]',
    art: TowerArt,
  },
  {
    id: 'pc-sets',
    badge: 'PC SET PROMOTION',
    title: 'คอมพิวเตอร์เซต|โปรโมชั่น',
    subtitle: 'จัดชุดมาให้แล้ว เลือกตามงบได้เลย',
    linkLabel: 'ดูคอมเซต',
    to: '/category/pc-sets',
    gradient: 'from-[#7F1D1D] via-[#B91C1C] to-[#EA580C]',
    art: DesktopSetArt,
  },
  {
    id: 'upgrade',
    badge: 'PC UPGRADE',
    title: 'อัปเกรดคอม|เครื่องเดิม',
    subtitle: 'วิเคราะห์สเปคและแนะนำชิ้นส่วนที่ควรเปลี่ยน',
    linkLabel: 'เริ่มวิเคราะห์',
    to: '/upgrade-pc',
    gradient: 'from-[#18181B] via-[#27272A] to-[#52525B]',
    art: MonitorUpArt,
  },
  {
    id: 'pc-builder',
    badge: 'PC BUILDER',
    title: 'จัดสเปค|คอมเอง',
    subtitle: 'เลือกชิ้นส่วนเอง พร้อมเช็คว่าใช้ร่วมกันได้',
    linkLabel: 'เริ่มจัดสเปค',
    to: '/build',
    gradient: 'from-[#022C22] via-[#065F46] to-[#059669]',
    art: ToolsArt,
  },
];
