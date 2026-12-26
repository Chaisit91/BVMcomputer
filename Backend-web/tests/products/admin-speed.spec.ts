import { test, expect } from '@playwright/test'
import { createFixtureAdmin, deleteFixtureAdmin, prisma } from '../support/fixtures'
import { sessionCookieHeader } from '../support/jwt'

// What keeps the admin fast must never show old numbers or let the wrong person in.
test('admin lists are remembered between visits, and an edit through the API shows at once', async ({ request }) => {
  const admin = await createFixtureAdmin('inventory_manager')
  const headers = { Cookie: sessionCookieHeader(admin.id, admin.role), 'Cache-Control': 'max-age=0' }
  const name = `PW Speed ${Date.now()}`
  const product = await prisma.product.create({ data: { sku: name, name, category: 'storage', sellingPrice: 100, stock: 9, status: 'active' } })
  const read = async (url: string) => ((await (await request.get(url, { headers })).json()) as { id: string; stock: number; status: string }[]).find((p) => p.id === product.id)
  const lists = ['/api/storages', '/api/dashboard/products']
  try {
    // Any write empties what is remembered, so both lists start from this product.
    expect((await request.put(`/api/storages/${product.id}`, { headers, data: { stock: 8 } })).status()).toBe(200)
    for (const url of lists) expect((await read(url))?.stock, url).toBe(8)

    await prisma.product.update({ where: { id: product.id }, data: { stock: 1 } }) // behind the API's back
    for (const url of lists) expect((await read(url))?.stock, `${url} came from memory`).toBe(8)

    expect((await request.put(`/api/storages/${product.id}`, { headers, data: { stock: 3 } })).status()).toBe(200)
    for (const url of lists) expect(await read(url), url).toMatchObject({ stock: 3, status: 'low_stock' })
  } finally {
    await prisma.product.deleteMany({ where: { id: product.id } })
    await deleteFixtureAdmin(admin.id)
  }
})

test('a list carries every product with its own specs, extra specs and videos', async ({ request }) => {
  const admin = await createFixtureAdmin('inventory_manager')
  const headers = { Cookie: sessionCookieHeader(admin.id, admin.role) }
  try {
    for (const path of ['gpus', 'air-coolers']) {
      const list = (await (await request.get(`/api/${path}`, { headers })).json()) as { id: string }[]
      expect(list.length).toBeGreaterThan(0)
      for (const row of [list[0], list[list.length - 1]]) {
        const one = await (await request.get(`/api/${path}/${row.id}`, { headers })).json()
        expect(row).toEqual(one)
      }
    }
  } finally {
    await deleteFixtureAdmin(admin.id)
  }
})

test('the dashboard summary is for inventory only, and a deleted account is out straight away', async ({ request }) => {
  const [stock, sales, boss] = [await createFixtureAdmin('inventory_manager'), await createFixtureAdmin('sales_staff'), await createFixtureAdmin('super_admin')]
  const as = (a: { id: string; role: string }) => ({ headers: { Cookie: sessionCookieHeader(a.id, a.role), 'Cache-Control': 'max-age=0' } })
  try {
    expect((await request.get('/api/dashboard/products', as(sales))).status()).toBe(403)
    expect((await request.get('/api/dashboard/products', as(stock))).status()).toBe(200)
    expect((await request.delete(`/api/admins/${stock.id}`, as(boss))).status()).toBe(204)
    expect((await request.get('/api/dashboard/products', as(stock))).status()).toBe(401)
  } finally {
    for (const a of [stock, sales, boss]) await deleteFixtureAdmin(a.id)
  }
})
