import { test, expect } from '@playwright/test'
import { signIn } from '../support/app'

const CATEGORIES = ['cpu', 'gpu', 'motherboard', 'ram', 'storage', 'psu', 'case', 'cooling', 'desktop-pc', 'pc-sets']

test.describe('Category listing pages', () => {
  for (const slug of CATEGORIES) {
    test(`/category/${slug} loads with a title, a product count and no skeleton left`, async ({ page }) => {
      await page.goto(`/category/${slug}`)
      await expect(page.getByRole('heading', { level: 1 }).last()).toBeVisible()
      await expect(page.getByText(/จำนวน \d+ รายการ/)).toBeVisible()
      await expect(page.locator('[data-page-loading]')).toHaveCount(0)
    })
  }

  test('the sort select reorders by price (low → high, then high → low)', async ({ page }) => {
    await page.goto('/category/case')
    await expect(page.getByText(/จำนวน [1-9]\d* รายการ/)).toBeVisible()
    const prices = async () =>
      (await page.locator('main').innerText()).match(/฿[\d,]+/g)?.map((p) => Number(p.replace(/[฿,]/g, ''))) ?? []

    await page.locator('select').first().selectOption('price-asc')
    const asc = await prices()
    expect(asc.length).toBeGreaterThan(2)
    expect(asc.slice(0, 3)).toEqual([...asc.slice(0, 3)].sort((a, b) => a - b))

    await page.locator('select').first().selectOption('price-desc')
    const desc = await prices()
    expect(desc.slice(0, 3)).toEqual([...desc.slice(0, 3)].sort((a, b) => b - a))
  })

  test('the price filter narrows the count and "ล้างตัวกรอง" restores it', async ({ page }) => {
    await page.goto('/category/case')
    await expect(page.getByText(/จำนวน [1-9]\d* รายการ/)).toBeVisible()
    const count = async () => Number((await page.getByText(/จำนวน \d+ รายการ/).innerText()).match(/\d+/)?.[0])
    const all = await count()

    await page.locator('input[type="number"]').nth(1).fill('2000')
    await expect.poll(count).toBeLessThan(all)

    await page.getByRole('button', { name: 'ล้างตัวกรอง' }).click()
    await expect.poll(count).toBe(all)
  })

  test('the grid / list view toggle switches and keeps one pressed', async ({ page }) => {
    await page.goto('/category/cpu')
    await page.getByRole('button', { name: 'มุมมองรายการ' }).click()
    await expect(page.getByRole('button', { name: 'มุมมองรายการ' })).toHaveAttribute('aria-pressed', 'true')
    await expect(page.getByRole('button', { name: 'มุมมองตาราง' })).toHaveAttribute('aria-pressed', 'false')
  })

  test('a product card opens its detail page', async ({ page }) => {
    await page.goto('/category/case')
    await page.getByRole('link', { name: /CORSAIR 4000D Airflow/ }).first().click()
    await expect(page).toHaveURL(/\/product\/case\/case1$/)
    await expect(page.getByRole('button', { name: 'ซื้อเลย' })).toBeVisible()
  })

  test('"เพิ่ม … ลงตะกร้า" on a card adds it to the cart without leaving the list', async ({ page }) => {
    await page.goto('/category/case')
    await signIn(page) // buying needs an account
    await page.getByRole('button', { name: /เพิ่ม CORSAIR 4000D Airflow ลงตะกร้า/ }).first().click()
    await expect(page.getByRole('button', { name: 'ตะกร้าสินค้า 1 ชิ้น' }).first()).toBeVisible()
    await expect(page).toHaveURL(/\/category\/case$/)
  })
})

test.describe('Search', () => {
  test('the header search goes to /search?q= and shows matching products', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('searchbox', { name: 'ค้นหาสินค้า' }).fill('corsair')
    await page.getByRole('searchbox', { name: 'ค้นหาสินค้า' }).press('Enter')
    await expect(page).toHaveURL(/\/search\?q=corsair/i)
    await expect(page.getByRole('heading', { level: 1 })).toContainText('corsair')
    await expect(page.getByText(/พบ \d+ รายการ/)).toBeVisible()
  })

  test('fewer than 2 characters asks for more', async ({ page }) => {
    await page.goto('/search?q=a')
    await expect(page.getByText('พิมพ์อย่างน้อย 2 ตัวอักษรเพื่อค้นหาสินค้า')).toBeVisible()
  })

  test('a query with no match shows the empty state', async ({ page }) => {
    await page.goto('/search?q=zzzzzzqq')
    await expect(page.getByText(/ไม่พบสินค้าสำหรับ/)).toBeVisible()
  })

  test('changing the search while on the page runs the new search (Back returns to the old one)', async ({ page }) => {
    await page.goto('/search?q=corsair')
    await expect(page.getByText(/พบ \d+ รายการ/)).toBeVisible()
    await page.getByRole('searchbox', { name: 'ค้นหาสินค้า' }).fill('zzzzzzqq')
    await page.getByRole('searchbox', { name: 'ค้นหาสินค้า' }).press('Enter')
    await expect(page.getByText(/ไม่พบสินค้าสำหรับ/)).toBeVisible()
    await page.goBack()
    await expect(page.getByText(/พบ \d+ รายการ/)).toBeVisible()
  })
})

test.describe('Static and info pages', () => {
  for (const path of ['/', '/articles', '/services', '/help', '/privacy-policy', '/terms']) {
    test(`${path} renders inside the layout with header and footer`, async ({ page }) => {
      await page.goto(path)
      await expect(page.getByRole('navigation', { name: 'เมนูหลัก' })).toBeVisible()
      await expect(page.locator('main')).toBeVisible()
      await expect(page.locator('footer')).toBeVisible()
    })
  }

  test('the home page shows the category pills and product sections', async ({ page }) => {
    await page.goto('/')
    await expect(page.locator('main a[href^="/category/"]').first()).toBeVisible()
  })
})
