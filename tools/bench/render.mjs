import { createServer } from 'vite'
import { chromium } from 'playwright'
import assert from 'node:assert/strict'

// First time the built game over a throttled local connection. Then record
// snapshots once and replay the renderer in an isolated page without the HUD.
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
let server
try {
  const viewport = { width: 844, height: 390 }
  const page = await browser.newPage({ viewport, hasTouch: true, isMobile: true })
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Network.enable')
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: true })
  await cdp.send('Network.emulateNetworkConditions', {
    offline: false,
    latency: 50,
    downloadThroughput: 1250000,
    uploadThroughput: 1250000,
  })
  await page.goto(process.env.BASE_URL || 'http://127.0.0.1:5173/')
  await page.getByText(/Quick start/).tap()
  await page.waitForSelector('#meters:not(:empty)')
  console.log(
    'Chrome',
    browser.version(),
    await page.evaluate(() => ({
      coldToFirstMarkerMs: Math.round(performance.now()),
      heapMB: performance.memory?.usedJSHeapSize / 1048576,
      bytes: performance.getEntriesByType('resource').reduce((n, e) => n + e.transferSize, 0),
    })),
  )
  await page.close()
  server = await createServer({ server: { host: '127.0.0.1', port: 5194 }, appType: 'custom' })
  server.middlewares.use((req, res, next) => {
    if (req.url !== '/replay') return next()
    res.setHeader('content-type', 'text/html')
    res.end('<!doctype html><canvas></canvas>')
  })
  await server.listen()
  const replay = await browser.newPage({ viewport })
  await replay.goto(server.resolvedUrls.local[0] + 'replay')
  const result = await replay.evaluate(async () => {
    const { createPort } = await import('/web/src/sim-port/index.ts')
    const { sceneView } = await import('/web/src/render/scene.ts')
    const sim = createPort(await (await fetch('/web/district.wasm')).arrayBuffer())
    sim.init(1)
    const recording = []
    for (let i = 0; i < 120; i++) {
      sim.push({ t: 'playerPos', xCm: 2500 + i * 25, zCm: 2300, gait: 'walk' })
      sim.step()
      recording.push(sim.snapshot())
    }
    const before = sim.serialize().join(',')
    const view = await sceneView(document.querySelector('canvas'))
    let calls = 0,
      tris = 0,
      previous = 0
    const frames = [],
      cpu = []
    for (let i = -60; i < 360; i++) {
      const now = await new Promise((resolve) => requestAnimationFrame(resolve))
      const s = recording[Math.floor(((i + 360) % 360) / 3)]
      const start = performance.now()
      const draw = view.draw(
        { x: s.player.xCm / 100, z: 23 },
        1.57,
        0.4,
        1.57,
        true,
        false,
        1 / 60,
        false,
        null,
        false,
        null,
        null,
        s,
        false,
      )
      if (i >= 0) {
        cpu.push(performance.now() - start)
        frames.push(now - previous)
        calls = Math.max(calls, draw.calls)
        tris = Math.max(tris, draw.triangles)
      }
      previous = now
    }
    const p95 = (values) => values.sort((a, b) => a - b)[Math.floor(values.length * 0.95)]
    return {
      renderer: view.canvas.dataset.renderer,
      frozen: before === sim.serialize().join(','),
      frames: frames.length,
      maxCalls: calls,
      maxTriangles: tris,
      frameP95: p95(frames),
      submissionP95: p95(cpu),
    }
  })
  assert.ok(result.frozen)
  console.log(result)
} finally {
  await server?.close()
  await browser.close()
}
