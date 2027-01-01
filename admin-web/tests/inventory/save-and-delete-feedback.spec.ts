import { test, expect } from '@playwright/test'
import { loginAs } from '../support/login'
import { createFixtureAdmin, createFixtureCustomer, deleteFixtureAdmin, deleteFixtureCustomer, prisma } from '../support/fixtures'

const newCase = (name: string) =>
  prisma.product.create({ data: { category: 'case', sku: `PW-FB-${Date.now()}-${Math.random()}`, name, brand: 'PW', sellingPrice: 100, stock: 3, status: 'active', badge: 'hot', isRecommended: true, case: { create: {} } } })

test('editing a part keeps its badge, and an empty stock is pointed out', async ({ page, context }) => {
  const admin = await createFixtureAdmin('inventory_manager')
  const part = await newCase(`PW Badge ${Date.now()}`)
  try {
    await loginAs(context, admin.id, admin.role)
    await page.goto(`/inventory/case/${part.id}/edit`)
    await expect(page.locator('input[name="name"]')).toHaveValue(part.name)
    await page.locator('input[name="stock"]').fill('')
    await page.getByRole('button', { name: /บันทึก/ }).click()
    await expect(page.getByText('กรุณากรอกเป็นตัวเลข')).toBeVisible()
    await page.locator('input[name="stock"]').fill('7')
    await page.getByRole('button', { name: /บันทึก/ }).click()
    await expect(page).toHaveURL(/\/inventory\/case$/)
    expect(await prisma.product.findUniqueOrThrow({ where: { id: part.id } })).toMatchObject({ stock: 7, badge: 'hot', isRecommended: true })
  } finally {
    await prisma.product.deleteMany({ where: { id: part.id } })
    await deleteFixtureAdmin(admin.id)
  }
})

test('two quick deletes: the free part goes, the one used in a set comes back with the reason', async ({ page, context }) => {
  const admin = await createFixtureAdmin('inventory_manager')
  const stamp = Date.now()
  const [free, used] = await Promise.all([newCase(`PW Free ${stamp}`), newCase(`PW Used ${stamp}`)])
  const set = await prisma.product.create({
    data: { category: 'promo_set', sku: `PW-SET-${stamp}`, name: `PW Set ${stamp}`, sellingPrice: 1000, stock: 1, status: 'inactive', promoSet: { create: { code: `PW-SET-${stamp}`, specSummary: 'x', parts: { create: [{ slot: 'case', productId: used.id }] } } } },
  })
  try {
    await loginAs(context, admin.id, admin.role)
    await page.goto('/inventory/case')
    await page.getByPlaceholder(/ค้นหา/).first().fill(String(stamp))
    const row = (name: string) => page.getByRole('row', { name: new RegExp(name) })
    for (const name of [free.name, used.name]) {
      await row(name).getByRole('button', { name: 'ลบ' }).click()
      await page.getByRole('button', { name: 'ยืนยัน' }).click()
      await expect(row(name)).toHaveCount(0)
    }
    await expect(page.getByRole('button', { name: 'เลิกทำ' })).toHaveCount(2)
    await expect(page.getByText(/ลบไม่ได้/)).toBeVisible({ timeout: 10_000 })
    await expect(row(used.name)).toBeVisible()
    await expect(row(free.name)).toHaveCount(0)
    expect(await prisma.product.count({ where: { id: free.id } })).toBe(0)

    // The set has only a case: it still saves.
    await page.goto(`/inventory/promo-sets/${set.id}/edit`)
    await page.locator('input[name="stock"]').fill('4')
    await page.getByRole('button', { name: /บันทึก/ }).click()
    await expect(page).toHaveURL(/\/inventory\/promo-sets$/)
    expect((await prisma.product.findUniqueOrThrow({ where: { id: set.id } })).stock).toBe(4)
  } finally {
    await prisma.product.deleteMany({ where: { id: set.id } })
    await prisma.product.deleteMany({ where: { id: { in: [free.id, used.id] } } })
    await deleteFixtureAdmin(admin.id)
  }
})

test('reloading inside the undo time still deletes', async ({ page, context }) => {
  const admin = await createFixtureAdmin('inventory_manager')
  const part = await newCase(`PW Reload ${Date.now()}`)
  try {
    await loginAs(context, admin.id, admin.role)
    await page.goto('/inventory/case')
    await page.getByPlaceholder(/ค้นหา/).first().fill(part.name)
    await page.getByRole('row', { name: new RegExp(part.name) }).getByRole('button', { name: 'ลบ' }).click()
    await page.getByRole('button', { name: 'ยืนยัน' }).click()
    await expect(page.getByRole('button', { name: 'เลิกทำ' })).toBeVisible()
    await page.reload()
    await expect.poll(() => prisma.product.count({ where: { id: part.id } })).toBe(0)
  } finally {
    await prisma.product.deleteMany({ where: { id: part.id } })
    await deleteFixtureAdmin(admin.id)
  }
})

test('unsent chat text stays with its own customer, and a new message appears without a reload', async ({ page, context }) => {
  const admin = await createFixtureAdmin('sales_staff')
  const [a, b] = [await createFixtureCustomer(), await createFixtureCustomer()]
  try {
    const [chatA, chatB] = await Promise.all([a, b].map((c) => prisma.chatConversation.create({ data: { customerId: c.id } })))
    await loginAs(context, admin.id, admin.role)
    await page.goto(`/manage/chats/${chatA.id}`)
    const box = page.getByPlaceholder('พิมพ์ข้อความตอบลูกค้า...')
    await box.fill('ถึงลูกค้า A')
    await page.locator(`a[href="/manage/chats/${chatB.id}"]`).click()
    await expect(page.locator('section p').getByText(b.fullName)).toBeVisible()
    await expect(box).toHaveValue('')
    await page.locator(`a[href="/manage/chats/${chatA.id}"]`).click()
    await expect(box).toHaveValue('ถึงลูกค้า A')

    await prisma.chatMessage.create({ data: { conversationId: chatA.id, sender: 'customer', content: 'PW ข้อความใหม่' } })
    await expect(page.locator('section').getByText('PW ข้อความใหม่')).toBeVisible({ timeout: 12_000 })
    // Seen while open, so the server no longer counts it as unread.
    const unread = async () => (await (await page.request.get(`/api/chats/${chatA.id}`)).json()).unreadCount
    await expect.poll(unread, { timeout: 12_000 }).toBe(0)
  } finally {
    await prisma.chatConversation.deleteMany({ where: { customerId: { in: [a.id, b.id] } } })
    await deleteFixtureCustomer(a.id)
    await deleteFixtureCustomer(b.id)
    await deleteFixtureAdmin(admin.id)
  }
})
