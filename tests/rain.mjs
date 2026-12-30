import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
const page = await browser.newPage({
  viewport: { width: 960, height: 540 },
  hasTouch: true,
  isMobile: true,
})
const errors = []
page.on('pageerror', (e) => errors.push(e))
try {
  await mkdir('test-results', { recursive: true })
  await page.addInitScript(() => {
    const key = 'nairobi-life:district'
    if (localStorage.getItem(key)) return
    const ticks = (3 * 1440 + 899 - 420) * 15
    const bytes = new Uint8Array(
      new Uint32Array([3, 1, 1, ticks, 0, 0, 4875, 4300, 0, 1500, 72000, 54000, 0, 0, 0, 0, 0, 0, 0])
        .buffer,
    )
    localStorage.setItem(key, JSON.stringify([...bytes]))
  })
  await page.goto(process.env.BASE_URL || 'http://127.0.0.1:5173/')
  await page.getByRole('button', { name: /Wave for K7/ }).tap()
  const wait = page.getByRole('button', { name: /Wait for K7/ })
  if (await wait.count()) await wait.tap()
  await page.getByRole('button', { name: /Pay Dee and board · KSh 100/ }).tap()
  await page.getByText('KSh 1,400', { exact: true }).waitFor()
  await page.waitForTimeout(1400)
  await page.screenshot({ path: 'test-results/rain.jpg' })
  await page.getByText('Look outside').tap()
  await page.waitForTimeout(500)
  await page.screenshot({ path: 'test-results/window.jpg' })
  await page.getByText('Skip ride').tap()
  await page.getByText('Arrived at Stage B').waitFor()
  await page.reload()
  await page.getByText('KSh 1,400', { exact: true }).waitFor()
  assert.deepEqual(errors, [])
  console.log('Touch K7 boarding, rain fare, window camera, skip, exit and reload passed')
} finally {
  await browser.close()
}
