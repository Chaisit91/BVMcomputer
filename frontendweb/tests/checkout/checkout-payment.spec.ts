import { test, expect } from '@playwright/test'
import { goTo, openCheckout, reachPaymentStage, signIn } from '../support/app'

// Bank transfer is switched off for now (`enabled: false` in CheckoutPage's paymentMethods); un-skip when it returns.
test.describe.skip('Checkout — bank transfer (SCB)', () => {
  test('SCB is the selected bank as soon as bank transfer is chosen, and the card is clickable as a whole', async ({ page }) => {
    await openCheckout(page)
    await page.getByText('โอนผ่านธนาคาร').click()
    const scb = page.getByRole('radio', { name: /ธนาคารไทยพาณิชย์/ })
    await expect(scb).toHaveAttribute('aria-checked', 'true')
    await expect(page.getByText('เลือกธนาคาร', { exact: true })).toBeVisible()

    // Clicking the card keeps it selected (one bank, the state is real, not just a coloured dot).
    await scb.click()
    await expect(scb).toHaveAttribute('aria-checked', 'true')
  })

  test('switching to QR collapses the bank list; switching back reopens it with SCB chosen', async ({ page }) => {
    await openCheckout(page)
    await page.getByText('โอนผ่านธนาคาร').click()
    await expect(page.getByRole('radio', { name: /ธนาคารไทยพาณิชย์/ })).toBeVisible()
    await page.getByText('QR Payment').click()
    await expect(page.locator('[inert]').getByText('ธนาคารไทยพาณิชย์ (SCB)')).toHaveCount(1) // collapsed + inert
    await page.getByText('โอนผ่านธนาคาร').click()
    await expect(page.getByRole('radio', { name: /ธนาคารไทยพาณิชย์/ })).toHaveAttribute('aria-checked', 'true')
  })

  test('step 2 shows just the SCB card — no heading, no radio, nothing to click', async ({ page }) => {
    await openCheckout(page)
    await reachPaymentStage(page, 'โอนผ่านธนาคาร')
    await expect(page.getByText('ธนาคารไทยพาณิชย์ (SCB)')).toBeVisible()
    await expect(page.getByText('เลือกธนาคาร', { exact: true })).toHaveCount(0)
    await expect(page.getByRole('radio', { name: /ธนาคารไทยพาณิชย์/ })).toHaveCount(0)
  })

})

test.describe('Checkout — QR payment', () => {
  test('step 2 shows the QR row (no radio) when QR was chosen', async ({ page }) => {
    await openCheckout(page)
    await reachPaymentStage(page, 'QR Payment')
    await expect(page.getByText('QR Payment')).toBeVisible()
    await expect(page.getByText('ธนาคารไทยพาณิชย์ (SCB)')).toHaveCount(0)
  })
})

test.describe('Checkout — placing the order (mock)', () => {
  test('"ชำระเงิน" needs the terms; then the success screen shows the order number with the stepper on step 3', async ({ page }) => {
    await openCheckout(page)
    await reachPaymentStage(page)
    const pay = page.getByRole('button', { name: 'ชำระเงิน', exact: true })
    await expect(pay).toBeDisabled()
    await page.getByRole('checkbox').check()
    await pay.click()

    await expect(page.getByText('สั่งซื้อสำเร็จ ขอบคุณที่ใช้บริการ')).toBeVisible()
    await expect(page.getByText('หมายเลขคำสั่งซื้อ')).toBeVisible()
    await expect(page.getByRole('list', { name: 'ขั้นตอนการสั่งซื้อ' }).getByRole('listitem').nth(2)).toHaveAttribute('aria-current', 'step')
    await page.getByRole('link', { name: 'กลับไปเลือกซื้อสินค้า' }).click()
    await expect(page).toHaveURL(/\/$/)
  })

  test('the discount-code box is not shown in step 2', async ({ page }) => {
    await openCheckout(page)
    await expect(page.getByPlaceholder('กรอกโค้ดส่วนลด')).toBeVisible()
    await reachPaymentStage(page)
    await expect(page.getByPlaceholder('กรอกโค้ดส่วนลด')).toHaveCount(0)
  })

  test('a guest opening /checkout directly gets the login dialog, not the checkout', async ({ page }) => {
    await page.goto('/checkout')
    await expect(page.getByText('กรุณาเข้าสู่ระบบก่อนดำเนินการสั่งซื้อ')).toBeVisible()
    await expect(page.getByRole('dialog')).toBeVisible() // the existing login dialog opened by itself
    await expect(page.getByRole('button', { name: 'ยืนยันการสั่งซื้อ' })).toHaveCount(0) // no part of checkout is rendered
    await expect(page.getByRole('radio')).toHaveCount(0)
  })

  test('a signed-in customer with nothing to buy sees the empty state with a way back', async ({ page }) => {
    await page.goto('/')
    await signIn(page)
    await goTo(page, '/checkout')
    await expect(page.getByText('ยังไม่มีสินค้าสำหรับชำระเงิน')).toBeVisible()
    await expect(page.getByRole('link', { name: 'เลือกซื้อสินค้าต่อ' })).toBeVisible()
  })
})

test.describe('Checkout — from the cart', () => {
  test('checking out from the cart sells the cart items, not a buy-now item', async ({ page }) => {
    await page.goto('/')
    await signIn(page)
    await goTo(page, '/product/case/case1')
    await page.getByRole('button', { name: 'เพิ่มลงตะกร้า' }).click()
    await expect(page.getByRole('button', { name: 'ตะกร้าสินค้า 1 ชิ้น' })).toBeVisible()
    await goTo(page, '/checkout')
    await expect(page).toHaveURL(/\/checkout$/)
    await expect(page.getByText('CORSAIR 4000D Airflow').first()).toBeVisible()
    // Nothing pre-selected on this entry path either.
    await expect(page.getByRole('button', { name: 'ยืนยันการสั่งซื้อ' })).toBeDisabled()
  })
})
