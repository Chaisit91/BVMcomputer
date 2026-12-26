import { test, expect } from '@playwright/test'
import { loginAs } from '../support/login'
import { createFixtureAdmin, deleteFixtureAdmin, prisma } from '../support/fixtures'

// Valid 1x1 PNG served as a data URL, so no network is needed.
const PIXEL = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='

test('คอมเซ็ต: การ์ดในรายการแสดงรูปหลักแบบเต็มภาพ และกดรูปในหน้าแก้ไขเพื่อดูภาพใหญ่ได้', async ({ page, context }) => {
  const admin = await createFixtureAdmin('inventory_manager')
  const s = Date.now()
  const product = await prisma.product.create({
    data: {
      sku: `PW-PS-${s}`, name: `PW Set ${s}`, category: 'promo_set', sellingPrice: 10000, stock: 3, status: 'active',
      promoSet: { create: { code: `PW-PS-${s}`, specSummary: 'x' } },
      images: { create: [{ url: PIXEL, altText: 'รูปรอง', sortOrder: 2 }, { url: PIXEL, altText: 'รูปหลัก', sortOrder: 1, isPrimary: true }] },
    },
  })
  try {
    await loginAs(context, admin.id, admin.role)
    await page.goto('/inventory/promo-sets')
    const card = page.locator('.overflow-hidden.card', { hasText: `PW Set ${s}` })
    const cover = card.locator('img')
    await expect(cover).toHaveAttribute('alt', 'รูปหลัก') // main picture first
    await expect(cover).toHaveClass(/object-contain/) // whole picture, never cropped

    await page.goto(`/inventory/promo-sets/${product.id}/edit`)
    await page.getByRole('button', { name: 'ดูรูปขยาย: รูปหลัก' }).click()
    const viewer = page.getByRole('dialog', { name: 'รูปหลัก' })
    await expect(viewer.locator('img')).toHaveClass(/object-contain/)
    await page.keyboard.press('Escape')
    await expect(viewer).toHaveCount(0)
  } finally {
    await prisma.product.deleteMany({ where: { id: product.id } })
    await deleteFixtureAdmin(admin.id)
  }
})
