import { test, expect } from '@playwright/test'
import { sessionCookieHeader } from '../support/jwt'
import { createFixtureAdmin, deleteFixtureAdmin, prisma } from '../support/fixtures'

test('storefront lists come from the cache, and an admin edit shows up at once', async () => {
  const admin = await createFixtureAdmin('inventory_manager')
  // Plain fetch: the suite's request fixture always sends no-cache, a real visitor doesn't.
  const api = 'http://127.0.0.1:8080/api'
  const product = await prisma.product.create({ data: { sku: `PW-CACHE-${Date.now()}`, name: `PW Cache ${Date.now()}`, brand: 'PW', category: 'case', sellingPrice: 100, stock: 5, status: 'active' } })
  const price = async () => (await (await fetch(`${api}/public/products/case/${product.id}`)).json()).price
  try {
    expect(await price()).toBe(100)
    await prisma.product.update({ where: { id: product.id }, data: { sellingPrice: 150 } }) // behind the API's back
    expect(await price()).toBe(100) // still the cached copy
    const saved = await fetch(`${api}/cases/${product.id}`, {
      method: 'PUT',
      headers: { Cookie: sessionCookieHeader(admin.id, admin.role), 'Content-Type': 'application/json' },
      body: JSON.stringify({ sellingPrice: 200 }),
    })
    expect(saved.status).toBe(200)
    expect(await price()).toBe(200)
  } finally {
    await prisma.product.deleteMany({ where: { id: product.id } })
    await deleteFixtureAdmin(admin.id)
  }
})
