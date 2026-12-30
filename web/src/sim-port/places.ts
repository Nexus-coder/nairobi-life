import b from '../../../content/balance.json'
import type { Point } from '../input/move'
import route from '../../../content/deliveries.json'
import district from '../../../content/district.json'

export const doors = route.doors
export type Door = keyof typeof doors
export function isDoor(id: string): id is Door {
  return Object.hasOwn(doors, id)
}
const destinations = Object.fromEntries(
  Object.entries(doors).map(([id, g]) => [
    id,
    { x: g.x, z: g.z, inside: false, verb: 'deliver', label: 'Knock · ' + g.name },
  ]),
) as Record<Door, { x: number; z: number; inside: false; verb: 'deliver'; label: string }>

function spot(x: number, z: number, name: string) {
  return { x, z, name, inside: false, verb: 'talk', label: 'Talk' } as const
}
export const meetings = {
  counter: spot(83.6, 65.2, 'Dispatch'),
  crates: spot(76, 65, 'Dispatch crates'),
  stove: spot(68.3, 31, 'Kibanda'),
  stock: spot(195, 30, 'Market'),
  gate: spot(29, 21.5, 'Stima Court'),
  rounds: spot(43, 26, 'Duka la Jua'),
  water: spot(39.6, 24, 'Water drum'),
  class: spot(54, 42, 'Stage A'),
  supper: spot(62, 31, 'Kibanda'),
  rank: spot(45, 43, 'Stage A'),
  east: spot(185, 57, 'Stage B'),
  shelter: spot(72, 26, 'Kibanda lane'),
  westStop: spot(48, 41, 'Stage A'),
  eastStop: spot(178, 59, 'Stage B'),
}
export type Meeting = keyof typeof meetings
export function isMeeting(id: string | null): id is Meeting {
  return !!id && Object.hasOwn(meetings, id)
}
export const places = {
  ...meetings,
  ...destinations,
  market: { x: 200, z: 27.9, inside: false, verb: 'buy', label: 'Shop at the market' },
  drum: { x: 38, z: 24, inside: false, verb: 'fetch', label: 'Fetch water' },
  stageA: { ...district.route[2], inside: false, verb: 'board', label: 'Wave for K7 · Stage A' },
  stageB: { ...district.route[5], inside: false, verb: 'board', label: 'Wave for K7 · Stage B' },
  dispatch: { ...route.dispatch, inside: false, verb: 'accept', label: 'Talk to Baraka' },
  home: { x: 25, z: 20, inside: false, verb: 'enter', label: 'Enter bedsitter' },
  exit: { x: 25, z: 19.9, inside: true, verb: 'leave', label: 'Go outside' },
  mat: { x: 23.3, z: 16.5, inside: true, verb: 'sleep', label: 'Sleep on mat' },
  calendar: { x: 26.6, z: 14.2, inside: true, verb: 'check', label: 'Check calendar' },
  kibanda: { x: 65, z: 30, inside: false, verb: 'eat', label: 'Eat at Wanjiru’s' },
} as const
export type Place = keyof typeof places
export function promptAt(
  p: Point,
  inside: boolean,
  facing: number,
  people: readonly { node: Meeting | null }[] = [],
) {
  let selected: Place | null = null,
    best = -Infinity
  for (const key of Object.keys(places) as Place[]) {
    if (isMeeting(key) && !people.some((person) => person.node === key)) continue
    const g = places[key]
    if (g.inside !== inside) continue
    const x = g.x - p.x,
      z = g.z - p.z,
      d = Math.hypot(x, z)
    const alignment = (x * Math.sin(facing) + z * Math.cos(facing)) / (d || 1)
    if (d > b.reachCm / 100 || (d > 0.8 && alignment < 0.25)) continue
    const score = alignment - d * 0.1
    if (score > best) {
      selected = key
      best = score
    }
  }
  return selected
}
