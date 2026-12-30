import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { createPort } from '../web/src/sim-port'
import { arrival, dwell, interval, travel } from '../web/src/sim-port/transit'
import b from '../content/balance.json'
const wasm = readFileSync('web/district.wasm')
const game = (day = 1, minute = b.startMinute, cash = b.cash) => {
  const sim = createPort(wasm)
  const ticks = ((day - 1) * 1440 + minute - b.startMinute) * b.ticksPerMinute
  const old = new Uint32Array([
    3,
    1,
    7,
    ticks,
    0,
    0,
    5000,
    4400,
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
  ])
  sim.init(7, new Uint8Array(old.buffer))
  return sim
}
type Port = ReturnType<typeof game>
function act(sim: Port, verb: string, target = 'stageA', arg?: number) {
  sim.push({ t: 'interact', target, verb, arg })
  sim.step()
  const e = sim.drainEvents().find((e) => e.type === 'interaction')
  assert.ok(e)
  return e
}
function pos(sim: Port, x: number, z: number) {
  sim.push({ t: 'playerPos', xCm: x * 100, zCm: z * 100, gait: 'idle' })
}

test('K7 boards only at the right stage, during dwell, with enough cash', () => {
  const poor = game(1, 420, 49)
  assert.equal(act(poor, 'board').error, 'Not enough cash')
  assert.equal(poor.snapshot().money, 49)
  const s = game(1, 430)
  assert.equal(act(s, 'board', 'stageB').error, 'Move closer')
  assert.equal(act(s, 'board').error, 'Wait for K7')
  assert.equal(s.snapshot().ticks, dwell)
  assert.ok(!act(s, 'wait').error)
  assert.equal(s.snapshot().ticks, interval)
  assert.equal(s.snapshot().money, 1500)
  assert.ok(!act(s, 'board').error)
  assert.equal(s.snapshot().riding, 'stageA')
  assert.equal(s.snapshot().money, 1450)
  assert.ok(act(s, 'board').error)
  assert.ok(act(s, 'skip', 'stageB').error)
  assert.equal(s.snapshot().money, 1450)
})

test('live, skipped and restored rides finish at the same tick with identical needs and cash', () => {
  const s = game()
  act(s, 'board')
  for (let i = 0; i < Math.floor(travel * 0.67); i++) s.step()
  assert.ok(s.snapshot().player.xCm > 13700)
  const mid = s.serialize()
  const copy = game()
  copy.init(1, mid)
  assert.deepEqual(copy.snapshot(), s.snapshot())
  const invalid = mid.slice()
  invalid[24] ^= 1
  assert.throws(() => copy.init(1, invalid), /K7/)
  assert.deepEqual(copy.serialize(), mid)
  pos(copy, 2, 2)
  act(copy, 'skip')
  while (s.snapshot().ticks < arrival) s.step()
  assert.deepEqual(copy.serialize(), s.serialize())
  assert.equal(s.snapshot().player.xCm, 17875)
  assert.equal(s.snapshot().riding, null)
  act(s, 'wait', 'stageB')
  act(s, 'board', 'stageB')
  assert.equal(s.snapshot().riding, 'stageB')
  act(s, 'skip', 'stageB')
  assert.equal(s.snapshot().player.xCm, 5125)
  assert.equal(s.snapshot().money, 1400)
})

test('Thursday rain overrides peak, forecast quotes the next departure and no fare is double charged', () => {
  for (const [day, minute, price] of [
    [1, 1020, 80],
    [4, 900, 100],
    [4, 1020, 100],
    [4, 1080, 80],
    [4, 1140, 50],
    [11, 900, 100],
  ]) {
    const s = game(day, minute)
    assert.equal(s.snapshot().transit.quote.fare, price)
    act(s, 'board')
    assert.equal(s.snapshot().money, 1500 - price)
  }
  const s = game(4, 899)
  assert.equal(s.snapshot().weather, 'clear')
  assert.equal(s.snapshot().transit.quote.fare, 100)
  act(s, 'wait')
  assert.equal(s.snapshot().weather, 'rain')
  assert.equal(s.snapshot().minute, 900)
})
test('rain fee stays locked on acceptance, glass survives riding and the deadline keeps running', () => {
  const s = game(4, 1079)
  pos(s, 80, 65)
  act(s, 'accept', 'dispatch', 0)
  for (let i = 0; i < 3; i++) act(s, 'lift', 'dispatch')
  pos(s, 50, 44)
  act(s, 'wait')
  assert.equal(s.snapshot().weather, 'clear')
  act(s, 'board')
  act(s, 'skip')
  const copy = game()
  copy.init(1, s.serialize())
  assert.equal(copy.snapshot().job?.shake, 0)
  assert.equal(copy.snapshot().job?.rate, 200)
  assert.equal(copy.snapshot().items.length, 3)
  assert.ok(copy.snapshot().ticks < copy.snapshot().job!.deadline)
  for (const d of copy.snapshot().job!.stops) {
    pos(copy, d.x, d.z + d.side)
    assert.ok(!act(copy, 'deliver', d.id, d.slot).error)
  }
  pos(copy, 80, 65)
  assert.equal(act(copy, 'collect', 'dispatch').receipt?.pay, 650)
  assert.equal(copy.snapshot().money, 2070)
})
