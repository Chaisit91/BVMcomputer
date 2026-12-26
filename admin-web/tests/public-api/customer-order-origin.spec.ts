import { test, expect, request as playwrightRequest } from '@playwright/test'
import { prisma } from '../support/fixtures'

const ORDERS = 'http://localhost:8080/api/public/orders'
const address = { fullName: 'PW Origin', phone: '0800000000', address: '1 Rd', province: 'กรุงเทพมหานคร', district: 'บางรัก', subdistrict: 'สีลม', postalCode: '10500' }

test('the order remembers which storefront page it was placed from, and ignores made-up values', async () => {
  const email = `pw-origin-${Date.now()}@test.local`
  const product = await prisma.product.create({ data: { category: 'case', sku: `PW-ORIGIN-${Date.now()}`, name: 'PW Origin Case', sellingPrice: 100, stock: 10, status: 'active' } })
  const api = await playwrightRequest.newContext()
  const orderIds: string[] = []
  try {
    await api.post('http://localhost:8080/api/public/auth/register', { data: { email, password: 'supersecret123', phone: '0800000000', name: 'PW Origin' } })
    for (const placedFrom of ['build', 'not-a-page', undefined]) {
      const res = await api.post(ORDERS, {
        data: { items: [{ productId: product.id, category: 'case', quantity: 1, unitPrice: 100 }], shippingAddress: address, shippingMethod: 'standard', paymentMethod: 'bank_transfer', saveAddress: false, placedFrom },
      })
      expect(res.status()).toBe(201)
      orderIds.push((await res.json()).orderId)
    }
    const stored = await prisma.order.findMany({ where: { id: { in: orderIds } }, select: { id: true, placedFrom: true } })
    const by = (id: string) => stored.find((o) => o.id === id)?.placedFrom
    expect(by(orderIds[0])).toBe('build')
    expect(by(orderIds[1])).toBe('') // unknown value → unknown origin, never stored as typed
    expect(by(orderIds[2])).toBe('')
  } finally {
    await prisma.order.deleteMany({ where: { id: { in: orderIds } } })
    await prisma.customerAddress.deleteMany({ where: { recipientName: 'PW Origin' } })
    await prisma.product.deleteMany({ where: { id: product.id } })
    await prisma.customer.deleteMany({ where: { email } })
  }
})
