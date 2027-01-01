import { test, expect, type Page } from '@playwright/test'
import { PRODUCT_URL, buyNow, goTo, signIn } from '../support/app'

// A shared computer: nothing of one customer's may be left for the next.

async function logOut(page: Page, email: string) {
  await page.getByRole('button', { name: email }).first().click()
  await page.getByRole('menuitem', { name: 'ออกจากระบบ' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'ออกจากระบบ' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'ปิด', exact: true }).click()
}

test('logging out drops the buy-now item and the saved PC build', async ({ page }) => {
  await page.goto('/')
  await signIn(page, 'first@test.local')
  await buyNow(page)
  await page.evaluate(() => sessionStorage.setItem('bvm.build', '{"cpu":"x"}'))
  await logOut(page, 'first@test.local')
  expect(await page.evaluate(() => sessionStorage.getItem('bvm.build'))).toBeNull()

  await signIn(page, 'second@test.local')
  await goTo(page, '/checkout')
  await expect(page.getByText('ยังไม่มีสินค้าสำหรับชำระเงิน')).toBeVisible()
})

test('a reply that arrives after the customer left is thrown away', async ({ page }) => {
  await page.goto(PRODUCT_URL)
  await signIn(page)
  const seen = await page.evaluate(async () => {
    const { store } = await import(/* @vite-ignore */ '/src/app/store.ts' as string)
    const meta = (requestStatus: string) => ({ requestId: 'late', requestStatus, arg: undefined })
    store.dispatch({ type: 'wishlist/fetch/pending', meta: meta('pending') })
    store.dispatch({ type: 'auth/sessionExpired' })
    store.dispatch({
      type: 'wishlist/fetch/fulfilled',
      meta: meta('fulfilled'),
      payload: { data: [{ category: 'case', productId: 'theirs', addedAt: '2026-01-01' }], source: 'demo' },
    })
    return store.getState().wishlist.entries.length
  })
  expect(seen).toBe(0)
})

test('logging out in one tab signs the other tab out', async ({ page, context }) => {
  await page.goto('/')
  // "Remember me", so the second tab shares the sign-in (the mock backend has no cookie to ask about).
  await page.getByRole('button', { name: 'เข้าสู่ระบบ' }).first().click()
  const dialog = page.getByRole('dialog')
  await dialog.locator('input[type="email"]').fill('tabs@test.local')
  await dialog.locator('input[type="password"]').fill('secret123')
  await dialog.locator('input[type="checkbox"]').check()
  await dialog.locator('button[type="submit"]').click()
  await expect(dialog).toBeHidden()
  const other = await context.newPage()
  await other.goto('/')
  await expect(other.getByRole('button', { name: 'tabs@test.local' }).first()).toBeVisible()
  await logOut(page, 'tabs@test.local')
  await expect(other.getByRole('button', { name: 'tabs@test.local' })).toHaveCount(0)
})
