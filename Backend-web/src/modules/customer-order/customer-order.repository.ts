import { prisma } from '../../lib/prisma'
import { ValidationError } from '../../lib/errors'
import { CANCELLED_TEXT, moveStock } from '../order/order.repository'
import { couponService } from '../coupon/coupon.service'
import { generateSku } from '../product/product.model'
import { maskPromptpayId, promptpayPayload, shopPromptpay } from '../../lib/promptpay'
import { uploadImage } from '../../utils/uploadImage'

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

/** Storefront pages an order can be placed from; anything else is stored as empty (unknown). */
export const ORDER_ORIGINS = ['build', 'upgrade', 'category', 'product', 'search', 'home', 'other'] as const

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
    const { items, shippingAddress, shippingMethod, paymentMethod, couponCode, taxInvoice } = body
    const placedFrom = (ORDER_ORIGINS as readonly string[]).includes(body.placedFrom) ? body.placedFrom : ''
    if (!Array.isArray(items) || items.length === 0) throw new ValidationError('items must be a non-empty array')

    // Re-priced from the real catalog, never trusted from the client —
    // `items[].unitPrice` in the request is for the client's own cart math only.
    const products = await prisma.product.findMany({ where: { id: { in: items.map((i: any) => i.productId) } } })
    const byId = new Map(products.map((p) => [p.id, p]))

    const lineItems = items.map((item: any) => {
      const product = byId.get(item.productId)
      if (!product) throw new ValidationError(`Product ${item.productId} not found`)
      if (product.stock < item.quantity) throw new ValidationError(`${product.name} มีสินค้าไม่เพียงพอ`)
      const unitPrice = product.promoPrice ? Number(product.promoPrice) : Number(product.sellingPrice)
      return { productId: product.id, name: product.name, category: product.category, quantity: item.quantity, unitPrice }
    })

    const subtotal = lineItems.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0)
    const shippingFee = (SHIPPING_FEE[shippingMethod] ?? 0) + (paymentMethod === 'cod' ? COD_FEE : 0)

    let discount = 0
    if (couponCode) {
      const result = await couponService.validate(couponCode, subtotal)
      if (!result.valid) throw new ValidationError(result.message ?? 'โค้ดส่วนลดใช้ไม่ได้')
      discount = result.discount
    }

    const order = await prisma.$transaction(async (tx) => {
      for (const item of lineItems) {
        await tx.product.update({ where: { id: item.productId }, data: { stock: { decrement: item.quantity } } })
      }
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
          discount,
          tracksStock: true,
          placedFrom,
          items: { create: lineItems },
        },
        include,
      })
    })

    // Saved separately from the order write above — a failed address-save
    // shouldn't roll back an otherwise-successful order.
    if (body.saveAddress) {
      await prisma.customerAddress.create({
        data: {
          customerId,
          recipientName: shippingAddress.fullName,
          phone: shippingAddress.phone,
          addressLine: shippingAddress.address,
          subdistrict: shippingAddress.subdistrict,
          district: shippingAddress.district,
          province: shippingAddress.province,
          postalCode: shippingAddress.postalCode,
          isDefault: false,
        },
      })
    }
    if (taxInvoice) {
      await prisma.customerTaxAddress.create({
        data: {
          customerId,
          payerType: taxInvoice.payerType,
          name: taxInvoice.name,
          taxId: taxInvoice.taxId,
          phone: taxInvoice.phone,
          addressLine: taxInvoice.addressLine,
          subdistrict: taxInvoice.subdistrict,
          district: taxInvoice.district,
          province: taxInvoice.province,
          postalCode: taxInvoice.postalCode,
          isDefault: false,
        },
      })
    }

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

    const ext = (file.originalname.match(/\.(jpe?g|png|webp|heic)$/i)?.[1] ?? file.mimetype.split('/')[1] ?? 'jpg').toLowerCase()
    const contentType = file.mimetype.startsWith('image/') ? file.mimetype : `image/${ext === 'jpg' ? 'jpeg' : ext}`
    const url = await uploadImage(`payment-slips/${order.id}/${Date.now()}.${ext}`, file.buffer, contentType)
    const uploadedAt = new Date()
    // Checked again here: the order may have been cancelled while the file was uploading.
    const saved = await prisma.order.updateMany({
      where: { id: order.id, status: { not: 'cancelled' } },
      data: { paymentSlipFilename: url, paymentSlipUploadedAt: uploadedAt },
    })
    if (saved.count === 0) throw new ValidationError('คำสั่งซื้อนี้ถูกยกเลิกแล้ว')
    return { url, uploadedAt: uploadedAt.toISOString() }
  },
}
