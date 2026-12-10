import type { NextFunction, Request, Response } from 'express'
import { prisma } from '../lib/prisma'
import { verifyToken } from '../utils/jwt'

export interface CustomerAuthenticatedRequest extends Request {
  customer?: { id: string }
}

// Separate cookie from admin's bvm_session — a customer and an admin can be
// logged in on the same browser (e.g. testing both apps locally) without one
// session clobbering the other.
export const CUSTOMER_SESSION_COOKIE = 'bvm_customer_session'

export async function customerAuthMiddleware(req: CustomerAuthenticatedRequest, res: Response, next: NextFunction) {
  const token = req.cookies?.[CUSTOMER_SESSION_COOKIE]
  if (!token) {
    res.status(401).json({ message: 'Unauthorized' })
    return
  }

  try {
    const payload = verifyToken(token)
    const customer = await prisma.customer.findUnique({ where: { id: payload.id }, select: { id: true } })
    if (!customer) {
      res.status(401).json({ message: 'Unauthorized' })
      return
    }
    req.customer = { id: customer.id }
    next()
  } catch {
    res.status(401).json({ message: 'Unauthorized' })
  }
}
