import { test, expect } from '@playwright/test'
import { loginAs } from './support/login'
import { createFixtureAdmin, deleteFixtureAdmin } from './support/fixtures'

test('a server that drops out for a moment neither signs the admin out nor shows an error', async ({ page, context }) => {
  const admin = await createFixtureAdmin('inventory_manager')
  try {
    await loginAs(context, admin.id, admin.role)
    const failed = new Set<string>()
    await page.route(/\/api\/(auth\/me|storages)$/, (route) => {
      const url = route.request().url()
      if (failed.has(url)) return route.continue()
      failed.add(url)
      return route.fulfill({ status: 500, body: '' }) // what the dev proxy answers while the backend restarts
    })
    await page.goto('/inventory/storage')
    await expect(page.getByRole('row').nth(1)).toBeVisible({ timeout: 20_000 })
    await expect(page).toHaveURL(/\/inventory\/storage$/)
    expect(failed.size).toBe(2)
  } finally {
    await deleteFixtureAdmin(admin.id)
  }
})

test('the dashboard asks for one light product summary, not every category in full', async ({ page, context }) => {
  const admin = await createFixtureAdmin('super_admin')
  try {
    await loginAs(context, admin.id, admin.role)
    const asked: string[] = []
    page.on('request', (request) => asked.push(new URL(request.url()).pathname))
    await page.goto('/dashboard')
    await expect(page.getByRole('heading', { name: 'สต็อกแต่ละหมวด' })).toBeVisible({ timeout: 20_000 })
    expect(asked).toContain('/api/dashboard/products')
    expect(asked.filter((path) => /^\/api\/(cpus|gpus|motherboards|promo-sets)$/.test(path))).toEqual([])
  } finally {
    await deleteFixtureAdmin(admin.id)
  }
})
