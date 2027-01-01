import type { Response } from 'express'
import { SESSION_COOKIE, type AuthenticatedRequest } from '../../middleware/authMiddleware'
import { signToken, type JwtPayload } from '../../utils/jwt'

const DAY_MS = 24 * 60 * 60 * 1000

export function setSessionCookie(res: Response, token: string, remember: boolean) {
  res.cookie(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    // omit maxAge when not "remembered" so it's a session cookie, cleared on browser close
    ...(remember ? { maxAge: 30 * DAY_MS } : {}),
  })
}

/**
 * A fresh token for whoever is signed in; a remembered login (30-day token) stays remembered. Returns false once
 * 30 days have passed since they typed their password: a copied cookie must not be renewable for ever.
 */
export function reissueSession(req: AuthenticatedRequest, res: Response, pv = req.user!.pv, typedNow = false) {
  const { iat = 0, exp = 0, sat: since = iat } = req.user as JwtPayload & { iat?: number; exp?: number }
  // After changing their own password the session starts over: the old sign-in time is now revoked.
  const sat = typedNow ? Math.floor(Date.now() / 1000) : since
  if (sat && Date.now() - sat * 1000 > 30 * DAY_MS) return false
  const remember = (exp - iat) * 1000 > DAY_MS
  setSessionCookie(res, signToken({ id: req.user!.id, role: req.user!.role, pv, sat }, remember ? '30d' : '1d'), remember)
  return true
}
