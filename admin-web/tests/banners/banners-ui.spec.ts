import { test, expect } from '@playwright/test'
import { loginAs } from '../support/login'
import { createFixtureAdmin, deleteFixtureAdmin, prisma } from '../support/fixtures'

// Covers today's redesign of "จัดการโฆษณาและแบนเนอร์": grouped sections instead of one flat
// list+type-filter, "popup" hidden from the UI, per-section "+ เพิ่ม..." pre-selecting its type,
// and the endDate-required fix (a blank end date used to 400 silently with nothing shown).

test.describe('จัดการโฆษณาและแบนเนอร์ — grouped sections', () => {
  test('shows the homepage map top to bottom, and never a "Popup" section', async ({ page, context }) => {
    const admin = await createFixtureAdmin('content_moderator')
    try {
      await loginAs(context, admin.id, admin.role)
      await page.goto('/manage/banners')

      // The page is a map of the storefront: one section per place a banner can go.
      await expect(page.getByRole('heading', { name: 'แบนเนอร์ใหญ่บนสุด (Hero)' })).toBeVisible()
      await expect(page.getByRole('heading', { name: 'การ์ดโปรโมชั่นใต้แบนเนอร์ใหญ่' })).toBeVisible()
      await expect(page.getByRole('heading', { name: 'กล่องโปรโมชั่นคู่ ซ้าย-ขวา' })).toBeVisible()
      await expect(page.getByRole('heading', { name: 'แบนเนอร์หัวหน้าหมวดสินค้า' })).toBeVisible()
      // Each spot takes a picture straight away and says what size to design at.
      await expect(page.getByText('ขนาดรูปที่แนะนำ 2400 × 800 px · ไม่เกิน 5MB')).toBeVisible()
      await expect(page.getByRole('button', { name: /เพิ่มสไลด์ที่|วางรูปสไลด์แรก/ })).toBeVisible()
      await expect(page.getByRole('heading', { name: 'Popup โปรโมชั่น' })).toHaveCount(0)
    } finally {
      await deleteFixtureAdmin(admin.id)
    }
  })

  test('the create form opened for a type pre-selects that type', async ({
    page,
    context,
  }) => {
    const admin = await createFixtureAdmin('content_moderator')
    try {
      await loginAs(context, admin.id, admin.role)
      await page.goto('/manage/banners/new?type=category_hero')
      await expect(page.locator('select[name="type"]')).toHaveValue('category_hero')
      // The page-specific dropdown (categorySlug) only shows for this type — confirms the whole
      // conditional block reacted to the pre-selected type, not just the raw <select> value.
      await expect(page.locator('select[name="categorySlug"]')).toBeVisible()
    } finally {
      await deleteFixtureAdmin(admin.id)
    }
  })

  test('submitting without an end date shows an inline error instead of failing silently', async ({ page, context }) => {
    const admin = await createFixtureAdmin('content_moderator')
    let createdId = ''
    try {
      await loginAs(context, admin.id, admin.role)
      await page.goto('/manage/banners/new?type=hero')

      const uniqueName = `ทดสอบไม่มีวันสิ้นสุด ${Date.now()}`
      await page.locator('input[placeholder*="Summer Sale"]').fill(uniqueName)
      await page.locator('#banner-start').fill('01/01/2026 09:30') // startDate only
      await page.getByRole('button', { name: 'เพิ่มแบนเนอร์ใหม่' }).click()

      await expect(page.getByText('กรุณาระบุวันและเวลาสิ้นสุด')).toBeVisible()
      await expect(page).toHaveURL(/\/manage\/banners\/new/) // never navigated away — nothing silently "succeeded"

      await page.locator('#banner-end').fill('01/01/2026 09:00')
      await page.getByRole('button', { name: 'เพิ่มแบนเนอร์ใหม่' }).click()
      await expect(page.getByText('เวลาสิ้นสุดต้องอยู่หลังเวลาเริ่มต้น')).toBeVisible()

      const created = await prisma.banner.findFirst({ where: { name: uniqueName } })
      expect(created).toBeNull() // nothing was created server-side either
      if (created) createdId = created.id
    } finally {
      if (createdId) await prisma.banner.deleteMany({ where: { id: createdId } })
      await deleteFixtureAdmin(admin.id)
    }
  })
})
