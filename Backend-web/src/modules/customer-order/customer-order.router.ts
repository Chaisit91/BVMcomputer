import { Router } from 'express'
import { CUSTOMER_SESSION_COOKIE, customerAuthMiddleware, type CustomerAuthenticatedRequest } from '../../middleware/customerAuthMiddleware'
import { verifyToken } from '../../utils/jwt'
import { customerOrderRepository } from './customer-order.repository'

// Mounted at /api/public/orders — checkout works for a guest too (customer
// session is optional, not required), unlike every other customer-* router.
export const customerOrderCreateRouter = Router()

customerOrderCreateRouter.post('/', async (req, res) => {
  const token = req.cookies?.[CUSTOMER_SESSION_COOKIE]
  let customerId: string | null = null
  if (token) {
    try {
      customerId = verifyToken(token).id
    } catch {
      // invalid/expired session — proceed as a guest checkout rather than erroring
    }
  }
  res.status(201).json(await customerOrderRepository.create(customerId, req.body))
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
