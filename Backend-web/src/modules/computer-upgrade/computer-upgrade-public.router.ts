import { Router } from 'express'
import { customerAuthMiddleware, type CustomerAuthenticatedRequest } from '../../middleware/customerAuthMiddleware'
import { ipRateLimit } from '../../middleware/ipRateLimit'
import { assertValidComputerUpgradeSubmission } from '../../schemas/computerUpgradePublic.schema'
import { computerUpgradeService } from './computer-upgrade.service'

export const computerUpgradePublicRouter = Router()

// Now requires a real customer session — only customer-owned fields are
// ever read from the body; admin/AI-only fields (newProductId,
// newProductPrice, aiRecommendation, verifiedByAdmin, status) are set here
// by the server, never taken from the request, no matter what a caller sends.
computerUpgradePublicRouter.use(customerAuthMiddleware)

const submissions = ipRateLimit(20, 60 * 60_000, 'ส่งคำขอบ่อยเกินไป กรุณารอสักครู่')
computerUpgradePublicRouter.post('/', submissions, async (req: CustomerAuthenticatedRequest, res) => {
  const data = assertValidComputerUpgradeSubmission(req.body)

  const created = await computerUpgradeService.create({
    customerId: req.customer!.id,
    customerNameSnapshot: data.customerName,
    customerPhone: data.customerPhone,
    notes: data.notes,
    status: 'pending_review',
    requestedByCustomer: true,
    items: data.items.map((item) => ({
      slot: item.slot,
      oldItemDescription: item.oldItemDescription,
      customerWantsUpgrade: item.customerWantsUpgrade,
    })),
  })

  res.status(201).json({ id: created!.id })
})
