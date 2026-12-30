import { chromium } from 'playwright'
import { mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
const errors = []
page.on('pageerror', (e) => {
  errors.push(e)
  console.error(e)
})
const text = (t) => page.getByText(t, { exact: true })
async function hold(keys, until) {
  for (const key of keys) await page.keyboard.down(key)
  try {
    await until()
  } finally {
    for (const key of keys) await page.keyboard.up(key)
  }
}
try {
  await mkdir('test-results', { recursive: true })
  // Start at the bench using a v1 fixture, exercising migration in a fresh browser.
  await page.addInitScript(() => {
    if (localStorage.getItem('nairobi-life:district')) return
    const bytes = new Uint8Array(new Uint32Array([1, 1, 1, 0, 1, 0, 6330, 3000, 0]).buffer)
    localStorage.setItem('nairobi-life:district', JSON.stringify([...bytes]))
  })
  await page.goto(process.env.BASE_URL || 'http://127.0.0.1:5173/')
  await page.locator('.action').click()
  await page.screenshot({ path: 'test-results/menu.jpg' })
  await page.getByText('Chai and mandazi').click()
  await page.locator('.wallet b').getByText('KSh 1,450').waitFor()
  await text('85%').waitFor()
  await page.reload()
  await text('KSh 1,450').waitFor()
  await page.getByLabel('District map', { exact: true }).click()
  await text('Guide home').click()
  await hold(['Shift', 's'], () =>
    page.waitForFunction(
      () => parseInt(document.querySelector('#meters').textContent.replace(/[^0-9]/g, '')) <= 6,
      null,
      { timeout: 24000 },
    ),
  )
  await hold(['s'], () => page.waitForTimeout(540))
  await hold(['a'], () =>
    page.getByRole('button', { name: /Enter bedsitter/ }).waitFor({ timeout: 5000 }),
  )
  await page.keyboard.press('e')
  await text('Your bedsitter').waitFor()
  await hold(['w', 'a'], () =>
    page.getByRole('button', { name: /Sleep on mat/ }).waitFor({ timeout: 4000 }),
  )
  await page.waitForTimeout(600)
  await page.screenshot({ path: 'test-results/room.jpg' })
  await page.locator('.action').click()
  await page.getByText(/Day 2 · 07:00/).click()
  await text('Day 2').waitFor()
  await page.reload()
  await text('Your bedsitter').waitFor()
  await text('Day 2').waitFor()
  await text('KSh 1,450').waitFor()
  await text('100%').waitFor()
  await hold(['s', 'd'], () =>
    page.getByRole('button', { name: /Go outside/ }).waitFor({ timeout: 5000 }),
  )
  await page.locator('.action').click()
  await text('Mtaa wa Stima').waitFor()
  await page.keyboard.press('Escape')
  const download = page.waitForEvent('download')
  await text('Export save').click()
  const file = await (await download).path()
  await page
    .locator('input[type=file]')
    .setInputFiles({ name: 'invalid.json', mimeType: 'application/json', buffer: Buffer.from('[]') })
  await page.getByText('Invalid or incompatible save.', { exact: false }).first().waitFor()
  await text('Restart game').click()
  await text('Replace save').click()
  await page.getByText(/Quick start/).click()
  await text('Day 1').waitFor()
  await page.keyboard.press('Escape')
  await page.locator('input[type=file]').setInputFiles(file)
  await text('Load backup').click()
  await text('Day 2').waitFor()
  await text('KSh 1,450').waitFor()
  assert.deepEqual(errors, [])
  console.log('Meal, wallet, reload, guided walk home, door, sleep, day 2 restore and exit passed')
} catch (e) {
  await page.screenshot({ path: 'test-results/failure.jpg' })
  console.log(await page.locator('body').innerText())
  throw e
} finally {
  await browser.close()
}
