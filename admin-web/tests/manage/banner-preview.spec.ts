import { test, expect } from '@playwright/test'
import { loginAs } from '../support/login'
import { createFixtureAdmin, deleteFixtureAdmin } from '../support/fixtures'

test('the live preview draws each banner at the storefront\'s real size, on a computer and on a phone', async ({ page, context }) => {
  const admin = await createFixtureAdmin('content_moderator')
  try {
    await loginAs(context, admin.id, admin.role)
    await page.goto('/manage/banners/new?type=hero')
    const stage = page.getByTestId('banner-stage')
    const banner = stage.locator('> div').nth(1)
    const height = () => banner.evaluate((el) => (el as HTMLElement).offsetHeight)
    expect(await height()).toBe(456)
    await page.getByRole('button', { name: 'มือถือ' }).click()
    await expect.poll(height).toBe(396)

    await page.getByRole('button', { name: 'คอมพิวเตอร์' }).click()
    const type = page.locator('select[name="type"]')
    for (const [value, px] of [['promo', 241], ['mini_promo_left', 365], ['wide_banner', 210]] as const) {
      await type.selectOption(value)
      await expect.poll(height).toBe(px)
    }
    await page.locator('input[name="type"], select[name="type"]').first().selectOption('mini_promo_left')
    await page.locator('input[name="name"]').fill('โปรลดแรง')
    await expect(stage.getByText('โปรลดแรง')).toBeVisible()
  } finally {
    await deleteFixtureAdmin(admin.id)
  }
})
