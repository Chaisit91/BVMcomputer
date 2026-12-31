import { Router } from 'express'
import { ValidationError } from '../../lib/errors'
import { ipRateLimit } from '../../middleware/ipRateLimit'
import { cached } from '../../lib/responseCache'
import { productCatalogRepository } from './product-catalog.repository'

export const productCatalogRouter = Router()

// Registered before the generic "/:category/:id" route below — these are
// single-segment paths so there's no real ambiguity, but order still
// documents intent (most-specific/most-used routes read first).
productCatalogRouter.get('/popular', async (req, res) => {
  res.json(await cached(req, 'popular', productCatalogRepository.popular))
})

productCatalogRouter.get('/best-sellers', async (req, res) => {
  res.json(await cached(req, 'best-sellers', productCatalogRepository.bestSellers))
})

productCatalogRouter.get('/recommendations', async (req, res) => {
  res.json(await cached(req, 'recommendations', productCatalogRepository.recommendations))
})

productCatalogRouter.get('/recommended-pc-sets', async (req, res) => {
  res.json(await cached(req, 'recommended-pc-sets', productCatalogRepository.recommendedPcSets))
})

productCatalogRouter.get('/new-arrivals', async (req, res) => {
  res.json(await cached(req, 'new-arrivals', productCatalogRepository.newArrivals))
})

productCatalogRouter.get('/search', ipRateLimit(120, 60_000, 'ค้นหาบ่อยเกินไป กรุณารอสักครู่'), async (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 200) : ''
  if (!q) {
    res.json([])
    return
  }
  res.json(await productCatalogRepository.search(q))
})

productCatalogRouter.post('/cart-check', async (req, res) => {
  const ids: unknown = req.body?.ids
  if (!Array.isArray(ids) || ids.length > 200 || !ids.every((id) => typeof id === 'string' && id.length <= 100)) {
    throw new ValidationError('ids must be a list of at most 200 product ids')
  }
  res.json(await productCatalogRepository.cartCheck([...new Set(ids as string[])]))
})

// GET /products?category=cpu
productCatalogRouter.get('/', async (req, res) => {
  const category = typeof req.query.category === 'string' ? req.query.category : undefined
  if (!category) throw new ValidationError('category query param is required')
  const result = await cached(req, `list:${category}`, () => productCatalogRepository.listByCategory(category))
  if (result === null) {
    res.status(404).json({ message: 'Unknown category' })
    return
  }
  res.json(result)
})

// GET /products/:category/:id
productCatalogRouter.get('/:category/:id', async (req, res) => {
  const result = await cached(req, `one:${req.params.category}:${req.params.id}`, () =>
    productCatalogRepository.getOne(req.params.category, req.params.id),
  )
  if (result === null) {
    res.status(404).json({ message: 'Not found' })
    return
  }
  res.json(result)
})
