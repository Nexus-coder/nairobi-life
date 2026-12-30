# Nairobi Life — technical architecture

## Current district implementation

### M4 transport and rain

`sim/transit.blood` computes the timetable, alternating vehicle IDs, eased centimetre progress, weather bands and fare debit. `web/src/sim-port/transit.ts` maps those outputs to the two lanes and the prices in `content/balance.json`. The two vans swap directions every 450 ticks. Each leg starts with 150 boarding ticks, travels for 255 and spends 45 turning around. Both stages share a schedule. The weather repeats every seven game days. Rain supersedes peak fares. Rain pay derives from each job’s acceptance tick.

The existing interaction command accepts `wait` and `board` at a nearby stage. The quoted fare uses the next available boarding time. Waiting advances the clock without a debit. Paying commits the trip and advances through the remaining dwell. While aboard, the port ignores movement and accepts only `skip` from the originating stage. Fast-forward processes the same per-tick needs as live travel, leaving the glass undamaged. At arrival the port places the player on the opposite pavement. Skipped time advances delivery deadlines but does not increment the estate walk timer.

**Save v4** appends a single origin word to v3 (0 on foot, 1 from A, 2 from B). The clock reconstructs vehicle progress and weather. Restore validates the lane position, trip phase and room state before replacing live state. V1–v3 saves resume on foot. Camera selection is transient. Three.js interpolates positions and can briefly slow a van for a crossing pedestrian. This visual adjustment does not reschedule trips. Full pedestrian traffic and queues remain future work.

### M3 delivery flow

The existing interaction command handles dispatch verbs `accept` (answer 0 or 1), `lift` and `collect`. A named door accepts `deliver` with a zero-based parcel slot. Knocking, selecting a label and choosing directions are local presentation actions. The port verifies range and room via Blood and matches the slot against the current route. Two deterministic triples alternate across six doors in `content/deliveries.json`. The timer starts on acceptance and includes sleeping and recovery skips. Each hand-off records lateness independently. Returning for payment has no deadline.

`sim/delivery.blood` owns the phase, pickup count, delivery and lateness masks, jogging damage and settlement. The low three state bits hold the phase (0 idle, 1 accepted, 2–4 one to three pickups). Bits 3–5 mark hand-offs, bits 6–8 mark late hand-offs and higher bits count moving jog ticks with the glass until damage. Settlement requires all three deliveries. The bridge applies the returned wallet, clears the job and increments the completed run count in the same step. A repeated collection cannot pay again.

**Save v3** appends four unsigned words to v2 in order — packed delivery state, start tick, completed runs and answer. V1 and v2 saves start with an empty delivery state. Inventory and route derive from these fields. The selected map pin, knock animation and pay screen are transient. Balance values live in `content/balance.json`.

### District, needs and earlier saves

Section 13 of the game design document defines the current milestone order and **100 ms** simulation step. The earlier 20 Hz proposal and milestone list below remain historical context for the commute prototype.

The Vite entry at the repository root runs the 3D estate. Three.js draws a hand-authored district, TypeScript moves a capsule against the same boxes used to build the scene, and React renders the HUD. Movement is camera-relative outside and north-up in the cutaway room. The browser samples positions in whole centimetres. The independent Blood 0.0.26 package in `sim/` handles game time, ordered checkpoints, interaction reach, purchases and needs. Fifteen ticks advance one minute. Pausing or hiding the tab suspends updates and discards the wall-clock gap. Long frames contribute at most 250 ms to the simulation accumulator.

`web/src/sim-port/` implements the section 13 command boundary. Replay determinism starts at the ordered per-step commands. Rendering and continuous input sampling are outside this guarantee. The bridge validates position and gait and queues copies. Ordinary steps call a pure scalar WASM transition. Its result packs elapsed ticks in the low word and visit count in the high word. Zero signals rejected input. The original `nl_*` ABI remains separate.

An interaction step accepts a position followed by one target and verb. The HUD selects a prompt by facing and distance. Blood checks room and radius again and returns cash and fullness or a rejection code. The bridge applies door destinations and sleep skips. Sleep arguments are minutes to a clock boundary. A purchase uses a meal index into `content/balance.json`. Interactions consume no ordinary step. The walk timer excludes skipped sleep and recovery hours. Each needs point is 900 integer units at the current tick rate, preserving partial hourly costs across saves. At zero energy the player sits for 100 ticks then skips a recovery hour. Dialogue remains reserved.

District save v1 contains nine little-endian unsigned 32-bit words in order — save version, ABI, seed, elapsed ticks, visited count, pause flag, x cm, z cm, gait index (idle, walk, jog). **Save v2** appends cash, scaled energy, scaled fullness, room flag, remaining rest ticks and active walk ticks. V1 migration initializes the new fields from starting values and elapsed ticks. Serialize between steps. Transient UI events, camera and optional directions are excluded. The bridge rejects unknown versions, lengths and invalid ranges. The browser stores a JSON byte array under `nairobi-life:district` and uses the same format for backups. It validates imports in a separate module instance before replacing live state. The commute demo retains its own local storage.

See [verification and roadmap](MILESTONES.md).

**Intent:** a persistent, geographically informed Nairobi life simulation with smooth browser play on affordable Android phones. Start with a satisfying daily commute/economy loop; evolve to a 3D district and multiplayer once we've measured real device behavior. Use Blood for game simulation, not every component by default. The starter uses real Blood WASM, not JavaScript pretending to be Blood.

## 1. Design constraints

- Browser first, mobile touch and keyboard; 30 FPS target on a lower-end Android, optional 60 FPS on capable hardware. Aim for a first playable asset payload under 3 MB compressed and a cold 4G first play under five seconds; these are budgets, not measured guarantees.
- Offline single-player first: no paid service required. Map data and custom imagery can be loaded by zone. Make economic assumptions editable, labelled and sourced before claiming realism. Do not represent fictional fares, salary amounts or locations as facts.
- Deterministic engine: integer shillings (minor units when cents matter), integer ticks and stable entity IDs. Explicit action ordering, no dependence on wall clock, and reproducible random seeds. Rendering never changes authoritative state.
- Early pre-alpha Blood (pinned 0.0.26); source and test fixtures are portable, public-facing network stack stays on established tooling. Keep ABI + saved game schema versioned. Every engine upgrade requires parity checks and save-migration tests.

## 2. Layers and boundaries

```mermaid
flowchart TB
  H[React / TypeScript HUD and input] --> C[Web client / fixed-tick loop]
  C --> W[Worker: WASM adapter]
  W --> S[Blood: deterministic simulation]
  S --> W
  W --> R[Snapshot / state deltas]
  R --> G[Three.js WebGL renderer]
  R --> L[IndexedDB local saves/replays]
  H --> G
  C -. multiplayer later .-> N[WebSocket gateway / Node]
  N --> A[Authoritative simulation worker: same Blood rules]
  A --> P[(PostgreSQL: accounts, snapshots, actions)]
  A --> N
  Z[Versioned district + economy data] --> S
  Z --> G
```

The working prototype uses `web/app.mjs` instead of React/Three.js. It deliberately has no bundler or network stack. The renderer has a schematic SVG map, no pretend live traffic. `web/engine.mjs` loads WASM, validates values and passes inputs through the versioned ABI; gameplay changes originate from Blood. Replace the view without changing the simulation. When snapshots become dense, move execution off the main thread to a Web Worker; keep batched message calls and avoid one JS↔WASM call per entity.

| Component | Initial | Later |
|---|---|---|
| Game domain state | Blood state + pure transitions | Blood deterministic ECS-style data and systems |
| Presentation | responsive JS/CSS/SVG | TypeScript, React HUD, Three.js WebGL for streamed low-poly districts |
| Local persistence | localStorage with schema key | IndexedDB versioned snapshots + replay log |
| Content | fictional values and schematic map | sourced OSM map-derived original assets, edited routes and economic tables |
| Multiplayer | none | authenticated Node WebSocket gateway and same pinned Blood worker, authoritative ticks |
| Server storage | none | PostgreSQL transactions, unique action IDs, snapshot sequence, audit/replay |
| Hosting | static HTTP | static/CDN for client; user's VPS for private services when useful |

## 3. Core and ABI

`State { cash:u32, energy:u32, day:u32 }` and `Outcome { state, code }`. `step` is pure: a single day action returns an unchanged state on rejected moves; the engine owns money/energy/elapsed-day rules. It rejects invalid ranges before arithmetic. Walk, matatu, boda, rest have IDs 0–3; day 31 means finished. First day rent, every fifth day an expense, food every day. Rest restores energy but earns no salary. Values are only balancing examples. There is no random generation yet; when adding events use explicit `std.rand.seeded` (seed stored per save; document state/counter across calls). Money is bounded and nonnegative; do not silently coerce invalid amounts. Replace the starter cap with checked, ledger-backed arithmetic as scope expands.

ABI v1: `nl_abi_version() -> u32`, `nl_step(cash:u32,energy:u32,day:u32,action:u32)->u64`. Bits 0–31 cash; 32–39 energy; 40–47 day; 48–55 result code. Code 0 successful, 1 insufficient cash, 2 insufficient energy, 3 invalid input, 4 finished. The JS bridge checks inputs and decodes u64 BigInt. A new ABI can add versioned exports and state buffers; preserve v1 until migration tested. Never accept client-calculated balance as the authoritative multiplayer value. Keep the WASM module free of OS/TLS effects. `blood test` plus `test-wasm.mjs` exercise domain and real artifact; current `web/nairobi.wasm` is prebuilt for convenience.

## 4. World engine — planned systems

Scale one district first, not all Nairobi. Design entity components (`Transform`, `Velocity`, `Destination`, `Schedule`, `Needs`, `Wallet`, `VehicleSeat`, `RouteProgress`, `Inventory`) stored in contiguous arrays, enabling batch update and fewer allocations. Components are keyed by stable IDs; do not expose raw addresses to the renderer. Use separate systems with explicit ordering:

1. Input queue → validate and sort input by `(tick, actorId, sequence)`.
2. Traffic/transport: road graph edges and stops, schedules, route demand and crowding. Use a spatial grid for proximity/collisions; path queries budgeted and cached, not run on every entity every frame. Validate route data before loading. Use `graph` package only after evaluating the pinned compiler compatibility.
3. NPC goals: deterministic daily schedules + simple local state machine; simulate only nearby NPCs at full rate, distant agents at slower logical ticks, preserve economy and trips with aggregated summaries.
4. Economy: double-entry-like transaction journal with integer amounts, explicit inventory transfers and events; no negative account balance or duplicate action application. Receipts in replay make errors explainable.
5. Build read-only render snapshot of visible transforms and events, using typed arrays and batched worker transfer. Render interpolation should not modify authoritative state.

Use a fixed 20 Hz sim tick (50 ms logical cadence), independent 30/60 FPS interpolation; economic events may advance on game-day time. Measure actual sim-only CPU time, not just rendering. Pause catch-up after extended tab inactivity and set a maximum tick batch per frame; deterministic fast-forward is needed for saved game progression. Consider running traffic and economy at different cadences without altering state semantics. Avoid parallelism until deterministic order and benchmarks are established.

## 5. Rendering and mobile budget

- Start with stylized low-poly buildings, repeated textures/instanced geometry, simplified characters, LOD, frustum/distance culling and chunk streaming; cap resolution / device pixel ratio. Reuse assets, atlas textures, compress meshes/textures, minimize transparent overdraw and shadows. Use WebGL fallback rather than require WebGPU. More geometry is not more simulation depth.
- Geometry/projection is visual only; core road graph stores simplified points/edges for navigation. Take care with WGS84 → local projected metre conversions; build and test offline data pipeline, use coordinates with known provenance and licenses. Record attributions from OpenStreetMap or any asset provider; don't copy a protected map or commercial game asset.
- Quality setting: low default on slow GPUs, adaptive dPR/resolution, effects disabled when needed. Test real Android low-mid-range device for thermal throttling. Set a network byte budget, compressed WASM and streamed zones. Keep 30 FPS target (33.3 ms total frame time), measure CPU/GPU separately; do not claim WASM guarantees it.

## 6. The Blood hypothesis and acceptance benchmark

One test scene: one simulated Nairobi neighbourhood, identical SVG/Three.js view and seeds; 100, 500, 1000 agents. Implement equivalent optimized TS and Blood/WASM simulation tick (same route and rules, same arrays, deterministic input). First run without graphics, then identical view with agent movement. Warm up both; run repeatable scripts with five or more measured runs, 60 s per run, same device, no network variations. Report median/p95 sim timestep and frame time, initial total compressed bytes, working memory, and visible dropped frames. Use device heat/battery qualitatively over longer trials or platform tooling when supported. Validate state/replay parity first: an incorrect faster implementation is not a result. Keep Blood if it wins meaningful headroom (suggest >=20% reduction in p95 sim step at target density without unacceptable load/heat/compatibility regression) or makes rules easier to verify. If not, retain the tested interface and choose simpler TS. No such performance benchmark has been run yet.

## 7. Backend and networking (after single-player district)

In multiplayer, the browser sends intent `{actorId, sequence, tick, action, parameters}`; server validates ownership and rate limits, orders actions and computes rules on a server-side Blood WASM instance under a conventional Node gateway. Multiplayer is not client-trusted; use prediction only for visuals with authoritative reconciliation. Interest management sends deltas only for nearby players. Store periodic snapshots, append-only action events and version identifiers. Use idempotency and database transactions for wallet/inventory changes. Postgres has per-world/zone/player IDs, schema migrations and backups. Production TLS/auth handled by maintained frameworks/reverse proxy; no Blood pre-alpha crypto or TLS in production. When the VPS is used, desktop prototype still works; start privately, restrict exposed ports, and measure resources before scaling. No paid account or cloud database needed now.

## 8. Milestones and exit tests

- **M0 (complete):** pin Blood toolchain, pure economy step, 6 domain tests, Wasm build and integration checks, responsive local browser demo, architecture doc. No actual neighbourhood map or agent simulation yet.
- **M1:** content and movement prototype in one small district with three landmarks, 3 routes, walking/matatu choices, time/energy budget, game days; 30 FPS target on real budget phone. Test a 10-minute replay for fun with at least a few willing users.
- **M2:** traffic and NPC benchmark with equal TS/WASM implementations, publish exact device/build/seed and results; quality fallback if below budget.
- **M3:** save/replay/typed snapshots, real route data attribution, a minimal economy journal and invariant tests (no negative wallet, no double debit, rejected actions leave state unchanged, identical replay for a given seed).
- **M4:** two-player private authoritative server on VPS, reconnect/prediction/validation tests; add persistence only after offline loop is compelling. Scale city by zones rather than promise nationwide map.

## References and implementation precedents

- [Blood project](https://github.com/anomalyco/blood), [official agent skill](https://github.com/anomalyco/blood/tree/dev/skills/blood), [FFI and WASM guide](https://github.com/anomalyco/blood/blob/dev/docs/guide/ffi.md), [release v0.0.26](https://github.com/anomalyco/blood/releases/tag/v0.0.26).
- [Fast & Serious](https://github.com/viveknaskar/fast-and-serious) documents a 3D browser game using Blood WASM for logic and Three.js for drawing. Architecture precedent, not a measured performance comparison or code used in this project.
- [Three.js docs](https://threejs.org/docs/), [OpenStreetMap copyright](https://www.openstreetmap.org/copyright).
