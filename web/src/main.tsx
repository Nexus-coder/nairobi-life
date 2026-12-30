import { createRoot } from 'react-dom/client'
import world from '../../content/district.json'
import balance from '../../content/balance.json'
import wasmUrl from '../district.wasm?url'
import { createPort } from './sim-port'
import { isStage, otherStage, wetPath } from './sim-port/transit'
import { places, promptAt, type Place, isDoor, type Door, doors } from './sim-port/places'
import { destination, dispatchVerb, waypoint, type Pin, type Receipt } from './sim-port/delivery'
import { controls } from './input/controls'
import { clamp, move } from './input/move'
import { sceneView } from './render/scene'
import { Hud, type Panel } from './ui/Hud'
import './ui/style.css'

const hud = document.getElementById('hud')!
async function start() {
  const response = await fetch(wasmUrl)
  if (!response.ok) throw Error('Missing district module')
  const bytes = await response.arrayBuffer()
  const sim = createPort(bytes)
  const canvas = document.querySelector<HTMLCanvasElement>('#game')!
  const view = sceneView(canvas)
  const root = createRoot(hud)
  const debug = new URLSearchParams(location.search).has('stats')
  const player = { ...world.spawn }
  let panel: Panel = null
  let windowSeat = false
  let active: Place | null = null,
    pin: Pin = null
  let knocked: Door | null = null,
    receipt: Receipt | null = null
  let message = '',
    until = 0,
    eating = 0,
    nextSave = 0
  const key = 'nairobi-life:district'
  let pending: Uint8Array | null = null
  function backup() {
    const url = URL.createObjectURL(
      new Blob([JSON.stringify([...sim.serialize()])], { type: 'application/json' }),
    )
    const link = document.createElement('a')
    link.href = url
    link.download = 'stima-day-' + sim.snapshot().day + '.json'
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 2000)
  }
  function decode(text: string) {
    const values = JSON.parse(text)
    if (!Array.isArray(values) || values.some((v) => !Number.isInteger(v) || v < 0 || v > 255))
      throw Error('Invalid save')
    const data = new Uint8Array(values)
    const probe = createPort(bytes)
    probe.init(1, data)
    const { player: p, inside, riding } = probe.snapshot()
    if (riding) return data // The port validates the precise road position against the timetable.
    const x = p.xCm / 100,
      z = p.zCm / 100
    const boxes = inside ? view.roomBoxes : view.boxes
    if (
      boxes.some(
        (box) =>
          Math.hypot(
            Math.max(0, Math.abs(x - box.x) - box.w / 2),
            Math.max(0, Math.abs(z - box.z) - box.d / 2),
          ) <
          balance.radius - 0.01,
      )
    )
      throw Error('Invalid saved position')
    return data
  }
  async function loadFile(file: File) {
    try {
      if (file.size > 4096) throw Error('Invalid file size')
      pending = decode(await file.text())
      if (panel === 'pause') open('import')
    } catch {
      pending = null
      notice('Invalid or incompatible save. Progress unchanged.')
      update()
    }
  }
  function replace() {
    if (!pending || panel !== 'import') return
    sim.init(1, pending)
    if (sim.snapshot().paused) {
      sim.push({ t: 'pause', on: false })
      sim.step()
    }
    pending = null
    blocked = false
    pin = null
    eating = 0
    sync()
    save()
    notice('Backup restored')
    open(null)
  }
  let saveError = '',
    blocked = false
  function notice(text: string) {
    message = text
    until = performance.now() + 3500
  }
  function save() {
    if (blocked) return
    try {
      localStorage.setItem(key, JSON.stringify(Array.from(sim.serialize())))
      saveError = ''
    } catch {
      saveError = 'Storage unavailable · progress is temporary'
    }
  }
  function sync() {
    knocked = null
    const s = sim.snapshot()
    player.x = s.player.xCm / 100
    player.z = s.player.zCm / 100
    facing = input.yaw = s.inside ? Math.PI : Math.atan2(1, 0.115)
    active = null
    acc = 0
  }
  function restore() {
    sim.init(1)
    try {
      const saved = localStorage.getItem(key)
      if (saved) {
        sim.init(1, decode(saved))
        if (sim.snapshot().paused) {
          sim.push({ t: 'pause', on: false })
          sim.step()
        }
        notice('Welcome back · progress restored')
      }
    } catch {
      blocked = true
      saveError = 'Cannot load save · restart to replace it'
    }
    sync()
    open(null)
  }
  let last = 0,
    acc = 0,
    refresh = 0,
    stats = '',
    facing = 0
  let frames: number[] = [],
    cpu: number[] = [],
    steps: number[] = [],
    elapsed = 0
  const input = controls(canvas, (next) => open(panel ? null : next))
  function transit(verb: 'wait' | 'board' | 'skip') {
    const before = sim.snapshot()
    const stage = before.riding ?? active
    if (!isStage(stage)) return
    if (!before.riding)
      sim.push({
        t: 'playerPos',
        xCm: Math.round(player.x * 100),
        zCm: Math.round(player.z * 100),
        gait: 'idle',
      })
    sim.push({ t: 'interact', target: stage, verb })
    sim.step()
    const event = sim.drainEvents().find((e) => e.type === 'interaction')
    if (event?.error) {
      notice(event.error)
      open(null)
      return
    }
    const after = sim.snapshot()
    save()
    if (verb === 'wait' && !after.rest) {
      open('stage')
      return
    }
    sync()
    windowSeat = false
    pin = null
    if (verb === 'board') notice('Paid Dee · KSh ' + (before.money - after.money))
    if (verb === 'skip') notice('Arrived at ' + places[otherStage(stage)].name)
    open(null)
  }
  function interact(arg?: number) {
    if (!active || sim.snapshot().rest || performance.now() < eating) return
    const id = active
    if (isStage(id)) {
      open('stage')
      return
    }
    const job = sim.snapshot().job
    if (id === 'dispatch' && !job && arg === undefined) {
      open('offer')
      return
    }
    if (id === 'dispatch' && job?.lifted === 3 && job.remaining.length) {
      pin = null
      notice('Finish the remaining deliveries first')
      return
    }
    if (isDoor(id)) {
      if (knocked !== id) {
        knocked = id
        notice(doors[id].name + ' answered · check your label')
        update()
        return
      }
      const selected = job?.remaining.find((d) => d.id === pin) ?? job?.remaining[0]
      if (!selected) return
      arg = selected.slot
    }
    if (arg === undefined && (id === 'mat' || id === 'kibanda' || id === 'calendar')) {
      open(id)
      return
    }
    const g = places[id]
    sim.push({
      t: 'playerPos',
      xCm: Math.round(player.x * 100),
      zCm: Math.round(player.z * 100),
      gait: 'idle',
    })
    sim.push({ t: 'interact', target: id, verb: id === 'dispatch' ? dispatchVerb(job) : g.verb, arg })
    sim.step()
    for (const ev of sim.drainEvents()) {
      if (ev.type !== 'interaction') continue
      if (ev.error) notice(ev.error)
      else if (ev.receipt) {
        receipt = ev.receipt
        pin = null
        active = null
        message = ''
        open('pay')
        return
      } else if (id === 'dispatch') {
        const run = sim.snapshot().job!
        pin = null
        notice(
          run.lifted === 0
            ? 'Lift all three parcels here'
            : run.lifted === 3
              ? 'Walk with the fragile parcel · Q to switch'
              : 'Picked up ' + run.lifted + ' of 3',
        )
      } else if (isDoor(id)) {
        knocked = null
        pin = null
        active = null
        notice('Delivered to ' + doors[id].name)
      } else if (id === 'home' || id === 'exit') {
        sync()
        if (pin === 'home') pin = null
        notice(id === 'home' ? 'Mat on the left · calendar on the back wall' : 'Back on the street')
      } else if (id === 'mat') {
        notice('Awake · energy ' + sim.snapshot().energy + '%')
      } else if (id === 'kibanda') {
        const meal = balance.meals[arg!]
        notice(meal.name + ' · −KSh ' + meal.price)
        eating = performance.now() + 1900
        pin = null
      }
    }
    save()
    open(null)
  }
  window.addEventListener('keydown', (e) => {
    if (!panel && !e.repeat && e.code === 'KeyE') interact()
    if (!panel && !e.repeat && e.code === 'KeyQ') {
      const job = sim.snapshot().job
      if (job?.lifted === 3 && job.remaining.length) {
        const current = job.remaining.findIndex(
          (d) => d.id === destination(job, isDoor(pin ?? '') ? (pin as Door) : null),
        )
        pin = job.remaining[(current + 1) % job.remaining.length].id
        update()
      }
    }
  })
  function update() {
    const snap = sim.snapshot()
    root.render(
      <Hud
        snap={snap}
        transit={transit}
        windowSeat={windowSeat}
        changeView={() => {
          windowSeat = !windowSeat
          update()
        }}
        receipt={receipt}
        knocked={knocked}
        boxes={view.boxes}
        p={{ ...player }}
        yaw={input.yaw}
        panel={panel}
        open={open}
        restart={restart}
        stats={stats}
        backup={backup}
        loadFile={loadFile}
        replace={replace}
        active={active}
        interact={interact}
        pin={pin ?? destination(snap.job, null)}
        guide={(id) => {
          pin = id
          if (snap.inside && id) notice('Leave through the arrow to follow the marker')
          open(null)
        }}
        message={saveError || (performance.now() < until ? message : '')}
      />,
    )
  }
  function open(next: Panel) {
    if (next) save()
    panel = next
    input.reset()
    last = 0
    update()
  }
  function restart() {
    blocked = false
    pin = null
    message = ''
    eating = 0
    sim.init(1)
    sync()
    save()
    input.rise = 0.4
    acc = 0
    open(null)
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && !panel) open('pause')
  })
  window.addEventListener('pagehide', save)
  function frame(now: number) {
    requestAnimationFrame(frame)
    if (panel || document.hidden) return
    const begin = performance.now()
    const delta = last ? now - last : 0,
      dt = Math.min(0.1, delta / 1000)
    last = now
    const before = sim.snapshot()
    if (before.inside) input.yaw = Math.PI
    const { side, forward, jog: requested } = input.axes()
    const jog = requested && before.canJog
    const seated = now < eating || before.rest > 0
    const walking = !!(side || forward) && !seated && !before.riding
    if (walking) {
      const vx = Math.sin(input.yaw) * forward - Math.cos(input.yaw) * side
      const vz = Math.cos(input.yaw) * forward + Math.sin(input.yaw) * side
      const stride =
        dt *
        (jog ? balance.jog : balance.walk) *
        (before.weather === 'rain' && wetPath(player.x, player.z) ? balance.wetPathSpeed : 1)
      move(player, vx * stride, vz * stride, before.inside ? view.roomBoxes : view.boxes)
      const angle = Math.atan2(vx, vz) - facing
      facing += Math.atan2(Math.sin(angle), Math.cos(angle)) * Math.min(1, dt * 15)
      if (!input.drag) input.rise += (0.4 - input.rise) * dt * 2
    }
    acc += Math.min(250, delta)
    while (acc >= balance.stepMs) {
      acc -= balance.stepMs
      const startStep = performance.now()
      if (!before.riding)
        sim.push({
          t: 'playerPos',
          xCm: Math.round(player.x * 100),
          zCm: Math.round(player.z * 100),
          gait: walking ? (jog ? 'jog' : 'walk') : 'idle',
        })
      sim.step()
      if (before.riding && !sim.snapshot().riding) {
        sync()
        save()
        notice('Arrived at ' + places[otherStage(before.riding)].name)
        refresh = 0
        break
      }
      if (debug) steps.push(performance.now() - startStep)
      for (const event of sim.drainEvents()) {
        refresh = 0
        if (event.type === 'visit' && event.index === world.route.length - 1) {
          open('finish')
          return
        }
      }
    }
    if (now >= nextSave) {
      save()
      nextSave = now + 2000
    }
    const snap = sim.snapshot()
    if (snap.riding) {
      player.x = snap.player.xCm / 100
      player.z = snap.player.zCm / 100
    }
    active = snap.riding
      ? null
      : now < eating
        ? 'kibanda'
        : seated
          ? null
          : promptAt(player, snap.inside, facing)
    if (
      active &&
      isDoor(active) &&
      (!snap.job ||
        snap.job.lifted < 3 ||
        !snap.job.remaining.length ||
        snap.job.stops.some((d) => d.delivered && d.id === active))
    )
      active = null
    if (active !== knocked) knocked = null
    if (snap.job?.damaged && !before.job?.damaged) notice('Glass damaged · walk the rest of the way')
    const target =
      snap.inside || snap.riding
        ? undefined
        : (waypoint(player, pin ?? destination(snap.job, null)) ?? world.route[snap.visited])
    const {
      projected: v,
      calls,
      triangles,
    } = view.draw(
      player,
      input.yaw,
      input.rise,
      facing,
      walking,
      jog,
      dt,
      snap.inside,
      active,
      seated,
      snap.job,
      knocked,
      snap,
      windowSeat,
      target,
    )
    const marker = document.getElementById('marker')
    if (marker && target) {
      const dx = target.x - player.x,
        dz = target.z - player.z
      const angle = Math.atan2(dx, dz) - input.yaw
      const off = v.z > 1 || v.z < -1 || Math.abs(v.x) > 0.88
      const left = Math.sin(angle) > 0
      const screenX = clamp(
        off ? (left ? 0 : innerWidth) : ((v.x + 1) * innerWidth) / 2,
        43,
        innerWidth - 43,
      )
      const small = innerHeight <= 540 || innerWidth <= 620
      const minY = screenX < (small ? 245 : 340) ? (small ? 205 : 288) : small ? 92 : 174
      marker.style.left = screenX + 'px'
      marker.style.top =
        clamp(off ? innerHeight * 0.54 : ((1 - v.y) * innerHeight) / 2, minY, innerHeight - 65) + 'px'
      document.getElementById('meters')!.textContent =
        (off && left ? '‹ ' : '') + Math.ceil(Math.hypot(dx, dz)) + ' m' + (off && !left ? ' ›' : '')
    }
    if (now >= refresh) {
      update()
      refresh = now + 100
    }
    if (delta > 0) {
      elapsed += delta
      frames.push(delta)
      cpu.push(performance.now() - begin)
      if (elapsed >= 2000) {
        const fps = (1000 * frames.length) / elapsed
        if (fps < 28) view.reduce()
        const p95 = (xs: number[]) =>
          (xs.sort((a, b) => a - b)[Math.floor(xs.length * 0.95)] ?? 0).toFixed(1)
        if (debug)
          stats =
            Math.round(fps) +
            ' FPS • ' +
            calls +
            ' calls • ' +
            triangles +
            ' tris\np95 ms: frame ' +
            p95(frames) +
            ' / CPU ' +
            p95(cpu) +
            ' / step ' +
            p95(steps)
        frames = []
        steps = []
        cpu = []
        elapsed = 0
      }
    }
  }
  restore()
  requestAnimationFrame(frame)
}
start().catch((e) => {
  hud.textContent = 'Could not start the district. Enable WebGL 2 and run npm run dev. ' + e.message
})
