import { chromium } from 'playwright'
import { mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
const page = await browser.newPage({ viewport: { width: 960, height: 540 } })
const errors = []
page.on('pageerror', (e) => {
  errors.push(e)
  console.error(e)
})
page.setDefaultTimeout(9000)
const url = process.env.BASE_URL || 'http://127.0.0.1:5173/'
const ride = process.argv.includes('--ride')
const press = async (name) => {
  await page.getByRole('button', { name }).click()
}
async function walk(code, meters) {
  // Advance the same browser input and rendering loop in 100 ms frames.
  await page.evaluate(
    ({ code, meters }) =>
      new Promise((resolve) => {
        let n = meters * 4
        function step() {
          if (n === meters * 4)
            window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Key' + code }))
          if (n-- > 0) requestAnimationFrame(step)
          else {
            window.dispatchEvent(new KeyboardEvent('keyup', { code: 'Key' + code }))
            requestAnimationFrame(() => resolve())
          }
        }
        requestAnimationFrame(step)
      }),
    { code, meters },
  )
}
async function faceSouth() {
  await page.mouse.move(450, 285)
  await page.mouse.down()
  await page.mouse.move(450 + Math.atan2(1, 0.115) / 0.006, 285)
  await page.mouse.up()
}
async function give(name) {
  await press(new RegExp('Knock.*' + name))
  await press(new RegExp('Give ' + name))
  await page.getByText('Delivered to ' + name).waitFor()
}
async function board(outbound) {
  await press(/Wave for K7/)
  if (await page.getByRole('button', { name: /Wait for K7/ }).count()) await press(/Wait for K7/)
  await press(/Pay Dee and board/)
  await page.getByText('Look outside').waitFor()
  if (outbound) {
    await page.waitForTimeout(500)
    await page.screenshot({ path: 'test-results/k7.jpg' })
    await press(/Look outside/)
    await page.reload()
    await page.getByText('Look outside').waitFor()
    await page.getByText('Arrived at Stage B').waitFor({ timeout: 35000 })
  } else {
    await press(/Skip ride/)
    await page.getByText('Arrived at Stage A').waitFor()
  }
  await faceSouth()
}
try {
  await mkdir('test-results', { recursive: true })
  // Start just outside dispatch with a v2 snapshot. No further position edits.
  await page.addInitScript(() => {
    if (!localStorage.getItem('nairobi-life:district')) {
      const bytes = new Uint8Array(
        new Uint32Array([2, 1, 1, 0, 4, 0, 8000, 6500, 0, 1500, 72000, 54000, 0, 0, 0]).buffer,
      )
      localStorage.setItem('nairobi-life:district', JSON.stringify([...bytes]))
    }
    const raf = requestAnimationFrame.bind(window)
    let time = 1000,
      last = -1
    window.requestAnimationFrame = (fn) =>
      raf((t) => {
        if (last !== t) {
          time += 100
          last = t
        }
        fn(time)
      })
  })
  await page.goto(url)
  await page.locator('.wallet').waitFor()
  await faceSouth()
  await walk('W', 0.5)
  await page.screenshot({ path: 'test-results/dispatch.jpg' })
  await press(/Talk to Baraka/)
  await press(/walk the glass/)
  for (let i = 1; i <= 3; i++) await press(new RegExp('Lift parcel ' + i))
  await page.getByText(/Njeri · Posho Mill/).waitFor()
  await page.keyboard.press('Escape')
  await page.reload()
  await page.getByText(/Njeri · Posho Mill/).waitFor()
  await faceSouth()
  await walk('A', 5)
  await walk('W', 12.25)
  await give('Njeri')
  await walk('S', 21)
  await walk('A', 15)
  await walk('W', 1)
  await give('Otieno')
  if (ride) {
    await walk('S', 13.5)
    await walk('D', 50)
    await walk('S', 0.75)
    await board(true)
    await walk('W', 13)
    await walk('D', 21.75)
    await walk('S', 1)
    await give('Zuri')
    await walk('A', 23)
    await walk('S', 11.5)
    await board(false)
    await walk('W', 13)
    await walk('A', 28.75)
    await walk('W', 9)
  } else {
    await walk('A', 10)
    await walk('W', 34.25)
    await walk('A', 47)
    await walk('S', 23.25)
    await give('Zuri')
    await walk('W', 23.25)
    await walk('D', 64)
    await walk('S', 27)
    await walk('D', 13)
    await walk('W', 0.75)
  }
  await press(/Collect pay/)
  await page.getByText('Delivery complete').waitFor()
  await page.getByText('KSh 500', { exact: true }).waitFor()
  const wallet = ride ? 'KSh 1,900' : 'KSh 2,000'
  assert.equal(await page.locator('.wallet b').innerText(), wallet)
  await page.screenshot({ path: 'test-results/pay.jpg' })
  await page.reload()
  await page.getByText(wallet, { exact: true }).waitFor()
  assert.deepEqual(errors, [])
  console.log(
    'Three lifts, reload, three hand-offs, ' +
      (ride ? 'K7 both ways' : 'footbridge both ways') +
      ', KSh 500 and saved payout passed',
  )
} catch (e) {
  await page.screenshot({ path: 'test-results/delivery-error.jpg' })
  console.log(
    await page.locator('body').innerText(),
    await page.evaluate(() => JSON.parse(localStorage.getItem('nairobi-life:district'))),
  )
  throw e
} finally {
  await browser.close()
}
