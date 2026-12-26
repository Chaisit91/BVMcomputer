import { test, expect, type Page } from '@playwright/test'
import { SECOND_ADDRESS, goTo, seedAddress, seedTaxAddress, signIn } from '../support/app'

async function signedIn(page: Page) {
  await page.goto('/')
  await signIn(page)
}

const GUARDED = [
  '/account/profile',
  '/account/addresses',
  '/account/tax-addresses',
  '/account/payment-methods',
  '/account/wishlist',
  '/account/orders',
]

test.describe('Account — sign-in guard and sidebar', () => {
  for (const path of GUARDED) {
    test(`a signed-out visitor to ${path} is asked to sign in`, async ({ page }) => {
      await page.goto(path)
      await expect(page.getByText('กรุณาเข้าสู่ระบบเพื่อดูข้อมูลบัญชี')).toBeVisible()
    })
  }

  test('/account redirects to the profile page', async ({ page }) => {
    await signedIn(page)
    await goTo(page, '/account')
    await expect(page).toHaveURL(/\/account\/profile$/)
  })

  test('the sidebar links reach every account section', async ({ page }) => {
    await signedIn(page)
    await goTo(page, '/account/profile')
    const nav = page.getByRole('navigation', { name: 'เมนูบัญชีของฉัน' })
    for (const [label, url] of [
      ['คำสั่งซื้อ', /\/account\/orders/],
      ['สินค้าที่ถูกใจ', /\/account\/wishlist/],
      ['ข้อมูลส่วนตัว', /\/account\/profile/],
      ['ที่อยู่สำหรับจัดส่ง', /\/account\/addresses/],
      ['ที่อยู่ออกใบกำกับภาษี', /\/account\/tax-addresses/],
      ['ช่องทางชำระเงิน', /\/account\/payment-methods/],
    ] as const) {
      await nav.getByRole('link', { name: label }).click()
      await expect(page).toHaveURL(url)
    }
  })
})

test.describe('Account — shipping addresses', () => {
  test('lists saved addresses and the first one is the default', async ({ page }) => {
    await signedIn(page)
    await seedAddress(page, [SECOND_ADDRESS])
    await goTo(page, '/account/addresses')
    await expect(page.getByText('ทดสอบ ระบบ')).toBeVisible()
    await expect(page.getByText('สมมติ คนที่สอง')).toBeVisible()
    await expect(page.getByText('ที่อยู่หลัก', { exact: true })).toHaveCount(1)
  })

  test('setting another address as the default moves the badge', async ({ page }) => {
    await signedIn(page)
    await seedAddress(page, [SECOND_ADDRESS])
    await goTo(page, '/account/addresses')
    await page.getByRole('radio', { name: /ใช้ที่อยู่ของ สมมติ คนที่สอง/ }).click()
    await expect(page.getByText('เปลี่ยนที่อยู่หลักเรียบร้อยแล้ว')).toBeVisible()
    await expect(page.getByRole('radio', { name: /ใช้ที่อยู่ของ สมมติ คนที่สอง/ })).toBeChecked()
  })

  test('deleting an address asks to confirm and then removes it', async ({ page }) => {
    await signedIn(page)
    await seedAddress(page, [SECOND_ADDRESS])
    await goTo(page, '/account/addresses')
    await page.getByRole('button', { name: 'ลบที่อยู่ของ สมมติ คนที่สอง' }).click()
    const dialog = page.getByRole('alertdialog').or(page.getByRole('dialog'))
    await expect(dialog).toBeVisible()
    await dialog.getByRole('button', { name: /^ลบ/ }).click()
    await expect(page.getByText('ลบที่อยู่เรียบร้อยแล้ว')).toBeVisible()
    await expect(page.getByText('สมมติ คนที่สอง')).toHaveCount(0)
  })

  test('editing an address updates it', async ({ page }) => {
    await signedIn(page)
    await seedAddress(page)
    await goTo(page, '/account/addresses')
    await page.getByRole('button', { name: 'แก้ไขที่อยู่ของ ทดสอบ ระบบ' }).click()
    const modal = page.getByRole('dialog')
    await expect(modal.getByText('แก้ไขที่อยู่สำหรับจัดส่ง')).toBeVisible()
    await modal.getByLabel(/ชื่อ-นามสกุลผู้รับ/).fill('ชื่อใหม่ ทดสอบ')
    await modal.getByRole('button', { name: 'บันทึกที่อยู่' }).click()
    await expect(page.getByText('แก้ไขที่อยู่เรียบร้อยแล้ว')).toBeVisible()
    await expect(page.getByText('ชื่อใหม่ ทดสอบ')).toBeVisible()
  })

  test('a new address added by hand appears in the list', async ({ page }) => {
    await signedIn(page)
    await goTo(page, '/account/addresses')
    await page.getByRole('button', { name: 'เพิ่มที่อยู่' }).click()
    const modal = page.getByRole('dialog')
    await modal.getByLabel(/ชื่อ-นามสกุลผู้รับ/).fill('คนใหม่ ทดสอบ')
    await modal.getByPlaceholder('08X-XXX-XXXX').fill('0811111111')
    await modal.getByPlaceholder(/เช่น 36\/134/).fill('5 ถนนใหม่')
    await modal.locator('select[name="province"]').selectOption('กรุงเทพมหานคร')
    await modal.locator('select[name="district"]').selectOption('บางรัก')
    await modal.locator('select[name="subdistrict"]').selectOption('สีลม')
    await expect(modal.locator('[name="postalCode"]')).toHaveValue('10500')
    await modal.getByRole('button', { name: 'บันทึกที่อยู่' }).click()
    await expect(page.getByText('เพิ่มที่อยู่เรียบร้อยแล้ว')).toBeVisible()
    await expect(page.getByText('คนใหม่ ทดสอบ')).toBeVisible()
  })

  test('an invalid phone number is rejected', async ({ page }) => {
    await signedIn(page)
    await goTo(page, '/account/addresses')
    await page.getByRole('button', { name: 'เพิ่มที่อยู่' }).click()
    const modal = page.getByRole('dialog')
    await modal.getByPlaceholder('08X-XXX-XXXX').fill('123')
    await modal.getByLabel(/ชื่อ-นามสกุลผู้รับ/).click()
    await modal.getByRole('button', { name: 'บันทึกที่อยู่' }).click()
    await expect(modal.getByRole('alert').first()).toBeVisible()
  })

  test('with no addresses the page explains how to add the first one', async ({ page }) => {
    await signedIn(page)
    await goTo(page, '/account/addresses')
    await expect(page.getByText(/ยังไม่มีที่อยู่สำหรับจัดส่ง/)).toBeVisible()
  })
})

test.describe('Account — tax-invoice addresses', () => {
  test('lists a saved tax address with its payer type', async ({ page }) => {
    await signedIn(page)
    await seedTaxAddress(page)
    await goTo(page, '/account/tax-addresses')
    await expect(page.getByText('บริษัท ทดสอบ จำกัด')).toBeVisible()
    await expect(page.getByText('นิติบุคคล').first()).toBeVisible()
  })

  test('with none saved the page explains how to add one', async ({ page }) => {
    await signedIn(page)
    await goTo(page, '/account/tax-addresses')
    await expect(page.getByText(/ยังไม่มีที่อยู่สำหรับออกใบกำกับภาษี/)).toBeVisible()
  })

  test('the add button opens the tax form with company / individual', async ({ page }) => {
    await signedIn(page)
    await goTo(page, '/account/tax-addresses')
    await page.getByRole('button', { name: 'เพิ่มที่อยู่' }).click()
    await expect(page.getByRole('dialog')).toContainText('เพิ่มที่อยู่สำหรับออกใบกำกับภาษี')
    await expect(page.getByRole('dialog')).toContainText('เลขประจำตัวผู้เสียภาษี')
  })

  test('a malformed tax id is rejected', async ({ page }) => {
    await signedIn(page)
    await goTo(page, '/account/tax-addresses')
    await page.getByRole('button', { name: 'เพิ่มที่อยู่' }).click()
    const modal = page.getByRole('dialog')
    await modal.getByLabel(/เลขประจำตัวผู้เสียภาษี/).fill('123')
    await modal.getByPlaceholder('08X-XXX-XXXX').click()
    await modal.getByRole('button', { name: /บันทึก/ }).click()
    await expect(modal.getByRole('alert').first()).toBeVisible()
    await expect(modal).toBeVisible()
  })

  test('from checkout: add a tax address, save, and come back with it chosen', async ({ page }) => {
    await signedIn(page)
    await seedAddress(page)
    await page.goto('/product/case/case1')
    await page.getByRole('button', { name: 'ซื้อเลย' }).click()
    await page.getByRole('checkbox', { name: 'ขอใบกำกับภาษี' }).check()
    await page.getByRole('button', { name: 'เพิ่มข้อมูลใบกำกับภาษี' }).click()

    await expect(page).toHaveURL(/\/account\/tax-addresses/)
    const modal = page.getByRole('dialog')
    await expect(modal).toContainText('เพิ่มที่อยู่สำหรับออกใบกำกับภาษี')
    await modal.locator('input[name="name"]').fill('สมชาย ทดสอบ')
    await modal.locator('input[name="taxId"]').fill('1101700230673')
    await modal.getByPlaceholder('08X-XXX-XXXX').fill('0812345678')
    await modal.locator('textarea[name="addressLine"], input[name="addressLine"]').fill('9 ถนนภาษี')
    await modal.locator('select[name="province"]').selectOption('กรุงเทพมหานคร')
    await modal.locator('select[name="district"]').selectOption('บางรัก')
    await modal.locator('select[name="subdistrict"]').selectOption('สีลม')
    await expect(modal.locator('[name="postalCode"]')).toHaveValue('10500')
    await modal.getByRole('button', { name: /บันทึก/ }).click()

    await expect(page).toHaveURL(/\/checkout$/)
    await expect(page.getByText('สมชาย ทดสอบ')).toBeVisible()
  })
})

test.describe('Account — payment methods (saved cards)', () => {
  test('with no cards it explains how to add the first', async ({ page }) => {
    await signedIn(page)
    await goTo(page, '/account/payment-methods')
    await expect(page.getByText(/ยังไม่มีบัตรที่บันทึกไว้/)).toBeVisible()
  })

  test('adding a valid test card lists it by brand and last four digits only', async ({ page }) => {
    await signedIn(page)
    await goTo(page, '/account/payment-methods')
    await page.getByRole('button', { name: 'เพิ่มบัตร' }).click()
    const modal = page.getByRole('dialog')
    await modal.getByPlaceholder('0000 0000 0000 0000').fill('4111111111111111')
    await modal.locator('input[name="holderName"]').fill('TEST HOLDER')
    await modal.getByPlaceholder('MM/YY').fill('1230')
    await modal.locator('input[name="cvv"]').fill('123')
    await modal.getByRole('button', { name: /บันทึก|เพิ่มบัตร/ }).last().click()
    await expect(page.getByText('เพิ่มบัตรเรียบร้อยแล้ว')).toBeVisible()
    await expect(page.getByText(/1111/)).toBeVisible()
    // The full number is never shown or kept.
    await expect(page.getByText('4111 1111 1111 1111')).toHaveCount(0)
    const stored = await page.evaluate(() => localStorage.getItem('bvmcomputer.payment-methods.mock-user') ?? '')
    expect(stored).not.toContain('4111111111111111')
    expect(stored).not.toContain('"cvv"')
  })

  test('a card number that fails the Luhn check is rejected', async ({ page }) => {
    await signedIn(page)
    await goTo(page, '/account/payment-methods')
    await page.getByRole('button', { name: 'เพิ่มบัตร' }).click()
    const modal = page.getByRole('dialog')
    await modal.getByPlaceholder('0000 0000 0000 0000').fill('4111111111111112')
    await modal.locator('input[name="holderName"]').click()
    await expect(modal.getByText(/หมายเลขบัตรไม่ถูกต้อง/)).toBeVisible()
  })
})

test.describe('Account — wishlist', () => {
  test('hearting a product adds it to the wishlist page; hearting again removes it', async ({ page }) => {
    await signedIn(page)
    await goTo(page, '/product/case/case1')
    await page.getByRole('button', { name: /ในรายการโปรด/ }).first().click()
    await goTo(page, '/account/wishlist')
    await expect(page.getByText('CORSAIR 4000D Airflow').first()).toBeVisible()

    await page.getByRole('button', { name: /ออกจากรายการโปรด/ }).first().click()
    await expect(page.getByText('ยังไม่มีสินค้าที่ถูกใจ')).toBeVisible()
  })

  test('with nothing saved the empty state offers a way to shop', async ({ page }) => {
    await signedIn(page)
    await goTo(page, '/account/wishlist')
    await expect(page.getByText('ยังไม่มีสินค้าที่ถูกใจ')).toBeVisible()
  })
})

test.describe('Account — orders and tracking', () => {
  test('lists the sample orders with a count per status tab', async ({ page }) => {
    await signedIn(page)
    await goTo(page, '/account/orders')
    await expect(page.getByRole('heading', { name: 'คำสั่งซื้อของฉัน' })).toBeVisible()
    await expect(page.getByRole('tab', { name: /ทั้งหมด \(\d+\)/ })).toBeVisible()
    await expect(page.getByText('ORD-20261114-089').first()).toBeVisible()
  })

  test('a status tab filters the list and the tab lives in the URL', async ({ page }) => {
    await signedIn(page)
    await goTo(page, '/account/orders')
    await page.getByRole('tab', { selected: false }).nth(1).click()
    await expect(page).toHaveURL(/status=/)
  })

  test('opening an order shows its detail and tracking', async ({ page }) => {
    await signedIn(page)
    await goTo(page, '/account/orders/ORD-20261114-089')
    await expect(page.getByText('ORD-20261114-089').first()).toBeVisible()
    await expect(page.getByText('Intel Core i7-14700K')).toBeVisible()
    await goTo(page, '/account/orders/ORD-20261114-089/tracking')
    await expect(page.locator('[data-live-page]').getByText(/TH0123456789A/)).toBeVisible() // not the page fading out
  })

  test('an order that is not this customer\'s shows an error state, not a crash', async ({ page }) => {
    await signedIn(page)
    await goTo(page, '/account/orders/DOES-NOT-EXIST')
    await expect(page.locator('main')).toBeVisible()
    await expect(page.getByText('ORD-20261114-089')).toHaveCount(0)
  })
})

test.describe('Account — profile', () => {
  test('shows the signed-in customer and offers to edit', async ({ page }) => {
    await signedIn(page)
    await goTo(page, '/account/profile')
    await expect(page.getByRole('heading', { name: 'ข้อมูลส่วนตัว' })).toBeVisible()
    await expect(page.getByText('pw-user@test.local').first()).toBeVisible()
    await goTo(page, '/account/profile/edit')
    await expect(page.locator('main form')).toBeVisible()
  })
})
