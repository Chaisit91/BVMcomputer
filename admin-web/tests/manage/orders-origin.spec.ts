import { test, expect } from '@playwright/test'
import { loginAs } from '../support/login'
import { createFixtureAdmin, deleteFixtureAdmin, prisma } from '../support/fixtures'

test('the orders list says which page a customer bought from, and can filter by it', async ({ page, context }) => {
  const admin = await createFixtureAdmin('super_admin')
  const s = Date.now()
  const base = { customerName: 'PW Origin', customerPhone: '0', shippingAddress: '-', subdistrict: '-', district: '-', province: '-', postalCode: '-', paymentMethod: 'qr' }
  const fromBuild = await prisma.order.create({ data: { orderCode: `PW-OB-${s}`, ...base, placedFrom: 'build' } })
  const fromUpgrade = await prisma.order.create({ data: { orderCode: `PW-OU-${s}`, ...base, placedFrom: 'upgrade' } })
  const unknown = await prisma.order.create({ data: { orderCode: `PW-ON-${s}`, ...base } })
  try {
    await loginAs(context, admin.id, admin.role)
    await page.goto('/manage/orders')
    const row = (code: string) => page.getByRole('row', { name: new RegExp(code) })
    await expect(row(fromBuild.orderCode)).toContainText('สั่งจากหน้าจัดสเปคคอม')
    await expect(row(fromUpgrade.orderCode)).toContainText('สั่งจากหน้าอัปเกรดคอม')
    await expect(row(unknown.orderCode)).not.toContainText('สั่งจากหน้า')

    const filter = page.getByLabel('กรองตามหน้าที่สั่งซื้อ')
    await filter.selectOption('build')
    await expect(row(fromBuild.orderCode)).toBeVisible()
    await expect(row(fromUpgrade.orderCode)).toHaveCount(0)
    await expect(row(unknown.orderCode)).toHaveCount(0)

    await filter.selectOption('unknown')
    await expect(row(unknown.orderCode)).toBeVisible()
    await expect(row(fromBuild.orderCode)).toHaveCount(0)
  } finally {
    await prisma.order.deleteMany({ where: { id: { in: [fromBuild.id, fromUpgrade.id, unknown.id] } } })
    await deleteFixtureAdmin(admin.id)
  }
})
