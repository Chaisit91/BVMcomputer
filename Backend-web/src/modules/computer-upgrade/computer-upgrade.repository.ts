import { createOrderFromBundle, requestOrderSelect, toRequestOrder, type BundleOrderInput } from '../../lib/bundleOrder'
import { ValidationError } from '../../lib/errors'
import { pick } from '../../lib/pick'
import { ComputerUpgrade, ComputerUpgradeItem } from './computer-upgrade.model'

const include = {
  customer: { select: { id: true, fullName: true } },
  order: { select: requestOrderSelect },
  items: {
    include: {
      newProduct: { select: { id: true, name: true, sku: true } },
      verifiedBy: { select: { firstName: true, lastName: true } },
    },
  },
} as const

function shapeItem(item: any) {
  const { newProduct, verifiedBy, ...own } = item
  return {
    ...own,
    newProductName: newProduct?.name ?? null,
    newProductSku: newProduct?.sku ?? null,
    verifiedByName: verifiedBy ? `${verifiedBy.firstName} ${verifiedBy.lastName}` : null,
  }
}

function shape(row: any) {
  if (!row) return row
  const { customer, items, order, ...own } = row
  return {
    ...own,
    order: toRequestOrder(order),
    customerName: customer?.fullName ?? own.customerNameSnapshot,
    items: items.map(shapeItem),
  }
}

// A verification speaks for what staff looked at; new text or a new photo has to be looked at again.
const UNVERIFIED = { verifiedByAdmin: false, verifiedAt: null, verifiedById: null }

const UPGRADE_FIELDS = ['customerId', 'customerNameSnapshot', 'customerPhone', 'status', 'notes']

// Item fields the main "save" form is allowed to touch — oldItemPhotoUrl and
// the verified* fields are managed by their own dedicated endpoints
// (photo upload, verify) so a routine edit can never silently wipe them.
const EDITABLE_ITEM_FIELDS = [
  'slot',
  'oldItemDescription',
  'customerWantsUpgrade',
  'newProductId',
  'newProductPrice',
  'aiRecommendation',
]

function pickEditableItemFields(item: Record<string, unknown>): any {
  const picked: Record<string, unknown> = {}
  for (const key of EDITABLE_ITEM_FIELDS) {
    if (key in item) picked[key] = item[key]
  }
  // The form always submits all 8 slots even when a slot's "new product"
  // was never chosen — '' isn't a valid Product id, so it must become null
  // (no upgrade decided for this slot yet) rather than hit the FK constraint.
  if (picked.newProductId === '') picked.newProductId = null
  return picked
}

export const computerUpgradeRepository = {
  findMany: async () =>
    (await ComputerUpgrade.findMany({ include, orderBy: { createdAt: 'desc' } })).map(shape),

  findById: async (id: string) => shape(await ComputerUpgrade.findUnique({ where: { id }, include })),

  create: async (data: any) => {
    const { items } = data
    const created = await ComputerUpgrade.create({
      data: {
        ...pick(data, [...UPGRADE_FIELDS, 'requestedByCustomer']),
        items: { create: (items ?? []).map((item: any) => pickEditableItemFields(item)) },
      },
    })
    return computerUpgradeRepository.findById(created.id)
  },

  update: async (id: string, data: any) => {
    const { items } = data
    const rest = pick(data, UPGRADE_FIELDS)
    if (Object.keys(rest).length) {
      await ComputerUpgrade.update({ where: { id }, data: rest })
    }

    // Upsert per slot (not delete-all-recreate like sibling bundle modules) —
    // items here carry real state beyond the form (photo, verification) that
    // a blanket replace would destroy every time an unrelated field is saved.
    if (items) {
      const current = await ComputerUpgradeItem.findMany({ where: { upgradeId: id } })
      for (const item of items) {
        const fields = pickEditableItemFields(item)
        const before = current.find((c) => c.slot === item.slot)
        if (before && 'oldItemDescription' in fields && (fields.oldItemDescription ?? '') !== (before.oldItemDescription ?? '')) Object.assign(fields, UNVERIFIED)
        await ComputerUpgradeItem.upsert({
          where: { upgradeId_slot: { upgradeId: id, slot: item.slot } },
          create: { upgradeId: id, ...fields },
          update: fields,
        })
      }
    }

    return computerUpgradeRepository.findById(id)
  },

  remove: (id: string) => ComputerUpgrade.delete({ where: { id } }),

  // A personal "what you did today" count for the dashboard — any
  // inventory_manager can verify any item (shared queue), so this is just how
  // many this admin happened to verify, not an assignment/ownership check.
  countVerifiedToday: (adminId: string) => {
    const startOfToday = new Date(new Date().setHours(0, 0, 0, 0))
    return ComputerUpgradeItem.count({ where: { verifiedById: adminId, verifiedAt: { gte: startOfToday } } })
  },

  // Only the slots staff chose a new product (and quote) for become order lines.
  convertToOrder: async (id: string, input: BundleOrderInput) => {
    const upgrade = await ComputerUpgrade.findUnique({ where: { id }, include: { items: { include: { newProduct: { select: { id: true, name: true } } } } } })
    if (!upgrade) return null
    if (upgrade.orderId) throw new ValidationError('รายการอัปเกรดนี้ถูกแปลงเป็นคำสั่งซื้อไปแล้ว')
    const lines = upgrade.items
      .filter((item) => item.newProduct && item.newProductPrice != null)
      .map((item) => ({ productId: item.newProduct!.id, name: item.newProduct!.name, category: item.slot, unitPrice: item.newProductPrice }))
    if (lines.length === 0) throw new ValidationError('ยังไม่ได้เลือกสินค้าอัปเกรดพร้อมราคาในรายการนี้')
    return createOrderFromBundle({
      customerId: upgrade.customerId,
      customerNameSnapshot: upgrade.customerNameSnapshot,
      input: { ...input, customerPhone: input.customerPhone || upgrade.customerPhone },
      lines,
      link: async (tx, orderId) => (await tx.computerUpgrade.updateMany({ where: { id, orderId: null }, data: { orderId, status: 'completed' } })).count,
      alreadyConvertedMessage: 'รายการอัปเกรดนี้ถูกแปลงเป็นคำสั่งซื้อไปแล้ว',
    })
  },

  setItemPhoto: async (upgradeId: string, slot: string, photoUrl: string) => {
    await ComputerUpgradeItem.upsert({
      where: { upgradeId_slot: { upgradeId, slot: slot as any } },
      create: { upgradeId, slot: slot as any, oldItemPhotoUrl: photoUrl },
      update: { oldItemPhotoUrl: photoUrl, ...UNVERIFIED },
    })
    return computerUpgradeRepository.findById(upgradeId)
  },

  verifyItem: async (upgradeId: string, slot: string, adminId: string, seen?: { description?: unknown; photoUrl?: unknown }) => {
    const item = await ComputerUpgradeItem.findUnique({ where: { upgradeId_slot: { upgradeId, slot: slot as any } } })
    const differs = (sent: unknown, saved: string | null | undefined) => typeof sent === 'string' && sent !== (saved ?? '')
    if (differs(seen?.description, item?.oldItemDescription) || differs(seen?.photoUrl, item?.oldItemPhotoUrl)) {
      throw new ValidationError('ข้อมูลของชิ้นนี้ถูกแก้ไขแล้ว กรุณาโหลดหน้าใหม่และตรวจอีกครั้ง')
    }
    await ComputerUpgradeItem.upsert({
      where: { upgradeId_slot: { upgradeId, slot: slot as any } },
      create: { upgradeId, slot: slot as any, verifiedByAdmin: true, verifiedAt: new Date(), verifiedById: adminId },
      update: { verifiedByAdmin: true, verifiedAt: new Date(), verifiedById: adminId },
    })
    return computerUpgradeRepository.findById(upgradeId)
  },
}
