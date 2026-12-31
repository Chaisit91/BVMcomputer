import { test, expect } from '@playwright/test'
import { slugToCatalogCategory } from '../../src/lib/catalogSlug'
import { createFixtureAdmin, createFixtureCustomer, deleteFixtureAdmin, deleteFixtureCustomer, prisma } from '../support/fixtures'
import { customerSessionCookieHeader, sessionCookieHeader } from '../support/jwt'

test('a category name like __proto__ is not a category', () => {
  expect(slugToCatalogCategory('__proto__')).toBeFalsy()
  expect(slugToCatalogCategory('constructor')).toBeFalsy()
})

test('suspending a customer ends their sessions for good', async ({ request }) => {
  const [admin, customer] = await Promise.all([createFixtureAdmin('super_admin'), createFixtureCustomer()])
  const staff = { Cookie: sessionCookieHeader(admin.id, 'super_admin') }
  const own = { Cookie: customerSessionCookieHeader(customer.id) }
  try {
    expect((await request.get('/api/public/account/profile', { headers: own })).status()).toBe(200)
    for (const status of ['suspended', 'active']) {
      expect((await request.put(`/api/customers/${customer.id}`, { headers: staff, data: { status } })).ok()).toBe(true)
    }
    expect((await request.get('/api/public/account/profile', { headers: own })).status()).toBe(401)
  } finally {
    await deleteFixtureCustomer(customer.id)
    await deleteFixtureAdmin(admin.id)
  }
})

test('a profile name cannot be a wall of text', async ({ request }) => {
  const customer = await createFixtureCustomer()
  try {
    const headers = { Cookie: customerSessionCookieHeader(customer.id) }
    const res = await request.put('/api/public/account/profile', { headers, data: { firstName: 'x'.repeat(200) } })
    expect(res.status()).toBe(400)
  } finally {
    await deleteFixtureCustomer(customer.id)
  }
})

test('the public article list leaves out the article bodies', async ({ request }) => {
  const list = (await (await request.get('/api/public/articles')).json()) as object[]
  for (const article of list) expect(article).not.toHaveProperty('content')
})

test('only 3D model files can be uploaded as models', async ({ request }) => {
  const admin = await createFixtureAdmin('super_admin')
  try {
    const product = await prisma.product.findFirstOrThrow({ select: { id: true } })
    const res = await request.post(`/api/products/${product.id}/model-assets`, {
      headers: { Cookie: sessionCookieHeader(admin.id, 'super_admin') },
      multipart: { files: { name: 'page.html', mimeType: 'text/html', buffer: Buffer.from('<script></script>') } },
    })
    expect(res.status()).toBe(400)
  } finally {
    await deleteFixtureAdmin(admin.id)
  }
})

test('a verification is refused when the item changed, and undone when it changes later', async ({ request }) => {
  const admin = await createFixtureAdmin('super_admin')
  const headers = { Cookie: sessionCookieHeader(admin.id, 'super_admin') }
  const upgrade = await prisma.computerUpgrade.create({
    data: { customerNameSnapshot: 'PW Fixture', customerPhone: '0800000000', items: { create: { slot: 'cpu', oldItemDescription: 'old cpu' } } },
  })
  const url = `/api/computer-upgrades/${upgrade.id}`
  const verified = async () => (await prisma.computerUpgradeItem.findFirstOrThrow({ where: { upgradeId: upgrade.id, slot: 'cpu' } })).verifiedByAdmin
  try {
    const stale = await request.post(`${url}/items/cpu/verify`, { headers, data: { description: 'something else', photoUrl: '' } })
    expect(stale.status()).toBe(400)
    expect((await request.post(`${url}/items/cpu/verify`, { headers, data: { description: 'old cpu', photoUrl: '' } })).ok()).toBe(true)
    expect(await verified()).toBe(true)
    expect((await request.put(url, { headers, data: { items: [{ slot: 'cpu', oldItemDescription: 'another cpu' }] } })).ok()).toBe(true)
    expect(await verified()).toBe(false)
  } finally {
    await prisma.computerUpgrade.delete({ where: { id: upgrade.id } })
    await deleteFixtureAdmin(admin.id)
  }
})
