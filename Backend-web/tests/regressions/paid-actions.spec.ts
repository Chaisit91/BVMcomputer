import { test, expect } from '@playwright/test'
import { cancelUnpaidOrders } from '../../src/modules/customer-order/customer-order.repository'
import { customerSessionCookieHeader } from '../support/jwt'
import { createFixtureCustomer, deleteFixtureCustomer, prisma } from '../support/fixtures'

test('every AI endpoint needs a signed-in customer', async ({ request }) => {
  const customer = await createFixtureCustomer()
  try {
    for (const path of ['/api/public/upgrade/analyze', '/api/public/upgrade/sets', '/api/public/build/advisor']) {
      expect((await request.post(path, { data: {} })).status(), path).toBe(401)
      // Signed in gets past the door; the empty body is refused (400, or 503 with no AI key) before any AI call.
      // (analyze answers an empty build from the shop rules, so only the other two are tried.)
      if (path.endsWith("/analyze")) continue
      expect([400, 503], path).toContain((await request.post(path, { data: {}, headers: { Cookie: customerSessionCookieHeader(customer.id) } })).status())
    }
  } finally {
    await deleteFixtureCustomer(customer.id)
  }
})

test('only so many password emails can be asked for one address, registered or not', async ({ request }) => {
  const email = `pw-nobody-${Date.now()}@test.local`
  const ask = () => request.post('/api/public/auth/forgot-password', { data: { email } })
  for (let i = 0; i < 3; i++) expect((await ask()).status()).toBe(200)
  expect((await ask()).status()).toBe(429)
})

test('an order left unpaid for 48 hours is cancelled and its stock comes back; paid-for or staff-made ones are not', async () => {
  const customer = await createFixtureCustomer()
  const s = Date.now()
  const product = await prisma.product.create({ data: { sku: `PW-EXP-${s}`, name: 'PW Expiry', category: 'case', sellingPrice: 100, stock: 0, status: 'inactive' } })
  // Far enough ahead that the orders below can be "49 hours old" yet after the rule began.
  const now = new Date('2030-01-10T00:00:00Z')
  const hoursAgo = (h: number) => new Date(now.getTime() - h * 3_600_000)
  const make = (code: string, extra: object) =>
    prisma.order.create({
      data: {
        orderCode: `PW-EXP-${code}-${s}`, customerId: customer.id, customerName: 'PW', customerPhone: '0', shippingAddress: '-', subdistrict: '-', district: '-', province: '-', postalCode: '-',
        paymentMethod: 'qr', tracksStock: true, orderedAt: hoursAgo(49),
        items: { create: [{ productId: product.id, name: 'PW', category: 'case', quantity: 1, unitPrice: 100 }] },
        ...extra,
      },
    })
  const stale = await make('old', {})
  const kept = [
    await make('new', { orderedAt: hoursAgo(47) }),
    await make('slip', { paymentSlipFilename: 'slip.jpg' }),
    await make('cod', { paymentMethod: 'cod' }),
    await make('packing', { status: 'preparing' }),
    await make('before-rule', { orderedAt: new Date('2026-12-20T00:00:00Z') }),
  ]
  const status = async (id: string) => (await prisma.order.findUniqueOrThrow({ where: { id } })).status
  try {
    await cancelUnpaidOrders(now, { customerId: customer.id })
    expect(await status(stale.id)).toBe('cancelled')
    for (const order of kept) expect(await status(order.id), order.orderCode).not.toBe('cancelled')
    await cancelUnpaidOrders(now, { customerId: customer.id })
    expect((await prisma.product.findUniqueOrThrow({ where: { id: product.id } })).stock).toBe(1)
  } finally {
    await prisma.order.deleteMany({ where: { customerId: customer.id } })
    await prisma.product.delete({ where: { id: product.id } })
    await deleteFixtureCustomer(customer.id)
  }
})
