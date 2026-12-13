import { test, expect, type Page } from '@playwright/test'

// The category menu trigger lives in the sticky header, which appears once the page is scrolled.
async function openSticky(page: Page) {
  await page.goto('/')
  await page.evaluate(() => window.scrollTo(0, 900))
  const trigger = page.locator('div.fixed').getByRole('button', { name: 'หมวดหมู่สินค้า' })
  await expect(trigger).toBeVisible()
  return trigger
}

test.describe('Category menu dropdown', () => {
  test('opens a menu with category links and closes on Escape', async ({ page }) => {
    const trigger = await openSticky(page)
    await trigger.click()
    const menu = page.getByRole('menu')
    await expect(menu).toBeVisible()
    await expect(menu.getByRole('menuitem').first()).toBeVisible()

    await page.keyboard.press('Escape')
    await expect(menu).toBeHidden()
  })

  test('choosing a category navigates to it and closes the menu', async ({ page }) => {
    const trigger = await openSticky(page)
    await trigger.click()
    await page.getByRole('menu').getByRole('menuitem').first().click()
    await expect(page).toHaveURL(/\/(category\/|build$)/)
    await expect(page.getByRole('menu')).toBeHidden()
  })

  test('rapid open/close ends in a consistent state', async ({ page }) => {
    const trigger = await openSticky(page)
    for (let i = 0; i < 6; i++) await trigger.click({ delay: 0 })
    // 6 toggles (even) → closed again, and nothing is left half-animated.
    await expect(page.getByRole('menu')).toBeHidden()
    await trigger.click()
    await expect(page.getByRole('menu')).toBeVisible()
  })

  test('opening the menu does not move the header or the page content', async ({ page }) => {
    const trigger = await openSticky(page)
    const before = await page.locator('main').boundingBox()
    await trigger.click()
    await expect(page.getByRole('menu')).toBeVisible()
    const after = await page.locator('main').boundingBox()
    expect(after?.y).toBe(before?.y)
  })
})
