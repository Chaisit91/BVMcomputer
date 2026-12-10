import { Router } from 'express'
import { customerAddressRepository } from './customer-address.repository'

// Admin-side counterpart of customer-address.router.ts (self-service) — same
// repository, just reading the target customer's id from the URL instead of
// the caller's own session. Lets support staff fix/add an address on a
// customer's behalf (e.g. a phone-in order) when the customer can't do it themselves.
export const customerAddressAdminRouter = Router({ mergeParams: true })

customerAddressAdminRouter.get('/', async (req, res) => {
  res.json(await customerAddressRepository.list((req.params as any).customerId))
})

customerAddressAdminRouter.post('/', async (req, res) => {
  res.status(201).json(await customerAddressRepository.create((req.params as any).customerId, req.body))
})

customerAddressAdminRouter.put('/:id', async (req, res) => {
  res.json(await customerAddressRepository.update((req.params as any).customerId, req.params.id, req.body))
})

customerAddressAdminRouter.put('/:id/default', async (req, res) => {
  res.json(await customerAddressRepository.setDefault((req.params as any).customerId, req.params.id))
})

customerAddressAdminRouter.delete('/:id', async (req, res) => {
  res.json(await customerAddressRepository.remove((req.params as any).customerId, req.params.id))
})
