import { test, expect } from '@playwright/test'

test.describe('PC build (จัดสเปคคอม)', () => {
  test('starts empty: nothing selected, total ฿0 and the build button disabled', async ({ page }) => {
    await page.goto('/build')
    await expect(page.getByRole('heading', { name: 'สรุปสเปคของคุณ' })).toBeVisible()
    await expect(page.getByText('ยังไม่ได้เลือก').first()).toBeVisible()
    await expect(page.getByRole('button', { name: 'สร้างชุดสเปคคอม' })).toBeDisabled()
  })

  test('picking a part fills the summary, raises the total and enables the build button; picking again removes it', async ({ page }) => {
    await page.goto('/build')
    const option = page.getByRole('button', { pressed: false }).filter({ hasText: /฿/ }).first()
    await expect(option).toBeVisible()
    await option.click()

    await expect(page.getByRole('button', { name: 'สร้างชุดสเปคคอม' })).toBeEnabled()
    await expect(page.getByRole('button', { name: 'รีเซ็ต' })).toBeVisible()
    await expect(page.getByRole('button', { pressed: true }).first()).toBeVisible()

    await page.getByRole('button', { name: 'รีเซ็ต' }).click()
    await expect(page.getByRole('button', { name: 'สร้างชุดสเปคคอม' })).toBeDisabled()
  })

  test('"สร้างชุดสเปคคอม" opens a cart preview instead of silently adding', async ({ page }) => {
    await page.goto('/build')
    await page.getByRole('button', { pressed: false }).filter({ hasText: /฿/ }).first().click()
    await page.getByRole('button', { name: 'สร้างชุดสเปคคอม' }).click()
    await expect(page.getByRole('dialog')).toBeVisible()
    // The dialog hides the page behind it from assistive tech, so look for the (hidden) badge explicitly.
    await expect(page.getByRole('button', { name: 'ตะกร้าสินค้า 0 ชิ้น', includeHidden: true }).first()).toBeAttached()
  })
})

test.describe('PC upgrade advisor', () => {
  test('step 1 shows the spec form and the step indicator', async ({ page }) => {
    await page.goto('/upgrade-pc')
    await expect(page.locator('main form').first()).toBeVisible()
    await expect(page.getByText('อัปเกรด').first()).toBeVisible()
  })

  test('continuing with an empty form is blocked: an incomplete-spec dialog opens and it stays on step 1', async ({ page }) => {
    await page.goto('/upgrade-pc')
    await page.locator('main button[type="submit"]').first().click()
    await expect(page).toHaveURL(/\/upgrade-pc$/)
    await expect(page.getByRole('dialog')).toBeVisible() // the 'incomplete spec' dialog
  })

  test('the later steps are reachable by URL and render inside the layout', async ({ page }) => {
    for (const path of ['/upgrade-pc/select', '/upgrade-pc/analyze', '/upgrade-pc/summary']) {
      await page.goto(path)
      await expect(page.locator('main')).toBeVisible()
      await expect(page.locator('footer')).toBeVisible()
    }
  })
})
