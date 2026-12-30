import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
const errors = []
try {
  await mkdir('test-results', { recursive: true })
  for (const mobile of [false, true]) {
    const page = await browser.newPage({
      viewport: mobile ? { width: 844, height: 390 } : { width: 1280, height: 720 },
      hasTouch: mobile,
      isMobile: mobile,
    })
    page.on('pageerror', (e) => {
      errors.push(e)
      console.error(e)
    })
    page.on('console', (m) => {
      if (m.type() === 'error') console.error(m.text())
    })
    await page.goto((process.env.BASE_URL || 'http://127.0.0.1:5173/') + '?stats')
    await page.getByText(/Quick start/).click()
    await page.waitForSelector('#meters:not(:empty)', { timeout: 18000 })
    await page.waitForTimeout(1100)
    await page.screenshot({ path: 'test-results/' + (mobile ? 'mobile' : 'desktop') + '.jpg' })
    const initial = await page.locator('#meters').textContent()
    if (mobile) {
      const session = await page.context().newCDPSession(page)
      const touch = (type, y) =>
        session.send('Input.dispatchTouchEvent', { type, touchPoints: y ? [{ x: 210, y }] : [] })
      await touch('touchStart', 280)
      await touch('touchMove', 185)
      await page.waitForTimeout(1500)
      await touch('touchEnd')
    } else {
      await page.keyboard.down('w')
      await page.waitForTimeout(1800)
      await page.keyboard.up('w')
    }
    const distance = await page.locator('#meters').textContent()
    console.log({ mobile, initial, distance, stats: await page.locator('output').allTextContents() })
    assert.notEqual(distance, initial)
    if (!mobile) {
      await page.keyboard.down('Shift')
      await page.keyboard.down('w')
      await page.getByText('Find Wanjiru’s kibanda').waitFor({ timeout: 10000 })
      await page.keyboard.up('w')
      await page.keyboard.up('Shift')
      await page.mouse.move(640, 350)
      await page.mouse.down()
      await page.mouse.move(1120, 350, { steps: 10 })
      await page.mouse.up()
      await page.waitForFunction(() => /[‹›]/.test(document.querySelector('#meters').textContent))
      await page.keyboard.press('m')
      await page.getByRole('heading', { name: 'District map' }).waitFor()
      await page.keyboard.press('Escape')
    }
    await page.getByLabel('District map', { exact: true }).click()
    await page.getByText('Resume').click()
    await page.getByLabel('Pause', { exact: true }).click()
    const time = await page.locator('.time').innerText()
    await page.waitForTimeout(1700)
    assert.equal(await page.locator('.time').innerText(), time)
    await page.getByText('Restart game').click()
    await page.getByText('Replace save').click()
    await page.getByText(/Quick start/).click()
    await page.waitForFunction(
      (value) => document.querySelector('#meters').textContent === value,
      initial,
    )
    await page.close()
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
