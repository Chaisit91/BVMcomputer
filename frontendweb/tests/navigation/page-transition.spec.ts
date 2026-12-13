import { test, expect, type Page } from '@playwright/test'

// In-app navigation without a reload (what a link click does), so the transition runs.
async function goTo(page: Page, path: string) {
  await page.evaluate((to) => {
    window.history.pushState({}, '', to)
    window.dispatchEvent(new PopStateEvent('popstate'))
  }, path)
}

test.describe('Global page transition', () => {
  test('after a route change exactly one live page remains, fully visible, and the old one is removed', async ({ page }) => {
    await page.goto('/')
    await goTo(page, '/category/cpu')
    await expect(page).toHaveURL(/\/category\/cpu$/)
    await expect(page.locator('main [data-live-page]')).toHaveCount(1)
    await expect(page.locator('main [data-live-page]')).toHaveCSS('opacity', '1')
  })

  test('rapid navigation always ends on the last route', async ({ page }) => {
    await page.goto('/')
    for (const path of ['/category/cpu', '/category/gpu', '/category/ram', '/help', '/category/psu']) {
      await goTo(page, path)
      await page.waitForTimeout(40)
    }
    await expect(page).toHaveURL(/\/category\/psu$/)
    await expect(page.locator('main [data-live-page]')).toHaveCount(1)
    await expect(page.locator('main [data-live-page]')).toHaveCSS('opacity', '1')
  })

  test('browser Back and Forward land on the right pages', async ({ page }) => {
    await page.goto('/')
    await goTo(page, '/category/cpu')
    await goTo(page, '/category/gpu')
    await page.goBack()
    await expect(page).toHaveURL(/\/category\/cpu$/)
    await page.goForward()
    await expect(page).toHaveURL(/\/category\/gpu$/)
    await expect(page.locator('main [data-live-page]')).toHaveCount(1)
  })

  test('the footer stays visible on a settled page', async ({ page }) => {
    await page.goto('/help')
    await expect(page.locator('footer')).toBeVisible()
  })

  test('reduced motion swaps the page instantly', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/')
    await goTo(page, '/help')
    await expect(page).toHaveURL(/\/help$/)
    await expect(page.locator('main [data-live-page]')).toHaveCount(1)
  })
})
