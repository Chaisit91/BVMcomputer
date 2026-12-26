import { test, expect } from '@playwright/test'
import { loginAs } from '../support/login'
import { createFixtureAdmin, deleteFixtureAdmin, prisma } from '../support/fixtures'

test('staff can cancel a customer\'s order from the list: asks first, then cancels and returns the stock', async ({ page, context }) => {
  const admin = await createFixtureAdmin('sales_staff')
  const s = Date.now()
  const product = await prisma.product.create({ data: { sku: `PW-CANCEL-${s}`, name: 'PW Cancel', category: 'case', sellingPrice: 100, stock: 5, status: 'inactive' } })
  const base = { customerName: 'PW Cancel Buyer', customerPhone: '0', shippingAddress: '-', subdistrict: '-', district: '-', province: '-', postalCode: '-', paymentMethod: 'qr' }
  const order = await prisma.order.create({
    data: { orderCode: `PW-CAN-${s}`, ...base, tracksStock: true, items: { create: [{ productId: product.id, name: product.name, category: 'case', quantity: 2, unitPrice: 100 }] } },
  })
  const done = await prisma.order.create({ data: { orderCode: `PW-DONE-${s}`, ...base, status: 'completed' } })
  const stock = async () => (await prisma.product.findUniqueOrThrow({ where: { id: product.id } })).stock
  try {
    await loginAs(context, admin.id, admin.role)
    await page.goto('/manage/orders')
    const row = (code: string) => page.getByRole('row', { name: new RegExp(code) })
    await expect(row(done.orderCode).getByRole('button', { name: /ยกเลิกคำสั่งซื้อ/ })).toHaveCount(0) // delivered orders can't be cancelled

    await row(order.orderCode).getByRole('button', { name: `ยกเลิกคำสั่งซื้อ ${order.orderCode}` }).click()
    await expect(page.getByText(`ยืนยันการยกเลิกคำสั่งซื้อ ${order.orderCode} ของ PW Cancel Buyer?`)).toBeVisible()
    await page.getByRole('button', { name: 'ยกเลิก', exact: true }).click() // "no" — keep the order
    expect((await prisma.order.findUniqueOrThrow({ where: { id: order.id } })).status).toBe('pending')

    await row(order.orderCode).getByRole('button', { name: `ยกเลิกคำสั่งซื้อ ${order.orderCode}` }).click()
    await page.getByRole('button', { name: 'ยืนยัน' }).click()
    await expect(row(order.orderCode)).toContainText('ยกเลิก')
    await expect(row(order.orderCode).getByRole('button', { name: /ยกเลิกคำสั่งซื้อ/ })).toHaveCount(0)
    expect((await prisma.order.findUniqueOrThrow({ where: { id: order.id } })).status).toBe('cancelled')
    expect(await stock()).toBe(7)
  } finally {
    await prisma.order.deleteMany({ where: { id: { in: [order.id, done.id] } } })
    await prisma.product.deleteMany({ where: { id: product.id } })
    await deleteFixtureAdmin(admin.id)
  }
})
