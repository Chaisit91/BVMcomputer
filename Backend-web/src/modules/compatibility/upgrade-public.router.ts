import { Router } from 'express'
import { ipRateLimit } from '../../middleware/ipRateLimit'
import { analyzeUpgrade } from './upgrade.service'

// No auth — the storefront's upgrade advisor calls this for anonymous visitors.
// Mounted at /api/public/upgrade.
export const upgradePublicRouter = Router()

const limit = ipRateLimit(20, 60_000, 'มีการวิเคราะห์ถี่เกินไป กรุณาลองใหม่ในอีกสักครู่')

upgradePublicRouter.post('/analyze', limit, async (req, res) => {
  res.json(await analyzeUpgrade(req.body))
})
