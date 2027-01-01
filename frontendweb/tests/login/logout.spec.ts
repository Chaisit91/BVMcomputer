import { test, expect } from '@playwright/test'
import { signIn } from '../support/app'

test('signing out goes to the home page with an empty login popup, and only Google is offered beside it', async ({ page }) => {
  await page.goto('/')
  await signIn(page, 'pw-logout@test.local')
  await page.getByRole('button', { name: 'pw-logout@test.local' }).first().click()
  await page.getByRole('menuitem', { name: 'บัญชีของฉัน' }).click()
  await expect(page).toHaveURL(/\/account/)
  await page.getByRole('button', { name: 'pw-logout@test.local' }).first().click()
  await page.getByRole('menuitem', { name: 'ออกจากระบบ' }).click()

  // Nothing happens until it is confirmed; "ยกเลิก" keeps the customer signed in.
  const confirm = page.getByRole('dialog', { name: 'ต้องการออกจากระบบใช่ไหม?' })
  await confirm.getByRole('button', { name: 'ยกเลิก' }).click()
  await expect(confirm).toBeHidden()
  await expect(page).toHaveURL(/\/account/)
  await page.getByRole('button', { name: 'pw-logout@test.local' }).first().click()
  await page.getByRole('menuitem', { name: 'ออกจากระบบ' }).click()
  await confirm.getByRole('button', { name: 'ออกจากระบบ' }).click()

  const dialog = page.getByRole('dialog')
  await expect(dialog).toBeVisible()
  await expect(page).toHaveURL(/\/$/)
  await expect(dialog.locator('input[type="email"]')).toHaveValue('')
  await expect(dialog.locator('input[type="password"]')).toHaveValue('')
  await expect(dialog.getByText(/google/i).first()).toBeVisible()
  await expect(dialog.getByText(/facebook/i)).toHaveCount(0)
})

test('the account menu leads to the order history', async ({ page }) => {
  await page.goto('/')
  await signIn(page, 'pw-menu@test.local')
  await page.getByRole('button', { name: 'pw-menu@test.local' }).first().click()
  await page.getByRole('menuitem', { name: 'คำสั่งซื้อของฉัน' }).click()
  await expect(page).toHaveURL(/\/account\/orders$/)
})
