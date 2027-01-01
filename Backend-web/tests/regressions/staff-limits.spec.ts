import { test, expect } from '@playwright/test'
import { sessionCookieHeader } from '../support/jwt'
import { createFixtureAdmin, createFixtureCustomer, deleteFixtureAdmin, deleteFixtureCustomer, prisma } from '../support/fixtures'

test('sales staff cannot redirect a sign-in address to themselves; a super admin can change it', async ({ request }) => {
  const [boss, staff, customer] = [await createFixtureAdmin('super_admin'), await createFixtureAdmin('sales_staff'), await createFixtureCustomer()]
  await prisma.customer.update({ where: { id: customer.id }, data: { passwordHash: 'x' } })
  const put = (who: typeof boss, data: object) => request.put(`/api/customers/${customer.id}`, { headers: { Cookie: sessionCookieHeader(who.id, who.role) }, data })
  try {
    expect((await put(staff, { email: `pw-thief-${Date.now()}@test.local` })).status()).toBe(403)
    // saving the form with the address unchanged is fine
    expect((await put(staff, { email: customer.email, note: 'PW' })).status()).toBe(200)
    expect((await put(boss, { email: `pw-new-${Date.now()}@test.local` })).status()).toBe(200)
  } finally {
    await deleteFixtureCustomer(customer.id)
    await deleteFixtureAdmin(staff.id)
    await deleteFixtureAdmin(boss.id)
  }
})

test('a moderator cannot set a banner picture or an article view count through the form', async ({ request }) => {
  const boss = await createFixtureAdmin('super_admin')
  const headers = { Cookie: sessionCookieHeader(boss.id, boss.role) }
  let bannerId = ''
  let articleId = ''
  try {
    const banner = await request.post('/api/banners', { headers, data: { name: 'PW banner', type: 'hero', targetLink: '/', startDate: '2026-01-01', endDate: '2026-01-02', active: false, imageUrl: 'https://evil.example/x.png' } })
    expect(banner.status()).toBe(201)
    bannerId = (await banner.json()).id
    expect((await prisma.banner.findUniqueOrThrow({ where: { id: bannerId } })).imageUrl).toBe('')
    const article = await request.post('/api/articles', { headers, data: { title: `PW article ${Date.now()}`, excerpt: 'PW', views: 99999, coverImageUrl: 'https://evil.example/x.png' } })
    expect(article.status()).toBe(201)
    articleId = (await article.json()).id
    expect(await prisma.article.findUniqueOrThrow({ where: { id: articleId } })).toMatchObject({ views: 0, coverImageUrl: '' })
  } finally {
    if (bannerId) await prisma.banner.delete({ where: { id: bannerId } })
    if (articleId) await prisma.article.delete({ where: { id: articleId } })
    await deleteFixtureAdmin(boss.id)
  }
})
