import { chromium } from 'playwright'
import { mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
const base = process.env.BASE_URL || 'http://127.0.0.1:5173/'
const options = { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true }
let page
const errors = []
async function load(x, z, minute = 420) {
  const context = await browser.newContext(options)
  page = await context.newPage()
  await page.addInitScript(() => {
    // Measure the local Web Audio output without capturing any outside audio.
    const connect = AudioNode.prototype.connect
    AudioNode.prototype.connect = function (target, ...args) {
      if (target === this.context.destination) {
        window.meter = this.context.createAnalyser()
        connect.call(this, window.meter)
      }
      return connect.call(this, target, ...args)
    }
  })
  page.setDefaultTimeout(10000)
  page.on('pageerror', (e) => {
    errors.push(e)
    console.log(e)
  })
  if (x)
    await page.addInitScript(
      (fields) => {
        const key = 'nairobi-life:district'
        if (!localStorage.getItem(key))
          localStorage.setItem(
            key,
            JSON.stringify([...new Uint8Array(new Uint32Array(fields).buffer)]),
          )
      },
      [2, 1, 1, (minute - 420) * 15, 0, 0, x, z, 0, 1500, 72000, 54000, 0, 0, 0],
    )
  await page.goto(base)
}
const tap = (name) => page.getByRole('button', { name, exact: typeof name === 'string' }).tap()
const shot = async (n) => {
  await page.waitForTimeout(300)
  await page.screenshot({ path: 'test-results/' + n + '.jpg' })
}
try {
  await mkdir('test-results', { recursive: true })
  await load()
  await page.getByText('Start my story', { exact: false }).waitFor()
  await shot('welcome')
  await tap(/Start my story/)
  await page.getByPlaceholder('Your name').fill('Nia')
  await tap('Hair 2')
  await tap('Shirt 2')
  await shot('look')
  await tap(/Next/)
  await page.getByLabel('Background').selectOption('2')
  await tap('Arrive on K7')
  await page.getByText('Stima Court • Home').waitFor()
  await shot('arrive')
  await page.waitForFunction(() => {
    if (!window.meter) return false
    const samples = new Float32Array(window.meter.fftSize)
    window.meter.getFloatTimeDomainData(samples)
    return samples.some((n) => Math.abs(n) > 0.00001)
  })
  await tap('Pause')
  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('nairobi-life:district')))
  const original = await saved()
  const context = page.context()
  await page.close()
  page = await context.newPage()
  page.on('pageerror', (e) => errors.push(e))
  page.setDefaultTimeout(10000)
  await page.goto(base)
  await page.getByText('Stima Court • Home').waitFor()
  // Compare position, wallet, social scores and character across an actual tab close.
  const before = new Uint32Array(Uint8Array.from(original).buffer)
  const after = new Uint32Array(Uint8Array.from(await saved()).buffer)
  for (const field of [6, 7, 9, 28, 29, 30, 31, 32, 33, 49])
    assert.equal(after[field], before[field])
  await page.getByText('Day 1', { exact: true }).waitFor()
  await page.keyboard.press('Tab')
  await page.getByText(/Nia · Own a matatu/).waitFor()
  await tap('Close panel')
  await tap('Pause')
  await tap('Sound · On')
  await tap('Tap to walk · Off')
  await tap('Resume')
  await page.reload()
  await tap('Pause')
  await page.getByText('Sound · Off').waitFor()
  await page.getByText('Tap to walk · On').waitFor()
  await page.close()
  await load(7930, 6540)
  await tap(/Talk to Baraka/)
  await tap(/Shop counter shift/)
  await tap('Start shift')
  await page.getByText(/Mali · Milk/).waitFor()
  await shot('counter')
  await tap('Pick Milk')
  await shot('drawer')
  await tap('Give 10')
  await tap('Give 20')
  await tap('Hand over')
  await tap('Pick Sugar')
  await tap('Add scoop')
  await tap('Add scoop')
  await page.reload()
  await page.getByText('200 g', { exact: true }).waitFor()
  await shot('scale')
  for (let i = 0; i < 3; i++) await tap('Add scoop')
  await tap('Give 10')
  await tap('Hand over')
  await tap('Pick Tea')
  await tap('Check phone')
  await page.getByText(/Payment received/).waitFor()
  await tap('Hand over')
  await tap('Pick Soap')
  await tap('Allow credit')
  await tap('Pick Sugar')
  for (let i = 0; i < 3; i++) await tap('Add scoop')
  await tap('Check phone')
  await page.getByText(/No payment/).waitFor()
  await tap('Decline')
  await tap('Pick Milk')
  await tap('Decline')
  await tap('Pick Soap')
  for (const n of [100, 20, 20]) await tap('Give ' + n)
  await tap('Hand over')
  await tap('Pick Sugar')
  for (let i = 0; i < 8; i++) await tap('Add scoop')
  await tap('Give 50')
  await tap('Hand over')
  await tap('Collect wages')
  await page.getByText('KSh 700', { exact: true }).waitFor()
  await shot('wages')
  await page.reload()
  await page.getByText('KSh 2,200', { exact: true }).waitFor()
  await page.close()
  await load(19900, 2850)
  await tap(/Shop at the market/)
  await tap(/Mattress/)
  await page.reload()
  await tap(/Shop at the market/)
  await tap(/Raincoat/)
  await page.getByText('KSh 400', { exact: true }).waitFor()
  await page.close()
  await load(3680, 2380, 1200)
  await tap(/Fetch water/)
  await tap(/Help Amina/)
  await page.reload()
  await page.getByText('Stima Court • Home').waitFor()
  await shot('water')
  assert.deepEqual(errors, [])
  console.log(
    'Story, profile, phone, settings, eight customers, mid-scale restore, wages, shopping and water passed',
  )
} catch (e) {
  if (page && !page.isClosed()) {
    console.log(await page.locator('body').innerText())
    await shot('m6-error')
  }
  throw e
} finally {
  await browser.close()
}
