import { test, expect, type Page } from '@playwright/test'

const button = (page: Page) => page.getByRole('button', { name: 'ปรึกษาแอดมิน' })
const EDGE = 16

async function box(page: Page) {
  const b = await button(page).boundingBox()
  return b!
}

async function drag(page: Page, toX: number, toY: number) {
  const from = await box(page)
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2)
  await page.mouse.down()
  await page.mouse.move(toX, toY, { steps: 8 })
  await page.mouse.up()
}

test('the chat button is on every page', async ({ page }) => {
  for (const path of ['/', '/category/cpu', '/build', '/articles', '/register']) {
    await page.goto(path)
    await expect(button(page), path).toBeVisible()
  }
})

test('dropped anywhere, it slides to the nearer side and stays there after a reload; dragging never opens the chat', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/')
  await drag(page, 400, 300)
  await expect.poll(async () => Math.round((await box(page)).x)).toBe(EDGE)
  await expect(button(page)).toBeVisible() // hidden while the chat is open
  const { y } = await box(page)

  await page.reload()
  await expect.poll(async () => Math.round((await box(page)).x)).toBe(EDGE)
  expect(Math.abs((await box(page)).y - y)).toBeLessThan(2)

  await drag(page, 900, 790) // right half, and below the screen edge
  await expect.poll(async () => { const b = await box(page); return Math.round(b.x + b.width) }).toBe(1280 - EDGE)
  const b = await box(page)
  expect(b.y + b.height).toBeLessThanOrEqual(800 - EDGE + 1)
})

test('a click opens the chat, and Escape brings the button back', async ({ page }) => {
  await page.goto('/')
  await button(page).click()
  await expect(button(page)).toBeHidden()
  await page.keyboard.press('Escape')
  await expect(button(page)).toBeVisible()
})

test('it starts in the bottom-left corner until the customer moves it', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/')
  await expect.poll(async () => Math.round((await box(page)).x)).toBe(EDGE)
  const b = await box(page)
  expect(Math.round(b.y + b.height)).toBe(800 - EDGE)
})
