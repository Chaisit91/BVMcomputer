import { test, expect, request as playwrightRequest } from '@playwright/test'
import { prisma } from '../support/fixtures'

const AUTH_BASE = 'http://localhost:8080/api/public/auth'
const UPGRADE_BASE = 'http://localhost:8080/api/public/computer-upgrades'

function fixtureItems() {
  const slots = ['cpu', 'gpu', 'motherboard', 'ram', 'storage', 'case', 'psu', 'cooling']
  return slots.map((slot) => ({ slot, oldItemDescription: `เดิมเป็น ${slot}`, customerWantsUpgrade: slot === 'gpu' }))
}

test.describe('Computer upgrade request submission (public API)', () => {
  test('a logged-in customer submitting a request gets it linked to their account', async () => {
    const email = `pw-upgrade-${Date.now()}@test.local`
    const api = await playwrightRequest.newContext()
    let upgradeId: string | undefined
    try {
      const registerRes = await api.post(`${AUTH_BASE}/register`, {
        data: { email, password: 'supersecret123', phone: '0800000000', name: 'PW Fixture' },
      })
      const customerId = (await registerRes.json()).user.id

      const res = await api.post(UPGRADE_BASE, {
        data: { customerName: 'PW Fixture', customerPhone: '0811111111', notes: 'test', items: fixtureItems() },
      })
      expect(res.status()).toBe(201)
      upgradeId = (await res.json()).id

      const row = await prisma.computerUpgrade.findUniqueOrThrow({ where: { id: upgradeId } })
      expect(row.customerId).toBe(customerId)
    } finally {
      if (upgradeId) await prisma.computerUpgrade.deleteMany({ where: { id: upgradeId } })
      await prisma.customer.deleteMany({ where: { email } })
    }
  })

  test('without a logged-in session, submission is rejected with 401', async () => {
    const api = await playwrightRequest.newContext()
    const res = await api.post(UPGRADE_BASE, {
      data: { customerName: 'PW Guest', customerPhone: '0822222222', notes: '', items: fixtureItems() },
    })
    expect(res.status()).toBe(401)
  })
})
