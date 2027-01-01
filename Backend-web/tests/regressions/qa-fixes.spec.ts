import { test, expect } from '@playwright/test'
import { createFixtureAdmin, createFixtureCustomer, deleteFixtureAdmin, deleteFixtureCustomer, prisma } from '../support/fixtures'
import { customerSessionCookieHeader, sessionCookieHeader } from '../support/jwt'

const address = { fullName: 'PW Buyer', phone: '0800000000', address: '1 Rd', province: 'กรุงเทพมหานคร', district: 'บางรัก', subdistrict: 'สีลม', postalCode: '10500' }
const newCase = (stock: number, status: 'active' | 'inactive' = 'active') =>
  prisma.product.create({ data: { category: 'case', sku: `PW-QA-${Date.now()}-${Math.random()}`, name: `PW QA Case ${Math.random()}`, sellingPrice: 100, stock, status } })

test('staff edit their own profile, but cannot raise their own role', async ({ request }) => {
  const staff = await createFixtureAdmin('sales_staff')
  try {
    const res = await request.put(`/api/admins/${staff.id}`, {
      headers: { Cookie: sessionCookieHeader(staff.id, staff.role) },
      data: { firstName: 'Changed', role: 'super_admin', passwordHash: 'x' },
    })
    expect(res.status()).toBe(200)
    const saved = await prisma.adminAccount.findUniqueOrThrow({ where: { id: staff.id } })
    expect(saved).toMatchObject({ firstName: 'Changed', role: 'sales_staff', passwordHash: staff.passwordHash })
    expect(await res.json()).not.toHaveProperty('passwordHash')
  } finally {
    await deleteFixtureAdmin(staff.id)
  }
})

test('a switched-off admin and a suspended customer are refused at once', async ({ request }) => {
  const admin = await createFixtureAdmin('sales_staff')
  const customer = await createFixtureCustomer()
  try {
    await prisma.adminAccount.update({ where: { id: admin.id }, data: { status: 'inactive' } })
    await prisma.customer.update({ where: { id: customer.id }, data: { status: 'suspended' } })
    expect((await request.get('/api/orders', { headers: { Cookie: sessionCookieHeader(admin.id, admin.role) } })).status()).toBe(401)
    expect([401, 403]).toContain((await request.get('/api/public/account/orders', { headers: { Cookie: customerSessionCookieHeader(customer.id) } })).status())
  } finally {
    await deleteFixtureAdmin(admin.id)
    await deleteFixtureCustomer(customer.id)
  }
})

test('sending the same order twice makes one order and takes stock once; hidden products are refused', async ({ request }) => {
  const customer = await createFixtureCustomer()
  const [product, hidden] = await Promise.all([newCase(5), newCase(5, 'inactive')])
  const headers = { Cookie: customerSessionCookieHeader(customer.id) }
  const order = (productId: string) => ({
    items: [{ productId, category: 'case', quantity: 1, unitPrice: 100 }], shippingAddress: address, shippingMethod: 'standard', paymentMethod: 'bank', saveAddress: false,
  })
  try {
    const key = `pw-${Date.now()}`
    const send = () => request.post('/api/public/orders', { headers: { ...headers, 'Idempotency-Key': key }, data: order(product.id) })
    const [a, b] = await Promise.all([send(), send()])
    expect([a.status(), b.status()]).toEqual([201, 201])
    expect((await a.json()).orderId).toBe((await b.json()).orderId)
    expect((await prisma.product.findUniqueOrThrow({ where: { id: product.id } })).stock).toBe(4)

    expect((await request.post('/api/public/orders', { headers, data: order(hidden.id) })).status()).toBe(400)
  } finally {
    await prisma.order.deleteMany({ where: { customerId: customer.id } })
    await prisma.product.deleteMany({ where: { id: { in: [product.id, hidden.id] } } })
    await deleteFixtureCustomer(customer.id)
  }
})

test('cart check returns today\'s price and stock', async ({ request }) => {
  const product = await newCase(3)
  try {
    const res = await request.post('/api/public/products/cart-check', { data: { ids: [product.id, 'gone'] } })
    expect(res.status()).toBe(200)
    expect(JSON.stringify(await res.json())).toContain(product.id)
    expect((await request.post('/api/public/products/cart-check', { data: { ids: 'x' } })).status()).toBe(400)
  } finally {
    await prisma.product.deleteMany({ where: { id: product.id } })
  }
})

test('a promo set saves without a graphics card, and a used product says why it cannot be deleted', async ({ request }) => {
  const admin = await createFixtureAdmin('inventory_manager')
  const part = await newCase(3)
  const headers = { Cookie: sessionCookieHeader(admin.id, admin.role) }
  let setId = ''
  try {
    const created = await request.post('/api/promo-sets', {
      headers, data: { name: `PW Set ${Date.now()}`, sellingPrice: 1000, stock: 1, status: 'inactive', specSummary: 'x', notes: '', components: { case: part.id } },
    })
    expect(created.status()).toBe(201)
    setId = (await created.json()).id
    expect((await request.put(`/api/promo-sets/${setId}`, { headers, data: { sellingPrice: 900, components: { case: part.id } } })).status()).toBe(200)

    const refused = await request.delete(`/api/cases/${part.id}`, { headers })
    expect(refused.status()).toBe(409)
    expect((await refused.json()).message).toContain('ลบไม่ได้')
  } finally {
    if (setId) await prisma.product.deleteMany({ where: { id: setId } })
    await prisma.product.deleteMany({ where: { id: part.id } })
    await deleteFixtureAdmin(admin.id)
  }
})

test('a tax invoice asked for at checkout stays on the order, and staff saving the order cannot wipe it', async ({ request }) => {
  const [customer, admin, product] = await Promise.all([createFixtureCustomer(), createFixtureAdmin('sales_staff'), newCase(5)])
  const taxInvoice = { payerType: 'company', name: 'PW Co', taxId: '0105500000000', phone: '', addressLine: '1 Rd', subdistrict: 'สีลม', district: 'บางรัก', province: 'กรุงเทพมหานคร', postalCode: '10500' }
  const headers = { Cookie: customerSessionCookieHeader(customer.id) }
  const staff = { Cookie: sessionCookieHeader(admin.id, admin.role) }
  try {
    const place = async (extra: object) => {
      const res = await request.post('/api/public/orders', {
        headers,
        data: { items: [{ productId: product.id, category: 'case', quantity: 1, unitPrice: 100 }], shippingAddress: address, shippingMethod: 'standard', paymentMethod: 'bank', saveAddress: false, ...extra },
      })
      expect(res.status()).toBe(201)
      return (await res.json()).orderId as string
    }
    const [withInvoice, without] = [await place({ taxInvoice }), await place({})]
    expect((await request.put(`/api/orders/${withInvoice}`, { headers: staff, data: { shippingNote: 'PW', taxInvoice: null } })).status()).toBe(200)
    expect((await (await request.get(`/api/orders/${withInvoice}`, { headers: staff })).json()).taxInvoice).toEqual(taxInvoice)
    expect((await (await request.get(`/api/public/account/orders/${withInvoice}`, { headers })).json()).taxInvoice).toEqual(taxInvoice)
    expect((await (await request.get(`/api/public/account/orders/${without}`, { headers })).json()).taxInvoice).toBeNull()
  } finally {
    await prisma.order.deleteMany({ where: { customerId: customer.id } })
    await prisma.product.deleteMany({ where: { id: product.id } })
    await deleteFixtureCustomer(customer.id)
    await deleteFixtureAdmin(admin.id)
  }
})
