import { Router } from 'express'
import { productCatalogRepository } from './product-catalog.repository'

export const dealsRouter = Router()

// GET /deals/special — frontendweb's homeApi.getSpecialDeals().
dealsRouter.get('/special', async (_req, res) => {
  res.json(await productCatalogRepository.specialDeals())
})
