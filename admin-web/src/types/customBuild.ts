import { getRequestStage, type RequestOrder } from '../lib/requestStage'
import type { ComponentSlot } from './componentSlots'

// Matches backend BuildStatus exactly (prisma/schema.prisma) — no reconciling needed here.
export type BuildStatus = 'pending' | 'in_progress' | 'done' | 'cancelled'

export interface CustomBuildComponents {
  cpu: string
  gpu: string
  motherboard: string
  ram: string
  storage: string
  psu: string
  case: string
  cooling: string
}

export interface CustomBuildPrices {
  cpu: number
  gpu: number
  motherboard: number
  ram: number
  storage: number
  psu: number
  case: number
  cooling: number
}

// The backend's shape() returns this SAME nested shape for both findMany()
// (list) and findById() (detail) — one type covers both, unlike the old mock's
// CustomBuildOrder (flat list row) / CustomBuildDetail (nested detail) split.
export interface CustomBuild {
  id: string
  orderNo: string
  customer: string
  // Set when `customer` was linked to a real account rather than typed as a
  // guest/walk-in name — lets the build show up in that customer's own history.
  customerId: string | null
  status: BuildStatus
  components: CustomBuildComponents
  // slot -> real Product id, e.g. { cpu: 'ck1...' } — resolves each
  // ProductPicker's current selection on the edit form.
  componentIds: Record<ComponentSlot, string>
  prices: CustomBuildPrices
  total: number
  notes: string
  // Rendered by the teammate's AI service from the chosen components — null
  // until that's wired up or an admin manually attaches one to review.
  aiPreviewImageUrl: string | null
  // Set once "แปลงเป็นคำสั่งซื้อ" has run — lets the edit page show the
  // resulting order instead of offering to convert a second time.
  orderId: string | null
  order: RequestOrder | null
  requestedByCustomer: boolean
  createdAt: string
  updatedAt: string
}

export const buildStage = (build: CustomBuild) =>
  getRequestStage({ cancelled: build.status === 'cancelled', ready: build.total > 0, order: build.order })
