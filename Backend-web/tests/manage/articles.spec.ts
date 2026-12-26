import { test, expect } from '@playwright/test'
import { createFixtureAdmin, deleteFixtureAdmin, prisma } from '../support/fixtures'
import { sessionCookieHeader } from '../support/jwt'

test('an article is private as a draft, public once published, and keeps its first publish date', async ({ request }) => {
  const admin = await createFixtureAdmin('content_moderator')
  const headers = { Cookie: sessionCookieHeader(admin.id, admin.role) }
  const title = `PW Article ${Date.now()}`
  try {
    const created = await request.post('/api/articles', { headers, data: { title, excerpt: 'สรุป', content: '<p>เนื้อหา</p>' } })
    expect(created.status()).toBe(201)
    const { id, slug, status } = await created.json()
    expect(status).toBe('draft')
    const open = () => request.get(`/api/public/articles/${slug}`)
    const listed = async () => ((await (await request.get('/api/public/articles')).json()) as { slug: string }[]).some((a) => a.slug === slug)
    expect((await open()).status()).toBe(404)
    expect(await listed()).toBe(false)

    const setStatus = async (next: string) => (await request.put(`/api/articles/${id}`, { headers, data: { status: next } })).json()
    const { publishedAt } = await setStatus('published')
    expect(publishedAt).toBeTruthy()
    expect(await (await open()).json()).toMatchObject({ title, content: '<p>เนื้อหา</p>' })
    expect(await listed()).toBe(true)

    await setStatus('draft')
    expect((await open()).status()).toBe(404)
    expect((await setStatus('published')).publishedAt).toBe(publishedAt)

    expect((await request.delete(`/api/articles/${id}`, { headers })).status()).toBe(204)
    expect((await request.get(`/api/articles/${id}`, { headers })).status()).toBe(404)
  } finally {
    await prisma.article.deleteMany({ where: { title } })
    await deleteFixtureAdmin(admin.id)
  }
})

test('articles need a title and summary, covers must be pictures, and other departments are kept out', async ({ request }) => {
  const editor = await createFixtureAdmin('content_moderator')
  const sales = await createFixtureAdmin('sales_staff')
  const headers = { Cookie: sessionCookieHeader(editor.id, editor.role) }
  try {
    expect((await request.post('/api/articles', { headers, data: { title: ' ', excerpt: 'x' } })).status()).toBe(400)
    const file = { name: 'cover.txt', mimeType: 'text/plain', buffer: Buffer.from('not a picture') }
    expect((await request.post('/api/articles/any/image', { headers, multipart: { file } })).status()).toBe(400)
    const other = { headers: { Cookie: sessionCookieHeader(sales.id, sales.role) } }
    expect((await request.get('/api/articles', other)).status()).toBe(403)
    expect((await request.post('/api/articles', { ...other, data: { title: 'PW no', excerpt: 'x' } })).status()).toBe(403)
    expect((await request.get('/api/articles')).status()).toBe(401)
  } finally {
    await deleteFixtureAdmin(editor.id)
    await deleteFixtureAdmin(sales.id)
  }
})
