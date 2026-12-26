import { test, expect } from '@playwright/test'
import { SECOND_ADDRESS, openCheckout, reachPaymentStage, seedAddress, signIn, buyNow } from '../support/app'

const taxCheckbox = (page: import('@playwright/test').Page) => page.getByRole('checkbox', { name: 'ขอใบกำกับภาษี' })
const shippingCard = (page: import('@playwright/test').Page) => page.getByRole('heading', { name: 'ที่อยู่จัดส่งสินค้า', level: 3 }).locator('xpath=ancestor::section[1]')
const taxCard = (page: import('@playwright/test').Page) => page.getByRole('heading', { name: 'ที่อยู่ออกใบกำกับภาษี', level: 3 }).locator('xpath=ancestor::section[1]')

test.describe('Checkout — shipping address card', () => {
  test('shows the saved recipient, phone and address, with a pencil in the card header', async ({ page }) => {
    await openCheckout(page)
    const card = shippingCard(page)
    await expect(card).toContainText('ทดสอบ ระบบ')
    await expect(card).toContainText('081-234-5678')
    await expect(card).toContainText('99 ถนนทดสอบ')
    await expect(card.getByRole('button', { name: 'เปลี่ยนที่อยู่' })).toBeVisible()
    // No bordered text button any more — the pencil is the only control, and the empty state is gone.
    await expect(card.getByText('ยังไม่มีที่อยู่จัดส่ง')).toHaveCount(0)
  })

  test('the pencil opens the picker; choosing another address changes this order only', async ({ page }) => {
    await page.goto('/')
    await signIn(page)
    await seedAddress(page, [SECOND_ADDRESS])
    await buyNow(page)

    await shippingCard(page).getByRole('button', { name: 'เปลี่ยนที่อยู่' }).click()
    const picker = page.getByRole('dialog')
    await expect(picker).toContainText('สมมติ คนที่สอง')
    await picker.getByText('สมมติ คนที่สอง').click()
    await picker.getByRole('button', { name: 'ใช้ที่อยู่นี้' }).click()

    await expect(shippingCard(page)).toContainText('สมมติ คนที่สอง')
    // The account's own default address is untouched.
    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('bvmcomputer.addresses.mock-user') ?? '[]'))
    expect(stored.find((a: { isDefault: boolean }) => a.isDefault).recipientName).toBe('ทดสอบ ระบบ')
  })

  test('with no saved address the empty state and its add button show, and no pencil', async ({ page }) => {
    await page.goto('/')
    await signIn(page)
    await buyNow(page)
    const card = shippingCard(page)
    await expect(card.getByText('ยังไม่มีที่อยู่จัดส่ง')).toBeVisible()
    await expect(card.getByRole('button', { name: 'เพิ่มที่อยู่จัดส่ง' })).toBeVisible()
    await expect(card.getByRole('button', { name: 'เปลี่ยนที่อยู่' })).toHaveCount(0)
  })

  test('confirming without an address is blocked with a clear message', async ({ page }) => {
    await page.goto('/')
    await signIn(page)
    await buyNow(page)
    await page.getByRole('radio', { name: /จัดส่งมาตรฐาน/ }).click()
    await page.getByText('QR Payment').click()
    await page.getByRole('button', { name: 'ยืนยันการสั่งซื้อ' }).click()
    await expect(page.getByText('กรุณาเพิ่มที่อยู่จัดส่งก่อนยืนยันการสั่งซื้อ')).toBeVisible()
    // Still step 1.
    await expect(page.getByRole('radio', { name: /จัดส่งมาตรฐาน/ })).toBeEnabled()
  })
})

test.describe('Checkout — tax invoice', () => {
  test('the tax card is hidden until "ขอใบกำกับภาษี" is ticked, and shows an empty state with no saved data', async ({ page }) => {
    await openCheckout(page)
    await expect(taxCheckbox(page)).not.toBeChecked()
    await expect(page.getByText('ที่อยู่ออกใบกำกับภาษี')).toHaveCount(0)

    await taxCheckbox(page).check()
    const card = taxCard(page)
    await expect(card).toContainText('ยังไม่มีข้อมูลใบกำกับภาษี')
    await expect(card.getByRole('button', { name: 'เพิ่มข้อมูลใบกำกับภาษี' })).toBeVisible()
    await expect(card.getByRole('button', { name: 'เปลี่ยนที่อยู่' })).toHaveCount(0)

    await taxCheckbox(page).uncheck()
    await expect(page.getByText('ที่อยู่ออกใบกำกับภาษี')).toHaveCount(0)
  })

  test('with saved tax data the card shows it (not the empty state) with a pencil', async ({ page }) => {
    await openCheckout(page, { tax: true })
    await taxCheckbox(page).check()
    const card = taxCard(page)
    await expect(card).toContainText('บริษัท ทดสอบ จำกัด')
    await expect(card).toContainText('0105536000001')
    await expect(card).toContainText('นิติบุคคล')
    await expect(card.getByRole('button', { name: 'เปลี่ยนที่อยู่' })).toBeVisible()
    await expect(card.getByText('ยังไม่มีข้อมูลใบกำกับภาษี')).toHaveCount(0)
  })

  test('the pencils edit their own card: the tax pencil opens the tax picker, not the shipping one', async ({ page }) => {
    await openCheckout(page, { tax: true })
    await taxCheckbox(page).check()
    await taxCard(page).getByRole('button', { name: 'เปลี่ยนที่อยู่' }).click()
    await expect(page.getByRole('dialog')).toContainText('เลือกข้อมูลใบกำกับภาษี')
    await page.keyboard.press('Escape')
    await shippingCard(page).getByRole('button', { name: 'เปลี่ยนที่อยู่' }).click()
    await expect(page.getByRole('dialog')).toContainText('เลือกที่อยู่จัดส่ง')
  })

  test('tick + no tax data blocks confirming; the empty-state add button goes to the account tax page with its modal open', async ({ page }) => {
    await openCheckout(page)
    await taxCheckbox(page).check()
    await page.getByRole('radio', { name: /จัดส่งมาตรฐาน/ }).click()
    await page.getByText('QR Payment').click()
    await page.getByRole('button', { name: 'ยืนยันการสั่งซื้อ' }).click()
    await expect(page.getByText(/กรุณาเพิ่มข้อมูลใบกำกับภาษี/).first()).toBeVisible()

    await taxCard(page).getByRole('button', { name: 'เพิ่มข้อมูลใบกำกับภาษี' }).click()
    await expect(page).toHaveURL(/\/account\/tax-addresses/)
    await expect(page.getByRole('dialog')).toContainText('เพิ่มที่อยู่สำหรับออกใบกำกับภาษี')
  })

  test('step 2 shows both addresses read-only when requested, and only the shipping one when not', async ({ page }) => {
    await openCheckout(page, { tax: true })
    await taxCheckbox(page).check()
    await reachPaymentStage(page)
    await expect(page.getByText('ที่อยู่ออกใบกำกับภาษี')).toBeVisible()
    await expect(page.getByText('ที่อยู่จัดส่งสินค้า')).toBeVisible()
    await expect(page.getByRole('button', { name: 'เปลี่ยนที่อยู่' })).toHaveCount(0)
    await expect(page.getByRole('checkbox', { name: 'ขอใบกำกับภาษี' })).toHaveCount(0)
  })

  test('step 2 without a tax request shows only the shipping address and no tax checkbox', async ({ page }) => {
    await openCheckout(page, { tax: true })
    await reachPaymentStage(page)
    await expect(page.getByText('ที่อยู่จัดส่งสินค้า')).toBeVisible()
    await expect(page.getByText('ที่อยู่ออกใบกำกับภาษี')).toHaveCount(0)
    await expect(page.getByRole('checkbox', { name: 'ขอใบกำกับภาษี' })).toHaveCount(0)
  })
})
