import b from '../../../content/balance.json'
import orders from '../../../content/orders.json'

export type ShopEngine = {
  district_sale: (...args: number[]) => number
  district_wages: (...args: number[]) => number
  district_gear: (...args: number[]) => bigint
}
export const actions = [
  'pick',
  'add',
  'remove',
  'coin',
  'clear',
  'verify',
  'release',
  'decline',
] as const
export type Task = (typeof actions)[number]
export const shiftTicks = b.shop.minutes * b.ticksPerMinute
export const queueSize = orders.length
export function orderAt(seed: number, runs: number, served: number) {
  const offset = (seed + orders.length - 1 + runs * 3) % orders.length
  return orders[(served + offset) % orders.length]
}
export type Payslip = {
  earned: number
  served: number
  mistakes: number
  bonus: boolean
  rested: boolean
}
export class Shop {
  private start = 0 // elapsed tick + 1, zero means off duty
  private served = 0
  private mistakes = 0
  private sale = 0
  runs = 0
  constructor(private wasm: ShopEngine) {}
  get active() {
    return !!this.start
  }
  get end() {
    return this.start - 1 + shiftTicks
  }
  get complete() {
    return this.served === queueSize
  }
  begin(ticks: number) {
    this.start = ticks + 1
  }
  fields() {
    return [this.start, this.served, this.mistakes, this.sale, this.runs]
  }
  restore(data: number[], ticks: number, seed: number) {
    ;[this.start, this.served, this.mistakes, this.sale, this.runs] = data
    const order = orderAt(seed, this.runs, this.served)
    const { weight, change, checked } = this.tray()
    if (
      this.runs > Math.floor(ticks / shiftTicks) ||
      this.served > queueSize ||
      this.mistakes > 1000 ||
      (!this.active && (this.served || this.mistakes || this.sale)) ||
      (this.active &&
        (this.start - 1 < this.runs * shiftTicks ||
          this.start > ticks + 1 ||
          ticks > this.end ||
          (ticks - this.start + 1) % b.shop.speed)) ||
      this.sale > 16384 ||
      (this.complete && this.sale) ||
      weight > 10 ||
      (!order.scoops && weight) ||
      (checked && order.kind !== 'mobile') ||
      (change && (order.kind !== 'cash' || change > 500 || change % 10))
    )
      throw Error('Invalid shop save')
  }
  private tray() {
    const packed = Math.max(0, this.sale - 1)
    return {
      picked: !!this.sale,
      weight: packed % 16,
      change: (packed >> 4) & 511,
      checked: packed >= 8192,
    }
  }
  snapshot(ticks: number, seed: number) {
    if (!this.active) return null
    return {
      ...this.tray(),
      served: this.served,
      mistakes: this.mistakes,
      order: { ...orderAt(seed, this.runs, this.served) },
      remaining: this.end - ticks,
      done: this.complete || ticks >= this.end,
    }
  }
  task(seed: number, ticks: number, verb: Task, arg: number) {
    if (this.complete || ticks >= this.end) return 'Close the till'
    const o = orderAt(seed, this.runs, this.served)
    const action = actions.indexOf(verb)
    const next = this.wasm.district_sale(
      this.sale,
      action,
      verb === 'coin' ? b.shop.coins[arg] : arg,
      o.item,
      o.scoops,
      ['cash', 'mobile', 'credit'].indexOf(o.kind),
      Math.max(0, o.tender - o.price),
      +(o.paid ?? o.regular ?? false),
    )
    if (next < 0) return 'Check the order and scale first'
    if (next < 20000) {
      this.sale = next
      return
    }
    if (next !== 20000) this.mistakes = Math.min(1000, this.mistakes + 1)
    if (next === 20002) return 'Wrong item · try the shelf again'
    this.served++
    this.sale = 0
    if (next === 20001)
      return o.kind === 'cash'
        ? 'Incorrect change'
        : o.kind === 'mobile'
          ? 'Payment check missed'
          : 'Check the credit book'
  }
  close(cash: number, rested: boolean): Payslip | undefined {
    const total = this.wasm.district_wages(
      cash,
      this.served,
      queueSize,
      this.mistakes,
      +rested,
      b.shift,
      b.shop.bonus,
      b.shop.mistake,
      b.walletLimit,
    )
    if (total < 0) return
    const result = {
      earned: total - cash,
      served: this.served,
      mistakes: this.mistakes,
      bonus: this.complete && !this.mistakes && rested,
      rested,
    }
    this.start = this.served = this.sale = this.mistakes = 0
    this.runs++
    return result
  }
}
