import * as T from 'three'
import { createRenderer, frameStats } from './renderer'
import { traffic } from './transit'
import type { Snapshot } from '../sim-port'
import { isDoor, isMeeting, type Door, doors } from '../sim-port/places'
import { neighbours } from './people'
import { counterView } from './counter'
import { walker, characterBatches } from './character'
import type { Job } from '../sim-port/delivery'
import { district } from './district'
import { bedsitter } from './room'
import { places, type Place } from '../sim-port/places'
import { boom, clamp, type Point } from '../input/move'

export async function sceneView(canvas: HTMLCanvasElement) {
  const renderer = await createRenderer(canvas)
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
  const people = neighbours()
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
  const receiver = walker(7)
  const characters = characterBatches(scene, [avatar.root, receiver.root, ...people.roots])
  // Parcels follow the backpack, including its movement during a stride.
  scene.add(avatar.root)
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
  let time = 0,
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
    canvas: renderer.domElement as HTMLCanvasElement,
    preview(s: Snapshot, time: number) {
      outside.visible = true
      room.group.visible = highlight.visible = hoop.visible = receiver.root.visible = false
      avatar.root.visible = true
      avatar.root.position.set(26, 0, 23)
      avatar.root.rotation.y = -1.24 + Math.sin(time * 0.00065) * 0.3
      avatar.dress(s)
      avatar.pose(time / 1000, 0.05)
      people.update(s, 0, time / 1000)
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
      characters(camera)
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
        return { projected, ...frameStats(renderer) }
      }
      avatar.dress(snap)
      time += dt
      const travel = Math.hypot(p.x - avatar.root.position.x, p.z - avatar.root.position.z)
      avatar.root.position.set(p.x, 0, p.z)
      avatar.root.rotation.y = facing
      avatar.pose(time, dt, walking && travel < 1 ? travel : 0, jog, seated)
      receiver.root.visible = !inside && !!knocked
      if (knocked) {
        const g = doors[knocked]
        receiver.root.position.set(g.x + 0.55, 0, g.z + g.side * 0.4)
        receiver.root.rotation.y = g.side === 1 ? 0 : Math.PI
        receiver.pose(time, dt)
      }
      let carried = 0
      parcels.forEach((box, i) => {
        const parcel = job?.stops[i]
        box.visible = !parcel?.delivered
        if (parcel?.picked && !parcel.delivered) {
          if (box.parent !== avatar.pack) avatar.pack.add(box)
          box.position.set(0, -0.21 + 0.31 * carried++, -0.327)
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
      if (!inside) people.update(snap, dt, time)
      else {
        for (const root of people.roots) root.visible = false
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
      characters(camera)
      renderer.render(scene, camera)
      if (target) projected.set(target.x, 2.25, target.z).project(camera)
      return { projected, ...frameStats(renderer) }
    },
  }
}
