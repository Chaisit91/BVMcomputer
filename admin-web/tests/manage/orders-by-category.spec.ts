import { test, expect } from '@playwright/test'
import { loginAs } from '../support/login'
import { createFixtureAdmin, deleteFixtureAdmin, prisma } from '../support/fixtures'

test('orders can be narrowed by where they came from and by part category, with the real amount due', async ({ page, context }) => {
  test.setTimeout(60_000)
  const staff = await createFixtureAdmin('sales_staff')
  const s = Date.now()
  const make = (code: string, categories: string[], extra: object = {}) =>
    prisma.order.create({
      data: { orderCode: `PW-${code}-${s}`, customerName: 'PW Category', customerPhone: '0', shippingAddress: '-', subdistrict: '-', district: '-', province: '-', postalCode: '-', paymentMethod: 'qr', ...extra, items: { create: categories.map((category) => ({ name: `PW ${category}`, category: category as any, quantity: 1, unitPrice: 1000 })) } },
    })
  const cart = await make('CART', ['cpu', 'cooling'], { shippingFee: 50, discount: 100 })
  const built = await make('BUILT', ['gpu', 'cooling'])
  const build = await prisma.customBuild.create({ data: { orderNo: `PW-CAT-${s}`, customerNameSnapshot: 'PW', orderId: built.id, status: 'done' } })
  try {
    await loginAs(context, staff.id, staff.role)
    await page.goto('/manage/orders')
    await page.getByPlaceholder(/ค้นหาเลขคำสั่งซื้อ/).fill('PW Category')
    const row = (code: string) => page.getByRole('row', { name: new RegExp(code) })
    const categories = page.getByRole('group', { name: 'หมวดหมู่อุปกรณ์' })
    await expect(row(cart.orderCode)).toContainText('฿1,950')
    await expect(row(cart.orderCode)).toContainText('พัดลม')
    await expect(row(built.orderCode)).toContainText('ชุดระบายความร้อน CPU') // same stored word, different product

    await categories.getByRole('button', { name: /^ซีพียู/ }).click()
    await expect(row(cart.orderCode)).toBeVisible()
    await expect(row(built.orderCode)).toHaveCount(0)

    await page.getByRole('tab', { name: /แอดมินจัดสเปคให้/ }).click() // also clears the category
    await expect(row(built.orderCode)).toBeVisible()
    await expect(row(cart.orderCode)).toHaveCount(0)

    await page.getByRole('tab', { name: /ทั้งหมด/ }).click()
    await page.getByPlaceholder(/ค้นหาเลขคำสั่งซื้อ/).fill('pw gpu')
    await expect(row(built.orderCode)).toBeVisible()
    await expect(row(cart.orderCode)).toHaveCount(0)

    await page.goto(`/manage/orders/${cart.id}/edit`)
    await expect(page.getByText('1,950', { exact: true })).toBeVisible()
  } finally {
    await prisma.customBuild.delete({ where: { id: build.id } })
    await prisma.order.deleteMany({ where: { id: { in: [cart.id, built.id] } } })
    await deleteFixtureAdmin(staff.id)
  }
})
