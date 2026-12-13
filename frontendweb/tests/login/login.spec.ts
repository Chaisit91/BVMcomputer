import { test, expect } from '@playwright/test'
import { signIn } from '../support/app'

test.describe('Login popup', () => {
  test('any credentials sign in (mock mode) and close the popup', async ({ page }) => {
    await page.goto('/')
    await signIn(page)
    await expect(page.getByRole('dialog')).toBeHidden()
  })

  test('the popup stays open on outside click and Escape; only X closes it', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('button', { name: 'เข้าสู่ระบบ' }).first().click()
    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()

    await page.mouse.click(5, 5)
    await expect(dialog).toBeVisible()
    await page.mouse.click(5, 5, { button: 'right' })
    await expect(dialog).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(dialog).toBeVisible()

    await dialog.getByRole('button', { name: 'ปิด' }).click()
    await expect(dialog).toBeHidden()
  })

  test('the popup is about 500px wide and fits a mobile screen', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 })
    await page.goto('/')
    await page.getByRole('button', { name: 'เข้าสู่ระบบ' }).first().click()
    const wide = await page.getByRole('dialog').boundingBox()
    expect(wide?.width).toBeGreaterThan(440)
    expect(wide?.width).toBeLessThanOrEqual(520)

    await page.setViewportSize({ width: 375, height: 667 })
    const narrow = await page.getByRole('dialog').boundingBox()
    expect(narrow?.width).toBeLessThanOrEqual(375)
    expect((narrow?.x ?? 0) + (narrow?.width ?? 0)).toBeLessThanOrEqual(375)
  })
})
