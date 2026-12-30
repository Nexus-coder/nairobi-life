import b from '../../../content/balance.json'
import world from '../../../content/district.json'
import { places, isDoor, isMeeting, type Place } from './places'
import { Week, cast, crowd, type WeekEngine } from './week'
import { Shop, actions, queueSize, type Task, type ShopEngine, type Payslip } from './shop'
import { Profile, appearance, intro, validLook, validName } from './profile'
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
const SAVE = 6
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
  | { type: 'interaction'; target: Place; error?: string; receipt?: Receipt; slip?: Payslip }
type Engine = DeliveryEngine &
  ShopEngine &
  WeekEngine &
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
    !wasm.district_sale ||
    !wasm.district_wages ||
    !wasm.district_gear ||
    !wasm.district_needs ||
    !wasm.district_delivery ||
    !wasm.district_settle ||
    !wasm.district_weather ||
    !wasm.district_service ||
    !wasm.district_board ||
    !wasm.district_position ||
    !wasm.district_rent ||
    !wasm.district_tenancy ||
    !wasm.district_credit ||
    !wasm.district_schedule ||
    !wasm.district_trust ||
    !wasm.district_conversation ||
    !wasm.district_referral ||
    !wasm.district_pedestrian
  )
    throw Error('Unsupported district ABI')
  const delivery = new Delivery(wasm)
  let week = new Week(wasm)
  let shop = new Shop(wasm),
    profile = new Profile()
  const today = () => 1 + Math.floor((ticks / b.ticksPerMinute + b.startMinute) / 1440)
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
  function needs(duration: number, sleep = false) {
    const drain =
      b.hourly.awake +
      (player.gait === 'jog' ? b.hourly.jog : 0) +
      (profile.water ? b.hourly.heavy : 0)
    const result = wasm.district_needs(
      energy,
      food,
      duration,
      hour,
      drain,
      b.hourly.hunger,
      sleep && profile.gear & 1 ? b.hourly.mattress : b.hourly.mat,
      b.low,
    )
    if (result < 0n) throw Error('Invalid needs transition')
    energy = Number(result & 0xffffffffn)
    food = Number(result >> 32n)
  }
  function workUntil(end: number) {
    while (ticks < end) {
      ticks++
      needs(1)
    }
    money = week.advance(ticks, money)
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
  function interact(c: Extract<Command, { t: 'interact' }>, speaker?: number) {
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
    const meal =
      target === 'kibanda' && c.verb !== 'repay'
        ? b.meals[c.arg!]
        : target === 'market' && c.arg === 2
          ? b.meals[0]
          : undefined
    const waterCost = target === 'drum' && c.arg === 0 ? b.market.water : 0
    const credit = c.verb === 'credit'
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
      credit ? 0 : (meal?.price ?? waterCost),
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
    const reject = (error: string) => events.push({ type: 'interaction', target, error })
    if (shop.active) {
      if (target !== 'dispatch') return reject('Finish your shift first')
      if (c.verb === 'close') {
        workUntil(shop.end)
        const slip = shop.close(money, energy >= b.low * hour)
        if (!slip) return reject('Wallet limit reached')
        money += slip.earned
        if (!energy) rest = restLength
        if (slip.mistakes) week.remember(0, 17, -b.trust.mistake)
        else if (slip.served === queueSize) week.remember(0, 16, b.trust.goodRun)
        events.push({ type: 'interaction', target, slip })
      } else if (actions.includes(c.verb as Task)) {
        const error = shop.task(seed, ticks, c.verb as Task, c.arg ?? 0)
        events.push({ type: 'interaction', target, error })
      } else return reject('Shift already started')
      return
    }
    if (target === 'dispatch' && (c.verb === 'close' || actions.includes(c.verb as Task)))
      return reject('No active shift')
    if (profile.water && (target === 'dispatch' || isStage(target) || target === 'drum'))
      return reject('Carry the water home first')
    if (target === 'dispatch' && c.verb === 'shift') {
      if (delivery.job) return reject('Finish your delivery first')
      if (money > b.walletLimit - b.shift - b.shop.bonus) return reject('Wallet limit reached')
      player = { ...player, gait: 'idle' }
      shop.begin(ticks)
      profile.tutorial = 0
      events.push({ type: 'interaction', target })
      return
    }
    if (target === 'drum') {
      if (delivery.job) return reject('Finish your delivery first')
      if (c.arg === 1 && profile.helped === today()) return reject('Already helped Amina today')
      profile.water = c.arg! + 1
      player = { ...player, gait: 'idle' }
      money = Number(result & 0xffffffffn)
    }
    if (target === 'market' && !meal) {
      const purchase = wasm.district_gear(
        profile.gear,
        c.arg!,
        money,
        c.arg === 0 ? b.market.mattress : b.market.raincoat,
      )
      if (purchase < 0n)
        return reject(profile.gear & (1 << c.arg!) ? 'Already owned' : 'Not enough cash')
      profile.gear = Number(purchase >> 32n)
      money = Number(purchase & 0xffffffffn)
    }
    if (isMeeting(target)) {
      if (speaker === undefined || week.people(ticks)[speaker].node !== target)
        return reject('They have moved · check the map')
      week.chat(speaker, c.arg!, ticks)
    }
    if (target === 'kibanda' && week.people(ticks)[1].node !== 'stove')
      return reject('Wanjiru is away · check the map')
    if (c.verb === 'repay') {
      const left = week.repay(money, target === 'kibanda')
      if (left === undefined) return reject(money ? 'Nothing owed' : 'Not enough cash')
      money = left
    } else if (isStage(target)) {
      const { phase, wait, quote } = service(wasm, ticks)
      if (c.verb === 'wait') {
        player = { ...player, gait: 'idle' }
        advanceTransit(wait)
      } else {
        const cash = wasm.district_board(phase, dwell, money, quote.fare, 0) >>> 0
        if (cash === 0xffffffff) {
          events.push({
            type: 'interaction',
            target,
            error: wait ? 'Wait for K7' : 'Not enough cash',
          })
          return
        }
        money = cash
        week.remember(5, 12, b.trust.purchase)
        riding = target
        player = { ...player, gait: 'idle' }
        advanceTransit(dwell - phase)
      }
    } else if (target === 'dispatch' || isDoor(target)) {
      const parcel = delivery.job?.stops[c.arg!]
      const wrong =
        isDoor(target) &&
        delivery.job?.lifted === 3 &&
        parcel &&
        !parcel.delivered &&
        parcel.id !== target
      const {
        error,
        money: paid,
        receipt,
      } = delivery.act(target, c.verb, c.arg, ticks, money, energy >= b.low * hour)
      if (paid !== undefined) money = paid
      if (wrong) week.remember(0, 4, -b.trust.mistake)
      if (!error && c.verb === 'accept') {
        week.impression(c.arg!)
        profile.tutorial = 0
      }
      if (receipt) {
        const bad = receipt.job.stops.some((d) => d.late || d.damaged)
        week.remember(0, bad ? 3 : 2, bad ? -b.trust.mistake : b.trust.goodRun)
      }
      events.push({
        type: 'interaction',
        target,
        error: wrong ? 'Wrong address · Baraka lost trust' : error,
        receipt,
      })
      return
    }
    if (target === 'mat') {
      const duration = c.arg! * b.ticksPerMinute - (ticks % b.ticksPerMinute)
      if (ticks + duration >= 0xffffffff) throw Error('Invalid sleep duration')
      needs(duration, true)
      ticks += duration
    } else if (target === 'home' || target === 'exit') {
      inside = target === 'home'
      if (inside) {
        if (profile.water === 2) {
          profile.helped = today()
          week.remember(3, 14, b.helpTrust)
        }
        profile.water = 0
        if (profile.tutorial === 1) profile.tutorial = 2
      } else if (profile.tutorial === 2) profile.tutorial = 3
      player = { t: 'playerPos', xCm: 2500, zCm: inside ? 1860 : 2130, gait: 'idle' }
    } else if (meal) {
      if (credit && !week.credit(meal.price)) return reject('Check trust and available credit')
      if (target === 'kibanda') {
        if (!credit) week.remember(1, 5, b.trust.purchase)
        if (profile.tutorial === 3) profile.tutorial = 4
      }
      money = Number(result & 0xffffffffn)
      food = Number(result >> 32n)
    }
    events.push({ type: 'interaction', target })
  }
  function snapshot() {
    const minutes = wasm.district_minutes(ticks, b.startMinute, b.ticksPerMinute)
    const social = week.snapshot(ticks)
    const pedestrians = crowd(wasm, ticks, seed)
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
      canJog: !profile.water && energy >= b.low * hour,
      items: profile.water
        ? ['jerrican']
        : (delivery.job?.remaining.filter((d) => d.picked).map((d) => d.id) ?? []),
      profile: profile.snapshot(),
      shop: shop.snapshot(ticks, seed),
      shifts: shop.runs,
      deliveries: delivery.completed,
      job: delivery.job,
      ...social,
      pedestrians,
      agents: [...social.people, ...pedestrians],
    }
  }
  return {
    abiVersion: () => wasm.district_abi(),
    init(initial: number, save?: Uint8Array) {
      let fields = [
        SAVE,
        SIM_ABI,
        check(initial),
        0,
        0,
        0,
        world.spawn.x * 100,
        world.spawn.z * 100,
        0,
      ]
      fields.push(b.cash, b.energy * hour, b.fullness * hour, 0, 0, 0, 0, 0, 0, 0, 0)
      const nextWeek = new Week(wasm)
      const nextProfile = new Profile(),
        nextShop = new Shop(wasm)
      fields.push(...nextWeek.fields(), ...nextProfile.fields(), ...nextShop.fields())
      if (save) {
        const version = [0, 36, 60, 76, 80, 184, fields.length * 4].indexOf(save.length)
        if (version < 1) throw Error('Invalid district save length')
        const view = new DataView(save.buffer, save.byteOffset, save.byteLength)
        const legacy = save.length === 36
        fields = fields.map((v, i) => (i * 4 < save.length ? view.getUint32(i * 4, true) : v))
        if (fields[0] !== version || fields[1] !== SIM_ABI)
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
      if (room && (x < 2200 || x > 2800 || z < 1400 || z > 2000))
        throw Error('Invalid room position')
      const from = stations[check(fields[19], 2) - 1] ?? null
      if (from) {
        const { phase, offset } = service(wasm, time)
        const pos = onRoad(from, offset)
        if (
          room ||
          r ||
          gait ||
          phase < dwell ||
          phase >= arrival ||
          pos.xCm !== x ||
          pos.zCm !== z
        )
          throw Error('Invalid K7 save')
      }
      nextWeek.restore(fields.slice(20, 46), time, fields[0] < 5)
      nextProfile.restore(
        fields.slice(46, 59),
        1 + Math.floor((time / b.ticksPerMinute + b.startMinute) / 1440),
      )
      nextShop.restore(fields.slice(59), time, s)
      if (nextProfile.water && (room || from || fields[15] || gait === 2 || nextShop.active))
        throw Error('Invalid water save')
      if (
        nextShop.active &&
        (room ||
          from ||
          fields[15] ||
          r ||
          gait ||
          cash > b.walletLimit - b.shift - b.shop.bonus ||
          Math.hypot(x - places.dispatch.x * 100, z - places.dispatch.z * 100) > b.reachCm)
      )
        throw Error('Invalid shop position')
      delivery.restore(fields.slice(15, 19), time)
      if (fields[0] < 5 && delivery.job) nextWeek.impression(delivery.job.answer)
      profile = nextProfile
      shop = nextShop
      week = nextWeek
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
      if (
        (cmd.t === 'interact' || cmd.t === 'choose') &&
        queue.some((c) => c.t === 'interact' || c.t === 'choose')
      )
        throw Error('Only one interaction per step')
      if (cmd.t === 'playerPos') {
        check(cmd.xCm, world.width * 100)
        check(cmd.zCm, world.depth * 100)
        check(gaits.indexOf(cmd.gait))
      } else if (cmd.t === 'choose') {
        if (cmd.dialogue.startsWith(intro)) {
          if (!validName(cmd.dialogue.slice(intro.length)) || !validLook(cmd.option))
            throw Error('Invalid character')
        } else {
          if (!cast.some((name) => name === cmd.dialogue)) throw Error('Invalid dialogue')
          check(cmd.option, 2)
        }
      } else if (cmd.t === 'interact') {
        if (
          !Object.hasOwn(places, cmd.target) ||
          isMeeting(cmd.target) ||
          (places[cmd.target as Place].verb !== cmd.verb &&
            !(cmd.target === 'calendar' && cmd.verb === 'repay') &&
            !(cmd.target === 'kibanda' && ['credit', 'repay'].includes(cmd.verb)) &&
            !(
              cmd.target === 'dispatch' &&
              ['lift', 'collect', 'shift', 'close', ...actions].includes(cmd.verb)
            ) &&
            !(isStage(cmd.target) && ['wait', 'skip'].includes(cmd.verb)))
        )
          throw Error('Invalid interaction')
        if (cmd.verb === 'accept') check(cmd.arg!, 1)
        if (cmd.verb === 'pick') check(cmd.arg!, b.shop.products.length - 1)
        if (cmd.verb === 'coin') check(cmd.arg!, b.shop.coins.length - 1)
        if (cmd.target === 'market') check(cmd.arg!, 2)
        if (cmd.target === 'drum') check(cmd.arg!, 1)
        if (cmd.verb === 'deliver') check(cmd.arg!, 2)
        if (cmd.target === 'kibanda' && cmd.verb !== 'repay') check(cmd.arg!, b.meals.length - 1)
        if (cmd.target === 'mat' && (!Number.isInteger(cmd.arg) || cmd.arg! < 1 || cmd.arg! > 1440))
          throw Error('Invalid sleep duration')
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
        else if (c.t === 'playerPos' && !paused && !rest && !action && !riding && !shop.active)
          player =
            c.gait === 'jog' && (profile.water || energy < b.low * hour)
              ? { ...c, gait: 'walk' }
              : c
        else if (c.t === 'choose' && !paused && c.dialogue.startsWith(intro)) {
          if (
            ticks ||
            profile.name ||
            inside ||
            riding ||
            delivery.job ||
            shop.active ||
            profile.water ||
            profile.gear ||
            money !== b.cash
          )
            events.push({ type: 'interaction', target: 'stageA', error: 'Already started' })
          else {
            profile.name = c.dialogue.slice(intro.length)
            profile.look = c.option
            profile.tutorial = 1
            player = { t: 'playerPos', xCm: 5300, zCm: 4160, gait: 'idle' }
            week.remember([4, 3, 0][appearance(c.option).origin], 15, b.introductionTrust)
            events.push({ type: 'interaction', target: 'stageA' })
          }
          action = true
        } else if (c.t === 'choose' && !paused) {
          const person = week.people(ticks).find((p) => p.name === c.dialogue)!
          if (person.node)
            interact({ t: 'interact', target: person.node, verb: 'talk', arg: c.option }, person.id)
          else
            events.push({
              type: 'interaction',
              target: 'home',
              error: 'At home · come back at 06:00',
            })
          action = true
        } else if (c.t === 'interact' && !paused) {
          interact(c)
          money = week.advance(ticks, money)
          action = true
        }
      }
      queue.length = 0
      if (paused || action) return
      if (shop.active) {
        if (!shop.complete && ticks < shop.end) workUntil(Math.min(shop.end, ticks + b.shop.speed))
        return
      }
      if (riding) {
        advanceTransit(1)
        money = week.advance(ticks, money)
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
      money = week.advance(ticks, money)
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
        ...week.fields(),
        ...profile.fields(),
        ...shop.fields(),
      ]
      const view = new DataView(new ArrayBuffer(data.length * 4))
      data.forEach((v, i) => view.setUint32(i * 4, v, true))
      return new Uint8Array(view.buffer)
    },
    memoryBytes: () => wasm.memory.buffer.byteLength,
  }
}
export type Snapshot = ReturnType<ReturnType<typeof createPort>['snapshot']>
