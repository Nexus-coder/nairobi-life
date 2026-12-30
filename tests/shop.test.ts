import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createPort } from '../web/src/sim-port'
import { places, type Place } from '../web/src/sim-port/places'
import { shiftTicks, queueSize } from '../web/src/sim-port/shop'
import b from '../content/balance.json'
import { waypoint } from '../web/src/sim-port/delivery'
import { move } from '../web/src/input/move'
import { district } from '../web/src/render/district'
import { Scene } from 'three'
const wasm = readFileSync('web/district.wasm')
test('first-day markers lead through the real colliders to home, breakfast and work', () => {
  const boxes = district(new Scene())
  for (const [x, z, id, tutorial] of [
    [53, 41.6, 'home', 1],
    [25, 21.3, 'kibanda', 3],
    [63.2, 29, 'dispatch', 4],
    [65, 29, 'dispatch', 4],
  ] as const) {
    const p = { x: Number(x), z: Number(z) }
    for (let i = 0; i < 350; i++) {
      const target = waypoint(p, id, tutorial)!
      const a = Math.atan2(target.x - p.x, target.z - p.z)
      move(p, 0.25 * Math.sin(a), 0.25 * Math.cos(a), boxes)
      if (Math.hypot(places[id].x - p.x, places[id].z - p.z) < 1.9) break
    }
    assert.ok(
      Math.hypot(places[id].x - p.x, places[id].z - p.z) < 1.9,
      id + ' blocked ' + JSON.stringify(p),
    )
  }
})
function game(save?: Uint8Array, seed = 1) {
  const sim = createPort(wasm)
  sim.init(seed, save)
  function stand(target: Place, gait: 'idle' | 'jog' = 'idle') {
    const p = places[target]
    sim.push({ t: 'playerPos', xCm: Math.round(p.x * 100), zCm: Math.round(p.z * 100), gait })
  }
  function use(verb: string, arg?: number, target: Place = 'dispatch') {
    sim.push({ t: 'interact', target, verb, arg })
    sim.step()
    const ev = sim.drainEvents().find((e) => e.type === 'interaction')
    assert.ok(ev)
    return ev
  }
  function finish() {
    while (!sim.snapshot().shop!.done) {
      const o = sim.snapshot().shop!.order
      if (!sim.snapshot().shop!.picked) assert.ok(!use('pick', o.item).error)
      while (sim.snapshot().shop!.weight < o.scoops) assert.ok(!use('add').error)
      if (o.kind === 'cash') {
        let remaining = o.tender - o.price
        for (let i = 3; i >= 0; i--)
          while (remaining >= b.shop.coins[i]) {
            assert.ok(!use('coin', i).error)
            remaining -= b.shop.coins[i]
          }
      }
      if (o.kind === 'mobile') assert.ok(!use('verify').error)
      assert.ok(!use(o.paid === false || o.regular === false ? 'decline' : 'release').error)
    }
    return use('close').slip
  }
  return { sim, snap: sim.snapshot, stand, use, finish }
}
test('counter validates range, locks the station, handles scale, reload and a single clean payout', () => {
  const g = game()
  assert.match(g.use('shift').error!, /closer/)
  g.stand('dispatch')
  assert.ok(g.use('close').error)
  g.use('shift')
  assert.ok(g.use('accept', 0).error)
  g.stand('home')
  g.sim.step()
  assert.equal(g.snap().player.xCm, 8000)
  assert.ok(g.use('release').error)
  g.use('pick', 2)
  g.use('coin', 1)
  g.use('coin', 0)
  assert.ok(!g.use('release').error)
  g.use('pick', 3)
  g.use('add')
  g.use('add')
  g.use('remove')
  assert.ok(g.use('release').error)
  assert.equal(g.snap().shop?.weight, 1)
  const copy = game(g.sim.serialize())
  for (const a of [g, copy]) {
    assert.equal(a.finish()?.earned, 700)
    assert.equal(a.snap().ticks, shiftTicks)
    assert.equal(a.snap().energy, 68)
    assert.equal(a.snap().fullness, 40)
    assert.equal(a.snap().shifts, 1)
    assert.equal(a.snap().people[0].trust, 50)
    assert.ok(a.use('close').error)
    assert.equal(a.snap().money, 2200)
  }
  assert.deepEqual(g.sim.serialize(), copy.sim.serialize())
})
test('unverified phone, wrong shelf, bad credit and coin errors cost wages. Early close pays completed sales only', () => {
  const g = game()
  g.stand('dispatch')
  g.use('shift')
  g.use('pick', 1)
  g.use('pick', 2)
  g.use('release')
  g.use('pick', 3)
  for (let i = 0; i < 5; i++) g.use('add')
  g.use('coin', 0)
  g.use('release')
  g.use('pick', 0)
  assert.match(g.use('release').error!, /Payment/)
  g.use('pick', 1)
  assert.match(g.use('decline').error!, /credit/)
  assert.equal(g.snap().shop?.mistakes, 4)
  assert.equal(g.use('close').slip?.earned, 100)
  assert.equal(g.snap().people[0].trust, 30)
  assert.equal(g.snap().money, 1600)
  g.use('accept', 1)
  assert.ok(g.use('shift').error)
})
test('pause freezes the queue, timeout rejects late picks, idle work earns zero', () => {
  const g = game()
  g.stand('dispatch')
  g.use('shift')
  g.sim.push({ t: 'pause', on: true })
  g.sim.step()
  assert.equal(g.snap().ticks, 0)
  g.sim.push({ t: 'pause', on: false })
  for (let i = 0; i < shiftTicks / b.shop.speed; i++) g.sim.step()
  assert.ok(g.use('pick', 2).error)
  assert.equal(g.use('close').slip?.earned, 0)
  assert.equal(g.snap().ticks, shiftTicks)
  assert.equal(g.snap().shifts, 1)
})
test('counter crosses rent before payout and different seeds rotate all orders', () => {
  const start = 6 * 1440 * 15 - 60 * 15
  const save = new Uint32Array([2, 1, 7, start, 0, 0, 8000, 6500, 0, 1500, 72000, 54000, 0, 0, 0])
  const g = game(new Uint8Array(save.buffer))
  g.use('shift')
  assert.equal(g.snap().shop?.order.name, 'Atieno')
  assert.equal(g.finish()?.served, queueSize)
  assert.equal(g.snap().money, 700)
  assert.equal(g.snap().rent.status, 'Paid')
  assert.equal(g.snap().ticks, start + shiftTicks)
})
test('market gear persists, rejects duplicates, mattress adds 11 points per hour', () => {
  const g = game()
  assert.ok(g.use('buy', 0, 'market').error)
  g.stand('market')
  g.use('buy', 0, 'market')
  assert.ok(g.use('buy', 0, 'market').error)
  g.use('buy', 1, 'market')
  g.use('buy', 2, 'market')
  const a = game(g.sim.serialize())
  assert.equal(a.snap().money, 350)
  assert.ok(a.snap().profile.coat)
  assert.ok(a.snap().profile.mattress)
  assert.equal(a.snap().fullness, 85)
  a.stand('home')
  a.use('enter', undefined, 'home')
  a.stand('mat')
  a.use('sleep', 60, 'mat')
  assert.equal(a.snap().energy, 91)
  const poor = game(
    new Uint8Array(
      new Uint32Array([2, 1, 1, 0, 0, 0, 20000, 2800, 0, 399, 72000, 54000, 0, 0, 0]).buffer,
    ),
  )
  assert.ok(poor.use('buy', 1, 'market').error)
  assert.equal(poor.snap().money, 399)
})
test('two-handed water carry blocks riding, jogging and jobs. Free favour once a day', () => {
  const g = game()
  g.stand('drum')
  g.use('fetch', 1, 'drum')
  const a = game(g.sim.serialize())
  a.stand('stageA', 'jog')
  assert.ok(a.use('board', undefined, 'stageA').error)
  assert.equal(a.snap().player.gait, 'walk')
  a.stand('dispatch')
  assert.ok(a.use('shift').error)
  a.stand('home')
  a.use('enter', undefined, 'home')
  assert.equal(a.snap().people[3].trust, 50)
  assert.equal(a.snap().money, 1500)
  assert.equal(a.snap().profile.water, 0)
  a.stand('exit')
  a.use('leave', undefined, 'exit')
  a.stand('drum')
  assert.ok(a.use('fetch', 1, 'drum').error)
  a.use('fetch', 0, 'drum')
  assert.equal(a.snap().money, 1480)
})
test('onboarding, profile restore and rejection of corrupt or incompatible shifts', () => {
  const g = game()
  const cmd = { t: 'choose', dialogue: 'arrival/Nia', option: 2048 + 5 } as const
  g.sim.push(cmd)
  g.sim.step()
  assert.equal(g.snap().profile.name, 'Nia')
  assert.equal(g.snap().profile.dream, 0)
  assert.equal(g.snap().profile.hair, 0)
  assert.equal(g.snap().people[0].trust, 45)
  assert.equal(g.snap().player.xCm, 5300)
  g.sim.push(cmd)
  g.sim.step()
  assert.equal(g.snap().people[0].trust, 45)
  assert.throws(() => g.sim.push({ ...cmd, option: 4096 }))
  assert.throws(() => g.sim.push({ ...cmd, dialogue: 'arrival/<test>' }))
  assert.deepEqual(game(g.sim.serialize()).snap(), g.snap())
  g.stand('dispatch')
  g.use('shift')
  const data = g.sim.serialize()
  for (const i of [46, 47, 49, 59, 60, 61, 62, 63]) {
    const bad = data.slice()
    new DataView(bad.buffer).setUint32(i * 4, 999999, true)
    assert.throws(() => g.sim.init(2, bad))
    assert.deepEqual(g.sim.serialize(), data)
  }
  const old = data.slice(0, 184)
  old[0] = 5
  const copy = game(old)
  assert.equal(copy.snap().shop, null)
  assert.equal(copy.snap().people[0].trust, 45)
})
