import { test, expect } from '@playwright/test'
import { loginAs } from '../support/login'
import { createFixtureAdmin, createFixtureCustomer, deleteFixtureAdmin, deleteFixtureCustomer, prisma } from '../support/fixtures'

test.describe('Custom build — convert to order (no-login payment path)', () => {
  test('converting creates a real payable Order linked to the same customer, and a second conversion is blocked', async ({ page, context }) => {
    const admin = await createFixtureAdmin('inventory_manager')
    const customer = await createFixtureCustomer()
    const suffix = Date.now().toString()

    const product = await prisma.product.create({
      data: {
        category: 'cpu',
        sku: `PW-CONV-${suffix}`,
        name: `PW Conv CPU ${suffix}`,
        sellingPrice: 1000,
        stock: 3,
        status: 'active',
        cpu: {
          create: {
            series: 'x', processorLine: 'x', socket: 'AM5', processorNumber: 'x', cores: 1, threads: 1,
            baseFrequencyGhz: 1, maxTurboFrequencyGhz: 1, l2CacheMb: 1, l3CacheMb: 1, graphics: 'x',
            tdpWatts: 1, maxTdpWatts: 1, warrantyMonths: 12,
          },
        },
      },
    })

    const build = await prisma.customBuild.create({
      data: {
        orderNo: `PW-ORDNO-${suffix}`,
        customerId: customer.id,
        customerNameSnapshot: customer.fullName,
        components: { create: [{ slot: 'cpu', productId: product.id, price: 1500 }] },
      },
    })

    let orderId: string | undefined
    try {
      await loginAs(context, admin.id, admin.role)
      await page.goto(`/inventory/custom-build/${build.id}/edit`)

      await page.getByRole('button', { name: 'สร้างคำสั่งซื้อให้ลูกค้า' }).click()
      await page.getByRole('button', { name: 'ยืนยันสร้างคำสั่งซื้อ' }).click()

      await expect(page.getByText('สร้างคำสั่งซื้อสำเร็จ')).toBeVisible({ timeout: 20_000 })
      await expect(page.locator('span.text-rose-500', { hasText: '฿1,500' })).toBeVisible()

      const updatedBuild = await prisma.customBuild.findUniqueOrThrow({ where: { id: build.id } })
      expect(updatedBuild.orderId).toBeTruthy()
      orderId = updatedBuild.orderId!

      const order = await prisma.order.findUniqueOrThrow({ where: { id: orderId }, include: { items: true } })
      expect(order.customerId).toBe(customer.id)
      expect(order.customerPhone).toBe(customer.phone)
      expect(order.items).toHaveLength(1)
      expect(Number(order.items[0].unitPrice)).toBe(1500)
      expect((await prisma.product.findUniqueOrThrow({ where: { id: product.id } })).stock).toBe(2)

      // reload — the page should now offer a link to the order, not the convert button again
      await page.goto(`/inventory/custom-build/${build.id}/edit`)
      await expect(page.getByText(/^สร้างคำสั่งซื้อแล้ว ลูกค้าเห็น/)).toBeVisible()
      await expect(page.getByRole('button', { name: 'สร้างคำสั่งซื้อให้ลูกค้า' })).toHaveCount(0)
    } finally {
      if (orderId) await prisma.order.delete({ where: { id: orderId } })
      await prisma.customBuild.deleteMany({ where: { id: build.id } })
      await prisma.product.delete({ where: { id: product.id } })
      await deleteFixtureCustomer(customer.id)
      await deleteFixtureAdmin(admin.id)
    }
  })
})
