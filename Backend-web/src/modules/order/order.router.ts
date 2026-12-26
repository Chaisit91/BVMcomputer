import { Router } from 'express'
import { ADMIN_STALE_MS, cached } from '../../lib/responseCache'
import { orderService } from './order.service'

export const orderRouter = Router()

orderRouter.get('/', async (req, res) => {
  res.json(await cached(req, 'admin:order', orderService.list, ADMIN_STALE_MS))
})

orderRouter.get('/:id', async (req, res) => {
  const item = await orderService.getById(req.params.id)
  if (!item) {
    res.status(404).json({ message: 'Not found' })
    return
  }
  res.json(item)
})

orderRouter.post('/', async (req, res) => {
  res.status(201).json(await orderService.create(req.body))
})

orderRouter.put('/:id', async (req, res) => {
  res.json(await orderService.update(req.params.id, req.body))
})

// Extra lines staff write for the customer, e.g. a delay or where the parcel is.
orderRouter.post('/:id/updates', async (req, res) => {
  const update = await orderService.addUpdate(req.params.id, req.body)
  if (!update) {
    res.status(404).json({ message: 'Not found' })
    return
  }
  res.status(201).json(update)
})

orderRouter.delete('/:id/updates/:updateId', async (req, res) => {
  await orderService.removeUpdate(req.params.id, req.params.updateId)
  res.status(204).send()
})

orderRouter.delete('/:id', async (req, res) => {
  await orderService.remove(req.params.id)
  res.status(204).send()
})
