import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { chromium, expect } from '@playwright/test'
import { PerspectiveCamera, Vector3 } from 'three'

const [url, output, ...options] = process.argv.slice(2)
if (!url || !output) throw new Error('Usage: node scripts/profile-gameplay.mjs <production URL> <output directory> [--record] [--pawn-capture]')
await mkdir(output, { recursive: true })
const viewport = { width: 1440, height: 900 }
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || 'msedge', headless: false,
  args: ['--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding'],
})
const session = await browser.newBrowserCDPSession()
const camera = new PerspectiveCamera(38, viewport.width / viewport.height, .06, 95)
camera.position.set(0, 12.6, 7.2)
camera.lookAt(0, -.25, 0)
camera.updateMatrixWorld()
const pawnCapture = options.includes('--pawn-capture')
const capturePosition = pawnCapture
  ? { fen: 'rnbqkbnr/ppp1pppp/8/3p4/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2', from: 'e4', to: 'd5' }
  : { fen: 'rnbqkbnr/ppp2ppp/8/4p3/8/5N2/PPPPPPPP/RNBQKB1R w KQkq - 0 2', from: 'f3', to: 'e5' }
const button = (page, name) => page.getByRole('button', { name, exact: true })
const field = page => page.locator('.battlefield')
const pause = (page, ms) => page.waitForTimeout(ms)

async function instrument(context) {
  await context.addInitScript(() => {
    const counters = { draws: 0, triangles: 0 }
    for (const method of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced']) {
      const prototype = WebGL2RenderingContext.prototype
      const original = prototype[method]
      prototype[method] = function (primitive, ...args) {
        const indexed = method.startsWith('drawElements')
        const count = args[indexed ? 0 : 1]
        const instances = method.endsWith('Instanced') ? args[indexed ? 3 : 2] : 1
        counters.draws++
        const triangles = primitive === this.TRIANGLES ? Math.floor(count / 3)
          : primitive === this.TRIANGLE_STRIP || primitive === this.TRIANGLE_FAN ? Math.max(0, count - 2) : 0
        counters.triangles += triangles * instances
        return original.call(this, primitive, ...args)
      }
    }
    window.sampleBoard = (sampleMs, waitForMove) => new Promise((resolve, reject) => {
      const frames = []
      const canvas = document.querySelector('.battlefield canvas')
      const limit = performance.now() + 15000
      let previousTime
      let previousDraws = counters.draws
      let previousTriangles = counters.triangles
      let start
      function tick(now) {
        const active = document.querySelector('.battlefield')?.dataset.phase !== 'idle'
        if (now > limit) return reject(new Error('Frame or move sample timed out.'))
        if (start !== undefined || !waitForMove || active) {
          start ??= now
          if (previousTime !== undefined) frames.push({
            ms: now - previousTime, draws: counters.draws - previousDraws,
            triangles: counters.triangles - previousTriangles,
          })
          previousTime = now
          if ((waitForMove && !active) || (!waitForMove && now - start >= sampleMs)) {
            return resolve({ elapsed: now - start, frames, buffer: [canvas.width, canvas.height] })
          }
        }
        previousDraws = counters.draws
        previousTriangles = counters.triangles
        requestAnimationFrame(tick)
      }
      requestAnimationFrame(tick)
    })
  })
}

async function start(page) {
  await page.goto(url)
  await button(page, 'Local multiplayer').click()
  await button(page, 'Start battle').click()
  await expect(field(page)).toHaveAttribute('data-ready', 'true', { timeout: 60000 })
  await button(page, 'Settings').click()
  const style = page.getByRole('combobox', { name: 'Display mode' })
  const defaultStyle = await style.inputValue()
  if (defaultStyle !== 'hybrid') await style.selectOption({ label: 'Warriors' })
  await button(page, 'Close').click()
  await page.mouse.move(12, 66)
  await pause(page, 4500)
  return defaultStyle
}

async function clickSquare(page, square) {
  const point = new Vector3(square.charCodeAt(0) - 100.5, .055, 4.5 - Number(square[1])).project(camera)
  await page.mouse.click((point.x + 1) * viewport.width / 2, (1 - point.y) * viewport.height / 2)
}

async function move(page, from, to) {
  await clickSquare(page, from)
  await expect(page.locator('.turn')).toContainText(from)
  await clickSquare(page, to)
}

async function loadCapture(page) {
  await button(page, 'Game records').click()
  await button(page, 'FEN').click()
  await page.getByLabel('Game data').fill(capturePosition.fen)
  await button(page, 'Replace game from FEN').click()
  await expect(page.getByRole('dialog', { name: 'Game records' })).toHaveCount(0)
  await pause(page, 500)
}

const percentile = (values, p) => {
  const sorted = [...values].sort((a, b) => a - b)
  return +sorted[Math.max(0, Math.ceil(sorted.length * p) - 1)]?.toFixed(2) || 0
}
const rounded = n => Math.round(n * 10) / 10

async function gpuMemory(processes) {
  if (process.platform !== 'win32') return null
  const ids = processes.filter(row => row.type.toLowerCase() === 'gpu').map(row => row.id)
  if (!ids.length) return null
  try {
    const { stdout } = await promisify(execFile)('powershell.exe', [
      '-NoProfile', '-NonInteractive', '-Command',
      '$ids=@(' + ids.join(',') + '); Get-CimInstance Win32_PerfFormattedData_GPUPerformanceCounters_GPUProcessMemory | Where-Object { $_.Name -match "^pid_(\\d+)_" -and $ids -contains [int]$Matches[1] } | Select-Object Name,DedicatedUsage,SharedUsage | ConvertTo-Json -Compress',
    ], { timeout: 12000, windowsHide: true })
    return stdout.trim() ? JSON.parse(stdout) : null
  } catch {
    return null
  }
}

async function measure(page, kind, action) {
  const { processInfo: before } = await session.send('SystemInfo.getProcessInfo')
  const cpuStart = performance.now()
  const waitForMove = kind === 'normal' || kind === 'capture'
  await page.evaluate(wait => { window.boardResult = window.sampleBoard(5000, wait) }, waitForMove)
  if (action) await action()
  const sample = await page.evaluate(() => window.boardResult)
  const elapsedCpu = (performance.now() - cpuStart) / 1000
  const { processInfo: after } = await session.send('SystemInfo.getProcessInfo')
  const rendered = sample.frames.filter(frame => frame.draws > 0)
  let sinceRender = 0
  const renderIntervals = []
  for (const frame of sample.frames) {
    sinceRender += frame.ms
    if (frame.draws > 0) { renderIntervals.push(sinceRender); sinceRender = 0 }
  }
  const cpu = after.map(current => {
    const prior = before.find(item => item.id === current.id && item.type === current.type)
    return prior ? { type: current.type, id: current.id, oneCorePct: rounded(100 * (current.cpuTime - prior.cpuTime) / elapsedCpu) } : null
  }).filter(Boolean)
  return {
    kind, elapsedMs: rounded(sample.elapsed), drawingBuffer: sample.buffer,
    rafFps: rounded(sample.frames.length * 1000 / sample.elapsed),
    renderedFps: rounded(rendered.length * 1000 / sample.elapsed),
    frameMs: { p50: percentile(renderIntervals, .50), p95: percentile(renderIntervals, .95), max: percentile(renderIntervals, 1) },
    draws: { median: percentile(rendered.map(frame => frame.draws), .50), max: percentile(rendered.map(frame => frame.draws), 1) },
    triangles: { median: percentile(rendered.map(frame => frame.triangles), .50), max: percentile(rendered.map(frame => frame.triangles), 1) },
    cpu, gpuProcessMemory: await gpuMemory(after),
  }
}

try {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1, reducedMotion: 'no-preference' })
  await instrument(context)
  const page = await context.newPage()
  await page.bringToFront()
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  const defaultStyle = await start(page)
  const gpu = await session.send('SystemInfo.getInfo')
  const rendering = await page.evaluate(() => {
    const gl = document.querySelector('.battlefield canvas').getContext('webgl2')
    const info = gl.getExtension('WEBGL_debug_renderer_info')
    return {
      renderer: gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER),
      visibility: document.visibilityState,
      hasFocus: document.hasFocus(),
      module: document.querySelector('script[type=module][src]')?.getAttribute('src'),
    }
  })
  assert.equal(rendering.visibility, 'visible')
  assert(rendering.hasFocus, 'The benchmark window must have focus.')
  assert(!/swiftshader|llvmpipe|software rasterizer/i.test(rendering.renderer), rendering.renderer)
  console.error('Visible GPU:', rendering.renderer)
  const idle = await measure(page, 'idle')
  const normal = await measure(page, 'normal', () => move(page, 'e2', 'e4'))
  await loadCapture(page)
  const capture = await measure(page, 'capture', () => move(page, capturePosition.from, capturePosition.to))
  await button(page, 'More controls').click()
  await button(page, 'Restart battle').click()
  await button(page, 'Confirm').click()
  await pause(page, 900)
  const pointer = await measure(page, 'pointer', async () => {
    const until = performance.now() + 5000
    let i = 0
    while (performance.now() < until) {
      await page.mouse.move(390 + i % 550, 310 + (i * 13) % 440)
      i += 53
    }
  })
  const result = { url, browser: browser.version(), headed: true, captureMove: capturePosition.from + capturePosition.to, defaultStyle, viewport, ...rendering,
    devices: gpu.gpu.devices, featureStatus: gpu.gpu.featureStatus, samples: [idle, pointer, normal, capture], pageErrors: errors }
  await writeFile(join(output, 'profile.json'), JSON.stringify(result, null, 2))
  await page.mouse.move(12, 66)
  await pause(page, 350)
  await page.screenshot({ path: join(output, 'warriors.jpg'), type: 'jpeg' })
  await context.close()
  console.log(JSON.stringify({ renderer: rendering.renderer, samples: result.samples.map(({cpu, gpuProcessMemory, ...row}) => ({
    ...row, cpuPct: rounded(cpu.reduce((sum, p) => sum + p.oneCorePct, 0)), gpuProcessMemory,
  })) }, null, 2))
  assert.deepEqual(errors, [])
  if (options.includes('--record')) {
    const videoContext = await browser.newContext({ viewport, recordVideo: { dir: output, size: { width: 1152, height: 720 } } })
    const videoPage = await videoContext.newPage()
    const video = videoPage.video()
    await start(videoPage)
    await move(videoPage, 'e2', 'e4')
    await expect(videoPage.locator('.turn')).toContainText('Crimson')
    await move(videoPage, 'd7', 'd5')
    await expect(videoPage.locator('.turn')).toContainText('Silver')
    await move(videoPage, 'e4', 'd5')
    await expect(videoPage.locator('.skip')).toBeVisible()
    await videoPage.locator('.battlefield[data-phase=idle]').waitFor()
    await expect(videoPage.locator('.ledger')).toContainText('exd5')
    await pause(videoPage, 1100)
    await videoContext.close()
    await video.saveAs(join(output, 'gameplay.webm'))
    await video.delete()
  }
} finally {
  await browser.close()
}
