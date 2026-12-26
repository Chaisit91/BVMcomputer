import { test, expect } from '@playwright/test'
import { loginAs } from '../support/login'
import { createFixtureAdmin, deleteFixtureAdmin, prisma } from '../support/fixtures'

test('super_admin suspends an account from the list, and deletes it only after confirming', async ({ page, context }) => {
  const boss = await createFixtureAdmin('super_admin')
  const staff = await createFixtureAdmin('sales_staff')
  const saved = () => prisma.adminAccount.findUnique({ where: { id: staff.id } })
  try {
    await loginAs(context, boss.id, boss.role)
    await page.goto('/admins')
    await page.getByPlaceholder('ค้นหาด้วยชื่อ หรือ อีเมล...').fill(staff.email)
    const row = page.getByRole('row', { name: new RegExp(staff.email) })
    const answer = (name: RegExp) => page.getByRole('dialog').or(page.getByRole('alertdialog')).getByRole('button', { name }).click()

    await row.getByRole('button', { name: /ระงับ/ }).click()
    await answer(/ยืนยัน|ตกลง/)
    await expect.poll(async () => (await saved())?.status).toBe('inactive')

    await row.getByRole('button', { name: /ลบ/ }).click()
    await answer(/ยกเลิก/)
    expect(await saved()).not.toBeNull()
    await row.getByRole('button', { name: /ลบ/ }).click()
    await answer(/ยืนยัน|ตกลง|ลบ/)
    await expect(row).toHaveCount(0)
    expect(await saved()).toBeNull()
  } finally {
    await deleteFixtureAdmin(staff.id)
    await deleteFixtureAdmin(boss.id)
  }
})
