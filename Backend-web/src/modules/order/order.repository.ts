import { prisma } from '../../lib/prisma'
import { coerceEstimatedDeliveryBy, Order, OrderLineItem, assertValidOrderItems } from './order.model'

// Line items are nested writes (Order 1-N OrderLineItem), not a plain column,
// so create/update need the { items: { create: [...] } } shape Prisma expects.
export const orderRepository = {
  findMany: () => Order.findMany({ include: { items: true } }),
  findById: (id: string) =>
    Order.findUnique({ where: { id }, include: { items: true, trackingEvents: true, trackingUpdates: true } }),
  create: (data: any) => {
    const { items, ...rest } = data
    assertValidOrderItems(items)
    return Order.create({
      data: { ...rest, items: { create: items ?? [] } },
      include: { items: true },
    })
  },
  update: async (id: string, data: any) => {
    const { items, trackingSteps, ...rest } = data
    if (items) assertValidOrderItems(items)
    const coercedDate = coerceEstimatedDeliveryBy(rest)

    await Order.update({ where: { id }, data: { ...rest, ...coercedDate } })

    if (items) {
      await OrderLineItem.deleteMany({ where: { orderId: id } })
      if (items.length) {
        await OrderLineItem.createMany({ data: items.map((item: any) => ({ ...item, orderId: id })) })
      }
    }

    // Admin only ever sends which steps are "done" (a checklist), not their
    // timestamps — a newly-checked step gets `at: now()`; one already
    // recorded keeps its original time; unchecking one removes it.
    if (Array.isArray(trackingSteps)) {
      const existing = await prisma.orderTrackingEvent.findMany({ where: { orderId: id } })
      const existingSteps = new Set(existing.map((e) => e.step))
      const toAdd = trackingSteps.filter((step: string) => !existingSteps.has(step as any))
      const toRemove = existing.filter((e) => !trackingSteps.includes(e.step))
      if (toAdd.length) {
        await prisma.orderTrackingEvent.createMany({
          data: toAdd.map((step: string) => ({ orderId: id, step: step as any, at: new Date() })),
        })
      }
      if (toRemove.length) {
        await prisma.orderTrackingEvent.deleteMany({ where: { id: { in: toRemove.map((e) => e.id) } } })
      }
    }

    return Order.findUnique({ where: { id }, include: { items: true, trackingEvents: true, trackingUpdates: true } })
  },
  remove: (id: string) => Order.delete({ where: { id } }),
}
