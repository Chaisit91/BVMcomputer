import { CustomBuild, CustomBuildComponent } from './custom-build.model'
import { pick } from '../../lib/pick'
import { prisma } from '../../lib/prisma'
import { ValidationError } from '../../lib/errors'
import { createOrderFromBundle, requestOrderSelect, toRequestOrder } from '../../lib/bundleOrder'

const BUILD_FIELDS = ['orderNo', 'customerId', 'customerNameSnapshot', 'status', 'notes']

const withNames = { include: { product: { select: { name: true } } } }

function shape(row: any) {
  const { components, order, ...own } = row
  const shapedComponents: Record<string, string> = {}
  // Raw slot -> productId, alongside the resolved-name `components` above —
  // the edit form needs the actual id to preselect each ProductPicker dropdown.
  const componentIds: Record<string, string> = {}
  const prices: Record<string, number> = {}
  for (const c of components) {
    shapedComponents[c.slot] = c.product.name
    componentIds[c.slot] = c.productId
    prices[c.slot] = Number(c.price)
  }
  const total = Object.values(prices).reduce((sum, price) => sum + price, 0)
  return { ...own, order: toRequestOrder(order), components: shapedComponents, componentIds, prices, total }
}

export const customBuildRepository = {
  findMany: async () => {
    const rows = await CustomBuild.findMany({ include: { components: withNames, order: { select: requestOrderSelect } }, orderBy: { createdAt: 'desc' } })
    return rows.map(shape)
  },

  findById: async (id: string) => {
    const row = await CustomBuild.findUnique({ where: { id }, include: { components: withNames, order: { select: requestOrderSelect } } })
    return row ? shape(row) : null
  },

  // ponytail: expects `components` as { <slot>: productId } and `prices` as
  // { <slot>: number } (snapshotted per component) — see desktop-pc.repository.ts
  create: async (data: any) => {
    const { components, prices } = data
    const created = await CustomBuild.create({
      data: {
        ...pick(data, BUILD_FIELDS),
        components: {
          create: Object.entries(components ?? {}).filter(([, productId]) => productId).map(([slot, productId]) => ({
            slot,
            productId,
            price: prices?.[slot] ?? 0,
          })) as any,
        },
      },
    })
    return customBuildRepository.findById(created.id)
  },

  update: async (id: string, data: any) => {
    const { components, prices } = data
    await CustomBuild.update({ where: { id }, data: pick(data, BUILD_FIELDS) })

    if (components) {
      await CustomBuildComponent.deleteMany({ where: { customBuildId: id } })
      await CustomBuildComponent.createMany({
        data: Object.entries(components).filter(([, productId]) => productId).map(([slot, productId]) => ({
          customBuildId: id,
          slot,
          productId,
          price: prices?.[slot] ?? 0,
        })) as any,
      })
    }

    return customBuildRepository.findById(id)
  },

  remove: (id: string) => CustomBuild.delete({ where: { id } }),

  setAiPreviewImage: async (id: string, imageUrl: string) => {
    await CustomBuild.update({ where: { id }, data: { aiPreviewImageUrl: imageUrl } })
    return customBuildRepository.findById(id)
  },

  // Gives a customer who never signed up (and so can't log into frontendweb
  // to check out) a real, payable Order instead — admin hands them the
  // resulting order code + bank/QR details directly, no account needed.
  convertToOrder: async (
    id: string,
    input: {
      customerPhone?: string
      shippingAddress?: string
      subdistrict?: string
      district?: string
      province?: string
      postalCode?: string
      paymentMethod?: string
    },
  ) => {
    const build = await CustomBuild.findUnique({ where: { id }, include: { components: withNames } })
    if (!build) return null
    if (build.orderId) throw new ValidationError('สเปคนี้ถูกแปลงเป็นคำสั่งซื้อไปแล้ว')
    if (build.components.length === 0) throw new ValidationError('สเปคนี้ยังไม่มีสินค้าที่เลือกไว้')

    const lines = build.components.map((c) => ({ productId: c.productId, name: c.product.name, category: c.slot, unitPrice: c.price }))
    return createOrderFromBundle({
      customerId: build.customerId,
      customerNameSnapshot: build.customerNameSnapshot,
      input,
      lines,
      link: async (tx, orderId) => (await tx.customBuild.updateMany({ where: { id, orderId: null }, data: { orderId, status: 'done' } })).count,
      alreadyConvertedMessage: 'สเปคนี้ถูกแปลงเป็นคำสั่งซื้อไปแล้ว',
    })
  },
}
