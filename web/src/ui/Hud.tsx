import { useEffect, useRef } from 'react'
import world from '../../../content/district.json'
import type { Box, Point } from '../input/move'
import type { Snapshot } from '../sim-port'
import {
  isStage,
  otherStage,
  arrival,
  dwell,
  wetPath,
  stations,
  onRoad,
  type Service,
} from '../sim-port/transit'

import { places, type Place, type Door } from '../sim-port/places'
import { waypoint, type Pin, type Receipt } from '../sim-port/delivery'
import b from '../../../content/balance.json'
const paths = {
  rain: 'M6 14a4 4 0 0 1 0-8 6 6 0 0 1 11 1 3.5 3.5 0 1 1 1 7M8 16l-2 4m7-4-2 4m7-4-2 4',
  sun: 'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5 M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0',
  pin: 'M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  map: 'M3 5l6-2 6 3 6-2v15l-6 2-6-3-6 2zM9 3v15M15 6v15',
  pause: 'M8 5v14M16 5v14',
  flag: 'M5 21V4c5-4 9 4 15 0v10c-6 4-10-4-15 0',
  mouse: 'M5 10a7 7 0 0 1 14 0v4a7 7 0 0 1-14 0zM12 7v3',
}
function Icon({ name }: { name: keyof typeof paths }) {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={name === 'pause' ? 4 : 2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d={paths[name]} />
    </svg>
  )
}
function MapView({
  service,
  pin,
  boxes,
  p,
  visited,
  yaw,
  full = false,
}: {
  service: Service
  pin: Pin
  boxes: Box[]
  p: Point
  visited: number
  yaw: number
  full?: boolean
}) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current!,
      ctx = canvas.getContext('2d')!
    const scale = full ? 4 : 5
    ctx.setTransform(scale, 0, 0, scale, full ? 0 : 160 - p.x * scale, full ? 0 : 160 - p.z * scale)
    ctx.fillStyle = '#b38d5d'
    ctx.fillRect(-50, -50, 350, 210)
    ctx.fillStyle = '#f9d99e'
    ctx.fillRect(0, 0, 240, 100)
    ctx.fillStyle = '#8c806f'
    ctx.fillRect(0, 45, 240, 10)
    ctx.fillStyle = '#fff4c9'
    ctx.fillRect(137, 90, 6, 4)
    for (let i = 0; i < 240; i += 6) ctx.fillRect(i, 49.8, 3, 0.4)
    for (const box of boxes) {
      if (box.w < 1 || box.d < 1) continue
      ctx.fillStyle = box.h ? '#bb825c' : '#399da3'
      ctx.fillRect(box.x - box.w / 2, box.z - box.d / 2, box.w, box.d)
      if (box.h) {
        ctx.fillStyle = '#dca16b'
        ctx.fillRect(box.x - box.w / 2 + 0.5, box.z - box.d / 2 + 0.5, box.w - 1, box.d - 1)
      }
    }
    const goal = waypoint(p, pin) ?? world.route[visited]
    if (goal) {
      ctx.beginPath()
      ctx.setLineDash([1, 1])
      ctx.moveTo(p.x, p.z)
      ctx.lineTo(goal.x, goal.z)
      if (pin && goal !== places[pin]) {
        ctx.lineTo(140, 92)
        ctx.lineTo(places[pin].x, places[pin].z)
      }
      ctx.strokeStyle = '#86451b'
      ctx.lineWidth = 0.65
      ctx.stroke()
      ctx.setLineDash([])
    }
    world.route.forEach((g, i) => {
      if (!full && (pin || i !== visited)) return
      ctx.fillStyle = i === visited ? '#ffcd31' : i < visited ? '#65d6ac' : '#fff7dd'
      ctx.beginPath()
      ctx.arc(g.x, g.z, full ? 4 : 2.4, 0, 7)
      ctx.fill()
      ctx.strokeStyle = '#222929'
      ctx.lineWidth = 0.55
      ctx.stroke()
      if (full) {
        ctx.fillStyle = '#222929'
        ctx.textAlign = 'center'
        ctx.font = 'bold 5px Arial'
        ctx.fillText(String(i + 1), g.x, g.z + 1.75)
      }
    })
    if (full) {
      for (const stop of [places.stageA, places.stageB]) {
        ctx.fillStyle = '#153943'
        ctx.fillRect(stop.x - 6, stop.z - 11, 12, 6)
        ctx.fillStyle = '#ffdc61'
        ctx.font = 'bold 4px Arial'
        ctx.fillText('K7 ' + stop.name.slice(-1), stop.x, stop.z - 6.5)
      }
    }
    if (pin) {
      ctx.fillStyle = '#ffcd31'
      ctx.fillRect(places[pin].x - 2, places[pin].z - 2, 4, 4)
      ctx.strokeRect(places[pin].x - 2, places[pin].z - 2, 4, 4)
    }
    if (service.phase < arrival)
      stations.forEach((stage, i) => {
        const van = onRoad(stage, service.offset)
        ctx.fillStyle = i ^ service.east ? '#087e89' : '#ad2566'
        ctx.fillRect(van.xCm / 100 - 2.8, van.zCm / 100 - 1.1, 5.6, 2.2)
      })
    ctx.translate(p.x, p.z)
    ctx.rotate(-yaw)
    ctx.beginPath()
    ctx.moveTo(0, 3.8)
    ctx.lineTo(2.6, -2.8)
    ctx.lineTo(0, -1.7)
    ctx.lineTo(-2.6, -2.8)
    ctx.closePath()
    ctx.fillStyle = '#146e70'
    ctx.fill()
    ctx.strokeStyle = 'white'
    ctx.lineWidth = 0.6
    ctx.stroke()
  })
  return (
    <canvas
      aria-label="District map, north is up"
      ref={ref}
      width={full ? 960 : 320}
      height={full ? 400 : 320}
    />
  )
}

const titles = {
  stage: 'K7 · Stima Express',
  offer: 'A run for Baraka',
  pay: 'Delivery complete',
  finish: 'You made it!',
  map: 'District map',
  pause: 'Paused',
  mat: 'Sleep on the mat',
  calendar: 'Rent calendar',
  kibanda: 'Wanjiru’s kibanda',
  reset: 'Start over?',
  import: 'Load backup?',
}
export type Panel = keyof typeof titles | null
const clock = (m: number) => pad(Math.floor(m / 60) % 24) + ':' + pad(m % 60)
type Props = {
  transit: (verb: 'wait' | 'board' | 'skip') => void
  windowSeat: boolean
  changeView: () => void
  receipt: Receipt | null
  knocked: Door | null
  backup: () => void
  loadFile: (file: File) => void
  replace: () => void
  active: Place | null
  interact: (arg?: number) => void
  pin: Pin
  guide: (id: Pin) => void
  message: string
  snap: Snapshot
  boxes: Box[]
  p: Point
  yaw: number
  panel: Panel
  open: (panel: Panel) => void
  restart: () => void
  stats: string
}
const pad = (n: number) => String(n).padStart(2, '0')
export function Hud({
  transit,
  windowSeat,
  changeView,
  receipt,
  knocked,
  snap,
  boxes,
  p,
  yaw,
  panel,
  open,
  restart,
  stats,
  active,
  interact,
  pin,
  guide,
  message,
  backup,
  loadFile,
  replace,
}: Props) {
  const file = useRef<HTMLInputElement>(null)
  const { visited, minute, day } = snap,
    goal = world.route[visited]
  const mapProps = { boxes, p, yaw, visited, pin, service: snap.transit }
  const job = snap.job
  const { quote, phase, wait } = snap.transit
  const riding = snap.riding
  const nearest = p.x < 140 ? 'stageA' : 'stageB'
  const rain = snap.weather === 'rain'
  const stagePin = isStage(pin)
  const waitMinutes = Math.ceil(wait / b.ticksPerMinute)
  const departure = clock(
    minute +
      Math.floor(
        ((snap.ticks % b.ticksPerMinute) + wait + (wait ? dwell : dwell - phase)) / b.ticksPerMinute,
      ),
  )
  const parcel = job?.remaining.find((d) => d.id === pin) ?? job?.remaining[0]
  const left = job ? Math.ceil((job.deadline - snap.ticks) / b.ticksPerMinute) : 0
  const fragile = job?.stops[0]
  const dispatchLabel = !job
    ? 'Talk to Baraka'
    : job.lifted < 3
      ? 'Lift parcel ' + (job.lifted + 1) + ' of 3'
      : job.remaining.length
        ? 'Ask Baraka'
        : 'Collect pay'
  return (
    <>
      <div className="time glass">
        <Icon name={rain ? 'rain' : 'sun'} />
        {pad(Math.floor(minute / 60))}:{pad(minute % 60)}
        <span>Day {day}</span>
      </div>
      <div className="place">
        <Icon name="pin" />{' '}
        {riding ? 'K7 · Stima Express' : snap.inside ? 'Stima Court' : 'Mtaa wa Stima'}
      </div>
      <nav>
        <button aria-label="District map" onClick={() => open('map')}>
          <Icon name="map" />
        </button>
        <button aria-label="Pause" onClick={() => open('pause')}>
          <Icon name="pause" />
        </button>
      </nav>
      <section className="wallet glass">
        <b>KSh {snap.money.toLocaleString('en-US')}</b>
        {rain && <small>Rain · KSh {b.rainFare}</small>}
        {(
          [
            ['Energy', snap.energy],
            ['Fullness', snap.fullness],
          ] as const
        ).map(([name, value]) => (
          <div key={name} className={value < b.low ? 'low' : ''}>
            <span>
              {name} <em>{value}%</em>
            </span>
            <div className="meter">
              <div style={{ width: value + '%' }} />
            </div>
          </div>
        ))}
      </section>
      <section className="mission glass">
        {riding ? (
          <>
            <small>K7 • On board</small>
            <strong>To {places[otherStage(riding)].name}</strong>
            <div className="meter">
              <div style={{ width: (100 * (phase - dwell)) / (arrival - dwell) + '%' }} />
            </div>
            <span>{Math.ceil((arrival - phase) / b.ticksPerMinute)} min to arrival</span>
          </>
        ) : snap.inside ? (
          <>
            <small>Stima Court</small>
            <strong>Your bedsitter</strong>
            <span>Mat · Calendar · Exit</span>
          </>
        ) : job && pin !== 'home' && pin !== 'kibanda' && !stagePin ? (
          <div className="delivery">
            <small>
              Run {job.run} <b>{parcel ? (left > 0 ? left + ' min left' : 'Late') : '3 / 3'}</b>
            </small>
            <strong>
              {job.lifted < 3
                ? 'Lift all three · ' + job.lifted + '/3'
                : !parcel
                  ? 'Return to Baraka'
                  : parcel.name + ' · ' + parcel.landmark}
            </strong>
            {parcel && job.lifted === 3 && (
              <span>
                {pin && waypoint(p, pin) !== places[pin] ? 'Via footbridge · ' : ''}
                {job.remaining.length} left
              </span>
            )}
            {fragile?.picked && !fragile.delivered && (
              <div className="risk">
                {job.damaged
                  ? 'Glass damaged'
                  : job.shake
                    ? 'Glass rattling · walk!'
                    : 'Fragile glass · walk'}
                <div className="meter">
                  <div style={{ width: (100 * job.shake) / b.fragileJogTicks + '%' }} />
                </div>
              </div>
            )}
            {pin && waypoint(p, pin) !== places[pin] && (
              <button className="work" onClick={() => guide(nearest)}>
                Find K7 · KSh {quote.fare} →
              </button>
            )}
            {parcel && job.lifted === 3 && (
              <button className="clear" onClick={() => open('map')}>
                Parcels & route
              </button>
            )}
          </div>
        ) : pin ? (
          <>
            <small>
              <Icon name="pin" /> Directions
            </small>
            <strong>
              {stagePin
                ? places[pin].name + ' · K7'
                : pin === 'home'
                  ? 'Stima Court • Home'
                  : pin === 'dispatch'
                    ? 'Baraka’s dispatch'
                    : 'Wanjiru’s kibanda'}
            </strong>
            {stagePin && (
              <p>
                {quote.reason} · KSh {quote.fare}
                <br /> {wait ? 'Arrives in ' + waitMinutes + ' min' : 'Boarding until ' + departure}
              </p>
            )}
            <button className="clear" onClick={() => guide(null)}>
              {job ? 'Return to delivery' : 'Return to estate walk'}
            </button>
          </>
        ) : (
          <>
            <small>
              <Icon name="flag" /> Estate walk{' '}
              <b>
                {visited} / {world.route.length}
              </b>
            </small>
            <strong>{goal ? 'Find ' + goal.name : 'Walk complete'}</strong>
            <div className="progress">
              {world.route.map((g, i) => (
                <i key={g.name} className={i < visited ? 'done' : i === visited ? 'current' : ''} />
              ))}
            </div>
            <button className="work" onClick={() => guide('dispatch')}>
              Find work · Baraka’s duka <b>→</b>
            </button>
          </>
        )}
      </section>
      {!snap.inside && (
        <button className="mini" aria-label="Open route" onClick={() => open('map')}>
          <MapView {...mapProps} />
          <b>N</b>
        </button>
      )}
      <div id="marker" hidden={!!riding || snap.inside || (!goal && !pin) || !!active}>
        <span id="meters" />
        <div>
          <Icon name="pin" />
        </div>
      </div>
      {riding ? (
        <div className="trip">
          <button onClick={changeView}>{windowSeat ? 'Chase view' : 'Look outside'}</button>
          <button onClick={() => transit('skip')}>Skip ride →</button>
        </div>
      ) : active && !snap.rest ? (
        <button className="action" onClick={() => interact()}>
          <kbd>E</kbd>
          {active === 'dispatch'
            ? dispatchLabel
            : knocked && parcel
              ? 'Give ' + parcel.name + '’s parcel'
              : places[active].label}
        </button>
      ) : (
        <>
          <aside className="glass">
            <kbd>W A S D</kbd> Move <kbd>Shift</kbd> Jog{' '}
            {!snap.inside && (
              <>
                <Icon name="mouse" /> Drag to look
              </>
            )}
          </aside>
          <aside className="touch glass">
            {snap.inside ? 'Slide left stick to move' : 'Left stick to move · Drag right to look'}
          </aside>
        </>
      )}
      {(message ||
        snap.rest > 0 ||
        !snap.canJog ||
        snap.fullness < b.low ||
        (rain && wetPath(p.x, p.z))) && (
        <div className="notice glass" role="status">
          {snap.rest
            ? 'Exhausted · resting for an hour'
            : message ||
              (rain && wetPath(p.x, p.z)
                ? 'Flooded path · slower footing'
                : !snap.canJog
                  ? 'Too tired to jog · sleep at home'
                  : 'Hungry · energy drains twice as fast')}
        </div>
      )}
      {stats && <output>{stats}</output>}
      {panel && (
        <div className="veil">
          <article role="dialog" aria-modal aria-label={titles[panel]}>
            <small>
              Day {day} • {clock(minute)} • KSh {snap.money.toLocaleString('en-US')}
            </small>
            <h1>{titles[panel]}</h1>
            {panel === 'stage' && isStage(active) ? (
              <>
                <p>
                  Dee · “
                  {active === 'stageA'
                    ? 'East bank! Stage B, near the market!'
                    : 'West bank! Stage A, Stima Court!'}
                  ”
                </p>
                <div className="ticket">
                  <small>
                    {places[active].name} → {places[otherStage(active)].name}
                  </small>
                  <strong>{wait ? 'Next K7 in ' + waitMinutes + ' min' : 'Boarding now'}</strong>
                  <span>
                    Departs {departure} · {b.rideMinutes} min ride
                  </span>
                  <p className="earning">
                    {quote.reason} fare <b>KSh {quote.fare}</b>
                  </p>
                  {job && parcel && (
                    <span>
                      Delivery · {left > 0 ? left + ' min left' : 'late'} · arrives at{' '}
                      {clock(
                        minute +
                          Math.floor(
                            ((snap.ticks % b.ticksPerMinute) +
                              wait +
                              (wait ? arrival : arrival - phase)) /
                              b.ticksPerMinute,
                          ),
                      )}
                    </span>
                  )}
                </div>
                <p>
                  Waiting and travel use game time. Your parcels stay with you. Walking via the
                  footbridge is free.
                </p>
                <div className="options">
                  {wait ? (
                    <button onClick={() => transit('wait')}>Wait for K7 · {waitMinutes} min</button>
                  ) : (
                    <button disabled={snap.money < quote.fare} onClick={() => transit('board')}>
                      {snap.money < quote.fare
                        ? 'Not enough cash'
                        : 'Pay Dee and board · KSh ' + quote.fare}
                    </button>
                  )}
                </div>
              </>
            ) : panel === 'offer' ? (
              <>
                <p>
                  “Three parcels, one across the channel. The red tape means glass. How will you handle
                  the run?”
                </p>
                <p>
                  Lift each box here. Deliver in any order within {b.deliveryMinutes} game minutes, then
                  come back. Earn KSh {b.parcel + (rain ? b.rainParcelBonus : 0)} each{' '}
                  {rain ? 'including rain pay ' : ''}plus a KSh {b.tip} tip for a clean run with energy
                  to spare.
                </p>
                <p>
                  Jogging for {(b.fragileJogTicks * b.stepMs) / 1000} seconds breaks the glass. Late or
                  damaged parcels lose KSh {b.parcelPenalty} each.
                </p>
                <div className="options">
                  <button onClick={() => interact(0)}>“I’ll walk the glass over first.”</button>
                  <button onClick={() => interact(1)}>“I’ll plan the shortest route.”</button>
                </div>
              </>
            ) : panel === 'pay' && receipt ? (
              <>
                <p>
                  Baraka ·{' '}
                  {receipt.tip
                    ? '“Everything arrived safely. Keep the tip!”'
                    : !receipt.rested
                      ? '“Take a rest before the next run.”'
                      : '“Watch the clock and the glass next time.”'}
                </p>
                {receipt.job.stops.map((d) => (
                  <p className="earning" key={d.id}>
                    <span>
                      {d.name} ·{' '}
                      {d.late && d.damaged
                        ? 'late and damaged'
                        : d.late
                          ? 'late'
                          : d.damaged
                            ? 'damaged'
                            : 'on time'}
                    </span>
                    <b>KSh {receipt.job.rate - (d.late || d.damaged ? b.parcelPenalty : 0)}</b>
                  </p>
                ))}
                <p className="earning">
                  Tip <b>KSh {receipt.tip}</b>
                </p>
                <h2 className="earning">
                  Total pay <b>KSh {receipt.pay}</b>
                </h2>
                <p>
                  Baraka noticed your {receipt.job.answer ? 'route planning' : 'careful approach'}.
                  Another run is available at the counter.
                </p>
              </>
            ) : panel === 'import' ? (
              <p>This backup will replace the current game on this browser.</p>
            ) : panel === 'reset' ? (
              <p>Replace your local save and start day 1 with fresh cash and needs?</p>
            ) : panel === 'calendar' ? (
              <p>
                Rent is KSh {b.rent.toLocaleString('en-US')} on day {b.rentDay}. You have KSh{' '}
                {snap.money.toLocaleString('en-US')}. Rent collection arrives in M5.
              </p>
            ) : panel === 'kibanda' ? (
              <>
                <p>Fullness {snap.fullness}% · Sit down for a bite.</p>
                <div className="options">
                  {b.meals.map((meal, i) => (
                    <button
                      key={meal.name}
                      disabled={snap.money < meal.price || snap.fullness === 100}
                      onClick={() => interact(i)}
                    >
                      <span>
                        {meal.name}
                        <small>+{meal.gain} fullness</small>
                      </span>
                      <b>KSh {meal.price}</b>
                    </button>
                  ))}
                </div>
                {snap.money < b.meals[0].price && <p>Not enough cash.</p>}
              </>
            ) : panel === 'mat' ? (
              <>
                <p>
                  Energy {snap.energy}% · Gain {b.hourly.mat} energy and lose {b.hourly.hunger} fullness
                  per hour. Sleeping saves your progress.
                </p>
                <div className="options">
                  {Array.from(new Set([120, 480, (b.startMinute - minute + 1440) % 1440 || 1440])).map(
                    (duration) => (
                      <button key={duration} onClick={() => interact(duration)}>
                        <span>
                          Sleep {Math.floor(duration / 60)}h {duration % 60 || ''}
                          {duration % 60 ? 'm' : ''}
                        </span>
                        <b>
                          Day {day + Math.floor((minute + duration) / 1440)} · {clock(minute + duration)}
                        </b>
                      </button>
                    ),
                  )}
                </div>
              </>
            ) : panel === 'map' ? (
              <>
                <MapView {...mapProps} full />
                {!riding && (
                  <button className="work" onClick={() => guide(nearest)}>
                    Find K7 · {places[nearest].name} · KSh {quote.fare} →
                  </button>
                )}
                <p>
                  K7 every {b.matatuMinutes} min · KSh {b.fare} regular, {b.peakFare} peak, {b.rainFare}{' '}
                  rain. Thursday rain {clock(b.rainStart)}–{clock(b.rainEnd)}.
                </p>
                <footer>
                  {!snap.inside && <button onClick={() => guide('home')}>Guide home</button>}
                  <button onClick={() => guide('kibanda')}>Find food</button>
                  <button onClick={() => guide(job ? null : 'dispatch')}>
                    {job ? 'Delivery' : 'Find work'}
                  </button>
                </footer>
                {job ? (
                  <>
                    <p>
                      Choose the next label here or press Q while walking. Knock at the named door, then
                      hand over the matching parcel.
                    </p>
                    <div className="options">
                      {job.stops.map((d) => (
                        <button
                          key={d.id}
                          disabled={d.delivered || job.lifted < 3}
                          onClick={() => guide(d.id)}
                        >
                          <span>
                            {d.name} · {d.landmark}
                            <small>
                              {d.fragile ? 'Glass • ' : ''}
                              {d.x > 140 ? 'East bank' : 'West bank'}
                            </small>
                          </span>
                          <b>
                            {d.delivered
                              ? 'Delivered'
                              : !d.picked
                                ? 'At counter'
                                : d.id === pin
                                  ? 'Tracking'
                                  : 'Select'}
                          </b>
                        </button>
                      ))}
                    </div>
                  </>
                ) : (
                  <ol>
                    {world.route.map((g, i) => (
                      <li key={g.name} className={i === visited ? 'active' : ''}>
                        {i < visited ? '✓ ' : ''}
                        {g.name}
                      </li>
                    ))}
                  </ol>
                )}
                <p>
                  North is up. The dotted line points to your next stop. Cross the channel at the
                  southern footbridge.
                </p>
              </>
            ) : panel === 'finish' ? (
              <p>
                All seven landmarks visited in {Math.floor(snap.walkTicks / 600)}m{' '}
                {pad(Math.floor(snap.walkTicks / 10) % 60)}s. You can keep exploring or try for a faster
                walk.
              </p>
            ) : (
              <>
                <p>
                  Use the map to find food or home. Face the door, mat, calendar or bench within two
                  metres and press E or tap the gold action.
                </p>
                <p>{message || 'Progress saves automatically on this browser.'}</p>
                <input
                  hidden
                  ref={file}
                  type="file"
                  accept=".json"
                  onChange={(e) => {
                    const f = e.currentTarget.files?.[0]
                    if (f) loadFile(f)
                    e.currentTarget.value = ''
                  }}
                />
                <footer>
                  <button onClick={backup}>Export save</button>
                  <button onClick={() => file.current?.click()}>Import save</button>
                </footer>
                <p>
                  Move with WASD or arrows. Hold Shift to jog. Drag to turn. Press M for the map and Esc
                  to pause.
                </p>
                <p>
                  On touchscreens, slide on the left to move, push farther to jog and drag on the right
                  to look around.
                </p>
              </>
            )}
            <footer>
              <button autoFocus onClick={() => open(null)}>
                {panel === 'finish'
                  ? 'Keep exploring'
                  : panel === 'reset' || panel === 'import'
                    ? 'Cancel'
                    : 'Resume'}
              </button>
              {(panel === 'pause' || panel === 'finish') && (
                <button onClick={() => open('reset')}>Restart game</button>
              )}
              {panel === 'reset' && <button onClick={restart}>Replace save</button>}
              {panel === 'import' && <button onClick={replace}>Load backup</button>}
            </footer>
          </article>
        </div>
      )}
    </>
  )
}
