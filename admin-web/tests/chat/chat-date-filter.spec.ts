import { test, expect } from '@playwright/test'
import { loginAs } from '../support/login'
import { createFixtureAdmin, deleteFixtureAdmin, createFixtureCustomer, deleteFixtureCustomer, prisma } from '../support/fixtures'
import { inDateRange } from '../../src/lib/dateRange'

const now = new Date(2026, 11, 26, 15, 0) // 26 Dec 2026
const ago = (days: number) => new Date(now.getTime() - days * 86_400_000).toISOString()

test('inDateRange: วันนี้ / 3 วัน / เดือนที่แล้ว / ปีที่แล้ว / เลือกเดือนเอง', () => {
  expect(inDateRange(ago(0), 'today', '', now)).toBe(true)
  expect(inDateRange(ago(1), 'today', '', now)).toBe(false)
  expect(inDateRange(ago(2), '3d', '', now)).toBe(true)
  expect(inDateRange(ago(4), '3d', '', now)).toBe(false)
  expect(inDateRange(new Date(2026, 10, 15).toISOString(), 'lastMonth', '', now)).toBe(true)
  expect(inDateRange(new Date(2026, 11, 2).toISOString(), 'lastMonth', '', now)).toBe(false)
  expect(inDateRange(new Date(2025, 5, 1).toISOString(), 'lastYear', '', now)).toBe(true)
  expect(inDateRange(new Date(2026, 0, 1).toISOString(), 'lastYear', '', now)).toBe(false)
  expect(inDateRange(new Date(2026, 2, 10).toISOString(), 'month', '2026-03', now)).toBe(true)
  expect(inDateRange(new Date(2026, 3, 10).toISOString(), 'month', '2026-03', now)).toBe(false)
  expect(inDateRange(ago(400), 'month', '', now)).toBe(true) // no month picked yet → show everything
  const range = { from: '2026-03-10', to: '2026-03-12' }
  expect(inDateRange(new Date(2026, 2, 10, 0, 5).toISOString(), 'range', '', now, range)).toBe(true) // first day included
  expect(inDateRange(new Date(2026, 2, 12, 23, 55).toISOString(), 'range', '', now, range)).toBe(true) // last day included to the end
  expect(inDateRange(new Date(2026, 2, 13, 0, 5).toISOString(), 'range', '', now, range)).toBe(false)
  expect(inDateRange(new Date(2026, 2, 9, 23, 55).toISOString(), 'range', '', now, range)).toBe(false)
  expect(inDateRange(ago(400), 'range', '', now, { from: '', to: '2026-12-31' })).toBe(true) // open start
})

test('รายการแชทกรองตามช่วงเวลาที่แชทล่าสุดได้', async ({ page, context }) => {
  const admin = await createFixtureAdmin('sales_staff')
  const recent = await createFixtureCustomer()
  const old = await createFixtureCustomer()
  try {
    await prisma.chatConversation.create({ data: { customerId: recent.id, lastMessageAt: new Date() } })
    await prisma.chatConversation.create({ data: { customerId: old.id, lastMessageAt: new Date(Date.now() - 400 * 86_400_000) } })
    await loginAs(context, admin.id, admin.role)
    await page.goto('/manage/chats')
    const item = (name: string) => page.getByText(name, { exact: true })
    await expect(item(recent.fullName)).toBeVisible()
    await expect(item(old.fullName)).toBeVisible()

    const chip = (name: string) => page.getByRole('group', { name: 'กรองตามช่วงเวลาที่แชทล่าสุด' }).getByRole('button', { name })
    // Only two choices: everything, or a custom range of dates.
    await expect(page.getByRole('group', { name: 'กรองตามช่วงเวลาที่แชทล่าสุด' }).getByRole('button')).toHaveCount(2)

    // A range reaching back a year and a half finds the old chat only.
    await chip('เลือกช่วงวันที่').click()
    const from = new Date(Date.now() - 500 * 86_400_000).toISOString().slice(0, 10)
    const to = new Date(Date.now() - 300 * 86_400_000).toISOString().slice(0, 10)
    await page.getByLabel('ตั้งแต่').fill(from)
    await page.getByLabel('ถึง').fill(to)
    await expect(item(recent.fullName)).toHaveCount(0)
    await expect(item(old.fullName)).toBeVisible()
    await expect(page.getByText('แสดง 1 จาก')).toBeVisible()

    await page.getByRole('button', { name: 'ล้างตัวกรอง' }).click()
    await expect(item(recent.fullName)).toBeVisible()
    await expect(item(old.fullName)).toBeVisible()
  } finally {
    await deleteFixtureCustomer(recent.id)
    await deleteFixtureCustomer(old.id)
    await deleteFixtureAdmin(admin.id)
  }
})
