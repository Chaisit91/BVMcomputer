import { test, expect, type Locator, type Page } from '@playwright/test'
import { signIn } from '../support/app'

test.describe('PC build (จัดสเปคคอม)', () => {
  test('starts empty: nothing selected, total ฿0, and no build / reset buttons shown at all', async ({ page }) => {
    await page.goto('/build')
    await expect(page.getByRole('heading', { name: 'สรุปสเปคของคุณ' })).toBeVisible()
    // empty rows are just icon + category name: no status caption, no "(ไม่บังคับ)"
    const aside = page.locator('aside').first()
    await expect(aside.getByText('การ์ดจอ', { exact: true })).toBeVisible()
    await expect(aside.getByText('ซิงค์ลม / ชุดน้ำ', { exact: true })).toBeVisible()
    await expect(aside.getByText('ยังไม่ได้เลือก')).toHaveCount(0)
    await expect(aside.getByText('ไม่บังคับ')).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'สร้างชุดสเปคคอม' })).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'รีเซ็ต' })).toHaveCount(0)
  })

  test('picking a part fills the summary, raises the total and shows the build button; resetting hides it again', async ({ page }) => {
    await page.goto('/build')
    const option = page.getByRole('button', { name: /^เพิ่ม .* ลงในจัดสเปค$/ }).first()
    await expect(option).toBeVisible()
    await option.click()

    await expect(page.getByRole('button', { name: 'สร้างชุดสเปคคอม' })).toBeEnabled()
    await expect(page.getByRole('button', { name: 'รีเซ็ต' })).toBeVisible()
    await expect(page.getByRole('button', { name: /^นำ .* ออกจากจัดสเปค$/ }).first()).toBeVisible()

    await page.getByRole('button', { name: 'รีเซ็ต' }).click()
    await expect(page.getByRole('button', { name: 'สร้างชุดสเปคคอม' })).toHaveCount(0)
  })

  test("summary sidebar: total on top, 8 grey category rows, the chosen part opens a card under its own row", async ({ page }) => {
    await page.goto('/build')
    const aside = page.locator('aside').first()
    await expect(aside.getByLabel('ราคารวมสุทธิ')).toHaveText('฿0')
    await expect(aside.getByRole('button', { name: 'รีเซ็ตสเปค' })).toHaveCount(0)
    await expect(aside.getByRole('button', { name: 'แชร์สเปค' })).toHaveCount(0)
    const labels = ['ซีพียู', 'เมนบอร์ด', 'การ์ดจอ', 'แรม', 'สตอเรจ', 'พาวเวอร์ซัพพลาย', 'เคส', 'ซิงค์ลม / ชุดน้ำ']
    const rowButtons = aside.locator('button[type=button]:has(> span.truncate)')
    await expect(rowButtons).toHaveText(labels)

    // one container per category. Open category (CPU first) = white + raised and it stays so
    const group = (i: number) => rowButtons.nth(i).locator('xpath=..')
    await expect(aside.locator('button[aria-current="step"]')).toHaveCount(1)
    await expect(group(0)).toHaveCSS('background-color', 'rgb(255, 255, 255)')
    expect(await group(0).evaluate((el) => getComputedStyle(el).boxShadow)).not.toBe('none')
    // the others rest as flat grey with no shadow
    await expect(group(1)).toHaveCSS('background-color', 'rgb(244, 245, 247)')
    await expect(group(1)).toHaveCSS('box-shadow', 'none')
    await expect(group(1).locator('svg')).toHaveCount(1)
    await expect(page.getByRole('button', { name: /^เพิ่ม .* ลงในจัดสเปค$/ }).first()).toBeVisible() // layout has settled

    // hover is separate from the open category: CPU stays open + white while RAM (row 3) is hovered
    // hovering can scroll the page, so positions are measured relative to the open row (group 0), never absolute
    const offset = async (i: number) => (await group(i).boundingBox())!.y - (await group(0).boundingBox())!.y
    const ys = [0, 0, 0, 0, 0]
    for (let i = 0; i < 5; i++) ys[i] = await offset(i)
    const heights = await Promise.all([0, 1, 2, 3, 4].map(async (i) => (await group(i).boundingBox())!.height))
    const activeShadow = await group(0).evaluate((el) => getComputedStyle(el).boxShadow)
    await group(3).hover()
    // a grey row's grey softens a touch (still grey, never white) and gains a soft centred glow...
    await expect.poll(() => group(3).evaluate((el) => getComputedStyle(el).backgroundColor)).toBe('rgb(248, 248, 250)')
    await page.waitForTimeout(550)
    const greyGlow = await group(3).evaluate((el) => getComputedStyle(el).boxShadow)
    const greyLayers = [...greyGlow.matchAll(/rgba\(15, 23, 42, ([0-9.]+)\) (-?\d+)px (-?\d+)px (\d+)px/g)]
    expect(greyLayers.length).toBeGreaterThan(0)
    greyLayers.forEach((m) => { expect(Number(m[1])).toBeGreaterThan(0); expect(m[2]).toBe('0'); expect(m[3]).toBe('0') }) // visible, centred
    expect(greyGlow).not.toBe(activeShadow)
    // ...and that is all: no lift, no scale
    expect(await group(3).evaluate((el) => getComputedStyle(el).transform)).toBe('none')
    expect(await offset(3)).toBe(ys[3])
    await expect(rowButtons.first()).toHaveAttribute('aria-current', 'step') // hover never opens a category
    await expect(rowButtons.nth(3)).not.toHaveAttribute('aria-current', 'step')
    await expect(group(0)).toHaveCSS('background-color', 'rgb(255, 255, 255)')
    expect(await group(0).evaluate((el) => getComputedStyle(el).boxShadow)).toBe(activeShadow)
    for (const i of [1, 2, 4]) expect(await offset(i)).toBe(ys[i]) // neighbours don't move (no domino)
    for (const i of [0, 1, 2, 3, 4]) expect((await group(i).boundingBox())!.height).toBe(heights[i]) // nothing resizes
    // moving out: back to flat grey, in place, with no shadow
    await page.mouse.move(0, 0)
    await expect.poll(() => group(3).evaluate((el) => getComputedStyle(el).backgroundColor)).toBe('rgb(244, 245, 247)')
    await expect.poll(() => offset(3)).toBe(ys[3])
    await expect(group(3)).toHaveCSS('box-shadow', 'none')
    // pointer ON the open category: the grey glow eases down to ~40% (35–45%), never to zero; no border or other frame replaces it
    const alphas = (shadow: string) => [...shadow.matchAll(/rgba\(15, 23, 42, ([0-9.]+)\)/g)].map((m) => Number(m[1]))
    expect(alphas(activeShadow).length).toBeGreaterThan(0)
    alphas(activeShadow).forEach((v) => expect(v).toBeGreaterThan(0)) // resting: a visible glow...
    const glow = activeShadow.match(/rgba\(15, 23, 42, [0-9.]+\) (-?\d+)px (-?\d+)px (\d+)px/)! // x y blur
    expect(Number(glow[1])).toBe(0) // ...centred: no x/y offset, so it spreads evenly top, bottom and sides
    expect(Number(glow[2])).toBe(0)
    expect(Number(glow[3])).toBeGreaterThan(0)
    const restA = alphas(activeShadow)
    await group(0).hover()
    await page.waitForTimeout(650)
    const onShadow = await group(0).evaluate((el) => getComputedStyle(el).boxShadow)
    const onA = alphas(onShadow)
    expect(onA).toHaveLength(restA.length)
    onA.forEach((v, i) => { expect(v).toBeGreaterThan(0); expect(v / restA[i]).toBeGreaterThanOrEqual(0.35); expect(v / restA[i]).toBeLessThanOrEqual(0.45) })
    expect(onShadow).not.toMatch(/ 0px 0px 0px [1-9]/) // no spread ring standing in for a border
    expect(await group(0).evaluate((el) => getComputedStyle(el).borderTopWidth)).toBe('0px')
    await expect(group(0)).toHaveCSS('background-color', 'rgb(255, 255, 255)')
    await expect(rowButtons.first()).toHaveAttribute('aria-current', 'step')
    expect(await group(0).evaluate((el) => getComputedStyle(el).transform)).toBe('none')
    expect(await offset(1)).toBe(ys[1]) // nothing near it moved either
    expect((await group(0).boundingBox())!.height).toBe(heights[0]) // the outline is a ring: no size change
    // pointer leaves: the soft shadow comes back, still white
    await page.mouse.move(0, 0)
    await expect.poll(() => group(0).evaluate((el) => getComputedStyle(el).boxShadow)).toBe(activeShadow)
    await page.mouse.move(0, 0)
    await expect(group(0)).toHaveCSS('background-color', 'rgb(255, 255, 255)')

    await page.getByRole('button', { name: /^เพิ่ม .* ลงในจัดสเปค$/ }).first().click()
    // the row stays; the card appears right under it (same wrapper), the other rows are untouched
    await expect(rowButtons).toHaveText(labels)
    const cpuGroup = rowButtons.first().locator('xpath=..')
    const card = cpuGroup.getByRole('button', { name: /^ลบ .* ออกจากสรุปสเปค$/ })
    await expect(card).toHaveCount(1)
    // the card shows only thumb, name, price and trash: no spec link under the price
    await expect(cpuGroup.getByRole('link')).toHaveCount(0)
    await expect(cpuGroup).not.toContainText('ดูสเปคอุปกรณ์')
    await expect(aside.getByRole('button', { name: /^ลบ / })).toHaveCount(1)
    await expect(aside.getByLabel('ราคารวมสุทธิ')).not.toHaveText('฿0')
    await expect(aside.getByRole('button', { name: 'รีเซ็ตสเปค' })).toBeVisible()
    await expect(aside.getByRole('button', { name: 'แชร์สเปค' })).toBeVisible()

    // choosing another category keeps the pick; trash removes it and the total returns to zero
    await rowButtons.nth(1).click()
    await expect(aside.getByRole('button', { name: /^ลบ / })).toHaveCount(1)
    await card.click()
    await expect(aside.getByRole('button', { name: /^ลบ / })).toHaveCount(0)
    await expect(aside.getByLabel('ราคารวมสุทธิ')).toHaveText('฿0')
    await expect(page.getByRole('status')).toContainText('ลบสินค้าในหมวดหมู่ ซีพียู')
  })

  test("summary sidebar: each chosen part lives in its own category container; removing one leaves the others", async ({ page }) => {
    await page.goto('/build')
    const aside = page.locator('aside').first()
    const rowButtons = aside.locator('button[type=button]:has(> span.truncate)')
    const group = (i: number) => rowButtons.nth(i).locator('xpath=..')
    const trash = (i: number) => group(i).getByRole('button', { name: /^ลบ .* ออกจากสรุปสเปค$/ })
    const add = page.getByRole('button', { name: /^เพิ่ม .* ลงในจัดสเปค$/ }).first()

    await expect(add).toBeVisible()
    await add.click() // CPU
    await rowButtons.nth(1).click()
    await expect(rowButtons.nth(1)).toHaveAttribute('aria-current', 'step')
    await expect(add).toBeVisible()
    await add.click() // mainboard

    await expect(trash(0)).toHaveCount(1)
    await expect(trash(1)).toHaveCount(1)
    await expect(aside.getByRole('button', { name: /^ลบ / })).toHaveCount(2)
    await expect(rowButtons).toHaveText(['ซีพียู', 'เมนบอร์ด', 'การ์ดจอ', 'แรม', 'สตอเรจ', 'พาวเวอร์ซัพพลาย', 'เคส', 'ซิงค์ลม / ชุดน้ำ'])
    const total = await aside.getByLabel('ราคารวมสุทธิ').innerText()

    await trash(0).click() // remove only the CPU
    await expect(trash(0)).toHaveCount(0)
    await expect(trash(1)).toHaveCount(1)
    await expect(rowButtons.nth(1)).toHaveAttribute('aria-current', 'step') // switching/removing never moves the open category
    expect(await aside.getByLabel('ราคารวมสุทธิ').innerText()).not.toBe(total)

    // with a part chosen, hovering an empty row still floats it and the open row keeps its own state
    await group(4).hover()
    await expect.poll(() => group(4).evaluate((el) => getComputedStyle(el).backgroundColor)).toBe('rgb(248, 248, 250)')
    await expect(rowButtons.nth(1)).toHaveAttribute('aria-current', 'step')
    await expect(group(1)).toHaveCSS('background-color', 'rgb(255, 255, 255)')
    await page.mouse.move(0, 0)
    await expect.poll(() => group(4).evaluate((el) => getComputedStyle(el).backgroundColor)).toBe('rgb(244, 245, 247)')

    // alternate removing and picking across categories: every part stays in its own group
    await rowButtons.nth(2).click()
    await expect(add).toBeVisible()
    await add.click() // gpu
    await expect(trash(2)).toHaveCount(1)
    await trash(1).click()
    await expect(trash(1)).toHaveCount(0)
    await expect(trash(2)).toHaveCount(1)
    await expect(aside.getByRole('button', { name: /^ลบ / })).toHaveCount(1)
  })

  test("summary sidebar never scrolls inside itself: it grows with its content and the page does the scrolling", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 })
    await page.goto('/build')
    const aside = page.locator('aside').first()
    const rowButtons = aside.locator('button[type=button]:has(> span.truncate)')
    const add = page.getByRole('button', { name: /^เพิ่ม .* ลงในจัดสเปค$/ }).first()

    // no element from the rows up to <body> may be a scroll container, have a fixed height, or be position:sticky
    const audit = () => aside.evaluate((el) => {
      const bad: string[] = []
      for (let n: HTMLElement | null = el; n && n !== document.documentElement; n = n.parentElement) {
        const cs = getComputedStyle(n)
        if (/(auto|scroll)/.test(cs.overflowY) && n.scrollHeight > n.clientHeight + 1) bad.push('scrolls:' + n.tagName + '.' + n.className.toString().slice(0, 40))
        if (n === el.parentElement || n === el) { /* aside + its direct parent */ }
        if (cs.position === 'sticky' && n === el) bad.push('sticky aside')
      }
      el.querySelectorAll<HTMLElement>('*').forEach((d) => {
        const cs = getComputedStyle(d)
        if (/(auto|scroll)/.test(cs.overflowY) && d.scrollHeight > d.clientHeight + 1) bad.push('inner scroll:' + d.tagName + '.' + d.className.toString().slice(0, 40))
        if (cs.maxHeight !== 'none' && d.tagName !== 'IMG') bad.push('max-height on ' + d.tagName + ':' + cs.maxHeight)
      })
      return bad
    })
    const asideHeight = async () => (await aside.boundingBox())!.height

    expect(await audit()).toEqual([])
    const emptyH = await asideHeight()

    await expect(add).toBeVisible()
    await add.click()
    expect(await audit()).toEqual([])
    const oneH = await asideHeight()
    expect(oneH).toBeGreaterThan(emptyH)

    let last = oneH
    for (let i = 1; i < 8; i++) {
      await rowButtons.nth(i).click()
      await expect(add).toBeVisible()
      await add.click()
      const h = await asideHeight()
      expect(h).toBeGreaterThan(last) // every chosen part makes the sidebar taller
      last = h
      expect(await audit()).toEqual([])
    }
    // every category now holds a part, all visible with nothing scrolled away
    await expect(aside.getByRole('button', { name: /^ลบ / })).toHaveCount(8)
    expect(last).toBeGreaterThan(720) // taller than the viewport, yet no inner scrollbar (audit above)

    // the page is what scrolls: the sidebar moves up with it and its last button becomes reachable
    const before = (await aside.boundingBox())!.y
    await page.mouse.move(100, 400)
    await page.mouse.wheel(0, 600)
    await expect.poll(async () => (await aside.boundingBox())!.y).toBeLessThan(before)
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
    await expect(aside.getByRole('button', { name: 'สร้างชุดสเปคคอม' })).toBeInViewport()
  })

  test("summary sidebar: share copies a text summary of the picks", async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'])
    await page.goto('/build')
    await page.getByRole('button', { name: /^เพิ่ม .* ลงในจัดสเปค$/ }).first().click()
    await page.getByRole('button', { name: 'แชร์สเปค' }).click()
    const copied = await page.evaluate(() => navigator.clipboard.readText())
    expect(copied).toContain('สเปคคอมจาก BVM COMPUTER')
    expect(copied).toContain('ราคารวมสุทธิ')
  })

  test('"สร้างชุดสเปคคอม" opens a cart preview instead of silently adding', async ({ page }) => {
    await page.goto('/build')
    await page.getByRole('button', { name: /^เพิ่ม .* ลงในจัดสเปค$/ }).first().click()
    await page.getByRole('button', { name: 'สร้างชุดสเปคคอม' }).click()
    await expect(page.getByRole('dialog')).toBeVisible()
    // The dialog hides the page behind it from assistive tech, so look for the (hidden) badge explicitly.
    await expect(page.getByRole('button', { name: 'ตะกร้าสินค้า 0 ชิ้น', includeHidden: true }).first()).toBeAttached()
  })
  test.describe('"ยืนยันการสั่งซื้อ" loading overlay', () => {
    const overlay = (page: Page) => page.getByRole('status').filter({ hasText: 'กำลังโหลดสเปค...' })
    // Picks CPU + mainboard, opens the popup, and starts recording when the overlay appears / is gone and when the URL changes.
    async function openPopup(page: Page) {
      await page.goto('/build')
      await signIn(page) // buying needs an account
      const rowButtons = page.locator('aside').first().locator('button[type=button]:has(> span.truncate)')
      for (const i of [0, 1]) {
        await rowButtons.nth(i).click()
        await page.getByRole('button', { name: /^เพิ่ม .* ลงในจัดสเปค$/ }).first().click()
      }
      await page.getByRole('button', { name: 'สร้างชุดสเปคคอม' }).click()
      await expect(page.getByRole('dialog')).toBeVisible()
      await expect(overlay(page)).toHaveCount(0) // not before confirming
      await page.evaluate(() => {
        const w = window as unknown as { __t: Record<string, number> }
        w.__t = {}
        const find = () => [...document.querySelectorAll('[role=status]')].find((n) => n.textContent?.includes('กำลังโหลดสเปค'))
        new MutationObserver(() => {
          const el = find()
          if (el && !w.__t.shown) w.__t.shown = performance.now()
          if (!el && w.__t.shown && !w.__t.gone) w.__t.gone = performance.now()
          if (location.pathname === '/cart' && !w.__t.nav) w.__t.nav = performance.now()
        }).observe(document.body, { childList: true, subtree: true, attributes: true })
      })
    }
    const confirm = async (page: Page) => {
      await page.evaluate(() => { (window as unknown as { __t: Record<string, number> }).__t.click = performance.now() })
      await page.getByRole('button', { name: 'ยืนยันการสั่งซื้อ' }).dblclick()
    }
    const times = (page: Page) => page.evaluate(() => (window as unknown as { __t: Record<string, number> }).__t)

    test('fast add: stays at least 1.5s, fades out, and only then opens the cart (each part added once)', async ({ page }) => {
      await openPopup(page)
      await confirm(page)
      await expect(overlay(page)).toBeVisible()
      await page.waitForTimeout(1200)
      await expect(overlay(page)).toBeVisible() // the cart is long done, but the overlay is still up
      await expect(page).toHaveURL(/\/build/)
      await page.waitForURL('**/cart')
      const t = await times(page)
      expect(t.gone - t.click).toBeGreaterThanOrEqual(1500 + 200) // 1.5s minimum + the 250ms fade-out
      expect(t.gone - t.click).toBeLessThan(2600)
      expect(t.nav).toBeGreaterThanOrEqual(t.gone) // never navigates while the overlay is still there
      await expect(page.getByRole('button', { name: 'ตะกร้าสินค้า 2 ชิ้น' }).first()).toBeVisible()
    })

    test('slow add: the overlay stays until the work is really done, then opens the cart', async ({ page }) => {
      await openPopup(page)
      // Hold animation frames: the add waits on them, so the work cannot finish until we let go (~2.5s later).
      await page.evaluate(() => {
        const w = window as unknown as { __raf: typeof requestAnimationFrame; __release: () => void }
        w.__raf = window.requestAnimationFrame
        const queued: FrameRequestCallback[] = []
        window.requestAnimationFrame = (cb) => { queued.push(cb); return 0 }
        w.__release = () => { window.requestAnimationFrame = w.__raf; queued.splice(0).forEach((cb) => w.__raf(cb)) }
      })
      await confirm(page)
      await expect(overlay(page)).toBeVisible()
      await page.waitForTimeout(2500) // well past 1.5s…
      await expect(overlay(page)).toBeVisible() // …but the work isn't done, so it stays
      await expect(page).toHaveURL(/\/build/)
      await page.evaluate(() => (window as unknown as { __release: () => void }).__release())
      await page.waitForURL('**/cart')
      const t = await times(page)
      expect(t.gone - t.click).toBeGreaterThanOrEqual(2500)
      expect(t.nav).toBeGreaterThanOrEqual(t.gone)
      await expect(page.getByRole('button', { name: 'ตะกร้าสินค้า 2 ชิ้น' }).first()).toBeVisible()
    })

    test('the minimum-time helper: waits for the slower of work and 1.5s, and passes a failure on at once', async ({ page }) => {
      await page.goto('/build')
      const r = await page.evaluate(async () => {
        const { atLeast } = await import('/src/lib/minDuration.ts')
        const run = async (work: Promise<unknown>) => { const t = performance.now(); try { await atLeast(work, 1500); return ['ok', performance.now() - t] } catch { return ['fail', performance.now() - t] } }
        return {
          fast: await run(Promise.resolve(1)),
          slow: await run(new Promise((res) => setTimeout(res, 2500))),
          failed: await run(Promise.reject(new Error('x'))),
        }
      })
      expect(r.fast[0]).toBe('ok'); expect(r.fast[1]).toBeGreaterThanOrEqual(1495); expect(r.fast[1]).toBeLessThan(1800)
      expect(r.slow[0]).toBe('ok'); expect(r.slow[1]).toBeGreaterThanOrEqual(2495); expect(r.slow[1]).toBeLessThan(2800)
      expect(r.failed[0]).toBe('fail'); expect(r.failed[1]).toBeLessThan(200)
    })
  })
  test.describe('search + filters', () => {
    const SEARCH = { name: 'ค้นหาสินค้าในรายการจัดสเปค' }
    const priceOf = (text: string) => Number(text.match(/฿\s*([\d,]+)/)?.[1].replace(/,/g, ''))
    // The product column's header (title + search + dropdowns); the product cards are buttons outside it.
    const header = (page: Page) => page.getByRole('searchbox', SEARCH).locator('xpath=ancestor::div[.//h2][2]')
    const optionCards = (page: Page) => page.locator('a[href^="/product/"]').filter({ hasText: /฿/ })
    const pill = (page: Page, name: string | RegExp) =>
      header(page).getByRole('button', { name, exact: typeof name === 'string' })

    test('sits in the right-hand column above the products, headed with the category name and its count', async ({ page }) => {
      await page.goto('/build')
      await expect(optionCards(page).first()).toBeVisible()
      const search = await page.getByRole('searchbox', SEARCH).boundingBox()
      const summary = await page.getByRole('heading', { name: 'สรุปสเปคของคุณ' }).boundingBox()
      const firstCard = await optionCards(page).first().boundingBox()
      expect(search!.x).toBeGreaterThan(summary!.x + summary!.width) // right of the spec summary, not above both columns
      expect(search!.y).toBeLessThan(firstCard!.y)
      await expect(page.getByRole('heading', { level: 2, name: /^ซีพียู \(\d+\)$/ })).toBeVisible()
      await expect(page.getByRole('searchbox', SEARCH)).toHaveAttribute('placeholder', 'ค้นหารุ่น...')
    })

    test('CPU filters are Brand, Socket, Series, Price Range, plus the sort dropdown and "ล้างทั้งหมด"', async ({ page }) => {
      await page.goto('/build')
      for (const name of ['Brand', 'Socket', 'Series', 'Price Range', 'เรียงตาม: แนะนำ']) {
        await expect(pill(page, name)).toBeVisible()
      }
      await expect(pill(page, 'ล้างทั้งหมด')).toBeDisabled()
    })

    test('the count in the heading follows the list', async ({ page }) => {
      await page.goto('/build')
      await expect(optionCards(page).first()).toBeVisible()
      const total = await optionCards(page).count()
      await expect(page.getByRole('heading', { level: 2, name: new RegExp(`\\(${total}\\)$`) })).toBeVisible()
      await page.getByRole('searchbox', SEARCH).fill('zzz-no-such-product')
      await expect(page.getByRole('heading', { level: 2, name: /\(0\)$/ })).toBeVisible()
    })

    test('search narrows the list to matching products and shows them again when cleared', async ({ page }) => {
      await page.goto('/build')
      await expect(optionCards(page).first()).toBeVisible()
      const before = await optionCards(page).count()
      const box = page.getByRole('searchbox', SEARCH)
      await box.fill('zzz-no-such-product')
      await expect(optionCards(page)).toHaveCount(0)
      await box.fill('')
      await expect(optionCards(page)).toHaveCount(before)
    })

    test('a Brand filter keeps only that brand, and "ทั้งหมด" clears it', async ({ page }) => {
      await page.goto('/build')
      await expect(optionCards(page).first()).toBeVisible()
      const before = await optionCards(page).count()
      await pill(page, 'Brand').click()
      await page.getByRole('menuitemradio', { name: 'AMD' }).click()
      await expect(pill(page, 'AMD')).toBeVisible()
      const amd = await optionCards(page).count()
      expect(amd).toBeGreaterThan(0)
      expect(amd).toBeLessThan(before)
      for (const card of await optionCards(page).all()) await expect(card).not.toContainText(/intel/i)

      await pill(page, 'AMD').click()
      await page.getByRole('menuitemradio', { name: 'ทั้งหมด' }).click()
      await expect(optionCards(page)).toHaveCount(before)
    })

    test('the Price Range filter keeps only products in that range', async ({ page }) => {
      await page.goto('/build')
      await expect(optionCards(page).first()).toBeVisible()
      const before = await optionCards(page).count()
      await pill(page, 'Price Range').click()
      await page.getByRole('menuitemradio', { name: '฿5,000 - ฿10,000' }).click()
      const prices = (await optionCards(page).allInnerTexts()).map(priceOf)
      expect(prices.length).toBeGreaterThan(0)
      expect(prices.length).toBeLessThan(before)
      for (const price of prices) {
        expect(price).toBeGreaterThanOrEqual(5000)
        expect(price).toBeLessThan(10000)
      }
    })

    test('"ล้างทั้งหมด" resets the search and every filter', async ({ page }) => {
      await page.goto('/build')
      await expect(optionCards(page).first()).toBeVisible()
      const before = await optionCards(page).count()
      await pill(page, 'Brand').click()
      await page.getByRole('menuitemradio', { name: 'AMD' }).click()
      await page.getByRole('searchbox', SEARCH).fill('ryzen')
      await expect(pill(page, 'ล้างทั้งหมด')).toBeEnabled()
      await pill(page, 'ล้างทั้งหมด').click()
      await expect(page.getByRole('searchbox', SEARCH)).toHaveValue('')
      await expect(pill(page, 'Brand')).toBeVisible()
      await expect(optionCards(page)).toHaveCount(before)
      await expect(pill(page, 'ล้างทั้งหมด')).toBeDisabled()
    })

    test('sorting by price works in both directions', async ({ page }) => {
      await page.goto('/build')
      await expect(optionCards(page).first()).toBeVisible()
      const prices = async () => (await optionCards(page).allInnerTexts()).map(priceOf)
      for (const [label, dir] of [['ราคา: ต่ำ-สูง', 1], ['ราคา: สูง-ต่ำ', -1]] as const) {
        await pill(page, /^เรียงตาม: /).click()
        await page.getByRole('menuitemradio', { name: label }).click()
        const list = await prices()
        expect(list.length).toBeGreaterThan(1)
        expect(list).toEqual([...list].sort((a, b) => (a - b) * dir))
      }
    })

    test('switching category changes the heading, count and filters, clears the search, and keeps the search box where it was', async ({ page }) => {
      await page.goto('/build')
      const box = page.getByRole('searchbox', SEARCH)
      const frame = async () => (await box.locator('xpath=ancestor::label').boundingBox())!
      const first = await frame()
      await box.fill('intel')

      await page.getByRole('button', { name: /การ์ดจอ/ }).first().click()
      await expect(box).toHaveValue('')
      await expect(page.getByRole('heading', { level: 2, name: /^การ์ดจอ \(\d+\)$/ })).toBeVisible()
      for (const name of ['GPU Series', 'GPU Chipset', 'VRAM', 'Memory Type', 'Price Range']) {
        await expect(pill(page, name)).toBeVisible()
      }
      await expect(pill(page, 'Socket')).toHaveCount(0)

      for (const step of [/พาวเวอร์ซัพพลาย/, /ซิงค์ลม/]) {
        await page.getByRole('button', { name: step }).first().click()
        const now = await frame()
        expect(now.width).toBeCloseTo(first.width, 0)
        expect(now.x).toBeCloseTo(first.x, 0)
      }
    })
  })
  test.describe('product card interactions', () => {
    const cards = (page: Page) => page.locator('a[href^="/product/"]').filter({ hasText: /฿/ })
    const addButton = (page: Page, index = 0) => page.getByRole('button', { name: /^เพิ่ม .* ลงในจัดสเปค$/ }).nth(index)
    const removeButton = (page: Page) => page.getByRole('button', { name: /^นำ .* ออกจากจัดสเปค$/ })
    const toast = (page: Page) => page.getByRole('status')
    const style = (locator: ReturnType<Page['locator']>, prop: string) =>
      locator.evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), prop)
    const BRAND = 'rgb(226, 0, 26)'
    const SLATE_200 = 'rgb(226, 232, 240)'

    test('the card shows the name, the price and a + button, and no spec chips', async ({ page }) => {
      await page.goto('/build')
      const card = cards(page).first()
      await expect(card).toBeVisible()
      await expect(card.getByRole('heading', { level: 3 })).toBeVisible()
      await expect(card).toContainText('฿')
      await expect(card.locator('li')).toHaveCount(0)
      await expect.poll(() => style(addButton(page), 'background-color')).toBe('rgb(255, 255, 255)')
    })

    test('hovering makes the card float with a deeper shadow only (no darker border), never moving it or its neighbours', async ({ page }) => {
      await page.goto('/build')
      await expect(cards(page).first()).toBeVisible()
      const all = cards(page)
      const first = all.first()
      const layout = () => all.evaluateAll((els) => els.map((el) => { const r = el.getBoundingClientRect(); return [el.offsetLeft, el.offsetTop, el.offsetWidth, el.offsetHeight, r.top + window.scrollY, r.left + window.scrollX] }))
      const before = await layout()
      const shadow = await style(first, 'box-shadow')
      const border = await style(first, 'border-top-color')
      await first.hover()
      await expect.poll(async () => style(first, 'box-shadow')).not.toBe(shadow)
      await page.waitForTimeout(450)
      expect(await style(first, 'border-top-color')).toBe(border) // the grey border does not darken
      expect(await style(first, 'outline-color')).toBe('rgba(0, 0, 0, 0)') // no outline either
      expect(await style(first, 'transform')).toBe('none')
      expect(await layout()).toEqual(before) // not a pixel moved, scaled or reflowed

      // sweeping the pointer quickly across several cards: each one is independent, nothing ever shifts (no domino)
      const boxes = await all.evaluateAll((els) => els.slice(0, 4).map((el) => { const r = el.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height - 40] }))
      for (let i = 0; i < 3; i++) {
        for (const [x, y] of boxes) await page.mouse.move(x, y, { steps: 3 })
        for (const [x, y] of [...boxes].reverse()) await page.mouse.move(x, y, { steps: 3 })
        expect(await layout()).toEqual(before)
        for (let n = 0; n < 4; n++) expect(await style(all.nth(n), 'transform')).toBe('none')
      }

      await page.mouse.move(0, 0)
      await expect.poll(async () => style(first, 'box-shadow')).toBe(shadow)
      await expect.poll(async () => style(first, 'border-top-color')).toBe(border)
    })

    test('hover has two levels: anywhere on the card makes it float, only the photo area zooms the picture', async ({ page }) => {
      await page.goto('/build')
      await expect(cards(page).first()).toBeVisible()
      const card = cards(page).first()
      // Mock data has no photos, so the category icon (same photo box, same hover classes) stands in for the picture.
      const picture = card.locator('svg').first()
      const zoom = () => picture.evaluate((el) => {
        const m = getComputedStyle(el).transform
        return m === 'none' ? 1 : Number(m.match(/matrix\(([^,]+)/)![1])
      })
      // "floating" = the deeper shadow is showing; the card itself never transforms
      const floating = async () => (await shadow()) !== resting && (await card.evaluate((el) => getComputedStyle(el).transform)) === 'none'
      const shadow = () => card.evaluate((el) => getComputedStyle(el).boxShadow)
      const layout = (index: number) => cards(page).nth(index).evaluate((el) => [el.offsetLeft, el.offsetTop, el.offsetWidth, el.offsetHeight])

      await card.scrollIntoViewIfNeeded()
      await page.mouse.wheel(0, 120)
      await page.waitForTimeout(300)
      const box = (await card.boundingBox())!
      const photo = (await picture.locator('xpath=..').boundingBox())!
      const name = (await card.getByRole('heading', { level: 3 }).boundingBox())!
      const at = {
        photo: [photo.x + photo.width / 2, photo.y + photo.height / 2],
        name: [name.x + 20, name.y + name.height / 2],
        price: [box.x + 24, box.y + box.height - 24],
        'empty space': [box.x + box.width / 2, box.y + box.height - 50],
      } as const
      const resting = await shadow()
      const neighbour = await layout(1)
      const own = await layout(0)
      const settle = () => page.waitForTimeout(450)
      const reset = async () => { await page.mouse.move(0, 0); await settle() }

      // 1–3: name, price, empty space → card floats, picture stays at normal size
      for (const area of ['name', 'price', 'empty space'] as const) {
        await reset()
        await page.mouse.move(...at[area])
        await settle()
        expect(await floating(), 'card floating with the pointer on the ' + area).toBe(true)
        expect(await zoom(), 'picture NOT zoomed on the ' + area).toBe(1)
      }

      // 4: photo → card floats AND picture zooms
      await reset()
      await page.mouse.move(...at.photo)
      await settle()
      expect(await floating()).toBe(true)
      expect(await zoom()).toBeGreaterThan(1.03)

      // 5: move from the photo to the name → picture zooms back, card stays floating
      await page.mouse.move(...at.name, { steps: 8 })
      await settle()
      expect(await zoom()).toBe(1)
      expect(await floating()).toBe(true)
      expect(await shadow()).not.toBe(resting)

      // neighbours and the card's own place in the layout never moved
      expect(await layout(1)).toEqual(neighbour)
      expect(await layout(0)).toEqual(own)

      // 6: leave the card → everything back to normal
      await reset()
      expect(await zoom()).toBe(1)
      expect(await shadow()).toBe(resting)
    })

    test('the + button is white with a red border and red icon, and turns solid red on hover', async ({ page }) => {
      await page.goto('/build')
      const sign = (b: Locator) => b.locator('svg').evaluate((el) => { const c = getComputedStyle(el); return [c.stroke, c.opacity, getComputedStyle(el.parentElement!).opacity].join('|') })
      const button = addButton(page)
      await expect(button).toBeVisible()
      await expect.poll(() => style(button, 'background-color')).toBe('rgb(255, 255, 255)')
      expect(await style(button, 'border-top-color')).toBe(BRAND)
      expect(await style(button, 'color')).toBe(BRAND)
      await button.hover()
      await expect.poll(() => style(button, 'background-color')).toBe(BRAND)
      expect(await style(button, 'color')).toBe('rgb(255, 255, 255)')
      expect(await sign(button)).toBe('rgb(255, 255, 255)|1|1') // pure white sign, nothing faded
    })

    test('clicking the card opens that product in a new tab, and neither adds the part nor changes this page', async ({ page, context }) => {
      await page.goto('/build')
      const card = cards(page).first()
      await expect(card).toBeVisible()
      const href = await card.getAttribute('href')
      expect(href).toMatch(/^\/product\/cpu\/\w+/)
      const [popup] = await Promise.all([context.waitForEvent('page'), card.getByRole('heading', { level: 3 }).click()])
      await popup.waitForLoadState()
      expect(new URL(popup.url()).pathname).toBe(href)
      await popup.close()

      await expect(page).toHaveURL(/\/build$/)
      await expect(removeButton(page)).toHaveCount(0) // nothing was picked
      await expect(page.getByRole('button', { name: 'สร้างชุดสเปคคอม' })).toHaveCount(0)
    })

    test('clicking + adds the part (notice, − state, sidebar) without opening a tab or leaving the page', async ({ page, context }) => {
      await page.goto('/build')
      const opened: string[] = []
      context.on('page', (p) => opened.push(p.url()))
      const pickedRows = page.locator('aside').first().getByRole('button', { name: /^ลบ .* ออกจากสรุปสเปค$/ })
      await expect(pickedRows).toHaveCount(0)
      const name = (await cards(page).first().getByRole('heading', { level: 3 }).innerText()).trim()

      await addButton(page).click()

      const minus = removeButton(page)
      await expect(minus).toHaveCount(1)
      await expect.poll(() => style(minus, 'background-color')).toBe('rgb(226, 0, 26)') // dark red = chosen
      expect(await minus.locator('svg').evaluate((el) => { const c = getComputedStyle(el); return [c.stroke, c.opacity, getComputedStyle(el.parentElement!).opacity].join('|') })).toBe('rgb(255, 255, 255)|1|1')
      await expect(pickedRows).toHaveCount(1)
      // the chosen card gets no red frame: the − button and the sidebar are what show it is chosen
      await page.mouse.move(0, 0)
      await page.waitForTimeout(450)
      const picked = cards(page).first()
      expect(await style(picked, 'border-top-color')).toBe(SLATE_200)
      expect(await style(picked, 'outline-color')).toBe('rgba(0, 0, 0, 0)')
      expect(await style(picked, 'box-shadow')).toBe(await style(cards(page).nth(1), 'box-shadow')) // no ring
      await expect(toast(page)).toContainText('เพิ่มสินค้าในหมวดหมู่ ซีพียู แล้ว')
      await expect(page.getByRole('complementary').or(page.locator('main')).getByText(name).first()).toBeVisible()
      await expect(page.getByRole('button', { name: 'สร้างชุดสเปคคอม' })).toBeEnabled()
      await page.waitForTimeout(500)
      expect(opened).toEqual([])
      await expect(page).toHaveURL(/\/build$/)
    })

    test('clicking − takes the part out again (notice): button back to white +, sidebar empty again', async ({ page }) => {
      await page.goto('/build')
      await addButton(page).click()
      await expect(removeButton(page)).toHaveCount(1)

      await removeButton(page).click()

      await expect(toast(page)).toContainText('ลบสินค้าในหมวดหมู่ ซีพียู แล้ว')
      await page.mouse.move(0, 0) // the pointer was still on the button, which shows its hover colour
      await expect(removeButton(page)).toHaveCount(0)
      await expect(addButton(page)).toBeVisible()
      await expect(page.getByRole('button', { name: 'สร้างชุดสเปคคอม' })).toHaveCount(0)
      await expect(page.locator('aside').first().getByRole('button', { name: /^ลบ .* ออกจากสรุปสเปค$/ })).toHaveCount(0)
    })

    test('the button follows the real selection: picking another CPU moves the − to it, reset clears it', async ({ page }) => {
      await page.goto('/build')
      const buttonOf = (index: number) => cards(page).nth(index).locator('xpath=following-sibling::button')
      await addButton(page, 0).click()
      await expect(buttonOf(0)).toHaveAttribute('aria-pressed', 'true')

      // picking a second CPU replaces the first: the − moves to the second card, the first goes back to +
      await buttonOf(1).click()
      await expect(buttonOf(1)).toHaveAttribute('aria-pressed', 'true')
      await expect(buttonOf(0)).toHaveAttribute('aria-pressed', 'false')
      await expect(removeButton(page)).toHaveCount(1)

      await page.getByRole('button', { name: 'รีเซ็ต' }).click()
      await expect(removeButton(page)).toHaveCount(0)
    })

    test('the notice is a dark bar at the bottom centre that names only the category — green tick when added, red bin when removed', async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 800 })
      await page.goto('/build')
      const name = (await cards(page).first().getByRole('heading', { level: 3 }).innerText()).trim()
      const bar = toast(page)
      const progress = bar.locator('[data-toast-progress]')

      await addButton(page).click()
      await expect(bar).toHaveText('เพิ่มสินค้าในหมวดหมู่ ซีพียู แล้ว')
      expect(await bar.locator('strong').innerText()).toBe('ซีพียู')
      expect(Number(await style(bar.locator('strong'), 'font-weight'))).toBeGreaterThanOrEqual(700)
      expect(Number(await style(bar.locator('xpath=./span').nth(1), 'font-weight'))).toBeLessThan(600)
      // nothing but the category: no product name, no picture, no total, no undo / restore
      await expect(bar).not.toContainText(name)
      await expect(bar.locator('img')).toHaveCount(0)
      await expect(bar).not.toContainText('ยอดรวม')
      await expect(bar.getByRole('button')).toHaveCount(1) // only the close button
      await expect(bar.getByRole('button', { name: 'ปิดการแจ้งเตือน' })).toBeVisible()
      // look: #18181B, 14px corners, 3px progress bar in green, glowing green round icon
      await page.waitForTimeout(400)
      expect(await style(bar, 'background-color')).toBe('rgb(24, 24, 27)')
      expect(await style(bar, 'border-top-left-radius')).toBe('14px')
      expect(await style(bar, 'overflow')).toBe('hidden')
      expect(await style(progress, 'height')).toBe('3px')
      expect(await style(progress, 'background-color')).toBe('rgb(34, 197, 94)')
      const icon = bar.locator('span[aria-hidden]').first()
      expect(await style(icon, 'border-top-color')).toBe('rgb(34, 197, 94)')
      expect(await style(icon, 'box-shadow')).not.toBe('none')
      // sits 24px above the bottom edge, centred, floating over the page
      const box = (await bar.boundingBox())!
      expect(Math.abs(800 - (box.y + box.height) - 24)).toBeLessThan(2)
      expect(Math.abs(box.x + box.width / 2 - 640)).toBeLessThan(2)
      expect(await style(bar.locator('xpath=..'), 'position')).toBe('fixed')
      expect(box.width).toBeLessThan(560) // fits its text, it is not stretched

      await removeButton(page).click()
      await expect(bar).toHaveText('ลบสินค้าในหมวดหมู่ ซีพียู แล้ว')
      await page.waitForTimeout(400)
      expect(await style(progress, 'background-color')).toBe('rgb(239, 68, 68)')
      expect(await style(icon, 'border-top-color')).toBe('rgb(239, 68, 68)')
      await expect(bar.locator('svg').first()).toBeVisible()

      // phone: still on screen
      await page.setViewportSize({ width: 360, height: 700 })
      const small = (await bar.boundingBox())!
      expect(small.x).toBeGreaterThanOrEqual(0)
      expect(small.x + small.width).toBeLessThanOrEqual(360)
    })

    test('the progress bar runs down over 3 seconds and the notice closes by itself', async ({ page }) => {
      await page.goto('/build')
      await addButton(page).click()
      const bar = toast(page)
      const progress = bar.locator('[data-toast-progress]')
      await expect(bar).toBeVisible()
      const scale = () => progress.evaluate((el) => el.getBoundingClientRect().width / el.parentElement!.getBoundingClientRect().width)
      expect(await scale()).toBeGreaterThan(0.9) // starts full
      await page.waitForTimeout(1500)
      const half = await scale()
      expect(half).toBeGreaterThan(0.3)
      expect(half).toBeLessThan(0.7) // about half way
      await page.waitForTimeout(1000)
      await expect(bar).toBeVisible() // ~2.5s: still there
      await expect(bar).toHaveCount(0, { timeout: 1500 }) // gone by ~3.2s
    })

    test('hovering pauses the bar and the timer, and leaving carries on from where they stopped', async ({ page }) => {
      await page.goto('/build')
      await addButton(page).click()
      const bar = toast(page)
      const progress = bar.locator('[data-toast-progress]')
      const scale = () => progress.evaluate((el) => el.getBoundingClientRect().width / el.parentElement!.getBoundingClientRect().width)
      await expect(bar).toBeVisible()
      await page.waitForTimeout(1000) // ~1s used, ~2s left
      await bar.hover()
      const frozen = await scale()
      await page.waitForTimeout(3500) // far longer than the whole 3s
      await expect(bar).toBeVisible()
      expect(Math.abs((await scale()) - frozen)).toBeLessThan(0.02) // the bar did not move
      await page.mouse.move(5, 5) // leave
      await page.waitForTimeout(1000)
      await expect(bar).toBeVisible() // ~1s of the remaining ~2s used
      expect(await scale()).toBeLessThan(frozen) // moving again, from where it stopped
      expect(await scale()).toBeGreaterThan(0)
      await expect(bar).toHaveCount(0, { timeout: 2000 }) // not restarted from 3s: gone ~1s later
    })

    test('one clock drives both: the bar is empty when the notice closes, and in/out hovering never restarts it', async ({ page }) => {
      await page.goto('/build')
      await addButton(page).click()
      const bar = toast(page)
      const progress = bar.locator('[data-toast-progress]')
      const width = () => progress.evaluate((el) => el.getBoundingClientRect().width / el.parentElement!.getBoundingClientRect().width)
      await expect(bar).toBeVisible()
      const t0 = Date.now()
      // jitter the pointer in and out many times; only the time spent OUTSIDE counts, so well over 3s of wall time pass
      for (let i = 0; i < 9; i++) {
        await bar.hover(); await page.waitForTimeout(250)
        await page.mouse.move(5, 5); await page.waitForTimeout(150)
      }
      const stillThere = await bar.isVisible()
      expect(stillThere).toBe(true)
      expect(Date.now() - t0).toBeGreaterThan(3200) // more than the whole 3s of wall time has passed, yet it is still open…
      const w = await width()
      expect(w).toBeGreaterThan(0.1) // …because only the time spent outside counted: the bar is part-way, neither restarted nor drained
      expect(w).toBeLessThan(0.9)
      // now stay away: it must be empty at the very moment it closes
      let last = 1
      // looked up and measured in one step: the notice can leave the page between two
      const remaining = () => page.evaluate(() => {
        const el = document.querySelector('[data-toast-progress]')
        return el ? el.getBoundingClientRect().width / el.parentElement!.getBoundingClientRect().width : -1
      })
      await expect.poll(async () => { const now = await remaining(); if (now >= 0) last = now; return now }, { timeout: 4000, intervals: [30] }).toBe(-1)
      expect(last).toBeLessThan(0.08) // the last width seen before it closed: (almost) 0% — the bar never outlived or outran the notice
    })

    test('the ✕ closes the notice straight away', async ({ page }) => {
      await page.goto('/build')
      await addButton(page).click()
      await expect(toast(page)).toBeVisible()
      await toast(page).getByRole('button', { name: 'ปิดการแจ้งเตือน' }).click()
      await expect(toast(page)).toHaveCount(0, { timeout: 800 })
      await expect(removeButton(page)).toHaveCount(1) // closing the notice leaves the pick as it was
    })

    test('a new notice replaces the old one (never stacked) and names the category the user acted on', async ({ page }) => {
      await page.goto('/build')
      await addButton(page).click()
      await expect(toast(page)).toContainText('ซีพียู')
      await page.getByRole('button', { name: /การ์ดจอ/ }).first().click()
      await addButton(page).click()
      await expect(toast(page)).toHaveCount(1)
      await expect(toast(page)).toHaveText('เพิ่มสินค้าในหมวดหมู่ การ์ดจอ แล้ว')
      await removeButton(page).click()
      await expect(toast(page)).toHaveCount(1)
      await expect(toast(page)).toHaveText('ลบสินค้าในหมวดหมู่ การ์ดจอ แล้ว')
    })

    test('every category names itself in the notice, for both adding and removing', async ({ page }) => {
      await page.goto('/build')
      const all: [RegExp, string][] = [
        [/^ซีพียู/, 'ซีพียู'], [/^เมนบอร์ด/, 'เมนบอร์ด'], [/^การ์ดจอ/, 'การ์ดจอ'], [/^แรม/, 'แรม'],
        [/^สตอเรจ/, 'อุปกรณ์จัดเก็บข้อมูล'], [/^พาวเวอร์ซัพพลาย/, 'พาวเวอร์ซัพพลาย'], [/^เคส/, 'เคส'], [/^ซิงค์ลม/, 'ซิงค์ลม / ชุดน้ำ'],
      ]
      for (const [button, title] of all) {
        await page.getByRole('button', { name: button }).first().click()
        await addButton(page).click()
        await expect(toast(page)).toHaveText(`เพิ่มสินค้าในหมวดหมู่ ${title} แล้ว`)
        await removeButton(page).click()
        await expect(toast(page)).toHaveText(`ลบสินค้าในหมวดหมู่ ${title} แล้ว`)
      }
    })

    test('works in the other categories too (links to the right product page, adds and removes with a notice naming that category)', async ({ page }) => {
      await page.goto('/build')
      for (const [step, slug] of [[/การ์ดจอ/, 'gpu'], [/ซิงค์ลม/, /^(air|liquid)-cooler$/], [/เคส/, 'case']] as const) {
        await page.getByRole('button', { name: step }).first().click()
        const href = await cards(page).first().getAttribute('href')
        const parts = href!.split('/')
        if (typeof slug === 'string') expect(parts[2]).toBe(slug)
        else expect(parts[2]).toMatch(slug)
        await addButton(page).click()
        await expect(removeButton(page)).toHaveCount(1)
        await expect(toast(page)).toContainText('เพิ่มสินค้าในหมวดหมู่')
        await removeButton(page).click()
        await expect(removeButton(page)).toHaveCount(0)
        await expect(toast(page)).toContainText('ลบสินค้าในหมวดหมู่')
      }
    })
  })

})

test.describe('PC upgrade advisor', () => {
  test('step 1 shows the spec form and the step indicator', async ({ page }) => {
    await page.goto('/upgrade-pc')
    await expect(page.locator('main form').first()).toBeVisible()
    await expect(page.getByText('อัปเกรด').first()).toBeVisible()
  })

  test('continuing with an empty form is blocked: an incomplete-spec dialog opens and it stays on step 1', async ({ page }) => {
    await page.goto('/upgrade-pc')
    await page.locator('main button[type="submit"]').first().click()
    await expect(page).toHaveURL(/\/upgrade-pc$/)
    await expect(page.getByRole('dialog')).toBeVisible() // the 'incomplete spec' dialog
  })

  test('the later steps are reachable by URL and render inside the layout', async ({ page }) => {
    for (const path of ['/upgrade-pc/select', '/upgrade-pc/analyze', '/upgrade-pc/summary']) {
      await page.goto(path)
      await expect(page.locator('main')).toBeVisible()
      await expect(page.locator('footer')).toBeVisible()
    }
  })
})
