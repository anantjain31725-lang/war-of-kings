import { test, expect, type Page } from '@playwright/test'

const shot = (page: Page, name: string) => page.screenshot({ path: 'docs/screenshots/' + name + '.png' })
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })

async function assertNoOverflow(page: Page, label: string) {
  const overflow = await page.evaluate(() => ({
    scrollW: document.documentElement.scrollWidth,
    innerW: window.innerWidth,
    bodyScrollW: document.body.scrollWidth,
  }))
  expect(overflow.scrollW, `${label} documentElement overflow`).toBeLessThanOrEqual(overflow.innerW + 1)
  expect(overflow.bodyScrollW, `${label} body overflow`).toBeLessThanOrEqual(overflow.innerW + 1)
}

async function assertModalFits(page: Page, label: string) {
  await page.waitForTimeout(260)
  const rect = await page.locator('dialog[open]').evaluate(el => {
    const r = el.getBoundingClientRect()
    return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, scrollW: el.scrollWidth, clientW: el.clientWidth, vw: window.innerWidth, vh: window.innerHeight }
  })
  expect(rect.left, `${label} left`).toBeGreaterThanOrEqual(-1)
  expect(rect.right, `${label} right`).toBeLessThanOrEqual(rect.vw + 1)
  expect(rect.top, `${label} top`).toBeGreaterThanOrEqual(-1)
  expect(rect.bottom, `${label} bottom`).toBeLessThanOrEqual(rect.vh + 1)
  expect(rect.scrollW, `${label} horizontal scroll`).toBeLessThanOrEqual(rect.clientW + 2)
}

const errors: string[] = []
test.beforeEach(({ page }) => {
  errors.length = 0
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()) })
})
test.afterEach(() => expect(errors).toEqual([]))

test.describe('mobile portrait 360x800 (Android)', () => {
  test.use({ viewport: { width: 360, height: 800 }, hasTouch: true, isMobile: true })

  test('menu, timed AI match, knight vs bishop tap identification, legal move, history drawer, and settings modal', async ({ page }) => {
    await page.goto('/')
    await button(page, 'Play against AI').waitFor()
    await page.evaluate(() => document.fonts.ready)
    await page.waitForTimeout(950)
    await assertNoOverflow(page, '360x800 menu')
    await shot(page, 'mobile-360x800-menu')

    await button(page, 'Play against AI').tap()
    await assertModalFits(page, '360x800 AI modal')
    await page.getByLabel('Time per player').selectOption('5')
    await button(page, 'Start battle').tap()

    // Full-width interactive 2D tactical board is active by default on narrow portrait
    const board = page.getByLabel('Interactive 2D chess board')
    await expect(board).toBeVisible()
    await assertNoOverflow(page, '360x800 AI board')
    const box = await board.boundingBox()
    expect(box!.width).toBeGreaterThan(330)
    expect(await page.locator('.m-player-bar time').count()).toBe(2)

    // Distinguish Knight vs Bishop purely by tap (no hover)
    await page.locator('[data-square="g1"]').tap()
    await expect(page.locator('.m-turn')).toContainText('Knight')
    await expect(page.locator('.m-turn')).toContainText('Mounted Cavalry')
    await expect(page.locator('[data-square="f3"] .mm-dot')).toBeVisible()
    await shot(page, 'mobile-360x800-board')

    await page.locator('[data-square="f1"]').tap()
    await expect(page.locator('.m-turn')).toContainText('Bishop')
    await expect(page.locator('.m-turn')).toContainText('Warrior Priest')

    // Tap legal knight move and wait for Stockfish AI response
    await page.locator('[data-square="g1"]').tap()
    await page.locator('[data-square="f3"]').tap()
    await button(page, 'Move history').tap()
    await assertModalFits(page, '360x800 history drawer')
    await expect(page.locator('.mobile-ledger')).toContainText('Nf3')
    await button(page, 'Close').tap()
    await expect(page.locator('.m-turn')).toContainText('Silver', { timeout: 15000 })

    // Settings modal fits cleanly
    await button(page, 'Settings').tap()
    await assertModalFits(page, '360x800 settings modal')
    await shot(page, 'mobile-360x800-settings')
    await button(page, 'Close').tap()
  })
})

test.describe('mobile portrait 390x844 (iPhone)', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

  test('2D capture is skippable, promotion fits, and optional 3D view works', async ({ page }) => {
    await page.goto('/')
    await button(page, 'Local multiplayer').waitFor()
    await page.evaluate(() => document.fonts.ready)
    await assertNoOverflow(page, '390x844 menu')

    await button(page, 'Local multiplayer').tap()
    await page.getByLabel('Time per player').selectOption('10')
    await button(page, 'Start battle').tap()
    await expect(page.getByLabel('Interactive 2D chess board')).toBeVisible()
    await assertNoOverflow(page, '390x844 local board')
    await shot(page, 'mobile-390x844-board')

    // Load a capture position via More -> PGN/FEN records
    async function loadFen(fen: string) {
      await button(page, 'More controls').tap()
      await button(page, 'PGN / FEN records').tap()
      await button(page, 'FEN').tap()
      await assertModalFits(page, '390x844 FEN modal')
      await page.getByLabel('Game data').fill(fen)
      await button(page, 'Replace game from FEN').tap()
    }

    await loadFen('4k3/8/8/3p4/4P3/8/8/4K3 w - - 0 1')
    await page.locator('[data-square="e4"]').tap()
    await expect(page.locator('[data-square="d5"] .mm-cap')).toBeVisible()
    await page.locator('[data-square="d5"]').tap()

    // The 2D capture retains a touch-friendly Skip button
    const skipBtn = page.locator('.mobile-skip')
    await expect(skipBtn).toBeVisible()
    const skipBox = await skipBtn.boundingBox()
    expect(skipBox!.height).toBeGreaterThanOrEqual(42)
    await skipBtn.tap()

    // The board settles on the authoritative position and turn
    await expect(page.getByLabel('Interactive 2D chess board')).toBeVisible()
    await expect(page.locator('.m-turn')).toContainText('Crimson')
    await expect(page.locator('[data-square="d5"]')).toHaveAttribute('aria-label', /White Pawn/)
    await expect(page.locator('[data-square="e4"]')).toHaveAttribute('aria-label', 'e4')

    // Promotion modal fits without overflow
    await loadFen('7k/P7/8/8/8/8/8/4K3 w - - 0 1')
    await page.locator('[data-square="a7"]').tap()
    await page.locator('[data-square="a8"]').tap()
    await assertModalFits(page, '390x844 promotion modal')
    await shot(page, 'mobile-390x844-promotion')
    await button(page, 'Promote to q').tap()
    await expect(page.locator('[data-square="a8"]')).toHaveAttribute('aria-label', /White Queen/)

    // Optional narrow-screen 3D view renders cleanly and switches back to 2D
    await button(page, 'Switch to 3D view').tap()
    await page.waitForSelector('.battlefield[data-ready=true]', { timeout: 30000 })
    await page.waitForTimeout(1800)
    await assertNoOverflow(page, '390x844 3D view')
    await shot(page, 'mobile-390x844-3d')
    await button(page, 'Switch to 2D board').tap()
    await expect(page.getByLabel('Interactive 2D chess board')).toBeVisible()
  })
})

test.describe('mobile landscape viewports', () => {
  test.use({ hasTouch: true, isMobile: true })
  for (const vp of [{ width: 844, height: 390 }, { width: 800, height: 360 }]) {
    test(`landscape ${vp.width}x${vp.height} renders cleanly with no overflow and working modals`, async ({ page }) => {
      await page.setViewportSize(vp)
      await page.goto('/')
      await button(page, 'Local multiplayer').waitFor()
      await page.evaluate(() => document.fonts.ready)
      await assertNoOverflow(page, `${vp.width}x${vp.height} menu`)

      await button(page, 'Local multiplayer').tap()
      await assertModalFits(page, `${vp.width}x${vp.height} setup modal`)
      await page.getByLabel('Time per player').selectOption('5')
      await button(page, 'Start battle').tap()
      await expect(page.getByLabel('Interactive 2D chess board')).toBeVisible()
      await expect(page.locator('canvas')).toHaveCount(0)
      await button(page, 'Switch to 3D view').tap()
      await page.waitForSelector('.battlefield[data-ready=true]', { timeout: 30000 })
      await assertNoOverflow(page, `${vp.width}x${vp.height} 3D board`)
      await shot(page, `mobile-${vp.width}x${vp.height}-landscape-3d`)

      await button(page, 'Switch to 2D board').click()
      await expect(page.getByLabel('Interactive 2D chess board')).toBeVisible()
      await assertNoOverflow(page, `${vp.width}x${vp.height} 2D board`)
      await shot(page, `mobile-${vp.width}x${vp.height}-landscape`)

      await button(page, 'Settings').click()
      await assertModalFits(page, `${vp.width}x${vp.height} settings modal`)
      await button(page, 'Close').click()
    })
  }
})
