import { test, expect } from '@playwright/test'
import { loginAs } from '../support/login'
import { signSessionToken } from '../support/jwt'
import { createFixtureAdmin, deleteFixtureAdmin, prisma } from '../support/fixtures'

test('the orders department runs builds and upgrades end to end, but cannot change products or see cost prices', async ({ page, context }) => {
  const staff = await createFixtureAdmin('sales_staff')
  const s = Date.now()
  const product = await prisma.product.create({
    data: { sku: `PW-SALES-${s}`, name: `PW Sales Case ${s}`, brand: 'PW', category: 'case', sellingPrice: 1500, costPrice: 900, stock: 3, status: 'inactive' },
  })
  const build = await prisma.customBuild.create({ data: { orderNo: `PW-SB-${s}`, customerNameSnapshot: 'PW Sales Buyer', requestedByCustomer: true } })
  try {
    await loginAs(context, staff.id, staff.role)
    await page.goto('/dashboard')
    await page.getByRole('link', { name: 'จัดสเปคคอม' }).first().click()
    await expect(page).toHaveURL(/\/inventory\/custom-build$/)
    await expect(page.getByRole('row', { name: new RegExp(build.orderNo) })).toBeVisible({ timeout: 20_000 })
    await page.goto('/inventory/computer-upgrade')
    await expect(page.getByRole('heading', { name: 'จัดการอัพเกรดคอมพิวเตอร์' })).toBeVisible()

    // Choosing a part works, with the shop's price.
    await page.goto(`/inventory/custom-build/${build.id}/edit`)
    await expect(page.locator('option', { hasText: product.name })).toHaveCount(1, { timeout: 20_000 })

    const headers = { Cookie: `bvm_session=${signSessionToken(staff.id, staff.role)}` }
    const api = 'http://localhost:8080/api'
    const one = await (await page.request.get(`${api}/cases/${product.id}`, { headers })).json()
    expect(Number(one.sellingPrice)).toBe(1500)
    expect(one.costPrice).toBeUndefined()
    const list = await (await page.request.get(`${api}/cases`, { headers })).json()
    expect(list.every((row: object) => !('costPrice' in row))).toBe(true)
    expect((await page.request.put(`${api}/cases/${product.id}`, { headers, data: { sellingPrice: 1 } })).status()).toBe(403)
    expect((await page.request.delete(`${api}/cases/${product.id}`, { headers })).status()).toBe(403)

    await page.goto('/inventory/cpu')
    await expect(page.getByText('ไม่มีสิทธิ์เข้าถึงหน้านี้')).toBeVisible()
  } finally {
    await prisma.customBuild.delete({ where: { id: build.id } })
    await prisma.product.delete({ where: { id: product.id } })
    await deleteFixtureAdmin(staff.id)
  }
})
