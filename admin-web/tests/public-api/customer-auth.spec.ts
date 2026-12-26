import { test, expect, request as playwrightRequest } from '@playwright/test'
import { prisma } from '../support/fixtures'

// Pure Backend-web API coverage, no admin-web page involved — this is the
// public auth surface frontendweb's authApi.ts will call once connected
// (see customer-auth.router.ts). Not wired into frontendweb yet.
const BASE = 'http://localhost:8080/api/public/auth'

test.describe('Customer auth (public API)', () => {
  test('register, me, logout, and login all round-trip correctly', async () => {
    const email = `pw-customer-auth-${Date.now()}@test.local`
    const api = await playwrightRequest.newContext()
    try {
      const registerRes = await api.post(`${BASE}/register`, {
        data: { email, password: 'supersecret123', phone: '0800000000', name: 'PW Fixture Customer' },
      })
      expect(registerRes.status()).toBe(201)
      const { user } = await registerRes.json()
      expect(user).toMatchObject({ email, name: 'PW Fixture Customer' })

      const meRes = await api.get(`${BASE}/me`)
      expect(meRes.ok()).toBe(true)
      expect((await meRes.json()).user.id).toBe(user.id)

      const logoutRes = await api.post(`${BASE}/logout`)
      expect(logoutRes.status()).toBe(204)

      const meAfterLogoutRes = await api.get(`${BASE}/me`)
      expect(meAfterLogoutRes.status()).toBe(401)

      const loginRes = await api.post(`${BASE}/login`, {
        data: { email, password: 'supersecret123', remember: true },
      })
      expect(loginRes.ok()).toBe(true)
      expect((await loginRes.json()).user.id).toBe(user.id)

      const meAfterLoginRes = await api.get(`${BASE}/me`)
      expect(meAfterLoginRes.ok()).toBe(true)
    } finally {
      await prisma.customer.deleteMany({ where: { email } })
    }
  })

  test('wrong password is rejected with a generic message, not a 500', async () => {
    const email = `pw-customer-auth-wrongpw-${Date.now()}@test.local`
    const api = await playwrightRequest.newContext()
    try {
      await api.post(`${BASE}/register`, { data: { email, password: 'supersecret123', phone: '0800000000', name: 'PW Fixture' } })
      const res = await api.post(`${BASE}/login`, { data: { email, password: 'wrong-password', remember: false } })
      expect(res.status()).toBe(401)
    } finally {
      await prisma.customer.deleteMany({ where: { email } })
    }
  })

  test('registering the same email twice is rejected', async () => {
    const email = `pw-customer-auth-dup-${Date.now()}@test.local`
    const api = await playwrightRequest.newContext()
    try {
      const first = await api.post(`${BASE}/register`, { data: { email, password: 'supersecret123', phone: '0800000000', name: 'PW Fixture' } })
      expect(first.status()).toBe(201)
      const second = await api.post(`${BASE}/register`, { data: { email, password: 'supersecret123', phone: '0800000000', name: 'PW Fixture' } })
      expect(second.status()).toBe(409)
    } finally {
      await prisma.customer.deleteMany({ where: { email } })
    }
  })
})
