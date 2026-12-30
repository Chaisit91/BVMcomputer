import type { Response } from 'express'
import { SESSION_COOKIE, type AuthenticatedRequest } from '../../middleware/authMiddleware'
import { signToken } from '../../utils/jwt'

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

/** A fresh token for whoever is signed in; a remembered login (30-day token) stays remembered. */
export function reissueSession(req: AuthenticatedRequest, res: Response) {
  const { iat = 0, exp = 0 } = req.user as { iat?: number; exp?: number }
  const remember = (exp - iat) * 1000 > DAY_MS
  setSessionCookie(res, signToken({ id: req.user!.id, role: req.user!.role }, remember ? '30d' : '1d'), remember)
}
