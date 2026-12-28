# The overworld made continuous: one walkable world, streamed in chunks (the plan)

Written 2026-12-27 by Fable at the owner's word (archive N145: "replace the disconnected node-boxes with **ONE CONTINUOUS, CHUNK-STREAMED WALKABLE WORLD** (like *Elder Scrolls: Arena* / *Kenshi*) right now ... **BEFORE** Phases 4 & 5 build Named NPCs, interiors, schedules, and companions on top of them!"). **It replaces `docs/OVERWORLD_PHASE3_5.md`, which is cancelled. APPROVED 2026-12-27 (archive N146: "GO ON CONTINUOUS WORLD AUTOPILOT!"), with all seven picks of section 10 as written; built on autopilot, pieces 0 to 4.** Where it chooses something the owner did not say, it is marked **Fable's pick**. Every number is a first guess.

**Why, in the owner's words (N145):** "Building separate ambush mini-arenas feels like bloat." "The "long walk" between places is a classic Xianxia trope: it gives organic world interactions as a mortal early on, makes **Flying on a Sword** later feel genuinely fast and magical, lets you scout/stalk caravans and flee patrols cross-country on real terrain, AND directly proves out the exact chunk-streaming architecture we will later reuse for 3D Voxels!"

## 1. What it is, in one paragraph

Today the world is 48 boxes. You stand in one, press E at a gate, and the clock jumps you into another; a meeting on a road is a third little box. After this plan there is **one land**: the same 48 places set down on a real continent with real roads between them, and you walk out of a town's gate, along the road, past the caravan that is really on it, and in at the next town's gate, with no screen in between. **The world's rules do not change at all:** every caravan, band, patrol, host, price and season is still worked out on the 48-place graph, exactly as now. What changes is what is drawn and walked: only a small ring of the land round you exists at any moment, made fresh from the world's seed as you come near and forgotten as you leave.

## 2. What you will be able to do when it is done

1. Walk from your home's gate to the next village along a real road, in about 40 seconds, through the land the map says lies between.
2. Leave the road: cut across a forest, follow a river to its bridge, climb to a pass.
3. Meet whoever the world has on that road that day, **moving**: a caravan's carts rolling, its guards walking beside them, a patrol marching, a band lying in the trees by a bend.
4. Pass them in peace, shadow them through the trees, or strike where the ground suits you: a bridge, a cut in the rocks, a bend in the wood.
5. Break a cart open and see its real load fall on the road, and pick it up: `+10 ORE → PACK`, `+85 GEMS`.
6. Chase the last guard down the real road before he reaches the next gate. Run from a patrol across country and lose it.
7. Watch a host that marches on your town come up the real road to the real gate, and fight it there.
8. Walk into a walled town by its gate, because the wall is really there.
9. Still hire a carriage and still use the waystone between your home and the Tower, exactly as now ("Keep fast travel 100% intact").
10. Step through the Tower Gate, in the middle of the land, into the Tower as it is today.

## 3. What is settled (the owner, N145)

| Settled | The owner's words |
|---|---|
| **3.5 is cancelled** | "CANCEL `docs/OVERWORLD_PHASE3_5.md` (do NOT build the 5 separate ambush mini-arenas)!" |
| **Rule A3, clarified** | "off-screen sim stays 100% on the lightweight 48-node graph; on-screen view streams only a small active ring of deterministic chunks — NEVER allocating one giant full-continent tile array in RAM!" |
| **The world's rules stay** | "Keep `Overworld`, `worldgen.ts`, `economy.ts`, `settlements.ts`, `realms.ts`, `founding.ts`, `wanted.ts`, `outlaw.ts`, and all 10,000-year soak / longevity / cross-OS fingerprint rules **100% intact!**" |
| **The scale** | places "**~120–180 tiles apart** (~25–45 seconds on foot as a mortal; ~6–10 seconds on a flying sword later ... not 40 minutes of empty grass!)" |
| **Chunks** | "**32×32 tile chunks** deterministically from `(worldSeed, chunkX, chunkY)`", "a **3×3 or 5×5 active chunk window**", "locked 60 FPS" |
| **What is set into them** | "towns (with real open/breachable gates & walls), bandit camps, ruins, landmarks, the Tower, rivers/bridges, ridges/passes, forests, marshes, and curved/organic dirt roads" |
| **Parties are live** | "Retire the disconnected `Location.kind === 'road'` box-map hack." A party "whose interpolated position along its road falls inside the active chunk window **materializes live and physically walks/rolls along the real road**"; on leaving the window, fast travel or a save, "its updated guards, cargo, and witness bounty write cleanly back to `Overworld.parties`" |
| **The Tower is apart** | "stepping through the Tower Gate enters instanced Tower floors exactly as today (zero changes to Tower combat, Tower floors, or `tests/bot.ts`)" |
| **Fast travel stays** | "Hired Carriages and the home↔Tower Waystone remain for QOL so walking is always fun and never a forced chore" |
| **Kept from 3.5** | "Physical ground loot pickups with clear text", "live moving convoys/fleeing witness on real roads (never frozen test fixtures)", "a clean non-overlapping battle HUD" |
| **The test room** | "Keep `TEST ROOM: THE ROAD: AN AMBUSH` and `THE SIEGE` working cleanly on real continuous chunks" |
| The combat bar (rule D) | locked by N144, and not withdrawn |

**Two older words this replaces, written here so neither is merged silently:** standing rule A3 said "Never build one giant continuous tilemap ... only the node the player stands in renders"; and the outlaw's brief of N128 said "never a giant empty seamless road map". The owner's newer word keeps what both guarded against (one giant map in memory, empty walking) and drops the boxes.

## 4. What stands today, checked against the code (2026-12-27)

- **The owner's count was "only ~4 files".** Four files *make* the boxes (`nodes.ts`, `roads.ts`, `travel.ts`, `GameScene.ts`). But **about 27 files ask "which place does the party stand in"** (shops, markets, the forge, farming, founding, sieges, the wilds, rest, the save), **about 30 rule files read the map under your feet, and 24 test and check files walk the boxes** (the browser check alone is 2,600 lines). The plan is shaped so that nearly all of those keep working untouched (section 5); it is still the largest change made to this game.
- **The map's own numbers fit the owner's scale.** The 48 places lie on a grid 200 map units apart (plus or minus 55). At **0.75 tiles to a map unit** neighbours are about 150 tiles apart, and you walk 4 tiles a second: **about 38 seconds**, and the longest roads about 80. The continent is about **1,200 by 900 tiles: about 1,100 chunks.**
- **A party's place on its road is already worked out from the day** (`whereIs`): the place behind, the place ahead, and how far between. It is never stored. That is exactly what materializing needs.
- **A place is already built fresh from the world's state each time** (`buildPlace`), and its picture is painted once at 16 pixels a tile. A chunk is the same idea, smaller.
- **Honest note on the guardrail:** the whole continent's tiles would be about 1 MB, which no browser would notice. The rule matters for everything else: a whole-continent picture would be over a gigabyte, the people and props on it could not be stepped, and 3D will not forgive it. The plan follows the rule to the letter.
- **One real clash, which the owner has not been asked yet: the clock (question 1).** A day lasts 90 seconds. The road to the next village is "two days" on the graph. At the owner's scale you walk it in 38 seconds. Both cannot stay true.

## 5. The design, in six decisions

1. **Two scales, and the small one never writes to the big one's rules.** The graph, the clock and every rule above them stay as they are. A new thing, **the continent plan** (`src/sim/continent.ts`), turns the graph into geography once a session: where each place lies in tiles, the curved line of each road, the rivers, the ridges, which land each stretch of ground is. It is worked out from the world's seed with dice of its own, **never saved, and never touches the world's dice**: so the soak, the longevity lines and the fingerprints cannot move. A test proves it by running the same worlds with and without it.
2. **A chunk is 32 by 32 tiles, made from `(seed, chunkX, chunkY)` and the plan** (`src/sim/chunks.ts`): its ground, its trees and rocks and water, the stretch of road or river crossing it, and its share of any place that stands on it. **Whole numbers only** (no sines, no powers), so Windows and GitHub's Linux make the same chunk to the last tile.
3. **A place is still built by `src/sim/nodes.ts`, and is set into the land where it stands.** The same lots, the same buildings in the same slots, the same square. Its edge becomes real: a wall where the settlement has built one, with an opening at each road; open country where it has not. So a town looks as it does today, standing in a landscape. **The 27 files that ask "which place am I in" still get an answer:** while you are on a place's ground, that place; on the land between, a new answer, "on the land" (`Location` gains the kind `land`). Nothing that sells, heals, stores or builds needs to learn anything.
4. **The map under your feet is still a `Floor`** (**Fable's pick**): a window of 5 by 5 chunks (160 by 160 tiles) that slides with you. Positions are true positions on the continent, and the window knows where its corner is. So fighting, path-finding, shots and cover work on the land as they do in a town, with the Tower's code paths unchanged. The alternative, shifting every position each time the window moves, is cheaper to start and breaks quietly every time something new is added; with named people coming in Phase 4, true positions are the right foundation (and the one 3D will want).
5. **A party in the window is real bodies; outside it, a row of numbers, as now** (`src/sim/muster.ts`). Its people walk in order along the road's own line, its carts roll as solid things you can hide behind. **Nobody is anybody's enemy until something makes them so:** a caravan's guards watch you pass; a band steps out and asks its toll; a patrol asks the price on your head; steel is drawn by a blow or by a hand on a guarded cart. When a party leaves the window, or you save, ride, use the waystone or die, **the same function that closes a road's meeting today (`noteRoad`) writes it back**: who fell, what was taken, who lived to tell.
6. **Four places stay rooms of their own, as now:** the Tower's floors, the inside of your house, the test room and the Heavenly Realm.

### The combat bar (standing rule D, LOCKED by N144), read on the land

> **"Overworld combat (road ambushes, tolls, sieges, camp raids, duels) MUST be as good as a Tower floor — if not better."** "Never ship flat unit-test-fixture rectangles with frozen placeholder sprites for playable combat!"

The five lines that make it checkable were Fable's, in the cancelled plan. They move here, and **this plan alone does not pass all five. I say so plainly: it is question 6.**

| | The line | With this plan |
|---|---|---|
| 1 | **Ground:** full cover, low cover, a chokepoint and a second way round it, wherever a fight is *set*: a road's ambush place, a gate under siege, a camp. (An open field is an open field; you choose where to strike.) | **held** (a test reads every ambush place, gate and camp of three worlds) |
| 2 | **People:** nobody stands frozen; everyone has something to do before steel is drawn. Three roles or more in a fight of four or more, and a leader with at least three told moves | **the first half held** (everyone walks, rolls, watches, waits in hiding). **Roles and a leader's told moves: not in this plan** |
| 3 | **An opening:** a fight starts with a beat you see and hear, never with people simply turning hostile | **in part:** a band steps out of the trees, a host comes up the road. **Your own strike from hiding: not in this plan** |
| 4 | **A payoff you see:** what you win falls on the ground, and words say what it is and where it went | **held** |
| 5 | **A clean screen:** one strip says how the fight stands, and nothing lies over anything | **held** |

## 6. The pieces, in the order they would be built

Each piece ends committed and pushed to the alpha with the tests, the build, and the browser check's parts for what changed, their pictures looked at. **The game keeps working on every commit:** the continuous world is built beside the boxes behind one switch, the switch is turned at the end of piece 2, and the boxes are deleted in piece 4. Times are my working time and are estimates; this is new ground, so read them as plus or minus a third.

### Piece 0. Prove the numbers first (about 3 hours) — BUILT 2026-12-27: every line that can be measured before the land is walked holds (`docs/REVIEW_LOG.md` has the table)

A throwaway chunk maker, window and picture painter, measured against section 7 before the game is cut open. **If a line of section 7 cannot be met, I stop and say so** (that is a real blocker, the one kind the autopilot stops for).

### Piece 1. The land, as rules only (about 10 hours; seen in the inspector, not walked) — BUILT 2026-12-27. **One thing is less than written below: about 4 roads in 100 are too short to hold an ambush place, and have none** (`docs/DECISIONS.md`, "The continuous world, pieces 0 and 1")

- **The continent plan:** each place's footprint (room is kept for a place to grow to a city); **each road a curved line** that goes round other places and crosses water only at a bridge or a ford; **rivers** through the river crossings; **ridges** with their passes; the land of each stretch by the nearest place's ground, with ragged borders.
- **The chunks:** ground by land (the tiles the seven grounds already have), trees, rocks, pools, brush; the road; **natural places for an ambush set by the land itself, at least one on every road** (a bridge, a cut through rock, a bend in thick wood, a causeway through a marsh, a hollow lane): what the five grounds of 3.5 were for, as parts of the world instead of separate maps.
- **Wild places** (a camp, a landmark, ruins, the beasts' ground) and **the Tower's court** set in the same way as settlements.
- **The World Sim Inspector gains THE LAND:** the whole continent drawn small (one dot a tile, sampled, never the tiles themselves), with roads, rivers, places and the parties' marks, so it can be looked at whole before it is walked (rule B2).
- **Tests** (`tests/continent.test.ts`, `tests/chunks.test.ts`): the same seed gives the same chunk, on both machines (a fingerprint held in the test); **every road can be walked from gate to gate by the widest body, in three worlds**; no two places overlap; every river a road meets is bridged; a place that grows a tier still fits; the lines of section 7 for time and memory; the world's fingerprints unchanged.

### Piece 2. Walking it (about 16 hours) — BUILT 2026-12-27, and the switch is turned. **Three things are other than written below, each a Fable's pick in `docs/DECISIONS.md` ("The continuous world, piece 2"):** the window is one map with its corner told and everything at its true spot (in `src/sim/window.ts`, a file of its own, not in `world.ts`); **the world map's [1] WALK is kept as a quick jump for the road's days**, and that walk, a watch that stops somebody and a stopped carriage still open Phase 3's small road map until piece 3 retires it; and each new day what the party is far from catches up with the world (so that the wilds beside your home grow back while you sleep there).

- **The sliding window** in `src/sim/world.ts`; every read of a tile through one function (a test fails the build on any other); the new `land` location; arriving in a place is crossing onto its ground (the banner, the headline, the red line of a claim or a host, as now, with no loading).
- **`src/game/GameScene.ts`:** a picture per chunk, made as it comes into the ring and dropped as it leaves; **never more than one chunk made and one painted in a frame.** The camera, the small map in the corner and the world map show where you truly are.
- **Gates are ways, not menus.** E at a gate no longer opens the road's screen: you walk through. The signpost beside it still says where the road leads and who passed. **Lying in wait** becomes **WATCH THE ROAD** at any signpost: the days run, as now, until somebody is about to come into sight (three days at most), and then they really come.
- **The wilds as you walk in:** beasts and things to gather stand on a wild place's ground as now, remembered as now. **On the land between, thinly (Fable's pick, question 5):** a pack here and there by the land, a few spots to gather; where you cleared a stretch is remembered for the days the wilds already use, and no longer.
- **The save:** where you stand on the land is two numbers on the save you have (version 15 stays). A save from before the change wakes you on the square of the place you were in. Nothing of a chunk is ever saved.
- **Kept working, each with its test:** the waystone, carriages, your house, beds and the death rule, founding at a stake, the yard and the fields, a camp you keep, the rest that never sleeps past a host.
- **The browser check's walking parts are rewritten** (it reaches places by walking the land, on a clear road), and a new part `walk` measures the frames (section 7). `tests/bot.ts` is not touched.
- **Before the switch (the owner, N146): "Keep Piece 0 + Piece 1's performance, walkability, and cross-OS chunk fingerprint tests 100% green before turning the switch in Piece 2."**
- **At the end of this piece the switch is turned:** the alpha is the continuous world, with nobody on its roads yet but marks on the map.

### Piece 3. The people of the roads, live (about 14 hours) — BUILT 2026-12-27. **Where it is other than written below, each is a Fable's pick in `docs/DECISIONS.md` ("The continuous world, piece 3"):** the world map's walk is kept and has no dice (it stops where a band or a patrol would stop you, and sets you down on the real road short of them); a band always steps out; a hired carriage is never stopped; WATCH THE ROAD ends as somebody really comes (no screen); a cart's lock can be broken while it is guarded; a host is at peace until it is struck, and 12 of it are on the road at once; a price is set when a meeting is written back, and a save in the middle of one carries its tally; the test room's road scenes play on the test world's own land, not on a small made one; a party at peace is named once.

- **Materializing and writing back** (decision 5), for all five kinds: caravan, carriage, patrol, band, host. At most six parties as bodies at once (the nearest), the rest stay marks.
- **Carts that roll and can be broken open** (`src/sim/carts.ts`): a lock with health; **what falls is the cart's real load, piece for piece**, as crates, sacks, bundles and caskets, and a strongbox's gems as gems. Picking up says `+10 ORE → PACK (sell at a Market Board)` the first time and `+10 ORE` after; `PACK FULL: 20 ORE stays on the road` when it is. **Goods leave the cart when you pick them up**, so what you leave is still the caravan's: nothing is made and nothing vanishes (Phase 3's own test).
- **Meetings in the open:** a band waits in the trees at its road's ambush place and steps out when it sees you; pay, fight, or **run**. A patrol with a price on your head gives chase, and loses you when you are out of its sight for long enough. `Location 'road'`, `buildRoad` and the dice that stopped a walk are retired; what a stopped walk *asked* of you (the toll, the price) is unchanged.
- **The witness on the real road** (the owner, N144: "keep it!"): his rule stands; he runs for the nearest gate, and he has told once he is out of the window or through it.
- **What the world's dice decide between two parties you can see** (a band stopping a caravan on that day) is shown, not fought: the cart halts, the band takes its half, it rolls on. You may take a hand. Soldiers and bandits fighting each other by themselves is Phase 5's ("arriving part way through a fight").
- **A host on the real road** (questions 3 and 4): it marches as a column to the gate of the road it came by. When it gets there the battle is Phase 3's battle, from the real gate.
- **One clean battle strip** for a meeting and a siege, in a band of its own: who they are, how it stands, the haul. Under it no building's name is drawn, and no militiaman carries a word.
- **The test room:** THE ROAD: AN AMBUSH, THE ROAD: A TOLL and THE SIEGE on a small made land of real chunks (a town, a road with a bridge, a wild place).
- **Tests** (`tests/muster.test.ts`, with `roads.test.ts` and `battle.test.ts` rewritten on the land): a party seen and left alone writes back exactly what it was; a meeting is still the party's own numbers; a robbery moves real goods; nobody got away, no price; leaving by every way (walking off, a save, a carriage, the waystone, a death) writes back once and only once; a host reaches its gate on its day whether or not you watched it come.

### Piece 4. The close (about 8 hours) — BUILT 2026-12-27. The boxes' code is gone; the soak prints the same as before the continuous world; the walk is measured with six parties on every road; a fresh reviewer found one High and four Medium faults, all mended (`docs/REVIEW_LOG.md`; the picks: `docs/DECISIONS.md`, "The continuous world, piece 4"). **THE STOP: the owner walks the land, and the outside reviewer audits.**

The boxes' code is deleted. The testers' guide (a new path to play), the wiki's pages, `docs/HOW_IT_WORKS.md`. `npm run world:soak` and the fingerprints, to show the world's rules did not move. **The whole browser check**, every changed screen photographed at its fullest and looked at. **The self-audit by a fresh reviewer:** exploits (beasts that come back for endless gems, a cart robbed twice, a party written back twice or never), the save, the layers, every picture, section 7's lines measured again, and rule D fight by fight. **Then the owner walks it.**

**All five together: about 51 hours of my working time** (Phase 3 was about 26, Phase 2 about 33). I will say at the start of each piece how long it should take; `/cost` shows the spend.

## 7. The lines it must hold (named constants in `src/data/continent.ts`; each is a test or a measured part of the browser check)

| What | The line | How it is checked |
|---|---|---|
| **Frames** on a three-minute walk across twenty chunk borders or more, in forest, with a caravan and a pack of beasts in sight | the game's own work in a frame: half of them under 8 ms, 99 in 100 under 16 ms, **none over 33 ms** | the browser check's part `walk` prints them and fails over the line. (The check's browser has no real graphics card, so it measures the game's work, not the screen. For your own PC: a frames-a-second counter behind the test switch.) |
| **A border crossing** | at most one chunk made and one painted in a frame; no frame over the line above | the same part |
| **Making a chunk** | 2 ms on average, 8 ms at worst on this PC (GitHub is allowed three times that) | a test over 2,000 chunks of three worlds |
| **The continent plan** | under 50 ms a world, once a session, made only when first walked: a new world is no slower to make than today (about 350 ms) | a test |
| **Chunks in memory** | 25 in the window, 64 kept at most: **about 64 KB of tiles, never the continent** | a test walks a whole road and counts; a second test fails the build if anything is sized by the continent's width times its height |
| **Chunk pictures** | 16 alive at most, about 17 MB (the picture of a city alone is 6 MB today) | the browser check counts them |
| **Memory over time** | after ten minutes' walking over 300 chunks, the game's memory within 15 MB of where it began | the browser check |
| **Bodies** | at most 6 parties and 80 fighters and carts as bodies at once | a test |
| **The save** | after a 300-chunk walk, within 4 KB of what it was before; **no chunk, tile, picture or body in it**; a lived world still under 100 KB and every save under 500 KB | a test reads the saved text |
| **The world's rules** | every fingerprint of the soak and the longevity tests identical with and without a continent ever being made | a test, and `npm run world:soak` |
| **The same land on every machine** | a chunk's fingerprint equal on Windows and on GitHub's Linux | a test with the fingerprint written in it |
| **The Tower** | `tests/bot.ts` untouched and green; a Tower floor's fingerprint unchanged | the tests |

## 8. What the code will look like

| File | Layer | What it holds |
|---|---|---|
| `src/data/continent.ts` (new) | data | the scale, the window, the cache, every line of section 7, how thick each land's trees and beasts are |
| `src/sim/continent.ts` (new) | graph (reads it, writes nothing) | the plan: footprints, the roads' lines, rivers, ridges, which land is where |
| `src/sim/chunks.ts` (new) | graph | one chunk from the seed and the plan; the cache; the window |
| `src/sim/nodes.ts` | places | unchanged in what it builds; hands a place over as something to be set into the land, with a real edge |
| `src/sim/muster.ts`, `src/sim/carts.ts` (new) | events and traces | a party as bodies and back; a cart that rolls and opens |
| `src/sim/roads.ts`, `travel.ts` | events and traces | the meeting's rules kept (the ask, the witness, `noteRoad`), its map and the walk's dice removed; carriages and the waystone unchanged |
| `src/sim/world.ts`, `map.ts`, `path.ts`, `types.ts` | above | the sliding window, one way to read a tile, the `land` location |
| `src/sim/siege.ts`, `wild.ts`, `outlaw.ts` | events and traces | the same rules, standing on the land |
| `src/game/GameScene.ts`, `hud.ts`, `menus/` | UI | chunk pictures, the camera and maps, the battle strip, the words over loot |
| `tests/`, `scripts/browser-check.mjs` | checks | four new test files; 24 that walked boxes walk the land |

Rules kept: no rules in `src/game`; no new `w.players[0]` (the window is given a list of whom to stay round, so several players and a server can use it); nothing lasting on a `Floor`; kinds are rows of tables; **the lower layers never learn that a continent exists.**

## 9. Holes I see, each with what I would do about it

1. **It is big, and it goes under everything.** *Fix:* piece 0's proof; the switch, so every commit plays; the boxes deleted only at the end; the Tower and the world's rules walled off by tests from the first hour.
2. **The clock** (question 1). Whichever way it is answered, something said in days changes its meaning. I will not build past piece 1 without that answer being the owner's.
3. **Empty walking.** Forty seconds of nothing is forty seconds of nothing. *Fix:* the land changes under you, a road has its ambush place and a signpost, the world's own parties are on it, and thin beasts and things to gather. If it still feels empty when walked, the dial is in `src/data/continent.ts` and I say so.
4. **Endless gems from beasts that come back.** *Fix:* a cleared stretch stays cleared for the wilds' own days, in a list with a top (the save's line above holds it); the audit hunts it.
5. **A party written back twice, or never** (you save while a guard is half dead; you ride away from a robbed cart). *Fix:* one function, one test for every way of leaving.
6. **A party you are watching is stopped by the world's dice.** *Fix:* shown as it happens (piece 3). Parties fighting each other is not built.
7. **Enemies that follow you into a town.** Today a town's guards are pictures. *Fix:* beasts keep to their ground; people who hunt you may follow, and nobody in the town answers until Phase 4 gives it people. Said, not hidden.
8. **A place that grows changes the land round it.** *Fix:* room for a city is kept round every place from the start, and a test grows one.
9. **The browser check is a third of the cost.** It walks every screen through gates that will be gone. *Fix:* its helpers learn to walk the land once, and its parts are moved over one by one in piece 2, never all at once.
10. **Rule D on open ground.** A plain is a plain: I can promise an ambush place on every road, not cover in every field. And the people of a fight are no cleverer than Phase 3's: they move now, but they have no roles and no captain's moves. *Fix:* said in section 5, line by line; what to do about it is question 6.
11. **What I am least sure of:** roads that look "curved/organic" and still never trap a cart or a walker. The walk test over three worlds is the judge, and it is in piece 1 for that reason.

## 10. Questions for the owner (ALL SEVEN ANSWERED 2026-12-27, N146: "Approve all 7 of `Fable's picks` in Section 10 as written". Each pick below is now the owner's.)

1. **The clock against the walk.** A day is 90 seconds; a road is "two days"; you will walk it in 38 seconds.
   - **Fable's pick: one clock, as now. A road's days are what a loaded cart takes, and you on foot are four to five times quicker than a cart.** Carts roll slowly across your screen (about half a minute to cross it), which is what stalking and ambushing want; everything counted in days (crops, shares, a host's muster) is untouched. What it costs: you get round the world much faster by the calendar than today, so a season holds more robbing (the outlaw's yardstick test will be measured again, and I say so before changing its number); a carriage is instant for you but takes more days than your own feet would.
   - **Or: the clock runs with your feet on the open land** (about 19 seconds a day there), so a road costs its days as it does today and carts move at your pace. What it costs: a minute's fight on a road would burn three days unless the clock is stopped in a fight, and a cart at your pace crosses the screen in seven seconds.
2. **The scale and the ring.** **Fable's pick:** 0.75 tiles to a map unit (38 seconds to a neighbour); a window of 5 by 5 chunks for the rules, pictures for the 3 by 3 in sight and a few kept behind you.
3. **A host on the road: can it be fought before it reaches your gate?** **Fable's pick:** yes, plainly: each soldier you fell there is his share off the host, and a host broken on the road has been thrown back. No field-battle rules beyond that. Or: it marches under a banner of truce until it is at the gate, and can only be watched.
4. **"Real open/breachable gates & walls."** **Fable's pick:** walls and gates are real tiles; in a siege the gate stands shut and is seen to break when the wall's time is up (15 seconds a wall, Phase 3's rule). A gate with health that you or a host can break down early is a rule of its own: later.
5. **What lives on the land between places.** **Fable's pick:** thin: about one pack of the land's beasts to every three chunks of wild ground, none beside a road within sight of a town, a few spots to gather. Or nothing but the parties, and the wild places as they are.
6. **What of 3.5's fight is still wanted? (Rule D is still locked, and this plan alone leaves two of its five lines half held: section 5.)** This plan keeps what you named: ground loot, live convoys, the witness, the battle strip; and it adds the ambush places. It does **not** build shields and formations, captains with told moves, the opening strike from hiding, a siege in named waves, a town dressed for battle or a camp behind a palisade. **Fable's pick:** they are queued, not cut, as one short pass on the fight (about 10 hours) after you have walked the land and before Phase 4; you say then which you still want. Or: they go into piece 3 now, and this plan is about 61 hours. **ANSWERED 2026-12-27 (N148), after the owner walked the land ("works structurally", caravans and sieges "rough/Atari-like"): neither. The fight pass is QUEUED for after the Heart Check, with three horn calls (`Follow / Hold / Charge`), as the "Post-Heart-Check Combat & World Overhaul"; "we are NOT building an RTS". Phase 4's plan comes next (`docs/OVERWORLD_PHASE4.md`).**
7. **Old saves.** **Fable's pick:** they load, and wake you on the square of the place you stood in; no world is made again.

**Still owed from Phase 3** (`docs/OVERWORLD_PHASE3.md`, section 12), after this is walked: 1 and 2 (the home's defence, the militia), whether the witness is too fast or too slow, and 4 to 6.

## 11. What is not in this plan

Any change to a rule of the world (section 3). The Tower. Named people, talking, interiors beyond your own house, schedules, companions (Phases 4 and 5: they are built on this). 3.5's fight (question 6). Parties fighting each other; a field battle's own rules. Flying on a sword, and any travel but feet, carriages and the waystone. Weather, day and night. Boats; swimming. A larger map (the 80 to 100 places of the queue: the plan makes it a number, not a rebuild). Mounts and carts of your own. Two players in two far places at once (the window allows it; nothing is built for it). Legendary world events (logged, in the queue: `IDEAS_6.md`, section 25).

## 12. When it is done

- Everything in section 2 can be done on the alpha, and every line of section 7 is held and printed.
- `npm test`, the build, `npm run world:soak` and the whole browser check pass; the automated player still climbs all five lands and ascends.
- A fresh reviewer has audited it, and what it found is mended or said (`docs/REVIEW_LOG.md`).
- The guide, the wiki and `docs/HOW_IT_WORKS.md` describe it; the boxes' code is gone.
- **The owner has walked from home to a town, robbed a cart on the way, and stood a siege at a real gate.** Then question 6, what Phase 3 still owes, and the plan for Phase 4.
