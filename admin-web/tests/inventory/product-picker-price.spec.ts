import { test, expect } from '@playwright/test'
import { loginAs } from '../support/login'
import { createFixtureAdmin, deleteFixtureAdmin, prisma } from '../support/fixtures'

test('picking a product fills in its shop price, promo price first, on builds and upgrades', async ({ page, context }) => {
  test.setTimeout(60_000)
  const admin = await createFixtureAdmin('inventory_manager')
  const s = Date.now()
  const make = (n: string, promoPrice: number | null) =>
    prisma.product.create({ data: { category: 'motherboard', sku: `PW-PRICE-${n}-${s}`, name: `PW Price ${n}`, sellingPrice: 5000, promoPrice, stock: 1, status: 'inactive' } })
  const [plain, promo] = [await make('A', null), await make('B', 4200)]
  const build = await prisma.customBuild.create({ data: { orderNo: `PW-PRICE-${s}`, customerNameSnapshot: 'PW Price' } })
  const upgrade = await prisma.computerUpgrade.create({ data: { customerNameSnapshot: 'PW Price', items: { create: [{ slot: 'motherboard', oldItemDescription: 'old' }] } } })
  try {
    await loginAs(context, admin.id, admin.role)
    await page.goto(`/inventory/custom-build/${build.id}/edit`)
    const picker = page.locator('select', { has: page.locator(`option[value="${plain.id}"]`) })
    const price = page.locator('input[name="prices.motherboard"]')
    const create = page.getByRole('button', { name: 'สร้างคำสั่งซื้อให้ลูกค้า' })
    await expect(create).toBeDisabled()
    await picker.selectOption(plain.id)
    await expect(price).toHaveValue('5000')
    await picker.selectOption(promo.id)
    await expect(price).toHaveValue('4200')
    await expect(create).toBeEnabled()
    await price.fill('4000') // staff may still give a discount
    await expect(page.getByText('฿4,000', { exact: true })).toBeVisible()
    await picker.selectOption('')
    await expect(price).toHaveValue('0')

    await page.goto(`/inventory/computer-upgrade/${upgrade.id}/edit`)
    await page.locator('select', { has: page.locator(`option[value="${promo.id}"]`) }).selectOption(promo.id)
    await expect(page.locator('input[name="items.2.newProductPrice"]')).toHaveValue('4200')
  } finally {
    await prisma.customBuild.delete({ where: { id: build.id } })
    await prisma.computerUpgrade.delete({ where: { id: upgrade.id } })
    await prisma.product.deleteMany({ where: { id: { in: [plain.id, promo.id] } } })
    await deleteFixtureAdmin(admin.id)
  }
})
