import { mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { preview } from 'vite'
import { chromium, expect } from '@playwright/test'
import { PerspectiveCamera, Vector3 } from 'three'

const evidenceIndex = process.argv.indexOf('--evidence')
const evidence = evidenceIndex === -1 ? undefined : process.argv[evidenceIndex + 1]
if (evidenceIndex !== -1 && !evidence) throw new Error('Pass an output directory after --evidence.')
if (evidence) await mkdir(evidence, { recursive: true })
const server = await preview({ preview: { host: '127.0.0.1', port: 4188, strictPort: true } })
const origin = 'http://127.0.0.1:4188'
let browser
const viewport = { width: 1440, height: 900 }
const initialCamera = new PerspectiveCamera(38, viewport.width / viewport.height, .06, 95)
initialCamera.position.set(0, 12.6, 7.2)
initialCamera.lookAt(0, -.25, 0)
initialCamera.updateMatrixWorld()
const capturePosition = 'rnbqkbnr/ppp2ppp/8/4p3/8/5N2/PPPPPPPP/RNBQKB1R w KQkq - 0 2'
const button = (page, name) => page.getByRole('button', { name, exact: true })
const save = (page, name) => evidence && page.screenshot({ path: join(evidence, name + '.jpg'), type: 'jpeg', quality: 83 })

function summarize(intervals) {
  const sorted = [...intervals].sort((a, b) => a - b)
  const ms = intervals.reduce((total, delta) => total + delta, 0)
  return {
    frames: intervals.length,
    ms: Math.round(ms),
    fps: ms ? +(1000 * intervals.length / ms).toFixed(1) : null,
    p95Ms: sorted.length ? +sorted[Math.ceil(sorted.length * .95) - 1].toFixed(1) : null,
  }
}

async function select(page, square) {
  const point = new Vector3(square.charCodeAt(0) - 100.5, .055, 4.5 - Number(square[1])).project(initialCamera)
  await page.mouse.click((point.x + 1) * viewport.width / 2, (1 - point.y) * viewport.height / 2)
}

async function move(page, from, to) {
  await select(page, from)
  await expect(page.locator('.turn')).toContainText(from)
  await select(page, to)
}

async function setStyle(page, label) {
  await button(page, 'Settings').click()
  await page.getByRole('combobox', { name: 'Display mode' }).selectOption({ label })
  await button(page, 'Close').click()
  await page.waitForTimeout(450)
}

async function loadCapture(page) {
  await button(page, 'Game records').click()
  await button(page, 'FEN').click()
  await page.getByLabel('Game data').fill(capturePosition)
  await button(page, 'Replace game from FEN').click()
  await expect(page.getByRole('dialog', { name: 'Game records' })).toHaveCount(0)
  await page.waitForTimeout(300)
}

async function idleOrPointer(page, pointer = false) {
  const sample = page.evaluate(() => new Promise(resolve => {
    const intervals = []
    let prior
    let start
    function tick(time) {
      start ??= time
      if (prior !== undefined) intervals.push(time - prior)
      prior = time
      if (time - start < 3000) requestAnimationFrame(tick)
      else resolve(intervals)
    }
    requestAnimationFrame(tick)
  }))
  if (pointer) {
    const end = performance.now() + 3000
    let i = 0
    while (performance.now() < end) {
      await page.mouse.move(390 + i % 550, 310 + (i * 13) % 440)
      i += 53
    }
  }
  return summarize(await sample)
}

async function sampleMove(page, from, to) {
  await page.evaluate(() => {
    window.benchmarkMove = new Promise((resolve, reject) => {
      const intervals = []
      let previous
      const field = document.querySelector('.battlefield')
      const timeout = performance.now() + 15000
      function tick(time) {
        if (time > timeout) return reject(new Error('No completed move sequence was observed.'))
        if (field.dataset.phase !== 'idle') {
          if (previous !== undefined) intervals.push(time - previous)
          previous = time
        } else if (previous !== undefined) {
          intervals.push(time - previous)
          return resolve(intervals)
        }
        requestAnimationFrame(tick)
      }
      requestAnimationFrame(tick)
    })
  })
  await move(page, from, to)
  return summarize(await page.evaluate(() => window.benchmarkMove))
}

try {
  browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'msedge' })
  const page = await browser.newPage({ viewport })
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(origin)
  await button(page, 'Local multiplayer').click()
  await page.getByLabel('Time per player').selectOption('5')
  const start = performance.now()
  await button(page, 'Start battle').click()
  await page.waitForSelector('.battlefield[data-ready=true]', { timeout: 45000 })
  const coldReadyMs = Math.round(performance.now() - start)
  await page.waitForTimeout(1600)
  const renderer = await page.evaluate(() => {
    const canvas = document.querySelector('canvas')
    const gl = canvas.getContext('webgl2')
    const info = gl.getExtension('WEBGL_debug_renderer_info')
    return { gpu: gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER), buffer: [canvas.width, canvas.height] }
  })
  await save(page, 'traditional-3d')
  const living = { idle: await idleOrPointer(page), normal: await sampleMove(page, 'e2', 'e4') }
  await loadCapture(page)
  living.capture = await sampleMove(page, 'f3', 'e5')
  if (evidence) {
    await loadCapture(page)
    await move(page, 'f3', 'e5')
    await page.locator('.battlefield[data-phase=duel]').waitFor()
    await page.waitForTimeout(living.capture.ms * .34)
    await save(page, 'living-capture')
    await page.locator('.battlefield[data-phase=idle]').waitFor()
  }
  await button(page, 'More controls').click()
  await button(page, 'Restart battle').click()
  await button(page, 'Confirm').click()
  await setStyle(page, 'Warriors')
  await save(page, 'warriors')
  const warriors = { idle: await idleOrPointer(page), pointer: await idleOrPointer(page, true), normal: await sampleMove(page, 'e2', 'e4') }
  await loadCapture(page)
  warriors.capture = await sampleMove(page, 'f3', 'e5')
  console.log(JSON.stringify({ browser: browser.version(), viewport, renderer, coldReadyMs, living, warriors, pageErrors: errors }, null, 2))
  if (errors.length) process.exitCode = 1
  if (evidence) {
    await button(page, 'Settings').click()
    await save(page, 'settings')
    const mobile = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
    await mobile.goto(origin)
    await button(mobile, 'Local multiplayer').tap()
    await mobile.getByLabel('Time per player').selectOption('5')
    await button(mobile, 'Start battle').tap()
    await mobile.getByLabel('Interactive 2D chess board').waitFor()
    await save(mobile, 'mobile-portrait')
  }
} finally {
  await browser?.close()
  await server.close()
}
