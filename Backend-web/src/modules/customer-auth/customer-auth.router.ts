import { readVerification, sendVerification } from '../../utils/emailVerification'
import { assertProfileLengths } from '../../lib/profileLimits'
import type { Response } from 'express'
import { Router } from 'express'
import { OAuth2Client } from 'google-auth-library'
import { prisma } from '../../lib/prisma'
import { ValidationError } from '../../lib/errors'
import { passwordPolicyError } from '../../lib/passwordPolicy'
import {
  CUSTOMER_SESSION_COOKIE,
  customerAuthMiddleware,
  customerToken,
  type CustomerAuthenticatedRequest,
} from '../../middleware/customerAuthMiddleware'
import { sendCustomerPasswordResetEmail, sendGoogleOnlyAccountNoticeEmail } from '../../utils/email'
import { failedLoginLimit, ipRateLimit } from '../../middleware/ipRateLimit'
import { passwordMark, revokeToken, signToken } from '../../utils/jwt'
import { comparePassword, hashPassword } from '../../utils/password'
import { createPasswordSetupToken, hashPasswordSetupToken } from '../../utils/passwordSetupToken'

export const customerAuthRouter = Router()

// Postgres' @unique on email is case-sensitive, but a person doesn't reliably type (or Google
// doesn't reliably hand back) the same casing every time — without this, "User@gmail.com" typed
// at registration and "user@gmail.com" from Google sign-in look like two different people and
// silently create a second account instead of linking to the first.
const normalizeEmail = (email: string) => email.trim().toLowerCase()

// Lazily constructed, same reasoning as the Mailjet client — a missing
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

// Matches frontendweb's AuthUser shape exactly (id/email/name/avatarUrl) — `token` is
// deliberately omitted from every response here: frontendweb's own type treats
// it as optional for "cookie-session backends", and withCredentials already
// carries CUSTOMER_SESSION_COOKIE on every request.
function toAuthUser(customer: { id: string; email: string; fullName: string; avatarUrl?: string | null }) {
  return { id: customer.id, email: customer.email, name: customer.fullName, avatarUrl: customer.avatarUrl ?? undefined }
}

// The mobile app (header "X-Client: mobile") keeps the session token itself in
// the phone's secure storage and sends it back as "Authorization: Bearer",
// so only it gets the token in the response body; browsers keep relying on
// the httpOnly cookie, out of reach of page scripts.
function mobileToken(req: { headers: Record<string, unknown> }, token: string) {
  return req.headers['x-client'] === 'mobile' ? { token } : {}
}

customerAuthRouter.post('/register', ipRateLimit(60, 60 * 60_000, 'สมัครสมาชิกถี่เกินไป กรุณาลองใหม่ภายหลัง'), async (req, res) => {
  const { password, name, phone, birthDate } = req.body ?? {}
  if (typeof req.body?.email !== 'string' || !req.body.email.trim()) throw new ValidationError('email is required')
  const email = normalizeEmail(req.body.email)
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new ValidationError('รูปแบบอีเมลไม่ถูกต้อง')
  if (typeof password !== 'string') throw new ValidationError('password is required')
  const passwordError = passwordPolicyError(password)
  if (passwordError) throw new ValidationError(passwordError)
  if (typeof name !== 'string' || !name.trim()) throw new ValidationError('name is required')
  if (typeof phone !== 'string' || !phone.trim()) throw new ValidationError('phone is required')
  assertProfileLengths({ name, phone })
  if (birthDate && Number.isNaN(Date.parse(String(birthDate)))) throw new ValidationError('วันเกิดไม่ถูกต้อง')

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

  void sendVerification(customer)
  const token = signToken({ id: customer.id, role: 'customer', pv: passwordMark(customer.passwordHash) }, '1d')
  setSessionCookie(res, token, false)
  res.status(201).json({ user: toAuthUser(customer), ...mobileToken(req, token) })
})

// No password involved — "credential" is the ID token Google Identity Services
// hands the frontend after the person picks a Google account. Verifying it here
// (signature, audience, expiry) is what proves the request actually came from
// that Google account, not just a client claiming it did.
customerAuthRouter.post('/google', async (req, res) => {
  const { credential, remember } = req.body ?? {}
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
    if (!data?.email || !data.email_verified) throw new Error('missing or unconfirmed email')
    payload = { sub: data.sub, email: normalizeEmail(data.email), name: data.name, picture: data.picture }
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

  // Same address, different Google account (a re-issued mailbox): the old owner's account is not this person's.
  if (customer?.googleId && customer.googleId !== payload.sub) {
    res.status(401).json({ message: 'อีเมลนี้ผูกกับบัญชี Google อื่นอยู่ กรุณาติดต่อร้าน' })
    return
  }

  if (customer) {
    // We never check that whoever registered with a password owns the email, but Google just did. So the old password
    // goes (and every session opened with it): otherwise a stranger who registered first could still get in.
    if (!customer.googleId) {
      customer = await prisma.customer.update({
        where: { id: customer.id },
        data: { googleId: payload.sub, passwordHash: null, passwordResetTokenHash: null, passwordResetExpiresAt: null },
      })
    }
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

  if (customer.status === 'suspended') {
    res.status(403).json({ message: 'บัญชีนี้ถูกระงับการใช้งาน กรุณาติดต่อร้าน' })
    return
  }

  await prisma.customer.update({ where: { id: customer.id }, data: { lastActiveAt: new Date(), emailVerifiedAt: customer.emailVerifiedAt ?? new Date() } })

  const token = signToken({ id: customer.id, role: 'customer', pv: passwordMark(customer.passwordHash) }, remember ? '30d' : '1d')
  setSessionCookie(res, token, Boolean(remember))
  res.json({ user: toAuthUser(customer) })
})

customerAuthRouter.post('/login', failedLoginLimit('email'), async (req, res) => {
  const { password, remember, email: rawEmail } = req.body ?? {}
  if (typeof rawEmail !== 'string' || typeof password !== 'string') throw new ValidationError('กรุณากรอกอีเมลและรหัสผ่าน')
  const email = normalizeEmail(rawEmail)
  const customer = await prisma.customer.findUnique({ where: { email } })
  const valid = customer?.passwordHash ? await comparePassword(password, customer.passwordHash) : false
  if (!customer || !valid) {
    res.status(401).json({ message: 'อีเมลหรือรหัสผ่านไม่ถูกต้อง' })
    return
  }

  if (customer.status === 'suspended') {
    res.status(403).json({ message: 'บัญชีนี้ถูกระงับการใช้งาน กรุณาติดต่อร้าน' })
    return
  }

  await prisma.customer.update({ where: { id: customer.id }, data: { lastActiveAt: new Date() } })

  const token = signToken({ id: customer.id, role: 'customer', pv: passwordMark(customer.passwordHash) }, remember ? '30d' : '1d')
  setSessionCookie(res, token, Boolean(remember))
  res.json({ user: toAuthUser(customer), ...mobileToken(req, token) })
})

// No auth — "forgot password" self-service. Always answers with the same generic message
// whether or not the email matched an account: unlike the admin panel's own version of this,
// this endpoint is reachable by anyone on the public internet, so it must not reveal which
// emails are registered.
// Two limits: per visitor, and per address so nobody's inbox (or the shop's email quota) can be flooded. The second
// counts whatever was typed, registered or not, so the refusal says nothing about who has an account.
const forgotByIp = ipRateLimit(20, 15 * 60_000, 'ขอลิงก์ถี่เกินไป กรุณาลองใหม่ในอีกสักครู่')
const forgotByEmail = ipRateLimit(3, 60 * 60_000, 'ส่งลิงก์ให้อีเมลนี้หลายครั้งแล้ว กรุณาตรวจกล่องข้อความ หรือลองใหม่ในอีก 1 ชั่วโมง', (req) => String(req.body?.email ?? '').trim().toLowerCase().slice(0, 200))

customerAuthRouter.post('/forgot-password', forgotByIp, forgotByEmail, async (req, res) => {
  const { email: rawEmail } = req.body ?? {}
  if (typeof rawEmail !== 'string' || !rawEmail.trim()) throw new ValidationError('email is required')

  const customer = await prisma.customer.findUnique({ where: { email: normalizeEmail(rawEmail) } })
  if (customer) {
    if (customer.passwordHash) {
      const { rawToken, tokenHash, expiresAt } = createPasswordSetupToken()
      await prisma.customer.update({
        where: { id: customer.id },
        data: { passwordResetTokenHash: tokenHash, passwordResetExpiresAt: expiresAt },
      })
      const storefrontUrl = process.env.STOREFRONT_URL || 'http://localhost:5174'
      const resetLink = `${storefrontUrl}/reset-password?token=${rawToken}`
      void sendCustomerPasswordResetEmail(customer.email, resetLink, customer.fullName)
    } else {
      // Google-only account — nothing of ours to reset. Same outward response either way
      // (see below); the email itself tells them to use Google instead of handing out a
      // link that would silently bolt a password login onto a Google-only account.
      void sendGoogleOnlyAccountNoticeEmail(customer.email, customer.fullName)
    }
  }

  res.json({ message: 'หากอีเมลนี้มีอยู่ในระบบ เราได้ส่งคำแนะนำในการเข้าสู่ระบบไปให้แล้ว กรุณาตรวจสอบกล่องข้อความ' })
})

// No auth — the whole point is letting someone who's locked out set a new password from the
// emailed link, with no session of their own yet.
customerAuthRouter.post('/reset-password', async (req, res) => {
  const { token, newPassword } = req.body ?? {}
  if (typeof token !== 'string' || typeof newPassword !== 'string') {
    throw new ValidationError('token and newPassword are required')
  }
  const passwordError = passwordPolicyError(newPassword)
  if (passwordError) throw new ValidationError(passwordError)

  const customer = await prisma.customer.findUnique({ where: { passwordResetTokenHash: hashPasswordSetupToken(token) } })
  if (!customer || !customer.passwordResetExpiresAt || customer.passwordResetExpiresAt < new Date()) {
    res.status(400).json({ message: 'ลิงก์ไม่ถูกต้องหรือหมดอายุแล้ว กรุณาขอลิงก์ใหม่อีกครั้ง' })
    return
  }

  await prisma.customer.update({
    where: { id: customer.id },
    data: {
      passwordHash: await hashPassword(newPassword),
      // One-time use: clear the token so the same link can't be replayed.
      passwordResetTokenHash: null,
      passwordResetExpiresAt: null,
      // The reset link only reached them because the address is theirs.
      emailVerifiedAt: customer.emailVerifiedAt ?? new Date(),
    },
  })

  res.status(204).send()
})

customerAuthRouter.post('/verify-email', ipRateLimit(30, 15 * 60_000, 'ลองถี่เกินไป กรุณารอสักครู่'), async (req, res) => {
  const link = readVerification(String(req.body?.token ?? ''))
  const customer = link && (await prisma.customer.findUnique({ where: { id: link.id }, select: { email: true, emailVerifiedAt: true } }))
  if (!link || !customer || customer.email !== link.email) {
    res.status(400).json({ message: 'ลิงก์ไม่ถูกต้องหรือหมดอายุแล้ว กรุณาขอลิงก์ใหม่จากหน้าชำระเงิน' })
    return
  }
  if (!customer.emailVerifiedAt) await prisma.customer.update({ where: { id: link.id }, data: { emailVerifiedAt: new Date() } })
  res.status(204).send()
})

const resends = ipRateLimit(3, 60 * 60_000, 'ส่งลิงก์หลายครั้งแล้ว กรุณาตรวจกล่องข้อความ หรือลองใหม่ในอีก 1 ชั่วโมง', (req) => (req as CustomerAuthenticatedRequest).customer!.id)
customerAuthRouter.post('/resend-verification', customerAuthMiddleware, resends, async (req: CustomerAuthenticatedRequest, res) => {
  const customer = await prisma.customer.findUniqueOrThrow({ where: { id: req.customer!.id } })
  if (!customer.emailVerifiedAt) void sendVerification(customer)
  res.status(204).send()
})

customerAuthRouter.get('/me', customerAuthMiddleware, async (req: CustomerAuthenticatedRequest, res) => {
  const customer = await prisma.customer.findUnique({ where: { id: req.customer!.id } })
  if (!customer) {
    res.status(401).json({ message: 'Unauthorized' })
    return
  }
  res.json({ user: toAuthUser(customer) })
})

customerAuthRouter.post('/logout', (req, res) => {
  const token = customerToken(req)
  if (token) revokeToken(token)
  res.clearCookie(CUSTOMER_SESSION_COOKIE)
  res.status(204).send()
})
