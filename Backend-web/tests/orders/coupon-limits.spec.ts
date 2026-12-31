import { test, expect } from '@playwright/test'
import { customerSessionCookieHeader, sessionCookieHeader } from '../support/jwt'
import { createFixtureAdmin, deleteFixtureAdmin, prisma } from '../support/fixtures'

const HOUR = 60 * 60 * 1000
const address = { fullName: 'PW Coupon', phone: '0800000000', address: '-', subdistrict: '-', district: '-', province: '-', postalCode: '10000' }

test('coupon rules hold in a real order: percent and cap, once per customer, total quota, and cancelling gives the use back', async ({ request }) => {
  const s = Date.now()
  const admin = await createFixtureAdmin('sales_staff')
  const asAdmin = { Cookie: sessionCookieHeader(admin.id, admin.role) }
  const people = await Promise.all([1, 2, 3].map((n) => prisma.customer.create({ data: { customerCode: `PW-CP${n}-${s}`, fullName: 'PW Coupon', username: `pw-cp${n}-${s}`, email: `pw-cp${n}-${s}@test.local`, phone: '0', emailVerifiedAt: new Date() } })))
  const product = await prisma.product.create({ data: { sku: `PW-CP-${s}`, name: 'PW Coupon Case', category: 'case', sellingPrice: 1999, stock: 20, status: 'active' } })
  const code = `PW${s}`
  const body = { code: code.toLowerCase(), discountType: 'percent', discountValue: 10, minSubtotal: 1000, maxDiscount: 300, usageLimit: 2, startDate: new Date(s - HOUR), endDate: new Date(s + HOUR) }
  const validate = async (subtotal: number, who?: number) =>
    (await request.post('/api/public/coupons/validate', { data: { code, subtotal }, headers: who === undefined ? {} : { Cookie: customerSessionCookieHeader(people[who].id) } })).json()
  const order = (who: number) =>
    request.post('/api/public/orders', {
      headers: { Cookie: customerSessionCookieHeader(people[who].id) },
      data: { items: [{ productId: product.id, category: 'case', quantity: 1, unitPrice: 1 }], shippingAddress: address, shippingMethod: 'standard', paymentMethod: 'qr', saveAddress: false, couponCode: ` ${code.toLowerCase()} ` },
    })
  try {
    const created = await request.post('/api/coupons', { headers: asAdmin, data: body })
    expect(created.status()).toBe(201)
    const { id } = await created.json()

    expect(await validate(1999)).toMatchObject({ valid: true, discount: 199 }) // 199.9 rounds down to whole baht
    expect(await validate(50_000)).toMatchObject({ valid: true, discount: 300 })
    expect((await validate(999)).valid).toBe(false)

    const first = await order(0)
    expect(first.status()).toBe(201)
    const firstId = (await first.json()).orderId
    const row = await prisma.order.findUniqueOrThrow({ where: { id: firstId } })
    expect([Number(row.discount), row.couponCode, row.couponId]).toEqual([199, code, id])

    // The same customer can't use it twice, and a refused order takes no stock.
    expect((await validate(1999, 0)).message).toBe('คุณใช้โค้ดนี้ไปแล้ว')
    expect((await order(0)).status()).toBe(400)
    expect((await prisma.product.findUniqueOrThrow({ where: { id: product.id } })).stock).toBe(19)

    // One use left and two customers at the same moment: exactly one gets it.
    const both = await Promise.all([order(1), order(2)])
    expect(both.map((r) => r.status()).sort()).toEqual([201, 400])
    expect((await validate(1999)).message).toBe('โค้ดนี้ถูกใช้ครบจำนวนแล้ว')
    expect((await (await request.get(`/api/coupons/${id}`, { headers: asAdmin })).json()).usedCount).toBe(2)

    await prisma.order.update({ where: { id: firstId }, data: { status: 'cancelled' } })
    expect((await validate(1999, 0)).valid).toBe(true)
  } finally {
    await prisma.order.deleteMany({ where: { customerId: { in: people.map((p) => p.id) } } })
    await prisma.coupon.deleteMany({ where: { code } })
    await prisma.product.deleteMany({ where: { id: product.id } })
    await prisma.customer.deleteMany({ where: { id: { in: people.map((p) => p.id) } } })
    await deleteFixtureAdmin(admin.id)
  }
})

test('coupons that make no sense are refused with a reason, and the time of day counts', async ({ request }) => {
  const s = Date.now()
  const admin = await createFixtureAdmin('sales_staff')
  const headers = { Cookie: sessionCookieHeader(admin.id, admin.role) }
  const base = { code: `PWX${s}`, discountType: 'fixed', discountValue: 100, startDate: new Date(s + HOUR), endDate: new Date(s + 2 * HOUR) }
  const post = async (change: object) => {
    const res = await request.post('/api/coupons', { headers, data: { ...base, ...change } })
    return [res.status(), (await res.json()).message]
  }
  const message = async () => (await (await request.post('/api/public/coupons/validate', { data: { code: base.code, subtotal: 5000 } })).json()).message
  try {
    expect(await post({ code: 'ลด100' })).toEqual([400, expect.stringContaining('A-Z')])
    expect(await post({ discountValue: 0 })).toEqual([400, expect.stringContaining('มากกว่า 0')])
    expect(await post({ discountType: 'percent', discountValue: 120 })).toEqual([400, expect.stringContaining('100')])
    expect(await post({ endDate: base.startDate })).toEqual([400, expect.stringContaining('วันสิ้นสุด')])
    expect((await post({}))[0]).toBe(201)
    expect(await post({})).toEqual([400, expect.stringContaining('มีโค้ดนี้อยู่แล้ว')])
    expect(await message()).toBe('โค้ดนี้ยังไม่ถึงเวลาใช้งาน') // starts in an hour, same day or not
    await prisma.coupon.update({ where: { code: base.code }, data: { startDate: new Date(s - 2 * HOUR), endDate: new Date(s - HOUR) } })
    expect(await message()).toBe('โค้ดนี้หมดอายุแล้ว')
  } finally {
    await prisma.coupon.deleteMany({ where: { code: base.code } })
    await deleteFixtureAdmin(admin.id)
  }
})
