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

      const submit = page.getByRole('button', { name: 'เพิ่มโค้ดส่วนลด' })
      await submit.click()
      await expect(page.getByText('กรุณาระบุมูลค่าส่วนลด')).toBeVisible()
      await expect(page.getByText('กรุณาระบุวันและเวลาสิ้นสุด')).toBeVisible()

      await page.getByPlaceholder('เช่น SAVE100').fill(code.toLowerCase())
      await expect(page.getByPlaceholder('เช่น SAVE100')).toHaveValue(code)
      await page.getByText('ลดเป็นเปอร์เซ็นต์').click()
      await page.getByLabel(/ลดกี่เปอร์เซ็นต์/).fill('10')
      await page.getByLabel(/ลดสูงสุดไม่เกิน/).fill('200')
      await page.getByLabel(/ยอดซื้อขั้นต่ำ/).fill('500')
      await page.getByLabel('ใช้ได้ทั้งหมด (ครั้ง)').fill('50')
      // Time as well as date, in the shop's own time.
      await page.locator('#coupon-start').fill('01/01/2563 09:30')
      await page.locator('#coupon-start').press('Tab')
      await page.locator('#coupon-end').fill('31/12/2575 18:15')
      await page.locator('#coupon-end').press('Tab')

      // The example works out the same discount as the real checkout.
      await page.getByLabel(/ลองคิดจากยอดสินค้า/).fill('3000')
      await expect(page.getByText('-฿200')).toBeVisible()
      await expect(page.getByText('฿2,800')).toBeVisible()
      await submit.click()

      await expect(page).toHaveURL(/\/manage\/coupons$/)
      await expect(page.getByText(code)).toBeVisible()

      const created = await prisma.coupon.findUniqueOrThrow({ where: { code } })
      couponId = created.id
      expect(created.discountType).toBe('percent')
      expect(Number(created.discountValue)).toBe(10)
      expect(Number(created.maxDiscount)).toBe(200)
      expect([created.usageLimit, created.perCustomerLimit]).toEqual([50, 1])
      expect(created.startDate.getTime()).toBe(new Date(2020, 0, 1, 9, 30).getTime())
      expect(created.endDate.getTime()).toBe(new Date(2032, 11, 31, 18, 15).getTime())

      // below min subtotal -> invalid
      const api = await playwrightRequest.newContext()
      const belowMin = await api.post(VALIDATE_URL, { data: { code, subtotal: 100 } })
      expect((await belowMin.json()).valid).toBe(false)

      // 10% of 3000 = 300, capped at maxDiscount 200
      const aboveMin = await api.post(VALIDATE_URL, { data: { code, subtotal: 3000 } })
      const result = await aboveMin.json()
      expect(result.valid).toBe(true)
      expect(result.discount).toBe(200)

      // The same code again is refused beside the field; editing keeps the times.
      await page.goto('/manage/coupons/new')
      await page.getByPlaceholder('เช่น SAVE100').fill(code)
      await page.getByLabel(/ลดกี่บาท/).fill('50')
      await page.getByRole('button', { name: '7 วัน', exact: true }).click()
      await page.getByRole('button', { name: 'เพิ่มโค้ดส่วนลด' }).click()
      await expect(page.getByText('มีโค้ดนี้อยู่แล้ว กรุณาใช้ชื่ออื่น')).toBeVisible()

      await page.goto(`/manage/coupons/${couponId}/edit`)
      await expect(page.locator('#coupon-end')).toHaveValue(/18:15/)
      await page.getByLabel(/ลดกี่เปอร์เซ็นต์/).fill('15')
      await page.getByRole('button', { name: 'บันทึกการเปลี่ยนแปลง' }).click()
      await expect(page).toHaveURL(/\/manage\/coupons$/)
      const edited = await prisma.coupon.findUniqueOrThrow({ where: { id: couponId } })
      expect([Number(edited.discountValue), edited.endDate.getTime()]).toEqual([15, created.endDate.getTime()])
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
