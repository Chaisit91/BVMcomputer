import { Router } from 'express'
import { couponService } from './coupon.service'

export const couponRouter = Router()

couponRouter.get('/', async (req, res) => {
  res.json(await couponService.list())
})

couponRouter.get('/:id', async (req, res) => {
  const item = await couponService.getById(req.params.id)
  if (!item) {
    res.status(404).json({ message: 'Not found' })
    return
  }
  res.json(item)
})

couponRouter.post('/', async (req, res) => {
  res.status(201).json(await couponService.create(req.body))
})

couponRouter.put('/:id', async (req, res) => {
  res.json(await couponService.update(req.params.id, req.body))
})

couponRouter.delete('/:id', async (req, res) => {
  await couponService.remove(req.params.id)
  res.status(204).send()
})
