import { test, expect, request as playwrightRequest } from '@playwright/test'
import { prisma, createFixtureAdmin, deleteFixtureAdmin } from '../support/fixtures'
import { signSessionToken } from '../support/jwt'

const BASE = 'http://localhost:8080/api/customer-lookup'

// customer-lookup is deliberately readable by both inventory_manager and
// sales_staff (unlike /api/customers, which is sales_staff-only) — CPU
// pickers on inventory-gated pages (custom builds, upgrades) need to link or
// quick-create a customer without touching the real customer CRUD screens.
test.describe('Customer lookup (inventory-accessible customer search/create)', () => {
  test('inventory_manager can list and quick-create customers, but not through /api/customers', async () => {
    const admin = await createFixtureAdmin('inventory_manager')
    const api = await playwrightRequest.newContext()
    const headers = { Cookie: `bvm_session=${signSessionToken(admin.id, admin.role)}` }

    let createdId: string | undefined
    try {
      const listRes = await api.get(BASE, { headers })
      expect(listRes.status()).toBe(200)
      expect(Array.isArray(await listRes.json())).toBe(true)

      const createRes = await api.post(BASE, { headers, data: { fullName: 'PW Walkin Customer', phone: '0899999999' } })
      expect(createRes.status()).toBe(201)
      const created = await createRes.json()
      expect(created.fullName).toBe('PW Walkin Customer')
      createdId = created.id

      // No password was set, and username/email are generated placeholders —
      // this row can never log in, which is expected for a walk-in.
      const row = await prisma.customer.findUniqueOrThrow({ where: { id: createdId } })
      expect(row.passwordHash).toBeNull()

      // The real customer CRUD endpoint stays sales_staff-only.
      const forbiddenRes = await api.get('http://localhost:8080/api/customers', { headers })
      expect(forbiddenRes.status()).toBe(403)
    } finally {
      if (createdId) await prisma.customer.delete({ where: { id: createdId } })
      await deleteFixtureAdmin(admin.id)
    }
  })
})
