import { test, expect } from '@playwright/test'
import { keyOfRef, linkFor, privateRef } from '../../src/utils/privateFiles'
import { createFixtureAdmin, createFixtureCustomer, deleteFixtureAdmin, deleteFixtureCustomer } from '../support/fixtures'
import { customerSessionCookieHeader, sessionCookieHeader } from '../support/jwt'

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64')

test('a made-up file reference is not one', () => {
  expect(keyOfRef(`private:payment-slips/x/y.png:${'0'.repeat(32)}`)).toBeNull()
  expect(keyOfRef(privateRef('payment-slips/x/y.png'))).toBe('payment-slips/x/y.png')
})

test('a chat attachment opens only through its expiring link, and is not in the public bucket', async ({ request }) => {
  const [admin, customer] = await Promise.all([createFixtureAdmin('super_admin'), createFixtureCustomer()])
  try {
    const headers = { Cookie: customerSessionCookieHeader(customer.id) }
    const { id } = await (await request.post('/api/public/support/conversations', { headers, data: {} })).json()
    const sent = await request.post(`/api/public/support/conversations/${id}/messages`, {
      headers,
      multipart: { files: { name: 'slip.png', mimeType: 'image/png', buffer: PNG } },
    })
    expect(sent.status()).toBe(201)
    const url: string = (await sent.json()).attachments[0].url
    expect(url).toContain('/api/public/files/')
    const file = await request.get(url)
    expect(file.status()).toBe(200)
    expect(await file.body()).toEqual(PNG)
    expect((await request.get(url.replace(/\.png$/, '.jpg'))).status()).toBe(403)
    const key = url.slice(url.indexOf('chat-attachments/'))
    expect((await request.get(linkFor(key, new URL(url).origin, Date.now() - 24 * 3_600_000))).status()).toBe(403)
    expect((await request.get(`${process.env.SUPABASE_URL}/storage/v1/object/public/private-files/${key}`)).ok()).toBe(false)
  } finally {
    // Deleting through the API also removes the file.
    await request.delete(`/api/customers/${customer.id}`, { headers: { Cookie: sessionCookieHeader(admin.id, 'super_admin') } })
    await deleteFixtureCustomer(customer.id).catch(() => {})
    await deleteFixtureAdmin(admin.id)
  }
})
