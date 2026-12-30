import { useState } from 'react'
import b from '../../../content/balance.json'
import type { Snapshot } from '../sim-port'
import { meetings } from '../sim-port/places'
import type { Pin } from '../sim-port/delivery'

type Guide = (id: Pin) => void
type Person = Snapshot['people'][number]
const money = (n: number) => 'KSh ' + n.toLocaleString('en-US')
const hour = (m: number) =>
  String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0')

export function Rent({ snap, pay, guide }: { snap: Snapshot; pay?: () => void; guide: Guide }) {
  const r = snap.rent
  return (
    <>
      <div className="ticket">
        <small>Stima Court · {r.shared ? 'Shared room' : 'Bedsitter'}</small>
        <strong>
          {r.status}
          {r.debt ? ' · ' + money(r.debt) + ' owed' : ''}
        </strong>
        <div className="earning">
          Day {r.dueDay} · {hour(b.rentMinute)} <b>{money(r.amount)} rent</b>
        </div>
        {r.grace > 0 && (
          <p>
            Mr Odhiambo gave you until day {r.grace} at {hour(b.rentMinute)}. Clear the balance by
            then to keep his trust.
          </p>
        )}
        {r.shared && (
          <p>
            Two missed bills. You now share the room at a lower rate. You keep your belongings and
            contacts.
          </p>
        )}
      </div>
      <p>
        Mr Odhiambo collects available cash automatically each week. A short payment adds one{' '}
        {money(b.lateFee)} fee. No interest.
      </p>
      {!!r.debt && (
        <>
          <p>
            Pay what you can at the calendar inside Stima Court. Baraka always has delivery work,
            even if you have no cash.
          </p>
          <div className="options">
            {pay && (
              <button disabled={!snap.money} onClick={pay}>
                Pay arrears · {money(Math.min(r.debt, snap.money))}
              </button>
            )}
            {!pay && !snap.inside && (
              <button onClick={() => guide('home')}>Go to Stima Court</button>
            )}
            <button onClick={() => guide(snap.job ? null : 'dispatch')}>
              {snap.job ? 'Resume delivery' : 'Find Baraka’s dispatch'}
            </button>
          </div>
        </>
      )}
    </>
  )
}
export function Directory({ snap, guide }: { snap: Snapshot; guide: Guide }) {
  return (
    <>
      <Rent snap={snap} guide={guide} />
      <h2>Neighbours</h2>
      <p>
        Choose someone to follow their marker. Greet them once a day to build trust. At{' '}
        {b.trust.favour}, Wanjiru offers food on credit and Mr Odhiambo gives {b.graceDays} days’
        grace.
      </p>
      <div className="options">
        {snap.people.map((person) => (
          <button key={person.id} disabled={!person.node} onClick={() => guide(person.node)}>
            <span>
              {person.name} · {person.activity}
              <small>{person.node ? meetings[person.node].name : 'Back at 06:00'}</small>
              {person.fact && <span className="memory">{person.fact}</span>}
            </span>
            <b>{person.trust}/100</b>
          </button>
        ))}
      </div>
      <p>
        Food tab · {money(snap.tab)} of {money(b.creditLimit)}.{' '}
        {snap.referral === 1
          ? 'Amina recommended you to Wanjiru.'
          : snap.referral
            ? 'Amina will tell Wanjiru about you tomorrow.'
            : ''}
      </p>
    </>
  )
}

export function Talk({
  snap,
  person,
  choose,
  guide,
}: {
  snap: Snapshot
  person: Person
  choose: (option: number) => void
  guide: Guide
}) {
  const [reply, setReply] = useState(-1)
  const [gloss, setGloss] = useState(false)
  const trusted = person.trust >= b.trust.favour
  const lines = [
    [
      'Sasa!',
      'How’s it going?',
      snap.firstAnswer < 0
        ? 'I’ve got a run for you at the counter.'
        : 'I remember your first plan. ' +
          (snap.firstAnswer ? 'Shortest route, right?' : 'Walk the glass over first, right?'),
      'There’s always a parcel run here. Come to the counter and I’ll set you up.',
    ],
    [
      'Karibu!',
      'Welcome!',
      person.node === 'stock'
        ? 'I’m picking up tomatoes. Back by eleven.'
        : 'The chai is hot. Take a seat by the bench.',
      trusted
        ? 'You can eat on deni. You have ' + money(b.creditLimit - snap.tab) + ' left on your tab.'
        : 'Come by a few times before I open a tab for you.',
    ],
    [
      'Habari?',
      'How are you?',
      'I keep the keys at Stima Court. Check the calendar inside for your balance.',
      snap.rent.grace
        ? 'We agreed on day ' + snap.rent.grace + '.'
        : trusted
          ? 'If you’re short next time, I’ll give you three days to catch up.'
          : 'Let’s get to know each other before we talk about extra time.',
    ],
    [
      'Niaje?',
      'What’s up?',
      snap.referral === 1 ? 'I told Wanjiru about you.' : 'I’ll put in a good word with Wanjiru.',
      'Try Wanjiru’s bench before ten. She heads to the market for an hour.',
    ],
    [
      'Poa?',
      'All good?',
      snap.weather === 'rain'
        ? 'Watch the flooded path today.'
        : 'I know a free way across the channel.',
      'Head south along the bank. The footbridge is free, even in the rain.',
    ],
    [
      'Twende!',
      'Let’s go!',
      'Keep your parcel close. K7 leaves every half hour.',
      'The next fare is ' +
        money(snap.transit.quote.fare) +
        '. ' +
        snap.transit.quote.reason +
        ' rate.',
    ],
  ][person.id]
  const to = (
    [
      'dispatch',
      'kibanda',
      'home',
      'kibanda',
      'dispatch',
      person.node === 'eastStop' ? 'stageB' : 'stageA',
    ] as const
  )[person.id]
  const way = {
    dispatch: 'Baraka’s counter south of the road',
    kibanda: 'the bench north of the road',
    home: 'the green door at Stima Court',
    stageA: 'the Stage A sign',
    stageB: 'the Stage B sign',
  }[to]
  return (
    <>
      <small>
        {person.activity} · Trust {person.trust}/100
      </small>
      <div className="speech">
        <button className="clear" onClick={() => setGloss(!gloss)}>
          {lines[0]}
        </button>{' '}
        {gloss ? lines[1] : <em>Tap to translate</em>}
        <p>
          {reply === 1
            ? 'Look for ' + way + '. I’ll mark it for you.'
            : reply === 2
              ? lines[3]
              : reply === 0
                ? lines[2]
                : 'What’s on your mind?'}
        </p>
      </div>
      {person.fact && <p>{person.fact}</p>}
      <div className="options">
        {reply === 1 && <button onClick={() => guide(to)}>Show me the way →</button>}
        {['Greet and chat', 'Ask the way', 'Ask a favour'].map(
          (label, i) =>
            reply !== i && (
              <button
                key={i}
                onClick={() => {
                  choose(i)
                  setReply(i)
                }}
              >
                {label}
                {i === 0 && !person.chatted ? ' · +' + b.trust.chat + ' trust' : ''}
              </button>
            ),
        )}
      </div>
    </>
  )
}

export function Meals({
  snap,
  interact,
  guide,
}: {
  snap: Snapshot
  interact: (arg?: number, verb?: 'credit' | 'repay') => void
  guide: Guide
}) {
  const [credit, setCredit] = useState(false)
  const owner = snap.people[1]
  if (owner.node !== 'stove')
    return (
      <>
        <p>Wanjiru serves from 06:00 to 21:00 and buys stock from 10:00 to 11:00.</p>
        {owner.node && (
          <button className="work" onClick={() => guide(owner.node)}>
            Find Wanjiru at the market →
          </button>
        )}
      </>
    )
  return (
    <>
      <p>
        Fullness {snap.fullness}% · Wanjiru’s trust {owner.trust}/100
      </p>
      <div className="options">
        {b.meals.map((meal, i) => (
          <button
            key={meal.name}
            disabled={
              (credit ? b.creditLimit - snap.tab : snap.money) < meal.price || snap.fullness === 100
            }
            onClick={() => interact(i, credit ? 'credit' : undefined)}
          >
            <span>
              {meal.name}
              <small>+{meal.gain} fullness</small>
            </span>
            <b>
              {credit ? 'Tab · ' : ''}
              {money(meal.price)}
            </b>
          </button>
        ))}
      </div>
      <p>
        Deni (food credit) · {money(snap.tab)} owed of {money(b.creditLimit)}. Available at{' '}
        {b.trust.favour} trust.
      </p>
      <footer>
        {owner.trust >= b.trust.favour && (
          <button onClick={() => setCredit(!credit)}>
            {credit ? 'Use cash' : 'Eat on credit'}
          </button>
        )}
        {snap.tab > 0 && (
          <button disabled={!snap.money} onClick={() => interact(undefined, 'repay')}>
            Pay tab · {money(Math.min(snap.tab, snap.money))}
          </button>
        )}
      </footer>
    </>
  )
}
