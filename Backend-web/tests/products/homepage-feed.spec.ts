import { test, expect } from '@playwright/test'
import { prisma } from '../support/fixtures'

// Covers today's fix: popular/specialDeals/recommendedPcSets/newArrivals all fetched images but
// never sent them to the frontend, and never sent a real routable category slug either — so every
// homepage product card had no photo and no working link. Also covers the two brand-new feeds
// (recommended-pc-sets, new-arrivals) added today.

let counter = 0
function uniqueSku() {
  counter += 1
  return `PW-FEED-${Date.now()}-${counter}`
}

async function createFixtureProduct(overrides: Record<string, unknown> = {}) {
  return prisma.product.create({
    data: {
      sku: uniqueSku(),
      name: `สินค้าทดสอบ ${uniqueSku()}`,
      category: 'case',
      sellingPrice: 1000,
      status: 'active',
      // The homepage feeds only ever show in-stock products (findHomeRows requires stock > 0) —
      // without this, every fixture here defaults to 0 and silently never matches any of them.
      stock: 10,
      ...overrides,
    },
  })
}

async function cleanupProduct(id: string) {
  await prisma.productImage.deleteMany({ where: { productId: id } })
  await prisma.product.deleteMany({ where: { id } })
}

test.describe('Homepage product feeds — image + link data', () => {
  test('popular includes a real imageUrl and a routable categorySlug', async ({ request }) => {
    const product = await createFixtureProduct({ badge: 'bestseller', category: 'gpu' })
    await prisma.productImage.create({ data: { productId: product.id, url: 'https://example.com/pic.jpg', isPrimary: true } })
    try {
      const res = await request.get('/api/public/products/popular')
      const body = await res.json()
      const match = body.find((p: any) => p.id === product.id)
      expect(match).toBeTruthy()
      expect(match.imageUrl).toBe('https://example.com/pic.jpg')
      expect(match.categorySlug).toBe('gpu')
    } finally {
      await cleanupProduct(product.id)
    }
  })

  test('special deals include imageUrl and categorySlug too', async ({ request }) => {
    const product = await createFixtureProduct({
      badge: 'sale',
      category: 'cpu',
      sellingPrice: 2000,
      promoPrice: 1500,
      dealStartStock: 10,
      stock: 5,
    })
    await prisma.productImage.create({ data: { productId: product.id, url: 'https://example.com/deal.jpg', isPrimary: true } })
    try {
      const res = await request.get('/api/public/deals/special')
      const body = await res.json()
      const match = body.find((d: any) => d.id === product.id)
      expect(match).toBeTruthy()
      expect(match.image).toBe('https://example.com/deal.jpg')
      expect(match.categorySlug).toBe('cpu')
      expect(match.discountPercent).toBe(25)
    } finally {
      await cleanupProduct(product.id)
    }
  })

  test('recommended-pc-sets only includes desktop_pc/promo_set products', async ({ request }) => {
    const pcSet = await createFixtureProduct({ category: 'desktop_pc' })
    const unrelated = await createFixtureProduct({ category: 'cpu' })
    try {
      const res = await request.get('/api/public/products/recommended-pc-sets')
      const ids = (await res.json()).map((p: any) => p.id)
      expect(ids).toContain(pcSet.id)
      expect(ids).not.toContain(unrelated.id)
    } finally {
      await cleanupProduct(pcSet.id)
      await cleanupProduct(unrelated.id)
    }
  })

  test('new-arrivals includes active products across every category, newest first', async ({ request }) => {
    const product = await createFixtureProduct({ category: 'ram' })
    try {
      const res = await request.get('/api/public/products/new-arrivals')
      const body = await res.json()
      expect(body[0].id).toBe(product.id) // just created — newest
      expect(body.find((p: any) => p.id === product.id).categorySlug).toBe('ram')
    } finally {
      await cleanupProduct(product.id)
    }
  })

  test('new-arrivals never includes an inactive product', async ({ request }) => {
    const product = await createFixtureProduct({ status: 'inactive' })
    try {
      const res = await request.get('/api/public/products/new-arrivals')
      const ids = (await res.json()).map((p: any) => p.id)
      expect(ids).not.toContain(product.id)
    } finally {
      await cleanupProduct(product.id)
    }
  })
})
