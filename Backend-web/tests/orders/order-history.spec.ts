import { test, expect } from '@playwright/test'
import { customerSessionCookieHeader, sessionCookieHeader } from '../support/jwt'
import { createFixtureAdmin, createFixtureCustomer, deleteFixtureAdmin, deleteFixtureCustomer, prisma } from '../support/fixtures'

test('staff changes write the history the customer reads, and saving never loses products or stock', async ({ request }) => {
  const staff = await createFixtureAdmin('sales_staff')
  const customer = await createFixtureCustomer()
  const headers = { Cookie: sessionCookieHeader(staff.id, staff.role) }
  const mine = { Cookie: customerSessionCookieHeader(customer.id) }
  const s = Date.now()
  const product = await prisma.product.create({ data: { sku: `PW-HIS-${s}`, name: 'PW History', category: 'case', sellingPrice: 100, stock: 4, status: 'inactive', images: { create: { url: 'https://example.com/p.png', isPrimary: true } } } as any })
  const order = await prisma.order.create({
    data: {
      orderCode: `PW-HIS-${s}`, customerId: customer.id, customerName: 'PW', customerPhone: '0', shippingAddress: 'a', subdistrict: 'b', district: 'c', province: 'd', postalCode: '1', paymentMethod: 'qr', tracksStock: true,
      items: { create: [{ productId: product.id, name: 'PW History', category: 'case', quantity: 1, unitPrice: 100 }] },
    },
  })
  const put = async (data: object) => expect((await request.put(`/api/orders/${order.id}`, { headers, data })).status()).toBe(200)
  const view = async () => (await request.get(`/api/public/account/orders/${order.id}`, { headers: mine })).json()
  const lines = async () => (await view()).trackingUpdates.map((u: any) => u.description).reverse()
  try {
    expect(await lines()).toEqual(['ร้านได้รับคำสั่งซื้อแล้ว'])

    // exactly what the old admin form sent: lines without a product id
    const legacy = [{ name: 'PW History', category: 'case', quantity: 1, unitPrice: 100 }]
    await put({ paymentStatus: 'paid', items: legacy })
    expect((await prisma.product.findUniqueOrThrow({ where: { id: product.id } })).stock).toBe(4)
    expect((await view()).items[0].imageUrl).toBe('https://example.com/p.png')
    await put({ paymentStatus: 'paid', items: legacy }) // saving again adds nothing

    await put({ status: 'preparing' })
    await put({ status: 'shipping', trackingSteps: [] })
    await put({ trackingSteps: ['picked_up', 'in_transit'] })
    await put({ trackingSteps: ['picked_up'] }) // ticked by mistake
    const extra = await request.post(`/api/orders/${order.id}/updates`, { headers, data: { description: ' ฝนตกหนัก ', location: 'นนทบุรี' } })
    expect(extra.status()).toBe(201)
    expect((await request.post(`/api/orders/${order.id}/updates`, { headers, data: { description: '  ' } })).status()).toBe(400)
    expect((await request.post(`/api/orders/${order.id}/updates`, { headers: mine, data: { description: 'x' } })).status()).toBe(401)
    await put({ trackingSteps: ['picked_up', 'delivered'] })

    expect(await lines()).toEqual(['ร้านได้รับคำสั่งซื้อแล้ว', 'ร้านยืนยันการชำระเงินแล้ว', 'ร้านกำลังเตรียมและแพ็คสินค้า', 'บริษัทขนส่งรับพัสดุแล้ว', 'ฝนตกหนัก', 'จัดส่งพัสดุสำเร็จ'])
    const done = await view()
    expect(done.stage).toBe('delivered') // the list and the timeline agree
    expect(done.trackingUpdates.find((u: any) => u.description === 'ฝนตกหนัก').location).toBe('นนทบุรี')
  } finally {
    await prisma.order.delete({ where: { id: order.id } })
    await prisma.productImage.deleteMany({ where: { productId: product.id } })
    await prisma.product.delete({ where: { id: product.id } })
    await deleteFixtureCustomer(customer.id)
    await deleteFixtureAdmin(staff.id)
  }
})
