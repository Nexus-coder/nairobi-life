import b from '../../../content/balance.json'
import { conditions, type TransitEngine, type Stage } from './transit'
import { doors, type Door, type Place, type Meeting, places } from './places'

export type DeliveryEngine = {
  district_delivery: (
    state: number,
    action: number,
    slot: number,
    late: number,
    limit: number,
  ) => number
  district_settle: (...params: number[]) => bigint
}
const duration = b.deliveryMinutes * b.ticksPerMinute
const routes: Door[][] = [
  ['mill', 'radio', 'tailor'],
  ['salon', 'print', 'bakery'],
]
const actions = { accept: 1, lift: 2, deliver: 3, collect: 4, jog: 5 }
type Action = keyof typeof actions

function describe(state: number, start: number, runs: number, answer: number, rate: number) {
  const lifted = (state & 7) - 1
  const shake = state >>> 9
  const damaged = shake >= b.fragileJogTicks
  const stops = Object.freeze(
    routes[runs % routes.length].map((id, i) =>
      Object.freeze({
        ...doors[id],
        id,
        slot: i,
        fragile: i === 0,
        damaged: i === 0 && damaged,
        late: !!(state & (64 << i)),
        delivered: !!(state & (8 << i)),
        picked: i < lifted,
      }),
    ),
  )
  const remaining = Object.freeze(stops.filter((s) => !s.delivered))
  return Object.freeze({
    rate,
    stops,
    remaining,
    lifted,
    shake,
    damaged,
    deadline: start + duration,
    answer,
    run: runs + 1,
  })
}
export type Job = ReturnType<typeof describe>
export type Receipt = { job: Job; pay: number; tip: number; rested: boolean }
type Transition = { error?: string; money?: number; receipt?: Receipt }

export class Delivery {
  private state = 0
  private start = 0
  private runs = 0
  private answer = 0
  private current: Job | null = null
  constructor(private engine: DeliveryEngine & TransitEngine) {}
  get job() {
    return this.current
  }
  get completed() {
    return this.runs
  }
  fields() {
    return [this.state, this.start, this.runs, this.answer]
  }
  restore([state, start, runs, answer]: number[], ticks: number) {
    const phase = state & 7,
      done = (state >> 3) & 7,
      late = (state >> 6) & 7,
      shake = state >>> 9
    if (
      phase > 4 ||
      (phase < 4 && done) ||
      late & ~done ||
      shake > b.fragileJogTicks ||
      (phase < 2 && shake) ||
      answer > 1 ||
      start > ticks ||
      (!phase && (state || start || answer)) ||
      runs > 10000000
    )
      throw Error('Invalid delivery save')
    this.state = state
    this.start = start
    this.runs = runs
    this.answer = answer
    this.refresh()
  }
  private refresh() {
    const rate = b.parcel + (conditions(this.engine, this.start).rain ? b.rainParcelBonus : 0)
    this.current = this.state
      ? describe(this.state, this.start, this.runs, this.answer, rate)
      : null
  }
  private next(action: Action, slot = 0, late = false) {
    return (
      this.engine.district_delivery(this.state, actions[action], slot, +late, b.fragileJogTicks) >>>
      0
    )
  }
  jog() {
    if (!this.current) return
    const next = this.next('jog')
    if (next !== this.state) {
      this.state = next
      this.refresh()
    }
  }
  act(
    target: Place,
    verb: string,
    arg: number | undefined,
    ticks: number,
    cash: number,
    rested: boolean,
  ): Transition {
    const job = this.current
    if (verb === 'deliver' && job?.stops[arg!]?.id !== target)
      return { error: 'Wrong address · check the parcel label' }
    const next = this.next(verb as Action, arg ?? 0, !!job && ticks > job.deadline)
    if (next === 0xffffffff) return { error: 'Check the delivery list first' }
    let result: Transition = {}
    if (verb === 'accept') {
      this.start = ticks
      this.answer = arg!
    } else if (verb === 'collect') {
      const total = this.engine.district_settle(
        this.state,
        cash,
        job!.rate,
        b.tip,
        b.parcelPenalty,
        b.fragileJogTicks,
        +rested,
        b.walletLimit,
      )
      if (total < 0n) return { error: 'Wallet limit reached' }
      const money = Number(total & 0xffffffffn)
      result = {
        money,
        receipt: { job: job!, pay: money - cash, tip: Number(total >> 32n), rested },
      }
      this.start = 0
      this.answer = 0
      this.runs++
    }
    this.state = next
    this.refresh()
    return result
  }
}

export function destination(job: Job | null, selected: Door | null) {
  if (!job) return null
  if (job.lifted < 3 || !job.remaining.length) return 'dispatch'
  return job.remaining.find((d) => d.id === selected)?.id ?? job.remaining[0].id
}
export function dispatchVerb(job: Job | null) {
  return !job ? 'accept' : job.lifted < 3 ? 'lift' : 'collect'
}
export type Pin =
  Door | 'home' | 'kibanda' | 'dispatch' | 'market' | 'drum' | Stage | Meeting | null
export function waypoint(p: { x: number; z: number }, pin: Pin, tutorial = 0) {
  if (!pin) return
  const end = places[pin]
  // Lead newcomers up the lane beside the duka, then around the water drum.
  if (tutorial === 1 && pin === 'home' && p.x < 60 && p.z < 46) {
    if (p.z > 27 && p.x > 49) return { x: 52, z: 26 }
    if (p.x > 28 && p.z < 29) return { x: 25, z: 26 }
  }
  if (tutorial === 3 && pin === 'kibanda' && p.x < 48 && p.z < 29) return { x: 51, z: 22 }
  if (tutorial === 4 && pin === 'dispatch' && p.z < 39 && p.x < 71) return { x: 72, z: 29 }
  // Follow the southern crossing from either bank, even if a job is paused for food.
  if (end.x > 143 && p.x < 143.5) return { x: p.x < 135 ? 136 : 145, z: 92 }
  if (end.x < 137 && p.x > 136.5) return { x: p.x > 145 ? 144 : 135, z: 92 }
  return end
}
