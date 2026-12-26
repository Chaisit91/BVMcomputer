import { test, expect } from '@playwright/test'
import { goTo, signIn } from '../support/app'

test.describe('ที่อยู่: จังหวัด → อำเภอ/เขต → ตำบล/แขวง → รหัสไปรษณีย์', () => {
  test('แต่ละช่องแสดงเฉพาะตัวเลือกที่อยู่ในช่องก่อนหน้า และเติมรหัสไปรษณีย์ให้เอง', async ({ page }) => {
    await page.goto('/')
    await signIn(page)
    await goTo(page, '/account/addresses')
    await page.getByRole('button', { name: 'เพิ่มที่อยู่' }).click()
    const modal = page.getByRole('dialog')
    const province = modal.locator('select[name="province"]')
    const district = modal.locator('select[name="district"]')
    const subdistrict = modal.locator('select[name="subdistrict"]')

    // Nothing below the province can be chosen until the province is.
    await expect(district).toBeDisabled()
    await expect(subdistrict).toBeDisabled()

    await province.selectOption('เชียงใหม่')
    await expect(modal.locator('label', { hasText: /^อำเภอ/ })).toBeVisible()
    await expect(district.locator('option', { hasText: 'เมืองเชียงใหม่' })).toHaveCount(1)
    await expect(district.locator('option', { hasText: 'บางรัก' })).toHaveCount(0)

    await district.selectOption('เมืองเชียงใหม่')
    await expect(subdistrict.locator('option', { hasText: 'ศรีภูมิ' })).toHaveCount(1)
    await subdistrict.selectOption('ศรีภูมิ')
    await expect(modal.locator('[name="postalCode"]')).toHaveValue('50200')

    // Bangkok uses เขต / แขวง, and changing the province clears everything below it.
    await province.selectOption('กรุงเทพมหานคร')
    await expect(modal.locator('label', { hasText: /^เขต/ })).toBeVisible()
    await expect(district).toHaveValue('')
    await expect(subdistrict).toHaveValue('')
    await expect(modal.locator('[name="postalCode"]')).toHaveValue('')
  })
})
