import { test, expect } from '@playwright/test'

for (const [id, card, heading] of [
  ['gpu', /วิธีเลือกการ์ดจอ/, 'วิธีเลือกการ์ดจอให้เหมาะกับการใช้งาน'],
  ['cpu', /เปรียบเทียบ CPU/, 'เปรียบเทียบ CPU ยอดนิยมสำหรับเกมเมอร์'],
  ['ram', /เลือก RAM อย่างไร/, 'เลือก RAM อย่างไรให้คุ้มค่าและแรงพอ'],
] as const) {
  test(`the ${id} card on the upgrade page opens its guide with products from the shop`, async ({ page }) => {
    await page.goto('/upgrade-pc')
    await page.getByRole('link', { name: card }).click()
    await expect(page).toHaveURL(new RegExp(`/guides/upgrade/${id}$`))
    await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible()
    await expect(page.getByText('เช็กก่อนสั่งซื้อ')).toBeVisible()
    await expect(page.getByText(/พร้อมส่ง \d+ รายการ เริ่มต้น/).first()).toBeVisible()
    await page.locator(`a[href^="/product/${id}/"]`).first().click()
    await expect(page).toHaveURL(new RegExp(`/product/${id}/`))
  })
}

test('an unknown guide goes back to the upgrade page, and "ดูทั้งหมด" opens the articles', async ({ page }) => {
  await page.goto('/guides/upgrade/nope')
  await expect(page).toHaveURL(/\/upgrade-pc$/)
  await page.getByRole('heading', { name: 'บทความแนะนำสำหรับการอัปเกรด' }).locator('xpath=../..').getByRole('link', { name: /ดูทั้งหมด/ }).click()
  await expect(page).toHaveURL(/\/articles$/)
})
