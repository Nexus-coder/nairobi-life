# Nairobi Life: Game Design Document

Version 0.1 · 29 December 2026 · All prices, routes and balance numbers in this document are fictional unless a source is linked.

## Read this first

- **The name is taken.** A free browser game called [Nairobi Life](https://nairobilife.fyi/) already offers matatus, rent, work and loans. Keep the name for your repo, but rename before public release. My working suggestion is **Mtaa** (neighbourhood); I have not checked its availability.
- **The field is crowded.** A [November 2026 roundup](https://charge.africa/games-like-lagos-life/) lists many games inspired by Lagos Life, some already in 3D. 3D alone will not set you apart. Playable work and a city you learn can.
- **Blood is very new.** It is [early pre-alpha with no backward compatibility before 1.0](https://github.com/anomalyco/blood), and version 0.0.26 reportedly treats [Windows as experimental](https://ai-tldr.dev/releases/anomalyco-blood-0-0-26/). Your repo is on a Windows path, so plan a WSL or Linux CI build.
- **Real Nairobi prices move.** Matatu operators announced a [fare rise in April 2026](https://www.kdrtv.co.ke/news/nairobi-commuters-pockets-set-to-bleed-as-matatu-fares-rise-by-25-following-fuel-price-hike/), and several commuter rail services are [suspended from 21 December to 4 January](https://k24.digital/news/how-to-budget-for-transport-after-kenya-railways-commuter-train-suspension). Keep every value in data files.
- **Limits of this research.** I have not played Lagos Life or seen your repository. The moving-around guide you linked would not load, and the official wiki now redirects to Vatar.

## Key decisions

| Question | Decision | What it costs |
| --- | --- | --- |
| Core fantasy | A newcomer who learns the city until the city knows them | Slower wealth fantasy than a tycoon game |
| Camera | Third-person follow, cutaway interiors | Less first-person immersion, far better on touch |
| Needs | Two visible: Energy and Fullness | Less Sims-like micromanagement |
| Work | Always played in the world, no auto-work | Each job takes real design effort |
| Social engine | Trust: credit, favours, hiring, gossip | Needs persistent NPC memory |
| Districts | Small seamless zones joined by rides | No unbroken city-wide walk |
| Player driving | Not in the MVP; ride as a passenger | GTA-style freedom arrives later |
| Multiplayer | After single-player is fun | No early social virality |

## 1. The experience

**Identity.** A warm, funny, grounded 3D life game about making it in Nairobi. Stylised low-poly, strong colour, painted matatus, red soil verges, jacaranda, afternoon rain, and a soundscape of hooting, calls from conductors and radio from kiosks.

**Fantasy.** “I arrived with a bag and KSh 1,500. Now the kibanda owner saves my plate, the rider picks my call, and I know which way to go when it rains.”

**Hook: the city remembers.** Money gets you things. A good name (*jina*) gets you things money cannot: food on credit, three days’ grace on rent, a tip about a job, a friend who will mind your stall.

**Audience.** Primary: Kenyans aged about 16 to 35 on Android phones, playing in 10 to 25 minute sessions. Secondary: the diaspora and life-sim players curious about the city. Aim for a teen rating.

**Why return.** A dream you chose is visibly closer (your room, your stall, your matatu). People have plans with you (Saturday football, a chama payout). The city changes with what you did yesterday.

**Design rules.**

1. If it can happen with your character’s body, it does not happen in a menu.
2. Every setback has a visible cause and at least two ways out.
3. Knowledge is progression: shortcuts, fair prices, good times of day, who to ask.
4. Nairobi shapes rules, not only signs.
5. No ethnic stereotypes, no poverty tourism. Characters have jobs, humour and ambitions.

## 2. The player’s first 15 minutes

Day 1 runs from 07:00. One game minute is 1.5 real seconds, and the clock pauses in dialogue and the phone.

| Real time | What the player sees and does | What it teaches |
| --- | --- | --- |
| 0:00–2:00 | Picks name, body, skin tone, hair, clothes and a dream. Picks a background: from upcountry, moving out within Nairobi, or fresh graduate. Each gives one small contact or skill, never a fortune. | Identity |
| 2:00–3:30 | Steps off a matatu at the stage with a bag. The conductor, Dee, shouts the route. A message from Mum: go to Mr Odhiambo, plot with the green gate. A boda rider, Kevo, points. The player walks there. | Movement, camera, asking directions |
| 3:30–5:00 | Mr Odhiambo hands over a key. The bedsitter has a mat, a bulb and a bucket. Rent is KSh 1,500, due in seven days (he lets newcomers pay the month weekly). The player drops the bag and sees the date circled on a wall calendar. | Home, inventory, the deadline |
| 5:00–6:00 | Steps outside. Neighbour Amina is filling a jerrican. At Wanjiru’s kibanda the player buys chai and mandazi (KSh 50) and watches it eaten at the bench. Wanjiru mentions that Baraka needs someone with legs. | Food, money, leads |
| 6:00–7:00 | At Baraka’s duka and dispatch counter. He asks one question; the answer sets his first impression. He offers a trial: three parcels. | Getting a job |
| 7:00–11:00 | Delivery run. Lift parcels off the counter. Addresses are landmarks: “blue door behind the posho mill”. One receiver is across the drainage channel: walk round by the footbridge, or ride a matatu (KSh 50). Board by waving at the right number, pay Dee, watch the street pass. One parcel is fragile, so jogging rattles it. Return to Baraka: KSh 450 plus a KSh 50 tip. | A real task, navigation, transport |
| 11:00–13:00 | Lunch (KSh 100), data bundle (KSh 100), explores the market. Clouds build. Amina asks for help carrying water later. Helping is free and raises trust. | Social choice |
| 13:00–15:00 | Evening at the market with KSh 1,700. Supper (KSh 100). The KSh 700 question: buy a mattress now (better sleep, more stamina tomorrow), buy a raincoat for KSh 400 (rain is forecast Thursday), or save. The week only just covers rent, so either purchase means earning more. Sleep. | A meaningful decision |

The player ends the night on a mattress or a mat, and the next morning’s energy shows the difference.

## 3. Core gameplay loops

| Loop | Cycle | The tension |
| --- | --- | --- |
| Minute | Notice an opportunity → choose how to get there → do the task → get paid and get a reaction | Speed against care, fare against sweat |
| Day (about 25 min) | Plan on the phone → work one or two hustles → eat → see someone or run an errand → sleep | There is never time for everything |
| Week | Rent, stock, chama contribution, family, Saturday football, one bigger opportunity | Cash flow against relationships |
| Long term | Skills and trust → better work → better home and tools → own business → employ neighbours → pursue your dream | Growth brings obligations |

**How the systems connect.** Jogging saves time but costs energy. Low energy lowers job quality. Poor quality lowers trust. Low trust closes credit, which matters most in a bad week. Riding saves energy but costs rent money. Skipping football for a shift earns cash and loses the friend who would have lent you a bicycle.

## 4. 3D world and movement

**Camera.** Third-person, about 5 m behind and 3 m up, orbitable, with gentle auto-recentring while moving. It pulls in near walls. Inside small rooms the roof and near walls hide. Counters and close inspection use a fixed task camera.

**Controls.**

| Action | Desktop | Touch (landscape) |
| --- | --- | --- |
| Move | WASD or arrows | Floating stick, left half |
| Look | Drag mouse | Drag right half |
| Jog | Shift | Push stick to its edge |
| Interact | E or click | One large context button; hold for more options |
| Phone | Tab | Phone button, top right |
| Task actions | Click and drag | Tap and drag, targets at least 48 px |

Offer tap-to-walk as an accessibility setting.

**Prompts.** Within 2 m and roughly facing a target, it gets an outline and a verb: “Greet Wanjiru”, “Board K7”, “Lift parcel”. Show one prompt at a time, nearest to screen centre.

**Districts for the full game.** Names are real areas; layouts, businesses and routes are original and compressed.

| District | Gameplay identity | Size | Order |
| --- | --- | --- | --- |
| Mtaa wa Stima (fictional Eastlands-inspired estate) | Home, kibanda, neighbours, first jobs | 240 × 100 m | MVP |
| Muthurwa and Gikomba-inspired market | Termini, sourcing, carts, haggling | 250 × 200 m | 2 |
| CBD | Stages, offices, crowds, no boda entry | 300 × 250 m | 3 |
| Ngara | Student rooms, repair shops, evening food | 200 × 150 m | 4 |
| Westlands | Tech firms, malls, nightlife | 250 × 200 m | 5 |
| Upper Hill | Corporate offices, towers, courier work | 200 × 200 m | 6 |

The real [Gikomba market has seen demolition for an upgrade in 2026](https://en.wikipedia.org/wiki/Gikomba_market), which is one more reason to build an inspired-by market rather than a replica. The CBD boda rule is a game rule: a ban has been [discussed](https://peopledaily.digital/news/ps-raymond-omollo-hints-at-plans-to-kick-out-boda-boda-from-nairobi-cbd), and you should check the current position before presenting it as fact.

**Seamless, streamed or separate.**

- Seamless: everything outdoors in one district, plus bedsitters, kiosks and vibandas.
- Streamed: the neighbouring district loads while you are on a matatu or train. The ride is a short playable scene (pay, chat, look out) and can be skipped once loaded.
- Separate scenes: malls, office floors, lecture halls and your larger homes.

**Vehicles.** Walking is free. Matatus follow fictional numbered routes (K7, K12) with visible numbers, shouted destinations, fares that rise at peak and in rain, and original paint art. A basic one is cheaper; a flashy *nganya* has music and costs more. Bodas go door to door and are dearer and riskier in rain. Commuter rail comes later: cheap and timetabled. Player vehicles arrive in the order bicycle, motorbike, car, and only then your own matatu.

## 5. Jobs and hustles

Every job gives a result screen with pay, what went well, and who noticed. Skills unlock new verbs, not only bigger numbers. Delivery and the shop counter are in the MVP.

### 5.1 Delivery runner

- **Inputs:** 1 to 4 parcels, landmark addresses, deadlines, your feet (later a bicycle or motorbike).
- **Play:** Choose the drop order and route. Read signs, ask people, avoid bumping the crowd.
- **Complete:** Hand each parcel to the right person.
- **Risk and reward:** KSh 150 each plus tips. Late or damaged lowers pay; a wrong recipient costs trust.
- **Skill, Streetwise:** reveals shortcuts, then lets you carry two more, then negotiate rush fees.
- **Replay:** new address mixes, rain, jams, stacked deadlines.

### 5.2 Shop counter

- **Inputs:** shelves, scale, cash drawer, the shop’s mobile-money phone, a queue.
- **Play:** Listen to an order, pull items from shelves, weigh sugar to the line, make change. Check that a payment really arrived before releasing goods. Decide whether to give *deni* (credit).
- **Complete:** Serve the rush, about 3 real minutes standing for 4 game hours.
- **Risk and reward:** KSh 600 base plus a bonus. Shortfalls come out of pay. Good credit calls build regulars.
- **Skill, People:** reads customers’ history, then handles complaints, then lets you reorder stock.
- **Replay:** different customers, price changes, stock-outs, haggling.

### 5.3 Second-hand clothes trader

- **Inputs:** capital, a sack, inspection eye, a selling spot.
- **Play:** Pick through a pile, rotate items to find stains and tears, haggle, carry the sack home, wash and iron, lay out the stall, call buyers, set prices.
- **Complete:** Sell or pack up at dusk.
- **Risk and reward:** Unsold stock ties up cash. A paid, designated spot is safe; an unpermitted pavement is busier but county askaris (*kanjo*) can seize goods. Nairobi’s governor has [spoken of regulating hawking with designated areas](https://www.kenyans.co.ke/news/126512-sakaja-rules-out-banning-street-hawking-explains-management-plan), so this rule has a real basis.
- **Skill, Trading:** shows fair-price ranges, then better bales, then hiring a seller.
- **Replay:** demand shifts with weather, payday and location.

### 5.4 Matatu conductor (*makanga*)

- **Inputs:** a route, seats, a cash pouch, your voice wheel.
- **Play:** Call the destination, seat riders, collect fares, remember who has paid, give change before their stage, tap the roof to signal the driver.
- **Complete:** Finish the round trips and hand over the agreed takings; you keep the rest.
- **Risk and reward:** Overpricing empties seats; unpaid fares come out of your share.
- **Skill, Hustle:** more seats tracked, better calls, later your own crew.
- **Replay:** peak, rain, rival vehicles, regular passengers.

### 5.5 Handcart and water hauling

- **Inputs:** a borrowed *mkokoteni*, jerricans or crates.
- **Play:** Load for balance, steer the cart, manage momentum on slopes and at crossings.
- **Complete:** Deliver the load with what survived.
- **Risk and reward:** KSh 300 a run, heavy energy cost. No entry fee, always available. This is the recovery floor.
- **Skill, Fitness:** bigger loads, less drain.
- **Replay:** load shapes, slopes, clients.

### 5.6 Cyber café and freelance desk

- **Inputs:** a rented computer or your own laptop, data, power, a client brief.
- **Play:** Walk-ins need forms filled, CVs laid out and prints handed over. Remote gigs are short puzzles: arrange a poster to match a brief, or connect logic blocks to fix a bug.
- **Complete:** Submit before the deadline.
- **Risk and reward:** Power cuts lose unsaved work. Rush jobs pay more and get rejected more.
- **Skill, Tech:** harder briefs, repeat clients, a route into a Westlands tech job and later your own studio.
- **Replay:** generated briefs and client temperaments.

## 6. Economy and player needs

**Fictional currency.** Kenyan shillings, held as cash or in **Chapaa**, an invented mobile wallet (check the name before release). Cash works everywhere but can run short of change; the wallet needs a charged phone.

**Needs** run from 0 to 100.

| Rule | Value |
| --- | --- |
| Energy drain awake | 3 per game hour |
| Extra drain | Jogging 12, carrying heavy 6 per game hour |
| Sleep | Mat 8 per hour, mattress 11, bed 13 |
| Fullness drain | 5 per game hour |
| Snack / meal | +25 / +35 |
| Fullness below 20 | Energy drains twice as fast |
| Energy below 20 | No jogging, job bonus unavailable |
| Zero | You sit and rest. No death, no hospital bill |

**Price sheet (fictional).** Chai and mandazi 50; chapati and beans 100; ugali and sukuma 100; matatu 50, peak 80, rain 100; boda 100 to 200; water 20; data 100; electricity token 150; weekly rent 1,500. The rent sits near a KSh 6,000 month, the low end of what [one 2026 report gives for bedsitters](https://thekenyatimes.com/lifestyle/cheapest-places-to-live-in-nairobi-in-2026/), but it is a balance value.

**Inventory** is physical: two hands plus a bag with six slots. A sack or jerrican fills both hands, which blocks jogging and boarding some matatus.

**Time** is the scarcest resource. **Savings** can sit in a home tin (easy to dip into), the wallet, or a **chama**, a rotating savings group: everyone pays weekly and one member takes the pot. You join only when members trust you, and missing a payment damages that trust.

### A sample first week

This path tries three of the jobs, so it needs content beyond the MVP.

| Day | What happens | In | Out | Balance |
| --- | --- | --- | --- | --- |
| Start |  |  |  | 1,500 |
| Mon | Deliveries; food 250, matatu 50, data 100 | 500 | 400 | 1,600 |
| Tue | Shop shift; food 200, water 20, power 150 | 600 | 370 | 1,830 |
| Wed | Clothes trade: stock 800, food 250, fares 130 | 1,400 | 1,180 | 2,050 |
| Thu | Rain rush deliveries; food 250, fares 200, send 500 home (asked on Tue) | 800 | 950 | 1,900 |
| Fri | Shop shift; food 200, data 100, water 20 | 600 | 320 | 2,180 |
| Sat | Half-day deliveries; football and shared food 300 | 400 | 300 | 2,280 |
| Sun | Rent 1,500; food 200 | 0 | 1,700 | 580 |

### A bad week, and the way back

Suppose you miss work Wednesday, Thursday and Friday and only buy food. You reach Sunday with KSh 1,110. Wanjiru lets you eat on *deni* (200), if she trusts you. Mr Odhiambo takes 1,110 now and gives three days for the remaining 390 plus a 150 late fee. Two cart runs earn 600, which clears the 540.

If trust is low, you still have options: cart work, a cheaper shared room, selling furniture, or one emergency call home per month. Debt never compounds, there is no real-money rescue, and there is no game over. After a second missed rent you move to the shared room and keep your skills, contacts and belongings.

## 7. NPCs and city life

**Three tiers keep it alive and cheap.**

| Tier | Count in a district | What they have |
| --- | --- | --- |
| Named | 6 to 15 | Name, home, schedule, goals, memory, trust in you |
| Regulars | 15 to 30 | Fixed habit and face, one fact remembered |
| Crowd | 10 to 40 visible | Walk the path graph, react, then despawn out of sight |

**Schedules** are time blocks (sleep, commute, work, eat, social) with a place for each. Rain, illness or your requests can override a block. Wanjiru opens at 06:00, buys stock at 10:00 and closes at 21:00. If you miss her, she is somewhere you can find.

**Traffic** follows lane splines. Vehicles keep distance, stop at stages and for pedestrians, and queue in jams. Pedestrians use pavements, paths and marked or habitual crossings. Vehicles never injure the player in the MVP: they brake and hoot.

**Reputation** is stored per person (trust, 0 to 100) with a few remembered facts: paid on time, broke a parcel, helped carry water. Facts travel along real social links after a delay. Amina tells Wanjiru at supper; Wanjiru’s customers hear it tomorrow. You can see this happen, and you can correct a bad story by making amends.

**Conversation** is short speech bubbles with two or three choices, mostly English with natural Kiswahili and Sheng (*sasa*, *niaje*, *poa*, *mathree*, *chapaa*, *mtaa*), and a tap-to-translate gloss. Sheng changes quickly and varies by place and age, so hire or recruit young Nairobi writers to review every line.

**Events come from state, with a visible cause.**

| State | What follows |
| --- | --- |
| Rain | Fares rise, the path floods, fewer walk-in customers, delivery fees rise |
| Evening peak | Queues at the stage, pricier boarding, more street sales |
| You did not restock the shop | A regular buys elsewhere and says why |
| You skipped a power token | Dark room, phone not charged, a job message missed |
| End of month | Customers have more cash, credit gets repaid |
| You kept two promises to Amina | She recommends you for better work |

A short journal line states each cause: “Fare is 100 because it is raining.” Randomness only chooses among plausible outcomes, using a seeded generator.

## 8. Progression

**Skills:** Streetwise, People, Trading, Tech, Fitness. You improve by doing. Levels 1 to 5 each unlock a verb or information.

**Career paths** can be mixed.

| Path | Start | Middle | Late |
| --- | --- | --- | --- |
| Logistics | Runner | Bicycle, then boda | Courier firm with riders |
| Transport | Cart, conductor | Driver | Own a matatu, then a SACCO |
| Trade | Shop hand | Stall | Shops and suppliers |
| Tech and creative | Cyber desk | Freelancer, office job | Own studio with staff |
| Food | Helper at a kibanda | Own kibanda | Café and catering |

**Housing** changes what you can do: mat in a bedsitter (sleep), better bedsitter with a cooker (cheap meals), one-bedroom with a desk (freelance from home), two-bedroom (a sibling or flatmate can stay), your own plot (rent rooms and become the landlord).

**Relationships** run from stranger to acquaintance, friend and close friend. Each step adds a real capability: a tip, credit, a loaned bicycle, a business partner. Family calls bring responsibilities and support. Romance is a later, opt-in system.

**Businesses** start as something you run by hand and only then delegate. Employees are people you already know, with reliability, honesty and their own schedules. Underpay them and they leave; train them and they may start a rival.

**Dreams** can be changed at any time: own a matatu painted with your own design; run the estate’s favourite kibanda; build a tech team; captain the estate football side to a cup; bring a sibling to the city to study; become the person the *mtaa* calls first. Money is a tool in all of them and the goal in none.

## 9. The MVP: one district, one week

**Scope.** Mtaa wa Stima, 240 × 100 m, one in-game week, one player, no server. A drainage channel splits it. Pedestrians cross on a footbridge at the far south; matatus use the road bridge. That one piece of geography makes the fare-or-feet choice real.

### Essential and deferred

| Essential | Deferred |
| --- | --- |
| Walk, jog, orbit camera, touch and keyboard | Player driving, boda rides |
| Home, two stages, duka and dispatch, kibanda, market stalls | Other districts |
| Delivery and shop counter jobs | Trader, conductor, cart, cyber jobs |
| Energy, fullness, money, rent, trust | Chama, businesses, skills beyond Streetwise and People |
| 6 named NPCs, up to 12 crowd, 2 matatus | Romance, football match |
| Day and night, one rain event | Seasons |
| Local save, export and import | Accounts, multiplayer |

Delivery is the recovery job in the MVP: it needs no gear and is always offered.

**Cast:** Baraka (duka and dispatch), Wanjiru (kibanda), Mr Odhiambo (caretaker), Amina (neighbour, nursing student), Kevo (boda rider and guide), Dee (conductor).

### Exact interactions

| Target | Verb | Result |
| --- | --- | --- |
| Bed or mat | Sleep | Skip to chosen time, restore energy, save |
| Calendar | Check | Rent due and balance |
| Water drum | Fetch | Carry jerrican home; optional help for Amina |
| Kibanda bench | Order, eat | Pay, sit, restore fullness |
| Market stall | Buy | Mattress 700, raincoat 400, snacks |
| Baraka | Take job | Start delivery or counter shift |
| Parcel | Lift, hand over | Updates job state |
| Shelf, scale, drawer | Pick, weigh, give change | Counter job |
| Door | Knock | Right or wrong recipient |
| Stage | Wave, board, pay or wait | Ride to the other stage |
| Any named NPC | Greet, chat, ask way, ask favour | Trust and information |
| Phone | Jobs, wallet, messages, journal, map | Supports the world; cannot perform jobs |

### Asset inventory

| Asset | Quantity |
| --- | --- |
| Shared humanoid rig with swappable heads, hair, clothes and colours | 1 rig, about 6 outfits |
| Animations: idle, walk, jog, carry, sit, eat, sleep, talk, wave, hand over, reach | 11 |
| Modular building kit: walls, doors, windows, roofs, iron sheets, railings | About 25 pieces |
| Hero interiors: bedsitter, duka, kibanda | 3 |
| Vehicles: matatu in two liveries, saloon car, parked boda | 3 meshes |
| Props: stall, crates, jerrican, parcel, scale, shelf goods, bench, poles, drum, trees | About 35 |
| Shared texture atlases | 2 at 1024 px |
| UI icons | About 30 |
| Audio: ambience, rain, footsteps, matatu, UI, short voice calls, one original music loop | About 20 clips |

For an open-source repo, prefer CC0 or original assets and record each licence. Check that any animation service lets you redistribute its raw files before committing them. License code and art separately.

### Acceptance criteria

1. A new player reaches first pay within 10 minutes without outside help (at least 4 of 5 testers).
2. Both jobs require movement or manipulation in the 3D scene and can be failed partially.
3. The player can walk every route and can also ride between stages.
4. A seven-day run can end with rent paid, in arrears, or recovered.
5. The same seed and command log produce the same simulation state.
6. Saving, closing the tab and reopening restores the day, money, trust and position.
7. The performance targets in section 11 pass on a real low-end Android phone.
8. At least 3 of 5 testers choose to start a second day unprompted. If they do not, fix the fun before adding content.

**Effort.** For a solo developer working part time I would plan on roughly 4 to 6 months, mostly on character feel, mobile controls and content. This is a planning guess, not a measurement.

## 10. Roadmap

| Phase | Adds | Gate to move on |
| --- | --- | --- |
| 0. Spike | Blood to TypeScript bridge, a capsule walking a grey-box street on a real phone | 30 FPS, save round trip |
| 1. MVP | Section 9 | Testers return for day two |
| 2. A fuller week | Trader and cart jobs, chama, furniture, bicycle, football | Week two still offers new choices |
| 3. Three districts | Market and CBD, ride scenes, conductor job, streaming | Load under 5 s between districts |
| 4. Persistence | Accounts, cloud saves, server-validated economy on your VPS | No client can create money |
| 5. Asynchronous social | Visit homes, buy at friends’ stalls, shared chama, gifts with limits | Moderation and reporting work |
| 6. Live presence | Small zone rooms of about 30, emotes, text chat | Load test passes |
| 7. Shared city | Player businesses, employment, player matatu routes, community events | Economy stays stable over weeks |

**Server design for later.** The server owns money, inventory and trades, and runs the same versioned simulation rules natively or as WebAssembly. Clients send intentions, not results. Movement is validated, not fully simulated. Before collecting accounts, plan for Kenya’s Data Protection Act, age limits, blocking and reporting.

**Deliberately postpone:** real-money purchases, voice chat, crime and police systems, elections, user-uploaded art, open free driving, native apps and more cities.

## 11. Performance

**Reference device:** an Android phone with 3 to 4 GB RAM and an entry-level GPU, in Chrome. Buy or borrow one early. Emulated throttling is not enough.

| Measure | Target |
| --- | --- |
| Frame rate | 30 FPS; 95th percentile frame at or below 40 ms |
| Main-thread work per frame | At or below 20 ms |
| Simulation step (10 per second) | 95th percentile at or below 3 ms |
| First load, compressed | At or below 8 MB; playable within 10 s on a 10 Mbps link |
| Draw calls | At or below 120 |
| Visible triangles | At or below 100,000 |
| GPU texture memory | At or below 32 MB |
| JavaScript heap | At or below 200 MB |
| Heat test | 15 minutes with less than 15% frame-rate loss |

**First scene triangle budget:** player 3k; 6 named NPCs 12k; 12 crowd 12k; vehicles 12k; buildings 35k; props 20k; ground 2k; total about 96k.

**Rendering rules.** Cap device pixel ratio at 1.25 and lower it dynamically. Use one sun and one sky light, blob shadows, no post-processing. Instance props and merge static geometry by block. Compress meshes and textures and count the decoder size in the load budget. Animate distant characters at half rate. Pause when the tab is hidden.

**Profile separately.**

- Simulation alone: run the WebAssembly headless in Node for 1,000 game days and with 10 times the NPCs; record step time and memory growth.
- Renderer alone: replay a recorded snapshot stream with the simulation switched off; record draw calls, triangles and frame time.
- Together on the phone: use remote debugging with marks around step, snapshot copy and render, plus an on-screen overlay.

**What belongs where.**

| Blood (WebAssembly) | TypeScript and Three.js |
| --- | --- |
| Clock, needs, money ledger, rent | Meshes, materials, animation, camera |
| Job state machines and scoring | Input, player movement and collision |
| NPC schedules and choices, trust, gossip | Interpolating NPC and vehicle transforms |
| Traffic as positions along lanes | Turning lane positions into 3D transforms |
| Weather state, seeded randomness, save data | Rain visuals, audio, HUD, storage |

Player movement stays in TypeScript for responsiveness; the simulation receives positions and validates interactions. Keep the step on the main thread at first, but pass only messages so it can move to a Web Worker unchanged. Blood will not speed up draw calls, skinning or shaders.

## 12. Differentiation

Based on public documentation, not hands-on play. [Lagos Life launched on 1 October 2026](https://thelagosreview.ng/playing-lagos-life-and-making-it-big-in-a-virtual-city-yusuf-zay/) as a multiplayer browser life sim and is evolving fast.

| Area | Lagos Life | Nairobi Life proposal |
| --- | --- | --- |
| Work | Career shifts, with an [auto-work option](https://lagoslife.app/wiki/money-and-work) | Every job is played |
| Needs | [Six draining needs](https://lagoslife.app/wiki/glossary) | Two, plus relationships that enable things |
| Travel | A choice among [transport modes](https://lagoslife.app/wiki/glossary) | Routes, stages and shortcuts you learn |
| Social | Real players, chat, [elections and courts](https://lagoslife.app/wiki/social) | NPCs who remember first, players later |
| Start | [Rich or indebted starting lottery](https://tabgamehub.com/games/lagos-life) | Chosen background, modest differences |
| Alone | An [unofficial review](https://lagoslife.xyz/review/) found quiet hours feel empty | Full of routines with nobody online |

**What to learn from it:** instant browser access, a short weekly bill that gives urgency, and local detail that players recognise and share. **Where not to compete yet:** scale, politics, property depth and live population.

**The one-sentence pitch:** a 3D Nairobi where you learn the routes, do the work with your own hands, and build a name that opens doors.

## 13. Coding agent specification: first playable

**Goal.** A browser build where the player wakes in a bedsitter, walks a 3D district, completes a three-parcel delivery, rides a matatu, eats, sleeps and sees rent approaching.

**Before writing code.** Read the existing repository. Keep the current simulation demo and tests working. Check what Blood 0.0.26 really supports for WebAssembly exports, linear memory and builds, using its bundled docs, not memory. Pin the version. If Windows builds fail, document a WSL or Linux CI route. Report blockers before working around them.

**Stack.** TypeScript, Vite, Three.js, React for HUD and phone only, Blood compiled to WebAssembly. No physics engine: use capsule against axis-aligned boxes.

**Layout.** `sim/` (Blood), `web/src/sim-port/`, `web/src/render/`, `web/src/input/`, `web/src/ui/`, `content/` (JSON), `tools/bench/`, `tests/`.

**Simulation interface.** Integers only for money (KSh), positions (cm) and time. Fixed step of 100 ms. One game minute is 15 steps.

```ts
export const SIM_ABI = 1;

export type Command =
  | { t: 'playerPos'; xCm: number; zCm: number; gait: 'idle' | 'walk' | 'jog' }
  | { t: 'interact'; target: string; verb: string; arg?: number }
  | { t: 'choose'; dialogue: string; option: number }
  | { t: 'pause'; on: boolean };

export interface SimPort {
  abiVersion(): number;
  init(seed: number, save?: Uint8Array): void;
  push(cmd: Command): void;
  step(): void;
  snapshot(): Snapshot;
  drainEvents(): SimEvent[];
  serialize(): Uint8Array;
}
```

The snapshot holds clock, weather, money, needs, carried items, job state, and each agent’s id, lane or path node, progress and activity. Prefer a fixed integer buffer across the WebAssembly boundary. Reject a mismatched ABI or save version with a clear message.

**World coordinates** in metres, x west to east, z north to south.

| Place | x, z |
| --- | --- |
| Bedsitter door | 25, 20 |
| Water drum | 38, 24 |
| Kibanda | 65, 30 |
| Main road (east to west, 10 wide) | z = 50 |
| Stage A | 50, 43 |
| Duka and dispatch | 80, 64 |
| Drainage channel (6 wide) | x = 140 |
| Footbridge | 140, 92 |
| Stage B | 180, 57 |
| Market stalls | 200, 30 |
| Six delivery doors | Spread on both sides of the channel |

**Tuning.** Walk 2.5 m/s, jog 4.5 m/s. Matatu every 30 game minutes, fare 50 (rain 100). Start at 07:00 with KSh 1,500, energy 80, fullness 60. Parcel 150 each, tip 50 if all arrive intact and on time. Shop shift 600. Rent 1,500 on day 7. Put every value in `content/balance.json`; other rules are in section 6.

**Milestones, in order.**

| Milestone | Build | Done when |
| --- | --- | --- |
| M0 | Blood module loads, steps and serialises; headless benchmark | Determinism test passes |
| M1 | Grey-box district, movement, camera, touch, collision | Runs at 30 FPS on the reference phone |
| M2 | Prompts, doors, bed, kibanda, money and needs HUD, save | Eat and sleep loop works |
| M3 | Delivery job with carrying and fragile parcel | First pay earned in the world |
| M4 | Matatus, stages, fares, rain | Ride or walk both finish the job |
| M5 | NPC schedules, dialogue, trust, rent and arrears | Seven days end in paid, arrears or recovery |
| M6 | Shop counter job, art pass, audio, onboarding | Section 9 criteria pass |

**Do not build:** multiplayer, accounts, player vehicles, extra districts, procedural city generation, real-money anything, or menu buttons that perform a job.

**Working rules.** One milestone per pull request. Each includes tests, a phone performance reading and a short note on what changed. Use placeholder shapes until M6. Use only assets with recorded licences. Ask before changing the simulation interface.

## Open questions for you

- How many hours a week can you give this? It decides whether the shop counter job belongs in the MVP.
- What phone will be your reference device?
- Do you know writers or players in Nairobi who can check language, places and tone? Recruit five before M5.
