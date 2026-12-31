import { randomUUID } from 'crypto'
import { z } from 'zod'
import { prisma } from '../../lib/prisma'
import { ValidationError } from '../../lib/errors'
import { CANCELLED_TEXT, moveStock } from '../order/order.repository'
import { couponService } from '../coupon/coupon.service'
import { generateSku } from '../product/product.model'
import { maskPromptpayId, promptpayPayload, shopPromptpay } from '../../lib/promptpay'
import { realImage } from '../../utils/realImage'
import { removeUploaded } from '../../utils/uploadImage'
import { uploadPrivate } from '../../utils/privateFiles'

// Payment methods the customer settles by transferring money themselves and
// then sending a slip as proof — an admin checks it and marks the order paid.
const SLIP_PAYMENT_METHODS = new Set(['qr', 'bank'])

// Mirrors frontendweb's mock numbers exactly (orderApi.ts's MOCK_SHIPPING_FEE
// / MOCK_COD_FEE) — there's no admin-configurable shipping-rate system yet,
// so these are the one place the real values live until there is one.
const SHIPPING_FEE: Record<string, number> = { standard: 0, express: 50 }
const COD_FEE = 50

// `status` keeps the original contract the mobile app is built against
// ('to_ship' covers both pending and preparing); `stage` tells the two apart.
function toPublicStatus(status: string): string {
  return status === 'pending' || status === 'preparing' ? 'to_ship' : toStage(status)
}

function toStage(status: string): string {
  return status === 'completed' ? 'delivered' : status
}

function toOrderItem(line: { name: string; quantity: number; unitPrice: unknown; product: { images: { url: string }[] } | null }) {
  return {
    name: line.name,
    quantity: line.quantity,
    unitPrice: Number(line.unitPrice),
    imageUrl: line.product?.images[0]?.url,
  }
}

function toSummary(order: any) {
  return {
    id: order.id,
    orderNumber: order.orderCode,
    placedAt: order.orderedAt.toISOString(),
    status: toPublicStatus(order.status),
    stage: toStage(order.status),
    paymentMethod: order.paymentMethod,
    paymentStatus: order.paymentStatus,
    slipSent: order.paymentSlipFilename !== '',
    // Set when staff put this order together from the customer's request.
    source: order.customBuild ? 'build' : order.computerUpgrade ? 'upgrade' : undefined,
    items: order.items.map(toOrderItem),
    total: Number(order.total),
  }
}

// Everything that happened to the order, newest first. Placing it and sending the slip are
// already timestamped on the order itself; the rest is written when staff change it.
function customerHistory(order: any) {
  const own = [{ at: order.orderedAt, description: 'ร้านได้รับคำสั่งซื้อแล้ว', location: '' }]
  if (order.paymentSlipUploadedAt) own.push({ at: order.paymentSlipUploadedAt, description: 'ได้รับสลิปโอนเงินแล้ว รอร้านตรวจสอบ', location: '' })
  return [...own, ...order.trackingUpdates]
    .sort((a: any, b: any) => b.at.getTime() - a.at.getTime())
    .map((u: any) => ({ at: u.at.toISOString(), description: u.description, location: u.location || null }))
}

function toDetail(order: any) {
  return {
    ...toSummary(order),
    subtotal: order.items.reduce((sum: number, i: any) => sum + Number(i.unitPrice) * i.quantity, 0),
    shippingFee: Number(order.shippingFee),
    discount: Number(order.discount),
    carrier: order.carrierName ? { name: order.carrierName, phone: order.carrierPhone } : null,
    trackingNumber: order.trackingNumber || undefined,
    shippingNote: order.shippingNote || undefined,
    trackingEvents: order.trackingEvents.map((e: any) => ({ step: e.step, at: e.at.toISOString() })),
    trackingUpdates: customerHistory(order),
    estimatedDeliveryBy: order.estimatedDeliveryBy?.toISOString() ?? null,
    taxInvoice: order.taxInvoice ?? null,
    shippingAddress: {
      recipientName: order.customerName,
      phone: order.customerPhone,
      address: [order.shippingAddress, order.subdistrict, order.district, order.province, order.postalCode]
        .filter(Boolean)
        .join(' '),
    },
  }
}

const include = {
  items: { include: { product: { include: { images: { take: 1, orderBy: { isPrimary: 'desc' as const } } } } } },
  trackingEvents: true,
  trackingUpdates: true,
  customBuild: { select: { id: true } },
  computerUpgrade: { select: { id: true } },
}

// `total` isn't a stored column — every order row needs it computed the same
// way (subtotal + shippingFee - discount) wherever it's read.
function withTotal(order: any) {
  const subtotal = order.items.reduce((sum: number, i: any) => sum + Number(i.unitPrice) * i.quantity, 0)
  return { ...order, total: subtotal + Number(order.shippingFee) - Number(order.discount) }
}

const text = (max: number) => z.string().trim().max(max)
const optionalText = (max: number) => text(max).nullish().transform((value) => value ?? '')
const area = { subdistrict: optionalText(100), district: optionalText(100), province: optionalText(100), postalCode: optionalText(10) }

const orderSchema = z.object({
  items: z
    .array(z.object({ productId: z.string().min(1), quantity: z.number('จำนวนสินค้าไม่ถูกต้อง').int('จำนวนสินค้าต้องเป็นจำนวนเต็ม').min(1, 'จำนวนสินค้าต้องอย่างน้อย 1').max(999, 'จำนวนสินค้ามากเกินไป') }))
    .min(1, 'ไม่มีสินค้าในคำสั่งซื้อ')
    .max(100, 'สินค้าในคำสั่งซื้อมากเกินไป'),
  shippingAddress: z.object(
    {
      fullName: text(200).min(1, 'กรุณากรอกชื่อผู้รับ'),
      phone: text(30).refine((value) => value.replace(/\D/g, '').length >= 9, 'เบอร์โทรศัพท์ไม่ถูกต้อง'),
      address: text(500).min(1, 'กรุณากรอกที่อยู่จัดส่ง'),
      ...area,
    },
    'กรุณากรอกที่อยู่จัดส่ง',
  ),
  shippingMethod: z.enum(['standard', 'express'], 'กรุณาเลือกวิธีจัดส่ง'),
  paymentMethod: z.enum(['bank', 'card', 'qr', 'cod'], 'กรุณาเลือกวิธีชำระเงิน'),
  couponCode: z.string().max(50).nullish(),
  taxInvoice: z
    .object({ payerType: z.enum(['individual', 'company']), name: text(200).min(1), taxId: text(20).min(1), phone: optionalText(30), addressLine: optionalText(500), ...area })
    .nullish(),
})
type OrderInput = z.infer<typeof orderSchema>

function parseOrder(body: unknown): OrderInput {
  const result = orderSchema.safeParse(body)
  if (!result.success) throw new ValidationError([...new Set(result.error.issues.map((issue) => issue.message))].join(', '))
  return result.data
}

/** Keeps the checkout's addresses for next time, unless the same one is already saved. */
async function saveToAddressBook(customerId: string, address: OrderInput['shippingAddress'] | null, tax: OrderInput['taxInvoice']) {
  if (address) {
    const { fullName: recipientName, address: addressLine, ...rest } = address
    const row = { customerId, recipientName, addressLine, ...rest }
    if (!(await prisma.customerAddress.count({ where: row }))) await prisma.customerAddress.create({ data: { ...row, isDefault: false } })
  }
  if (tax) {
    const row = { customerId, ...tax }
    if (!(await prisma.customerTaxAddress.count({ where: row }))) await prisma.customerTaxAddress.create({ data: { ...row, isDefault: false } })
  }
}

// A checkout retried after a lost answer sends the same key: it gets the first order back, not a second one.
// ponytail: in this process's memory for ten minutes; a unique column on Order if there are ever several instances.
const RETRY_MS = 10 * 60_000
const attempts = new Map<string, { result: Promise<unknown>; at: number }>()

export function oncePerKey<T>(key: string | undefined, run: () => Promise<T>): Promise<T> {
  if (!key) return run()
  const now = Date.now()
  for (const [old, entry] of attempts) if (now - entry.at > RETRY_MS) attempts.delete(old)
  const known = attempts.get(key)
  if (known) return known.result as Promise<T>
  const result = run()
  attempts.set(key, { result, at: now })
  // A refused order may be tried again with the same key.
  result.catch(() => attempts.delete(key))
  return result
}

/** Storefront pages an order can be placed from; anything else is stored as empty (unknown). */
export const ORDER_ORIGINS = ['build', 'upgrade', 'category', 'product', 'search', 'home', 'other'] as const

// An order nobody pays for would hold its stock and its coupon use for ever.
export const UNPAID_HOURS = 48
// Orders placed before the rule existed are left to the staff.
const EXPIRY_SINCE = new Date('2026-12-31T00:00:00+07:00')

/**
 * Cancels storefront orders still unpaid after UNPAID_HOURS: no slip sent, nothing started. Cash on delivery and
 * orders staff put together from a build or upgrade request are left alone. Returns how many were cancelled.
 * `scope` narrows it to some orders (tests share the database with real ones).
 */
export async function cancelUnpaidOrders(now = new Date(), scope: { customerId?: string } = {}) {
  const unpaid = {
    status: 'pending' as const,
    paymentStatus: 'pending' as const,
    paymentSlipFilename: '',
    paymentMethod: { in: ['qr', 'bank', 'card'] },
    tracksStock: true,
    customerId: scope.customerId ?? { not: null },
    customBuild: { is: null },
    computerUpgrade: { is: null },
    orderedAt: { gte: EXPIRY_SINCE, lt: new Date(now.getTime() - UNPAID_HOURS * 60 * 60_000) },
  }
  let cancelled = 0
  for (const { id } of await prisma.order.findMany({ where: unpaid, select: { id: true } })) {
    cancelled += await prisma.$transaction(
      async (tx) => {
        // Locked and read again: a slip may have arrived since the list was made.
        await tx.$queryRaw`SELECT "id" FROM "Order" WHERE "id" = ${id} FOR UPDATE`
        const order = await tx.order.findFirst({ where: { ...unpaid, id }, include: { items: true } })
        if (!order) return 0
        await moveStock(tx, order.items, [])
        const description = `${CANCELLED_TEXT} อัตโนมัติ เพราะไม่ได้รับการชำระเงินภายใน ${UNPAID_HOURS} ชั่วโมง`
        await tx.order.update({ where: { id }, data: { status: 'cancelled', trackingUpdates: { create: { at: now, description } } } })
        return 1
      },
      { timeout: 15_000 },
    )
  }
  return cancelled
}

export const customerOrderRepository = {
  listForCustomer: async (customerId: string) => {
    const orders = await prisma.order.findMany({ where: { customerId }, include, orderBy: { orderedAt: 'desc' } })
    return orders.map(withTotal).map(toSummary)
  },

  getForCustomer: async (customerId: string, id: string) => {
    const order = await prisma.order.findFirst({ where: { id, customerId }, include })
    return order ? toDetail(withTotal(order)) : null
  },

  // Checkout now always requires a logged-in session (customerAuthMiddleware
  // on the router rejects anything else before this ever runs) — kept
  // Order.customerId nullable in the schema anyway, since admin-side flows
  // (e.g. walk-in custom-build conversion) still create orders without one.
  create: async (customerId: string, body: any) => {
    const { shippingAddress, shippingMethod, paymentMethod, couponCode, taxInvoice } = parseOrder(body)
    const placedFrom = (ORDER_ORIGINS as readonly string[]).includes(body.placedFrom) ? body.placedFrom : ''
    // The same product sent on two lines is one line of the total quantity.
    const quantities = new Map<string, number>()
    for (const item of body.items) quantities.set(item.productId, (quantities.get(item.productId) ?? 0) + item.quantity)

    // Re-priced from the real catalog, never trusted from the client —
    // `items[].unitPrice` in the request is for the client's own cart math only.
    const products = await prisma.product.findMany({ where: { id: { in: [...quantities.keys()] } } })
    const byId = new Map(products.map((p) => [p.id, p]))

    const lineItems = [...quantities].map(([productId, quantity]) => {
      const product = byId.get(productId)
      if (!product || product.status !== 'active') throw new ValidationError(`${product?.name ?? 'สินค้าบางรายการ'} ไม่มีจำหน่ายแล้ว กรุณานำออกจากตะกร้า`)
      if (product.stock < quantity) throw new ValidationError(`${product.name} มีสินค้าไม่เพียงพอ`)
      const unitPrice = product.promoPrice ? Number(product.promoPrice) : Number(product.sellingPrice)
      return { productId: product.id, name: product.name, category: product.category, quantity, unitPrice }
    })

    const subtotal = lineItems.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0)
    const shippingFee = (SHIPPING_FEE[shippingMethod] ?? 0) + (paymentMethod === 'cod' ? COD_FEE : 0)

    const order = await prisma.$transaction(async (tx) => {
      const coupon = couponCode ? await couponService.redeem(tx, String(couponCode), subtotal, customerId) : null
      // Checked again as it is taken: someone else may have bought the last one since the read above.
      await moveStock(tx, [], lineItems)
      return tx.order.create({
        data: {
          orderCode: generateSku('ORD'),
          customerId,
          customerName: shippingAddress.fullName,
          customerPhone: shippingAddress.phone,
          shippingAddress: shippingAddress.address,
          postalCode: shippingAddress.postalCode,
          province: shippingAddress.province,
          district: shippingAddress.district,
          subdistrict: shippingAddress.subdistrict,
          paymentMethod,
          shippingFee,
          discount: coupon?.discount ?? 0,
          couponId: coupon?.id,
          couponCode: coupon?.code ?? '',
          tracksStock: true,
          placedFrom,
          taxInvoice: taxInvoice ?? undefined,
          items: { create: lineItems },
        },
        include,
      })
    }, { timeout: 15_000 })

    // Saved separately from the order write above: the order stands even if these fail, so a failure
    // must not be answered as one (the customer would order again).
    await saveToAddressBook(customerId, body.saveAddress ? shippingAddress : null, taxInvoice).catch((error) =>
      console.error(`[orders] ${order.orderCode}: address book not updated`, error),
    )

    const total = withTotal(order).total
    return { orderId: order.id, orderNumber: order.orderCode, status: 'pending', total, paymentMethod: order.paymentMethod }
  },

  // The customer may back out only while no money is involved and nobody has started packing;
  // after that staff have to handle it (refund, parcel). Null when the order isn't theirs.
  cancel: (customerId: string, id: string) =>
    prisma.$transaction(
      async (tx) => {
        // Locked so it can't race a second click or staff editing the same order.
        await tx.$queryRaw`SELECT "id" FROM "Order" WHERE "id" = ${id} FOR UPDATE`
        const order = await tx.order.findFirst({ where: { id, customerId }, include: { items: true } })
        if (!order) return null
        if (order.status === 'cancelled') return { id, status: 'cancelled' }
        if (order.paymentStatus !== 'pending' || order.paymentSlipFilename) {
          throw new ValidationError('คำสั่งซื้อนี้ชำระเงินหรือส่งสลิปแล้ว กรุณาติดต่อแอดมินผ่านแชทเพื่อยกเลิก')
        }
        if (order.status !== 'pending') throw new ValidationError('ร้านเริ่มเตรียมสินค้าแล้ว กรุณาติดต่อแอดมินผ่านแชทเพื่อยกเลิก')
        if (order.tracksStock) await moveStock(tx, order.items, [])
        await tx.order.update({ where: { id }, data: { status: 'cancelled', trackingUpdates: { create: { at: new Date(), description: CANCELLED_TEXT } } } })
        return { id, status: 'cancelled' }
      },
      { timeout: 15_000 },
    ),

  // What the QR payment page needs: the amount, a PromptPay payload for exactly
  // that amount, and where the slip stands. Null when the order isn't theirs.
  paymentInfo: async (customerId: string, id: string) => {
    const order = await prisma.order.findFirst({ where: { id, customerId }, include: { items: true } })
    if (!order) return null
    const total = withTotal(order).total
    const shop = shopPromptpay()
    return {
      orderId: order.id,
      orderNumber: order.orderCode,
      amount: total,
      paymentMethod: order.paymentMethod,
      paymentStatus: order.paymentStatus,
      cancelled: order.status === 'cancelled',
      promptpay: shop
        ? { payload: promptpayPayload(shop.id, total), accountName: shop.name, accountId: maskPromptpayId(shop.id) }
        : null,
      slip: order.paymentSlipFilename
        ? { url: order.paymentSlipFilename, uploadedAt: order.paymentSlipUploadedAt?.toISOString() ?? null }
        : null,
    }
  },

  // Stores the customer's transfer slip. The order stays `pending` payment
  // until an admin has checked the slip against the bank statement.
  attachSlip: async (customerId: string, id: string, file: { buffer: Buffer; mimetype: string; originalname: string }) => {
    const order = await prisma.order.findFirst({ where: { id, customerId } })
    if (!order) return null
    if (!SLIP_PAYMENT_METHODS.has(order.paymentMethod)) throw new ValidationError('คำสั่งซื้อนี้ไม่ได้ชำระด้วยการโอนเงิน')
    if (order.status === 'cancelled') throw new ValidationError('คำสั่งซื้อนี้ถูกยกเลิกแล้ว')
    if (order.paymentStatus === 'paid') throw new ValidationError('คำสั่งซื้อนี้ชำระเงินเรียบร้อยแล้ว')

    const { ext, mime } = await realImage(file)
    const url = await uploadPrivate(`payment-slips/${order.id}/${randomUUID()}.${ext}`, file.buffer, mime)
    const uploadedAt = new Date()
    // Checked again here: the order may have been cancelled or marked paid while the file was uploading.
    const saved = await prisma.order.updateMany({
      where: { id: order.id, status: { not: 'cancelled' }, paymentStatus: { not: 'paid' } },
      data: { paymentSlipFilename: url, paymentSlipUploadedAt: uploadedAt },
    })
    if (saved.count === 0) throw new ValidationError('คำสั่งซื้อนี้ถูกยกเลิกหรือชำระเงินแล้ว')
    await removeUploaded(order.paymentSlipFilename)
    return { url, uploadedAt: uploadedAt.toISOString() }
  },
}
