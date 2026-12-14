import { Router } from 'express'
import { ipRateLimit } from '../../middleware/ipRateLimit'
import { checkBuildCompatibility } from './build.service'
import { getBuildModels } from '../build-model/build-model.service'

// No auth — the storefront's PC builder calls this on every pick/step change.
// Mounted at /api/public/build.
export const buildPublicRouter = Router()

const limit = ipRateLimit(60, 60_000, 'มีการตรวจสเปคถี่เกินไป กรุณาลองใหม่ในอีกสักครู่')

buildPublicRouter.post('/compatibility', limit, async (req, res) => {
  res.json(await checkBuildCompatibility(req.body))
})

// The 3D model files for the picked parts (src/modules/build-model).
buildPublicRouter.post('/models', limit, async (req, res) => {
  res.json(await getBuildModels(req.body))
})
