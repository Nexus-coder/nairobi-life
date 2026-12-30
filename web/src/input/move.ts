import world from '../../../content/district.json'
import b from '../../../content/balance.json'
export type Point = { x: number; z: number }
export type Box = Point & { w: number; d: number; h: number }
export const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(n, max))
export const channel: Box[] = [
  { x: 140, z: 45, w: 6, d: 90, h: 0 },
  { x: 140, z: 97, w: 6, d: 6, h: 0 },
]

// Ground-plane section of a vertical capsule. Small substeps prevent tunnelling.
export function move(p: Point, dx: number, dz: number, boxes: Box[]) {
  const steps = Math.ceil(Math.hypot(dx, dz) / 0.15),
    r = b.radius
  for (let i = 0; i < steps; i++) {
    p.x += dx / steps
    p.z += dz / steps
    for (const box of boxes) {
      const x = p.x - clamp(p.x, box.x - box.w / 2, box.x + box.w / 2)
      const z = p.z - clamp(p.z, box.z - box.d / 2, box.z + box.d / 2)
      const dist = x * x + z * z
      if (dist >= r * r || !dist) continue
      const push = r / Math.sqrt(dist) - 1
      p.x += x * push
      p.z += z * push
    }
    p.x = clamp(p.x, r, world.width - r)
    p.z = clamp(p.z, r, world.depth - r)
  }
}

// First obstruction along the camera boom, in metres.
export function boom(p: Point, dx: number, dz: number, rise: number, boxes: Box[]) {
  let limit = 5
  for (const box of boxes) {
    if (box.h < 1.2) continue
    const x = box.x - p.x,
      z = box.z - p.z,
      w = box.w / 2 + 0.14,
      d = box.d / 2 + 0.14
    const a = (x - w) / (dx || 1e-9),
      c = (x + w) / (dx || 1e-9)
    const e = (z - d) / (dz || 1e-9),
      f = (z + d) / (dz || 1e-9)
    const entry = Math.max(Math.min(a, c), Math.min(e, f), 0)
    if (entry <= Math.min(Math.max(a, c), Math.max(e, f), limit) && 1.2 + entry * rise <= box.h + 0.2)
      limit = entry
  }
  return Math.max(0.15, limit)
}
