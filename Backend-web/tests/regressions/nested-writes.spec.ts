import { test, expect } from '@playwright/test'
import { sessionCookieHeader } from '../support/jwt'
import { createFixtureAdmin, createFixtureCustomer, deleteFixtureAdmin, deleteFixtureCustomer, prisma } from '../support/fixtures'

// A request body is not a database command: staff must not be able to reach other tables (and so their own role)
// through the relations of the record they are allowed to edit.
test('extra relation fields in orders, builds and upgrades change nothing', async ({ request }) => {
  const suffix = `${Date.now()}`
  const inventory = await createFixtureAdmin('inventory_manager')
  const sales = await createFixtureAdmin('sales_staff')
  const customer = await createFixtureCustomer()
  const inv = { Cookie: sessionCookieHeader(inventory.id, inventory.role) }
  const sale = { Cookie: sessionCookieHeader(sales.id, sales.role) }
  const product = await prisma.product.create({ data: { sku: `PW-NEST-${suffix}`, name: 'PW Nest', category: 'cpu', sellingPrice: 1000, stock: 5, status: 'inactive' } })
  const ids: Record<string, string> = {}
  const evil = { customer: { update: { fullName: 'HACKED' } } }
  const newCustomer = { create: { customerCode: `PW-NEST-${suffix}`, fullName: 'HACKED', username: `pw-nest-${suffix}`, email: `pw-nest-${suffix}@test.local`, phone: '0' } }
  const address = { customerName: 'PW', customerPhone: '0', shippingAddress: 'x', postalCode: '1', province: 'x', district: 'x', subdistrict: 'x', paymentMethod: 'qr' }
  const line = { productId: product.id, name: 'PW Nest', category: 'cpu', quantity: 1, unitPrice: 100 }
  const cases = [
    { path: 'orders', headers: sale, body: { ...address, orderCode: `PW-NEST-${suffix}`, customerId: customer.id, tracksStock: true, items: [{ ...line, product: { update: { sellingPrice: 1 } } }] }, edit: { shippingNote: 'saved' } },
    { path: 'custom-builds', headers: inv, body: { orderNo: `PW-NEST-${suffix}`, customerNameSnapshot: 'PW', customerId: customer.id }, edit: { notes: 'saved' } },
    { path: 'computer-upgrades', headers: inv, body: { customerNameSnapshot: 'PW', customerId: customer.id }, edit: { notes: 'saved' } },
  ]
  try {
    for (const { path, headers, body, edit } of cases) {
      const created = await request.post(`/api/${path}`, { headers, data: { ...body, customer: newCustomer } })
      expect(created.status(), `${path} create`).toBe(201)
      ids[path] = (await created.json()).id
      const saved = await request.put(`/api/${path}/${ids[path]}`, { headers, data: { ...edit, ...evil } })
      expect(saved.status(), `${path} update`).toBe(200)
      expect(await saved.json(), path).toMatchObject({ ...edit, customerId: customer.id })
    }
    const items = [{ ...line, product: { update: { sellingPrice: 1 } } }]
    expect((await request.put(`/api/orders/${ids.orders}`, { headers: sale, data: { items } })).status()).toBe(200)

    expect(await prisma.customer.count({ where: { fullName: 'HACKED' } })).toBe(0)
    expect((await prisma.customer.findUniqueOrThrow({ where: { id: customer.id } })).fullName).toBe(customer.fullName)
    expect(Number((await prisma.product.findUniqueOrThrow({ where: { id: product.id } })).sellingPrice)).toBe(1000)
    expect(await prisma.order.findUniqueOrThrow({ where: { id: ids.orders }, include: { items: true } })).toMatchObject({ tracksStock: false, items: [{ productId: product.id }] })
  } finally {
    await prisma.order.deleteMany({ where: { orderCode: `PW-NEST-${suffix}` } })
    await prisma.customBuild.deleteMany({ where: { orderNo: `PW-NEST-${suffix}` } })
    await prisma.computerUpgrade.deleteMany({ where: { customerId: customer.id } })
    await prisma.product.deleteMany({ where: { id: product.id } })
    await prisma.customer.deleteMany({ where: { customerCode: `PW-NEST-${suffix}` } })
    await deleteFixtureCustomer(customer.id)
    await deleteFixtureAdmin(inventory.id)
    await deleteFixtureAdmin(sales.id)
  }
})
