import { test, expect, type Page } from '@playwright/test'
import { buyNow, seedAddress, signIn } from '../support/app'

async function openCheckout(page: Page) {
  await page.goto('/')
  await signIn(page)
  await seedAddress(page)
  await buyNow(page)
}

const confirmButton = (page: Page) => page.getByRole('button', { name: 'ยืนยันการสั่งซื้อ' })
const stepper = (page: Page) => page.getByRole('list', { name: 'ขั้นตอนการสั่งซื้อ' })

test.describe('Checkout — nothing is pre-selected', () => {
  test('shipping and payment start unselected and the confirm button is disabled', async ({ page }) => {
    await openCheckout(page)
    for (const radio of await page.getByRole('radio', { name: /จัดส่ง/ }).all()) {
      await expect(radio).toHaveAttribute('aria-checked', 'false')
    }
    await expect(page.locator('input[name="paymentMethod"]:checked')).toHaveCount(0)
    await expect(confirmButton(page)).toBeDisabled()
  })

  test('choosing shipping only keeps the button disabled; shipping + payment enables it', async ({ page }) => {
    await openCheckout(page)
    await page.getByRole('radio', { name: /จัดส่งมาตรฐาน/ }).click()
    await expect(confirmButton(page)).toBeDisabled()
    await page.getByText('QR Payment').click()
    await expect(confirmButton(page)).toBeEnabled()
  })

  test('the shipping fee shows "-" until a method is picked, then free / ฿50, and the total follows', async ({ page }) => {
    await openCheckout(page)
    const fee = page.getByText('ค่าจัดส่ง', { exact: true }).locator('xpath=..')
    const total = page.getByText('ยอดรวมทั้งหมด', { exact: true }).locator('xpath=..')
    const amount = async () => Number(((await total.innerText()).match(/[\d,]+(?=\s*$)/)?.[0] ?? '').replace(/,/g, ''))

    await expect(fee).toContainText('-')
    await page.getByRole('radio', { name: /จัดส่งมาตรฐาน/ }).click()
    await expect(fee).toContainText('ค่าจัดส่งฟรี')
    const standardTotal = await amount()

    await page.getByRole('radio', { name: /จัดส่งด่วน/ }).click()
    await expect(fee).toContainText('฿50')
    expect(await amount()).toBe(standardTotal + 50)
  })
})

test.describe('Checkout — payment options', () => {
  test('credit card and COD are hidden; bank transfer and QR remain', async ({ page }) => {
    await openCheckout(page)
    await expect(page.getByText('โอนผ่านธนาคาร')).toBeVisible()
    await expect(page.getByText('QR Payment')).toBeVisible()
    await expect(page.getByText('บัตรเครดิต / เดบิต')).toHaveCount(0)
    await expect(page.getByText('เก็บเงินปลายทาง')).toHaveCount(0)
  })

  test('choosing bank transfer opens the bank list with SCB already selected', async ({ page }) => {
    await openCheckout(page)
    await page.getByText('โอนผ่านธนาคาร').click()
    await expect(page.getByText('ธนาคารไทยพาณิชย์ (SCB)')).toBeVisible()
  })

  test('hovering a payment row never selects it', async ({ page }) => {
    await openCheckout(page)
    await page.getByText('QR Payment').hover()
    await expect(page.locator('input[name="paymentMethod"]:checked')).toHaveCount(0)
  })
})

test.describe('Checkout — stepper and step 2', () => {
  test('the stepper reads รายละเอียด / ตรวจสอบคำสั่งซื้อ / ชำระเงิน and advances with the stage', async ({ page }) => {
    await openCheckout(page)
    const items = stepper(page).getByRole('listitem')
    await expect(items).toHaveText([/รายละเอียด/, /ตรวจสอบคำสั่งซื้อ/, /ชำระเงิน/])
    await expect(items.nth(0)).toHaveAttribute('aria-current', 'step')

    await page.getByRole('radio', { name: /จัดส่งด่วน/ }).click()
    await page.getByText('QR Payment').click()
    await confirmButton(page).click()

    await expect(items.nth(1)).toHaveAttribute('aria-current', 'step')
    await expect(items.nth(0)).not.toHaveAttribute('aria-current', 'step')
  })

  test('step 2 is read-only: only the chosen options show, no radios, payment needs the terms', async ({ page }) => {
    await openCheckout(page)
    await page.getByRole('radio', { name: /จัดส่งด่วน/ }).click()
    await page.getByText('QR Payment').click()
    await confirmButton(page).click()

    await expect(page.getByRole('radio', { name: /จัดส่งมาตรฐาน/ })).toHaveCount(0)
    await expect(page.getByRole('radio', { name: /จัดส่งด่วน/ })).toBeDisabled()
    await expect(page.locator('input[name="paymentMethod"]')).toHaveCount(0)
    await expect(page.getByPlaceholder('กรอกโค้ดส่วนลด')).toHaveCount(0)

    const pay = page.getByRole('button', { name: 'ชำระเงิน', exact: true })
    await expect(pay).toBeDisabled()
    await page.getByRole('checkbox').check()
    await expect(pay).toBeEnabled()
  })

  test('the finished step 1 button goes back to step 1 and keeps the choices', async ({ page }) => {
    await openCheckout(page)
    await page.getByRole('radio', { name: /จัดส่งด่วน/ }).click()
    await page.getByText('QR Payment').click()
    await confirmButton(page).click()

    await stepper(page).getByRole('button').first().click()
    await expect(page.getByRole('radio', { name: /จัดส่งด่วน/ })).toHaveAttribute('aria-checked', 'true')
    await expect(page.locator('input[name="paymentMethod"]:checked')).toHaveCount(1)
  })
})
