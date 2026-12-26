import type { IconType } from 'react-icons'
import { FiBox, FiCpu, FiDatabase, FiDroplet, FiGift, FiHardDrive, FiImage, FiLayers, FiMonitor, FiTag, FiThermometer, FiWind, FiZap } from 'react-icons/fi'
import type { Order } from '../types/order'

/** Same names, icons and order as the inventory menu. */
export const orderCategories: Record<string, { label: string; icon: IconType }> = {
  cpu: { label: 'ซีพียู', icon: FiCpu },
  gpu: { label: 'การ์ดจอ', icon: FiImage },
  motherboard: { label: 'เมนบอร์ด', icon: FiLayers },
  ram: { label: 'แรม', icon: FiDatabase },
  storage: { label: 'ฮาร์ดดิสก์/SSD', icon: FiHardDrive },
  psu: { label: 'พาวเวอร์ซัพพลาย', icon: FiZap },
  case: { label: 'เคส', icon: FiBox },
  air_cooler: { label: 'ซิงค์ลม', icon: FiWind },
  liquid_cooler: { label: 'ชุดน้ำ', icon: FiDroplet },
  cpu_cooler: { label: 'ชุดระบายความร้อน CPU', icon: FiThermometer },
  cooling: { label: 'พัดลม', icon: FiWind },
  promo_set: { label: 'คอมเซ็ตโปรโมชั่น', icon: FiGift },
  desktop_pc: { label: 'คอมพิวเตอร์ตั้งโต๊ะ', icon: FiMonitor },
  other: { label: 'อื่นๆ', icon: FiTag },
}

const position = Object.keys(orderCategories)

/** The part categories in an order, each once, in menu order. */
/** The menu category one order line belongs to. */
export function getItemCategory(order: Order, category: string): string {
  // Builds and upgrades call their CPU cooler slot "cooling"; in the catalog that word means case fans.
  if (category === 'cooling' && order.source !== 'cart') return 'cpu_cooler'
  return category in orderCategories ? category : 'other'
}

export function getOrderCategories(order: Order): string[] {
  const found = new Set(order.items.map((item) => getItemCategory(order, item.category)))
  return position.filter((key) => found.has(key))
}
