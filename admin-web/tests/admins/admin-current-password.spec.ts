import { test, expect } from '@playwright/test'
import { loginAs } from '../support/login'
import { createFixtureAdmin, deleteFixtureAdmin } from '../support/fixtures'

test('editing your own account asks for the current password before changing it', async ({ page, context }) => {
  const admin = await createFixtureAdmin('super_admin')
  try {
    await loginAs(context, admin.id, admin.role)
    await page.goto(`/admins/${admin.id}/edit`)
    await expect(page.getByLabel('รหัสผ่านปัจจุบัน')).toBeVisible({ timeout: 20_000 })
    await page.locator('input[name="phone"]').fill(`09${String(Date.now()).slice(-8)}`) // the fixtures' shared number counts as taken
    await page.locator('input[name="personalEmail"]').fill(`pw-${Date.now()}@test.local`)
    await page.getByRole('button', { name: 'บันทึกการเปลี่ยนแปลง' }).click()
    await expect(page.getByText('กรุณากรอกรหัสผ่านปัจจุบันให้ถูกต้อง')).toBeVisible()
  } finally {
    await deleteFixtureAdmin(admin.id)
  }
})
