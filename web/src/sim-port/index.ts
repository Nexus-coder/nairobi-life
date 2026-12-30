import b from '../../../content/balance.json'
import world from '../../../content/district.json'
import { places, isDoor, type Place } from './places'
import { Delivery, type DeliveryEngine, type Receipt } from './delivery'
import {
  arrival,
  conditions,
  dwell,
  isStage,
  onRoad,
  otherStage,
  service,
  stations,
  type Stage,
  type TransitEngine,
} from './transit'

export const SIM_ABI = 1
const SAVE = 4
const hour = 60 * b.ticksPerMinute
const cap = 100 * hour
const restLength = (b.restSeconds * 1000) / b.stepMs
type Position = { t: 'playerPos'; xCm: number; zCm: number; gait: 'idle' | 'walk' | 'jog' }
export type Command =
  | Position
  | { t: 'pause'; on: boolean }
  | { t: 'interact'; target: string; verb: string; arg?: number }
  | { t: 'choose'; dialogue: string; option: number }
export type SimEvent =
  | { type: 'visit'; index: number }
  | { type: 'interaction'; target: Place; error?: string; receipt?: Receipt }
type Engine = DeliveryEngine &
  TransitEngine & {
    __wasm_call_ctors?: () => void
    district_abi: () => number
    district_use: (...args: number[]) => bigint
    district_needs: (...args: number[]) => bigint
    district_minutes: (ticks: number, start: number, rate: number) => number
    district_step: (
      ticks: number,
      visited: number,
      x: number,
      z: number,
      tx: number,
      tz: number,
      r: number,
    ) => bigint
    memory: WebAssembly.Memory
  }
const gaits = ['idle', 'walk', 'jog'] as const
const check = (value: number, max = 0xffffffff) => {
  if (!Number.isInteger(value) || value < 0 || value > max) throw Error('Invalid district state')
  return value
}

export function createPort(bytes: BufferSource) {
  const wasm = new WebAssembly.Instance(new WebAssembly.Module(bytes)).exports as unknown as Engine
  wasm.__wasm_call_ctors?.()
  if (
    wasm.district_abi?.() !== SIM_ABI ||
    !wasm.district_use ||
    !wasm.district_needs ||
    !wasm.district_delivery ||
    !wasm.district_settle ||
    !wasm.district_weather ||
    !wasm.district_service ||
    !wasm.district_board ||
    !wasm.district_position
  )
    throw Error('Unsupported district ABI')
  const delivery = new Delivery(wasm)
  let riding: Stage | null = null
  let energy = b.energy * hour,
    food = b.fullness * hour,
    money = b.cash,
    inside = false,
    rest = 0,
    walkTicks = 0
  let seed = 0,
    ticks = 0,
    visited = 0,
    paused = false
  let player: Position = {
    t: 'playerPos',
    xCm: world.spawn.x * 100,
    zCm: world.spawn.z * 100,
    gait: 'idle',
  }
  let events: SimEvent[] = []
  const queue: Command[] = []
  function needs(duration: number) {
    const drain = b.hourly.awake + (player.gait === 'jog' ? b.hourly.jog : 0)
    const result = wasm.district_needs(
      energy,
      food,
      duration,
      hour,
      drain,
      b.hourly.hunger,
      b.hourly.mat,
      b.low,
    )
    if (result < 0n) throw Error('Invalid needs transition')
    energy = Number(result & 0xffffffffn)
    food = Number(result >> 32n)
  }
  // Fast-forward by the same individual needs transitions as the live ride.
  function advanceTransit(count: number) {
    for (let i = 0; i < count; i++) {
      ticks++
      needs(1)
    }
    if (riding) {
      const { phase, offset } = service(wasm, ticks)
      if (phase === arrival) {
        const stop = places[otherStage(riding)]
        // Step onto the pavement alongside the sign, leaving the exit path clear.
        player = {
          t: 'playerPos',
          xCm: stop.x * 100 + (riding === 'stageA' ? -125 : 125),
          zCm: stop.z * 100,
          gait: 'idle',
        }
        riding = null
      } else player = { t: 'playerPos', ...onRoad(riding, offset), gait: 'idle' }
    }
    if (!riding && !energy) rest = restLength
  }
  function interact(c: Extract<Command, { t: 'interact' }>) {
    const target = c.target as Place
    if (riding || c.verb === 'skip') {
      const ok = riding === target && c.verb === 'skip'
      if (ok) advanceTransit(arrival - service(wasm, ticks).phase)
      events.push({
        type: 'interaction',
        target,
        error: ok ? undefined : 'Unavailable during this trip',
      })
      return
    }
    const g = places[target]
    const meal = target === 'kibanda' ? b.meals[c.arg!] : undefined
    const result = wasm.district_use(
      player.xCm,
      player.zCm,
      Math.round(g.x * 100),
      Math.round(g.z * 100),
      b.reachCm,
      +inside,
      +g.inside,
      money,
      food,
      meal?.price ?? 0,
      (meal?.gain ?? 0) * hour,
      cap,
    )
    if (result < 0n || rest) {
      events.push({
        type: 'interaction',
        target,
        error: rest
          ? 'Resting'
          : result === -2n
            ? 'Not enough cash'
            : result === -3n
              ? 'Already full'
              : 'Move closer',
      })
      return
    }
    if (isStage(target)) {
      const { phase, wait, quote } = service(wasm, ticks)
      if (c.verb === 'wait') {
        player = { ...player, gait: 'idle' }
        advanceTransit(wait)
      } else {
        const cash = wasm.district_board(phase, dwell, money, quote.fare, 0) >>> 0
        if (cash === 0xffffffff) {
          events.push({ type: 'interaction', target, error: wait ? 'Wait for K7' : 'Not enough cash' })
          return
        }
        money = cash
        riding = target
        player = { ...player, gait: 'idle' }
        advanceTransit(dwell - phase)
      }
    } else if (target === 'dispatch' || isDoor(target)) {
      const {
        error,
        money: paid,
        receipt,
      } = delivery.act(target, c.verb, c.arg, ticks, money, energy >= b.low * hour)
      if (paid !== undefined) money = paid
      events.push({ type: 'interaction', target, error, receipt })
      return
    }
    if (target === 'mat') {
      const duration = c.arg! * b.ticksPerMinute - (ticks % b.ticksPerMinute)
      if (ticks + duration >= 0xffffffff) throw Error('Invalid sleep duration')
      needs(duration)
      ticks += duration
    } else if (target === 'home' || target === 'exit') {
      inside = target === 'home'
      player = { t: 'playerPos', xCm: 2500, zCm: inside ? 1860 : 2130, gait: 'idle' }
    } else if (meal) {
      money = Number(result & 0xffffffffn)
      food = Number(result >> 32n)
    }
    events.push({ type: 'interaction', target })
  }
  function snapshot() {
    const minutes = wasm.district_minutes(ticks, b.startMinute, b.ticksPerMinute)
    return {
      seed,
      ticks,
      visited,
      paused,
      player: { ...player },
      day: 1 + Math.floor(minutes / 1440),
      minute: minutes % 1440,
      weather: conditions(wasm, ticks).rain ? 'rain' : 'clear',
      transit: service(wasm, ticks),
      riding,
      inside,
      walkTicks,
      money,
      rest,
      energy: Math.ceil(energy / hour),
      fullness: Math.ceil(food / hour),
      canJog: energy >= b.low * hour,
      items: delivery.job?.remaining.filter((d) => d.picked).map((d) => d.id) ?? [],
      job: delivery.job,
      agents: [],
    }
  }
  return {
    abiVersion: () => wasm.district_abi(),
    init(initial: number, save?: Uint8Array) {
      let fields = [SAVE, SIM_ABI, check(initial), 0, 0, 0, world.spawn.x * 100, world.spawn.z * 100, 0]
      fields.push(b.cash, b.energy * hour, b.fullness * hour, 0, 0, 0, 0, 0, 0, 0, 0)
      if (save) {
        if (
          save.length !== fields.length * 4 &&
          save.length !== 36 &&
          save.length !== 60 &&
          save.length !== 76
        )
          throw Error('Invalid district save length')
        const view = new DataView(save.buffer, save.byteOffset, save.byteLength)
        const legacy = save.length === 36
        fields = fields.map((v, i) => (i * 4 < save.length ? view.getUint32(i * 4, true) : v))
        if (
          fields[0] !== (legacy ? 1 : save.length === 60 ? 2 : save.length === 76 ? 3 : SAVE) ||
          fields[1] !== SIM_ABI
        )
          throw Error('Unsupported district save version or ABI')
        if (legacy) fields[14] = fields[3]
      }
      const [, , s, time, count, pause, x, z, gait] = fields
      check(count, world.route.length)
      check(pause, 1)
      check(gait, 2)
      check(x, world.width * 100)
      check(z, world.depth * 100)
      const [cash, e, f, room, r, walk] = fields.slice(9)
      check(cash, b.walletLimit)
      check(e, cap)
      check(f, cap)
      check(room, 1)
      check(r, restLength)
      check(walk, time)
      check(time, 0xffffffff - 24 * hour - 1)
      if (room && (x < 2200 || x > 2800 || z < 1400 || z > 2000)) throw Error('Invalid room position')
      const from = stations[check(fields[19], 2) - 1] ?? null
      if (from) {
        const { phase, offset } = service(wasm, time)
        const pos = onRoad(from, offset)
        if (room || r || gait || phase < dwell || phase >= arrival || pos.xCm !== x || pos.zCm !== z)
          throw Error('Invalid K7 save')
      }
      delivery.restore(fields.slice(15, 19), time)
      riding = from
      money = cash
      energy = e
      food = f
      inside = !!room
      rest = r
      walkTicks = walk
      player = { t: 'playerPos', xCm: x, zCm: z, gait: gaits[gait] }
      seed = s
      ticks = time
      visited = count
      paused = !!pause
      events = []
      queue.length = 0
    },
    push(cmd: Command) {
      if (cmd.t === 'playerPos') {
        check(cmd.xCm, world.width * 100)
        check(cmd.zCm, world.depth * 100)
        check(gaits.indexOf(cmd.gait))
      } else if (cmd.t === 'interact') {
        if (
          !Object.hasOwn(places, cmd.target) ||
          (places[cmd.target as Place].verb !== cmd.verb &&
            !(cmd.target === 'dispatch' && ['lift', 'collect'].includes(cmd.verb)) &&
            !(isStage(cmd.target) && ['wait', 'skip'].includes(cmd.verb)))
        )
          throw Error('Invalid interaction')
        if (cmd.verb === 'accept') check(cmd.arg!, 1)
        if (cmd.verb === 'deliver') check(cmd.arg!, 2)
        if (cmd.target === 'kibanda') check(cmd.arg!, b.meals.length - 1)
        if (cmd.target === 'mat' && (!Number.isInteger(cmd.arg) || cmd.arg! < 1 || cmd.arg! > 1440))
          throw Error('Invalid sleep duration')
        if (queue.some((c) => c.t === 'interact')) throw Error('Only one interaction per step')
      } else if (cmd.t !== 'pause' || typeof cmd.on !== 'boolean')
        throw Error('Unsupported district command')
      queue.push({ ...cmd })
    },
    step() {
      const previousX = player.xCm,
        previousZ = player.zCm
      let action = false
      for (const c of queue) {
        if (c.t === 'pause') paused = c.on
        else if (c.t === 'playerPos' && !paused && !rest && !action && !riding)
          player = c.gait === 'jog' && energy < b.low * hour ? { ...c, gait: 'walk' } : c
        else if (c.t === 'interact' && !paused) {
          interact(c)
          action = true
        }
      }
      queue.length = 0
      if (paused || action) return
      if (riding) {
        advanceTransit(1)
        return
      }
      const goal = inside ? undefined : world.route[visited]
      const result = wasm.district_step(
        ticks,
        visited,
        player.xCm,
        player.zCm,
        (goal?.x ?? 0) * 100,
        (goal?.z ?? 0) * 100,
        goal ? b.visitCm : 0,
      )
      if (!result) throw Error('Blood rejected district step')
      ticks = Number(result & 0xffffffffn)
      walkTicks++
      if (rest) {
        rest--
        if (!rest) {
          needs(hour)
          ticks += hour
        }
      } else {
        if (player.gait === 'jog' && (player.xCm !== previousX || player.zCm !== previousZ))
          delivery.jog()
        needs(1)
        if (!energy) rest = restLength
      }
      const next = Number(result >> 32n)
      if (next !== visited) events.push({ type: 'visit', index: visited })
      visited = next
    },
    snapshot,
    drainEvents() {
      const out = events
      events = []
      return out
    },
    serialize() {
      if (queue.length) throw Error('Save only between steps')
      const data = [
        SAVE,
        SIM_ABI,
        seed,
        ticks,
        visited,
        +paused,
        player.xCm,
        player.zCm,
        gaits.indexOf(player.gait),
        money,
        energy,
        food,
        +inside,
        rest,
        walkTicks,
        ...delivery.fields(),
        riding ? stations.indexOf(riding) + 1 : 0,
      ]
      const view = new DataView(new ArrayBuffer(data.length * 4))
      data.forEach((v, i) => view.setUint32(i * 4, v, true))
      return new Uint8Array(view.buffer)
    },
    memoryBytes: () => wasm.memory.buffer.byteLength,
  }
}
export type Snapshot = ReturnType<ReturnType<typeof createPort>['snapshot']>
