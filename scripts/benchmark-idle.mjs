import { resolve } from 'node:path'
import { preview } from 'vite'
import { chromium } from '@playwright/test'

const [baseline, candidate, requestedRounds = '4'] = process.argv.slice(2)
const rounds = Number(requestedRounds)
if (!baseline || !candidate || !Number.isInteger(rounds) || rounds < 3) {
  throw new Error('Usage: node scripts/benchmark-idle.mjs <baseline-dist> <candidate-dist> [rounds >= 3]')
}

const viewport = { width: 1440, height: 900 }
const warmupMs = 6500
const sampleMs = 5000
const builds = [
  { label: 'checkpoint', directory: baseline, port: 4188 },
  { label: 'phase-1', directory: candidate, port: 4189 },
]
const servers = []
const samples = []
let browser

async function sample(build, round) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1 })
  try {
    const page = await context.newPage()
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    await page.goto('http://127.0.0.1:' + build.port)
    const button = name => page.getByRole('button', { name, exact: true })
    await button('Local multiplayer').click()
    await button('Start battle').click()
    await page.locator('.battlefield[data-ready=true][data-phase=idle]').waitFor({ timeout: 45000 })
    await page.mouse.move(12, 66)
    await page.waitForTimeout(warmupMs)
    const metrics = await page.evaluate(async duration => {
      const canvas = document.querySelector('.battlefield canvas')
      const gl = canvas.getContext('webgl2')
      const info = gl.getExtension('WEBGL_debug_renderer_info')
      const startBuffer = [canvas.width, canvas.height]
      const intervals = []
      const longTasks = []
      const observer = new PerformanceObserver(list => {
        for (const entry of list.getEntries()) longTasks.push(Math.round(entry.duration))
      })
      observer.observe({ entryTypes: ['longtask'] })
      const elapsed = await new Promise(resolve => {
        let first
        let last
        function tick(time) {
          first ??= time
          if (last !== undefined) intervals.push(time - last)
          last = time
          if (time - first < duration) requestAnimationFrame(tick)
          else resolve(time - first)
        }
        requestAnimationFrame(tick)
      })
      observer.disconnect()
      const sorted = intervals.sort((a, b) => a - b)
      return {
        gpu: gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER),
        startBuffer,
        endBuffer: [canvas.width, canvas.height],
        frames: sorted.length,
        elapsedMs: Math.round(elapsed),
        fps: +(1000 * sorted.length / elapsed).toFixed(1),
        p95Ms: +sorted[Math.ceil(sorted.length * .95) - 1].toFixed(1),
        longTasks,
      }
    }, sampleMs)
    if (errors.length) throw new Error(errors.join('\n'))
    return { round, build: build.label, ...metrics }
  } finally {
    await context.close()
  }
}

try {
  for (const build of builds) {
    servers.push(await preview({
      configFile: false,
      build: { outDir: resolve(build.directory) },
      preview: { host: '127.0.0.1', port: build.port, strictPort: true },
    }))
  }
  browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'msedge' })
  for (let round = 1; round <= rounds; round++) {
    const order = round % 2 ? builds : [...builds].reverse()
    for (const build of order) {
      const result = await sample(build, round)
      samples.push(result)
      console.error(round, build.label, result.fps + ' FPS', result.p95Ms + ' ms p95')
    }
  }
  console.log(JSON.stringify({ browser: browser.version(), viewport, warmupMs, sampleMs, samples }, null, 2))
} finally {
  await browser?.close()
  for (const server of servers) await server.close()
}
