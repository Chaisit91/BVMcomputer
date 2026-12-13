import { Router } from 'express'
import { ipRateLimit } from '../../middleware/ipRateLimit'
import { checkBuildCompatibility } from './buildCompatibility.service'

// No auth — the storefront's PC builder calls this on every pick/step change.
// Mounted at /api/public/build. Two AI calls per request, so a generous cap.
export const buildPublicRouter = Router()

const limit = ipRateLimit(60, 60_000, 'มีการตรวจสเปคถี่เกินไป กรุณาลองใหม่ในอีกสักครู่')

buildPublicRouter.post('/compatibility', limit, async (req, res) => {
  res.json(await checkBuildCompatibility(req.body))
})
