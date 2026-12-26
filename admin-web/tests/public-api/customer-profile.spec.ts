import { test, expect, request as playwrightRequest } from '@playwright/test'
import { prisma } from '../support/fixtures'

const AUTH_BASE = 'http://localhost:8080/api/public/auth'
const BASE = 'http://localhost:8080/api/public/account'

test.describe('Customer profile (public API)', () => {
  test('get/update profile (firstName+lastName split from fullName) and read the account summary', async () => {
    const email = `pw-profile-${Date.now()}@test.local`
    const api = await playwrightRequest.newContext()
    try {
      await api.post(`${AUTH_BASE}/register`, { data: { email, password: 'supersecret123', phone: '0800000000', name: 'Somchai Jaidee' } })

      const profileRes = await api.get(`${BASE}/profile`)
      expect(profileRes.status()).toBe(200)
      const profile = await profileRes.json()
      expect(profile).toMatchObject({ email, firstName: 'Somchai', lastName: 'Jaidee', phone: '0800000000' })

      const updateRes = await api.put(`${BASE}/profile`, {
        data: { firstName: 'Somchai', lastName: 'Updated', phone: '0811111111', birthDate: '1995-05-20', gender: 'male' },
      })
      expect(updateRes.status()).toBe(200)
      const updated = await updateRes.json()
      expect(updated).toMatchObject({ lastName: 'Updated', phone: '0811111111', birthDate: '1995-05-20', gender: 'male' })

      // fullName is stored as one column — confirm the join actually landed, not just the split-read.
      const customer = await prisma.customer.findUniqueOrThrow({ where: { email } })
      expect(customer.fullName).toBe('Somchai Updated')

      const summaryRes = await api.get(`${BASE}/summary`)
      expect(summaryRes.status()).toBe(200)
      expect(await summaryRes.json()).toEqual({ orders: 0, wishlist: 0, shipping: 0, pendingPayment: 0 })
    } finally {
      await prisma.customer.deleteMany({ where: { email } })
    }
  })
})
