import { test, expect } from '@playwright/test'
import { prisma } from '../support/fixtures'

test('search finds products on sale by name, never hidden ones, and an empty search returns nothing', async ({ request }) => {
  const key = `PWSEARCH${Date.now()}`
  const make = (sku: string, status: 'active' | 'inactive') =>
    prisma.product.create({ data: { sku: `PW-${sku}-${key}`, name: `${key} ${sku}`, category: 'ram', sellingPrice: 990, stock: 3, status } })
  const [shown, hidden] = [await make('ON', 'active'), await make('OFF', 'inactive')]
  const search = async (q: string) => (await (await request.get('/api/public/products/search', { params: { q } })).json()) as { id: string }[]
  try {
    expect((await search(key.toLowerCase())).map((p) => p.id)).toEqual([shown.id])
    expect(await search('   ')).toEqual([])
    expect(await search(`${key}-nothing`)).toEqual([])
    expect((await request.get(`/api/public/products/ram/${hidden.id}`)).status()).toBe(404)
    expect((await request.get('/api/public/products?category=not-a-category')).status()).toBe(404)
  } finally {
    await prisma.product.deleteMany({ where: { id: { in: [shown.id, hidden.id] } } })
  }
})
