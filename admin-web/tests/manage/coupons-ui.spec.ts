import { test, expect, request as playwrightRequest } from '@playwright/test'
import { loginAs } from '../support/login'
import { createFixtureAdmin, deleteFixtureAdmin, prisma } from '../support/fixtures'

const VALIDATE_URL = 'http://localhost:8080/api/public/coupons/validate'

test.describe('Coupon management — create, list, validate', () => {
  test('sales_staff can create a coupon through the form, and the public validate endpoint applies it correctly', async ({
    page,
    context,
  }) => {
    const staff = await createFixtureAdmin('sales_staff')
    const code = `PW${Date.now()}`
    let couponId: string | undefined
    try {
      await loginAs(context, staff.id, staff.role)
      await page.goto('/manage/coupons/new')

      await page.getByPlaceholder('เช่น SAVE100').fill(code)
      await page.locator('select[name="discountType"]').selectOption('percent')
      await page.locator('input[name="discountValue"]').fill('10')
      await page.locator('input[name="minSubtotal"]').fill('500')
      await page.getByPlaceholder('ไม่จำกัด').fill('200')
      await page.locator('input[name="startDate"]').fill('2020-01-01')
      await page.locator('input[name="endDate"]').fill('2030-01-01')
      await page.getByRole('button', { name: 'เพิ่มโค้ดส่วนลด' }).click()

      await expect(page).toHaveURL(/\/manage\/coupons$/)
      await expect(page.getByText(code)).toBeVisible()

      const created = await prisma.coupon.findUniqueOrThrow({ where: { code } })
      couponId = created.id
      expect(created.discountType).toBe('percent')
      expect(Number(created.discountValue)).toBe(10)
      expect(Number(created.maxDiscount)).toBe(200)

      // below min subtotal -> invalid
      const api = await playwrightRequest.newContext()
      const belowMin = await api.post(VALIDATE_URL, { data: { code, subtotal: 100 } })
      expect((await belowMin.json()).valid).toBe(false)

      // 10% of 3000 = 300, capped at maxDiscount 200
      const aboveMin = await api.post(VALIDATE_URL, { data: { code, subtotal: 3000 } })
      const result = await aboveMin.json()
      expect(result.valid).toBe(true)
      expect(result.discount).toBe(200)
    } finally {
      if (couponId) await prisma.coupon.deleteMany({ where: { id: couponId } })
      await deleteFixtureAdmin(staff.id)
    }
  })

  test('an unknown coupon code is rejected with a clear message', async () => {
    const api = await playwrightRequest.newContext()
    const res = await api.post(VALIDATE_URL, { data: { code: 'DOES-NOT-EXIST', subtotal: 1000 } })
    const result = await res.json()
    expect(result.valid).toBe(false)
    expect(result.message).toBeTruthy()
  })

  test('a non-sales role is forbidden from the coupon management pages', async ({ page, context }) => {
    const manager = await createFixtureAdmin('inventory_manager')
    try {
      await loginAs(context, manager.id, manager.role)
      await page.goto('/manage/coupons')
      await expect(page.getByText('ไม่มีสิทธิ์เข้าถึงหน้านี้')).toBeVisible()
    } finally {
      await deleteFixtureAdmin(manager.id)
    }
  })
})
