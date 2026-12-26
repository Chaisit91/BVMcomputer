import { test, expect, request as playwrightRequest } from '@playwright/test'
import { prisma } from '../support/fixtures'

const AUTH_BASE = 'http://localhost:8080/api/public/auth'
const PM_BASE = 'http://localhost:8080/api/public/account/payment-methods'

test.describe('Customer payment methods (public API)', () => {
  test('adding a card is explicitly not implemented yet (no payment gateway chosen)', async () => {
    const email = `pw-pm-gateway-${Date.now()}@test.local`
    const api = await playwrightRequest.newContext()
    try {
      await api.post(`${AUTH_BASE}/register`, { data: { email, password: 'supersecret123', phone: '0800000000', name: 'PW Fixture' } })
      const res = await api.post(PM_BASE, { data: { token: 'tok_fake', makeDefault: true } })
      expect(res.status()).toBe(501)
    } finally {
      await prisma.customer.deleteMany({ where: { email } })
    }
  })

  test('default and delete work against existing rows, and deleting the default promotes the remaining card', async () => {
    const email = `pw-pm-crud-${Date.now()}@test.local`
    const api = await playwrightRequest.newContext()
    try {
      await api.post(`${AUTH_BASE}/register`, { data: { email, password: 'supersecret123', phone: '0800000000', name: 'PW Fixture' } })
      const customer = await prisma.customer.findUniqueOrThrow({ where: { email } })

      const cardA = await prisma.customerPaymentMethod.create({
        data: { customerId: customer.id, brand: 'visa', last4: '1111', holderName: 'A', expMonth: 1, expYear: 2030, isDefault: true },
      })
      const cardB = await prisma.customerPaymentMethod.create({
        data: { customerId: customer.id, brand: 'mastercard', last4: '2222', holderName: 'B', expMonth: 2, expYear: 2031, isDefault: false },
      })

      const setDefaultRes = await api.put(`${PM_BASE}/${cardB.id}/default`)
      const listAfterDefault = await setDefaultRes.json()
      expect(listAfterDefault.find((m: any) => m.id === cardA.id).isDefault).toBe(false)
      expect(listAfterDefault.find((m: any) => m.id === cardB.id).isDefault).toBe(true)

      const deleteRes = await api.delete(`${PM_BASE}/${cardB.id}`)
      const listAfterDelete = await deleteRes.json()
      expect(listAfterDelete).toHaveLength(1)
      expect(listAfterDelete[0].id).toBe(cardA.id)
      expect(listAfterDelete[0].isDefault).toBe(true)
    } finally {
      await prisma.customer.deleteMany({ where: { email } })
    }
  })
})
