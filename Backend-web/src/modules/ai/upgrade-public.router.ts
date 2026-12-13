import { Router } from 'express'
import { ipRateLimit } from '../../middleware/ipRateLimit'
import { analyzeUpgrade } from './upgradeAnalysis.service'

// No auth — the storefront's upgrade advisor calls this for anonymous visitors.
// Mounted at /api/public/upgrade.
export const upgradePublicRouter = Router()

// One analysis can make a few dozen calls to the single-threaded AI service
// (one /v1/evaluate per candidate it tries), so anonymous use is capped tightly.
const limit = ipRateLimit(6, 60_000, 'มีการวิเคราะห์ถี่เกินไป กรุณาลองใหม่ในอีกสักครู่')

upgradePublicRouter.post('/analyze', limit, async (req, res) => {
  res.json(await analyzeUpgrade(req.body))
})
