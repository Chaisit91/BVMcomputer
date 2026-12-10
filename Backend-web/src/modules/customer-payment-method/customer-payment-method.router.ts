import { Router } from 'express'
import { customerAuthMiddleware, type CustomerAuthenticatedRequest } from '../../middleware/customerAuthMiddleware'
import { customerPaymentMethodRepository } from './customer-payment-method.repository'

export const customerPaymentMethodRouter = Router()

customerPaymentMethodRouter.use(customerAuthMiddleware)

customerPaymentMethodRouter.get('/', async (req: CustomerAuthenticatedRequest, res) => {
  res.json(await customerPaymentMethodRepository.list(req.customer!.id))
})

// Not implemented: resolving a gateway token into brand/last4/bankName needs
// a payment gateway, and neither side has picked one yet — frontendweb's own
// tokenizeCard() still throws before this would ever be called for real. The
// rest of this router (list/default/delete) works against whatever rows
// exist, so it's ready the day a gateway is wired in on both ends.
customerPaymentMethodRouter.post('/', (_req, res) => {
  res.status(501).json({ message: 'ยังไม่ได้เชื่อมต่อระบบ Payment Gateway จึงยังไม่สามารถเพิ่มบัตรได้' })
})

customerPaymentMethodRouter.put('/:id/default', async (req: CustomerAuthenticatedRequest, res) => {
  res.json(await customerPaymentMethodRepository.setDefault(req.customer!.id, req.params.id as string))
})

customerPaymentMethodRouter.delete('/:id', async (req: CustomerAuthenticatedRequest, res) => {
  res.json(await customerPaymentMethodRepository.remove(req.customer!.id, req.params.id as string))
})
