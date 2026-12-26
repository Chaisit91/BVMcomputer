import { test, expect } from '@playwright/test'

test('without a link the page explains, and shows no form', async ({ page }) => {
  await page.goto('/reset-password')
  await expect(page.getByRole('alert')).toContainText('ลิงก์ไม่ถูกต้อง')
  await expect(page.locator('input[type="password"]')).toHaveCount(0)
})

test('digits-only, short and mismatched passwords are refused; a good one turns its box green', async ({ page }) => {
  await page.goto('/reset-password?token=pw-token')
  const password = page.getByPlaceholder('กรอกรหัสผ่านใหม่', { exact: true })
  const again = page.getByPlaceholder('กรอกรหัสผ่านใหม่อีกครั้ง')
  await password.fill('1234567890')
  await again.fill('different1')
  await again.blur()
  await expect(page.getByText(/ไม่ใช่ตัวเลขล้วน/)).toBeVisible()
  await expect(page.getByText('รหัสผ่านไม่ตรงกัน')).toBeVisible()
  await password.fill('abc1')
  await password.blur()
  await expect(page.getByText(/อย่างน้อย 8 ตัวอักษร/)).toBeVisible()

  await password.fill('goodpass1')
  await again.fill('goodpass1')
  await password.focus()
  await password.blur()
  await expect(page.getByText(/ไม่ใช่ตัวเลขล้วน|อย่างน้อย 8 ตัวอักษร|รหัสผ่านไม่ตรงกัน/)).toHaveCount(0)
  await expect(page.locator('[class*="emerald"]').first()).toBeVisible()
})
