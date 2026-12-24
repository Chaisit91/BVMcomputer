import { test, expect } from '@playwright/test'
import { customerSessionCookieHeader } from '../support/jwt'
import { createFixtureCustomer, deleteFixtureCustomer, prisma } from '../support/fixtures'

// Covers today's fix: toAuthUser() fetched a Google sign-in's profile photo into
// Customer.avatarUrl correctly, but every auth endpoint (register/login/google/me) silently
// dropped it before sending the user back to frontendweb — so the account menu never had a
// picture to show, logged-in or not.

test.describe('GET /api/public/auth/me — avatarUrl', () => {
  test('a customer with an avatar gets it back in the /me response', async ({ request }) => {
    const customer = await createFixtureCustomer()
    try {
      await prisma.customer.update({ where: { id: customer.id }, data: { avatarUrl: 'https://example.com/avatar.jpg' } })

      const res = await request.get('/api/public/auth/me', {
        headers: { Cookie: customerSessionCookieHeader(customer.id) },
      })
      expect(res.status()).toBe(200)
      const body = await res.json()
      expect(body.user.avatarUrl).toBe('https://example.com/avatar.jpg')
      expect(body.user.name).toBe(customer.fullName)
    } finally {
      await deleteFixtureCustomer(customer.id)
    }
  })

  test('a customer with no avatar gets undefined, not null or an error', async ({ request }) => {
    const customer = await createFixtureCustomer() // never had an avatarUrl set
    try {
      const res = await request.get('/api/public/auth/me', {
        headers: { Cookie: customerSessionCookieHeader(customer.id) },
      })
      expect(res.status()).toBe(200)
      expect((await res.json()).user.avatarUrl).toBeUndefined()
    } finally {
      await deleteFixtureCustomer(customer.id)
    }
  })
})
