import * as T from 'three'
import type { Snapshot } from '../sim-port'
import { queueSize } from '../sim-port/shop'

// Fixed work camera. Shelf columns and the drawer line up with the touch targets.
export function counterView() {
  const scene = new T.Scene()
  const camera = new T.OrthographicCamera(-8, 8, 4.5, -4.5, 0.1, 80)
  camera.position.set(0, 6, 22)
  camera.lookAt(0, 0, 0)
  scene.background = new T.Color('#9cdeee')
  const sun = new T.DirectionalLight('#fff2d6', 2.2)
  sun.position.set(-5, 9, 7)
  scene.add(sun, new T.HemisphereLight('#fff4e0', '#ffd6ac', 1.65))
  const cube = new T.BoxGeometry(),
    cylinder = new T.CylinderGeometry(0.5, 0.5, 1, 16),
    round = new T.DodecahedronGeometry(0.5)
  const batches = new Map<T.BufferGeometry, T.Object3D[]>()
  function part(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    tint: string,
    geo: T.BufferGeometry = cube,
    parent?: T.Group,
  ) {
    const p = new T.Mesh(geo, new T.MeshLambertMaterial({ color: tint, flatShading: true }))
    p.position.set(x, y, z)
    p.scale.set(w, h, d)
    if (parent) parent.add(p)
    else {
      if (!batches.has(geo)) batches.set(geo, [])
      batches.get(geo)!.push(p)
    }
    return p
  }
  const ink = '#213743',
    wood = '#905337',
    teal = '#15817e',
    cream = '#fff0c1',
    gold = '#ffc048'
  const wrap = ['#38875d', '#ed805d', '#4caff0', cream]
  // Painted window, skyline and striped awning
  part(0, -3, -7, 26, 4, 10, '#ca8851')
  for (let i = 0; i < 8; i++) {
    const x = i * 1.65 - 1
    part(x, -1, -10, 1.58, 2 + ((i * 3) % 5) * 0.49, 2, i % 2 ? '#e7ac7a' : '#d78353')
    for (let j = 0; j < 3; j++) part(x - 0.49 + 0.5 * j, -0.4, -8.96, 0.28, 0.46, 0.05, '#465265')
  }
  for (let i = 0; i < 18; i++)
    part(i - 8.5, 3.52, -2.5, 1, 1.15, 3, i % 2 ? teal : cream).rotation.x = 0.17
  part(-3, -0.25, -2, 10, 9, 0.5, '#285257')
  for (const x of [-7.85, -5.5, -3.15, -0.8, 1.55, 7.85]) part(x, 1, -1, 0.16, 7, 1.9, wood)
  for (const y of [0.23, 2.4, -1]) part(-3.15, y, -0.87, 9.5, 0.16, 2, wood)
  function packet(id: number, x: number, y: number, z: number, group?: T.Group) {
    const h = [1, 0.72, 1.23, 1.14][id]
    part(x, y + h / 2, z, 0.79, h, 0.74, wrap[id], cube, group)
    part(
      x,
      y + h * 0.54,
      z + 0.378,
      0.79,
      h * 0.36,
      0.02,
      id === 3 ? '#d2434c' : cream,
      cube,
      group,
    )
    part(x, y + h * 0.54, z + 0.4, 0.2, 0.17, 0.025, id === 3 ? cream : wrap[id], round, group)
    if (id === 2) part(x + 0.18, y + h + 0.06, z, 0.27, 0.12, 0.27, teal, cylinder, group)
    if (id === 3) part(x, y + h, z, 0.79, 0.09, 0.13, '#c8af84', cube, group)
  }
  for (let i = 0; i < 4; i++) {
    const x = -6.68 + 2.35 * i
    for (let j = 0; j < 2; j++) {
      packet(i, x - 0.46 + j * 0.92, 0.32, -0.46)
      packet((i + 2) % 4, x - 0.46 + j * 0.92, 2.49, -0.46)
    }
  }
  // Timber worktop, mechanical scale, till and a merchant handset.
  part(0, -2.7, 3.8, 17, 2.6, 10, '#c68953')
  for (let i = 0; i < 11; i++) part(0, -1.39, i - 0.9, 17, 0.017, 0.025, '#a36346')
  part(-5, -1.12, 2.6, 4, 0.53, 2.5, teal)
  part(-5, -0.7, 2.6, 2.24, 0.35, 1.75, ink)
  part(-5, -0.49, 2.6, 2.9, 0.13, 2.2, '#d9ddd9')
  const pile = new T.Group()
  scene.add(pile)
  part(0, 0.3, 0, 1.86, 0.8, 1.56, cream, round, pile)
  pile.position.set(-5, -0.42, 2.6)
  part(0.35, -1, 3.3, 6.1, 0.71, 3.9, ink)
  for (let i = 0; i < 4; i++) {
    const x = -1.85 + 1.46 * i
    part(x, -0.61, 3.6, 1.34, 0.1, 2.5, '#111f28')
    for (let c = 0; c < 4; c++)
      part(x, -0.51 + c * 0.09, 3.3, 0.95, 0.1, 0.95, i % 2 ? gold : '#b4ced0', cylinder)
  }
  part(5.8, -1.16, 3.2, 2.2, 0.46, 3.2, ink)
  part(5.8, -0.91, 3.2, 1.92, 0.1, 2.7, teal)
  const customers = Array.from({ length: 3 }, (_, i) => {
    const g = new T.Group()
    scene.add(g)
    const skin = ['#9d5736', '#713824', '#ac6442'][i]
    const shirt = part(0, -0.17, 0, 1.7, 2.36, 1.03, teal, cube, g)
    part(0, 1.45, 0, 1.23, 1.32, 1.18, skin, cylinder, g)
    part(0, 2.13, -0.11, 1.5, 0.83, 1.45, ink, round, g)
    if (i === 1) part(-0.18, 2.57, -0.2, 0.98, 0.93, 0.97, '#cf564e', round, g)
    if (i === 2) part(0, 2.2, 0.15, 1.55, 0.29, 1.82, gold, cylinder, g)
    part(0, 0.82, 0.39, 0.69, 0.34, 0.58, skin, cylinder, g)
    part(0, 0.24, 0.54, 0.11, 1.29, 0.04, cream, cube, g)
    for (const s of [-1, 1]) {
      part(0.23 * s, 1.56, 0.566, 0.11, 0.14, 0.08, ink, cube, g)
      part(0.23 * s, 1.73, 0.566, 0.22, 0.047, 0.07, ink, cube, g)
      part(0.61 * s, 1.44, 0.05, 0.22, 0.31, 0.24, skin, round, g)
      part(0.79 * s, 0.24, 0.18, 0.54, 1, 0.91, shirt.material.color.getStyle(), cylinder, g)
      part(0.78 * s, -0.65, 0.42, 0.49, 0.5, 1.5, skin, cylinder, g).rotation.x = Math.PI / 2
    }
    part(0, 1.19, 0.587, 0.29, 0.05, 0.05, '#552824', cube, g)
    for (const s of [-1, 1])
      part(s * 0.16, 1.23, 0.587, 0.1, 0.049, 0.05, '#552824', cube, g).rotation.z = s * 0.65
    g.scale.setScalar(i ? 0.74 : 1)
    g.position.set([4.3, 6.5, 2.55][i], 0, i ? -3.8 : -0.55)
    return { g, shirt }
  })
  const picked = wrap.map((_, i) => {
    const g = new T.Group()
    scene.add(g)
    packet(i, 0, 0, 0, g)
    return g
  })
  for (const [geo, list] of batches) {
    const mesh = new T.InstancedMesh(geo, new T.MeshLambertMaterial(), list.length)
    list.forEach((p, i) => {
      p.updateMatrix()
      mesh.setMatrixAt(i, p.matrix)
      mesh.setColorAt(i, (p as T.Mesh<T.BufferGeometry, T.MeshLambertMaterial>).material.color)
    })
    scene.add(mesh)
  }
  let phase = 0
  return (renderer: T.WebGLRenderer, shift: NonNullable<Snapshot['shop']>, dt: number) => {
    phase += dt
    pile.visible = shift.weight > 0
    pile.scale.y = shift.weight * 0.21
    customers.forEach(({ g, shirt }, i) => {
      g.visible = shift.served + i < queueSize
      g.rotation.y = Math.sin(phase * 1.6 + i) * 0.15
      g.position.y = Math.sin(phase * 3 + i) * 0.03
      shirt.material.color.set([teal, gold, '#e15950', '#91499e'][(i + shift.served) % 4])
    })
    picked.forEach((g, i) => {
      g.visible = shift.picked && shift.order.item === i
      if (!g.visible) {
        g.position.set(-6.68 + 2.35 * i, 0.35, 0)
        return
      }
      g.position.lerp(new T.Vector3(3.9, -1.34, 1.5), 1 - Math.exp(-dt * 12))
    })
    renderer.render(scene, camera)
  }
}
