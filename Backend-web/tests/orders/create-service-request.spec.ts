import { test, expect } from '@playwright/test'
import { customerSessionCookieHeader } from '../support/jwt'
import { createFixtureCustomer, deleteFixtureCustomer, prisma } from '../support/fixtures'

const URL = '/api/public/account/service-requests'
const contact = { phone: '081-234-5678', usage: 'เล่นเกม', budget: 25000, notes: 'ชอบสีขาว' }

test.describe('Customer asks staff for a build or an upgrade', () => {
  test('requires sign-in and valid contact details', async ({ request }) => {
    expect((await request.post(URL, { data: { type: 'build', ...contact } })).status()).toBe(401)
    const customer = await createFixtureCustomer()
    const headers = { Cookie: customerSessionCookieHeader(customer.id) }
    try {
      for (const bad of [{ phone: '123' }, { usage: '' }, { budget: 10 }, { type: 'other' }, { parts: { nope: 'x' } }]) {
        expect((await request.post(URL, { headers, data: { type: 'build', ...contact, ...bad } })).status(), JSON.stringify(bad)).toBe(400)
      }
      expect(await prisma.customBuild.count({ where: { customerId: customer.id } })).toBe(0)
    } finally {
      await deleteFixtureCustomer(customer.id)
    }
  })

  test('a build uses catalog prices, refuses unsuitable parts, and stops at 3 open requests', async ({ request }) => {
    const customer = await createFixtureCustomer()
    const headers = { Cookie: customerSessionCookieHeader(customer.id) }
    const make = (category: 'cpu' | 'cooling', status: 'active' | 'inactive') =>
      prisma.product.create({ data: { sku: `PW-ASK-${category}-${status}-${Date.now()}`, name: 'PW Ask', category, status, sellingPrice: 1000, promoPrice: 800, stock: 1 } })
    const [cpu, hidden, fan] = [await make('cpu', 'active'), await make('cpu', 'inactive'), await make('cooling', 'active')]
    const send = (parts: object) => request.post(URL, { headers, data: { type: 'build', ...contact, parts } })
    try {
      expect((await send({ cpu: hidden.id })).status()).toBe(400)
      expect((await send({ gpu: cpu.id })).status()).toBe(400)
      expect((await send({ cooling: fan.id })).status()).toBe(400)

      const res = await send({ cpu: cpu.id })
      expect(res.status()).toBe(201)
      const { id, reference } = await res.json()
      const build = await prisma.customBuild.findUniqueOrThrow({ where: { id }, include: { components: true } })
      expect(build).toMatchObject({ customerId: customer.id, status: 'pending', orderNo: reference })
      expect(build.notes).toContain('0812345678')
      expect(build.notes).toContain('ชอบสีขาว')
      expect(build.notes).toContain('- PW Ask')
      expect(Number(build.components[0].price)).toBe(800)
      expect((await prisma.product.findUniqueOrThrow({ where: { id: cpu.id } })).stock).toBe(1)

      expect((await send({})).status()).toBe(201)
      expect((await send({})).status()).toBe(201)
      expect((await send({})).status()).toBe(400)
      const list = await (await request.get(URL, { headers })).json()
      expect(list).toHaveLength(3)
      expect(JSON.stringify(list)).not.toContain('0812345678')
      expect(list[0].request).toBe('การใช้งาน: เล่นเกม\nงบประมาณ: 25,000 บาท\nรายละเอียด: ชอบสีขาว')
    } finally {
      await prisma.customBuild.deleteMany({ where: { customerId: customer.id } })
      await prisma.product.deleteMany({ where: { id: { in: [cpu.id, hidden.id, fan.id] } } })
      await deleteFixtureCustomer(customer.id)
    }
  })

  test('an upgrade keeps what is known and marks the rest unknown', async ({ request }) => {
    const customer = await createFixtureCustomer()
    const headers = { Cookie: customerSessionCookieHeader(customer.id) }
    try {
      const res = await request.post(URL, { headers, data: { type: 'upgrade', ...contact, currentParts: { cpu: 'i5-8400' } } })
      expect(res.status()).toBe(201)
      const row = await prisma.computerUpgrade.findUniqueOrThrow({ where: { id: (await res.json()).id }, include: { items: true } })
      expect(row).toMatchObject({ customerPhone: '0812345678', status: 'pending_review' })
      expect(row.items).toHaveLength(8)
      expect(row.items.find((i) => i.slot === 'cpu')!.oldItemDescription).toBe('i5-8400')
      expect(row.items.find((i) => i.slot === 'gpu')!.oldItemDescription).toBe('ไม่ทราบ')
    } finally {
      await prisma.computerUpgrade.deleteMany({ where: { customerId: customer.id } })
      await deleteFixtureCustomer(customer.id)
    }
  })
})
