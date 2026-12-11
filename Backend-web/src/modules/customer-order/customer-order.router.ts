import { Router } from 'express'
import { customerAuthMiddleware, type CustomerAuthenticatedRequest } from '../../middleware/customerAuthMiddleware'
import { customerOrderRepository } from './customer-order.repository'

// Mounted at /api/public/orders — checkout now requires a real session, same
// as every other customer-* router (guest checkout was removed; browsing the
// storefront still needs no account at all, only placing an order does).
export const customerOrderCreateRouter = Router()

customerOrderCreateRouter.use(customerAuthMiddleware)

customerOrderCreateRouter.post('/', async (req: CustomerAuthenticatedRequest, res) => {
  res.status(201).json(await customerOrderRepository.create(req.customer!.id, req.body))
})

// Mounted at /api/public/account/orders — history always needs a real session.
export const customerOrderHistoryRouter = Router()

customerOrderHistoryRouter.use(customerAuthMiddleware)

customerOrderHistoryRouter.get('/', async (req: CustomerAuthenticatedRequest, res) => {
  res.json(await customerOrderRepository.listForCustomer(req.customer!.id))
})

customerOrderHistoryRouter.get('/:id', async (req: CustomerAuthenticatedRequest, res) => {
  const order = await customerOrderRepository.getForCustomer(req.customer!.id, req.params.id as string)
  if (!order) {
    res.status(404).json({ message: 'Not found' })
    return
  }
  res.json(order)
})
