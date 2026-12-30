import { createRoot } from 'react-dom/client'
import world from '../../content/district.json'
import balance from '../../content/balance.json'
import wasmUrl from '../district.wasm?url'
import { createPort } from './sim-port'
import { isStage, otherStage, wetPath } from './sim-port/transit'
import {
  places,
  promptAt,
  type Place,
  isDoor,
  isMeeting,
  type Door,
  doors,
} from './sim-port/places'
import { destination, dispatchVerb, waypoint, type Pin, type Receipt } from './sim-port/delivery'
import { controls } from './input/controls'
import { clamp, move } from './input/move'
import { sceneView } from './render/scene'
import { Hud, type Panel } from './ui/Hud'
import { Start } from './ui/Start'
import { Counter, type Operate } from './ui/Counter'
import { intro, appearance } from './sim-port/profile'
import type { Payslip } from './sim-port/shop'
import { soundscape } from './audio'
import './ui/style.css'
import './ui/play.css'

const hud = document.getElementById('hud')!
async function start() {
  const response = await fetch(wasmUrl)
  if (!response.ok) throw Error('Missing district module')
  const bytes = await response.arrayBuffer()
  const sim = createPort(bytes)
  const view = await sceneView(document.querySelector<HTMLCanvasElement>('#game')!)
  const { canvas } = view
  const root = createRoot(hud)
  const debug = new URLSearchParams(location.search).has('stats')
  const player = { ...world.spawn }
  const sound = soundscape()
  let starting = false,
    look = 0,
    slip: Payslip | null = null,
    tapWalk = false,
    fullscreen = Boolean(document.fullscreenElement)
  const fullscreenSupported = Boolean(document.fullscreenEnabled)
  function toggleFullscreen() {
    if (!fullscreenSupported) return
    const task = document.fullscreenElement
      ? document.exitFullscreen()
      : document.documentElement.requestFullscreen()
    task.catch(() => {
      notice('Could not toggle full screen')
      update()
    })
  }
  let destinationTap: { x: number; z: number } | null = null,
    down: { x: number; y: number } | null = null
  try {
    tapWalk = localStorage.getItem('nairobi-life:tap') === 'yes'
  } catch {}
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
    resumeRoute()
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
    if (blocked || starting) return
    try {
      localStorage.setItem(key, JSON.stringify(Array.from(sim.serialize())))
      saveError = ''
    } catch {
      saveError = 'Storage unavailable · progress is temporary'
    }
  }
  function sync() {
    destinationTap = null
    knocked = null
    const s = sim.snapshot()
    player.x = s.player.xCm / 100
    player.z = s.player.zCm / 100
    const goal = waypoint(player, 'home', s.profile.tutorial)!
    facing = input.yaw = s.inside
      ? Math.PI
      : s.profile.tutorial === 1
        ? Math.atan2(goal.x - player.x, goal.z - player.z)
        : Math.atan2(1, 0.115)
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
      } else starting = true
    } catch {
      blocked = true
      saveError = 'Cannot load save · restart to replace it'
    }
    sync()
    resumeRoute()
    open(null)
  }
  function resumeRoute() {
    const p = sim.snapshot().profile
    pin =
      p.water || p.tutorial === 1
        ? 'home'
        : p.tutorial === 3
          ? 'kibanda'
          : p.tutorial === 4
            ? 'dispatch'
            : null
  }
  function begin(name?: string, option = 0) {
    if (name) {
      sim.push({ t: 'choose', dialogue: intro + name, option })
      sim.step()
      sim.drainEvents()
      notice('Mum · Find the green door at Stima Court')
      sound.call('K seven! Stima Court, last stop!')
    }
    starting = false
    sync()
    resumeRoute()
    save()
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
  const input = controls(canvas, (next) => {
    if (!starting) open(panel ? null : sim.snapshot().shop ? 'pause' : next)
  })
  canvas.addEventListener('pointerdown', (e) => {
    down = { x: e.clientX, y: e.clientY }
    destinationTap = null
  })
  canvas.addEventListener('pointerup', (e) => {
    if (
      !tapWalk ||
      !down ||
      Math.hypot(e.clientX - down.x, e.clientY - down.y) > 7 ||
      panel ||
      starting
    )
      return
    const s = sim.snapshot()
    if (s.riding || s.shop || s.rest) return
    const point = view.groundPoint(e.clientX, e.clientY)
    if (point && Math.hypot(point.x - player.x, point.z - player.z) < 40) destinationTap = point
  })
  const operate: Operate = (verb, arg) => {
    if (verb === 'shift') {
      if (active !== 'dispatch') return
      sim.push({
        t: 'playerPos',
        xCm: Math.round(player.x * 100),
        zCm: Math.round(player.z * 100),
        gait: 'idle',
      })
    }
    sim.push({ t: 'interact', target: 'dispatch', verb, arg })
    sim.step()
    const ev = sim.drainEvents().find((e) => e.type === 'interaction')
    message = ''
    if (ev?.error) {
      notice(ev.error)
      sound.cue('error')
    } else if (ev?.slip) {
      slip = ev.slip
      sync()
      open('wages')
      sound.cue('pay')
      return
    } else {
      if (verb === 'shift') {
        pin = null
        active = null
      }
      sound.cue(verb === 'coin' || verb === 'release' ? 'coin' : 'tap')
    }
    save()
    if (panel) open(null)
    else update()
  }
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
    if (verb === 'board') notice('Paid Dee · KSh ' + before.transit.quote.fare)
    if (verb === 'skip') notice('Arrived at ' + places[otherStage(stage)].name)
    open(null)
  }
  function interact(arg?: number, verb?: 'credit' | 'repay') {
    if (!active || sim.snapshot().shop || sim.snapshot().rest || performance.now() < eating) return
    const id = active
    if (isStage(id)) {
      open('stage')
      sound.call(
        id === 'stageA' ? 'K seven! East bank, market!' : 'K seven! West bank, Stima Court!',
      )
      return
    }
    const before = sim.snapshot()
    const job = before.job
    if (before.profile.water && (id === 'dispatch' || id === 'drum')) {
      notice('Take the water to the green door first')
      return
    }
    if ((id === 'drum' || id === 'market') && arg === undefined) {
      open(id)
      return
    }
    if (isMeeting(id) && arg === undefined) {
      open('talk')
      return
    }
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
        sound.cue('door')
        notice(doors[id].name + ' answered · check your label')
        update()
        return
      }
      const selected = job?.remaining.find((d) => d.id === pin) ?? job?.remaining[0]
      if (!selected) return
      arg = selected.slot
    }
    if (!verb && arg === undefined && (id === 'mat' || id === 'kibanda' || id === 'calendar')) {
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
    if (isMeeting(id)) {
      const person = before.people.find((p) => p.node === id)!
      sim.push({ t: 'choose', dialogue: person.name, option: arg! })
    } else
      sim.push({
        t: 'interact',
        target: id,
        verb: verb ?? (id === 'dispatch' ? dispatchVerb(job) : g.verb),
        arg,
      })
    sim.step()
    for (const ev of sim.drainEvents()) {
      if (ev.type !== 'interaction') continue
      if (ev.error) {
        notice(ev.error)
        sound.cue('error')
      } else if (id === 'drum') {
        sound.cue('water')
        pin = 'home'
        notice('Hands full · Walk to Stima Court')
      } else if (id === 'market') {
        pin = null
        sound.cue('coin')
        notice(
          [
            'Mattress delivered to Stima Court',
            'Raincoat ready for wet paths',
            'Chai and mandazi · +25 fullness',
          ][arg!],
        )
      } else if (isMeeting(id)) {
        pin = null
        save()
        update()
        return
      } else if (verb === 'repay') {
        notice('Paid KSh ' + (before.money - sim.snapshot().money))
        open(id === 'calendar' ? 'calendar' : 'kibanda')
        return
      } else if (ev.receipt) {
        receipt = ev.receipt
        sound.cue('pay')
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
        sound.cue('door')
        if (before.profile.water)
          notice(
            before.profile.water === 2
              ? 'Water delivered · Amina gained trust'
              : 'Water delivered home',
          )
        else if (before.profile.tutorial === 1)
          notice('Mr Odhiambo · Here’s your key. Rent is due on day 7.')
        else if (before.profile.tutorial === 2) {
          pin = 'kibanda'
          notice('Find Wanjiru’s striped awning')
        } else
          notice(
            id === 'home' ? 'Mat on the left · calendar on the back wall' : 'Back on the street',
          )
      } else if (id === 'mat') {
        const after = sim.snapshot()
        notice(
          before.rent.dueDay !== after.rent.dueDay
            ? 'Rent · ' +
                after.rent.status +
                (after.rent.debt ? ' · KSh ' + after.rent.debt + ' due' : '')
            : 'Awake · energy ' + after.energy + '%',
        )
      } else if (id === 'kibanda') {
        const meal = balance.meals[arg!]
        notice(meal.name + (verb === 'credit' ? ' · Tab +KSh ' : ' · −KSh ') + meal.price)
        eating = performance.now() + 1900
        pin = null
        if (before.profile.tutorial === 3) {
          pin = 'dispatch'
          notice('Wanjiru · Baraka is hiring across the road')
        }
      }
    }
    save()
    open(null)
  }
  window.addEventListener('keydown', (e) => {
    if (starting || sim.snapshot().shop) return
    if (e.code === 'Tab' && (!panel || panel === 'phone')) {
      e.preventDefault()
      if (!e.repeat) open(panel ? null : 'phone')
      return
    }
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
    if (starting) {
      root.render(<Start begin={begin} preview={(v) => (look = v)} />)
      return
    }
    if (snap.shop && !panel) {
      root.render(
        <Counter
          shift={snap.shop}
          pause={() => open('pause')}
          operate={operate}
          message={saveError || (performance.now() < until ? message : '')}
        />,
      )
      return
    }
    root.render(
      <Hud
        snap={snap}
        operate={operate}
        slip={slip}
        sound={sound.enabled()}
        toggleSound={() => {
          sound.toggle()
          update()
        }}
        tapWalk={tapWalk}
        toggleWalk={() => {
          tapWalk = !tapWalk
          try {
            localStorage.setItem('nairobi-life:tap', tapWalk ? 'yes' : 'no')
          } catch {}
          update()
        }}
        fullscreen={fullscreen}
        fullscreenSupported={fullscreenSupported}
        toggleFullscreen={toggleFullscreen}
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
    destinationTap = null
    sound.pause(next === 'pause' || next === 'reset' || next === 'import')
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
    starting = true
    look = 0
    input.rise = 0.4
    acc = 0
    open(null)
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && !panel) open('pause')
  })
  document.addEventListener('fullscreenchange', () => {
    fullscreen = Boolean(document.fullscreenElement)
    update()
  })
  window.addEventListener('pagehide', save)
  function frame(now: number) {
    requestAnimationFrame(frame)
    if (starting && !document.hidden) {
      const snap = sim.snapshot()
      Object.assign(snap.profile, appearance(look))
      view.preview(snap, now)
      return
    }
    if (panel || document.hidden) return
    const begin = performance.now()
    const delta = last ? now - last : 0,
      dt = Math.min(0.1, delta / 1000)
    last = now
    const before = sim.snapshot()
    if (before.inside) input.yaw = Math.PI
    const { side, forward, jog: requested } = input.axes()
    const jog = requested && before.canJog
    if (side || forward || before.shop || before.riding) destinationTap = null
    const seated = now < eating || before.rest > 0
    const walking =
      !!(side || forward || destinationTap) && !seated && !before.riding && !before.shop
    if (walking) {
      let vx = Math.sin(input.yaw) * forward - Math.cos(input.yaw) * side
      let vz = Math.cos(input.yaw) * forward + Math.sin(input.yaw) * side
      const prev = { ...player }
      if (destinationTap) {
        const angle = Math.atan2(destinationTap.x - player.x, destinationTap.z - player.z)
        vx = Math.sin(angle)
        vz = Math.cos(angle)
      }
      const stride =
        dt *
        (jog ? balance.jog : balance.walk) *
        (before.weather === 'rain' && !before.profile.coat && wetPath(player.x, player.z)
          ? balance.wetPathSpeed
          : 1)
      move(player, vx * stride, vz * stride, before.inside ? view.roomBoxes : view.boxes)
      if (
        destinationTap &&
        (Math.hypot(destinationTap.x - player.x, destinationTap.z - player.z) < 0.2 ||
          (dt > 0 && Math.hypot(prev.x - player.x, prev.z - player.z) < stride * 0.1))
      )
        destinationTap = null
      const angle = Math.atan2(vx, vz) - facing
      facing += Math.atan2(Math.sin(angle), Math.cos(angle)) * Math.min(1, dt * 15)
      if (!input.drag) input.rise += (0.4 - input.rise) * dt * 2
    }
    acc += Math.min(250, delta)
    while (acc >= balance.stepMs) {
      acc -= balance.stepMs
      const startStep = performance.now()
      if (!before.riding && !before.shop)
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
    sound.frame(snap, walking, jog)
    if (snap.riding) {
      player.x = snap.player.xCm / 100
      player.z = snap.player.zCm / 100
    }
    active =
      snap.riding || snap.shop
        ? null
        : now < eating
          ? 'kibanda'
          : seated
            ? null
            : promptAt(player, snap.inside, facing, snap.people)
    if (snap.profile.water && (active === 'drum' || active === 'dispatch' || isStage(active)))
      active = null
    if (isMeeting(pin)) {
      const person = before.people.find((p) => p.node === pin)
      if (person) pin = snap.people[person.id].node
      else if (!snap.people.some((p) => p.node === pin)) pin = null
    }
    if (before.rent.dueDay !== snap.rent.dueDay) {
      save()
      notice(
        'Rent · ' + snap.rent.status + (snap.rent.debt ? ' · KSh ' + snap.rent.debt + ' due' : ''),
      )
    }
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
    if (snap.job?.damaged && !before.job?.damaged)
      notice('Glass damaged · walk the rest of the way')
    const target =
      snap.inside || snap.riding || snap.shop
        ? undefined
        : (waypoint(player, pin ?? destination(snap.job, null), snap.profile.tutorial) ??
          world.route[snap.visited])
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
        clamp(off ? innerHeight * 0.54 : ((1 - v.y) * innerHeight) / 2, minY, innerHeight - 65) +
        'px'
      document.getElementById('meters')!.textContent =
        (off && left ? '‹ ' : '') +
        Math.ceil(Math.hypot(dx, dz)) +
        ' m' +
        (off && !left ? ' ›' : '')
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
            canvas.dataset.renderer + ' • ' + Math.round(fps) +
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
  hud.textContent = 'Could not start the district. Use a browser with WebGPU or WebGL 2. ' + e.message
})
