import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { createPort } from '../web/src/sim-port'
import { doors, places, type Place } from '../web/src/sim-port/places'
import { waypoint } from '../web/src/sim-port/delivery'
import balance from '../content/balance.json'

const wasm = readFileSync('web/district.wasm')
function run(save?: Uint8Array) {
  const sim = createPort(wasm)
  sim.init(1, save)
  function position(x: number, z: number, gait: 'idle' | 'jog' = 'idle') {
    sim.push({ t: 'playerPos', xCm: Math.round(100 * x), zCm: Math.round(100 * z), gait })
  }
  function use(target: Place, verb: string, arg?: number) {
    sim.push({ t: 'interact', target, verb, arg })
    sim.step()
    const result = sim.drainEvents().find((e) => e.type === 'interaction')
    assert.ok(result)
    return result
  }
  function counter() {
    position(80, 65)
  }
  function lift() {
    counter()
    assert.ok(!use('dispatch', 'accept', 0).error)
    for (let i = 1; i <= 3; i++) {
      assert.ok(!use('dispatch', 'lift').error)
      assert.equal(sim.snapshot().items.length, i)
    }
  }
  function drop(slot: number) {
    const { id, x, z, side } = sim.snapshot().job!.stops[slot]
    position(x, z + side)
    return use(id, 'deliver', slot)
  }
  function pay() {
    counter()
    return use('dispatch', 'collect')
  }
  const jog = (n: number) => {
    for (let i = 0; i < n; i++) {
      position(80 + ((i + 1) % 2) * 0.25, 65, 'jog')
      sim.step()
    }
  }
  return { sim, position, use, counter, lift, drop, pay, jog }
}

test('counter and door proximity, lift order, wrong address and duplicate pay', () => {
  const r = run()
  assert.equal(r.use('dispatch', 'accept', 0).error, 'Move closer')
  r.counter()
  assert.ok(r.use('dispatch', 'lift').error)
  r.lift()
  assert.ok(r.use('dispatch', 'accept', 1).error)
  assert.ok(r.use('dispatch', 'lift').error)
  assert.equal(r.use('mill', 'deliver', 0).error, 'Move closer')
  r.position(doors.radio.x, doors.radio.z - 1)
  assert.match(r.use('radio', 'deliver', 0).error!, /Wrong address/)
  assert.equal(r.sim.snapshot().items.length, 3)
  assert.ok(!r.drop(1).error)
  assert.ok(r.drop(1).error)
  assert.ok(r.pay().error)
  r.drop(2)
  r.drop(0)
  assert.equal(r.pay().receipt?.pay, 500)
  assert.ok(r.pay().error)
  assert.equal(r.sim.snapshot().money, 2000)
  const copy = run(r.sim.serialize())
  copy.lift()
  assert.deepEqual(copy.sim.snapshot().items, ['salon', 'print', 'bakery'])
  copy.drop(2)
  copy.drop(1)
  copy.drop(0)
  assert.equal(copy.pay().receipt?.pay, 500)
  assert.equal(copy.sim.snapshot().money, 2500)
})
test('rattle survives reload, only moving while carrying glass causes damage', () => {
  const r = run()
  r.lift()
  r.jog(balance.fragileJogTicks - 1)
  for (let i = 0; i < 100; i++) r.sim.step()
  assert.equal(r.sim.snapshot().job?.shake, balance.fragileJogTicks - 1)
  assert.equal(r.sim.snapshot().job?.damaged, false)
  const a = run(r.sim.serialize())
  const b = run(r.sim.serialize())
  a.position(81, 65, 'jog')
  a.sim.step()
  assert.equal(a.sim.snapshot().job?.damaged, true)
  b.drop(0)
  b.jog(90)
  assert.equal(b.sim.snapshot().job?.damaged, false)
  a.drop(0)
  for (const instance of [a, b]) {
    instance.drop(1)
    instance.drop(2)
  }
  assert.equal(a.pay().receipt?.pay, 400)
  assert.equal(b.pay().receipt?.pay, 500)
  assert.equal(a.sim.snapshot().people[0].trust, balance.trust.start - balance.trust.mistake)
  assert.equal(b.sim.snapshot().people[0].trust, balance.trust.start + balance.trust.goodRun)
})
test('deadline is inclusive, damage and lateness cannot double-charge, replay matches', () => {
  const r = run()
  r.lift()
  r.jog(31)
  while (r.sim.snapshot().ticks < balance.deliveryMinutes * balance.ticksPerMinute) r.sim.step()
  r.drop(2)
  const mid = r.sim.serialize()
  const restored = run(mid)
  for (const game of [r, restored]) {
    game.sim.step()
    game.drop(0)
    game.drop(1)
    const receipt = game.pay().receipt!
    assert.deepEqual(
      receipt.job.stops.map((d) => d.late),
      [true, true, false],
    )
    assert.equal(receipt.pay, 350)
    assert.equal(receipt.tip, 0)
  }
  assert.deepEqual(r.sim.serialize(), restored.sim.serialize())
})
test('old saves upgrade and impossible job states fail without changing live data', () => {
  const r = run()
  const v2 = r.sim.serialize().slice(0, 60)
  v2[0] = 2
  r.sim.init(1, v2)
  assert.equal(r.sim.snapshot().job, null)
  r.lift()
  const original = r.sim.serialize()
  for (const invalid of [7, 1 + 8, 4 + 64, 4 + 512 * 31]) {
    const bad = original.slice()
    new DataView(bad.buffer).setUint32(60, invalid, true)
    assert.throws(() => r.sim.init(1, bad), /delivery/)
    assert.deepEqual(r.sim.serialize(), original)
  }
})
test('cross-bank guidance directs the player over the southern bridge both ways', () => {
  assert.equal(waypoint(places.dispatch, 'tailor')?.z, 92)
  assert.equal(waypoint(doors.tailor, 'dispatch')?.z, 92)
  assert.deepEqual(waypoint({ x: 146, z: 92 }, 'tailor'), places.tailor)
})
