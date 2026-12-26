import { test, expect } from '@playwright/test'
import { createFixtureAdmin, deleteFixtureAdmin, prisma } from '../support/fixtures'
import { sessionCookieHeader } from '../support/jwt'

test('a set opens with everything it holds, and reads the same in the list', async ({ request }) => {
  const admin = await createFixtureAdmin('inventory_manager')
  const headers = { Cookie: sessionCookieHeader(admin.id, admin.role) }
  const s = `PW-SET-${Date.now()}`
  const part = await prisma.product.create({ data: { sku: `${s}-cpu`, name: `PW Part ${s}`, category: 'cpu', sellingPrice: 10, stock: 1 } })
  const set = await prisma.product.create({
    data: {
      sku: s, name: `PW Set ${s}`, category: 'promo_set', sellingPrice: 100, stock: 5,
      images: { create: [{ url: 'https://x.test/b.png', sortOrder: 0 }, { url: 'https://x.test/a.png', sortOrder: 1, isPrimary: true }] },
      promoSet: {
        create: {
          code: s, specSummary: 'spec',
          parts: { create: { slot: 'cpu', productId: part.id } },
          extraParts: { create: { name: 'พัดลม', value: '3 ตัว' } },
          highlights: { create: [{ text: 'แรง' }, { text: 'เงียบ' }] },
          videoLinks: { create: { url: 'https://x.test/v' } },
        },
      },
    },
  })
  try {
    const one = await (await request.get(`/api/promo-sets/${set.id}`, { headers })).json()
    expect(one).toMatchObject({ code: s, components: { cpu: part.name }, componentIds: { cpu: part.id }, extraParts: [{ name: 'พัดลม', value: '3 ตัว' }], videoLinks: ['https://x.test/v'] })
    expect([...one.highlights].sort()).toEqual(['เงียบ', 'แรง'].sort())
    expect(one.images[0].url).toContain('a.png')
    const list = (await (await request.get('/api/promo-sets', { headers })).json()) as { id: string }[]
    expect(list.find((row) => row.id === set.id)).toEqual(one)
    expect((await request.get(`/api/promo-sets/${part.id}`, { headers })).status()).toBe(404)
  } finally {
    await prisma.product.deleteMany({ where: { id: set.id } })
    await prisma.product.deleteMany({ where: { id: part.id } })
    await deleteFixtureAdmin(admin.id)
  }
})

test('the product boxes get a small list: no cost price, sales may read it, content may not', async ({ request }) => {
  const [sales, content] = [await createFixtureAdmin('sales_staff'), await createFixtureAdmin('content_moderator')]
  const read = (a: { id: string; role: string }) => request.get('/api/product-options', { headers: { Cookie: sessionCookieHeader(a.id, a.role) } })
  try {
    const list = await (await read(sales)).json()
    expect(list.length).toBeGreaterThan(0)
    expect(Object.keys(list[0]).sort()).toEqual(['category', 'id', 'name', 'promoPrice', 'sellingPrice', 'sku', 'stock'])
    expect(list.some((p: { category: string }) => ['promo_set', 'desktop_pc'].includes(p.category))).toBe(false)
    expect((await read(content)).status()).toBe(403)
  } finally {
    await deleteFixtureAdmin(sales.id)
    await deleteFixtureAdmin(content.id)
  }
})
