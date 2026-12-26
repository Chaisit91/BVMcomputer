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

/** Who is signed in, for routes that also work for guests; undefined when nobody is. */
export function optionalCustomerId(req: Request): string | undefined {
  const bearer = req.headers.authorization?.match(/^Bearer\s+(.+)$/i)?.[1]
  try {
    return verifyToken(req.cookies?.[CUSTOMER_SESSION_COOKIE] ?? bearer ?? '').id
  } catch {
    return undefined
  }
}

export async function customerAuthMiddleware(req: CustomerAuthenticatedRequest, res: Response, next: NextFunction) {
  // The storefront sends the httpOnly cookie; the mobile app (mobile-app/) has
  // no cookie jar it can rely on, so it sends the same JWT as a Bearer token.
  const bearer = req.headers.authorization?.match(/^Bearer\s+(.+)$/i)?.[1]
  const token = req.cookies?.[CUSTOMER_SESSION_COOKIE] ?? bearer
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
