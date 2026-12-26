import { test, expect } from '@playwright/test'
import { loginAs } from '../support/login'
import { createFixtureAdmin, deleteFixtureAdmin, createFixtureCustomer, deleteFixtureCustomer, prisma } from '../support/fixtures'
import { signSessionToken } from '../support/jwt'

// Minimal valid 1x1 PNG, used by the attachment test below.
const TINY_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
  'base64',
)

// The public chat endpoints now require a logged-in customer session — same
// token shape as an admin's, just with role 'customer'.
function customerAuthHeader(customerId: string) {
  return { Cookie: `bvm_customer_session=${signSessionToken(customerId, 'customer')}` }
}

const SUPPORT_BASE = 'http://localhost:8080/api/public/support'

// Mirrors frontendweb's connectSupportChat(): ensure the customer's
// conversation exists before sending into it.
async function startCustomerConversation(request: import('@playwright/test').APIRequestContext, customerId: string) {
  const res = await request.post(`${SUPPORT_BASE}/conversations`, { headers: customerAuthHeader(customerId) })
  return (await res.json()).id as string
}

test.describe('Customer chat — UI', () => {
  test('a new customer message shows up in the chat list, and replying shows the real admin name', async ({
    page,
    context,
    request,
  }) => {
    const admin = await createFixtureAdmin('sales_staff')
    const customer = await createFixtureCustomer()
    try {
      const conversationId = await startCustomerConversation(request, customer.id)
      await request.post(`${SUPPORT_BASE}/conversations/${conversationId}/messages`, {
        headers: customerAuthHeader(customer.id),
        data: { text: 'มีการ์ดจอรุ่นนี้ในสต็อกไหมครับ' },
      })

      await loginAs(context, admin.id, admin.role)
      await page.goto('/manage/chats')
      await expect(page.getByText(customer.fullName)).toBeVisible()

      await page.getByText(customer.fullName).click()
      await expect(page.getByText('มีการ์ดจอรุ่นนี้ในสต็อกไหมครับ')).toBeVisible()

      await page.getByPlaceholder('พิมพ์ข้อความตอบลูกค้า...').fill('มีครับ พร้อมส่ง')
      await page.getByLabel('ส่งข้อความ').click()

      await expect(page.locator('section').getByText('มีครับ พร้อมส่ง')).toBeVisible()
      // The admin's real name is shown above their own reply bubble — this
      // is the "who actually answered" traceability, not the chat text itself.
      // Scoped to <main> since the same name also appears in the Topbar's
      // own account menu.
      await expect(page.locator('main').getByText(`${admin.firstName} ${admin.lastName}`)).toBeVisible()
    } finally {
      await deleteFixtureCustomer(customer.id)
      await deleteFixtureAdmin(admin.id)
    }
  })

  test('a second admin can reply to the same conversation without claiming it first', async ({ page, context, request }) => {
    const admin1 = await createFixtureAdmin('sales_staff')
    const admin2 = await createFixtureAdmin('sales_staff')
    const customer = await createFixtureCustomer()
    try {
      const conversationId = await startCustomerConversation(request, customer.id)
      await request.post(`${SUPPORT_BASE}/conversations/${conversationId}/messages`, {
        headers: customerAuthHeader(customer.id),
        data: { text: 'สอบถามเรื่องการจัดส่งครับ' },
      })
      const conversation = await prisma.chatConversation.findUniqueOrThrow({ where: { customerId: customer.id } })

      await loginAs(context, admin2.id, admin2.role)
      await page.goto(`/manage/chats/${conversation.id}`)
      await page.getByPlaceholder('พิมพ์ข้อความตอบลูกค้า...').fill('ตอบจาก admin2 ครับ')
      await page.getByLabel('ส่งข้อความ').click()
      await expect(page.getByText('ตอบจาก admin2 ครับ').first()).toBeVisible() // also shown as the list preview once it refreshes
    } finally {
      await deleteFixtureCustomer(customer.id)
      await deleteFixtureAdmin(admin1.id)
      await deleteFixtureAdmin(admin2.id)
    }
  })

  test('an image sent by the customer renders as a thumbnail, and the admin can attach a file back', async ({
    page,
    context,
    request,
  }) => {
    const admin = await createFixtureAdmin('sales_staff')
    const customer = await createFixtureCustomer()
    try {
      const conversationId = await startCustomerConversation(request, customer.id)
      await request.post(`${SUPPORT_BASE}/conversations/${conversationId}/messages`, {
        headers: customerAuthHeader(customer.id),
        multipart: { files: { name: 'photo.png', mimeType: 'image/png', buffer: TINY_PNG } },
      })
      const conversation = await prisma.chatConversation.findUniqueOrThrow({ where: { customerId: customer.id } })

      await loginAs(context, admin.id, admin.role)
      await page.goto(`/manage/chats/${conversation.id}`)
      // The customer's message had no text, just the image — rendered as an <img>, not a filename link.
      await expect(page.getByAltText('photo.png')).toBeVisible()

      await page.locator('#chat-attachment-input').setInputFiles({
        name: 'reply.png',
        mimeType: 'image/png',
        buffer: TINY_PNG,
      })
      await expect(page.getByText('reply.png')).toBeVisible() // staged chip, before sending
      await page.getByLabel('ส่งข้อความ').click()

      await expect(page.getByAltText('reply.png')).toBeVisible()
    } finally {
      await deleteFixtureCustomer(customer.id)
      await deleteFixtureAdmin(admin.id)
    }
  })

  test('a link pasted into a message renders as a real clickable <a>, not plain text', async ({
    page,
    context,
    request,
  }) => {
    const admin = await createFixtureAdmin('sales_staff')
    const customer = await createFixtureCustomer()
    try {
      const conversationId = await startCustomerConversation(request, customer.id)
      await request.post(`${SUPPORT_BASE}/conversations/${conversationId}/messages`, {
        headers: customerAuthHeader(customer.id),
        data: { text: 'ดูสเปกที่นี่ครับ https://example.com/product/123 ขอบคุณครับ' },
      })
      const conversation = await prisma.chatConversation.findUniqueOrThrow({ where: { customerId: customer.id } })

      await loginAs(context, admin.id, admin.role)
      await page.goto(`/manage/chats/${conversation.id}`)

      // exact: true — the redesigned chat page keeps the conversation list (whose preview
      // text also contains this URL) visible alongside the thread, so a substring match
      // would ambiguously hit both.
      const link = page.getByRole('link', { name: 'https://example.com/product/123', exact: true })
      await expect(link).toBeVisible()
      await expect(link).toHaveAttribute('href', 'https://example.com/product/123')
      await expect(link).toHaveAttribute('target', '_blank')
    } finally {
      await deleteFixtureCustomer(customer.id)
      await deleteFixtureAdmin(admin.id)
    }
  })

  test('sending a message without a logged-in customer session is rejected with 401', async ({ request }) => {
    const res = await request.post(`${SUPPORT_BASE}/conversations/anything/messages`, {
      data: { text: 'ไม่ได้ login' },
    })
    expect(res.status()).toBe(401)
  })

  test('support status reflects real admin activity, and sharing a spec renders as a table, not plain text', async ({
    page,
    context,
    request,
  }) => {
    const admin = await createFixtureAdmin('sales_staff')
    const customer = await createFixtureCustomer()
    try {
      // Force this fixture admin's activity timestamp fresh — a shared dev DB can have
      // other real admins active too, so "offline" isn't a safe assertion here, but
      // "online" is: at least this one admin is guaranteed recently active.
      await prisma.adminAccount.update({ where: { id: admin.id }, data: { lastActiveAt: new Date() } })
      const statusRes = await request.get(`${SUPPORT_BASE}/status`, { headers: customerAuthHeader(customer.id) })
      expect((await statusRes.json()).availability).toBe('online')

      const conversationId = await startCustomerConversation(request, customer.id)
      await request.post(`${SUPPORT_BASE}/conversations/${conversationId}/messages`, {
        headers: customerAuthHeader(customer.id),
        data: { spec: [{ field: 'cpu', label: 'ซีพียู', value: 'Ryzen 7 7800X3D', sku: 'SKU-CPU-1' }] },
      })

      await loginAs(context, admin.id, admin.role)
      await page.goto(`/manage/chats/${conversationId}`)
      await expect(page.getByText('ลูกค้าแชร์สเปคคอม')).toBeVisible()
      await expect(page.getByText('ซีพียู')).toBeVisible()
      await expect(page.getByText('Ryzen 7 7800X3D')).toBeVisible()
    } finally {
      await deleteFixtureCustomer(customer.id)
      await deleteFixtureAdmin(admin.id)
    }
  })
})
