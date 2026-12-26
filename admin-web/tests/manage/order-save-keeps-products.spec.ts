import { test, expect } from '@playwright/test'
import { loginAs } from '../support/login'
import { createFixtureAdmin, deleteFixtureAdmin, prisma } from '../support/fixtures'

test('saving an order from the form keeps its products and stock, and a note reaches the history', async ({ page, context }) => {
  test.setTimeout(60_000)
  const staff = await createFixtureAdmin('sales_staff')
  const s = Date.now()
  const product = await prisma.product.create({ data: { sku: `PW-SAVE-${s}`, name: 'PW Save', category: 'case', sellingPrice: 100, stock: 4, status: 'inactive' } })
  const order = await prisma.order.create({
    data: {
      orderCode: `PW-SAVE-${s}`, customerName: 'PW', customerPhone: '0', shippingAddress: 'a', subdistrict: 'b', district: 'c', province: 'd', postalCode: '1', paymentMethod: 'cod', tracksStock: true,
      items: { create: [{ productId: product.id, name: 'PW Save', category: 'case', quantity: 1, unitPrice: 100 }] },
    },
  })
  const stock = async () => (await prisma.product.findUniqueOrThrow({ where: { id: product.id } })).stock
  try {
    await loginAs(context, staff.id, staff.role)
    await page.goto(`/manage/orders/${order.id}/edit`)
    await page.getByLabel('ข้อความอัปเดต').fill('โทรนัดก่อนส่ง')
    await page.getByRole('button', { name: 'แจ้งลูกค้า' }).click()
    await expect(page.getByText('โทรนัดก่อนส่ง')).toBeVisible()

    // unpaid cash on delivery can still be shipped
    await page.locator('select[name="orderStatus"]').selectOption('shipping')
    await page.getByRole('button', { name: 'บันทึกการเปลี่ยนแปลง' }).click()
    await expect(page).toHaveURL(/\/manage\/orders$/)

    const saved = await prisma.order.findUniqueOrThrow({ where: { id: order.id }, include: { items: true, trackingUpdates: { orderBy: { at: 'asc' } } } })
    expect(saved.status).toBe('shipping')
    expect(saved.items[0].productId).toBe(product.id)
    expect(await stock()).toBe(4)
    expect(saved.trackingUpdates.map((u) => u.description)).toEqual(['โทรนัดก่อนส่ง', 'บริษัทขนส่งรับพัสดุแล้ว'])
  } finally {
    await prisma.order.delete({ where: { id: order.id } })
    await prisma.product.delete({ where: { id: product.id } })
    await deleteFixtureAdmin(staff.id)
  }
})
