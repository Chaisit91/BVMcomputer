import { prisma } from '../../lib/prisma'
import { catalogCategoryToSlug } from '../../lib/catalogSlug'

function toEntry(item: { productId: string; addedAt: Date; product: { category: string } }) {
  return {
    category: catalogCategoryToSlug(item.product.category as any),
    productId: item.productId,
    addedAt: item.addedAt.toISOString(),
  }
}

export const customerWishlistRepository = {
  list: async (customerId: string) => {
    const items = await prisma.customerWishlistItem.findMany({
      where: { customerId },
      orderBy: { addedAt: 'desc' },
      include: { product: { select: { category: true } } },
    })
    return items.map(toEntry)
  },

  // Idempotent — adding an already-wishlisted product just returns the
  // existing entry instead of erroring, matching frontendweb's own demo-mode
  // behavior ("existing ? return existing : create").
  add: async (customerId: string, productId: string) => {
    const item = await prisma.customerWishlistItem.upsert({
      where: { customerId_productId: { customerId, productId } },
      update: {},
      create: { customerId, productId },
      include: { product: { select: { category: true } } },
    })
    return toEntry(item)
  },

  remove: (customerId: string, productId: string) =>
    prisma.customerWishlistItem.deleteMany({ where: { customerId, productId } }),
}
