import { Router } from 'express'
import { ipRateLimit } from '../../middleware/ipRateLimit'
import { analyzeUpgrade, suggestUpgradeSets } from './upgrade.service'

// No auth — the storefront's upgrade advisor calls this for anonymous visitors.
// Mounted at /api/public/upgrade.
export const upgradePublicRouter = Router()

const limit = ipRateLimit(20, 60_000, 'มีการวิเคราะห์ถี่เกินไป กรุณาลองใหม่ในอีกสักครู่')

upgradePublicRouter.post('/analyze', limit, async (req, res) => {
  res.json(await analyzeUpgrade(req.body))
})

// Ready-made upgrade sets from the AI for step 2 (one AI call each, so a tighter limit).
const setsLimit = ipRateLimit(10, 60_000, 'ขอชุดอัปเกรดถี่เกินไป กรุณาลองใหม่ในอีกสักครู่')

upgradePublicRouter.post('/sets', setsLimit, async (req, res) => {
  res.json(await suggestUpgradeSets(req.body))
})
