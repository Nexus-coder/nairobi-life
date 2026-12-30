import * as T from 'three'
import { shirts, tones } from '../sim-port/profile'
import type { Snapshot } from '../sim-port'

const box = new T.BoxGeometry()
const oval = new T.SphereGeometry(0.5, 10, 7)
const taper = new T.CylinderGeometry(0.5, 0.39, 1, 10)
const curl = new T.DodecahedronGeometry(0.5)
const diamond = new T.OctahedronGeometry(0.5)
const disc = new T.CylinderGeometry(0.5, 0.5, 1, 16)

class Part extends T.Object3D {
  constructor(
    readonly geometry: T.BufferGeometry,
    readonly tint: T.Color,
  ) {
    super()
  }
}

// Keep the joint hierarchy on the CPU. Submit one instanced draw per shape across
// all visible characters, including the player. Reserve space for every outfit.
export function characterBatches(scene: T.Scene, roots: T.Group[]) {
  const capacity = new Map<T.BufferGeometry, number>()
  for (const root of roots)
    root.traverse((part) => {
      if (part instanceof Part) capacity.set(part.geometry, (capacity.get(part.geometry) ?? 0) + 1)
    })
  // Distant models share the simpler faceted geometry used by curls.
  capacity.set(curl, (capacity.get(curl) ?? 0) + (capacity.get(oval) ?? 0))
  let distant = false
  const material = new T.MeshLambertMaterial()
  const shadow = new T.MeshBasicMaterial({ transparent: true, opacity: 0.28, depthWrite: false })
  const batches = new Map<T.BufferGeometry, T.InstancedMesh>()
  for (const [geo, count] of capacity) {
    const mesh = new T.InstancedMesh(geo, geo === disc ? shadow : material, count)
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.setColorAt(0, new T.Color())
    mesh.instanceColor!.setUsage(T.DynamicDrawUsage)
    mesh.frustumCulled = false
    scene.add(mesh)
    batches.set(geo, mesh)
  }
  function submit(part: T.Object3D) {
    if (!(part instanceof Part)) return
    if (distant && Math.max(part.scale.x, part.scale.y, part.scale.z) < 0.125) return
    const mesh = batches.get(distant && part.geometry === oval ? curl : part.geometry)!
    mesh.setMatrixAt(mesh.count, part.matrixWorld)
    mesh.setColorAt(mesh.count++, part.tint)
  }
  const bounds = new T.Sphere(new T.Vector3(), 1.48)
  const frustum = new T.Frustum()
  const projection = new T.Matrix4()
  return (camera: T.Camera) => {
    camera.updateMatrixWorld()
    projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    frustum.setFromProjectionMatrix(projection, camera.coordinateSystem)
    for (const mesh of batches.values()) mesh.count = 0
    for (const root of roots) {
      if (!root.visible) continue
      bounds.center.copy(root.position)
      bounds.center.y += root.scale.y
      bounds.radius = 1.48 * root.scale.y
      if (!frustum.intersectsSphere(bounds)) continue
      distant =
        camera instanceof T.PerspectiveCamera &&
        bounds.center.distanceToSquared(camera.position) > 22 * 22
      root.updateMatrixWorld()
      root.traverseVisible(submit)
    }
    for (const mesh of batches.values()) {
      mesh.visible = mesh.count > 0
      mesh.instanceMatrix.needsUpdate = true
      mesh.instanceColor!.needsUpdate = true
    }
  }
}

function joint(parent: T.Group, x: number, y: number, z = 0) {
  const pivot = new T.Group()
  pivot.position.set(x, y, z)
  parent.add(pivot)
  return pivot
}

function part(
  parent: T.Group,
  shape: T.BufferGeometry,
  color: T.Color | string,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
) {
  const p = new Part(shape, typeof color === 'string' ? new T.Color(color) : color)
  p.position.set(x, y, z)
  p.scale.set(w, h, d)
  parent.add(p)
  return p
}

const outfits = [
  '#e86a2a',
  '#cb3e53',
  '#4983ab',
  '#19aa9f',
  '#934eaa',
  '#4274dc',
  '#f1b338',
  '#59a570',
]
const ink = '#201824',
  cream = '#fff1cc',
  navy = '#20334c',
  gold = '#ffb536'
const tau = Math.PI * 2

export function walker(id = -1, customer = false) {
  const player = id === -1
  const named = id >= 0 && id < 6
  const detailed = player || named || customer
  const skin = new T.Color(player ? tones[0] : tones[id % tones.length])
  const shirt = new T.Color(player ? shirts[0] : outfits[id % outfits.length])
  const hair = id === 2 ? '#a19a91' : '#261b28'
  const root = new T.Group()
  const hips = joint(root, 0, 0.8)
  const torso = joint(hips, 0, 0)
  const head = joint(torso, 0, 0.76, 0.015)
  const shade = part(root, disc, '#421f35', 0.04, 0.034, 0.04, 0.81, 0.008, 0.53)
  part(hips, oval, navy, 0, 0, 0, 0.44, 0.25, 0.31)
  part(torso, taper, shirt, 0, 0.255, 0, 0.53, 0.49, 0.325)
  part(torso, oval, shirt, 0, 0.463, 0, 0.565, 0.203, 0.325)
  part(torso, taper, skin, 0, 0.57, 0, 0.17, 0.21, 0.18)
  part(torso, oval, navy, 0, 0.536, 0.023, 0.256, 0.078, 0.236)
  if (detailed) {
    part(torso, taper, navy, 0, 0.016, 0, 0.474, 0.067, 0.332)
    part(torso, box, cream, 0.081, 0.334, 0.148, 0.048, 0.048, 0.013).rotation.z = 0.78
  }

  // Rounded cheeks, inset ears, eyebrows and a curved smile.
  part(head, oval, skin, 0, 0, 0, 0.439, 0.505, 0.435)
  part(head, oval, skin, 0, -0.07, 0.034, 0.398, 0.361, 0.381)
  part(head, oval, skin, 0, -0.049, 0.213, 0.074, 0.061, 0.06)
  part(head, oval, hair, 0, 0.084, -0.047, 0.458, 0.43, 0.424)
  const eyes = joint(head, 0, 0.001, 0.201)
  for (const s of [-1, 1]) {
    part(head, oval, skin, 0.207 * s, -0.025, -0.008, 0.093, 0.118, 0.074)
    part(eyes, oval, ink, 0.083 * s, 0, 0, 0.052, 0.072, 0.033)
    if (!detailed) continue
    part(eyes, oval, cream, 0.083 * s - 0.006, 0.012, 0.016, 0.015, 0.019, 0.008)
    part(head, oval, ink, 0.084 * s, 0.064, 0.192, 0.079, 0.023, 0.021).rotation.z = -s * 0.16
    part(head, oval, '#491d25', 0.024 * s, -0.116, 0.212, 0.062, 0.017, 0.018).rotation.z = s * 0.24
  }
  const curls = joint(head, 0, 0.165)
  const cap = joint(head, 0, 0.14)
  const bun = joint(head, 0, 0.23, -0.138)
  const style = [1, 2, 3, 0, 0, 1][id] ?? id % 3
  if (player || style === 0) {
    part(curls, oval, hair, 0, 0.041, -0.024, 0.484, 0.318, 0.46)
    if (detailed)
      for (let i = 0; i < 13; i++) {
        const a = (i * tau) / 13
        part(
          curls,
          curl,
          i % 3 ? hair : '#312333',
          Math.sin(a) * 0.185,
          0.022 + Math.sin(i * 5) * 0.025,
          Math.cos(a) * 0.174 - 0.01,
          0.174,
          0.19,
          0.17,
        )
      }
  }
  if (player || style === 1) {
    part(cap, oval, shirt, 0, 0.024, -0.014, 0.51, 0.311, 0.488)
    part(cap, oval, navy, 0, -0.026, 0.183, 0.46, 0.064, 0.364)
    part(cap, box, cream, 0, 0.064, 0.222, 0.063, 0.061, 0.017).rotation.z = 0.78
  }
  if (player || style === 2) {
    part(bun, taper, gold, 0, 0.003, 0, 0.25, 0.074, 0.23)
    part(bun, curl, hair, 0, 0.11, -0.022, 0.329, 0.287, 0.315)
    for (const s of [-1, 1]) part(bun, oval, gold, s * 0.216, -0.3, 0.15, 0.038, 0.049, 0.04)
  }
  curls.visible = player || style === 0
  cap.visible = style === 1
  bun.visible = style === 2
  if (id === 2) {
    part(head, oval, '#76615a', 0, -0.093, 0.216, 0.145, 0.043, 0.032)
    part(head, box, navy, 0, 0.007, 0.228, 0.084, 0.013, 0.016)
    for (const s of [-1, 1]) part(head, oval, '#354b59', 0.086 * s, 0, 0.22, 0.135, 0.103, 0.037)
  }
  if (id === 1 || id === 0) {
    part(torso, box, id ? cream : '#185661', 0, 0.182, 0.161, 0.318, 0.52, 0.032)
    part(torso, box, shirt, 0, 0.145, 0.18, 0.216, 0.123, 0.019)
  }
  const marker = named ? part(root, diamond, gold, 0, 2.19, 0, 0.17, 0.272, 0.17) : null
  const pack = joint(torso, 0, 0.293, -0.225)
  const can = joint(torso, 0, -0.021, 0.438)
  if (player) {
    const teal = '#17636a',
      trim = '#103c48'
    for (const s of [-1, 1]) {
      part(torso, taper, trim, 0.162 * s, 0.399, 0, 0.079, 0.334, 0.365).rotation.z = -s * 0.13
      part(torso, box, gold, 0.151 * s, 0.347, 0.162, 0.059, 0.027, 0.018)
      part(pack, oval, trim, 0.17 * s, -0.059, -0.022, 0.131, 0.291, 0.179)
      part(pack, box, '#d18b45', 0.128 * s, 0.069, -0.127, 0.039, 0.156, 0.023)
      part(pack, box, gold, 0.128 * s, 0.047, -0.141, 0.048, 0.043, 0.018)
    }
    part(pack, oval, trim, 0, 0.194, 0, 0.162, 0.173, 0.067)
    part(pack, taper, trim, 0, -0.02, 0, 0.443, 0.45, 0.267)
    part(pack, oval, teal, 0, 0.145, -0.04, 0.461, 0.236, 0.258)
    part(pack, box, teal, 0, -0.107, -0.118, 0.293, 0.149, 0.092)
    part(pack, box, '#65afa7', 0, -0.064, -0.168, 0.286, 0.017, 0.01)
    part(pack, box, gold, 0, 0.147, -0.17, 0.081, 0.081, 0.012).rotation.z = 0.785
    part(can, box, gold, 0, 0, 0, 0.47, 0.53, 0.29)
    for (const s of [-1, 1]) {
      part(can, box, '#dc8417', 0, 0, 0.149, 0.039, 0.471, 0.015).rotation.z = s * 0.68
      part(can, box, gold, s * 0.102, 0.313, 0, 0.052, 0.104, 0.07)
    }
    part(can, box, gold, 0, 0.361, 0, 0.251, 0.052, 0.074)
    part(can, taper, '#e74838', 0.183, 0.293, 0, 0.091, 0.073, 0.091)
  }
  can.visible = false

  const limbs = [-1, 1].map((s) => {
    const thigh = joint(hips, s * 0.111, 0)
    const knee = joint(thigh, 0, -0.365)
    const foot = joint(knee, 0, -0.365)
    part(thigh, taper, navy, 0, -0.171, 0, 0.212, 0.396, 0.234)
    part(knee, oval, navy, 0, 0, 0, 0.17, 0.164, 0.191)
    part(knee, taper, '#29415c', 0, -0.175, 0, 0.178, 0.36, 0.19)
    part(foot, oval, cream, 0, -0.03, 0.051, 0.202, 0.161, 0.349)
    part(foot, oval, '#a15834', 0, -0.084, 0.051, 0.214, 0.066, 0.362)
    if (detailed) {
      part(knee, taper, '#48627a', 0, -0.303, 0, 0.161, 0.058, 0.174)
      part(foot, oval, shirt, 0, 0.012, 0.075, 0.125, 0.084, 0.161)
      part(foot, box, cream, 0, 0.047, 0.086, 0.109, 0.015, 0.024)
    }
    const shoulder = joint(torso, 0.271 * s, 0.458)
    const elbow = joint(shoulder, 0, -0.299)
    part(shoulder, taper, skin, 0, -0.182, 0, 0.144, 0.251, 0.157)
    part(shoulder, oval, shirt, 0, -0.041, 0, 0.2, 0.288, 0.228)
    part(shoulder, taper, shirt, 0, -0.111, 0, 0.196, 0.136, 0.228)
    if (detailed) part(shoulder, taper, cream, 0, -0.159, 0, 0.174, 0.023, 0.194)
    part(elbow, oval, skin, 0, 0, 0, 0.126, 0.137, 0.133)
    part(elbow, taper, skin, 0, -0.119, 0, 0.135, 0.236, 0.145)
    part(elbow, oval, skin, 0, -0.282, 0.014, 0.133, 0.176, 0.148)
    if (detailed && s === 1) part(elbow, taper, navy, 0, -0.213, 0, 0.124, 0.043, 0.129)
    return { s, thigh, knee, foot, shoulder, elbow }
  })

  let cycle = (id * 0.37 + 1) % 1,
    motion = 0,
    run = 0,
    sit = 0
  return {
    root,
    pack,
    shirt,
    dress(s: Snapshot) {
      const a = s.profile
      const coat = a.coat && !s.inside && s.weather === 'rain'
      skin.set(tones[a.skin])
      shirt.set(coat ? '#ffe446' : shirts[a.shirt])
      curls.visible = a.hair === 0 && !coat
      cap.visible = a.hair === 1 || coat
      bun.visible = a.hair === 2 && !coat
      root.scale.set([1, 0.92, 1.14][a.body], [1, 1.07, 0.95][a.body], 1)
      can.visible = !!a.water
    },
    pose(time: number, dt: number, travel = 0, jogging = false, seated = false) {
      const blend = 1 - Math.exp(-dt * 16)
      motion += ((travel > 0.0001 ? 1 : 0) - motion) * blend
      run += ((jogging ? 1 : 0) - run) * blend
      sit += ((seated ? 1 : 0) - sit) * (1 - Math.exp(-dt * 10))
      const gait = motion * (1 - sit)
      const stride = (player ? 1.43 : 1.14) + 0.78 * run
      cycle = (cycle + travel / stride) % 1
      const swing = Math.cos(cycle * tau) * gait
      const breath = Math.sin(time * 2.6 + id)
      const height =
        0.842 -
        sit * 0.346 +
        gait * (-0.04 + 0.021 * run - (0.058 + run * 0.03) * Math.cos(cycle * tau * 2))
      hips.position.set(-0.027 * gait * Math.sin(cycle * tau), height, 0)
      torso.rotation.set(
        0.026 + gait * (0.05 + run * 0.12) - sit * 0.1,
        swing * 0.124,
        breath * 0.014 + swing * 0.033,
      )
      torso.scale.y = 1 + breath * 0.012
      head.rotation.set(
        -torso.rotation.x * 0.75 + breath * 0.028,
        Math.sin(time * 0.91 + id) * 0.146 - swing * 0.1,
        -torso.rotation.z,
      )
      const blink = (time + id * 1.71 + 4) % 4
      eyes.scale.y = Math.max(0.06, Math.min(1, Math.abs(blink - 2) * 14))
      pack.rotation.x = gait * 0.065 * Math.sin(cycle * tau * 2)
      shade.position.y = root.position.y > 0 ? 0.01 : 0.034
      if (marker) {
        marker.position.y = 2.22 + 0.043 * Math.sin(time * 3 + id)
        marker.rotation.y = time * 1.8
      }
      for (const { s, thigh, knee, foot, shoulder, elbow } of limbs) {
        // Plant the sole through stance, then lift and recover. Solve the two
        // equal-length leg segments backwards from the ankle in the sagittal plane.
        const t = (cycle + (s === 1 ? 0 : 0.5)) % 1
        const stance = 0.5 - run * 0.16
        const recovery = Math.max(0, (t - stance) / (1 - stance))
        const lift = Math.sin(recovery * Math.PI) * gait
        const z =
          stride *
          gait *
          (t <= stance ? stance / 2 - t : (-stance / 2) * Math.cos(recovery * Math.PI))
        const down = height - 0.117 - lift * (0.155 + 0.212 * run)
        const bend = Math.acos(Math.min(1, Math.hypot(z, down) / 0.73))
        thigh.rotation.x = (-Math.atan2(z, down) - bend) * (1 - sit) - sit * 1.53
        knee.rotation.x = 2 * bend * (1 - sit) + sit * 1.53
        foot.rotation.x = -thigh.rotation.x - knee.rotation.x + lift * (0.23 + 0.55 * run)
        shoulder.rotation.z = s * (can.visible ? 0.028 : 0.102 + 0.025 * gait)
        shoulder.rotation.x = customer
          ? -0.31
          : can.visible
            ? -0.51
            : 0.15 + s * swing * (0.51 + 0.23 * run) + run * gait * 0.34 - sit * 0.55
        elbow.rotation.x = customer
          ? -1.07 + 0.08 * breath
          : can.visible
            ? -1.05
            : -0.31 - run * gait * 0.86 - sit * 0.69 - breath * 0.041
      }
    },
  }
}
