import type { AddressInfo } from 'node:net'
import express from 'express'
import { OAuth2Client } from 'google-auth-library'
import { test, expect } from '@playwright/test'
import { errorMiddleware } from '../../src/middleware/errorMiddleware'
import { customerAuthRouter } from '../../src/modules/customer-auth/customer-auth.router'
import { hashPassword } from '../../src/utils/password'
import { createPasswordSetupToken } from '../../src/utils/passwordSetupToken'
import { createFixtureCustomer, deleteFixtureCustomer, prisma } from '../support/fixtures'

const AUTH = '/api/public/auth'
const stamp = () => `${Date.now()}-${Math.round(Math.random() * 1e6)}`

test.describe('Customer registration and login', () => {
  test('digits-only and short passwords are refused, letters with digits are accepted', async ({ request }) => {
    const email = `pw-policy-${stamp()}@test.local`
    const register = (password: string) =>
      request.post(`${AUTH}/register`, { data: { email, password, name: 'PW Policy', phone: '0812345678' } })
    try {
      for (const bad of ['1234567890', 'abc123']) expect((await register(bad)).status(), bad).toBe(400)
      expect(await prisma.customer.count({ where: { email } })).toBe(0)
      expect((await register('abcd1234')).status()).toBe(201)
    } finally {
      await prisma.customer.deleteMany({ where: { email } })
    }
  })

  test('one email is one account, however its letters are typed', async ({ request }) => {
    const email = `pw-case-${stamp()}@test.local`
    const data = { password: 'abcd1234', name: 'PW Case', phone: '0812345678' }
    try {
      expect((await request.post(`${AUTH}/register`, { data: { ...data, email: ` ${email.toUpperCase()} ` } })).status()).toBe(201)
      expect((await request.post(`${AUTH}/register`, { data: { ...data, email } })).status()).toBe(409)
      const login = await request.post(`${AUTH}/login`, { data: { email: email.toUpperCase(), password: data.password } })
      expect(login.status()).toBe(200)
      expect((await login.json()).user.email).toBe(email)
    } finally {
      await prisma.customer.deleteMany({ where: { email } })
    }
  })

  test('"remember me" keeps the session 30 days; without it the cookie ends with the browser', async ({ request }) => {
    const email = `pw-remember-${stamp()}@test.local`
    try {
      await request.post(`${AUTH}/register`, { data: { email, password: 'abcd1234', name: 'PW Remember', phone: '0812345678' } })
      const cookie = async (remember: boolean) =>
        (await request.post(`${AUTH}/login`, { data: { email, password: 'abcd1234', remember } })).headers()['set-cookie']
      expect(await cookie(true)).toContain(`Max-Age=${30 * 24 * 60 * 60}`)
      expect(await cookie(false)).not.toContain('Max-Age')
    } finally {
      await prisma.customer.deleteMany({ where: { email } })
    }
  })
})

test.describe('Customer password reset', () => {
  test('the emailed link sets a new password once, and only if it follows the rules', async ({ request }) => {
    const customer = await createFixtureCustomer()
    const { rawToken, tokenHash, expiresAt } = createPasswordSetupToken()
    await prisma.customer.update({ where: { id: customer.id }, data: { passwordResetTokenHash: tokenHash, passwordResetExpiresAt: expiresAt } })
    const reset = (newPassword: string) => request.post(`${AUTH}/reset-password`, { data: { token: rawToken, newPassword } })
    try {
      expect((await reset('12345678')).status()).toBe(400) // a refused password does not use up the link
      expect((await reset('brandnew1')).status()).toBe(204)
      expect((await reset('another12')).status()).toBe(400)
      expect((await request.post(`${AUTH}/login`, { data: { email: customer.email, password: 'brandnew1' } })).status()).toBe(200)
    } finally {
      await deleteFixtureCustomer(customer.id)
    }
  })

  test('an expired or made-up link is refused', async ({ request }) => {
    const customer = await createFixtureCustomer()
    const { rawToken, tokenHash } = createPasswordSetupToken()
    await prisma.customer.update({
      where: { id: customer.id },
      data: { passwordResetTokenHash: tokenHash, passwordResetExpiresAt: new Date(Date.now() - 1000) },
    })
    try {
      for (const token of [rawToken, 'made-up'])
        expect((await request.post(`${AUTH}/reset-password`, { data: { token, newPassword: 'brandnew1' } })).status()).toBe(400)
    } finally {
      await deleteFixtureCustomer(customer.id)
    }
  })
})

// The real router on a private port, so Google's answer can be scripted and no email leaves the machine.
test.describe('Google sign-in and "forgot password"', () => {
  let base = ''
  let close = () => {}
  const mail = { key: process.env.MAILJET_API_KEY, google: process.env.GOOGLE_CLIENT_ID }
  const verify = OAuth2Client.prototype.verifyIdToken
  let google: { sub: string; email: string; name?: string; email_verified?: boolean } | null = null

  test.beforeAll(async () => {
    delete process.env.MAILJET_API_KEY
    process.env.GOOGLE_CLIENT_ID = 'pw-client-id'
    OAuth2Client.prototype.verifyIdToken = (async () => {
      if (!google) throw new Error('bad signature')
      return { getPayload: () => ({ email_verified: true, ...google }) }
    }) as never
    const app = express().use(express.json()).use(customerAuthRouter).use(errorMiddleware)
    const server = await new Promise<import('node:http').Server>((done) => {
      const started = app.listen(0, () => done(started))
    })
    base = `http://localhost:${(server.address() as AddressInfo).port}`
    close = () => server.close()
  })

  test.afterAll(() => {
    close()
    OAuth2Client.prototype.verifyIdToken = verify
    if (mail.key) process.env.MAILJET_API_KEY = mail.key
    if (mail.google) process.env.GOOGLE_CLIENT_ID = mail.google
  })

  const signIn = (request: import('@playwright/test').APIRequestContext) => request.post(`${base}/google`, { data: { credential: 'x' } })

  test('a credential Google does not confirm signs nobody in', async ({ request }) => {
    google = null
    const res = await signIn(request)
    expect(res.status()).toBe(401)
    expect(res.headers()['set-cookie']).toBeUndefined()
    // And through the real server, with real verification:
    expect((await request.post(`${AUTH}/google`, { data: { credential: 'not-a-real-token' } })).status()).toBe(401)
  })

  test('someone who registered by email gets the same account with Google, not a second one', async ({ request }) => {
    const customer = await createFixtureCustomer()
    try {
      google = { sub: `pw-${stamp()}`, email: customer.email.toUpperCase(), name: 'Another Name' }
      for (let i = 0; i < 2; i += 1) {
        const res = await signIn(request)
        expect(res.status()).toBe(200)
        expect((await res.json()).user).toMatchObject({ id: customer.id, name: customer.fullName })
      }
      expect(await prisma.customer.count({ where: { email: { equals: customer.email, mode: 'insensitive' } } })).toBe(1)
    } finally {
      await deleteFixtureCustomer(customer.id)
    }
  })

  test('linking Google removes a password set by whoever registered the email first, and their sessions', async ({ request }) => {
    const customer = await createFixtureCustomer()
    const password = 'stranger1234'
    try {
      await prisma.customer.update({ where: { id: customer.id }, data: { passwordHash: await hashPassword(password), passwordResetTokenHash: `pw-${stamp()}` } })
      const login = () => request.post(`${AUTH}/login`, { headers: { 'X-Client': 'mobile' }, data: { email: customer.email, password } })
      const { token } = await (await login()).json()
      const me = () => request.get(`${AUTH}/me`, { headers: { 'X-Client': 'mobile', Authorization: `Bearer ${token}`, Cookie: '' } })
      expect((await me()).status()).toBe(200)

      google = { sub: `pw-${stamp()}`, email: customer.email, email_verified: false }
      expect((await signIn(request)).status()).toBe(401)
      expect((await prisma.customer.findUniqueOrThrow({ where: { id: customer.id } })).googleId).toBeNull()

      google = { ...google, email_verified: true }
      expect((await signIn(request)).status()).toBe(200)
      expect((await login()).status()).toBe(401)
      expect((await me()).status()).toBe(401)
      expect(await prisma.customer.findUniqueOrThrow({ where: { id: customer.id } })).toMatchObject({ passwordHash: null, passwordResetTokenHash: null })
    } finally {
      await deleteFixtureCustomer(customer.id)
    }
  })

  test('a new Google customer gets an account, and stays the same person if their Google email changes', async ({ request }) => {
    const sub = `pw-${stamp()}`
    try {
      google = { sub, email: `pw-google-${stamp()}@test.local`, name: 'PW Google' }
      const first = (await (await signIn(request)).json()).user
      expect(first.name).toBe('PW Google')
      google = { ...google, email: `pw-google-new-${stamp()}@test.local` }
      expect((await (await signIn(request)).json()).user.id).toBe(first.id)
    } finally {
      await prisma.customer.deleteMany({ where: { googleId: sub } })
    }
  })

  test('forgot-password answers the same for everyone, and gives a link only to accounts with a password', async ({ request }) => {
    const withPassword = await createFixtureCustomer()
    const googleOnly = await createFixtureCustomer()
    await prisma.customer.update({ where: { id: withPassword.id }, data: { passwordHash: 'not-a-real-hash' } })
    await prisma.customer.update({ where: { id: googleOnly.id }, data: { googleId: `pw-${stamp()}` } })
    try {
      const answers = []
      for (const email of [withPassword.email.toUpperCase(), googleOnly.email, `pw-nobody-${stamp()}@test.local`]) {
        const res = await request.post(`${base}/forgot-password`, { data: { email } })
        answers.push([res.status(), await res.text()].join(' '))
      }
      expect(new Set(answers).size).toBe(1)
      const token = async (id: string) => (await prisma.customer.findUniqueOrThrow({ where: { id } })).passwordResetTokenHash
      expect(await token(withPassword.id)).toBeTruthy()
      expect(await token(googleOnly.id)).toBeNull()
    } finally {
      await deleteFixtureCustomer(withPassword.id)
      await deleteFixtureCustomer(googleOnly.id)
    }
  })
})
