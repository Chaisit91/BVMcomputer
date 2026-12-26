import { test, expect } from '@playwright/test'
import { loginAs } from '../support/login'
import { createFixtureAdmin, createFixtureCustomer, deleteFixtureAdmin, deleteFixtureCustomer, prisma } from '../support/fixtures'

test('an upgrade quote can be converted to an order from its edit page, taking stock once', async ({ page, context }) => {
  const admin = await createFixtureAdmin('inventory_manager')
  const customer = await createFixtureCustomer()
  const suffix = Date.now()
  const product = await prisma.product.create({ data: { category: 'ram', sku: `PW-UPG-${suffix}`, name: `PW Upgrade RAM ${suffix}`, sellingPrice: 1000, stock: 3, status: 'inactive' } })
  const upgrade = await prisma.computerUpgrade.create({
    data: { customerId: customer.id, customerNameSnapshot: customer.fullName, items: { create: [{ slot: 'ram', oldItemDescription: 'DDR4 8GB', newProductId: product.id, newProductPrice: 1200 }] } },
  })
  let orderId: string | null = null
  try {
    await loginAs(context, admin.id, admin.role)
    await page.goto(`/inventory/computer-upgrade/${upgrade.id}/edit`)
    await page.getByRole('button', { name: 'สร้างคำสั่งซื้อให้ลูกค้า' }).click()
    await page.getByRole('button', { name: 'ยืนยันสร้างคำสั่งซื้อ' }).click()
    await expect(page.getByText('สร้างคำสั่งซื้อสำเร็จ')).toBeVisible({ timeout: 20_000 })
    await page.getByRole('button', { name: 'ปิด', exact: true }).click()
    await expect(page.getByText(/^สร้างคำสั่งซื้อแล้ว ลูกค้าเห็น/)).toBeVisible()
    orderId = (await prisma.computerUpgrade.findUniqueOrThrow({ where: { id: upgrade.id } })).orderId
    expect(orderId).toBeTruthy()
    expect((await prisma.product.findUniqueOrThrow({ where: { id: product.id } })).stock).toBe(2)
  } finally {
    await prisma.computerUpgrade.deleteMany({ where: { id: upgrade.id } })
    if (orderId) await prisma.order.deleteMany({ where: { id: orderId } })
    await prisma.product.delete({ where: { id: product.id } })
    await deleteFixtureCustomer(customer.id)
    await deleteFixtureAdmin(admin.id)
  }
})
