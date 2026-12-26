import { test, expect, request as playwrightRequest } from '@playwright/test'
import { prisma } from '../support/fixtures'

const AUTH_BASE = 'http://localhost:8080/api/public/auth'
const ORDERS_BASE = 'http://localhost:8080/api/public/orders'
const HISTORY_BASE = 'http://localhost:8080/api/public/account/orders'

function fixtureAddress() {
  return {
    fullName: 'PW Fixture Buyer',
    phone: '0800000000',
    address: '123 Fixture Rd',
    province: 'Bangkok',
    district: 'A',
    subdistrict: 'B',
    postalCode: '10000',
  }
}

test.describe('Customer checkout and order history (public API)', () => {
  test('a logged-in customer can check out, stock decrements, and the order shows up in their history', async () => {
    const email = `pw-order-${Date.now()}@test.local`
    const product = await prisma.product.create({
      data: {
        category: 'cpu',
        sku: `PW-ORDER-CPU-${Date.now()}`,
        name: 'PW Fixture Checkout CPU',
        sellingPrice: 5000,
        stock: 10,
        status: 'active',
        cpu: {
          create: {
            series: 'x', processorLine: 'x', socket: 'AM5', processorNumber: 'x', cores: 1, threads: 1,
            baseFrequencyGhz: 1, maxTurboFrequencyGhz: 1, l2CacheMb: 1, l3CacheMb: 1, graphics: 'x',
            tdpWatts: 1, maxTdpWatts: 1, warrantyMonths: 12,
          },
        },
      },
    })
    const api = await playwrightRequest.newContext()
    let orderId: string | undefined
    try {
      await api.post(`${AUTH_BASE}/register`, { data: { email, password: 'supersecret123', phone: '0800000000', name: 'PW Fixture' } })

      const checkoutRes = await api.post(ORDERS_BASE, {
        data: {
          items: [{ productId: product.id, category: 'cpu', quantity: 2, unitPrice: 999 }], // client price ignored
          shippingAddress: fixtureAddress(),
          shippingMethod: 'standard',
          paymentMethod: 'bank_transfer',
          saveAddress: true,
        },
      })
      expect(checkoutRes.status()).toBe(201)
      const created = await checkoutRes.json()
      orderId = created.orderId
      expect(created.total).toBe(10000) // real price (5000) x 2, standard shipping = free

      const refreshed = await prisma.product.findUniqueOrThrow({ where: { id: product.id } })
      expect(refreshed.stock).toBe(8)

      const savedAddress = await prisma.customerAddress.findFirst({ where: { recipientName: 'PW Fixture Buyer' } })
      expect(savedAddress).toBeTruthy()

      const listRes = await api.get(HISTORY_BASE)
      const list = await listRes.json()
      expect(list.some((o: any) => o.id === orderId)).toBe(true)

      const detailRes = await api.get(`${HISTORY_BASE}/${orderId}`)
      const detail = await detailRes.json()
      expect(detail.status).toBe('to_ship') // the mobile app's contract: pending + preparing
      expect(detail.stage).toBe('pending') // the storefront tells the two apart by this
      expect(detail.items[0]).toMatchObject({ name: 'PW Fixture Checkout CPU', quantity: 2, unitPrice: 5000 })
      expect(detail.shippingAddress.recipientName).toBe('PW Fixture Buyer')
    } finally {
      if (orderId) await prisma.order.deleteMany({ where: { id: orderId } })
      await prisma.customerAddress.deleteMany({ where: { recipientName: 'PW Fixture Buyer' } })
      await prisma.product.deleteMany({ where: { id: product.id } })
      await prisma.customer.deleteMany({ where: { email } })
    }
  })

  test('an order is invisible to a different customer', async () => {
    const emailA = `pw-order-scope-a-${Date.now()}@test.local`
    const emailB = `pw-order-scope-b-${Date.now()}@test.local`
    const product = await prisma.product.create({
      data: {
        category: 'cpu',
        sku: `PW-ORDER-SCOPE-${Date.now()}`,
        name: 'PW Fixture Scope CPU',
        sellingPrice: 1000,
        stock: 5,
        status: 'active',
        cpu: {
          create: {
            series: 'x', processorLine: 'x', socket: 'AM5', processorNumber: 'x', cores: 1, threads: 1,
            baseFrequencyGhz: 1, maxTurboFrequencyGhz: 1, l2CacheMb: 1, l3CacheMb: 1, graphics: 'x',
            tdpWatts: 1, maxTdpWatts: 1, warrantyMonths: 12,
          },
        },
      },
    })
    const apiA = await playwrightRequest.newContext()
    const apiB = await playwrightRequest.newContext()
    let orderId: string | undefined
    try {
      await apiA.post(`${AUTH_BASE}/register`, { data: { email: emailA, password: 'supersecret123', phone: '0800000000', name: 'A' } })
      await apiB.post(`${AUTH_BASE}/register`, { data: { email: emailB, password: 'supersecret123', phone: '0800000000', name: 'B' } })

      const checkoutRes = await apiA.post(ORDERS_BASE, {
        data: {
          items: [{ productId: product.id, category: 'cpu', quantity: 1, unitPrice: 1000 }],
          shippingAddress: fixtureAddress(),
          shippingMethod: 'standard',
          paymentMethod: 'bank_transfer',
          saveAddress: false,
        },
      })
      orderId = (await checkoutRes.json()).orderId

      const bHistory = await apiB.get(HISTORY_BASE)
      expect((await bHistory.json()).some((o: any) => o.id === orderId)).toBe(false)

      const bDetail = await apiB.get(`${HISTORY_BASE}/${orderId}`)
      expect(bDetail.status()).toBe(404)
    } finally {
      if (orderId) await prisma.order.deleteMany({ where: { id: orderId } })
      await prisma.product.deleteMany({ where: { id: product.id } })
      await prisma.customer.deleteMany({ where: { email: { in: [emailA, emailB] } } })
    }
  })

  test('checkout with an invalid coupon code is rejected and no order is created', async () => {
    const email = `pw-order-coupon-${Date.now()}@test.local`
    const product = await prisma.product.create({
      data: {
        category: 'cpu',
        sku: `PW-ORDER-COUPON-${Date.now()}`,
        name: 'PW Fixture Coupon CPU',
        sellingPrice: 1000,
        stock: 5,
        status: 'active',
        cpu: {
          create: {
            series: 'x', processorLine: 'x', socket: 'AM5', processorNumber: 'x', cores: 1, threads: 1,
            baseFrequencyGhz: 1, maxTurboFrequencyGhz: 1, l2CacheMb: 1, l3CacheMb: 1, graphics: 'x',
            tdpWatts: 1, maxTdpWatts: 1, warrantyMonths: 12,
          },
        },
      },
    })
    try {
      const api = await playwrightRequest.newContext()
      await api.post(`${AUTH_BASE}/register`, { data: { email, password: 'supersecret123', phone: '0800000000', name: 'PW Fixture' } })
      const res = await api.post(ORDERS_BASE, {
        data: {
          items: [{ productId: product.id, category: 'cpu', quantity: 1, unitPrice: 1000 }],
          shippingAddress: fixtureAddress(),
          shippingMethod: 'standard',
          paymentMethod: 'bank_transfer',
          couponCode: 'DOES-NOT-EXIST',
          saveAddress: false,
        },
      })
      expect(res.status()).toBe(400)
      const refreshed = await prisma.product.findUniqueOrThrow({ where: { id: product.id } })
      expect(refreshed.stock).toBe(5) // untouched — the whole checkout was rejected
    } finally {
      await prisma.product.deleteMany({ where: { id: product.id } })
      await prisma.customer.deleteMany({ where: { email } })
    }
  })

  test('checkout without a logged-in session is rejected with 401, guest checkout is gone', async () => {
    const product = await prisma.product.create({
      data: {
        category: 'cpu',
        sku: `PW-ORDER-GUEST-${Date.now()}`,
        name: 'PW Fixture Guest CPU',
        sellingPrice: 1000,
        stock: 5,
        status: 'active',
        cpu: {
          create: {
            series: 'x', processorLine: 'x', socket: 'AM5', processorNumber: 'x', cores: 1, threads: 1,
            baseFrequencyGhz: 1, maxTurboFrequencyGhz: 1, l2CacheMb: 1, l3CacheMb: 1, graphics: 'x',
            tdpWatts: 1, maxTdpWatts: 1, warrantyMonths: 12,
          },
        },
      },
    })
    try {
      const api = await playwrightRequest.newContext()
      const res = await api.post(ORDERS_BASE, {
        data: {
          items: [{ productId: product.id, category: 'cpu', quantity: 1, unitPrice: 1000 }],
          shippingAddress: fixtureAddress(),
          shippingMethod: 'standard',
          paymentMethod: 'bank_transfer',
          saveAddress: false,
        },
      })
      expect(res.status()).toBe(401)
      const refreshed = await prisma.product.findUniqueOrThrow({ where: { id: product.id } })
      expect(refreshed.stock).toBe(5) // untouched — never reached the checkout logic at all
    } finally {
      await prisma.product.deleteMany({ where: { id: product.id } })
    }
  })
})
