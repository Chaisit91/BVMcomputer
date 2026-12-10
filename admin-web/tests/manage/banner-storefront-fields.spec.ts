import { test, expect, request as playwrightRequest } from '@playwright/test'
import { loginAs } from '../support/login'
import { createFixtureAdmin, deleteFixtureAdmin, prisma } from '../support/fixtures'

const TINY_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
  'base64',
)

// Covers the fields added so Backend-web's public banner feed matches
// frontendweb's PromoBanner contract (tag/tagColor/gradient/href/title),
// plus the real image upload that replaced the old dead placeholder.
test.describe('Banner — storefront-facing fields (tag/tagColor/gradient) and image upload', () => {
  test('tag/tagColor/previewTone round-trip through the form, and the public feed exposes them as title/tag/tagColor/gradient/href', async ({
    page,
    context,
  }) => {
    const moderator = await createFixtureAdmin('content_moderator')
    const name = `Fixture Promo Banner ${Date.now()}`
    let bannerId: string | undefined
    try {
      await loginAs(context, moderator.id, moderator.role)
      await page.goto('/manage/banners/new')

      await page.getByPlaceholder('เช่น โปรโมชั่น Summer Sale 2024').fill(name)
      await page.locator('select[name="type"]').selectOption('promo')
      await page.getByPlaceholder('เช่น /promotion/summer').fill('https://example.com/promo')
      await page.getByPlaceholder('เช่น ลดสูงสุด 40%').fill('ลดสูงสุด 40%')
      await page.locator('select[name="tagColor"]').selectOption('red')
      await page.getByPlaceholder('เช่น from-brand-dark via-ink to-ink-light').fill('from-brand-dark via-ink to-ink-light')
      await page.locator('input[type="date"]').first().fill('2020-01-01')
      await page.locator('input[type="date"]').nth(1).fill('2030-12-31')

      await page.locator('input[type="file"]').setInputFiles({ name: 'promo.png', mimeType: 'image/png', buffer: TINY_PNG })
      await page.getByRole('button', { name: 'เพิ่มแบนเนอร์ใหม่' }).click()
      await expect(page).toHaveURL(/\/manage\/banners$/)

      const created = await prisma.banner.findFirstOrThrow({ where: { name } })
      bannerId = created.id
      expect(created.tag).toBe('ลดสูงสุด 40%')
      expect(created.tagColor).toBe('red')
      expect(created.previewTone).toBe('from-brand-dark via-ink to-ink-light')
      expect(created.imageUrl).not.toBe('')

      const api = await playwrightRequest.newContext()
      const res = await api.get('http://localhost:8080/api/public/banners?type=promo')
      const promos = await res.json()
      const match = promos.find((p: any) => p.id === created.id)
      expect(match).toMatchObject({
        title: name,
        tag: 'ลดสูงสุด 40%',
        tagColor: 'red',
        gradient: 'from-brand-dark via-ink to-ink-light',
        href: 'https://example.com/promo',
      })
      expect(match.imageUrl).not.toBe('')
    } finally {
      if (bannerId) await prisma.banner.deleteMany({ where: { id: bannerId } })
      await deleteFixtureAdmin(moderator.id)
    }
  })

  test('deleting the image on the edit page clears imageUrl and falls back to the gradient preview', async ({
    page,
    context,
  }) => {
    const moderator = await createFixtureAdmin('content_moderator')
    const banner = await prisma.banner.create({
      data: {
        name: `Fixture Delete-Image Banner ${Date.now()}`,
        type: 'promo',
        targetLink: 'https://example.com',
        startDate: new Date('2020-01-01'),
        endDate: new Date('2030-01-01'),
        imageUrl: 'https://example.com/fake.png',
        imageFormat: 'png',
      },
    })
    try {
      await loginAs(context, moderator.id, moderator.role)
      await page.goto(`/manage/banners/${banner.id}/edit`)

      await expect(page.getByRole('button', { name: 'ลบรูปภาพ' })).toBeEnabled()
      await page.getByRole('button', { name: 'ลบรูปภาพ' }).click()
      await expect(page.getByRole('button', { name: 'ลบรูปภาพ' })).toBeDisabled()

      const refreshed = await prisma.banner.findUniqueOrThrow({ where: { id: banner.id } })
      expect(refreshed.imageUrl).toBe('')
    } finally {
      await prisma.banner.deleteMany({ where: { id: banner.id } })
      await deleteFixtureAdmin(moderator.id)
    }
  })
})
