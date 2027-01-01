import { ipRateLimit } from '../../middleware/ipRateLimit'
import { Router, type NextFunction, type Response } from 'express'
import type { BuildStatus, ComputerUpgradeStatus } from '../../../generated/prisma'
import { catalogCategoryToSlug } from '../../lib/catalogSlug'
import { ValidationError } from '../../lib/errors'
import { prisma } from '../../lib/prisma'
import { customerAuthMiddleware, type CustomerAuthenticatedRequest } from '../../middleware/customerAuthMiddleware'
import { PART_SLOTS, parseServiceRequest } from '../../schemas/serviceRequest.schema'
import { generateSku } from '../product/product.model'

type RequestStatus = 'pending' | 'in_progress' | 'done' | 'cancelled'

const BUILD_STATUS: Record<BuildStatus, RequestStatus> = {
  pending: 'pending',
  in_progress: 'in_progress',
  done: 'done',
  cancelled: 'cancelled',
}
const UPGRADE_STATUS: Record<ComputerUpgradeStatus, RequestStatus> = {
  pending_review: 'pending',
  in_progress: 'in_progress',
  completed: 'done',
  cancelled: 'cancelled',
}

const orderSelect = { id: true, orderCode: true, status: true, paymentStatus: true, paymentMethod: true, paymentSlipFilename: true } as const

function toOrder(order: { id: string; orderCode: string; status: string; paymentStatus: string; paymentMethod: string; paymentSlipFilename: string } | null) {
  return order
    ? {
        id: order.id,
        orderNumber: order.orderCode,
        stage: order.status === 'completed' ? 'delivered' : order.status,
        paymentStatus: order.paymentStatus,
        paymentMethod: order.paymentMethod,
        slipSent: order.paymentSlipFilename !== '',
      }
    : null
}

const productSelect = {
  id: true,
  name: true,
  category: true,
  status: true,
  images: { take: 1, orderBy: { isPrimary: 'desc' as const }, select: { url: true } },
}

function toProduct(product: any, price: unknown) {
  return {
    id: product.id,
    name: product.name,
    price: Number(price ?? 0),
    imageUrl: product.images[0]?.url,
    // Null once the product is off sale, so the storefront doesn't link to a missing page.
    categorySlug: product.status === 'active' ? catalogCategoryToSlug(product.category) : null,
  }
}

const upgradeReference = (id: string) => `UPG-${id.slice(-8).toUpperCase()}`

// Enough for a real customer, few enough that staff can't be flooded.
const MAX_OPEN_REQUESTS = 3

const sumPrices = (items: { product: { price: number } | null }[]) =>
  items.reduce((sum, item) => sum + (item.product?.price ?? 0), 0)

// Mounted at /api/public/account/service-requests — the signed-in customer's own
// custom builds and upgrade requests, newest first.
export const customerServiceRequestRouter = Router()

customerServiceRequestRouter.use(customerAuthMiddleware)

customerServiceRequestRouter.get('/', async (req: CustomerAuthenticatedRequest, res) => {
  const where = { customerId: req.customer!.id }
  const [builds, upgrades] = await Promise.all([
    prisma.customBuild.findMany({
      where,
      include: { components: { include: { product: { select: productSelect } } }, order: { select: orderSelect } },
    }),
    prisma.computerUpgrade.findMany({
      where,
      include: { items: { include: { newProduct: { select: productSelect } } }, order: { select: orderSelect } },
    }),
  ])

  // Build notes and per-item AI/admin fields are staff-only, so they are left out on purpose.
  const buildRequests = builds.map((build) => {
    const items = build.components.map((c) => ({ slot: c.slot, oldItem: null, wantsUpgrade: false, product: toProduct(c.product, c.price) }))
    return {
      id: build.id,
      type: 'build' as const,
      reference: build.orderNo,
      request: build.customerRequest,
      createdAt: build.createdAt.toISOString(),
      status: BUILD_STATUS[build.status],
      items,
      total: sumPrices(items),
      order: toOrder(build.order),
    }
  })

  const upgradeRequests = upgrades.map((upgrade) => {
    // Until staff finish the review, a chosen part is a draft and not a quote.
    const quoted = upgrade.status === 'completed' || Boolean(upgrade.order)
    const items = upgrade.items.map((item) => ({
      slot: item.slot,
      oldItem: item.oldItemDescription,
      wantsUpgrade: item.customerWantsUpgrade,
      product: quoted && item.newProduct ? toProduct(item.newProduct, item.newProductPrice) : null,
    }))
    return {
      id: upgrade.id,
      type: 'upgrade' as const,
      reference: upgradeReference(upgrade.id),
      request: upgrade.customerRequest,
      createdAt: upgrade.createdAt.toISOString(),
      status: UPGRADE_STATUS[upgrade.status],
      items,
      total: sumPrices(items),
      order: toOrder(upgrade.order),
    }
  })

  res.json([...buildRequests, ...upgradeRequests].sort((a, b) => b.createdAt.localeCompare(a.createdAt)))
})

// The open-request limit is a count followed by a create: one request at a time per customer keeps parallel ones from
// all passing it, and the hourly limit keeps cancel-and-resend from filling the staff queue.
const creating = new Set<string>()
const submissions = ipRateLimit(20, 60 * 60_000, 'ส่งคำขอบ่อยเกินไป กรุณาลองใหม่ภายหลัง', (req) => (req as CustomerAuthenticatedRequest).customer!.id)
const oneAtATime = (req: CustomerAuthenticatedRequest, res: Response, next: NextFunction) => {
  const id = req.customer!.id
  if (creating.has(id)) {
    res.status(429).json({ message: 'กำลังส่งคำขอก่อนหน้าอยู่ กรุณารอสักครู่' })
    return
  }
  creating.add(id)
  res.once('close', () => creating.delete(id))
  next()
}

customerServiceRequestRouter.post('/', submissions, oneAtATime, async (req: CustomerAuthenticatedRequest, res) => {
  const data = parseServiceRequest(req.body)
  const customerId = req.customer!.id
  const open =
    data.type === 'build'
      ? await prisma.customBuild.count({ where: { customerId, status: 'pending', orderId: null } })
      : await prisma.computerUpgrade.count({ where: { customerId, status: 'pending_review', orderId: null } })
  if (open >= MAX_OPEN_REQUESTS) throw new ValidationError('คุณมีคำขอที่รอแอดมินตรวจสอบอยู่ครบ 3 รายการแล้ว กรุณารอทีมงานตอบกลับก่อน')

  const customer = await prisma.customer.findUniqueOrThrow({ where: { id: customerId }, select: { fullName: true } })
  const notes = [`การใช้งาน: ${data.usage}`, `งบประมาณ: ${data.budget.toLocaleString('th-TH')} บาท`, data.notes && `รายละเอียด: ${data.notes}`]

  const customerRequest = notes.filter(Boolean).join('\n')

  if (data.type === 'upgrade') {
    const created = await prisma.computerUpgrade.create({
      data: {
        customerId,
        customerNameSnapshot: customer.fullName,
        customerPhone: data.phone,
        requestedByCustomer: true,
        customerRequest,
        notes: [`เบอร์ติดต่อ: ${data.phone}`, ...notes].filter(Boolean).join('\n'),
        items: { create: PART_SLOTS.map((slot) => ({ slot, oldItemDescription: data.currentParts[slot] ?? 'ไม่ทราบ' })) },
      },
    })
    res.status(201).json({ id: created.id, reference: upgradeReference(created.id) })
    return
  }

  const picked = Object.entries(data.parts) as [(typeof PART_SLOTS)[number], string][]
  const products = await prisma.product.findMany({ where: { id: { in: picked.map(([, id]) => id) }, status: 'active' } })
  const components = picked.map(([slot, productId]) => {
    const product = products.find((p) => p.id === productId)
    // "CPU cooler" is sold as two categories; the `cooling` category itself is case fans.
    const fits = product && (slot === 'cooling' ? ['air_cooler', 'liquid_cooler'] : [slot as string]).includes(product.category)
    if (!fits) throw new ValidationError('มีสินค้าที่เลือกไว้ไม่พร้อมขายแล้ว กรุณาเลือกใหม่หรือนำออก')
    return { slot, productId, name: product.name, price: product.promoPrice ?? product.sellingPrice }
  })
  // Written down as well, so staff can still see the customer's own choice after swapping a part.
  notes.push(components.length ? ['ชิ้นส่วนที่ลูกค้าเลือกมา:', ...components.map((c) => `- ${c.name}`)].join('\n') : 'ลูกค้าไม่ได้เลือกชิ้นส่วนมา')
  const created = await prisma.customBuild.create({
    data: {
      orderNo: generateSku('BLD'),
      requestedByCustomer: true,
      customerRequest,
      customerId,
      customerNameSnapshot: customer.fullName,
      notes: [`เบอร์ติดต่อ: ${data.phone}`, ...notes].filter(Boolean).join('\n'),
      components: { create: components.map(({ slot, productId, price }) => ({ slot, productId, price })) },
    },
  })
  res.status(201).json({ id: created.id, reference: created.orderNo })
})

// Only before it becomes an order; from then on the order itself is what gets cancelled.
customerServiceRequestRouter.post('/:id/cancel', async (req: CustomerAuthenticatedRequest, res) => {
  const id = req.params.id as string
  const mine = { id, customerId: req.customer!.id }
  const open = { ...mine, orderId: null }
  const [builds, upgrades] = await Promise.all([
    prisma.customBuild.updateMany({ where: open, data: { status: 'cancelled' } }),
    prisma.computerUpgrade.updateMany({ where: open, data: { status: 'cancelled' } }),
  ])
  if (builds.count + upgrades.count > 0) {
    res.json({ id, status: 'cancelled' })
    return
  }
  const known = (await prisma.customBuild.count({ where: mine })) + (await prisma.computerUpgrade.count({ where: mine }))
  if (known > 0) throw new ValidationError('คำขอนี้ออกคำสั่งซื้อแล้ว กรุณายกเลิกที่คำสั่งซื้อแทน')
  res.status(404).json({ message: 'Not found' })
})
