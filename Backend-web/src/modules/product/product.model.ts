import { randomInt } from 'node:crypto'
import { z } from 'zod'
import { prisma } from '../../lib/prisma'
import { ValidationError } from '../../lib/errors'
import type { Product as ProductRecord } from '../../../generated/prisma'

// Product is the one entity every catalog module (cpu, gpu, ram, motherboard,
// psu, case, cooling, storage, desktop-pc, promo-set) is ultimately rooted
// in — it lives here, once, instead of inside any single one of them.
export const Product = prisma.product
export type { ProductRecord }

// Mirrors the CHECK constraints in prisma/manual/constraints.sql — this catches
// the same mistakes earlier, with a readable message instead of a raw Postgres
// error, but the DB constraint stays as the real last line of defense.
const productPricingSchema = z
  .object({
    sellingPrice: z.number().nonnegative('sellingPrice must not be negative'),
    costPrice: z.number().nonnegative('costPrice must not be negative').nullish(),
    promoPrice: z.number().nonnegative('promoPrice must not be negative').nullish(),
    stock: z.number().int('stock must be a whole number').nonnegative('stock must not be negative'),
  })
  .partial()
  .refine((data) => data.promoPrice == null || data.sellingPrice == null || data.promoPrice <= data.sellingPrice, {
    message: 'promoPrice must not exceed sellingPrice',
    path: ['promoPrice'],
  })

// Product.sku (and PromoSet.code, which doubles as its Product's sku) is
// @unique with no DB default — every create path must assign one itself
// rather than trust whatever the client sent (or didn't).
export function generateSku(prefix: string): string {
  // The random tail keeps two made in the same millisecond apart.
  return `${prefix}-${Date.now().toString(36)}${randomInt(36 ** 3).toString(36).padStart(3, '0')}`.toUpperCase()
}

export function assertValidProductPricing(data: Record<string, unknown>) {
  const { sellingPrice, costPrice, promoPrice, stock } = data
  const result = productPricingSchema.safeParse({ sellingPrice, costPrice, promoPrice, stock })
  if (!result.success) {
    throw new ValidationError(result.error.issues.map((issue) => issue.message).join('; '))
  }
}
