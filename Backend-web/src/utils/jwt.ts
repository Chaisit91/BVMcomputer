import crypto from 'crypto'
import jwt from 'jsonwebtoken'

const JWT_SECRET = process.env.JWT_SECRET ?? ''

export interface JwtPayload {
  id: string
  role: string
  /** Which password the session was opened with (see passwordMark). */
  pv?: string
  /** Admins only: when they actually signed in, carried through refreshes. */
  sat?: number
}

// jsonwebtoken adds `iat` (issued-at, seconds since epoch) to every signed
// token automatically — widen the return type so callers can read it back
// (needed to compare against AdminAccount.sessionsInvalidatedAt).
export interface VerifiedJwtPayload extends JwtPayload {
  iat: number
}

export function signToken(payload: JwtPayload, expiresIn: `${number}${'m' | 'h' | 'd'}` = '1d') {
  // The random id keeps two sessions opened in the same second apart, so signing out of one leaves the other.
  return jwt.sign(payload, JWT_SECRET, { expiresIn, jwtid: crypto.randomUUID() })
}

const digest = (text: string) => crypto.createHash('sha256').update(text).digest('hex')

/** Changes when the password does, so sessions opened with the old password stop working. */
export const passwordMark = (passwordHash: string | null) => (passwordHash ? digest(passwordHash).slice(0, 16) : '')

// Signed-out tokens, until they would have expired anyway.
// ponytail: in this process's memory, so a restart forgets them; keep them in the database if that matters.
const revoked = new Map<string, number>()

export function revokeToken(token: string) {
  const now = Date.now()
  for (const [key, expires] of revoked) if (expires < now) revoked.delete(key)
  try {
    const { exp = 0 } = jwt.verify(token, JWT_SECRET) as { exp?: number }
    revoked.set(digest(token), exp * 1000)
  } catch {
    // Already invalid: nothing to revoke.
  }
}

export function verifyToken(token: string): VerifiedJwtPayload {
  const payload = jwt.verify(token, JWT_SECRET) as VerifiedJwtPayload
  if (revoked.has(digest(token))) throw new Error('signed out')
  return payload
}
