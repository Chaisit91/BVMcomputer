import { test, expect } from '@playwright/test'
import { clientKey } from '../../src/middleware/ipRateLimit'
import { createFixtureCustomer, deleteFixtureCustomer } from '../support/fixtures'
import { customerSessionCookieHeader } from '../support/jwt'

test('a whole IPv6 /64 counts as one visitor', () => {
  expect(clientKey('2001:db8:1:2:aaaa::1')).toBe(clientKey('2001:db8:1:2::ffff'))
  expect(clientKey('2001:db8::1')).toBe('2001:db8:0:0')
  expect(clientKey('::ffff:10.0.0.7')).toBe('::ffff:10.0.0.7')
})

test('very long text from the storefront is refused', async ({ request }) => {
  const long = await request.post('/api/public/coupons/validate', { data: { code: 'x'.repeat(6000), subtotal: 1 } })
  expect(long.status()).toBe(400)
})

test('a customer can keep at most 20 addresses', async ({ request }) => {
  const customer = await createFixtureCustomer()
  const headers = { Cookie: customerSessionCookieHeader(customer.id) }
  const data = { recipientName: 'PW', phone: '0812345678', addressLine: '1', subdistrict: 'a', district: 'b', province: 'c', postalCode: '10000' }
  try {
    for (let i = 0; i < 20; i++) expect((await request.post('/api/public/account/addresses', { headers, data })).status()).toBe(201)
    expect((await request.post('/api/public/account/addresses', { headers, data })).status()).toBe(400)
  } finally {
    await deleteFixtureCustomer(customer.id)
  }
})
