import { test, expect } from '@playwright/test'
import { loginAs } from '../support/login'
import { createFixtureAdmin, deleteFixtureAdmin, prisma } from '../support/fixtures'

for (const [path, model, name] of [
  ['/inventory/custom-build', 'customBuild', 'จัดสเปค'],
  ['/inventory/computer-upgrade', 'computerUpgrade', 'อัพเกรด'],
] as const) {
  test(`${path}: ปุ่มลบในตารางถามยืนยันก่อน แล้วลบรายการนั้นรายการเดียว`, async ({ page, context }) => {
    const admin = await createFixtureAdmin('super_admin')
    const stamp = Date.now()
    const keep = `PW-KEEP-${stamp}`
    const drop = `PW-DROP-${stamp}`
    const data = (n: string) =>
      model === 'customBuild'
        ? { orderNo: `PW-${n}`, customerNameSnapshot: n }
        : { customerNameSnapshot: n, customerPhone: '0811111111' }
    const db = prisma[model] as unknown as {
      create: (a: { data: unknown }) => Promise<{ id: string }>
      count: (a: { where: unknown }) => Promise<number>
      deleteMany: (a: { where: unknown }) => Promise<unknown>
    }
    const nameField = 'customerNameSnapshot'
    const a = await db.create({ data: data(keep) })
    const b = await db.create({ data: data(drop) })
    try {
      await loginAs(context, admin.id, admin.role)
      await page.goto(path)
      const row = (n: string) => page.getByRole('row', { name: new RegExp(n) })
      await expect(row(drop)).toBeVisible()

      // Say no → nothing is deleted.
      await row(drop).getByRole('button', { name: `ลบรายการของ ${drop}` }).click()
      await expect(page.getByText(`ยืนยันการลบรายการ${name}ของ ${drop}?`)).toBeVisible()
      await page.getByRole('button', { name: 'ยกเลิก' }).click()
      await expect(row(drop)).toBeVisible()
      expect(await db.count({ where: { id: b.id } })).toBe(1)

      // Say yes → only that row goes.
      await row(drop).getByRole('button', { name: `ลบรายการของ ${drop}` }).click()
      await page.getByRole('button', { name: 'ยืนยัน' }).click()
      await expect(row(drop)).toHaveCount(0)
      await expect(row(keep)).toBeVisible()
      expect(await db.count({ where: { id: b.id } })).toBe(0)
      expect(await db.count({ where: { id: a.id } })).toBe(1)
    } finally {
      await db.deleteMany({ where: { [nameField]: { in: [keep, drop] } } })
      await deleteFixtureAdmin(admin.id)
    }
  })
}
