import { Router } from 'express'
import { airCoolerService } from './air-cooler.service'

export const airCoolerRouter = Router()

airCoolerRouter.get('/', async (req, res) => {
  res.json(await airCoolerService.list())
})

airCoolerRouter.get('/:id', async (req, res) => {
  const item = await airCoolerService.getById(req.params.id)
  if (!item) {
    res.status(404).json({ message: 'Not found' })
    return
  }
  res.json(item)
})

airCoolerRouter.post('/', async (req, res) => {
  res.status(201).json(await airCoolerService.create(req.body))
})

airCoolerRouter.put('/:id', async (req, res) => {
  res.json(await airCoolerService.update(req.params.id, req.body))
})

airCoolerRouter.delete('/:id', async (req, res) => {
  await airCoolerService.remove(req.params.id)
  res.status(204).send()
})
