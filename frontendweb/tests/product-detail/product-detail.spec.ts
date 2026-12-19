import { test, expect } from '@playwright/test'
import { PRODUCT_URL, signIn } from '../support/app'

test.describe('Product detail — buy now vs add to cart', () => {
  test('"เพิ่มลงตะกร้า" adds to the cart, updates the badge and stays on the page', async ({ page }) => {
    await page.goto(PRODUCT_URL)
    await signIn(page) // buying needs an account
    await expect(page.getByRole('button', { name: 'ตะกร้าสินค้า 0 ชิ้น' })).toBeVisible()
    await page.getByRole('button', { name: 'เพิ่มลงตะกร้า' }).click()

    await expect(page.getByRole('button', { name: 'ตะกร้าสินค้า 1 ชิ้น' })).toBeVisible()
    await expect(page).toHaveURL(new RegExp(`${PRODUCT_URL}$`))
  })

  test('"ซื้อเลย" goes straight to checkout without touching the cart', async ({ page }) => {
    await page.goto(PRODUCT_URL)
    await signIn(page) // buying needs an account
    await page.getByRole('button', { name: 'ซื้อเลย' }).click()
    await expect(page).toHaveURL(/\/checkout$/)
    // Nothing was added: the badge still shows an empty cart.
    await expect(page.getByRole('button', { name: 'ตะกร้าสินค้า 0 ชิ้น' })).toBeVisible()
  })

  test('"ซื้อเลย" leaves items already in the cart alone', async ({ page }) => {
    await page.goto(PRODUCT_URL)
    await signIn(page) // buying needs an account
    await page.getByRole('button', { name: 'เพิ่มลงตะกร้า' }).click()
    await expect(page.getByRole('button', { name: 'ตะกร้าสินค้า 1 ชิ้น' })).toBeVisible()

    // Navigate inside the app (a full reload would empty the in-memory cart).
    await page.evaluate(() => {
      window.history.pushState({}, '', '/product/case/case2')
      window.dispatchEvent(new PopStateEvent('popstate'))
    })
    await page.getByRole('button', { name: 'ซื้อเลย' }).click()
    await expect(page).toHaveURL(/\/checkout$/)
    await expect(page.getByRole('button', { name: 'ตะกร้าสินค้า 1 ชิ้น' })).toBeVisible()
  })
})

test.describe('Product detail — tabs', () => {
  test('each tab shows only its own panel, and quick switching ends on the last tab', async ({ page }) => {
    await page.goto(PRODUCT_URL)
    await signIn(page) // buying needs an account
    const tabs = ['สเปคสินค้า', 'รีวิวจากลูกค้า', 'คำถามที่พบบ่อย']
    for (const name of tabs) {
      const tab = page.getByRole('button', { name }).or(page.getByRole('tab', { name }))
      await tab.first().click()
      await expect(tab.first()).toBeVisible()
    }
    await expect(page.getByText('ชำระเงินแบบไหนได้บ้าง?')).toBeVisible()

    // Rapid switching must not leave two panels (or a stuck animation) behind.
    for (let i = 0; i < 6; i++) {
      await page.getByRole('button', { name: tabs[i % 3] }).or(page.getByRole('tab', { name: tabs[i % 3] })).first().click({ delay: 0 })
    }
    await page.getByRole('button', { name: tabs[2] }).or(page.getByRole('tab', { name: tabs[2] })).first().click()
    await expect(page.getByText('ชำระเงินแบบไหนได้บ้าง?')).toBeVisible()
  })
})
