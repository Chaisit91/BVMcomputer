import { locale } from '../i18n'
import { api } from '../lib/api'
import { getItemCategory, orderCategories } from '../lib/orderCategory'
import { getRequestStage } from '../lib/requestStage'
import { getOrders, getOrderTotal } from './order.service'
import { getUnreadChatSummary } from './chat.service'
import { getAnnouncements } from './announcement.service'
import { getCustomBuilds } from './customBuild.service'
import { getComputerUpgrades } from './computerUpgrade.service'
import type {
  ActionItem,
  AnnouncementBrief,
  CategoryStat,
  DashboardData,
  LowStockItem,
  RecentOrder,
  SalesTrendPoint,
  StatCardData,
  TopProduct,
} from '../types/dashboard'
import type { Announcement } from '../types/announcement'
import type { CustomBuild } from '../types/customBuild'
import type { ComputerUpgrade } from '../types/computerUpgrade'
import type { ChatUnreadSummary } from '../types/chat'

// ponytail: aggregated client-side from the existing list endpoints instead of
// building dedicated backend analytics routes — this app has no historical
// stats table, so period-over-period `change` numbers have no real baseline
// and are reported as 0 rather than fabricated. Fetching every order/product
// list on every dashboard load doesn't scale past a small catalog/order
// volume; upgrade to real backend aggregation (and a stats-snapshot table for
// genuine trend/change numbers) if that becomes the bottleneck.

interface RawCatalogItem {
  id: string
  name: string
  stock: number
  status: string
}

type Orders = Awaited<ReturnType<typeof getOrders>>
type Catalog = { def: (typeof CATEGORY_DEFS)[number]; items: RawCatalogItem[] }[]

const CATEGORY_DEFS: { id: string; category: string; name: string }[] = [
  { id: 'cpu', category: 'cpu', name: 'ซีพียู (CPU)' },
  { id: 'gpu', category: 'gpu', name: 'การ์ดจอ (GPU)' },
  { id: 'motherboard', category: 'motherboard', name: 'เมนบอร์ด (Motherboard)' },
  { id: 'ram', category: 'ram', name: 'แรม (RAM)' },
  { id: 'storage', category: 'storage', name: 'ฮาร์ดดิสก์/เอสเอสดี' },
  { id: 'psu', category: 'psu', name: 'พาวเวอร์ซัพพลาย' },
  { id: 'case', category: 'case', name: 'เคส (Case)' },
  { id: 'air-cooler', category: 'air_cooler', name: 'ซิงค์ลม' },
  { id: 'liquid-cooler', category: 'liquid_cooler', name: 'ชุดน้ำ' },
  { id: 'cooling', category: 'cooling', name: 'พัดลม' },
  { id: 'promo-sets', category: 'promo_set', name: 'คอมเซ็ตโปรโมชั่น' },
]

function isLowStock(status: string) {
  return status === 'low_stock' || status === 'out_of_stock'
}

export async function loadAllCatalogItems(): Promise<Catalog> {
  const { data } = await api.get<(RawCatalogItem & { category: string })[]>('/dashboard/products')
  return CATEGORY_DEFS.map((def) => ({ def, items: data.filter((item) => item.category === def.category) }))
}

// Every stat below reads from the SAME catalog/orders fetch (loaded once in getDashboardData).

const baht = (value: number) => `฿${Math.round(value).toLocaleString()}`

/** Counts as sold only once the money is in: a cancelled or unpaid order is not income. */
const isIncome = (order: Orders[number]) =>
  order.orderStatus !== 'cancelled' && (order.paymentStatus === 'paid' || (order.orderStatus === 'completed' && order.paymentStatus === 'pending'))

const income = (orders: Orders) => orders.filter(isIncome).reduce((sum, order) => sum + getOrderTotal(order), 0)

const stageOf = (order: Orders[number]) =>
  getRequestStage({
    cancelled: false,
    ready: true,
    order: { id: order.id, status: order.orderStatus, paymentStatus: order.paymentStatus, paymentMethod: order.paymentMethod, slipSent: !!order.paymentSlipFilename },
  })

const sameMonth = (at: string, month: Date) => {
  const date = new Date(at)
  return date.getFullYear() === month.getFullYear() && date.getMonth() === month.getMonth()
}

function computeStats(catalog: Catalog, orders: Orders): StatCardData[] {
  const now = new Date()
  const today = orders.filter((order) => new Date(order.orderedAt).toDateString() === now.toDateString())
  const thisMonth = orders.filter((order) => sameMonth(order.orderedAt, now))
  const unpaid = orders.filter((order) => ['awaiting_payment', 'check_slip'].includes(stageOf(order)))
  const products = catalog.flatMap(({ items }) => items)
  const out = products.filter((item) => item.status === 'out_of_stock').length
  const low = products.filter((item) => item.status === 'low_stock').length

  return [
    { id: 'sales', label: 'ยอดขายวันนี้', value: baht(income(today)), note: `เดือนนี้ ${baht(income(thisMonth))}`, href: '/manage/orders' },
    { id: 'orders', label: 'คำสั่งซื้อวันนี้', value: `${today.length} รายการ`, note: `เดือนนี้ ${thisMonth.length} รายการ`, href: '/manage/orders' },
    { id: 'unpaid', label: 'เงินที่รอลูกค้าชำระ', value: baht(unpaid.reduce((sum, order) => sum + getOrderTotal(order), 0)), note: `จาก ${unpaid.length} คำสั่งซื้อ`, href: '/manage/orders' },
    { id: 'stock', label: 'สินค้าหมดสต็อก', value: `${out} รายการ`, note: `ใกล้หมดอีก ${low} รายการ`, href: '/inventory/promo-sets', alert: out > 0 },
  ]
}

export function computeCategories(catalog: Catalog): CategoryStat[] {
  return catalog.map(({ def, items }) => {
    const low = items.filter((item) => item.status === 'low_stock').length
    const out = items.filter((item) => item.status === 'out_of_stock').length
    return { id: def.id, name: def.name, ready: items.length - low - out, low, out }
  })
}

// "Needs action today" — distinct from the read-only stats above: unread
// customer chats, computer-upgrade items nobody has verified yet, and new
// custom-build requests nobody has picked up. Each count === 0 just drops
// out of the rendered list (see ActionQueueList).
export function computeInventoryActionItems(upgrades: ComputerUpgrade[], builds: CustomBuild[]): ActionItem[] {
  // Requests, not parts, and only the ones still open: finished or cancelled ones need nothing more.
  const pendingVerifications = upgrades.filter(
    (u) => !u.orderId && u.status !== 'completed' && u.status !== 'cancelled' && u.items.some((item) => !item.verifiedByAdmin),
  ).length
  const newBuilds = builds.filter((b) => b.status === 'pending').length

  return [
    { id: 'upgrade-verify', label: 'รายการอัปเกรดที่ยังไม่ตรวจสอบ', count: pendingVerifications, href: '/inventory/computer-upgrade', tone: 'normal' },
    { id: 'new-builds', label: 'คำขอสั่งประกอบคอมใหม่', count: newBuilds, href: '/inventory/custom-build', tone: 'normal' },
  ]
}

export function computeOrderActionItems(orders: Orders): ActionItem[] {
  const stages = orders.map(stageOf)
  return [
    { id: 'slips', label: 'สลิปโอนเงินที่ต้องตรวจ', count: stages.filter((stage) => stage === 'check_slip').length, href: '/manage/orders', tone: 'urgent' },
    { id: 'to-ship', label: 'คำสั่งซื้อที่ต้องจัดส่ง', count: stages.filter((stage) => stage === 'to_ship' || stage === 'cod_to_ship').length, href: '/manage/orders', tone: 'urgent' },
  ]
}

export function computeActionItems(unread: ChatUnreadSummary, upgrades: ComputerUpgrade[], builds: CustomBuild[]): ActionItem[] {
  return [
    { id: 'chats', label: 'แชทลูกค้าที่ยังไม่ได้ตอบ', count: unread.total, href: '/manage/chats', tone: 'urgent' },
    ...computeInventoryActionItems(upgrades, builds),
  ]
}

export function computeLatestAnnouncements(announcements: Announcement[]): AnnouncementBrief[] {
  return [...announcements]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 3)
    .map((a) => ({ id: a.id, authorName: a.authorName, content: a.content, department: a.department, createdAt: a.createdAt }))
}

const THAI_WEEKDAYS = ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส']
const THAI_MONTHS = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.']

function computeWeeklyTrend(orders: Orders): SalesTrendPoint[] {
  const now = new Date()
  const days: SalesTrendPoint[] = []
  for (let i = 6; i >= 0; i--) {
    const day = new Date(now)
    day.setDate(now.getDate() - i)
    const dayStr = day.toDateString()
    const value = income(orders.filter((o) => new Date(o.orderedAt).toDateString() === dayStr))
    days.push({ label: THAI_WEEKDAYS[day.getDay()], value })
  }
  return days
}

function computeMonthlyTrend(orders: Orders): SalesTrendPoint[] {
  const now = new Date()
  const months: SalesTrendPoint[] = []
  for (let i = 11; i >= 0; i--) {
    const month = new Date(now.getFullYear(), now.getMonth() - i, 1)
    const value = income(orders.filter((order) => sameMonth(order.orderedAt, month)))
    months.push({ label: THAI_MONTHS[month.getMonth()], value })
  }
  return months
}

export function computeRecentOrders(orders: Orders): RecentOrder[] {
  return [...orders]
    .sort((a, b) => new Date(b.orderedAt).getTime() - new Date(a.orderedAt).getTime())
    .slice(0, 5)
    .map((o) => ({
      id: o.id,
      code: o.orderCode,
      customer: o.customerName,
      item: o.items[0] ? o.items[0].name + (o.items.length > 1 ? ` และอีก ${o.items.length - 1} รายการ` : '') : '-',
      total: getOrderTotal(o),
      status: o.orderStatus,
      paid: o.paymentStatus === 'paid',
      date: new Date(o.orderedAt).toLocaleString(locale(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }),
    }))
}

export function computeLowStock(catalog: Catalog): LowStockItem[] {
  return catalog
    .flatMap(({ def, items }) => items.filter((item) => isLowStock(item.status)).map((item) => ({ def, item })))
    .sort((a, b) => a.item.stock - b.item.stock)
    .slice(0, 5)
    .map(({ def, item }) => ({ id: item.id, name: item.name, category: def.name, remaining: item.stock, href: `/inventory/${def.id}/${item.id}/edit` }))
}

function computeTopProducts(catalog: Catalog, orders: Orders): TopProduct[] {
  const stockByName = new Map(catalog.flatMap((c) => c.items).map((item) => [item.name, item.status]))

  const totals = new Map<string, { name: string; category: string; sold: number; revenue: number }>()
  const now = new Date()
  for (const order of orders.filter((o) => isIncome(o) && sameMonth(o.orderedAt, now))) {
    for (const item of order.items) {
      const key = `${item.name}::${item.category}`
      const current = totals.get(key) ?? { name: item.name, category: orderCategories[getItemCategory(order, item.category)].label, sold: 0, revenue: 0 }
      current.sold += item.quantity
      current.revenue += item.quantity * item.unitPrice
      totals.set(key, current)
    }
  }

  return [...totals.values()]
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 5)
    .map((entry, index) => ({
      id: String(index + 1),
      rank: index + 1,
      name: entry.name,
      category: entry.category,
      sold: entry.sold,
      revenue: entry.revenue,
      stockStatus: isLowStock(stockByName.get(entry.name) ?? 'active') ? 'low_stock' : 'in_stock',
    }))
}

export async function getDashboardData(): Promise<DashboardData> {
  const [catalog, orders, unreadChats, upgrades, builds, announcements] = await Promise.all([
    loadAllCatalogItems(),
    getOrders(),
    getUnreadChatSummary(),
    getComputerUpgrades(),
    getCustomBuilds(),
    getAnnouncements(),
  ])

  return {
    stats: computeStats(catalog, orders),
    categories: computeCategories(catalog),
    actionItems: [...computeOrderActionItems(orders), ...computeActionItems(unreadChats, upgrades, builds)],
    latestAnnouncements: computeLatestAnnouncements(announcements),
    weeklyTrend: computeWeeklyTrend(orders),
    recentOrders: computeRecentOrders(orders),
    lowStock: computeLowStock(catalog),
    monthlyTrend: computeMonthlyTrend(orders),
    topProducts: computeTopProducts(catalog, orders),
  }
}
