import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'

const base = process.env.BASE_URL || 'http://127.0.0.1:5173/'
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
try {
  await mkdir('test-results', { recursive: true })
  for (const mode of ['auto', 'forced', 'missing', 'denied', 'context-error']) {
    const page = await browser.newPage({ viewport: { width: 960, height: 540 } })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
    })
    await page.addInitScript((mode) => {
      if (mode === 'missing') Object.defineProperty(navigator, 'gpu', { value: undefined })
      if (mode === 'denied')
        Object.defineProperty(navigator, 'gpu', {
          value: { requestAdapter: async () => null },
        })
      if (mode === 'context-error') {
        const getContext = HTMLCanvasElement.prototype.getContext
        HTMLCanvasElement.prototype.getContext = function (type, ...args) {
          const context = getContext.call(this, type, ...args)
          if (type === 'webgpu' && this.id === 'game') throw Error('Simulated context failure')
          return context
        }
      }
    }, mode)
    const url = new URL(base)
    url.searchParams.set('stats', '')
    if (mode === 'forced') url.searchParams.set('renderer', 'webgl')
    await page.goto(url.href)
    const supported = await page.evaluate(async () => !!(await navigator.gpu?.requestAdapter()))
    const expected = mode === 'auto' && supported ? 'WebGPU' : 'WebGL 2'
    await page.getByText(/Quick start/).click()
    await page.waitForSelector('#meters:not(:empty)')
    const actual = await page.locator('#game').evaluate((canvas, expected) => {
      const type = expected === 'WebGPU' ? 'webgpu' : 'webgl2'
      return canvas.getContext(type) && canvas.dataset.renderer
    }, expected)
    assert.equal(actual, expected)
    const initial = await page.locator('#meters').textContent()
    await page.keyboard.down('w')
    await page.waitForFunction(
      (initial) => document.querySelector('#meters').textContent !== initial,
      initial,
    )
    await page.keyboard.up('w')
    await page.setViewportSize({ width: 844, height: 390 })
    await page.waitForFunction((name) => {
      const stats = document.querySelector('output')?.innerText
      return stats?.includes(name) && /[1-9]\d* calls.*[1-9]\d* tris/.test(stats)
    }, expected)
    await page.screenshot({ path: 'test-results/renderer-' + mode + '.jpg' })
    assert.deepEqual(errors, [])
    console.log(mode, actual)
    await page.close()
  }
} finally {
  await browser.close()
}
