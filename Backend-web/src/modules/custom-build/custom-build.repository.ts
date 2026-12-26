import { CustomBuild, CustomBuildComponent } from './custom-build.model'
import { getProductName } from '../../lib/productLookup'
import { prisma } from '../../lib/prisma'
import { ValidationError } from '../../lib/errors'
import { createOrderFromBundle, requestOrderSelect, toRequestOrder } from '../../lib/bundleOrder'

async function shape(row: any) {
  const { components, order, ...own } = row
  const shapedComponents: Record<string, string> = {}
  // Raw slot -> productId, alongside the resolved-name `components` above —
  // the edit form needs the actual id to preselect each ProductPicker dropdown.
  const componentIds: Record<string, string> = {}
  const prices: Record<string, number> = {}
  for (const c of components) {
    shapedComponents[c.slot] = await getProductName(c.productId)
    componentIds[c.slot] = c.productId
    prices[c.slot] = Number(c.price)
  }
  const total = Object.values(prices).reduce((sum, price) => sum + price, 0)
  return { ...own, order: toRequestOrder(order), components: shapedComponents, componentIds, prices, total }
}

export const customBuildRepository = {
  findMany: async () => {
    const rows = await CustomBuild.findMany({ include: { components: true, order: { select: requestOrderSelect } }, orderBy: { createdAt: 'desc' } })
    return Promise.all(rows.map(shape))
  },

  findById: async (id: string) => {
    const row = await CustomBuild.findUnique({ where: { id }, include: { components: true, order: { select: requestOrderSelect } } })
    return row ? shape(row) : null
  },

  // ponytail: expects `components` as { <slot>: productId } and `prices` as
  // { <slot>: number } (snapshotted per component) — see desktop-pc.repository.ts
  create: async (data: any) => {
    const { components, prices, ...own } = data
    const created = await CustomBuild.create({
      data: {
        ...own,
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
    const { components, prices, ...own } = data
    await CustomBuild.update({ where: { id }, data: own })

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
    const build = await CustomBuild.findUnique({ where: { id }, include: { components: true } })
    if (!build) return null
    if (build.orderId) throw new ValidationError('สเปคนี้ถูกแปลงเป็นคำสั่งซื้อไปแล้ว')
    if (build.components.length === 0) throw new ValidationError('สเปคนี้ยังไม่มีสินค้าที่เลือกไว้')

    const lines = await Promise.all(
      build.components.map(async (c) => ({ productId: c.productId, name: await getProductName(c.productId), category: c.slot, unitPrice: c.price })),
    )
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
