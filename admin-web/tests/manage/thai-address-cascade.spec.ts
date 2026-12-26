import { test, expect } from '@playwright/test'
import { loginAs } from '../support/login'
import { createFixtureAdmin, deleteFixtureAdmin } from '../support/fixtures'

test('ฟอร์มเพิ่มผู้ใช้: เลือกจังหวัดแล้วอำเภอ/ตำบลกรองตามจังหวัด และเติมรหัสไปรษณีย์ให้เอง', async ({ page, context }) => {
  const staff = await createFixtureAdmin('sales_staff')
  try {
    await loginAs(context, staff.id, staff.role)
    await page.goto('/manage/users/new')
    const province = page.locator('select[name="address-province"]')
    const district = page.locator('select[name="address-district"]')
    const subdistrict = page.locator('select[name="address-subdistrict"]')

    await expect(district).toBeDisabled()
    await province.selectOption('เชียงใหม่')
    await expect(district.locator('option', { hasText: 'เมืองเชียงใหม่' })).toHaveCount(1)
    await expect(district.locator('option', { hasText: 'บางรัก' })).toHaveCount(0)
    await district.selectOption('เมืองเชียงใหม่')
    await subdistrict.selectOption('ศรีภูมิ')
    await expect(page.locator('input[name="address-postalCode"]')).toHaveValue('50200')

    await province.selectOption('กรุงเทพมหานคร')
    await expect(district).toHaveValue('')
    await expect(subdistrict).toHaveValue('')
    await expect(page.locator('input[name="address-postalCode"]')).toHaveValue('')
  } finally {
    await deleteFixtureAdmin(staff.id)
  }
})
