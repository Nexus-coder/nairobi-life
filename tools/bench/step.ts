import { readFileSync } from 'node:fs'
import { createPort } from '../../web/src/sim-port'
import { type WeekEngine } from '../../web/src/sim-port/week'
import b from '../../content/balance.json'
const bytes = readFileSync('web/district.wasm')
const sim = createPort(bytes)
// Stress the same stateless agent exports without allocating render snapshots.
const stress = process.argv.includes('--crowd')
const wasm = new WebAssembly.Instance(new WebAssembly.Module(bytes))
  .exports as unknown as WeekEngine & { __wasm_call_ctors?: () => void; memory: WebAssembly.Memory }
wasm.__wasm_call_ctors?.()
const { open, stock, return: back, supper, close } = b.hours
const agents = new Uint32Array(180)
function step(tick: number) {
  sim.step()
  if (!stress) return
  const minutes = b.startMinute + Math.floor(tick / b.ticksPerMinute)
  const m = minutes % 1440
  const wet = +(
    (Math.floor(minutes / 1440) % 7) + 1 === b.rainDay &&
    m >= b.rainStart &&
    m < b.rainEnd
  )
  const east = Math.floor(minutes / b.matatuMinutes) % 2
  for (let i = 0; i < 60; i++)
    agents[i] = wasm.district_schedule(i % 6, m, wet, east, open, stock, back, supper, close)
  for (let i = 0; i < 120; i++)
    agents[60 + i] = wasm.district_pedestrian(
      tick,
      1,
      i,
      i % 3 === 2 ? 6800 : 11000,
      b.pedestrianCmPerTick,
    )
}
const days = 1000,
  perDay = 1440 * b.ticksPerMinute
sim.init(1)
for (let i = 0; i < perDay; i++) step(i)
sim.init(1)
const before = sim.memoryBytes()
const agentBytes = wasm.memory.buffer.byteLength
const samples: number[] = []
const start = performance.now()
for (let day = 0; day < days; day++) {
  for (let i = 0; i < perDay; i++) {
    if (i % 1000 === 0) {
      const t = performance.now()
      step(day * perDay + i)
      samples.push(performance.now() - t)
    } else step(day * perDay + i)
  }
}
const elapsed = performance.now() - start
samples.sort((a, b) => a - b)
console.log({
  inputDays: days,
  extraAgentEvaluationsPerStep: stress ? agents.length : 0,
  agentWasmGrowth: wasm.memory.buffer.byteLength - agentBytes,
  steps: sim.snapshot().walkTicks,
  elapsedTicksIncludingRest: sim.snapshot().ticks,
  elapsedMs: elapsed,
  meanMs: elapsed / (days * perDay),
  sampledP95Ms: samples[Math.floor(samples.length * 0.95)],
  wasmBytes: before,
  growth: sim.memoryBytes() - before,
})
