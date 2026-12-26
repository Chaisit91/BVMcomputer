import { test, expect, type APIRequestContext } from '@playwright/test'
import { customerSessionCookieHeader, sessionCookieHeader } from '../support/jwt'
import { createFixtureAdmin, createFixtureCustomer, deleteFixtureAdmin, deleteFixtureCustomer, prisma } from '../support/fixtures'

// The whole life of a staff-handled build/upgrade, exactly as admin-web and the storefront drive it:
// request → converted to an order → paid → shipped with a note → delivered, and a cancel that returns stock.
async function runFlow(request: APIRequestContext, kind: 'build' | 'upgrade') {
  const suffix = `${kind}-${Date.now()}`
  const inventory = await createFixtureAdmin('inventory_manager')
  const sales = await createFixtureAdmin('sales_staff')
  const customer = await createFixtureCustomer()
  const inv = { Cookie: sessionCookieHeader(inventory.id, inventory.role) }
  const sale = { Cookie: sessionCookieHeader(sales.id, sales.role) }
  const mine = { Cookie: customerSessionCookieHeader(customer.id) }
  const [cpu, ram] = await Promise.all(
    (['cpu', 'ram'] as const).map((category) =>
      prisma.product.create({ data: { sku: `PW-FLOW-${category}-${suffix}`, name: `PW Flow ${category}`, category, sellingPrice: 1000, stock: 5, status: 'inactive' } }),
    ),
  )
  const stock = async () => Promise.all([cpu, ram].map(async (p) => (await prisma.product.findUniqueOrThrow({ where: { id: p.id } })).stock))
  let requestId = ''
  let orderId = ''
  try {
    const path = kind === 'build' ? 'custom-builds' : 'computer-upgrades'
    const body =
      kind === 'build'
        ? { customerNameSnapshot: customer.fullName, customerId: customer.id, orderNo: `PW-FLOW-${suffix}`, components: { cpu: cpu.id, ram: ram.id }, prices: { cpu: 900, ram: 600 } }
        : { customerNameSnapshot: customer.fullName, customerId: customer.id, items: [{ slot: 'cpu', oldItemDescription: 'old', newProductId: cpu.id, newProductPrice: 900 }, { slot: 'ram', oldItemDescription: 'old', newProductId: ram.id, newProductPrice: 600 }, { slot: 'gpu', oldItemDescription: 'keep this one' }] }
    const created = await request.post(`/api/${path}`, { headers: inv, data: body })
    expect(created.status()).toBe(201)
    requestId = (await created.json()).id

    const view = async () => (await (await request.get('/api/public/account/service-requests', { headers: mine })).json()).find((r: any) => r.id === requestId)
    expect((await view()).order).toBeNull()

    // convert: only real products become lines, stock drops by exactly one each
    const converted = await request.post(`/api/${path}/${requestId}/convert-to-order`, { headers: inv, data: { paymentMethod: 'qr', shippingAddress: 'ที่ร้าน' } })
    expect(converted.status()).toBe(201)
    const result = await converted.json()
    orderId = result.orderId
    expect(result.total).toBe(1500)
    expect(await stock()).toEqual([4, 4])
    expect((await view()).order).toMatchObject({ id: orderId, stage: 'pending', paymentStatus: 'pending', paymentMethod: 'qr' })
    // a second conversion is refused and takes no more stock
    expect((await request.post(`/api/${path}/${requestId}/convert-to-order`, { headers: inv, data: {} })).status()).toBe(400)
    expect(await stock()).toEqual([4, 4])

    // the customer can open and pay this order like any other
    const [listed] = await (await request.get('/api/public/account/orders', { headers: mine })).json()
    expect(listed).toMatchObject({ id: orderId, source: kind, paymentMethod: 'qr', paymentStatus: 'pending', slipSent: false })
    const pay = await request.get(`/api/public/account/orders/${orderId}/payment`, { headers: mine })
    expect(pay.status()).toBe(200)
    expect((await pay.json()).amount).toBe(1500)

    // staff mark it paid, then shipped with a note
    await request.put(`/api/orders/${orderId}`, { headers: sale, data: { paymentStatus: 'paid' } })
    await request.put(`/api/orders/${orderId}`, { headers: sale, data: { status: 'shipping', carrierName: 'Flash', trackingNumber: 'TH1', trackingSteps: ['picked_up'], shippingNote: 'โทรก่อนส่ง' } })
    const detail = await (await request.get(`/api/public/account/orders/${orderId}`, { headers: mine })).json()
    expect(detail).toMatchObject({ stage: 'shipping', trackingNumber: 'TH1', shippingNote: 'โทรก่อนส่ง', paymentStatus: 'paid' })
    expect(detail.trackingEvents).toHaveLength(1)
    expect((await view()).order).toMatchObject({ stage: 'shipping', paymentStatus: 'paid' })

    // cancelling puts both parts back
    await request.put(`/api/orders/${orderId}`, { headers: sale, data: { status: 'cancelled' } })
    expect(await stock()).toEqual([5, 5])
    expect((await view()).order.stage).toBe('cancelled')
  } finally {
    if (orderId) await prisma.order.deleteMany({ where: { id: orderId } })
    if (requestId) {
      await prisma.customBuild.deleteMany({ where: { id: requestId } })
      await prisma.computerUpgrade.deleteMany({ where: { id: requestId } })
    }
    await prisma.product.deleteMany({ where: { id: { in: [cpu.id, ram.id] } } })
    await deleteFixtureCustomer(customer.id)
    await deleteFixtureAdmin(inventory.id)
    await deleteFixtureAdmin(sales.id)
  }
}

test('จัดสเปคคอม: request → order → pay → ship → cancel, stock follows every step', async ({ request }) => runFlow(request, 'build'))
test('อัปเกรดคอม: request → order → pay → ship → cancel, stock follows every step', async ({ request }) => runFlow(request, 'upgrade'))
