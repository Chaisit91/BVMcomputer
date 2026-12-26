import { test, expect, request as playwrightRequest } from '@playwright/test'
import { prisma } from '../support/fixtures'

// Matches frontendweb's SavedAddress contract (src/api/addressApi.ts): every
// write returns the customer's full address list, and the server — not the
// client — is the one place that enforces "exactly one default".
const AUTH_BASE = 'http://localhost:8080/api/public/auth'
const ADDR_BASE = 'http://localhost:8080/api/public/account/addresses'

async function registeredCustomerApi(email: string) {
  const api = await playwrightRequest.newContext()
  await api.post(`${AUTH_BASE}/register`, { data: { email, password: 'supersecret123', phone: '0800000000', name: 'PW Fixture' } })
  return api
}

test.describe('Customer addresses (public API)', () => {
  test('first address becomes default automatically, and adding a second does not unset it unless asked', async () => {
    const email = `pw-address-${Date.now()}@test.local`
    const api = await registeredCustomerApi(email)
    try {
      const first = await api.post(ADDR_BASE, {
        data: {
          recipientName: 'A',
          phone: '0800000001',
          addressLine: '1 Fixture Rd',
          subdistrict: 'A',
          district: 'A',
          province: 'Bangkok',
          postalCode: '10000',
          isDefault: false,
        },
      })
      const firstList = await first.json()
      expect(firstList).toHaveLength(1)
      expect(firstList[0].isDefault).toBe(true) // only address — must be the default

      const second = await api.post(ADDR_BASE, {
        data: {
          recipientName: 'B',
          phone: '0800000002',
          addressLine: '2 Fixture Rd',
          subdistrict: 'B',
          district: 'B',
          province: 'Bangkok',
          postalCode: '10000',
          isDefault: false,
        },
      })
      const secondList = await second.json()
      expect(secondList).toHaveLength(2)
      expect(secondList.find((a: any) => a.recipientName === 'A').isDefault).toBe(true)
      expect(secondList.find((a: any) => a.recipientName === 'B').isDefault).toBe(false)
    } finally {
      await prisma.customer.deleteMany({ where: { email } })
    }
  })

  test('setting a new default unsets the previous one, and deleting the default promotes the remaining address', async () => {
    const email = `pw-address-default-${Date.now()}@test.local`
    const api = await registeredCustomerApi(email)
    try {
      const resA = await api.post(ADDR_BASE, {
        data: {
          recipientName: 'A',
          phone: '0800000001',
          addressLine: '1 Fixture Rd',
          subdistrict: 'A',
          district: 'A',
          province: 'Bangkok',
          postalCode: '10000',
          isDefault: false,
        },
      })
      const idA = (await resA.json())[0].id

      const resB = await api.post(ADDR_BASE, {
        data: {
          recipientName: 'B',
          phone: '0800000002',
          addressLine: '2 Fixture Rd',
          subdistrict: 'B',
          district: 'B',
          province: 'Bangkok',
          postalCode: '10000',
          isDefault: true,
        },
      })
      const listAfterB = await resB.json()
      expect(listAfterB.find((a: any) => a.id === idA).isDefault).toBe(false)
      const idB = listAfterB.find((a: any) => a.recipientName === 'B').id
      expect(listAfterB.find((a: any) => a.id === idB).isDefault).toBe(true)

      // delete the default (B) — A should be promoted automatically
      const afterDelete = await api.delete(`${ADDR_BASE}/${idB}`)
      const listAfterDelete = await afterDelete.json()
      expect(listAfterDelete).toHaveLength(1)
      expect(listAfterDelete[0].id).toBe(idA)
      expect(listAfterDelete[0].isDefault).toBe(true)
    } finally {
      await prisma.customer.deleteMany({ where: { email } })
    }
  })

  test('addresses are scoped per customer — another customer cannot see or modify them', async () => {
    const emailA = `pw-address-scope-a-${Date.now()}@test.local`
    const emailB = `pw-address-scope-b-${Date.now()}@test.local`
    const apiA = await registeredCustomerApi(emailA)
    const apiB = await registeredCustomerApi(emailB)
    try {
      const created = await apiA.post(ADDR_BASE, {
        data: {
          recipientName: 'A',
          phone: '0800000001',
          addressLine: '1 Fixture Rd',
          subdistrict: 'A',
          district: 'A',
          province: 'Bangkok',
          postalCode: '10000',
          isDefault: false,
        },
      })
      const addressId = (await created.json())[0].id

      const listB = await apiB.get(ADDR_BASE)
      expect(await listB.json()).toHaveLength(0)

      await apiB.delete(`${ADDR_BASE}/${addressId}`)
      const listAafterBsDelete = await apiA.get(ADDR_BASE)
      expect(await listAafterBsDelete.json()).toHaveLength(1) // untouched
    } finally {
      await prisma.customer.deleteMany({ where: { email: { in: [emailA, emailB] } } })
    }
  })
})
