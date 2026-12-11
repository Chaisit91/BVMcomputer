import { z } from 'zod'
import { prisma } from '../../lib/prisma'
import { ValidationError } from '../../lib/errors'
import type { Order as OrderRecord } from '../../../generated/prisma'

export const Order = prisma.order
export const OrderLineItem = prisma.orderLineItem
export type { OrderRecord }

const orderLineItemSchema = z.object({
  quantity: z.number().int('quantity must be a whole number').positive('quantity must be greater than 0'),
  unitPrice: z.number().nonnegative('unitPrice must not be negative'),
})

export function assertValidOrderItems(items: unknown) {
  if (!Array.isArray(items)) return
  for (const item of items) {
    const result = orderLineItemSchema.safeParse(item)
    if (!result.success) {
      throw new ValidationError(result.error.issues.map((issue) => issue.message).join('; '))
    }
  }
}

// Same reason as banner.model.ts/coupon.model.ts's date coercion — a bare
// yyyy-mm-dd string (<input type="date">'s value) passes z.coerce.date() but
// Prisma's DateTime column rejects it outright.
export function coerceEstimatedDeliveryBy(data: Record<string, unknown>) {
  if (data.estimatedDeliveryBy === undefined) return {}
  if (!data.estimatedDeliveryBy) return { estimatedDeliveryBy: null }
  const result = z.coerce.date().safeParse(data.estimatedDeliveryBy)
  if (!result.success) throw new ValidationError('invalid estimatedDeliveryBy')
  return { estimatedDeliveryBy: result.data }
}
