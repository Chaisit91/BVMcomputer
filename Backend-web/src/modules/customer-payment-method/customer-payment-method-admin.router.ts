import { Router } from 'express'
import { customerPaymentMethodRepository } from './customer-payment-method.repository'

// View + delete only — no admin create/edit route on purpose. Card details
// must only ever come from the payment gateway's own token response; letting
// an admin type card numbers in directly would defeat the whole point of
// never storing raw card data (see customer-payment-method.router.ts).
export const customerPaymentMethodAdminRouter = Router({ mergeParams: true })

customerPaymentMethodAdminRouter.get('/', async (req, res) => {
  res.json(await customerPaymentMethodRepository.list((req.params as any).customerId))
})

customerPaymentMethodAdminRouter.put('/:id/default', async (req, res) => {
  res.json(await customerPaymentMethodRepository.setDefault((req.params as any).customerId, req.params.id))
})

customerPaymentMethodAdminRouter.delete('/:id', async (req, res) => {
  res.json(await customerPaymentMethodRepository.remove((req.params as any).customerId, req.params.id))
})
