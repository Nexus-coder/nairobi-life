import b from '../../../content/balance.json'
import { meetings, type Meeting } from './places'
import { conditions, service, type TransitEngine } from './transit'

type Scalar = (...args: number[]) => number
export type WeekEngine = {
  district_rent: (...args: number[]) => bigint
  district_tenancy: Scalar
  district_credit: Scalar
  district_trust: Scalar
  district_conversation: Scalar
  district_referral: Scalar
  district_schedule: Scalar
  district_pedestrian: Scalar
}

// Save order. Each itinerary starts at night, then morning, stock run, day, supper and rain.
export const cast = ['Baraka', 'Wanjiru', 'Mr Odhiambo', 'Amina', 'Kevo', 'Dee'] as const
const itineraries: (Meeting | null)[][] = [
  ['counter', 'counter', 'crates', 'counter', 'crates'],
  [null, 'stove', 'stock', 'stove', 'stove'],
  [null, 'gate', 'rounds', 'rounds', 'gate'],
  [null, 'water', 'class', 'class', 'supper'],
  [null, 'rank', 'east', 'east', 'rank', 'shelter'],
  [null, 'westStop', 'eastStop'],
]
const actions: Record<Meeting, string> = {
  counter: 'Taking orders',
  crates: 'Sorting boxes',
  stove: 'Serving food',
  stock: 'Buying stock',
  gate: 'Checking keys',
  rounds: 'On rounds',
  water: 'Fetching water',
  class: 'Off to class',
  supper: 'Having supper',
  rank: 'Waiting for riders',
  east: 'Waiting for riders',
  shelter: 'Sheltering',
  westStop: 'Calling fares',
  eastStop: 'Calling fares',
}
export const memories = [
  'Just met',
  'Stopped for a chat',
  'Clean delivery',
  'Late or broken parcel',
  'Wrong recipient',
  'Paid for food',
  'Cleared the tab',
  'Paid on time',
  'Missed rent',
  'Cleared arrears',
  'Amina put in a good word',
  'Granted three days’ grace',
  'Rode K7',
  'Food on credit',
  'Carried water home',
  'Already knows you',
  'Clean shop shift',
  'Shop shortfall',
]
const dayTicks = 1440 * b.ticksPerMinute
const due = (day: number) =>
  (day - 1) * dayTicks + (b.rentMinute - b.startMinute) * b.ticksPerMinute
const gameDay = (ticks: number) =>
  1 + Math.floor((ticks + b.startMinute * b.ticksPerMinute) / dayTicks)
const nextBill = (ticks: number) =>
  b.rentDay + 7 * Math.max(0, 1 + Math.floor((ticks - due(b.rentDay)) / (7 * dayTicks)))
const outcomes = ['Upcoming', 'Paid', 'In arrears', 'Recovered'] as const
const t = b.trust
export class Week {
  private dueDay = b.rentDay
  private debt = 0
  private outcome = 0
  private shared = 0
  private grace = 0
  private referral = 0
  private first = 0
  private scores = cast.map(() => t.start)
  private chats = cast.map(() => 0)
  private facts = cast.map(() => 0)
  tab = 0
  constructor(private wasm: WeekEngine & TransitEngine) {}

  fields() {
    return [
      this.dueDay,
      this.debt,
      this.outcome,
      this.shared,
      this.grace,
      this.tab,
      this.referral,
      this.first,
      ...this.scores,
      ...this.chats,
      ...this.facts,
    ]
  }
  restore(data: number[], ticks: number, legacy: boolean) {
    // Restore into a fresh instance. Older games owe no retroactive bills.
    if (legacy) {
      this.dueDay = nextBill(ticks)
      return
    }
    const n = cast.length
    ;[
      this.dueDay,
      this.debt,
      this.outcome,
      this.shared,
      this.grace,
      this.tab,
      this.referral,
      this.first,
    ] = data
    this.scores = data.slice(8, 8 + n)
    this.chats = data.slice(8 + n, 8 + 2 * n)
    this.facts = data.slice(8 + 2 * n)
    const day = gameDay(ticks)
    const bills = (this.dueDay - b.rentDay) / 7
    if (
      this.dueDay !== nextBill(ticks) ||
      this.debt > bills * (b.rent + b.lateFee) ||
      this.outcome >= outcomes.length ||
      (!bills && this.outcome) ||
      (this.outcome === 2) !== !!this.debt ||
      this.shared > 1 ||
      (this.shared && bills < 2) ||
      (this.grace &&
        (!this.debt || this.grace !== this.dueDay - 7 + b.graceDays || due(this.grace) <= ticks)) ||
      this.tab > b.creditLimit ||
      this.referral > day + 1 ||
      (this.referral > 1 && this.referral <= day) ||
      this.first > 2 ||
      this.scores.some((v) => v > 100) ||
      this.chats.some((v) => v > day) ||
      this.facts.some((v) => v >= memories.length)
    )
      throw Error('Invalid week save')
  }
  remember(id: number, fact: number, change: number) {
    this.facts[id] = fact
    this.scores[id] = this.wasm.district_trust(
      this.scores[id],
      Math.max(0, change),
      Math.max(0, -change),
    )
  }
  impression(answer: number) {
    if (!this.first) this.first = answer + 1
  }
  people(ticks: number) {
    const { open, stock, return: back, supper, close } = b.hours
    const minute = (b.startMinute + Math.floor(ticks / b.ticksPerMinute)) % 1440
    const wet = +conditions(this.wasm, ticks).rain
    const east = service(this.wasm, ticks).east
    return cast.map((name, id) => {
      const block = this.wasm.district_schedule(
        id,
        minute,
        wet,
        east,
        open,
        stock,
        back,
        supper,
        close,
      )
      const node = itineraries[id][block]
      const point = node && meetings[node]
      return {
        id,
        name,
        node,
        activity: node ? actions[node] : 'At home',
        xCm: point ? point.x * 100 : 0,
        zCm: point ? point.z * 100 : 0,
        trust: this.scores[id],
        fact: this.facts[id] ? memories[this.facts[id]] : '',
        chatted: this.chats[id] === gameDay(ticks),
      }
    })
  }
  chat(id: number, choice: number, ticks: number) {
    const day = gameDay(ticks)
    const result = this.wasm.district_conversation(id, choice, day, this.chats[id], this.referral)
    if (!result) return
    this.chats[id] = day
    this.remember(id, 1, t.chat)
    if (result === 2) this.referral = this.wasm.district_referral(this.referral, day, 1)
  }
  credit(price: number) {
    const result = this.wasm.district_credit(
      this.scores[1],
      t.favour,
      this.tab,
      price,
      b.creditLimit,
    )
    if (result < 0) return false
    this.tab = result
    this.remember(1, 13, 0)
    return true
  }
  private pay(cash: number, debt: number, bill: number) {
    const result = this.wasm.district_rent(cash, debt, bill, b.lateFee)
    if (result < 0n) throw Error('Invalid payment')
    return { cash: Number(result & 0xffffffffn), owed: Number(result >> 32n) }
  }
  repay(cash: number, food: boolean) {
    const debt = food ? this.tab : this.debt
    if (!cash || !debt) return
    const payment = this.pay(cash, debt, 0)
    if (food) {
      this.tab = payment.owed
      if (!this.tab) this.remember(1, 6, t.payment)
    } else {
      this.debt = payment.owed
      if (!this.debt) {
        this.grace = 0
        this.outcome = 3
        this.remember(2, 9, t.payment)
      }
    }
    return payment.cash
  }
  // All time paths advance by at most one day per command.
  advance(ticks: number, cash: number) {
    if (this.referral > 1) {
      this.referral = this.wasm.district_referral(this.referral, gameDay(ticks), 0)
      if (this.referral === 1) this.remember(1, 10, t.referral)
    }
    if (this.grace && ticks >= due(this.grace)) {
      this.grace = 0
      this.remember(2, 8, -t.miss)
    }
    if (ticks < due(this.dueDay)) return cash
    const { cash: left, owed } = this.pay(cash, this.debt, this.shared ? b.sharedRent : b.rent)
    const state = this.wasm.district_tenancy(this.debt, owed, this.scores[2], t.favour)
    if (state === 3) this.shared = 1
    this.grace = state === 2 ? this.dueDay + b.graceDays : 0
    this.outcome = owed ? 2 : this.debt ? 3 : 1
    this.debt = owed
    this.dueDay += 7
    if (state === 2) this.remember(2, 11, 0)
    else if (owed) this.remember(2, 8, -t.miss)
    else this.remember(2, this.outcome === 3 ? 9 : 7, t.payment)
    return left
  }
  snapshot(ticks: number) {
    return {
      people: this.people(ticks),
      tab: this.tab,
      firstAnswer: this.first - 1,
      referral: this.referral,
      rent: {
        dueDay: this.dueDay,
        amount: this.shared ? b.sharedRent : b.rent,
        debt: this.debt,
        shared: !!this.shared,
        grace: this.grace,
        status: outcomes[this.outcome],
      },
    }
  }
}

export function crowd(wasm: WeekEngine, ticks: number, seed: number, count = 12) {
  return Array.from({ length: count }, (_, i) => {
    const lane = i % 3
    const progress = wasm.district_pedestrian(
      ticks,
      seed,
      i,
      lane === 2 ? 6800 : 11000,
      b.pedestrianCmPerTick,
    )
    return {
      id: cast.length + i,
      lane,
      activity: 'Walking',
      progress: progress & 65535,
      xCm: (lane === 2 ? 15000 : 1600) + (progress & 65535),
      zCm: [4380, 5630, 4270][lane],
      direction: progress > 65535 ? -1 : 1,
    }
  })
}
