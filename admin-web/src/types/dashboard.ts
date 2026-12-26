import type { OrderStatus } from './order'

export interface StatCardData {
  id: string
  label: string
  value: string
  note: string
  href: string
  alert?: boolean
}

// A thing this admin should go do something about today — distinct from the
// read-only stats above. count === 0 means nothing to do, 'urgent' just picks
// the badge color (e.g. unread chats vs. a routine verification queue).
export interface ActionItem {
  id: string
  label: string
  count: number
  href: string
  tone: 'urgent' | 'normal'
}

export interface AnnouncementBrief {
  id: string
  authorName: string
  content: string
  department: string | null
  createdAt: string
}

export interface CategoryStat {
  /** Also the page's name in /inventory. */
  id: string
  name: string
  ready: number
  low: number
  out: number
}

export interface SalesTrendPoint {
  label: string
  value: number
}

export interface RecentOrder {
  id: string
  code: string
  customer: string
  item: string
  total: number
  status: OrderStatus
  paid: boolean
  date: string
}

export interface LowStockItem {
  id: string
  name: string
  category: string
  remaining: number
  /** The product's edit page, where its stock is changed. */
  href: string
}

export type StockStatus = 'in_stock' | 'low_stock'

export interface TopProduct {
  id: string
  rank: number
  name: string
  category: string
  sold: number
  revenue: number
  stockStatus: StockStatus
}

export interface DashboardData {
  stats: StatCardData[]
  categories: CategoryStat[]
  actionItems: ActionItem[]
  latestAnnouncements: AnnouncementBrief[]
  weeklyTrend: SalesTrendPoint[]
  recentOrders: RecentOrder[]
  lowStock: LowStockItem[]
  monthlyTrend: SalesTrendPoint[]
  topProducts: TopProduct[]
}
