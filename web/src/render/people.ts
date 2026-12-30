import * as T from 'three'
import type { Snapshot } from '../sim-port'

// One batch for all outfits and limbs. Walking interpolation never feeds the simulation.
export function neighbours(scene: T.Scene) {
  const mesh = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshLambertMaterial(), 18 * 16)
  mesh.frustumCulled = false
  scene.add(mesh)
  const shirts = [
    '#da6b22',
    '#cf384a',
    '#385877',
    '#19aa9f',
    '#8a469b',
    '#4096e2',
    '#eedb80',
    '#68a06d',
  ]
  const skins = ['#85442e', '#a55a35', '#673527']
  const piece = new T.Object3D(),
    color = new T.Color()
  const positions = new Map<number, number>()
  let phase = 0
  return (snap: Snapshot, dt: number) => {
    phase += dt * 7
    let index = 0
    for (const agent of snap.agents) {
      const named = 'node' in agent
      if (named && !agent.node) continue
      const { id } = agent
      const goal = agent.xCm / 100,
        z = agent.zCm / 100
      const prev = positions.get(id) ?? goal
      const x =
        named || Math.abs(goal - prev) > 1 ? goal : prev + (goal - prev) * Math.min(1, dt * 14)
      positions.set(id, x)
      const yaw = named
        ? z > 55 || agent.node === 'stove'
          ? Math.PI
          : 0
        : (agent.direction * Math.PI) / 2
      const stride = named ? 0 : Math.sin(phase + id) * 0.44
      const shirt = shirts[id % shirts.length],
        skin = skins[id % skins.length],
        hair = '#281d29'
      function box(
        dx: number,
        y: number,
        dz: number,
        w: number,
        h: number,
        d: number,
        tint: string,
        tilt = 0,
      ) {
        piece.position.set(
          x + Math.cos(yaw) * dx + Math.sin(yaw) * dz,
          y,
          z - Math.sin(yaw) * dx + Math.cos(yaw) * dz,
        )
        piece.rotation.set(tilt, yaw, 0, 'YXZ')
        piece.scale.set(w, h, d)
        piece.updateMatrix()
        mesh.setMatrixAt(index, piece.matrix)
        mesh.setColorAt(index++, color.set(tint))
      }
      box(0, 0.035, 0, 0.76, 0.012, 0.51, '#855c48')
      box(0, 1.04, 0, 0.48, 0.62, 0.32, shirt)
      box(0, 1.54, 0, 0.39, 0.45, 0.36, skin)
      box(0, 1.77, -0.03, 0.43, id % 2 ? 0.21 : 0.12, 0.41, id === 2 ? '#b8b2a1' : hair)
      if (id % 3 === 1) box(0, 1.89, -0.12, 0.28, 0.18, 0.28, shirt)
      for (const s of [-1, 1]) {
        box(s * 0.125, 0.41, s * stride * 0.34, 0.21, 0.73, 0.23, '#253349', s * stride)
        box(s * 0.125, 0.09, s * stride * 0.68 + 0.04, 0.22, 0.14, 0.33, hair)
        box(s * 0.32, 1.02, -s * stride * 0.31, 0.14, 0.58, 0.17, skin, -s * stride)
        box(s * 0.32, 1.23, -s * stride * 0.12, 0.17, 0.26, 0.23, shirt, -s * stride)
        if (named) box(s * 0.087, 1.57, 0.185, 0.049, 0.05, 0.02, hair)
      }
      if (named) box(0, 2.18 + 0.04 * Math.sin(phase * 0.4 + id), 0, 0.14, 0.18, 0.14, '#ffcb36')
    }
    mesh.count = index
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  }
}
