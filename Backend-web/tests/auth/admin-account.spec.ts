import { test, expect } from '@playwright/test'
import { createFixtureAdmin, deleteFixtureAdmin, prisma } from '../support/fixtures'
import { sessionCookieHeader } from '../support/jwt'

test('force-logout ends the sessions an admin already has, and only super_admin can do it', async ({ request }) => {
  const boss = await createFixtureAdmin('super_admin')
  const staff = await createFixtureAdmin('sales_staff', true)
  const old = { Cookie: sessionCookieHeader(staff.id, staff.role) }
  try {
    expect((await request.get('/api/auth/me', { headers: old })).status()).toBe(200)
    expect((await request.post(`/api/admins/${boss.id}/force-logout`, { headers: old })).status()).toBe(403)

    await new Promise((done) => setTimeout(done, 1100)) // sessions are stamped to the second
    const res = await request.post(`/api/admins/${staff.id}/force-logout`, { headers: { Cookie: sessionCookieHeader(boss.id, boss.role) } })
    expect(res.status()).toBe(200)
    expect((await request.get('/api/auth/me', { headers: old })).status()).toBe(401)

    await new Promise((done) => setTimeout(done, 1100))
    expect((await request.get('/api/auth/me', { headers: { Cookie: sessionCookieHeader(staff.id, staff.role) } })).status()).toBe(200)
  } finally {
    await deleteFixtureAdmin(staff.id)
    await deleteFixtureAdmin(boss.id)
  }
})

test('login email, personal email and phone must each be unused; keeping your own is fine; hashes never leave', async ({ request }) => {
  const boss = await createFixtureAdmin('super_admin')
  const other = await createFixtureAdmin('sales_staff')
  const unique = `${Date.now()}`
  const phone = `09${unique.slice(-8)}`
  const taken = { email: other.email, personalEmail: `pw-taken-${unique}@test.local`, phone }
  await prisma.adminAccount.update({ where: { id: other.id }, data: taken })
  const headers = { Cookie: sessionCookieHeader(boss.id, boss.role) }
  const fresh = { firstName: 'PW', lastName: 'New', role: 'sales_staff', password: 'abcd1234', email: `pw-new-${unique}@test.local` }
  try {
    for (const [field, value] of Object.entries(taken)) {
      const res = await request.post('/api/admins', { headers, data: { ...fresh, [field]: value } })
      expect(res.status(), field).toBe(409)
      expect((await res.json()).message).toContain('ถูกใช้งานแล้ว')
      expect((await request.put(`/api/admins/${boss.id}`, { headers, data: { [field]: value } })).status(), `edit ${field}`).toBe(409)
    }
    expect(await prisma.adminAccount.count({ where: { email: fresh.email } })).toBe(0)

    const same = await request.put(`/api/admins/${other.id}`, { headers, data: { ...taken, firstName: 'PW Same' } })
    expect(same.status()).toBe(200)
    expect(await same.text()).not.toContain('passwordHash')
    expect(await (await request.get('/api/admins', { headers })).text()).not.toContain('passwordHash')
  } finally {
    await prisma.adminAccount.deleteMany({ where: { email: fresh.email } })
    await deleteFixtureAdmin(other.id)
    await deleteFixtureAdmin(boss.id)
  }
})
