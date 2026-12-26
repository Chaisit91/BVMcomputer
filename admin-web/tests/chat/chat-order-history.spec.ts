import { test, expect } from '@playwright/test'
import { loginAs } from '../support/login'
import { createFixtureAdmin, createFixtureCustomer, deleteFixtureAdmin, deleteFixtureCustomer, prisma } from '../support/fixtures'

test('the chat sidebar lists the customer\'s own latest orders with date, real total and a link to each', async ({ page, context }) => {
  const admin = await createFixtureAdmin('sales_staff')
  const customer = await createFixtureCustomer()
  const other = await createFixtureCustomer()
  const s = Date.now()
  const base = { customerName: 'PW', customerPhone: '0', shippingAddress: '-', subdistrict: '-', district: '-', province: '-', postalCode: '-', paymentMethod: 'qr' }
  const day = 24 * 60 * 60 * 1000
  const ids: string[] = []
  try {
    const conversation = await prisma.chatConversation.create({ data: { customerId: customer.id } })
    // 6 orders for this customer (oldest first) — only the newest 5 are shown; the first has shipping and a discount.
    for (let i = 0; i < 6; i++) {
      const order = await prisma.order.create({
        data: {
          orderCode: `PW-CH${i}-${s}`, ...base, customerId: customer.id, createdAt: new Date(s - (6 - i) * day),
          shippingFee: i === 5 ? 50 : 0, discount: i === 5 ? 100 : 0,
          items: { create: [{ name: 'PW item', category: 'case', quantity: 2, unitPrice: 1000 }] },
        },
      })
      ids.push(order.id)
    }
    const foreign = await prisma.order.create({ data: { orderCode: `PW-FOREIGN-${s}`, ...base, customerId: other.id } })
    ids.push(foreign.id)

    await loginAs(context, admin.id, admin.role)
    await page.goto(`/manage/chats/${conversation.id}`)
    const panel = page.getByRole('complementary')
    await expect(panel.getByText('ประวัติคำสั่งซื้อ')).toBeVisible()
    await expect(panel.getByRole('link', { name: /PW-CH/ })).toHaveCount(5)
    await expect(panel.getByRole('link', { name: `PW-CH0-${s}` })).toHaveCount(0) // the oldest one fell off
    await expect(panel.getByText(`PW-FOREIGN-${s}`)).toHaveCount(0) // someone else's order never shows
    // 2 x 1,000 + 50 shipping − 100 discount, the same figure as the orders list.
    await expect(panel.getByText('฿1,950')).toBeVisible()
    await expect(panel.getByText('฿2,000').first()).toBeVisible()

    await panel.getByRole('link', { name: `PW-CH5-${s}` }).click()
    await expect(page).toHaveURL(new RegExp(`/manage/orders/${ids[5]}/edit`))
  } finally {
    await prisma.order.deleteMany({ where: { id: { in: ids } } })
    await deleteFixtureCustomer(customer.id)
    await deleteFixtureCustomer(other.id)
    await deleteFixtureAdmin(admin.id)
  }
})
