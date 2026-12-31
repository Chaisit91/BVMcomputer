import { Router } from 'express'
import { ipRateLimit } from '../../middleware/ipRateLimit'
import { aiAccess } from '../../middleware/aiAccess'
import { analyzeUpgrade, suggestUpgradeSets } from './upgrade.service'

// The storefront's upgrade advisor. Both calls cost money at the AI, so they need a signed-in customer.
// Mounted at /api/public/upgrade.
export const upgradePublicRouter = Router()

const limit = ipRateLimit(20, 60_000, 'มีการวิเคราะห์ถี่เกินไป กรุณาลองใหม่ในอีกสักครู่')

upgradePublicRouter.post('/analyze', limit, ...aiAccess, async (req, res) => {
  res.json(await analyzeUpgrade(req.body))
})

// Ready-made upgrade sets from the AI for step 2 (one AI call each, so a tighter limit).
const setsLimit = ipRateLimit(10, 60_000, 'ขอชุดอัปเกรดถี่เกินไป กรุณาลองใหม่ในอีกสักครู่')

upgradePublicRouter.post('/sets', setsLimit, ...aiAccess, async (req, res) => {
  res.json(await suggestUpgradeSets(req.body))
})
