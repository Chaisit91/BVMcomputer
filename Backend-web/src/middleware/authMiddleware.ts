import type { NextFunction, Request, Response } from 'express'
import { prisma } from '../lib/prisma'
import { passwordMark, verifyToken, type JwtPayload } from '../utils/jwt'

export interface AuthenticatedRequest extends Request {
  user?: JwtPayload & { isTeamLead?: boolean }
}

export const SESSION_COOKIE = 'bvm_session'

const findAdmin = (id: string) =>
  prisma.adminAccount.findUnique({ where: { id }, select: { passwordHash: true, sessionsInvalidatedAt: true, role: true, status: true, isTeamLead: true, lastActiveAt: true } })

// One page asks for several things at once, and each request needs this row: looked up once, kept 15 s.
// ponytail: per-process; with several backend instances a force-logout reaches the others within 15 s.
const KEEP_MS = 15_000
const admins = new Map<string, { row: ReturnType<typeof findAdmin>; at: number }>()

/** Called on every write to accounts, so a force-logout or a changed role counts from the next request. */
export const forgetAdmins = () => admins.clear()

function currentAdmin(req: Request, id: string) {
  const hit = admins.get(id)
  if (hit && Date.now() - hit.at < KEEP_MS && !req.headers['cache-control']?.includes('no-cache')) return hit.row
  const entry = { row: findAdmin(id), at: Date.now() }
  admins.set(id, entry)
  entry.row.catch(() => { if (admins.get(id) === entry) admins.delete(id) })
  return entry.row
}

export async function authMiddleware(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const token = req.cookies?.[SESSION_COOKIE]
  if (!token) {
    res.status(401).json({ message: 'Unauthorized' })
    return
  }

  let payload: JwtPayload & { iat: number; sat?: number }
  try {
    payload = verifyToken(token) as JwtPayload & { iat: number; sat?: number }
  } catch {
    res.status(401).json({ message: 'Unauthorized' })
    return
  }

  // A database hiccup is an error (500, which admin-web retries), never "not signed in".
  const admin = await currentAdmin(req, payload.id)

  // A force-logout sets sessionsInvalidatedAt — any token issued before that
  // moment is rejected even though its signature is still valid. So is a deleted or switched-off account's.
  if (!admin || admin.status !== 'active' || (admin.sessionsInvalidatedAt && (payload.sat ?? payload.iat) * 1000 < admin.sessionsInvalidatedAt.getTime())) {
    res.status(401).json({ message: 'Session revoked' })
    return
  }

  // The token names the password it was opened with, so changing the password ends it, whatever the timing.
  if (payload.pv && payload.pv !== passwordMark(admin.passwordHash)) {
    res.status(401).json({ message: 'Session revoked' })
    return
  }

  // Cheap "online" signal: refresh lastActiveAt on real traffic, not just
  // login, so admin-web can derive online/offline from it. Throttled to
  // once/minute per admin so this doesn't turn into a write on every request.
  if (!admin.lastActiveAt || Date.now() - admin.lastActiveAt.getTime() > 60_000) {
    admin.lastActiveAt = new Date()
    prisma.adminAccount.update({ where: { id: payload.id }, data: { lastActiveAt: admin.lastActiveAt } }).catch(() => {})
  }

  // The role as it is now, not as it was when the token was signed.
  req.user = { ...payload, role: admin.role, isTeamLead: admin.isTeamLead }
  next()
}
