import { Router } from 'express'
import { customerAuthMiddleware, type CustomerAuthenticatedRequest } from '../../middleware/customerAuthMiddleware'
import { customerTaxAddressRepository } from './customer-tax-address.repository'

export const customerTaxAddressRouter = Router()

customerTaxAddressRouter.use(customerAuthMiddleware)

customerTaxAddressRouter.get('/', async (req: CustomerAuthenticatedRequest, res) => {
  res.json(await customerTaxAddressRepository.list(req.customer!.id))
})

customerTaxAddressRouter.post('/', async (req: CustomerAuthenticatedRequest, res) => {
  res.status(201).json(await customerTaxAddressRepository.create(req.customer!.id, req.body))
})

customerTaxAddressRouter.put('/:id', async (req: CustomerAuthenticatedRequest, res) => {
  res.json(await customerTaxAddressRepository.update(req.customer!.id, req.params.id as string, req.body))
})

customerTaxAddressRouter.put('/:id/default', async (req: CustomerAuthenticatedRequest, res) => {
  res.json(await customerTaxAddressRepository.setDefault(req.customer!.id, req.params.id as string))
})

customerTaxAddressRouter.delete('/:id', async (req: CustomerAuthenticatedRequest, res) => {
  res.json(await customerTaxAddressRepository.remove(req.customer!.id, req.params.id as string))
})
