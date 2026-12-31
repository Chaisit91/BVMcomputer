import { test, expect } from '@playwright/test'
import express from 'express'
import type { AddressInfo } from 'node:net'
import { failedLoginLimit } from '../../src/middleware/ipRateLimit'
import { hashPassword } from '../../src/utils/password'
import { createPasswordSetupToken } from '../../src/utils/passwordSetupToken'
import { sessionCookieHeader } from '../support/jwt'
import { createFixtureAdmin, createFixtureAdminWithPassword, createFixtureCustomer, deleteFixtureAdmin, deleteFixtureCustomer, prisma } from '../support/fixtures'

const PASSWORD = 'fixture1234'
const cookieOf = (res: { headers: () => Record<string, string> }) => res.headers()['set-cookie'].split(';')[0]

test('changing your own password or email needs the current one, and ends every other session', async ({ request }) => {
  const admin = await createFixtureAdminWithPassword('sales_staff', PASSWORD)
  const login = (password: string) => request.post('/api/auth/login', { data: { identifier: admin.email, password } })
  const me = (Cookie: string) => request.get('/api/auth/me', { headers: { Cookie, 'Cache-Control': 'no-cache' } })
  try {
    const stolen = cookieOf(await login(PASSWORD))
    const mine = cookieOf(await login(PASSWORD))
    const link = createPasswordSetupToken()
    await prisma.adminAccount.update({ where: { id: admin.id }, data: { passwordSetupTokenHash: link.tokenHash, passwordSetupExpiresAt: link.expiresAt } })
    const put = (data: object) => request.put(`/api/admins/${admin.id}`, { headers: { Cookie: mine }, data })

    expect((await put({ password: 'another1234' })).status()).toBe(400)
    expect((await put({ password: 'another1234', currentPassword: 'wrong1234' })).status()).toBe(400)
    expect((await put({ personalEmail: 'pw-attacker@test.local' })).status()).toBe(400)
    expect((await put({ phone: { startsWith: '0' } })).status()).toBe(400)
    // Saving the form with the same email is not a change.
    expect((await put({ firstName: 'PW', email: admin.email })).status()).toBe(200)

    const changed = await put({ password: 'another1234', currentPassword: PASSWORD })
    expect(changed.status()).toBe(200)
    expect((await me(stolen)).status()).toBe(401)
    expect((await me(cookieOf(changed))).status()).toBe(200)
    expect((await request.post('/api/public/admin-password-setup/check', { data: { token: link.rawToken } })).status()).toBe(400)
  } finally {
    await deleteFixtureAdmin(admin.id)
  }
})

test('force-logout kills a set-password link that was already sent', async ({ request }) => {
  const boss = await createFixtureAdmin('super_admin')
  const staff = await createFixtureAdmin('sales_staff')
  try {
    const link = createPasswordSetupToken()
    await prisma.adminAccount.update({ where: { id: staff.id }, data: { passwordSetupTokenHash: link.tokenHash, passwordSetupExpiresAt: link.expiresAt } })
    expect((await request.post(`/api/admins/${staff.id}/force-logout`, { headers: { Cookie: sessionCookieHeader(boss.id, boss.role) } })).status()).toBe(200)
    expect((await request.post('/api/public/admin-password-setup/check', { data: { token: link.rawToken } })).status()).toBe(400)
  } finally {
    await deleteFixtureAdmin(staff.id)
    await deleteFixtureAdmin(boss.id)
  }
})

test('wrong passwords sent all at once are still counted one by one', async ({ request }) => {
  const app = express().use(express.json()).post('/', failedLoginLimit('email', 3), async (_req, res) => {
    await new Promise((done) => setTimeout(done, 200))
    res.sendStatus(401)
  })
  const server = app.listen(0)
  try {
    const url = `http://localhost:${(server.address() as AddressInfo).port}/`
    const answers = await Promise.all(Array.from({ length: 10 }, async () => (await request.post(url, { data: { email: 'a@test.local' } })).status()))
    expect(answers.filter((status) => status === 401)).toHaveLength(3)
    expect(answers.filter((status) => status === 429)).toHaveLength(7)
  } finally {
    server.close()
  }
})

test('changing a customer email cuts the old reset link and Google link', async ({ request }) => {
  const sales = await createFixtureAdmin('sales_staff')
  const customer = await createFixtureCustomer()
  const headers = { Cookie: sessionCookieHeader(sales.id, sales.role) }
  // Only the top admin may move an account that can sign in to another address (staff-limits.spec.ts).
  const boss = await createFixtureAdmin('super_admin')
  const linked = { googleId: `pw-${Date.now()}`, passwordHash: await hashPassword(PASSWORD), passwordResetTokenHash: `pw-reset-${Date.now()}`, passwordResetExpiresAt: new Date(Date.now() + 60_000) }
  const saved = () => prisma.customer.findUniqueOrThrow({ where: { id: customer.id } })
  try {
    await prisma.customer.update({ where: { id: customer.id }, data: linked })
    expect((await request.put(`/api/customers/${customer.id}`, { headers, data: { email: customer.email, note: 'PW' } })).status()).toBe(200)
    expect((await saved()).googleId).toBe(linked.googleId)
    expect((await request.put(`/api/customers/${customer.id}`, { headers: { Cookie: sessionCookieHeader(boss.id, boss.role) }, data: { email: `new-${customer.email}` } })).status()).toBe(200)
    expect(await saved()).toMatchObject({ googleId: null, passwordResetTokenHash: null })
  } finally {
    await deleteFixtureCustomer(customer.id)
    await deleteFixtureAdmin(sales.id)
    await deleteFixtureAdmin(boss.id)
  }
})
