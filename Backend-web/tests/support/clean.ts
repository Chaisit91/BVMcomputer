import path from 'node:path'
import { config } from 'dotenv'

config({ path: path.resolve(__dirname, '../../.env'), quiet: true })
import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from '../../generated/prisma'

/**
 * Tests run against the shop's own database, so a run that is stopped halfway leaves its records on the live pages.
 * This removes them before every run, and by hand with `npm run test:clean`. Only names tests use, and only after
 * 15 minutes, so a run still in progress keeps its data.
 */
export default async function clean(minutes = 15) {
  const age = typeof minutes === 'number' ? minutes : 15 // Playwright passes its config here
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) })
  const old = { createdAt: { lt: new Date(Date.now() - age * 60_000) } }
  const named = (field: string) => ['PW ', 'PW-', 'Fixture ', 'Playwright Fixture'].map((startsWith) => ({ [field]: { startsWith } }))
  const removed: Record<string, number> = {}
  try {
    const testCustomer = { email: { startsWith: 'pw-', endsWith: '@test.local' } }
    const testAdmin = { ...testCustomer, ...old }
    // Customers carry no date of their own; the number in the address is when it was made.
    const customers = (await prisma.customer.findMany({ where: testCustomer, select: { id: true, email: true } }))
      .filter(({ email }) => Number(email.match(/\d{13}/)?.[0] ?? 0) < old.createdAt.lt.getTime())
      .map(({ id }) => id)

    removed.orders = (await prisma.order.deleteMany({ where: { ...old, OR: [...named('orderCode'), ...named('customerName'), { customerId: { in: customers } }] } })).count
    removed.builds = (await prisma.customBuild.deleteMany({ where: { ...old, OR: [...named('customerNameSnapshot'), { customerId: { in: customers } }] } })).count
    removed.upgrades = (await prisma.computerUpgrade.deleteMany({ where: { ...old, OR: [...named('customerNameSnapshot'), { customerId: { in: customers } }] } })).count
    await prisma.chatConversation.deleteMany({ where: { customerId: { in: customers } } })
    removed.customers = (await prisma.customer.deleteMany({ where: { id: { in: customers } } })).count
    removed.products = (await prisma.product.deleteMany({ where: { ...old, OR: [...named('sku'), ...named('name')] } })).count
    removed.banners = (await prisma.banner.deleteMany({ where: { ...old, OR: named('name') } })).count
    removed.articles = (await prisma.article.deleteMany({ where: { ...old, OR: named('title') } })).count
    removed.coupons = (await prisma.coupon.deleteMany({ where: { ...old, code: { startsWith: 'PW' } } })).count
    await prisma.announcement.deleteMany({ where: { author: testAdmin } })
    removed.admins = (await prisma.adminAccount.deleteMany({ where: testAdmin })).count
  } finally {
    await prisma.$disconnect()
  }
  const total = Object.values(removed).reduce((sum, count) => sum + count, 0)
  if (total || require.main === module) console.log('Leftover test records removed:', removed)
}

if (require.main === module) void clean()
