import { test, expect } from '@playwright/test'
import { loginAs } from '../support/login'
import { createFixtureAdmin, deleteFixtureAdmin, prisma } from '../support/fixtures'

test.describe('CPU — brand dropdown and warranty in years', () => {
  test('brand starts blank (no AMD default) and warranty is entered in years, stored as months', async ({ page, context }) => {
    const admin = await createFixtureAdmin('inventory_manager')
    const uniqueName = `PW Fixture Brand CPU ${Date.now()}`
    let created: { id: string } | null = null
    try {
      await loginAs(context, admin.id, admin.role)
      await page.goto('/inventory/cpu/new')

      const brandSelect = page.locator('label', { hasText: 'Brand' }).locator('xpath=following-sibling::div//select')
      await expect(brandSelect).toHaveValue('')

      await page.locator('input[name="name"]').fill(uniqueName)
      await brandSelect.selectOption('AMD')
      await page.locator('input[name="series"]').fill('Test Series')
      await page.locator('input[name="processorNumber"]').fill('Test-9000')
      await page.locator('input[name="socket"]').fill('AM5')
      await page.locator('input[name="cores"]').fill('6')
      await page.locator('input[name="threads"]').fill('12')
      await page.locator('input[name="baseFrequencyGhz"]').fill('3.5')
      await page.locator('input[name="maxTurboFrequencyGhz"]').fill('4.5')
      await page.locator('input[name="l2CacheMb"]').fill('6')
      await page.locator('input[name="l3CacheMb"]').fill('32')
      await page.locator('input[name="tdpWatts"]').fill('65')
      await page.locator('input[name="sellingPrice"]').fill('5000')
      await page.locator('input[name="costPrice"]').fill('4000')
      await page.locator('input[name="stock"]').fill('10')

      const warrantyInput = page.locator('label', { hasText: 'Warranty' }).locator('xpath=following-sibling::div//input')
      await warrantyInput.fill('2')

      await page.getByRole('button', { name: 'บันทึกสินค้า' }).click()
      await expect(page).toHaveURL(/\/inventory\/cpu$/)

      created = await prisma.product.findFirstOrThrow({ where: { name: uniqueName } })
      const cpu = await prisma.cpu.findUniqueOrThrow({ where: { productId: created.id } })
      expect(cpu.warrantyMonths).toBe(24) // 2 years entered -> stored as months
    } finally {
      if (created) await prisma.product.delete({ where: { id: created.id } })
      await deleteFixtureAdmin(admin.id)
    }
  })
})
