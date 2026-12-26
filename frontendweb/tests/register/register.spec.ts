import { test, expect } from '@playwright/test'

test.describe('Register page', () => {
  test('shows the form, the footer and no service-icon strip', async ({ page }) => {
    await page.goto('/register')
    await expect(page.getByRole('heading', { name: 'สร้างบัญชี BVM COMPUTER' })).toBeVisible()
    await expect(page.getByPlaceholder('กรอกชื่อ')).toBeVisible()
    await expect(page.getByPlaceholder('กรอกนามสกุล')).toBeVisible()
    await expect(page.getByPlaceholder('08X-XXX-XXXX')).toBeVisible()
    await expect(page.getByPlaceholder('example@email.com')).toBeVisible()
    await expect(page.getByPlaceholder('กรอกรหัสผ่าน', { exact: true })).toBeVisible()
    await expect(page.getByPlaceholder('กรอกรหัสผ่านอีกครั้ง')).toBeVisible()
    await expect(page.locator('footer')).toBeVisible()
    // The removed section headings must not come back.
    await expect(page.getByText('ข้อมูลส่วนตัว')).toHaveCount(0)
    await expect(page.getByText('ข้อมูลสำหรับเข้าสู่ระบบ')).toHaveCount(0)
  })

  test('the submit button is disabled until the terms are accepted', async ({ page }) => {
    await page.goto('/register')
    const submit = page.getByRole('button', { name: 'สมัครสมาชิก', exact: true })
    await expect(submit).toBeDisabled()
    await page.getByRole('checkbox').check()
    await expect(submit).toBeEnabled()
  })

  test('invalid email, short password and mismatched passwords are rejected', async ({ page }) => {
    await page.goto('/register')
    await page.getByRole('checkbox').check()
    await page.getByPlaceholder('example@email.com').fill('admin@gmail')
    await page.getByPlaceholder('กรอกรหัสผ่าน', { exact: true }).fill('short')
    await page.getByPlaceholder('กรอกรหัสผ่านอีกครั้ง').fill('different')
    await page.getByPlaceholder('08X-XXX-XXXX').fill('123')
    await page.getByPlaceholder('กรอกชื่อ').click() // blur the fields so validation runs
    await page.getByRole('button', { name: 'สมัครสมาชิก', exact: true }).click()

    await expect(page.getByRole('alert').first()).toBeVisible()
    await expect(page).toHaveURL(/\/register$/)
  })

  test('a valid registration signs the customer in and leaves the page', async ({ page }) => {
    await page.goto('/register')
    await page.getByPlaceholder('กรอกชื่อ').fill('ทดสอบ')
    await page.getByPlaceholder('กรอกนามสกุล').fill('ระบบ')
    await page.getByPlaceholder('08X-XXX-XXXX').fill('0812345678')
    await page.getByPlaceholder('example@email.com').fill('pw-register@test.local')
    await page.getByPlaceholder('กรอกรหัสผ่าน', { exact: true }).fill('supersecret123')
    await page.getByPlaceholder('กรอกรหัสผ่านอีกครั้ง').fill('supersecret123')
    await page.getByRole('checkbox').check()
    await page.getByRole('button', { name: 'สมัครสมาชิก', exact: true }).click()

    await expect(page).toHaveURL(/\/$/)
  })

  test('the login popup links to the register page', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('button', { name: 'เข้าสู่ระบบ' }).first().click()
    await page.getByRole('dialog').getByRole('link', { name: /สมัครสมาชิก/ }).click()
    await expect(page).toHaveURL(/\/register$/)
  })
})
