import * as T from 'three'
import { traffic } from './transit'
import type { Snapshot } from '../sim-port'
import { isDoor, isMeeting, type Door, doors } from '../sim-port/places'
import { neighbours } from './people'
import { counterView } from './counter'
import { shirts, tones } from '../sim-port/profile'
import type { Job } from '../sim-port/delivery'
import { district } from './district'
import { bedsitter } from './room'
import { places, type Place } from '../sim-port/places'
import { boom, clamp, type Point } from '../input/move'

function walker() {
  const root = new T.Group(),
    body = new T.Group()
  root.add(body)
  const skin = '#88442a',
    hair = '#221927',
    shirt = '#ffad18',
    jeans = '#233251',
    white = '#fff5cf'
  const cube = new T.BoxGeometry(),
    ball = new T.DodecahedronGeometry(0.5),
    cyl = new T.CylinderGeometry(0.5, 0.5, 1, 10)
  function part(
    group: T.Group,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: string,
    geo: T.BufferGeometry = cube,
  ) {
    const node = new T.Mesh(geo, new T.MeshLambertMaterial({ color, flatShading: true }))
    node.position.set(x, y, z)
    node.scale.set(w, h, d)
    group.add(node)
    return node
  }
  part(body, 0, 1.03, 0, 0.49, 0.59, 0.31, shirt)
  part(body, 0, 0.78, 0, 0.46, 0.18, 0.3, jeans)
  part(body, 0, 1.37, 0, 0.19, 0.23, 0.2, skin, cyl)
  part(body, 0, 1.58, 0.012, 0.41, 0.45, 0.4, skin, cyl)
  part(body, 0, 1.77, -0.017, 0.465, 0.26, 0.46, hair, ball)
  part(body, 0, 1.65, -0.1, 0.41, 0.25, 0.22, hair, cyl)
  for (let i = 0; i < 10; i++)
    part(
      body,
      Math.sin(i * 0.628) * 0.174,
      1.78,
      Math.cos(i * 0.628) * 0.15,
      0.18,
      0.19,
      0.18,
      hair,
      ball,
    )
  // Canvas rucksack, straps and front pocket.
  part(body, 0, 1.08, -0.225, 0.43, 0.5, 0.215, '#16434a')
  part(body, 0, 1.22, -0.25, 0.43, 0.16, 0.21, '#267278')
  part(body, 0, 0.986, -0.345, 0.34, 0.18, 0.07, '#286369')
  part(body, 0, 1.21, -0.36, 0.115, 0.089, 0.012, '#f8b54f')
  const limbs: T.Group[] = []
  for (const s of [-1, 1]) {
    part(body, s * 0.212, 1.56, 0, 0.067, 0.108, 0.071, skin, ball)
    part(body, s * 0.086, 1.61, 0.204, 0.038, 0.046, 0.026, hair)
    part(body, s * 0.166, 1.236, 0, 0.069, 0.21, 0.36, '#173747')
    const leg = new T.Group(),
      arm = new T.Group()
    leg.position.set(0.125 * s, 0.78, 0)
    arm.position.set(0.31 * s, 1.24, 0)
    body.add(leg, arm)
    limbs.push(leg, arm)
    part(leg, 0, -0.34, 0, 0.198, 0.67, 0.226, jeans)
    part(leg, 0, -0.682, 0.047, 0.21, 0.136, 0.331, white)
    part(leg, 0, -0.742, 0.047, 0.216, 0.042, 0.336, '#ad633b')
    part(arm, 0, -0.32, 0, 0.14, 0.52, 0.165, skin, cyl)
    part(arm, 0, -0.071, 0, 0.19, 0.277, 0.248, shirt)
    part(arm, 0, -0.57, 0.02, 0.148, 0.186, 0.178, skin, ball)
    arm.rotation.z = s * 0.1
  }
  const shade = part(root, 0, 0.15, 0, 0.91, 0.015, 0.64, '#402837', cyl)
  const curl = body.children.slice(6, 16)
  const cap = part(body, 0, 1.79, 0.084, 0.5, 0.122, 0.62, shirt, cyl)
  part(body, 0, 1.49, 0.21, 0.093, 0.017, 0.014, '#441d20')
  const bun = part(body, 0, 1.91, -0.15, 0.36, 0.35, 0.37, hair, ball)
  const can = new T.Group()
  body.add(can)
  part(can, 0, 0.79, 0.51, 0.5, 0.61, 0.32, '#ffb928')
  part(can, 0, 1.12, 0.51, 0.27, 0.12, 0.1, '#dc8b17')
  part(can, 0.19, 1.12, 0.51, 0.1, 0.11, 0.1, '#e74838', cyl)
  cap.visible = bun.visible = can.visible = false
  const skinParts: T.MeshLambertMaterial[] = [],
    clothes: T.MeshLambertMaterial[] = []
  const brown = new T.Color(skin),
    original = new T.Color(shirt)
  body.traverse((child) => {
    if (child instanceof T.Mesh) {
      if (child.material.color.equals(brown)) skinParts.push(child.material)
      if (child.material.color.equals(original)) clothes.push(child.material)
    }
  })
  Object.assign(shade.material, { transparent: true, opacity: 0.37, depthWrite: false })
  return {
    root,
    dress(s: Snapshot) {
      const a = s.profile
      const raincoat = a.coat && !s.inside && s.weather === 'rain'
      for (const m of skinParts) m.color.set(tones[a.skin])
      for (const m of clothes) m.color.set(raincoat ? '#ffe446' : shirts[a.shirt])
      for (const c of curl) c.visible = a.hair === 0 && !raincoat
      cap.visible = a.hair === 1 || raincoat
      bun.visible = a.hair === 2 && !raincoat
      body.scale.set([1, 0.92, 1.14][a.body], [1, 1.07, 0.95][a.body], 1)
      can.visible = !!a.water
    },
    pose: (phase: number, walking: boolean, jog: boolean, seated: boolean) => {
      body.position.y = walking ? 0.068 * Math.abs(Math.sin(phase)) : 0.008 * Math.sin(phase)
      body.rotation.x = walking && jog ? 0.11 : 0
      limbs.forEach(
        (limb, i) =>
          (limb.rotation.x = walking
            ? Math.sin(phase) * (jog ? 0.79 : 0.5) * ([1, 2].includes(i) ? 1 : -1)
            : 0),
      )
      if (seated) {
        body.position.y = -0.23
        limbs[0].rotation.x = limbs[2].rotation.x = -1.24
        limbs[1].rotation.x = limbs[3].rotation.x = -0.84
      }
      if (can.visible) limbs[1].rotation.x = limbs[3].rotation.x = -1.05
    },
  }
}

export function sceneView(canvas: HTMLCanvasElement) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true })
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(56, 1, 0.04, 240)
  scene.fog = new T.FogExp2('#ffeed7', 0.011)
  const sky = new T.HemisphereLight('#fff6e4', '#ffddbe', 1.81)
  scene.add(sky)
  const sun = new T.DirectionalLight('#fff6dd', 2.1)
  sun.position.set(-40, 70, -30)
  scene.add(sun)
  const outside = new T.Scene(),
    room = bedsitter()
  const vehicles = traffic(outside)
  let counter: ReturnType<typeof counterView> | undefined
  const people = neighbours(outside)
  const overcast = new T.Color('#8196a8')
  const nightSky = new T.Color('#233558'),
    dusk = new T.Color('#fd9961'),
    twilight = new T.Color()
  const nightFog = new T.FogExp2('#414672', 0.016)
  const ray = new T.Raycaster(),
    ground = new T.Plane(new T.Vector3(0, 1, 0), 0)
  const dryFog = scene.fog
  const rainFog = new T.FogExp2('#9aadb9', 0.025)
  const lamps = new T.Group()
  outside.add(lamps)
  const boxes = district(outside, lamps),
    avatar = walker()
  scene.add(outside, room.group)
  const backdrop = new T.Color('#19333b')
  const highlight = new T.LineSegments(
    new T.EdgesGeometry(new T.BoxGeometry()),
    new T.LineBasicMaterial({ color: '#ffe547', depthTest: false }),
  )
  highlight.renderOrder = 10
  scene.add(highlight)
  scene.add(avatar.root)
  const receiver = walker()
  outside.add(receiver.root)
  const parcels = Array.from({ length: 3 }, (_, i) => {
    const box = new T.Group()
    const wrap = new T.Mesh(
      new T.BoxGeometry(0.46, 0.29, 0.35),
      new T.MeshLambertMaterial({ color: '#d99b59' }),
    )
    const band = new T.Mesh(
      new T.BoxGeometry(0.105, 0.299, 0.36),
      new T.MeshLambertMaterial({ color: i === 0 ? '#d12c25' : '#fff0c1' }),
    )
    box.add(wrap, band)
    return box
  })
  const hoop = new T.Mesh(
    new T.TorusGeometry(1.63, 0.06, 6, 42),
    new T.MeshBasicMaterial({ color: '#ffeb58' }),
  )
  hoop.rotation.x = Math.PI / 2
  scene.add(hoop)
  const projected = new T.Vector3()
  let phase = 0,
    distance = 5,
    ratio = Math.min(devicePixelRatio, 1.25)
  function resize() {
    renderer.setPixelRatio(ratio)
    renderer.setSize(innerWidth, innerHeight, false)
    camera.aspect = innerWidth / innerHeight
    camera.fov = innerWidth < innerHeight ? 72 : 56
    camera.updateProjectionMatrix()
  }
  resize()
  window.addEventListener('resize', resize)
  return {
    preview(s: Snapshot, time: number) {
      outside.visible = true
      room.group.visible = highlight.visible = hoop.visible = receiver.root.visible = false
      avatar.root.visible = true
      avatar.root.position.set(26, 0, 23)
      avatar.root.rotation.y = -1.24 + Math.sin(time * 0.00065) * 0.3
      avatar.dress(s)
      avatar.pose(time * 0.003, false, false, false)
      people(s, 0)
      vehicles(s.transit, null, false, { x: 26, z: 23 }, 0)
      camera.position.set(23.4, 1.42, 23)
      camera.lookAt(26, 1, 23)
      const portrait = innerWidth < innerHeight
      camera.setViewOffset(
        innerWidth,
        innerHeight,
        portrait ? 0 : -innerWidth * 0.22,
        portrait ? innerHeight * 0.28 : 0,
        innerWidth,
        innerHeight,
      )
      scene.background = null
      scene.fog = dryFog
      lamps.visible = false
      sky.color.set('#fff6e4')
      sun.intensity = 2.1
      renderer.render(scene, camera)
      camera.clearViewOffset()
    },
    boxes,
    roomBoxes: room.boxes,
    groundPoint(x: number, y: number) {
      ray.setFromCamera(new T.Vector2((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2), camera)
      return ray.ray.intersectPlane(ground, new T.Vector3())
    },
    reduce() {
      if (ratio > 0.68) {
        ratio = Math.max(0.68, ratio * 0.82)
        resize()
      }
    },
    draw(
      p: Point,
      yaw: number,
      rise: number,
      facing: number,
      walking: boolean,
      jog: boolean,
      dt: number,
      inside: boolean,
      active: Place | null,
      seated: boolean,
      job: Job | null,
      knocked: Door | null,
      snap: Snapshot,
      windowSeat: boolean,
      target?: Point,
    ) {
      if (snap.shop) {
        counter ??= counterView()
        counter(renderer, snap.shop, dt)
        const { calls, triangles } = renderer.info.render
        return { projected, calls, triangles }
      }
      avatar.dress(snap)
      phase += dt * (walking ? (jog ? 13 : 9) : 2)
      avatar.root.position.set(p.x, 0, p.z)
      avatar.root.rotation.y = facing
      avatar.pose(phase, walking, jog, seated)
      receiver.root.visible = !!knocked
      if (knocked) {
        const g = doors[knocked]
        receiver.root.position.set(g.x + 0.55, 0, g.z + g.side * 0.4)
        receiver.root.rotation.y = g.side === 1 ? 0 : Math.PI
        receiver.pose(phase, false, false, false)
      }
      let carried = 0
      parcels.forEach((box, i) => {
        const parcel = job?.stops[i]
        box.visible = !parcel?.delivered
        if (parcel?.picked && !parcel.delivered) {
          if (box.parent !== avatar.root) avatar.root.add(box)
          box.position.set(0, 0.84 + 0.31 * carried++, -0.54)
          box.rotation.z = parcel.damaged ? 0.18 : 0
        } else {
          if (box.parent !== outside) outside.add(box)
          box.position.set(79.4 + i * 0.52, 1.075, 66.51)
          box.rotation.z = 0
        }
      })
      if (seated && !inside && active === 'kibanda') {
        avatar.root.position.set(65, 0, 30)
        avatar.root.rotation.y = Math.PI
      }
      const x = Math.sin(yaw),
        z = Math.cos(yaw)
      distance = Math.min(boom(p, -x, -z, rise, boxes), distance + dt * 7)
      avatar.root.visible = distance > 0.74
      camera.position.set(p.x - distance * x, 1.2 + distance * rise, p.z - distance * z)
      camera.lookAt(p.x, 1.2 + distance * 0.17, p.z)
      outside.visible = !inside
      room.group.visible = inside
      if (!inside) people(snap, dt)
      else {
        room.calendar(snap.rent.dueDay, snap.rent.amount)
        room.mattress.visible = snap.profile.mattress
      }
      const wet = !inside && snap.weather === 'rain'
      const night = inside ? 0 : clamp(Math.abs(snap.minute - 720) / 90 - 3.5, 0, 1)
      lamps.visible = night > 0.28 || wet
      scene.background = inside
        ? backdrop
        : wet
          ? overcast
          : night
            ? twilight.copy(dusk).lerp(nightSky, night)
            : null
      scene.fog = wet ? rainFog : night ? nightFog : dryFog
      nightFog.color.copy(twilight)
      sky.color.set(wet ? '#c2ddff' : '#fff6e4').lerp(nightSky, night * 0.78)
      sun.intensity = wet ? 0.59 : 2.1 - night * 1.6
      sun.color.set('#fff6dd').lerp(dusk, Math.sin(night * Math.PI) * 0.8)
      const bus = vehicles(snap.transit, snap.riding, wet, p, dt)
      if (bus && snap.riding) {
        avatar.root.visible = false
        const dir = snap.riding === 'stageA' ? 1 : -1
        if (windowSeat) {
          camera.position.set(bus.x + dir * 0.4, 1.76, bus.z - dir * 1.14)
          camera.lookAt(bus.x + dir * 6, 1.55, bus.z - dir * 8)
        } else {
          camera.position.set(bus.x - dir * 6.6, 4.35, bus.z + dir * 3.9)
          camera.lookAt(bus.x + dir * 1.6, 1.45, bus.z)
        }
      }
      if (inside) {
        avatar.root.visible = true
        camera.position.set(25, 7.1, 22.9 + Math.max(0, 1 - camera.aspect) * 4)
        camera.lookAt(25, 0.65, 17)
      }
      highlight.visible = !!active && !seated
      if (active) {
        const g = places[active]
        const [w, h, d] = isMeeting(active)
          ? [0.92, 1.98, 0.65]
          : isDoor(active)
            ? [1.54, 2.26, 0.3]
            : {
                market: [3, 1, 0.6],
                drum: [1.1, 1.4, 1.1],
                dispatch: [2.15, 1.26, 0.75],
                stageA: [0.35, 3, 0.35],
                stageB: [0.35, 3, 0.35],
                home: [1.55, 2.24, 0.15],
                exit: [1.8, 0.12, 0.7],
                calendar: [1.23, 1.52, 0.04],
                mat: [1.62, 0.21, 2.55],
                kibanda: [2.76, 0.51, 0.56],
              }[active]
        highlight.position.set(
          g.x,
          active === 'calendar' ? 1.85 : h / 2,
          active === 'exit' ? 19.65 : active === 'calendar' ? 14.09 : g.z,
        )
        highlight.scale.set(w, h, d)
      }
      hoop.visible = !!target
      if (target) hoop.position.set(target.x, 0.168, target.z)
      renderer.render(scene, camera)
      if (target) projected.set(target.x, 2.25, target.z).project(camera)
      const { calls, triangles } = renderer.info.render
      return { projected, calls, triangles }
    },
  }
}
