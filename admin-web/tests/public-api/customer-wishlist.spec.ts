import { test, expect, request as playwrightRequest } from '@playwright/test'
import { prisma } from '../support/fixtures'

const AUTH_BASE = 'http://localhost:8080/api/public/auth'
const WISHLIST_BASE = 'http://localhost:8080/api/public/wishlist'

test.describe('Customer wishlist (public API)', () => {
  test('add, list (with slugified category), idempotent re-add, and remove', async () => {
    const cpu = await prisma.product.findFirst({ where: { category: 'cpu' } })
    test.skip(!cpu, 'no CPU product is seeded — nothing to wishlist')

    const email = `pw-wishlist-${Date.now()}@test.local`
    const api = await playwrightRequest.newContext()
    try {
      await api.post(`${AUTH_BASE}/register`, { data: { email, password: 'supersecret123', phone: '0800000000', name: 'PW Fixture' } })

      const addRes = await api.post(WISHLIST_BASE, { data: { category: 'cpu', productId: cpu!.id } })
      expect(addRes.status()).toBe(201)
      const entry = await addRes.json()
      expect(entry).toMatchObject({ category: 'cpu', productId: cpu!.id })

      const listRes = await api.get(WISHLIST_BASE)
      const list = await listRes.json()
      expect(list).toHaveLength(1)
      expect(list[0]).toMatchObject({ category: 'cpu', productId: cpu!.id })

      // re-adding the same product is idempotent, not a duplicate or an error
      const addAgainRes = await api.post(WISHLIST_BASE, { data: { category: 'cpu', productId: cpu!.id } })
      expect(addAgainRes.status()).toBe(201)
      const listAfterReAdd = await api.get(WISHLIST_BASE)
      expect(await listAfterReAdd.json()).toHaveLength(1)

      const deleteRes = await api.delete(`${WISHLIST_BASE}/cpu/${cpu!.id}`)
      expect(deleteRes.status()).toBe(204)
      const listAfterDelete = await api.get(WISHLIST_BASE)
      expect(await listAfterDelete.json()).toHaveLength(0)
    } finally {
      await prisma.customer.deleteMany({ where: { email } })
    }
  })

  test('a desktop-pc / promo-set product reports the hyphenated slug, not the raw enum value', async () => {
    const desktopPc = await prisma.product.findFirst({ where: { category: 'desktop_pc' } })
    test.skip(!desktopPc, 'no desktop_pc product is seeded')

    const email = `pw-wishlist-slug-${Date.now()}@test.local`
    const api = await playwrightRequest.newContext()
    try {
      await api.post(`${AUTH_BASE}/register`, { data: { email, password: 'supersecret123', phone: '0800000000', name: 'PW Fixture' } })
      const addRes = await api.post(WISHLIST_BASE, { data: { category: 'desktop-pc', productId: desktopPc!.id } })
      const entry = await addRes.json()
      expect(entry.category).toBe('desktop-pc')
    } finally {
      await prisma.customer.deleteMany({ where: { email } })
    }
  })
})
