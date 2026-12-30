import { useState } from 'react'
import { shirts, tones, dreams, backgrounds, contacts, validName } from '../sim-port/profile'

export function Start({
  begin,
  preview,
}: {
  begin: (name?: string, look?: number) => void
  preview: (look: number) => void
}) {
  const [name, setName] = useState('')
  const [look, setLook] = useState(0)
  const [step, setStep] = useState(0)
  function pick(bit: number, n: number) {
    const value = (look & ~(3 << bit)) | (n << bit)
    setLook(value)
    preview(value)
  }
  return (
    <section className="intro">
      <div className="introCard">
        <small>
          <span className="routeTag">K7</span> Mtaa wa Stima · District 01
        </small>
        {!step ? (
          <>
            <h1>
              Nairobi
              <br />
              <em>Life</em>
            </h1>
            <p>One bag. KSh 1,500. Seven days until rent.</p>
            <button
              className="primary"
              onClick={() => {
                setStep(1)
                preview(0)
              }}
            >
              Start my story →
            </button>
            <button className="quick" onClick={() => begin()}>
              Quick start · estate walk
            </button>
          </>
        ) : (
          <>
            <h2>{step === 1 ? 'Make your character' : 'A new beginning'}</h2>
            {step === 1 ? (
              <>
                <label>
                  Name{' '}
                  <input
                    placeholder="Your name"
                    maxLength={22}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </label>
                {name && !validName(name.trim()) && (
                  <p>Use a shorter name with letters, spaces, apostrophes or hyphens.</p>
                )}
                {[
                  [0, 'Shirt', shirts],
                  [2, 'Skin', tones],
                  [4, 'Hair', ['Curls', 'Cap', 'Bun']],
                  [6, 'Build', ['Classic', 'Tall', 'Broad']],
                ].map((row) => {
                  const [bit, label, choices] = row as [number, string, string[]]
                  return (
                    <div key={bit} className="swatches">
                      {label}
                      {choices.map((v, i) => (
                        <button
                          key={i}
                          aria-pressed={((look >> bit) & 3) === i}
                          aria-label={label + ' ' + (i + 1)}
                          onClick={() => pick(bit, i)}
                        >
                          {v[0] === '#' ? <i style={{ background: v }} /> : v}
                        </button>
                      ))}
                    </div>
                  )
                })}
                <footer>
                  <button disabled={!validName(name.trim())} onClick={() => setStep(2)}>
                    Next →
                  </button>
                  <button onClick={() => setStep(0)}>Back</button>
                </footer>
              </>
            ) : (
              <>
                <label>
                  Background
                  <select value={look >> 10} onChange={(e) => pick(10, +e.target.value)}>
                    {backgrounds.map((v, i) => (
                      <option value={i} key={v}>
                        {v}
                      </option>
                    ))}
                  </select>
                </label>
                <p>{contacts[look >> 10]} already knows you.</p>
                <label>
                  My dream
                  <select value={(look >> 8) & 3} onChange={(e) => pick(8, +e.target.value)}>
                    {dreams.map((v, i) => (
                      <option value={i} key={v}>
                        {v}
                      </option>
                    ))}
                  </select>
                </label>
                <p>Mum · “Look for the green door at Stima Court. Mr Odhiambo has your key.”</p>
                <footer>
                  <button onClick={() => begin(name.trim(), look)}>Arrive on K7</button>
                  <button onClick={() => setStep(1)}>Back</button>
                </footer>
              </>
            )}
          </>
        )}
      </div>
    </section>
  )
}
