import { Router } from 'express'
import { customerAuthMiddleware, type CustomerAuthenticatedRequest } from '../../middleware/customerAuthMiddleware'
import { customerAddressRepository } from './customer-address.repository'

export const customerAddressRouter = Router()

customerAddressRouter.use(customerAuthMiddleware)

customerAddressRouter.get('/', async (req: CustomerAuthenticatedRequest, res) => {
  res.json(await customerAddressRepository.list(req.customer!.id))
})

customerAddressRouter.post('/', async (req: CustomerAuthenticatedRequest, res) => {
  res.status(201).json(await customerAddressRepository.create(req.customer!.id, req.body))
})

customerAddressRouter.put('/:id', async (req: CustomerAuthenticatedRequest, res) => {
  res.json(await customerAddressRepository.update(req.customer!.id, req.params.id as string, req.body))
})

customerAddressRouter.put('/:id/default', async (req: CustomerAuthenticatedRequest, res) => {
  res.json(await customerAddressRepository.setDefault(req.customer!.id, req.params.id as string))
})

customerAddressRouter.delete('/:id', async (req: CustomerAuthenticatedRequest, res) => {
  res.json(await customerAddressRepository.remove(req.customer!.id, req.params.id as string))
})
