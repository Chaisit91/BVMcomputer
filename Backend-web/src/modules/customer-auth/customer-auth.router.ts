import type { Response } from 'express'
import { Router } from 'express'
import { OAuth2Client } from 'google-auth-library'
import { prisma } from '../../lib/prisma'
import { ValidationError } from '../../lib/errors'
import {
  CUSTOMER_SESSION_COOKIE,
  customerAuthMiddleware,
  type CustomerAuthenticatedRequest,
} from '../../middleware/customerAuthMiddleware'
import { signToken } from '../../utils/jwt'
import { comparePassword, hashPassword } from '../../utils/password'

export const customerAuthRouter = Router()

// Lazily constructed, same reasoning as the Brevo/email client — a missing
// GOOGLE_CLIENT_ID shouldn't crash the whole server, only "Sign in with Google" itself.
let googleClient: OAuth2Client | null | undefined
function getGoogleClient(): OAuth2Client | null {
  if (googleClient === undefined) {
    googleClient = process.env.GOOGLE_CLIENT_ID ? new OAuth2Client(process.env.GOOGLE_CLIENT_ID) : null
  }
  return googleClient
}

const DAY_MS = 24 * 60 * 60 * 1000

function setSessionCookie(res: Response, token: string, remember: boolean) {
  res.cookie(CUSTOMER_SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    ...(remember ? { maxAge: 30 * DAY_MS } : {}),
  })
}

// Matches frontendweb's AuthUser shape exactly (id/email/name) — `token` is
// deliberately omitted from every response here: frontendweb's own type treats
// it as optional for "cookie-session backends", and withCredentials already
// carries CUSTOMER_SESSION_COOKIE on every request.
function toAuthUser(customer: { id: string; email: string; fullName: string }) {
  return { id: customer.id, email: customer.email, name: customer.fullName }
}

customerAuthRouter.post('/register', async (req, res) => {
  const { email, password, name, phone, birthDate } = req.body
  if (typeof email !== 'string' || !email.trim()) throw new ValidationError('email is required')
  if (typeof password !== 'string' || password.length < 8) throw new ValidationError('password must be at least 8 characters')
  if (typeof name !== 'string' || !name.trim()) throw new ValidationError('name is required')
  if (typeof phone !== 'string' || !phone.trim()) throw new ValidationError('phone is required')

  const existing = await prisma.customer.findUnique({ where: { email } })
  if (existing) {
    res.status(409).json({ message: 'อีเมลนี้ถูกใช้งานแล้ว' })
    return
  }

  const passwordHash = await hashPassword(password)
  const customer = await prisma.customer.create({
    data: {
      email,
      fullName: name,
      phone,
      username: email,
      customerCode: `CUS-${Date.now()}`,
      passwordHash,
      ...(typeof birthDate === 'string' && birthDate ? { birthDate: new Date(birthDate) } : {}),
    },
  })

  const token = signToken({ id: customer.id, role: 'customer' }, '1d')
  setSessionCookie(res, token, false)
  res.status(201).json({ user: toAuthUser(customer) })
})

// No password involved — "credential" is the ID token Google Identity Services
// hands the frontend after the person picks a Google account. Verifying it here
// (signature, audience, expiry) is what proves the request actually came from
// that Google account, not just a client claiming it did.
customerAuthRouter.post('/google', async (req, res) => {
  const { credential } = req.body ?? {}
  if (typeof credential !== 'string' || !credential) throw new ValidationError('credential is required')

  const client = getGoogleClient()
  if (!client) {
    res.status(503).json({ message: 'ระบบเข้าสู่ระบบด้วย Google ยังไม่พร้อมใช้งาน' })
    return
  }

  let payload: { sub: string; email: string; name?: string; picture?: string }
  try {
    const ticket = await client.verifyIdToken({ idToken: credential, audience: process.env.GOOGLE_CLIENT_ID })
    const data = ticket.getPayload()
    if (!data?.email) throw new Error('missing email claim')
    payload = { sub: data.sub, email: data.email, name: data.name, picture: data.picture }
  } catch {
    res.status(401).json({ message: 'ยืนยันตัวตนกับ Google ไม่สำเร็จ' })
    return
  }

  // googleId first (returning Google user), then email (an existing
  // password account signing in with Google for the first time — link it
  // rather than create a duplicate), then create a brand-new account.
  let customer =
    (await prisma.customer.findUnique({ where: { googleId: payload.sub } })) ??
    (await prisma.customer.findUnique({ where: { email: payload.email } }))

  if (customer) {
    if (!customer.googleId) customer = await prisma.customer.update({ where: { id: customer.id }, data: { googleId: payload.sub } })
  } else {
    customer = await prisma.customer.create({
      data: {
        email: payload.email,
        fullName: payload.name || payload.email,
        phone: '',
        username: payload.email,
        customerCode: `CUS-${Date.now()}`,
        avatarUrl: payload.picture,
        googleId: payload.sub,
      },
    })
  }

  await prisma.customer.update({ where: { id: customer.id }, data: { lastActiveAt: new Date() } })

  const token = signToken({ id: customer.id, role: 'customer' }, '30d')
  setSessionCookie(res, token, true)
  res.json({ user: toAuthUser(customer) })
})

customerAuthRouter.post('/login', async (req, res) => {
  const { email, password, remember } = req.body
  const customer = await prisma.customer.findUnique({ where: { email } })
  const valid = customer?.passwordHash ? await comparePassword(password, customer.passwordHash) : false
  if (!customer || !valid) {
    res.status(401).json({ message: 'อีเมลหรือรหัสผ่านไม่ถูกต้อง' })
    return
  }

  await prisma.customer.update({ where: { id: customer.id }, data: { lastActiveAt: new Date() } })

  const token = signToken({ id: customer.id, role: 'customer' }, remember ? '30d' : '1d')
  setSessionCookie(res, token, Boolean(remember))
  res.json({ user: toAuthUser(customer) })
})

customerAuthRouter.get('/me', customerAuthMiddleware, async (req: CustomerAuthenticatedRequest, res) => {
  const customer = await prisma.customer.findUnique({ where: { id: req.customer!.id } })
  if (!customer) {
    res.status(401).json({ message: 'Unauthorized' })
    return
  }
  res.json({ user: toAuthUser(customer) })
})

customerAuthRouter.post('/logout', (_req, res) => {
  res.clearCookie(CUSTOMER_SESSION_COOKIE)
  res.status(204).send()
})
