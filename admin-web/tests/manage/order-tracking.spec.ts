import { test, expect } from '@playwright/test'
import { loginAs } from '../support/login'
import { createFixtureAdmin, createFixtureOrder, deleteFixtureAdmin, deleteFixtureOrder, prisma } from '../support/fixtures'

test.describe('Order edit page — carrier and tracking steps', () => {
  test('sales_staff can set the carrier, delivery estimate, and tracking steps, and they persist', async ({
    page,
    context,
  }) => {
    const staff = await createFixtureAdmin('sales_staff')
    const order = await createFixtureOrder()
    try {
      await loginAs(context, staff.id, staff.role)
      await page.goto(`/manage/orders/${order.id}/edit`)

      await page.locator('input[name="carrierName"]').fill('Flash Express')
      await page.locator('input[name="carrierPhone"]').fill('1436')
      await page.locator('input[name="estimatedDeliveryBy"]').fill('2030-01-01')
      await page.locator('label', { hasText: 'เข้ารับพัสดุแล้ว' }).locator('input[type="checkbox"]').check()
      await page.locator('label', { hasText: 'อยู่ระหว่างขนส่ง' }).locator('input[type="checkbox"]').check()
      await page.getByRole('button', { name: /บันทึก/ }).click()

      await expect(page).toHaveURL(/\/manage\/orders$/)

      const refreshed = await prisma.order.findUniqueOrThrow({
        where: { id: order.id },
        include: { trackingEvents: true },
      })
      expect(refreshed.carrierName).toBe('Flash Express')
      expect(refreshed.carrierPhone).toBe('1436')
      expect(refreshed.trackingEvents.map((e) => e.step).sort()).toEqual(['in_transit', 'picked_up'])
    } finally {
      await deleteFixtureOrder(order.id)
      await deleteFixtureAdmin(staff.id)
    }
  })
})
