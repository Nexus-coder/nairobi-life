# Nairobi Life progress

This checklist follows [the game design document, section 13](../Nairobi%20Life%20Game%20Design%20Document.md#13-coding-agent-specification-first-playable). **M6 is playable and the production build (`dist/`) is verified.** Day seven can end with paid rent, arrears or a cleared balance after another delivery. Shop shifts, market upgrades, water carrying, onboarding and synthesized Web Audio are implemented. Physical Android performance and first-time playtests remain open.

## M6 — arrival, shop counter, upgrades and polish

- [x] Add story setup (**Start my story** with name, appearance, background and dream) alongside **Quick start**, arriving at Stage A with guidance to home, breakfast and dispatch.
- [x] Add Baraka’s shop counter shift (`sim/shop.blood`, `content/orders.json`, `web/src/render/counter.ts`, `web/src/ui/Counter.tsx`) with shelf picking, 100 g sugar scooping, cash change tray, Chapaa phone check, credit judgement, mid-order reload resume and single wage settlement.
- [x] Add Stima market upgrades (KSh 700 mattress improving sleep recovery, KSh 400 raincoat preventing wet-path slowdown, snacks) and the water drum carry / Amina favour.
- [x] Add synthesized Web Audio (`web/src/audio.ts`) with mute and tap-to-walk toggles persisted across reloads, plus save v6 (256 bytes) migrating v1–v5 saves.
- [x] Record original asset and runtime software notices in [docs/ASSETS.md](ASSETS.md).

### M6 verification

| Check | Result |
| --- | --- |
| Blood 0.0.26 | Both packages passed `blood check` and `blood lint`. The VM runner passed 6 commute and 16 district tests (`sim/`). Native Windows linking remains unavailable in the current Clang environment. |
| Node and production build | `npm test` passed 4 commute WASM/JS checks and 33 district TypeScript tests (including shop counter, scale, credit, wages, market gear, water carry, onboarding, K7, rain and rent week). `npm run build` passed TypeScript and Vite: `dist/index.html` (0.37 KB gzip), `district.wasm` (3.53 KB gzip), CSS (3.65 KB gzip), JS (235.86 KB gzip) — **~243.4 KB gzip total**. Vite prints a chunk-size warning for the 821 KB minified JS bundle. |
| Chrome over local HTTP (`tests/m6.mjs`) | Passed against the production `dist/` preview (844 × 390 touch viewport): story setup, appearance, Stage A arrival, live Web Audio output via `AnalyserNode`, tab close/reload state parity, phone profile, sound & tap-to-walk persistence, all eight shop customers, mid-scale reload (200 g), KSh 700 wages / KSh 2,200 wallet reload, market mattress & raincoat purchases, and water drum favour. |
| Earlier browser & benchmark checks | Trip home, rain ride, both rent outcomes and the desktop Chrome rendering benchmark passed in the preceding verification run. |

### Section 9 acceptance criteria status

| Criterion | Status |
| --- | --- |
| 1. New player reaches first pay within 10 minutes unaided (4/5 testers) | **Needs first-time players** |
| 2. Both jobs require 3D movement or manipulation and can be failed partially | Passed in automated & unit tests |
| 3. Player can walk every route and also ride between stages | Passed in automated & browser tests |
| 4. Seven-day run can end with rent paid, in arrears, or recovered | Passed in automated & browser tests |
| 5. Same seed and command log produce the same simulation state | Passed in `npm test` replay tests |
| 6. Save, close tab, and reopen restores day, money, trust and position | Passed in `tests/m6.mjs` |
| 7. Section 11 performance targets on a real low-end Android phone (3–4 GB RAM, Chrome) | **Needs physical phone** (15-min heat test, heap, texture memory, cold load on 10 Mbps) |
| 8. At least 3/5 testers start day two unprompted | **Needs first-time players** |

## M5 — first week

- [x] Give Baraka, Wanjiru, Mr Odhiambo, Amina, Kevo and Dee scheduled meeting points. Close food service at night and during Wanjiru’s market visit. Keep delivery work available around the clock.
- [x] Draw the six characters and 12 moving pedestrians in one instanced batch. Add directions to neighbours, gold markers, nearby conversations, tap-to-translate greetings, directions and favour advice. All new meshes are original primitives.
- [x] Save per-person trust, recent memories and Baraka’s first impression. Limit greeting gains to once per person per day. Let Amina recommend the player to Wanjiru the next day. Penalise a wrong recipient without losing the parcel. Reflect late and damaged deliveries in trust at collection.
- [x] Offer food on credit at Wanjiru’s bench, cap the tab at KSh 200 and support repayment. Show rent, debt and trust in **Rent & neighbours**.
- [x] Collect weekly rent, handle partial payments, grant three days’ grace to trusted tenants and switch to cheaper shared housing after two unresolved bills. Support recovery through free delivery work and calendar payments. Keep the next bill visible on the wall.
- [x] Migrate old saves to v5 with no retroactive bills. Validate incoming balances and social state before replacing the game. Exercise the week, replay, reloads and crowded simulation.

**Tuning decisions.** Sections 5–7, 9 and 13 informed this slice. The first collection takes available cash on day 7 at 07:00. A shortfall adds KSh 150 once per unpaid bill. There is no interest. Grace postpones the trust loss until the same hour on day 10. Shared rent is KSh 900 starting with the following bill. The shared tenancy uses the existing room. Trust starts at 40 and favours unlock at 50. A daily chat, cash meal, K7 ride or referral earns 5 with the relevant person. Clean work or clearing a debt earns 10. A wrong hand-off, poor run or missed rent costs 10. These are fictional balance choices in `content/balance.json`.

### M5 verification

| Check | Result |
| --- | --- |
| Blood 0.0.26 | Both packages passed check and lint and rebuilt for WASM. The VM passed 6 commute and 13 district tests. Native Windows tests still failed at the Clang link step. See the Windows and WSL notes below. |
| Node and production build | All 4 commute integration checks and 25 district tests passed, including live, sleep, K7 wait and exhausted-rest rent boundaries, old saves, trust, credit and duplicate repayment. TypeScript and Vite passed. About 229 KB gzip total, with a large-chunk warning for 786 KB minified JS. |
| First-week scenarios | KSh 1,500 pays the first bill. Spending KSh 100 on food leaves KSh 250 owed including the fee. A clean delivery earns KSh 500, clearing the debt with KSh 250 left. The KSh 1,110 example leaves KSh 540 owed, unchanged at grace expiry. A second unresolved bill triggers shared housing. |
| Chrome over local HTTP | The 844 × 390 touch test checks Amina’s greeting and gloss, saved trust, food credit and repayment, paid rent, six sleeps into arrears and a calendar repayment from a post-delivery save. Separate regressions passed movement, home, backups, rain, footbridge delivery and K7 delivery. |
| Short production frame samples | First run at spawn showed 27 FPS desktop and 48 FPS touch-emulated. A repeat showed 60 FPS desktop and 51 FPS touch-emulated, p95 frames 16.8 and 16.9 ms, 97–98 calls and about 55,600 triangles. These headless Chrome samples do not establish phone performance. |
| Desktop simulation | `npm run bench` ran 21.6 million input steps in 9.61 s, sampled p95 0.0033 ms. `npm run bench:crowd` added 60 schedule and 120 pedestrian evaluations per step in a separate WASM instance over the same 1,000 input days. It took 73.16 s, sampled p95 0.015 ms. Neither module grew memory. The stress clock uses input ticks and excludes rendering and snapshot allocation. |

## M4 — K7 and Thursday rain

- [x] Replace the parked props with two moving K7 vans in original liveries. Connect the two stages via a vehicle-only bridge and show the vans on the map.
- [x] Offer directions to the local stage. Wave at the sign, check Dee’s fare, wait for the next arrival or pay and board. Reject out-of-range boarding, repeated payment and insufficient funds.
- [x] Follow the van, switch to a window view or skip to the same arrival state. Step out alongside the destination sign with parcels intact. Save and resume trips without a second debit.
- [x] Add weekly rain, reduced visibility, a flooded southern path, rain delivery fees and regular, peak and rain fares. Keep the free crossing available.
- [x] Complete Baraka’s three-parcel run by both routes and compare wallets after collection.

**Tuning decisions.** Sections 6 and 13 supply the fictional KSh 50, 80 and 100 fares and half-hour frequency. The prototype boards for ten game minutes, travels for 17 and turns for three. Peak is 17:00–19:00. Rain on Thursday 15:00–18:00 overrides peak, reduces walking and jogging speed on the wet path by 30% and adds KSh 50 per parcel to jobs accepted in rain. These choices can be changed in `content/balance.json`.

### M4 verification

| Check | Result |
| --- | --- |
| Blood 0.0.26 | Both checks, lints and WASM builds passed. Six commute and nine district tests passed in the VM. Native Windows linking still failed with the available Clang setup. |
| npm test | 4 commute integration checks and 19 district tests passed. Coverage includes boarding windows, insufficient funds, replay, fare boundaries, mid-trip restore, skipped versus live travel and rain pay. |
| Chrome delivery comparison | From the same KSh 1,500 counter fixture, both runs earned KSh 500. Walking ended at KSh 2,000. Two KSh 50 rides ended at KSh 1,900. The K7 test reloaded aboard the outbound van, watched arrival and skipped the return. |
| Chrome regressions | Movement, touch, home, meals, day-two saves and backups passed over HTTP. The simulated touch rain test paid KSh 100, switched camera, skipped and reloaded with KSh 1,400. |
| Short frame samples at spawn | With a concurrent build, desktop Chrome reported 25 FPS (99.9 ms p95) and the touch viewport reported 52 FPS. A separate repeat produced 46 FPS (17.1 ms p95) and 56 FPS (16.9 ms p95), with 96–97 calls and about 52,900 triangles. Neither run measures a physical Android device. |
| Build and simulation | TypeScript and Vite passed. About 222 KB gzip total, with a large-chunk warning for 770 KB minified JS. 21.6 million idle steps took 4.62 s with sampled p95 0.0012 ms and zero WASM memory growth. This benchmark excludes graphics. |

## M0 — simulation foundation

- [x] Keep the original commute demo and ABI working. Build a separate Blood 0.0.26 district module and connect it to the TypeScript port.
- [x] Load WASM, advance integer ticks, process ordered position and pause commands, emit visit events, snapshot and serialize between steps.
- [x] Test deterministic replay through save and restore, bad inputs, incompatible versions, clock boundaries and pause.
- [x] Benchmark 1,000 game days without rendering.

## M1 — estate walk

- [x] Build the fictional 240 × 100 m district, bedsitter exterior, stalls, shops, stages, road, channel and footbridge. All meshes and sign textures are original primitives and canvas drawings created in this repository. No third-party artwork or audio is included.
- [x] Add an animated placeholder walker, keyboard and touch movement, jogging, drag orbit, pitch recovery and camera pull-in near walls.
- [x] Add ground-plane capsule collision, wall sliding, world bounds and a channel passable only at the footbridge.
- [x] Give exploration a finish line. Visit the water drum, kibanda, Stage A, dispatch, bridge, Stage B and market in order. The minimap, route screen and gold marker point to the next stop. The timer excludes pauses. Finishers can explore or restart.
- [x] Check the complete route with the actual scene colliders and compiled Blood module. Exercise keyboard and simulated touch in Chrome over HTTP.
- [ ] Verify on a 3–4 GB entry-level Android phone in Chrome. No physical phone reading is available. Load the production build with `?stats`, record device, build, resolution and browser, then compare the first and last minute of a 15-minute walk. Target 30 FPS, p95 frame ≤40 ms, p95 simulation ≤3 ms, and less than 15% FPS loss. Record heap, texture use and cold load over 10 Mbps separately.
- [ ] Follow up on accessibility tap-to-walk, additional camera testing in tight spaces and a renderer-only replay profile.

## M2 — home, meals and rest

- [x] Add nearby prompts with one highlighted target. Face a target within two metres, then use E or the touch button. Close contact within 80 cm also works when facing away.
- [x] Guide the player home or to food from the map. Retain all seven original stops and exclude time skipped during sleep from the walk timer.
- [x] Enter and leave Stima Court through its green door. Use a fixed north-up cutaway room with mat, pillow, blanket, window, cabinet, bulb, bucket and rent calendar.
- [x] Buy chai and mandazi, chapati and beans, or ugali and sukuma at Wanjiru’s bench. Sit briefly while eating. Check funds and cap fullness before charging.
- [x] Show wallet, energy and fullness. Apply hourly drain, jogging cost, double energy loss when hungry, a low-energy jog limit and automatic seated recovery.
- [x] Offer two-hour, eight-hour and next-07:00 sleep choices with wake times. Recover eight points per hour on the mat and deduct five fullness per hour.
- [x] Autosave to the current browser and origin. Restore room, position, clock, cash, needs, rest and estate progress. Migrate v1 snapshots, validate backups and confirm imports and restarts.
- [x] Exercise the loop in Chrome over HTTP using a v1 fixture near the bench. Buy a snack, reload with KSh 1,450, walk home, sleep, reload on day two, go outside, export, reject a malformed backup, restart and restore the exported game.

**Design choices.** The starter bed is a woven mat. The camera switches to a separate room view at the door. At zero energy, sitting for ten real seconds advances one extra game hour and restores eight points. The M2 calendar preview became a payment point in M5. Purchasable bedding is pending. The room and menu use original code-built geometry and typography.

## M3 — first pay at Baraka’s dispatch

Sections 2, 5.1, 6, 9 and 13 informed this slice. New games still start outside Stima Court. Existing saves resume where the player left off.

- [x] Add **Find work** to the walk card and map. Walk up to Baraka, answer his question, then lift three visible parcels at the counter.
- [x] Carry boxes on the backpack. Mark the glass with red tape, show the rattle meter and stop accumulating damage once the glass is delivered.
- [x] Sign six doors across the two banks. Alternate between two sets of three recipients. Select a parcel with Q or the map. Route cross-bank deliveries via the footbridge.
- [x] Knock to bring out the recipient, then hand over the matching parcel. Reject incorrect addresses and repeat deliveries.
- [x] Return to dispatch for a single payment. Show each delivery, damage, lateness, tip and Baraka’s response. Allow another run without a gear purchase.
- [x] Save the job, load, deadlines, damage, first answer and completed runs in v3. Restore v1/v2 saves without changing their spawn or previous progress.

**Tuning decisions.** The document sets KSh 150 per parcel and a KSh 50 tip. This build gives 120 game minutes from acceptance to hand-off, inclusive. Thirty moving jog ticks with the glass (three seconds) cause damage. A late or damaged parcel loses KSh 50 once. The tip requires all three intact and on time and at least 20 energy at collection. Wrong labels leave the parcel in the bag. M5 added trust consequences and persistent first impressions.

### M3 verification

| Check | Result |
| --- | --- |
| Blood 0.0.26 | Both checks, lints and WASM builds passed. Six commute and six district tests passed in the VM. Native Windows tests were blocked by the same Clang linker failure as M2. |
| npm test | 4 commute integration checks and 15 district tests passed. Delivery tests cover both address sets, duplicate pay, wrong labels, replay, the deadline boundary, cumulative damage and old saves. |
| node tests/delivery.mjs | Chrome started from a v2 counter fixture and used controlled 100 ms animation frames. Lifted all three boxes, reloaded, walked to three doors and across the bridge both ways, collected KSh 500 and reloaded with KSh 2,000. |
| Browser regressions | Movement, simulated touch, home, food, sleep and backups passed over HTTP. Short desktop and touch-emulated samples showed 38 and 54 FPS at spawn, 90–91 calls and about 51k triangles. Physical Android testing is pending. |
| Production build and benchmark | TypeScript and Vite passed, about 217 KB gzip total. Vite warns about the 756 KB JS chunk. 21.6 million idle steps took 4.88 s, sampled p95 0.0017 ms, no WASM memory growth. |

## M2 verification record

| Check | Result |
| --- | --- |
| Blood 0.0.26 on Windows | Both packages passed check and lint. Native tests could not link using the available Unity Clang toolchain. VM runner passed 6 commute and 4 district tests. |
| Node 24.15, npm test | 4 commute WASM checks and 10 district tests passed. Coverage includes seven visits, save migration, rest, meal rejection, prompts, sleep and replay. |
| npm run bench | 21,600,000 idle steps in 15.63 s after warm-up, including needs updates. Automatic recovery advanced the clock to 36,543,600 ticks. Sampled p95 about 0.0046 ms. WASM memory stayed at 1,114,112 bytes. Desktop measurement without NPCs, graphics or player commands. |
| npm run build | TypeScript and Vite passed. About 213 KB gzip total. Vite warns about the single 746 KB minified JS chunk. |
| npm run test:browser | Headless Chrome over local HTTP passed movement, first checkpoint, orbit, map, pause and restart. The 844 × 390 touch emulation passed movement, map, pause and restart. Short samples showed 56 and 40 FPS respectively with 74 calls and 51,056 triangles at spawn. These are development smoke readings only. |
| node tests/home.mjs | Desktop Chrome passed the food, sleep, reload and backup sequence above. |

For native Windows tests install Clang 16+, MSVC C++ Build Tools and Windows SDK. Alternatively use Ubuntu under WSL2 with Clang and lld and follow the [build instructions](../README.md) for both packages. Re-run native tests when available.

## Remaining gameplay

- [ ] **Follow-up testing.** Play the home and delivery loops on a physical Android phone, check touch ergonomics and complete the performance checklist above. Test whether four of five new players reach first pay unaided in ten minutes.
- [ ] **M5 field review.** Recruit five Nairobi players or writers to review the dialogue, glosses and local tone. Check that they understand the automatic debit, grace deadline and recovery route. Record whether at least three start day two unprompted.
- [ ] **People and transport follow-up.** Add stage queues, crossing reactions and sound. Named characters currently switch between scheduled locations. Pedestrians follow three pavement lanes. Add continuous travel between appointments, more social links and the optional water-carrying favour for Amina.
- [ ] **M5 device check.** Repeat the physical Android checklist with the full crowd, K7 and the rent screen. Profile renderer-only replay and verify cold load, memory and thermal behaviour.
- [x] **M6 — shop and polish.** Counter job, market upgrades including mattress and raincoat, water carrying, character setup, onboarding, original code-built art, synthesized sound and asset register ([docs/ASSETS.md](ASSETS.md)) are implemented and verified in desktop/emulated Chrome. Physical Android and first-time player acceptance checks remain open above.

The commute demo and district have independent saves. Use the same local address to resume or export before switching origins.
