import type { IconType } from 'react-icons';
import { BsCpu, BsDeviceSsd, BsFan, BsGpuCard, BsMotherboard, BsPlug } from 'react-icons/bs';
import { PiComputerTower } from 'react-icons/pi';

export interface SpecCheckStep {
  id: string;
  title: string;
  icon: IconType;
  /** What to note down for this part. */
  lookFor: string;
  /** How to find it, in order. */
  steps: string[];
  /** Optional shortcut or tip shown under the steps. */
  tip?: string;
}

/**
 * Built-in text version of the "how to check your PC spec" guide. The page shows it when an admin
 * hasn't uploaded any poster yet, so the link from the PC-upgrade page is never a blank page.
 */
export const specCheckSteps: SpecCheckStep[] = [
  {
    id: 'cpu-ram',
    title: 'CPU และ RAM',
    icon: BsCpu,
    lookFor: 'รุ่น CPU, ความจุ RAM (GB), ความเร็ว (MHz) และจำนวนช่องที่ใช้อยู่',
    steps: [
      'กด Ctrl + Shift + Esc เพื่อเปิด Task Manager',
      'ไปที่แท็บ Performance (ประสิทธิภาพ)',
      'กด CPU ดูชื่อรุ่นที่มุมขวาบน และจำนวน Cores / Logical processors',
      'กด Memory ดูความจุรวม, Speed และ Slots used (เช่น 2 of 4)',
    ],
    tip: 'ดูแบบย่อได้ที่ Settings → System → About',
  },
  {
    id: 'gpu',
    title: 'การ์ดจอ (GPU)',
    icon: BsGpuCard,
    lookFor: 'ชื่อรุ่นการ์ดจอ และหน่วยความจำการ์ดจอ (VRAM)',
    steps: [
      'เปิด Task Manager → Performance → GPU ดูชื่อรุ่นที่มุมขวาบน',
      'หรือกด Win + R พิมพ์ dxdiag แล้วกด Enter',
      'ไปที่แท็บ Display ดูชื่อการ์ดและ Display Memory (VRAM)',
    ],
    tip: 'ถ้าเห็น 2 ตัว (เช่น Intel UHD + NVIDIA) ให้จดตัวที่แยกเป็นการ์ดจอ',
  },
  {
    id: 'motherboard',
    title: 'เมนบอร์ด',
    icon: BsMotherboard,
    lookFor: 'ยี่ห้อและรุ่นเมนบอร์ด (ใช้เช็ก Socket และชิปเซ็ตว่ารองรับ CPU/RAM ใหม่ไหม)',
    steps: [
      'กด Win + R พิมพ์ msinfo32 แล้วกด Enter',
      'ดูบรรทัด BaseBoard Manufacturer (ยี่ห้อ) และ BaseBoard Product (รุ่น)',
    ],
    tip: 'ถ้าขึ้นว่า Not Available ให้ใช้โปรแกรม CPU-Z แท็บ Mainboard',
  },
  {
    id: 'storage',
    title: 'SSD / ฮาร์ดดิสก์',
    icon: BsDeviceSsd,
    lookFor: 'ประเภท (SSD หรือ HDD), ความจุ และจำนวนไดรฟ์',
    steps: [
      'เปิด Task Manager → Performance → Disk 0, Disk 1, ...',
      'ดูชื่อรุ่นที่มุมขวาบน และ Type ว่าเป็น SSD หรือ HDD',
      'ดูความจุได้ที่ Capacity',
    ],
  },
  {
    id: 'psu',
    title: 'พาวเวอร์ซัพพลาย (PSU)',
    icon: BsPlug,
    lookFor: 'กำลังไฟ (W) และมาตรฐาน 80 Plus',
    steps: [
      'PSU เช็กจากโปรแกรมไม่ได้ ต้องดูจากตัวเครื่อง',
      'ปิดเครื่องและถอดปลั๊กก่อนทุกครั้ง แล้วเปิดฝาข้างเคส',
      'ดูสติกเกอร์ข้าง PSU จะมียี่ห้อ, รุ่น และกำลังไฟ เช่น 650W 80 Plus Bronze',
    ],
    tip: 'ถ้าไม่สะดวกเปิดเคส ดูจากใบเสร็จหรือกล่องตอนซื้อก็ได้',
  },
  {
    id: 'case',
    title: 'เคส',
    icon: PiComputerTower,
    lookFor: 'ยี่ห้อ/รุ่นเคส หรือขนาดโดยประมาณ (ATX, Micro-ATX, Mini-ITX)',
    steps: [
      'ดูชื่อยี่ห้อหน้าเคสหรือกล่องเดิม แล้วค้นสเปกรุ่นนั้น',
      'ถ้าไม่รู้รุ่น ให้วัดความสูง × กว้าง × ลึก ของเคส',
      'ถ้าจะเปลี่ยนการ์ดจอ ให้วัดความยาวพื้นที่ว่างในเคสไว้ด้วย',
    ],
  },
  {
    id: 'cooler',
    title: 'ชุดระบายความร้อน CPU',
    icon: BsFan,
    lookFor: 'ประเภท (ซิงค์ลม หรือ ชุดน้ำ) และขนาดหม้อน้ำ เช่น 240 / 360 มม.',
    steps: [
      'เปิดฝาข้างเคสแล้วดูที่ตัว CPU',
      'ถ้าเป็นฮีตซิงก์กับพัดลมอยู่บน CPU คือซิงค์ลม',
      'ถ้ามีท่อต่อไปหม้อน้ำ คือชุดน้ำ ให้นับพัดลมบนหม้อน้ำ (2 ตัว = 240 มม., 3 ตัว = 360 มม.)',
    ],
  },
];

/** Quick shortcuts shown above the step cards. */
export const specCheckShortcuts = [
  { keys: 'Ctrl + Shift + Esc', label: 'Task Manager', detail: 'CPU, RAM, GPU, SSD' },
  { keys: 'Win + R → dxdiag', label: 'DirectX Diagnostic', detail: 'การ์ดจอ' },
  { keys: 'Win + R → msinfo32', label: 'System Information', detail: 'เมนบอร์ด' },
];
