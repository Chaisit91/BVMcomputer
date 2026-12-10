import { Router } from 'express'
import { ValidationError } from '../../lib/errors'
import { customerAuthMiddleware, type CustomerAuthenticatedRequest } from '../../middleware/customerAuthMiddleware'
import { customerWishlistRepository } from './customer-wishlist.repository'

export const customerWishlistRouter = Router()

customerWishlistRouter.use(customerAuthMiddleware)

customerWishlistRouter.get('/', async (req: CustomerAuthenticatedRequest, res) => {
  res.json(await customerWishlistRepository.list(req.customer!.id))
})

// `category` in the body is accepted (frontendweb always sends it) but never
// trusted — the real category always comes from the product row itself, so
// a stale/wrong value from the client can't desync the two.
customerWishlistRouter.post('/', async (req: CustomerAuthenticatedRequest, res) => {
  const { productId } = req.body
  if (typeof productId !== 'string' || !productId) throw new ValidationError('productId is required')
  res.status(201).json(await customerWishlistRepository.add(req.customer!.id, productId))
})

customerWishlistRouter.delete('/:category/:productId', async (req: CustomerAuthenticatedRequest, res) => {
  await customerWishlistRepository.remove(req.customer!.id, req.params.productId as string)
  res.status(204).send()
})
