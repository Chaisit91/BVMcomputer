import { test, expect } from '@playwright/test'

test.describe('Forgot password page', () => {
  test('is reachable from the login popup and by URL', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('button', { name: 'เข้าสู่ระบบ' }).first().click()
    await page.getByRole('dialog').getByRole('link', { name: /ลืมรหัสผ่าน/ }).click()
    await expect(page).toHaveURL(/\/forgot-password$/)
    await expect(page.getByRole('dialog')).toBeHidden()

    await page.goto('/forgot-password')
    await expect(page.getByText('กรอกอีเมลเพื่อรีเซ็ตรหัสผ่าน')).toBeVisible()
  })

  test('a malformed email is rejected before anything is sent', async ({ page }) => {
    await page.goto('/forgot-password')
    await page.getByPlaceholder('example@email.com').fill('not-an-email')
    await page.getByRole('button', { name: 'รีเซ็ตรหัสผ่าน' }).click()
    await expect(page.getByRole('alert')).toBeVisible()
  })

  test('the reply never reveals whether the email has an account', async ({ page }) => {
    await page.goto('/forgot-password')
    await page.getByPlaceholder('example@email.com').fill('someone@example.com')
    await page.getByRole('button', { name: 'รีเซ็ตรหัสผ่าน' }).click()
    await expect(page.getByRole('status')).toContainText('หากอีเมลนี้มีอยู่ในระบบ')
  })
})
