import { test, expect } from '@playwright/test'
import { loginAs } from '../support/login'
import { createFixtureAdmin, deleteFixtureAdmin } from '../support/fixtures'

const order = (id: string, over: object) => ({
  id, orderCode: `T-${id}`, orderedAt: new Date().toISOString(), customerName: 'ลูกค้า', paymentMethod: 'qr', paymentStatus: 'pending',
  status: 'pending', shippingFee: 50, discount: 0, source: 'cart', placedFrom: '', paymentSlipFilename: '',
  items: [{ name: `สินค้า ${id}`, category: 'ram', quantity: 1, unitPrice: 1000 }], ...over,
})
const orders = [
  order('paid', { paymentStatus: 'paid' }),
  order('slip', { paymentSlipFilename: 'https://x.test/s.png' }),
  order('unpaid', {}),
  order('cancelled', { status: 'cancelled' }),
]
const products = [
  { id: 'a', name: 'RAM A', category: 'ram', stock: 90, status: 'active' },
  { id: 'b', name: 'RAM B', category: 'ram', stock: 2, status: 'low_stock' },
  { id: 'c', name: 'CPU C', category: 'cpu', stock: 0, status: 'out_of_stock' },
]

test('sales count only money received, cancelled orders say so, and stock is split per category', async ({ page, context }) => {
  const admin = await createFixtureAdmin('super_admin')
  try {
    await loginAs(context, admin.id, admin.role)
    await page.route('**/api/orders', (route) => route.fulfill({ json: orders }))
    await page.route('**/api/dashboard/products', (route) => route.fulfill({ json: products }))
    await page.goto('/dashboard')
    const main = page.getByRole('main')
    const card = (label: string) => main.getByRole('link', { name: new RegExp(label) })
    await expect(card('ยอดขายวันนี้')).toContainText('฿1,050', { timeout: 20_000 })
    await expect(card('คำสั่งซื้อวันนี้')).toContainText('4 รายการ')
    await expect(card('เงินที่รอลูกค้าชำระ')).toContainText('฿2,100')
    await expect(card('สินค้าหมดสต็อก')).toContainText('ใกล้หมดอีก 1 รายการ')

    const task = (label: string) => main.getByRole('listitem').filter({ hasText: label })
    await expect(task('สลิปโอนเงินที่ต้องตรวจ')).toContainText('1')
    await expect(task('คำสั่งซื้อที่ต้องจัดส่ง')).toContainText('1')
    await expect(main.getByRole('row', { name: /T-cancelled/ })).toContainText('ยกเลิก')
    await expect(main.getByRole('row', { name: /สินค้า paid/ }).last()).toContainText('แรม')
    await expect(main.getByRole('row', { name: /สินค้า (unpaid|cancelled)/ })).toHaveCount(2) // recent orders only, not best sellers

    const stock = main.locator('section', { hasText: 'สต็อกแต่ละหมวด' })
    await expect(stock.getByRole('link').first()).toContainText('CPU') // what has run out comes first
    await expect(stock.getByRole('link', { name: /RAM/ })).toContainText(/110$/)
    await main.getByRole('button', { name: '12 เดือนล่าสุด' }).click()
    await expect(main.getByRole('listitem', { name: /฿1,050/ })).toHaveCount(1)
    await stock.getByRole('link', { name: /RAM/ }).click()
    await expect(page).toHaveURL(/\/inventory\/ram$/)
  } finally {
    await deleteFixtureAdmin(admin.id)
  }
})

test('look', async ({ page, context }) => {
  test.skip(!process.env.SHOT)
  const admin = await createFixtureAdmin('super_admin')
  try {
    await loginAs(context, admin.id, admin.role)
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/dashboard')
    await expect(page.getByText('งานที่ต้องทำตอนนี้')).toBeVisible({ timeout: 20_000 })
    await page.waitForTimeout(600)
    await page.screenshot({ path: `${process.env.SHOT}/dash.png`, fullPage: true })
    await page.setViewportSize({ width: 390, height: 800 })
    await page.screenshot({ path: `${process.env.SHOT}/dash-m.png`, fullPage: true })
  } finally {
    await deleteFixtureAdmin(admin.id)
  }
})
