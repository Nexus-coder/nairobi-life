import b from '../../../content/balance.json'
import { places } from './places'

export type TransitEngine = {
  district_service: (ticks: number, interval: number) => bigint
  district_weather: (...args: number[]) => number
  district_position: (elapsed: number, duration: number, distance: number) => number
  district_board: (phase: number, window: number, cash: number, fare: number, riding: number) => number
}
export type Stage = 'stageA' | 'stageB'
export function isStage(id: string | null): id is Stage {
  return id === 'stageA' || id === 'stageB'
}
export const otherStage = (id: Stage): Stage => (id === 'stageA' ? 'stageB' : 'stageA')
export const interval = b.matatuMinutes * b.ticksPerMinute
export const dwell = b.boardingMinutes * b.ticksPerMinute
export const travel = b.rideMinutes * b.ticksPerMinute
export const arrival = dwell + travel
export const stations = ['stageA', 'stageB'] as const
export function conditions(wasm: TransitEngine, ticks: number) {
  const minute = b.startMinute + Math.floor(ticks / b.ticksPerMinute)
  const code = wasm.district_weather(minute, b.rainDay, b.rainStart, b.rainEnd, b.peakStart, b.peakEnd)
  return {
    rain: code === 2,
    reason: ['Standard', 'Evening peak', 'Rain'][code],
    fare: [b.fare, b.peakFare, b.rainFare][code],
  }
}
export function service(wasm: TransitEngine, ticks: number) {
  const cycle = wasm.district_service(ticks, interval)
  const phase = Number(cycle & 0xffffffffn)
  const east = Number(cycle >> 32n)
  const wait = phase < dwell ? 0 : interval - phase
  const road = (places.stageB.x - places.stageA.x) * 100
  const offset = wasm.district_position(Math.max(0, phase - dwell), travel, road)
  return { phase, east, wait, offset, quote: conditions(wasm, ticks + wait) }
}
export type Service = ReturnType<typeof service>
export function onRoad(from: Stage, offset: number) {
  return from === 'stageA'
    ? { xCm: places.stageA.x * 100 + offset, zCm: 4750 }
    : { xCm: places.stageB.x * 100 - offset, zCm: 5250 }
}
export function wetPath(x: number, z: number) {
  return Math.abs(x - 140) < 15 && Math.abs(z - 92) < 3
}
