import { test, expect } from '@playwright/test'

test('article text keeps the editor boxes but no styling that could cover the page', async ({ page }) => {
  await page.goto('/')
  const html = await page.evaluate(async () => {
    const { safeHtml } = await import(/* @vite-ignore */ '/src/utils/safeHtml.ts' as string)
    return safeHtml('<div class="tip fixed inset-0" style="position:fixed"><a href="https://example.com" class="z-50">x</a></div>') as string
  })
  expect(html).toBe('<div class="tip"><a href="https://example.com" class="">x</a></div>')
})

test('a hidden banner slide is inert, so focus cannot stay on it', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('a[aria-hidden="true"]')).toHaveCount(0)
})

test('hiding the sticky header while it has focus moves the focus and logs no warning', async ({ page }) => {
  const warnings: string[] = []
  page.on('console', (message) => { if (message.text().includes('Blocked aria-hidden')) warnings.push(message.text()) })
  await page.goto('/')
  await page.mouse.wheel(0, 1500)
  const sticky = page.locator('div.fixed.top-0').filter({ has: page.getByRole('searchbox', { includeHidden: true }) })
  await expect(sticky).not.toHaveAttribute('inert')
  await sticky.getByRole('searchbox').focus()
  await page.evaluate(() => window.scrollTo(0, 0))
  await expect(sticky).toHaveAttribute('inert')
  await expect.poll(() => page.evaluate(() => document.activeElement?.tagName)).toBe('BODY')
  expect(warnings).toEqual([])
})

test('the verification link page says when the email is verified, or the link is missing', async ({ page }) => {
  await page.goto('/verify-email?token=abc')
  await expect(page.getByRole('status').filter({ hasText: 'ยืนยันอีเมลสำเร็จ' })).toBeVisible()
  await page.goto('/verify-email')
  await expect(page.getByRole('alert')).toContainText('ลิงก์ไม่ถูกต้อง')
})
