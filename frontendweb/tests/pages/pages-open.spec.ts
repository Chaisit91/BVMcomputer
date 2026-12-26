import { readFileSync } from 'node:fs'
import { test, expect } from '@playwright/test'
import { goTo, signIn } from '../support/app'

// Read from App.tsx, so a page added later is covered too. Pages with an id have their own tests.
const paths = [...new Set([...readFileSync('src/App.tsx', 'utf8').matchAll(/path="(\/[^"]*)"/g)].map((match) => match[1]))].filter(
  (path) => !path.includes(':') && path !== '/build/3d',
)

test('every page opens without crashing, signed in', async ({ page }) => {
  test.setTimeout(120_000)
  expect(paths.length).toBeGreaterThan(35)
  const crashes: string[] = []
  let current = '/'
  page.on('pageerror', (error) => crashes.push(`${current} ${error.message}`))
  await page.goto('/')
  await signIn(page)
  for (current of paths) {
    await goTo(page, current)
    await expect(page.locator('main, section, h1').first(), current).toBeVisible()
    await expect(page.getByText(/^กำลังโหลด/), current).toHaveCount(0)
  }
  expect(crashes).toEqual([])
})

test('"ดูทั้งหมด" on the home page leads to pages that really list products', async ({ page }) => {
  for (const path of ['/deals', '/popular', '/new-arrivals']) {
    await page.goto('/')
    await page.locator(`a[href="${path}"]`).first().click()
    await expect(page).toHaveURL(new RegExp(`${path}$`))
    // Sample deals have no category, so their cards are not links: look for the product name instead.
    await expect(page.locator('main h3, section h3').first(), path).toBeVisible()
  }
})

test('articles: open one from the list; an unknown one says so and leads back', async ({ page }) => {
  await page.goto('/articles')
  const first = page.locator('main a[href^="/articles/"], section a[href^="/articles/"]').first()
  const empty = page.getByText('ยังไม่มีบทความในขณะนี้')
  await expect(first.or(empty)).toBeVisible()
  if (await first.isVisible()) {
    await first.click()
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  }
  await page.goto('/articles/no-such-article')
  await expect(page.getByText('ไม่พบบทความที่ต้องการ')).toBeVisible()
  await page.getByRole('link', { name: 'กลับไปหน้าบทความ' }).click()
  await expect(page).toHaveURL(/\/articles$/)
})

test('nothing on the site still carries the old shop name', async ({ page }) => {
  for (const path of ['/', '/help', '/terms', '/privacy-policy', '/services', '/register']) {
    await page.goto(path)
    await expect(page.locator('footer')).toBeVisible()
    await expect(page.getByText(/maxcom/i), path).toHaveCount(0)
  }
})
