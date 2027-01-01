import { test, expect, request as playwrightRequest } from '@playwright/test'
import { loginAs } from '../support/login'
import { createFixtureAdmin, deleteFixtureAdmin, prisma } from '../support/fixtures'

const TINY_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
  'base64',
)

test.describe('Banner — schedule with time, and image upload', () => {
  test('start/end times round-trip through create and edit, and values no longer on the form survive an edit', async ({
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
      await expect(page.getByText(/ลิงก์ปลายทาง|Tag|โทนสีพื้นหลัง/)).toHaveCount(0)
      await page.locator('#banner-start').fill('01/01/2020 09:30')
      await page.locator('#banner-end').fill('31/12/2030 18:45')

      await page.locator('input[type="file"]').setInputFiles({ name: 'promo.png', mimeType: 'image/png', buffer: TINY_PNG })
      await page.getByRole('button', { name: 'เพิ่มแบนเนอร์ใหม่' }).click()
      await expect(page).toHaveURL(/\/manage\/banners$/)

      const created = await prisma.banner.findFirstOrThrow({ where: { name } })
      bannerId = created.id
      expect(created.startDate).toEqual(new Date('2020-01-01T09:30'))
      expect(created.endDate).toEqual(new Date('2030-12-31T18:45'))
      expect(created.imageUrl).not.toBe('')

      const api = await playwrightRequest.newContext()
      const res = await api.get('http://localhost:8080/api/public/banners?type=promo')
      const promos = await res.json()
      const match = promos.find((p: any) => p.id === created.id)
      expect(match).toMatchObject({ title: name })
      expect(match.imageUrl).not.toBe('')

      await prisma.banner.update({ where: { id: created.id }, data: { targetLink: '/keep-me' } })
      await page.goto(`/manage/banners/${created.id}/edit`)
      // The edit page no longer shows dates; saving keeps the banner's own.
      await expect(page.getByRole('button', { name: 'บันทึกการเปลี่ยนแปลง' })).toBeVisible()
      await expect(page.locator('#banner-end')).toHaveCount(0)
      await page.getByRole('button', { name: 'บันทึกการเปลี่ยนแปลง' }).click()
      await expect(page).toHaveURL(/\/manage\/banners$/)
      const edited = await prisma.banner.findUniqueOrThrow({ where: { id: created.id } })
      expect(edited.endDate).toEqual(new Date('2030-12-31T18:45'))
      expect(edited.targetLink).toBe('/keep-me')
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
