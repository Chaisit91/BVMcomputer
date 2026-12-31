import { removeUploaded } from '../../utils/uploadImage'
import type { OrderTrackingStep, Prisma } from '../../../generated/prisma'
import { ValidationError } from '../../lib/errors'
import { pick } from '../../lib/pick'
import { prisma } from '../../lib/prisma'
import { coerceEstimatedDeliveryBy, Order, assertValidOrderItems } from './order.model'

// The only fields staff may write.
const ORDER_FIELDS = [
  'orderCode', 'customerId', 'customerName', 'customerPhone', 'shippingAddress', 'subdistrict', 'district', 'province', 'postalCode',
  'paymentMethod', 'paymentStatus', 'status', 'trackingNumber', 'shippingNote', 'carrierName', 'carrierPhone', 'estimatedDeliveryBy',
  'shippingFee', 'discount',
]
const ITEM_FIELDS = ['productId', 'name', 'category', 'quantity', 'unitPrice']

type StockLine = { productId?: string | null; quantity: number }

// Moves stock by the difference between what an order held before and after an edit.
export async function moveStock(tx: Prisma.TransactionClient, before: StockLine[], after: StockLine[]) {
  const change = new Map<string, number>()
  for (const l of before) if (l.productId) change.set(l.productId, (change.get(l.productId) ?? 0) + l.quantity)
  for (const l of after) if (l.productId) change.set(l.productId, (change.get(l.productId) ?? 0) - l.quantity)
  // Always in the same order, so two orders sharing products can't wait on each other forever.
  for (const [id, amount] of [...change].sort(([a], [b]) => (a < b ? -1 : 1))) {
    if (amount === 0) continue
    const moved = await tx.product.updateMany({
      where: { id, ...(amount < 0 ? { stock: { gte: -amount } } : {}) },
      data: { stock: { increment: amount } },
    })
    if (moved.count === 0 && amount < 0) throw new ValidationError('สินค้าในคำสั่งซื้อมีสต็อกไม่เพียงพอ')
  }
}

// What the customer reads in "ประวัติการอัปเดตล่าสุด" when staff change something.
const STEP_TEXT: Record<OrderTrackingStep, string> = {
  picked_up: 'บริษัทขนส่งรับพัสดุแล้ว',
  in_transit: 'พัสดุอยู่ระหว่างขนส่ง',
  out_for_delivery: 'พนักงานกำลังนำส่งพัสดุถึงคุณ',
  delivered: 'จัดส่งพัสดุสำเร็จ',
}
export const CANCELLED_TEXT = 'คำสั่งซื้อถูกยกเลิก'

function changeTexts(before: { status: string; paymentStatus: string }, after: { status: string; paymentStatus: string }) {
  const texts: string[] = []
  if (before.paymentStatus !== after.paymentStatus) {
    if (after.paymentStatus === 'paid') texts.push('ร้านยืนยันการชำระเงินแล้ว')
    if (after.paymentStatus === 'failed') texts.push('การชำระเงินไม่ผ่าน กรุณาตรวจสอบสลิปหรือติดต่อร้าน')
    if (after.paymentStatus === 'refunded') texts.push('ร้านคืนเงินแล้ว')
  }
  if (before.status !== after.status) {
    if (after.status === 'preparing') texts.push('ร้านกำลังเตรียมและแพ็คสินค้า')
    if (after.status === 'cancelled') texts.push(CANCELLED_TEXT)
    if (before.status === 'cancelled') texts.push('ร้านเปิดคำสั่งซื้อนี้อีกครั้ง')
  }
  return texts
}

function assertHasItems(items: unknown) {
  if (!Array.isArray(items) || items.length === 0) throw new ValidationError('คำสั่งซื้อต้องมีสินค้าอย่างน้อย 1 รายการ')
}

// Line items are nested writes (Order 1-N OrderLineItem), not a plain column,
// so create/update need the { items: { create: [...] } } shape Prisma expects.
export const orderRepository = {
  findMany: () => Order.findMany({
      include: { items: true, customBuild: { select: { id: true } }, computerUpgrade: { select: { id: true } } },
      orderBy: { orderedAt: 'desc' },
    }),
  findById: (id: string) =>
    Order.findUnique({ where: { id }, include: { items: true, trackingEvents: true, trackingUpdates: true } }),
  create: (data: any) => {
    const { items } = data
    assertHasItems(items)
    assertValidOrderItems(items)
    return Order.create({
      data: { ...pick(data, ORDER_FIELDS), items: { create: items.map((item: any) => pick(item, ITEM_FIELDS)) } },
      include: { items: true },
    })
  },
  update: async (id: string, data: any) => {
    const { items: sentItems, trackingSteps } = data
    const rest = pick(data, ORDER_FIELDS)
    if (sentItems) assertValidOrderItems(sentItems)
    const coercedDate = coerceEstimatedDeliveryBy(rest)

    await prisma.$transaction(
      async (tx) => {
        // Locked so two people cancelling at once can't return the same stock twice.
        await tx.$queryRaw`SELECT "id" FROM "Order" WHERE "id" = ${id} FOR UPDATE`
        const current = await tx.order.findUniqueOrThrow({ where: { id }, include: { items: true, trackingEvents: true } })
        // An order that never had items can still have its status changed.
        if (sentItems && current.items.length) assertHasItems(sentItems)

        // A line sent without its product keeps the link it had: losing it would drop the
        // photo, the sales count, and make the stock logic think the item was returned.
        const items = sentItems?.map((item: any) => ({
          ...pick(item, ITEM_FIELDS),
          productId: item.productId ?? current.items.find((old) => old.name === item.name)?.productId ?? null,
        }))
        const status = rest.status ?? current.status

        // Reopening a cancelled order takes its coupon use back, if there is still one left to take.
        if (current.status === 'cancelled' && status !== 'cancelled' && current.couponId) {
          await tx.$queryRaw`SELECT id FROM "Coupon" WHERE id = ${current.couponId} FOR UPDATE`
          const coupon = await tx.coupon.findUnique({ where: { id: current.couponId } })
          const used = { couponId: current.couponId, status: { not: 'cancelled' as const } }
          const full = async (limit: number | null | undefined, where: object) => limit != null && (await tx.order.count({ where: { ...used, ...where } })) >= limit
          if ((await full(coupon?.usageLimit, {})) || (current.customerId && (await full(coupon?.perCustomerLimit, { customerId: current.customerId })))) {
            throw new ValidationError('เปิดคำสั่งซื้อนี้อีกครั้งไม่ได้ เพราะโค้ดส่วนลดที่ใช้ถูกใช้ครบจำนวนแล้ว')
          }
        }

        const sum = (items ?? current.items).reduce((total: number, item: any) => total + Number(item.unitPrice) * item.quantity, 0)
        if (sum + Number(rest.shippingFee ?? current.shippingFee) - Number(rest.discount ?? current.discount) < 0) {
          throw new ValidationError('ส่วนลดมากกว่ายอดคำสั่งซื้อ กรุณาตรวจสอบรายการสินค้าหรือส่วนลด')
        }

        if (current.tracksStock) {
          const held = (state: string, lines: StockLine[]) => (state === 'cancelled' ? [] : lines)
          await moveStock(tx, held(current.status, current.items), held(status, items ?? current.items))
        }

        // The ticked steps and the order status must tell the customer the same story.
        const had = new Set(current.trackingEvents.map((event) => event.step))
        const steps = new Set<OrderTrackingStep>(Array.isArray(trackingSteps) ? trackingSteps : had)
        // Marked delivered by mistake and moved back: the delivered step goes too.
        if (current.status === 'completed' && status === 'shipping') steps.delete('delivered')
        if (status === 'shipping') steps.add('picked_up')
        if (status === 'completed') steps.add('delivered')
        const finalStatus = status === 'shipping' && steps.has('delivered') ? 'completed' : status

        const updated = await tx.order.update({ where: { id }, data: { ...rest, ...coercedDate, status: finalStatus } })
        if (items) {
          await tx.orderLineItem.deleteMany({ where: { orderId: id } })
          if (items.length) await tx.orderLineItem.createMany({ data: items.map((item: any) => ({ ...item, orderId: id })) })
        }

        // A newly reached step is stamped now; one already recorded keeps its time;
        // unticking a step (a mistake) removes it together with its history line.
        const added = (Object.keys(STEP_TEXT) as OrderTrackingStep[]).filter((step) => steps.has(step) && !had.has(step))
        const removed = [...had].filter((step) => !steps.has(step))
        if (removed.length) {
          await tx.orderTrackingEvent.deleteMany({ where: { orderId: id, step: { in: removed } } })
          await tx.orderTrackingUpdate.deleteMany({ where: { orderId: id, description: { in: removed.map((step) => STEP_TEXT[step]) } } })
        }
        const now = Date.now()
        if (added.length) await tx.orderTrackingEvent.createMany({ data: added.map((step) => ({ orderId: id, step, at: new Date(now) })) })
        const texts = [...changeTexts(current, updated), ...added.map((step) => STEP_TEXT[step])]
        // One millisecond apart, so lines written together keep their order.
        if (texts.length) await tx.orderTrackingUpdate.createMany({ data: texts.map((description, n) => ({ orderId: id, at: new Date(now + n), description })) })
      },
      { timeout: 15_000 },
    )

    return orderRepository.findById(id)
  },

  addUpdate: async (id: string, input: { description?: unknown; location?: unknown }) => {
    const description = typeof input?.description === 'string' ? input.description.trim() : ''
    const location = typeof input?.location === 'string' ? input.location.trim() : ''
    if (!description || description.length > 300 || location.length > 200) throw new ValidationError('กรุณากรอกข้อความอัปเดต ไม่เกิน 300 ตัวอักษร')
    if (!(await Order.findUnique({ where: { id }, select: { id: true } }))) return null
    return prisma.orderTrackingUpdate.create({ data: { orderId: id, at: new Date(), description, location } })
  },
  removeUpdate: (orderId: string, updateId: string) => prisma.orderTrackingUpdate.deleteMany({ where: { id: updateId, orderId } }),
  // Items still in the shop go back into stock; a parcel already sent or delivered doesn't.
  remove: async (id: string) => {
    const slip = await Order.findUnique({ where: { id }, select: { paymentSlipFilename: true } })
    await prisma.$transaction(
      async (tx) => {
        await tx.$queryRaw`SELECT "id" FROM "Order" WHERE "id" = ${id} FOR UPDATE`
        const order = await tx.order.findUniqueOrThrow({ where: { id }, include: { items: true } })
        if (order.tracksStock && (order.status === 'pending' || order.status === 'preparing')) await moveStock(tx, order.items, [])
        await tx.order.delete({ where: { id } })
      },
      { timeout: 15_000 },
    )
    await removeUploaded(slip?.paymentSlipFilename)
  },
}
