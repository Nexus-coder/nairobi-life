import type { Snapshot } from '../sim-port'
import type { Pin } from '../sim-port/delivery'
import { dreams, backgrounds } from '../sim-port/profile'
import b from '../../../content/balance.json'
type Act = (arg?: number) => void
export function Market({ snap, act }: { snap: Snapshot; act: Act }) {
  return (
    <>
      <p>
        Thursday rain starts at 15:00. Next rent is KSh {snap.rent.amount.toLocaleString('en-US')}{' '}
        on day {snap.rent.dueDay}.
      </p>
      <div className="options">
        {[
          {
            name: 'Mattress',
            price: b.market.mattress,
            detail: 'Sleep at +' + b.hourly.mattress + ' energy per hour',
            owned: snap.profile.mattress,
          },
          {
            name: 'Raincoat',
            price: b.market.raincoat,
            detail: 'Keep full speed on wet paths',
            owned: snap.profile.coat,
          },
          {
            name: b.meals[0].name,
            price: b.meals[0].price,
            detail: 'Eat now · +' + b.meals[0].gain + ' fullness',
            owned: false,
          },
        ].map(({ name, price, detail, owned }, i) => (
          <button
            key={name}
            disabled={owned || snap.money < price || (i === 2 && snap.fullness === 100)}
            onClick={() => act(i)}
          >
            <span>
              {name}
              <small>{detail}</small>
            </span>
            <b>{owned ? 'Owned' : 'KSh ' + price}</b>
          </button>
        ))}
      </div>
    </>
  )
}
export function Water({ snap, act }: { snap: Snapshot; act: Act }) {
  return (
    <>
      <p>Amina · “My class starts soon. Could you take this to our gate?”</p>
      <p>
        Carry one jerrican to the green door at Stima Court. You’ll need both hands. Walk home
        before working or boarding K7.
      </p>
      {snap.job && <p>Finish your deliveries first.</p>}
      <div className="options">
        <button disabled={!!snap.job || snap.profile.helped === snap.day} onClick={() => act(1)}>
          {snap.profile.helped === snap.day ? 'Already helped today' : 'Help Amina · Free'}
        </button>
        <button disabled={!!snap.job || snap.money < b.market.water} onClick={() => act(0)}>
          Fetch my water · KSh {b.market.water}
        </button>
      </div>
    </>
  )
}
export function Phone({ snap, guide }: { snap: Snapshot; guide: (id: Pin) => void }) {
  const p = snap.profile
  return (
    <>
      {p.name && (
        <div className="ticket">
          <small>{backgrounds[p.origin]}</small>
          <strong>
            {p.name} · {dreams[p.dream]}
          </strong>
        </div>
      )}
      <h2>Messages</h2>
      <p>
        {p.water
          ? 'Amina · The green gate is just west of the drum.'
          : p.tutorial === 1
            ? 'Mum · Find Mr Odhiambo at the green gate.'
            : snap.rent.debt
              ? 'Mr Odhiambo · Your calendar has the balance. Pay in parts if you need to.'
              : 'Baraka · I have parcels and a shift at my counter. Come down to the duka.'}
      </p>
      <div className="options">
        <button onClick={() => guide(snap.job ? null : 'dispatch')}>
          {snap.job ? 'Resume delivery' : 'Jobs · Dispatch and counter'} →
        </button>
        <button onClick={() => guide('market')}>Market · Gear and snacks →</button>
        <button onClick={() => guide('drum')}>Water drum · Help Amina →</button>
        <button onClick={() => guide('home')}>Stima Court · Calendar →</button>
      </div>
      <h2>Journal</h2>
      <p>
        {snap.deliveries} deliveries completed · {snap.shifts} shifts worked
        <br />
        {p.mattress ? 'Mattress' : 'Woven mat'}
        {p.coat ? ' · Raincoat' : ''}
        {p.helped ? ' · Helped Amina on day ' + p.helped : ''}
      </p>
      <p>
        Wallet · KSh {snap.money} · Food tab KSh {snap.tab}
        <br />
        Rent · {snap.rent.status} · KSh {snap.rent.debt} outstanding
      </p>
      {snap.people
        .filter((p) => p.fact)
        .map((person) => (
          <p key={person.id}>
            {person.name} · {person.fact} · Trust {person.trust}
          </p>
        ))}
      <p>
        K7 · {snap.transit.quote.reason} fare KSh {snap.transit.quote.fare}
      </p>
    </>
  )
}
