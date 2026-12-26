import { test, expect } from '@playwright/test'
import { sessionCookieHeader } from '../support/jwt'
import { createFixtureAdmin, deleteFixtureAdmin, prisma } from '../support/fixtures'

test('cancelling returns stock once, reopening takes it again, admin-typed orders never touch it', async ({ request }) => {
  const admin = await createFixtureAdmin('sales_staff')
  const headers = { Cookie: sessionCookieHeader(admin.id, admin.role) }
  const suffix = Date.now()
  const product = await prisma.product.create({
    data: { sku: `PW-STOCK-${suffix}`, name: 'PW Stock', category: 'case', sellingPrice: 100, stock: 5, status: 'inactive' },
  })
  const line = { productId: product.id, name: product.name, category: 'case', quantity: 2, unitPrice: 100 }
  const makeOrder = (code: string, tracksStock: boolean) =>
    prisma.order.create({
      data: { orderCode: `PW-${code}-${suffix}`, customerName: 'PW', customerPhone: '0', shippingAddress: '-', subdistrict: '-', district: '-', province: '-', postalCode: '-', paymentMethod: 'qr', tracksStock, items: { create: [line as any] } },
    })
  const tracked = await makeOrder('TRACKED', true)
  const typed = await makeOrder('TYPED', false)
  const stock = async () => (await prisma.product.findUniqueOrThrow({ where: { id: product.id } })).stock
  const put = (id: string, data: object) => request.put(`/api/orders/${id}`, { headers, data })
  try {
    expect((await put(tracked.id, { status: 'cancelled' })).status()).toBe(200)
    expect(await stock()).toBe(7)
    await put(tracked.id, { status: 'cancelled' })
    expect(await stock()).toBe(7)
    await put(tracked.id, { status: 'preparing' })
    expect(await stock()).toBe(5)
    await put(tracked.id, { items: [{ ...line, quantity: 3 }] })
    expect(await stock()).toBe(4)
    expect((await put(tracked.id, { items: [{ ...line, quantity: 99 }] })).status()).toBe(400)
    expect(await stock()).toBe(4)
    await put(typed.id, { status: 'cancelled' })
    expect(await stock()).toBe(4)
  } finally {
    await prisma.order.deleteMany({ where: { id: { in: [tracked.id, typed.id] } } })
    await prisma.product.delete({ where: { id: product.id } })
    await deleteFixtureAdmin(admin.id)
  }
})
