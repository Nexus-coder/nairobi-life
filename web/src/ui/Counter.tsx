import type { Snapshot } from '../sim-port'
import { queueSize, type Task } from '../sim-port/shop'
import b from '../../../content/balance.json'

export type Operate = (verb: Task | 'shift' | 'close', arg?: number) => void

// These touch surfaces coincide with the shelf, scale, drawer and handset
// in the orthographic work camera. The world continues ticking during a sale.
export function Counter({
  shift,
  operate,
  pause,
  message,
}: {
  shift: NonNullable<Snapshot['shop']>
  operate: Operate
  pause: () => void
  message: string
}) {
  const { order: o, weight, picked, change, checked, served, done } = shift
  const weighed = weight === o.scoops
  const seconds = Math.ceil((shift.remaining * b.stepMs) / (b.shop.speed * 1000))
  const ready = picked && weighed && !done
  const mobile = o.kind === 'mobile',
    credit = o.kind === 'credit'
  const note = credit
    ? o.regular
      ? 'Credit book · Paid on time twice'
      : 'Credit book · Two unpaid tabs'
    : mobile
      ? checked
        ? o.paid
          ? 'Chapaa · Payment received'
          : 'Chapaa · No payment'
        : '“I sent it.” Check the shop phone.'
      : 'Paid KSh ' + o.tender + ' · Change on tray ' + change
  return (
    <section className="counter">
      <div className="rushHead">
        <div>
          <small>
            Baraka’s duka · {served}/{queueSize} served
          </small>
          <strong>
            {done
              ? 'Close the till'
              : o.name +
                ' · ' +
                (o.scoops ? o.scoops * b.shop.scoopGrams + ' g ' : '') +
                b.shop.products[o.item] +
                ' · KSh ' +
                o.price}
          </strong>
        </div>
        <div className="timeLeft">
          <small>{shift.mistakes ? '−KSh ' + shift.mistakes * b.shop.mistake : 'Rush'}</small>
          {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}
        </div>
        <button onClick={pause} aria-label="Pause shift">
          Ⅱ
        </button>
      </div>
      {!done &&
        b.shop.products.map((name, i) => (
          <button
            key={name}
            className="shelf"
            style={{ left: 8.25 + 14.6875 * i + '%' }}
            disabled={picked}
            onClick={() => operate('pick', i)}
            aria-label={'Pick ' + name}
          >
            <span>{name}</span>
          </button>
        ))}
      {picked && !done && o.scoops > 0 && (
        <div className="scale">
          <div className="dial">
            <i style={{ width: weight * 10 + '%' }} />
            <b style={{ left: o.scoops * 10 + '%' }} />
          </div>
          <button disabled={!weight} onClick={() => operate('remove')} aria-label="Remove scoop">
            −
          </button>
          <b>{weight * b.shop.scoopGrams} g</b>
          <button disabled={weight === 10} onClick={() => operate('add')} aria-label="Add scoop">
            +
          </button>
        </div>
      )}
      {ready && o.kind === 'cash' && (
        <>
          {b.shop.coins.map((n, i) => (
            <button
              key={n}
              className="coin"
              style={{ left: 38.44 + 9.125 * i + '%' }}
              aria-label={'Give ' + n}
              onClick={() => operate('coin', i)}
            >
              {n}
            </button>
          ))}
          <button className="handset" onClick={() => operate('clear')}>
            Reset change
          </button>
        </>
      )}
      {ready && mobile && (
        <button className="handset" disabled={checked} onClick={() => operate('verify')}>
          {checked ? 'Checked ✓' : 'Check phone'}
        </button>
      )}
      <div className="rushFoot">
        <div aria-live="polite">
          {message ||
            (done
              ? served === queueSize
                ? 'Queue clear · collect your pay'
                : 'Time’s up · collect partial pay'
              : !picked
                ? 'Tap the order on the shelf.'
                : !weighed
                  ? 'Match the gold line on the scale.'
                  : note)}
        </div>
        {done ? (
          <button className="primary" onClick={() => operate('close')}>
            Collect wages
          </button>
        ) : (
          ready && (
            <>
              {(mobile || credit) && <button onClick={() => operate('decline')}>Decline</button>}
              <button className="primary" onClick={() => operate('release')}>
                {credit ? 'Allow credit' : 'Hand over'}
              </button>
            </>
          )
        )}
      </div>
    </section>
  )
}
