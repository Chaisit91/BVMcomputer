import { Router } from 'express'
import { customerTaxAddressRepository } from './customer-tax-address.repository'

// Admin-side counterpart of customer-tax-address.router.ts — see
// customer-address-admin.router.ts for why this mirrors the self-service one.
export const customerTaxAddressAdminRouter = Router({ mergeParams: true })

customerTaxAddressAdminRouter.get('/', async (req, res) => {
  res.json(await customerTaxAddressRepository.list((req.params as any).customerId))
})

customerTaxAddressAdminRouter.post('/', async (req, res) => {
  res.status(201).json(await customerTaxAddressRepository.create((req.params as any).customerId, req.body))
})

customerTaxAddressAdminRouter.put('/:id', async (req, res) => {
  res.json(await customerTaxAddressRepository.update((req.params as any).customerId, req.params.id, req.body))
})

customerTaxAddressAdminRouter.put('/:id/default', async (req, res) => {
  res.json(await customerTaxAddressRepository.setDefault((req.params as any).customerId, req.params.id))
})

customerTaxAddressAdminRouter.delete('/:id', async (req, res) => {
  res.json(await customerTaxAddressRepository.remove((req.params as any).customerId, req.params.id))
})
