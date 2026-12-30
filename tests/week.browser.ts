import { chromium } from 'playwright'
import { mkdirSync, readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { createPort } from '../web/src/sim-port'
import { places, type Place } from '../web/src/sim-port/places'

mkdirSync('test-results', { recursive: true })
const url = process.env.BASE_URL || 'http://127.0.0.1:5173/'
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
const errors: Error[] = []
const port = createPort(readFileSync('web/district.wasm'))
function position(x: number, z: number) {
  port.push({ t: 'playerPos', xCm: Math.round(100 * x), zCm: Math.round(100 * z), gait: 'idle' })
}
function use(target: Place, verb: string = places[target].verb, arg?: number) {
  const g = places[target]
  position(g.x, g.z)
  port.push({ t: 'interact', target, verb, arg })
  port.step()
  assert.equal(port.drainEvents().find((e) => e.type === 'interaction')?.error, undefined)
}
function stand(x: number, z: number) {
  position(x, z)
  port.step()
  return Array.from(port.serialize())
}
async function load(data: number[]) {
  const page = await browser.newPage({
    viewport: { width: 844, height: 390 },
    hasTouch: true,
    isMobile: true,
  })
  page.setDefaultTimeout(10000)
  page.on('pageerror', (err) => errors.push(err))
  await page.addInitScript((bytes) => {
    const key = 'nairobi-life:district'
    if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(bytes))
  }, data)
  await page.goto(url)
  await page.locator('.action').waitFor()
  return page
}
try {
  port.init(1)
  const chat = await load(stand(39.05, 24))
  await chat.locator('.action').tap()
  await chat.getByText('Niaje?').tap()
  await chat.getByText(/What’s up/).waitFor()
  await chat.getByText(/Greet and chat/).tap()
  await chat.getByText(/Trust 45/).waitFor()
  await chat.screenshot({ path: 'test-results/chat.jpg' })
  await chat.reload()
  await chat.getByLabel('Rent and neighbours').tap()
  await chat.getByRole('button', { name: /Amina.*45\/100/ }).waitFor()
  await chat.screenshot({ path: 'test-results/neighbours.jpg' })
  await chat.close()

  port.init(1)
  use('home')
  use('mat', 'sleep', 1440)
  use('exit')
  use('kibanda', 'eat', 0)
  use('kibanda', 'eat', 0)
  const bench = await load(stand(63.2, 30))
  await bench.locator('.action').tap()
  await bench.getByText('Eat on credit').tap()
  await bench.getByText('Chapati and beans').tap()
  await bench.reload()
  await bench.locator('.action').tap()
  await bench.getByText('Pay tab · KSh 100').tap()
  assert.equal(await bench.locator('.wallet b').innerText(), 'KSh 1,300')
  await bench.close()

  port.init(1)
  use('home')
  for (let i = 0; i < 5; i++) use('mat', 'sleep', 1440)
  const paid = await load(stand(23.3, 17))
  await paid.locator('.action').tap()
  await paid.getByText('Day 7 · 07:00', { exact: true }).tap()
  await paid.reload()
  await paid.getByText(/Rent · Paid/).waitFor()
  assert.equal(await paid.locator('.wallet b').innerText(), 'KSh 0')
  await paid.close()

  port.init(1)
  use('kibanda', 'eat', 1)
  use('home')
  const room = await load(stand(23.3, 17))
  for (let day = 2; day <= 7; day++) {
    await room.locator('.action').tap()
    await room.getByText('Day ' + day + ' · 07:00', { exact: true }).tap()
    await room
      .locator('.time')
      .getByText('Day ' + day, { exact: true })
      .waitFor()
  }
  await room.reload()
  await room.getByLabel('Rent and neighbours').tap()
  await room.getByText('In arrears · KSh 250 owed').waitFor()
  assert.equal(await room.locator('article').evaluate((el) => el.scrollTop), 0)
  await room.screenshot({ path: 'test-results/arrears.jpg' })
  await room.close()

  // Resume a real post-delivery save at the calendar.
  for (let i = 0; i < 6; i++) use('mat', 'sleep', 1440)
  use('exit')
  use('dispatch', 'accept', 0)
  for (let i = 0; i < 3; i++) use('dispatch', 'lift')
  for (const stop of port.snapshot().job!.stops) use(stop.id, 'deliver', stop.slot)
  use('dispatch', 'collect')
  use('home')
  const calendar = await load(stand(26.6, 15.2))
  await calendar.locator('.action').tap()
  await calendar.getByText(/Pay arrears/).tap()
  await calendar.getByText('Recovered', { exact: true }).waitFor()
  await calendar.screenshot({ path: 'test-results/recovered.jpg' })
  await calendar.reload()
  assert.equal(await calendar.locator('.wallet b').innerText(), 'KSh 250')
  await calendar.getByText(/Rent · Recovered/).waitFor()
  assert.deepEqual(errors, [])
  console.log(
    'Touch dialogue, gloss, saved trust, food credit, six sleeps, paid rent, arrears and recovery passed',
  )
} finally {
  await browser.close()
}
