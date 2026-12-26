import { Router } from 'express'
import { ADMIN_STALE_MS, cached } from '../../lib/responseCache'
import { liquidCoolerService } from './liquid-cooler.service'

export const liquidCoolerRouter = Router()

liquidCoolerRouter.get('/', async (req, res) => {
  res.json(await cached(req, 'admin:liquid-cooler', liquidCoolerService.list, ADMIN_STALE_MS))
})

liquidCoolerRouter.get('/:id', async (req, res) => {
  const item = await liquidCoolerService.getById(req.params.id)
  if (!item) {
    res.status(404).json({ message: 'Not found' })
    return
  }
  res.json(item)
})

liquidCoolerRouter.post('/', async (req, res) => {
  res.status(201).json(await liquidCoolerService.create(req.body))
})

liquidCoolerRouter.put('/:id', async (req, res) => {
  res.json(await liquidCoolerService.update(req.params.id, req.body))
})

liquidCoolerRouter.delete('/:id', async (req, res) => {
  await liquidCoolerService.remove(req.params.id)
  res.status(204).send()
})
