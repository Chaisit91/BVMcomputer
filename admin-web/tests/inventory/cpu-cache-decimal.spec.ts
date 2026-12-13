import { test, expect } from '@playwright/test'
import { loginAs } from '../support/login'
import { createFixtureAdmin, deleteFixtureAdmin, prisma } from '../support/fixtures'

test.describe('CPU L2/L3 cache — decimal input', () => {
  test('editing a CPU accepts a decimal cache size, not just whole numbers', async ({ page, context }) => {
    const admin = await createFixtureAdmin('inventory_manager')
    const product = await prisma.product.create({
      data: {
        category: 'cpu',
        sku: `PW-CACHE-${Date.now()}`,
        name: `PW Fixture Cache CPU ${Date.now()}`,
        brand: 'AMD',
        sellingPrice: 1000,
        status: 'active',
        cpu: {
          create: {
            series: 'x', processorLine: 'x', socket: 'AM5', processorNumber: 'x', cores: 1, threads: 1,
            baseFrequencyGhz: 1, maxTurboFrequencyGhz: 1, l2CacheMb: 1, l3CacheMb: 1, graphics: 'x',
            tdpWatts: 1, maxTdpWatts: 1, warrantyMonths: 12,
          },
        },
      },
    })
    try {
      await loginAs(context, admin.id, admin.role)
      await page.goto(`/inventory/cpu/${product.id}/edit`)

      const l2Input = page.locator('label', { hasText: 'L2 Cache' }).locator('xpath=following-sibling::div//input')
      await l2Input.fill('16.5')
      await page.getByRole('button', { name: /บันทึก/ }).click()
      await expect(page).toHaveURL(/\/inventory\/cpu$/)

      const updated = await prisma.cpu.findUniqueOrThrow({ where: { productId: product.id } })
      expect(Number(updated.l2CacheMb)).toBe(16.5)
    } finally {
      await prisma.product.delete({ where: { id: product.id } })
      await deleteFixtureAdmin(admin.id)
    }
  })
})
