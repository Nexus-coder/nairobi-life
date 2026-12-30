import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { InstancedMesh, PerspectiveCamera, Scene } from 'three'
import { characterBatches, walker } from '../web/src/render/character'
import { neighbours } from '../web/src/render/people'
import { createPort } from '../web/src/sim-port'

test('character batches follow the camera, poses and outfits without changing gameplay', () => {
  const port = createPort(readFileSync('web/district.wasm'))
  port.init(1)
  const before = port.serialize()
  const scene = new Scene()
  const camera = new PerspectiveCamera(60, 1, 0.04, 240)
  const avatar = walker()
  const people = neighbours()
  const draw = characterBatches(scene, [avatar.root, ...people.roots])
  const batches = scene.children.filter((mesh) => mesh instanceof InstancedMesh)
  const visible = () => batches.reduce((n, batch) => n + batch.count, 0)
  assert.ok(batches.length > 0 && batches.length <= 6)
  const snap = port.snapshot()
  people.update(snap, 0, 0)
  avatar.root.position.set(26, 0, 23)
  camera.position.set(26, 1, 28)
  draw(camera)
  assert.ok(visible() > 0)
  camera.lookAt(26, 50, 28)
  draw(camera)
  assert.equal(visible(), 0)
  camera.lookAt(26, 1, 23)
  for (let frame = 0; frame < 90; frame++) {
    const dt = 1 / 30
    const jog = frame >= 30 && frame < 60
    const seated = frame >= 60
    avatar.dress({ ...snap, profile: { ...snap.profile, hair: frame % 3, body: frame % 3 } })
    avatar.pose(frame * dt, dt, seated ? 0 : (jog ? 4.5 : 2.5) * dt, jog, seated)
    people.update(snap, dt, frame * dt)
    draw(camera)
    assert.ok(visible() > 0)
    for (const mesh of batches) {
      assert.ok(mesh.count <= mesh.instanceMatrix.count)
      assert.ok(mesh.instanceMatrix.array.subarray(0, mesh.count * 16).every(Number.isFinite))
    }
  }
  assert.deepEqual(port.snapshot(), snap)
  assert.deepEqual(port.serialize(), before)
})
