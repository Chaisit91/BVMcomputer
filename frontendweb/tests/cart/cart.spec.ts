import { test, expect } from '@playwright/test'
import { goTo, signIn } from '../support/app'

const ITEM = 'CORSAIR 4000D Airflow'

// Buying needs an account, so sign in first.
async function addCase1(page: import('@playwright/test').Page) {
  await page.goto('/product/case/case1')
  await signIn(page)
  await page.getByRole('button', { name: 'เพิ่มลงตะกร้า' }).click()
  await expect(page.getByRole('button', { name: 'ตะกร้าสินค้า 1 ชิ้น' })).toBeVisible()
  await goTo(page, '/cart')
}

test.describe('Cart page', () => {
  test('an empty cart shows the empty state and a way back', async ({ page }) => {
    await page.goto('/cart')
    await expect(page.getByText('ตะกร้าสินค้าของคุณว่างเปล่า')).toBeVisible()
    await expect(page.getByRole('link', { name: 'เลือกซื้อสินค้าต่อ' }).first()).toBeVisible()
  })

  test('shows the added item, its price, and the summary', async ({ page }) => {
    await addCase1(page)
    await expect(page.getByRole('heading', { name: 'ตะกร้าสินค้า' })).toBeVisible()
    await expect(page.getByText(ITEM).first()).toBeVisible()
    await expect(page.getByText('฿3,290').filter({ visible: true }).first()).toBeVisible()
    await expect(page.getByRole('heading', { name: 'สรุปคำสั่งซื้อ' })).toBeVisible()
  })

  test('the quantity buttons change the line total and the header badge', async ({ page }) => {
    await addCase1(page)
    await page.getByRole('button', { name: 'เพิ่มจำนวน' }).click()
    await expect(page.getByText('฿6,580').first()).toBeVisible()
    // The sticky header (shown once the page scrolls) has its own cart button with the same label.
    await expect(page.getByRole('button', { name: 'ตะกร้าสินค้า 2 ชิ้น' }).first()).toBeVisible()
    await page.getByRole('button', { name: 'ลดจำนวน' }).click()
    await expect(page.getByRole('button', { name: 'ตะกร้าสินค้า 1 ชิ้น' }).first()).toBeVisible()
  })

  test('removing the only item empties the cart', async ({ page }) => {
    await addCase1(page)
    await page.getByRole('button', { name: `นำ ${ITEM} ออกจากตะกร้า` }).click()
    await expect(page.getByText('ตะกร้าสินค้าของคุณว่างเปล่า')).toBeVisible()
    await expect(page.getByRole('button', { name: 'ตะกร้าสินค้า 0 ชิ้น' })).toBeVisible()
  })

  test('a filled cart has no "ล้างตะกร้าทั้งหมด" or "เลือกซื้อสินค้าต่อ" buttons', async ({ page }) => {
    await addCase1(page)
    await expect(page.getByText(ITEM).first()).toBeVisible()
    await expect(page.getByRole('button', { name: 'ล้างตะกร้าทั้งหมด' })).toHaveCount(0)
    await expect(page.getByRole('link', { name: 'เลือกซื้อสินค้าต่อ' })).toHaveCount(0)
  })

  test('adding the same product twice raises the quantity instead of adding a second line', async ({ page }) => {
    await page.goto('/product/case/case1')
    await signIn(page)
    await page.getByRole('button', { name: 'เพิ่มลงตะกร้า' }).click()
    await page.getByRole('button', { name: 'เพิ่มลงตะกร้า' }).click()
    await expect(page.getByRole('button', { name: 'ตะกร้าสินค้า 2 ชิ้น' })).toBeVisible()
    await goTo(page, '/cart')
    await expect(page.getByText(ITEM)).toHaveCount(1)
  })

  test('the header cart button opens the cart drawer', async ({ page }) => {
    await page.goto('/product/case/case1')
    await signIn(page)
    await page.getByRole('button', { name: 'เพิ่มลงตะกร้า' }).click()
    await page.getByRole('button', { name: 'ตะกร้าสินค้า 1 ชิ้น' }).click()
    await expect(page.getByRole('dialog')).toContainText(ITEM)
    await page.getByRole('button', { name: 'ปิดตะกร้าสินค้า' }).click()
    await expect(page.getByRole('dialog')).toBeHidden()
  })
})
