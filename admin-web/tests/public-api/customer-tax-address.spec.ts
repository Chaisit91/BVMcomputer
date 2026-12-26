import { test, expect, request as playwrightRequest } from '@playwright/test'
import { prisma } from '../support/fixtures'

const AUTH_BASE = 'http://localhost:8080/api/public/auth'
const TAX_BASE = 'http://localhost:8080/api/public/account/tax-addresses'

test.describe('Customer tax addresses (public API)', () => {
  test('first tax address becomes default, and deleting it promotes the remaining one', async () => {
    const email = `pw-tax-address-${Date.now()}@test.local`
    const api = await playwrightRequest.newContext()
    try {
      await api.post(`${AUTH_BASE}/register`, { data: { email, password: 'supersecret123', phone: '0800000000', name: 'PW Fixture' } })

      const resA = await api.post(TAX_BASE, {
        data: {
          payerType: 'individual',
          name: 'A',
          taxId: '1100000000001',
          phone: '0800000001',
          addressLine: '1 Fixture Rd',
          subdistrict: 'A',
          district: 'A',
          province: 'Bangkok',
          postalCode: '10000',
          isDefault: false,
        },
      })
      const listA = await resA.json()
      expect(listA).toHaveLength(1)
      expect(listA[0].isDefault).toBe(true)

      const resB = await api.post(TAX_BASE, {
        data: {
          payerType: 'company',
          name: 'B Co., Ltd.',
          taxId: '1100000000002',
          phone: '0800000002',
          addressLine: '2 Fixture Rd',
          subdistrict: 'B',
          district: 'B',
          province: 'Bangkok',
          postalCode: '10000',
          isDefault: true,
        },
      })
      const listB = await resB.json()
      expect(listB.find((a: any) => a.name === 'A').isDefault).toBe(false)
      const idB = listB.find((a: any) => a.name === 'B Co., Ltd.').id

      const afterDelete = await api.delete(`${TAX_BASE}/${idB}`)
      const finalList = await afterDelete.json()
      expect(finalList).toHaveLength(1)
      expect(finalList[0].isDefault).toBe(true)
    } finally {
      await prisma.customer.deleteMany({ where: { email } })
    }
  })
})
