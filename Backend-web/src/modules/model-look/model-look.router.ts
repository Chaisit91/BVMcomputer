import { Router } from 'express'
import { clearModelLook, generateModelLook, getModelLook } from './model-look.service'

// Admin: a product's 3D model colours read from its photo (model-look.service.ts).
// Mounted at /api/products/:productId/model-look.
export const modelLookRouter = Router({ mergeParams: true })

const productIdOf = (req: { params: unknown }) => (req.params as { productId: string }).productId

modelLookRouter.get('/', async (req, res) => {
  res.json(await getModelLook(productIdOf(req)))
})

// One AI call with the photo: takes up to ~2 minutes.
modelLookRouter.post('/', async (req, res) => {
  res.json(await generateModelLook(productIdOf(req)))
})

modelLookRouter.delete('/', async (req, res) => {
  res.json(await clearModelLook(productIdOf(req)))
})
