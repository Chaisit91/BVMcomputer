import { test, expect } from '@playwright/test'
import { loginAs } from '../support/login'
import { createFixtureAdmin, deleteFixtureAdmin, prisma } from '../support/fixtures'

test('staff can open and save a customer request that has no parts picked yet', async ({ page, context }) => {
  const admin = await createFixtureAdmin('inventory_manager')
  const orderNo = `PW-BLD-${Date.now()}`
  const build = await prisma.customBuild.create({ data: { orderNo, customerNameSnapshot: 'PW Request', requestedByCustomer: true, notes: 'งบประมาณ: 25,000 บาท' } })
  try {
    await loginAs(context, admin.id, admin.role)
    await page.goto('/inventory/custom-build')
    await expect(page.getByRole('row', { name: new RegExp(orderNo) })).toContainText('฿0')
    await page.goto(`/inventory/custom-build/${build.id}/edit`)
    await expect(page.locator('textarea[name="notes"]')).toHaveValue('งบประมาณ: 25,000 บาท')
    await expect(page.getByText(/\bNaN\b/)).toHaveCount(0)
    await expect(page.getByText('คำขอจากลูกค้า: PW Request')).toBeVisible()
    await expect(page.getByText(/ลูกค้าไม่ได้เลือกชิ้นส่วนมา/)).toBeVisible()
    await page.locator('select[name="status"]').selectOption('in_progress')
    await page.getByRole('button', { name: /บันทึก/ }).click()
    await expect(page).toHaveURL(/\/inventory\/custom-build$/)
    expect((await prisma.customBuild.findUniqueOrThrow({ where: { id: build.id } })).status).toBe('in_progress')
  } finally {
    await prisma.customBuild.deleteMany({ where: { id: build.id } })
    await deleteFixtureAdmin(admin.id)
  }
})
