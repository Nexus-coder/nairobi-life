import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {
  arrival,
  dwell,
  interval,
  onRoad,
  stations,
  type Service,
  type Stage,
} from '../sim-port/transit'
import type { Point } from '../input/move'

// Original K7 livery. Merge rigid pieces once to keep vehicle draw calls down.
function matatu(paint: string, accent: string) {
  const root = new T.Group()
  const body = new T.Group()
  root.add(body)
  const pieces: T.BufferGeometry[] = []
  const ink = '#192438',
    glass = '#24445b',
    white = '#ffefbf',
    gold = '#ffbb21'
  function block(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: string,
    tilt = 0,
    round = false,
  ) {
    const g = round
      ? new T.CylinderGeometry(0.5, 0.5, 1, 14).rotateX(Math.PI / 2)
      : new T.BoxGeometry()
    g.scale(w, h, d)
    g.rotateZ(tilt)
    g.translate(x, y, z)
    const rgb = new T.Color(color)
    const colors = new Float32Array(g.attributes.position.count * 3)
    for (let i = 0; i < colors.length; i += 3) rgb.toArray(colors, i)
    g.setAttribute('color', new T.BufferAttribute(colors, 3))
    pieces.push(g)
  }
  block(0, 0.82, 0, 5.6, 0.98, 2.1, paint)
  block(-0.08, 1.77, 0, 5.37, 1.02, 2.04, glass)
  block(-0.08, 2.33, 0, 5.48, 0.2, 2.12, paint)
  block(-0.13, 2.47, 0, 5.15, 0.095, 1.95, white)
  block(0, 0.47, 0, 5.76, 0.18, 2.15, ink)
  block(0, 0.073, 0, 5.75, 0.028, 2.35, '#423744')
  block(2.81, 0.86, 0, 0.03, 0.35, 0.92, ink)
  // Rear window trim, registration plate, roof rails and a high stop light.
  block(-2.78, 1.31, 0, 0.065, 0.11, 2.07, gold)
  block(-2.81, 0.84, 0, 0.06, 0.22, 0.62, gold)
  block(-2.85, 0.84, 0, 0.02, 0.082, 0.45, ink)
  block(-2.836, 0.58, 0, 0.05, 0.042, 2.08, accent)
  block(-2.81, 2.34, 0, 0.05, 0.075, 0.69, '#ff483c')
  for (const x of [-1.97, -0.65, 0.65, 1.97]) block(x, 2.57, 0, 0.08, 0.072, 1.68, ink)
  for (const s of [-1, 1]) {
    block(-0.04, 2.61, s * 0.82, 4.77, 0.092, 0.077, ink)
    block(-2.846, 1.038, s * 0.86, 0.022, 0.11, 0.284, gold)
    block(-2.846, 0.774, s * 0.86, 0.022, 0.086, 0.284, white)
    block(-2.78, 1.64, s * 0.932, 0.062, 0.616, 0.077, accent)
    block(2.04, 0.921, s * 1.066, 0.272, 0.065, 0.05, ink)
    block(1.34, 0.878, s * 1.063, 0.031, 0.62, 0.033, ink)
    for (const x of [-2.7, -1.68, -0.68, 0.32, 1.32, 2.55])
      block(x, 1.76, s * 1.03, 0.095, 1.06, 0.08, ink)
    block(0, 1.23, s * 1.06, 5.62, 0.15, 0.035, gold)
    block(-0.12, 2.18, s * 1.04, 5.31, 0.1, 0.036, accent)
    for (let i = 0; i < 4; i++)
      block(-2.39 + i * 0.32, 0.86, s * 1.06, 0.16, 0.52, 0.034, i % 2 ? white : accent, -0.5)
    block(2.8, 0.93, 0.8 * s, 0.06, 0.24, 0.46, white)
    block(-2.81, 0.93, 0.86 * s, 0.05, 0.44, 0.28, '#ff4539')
    block(2.45, 1.68, s * 1.18, 0.19, 0.33, 0.32, ink)
  }
  const finish = () => {
    const geo = mergeGeometries(pieces)
    for (const piece of pieces) piece.dispose()
    pieces.length = 0
    return geo
  }
  const material = new T.MeshLambertMaterial({ vertexColors: true })
  body.add(new T.Mesh(finish(), material))
  // Both ends of the axle share a pivot. The visible spokes rotate with distance.
  for (const s of [-1, 1]) {
    block(0, 0, s * 1.05, 0.86, 0.86, 0.25, '#171c27', 0, true)
    block(0, 0, s * 1.186, 0.53, 0.53, 0.035, white, 0, true)
    block(0, 0, s * 1.21, 0.439, 0.439, 0.023, ink, 0, true)
    for (let i = 0; i < 3; i++) block(0, 0, s * 1.225, 0.45, 0.053, 0.021, white, (i * Math.PI) / 3)
    block(0, 0, s * 1.246, 0.173, 0.173, 0.04, accent, 0, true)
  }
  const axle = finish()
  const wheels = [-1.77, 1.77].map((x) => {
    const wheel = new T.Mesh(axle, material)
    wheel.position.set(x, 0.46, 0)
    root.add(wheel)
    return wheel
  })
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 100
  const ctx = c.getContext('2d')!
  ctx.fillStyle = ink
  ctx.fillRect(0, 0, 512, 100)
  ctx.font = '900 77px Arial'
  ctx.textAlign = 'center'
  ctx.fillStyle = gold
  ctx.fillText('K7', 67, 77)
  ctx.fillStyle = white
  ctx.fillText('STIMA', 312, 77)
  const map = new T.CanvasTexture(c)
  map.colorSpace = T.SRGBColorSpace
  const label = new T.MeshBasicMaterial({ map })
  for (const s of [-1, 1]) {
    const sign = new T.Mesh(new T.PlaneGeometry(2.44, 0.48), label)
    sign.rotation.y = s > 0 ? 0 : Math.PI
    sign.position.set(0.13, 0.86, s * 1.09)
    body.add(sign)
    const panel = new T.Mesh(new T.PlaneGeometry(1.76, 0.36), label)
    panel.rotation.y = (s * Math.PI) / 2
    panel.position.set(s > 0 ? 2.625 : -2.78, 2.07, 0)
    body.add(panel)
  }
  return {
    root,
    roll(distance: number) {
      for (const wheel of wheels) wheel.rotation.z -= distance / 0.43
      body.position.y = Math.sin(wheels[0].rotation.z * 0.59) * 0.012
    },
  }
}

export function traffic(scene: T.Scene) {
  const vans = [matatu('#ad2566', '#31e6cb'), matatu('#087e89', '#ff803b')]
  scene.add(...vans.map((van) => van.root))
  const drops = new Float32Array(500 * 6)
  const rainGeo = new T.BufferGeometry()
  const position = new T.BufferAttribute(drops, 3)
  rainGeo.setAttribute('position', position)
  const rain = new T.LineSegments(
    rainGeo,
    new T.LineBasicMaterial({
      color: '#c6ecff',
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
    }),
  )
  rain.frustumCulled = false
  scene.add(rain)
  const water = new T.Mesh(
    new T.PlaneGeometry(30, 6),
    new T.MeshBasicMaterial({ color: '#567e98', transparent: true, opacity: 0.67 }),
  )
  water.position.set(140, 0.048, 92)
  water.rotation.x = -Math.PI / 2
  scene.add(water)
  let time = 0
  return (schedule: Service, from: Stage | null, wet: boolean, p: Point, dt: number) => {
    const turn = Math.max(0, (schedule.phase - arrival) / (interval - arrival)) * Math.PI
    let passenger: T.Group | undefined
    stations.forEach((stage, i) => {
      const { root: van, roll } = vans[i ^ schedule.east]
      const dir = i === 0 ? 1 : -1
      const { xCm, zCm } = onRoad(stage, schedule.offset)
      const x = xCm / 100 + dir * 2.5 * Math.sin(turn)
      const z = zCm / 100 + dir * 2.5 * (1 - Math.cos(turn))
      // Smooth between authoritative samples, snapping on wait, restore or skip.
      const gap = (x - van.position.x) * dir
      const ahead = (p.x - van.position.x) * dir
      const cruising = schedule.phase >= dwell && schedule.phase < arrival
      const reset = !dt || !cruising || gap < 0 || Math.abs(x - van.position.x) > 30
      const k = reset ? 1 : 1 - Math.exp(-dt * 20)
      // Yield visually to a pedestrian crossing the lane. Catch up gradually
      // after they clear it, without changing the timetable or player position.
      const yieldDistance =
        !from && !reset && Math.abs(z - p.z) < 1.9 && ahead > 0
          ? Math.max(0, ahead - 3.8)
          : Infinity
      const dx = dir * Math.min(gap * k, reset ? Infinity : dt * 9, yieldDistance)
      const dz = (z - van.position.z) * k
      const travel = Math.hypot(dx, dz)
      if (dt && travel < 3) roll(travel)
      van.position.x += dx
      van.position.z += dz
      van.rotation.y = (i === 0 ? 0 : Math.PI) - turn
      if (from === stage) passenger = van
    })
    water.visible = rain.visible = wet
    if (wet) {
      time += dt
      for (let i = 0; i < drops.length; i += 6) {
        const y = (i * 1.627 + time * 15) % 12
        const x = p.x + ((i * 3.217) % 26) - 13 + y * 0.145,
          z = p.z + ((i * 7.123) % 26) - 13
        drops[i] = x
        drops[i + 1] = 12 - y
        drops[i + 2] = z
        drops[i + 3] = x + 0.057
        drops[i + 4] = 11.61 - y
        drops[i + 5] = z
      }
      position.needsUpdate = true
    }
    return passenger?.position
  }
}
