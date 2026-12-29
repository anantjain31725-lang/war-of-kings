import { test, expect, type Page } from '@playwright/test'
import { PerspectiveCamera, Vector3 } from 'three'
import type { Square } from 'chess.js'
import { center } from '../src/game/board/coordinates'

const shot = (page: Page, name: string) => page.screenshot({ path: 'docs/screenshots/' + name + '.png' })
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })

async function ready(page: Page) {
  await page.waitForSelector('.battlefield[data-ready=true]', { timeout: 30000 })
  await page.waitForFunction(() => document.querySelector('canvas')?.width)
  await page.waitForTimeout(1600)
}

async function click(page: Page, square: Square) {
  const camera = new PerspectiveCamera(38, 1440 / 900, 0.06, 95)
  camera.position.set(0, 12.6, 7.2)
  camera.lookAt(0, -0.25, 0)
  camera.updateMatrixWorld()
  const [x, z] = center(square)
  const v = new Vector3(x, 0.055, z).project(camera)
  await page.mouse.click((v.x + 1) * 720, (1 - v.y) * 450)
}

async function loadFen(page: Page, fen: string) {
  await button(page, 'Game records').click()
  await button(page, 'FEN').click()
  await page.getByLabel('Game data').fill(fen)
  await button(page, 'Replace game from FEN').click()
  await page.waitForTimeout(500)
}

const errors: string[] = []
test.beforeEach(({ page }) => {
  errors.length = 0
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()) })
})
test.afterEach(() => expect(errors).toEqual([]))

test('Living Chess starts classic, morphs into warriors on capture, returns to classic winner, and handles special captures', async ({ page }) => {
  await page.goto('/')
  await button(page, 'Local multiplayer').click()
  await button(page, 'Start battle').click()
  await ready(page)

  // A fresh match defaults to Warriors. Select Living Chess to verify its transformation.
  await button(page, 'Settings').click()
  const style = page.getByRole('combobox', { name: 'Display mode' })
  await expect(style).toHaveValue('hybrid')
  await style.selectOption('living')
  await button(page, 'Close').click()
  await shot(page, 'living-before')

  // Quiet move: zero transformation, stays idle/done immediately without transform-in.
  await click(page, 'e2')
  await click(page, 'e4')
  await expect(page.locator('.battlefield')).not.toHaveAttribute('data-phase', 'transform-in')
  await page.waitForTimeout(800)

  // Load Knight capture position and capture before/during/after screenshots.
  await loadFen(page, 'rnbqkbnr/ppp2ppp/8/4p3/8/5N2/PPPPPPPP/RNBQKB1R w KQkq - 0 2')
  const battlefield = page.locator('.battlefield')
  // Capture phase changes continuously so taking screenshots cannot consume a short phase.
  const phases = await battlefield.evaluateHandle(element => {
    const visited: string[] = []
    const observer = new MutationObserver(() => {
      const phase = element.getAttribute('data-phase')
      if (phase && visited.at(-1) !== phase) visited.push(phase)
      if (phase === 'idle') observer.disconnect()
    })
    observer.observe(element, { attributes: true, attributeFilter: ['data-phase'] })
    return visited
  })
  await click(page, 'f3')
  await click(page, 'e5')

  // Verify full natural completion restores idle classic board with updated turn & square.
  await expect(battlefield).toHaveAttribute('data-phase', 'idle', { timeout: 5000 })
  await expect(page.locator('.turn')).toContainText('Crimson')
  const observed = await phases.jsonValue()
  await phases.dispose()
  expect(observed.filter(phase => phase !== 'done')).toEqual(['transform-in', 'duel', 'transform-out', 'idle'])
  await expect(page.locator('.ledger')).toContainText('Nxe5')
  await shot(page, 'living-after')

  // Verify en passant capture triggers Living Chess transformation and skips cleanly.
  await loadFen(page, '4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 2')
  await click(page, 'e5')
  await click(page, 'd6')
  await expect(page.locator('.battlefield')).toHaveAttribute('data-phase', 'transform-in', { timeout: 5000 })
  await page.keyboard.press('Space')
  await expect(page.locator('.battlefield')).toHaveAttribute('data-phase', 'idle')
  await expect(page.locator('.turn')).toContainText('Crimson')

  // Verify capture-promotion transforms and returns as promoted classic piece (Knight).
  await loadFen(page, '1r5k/P7/8/8/8/8/7p/4K3 w - - 0 1')
  await click(page, 'a7')
  await click(page, 'b8')
  await button(page, 'Promote to n').click()
  await expect(page.locator('.battlefield')).toHaveAttribute('data-phase', 'transform-in', { timeout: 5000 })
  await page.keyboard.press('Space')
  await expect(page.locator('.battlefield')).toHaveAttribute('data-phase', 'idle')
  await button(page, 'Game records').click()
  await button(page, 'FEN').click()
  await expect(page.getByLabel('Game data')).toHaveValue('1N5k/8/8/8/8/8/7p/4K3 b - - 0 1')
  await button(page, 'Close').click()
})

test('mobile 2D Living Chess capture completes without loading a 3D scene', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
  const page = await ctx.newPage()
  const mobileErrors: string[] = []
  page.on('pageerror', e => mobileErrors.push(e.message))
  try {
    await page.goto('/')
    await button(page, 'Local multiplayer').tap()
    await button(page, 'Start battle').tap()
    await expect(page.getByLabel('Interactive 2D chess board')).toBeVisible()

    await button(page, 'Settings').tap()
    await page.getByRole('combobox', { name: 'Display mode' }).selectOption('living')
    await button(page, 'Close').tap()

    // Load quick pawn capture position.
    await button(page, 'More controls').tap()
    await button(page, 'PGN / FEN records').tap()
    await button(page, 'FEN').tap()
    await page.getByLabel('Game data').fill('4k3/8/8/3p4/4P3/8/8/4K3 w - - 0 1')
    await button(page, 'Replace game from FEN').tap()

    await page.locator('[data-square="e4"]').tap()
    await page.locator('[data-square="d5"]').tap()

    await expect(page.locator('[data-square="d5"] .flat-captured')).toBeVisible()
    await expect(page.getByLabel('Interactive 2D chess board')).toBeVisible()
    await expect(page.locator('canvas')).toHaveCount(0)
    await expect(page.locator('.flat-move')).toHaveCount(0)
    expect(await page.evaluate(() => performance.getEntriesByType('resource')
      .some(resource => resource.name.includes('/assets/models/')))).toBe(false)
    await expect(page.locator('.m-turn')).toContainText('Crimson')
    await expect(page.locator('[data-square="d5"]')).toHaveAttribute('aria-label', /White Pawn/)
    await expect(page.locator('[data-square="e4"]')).toHaveAttribute('aria-label', 'e4')
    expect(mobileErrors).toEqual([])
  } finally {
    await ctx.close()
  }
})

test('WebGL unavailable on desktop can continue the same match in 2D', async ({ page }) => {
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, options?: unknown) {
      if (kind === 'webgl2' || kind === 'webgl') return null
      return Reflect.apply(getContext, this, [kind, options])
    } as typeof getContext
  })
  await page.goto('/')
  await button(page, 'Local multiplayer').click()
  await button(page, 'Start battle').click()
  await expect(page.getByRole('alert')).toContainText('WebGL not supported')
  const help = page.getByRole('link', { name: 'How to fix graphics errors' })
  const path = await help.getAttribute('href')
  expect((await page.request.get(path!)).ok()).toBe(true)
  await button(page, 'Continue in 2D').click()
  await expect(page.getByLabel('Interactive 2D chess board')).toBeVisible()
  await page.locator('[data-square=e2]').click()
  await page.locator('[data-square=e4]').click()
  await expect(page.locator('.ledger')).toContainText('e4')
  await expect(page.locator('[data-square=e4]')).toHaveAttribute('aria-label', 'e4 White Pawn')
  await expect(page.locator('canvas')).toHaveCount(0)
})
