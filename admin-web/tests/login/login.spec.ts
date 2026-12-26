import { test, expect } from '@playwright/test'
import { createFixtureAdminWithPassword, deleteFixtureAdmin } from '../support/fixtures'

// The one flow every other test in this suite deliberately bypasses (via
// loginAs's signed-cookie injection) — this is the only place the real
// LoginPage form and /api/auth/login are driven end to end.

test.describe('Login page', () => {
  test('correct credentials log the admin in and land on the dashboard', async ({ page }) => {
    const admin = await createFixtureAdminWithPassword('sales_staff', 'fixturepass123')
    try {
      await page.goto('/login')
      await page.getByPlaceholder('กรอกอีเมลหรือชื่อผู้ใช้').fill(admin.email)
      await page.getByPlaceholder('กรอกรหัสผ่าน').fill('fixturepass123')
      await page.getByRole('button', { name: 'เข้าสู่ระบบ' }).click()

      await expect(page).toHaveURL(/\/dashboard$/)
    } finally {
      await deleteFixtureAdmin(admin.id)
    }
  })

  test('wrong password shows a generic error and does not log in', async ({ page }) => {
    const admin = await createFixtureAdminWithPassword('sales_staff', 'fixturepass123')
    try {
      await page.goto('/login')
      await page.getByPlaceholder('กรอกอีเมลหรือชื่อผู้ใช้').fill(admin.email)
      await page.getByPlaceholder('กรอกรหัสผ่าน').fill('totallyWrongPassword')
      await page.getByRole('button', { name: 'เข้าสู่ระบบ' }).click()

      await expect(page.getByRole('alert')).toHaveText('เข้าสู่ระบบไม่สำเร็จ กรุณาตรวจสอบข้อมูลอีกครั้ง')
      await expect(page).toHaveURL(/\/login$/)
    } finally {
      await deleteFixtureAdmin(admin.id)
    }
  })

  test('visiting a protected page while logged out redirects to /login', async ({ page }) => {
    await page.goto('/dashboard')
    await expect(page).toHaveURL(/\/login$/)
  })
})

test.describe('Remember me', () => {
  for (const remember of [true, false]) {
    test(remember ? 'ticked: closing the browser keeps the admin signed in, wherever they open the site' : 'not ticked: closing the browser signs the admin out', async ({ browser }) => {
      const admin = await createFixtureAdminWithPassword('sales_staff', 'fixturepass123')
      const first = await browser.newContext({ baseURL: 'http://localhost:5173' })
      try {
        const page = await first.newPage()
        await page.goto('/login')
        await page.getByPlaceholder('กรอกอีเมลหรือชื่อผู้ใช้').fill(admin.email)
        await page.getByPlaceholder('กรอกรหัสผ่าน').fill('fixturepass123')
        if (remember) await page.getByText('จดจำการเข้าสู่ระบบ').click()
        await page.getByRole('button', { name: 'เข้าสู่ระบบ' }).click()
        await expect(page).toHaveURL(/\/dashboard$/)

        // A closed browser drops cookies that have no expiry date.
        const kept = (await first.cookies()).filter((cookie) => cookie.expires !== -1)
        const again = await browser.newContext({ baseURL: 'http://localhost:5173' })
        await again.addCookies(kept)
        const later = await again.newPage()
        for (const path of ['/', '/login']) {
          await later.goto(path)
          await expect(later).toHaveURL(remember ? /\/dashboard$/ : /\/login$/)
        }
        if (!remember) await expect(later.getByRole('button', { name: 'เข้าสู่ระบบ' })).toBeVisible()
        await again.close()
      } finally {
        await first.close()
        await deleteFixtureAdmin(admin.id)
      }
    })
  }
})
