import { test, expect } from '@playwright/test'
import { customerSessionCookieHeader } from '../support/jwt'
import { createFixtureCustomer, deleteFixtureCustomer, prisma } from '../support/fixtures'

const URL = '/api/public/account/service-requests'

test.describe('Customer service requests and order stages', () => {
  test('needs a signed-in customer', async ({ request }) => {
    expect((await request.get(URL)).status()).toBe(401)
  })

  test('lists only my own requests, and hides staff notes and unfinished quotes', async ({ request }) => {
    const [mine, other] = [await createFixtureCustomer(), await createFixtureCustomer()]
    const suffix = Date.now()
    const product = await prisma.product.create({
      data: { sku: `PW-REQ-${suffix}`, name: `PW Request ${suffix}`, category: 'air_cooler', sellingPrice: 900, status: 'active' },
    })
    try {
      await prisma.customBuild.create({
        data: {
          orderNo: `PW-REQ-${suffix}`, customerId: mine.id, customerNameSnapshot: mine.fullName, notes: 'STAFF-ONLY',
          components: { create: [{ slot: 'cooling', productId: product.id, price: 750 }] },
        },
      })
      const upgrade = await prisma.computerUpgrade.create({
        data: {
          customerId: mine.id, customerNameSnapshot: mine.fullName,
          items: { create: [{ slot: 'cooling', oldItemDescription: 'old fan', customerWantsUpgrade: true, newProductId: product.id, newProductPrice: 800 }] },
        },
      })
      const get = async (id: string) => (await request.get(URL, { headers: { Cookie: customerSessionCookieHeader(id) } })).json()

      const before = await get(mine.id)
      expect(before).toHaveLength(2)
      expect(JSON.stringify(before)).not.toContain('STAFF-ONLY')
      expect(before.find((r: any) => r.type === 'build')).toMatchObject({
        status: 'pending', total: 750, order: null, items: [{ product: { name: product.name, categorySlug: 'air-cooler' } }],
      })
      expect(before.find((r: any) => r.type === 'upgrade')).toMatchObject({
        status: 'pending', total: 0, items: [{ oldItem: 'old fan', wantsUpgrade: true, product: null }],
      })

      await prisma.computerUpgrade.update({ where: { id: upgrade.id }, data: { status: 'completed' } })
      expect((await get(mine.id)).find((r: any) => r.type === 'upgrade')).toMatchObject({ status: 'done', total: 800 })
      expect(await get(other.id)).toEqual([])
    } finally {
      await prisma.customBuild.deleteMany({ where: { customerId: mine.id } })
      await prisma.computerUpgrade.deleteMany({ where: { customerId: mine.id } })
      await prisma.product.delete({ where: { id: product.id } })
      await deleteFixtureCustomer(mine.id)
      await deleteFixtureCustomer(other.id)
    }
  })

  test('order status keeps the mobile contract while stage is exact', async ({ request }) => {
    const customer = await createFixtureCustomer()
    const headers = { Cookie: customerSessionCookieHeader(customer.id) }
    const order = await prisma.order.create({
      data: { orderCode: `PW-STAGE-${Date.now()}`, customerId: customer.id, customerName: 'PW', customerPhone: '0', shippingAddress: '-', subdistrict: '-', district: '-', province: '-', postalCode: '-', paymentMethod: 'qr' },
    })
    try {
      for (const [status, legacy, stage] of [
        ['pending', 'to_ship', 'pending'],
        ['preparing', 'to_ship', 'preparing'],
        ['shipping', 'shipping', 'shipping'],
        ['completed', 'delivered', 'delivered'],
        ['cancelled', 'cancelled', 'cancelled'],
      ] as const) {
        await prisma.order.update({ where: { id: order.id }, data: { status } })
        const [row] = await (await request.get('/api/public/account/orders', { headers })).json()
        expect(row).toMatchObject({ status: legacy, stage })
      }
      await prisma.order.update({ where: { id: order.id }, data: { status: 'shipping' } })
      const summary = await (await request.get('/api/public/account/summary', { headers })).json()
      expect(summary).toMatchObject({ orders: 1, shipping: 1, pendingPayment: 1 })
    } finally {
      await prisma.order.delete({ where: { id: order.id } })
      await deleteFixtureCustomer(customer.id)
    }
  })
})

test.describe('Article views', () => {
  test('reading an article does not count; the explicit view call does, once per call', async ({ request }) => {
    const slug = `pw-views-${Date.now()}`
    const article = await prisma.article.create({
      data: { title: 'PW views', slug, excerpt: 'x', status: 'published', publishedAt: new Date() },
    })
    const views = async () => (await prisma.article.findUniqueOrThrow({ where: { id: article.id } })).views
    try {
      await request.get(`/api/public/articles/${slug}`)
      await request.get(`/api/public/articles/${slug}`)
      expect(await views()).toBe(0)
      expect((await request.post(`/api/public/articles/${slug}/view`)).status()).toBe(204)
      expect(await views()).toBe(1)
      await prisma.article.update({ where: { id: article.id }, data: { status: 'draft' } })
      await request.post(`/api/public/articles/${slug}/view`)
      expect(await views()).toBe(1)
    } finally {
      await prisma.article.delete({ where: { id: article.id } })
    }
  })
})
