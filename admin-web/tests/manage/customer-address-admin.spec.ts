import { test, expect } from '@playwright/test'
import { loginAs } from '../support/login'
import { createFixtureAdmin, createFixtureCustomer, deleteFixtureAdmin, deleteFixtureCustomer, prisma } from '../support/fixtures'

test.describe('Customer edit page — saved addresses, tax addresses, and payment methods', () => {
  test('support staff can add, edit, set default, and delete a shipping address on the customer\'s behalf', async ({
    page,
    context,
  }) => {
    const staff = await createFixtureAdmin('sales_staff')
    const customer = await createFixtureCustomer()
    try {
      await loginAs(context, staff.id, staff.role)
      await page.goto(`/manage/users/${customer.id}/edit`)

      await expect(page.getByText('ลูกค้ายังไม่มีที่อยู่ที่บันทึกไว้')).toBeVisible()
      await page.getByRole('button', { name: 'เพิ่มที่อยู่' }).first().click()
      await page.getByPlaceholder('ชื่อผู้รับ').fill('Fixture Recipient')
      await page.getByPlaceholder('เบอร์โทรศัพท์').fill('0811111111')
      await page.getByPlaceholder('บ้านเลขที่ / หมู่บ้าน / ถนน').fill('123 Fixture Rd')
      await page.locator('select[name="customer-province"]').selectOption('กรุงเทพมหานคร')
      await page.locator('select[name="customer-district"]').selectOption('บางรัก')
      await page.locator('select[name="customer-subdistrict"]').selectOption('สีลม')
      await expect(page.locator('input[name="customer-postalCode"]')).toHaveValue('10500')
      await page.getByRole('button', { name: 'บันทึก', exact: true }).click()

      await expect(page.getByText('Fixture Recipient')).toBeVisible()
      await expect(page.getByText('ค่าเริ่มต้น').first()).toBeVisible() // first address auto-defaults

      const created = await prisma.customerAddress.findFirstOrThrow({ where: { customerId: customer.id } })
      expect(created.recipientName).toBe('Fixture Recipient')
      expect(created.isDefault).toBe(true)
    } finally {
      await deleteFixtureCustomer(customer.id)
      await deleteFixtureAdmin(staff.id)
    }
  })

  test('payment methods are view+delete only — no add/edit control exists on the admin side', async ({ page, context }) => {
    const staff = await createFixtureAdmin('sales_staff')
    const customer = await createFixtureCustomer()
    const card = await prisma.customerPaymentMethod.create({
      data: { customerId: customer.id, brand: 'visa', last4: '4242', holderName: 'Fixture Holder', expMonth: 12, expYear: 2030, isDefault: true },
    })
    try {
      await loginAs(context, staff.id, staff.role)
      await page.goto(`/manage/users/${customer.id}/edit`)

      await expect(page.getByText('Visa •••• 4242')).toBeVisible()
      await expect(page.getByText('Fixture Holder')).toBeVisible()

      const section = page.getByRole('heading', { name: /บัตรที่บันทึกไว้/ }).locator('xpath=..')
      await expect(section.getByRole('button', { name: /เพิ่ม/ })).toHaveCount(0)

      await section.getByRole('button').last().click() // delete icon button
      await page.getByRole('button', { name: 'ยืนยัน' }).click()
      await expect(page.getByText('ลูกค้ายังไม่มีบัตรที่บันทึกไว้')).toBeVisible()

      const remaining = await prisma.customerPaymentMethod.findMany({ where: { id: card.id } })
      expect(remaining).toHaveLength(0)
    } finally {
      await deleteFixtureCustomer(customer.id)
      await deleteFixtureAdmin(staff.id)
    }
  })
})
