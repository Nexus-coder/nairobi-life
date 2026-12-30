import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createPort } from '../web/src/sim-port'
import { places, promptAt, type Place } from '../web/src/sim-port/places'
const bytes = readFileSync('web/district.wasm')
function game() {
  const port = createPort(bytes)
  port.init(31)
  function pos(x: number, z: number, gait: 'idle' | 'jog' = 'idle') {
    port.push({ t: 'playerPos', xCm: x, zCm: z, gait })
  }
  function use(target: Place, arg?: number) {
    port.push({ t: 'interact', target, verb: places[target].verb, arg })
    port.step()
    const result = port.drainEvents().find((e) => e.type === 'interaction')
    assert.ok(result)
    return result.error
  }
  return { port, pos, use }
}
test('walk to bench, eat, enter home, sleep overnight, restore, leave', () => {
  const { port, pos, use } = game()
  const original = port.serialize()
  assert.equal(use('kibanda', 1), 'Move closer')
  assert.deepEqual(port.serialize(), original)
  pos(6500, 2900)
  assert.equal(use('kibanda', 0), undefined)
  assert.equal(port.snapshot().money, 1450)
  assert.equal(port.snapshot().fullness, 85)
  pos(2500, 2140)
  use('home')
  assert.equal(port.snapshot().inside, true)
  assert.equal(use('calendar'), 'Move closer')
  pos(2660, 1510)
  assert.equal(use('calendar'), undefined)
  pos(2330, 1650)
  assert.equal(use('mat', 1440), undefined)
  const s = port.snapshot()
  assert.deepEqual([s.day, s.minute, s.energy, s.fullness, s.money], [2, 420, 100, 0, 1450])
  const restored = game()
  restored.port.init(1, port.serialize())
  assert.deepEqual(restored.port.snapshot(), s)
  restored.pos(2500, 1940)
  restored.use('exit')
  assert.equal(restored.port.snapshot().inside, false)
})
test('no charge for a full player or insufficient funds, no negative wallet', () => {
  const { port, pos, use } = game()
  pos(6500, 2900)
  use('kibanda', 1)
  use('kibanda', 2)
  assert.equal(use('kibanda', 1), 'Already full')
  assert.equal(port.snapshot().money, 1300)
  const data = port.serialize(),
    v = new DataView(data.buffer)
  v.setUint32(36, 49, true)
  v.setUint32(44, 0, true)
  port.init(1, data)
  assert.equal(use('kibanda', 0), 'Not enough cash')
  assert.deepEqual(port.serialize(), data)
  assert.throws(() => use('kibanda', -1))
  assert.throws(() => use('mat', 0))
})
test('jog fatigue, hunger, emergency rest and replay after fractional drain', () => {
  const { port, pos } = game()
  pos(2500, 2300, 'jog')
  for (let i = 0; i < 900; i++) port.step()
  assert.deepEqual([port.snapshot().energy, port.snapshot().fullness], [65, 55])
  const data = port.serialize(),
    v = new DataView(data.buffer)
  v.setUint32(40, 6, true)
  v.setUint32(44, 100, true)
  port.init(1, data)
  pos(2500, 2300, 'jog')
  port.step()
  assert.equal(port.snapshot().player.gait, 'walk')
  assert.equal(port.snapshot().rest, 100)
  const copy = game().port
  copy.init(1, port.serialize())
  for (let i = 0; i < 150; i++) {
    port.step()
    copy.step()
  }
  assert.deepEqual(port.serialize(), copy.serialize())
  assert.equal(port.snapshot().energy, 8)
})
test('v1 save migration preserves the walk and refuses future schemas', () => {
  const { port } = game()
  port.step()
  const old = port.serialize().slice(0, 36)
  old[0] = 1
  port.init(2, old)
  assert.equal(port.snapshot().walkTicks, 1)
  assert.equal(port.snapshot().money, 1500)
  old[0] = 9
  assert.throws(() => port.init(1, old), /version/)
})
test('prompts respect facing, room and reach', () => {
  assert.equal(promptAt({ x: 25, z: 21.5 }, false, Math.PI), 'home')
  assert.equal(promptAt({ x: 25, z: 21.5 }, false, 0), null)
  assert.equal(promptAt({ x: 25, z: 22.1 }, false, Math.PI), null)
  assert.equal(promptAt({ x: 25, z: 19 }, true, 0), 'exit')
})
