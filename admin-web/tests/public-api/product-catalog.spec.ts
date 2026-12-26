import { test, expect, request as playwrightRequest } from '@playwright/test'
import { prisma } from '../support/fixtures'

const BASE = 'http://localhost:8080/api/public'

// Covers the public storefront catalog: categories, per-category product
// shape (matching frontendweb/src/data/cpuProducts.ts field-for-field),
// search, and the three homepage merchandising feeds (popular/deals/recommendations).
test.describe('Product catalog (public API)', () => {
  test('categories lists exactly our 11 real categories, not the decorative homepage extras', async () => {
    const api = await playwrightRequest.newContext({ extraHTTPHeaders: { 'Cache-Control': 'no-cache' } })
    const res = await api.get(`${BASE}/categories`)
    const categories = await res.json()
    const slugs = categories.map((c: any) => c.slug)
    expect(slugs).toEqual(['cpu', 'gpu', 'motherboard', 'ram', 'storage', 'psu', 'case', 'air-cooler', 'liquid-cooler', 'cooling', 'pc-sets'])
    expect(slugs).not.toContain('keyboard')

    // icon is a narrower vocabulary than slug (CategoryIconKey) — neither
    // bundle category has an icon of its own, so this must never be the slug.
    const icons = categories.map((c: any) => c.icon)
    expect(icons).not.toContain('desktop-pc')
    expect(icons).not.toContain('pc-sets')
  })

  test('a CPU product is shaped exactly like frontendweb\'s CpuProduct, with formatted units', async () => {
    const sku = `PW-CPU-${Date.now()}`
    const product = await prisma.product.create({
      data: {
        category: 'cpu',
        sku,
        name: 'PW Fixture Ryzen 9000',
        brand: 'AMD',
        sellingPrice: 12990,
        stock: 5,
        status: 'active',
        badge: 'bestseller',
        cpu: {
          create: {
            series: 'Ryzen 9',
            processorLine: 'Ryzen 9',
            socket: 'AM5',
            processorNumber: '9950X',
            cores: 16,
            threads: 32,
            baseFrequencyGhz: 4.3,
            maxTurboFrequencyGhz: 5.7,
            l2CacheMb: 16.5,
            l3CacheMb: 64,
            graphics: 'N/A',
            tdpWatts: 170,
            maxTdpWatts: 230,
            warrantyMonths: 36,
          },
        },
      },
    })
    try {
      const api = await playwrightRequest.newContext({ extraHTTPHeaders: { 'Cache-Control': 'no-cache' } })
      const listRes = await api.get(`${BASE}/products?category=cpu`)
      const list = await listRes.json()
      const found = list.find((p: any) => p.id === product.id)
      expect(found).toMatchObject({
        name: 'PW Fixture Ryzen 9000',
        brand: 'AMD',
        price: 12990,
        inStock: true,
        socket: 'AM5',
        series: 'Ryzen 9',
        cores: 16,
        threads: 32,
        clock: '4.3 - 5.7 GHz',
        l2Cache: '16.5 MB',
        l3Cache: '64 MB',
        tdp: '170 W',
        maxTurboPower: '230 W',
        warranty: 'รับประกันศูนย์ 3 ปี',
        badge: 'สินค้าขายดี',
      })

      const singleRes = await api.get(`${BASE}/products/cpu/${product.id}`)
      expect((await singleRes.json()).id).toBe(product.id)

      const searchRes = await api.get(`${BASE}/products/search?q=Ryzen 9000`)
      const searchResults = await searchRes.json()
      expect(searchResults.some((p: any) => p.id === product.id)).toBe(true)
    } finally {
      await prisma.product.delete({ where: { id: product.id } })
    }
  })

  // No fabricated rating/reviewCount/soldCount — a brand-new product reports
  // real zeros, and soldCount only grows from real (non-cancelled) orders.
  test('soldCount reflects real order history; rating/reviewCount are honest zeros, not mock numbers', async () => {
    const sku = `PW-SOLD-${Date.now()}`
    const product = await prisma.product.create({
      data: {
        category: 'cpu',
        sku,
        name: 'PW Fixture Sold CPU',
        sellingPrice: 1000,
        stock: 20,
        status: 'active',
        cpu: {
          create: {
            series: 'x', processorLine: 'x', socket: 'AM5', processorNumber: 'x', cores: 1, threads: 1,
            baseFrequencyGhz: 1, maxTurboFrequencyGhz: 1, l2CacheMb: 1, l3CacheMb: 1, graphics: 'x',
            tdpWatts: 1, maxTdpWatts: 1, warrantyMonths: 12,
          },
        },
      },
    })
    const paidOrder = await prisma.order.create({
      data: {
        orderCode: `PW-SOLD-ORD-${Date.now()}`,
        customerName: 'x', customerPhone: 'x', shippingAddress: 'x', postalCode: 'x', province: 'x', district: 'x', subdistrict: 'x',
        paymentMethod: 'bank', status: 'pending',
        items: { create: [{ productId: product.id, name: product.name, category: 'cpu', quantity: 3, unitPrice: 1000 }] },
      },
    })
    const cancelledOrder = await prisma.order.create({
      data: {
        orderCode: `PW-SOLD-CANCEL-${Date.now()}`,
        customerName: 'x', customerPhone: 'x', shippingAddress: 'x', postalCode: 'x', province: 'x', district: 'x', subdistrict: 'x',
        paymentMethod: 'bank', status: 'cancelled',
        items: { create: [{ productId: product.id, name: product.name, category: 'cpu', quantity: 99, unitPrice: 1000 }] },
      },
    })
    try {
      const api = await playwrightRequest.newContext({ extraHTTPHeaders: { 'Cache-Control': 'no-cache' } })
      const res = await api.get(`${BASE}/products/cpu/${product.id}`)
      const detail = await res.json()
      expect(detail.soldCount).toBe(3) // only the non-cancelled order's quantity counts
      expect(detail.rating).toBe(0)
      expect(detail.reviewCount).toBe(0)
    } finally {
      await prisma.order.deleteMany({ where: { id: { in: [paidOrder.id, cancelledOrder.id] } } })
      await prisma.product.delete({ where: { id: product.id } })
    }
  })

  test('an inactive product never appears in the public catalog', async () => {
    const sku = `PW-CPU-INACTIVE-${Date.now()}`
    const product = await prisma.product.create({
      data: {
        category: 'cpu',
        sku,
        name: 'PW Fixture Inactive CPU',
        sellingPrice: 1000,
        status: 'inactive',
        cpu: {
          create: {
            series: 'x',
            processorLine: 'x',
            socket: 'AM5',
            processorNumber: 'x',
            cores: 1,
            threads: 1,
            baseFrequencyGhz: 1,
            maxTurboFrequencyGhz: 1,
            l2CacheMb: 1,
            l3CacheMb: 1,
            graphics: 'x',
            tdpWatts: 1,
            maxTdpWatts: 1,
            warrantyMonths: 12,
          },
        },
      },
    })
    try {
      const api = await playwrightRequest.newContext({ extraHTTPHeaders: { 'Cache-Control': 'no-cache' } })
      const res = await api.get(`${BASE}/products/cpu/${product.id}`)
      expect(res.status()).toBe(404)
    } finally {
      await prisma.product.delete({ where: { id: product.id } })
    }
  })

  test('popular, special deals, and recommendations only surface products admin flagged for them', async () => {
    const popular = await prisma.product.create({
      data: { category: 'cpu', sku: `PW-POP-${Date.now()}`, name: 'PW Fixture Popular', sellingPrice: 5000, stock: 5, images: { create: { url: 'https://example.com/pw.png', isPrimary: true } }, status: 'active', badge: 'bestseller',
        cpu: { create: { series: 'x', processorLine: 'x', socket: 'AM5', processorNumber: 'x', cores: 1, threads: 1, baseFrequencyGhz: 1, maxTurboFrequencyGhz: 1, l2CacheMb: 1, l3CacheMb: 1, graphics: 'x', tdpWatts: 1, maxTdpWatts: 1, warrantyMonths: 12 } } },
    })
    const dealStock = 20
    const deal = await prisma.product.create({
      data: { category: 'cpu', sku: `PW-DEAL-${Date.now()}`, name: 'PW Fixture Deal', images: { create: { url: 'https://example.com/pw.png', isPrimary: true } }, sellingPrice: 10000, promoPrice: 8000, stock: 10, dealStartStock: dealStock, status: 'active', badge: 'sale',
        cpu: { create: { series: 'x', processorLine: 'x', socket: 'AM5', processorNumber: 'x', cores: 1, threads: 1, baseFrequencyGhz: 1, maxTurboFrequencyGhz: 1, l2CacheMb: 1, l3CacheMb: 1, graphics: 'x', tdpWatts: 1, maxTdpWatts: 1, warrantyMonths: 12 } } },
    })
    const recommended = await prisma.product.create({
      data: { category: 'cpu', sku: `PW-REC-${Date.now()}`, name: 'PW Fixture Recommended', brand: 'AMD', sellingPrice: 3000, status: 'active', isRecommended: true,
        cpu: { create: { series: 'x', processorLine: 'x', socket: 'AM5', processorNumber: 'x', cores: 1, threads: 1, baseFrequencyGhz: 1, maxTurboFrequencyGhz: 1, l2CacheMb: 1, l3CacheMb: 1, graphics: 'x', tdpWatts: 1, maxTdpWatts: 1, warrantyMonths: 12 } } },
    })
    try {
      const api = await playwrightRequest.newContext({ extraHTTPHeaders: { 'Cache-Control': 'no-cache' } })

      const popularList = await (await api.get(`${BASE}/products/popular`)).json()
      expect(popularList.some((p: any) => p.id === popular.id)).toBe(true)
      expect(popularList.some((p: any) => p.id === recommended.id)).toBe(false)

      const dealsList = await (await api.get(`${BASE}/deals/special`)).json()
      const dealEntry = dealsList.find((d: any) => d.id === deal.id)
      expect(dealEntry).toBeTruthy()
      expect(dealEntry.discountPercent).toBe(20) // (10000-8000)/10000
      expect(dealEntry.soldPercent).toBe(50) // (20-10)/20

      const recList = await (await api.get(`${BASE}/products/recommendations`)).json()
      const recEntry = recList.find((p: any) => p.id === recommended.id)
      expect(recEntry).toBeTruthy()
      expect(recEntry.subtitle).toBe('AMD')
    } finally {
      await prisma.product.deleteMany({ where: { id: { in: [popular.id, deal.id, recommended.id] } } })
    }
  })

  // CategoryIconKey (frontendweb's homepage icon lookup) has no "desktop-pc"
  // entry — categoryIcons['desktop-pc'] would be undefined and crash the page
  // when React tries to render it as a component. /products/popular must emit
  // the icon-key spelling ("desktop"), not the catalog slug ("desktop-pc").
  test('a desktop PC in the popular feed uses the homepage icon key, not the catalog slug', async () => {
    const desktopPc = await prisma.product.create({
      data: {
        category: 'desktop_pc',
        sku: `PW-ICON-${Date.now()}`,
        name: 'PW Fixture Desktop',
        sellingPrice: 25000,
        stock: 5,
        images: { create: { url: 'https://example.com/pw.png', isPrimary: true } },
        status: 'active',
        badge: 'bestseller',
        desktopPc: { create: { category: 'desktop', specSummary: 'x', os: 'x', warranty: '12 months' } },
      },
    })
    try {
      const api = await playwrightRequest.newContext({ extraHTTPHeaders: { 'Cache-Control': 'no-cache' } })
      const popularList = await (await api.get(`${BASE}/products/popular`)).json()
      const entry = popularList.find((p: any) => p.id === desktopPc.id)
      expect(entry).toBeTruthy()
      expect(entry.category).toBe('desktop')
    } finally {
      await prisma.product.delete({ where: { id: desktopPc.id } })
    }
  })
})
