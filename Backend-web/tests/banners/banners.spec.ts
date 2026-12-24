import { test, expect } from '@playwright/test'
import { sessionCookieHeader } from '../support/jwt'
import { createFixtureAdmin, deleteFixtureAdmin, prisma } from '../support/fixtures'

// Covers today's additions to the Banner system: mini_promo_left/right (the homepage's
// side-by-side slider boxes) and category_hero (the per-category/per-page header image),
// plus the sortOrder/categorySlug fields that make them work.

async function cleanupBanner(id: string) {
  await prisma.banner.deleteMany({ where: { id } })
}

const activeWindow = {
  startDate: new Date(Date.now() - 86400000).toISOString(),
  endDate: new Date(Date.now() + 86400000).toISOString(),
}

test.describe('Banners — mini_promo_left/right', () => {
  test('a mini-promo banner is only returned by the public endpoint for its own side', async ({ request }) => {
    const admin = await createFixtureAdmin('content_moderator')
    let leftId = ''
    let rightId = ''
    try {
      const left = await request.post('/api/banners', {
        headers: { Cookie: sessionCookieHeader(admin.id, admin.role) },
        data: { name: 'ทดสอบกล่องซ้าย', type: 'mini_promo_left', targetLink: '/category/gpu', sortOrder: 1, ...activeWindow },
      })
      expect(left.status()).toBe(201)
      leftId = (await left.json()).id

      const right = await request.post('/api/banners', {
        headers: { Cookie: sessionCookieHeader(admin.id, admin.role) },
        data: { name: 'ทดสอบกล่องขวา', type: 'mini_promo_right', targetLink: '/category/desktop-pc', sortOrder: 1, ...activeWindow },
      })
      expect(right.status()).toBe(201)
      rightId = (await right.json()).id

      const leftFeed = await request.get('/api/public/banners?type=mini_promo_left')
      const leftIds = (await leftFeed.json()).map((b: any) => b.id)
      expect(leftIds).toContain(leftId)
      expect(leftIds).not.toContain(rightId)

      const rightFeed = await request.get('/api/public/banners?type=mini_promo_right')
      const rightIds = (await rightFeed.json()).map((b: any) => b.id)
      expect(rightIds).toContain(rightId)
      expect(rightIds).not.toContain(leftId)
    } finally {
      if (leftId) await cleanupBanner(leftId)
      if (rightId) await cleanupBanner(rightId)
      await deleteFixtureAdmin(admin.id)
    }
  })

  test('sortOrder controls the order banners come back in', async ({ request }) => {
    const admin = await createFixtureAdmin('content_moderator')
    let firstId = ''
    let secondId = ''
    try {
      const second = await request.post('/api/banners', {
        headers: { Cookie: sessionCookieHeader(admin.id, admin.role) },
        data: { name: 'ลำดับ 2 (ทดสอบ)', type: 'mini_promo_left', targetLink: '/', sortOrder: 2, ...activeWindow },
      })
      secondId = (await second.json()).id

      const first = await request.post('/api/banners', {
        headers: { Cookie: sessionCookieHeader(admin.id, admin.role) },
        data: { name: 'ลำดับ 1 (ทดสอบ)', type: 'mini_promo_left', targetLink: '/', sortOrder: 1, ...activeWindow },
      })
      firstId = (await first.json()).id

      const feed = await request.get('/api/public/banners?type=mini_promo_left')
      const ids: string[] = (await feed.json()).map((b: any) => b.id)
      expect(ids.indexOf(firstId)).toBeLessThan(ids.indexOf(secondId))
    } finally {
      if (firstId) await cleanupBanner(firstId)
      if (secondId) await cleanupBanner(secondId)
      await deleteFixtureAdmin(admin.id)
    }
  })
})

test.describe('Banners — category_hero', () => {
  test('a category_hero banner only shows up for its own categorySlug', async ({ request }) => {
    const admin = await createFixtureAdmin('content_moderator')
    let cpuId = ''
    let gpuId = ''
    try {
      const cpu = await request.post('/api/banners', {
        headers: { Cookie: sessionCookieHeader(admin.id, admin.role) },
        data: { name: 'หัวหน้าเพจ CPU (ทดสอบ)', type: 'category_hero', categorySlug: 'cpu', targetLink: '', ...activeWindow },
      })
      expect(cpu.status()).toBe(201)
      cpuId = (await cpu.json()).id

      const gpu = await request.post('/api/banners', {
        headers: { Cookie: sessionCookieHeader(admin.id, admin.role) },
        data: { name: 'หัวหน้าเพจ GPU (ทดสอบ)', type: 'category_hero', categorySlug: 'gpu', targetLink: '', ...activeWindow },
      })
      gpuId = (await gpu.json()).id

      const cpuFeed = await request.get('/api/public/banners?type=category_hero&categorySlug=cpu')
      const cpuIds = (await cpuFeed.json()).map((b: any) => b.id)
      expect(cpuIds).toContain(cpuId)
      expect(cpuIds).not.toContain(gpuId)
    } finally {
      if (cpuId) await cleanupBanner(cpuId)
      if (gpuId) await cleanupBanner(gpuId)
      await deleteFixtureAdmin(admin.id)
    }
  })

  test('"popup" banners still exist as a type (hidden from the admin UI, not removed) but a stale one is never served to the homepage sections built today', async ({
    request,
  }) => {
    const admin = await createFixtureAdmin('content_moderator')
    let popupId = ''
    try {
      const popup = await request.post('/api/banners', {
        headers: { Cookie: sessionCookieHeader(admin.id, admin.role) },
        data: { name: 'ป็อปอัปทดสอบ', type: 'popup', targetLink: '', ...activeWindow },
      })
      popupId = (await popup.json()).id

      const heroFeed = await request.get('/api/public/banners?type=hero')
      const heroIds = (await heroFeed.json()).map((b: any) => b.id)
      expect(heroIds).not.toContain(popupId)
    } finally {
      if (popupId) await cleanupBanner(popupId)
      await deleteFixtureAdmin(admin.id)
    }
  })
})

test.describe('Banners — required campaign window', () => {
  test('creating a banner without an endDate is rejected, not silently accepted with a broken date', async ({
    request,
  }) => {
    const admin = await createFixtureAdmin('content_moderator')
    try {
      const res = await request.post('/api/banners', {
        headers: { Cookie: sessionCookieHeader(admin.id, admin.role) },
        data: { name: 'ไม่มีวันสิ้นสุด (ทดสอบ)', type: 'hero', targetLink: '', startDate: activeWindow.startDate },
      })
      // Documents the server's own behaviour — admin-web's form validates this before
      // submit, but the API itself should not quietly accept a banner with no end date.
      expect(res.status()).toBeGreaterThanOrEqual(400)
    } finally {
      await deleteFixtureAdmin(admin.id)
    }
  })
})
