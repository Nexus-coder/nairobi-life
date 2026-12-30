import { readFileSync } from 'node:fs'
import { createPort } from '../../web/src/sim-port'
import b from '../../content/balance.json'
const sim = createPort(readFileSync('web/district.wasm'))
const days = 1000,
  perDay = 1440 * b.ticksPerMinute
sim.init(1)
for (let i = 0; i < perDay; i++) sim.step()
sim.init(1)
const before = sim.memoryBytes()
const samples: number[] = []
const start = performance.now()
for (let day = 0; day < days; day++) {
  for (let i = 0; i < perDay; i++) {
    if (i % 1000 === 0) {
      const t = performance.now()
      sim.step()
      samples.push(performance.now() - t)
    } else sim.step()
  }
}
const elapsed = performance.now() - start
samples.sort((a, b) => a - b)
console.log({
  inputDays: days,
  steps: sim.snapshot().walkTicks,
  elapsedTicksIncludingRest: sim.snapshot().ticks,
  elapsedMs: elapsed,
  meanMs: elapsed / (days * perDay),
  sampledP95Ms: samples[Math.floor(samples.length * 0.95)],
  wasmBytes: before,
  growth: sim.memoryBytes() - before,
})
