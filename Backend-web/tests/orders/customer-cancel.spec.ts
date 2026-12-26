import { test, expect } from '@playwright/test'
import { customerSessionCookieHeader } from '../support/jwt'
import { createFixtureCustomer, deleteFixtureCustomer, prisma } from '../support/fixtures'

const as = (id: string) => ({ Cookie: customerSessionCookieHeader(id) })

test('a customer can cancel only their own unpaid order, and its stock comes back exactly once', async ({ request }) => {
  const [mine, other] = [await createFixtureCustomer(), await createFixtureCustomer()]
  const s = Date.now()
  const product = await prisma.product.create({ data: { sku: `PW-CXL-${s}`, name: 'PW Cancel', category: 'case', sellingPrice: 100, stock: 3, status: 'inactive' } })
  const order = await prisma.order.create({
    data: {
      orderCode: `PW-CXL-${s}`, customerId: mine.id, customerName: 'PW', customerPhone: '0', shippingAddress: '-', subdistrict: '-', district: '-', province: '-', postalCode: '-', paymentMethod: 'qr', tracksStock: true,
      items: { create: [{ productId: product.id, name: 'PW', category: 'case', quantity: 2, unitPrice: 100 }] },
    },
  })
  const cancel = (id: string) => request.post(`/api/public/account/orders/${order.id}/cancel`, { headers: as(id) })
  const set = (data: object) => prisma.order.update({ where: { id: order.id }, data })
  const stock = async () => (await prisma.product.findUniqueOrThrow({ where: { id: product.id } })).stock
  try {
    expect((await request.post(`/api/public/account/orders/${order.id}/cancel`)).status()).toBe(401)
    expect((await cancel(other.id)).status()).toBe(404)
    for (const [blocked, restore] of [
      [{ paymentSlipFilename: 'slip.jpg' }, { paymentSlipFilename: '' }],
      [{ paymentStatus: 'paid' }, { paymentStatus: 'pending' }],
      [{ status: 'preparing' }, { status: 'pending' }],
      [{ status: 'shipping' }, { status: 'pending' }],
    ]) {
      await set(blocked)
      expect((await cancel(mine.id)).status(), JSON.stringify(blocked)).toBe(400)
      await set(restore)
    }
    expect(await stock()).toBe(3)

    // two clicks at the same moment
    const both = await Promise.all([cancel(mine.id), cancel(mine.id)])
    expect(both.map((r) => r.status())).toEqual([200, 200])
    expect(await stock()).toBe(5)
    expect((await prisma.order.findUniqueOrThrow({ where: { id: order.id } })).status).toBe('cancelled')
  } finally {
    await prisma.order.delete({ where: { id: order.id } })
    await prisma.product.delete({ where: { id: product.id } })
    await deleteFixtureCustomer(mine.id)
    await deleteFixtureCustomer(other.id)
  }
})

test('a request can be cancelled until it becomes an order, and only by its owner', async ({ request }) => {
  const [mine, other] = [await createFixtureCustomer(), await createFixtureCustomer()]
  const s = Date.now()
  const build = await prisma.customBuild.create({ data: { orderNo: `PW-CXL-${s}`, customerId: mine.id, customerNameSnapshot: 'PW' } })
  const order = await prisma.order.create({ data: { orderCode: `PW-CXLR-${s}`, customerName: 'PW', customerPhone: '0', shippingAddress: '-', subdistrict: '-', district: '-', province: '-', postalCode: '-', paymentMethod: 'qr' } })
  const upgrade = await prisma.computerUpgrade.create({ data: { customerId: mine.id, customerNameSnapshot: 'PW', orderId: order.id } })
  const cancel = (id: string, who: string) => request.post(`/api/public/account/service-requests/${id}/cancel`, { headers: as(who) })
  try {
    expect((await cancel(build.id, other.id)).status()).toBe(404)
    expect((await cancel(build.id, mine.id)).status()).toBe(200)
    expect((await prisma.customBuild.findUniqueOrThrow({ where: { id: build.id } })).status).toBe('cancelled')
    expect((await cancel(upgrade.id, mine.id)).status()).toBe(400)
  } finally {
    await prisma.customBuild.delete({ where: { id: build.id } })
    await prisma.computerUpgrade.delete({ where: { id: upgrade.id } })
    await prisma.order.delete({ where: { id: order.id } })
    await deleteFixtureCustomer(mine.id)
    await deleteFixtureCustomer(other.id)
  }
})
