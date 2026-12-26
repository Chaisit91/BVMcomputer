import { Router } from 'express'
import { prisma } from '../../lib/prisma'
import { ADMIN_STALE_MS, cached } from '../../lib/responseCache'
import { deriveDisplayStatus } from '../../lib/stockStatus'

export const dashboardRouter = Router()

/** Every part, with only what a "choose a product" box shows. One small answer serves all the boxes of a form. */
export const productOptionsRouter = Router().get('/', async (req, res) => {
  res.json(
    await cached(
      req,
      'admin:product-options',
      () =>
        prisma.product.findMany({
          where: { category: { notIn: ['promo_set', 'desktop_pc'] } },
          select: { id: true, name: true, sku: true, category: true, sellingPrice: true, promoPrice: true, stock: true },
          orderBy: { name: 'asc' },
        }),
      ADMIN_STALE_MS,
    ),
  )
})

// Just what the dashboards count: the full lists of all eleven categories weigh about 3 MB.
dashboardRouter.get('/products', async (req, res) => {
  res.json(
    await cached(
      req,
      'admin:dashboard-products',
      async () => {
        const products = await prisma.product.findMany({ select: { id: true, name: true, category: true, stock: true, status: true } })
        return products.map((product) => ({ ...product, status: deriveDisplayStatus(product.status, product.stock) }))
      },
      ADMIN_STALE_MS,
    ),
  )
})
