import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Scene } from 'three'
import { createPort } from '../web/src/sim-port'
import { channel, move, boom } from '../web/src/input/move'
import { district } from '../web/src/render/district'
import world from '../content/district.json'
const bytes = readFileSync('web/district.wasm')
const position = (x: number, z: number) =>
  ({ t: 'playerPos', xCm: Math.round(x * 100), zCm: Math.round(z * 100), gait: 'walk' }) as const

test('identical input and restored checkpoints yield identical bytes and visits', () => {
  function replay(resume: boolean) {
    let port = createPort(bytes)
    port.init(777)
    const events = []
    for (let i = 0; i < world.route.length; i++) {
      const g = world.route[i]
      port.push(position(g.x, g.z))
      port.step()
      port.step()
      events.push(...port.drainEvents())
      if (resume) {
        const copy = createPort(bytes)
        copy.init(0, port.serialize())
        port = copy
      }
    }
    assert.deepEqual(
      events.filter((e) => e.type === 'visit').map((e) => e.index),
      [0, 1, 2, 3, 4, 5, 6],
    )
    assert.equal(port.snapshot().seed, 777)
    return port.serialize()
  }
  assert.deepEqual(replay(false), replay(true))
})
test('invalid inputs, mismatched ABI and corrupt saves fail clearly', () => {
  const port = createPort(bytes)
  port.init(1)
  assert.throws(() => createPort(readFileSync('web/nairobi.wasm')), /ABI/)
  assert.throws(() => port.push(position(-1, 0)), /Invalid/)
  const save = port.serialize()
  for (const i of [0, 4, 16, 20, 24, 28, 32]) {
    const bad = save.slice()
    bad[i + 3] = 255
    assert.throws(() => port.init(0, bad))
  }
  assert.throws(() => port.init(0, save.slice(1)), /length/)
  assert.deepEqual(port.serialize(), save)
})
test('pause freezes time and position, one minute is 15 ticks', () => {
  const port = createPort(bytes)
  port.init(4)
  port.push({ t: 'pause', on: true })
  port.step()
  const frozen = port.serialize()
  port.push(position(38, 24))
  port.step()
  assert.deepEqual(port.serialize(), frozen)
  port.push({ t: 'pause', on: false })
  for (let i = 0; i < 15; i++) port.step()
  assert.equal(port.snapshot().minute, 421)
})
test('capsule slides, cannot jump the channel or world edge and can cross the bridge', () => {
  const p = { x: 132, z: 50 }
  move(p, 18, 4, channel)
  assert.ok(p.x < 137 && p.z > 53.9)
  move(p, 0, 38, channel)
  move(p, 15, 0, channel)
  assert.ok(p.x > 143)
  move(p, 120, 0, channel)
  assert.ok(p.x < 240)
  assert.ok(boom({ x: 1, z: 5 }, 1, 0, 0.4, [{ x: 5, z: 5, w: 2, d: 2, h: 4 }]) < 3)
})
test('walk the whole estate with scene colliders and real WASM', () => {
  const boxes = district(new Scene())
  const p = { ...world.spawn }
  const port = createPort(bytes)
  port.init(1)
  function go(x: number, z: number, stop = 0.25) {
    for (let i = 0; i < 500; i++) {
      const dx = x - p.x,
        dz = z - p.z,
        d = Math.hypot(dx, dz)
      if (d < stop) return
      move(p, (0.25 * dx) / d, (0.25 * dz) / d, boxes)
      port.push(position(p.x, p.z))
      port.step()
    }
    assert.fail('blocked toward ' + [x, z] + ' at ' + [p.x, p.z])
  }
  for (const [i, g] of world.route.entries()) {
    if (i === 1) {
      go(36, 22)
      go(65, 23)
    }
    if (i === 2) {
      go(57, 30)
      go(57, 42)
    }
    if (i === 3) {
      go(51, 48)
      go(80, 54)
    }
    if (i === 4) {
      go(89, 63)
      go(105, 79)
      go(134, 92)
    }
    if (i === 5) {
      go(146, 92)
      go(177, 64)
    }
    go(g.x, g.z, 1.8)
    assert.equal(port.snapshot().visited, i + 1)
  }
})
