import { execFileSync } from 'node:child_process'
import { test, expect } from '@playwright/test'
import { loginAs } from './support/login'
import { createFixtureAdmin, createFixtureCustomer, deleteFixtureAdmin, deleteFixtureCustomer, prisma } from './support/fixtures'

test('every text in the admin has English', () => {
  // Fails with the list of missing texts; add them to src/i18n/en.json.
  execFileSync(process.execPath, ['scripts/i18n-extract.cjs'])
})

test('switching language changes the whole admin at once, is remembered, and never touches what people wrote', async ({ page, context }) => {
  const admin = await createFixtureAdmin('sales_staff')
  const customer = await createFixtureCustomer()
  try {
    const chat = await prisma.chatConversation.create({ data: { customerId: customer.id } })
    // A customer's message that is word for word one of our buttons.
    await prisma.chatMessage.create({ data: { conversationId: chat.id, sender: 'customer', content: 'ยกเลิก' } })
    await loginAs(context, admin.id, admin.role)
    await page.goto('/manage/coupons')
    await expect(page.getByRole('heading', { name: 'จัดการโค้ดส่วนลด' })).toBeVisible()

    await page.getByRole('button', { name: 'English' }).first().click()
    await expect(page.getByRole('heading', { name: 'Discount codes' })).toBeVisible()
    await expect(page.getByPlaceholder('Search discount codes...')).toBeVisible()
    await expect(page.getByRole('link', { name: 'Add discount code' })).toBeVisible()
    await expect(page.locator('html')).toHaveAttribute('lang', 'en')

    // Still English after a reload; form errors and dates follow, with the Gregorian year.
    await page.goto('/manage/coupons/new')
    await page.getByRole('button', { name: 'Add discount code' }).click()
    await expect(page.getByText('Please enter the discount')).toBeVisible()
    await expect(page.locator('#coupon-start')).toHaveValue(new RegExp(`/${new Date().getFullYear()} `))

    await page.goto(`/manage/chats/${chat.id}`)
    await expect(page.locator('section').getByText('ยกเลิก', { exact: true })).toBeVisible()

    await page.getByRole('button', { name: 'ภาษาไทย' }).first().click()
    await expect(page.getByRole('heading', { name: 'แชทลูกค้า' })).toBeVisible()
  } finally {
    await deleteFixtureCustomer(customer.id)
    await deleteFixtureAdmin(admin.id)
  }
})
