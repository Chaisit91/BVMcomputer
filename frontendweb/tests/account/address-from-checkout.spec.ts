import { test, expect } from '@playwright/test'
import { buyNow, signIn } from '../support/app'

test.describe('Add a shipping address from checkout', () => {
  test('empty state → account page with the add modal open → save → back at checkout with the address chosen', async ({ page }) => {
    await page.goto('/')
    await signIn(page)
    await buyNow(page)

    // No saved address yet → the empty state with its add button.
    await page.getByRole('button', { name: /เพิ่มที่อยู่จัดส่ง/ }).first().click()

    // Lands on Account > addresses and the modal is already open (no second click on "+ เพิ่มที่อยู่").
    await expect(page).toHaveURL(/\/account\/addresses/)
    const modal = page.getByRole('dialog')
    await expect(modal.getByText('เพิ่มที่อยู่สำหรับจัดส่ง')).toBeVisible()

    await modal.getByLabel(/ชื่อ-นามสกุลผู้รับ/).fill('ทดสอบ ระบบ')
    await modal.getByPlaceholder('08X-XXX-XXXX').fill('0812345678')
    await modal.getByPlaceholder(/เช่น 36\/134/).fill('99 ถนนทดสอบ')
    await modal.locator('select[name="province"]').selectOption('กรุงเทพมหานคร')
    await modal.locator('select[name="district"]').selectOption('บางรัก')
    await modal.locator('select[name="subdistrict"]').selectOption('สีลม')
    await expect(modal.locator('[name="postalCode"]')).toHaveValue('10500')
    await modal.getByRole('button', { name: 'บันทึกที่อยู่' }).click()

    // Saved → straight back to checkout, showing the new address.
    await expect(page).toHaveURL(/\/checkout$/)
    await expect(page.getByText('ทดสอบ ระบบ')).toBeVisible()
    await expect(page.getByText(/99 ถนนทดสอบ/)).toBeVisible()
  })

  test('an empty form is not saved', async ({ page }) => {
    await page.goto('/')
    await signIn(page)
    await page.goto('/account/addresses')
    await page.getByRole('button', { name: /เพิ่มที่อยู่/ }).first().click()
    const modal = page.getByRole('dialog')
    await modal.getByRole('button', { name: 'บันทึกที่อยู่' }).click()
    await expect(modal).toBeVisible()
    await expect(modal.getByRole('alert').first()).toBeVisible()
  })
})
