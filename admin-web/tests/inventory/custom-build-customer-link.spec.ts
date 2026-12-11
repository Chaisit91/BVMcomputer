import { test, expect } from '@playwright/test'
import { loginAs } from '../support/login'
import { createFixtureAdmin, createFixtureCustomer, deleteFixtureAdmin, deleteFixtureCustomer, prisma } from '../support/fixtures'

// One minimal active product per of the 8 slots custom-build needs — just
// enough for each ProductPicker to have something selectable.
async function seedComponentProducts(suffix: string) {
  const common = { sellingPrice: 1000, status: 'active' as const, stock: 5 }
  const [cpu, gpu, motherboard, ram, storage, psu, pcCase, cooling] = await Promise.all([
    prisma.product.create({
      data: {
        ...common,
        category: 'cpu',
        sku: `PW-CPU-${suffix}`,
        name: `PW CPU ${suffix}`,
        cpu: {
          create: {
            series: 'x', processorLine: 'x', socket: 'AM5', processorNumber: 'x', cores: 1, threads: 1,
            baseFrequencyGhz: 1, maxTurboFrequencyGhz: 1, l2CacheMb: 1, l3CacheMb: 1, graphics: 'x',
            tdpWatts: 1, maxTdpWatts: 1, warrantyMonths: 12,
          },
        },
      },
    }),
    prisma.product.create({
      data: { ...common, category: 'gpu', sku: `PW-GPU-${suffix}`, name: `PW GPU ${suffix}`, gpu: { create: { series: 'x', model: 'x', chipsetModel: 'x', memorySize: '8GB' } } },
    }),
    prisma.product.create({ data: { ...common, category: 'motherboard', sku: `PW-MB-${suffix}`, name: `PW Mainboard ${suffix}` } }),
    prisma.product.create({ data: { ...common, category: 'ram', sku: `PW-RAM-${suffix}`, name: `PW RAM ${suffix}`, ram: { create: { series: 'x' } } } }),
    prisma.product.create({ data: { ...common, category: 'storage', sku: `PW-STO-${suffix}`, name: `PW Storage ${suffix}` } }),
    prisma.product.create({ data: { ...common, category: 'psu', sku: `PW-PSU-${suffix}`, name: `PW PSU ${suffix}`, psu: { create: { displayCode: `PW-PSU-CODE-${suffix}` } } } }),
    prisma.product.create({ data: { ...common, category: 'case', sku: `PW-CASE-${suffix}`, name: `PW Case ${suffix}`, case: { create: { displayCode: `PW-CASE-CODE-${suffix}` } } } }),
    prisma.product.create({ data: { ...common, category: 'cooling', sku: `PW-COOL-${suffix}`, name: `PW Cooling ${suffix}`, cooling: { create: { displayCode: `PW-COOL-CODE-${suffix}` } } } }),
  ])
  return { cpu, gpu, motherboard, ram, storage, psu, case: pcCase, cooling }
}

async function fillAllSlots(page: import('@playwright/test').Page, products: Record<string, { id: string; name: string }>) {
  const labels: Record<string, string> = {
    cpu: 'CPU', gpu: 'GPU', motherboard: 'Mainboard', ram: 'RAM',
    storage: 'Storage', psu: 'PSU', case: 'Case', cooling: 'Cooling',
  }
  for (const [slot, label] of Object.entries(labels)) {
    await page
      .locator('label')
      .filter({ hasText: new RegExp(`^${label}$`) })
      .locator('xpath=following-sibling::select')
      .selectOption(products[slot].id)
  }
}

test.describe('Custom build create page — linking to a real customer account', () => {
  test('picking an existing customer sets customerId; typing a fresh name keeps it a guest', async ({ page, context }) => {
    const admin = await createFixtureAdmin('inventory_manager')
    const customer = await createFixtureCustomer()
    const suffix = Date.now().toString()
    const products = await seedComponentProducts(suffix)
    let firstBuildId: string | undefined
    let secondBuildId: string | undefined

    try {
      await loginAs(context, admin.id, admin.role)
      await page.goto('/inventory/custom-build/new')

      // --- linked case: search and pick the fixture customer ---
      await page.locator('input[placeholder^="ชื่อลูกค้า"]').fill(customer.fullName.slice(0, 10))
      await page.getByRole('button', { name: customer.fullName }).click()
      await expect(page.getByText('ผูกบัญชีแล้ว')).toBeVisible()

      await fillAllSlots(page, products)
      await page.getByRole('button', { name: 'บันทึกข้อมูล' }).click()
      await expect(page).toHaveURL(/\/inventory\/custom-build$/)

      const linked = await prisma.customBuild.findFirstOrThrow({ where: { customerNameSnapshot: customer.fullName } })
      firstBuildId = linked.id
      expect(linked.customerId).toBe(customer.id)

      // --- guest case: type a brand-new name nobody in the system has ---
      await page.goto('/inventory/custom-build/new')
      const guestName = `PW Guest ${suffix}`
      await page.locator('input[placeholder^="ชื่อลูกค้า"]').fill(guestName)
      await expect(page.getByText('ผูกบัญชีแล้ว')).toHaveCount(0)

      await fillAllSlots(page, products)
      await page.getByRole('button', { name: 'บันทึกข้อมูล' }).click()
      await expect(page).toHaveURL(/\/inventory\/custom-build$/)

      const guest = await prisma.customBuild.findFirstOrThrow({ where: { customerNameSnapshot: guestName } })
      secondBuildId = guest.id
      expect(guest.customerId).toBeNull()
    } finally {
      if (firstBuildId) await prisma.customBuild.delete({ where: { id: firstBuildId } })
      if (secondBuildId) await prisma.customBuild.delete({ where: { id: secondBuildId } })
      await prisma.product.deleteMany({ where: { id: { in: Object.values(products).map((p) => p.id) } } })
      await deleteFixtureCustomer(customer.id)
      await deleteFixtureAdmin(admin.id)
    }
  })
})
