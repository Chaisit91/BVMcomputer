import { Router } from 'express'
import { ValidationError } from '../../lib/errors'
import { productCatalogRepository } from './product-catalog.repository'

export const productCatalogRouter = Router()

// Registered before the generic "/:category/:id" route below — these are
// single-segment paths so there's no real ambiguity, but order still
// documents intent (most-specific/most-used routes read first).
productCatalogRouter.get('/popular', async (_req, res) => {
  res.json(await productCatalogRepository.popular())
})

productCatalogRouter.get('/best-sellers', async (_req, res) => {
  res.json(await productCatalogRepository.bestSellers())
})

productCatalogRouter.get('/recommendations', async (_req, res) => {
  res.json(await productCatalogRepository.recommendations())
})

productCatalogRouter.get('/recommended-pc-sets', async (_req, res) => {
  res.json(await productCatalogRepository.recommendedPcSets())
})

productCatalogRouter.get('/new-arrivals', async (_req, res) => {
  res.json(await productCatalogRepository.newArrivals())
})

productCatalogRouter.get('/search', async (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim() : ''
  if (!q) {
    res.json([])
    return
  }
  res.json(await productCatalogRepository.search(q))
})

// GET /products?category=cpu
productCatalogRouter.get('/', async (req, res) => {
  const category = typeof req.query.category === 'string' ? req.query.category : undefined
  if (!category) throw new ValidationError('category query param is required')
  const result = await productCatalogRepository.listByCategory(category)
  if (result === null) {
    res.status(404).json({ message: 'Unknown category' })
    return
  }
  res.json(result)
})

// GET /products/:category/:id
productCatalogRouter.get('/:category/:id', async (req, res) => {
  const result = await productCatalogRepository.getOne(req.params.category, req.params.id)
  if (result === null) {
    res.status(404).json({ message: 'Not found' })
    return
  }
  res.json(result)
})
