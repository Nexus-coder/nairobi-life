import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createPort, type Command } from '../web/src/sim-port'
import { places, type Place } from '../web/src/sim-port/places'
import b from '../content/balance.json'

const bytes = readFileSync('web/district.wasm')
const day = 1440 * b.ticksPerMinute
function legacy(ticks: number, cash = 1500) {
  return new Uint8Array(
    new Uint32Array([
      4,
      1,
      7,
      ticks,
      0,
      0,
      2500,
      2200,
      0,
      cash,
      72000,
      54000,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
    ]).buffer,
  )
}
function game(save?: Uint8Array) {
  const port = createPort(bytes)
  port.init(7, save)
  function act(at: Place, cmd: Command) {
    const { x, z } = places[at]
    port.push({ t: 'playerPos', xCm: Math.round(100 * x), zCm: Math.round(100 * z), gait: 'idle' })
    port.push(cmd)
    port.step()
    const result = port.drainEvents().find((e) => e.type === 'interaction')
    assert.ok(result)
    return result.error
  }
  function use(target: Place, verb: string = places[target].verb, arg?: number) {
    return act(target, { t: 'interact', target, verb, arg })
  }
  function chat(at: Place, dialogue: string, option = 0) {
    return act(at, { t: 'choose', dialogue, option })
  }
  function sleep(minutes = 1440) {
    if (!port.snapshot().inside) assert.equal(use('home'), undefined)
    assert.equal(use('mat', 'sleep', minutes), undefined)
  }
  return { port, use, sleep, chat, snap: port.snapshot }
}

test('six overnight skips collect once, reload and live boundary agree', () => {
  const a = game()
  for (let i = 0; i < 6; i++) a.sleep()
  assert.equal(a.snap().day, 7)
  assert.equal(a.snap().rent.status, 'Paid')
  assert.equal(a.snap().money, 0)
  assert.equal(a.snap().rent.dueDay, 14)
  const copy = game(a.port.serialize())
  copy.port.step()
  assert.deepEqual(copy.snap().rent, a.snap().rent)
  const live = game(legacy(6 * day - 1))
  live.port.step()
  assert.deepEqual(live.snap().rent, a.snap().rent)
  assert.equal(live.snap().money, 0)
  const wait = game(legacy(6 * day - 15))
  assert.equal(wait.use('stageA', 'wait'), undefined)
  assert.deepEqual(wait.snap().rent, a.snap().rent)
  const tired = legacy(6 * day - 150)
  new DataView(tired.buffer).setUint32(40, 1, true)
  const recovery = game(tired)
  for (let i = 0; i <= 100; i++) recovery.port.step()
  assert.deepEqual(recovery.snap().rent, a.snap().rent)
})

test('seven days from spawn through meals, arrears, free delivery and repayment', () => {
  const a = game()
  assert.equal(a.use('kibanda', 'eat', 1), undefined)
  for (let i = 0; i < 6; i++) a.sleep()
  assert.equal(a.snap().rent.status, 'In arrears')
  assert.equal(a.snap().rent.debt, 250)
  assert.equal(a.snap().money, 0)
  assert.ok(a.use('calendar', 'repay'))
  const copy = game(a.port.serialize())
  for (const g of [a, copy]) {
    assert.equal(g.use('exit'), undefined)
    assert.equal(g.use('dispatch', 'accept', 1), undefined)
    for (let i = 0; i < 3; i++) assert.equal(g.use('dispatch', 'lift'), undefined)
    assert.match(g.use('mill', 'deliver', 2)!, /Wrong address/)
    assert.equal(g.snap().people[0].trust, 30)
    assert.equal(g.snap().items.length, 3)
    for (const d of g.snap().job!.stops) assert.equal(g.use(d.id, 'deliver', d.slot), undefined)
    assert.equal(g.use('dispatch', 'collect'), undefined)
    assert.equal(g.snap().money, 500)
    assert.equal(g.snap().firstAnswer, 1)
    assert.equal(g.snap().people[0].trust, 40)
    assert.equal(g.use('home'), undefined)
    assert.equal(g.use('calendar', 'repay'), undefined)
    assert.ok(g.use('calendar', 'repay'))
    assert.equal(g.snap().money, 250)
    assert.equal(g.snap().rent.status, 'Recovered')
    assert.equal(g.snap().rent.debt, 0)
    assert.equal(g.snap().day, 7)
  }
  assert.deepEqual(a.port.serialize(), copy.port.serialize())
})
test('grace delays trust loss, never compounds, second miss retains contacts in shared room', () => {
  const a = game(legacy(0, 1110))
  for (let i = 0; i < 2; i++) {
    assert.equal(a.chat('gate', 'Mr Odhiambo'), undefined)
    a.sleep()
    a.use('exit')
  }
  for (let i = 0; i < 4; i++) a.sleep()
  assert.equal(a.snap().rent.grace, 10)
  assert.equal(a.snap().people[2].trust, 50)
  assert.equal(a.snap().rent.debt, 540)
  const copy = game(a.port.serialize())
  for (let i = 0; i < 3; i++) copy.sleep()
  assert.equal(copy.snap().rent.grace, 0)
  assert.equal(copy.snap().people[2].trust, 40)
  assert.equal(copy.snap().rent.debt, 540)
  for (let i = 0; i < 4; i++) copy.sleep()
  assert.equal(copy.snap().rent.debt, 2190)
  assert.equal(copy.snap().rent.shared, true)
  assert.equal(copy.snap().rent.amount, b.sharedRent)
  assert.equal(copy.snap().people[2].trust, 30)
  assert.deepEqual(game(copy.port.serialize()).snap(), copy.snap())
})
test('dialogue range, once daily greeting, delayed referral, capped credit and repayment', () => {
  const g = game()
  assert.equal(g.snap().agents.length, 18)
  assert.equal(g.chat('gate', 'Amina'), 'Move closer')
  assert.equal(g.chat('water', 'Amina'), undefined)
  g.chat('water', 'Amina')
  assert.equal(g.snap().people[3].trust, 45)
  assert.ok(g.use('kibanda', 'credit', 0))
  assert.equal(g.snap().tab, 0)
  g.sleep()
  assert.equal(g.snap().people[1].trust, 45)
  g.use('exit')
  g.chat('stove', 'Wanjiru')
  assert.equal(g.snap().people[1].trust, 50)
  assert.equal(g.use('kibanda', 'credit', 1), undefined)
  assert.equal(g.use('kibanda', 'credit', 2), undefined)
  assert.ok(g.use('kibanda', 'credit', 0))
  assert.equal(g.snap().money, 1500)
  assert.equal(g.snap().tab, 200)
  const copy = game(g.port.serialize())
  assert.equal(copy.use('kibanda', 'repay'), undefined)
  assert.ok(copy.use('kibanda', 'repay'))
  assert.equal(copy.snap().money, 1300)
  assert.equal(copy.snap().tab, 0)
  assert.throws(() => copy.port.push({ t: 'choose', dialogue: 'Unknown', option: 0 }))
})
test('Wanjiru goes to market, returns and closes. Rain moves Kevo under cover', () => {
  for (const [minute, node] of [
    [599, 'stove'],
    [600, 'stock'],
    [660, 'stove'],
    [1260, null],
  ] as const) {
    const g = game(legacy((minute - 420) * 15))
    assert.equal(g.snap().people[1].node, node)
    assert.equal(!!g.use('kibanda', 'eat', 0), node !== 'stove')
    if (node) assert.equal(g.chat(node, 'Wanjiru'), undefined)
  }
  const wet = game(legacy(3 * day + (900 - 420) * 15))
  assert.equal(wet.snap().people[4].node, 'shelter')
})
test('old saves skip past bills and corrupt v5 data never replaces live state', () => {
  const g = game(legacy(9 * day, 110))
  assert.equal(g.snap().rent.dueDay, 14)
  assert.equal(g.snap().money, 110)
  const original = g.port.serialize()
  for (const index of [20, 21, 22, 23, 24, 25, 26, 27, 28, 34, 40]) {
    const bad = original.slice()
    new DataView(bad.buffer).setUint32(index * 4, 999999, true)
    assert.throws(() => g.port.init(4, bad), /week/)
    assert.deepEqual(g.port.serialize(), original)
  }
})
