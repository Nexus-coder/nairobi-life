# Nairobi Life — District 01

Explore Mtaa wa Stima, a fictional estate inspired by Nairobi. Make rent by delivering parcels or working Baraka’s counter. Meet your neighbours, decide when to ride K7 and choose between a mattress, a raincoat and keeping cash for Sunday. The original turn-based commute game is still available separately. All geography, routes and prices are invented for play.

## Play the 3D district

Use Node 22.12+ and a browser with WebGPU or WebGL 2. Both Blood 0.0.26 modules are included.

```sh
npm ci
npm run dev
```

The district prefers WebGPU on localhost and HTTPS. It uses WebGL 2 when WebGPU is unavailable. For diagnostics, add `?stats` to the game URL to see the active renderer during play, or `?renderer=webgl&stats` to use WebGL 2 directly. Changing the renderer leaves your save intact on the same origin.

Open the local address Vite prints. Choose **Start my story** to pick a name, appearance, background and dream. You arrive at Stage A with a bag, KSh 1,500 and one contact. Follow the gold marker round the shops to the green door. Enter Stima Court, check the calendar, then step outside for breakfast at Wanjiru’s. She points you towards work.

**Quick start** begins the seven-stop estate walk outside Stima Court. Get within 2.2 m of each stop. The map shows a bearing. The southern footbridge is free. Only K7 uses the road bridge. Existing saves resume directly. Export before restarting if you want to keep an earlier game.

| Action | Keyboard and mouse | Touch in landscape |
| --- | --- | --- |
| Walk | WASD or arrows | Slide on the left |
| Jog | Hold Shift while moving | Push farther |
| Look | Drag | Drag on the right |
| Route | M or map icon | Tap map |
| Phone, messages and journal | Tab | Tap the phone |
| Pause | Esc | Tap pause |
| Interact | E or click the gold action | Tap the gold action |
| Switch parcel | Q or select a label on the map | Tap Parcels & route and select a label |

Use **Pause** to turn sound or **Tap to walk** on or off. Tap a nearby patch of ground to walk straight there. Tap around obstacles in short sections. Keyboard and stick movement cancel the current destination. Sound starts after a gesture. Voice calls depend on a local English voice being available.

### Work the shop counter

1. Follow **Find work** to Baraka’s striped dispatch counter. Face the counter and choose **Shop counter shift → Start shift**. Finish any parcel job first.
2. Read the customer’s order and tap the packet on the shelf. For sugar, tap + or − until the scale reaches the gold line. Each scoop weighs 100 g.
3. For cash, tap denominations to put change on the tray. Use **Reset change** to recount. For Chapaa, check the shop phone before handing anything over. Decline an unconfirmed payment. For credit, use the customer’s repayment history.
4. Serve up to eight people in three minutes, then **Collect wages**. A four-hour shift pays KSh 75 per completed order, up to KSh 600. A clean full shift with at least 20 energy at closing earns KSh 100 extra. Each mistake costs KSh 50, capped at earned wages. **Pause → Leave shift** ends early for partial pay. The full four game hours still pass. Reloading resumes the same order, weight and change.

### Make the room yours

Use the phone or map to find **Stima market** east of the channel. Face the middle stall. A KSh 700 mattress increases sleep recovery from 8 to 11 energy per hour. A KSh 400 raincoat prevents the wet-path slowdown. Both equip automatically. Snacks are eaten on the spot.

At the **water drum**, carry water home for KSh 20 or help Amina for free once per game day. Walk to the green door and enter to put it down. A full jerrican needs both hands, costs extra energy and rules out jogging, boarding or starting work. Helping Amina earns trust.

### Make it through Sunday

Tap the rent line under your wallet or open **Map → Rent & neighbours**. Pick a name to follow their marker. Look for the gold diamond above their head, face them and press **E** or tap **Talk**. Tap a greeting for its English meaning. Ask directions, ask a favour or chat. The first chat each day builds trust. Amina can put in a good word with Wanjiru the next day.

Wanjiru serves from 06:00 to 21:00 except for a stock run to the market from 10:00 to 11:00. At 50 trust she offers **Eat on credit** at the bench. Your food tab is capped at KSh 200. Pay it back there when you have cash.

Mr Odhiambo collects **KSh 1,500 at 07:00 on day seven** and weekly after that, even during sleep. Check the calendar inside Stima Court for the next bill. The first week has three possible outcomes.

- **Paid** — You have enough cash at collection. The balance stays in your wallet.
- **In arrears** — He takes what you have. The shortfall plus one KSh 150 fee stays on your calendar. At 50 trust he gives you three days to clear it before losing trust.
- **Recovered** — Take a delivery even with an empty wallet. Go home to the calendar and choose **Pay arrears**. Pay in parts if needed. Clearing the balance restores trust.

There’s no interest or game over. If the next bill also leaves a balance while you still owe rent, you move to a shared room at Stima Court. Future weekly rent drops to KSh 900. Your contacts, belongings and work are safe.

### Ride K7

1. Choose **Find K7** on the map or the cross-bank delivery card. Walk up to the nearest stage sign. Stage A serves the west bank and Stage B serves the east bank.
2. Face the sign and press E or tap **Wave for K7**. Check Dee’s fare and departure time. If the van is away, **Wait for K7** advances to its arrival without charging you.
3. Choose **Pay Dee and board**. Vans board for ten game minutes every half hour. Boarding advances the clock to departure. Watch the 17-minute trip, tap **Look outside** to change the camera, or **Skip ride**. The clock, needs and delivery deadlines advance either way. You get off beside the opposite sign. Refreshing during a ride resumes it without another charge.

| Fictional fare | When |
| --- | --- |
| KSh 50 | Regular service |
| KSh 80 | Evening peak, 17:00–19:00 |
| KSh 100 | Thursday rain, 15:00–18:00, including the peak overlap |

Day 1 is Monday. For a rainy run, sleep until Thursday (day 4), then sleep eight hours from 07:00. Rain slows the flooded footbridge approaches by 30%. Jobs accepted in rain pay an extra KSh 50 per parcel even if the rain clears before collection.

### Earn your first pay

1. Select **Find work** on the estate walk card or map. Walk to Baraka’s striped dispatch counter south of the main road. Face the counter, talk to Baraka and answer his question.
2. Press **E** or tap **Lift parcel** three times at the counter. Red tape marks the glass. Walk until you hand that parcel over. Three cumulative seconds of jogging with it causes damage.
3. Choose your drop order. The first run goes to Njeri at Posho Mill, Otieno at Radio Repair and Zuri at East Tailors. The marker guides you to the southern footbridge for a cross-channel delivery. Look for each recipient’s name beneath the shop sign. Knock, then hand over the matching parcel.
4. Deliver within two game hours of acceptance. Return to Baraka and **Collect pay**. Earn KSh 150 per parcel, less KSh 50 per late or damaged parcel. All three intact and on time earn a KSh 50 tip if you have at least 20 energy at collection. A clean run pays KSh 500. The next run uses three other doors.

### Day one

1. Open the map and choose **Find food**. Walk to the bench in front of Wanjiru’s striped awning. Face the bench within two metres to order. Chai and mandazi cost KSh 50 and restore 25 fullness. Each cooked meal costs KSh 100 and restores 35.
2. Choose **Guide home** on the map. Enter the green door at Stima Court. Inside, the camera faces north. Check the calendar on the back wall or approach the striped mat on the left.
3. Sleep for two hours, eight hours or until the next 07:00. Walk towards the arrow on the lower edge of the room to leave. Below 20 energy you can only walk. Below 20 fullness you lose energy twice as quickly.

The room and district share a save on this browser and origin. Progress saves every two seconds, on interactions, when paused and when leaving. Use **Pause → Export save** before switching browsers or ports. **Import save** checks a backup before asking to replace your current game. **Restart game** resets the entire district after confirmation. The commute save stays separate.

Baraka remembers your first answer. Offering the wrong parcel costs trust and leaves it in the bag. A late or damaged run also costs trust. Finish a clean run to rebuild it. [Milestone checklist, tests and remaining work](docs/MILESTONES.md).

## Play the original commute demo

The checked-in `web/nairobi.wasm` was built from this Blood source. Run from this folder:

```sh
python -m http.server 8765 --directory web
```

On systems where Python is named `python3`, use `python3` instead. Open `http://localhost:8765` on the same machine. Do not double-click the HTML file: it needs an HTTP origin to load WASM. Choose Walk, Matatu, Boda, or Rest each day to finish the month while managing cash and energy. The starter runs on the client; no public server is needed.

## Developer setup

Compiler pinned to **Blood 0.0.26**. Read the official [Blood skill](https://github.com/anomalyco/blood/tree/dev/skills/blood) and [release notes](https://github.com/anomalyco/blood/releases/tag/v0.0.26). Pre-alpha with breaking releases; avoid unaudited crypto/TLS.

On the current Windows setup the compiler and bundled skill live under `%LOCALAPPDATA%\Programs\Blood-0.0.26`. Use `bin\blood.exe` and `share\blood\skill\SKILL.md` there if Blood is missing from PATH. Confirm the version with `blood --version`.

Windows: the compiler's Windows distribution is experimental. Use WSL2 Ubuntu for the simplest reproducible build, or the official Windows archive plus Clang 16+, LLVM `wasm-ld`, MSVC C++ Build Tools and Windows SDK for native Windows builds. Do not run remote scripts blindly. Review the official installer before running it. Linux/WSL:

```sh
# Debian/Ubuntu, install native and WebAssembly linker tools if absent
sudo apt update
sudo apt install clang lld
# Capture and inspect the official installer before executing
curl -fsSL https://raw.githubusercontent.com/anomalyco/blood/HEAD/tools/install/install.sh -o /tmp/install-blood.sh
# Review /tmp/install-blood.sh using less or your editor, then:
sh /tmp/install-blood.sh --version 0.0.26
export PATH="$HOME/.blood/bin:$PATH"
blood --version
```

Compiler checks and rebuild (from the package root; LLVM Clang 16+ and wasm-ld must be on PATH or specify `BLOOD_CC`, `BLOOD_WASM_LD`):

```sh
blood check
blood test
blood lint
blood build --target wasm32-unknown-unknown --emit cdylib -o web/nairobi.wasm
blood build -o nairobi_life
./nairobi_life
node scripts/test-wasm.mjs
```

These commands cover the commute demo. For the new district run the following from the project root. If native linking is unavailable, use `blood test --engine vm` in each package and still run the WASM checks.

```sh
cd sim
blood check
blood test
blood lint
blood build --target wasm32-unknown-unknown --emit cdylib -o ../web/district.wasm
cd ..
npm test
npm run bench
npm run bench:crowd
npm run build
```

With Vite running and Chrome installed, run `npm run test:browser`, `npm run test:week`, `npm run test:m6`, `node tests/home.mjs`, `node tests/rain.mjs`, `node tests/delivery.mjs` and `node tests/delivery.mjs --ride`. Set `BASE_URL` to the server URL including the trailing slash if it differs from `http://127.0.0.1:5173/`. To play the built district locally run `python -m http.server 8765 --bind 127.0.0.1 --directory dist`. Run `npm run bench:render` against a production preview for a throttled cold start and an isolated renderer replay.

## Project structure

```
index.html             Vite entry point for the 3D district
content/               fictional tuning and route
sim/                   independent Blood district package
web/district.wasm      compiled district logic
web/src/               sim port, input, Three.js rendering and React HUD
tests/                 replay, collision, route and HTTP browser checks
tools/bench/           headless district benchmark
package.blood          commute package metadata and export allowlist
sim.blood              domain rules + versioned WASM API (pure)
sim_tests.blood        six native Blood tests
main.blood             console entry point / smoke check
web/engine.mjs         typed-array-free ABI bridge, validates inputs
web/nairobi.wasm       compiled Blood module
web/index.html         original commute prototype
web/style.css          responsive design
web/app.mjs            input, display and local persistence
scripts/test-wasm.mjs  Node ABI integration checks
docs/ARCHITECTURE.md   detailed system architecture and roadmap
```

See [architecture](docs/ARCHITECTURE.md) for the technical boundaries of the two prototypes.
The source remains private. See the [asset register](docs/ASSETS.md) and [acceptance checklist](docs/MILESTONES.md) before considering any release.
