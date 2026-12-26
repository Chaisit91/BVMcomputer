import { test, expect } from '@playwright/test'
import { loginAs } from '../support/login'
import { createFixtureAdmin, deleteFixtureAdmin, prisma } from '../support/fixtures'

test('ตารางซิงค์ลม: ชื่อสินค้าแสดงครบทุกตัวอักษร (ขึ้นบรรทัดใหม่ ไม่ล้น ไม่ถูกตัด) และตัวเลขชิดขวา', async ({ page, context }) => {
  const admin = await createFixtureAdmin('inventory_manager')
  const s = Date.now()
  const longName = `PW AIR COOLER ${'ชื่อยาวมากๆ ABCDEFGHIJKLMNOPQRSTUVWXYZ '.repeat(6)}${s}`
  const product = await prisma.product.create({ data: { sku: `PW-AC-${s}`, name: longName, category: 'air_cooler', sellingPrice: 1234, stock: 7, status: 'active' } })
  const socket = await prisma.specField.findFirst({ where: { category: 'air_cooler', key: 'cpuSocket' } })
  if (socket) await prisma.productSpecValue.create({ data: { productId: product.id, fieldId: socket.id, value: 'AM5\nLGA1700\nAM4' } })
  try {
    await loginAs(context, admin.id, admin.role)
    await page.goto('/inventory/air-cooler')
    const row = page.getByRole('row', { name: new RegExp(`PW-AC-${s}`) })
    const name = row.locator('a', { hasText: 'PW AIR COOLER' })
    await expect(name).toBeVisible({ timeout: 20_000 })
    await expect(name).toHaveText(longName) // the whole name, not a clipped copy
    // Nothing is hidden: the text box is as tall as its content (give or take the font's accents, far less than a line), and the cell stays inside the table.
    const fits = await name.evaluate((el) => {
      const cell = el.closest('td')!.getBoundingClientRect()
      const table = el.closest('table')!.getBoundingClientRect()
      return el.scrollHeight <= el.clientHeight + 4 && cell.right <= table.right + 1
    })
    expect(fits).toBe(true)
    if (socket) await expect(row.locator('td').nth(2)).toContainText('AM5, LGA1700, AM4')
    await expect(row.locator('td').filter({ hasText: '1,234' })).toHaveClass(/text-right/)
  } finally {
    await prisma.product.deleteMany({ where: { id: product.id } })
    await deleteFixtureAdmin(admin.id)
  }
})
