import { test, expect } from '@playwright/test'
import { signVerification } from '../../src/utils/emailVerification'
import { createFixtureCustomer, deleteFixtureCustomer, prisma } from '../support/fixtures'
import { customerSessionCookieHeader } from '../support/jwt'

test('a coupon waits until the email is verified, and only the emailed link verifies it', async ({ request }) => {
  const customer = await createFixtureCustomer()
  await prisma.customer.update({ where: { id: customer.id }, data: { emailVerifiedAt: null } })
  const headers = { Cookie: customerSessionCookieHeader(customer.id) }
  const code = `PWV${Date.now()}`
  const coupon = await prisma.coupon.create({
    data: { code, discountType: 'fixed', discountValue: 10, startDate: new Date(Date.now() - 60_000), endDate: new Date(Date.now() + 3_600_000) },
  })
  const apply = async () => (await request.post('/api/public/coupons/validate', { headers, data: { code, subtotal: 1000 } })).json()
  const verify = (token: string) => request.post('/api/public/auth/verify-email', { data: { token } })
  try {
    expect((await apply()).message).toContain('ยืนยันอีเมล')
    expect((await verify('nonsense')).status()).toBe(400)
    expect((await verify(signVerification(customer.id, 'someone-else@test.local'))).status()).toBe(400)
    // A link is not a session.
    const asSession = await request.get('/api/public/auth/me', { headers: { Authorization: `Bearer ${signVerification(customer.id, customer.email)}` } })
    expect(asSession.status()).toBe(401)
    expect((await verify(signVerification(customer.id, customer.email))).status()).toBe(204)
    expect((await apply()).valid).toBe(true)
  } finally {
    await prisma.coupon.delete({ where: { id: coupon.id } })
    await deleteFixtureCustomer(customer.id)
  }
})
