import { expect, type Page } from '@playwright/test'

// Shared helpers for the frontendweb suite — the counterpart of admin-web's tests/support.
// Mock mode accepts any email/password, and a saved login is ignored across dev-server runs,
// so every test signs in through the real UI instead of injecting a session.

export const PRODUCT_URL = '/product/case/case1'

export async function signIn(page: Page, email = 'pw-user@test.local', password = 'secret123') {
  await page.getByRole('button', { name: 'เข้าสู่ระบบ' }).first().click()
  const dialog = page.getByRole('dialog')
  await dialog.locator('input[type="email"]').fill(email)
  await dialog.locator('input[type="password"]').fill(password)
  await dialog.locator('button[type="submit"]').click()
  await expect(dialog).toBeHidden()
}

const ADDRESS = {
  id: 'pw-addr-1',
  recipientName: 'ทดสอบ ระบบ',
  phone: '0812345678',
  addressLine: '99 ถนนทดสอบ',
  subdistrict: 'สีลม',
  district: 'บางรัก',
  province: 'กรุงเทพมหานคร',
  postalCode: '10500',
  isDefault: true,
}

const TAX = {
  id: 'pw-tax-1',
  payerType: 'company',
  name: 'บริษัท ทดสอบ จำกัด',
  taxId: '0105536000001',
  phone: '021234567',
  addressLine: '1 อาคารทดสอบ',
  subdistrict: 'สีลม',
  district: 'บางรัก',
  province: 'กรุงเทพมหานคร',
  postalCode: '10500',
  isDefault: true,
}

// Mock saved lists live in localStorage, per signed-in user (the mock user's id is "mock-user").
export async function seedAddress(page: Page, extra: Record<string, unknown>[] = []) {
  await page.evaluate(
    ([address, more]) =>
      localStorage.setItem('bvmcomputer.addresses.mock-user', JSON.stringify([address, ...(more as object[])])),
    [ADDRESS, extra] as const,
  )
}

export async function seedTaxAddress(page: Page) {
  await page.evaluate((tax) => localStorage.setItem('bvmcomputer.tax-addresses.mock-user', JSON.stringify([tax])), TAX)
}

export const SECOND_ADDRESS = {
  id: 'pw-addr-2',
  recipientName: 'สมมติ คนที่สอง',
  phone: '0899999999',
  addressLine: '7 ถนนสำรอง',
  subdistrict: 'พญาไท',
  district: 'ราชเทวี',
  province: 'กรุงเทพมหานคร',
  postalCode: '10400',
  isDefault: false,
}

// "ซื้อเลย" on a product page — lands on /checkout with just that product.
export async function buyNow(page: Page) {
  await page.goto(PRODUCT_URL)
  await page.getByRole('button', { name: 'ซื้อเลย' }).click()
  await expect(page).toHaveURL(/\/checkout$/)
}

// A full reload empties the in-memory cart, so move between pages inside the app, like a link click.
export async function goTo(page: Page, path: string) {
  await page.evaluate((to) => {
    window.history.pushState({}, '', to)
    window.dispatchEvent(new PopStateEvent('popstate'))
  }, path)
}

// Signed in with a saved address (and optionally a tax address), then "ซื้อเลย" into checkout.
export async function openCheckout(page: Page, options: { tax?: boolean } = {}) {
  await page.goto('/')
  await signIn(page)
  await seedAddress(page)
  if (options.tax) await seedTaxAddress(page)
  await buyNow(page)
}

// Shipping + payment picked → step 2 (payment stage).
export async function reachPaymentStage(page: Page, payment: 'QR Payment' | 'โอนผ่านธนาคาร' = 'QR Payment') {
  await page.getByRole('radio', { name: /จัดส่งด่วน/ }).click()
  await page.getByText(payment).click()
  await page.getByRole('button', { name: 'ยืนยันการสั่งซื้อ' }).click()
  await expect(page.getByRole('button', { name: 'ชำระเงิน', exact: true })).toBeVisible()
}
