import type { Response } from 'express'
import { Router } from 'express'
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

// Not called by frontendweb yet (its LoginModal's "สมัครสมาชิก" link is still
// a plain "#register" placeholder) — added anyway because a login system is
// untestable, and uncompletable by a real customer, without any way to set a
// password in the first place.
customerAuthRouter.post('/register', async (req, res) => {
  const { email, password, name, phone } = req.body
  if (typeof email !== 'string' || !email.trim()) throw new ValidationError('email is required')
  if (typeof password !== 'string' || password.length < 8) throw new ValidationError('password must be at least 8 characters')
  if (typeof name !== 'string' || !name.trim()) throw new ValidationError('name is required')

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
      phone: typeof phone === 'string' ? phone : '',
      username: email,
      customerCode: `CUS-${Date.now()}`,
      passwordHash,
    },
  })

  const token = signToken({ id: customer.id, role: 'customer' }, '1d')
  setSessionCookie(res, token, false)
  res.status(201).json({ user: toAuthUser(customer) })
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
