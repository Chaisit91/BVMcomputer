import { test, expect, type Page } from '@playwright/test'
import { PRODUCT_URL, goTo, signIn } from '../support/app'

// Browsing is open to everyone; buying needs an account. Every way of putting something in the cart or
// heading to checkout must open the login dialog for a signed-out visitor and change nothing.

const badge = (page: Page, n: number) => page.getByRole('button', { name: `ตะกร้าสินค้า ${n} ชิ้น` }).first()
const loginDialog = (page: Page) => page.getByRole('dialog').filter({ has: page.locator('input[type="password"]') })

async function closeLogin(page: Page) {
  await loginDialog(page).getByRole('button', { name: 'ปิด', exact: true }).click() // it only closes with its ✕
  await expect(loginDialog(page)).toBeHidden()
}

test.describe('Buying requires signing in', () => {
  test('signed out: the product page, category and search pages can still be browsed', async ({ page }) => {
    await page.goto(PRODUCT_URL)
    await expect(page.getByRole('button', { name: 'ซื้อเลย' })).toBeVisible()
    await page.goto('/category/case')
    await expect(page.getByRole('link', { name: /CORSAIR 4000D Airflow/ }).first()).toBeVisible()
    await page.goto('/search?q=corsair')
    await expect(page.getByText(/พบ \d+ รายการ/)).toBeVisible()
    await expect(loginDialog(page)).toHaveCount(0) // nothing asks for a login just to look
  })

  test('signed out: "เพิ่มลงตะกร้า" opens the login dialog and adds nothing', async ({ page }) => {
    await page.goto(PRODUCT_URL)
    await page.getByRole('button', { name: 'เพิ่มลงตะกร้า' }).click()
    await expect(loginDialog(page)).toBeVisible()
    await expect(page.getByText(/ลงตะกร้าแล้ว/)).toHaveCount(0) // no "added" toast
    await closeLogin(page)
    await expect(badge(page, 0)).toBeVisible()
  })

  test('signed out: "ซื้อเลย" opens the login dialog and stays on the product page', async ({ page }) => {
    await page.goto(PRODUCT_URL)
    await page.getByRole('button', { name: 'ซื้อเลย' }).click()
    await expect(loginDialog(page)).toBeVisible()
    await expect(page).toHaveURL(new RegExp(`${PRODUCT_URL}$`))
  })

  test('signed out: the cart button on a category card adds nothing', async ({ page }) => {
    await page.goto('/category/case')
    await page.getByRole('button', { name: /เพิ่ม CORSAIR 4000D Airflow ลงตะกร้า/ }).first().click()
    await expect(loginDialog(page)).toBeVisible()
    await closeLogin(page)
    await expect(badge(page, 0)).toBeVisible()
  })

  test('signed out: confirming a PC build opens the login dialog — no loading, nothing added, no cart page', async ({ page }) => {
    await page.goto('/build')
    await page.getByRole('button', { name: /^เพิ่ม .* ลงในจัดสเปค$/ }).first().click() // picking parts is fine
    await page.getByRole('button', { name: 'สร้างชุดสเปคคอม' }).click()
    await page.getByRole('button', { name: 'ยืนยันการสั่งซื้อ' }).click()
    await expect(loginDialog(page)).toBeVisible()
    await expect(page.getByRole('status').filter({ hasText: 'กำลังโหลดสเปค...' })).toHaveCount(0)
    await page.waitForTimeout(2000) // longer than the loading would ever take
    await expect(page).toHaveURL(/\/build$/)
    await closeLogin(page)
    await expect(badge(page, 0)).toBeVisible()
    await expect(page.locator('aside').first().locator('[title="ลบสินค้า"]')).toHaveCount(1) // the pick is kept
  })

  test('signed out: opening /checkout directly shows no checkout, only the sign-in notice', async ({ page }) => {
    await page.goto('/checkout')
    await expect(page.getByText('กรุณาเข้าสู่ระบบก่อนดำเนินการสั่งซื้อ')).toBeVisible()
    await expect(loginDialog(page)).toBeVisible()
    await expect(page.getByRole('button', { name: 'ยืนยันการสั่งซื้อ' })).toHaveCount(0)
  })

  test('signing in from /checkout lands on the checkout itself', async ({ page }) => {
    await page.goto('/checkout')
    const dialog = loginDialog(page)
    await dialog.locator('input[type="email"]').fill('pw-user@test.local')
    await dialog.locator('input[type="password"]').fill('secret123')
    await dialog.locator('button[type="submit"]').click()
    await expect(dialog).toBeHidden()
    await expect(page).toHaveURL(/\/checkout$/)
    await expect(page.getByText('กรุณาเข้าสู่ระบบก่อนดำเนินการสั่งซื้อ')).toHaveCount(0)
    await expect(page.getByText('ยังไม่มีสินค้าสำหรับชำระเงิน')).toBeVisible() // the real checkout page, empty
  })

  test('after signing in, one click adds exactly one item (nothing replayed from the signed-out attempt)', async ({ page }) => {
    await page.goto(PRODUCT_URL)
    await page.getByRole('button', { name: 'เพิ่มลงตะกร้า' }).click() // signed out: refused
    await closeLogin(page)
    await signIn(page)
    await expect(badge(page, 0)).toBeVisible()
    await page.getByRole('button', { name: 'เพิ่มลงตะกร้า' }).click()
    await expect(badge(page, 1)).toBeVisible()
    await page.getByRole('button', { name: 'ซื้อเลย' }).click()
    await expect(page).toHaveURL(/\/checkout$/)
  })

  test('after logging out, every way in is closed again', async ({ page }) => {
    await page.goto(PRODUCT_URL)
    await signIn(page)
    await page.getByRole('button', { name: 'เพิ่มลงตะกร้า' }).click()
    await expect(badge(page, 1)).toBeVisible()
    // log out from the account menu (it goes home and offers the login dialog)
    await page.getByRole('button', { name: 'pw-user@test.local' }).click()
    await page.getByRole('menuitem', { name: 'ออกจากระบบ' }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'ออกจากระบบ' }).click()
    await expect(loginDialog(page)).toBeVisible()
    await closeLogin(page)

    await goTo(page, PRODUCT_URL)
    await page.getByRole('button', { name: 'ซื้อเลย' }).click()
    await expect(loginDialog(page)).toBeVisible()
    await expect(page).toHaveURL(new RegExp(`${PRODUCT_URL}$`))
    await closeLogin(page)

    await goTo(page, '/checkout')
    await expect(page.getByText('กรุณาเข้าสู่ระบบก่อนดำเนินการสั่งซื้อ')).toBeVisible()
    await expect(page.getByRole('button', { name: 'ยืนยันการสั่งซื้อ' })).toHaveCount(0)
  })
})
