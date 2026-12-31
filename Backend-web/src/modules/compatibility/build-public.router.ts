import { Router } from 'express'
import { ipRateLimit } from '../../middleware/ipRateLimit'
import { aiAccess } from '../../middleware/aiAccess'
import { checkBuildCompatibility } from './build.service'
import { getBuildModels } from '../build-model/build-model.service'
import { askBuildAdvisor } from '../build-advisor/advisor.service'

// The storefront's PC builder calls this on every pick/step change; only the AI chat needs a sign-in.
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

// The "ปรึกษา AI" chat (src/modules/build-advisor). Each message is one OpenAI
// call, so its limit is far lower than the rule checks'.
const advisorLimit = ipRateLimit(10, 60_000, 'ส่งข้อความถี่เกินไป กรุณารอสักครู่แล้วลองใหม่')

buildPublicRouter.post('/advisor', advisorLimit, ...aiAccess, async (req, res) => {
  res.json(await askBuildAdvisor(req.body))
})
