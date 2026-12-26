import { test, expect } from '@playwright/test'
import { loginAs } from '../support/login'
import { createFixtureAdmin, deleteFixtureAdmin, prisma } from '../support/fixtures'

test('content staff write a draft, publish it from the edit page, find it in the list, and delete it', async ({ page, context, request }) => {
  const admin = await createFixtureAdmin('content_moderator')
  const title = `PW บทความ ${Date.now()}`
  try {
    await loginAs(context, admin.id, admin.role)
    await page.goto('/manage/articles')
    await page.getByRole('link', { name: 'เพิ่มบทความใหม่' }).click()
    await page.getByRole('button', { name: 'เพิ่มบทความใหม่' }).click()
    await expect(page).toHaveURL(/\/new$/) // nothing filled in: stays, with the reasons shown
    await expect(page.locator('p.text-red-500')).toHaveCount(2)

    await page.locator('input[name="title"]').fill(title)
    await page.locator('textarea[name="excerpt"]').fill('สรุปสั้น')
    await page.locator('[contenteditable="true"]').fill('เนื้อหาจริง')
    await page.getByRole('button', { name: 'เพิ่มบทความใหม่' }).click()
    await expect(page).toHaveURL(/\/manage\/articles$/, { timeout: 15_000 })

    await page.getByPlaceholder('ค้นหาชื่อบทความ...').fill(title)
    const row = page.getByRole('row', { name: new RegExp(title) })
    await expect(row).toContainText('แบบร่าง')
    const { slug } = await prisma.article.findFirstOrThrow({ where: { title } })
    const onStorefront = () => request.get(`http://localhost:8080/api/public/articles/${slug}`)
    expect((await onStorefront()).status()).toBe(404)

    await row.getByRole('link', { name: 'แก้ไข' }).click()
    await page.locator('select[name="status"]').selectOption('published')
    await page.locator('button[type="submit"]').last().click()
    await expect.poll(async () => (await onStorefront()).status(), { timeout: 15_000 }).toBe(200)
    expect((await (await onStorefront()).json()).content).toContain('เนื้อหาจริง')

    await page.goto('/manage/articles')
    await page.getByPlaceholder('ค้นหาชื่อบทความ...').fill(title)
    await expect(row).toContainText('เผยแพร่แล้ว')
    await row.getByRole('button', { name: 'ลบ' }).click()
    await page.getByRole('button', { name: /ยืนยัน|ตกลง|^ลบ/ }).last().click()
    await expect(row).toHaveCount(0)
    await expect.poll(() => prisma.article.count({ where: { title } }), { timeout: 15_000 }).toBe(0) // after the undo time
  } finally {
    await prisma.article.deleteMany({ where: { title } })
    await deleteFixtureAdmin(admin.id)
  }
})
