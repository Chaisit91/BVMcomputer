import { Router } from 'express'
import { cached } from '../../lib/responseCache'
import { productCatalogRepository, secondsToThaiMidnight } from './product-catalog.repository'

export const dealsRouter = Router()

// GET /deals/special — frontendweb's homeApi.getSpecialDeals().
dealsRouter.get('/special', async (req, res) => {
  const deals = await cached(req, 'deals', productCatalogRepository.specialDeals)
  // The countdown is worked out per request, never served from the cache.
  res.json(deals.map((deal) => ({ ...deal, endsInSeconds: secondsToThaiMidnight() })))
})
