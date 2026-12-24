# The overworld, Phase 1: the full plan

Written 2026-12-23 by Fable at the owner's word ("Write up the full plan for this", archive N111). **APPROVED by the owner the same day, with answers to its four questions and three adjustments (archive N114; all written in below, each marked "N114"). The go covers pieces 1 and 2: after piece 2 the work STOPS and three printed worlds are shown to the owner "before drawing the maps". Pieces 3 to 5 wait for the owner's word on those worlds.** It follows the design and the phases the owner made with the outside reviewer (`docs/V3_PLAN.md`, section 9: R2, R3, R4, E1, E2, E3, E5, E7) and the owner's standing rules (`docs/V3_PLAN.md`, section 10). Where this plan chooses something those do not say, it is marked **Fable's pick** and can be changed by a word from the owner.

## 1. What Phase 1 is, in one paragraph

Today the overworld is one small town screen with a tower gate. After Phase 1 it is a continent: about 24 places joined by roads, with two kingdoms that grew out of two cities over about two hundred years of history the game really played out, and are at war when you arrive. You walk around the place you are in, leave by a gate at its edge, and travel the roads on a world map while the days pass. Settlements grow, shrink and fall as the years go by. A test screen lets you step the years forward and read what happened. **Phase 1 has no prices, no named people, no raids you can walk into, no conversations: those are Phases 2 to 5.** It is the ground they all stand on.

## 2. What you will be able to do when it is done

1. Start a life in a settlement that has everything today's town has (shop, blacksmith, furnace, storage, your house, the tower gate).
2. Walk out of it through a gate at the edge, read the signpost beside the gate (where the road leads and how many days it is), and arrive in the next place.
3. Open the world map: see the places you know, the roads, each kingdom's colour and border, which settlement answers to which, and where you are. Pick a place and travel there; the days go by on the way, faster the faster you move.
4. See the date on screen (day, season, year). Time runs by itself, at half speed while you are in the tower.
5. Visit a village, a town, a city, a ruin, a mine, a forest, a mountain pass. Each looks like what it is, and a settlement looks like its size: a town has more buildings than a village, and a place that fell has ruins where buildings stood.
6. Go into the tower and climb exactly as today.
7. On the pause screen's test switches: step the world a season, a year or ten years; read a plain ticker of what happened ("Year 214, spring: Harrow's Ford grows into a town"); click any settlement for its card; drag the speed of the clock.
8. From a command line, print any world's whole history by its seed, without playing it.

## 3. What is already settled (not to be asked again)

| Settled | By whom, where |
|---|---|
| A world keeps its history across lives | the owner, N104 |
| Time runs on a clock, at half speed in the tower, with a test slider for its pace | the owner, N104 |
| Settlements replace the one fixed city and its plots | the owner, N104 |
| A village can grow into a town | the owner, N104 |
| "evil is subjective": neither kingdom is the evil one | the owner, N104 |
| About 20 to 30 places on a graph, never one giant map; only the place you stand in is drawn. **48 places since 2026-12-23** (the owner, N124: "Maybe we can make the world a bit bigger?"; 8 columns by 6 rows) | the owner's rule A3, N111; N124 |
| More than two kingdoms: a third "and up to ~4" may rise after the first day, and kingdoms fall; the world is still handed over with its two seed kingdoms at war | the owner, N124 |
| **Piece 4's five answers** (a waystone at home for testing; a death costs a day; the spawn point is the last bed slept in; the Tower's enemies come back over months; hired carriages inside piece 4): below, under piece 4 | the owner, N124 |
| Two seed cities on opposite sides of a contested rich belt; a pre-run of 150 to 250 years at most; neither capital can die in the pre-run; a war is sparked by about year 180 if peace holds | the owner's rule B4, N111 |
| Four kinds of goods at first: Food, Ore, Wood, Luxuries | the owner's rule B1, N111 |
| A test-only World Sim Inspector, from this phase | the owner's rule B2, N111 |
| The starting settlement always has a clear path to the tower gate | the owner's rule A6, N111 |
| The party stays together in Phase 1 (two players cannot stand in different places yet) | Fable's pick, said to the owner, N104 |
| Before Phase 1 only robes and boots at the forge are built; the other leftovers of N110 stay parked | the owner, N114 |
| You start in a border village in the contested belt between the two kingdoms, with the tower beside it. **Replaced: the home is the settlement most out of the way (N117), and the Tower is a place of its own in the middle of the map (N120)** | the owner, N114, N117, N120 |
| The Tower Gate, your House and Storage are permanent and protected: no raid and no fallen Town Hall can close the tower or destroy the stash. (Since N120 the gate is at the Tower, where nobody settles and no bandit camps; the House and Storage are at home) | the owner, N114 |
| Beasts and bandits in the wild in Phase 1 | the owner, N114 |
| The clock alone moves time: felling a land's ruler no longer jumps the year | the owner, N114 |
| A day is 1 to 2 minutes in the overworld, half speed in the tower, tuned with the slider; the clock stands still whenever any menu is open | the owner, N114 |
| Tighter maps: a village about 48 by 36 tiles, a town about 68 by 50, a city about 90 by 66 | the owner, N114 |
| Dying in the overworld brings you back at your home, bed or spawn point; on Hard the dropped gear stays saved in the place where you died | the owner, N114 |
| Death inside the tower is not changed before one question is put to the owner. **Answered 2026-12-23: "I think for now it should be wake up in your home." Built with piece 4.** | the owner, N114, N115 |

## 4. The pieces, in the order they would be built

Each piece ends committed and pushed to the alpha with the tests, the build and the whole browser check passed. Times are my working time and are estimates; each push adds about 15 minutes of checks.

### Piece 1. The clock, and a home for the world (about 2 hours)

**BUILT 2026-12-23, on the alpha, not yet played.** `src/data/overworld.ts` (`CLOCK`, `WORLDS`), `src/sim/clock.ts` (the clock and the home of a world's lasting state: the lowest layer), `src/sim/calendar.ts` (what a season brings: it sits above every layer and calls each in order), `World.overworld` and `World.shelf`, save version 13, the date on the HUD and the pause screen, the CLOCK dial among the test switches, `tests/overworld.test.ts`. What differs from the lines below: the date is shown in the tower too (so that half speed can be seen); the shop also keeps its better stock when you come home from a land, as before; the year on a life's record follows the clock. (Piece 2 moved the taking of a world off the shelf from `clock.ts` to `src/sim/worlds.ts`, which sits above the layers because it calls worldgen.)

- **The clock.** A count of days with a fraction. A season is 15 days and a year is 4 seasons, 60 days (**Fable's pick**; the reviewer proposed 30 or 60). **A day lasts 90 real seconds in the overworld and 180 in the tower (the owner, N114: "1–2 minutes per day in the overworld, half speed in the tower — I'll tune it with the speed slider"; 90 is Fable's first number inside that).** With those numbers a year is an hour and a half of walking or three hours of climbing: the calendar is moved mostly by the roads of the world map and by long climbs, as the owner wants. *(The plan first had 30 and 60 seconds: "too twitchy while walking around town".)*
- **The clock stands still whenever any menu is open (the owner, N114: "`p.menu !== null`, not only full-screen menus")**, while the game is paused, in the test room, and in the Heavenly Realm. With more than one player, only while every player has a menu open (**Fable's pick**; in single player it is the owner's rule exactly).
- **Felling a land's ruler no longer moves the year (the owner, N114: "let the clock alone move time").**
- **The rules of the world run every season, not once a year (Fable's pick, from the hole in N114):** at 90 seconds a day a year is long, and a world that only changes once a year would look frozen for a whole evening of play. A season is about 22 minutes of walking.
- The date is shown on the HUD in the overworld and on the pause screen.
- **Where the world lives.** Today everything about a journey is on `Run`, and a `Run` is one life. The overworld's lasting state gets a home of its own that outlives a life: `World.overworld`, saved by the world's seed. A new life in the same world finds it as the last life left it. (The owner's rule A2 says `w.run.overworld`; its aim, nothing lasting on a `Floor`, is kept, and the home is moved so the owner's own decision of N104 holds.)
- **Save version 13.** An old save gets a clock set to its year. A life in progress gets its world made from its seed the first time it loads (piece 2). *(Built so; with piece 2 the save is version 14 and every world a save knows has its history.)*
- What a year does today (the shop restocks) is tied to the clock: the shop restocks each new season (**Fable's pick**: with a year this long, once a year would be far rarer than today's once a land).
- Files: `src/data/overworld.ts` (the numbers), `src/sim/clock.ts`, `src/sim/save.ts`, `src/game/hud.ts`. Tests: the clock's speed in and out of the tower, stopped where it should be, old saves load.

### Piece 2. The graph, settlements, and a world with a history (about 5 hours; no change on screen)

**BUILT 2026-12-23, on the alpha. Nothing of it is on screen, so there is nothing to play: it is read.** `npm run world:report` prints worlds; three samples are in `docs/worlds/` (a page and a drawn map each). Files: `src/data/overworld.ts` (every number), `src/sim/overworld.ts` (types and the graph), `src/sim/settlements.ts` (a season's rules), `src/sim/worldgen.ts`, `src/sim/worlds.ts` (the worlds a save knows), `src/sim/inspect.ts`, `scripts/world-report.mjs`, `tests/worldgen.test.ts`; save version 14. How it works, with every number: `docs/HOW_IT_WORKS.md`, "The world: places, settlements and a history". Fable's calls: `docs/DECISIONS.md`, "A world with a history". **What differs from the lines below:** 30 places, not 24 (with 24 the kingdoms filled the map); the rules run every season, not every year (piece 1); a kingdom is a city over towns over villages (only a capital becomes a city, a place stays a tier below its liege, a free place becomes a town at most), which the plan did not have and without which every place became a city; only kingdoms found outposts; armies march in summer only; "a city takes towns under it" is not a rule of its own (a place answers to the one that founded or took it, and a free one may swear itself to a bigger neighbour); a world is handed over between about year 151 and 181; the health tests' lines are named constants (`HEALTH`); the report also draws the map as a picture.

- **The graph.** About 24 places (`MapNode`): a name, what kind of ground it is (plain, forest, ridge, pass, river crossing, valley, marsh), where it sits on the map, and how rich it is in each of the four goods. Roads (`Edge`) join them, each with a length in days on foot. Made from the world's seed: the two capitals far apart, a belt of the richest places between them, every place reachable.
- **A settlement** (`Settlement`): its place, name, tier (1 Settlement, 2 Village, 3 Town, 4 City), which faction it belongs to, which settlement it answers to, its people, its stores of the four goods, its Town Hall (standing or broken), its building slots (3, 5, 9, 14 by tier: the brief's examples) and what stands in them, its ruins, its loyalty to its liege. A place with no settlement is tier 0: wild, or a resource site.
- **A faction:** a name, a colour, a capital, who it is at war with. Kingdoms, free settlements, bandits.
- **Your home (the owner, N114).** When the pre-run ends, the settlement in the contested belt that lies most evenly between the two capitals becomes the home village, with the tower beside it (if the wars have left none there, a free village is founded on the best belt ground). The place is marked `home`, and three things in it are marked protected and stand outside the Town Hall's building slots: **the Tower Gate, your House, Storage.** No rule of the world can remove, close or empty them. The village itself lives by the same rules as any other: it can be raided, lose its Town Hall, drop a tier, change hands. **Fable's picks:** it is never abandoned altogether (never below tier 1), and in Phase 1 its shop, blacksmith, furnace, healer and workbench also keep working whatever happens, since nowhere else sells or mends until Phase 2.
- **The rules of the world** (`src/sim/settlements.ts`), run each season, the same rules before you arrive and while you play: a settlement makes goods from its ground and its people, eats, and grows on what is left over; with enough people and stores it raises its Town Hall a tier; a town founds an outpost on the best free place beside it; a city takes towns under it; a place that starves shrinks, and one that starves for years is abandoned and becomes ruins; two factions that want the same ground grow tense, and tension becomes war; in a war, border settlements are raided, a Town Hall that is broken drops its settlement a tier and leaves ruins; bandit camps appear in wild places near rich roads when times are hard; a vassal whose loyalty falls far enough breaks away.
- **Worldgen** (`src/sim/worldgen.ts`): place the two seed cities, run the yearly rules forward until two kingdoms are at war (250 years at most, a war sparked at about year 180), and hand over the world as it stands: kingdoms, vassals, borders, ruins, bandit camps, and a **chronicle** of what happened (founded, grew, fell, war declared, raided, broke away), each entry in the one shape later phases use for facts (who did what to whom, where, when).
- **The printed inspector** (`npm run world:report`): prints a world's history and its state by seed, and the same world stepped on some years. The owner and the outside reviewer can read worlds before anything is drawn.
- **Health tests** (`tests/worldgen.test.ts`), over 20 seeds: every place can be reached; two kingdoms at war and at least 6 settlements; the same seed always gives the same world; over 50 and 100 more years not everything dies and not everything becomes a city; the save stays under 500 KB after 100 years. The time worldgen takes is printed and fails only past a generous limit (see section 6, hole 4).
- **What this piece leaves out of history, on purpose:** named people, their grudges, lost relic weapons and thieves' guilds. They need the people of Phases 3 to 5 and are added to the pre-run then.

**REVISED A THIRD TIME 2026-12-23 (archive N120), AND THE GO FOR PIECE 3.** The owner on the second reprint: "genuinely awesome now". Built the same day: **the Tower as a place of its own in the middle of the map from the first day** (in the middle row, beside the heart of the belt; nobody settles or camps at its foot), the home still out in the boonies; **the Beast Tide** out of the Tower as the third rare event; relief armies turned down (a Town Hall falls in about 4 worlds in 10 a century); a stronghold stormed is a big fact with who did it; bandits who overrun a place are named; no stronghold's name twice in a world. `WORLDGEN.version` is 4. `docs/DECISIONS.md`, "The second reprint". **What piece 4 inherits: the Tower is about 4 roads and 8 days from home, so its first question is how a new life reaches it (section 7).**

**REVISED A SECOND TIME 2026-12-23 (archive N119).** **The owner's second brief on the printed worlds, made with the outside reviewer (archive N119): six simulation fixes and four "Xianxia substance" upgrades, built on the alpha the same day and the worlds printed again.** Every belt place has a road to each side and settlers are drawn toward the belt, so the kingdoms always meet; an army with no enemy in reach marches as far as it must; at most two buildings of a kind (three in a city) and what suits the ground and the danger; a revolt is independence (sworn to nobody 5 to 10 years) or a defection (one line, with its reason); ruins stay empty 5 to 15 years; bandit camps in rugged ground last and become named strongholds; grand names for capitals only; a liege or the capital sends relief, a defence that holds is told, and a place left alone when stormed does not forget; landmarks (a spirit vein, a monsters' deep, an ancient temple, a peak, one or two sects) as tags on places; wars with names; settlements that earn names; a Great Blight and a Monster Awakening. `src/sim/omens.ts` is new; `WORLDGEN.version` is 3; the save version is still 14. **NOT built: the Tower Beast Tide, which needs the Tower to stand somewhere during history (the home is chosen on the last day): ONE QUESTION ASKED, where the Tower stands.** `docs/DECISIONS.md`, "The printed worlds, second revision". What piece 3 inherits from it: the world map must show a landmark, a stronghold's name, a place's earned name and the war's name; how is the first question of piece 3 (with pillar 4's map cues, V3 plan 9.7).

**REVISED 2026-12-23 from the owner's reading of the printed worlds (archive N117, N118; `docs/DECISIONS.md`, "The printed worlds, revised"):** every fact is written down with its reason; tension is a sum of named causes and the report says what it is made of; an army picks its target for a reason; a Town Hall falls at the third blow within five years (the owner's numbers), not at one; what the past left on a place is told once, with who and why; **the home is the settlement most out of the way ("in the boonies"), no longer a village in the belt.** The three worlds were printed again. The owner's other points wait for their piece: fast travel ("a must have": piece 4), a chain from wheat to bread to a sandwich (Phase 2), more kinds of places (a content pass).

**THE STOP (the owner, N114: "stop after Piece 2 and show me 3 printed worlds (`npm run world:report`) before drawing the maps"):** three printed worlds to read. Changing the rules here costs minutes; after the maps are drawn it costs hours. Nothing of piece 3 is started before the owner has read them and said so.

**REVISED A FOURTH TIME 2026-12-23, on the alpha (the owner, archive N124: "the world stayed like this for like 300 years in this run, only bandits changed").** The map is 48 places (8 by 6) with no group hanging by one road or one place; kingdoms rise (a free town crowns itself, a large kingdom splits) and fall (they yield, or lose their capital), four at most, with tension and war between each pair (`src/sim/realms.ts`, `Overworld.feuds`); a kingdom whose war brings it nothing sends its king's host; no stronghold is for ever; free places are claimed or swear from three roads off; disasters name who they struck, the battered earn more names, no camp vanishes untold. **Tests:** `tests/realms.test.ts`, and `tests/longevity.test.ts`: six worlds over 1,000 years in `npm test`, two over 10,000 with `npm run world:soak`. `WORLDGEN.version` 5; the save version is still 14. How it works: `docs/HOW_IT_WORKS.md`, "The long run"; Fable's calls: `docs/DECISIONS.md`, "The long run".

### Piece 3. The world map and the inspector in the game (about 4 hours)

**BUILT 2026-12-23, on the alpha, not yet played (the owner's go, N120).** The rules are `src/sim/atlas.ts` (what is known, the map as data, the key, a place in words, the inspector's card and ticker) and `stepWorld` in `src/sim/calendar.ts`; the screens are `src/game/menus/worldMapMenu.ts` and `src/game/menus/inspectorMenu.ts`; the tests are `tests/atlas.test.ts`; the browser check has the part `overworld`. As planned below, with these calls of Fable's (`docs/DECISIONS.md`, "Piece 3"): the key is M and sound moved to N; a new life knows its home, its neighbours and the way to the Tower; a hit closes the map; the inspector is a screen of the pause screen; a step is for good and is saved. **The edge gates** that also open the map come with piece 4, when there are edges. **The map's live cues were built the same day (N122), and the seed's COPY SEED button with N124** (`src/game/clipboard.ts`; on the world map and on the inspector). A bug of piece 1 was found and fixed on the way: a lived clock could skip a season.

- *(From the six pillars, N116: the map's cues are asked of the owner when this piece starts, one question. `docs/V3_PLAN.md`, 9.7.)*
- **The world map** (`src/game/menus/worldMapMenu.ts`): a full screen with the places you know, the roads, each faction's colour, lines from a vassal to its liege, a mark for a war and for ruins, and you. Opened by a key (first guess: M) and at any edge gate. In this piece it only shows; travel comes with piece 4.
- **The inspector in the game** (pause screen, test switches): STEP A SEASON, STEP A YEAR, STEP 10 YEARS; a ticker in plain words; a click on a settlement for its card (tier, liege, vassals, people, stores, Town Hall); the clock's speed slider; a switch to show the whole map.
- The yearly rules now also run while you play, each time the clock passes a new year.
- Tests: stepping a year in the inspector gives the same world as living a year. The browser check gets a new part, `overworld`, with pictures of the map and the inspector.

### Piece 4. Walking it (about 8 hours; the biggest piece)

**PIECE 4 IS BUILT, on the alpha, not yet played (2026-12-23): all eight steps. The headline was asked of the owner and built the same day ("A", archive N127: one line under the place's name as you arrive; `src/sim/headline.ts`). The testers' guide is brought up to date. PIECE 5 NEEDS THE OWNER'S GO.**

**Piece 4: what to say to the owner, one at a time (none blocks play):**
1. *The headline.* ANSWERED AND BUILT (N127, "A"). What is left to say: in a world at war many quiet places open with the same line, "At war with ... since ...".
2. *A walking tour.* With the waystone at home nothing makes a player walk the roads until piece 5 puts something on them.
3. *Walking from the map needs no gate* (Fable's call): from anywhere in a place, [1] on the map walks.
4. *A ruler's portal still leads straight home* (Fable's call), not to the Tower's court.
5. *A day of recovery in a world at war* can cost your home its Town Hall while you lie in bed.
6. *Hard's dropped gear, the places you learned and your bed are kept with the life*, by place; your words (N114) were "kept with the world".
7. *A floor you walk back down to no longer has its guardian back at once* (30 days): getting a land's blood again takes that month.
8. *On Hard you now wake far from your gear* (at home, not on the floor).
9. *A carriage will take you to a town that is not on your map* (Fable's call), and in a world at war it often offers only its own kingdom's towns.
10. *What replaces the waystone* when it goes.

**As it was while being built: PIECE 4 IS BEING BUILT (the owner's go, 2026-12-23, archive N126: every default pick below approved; one guard added for step 5, written there).** Built so far, on the alpha: **step 1** (a place you stand in: `src/sim/nodes.ts`, `PLACES`, save version 15, `tests/nodes.test.ts`; Fable's calls in `docs/DECISIONS.md`, "Piece 4"); **step 2** (the waystone and the Tower's own place: `src/sim/travel.ts`, `src/game/menus/travelMenus.ts`, `PLACES.towerSize`); **step 3** (a gate and a signpost for each road, `gatesOf`; walking through a gate or from the world map, `tripTo`, `travel`; what a life learns, `Run.seen`, `learnPlace`, `stepTravel`; `tests/travel.test.ts`); **step 4** (a shop, a blacksmith and an inn in towns and cities, `PLACES.townServices`; shelves by place, `src/sim/shops.ts`; the inn and sleep, `src/sim/rest.ts`; what a wild place shows, `wildPlan`, `markPlan`); **steps 5 and 6** (a death wakes you at your last bed a day later, `wakeInBed`, `bedOf` with the owner's guard; Hard's dropped gear by place, `src/sim/left.ts`, `Run.left`; floors that refill over 30 days, `src/sim/refill.ts`, `Run.reach.floors`, `REFILL`; `tests/rest.test.ts`; the browser check's part `rest`); **step 7** (hired carriages between towns and cities: `postIn` in `src/sim/nodes.ts`, `ridesFrom`, `ride`, `ridesShut` in `src/sim/travel.ts`, `CARRIAGE` in `src/data/overworld.ts`, the menu `carriage`, the action `ride`).

**PIECE 4: WHERE TO START (written 2026-12-23 for a session that begins from nothing; the owner, archive N125: "I'd like to / clear before too, so make sure everything is written down").**

*Do not start until the owner has said go ("Go on 4").* Then say how long it should take (my estimate with the five locked answers: **about 12 hours of my working time over two or three sessions**, not the 8 of the heading: the waystone, the inn, the carriage and the floors that refill are new since that number), and build in this order. **Each step ends with the tests, the build and the parts of the browser check for what it touched, a commit and a push to `alpha`**; `tests/bot.ts` and the browser check stay green at every step (rule A6).

Read first: this file's sections 3 and 6; `docs/V3_PLAN.md`, section 10 (the standing rules) and 9.7 (the tie-ins by piece); `docs/HOW_IT_WORKS.md`, "The world: places, settlements and a history", "The long run" and "The world map and the inspector"; the archive's N114, N115, N117, N120 and N124 (Part 3 and the note).

**What stands today, to build on.** `Location` is `{ kind: 'town' }` or `{ kind: 'tower', segment, floor }` (`src/sim/types.ts`); `loadFloor(w, loc)` in `src/sim/world.ts` builds what you stand in; the town is one small fixed map with the gate in it; `Run.reach` keeps the highest floor reached and what was taken from it; `gateFloor`, `leaveTower`, `homeFromLand`, `landDone` are the ways in and out; a death is `killPlayer` in `src/sim/core.ts`; the world is `World.overworld` (48 places, `Overworld.home`, `towerOf`), its screen data is `src/sim/atlas.ts` (`knownPlaces` works out what a life knows each time and saves nothing), the map is `src/game/menus/worldMapMenu.ts`.

**The steps.**

1. **A place you stand in.** `Location` gains `{ kind: 'overworld', nodeId }`; a save standing in `town` wakes in its home's place (a step in `save.ts`, a new save version). New file `src/sim/nodes.ts`, the only one that turns a place and its settlement into a `Floor` (rule A2: nothing lasting on the floor; a building's spot comes from its slot, so it stands where it stood). The home's place holds everything today's town holds, with a clear road from where you appear to the gate. Sizes: village about 48 by 36 tiles, town 68 by 50, city 90 by 66, wild 64 by 48. *First only the home, drawn from the world's state, with the bot and the browser check moved onto it.*
2. **The waystone and the Tower's own place.** The Tower's place (`towerOf`) is a place to stand in, with the gate. The home has a **temporary waystone** that leads to the Tower's place and back (my pick: both ways, no days: it is a testing aid; said to the owner as a hole). The gate in the home's place goes: the gate is at the Tower. The bot and the browser check take the waystone.
3. **Edge gates, signposts and travel.** One gate for each road on the side that faces where it leads, a signpost with the place's name and the days; travel through a gate or by picking a known place on the world map (the map's last line, "The roads cannot be travelled yet", goes). The clock moves by the road's days divided by your speed (boots count); you arrive at the gate you came by. A place is learned when a signpost names it or you stand in it (`knownPlaces` then needs what a life has learned to be kept: `Run`, plain JSON).
4. **Other places.** A village has houses and its Town Hall; a town or a city also a shop, a blacksmith and **an inn with a bed** (my pick: free until Phase 2 has prices). A wild place is its ground, with its ruins, its landmark or its camp shown and nothing to fight yet (piece 5). New painters in `src/assets`.
5. **Death, the bed and a day.** One rule for a death anywhere (N115, N124): you wake at your spawn bed and the clock moves on 1 day (`stepWorld`, so the world lives that day). The spawn point is the last bed slept in (the home's at first; an inn's bed moves it): kept with the life. On Hard, what you dropped stays where you died: in the overworld with the world, by place; in the tower with the climb (`Run.reach`), by floor: never on a `Floor`. **The owner's guard (N126):** "if my last spawn bed was an inn in another town and that town gets abandoned/overrun or shrinks below a town while I'm away, fall back safely to my home bed on death."
6. **Floors that refill.** A floor remembers when it was last fought on and how many of its enemies were left (with the climb, `Run.reach`, for the floors of the land being climbed); on coming back it holds what was left plus what has come back since, full again after **30 days** (my reading of "take months": 1 to 2 seasons; a year here is 4 seasons of 15 days; one number, `src/data/`). The vault, the chests and the puzzle rooms stay emptied as today (`Run.reach.taken`). A guardian that fell stays fallen for the same time (my pick).
7. **Hired carriages.** Between towns and cities only, from a carriage post beside the gate (my pick): a third of the days on foot, a price in gems by the days saved; along roads the kingdom of the post is not at war across (my pick: a carriage does not cross a border at war). Numbers in `src/data/overworld.ts`.
8. **Close the piece.** A first headline on entering a settlement (V3 plan 9.7: ask the owner one question first, as that table says); the testers' guide (travel, the waystone, the inn, the carriage, death); the wiki is piece 5. The whole browser check is not needed until the alpha moves to the beta.

**To settle inside step 1, before anything is walked:** (a) **a world a player has acted in cannot be made again from its seed and date**, and a save keeps only 6 worlds whole (`src/sim/worlds.ts`): in piece 4 a player still changes nothing in the world's rules (they walk, sleep and ride), so a world stays its seed and its date, **but what the life has learned and where it died must be kept with the save and survive the world being made again**; (b) `WORLDGEN.version` makes an old world be made again: a life must then wake at its (new) home, never at a place that is gone.

**Holes to say to the owner, one at a time, as each step is reached (each has a pick above, so none stops the work):** the waystone both ways and free; "months" as 30 days; an inn's bed in every town and city, free; the carriage's reach, speed and price; a day of recovery in a world at war can cost a home its Town Hall while you sleep; **and the first, at step 3: with the waystone at home, nothing makes a player walk the roads in Phase 1**, so travel must be worth it for its own sake (other shops, the map filling in), or the owner may find piece 4 "a walking tour" (section 6, hole 1) until piece 5 puts beasts and bandits on the way.

**Still open with the owner, not part of piece 4 unless they say so:** whether who holds a place, its size and its bandits should follow the news on the map (asked at N122); whether a kingdom rising or falling every 50 to 80 years is too lively (N124's note).

**LOCKED FOR PIECE 4 (the owner's answers of 2026-12-23, archive N124, Part 3; word for word). Piece 4 still waits for the owner's go.**

1. **Home to the Tower.** "Waystone is good for testing": a temporary **village waystone** in the home village leads straight to the Tower gate for Phase 1's testing, while the Tower's own place in the middle of the map is also reached by road.
2. **Recovery after a death.** "Recovery can take a day, I don't see what diff that makes rn": dying anywhere (overworld or Tower) wakes you at your spawn bed, and the clock moves on by **1 day**.
3. **The spawn point.** "Yes, spawn point should be the last bed you slept in in the overworld": your home bed at first; sleeping in a bed or an inn in another settlement moves it there.
4. **The Tower's floors after a death or a return.** "the tower enemies should regenerate over time, take months, and they're back to full": a cleared or thinned floor does not fill again at once when you die and come straight back; its enemies come back gradually with the world's clock ("~2–3 months / 1–2 seasons") until it is full. On Hard, the gear you dropped stays saved where you died, as planned.
5. **Hired carriages.** "Add them early for testing's sake?": **yes**, basic hired carriages between settlements are built **inside piece 4** (fast travel for coin; the clock still moves, by less than on foot).

*Fable's holes, to raise one at a time when piece 4 starts (none blocks it; archive N124, the note):* the game's year has 4 seasons of 15 days and no months, so "months" is read as 1 to 2 seasons (first number: a floor is full again 30 days after it was last fought on, refilling evenly); what a floor has left must be kept with the climb, never on the floor (rule A2); the waystone one way or both, and whether it costs days (my pick: both ways, no days: a testing aid); a bed to sleep in outside your house does not exist yet (my pick: an inn's bed in every town and city, free until Phase 2 has prices); the carriage's price and speed (my pick: between towns and cities only, a third of the days on foot, a price by the days saved).

*The plan as it was first written (2026-12-23, before N115, N120 and N124). Where a line below and "Where to start" above differ, the one above holds:*

- **`Location` gains `{ kind: 'overworld', nodeId }`**; today's `town` becomes the starting settlement's place, and old saves standing in the town wake up there.
- **A place is built when you arrive**, from its ground, its seed and what the world's state says stands there (the rule: nothing lasting is kept on the floor). A building slot is always at the same spot, so a house that stood there last visit stands there now, and a slot whose building fell shows a ruin. **Sizes, tighter for Phase 1 (the owner, N114): a village about 48 by 36 tiles, a town about 68 by 50, a city about 90 by 66**; a wild place about 64 by 48 (**Fable's pick**; today's town is 36 by 24). The owner's other way, kept for if a city still feels like a slog once it can be walked: a signpost in the Town Square that takes you straight to any gate or service of that settlement.
- **The starting settlement** holds everything today's town holds, whatever its tier (**Fable's pick**, so nothing playable is lost), with a clear road from where you appear to the tower gate. The automated player and the browser check are moved onto it in this piece and must stay green.
- **Edge gates and signposts:** one gate for each road, on the side that faces where it leads; a signpost names the place and the days on foot.
- **Travel:** through a gate, or by picking a place on the world map. The trip is shown in a few seconds while the clock moves on by the road's length divided by your speed (boots count). You arrive at the gate you came by. No ambushes yet (Phase 3).
- **Dying in the tower (the owner, N115: "for now it should be wake up in your home"):** the same rule as in the overworld, built here with it; the automated player and the browser check learn to walk from the bed back to the gate, which leads to the highest floor reached.
- **Dying in the overworld (the owner, N114):** you come back at your home (your bed: your spawn point). On Hard, what you dropped stays saved in the place where you died, kept with the world and not on a floor, so you can go back for it. **To ask when this piece is reached:** whether the way home costs days on the clock; whether a bed elsewhere can become the spawn point. **Dying inside the tower stays as it is (the start of the floor) until the owner has answered one question: home and bed there too, or as now.**
- **What you know of the map:** your own settlement and its neighbours at the start; a place is added when a signpost names it or you stand in it (**Fable's pick**).
- **Other settlements:** a town or a city has a shop and a blacksmith that work as today's; a village has houses and its Town Hall and nothing to use yet. Prices that move are Phase 2.
- **New pictures** (painters in `src/assets`): Town Hall by tier, houses, a farm, a mine head, a lumber camp, walls and a keep, ruins, an edge gate, a signpost, trees and rocks for the wild kinds of ground.
- Tests: leaving a place and coming back finds it as it was; a settlement that grew while you were away has its new building where its slot is; travel moves the clock by the right amount; the automated player still ascends.

### Piece 5. Life in the wild, the wiki, the guide, a pass over the numbers (about 4 hours)

**PIECE 5 IS BUILT, on the alpha, not yet played (2026-12-24; the owner's go, archive N128, with three fixes from their play of piece 4 folded in). PHASE 1 IS WHOLE AND STANDS AT ITS FUN GATE: nothing of Phase 2 without the owner's explicit go.** What was built, in three pushes:
- **Step 1, the three fixes** ("it's just a very empty world, walls are a building in the middle of town called 'walls'"): a wall is a rampart round the place with gatehouses and guards (`wallsOf` in `src/sim/nodes.ts`; a second wall is heavier, with corner towers); each of the seven grounds has a tileset and features of its own (`PLACES.grounds`; a river with bridges at a crossing); people walk the streets of every settlement (`PLACES.folk`; the prop `folk`, a picture with a walk).
- **Step 2, beasts and bandits** (`src/sim/wild.ts`, `WILDS` in `src/data/overworld.ts`, `tests/wild.test.ts`): packs by the ground, a level that rises with the roads from home, bandits round their camp, a chief at a stronghold; **beating a whole band clears `node.camp` and writes a `cleared` fact by the party** (`breakCamp`), which is the news of the settlements near; what was beaten is back over 20 days (`Run.wilds`).
- **Step 3, gathering, the wiki, the numbers:** eight gathering spots a wild place, of four things by what the ground is rich in (`WILD_RESOURCE`), with three recipes; the wiki's eighth section THE WORLD, 20 pages by kind (`wikiWorld`); the wilds' level 1 a road (was 1.5); the testers' guide.

Fable's calls: `docs/DECISIONS.md`, "Piece 5, first step", "second step", "third step". How it works: `docs/HOW_IT_WORKS.md`, "Places you stand in" and "The wilds".

**Piece 5: what to say to the owner, one at a time (none blocks play):**
1. *The road itself is still one step.* The owner's wish to walk the whole road and rob a carriage on it is written down for Phase 3 (archive N128; `docs/V3_PLAN.md`, 9.10), not built: the wilds are the places at the ends of a road.
2. *The wilds stop being a fight once you are strong.* Their level is 1 beside the home and 1 more a road, 8 at most (10 in a monsters' deep, 2 more for a stronghold's band); nothing in them grows with you.
3. *Nobody thanks or pays you for breaking a camp.* The world knows it (the camp is gone, the chronicle and the headline tell it); a reward or a name for it is Phase 3's reputation. The chronicle calls you "a wandering cultivator".
4. *A camp stands beside the crossroads of its place*, so walking through by the road means passing the band.
5. *Townsfolk are pictures*: they walk a stretch of road, do not talk, and you walk through them. *A wall keeps nothing out on foot*: it is a look, until raids are played on screen.
6. *What is gathered in the wilds has three placeholder recipes* (bread and two qi fruits) and is no material for the forge: Phase 2's economy gives the four goods their real use.
7. *The patches of field, snow and pool are plain rectangles*, and the beasts use the two beast shapes the game had (a hound, a spider) in new colours.
8. *A new life now knows two wiki pages* (the ground and the size of its home), where the wiki began empty before.
9. *Nobody has fought the beasts or the bandits by hand*: every number of `WILDS` is a first guess.

*The plan as it was written before the go:*

- **The owner said yes (N114: "Yes, add them so exploring isn't empty"):** a few beasts in forests and marshes and bandits at their camps, with the fights and drops of low floors, so that walking is not empty. Made as data: new rows in the enemy tables and new painters.
- Things to gather in wild places, by what the ground is rich in.
- The wiki gains a section for the places of the overworld (a page when you first stand in one).
- The testers' guide: the map, travel, the date, the inspector.
- A pass over every number of this phase with the printed worlds beside it.

**Then the fun gate (the owner's rule C):** the owner plays it and looks at the inspector, and Phase 2 does not start without an explicit go.

**THE FUN GATE IS PASSED (2026-12-24, archive N129).** The owner: "the world is fine, big but shallow, like a worse version of the tower, but the stuff I want too add is in the plan already, so what's next?" Approved to move on to Phase 2, on the alpha (the beta is not moved). Four small faults found in the review of piece 5 were mended first (`docs/REVIEW_LOG.md`, "The review of piece 5: four fixes"). **The plan for Phase 2 is `docs/OVERWORLD_PHASE2.md`.**

**All five together: about 23 hours of my working time, over several sessions.** I will say at the start of each piece how long it should take and report as it goes; `/cost` shows the spend.

## 5. What the code will look like

| File | Layer (rule A5) | What it holds |
|---|---|---|
| `src/data/overworld.ts` | data | every number: the clock, kinds of ground, tiers and slots, the yearly rules' rates, worldgen's caps, name tables |
| `src/sim/clock.ts` | graph and clock | days, seasons, years; how fast time runs where |
| `src/sim/overworld.ts` | graph and clock | the graph, paths along roads, travel time, what a player knows of the map |
| `src/sim/settlements.ts` | settlements and economy | tiers, Town Halls, slots, founding, growth, falling, vassals, factions, war; the yearly tick |
| `src/sim/worldgen.ts` | settlements and economy | seed cities and the pre-run |
| `src/sim/worlds.ts` | above the layers | the worlds a save has known: taking one off the shelf, making one, what is saved whole and what by seed and date |
| `src/sim/calendar.ts` | above the layers | what a season brings: calls each layer in order |
| `src/sim/nodes.ts` | settlements and economy | turning a place and its settlement into a map to walk on (the only file that touches a `Floor`) |
| `src/sim/inspect.ts` | reads all, writes nothing | the ticker and the cards, for the screen and for the printed report |
| `src/game/menus/worldMapMenu.ts`, `inspectorMenu.ts` | UI | the two screens, each behind `MenuHost` |
| `scripts/world-report.mjs` | outside the game | `npm run world:report` |
| `tests/overworld.test.ts`, `tests/worldgen.test.ts` | tests | the rules above and the health tests |

Rules kept throughout: no rules in `src/game`; no `w.players[0]` shortcuts; all new state is plain JSON with a step in `save.ts`; all randomness from the world's seed, with the dice's state saved, so the same seed and the same deeds give the same history.

## 6. Holes I see, each with what I would do about it

1. **Phase 1 by itself is a walking tour.** There is nothing to buy cheaply, nobody to talk to and no raid to stop until later phases. What Phase 1 can be judged on: does the world look like a place with a past, does travelling it feel good, does the history read well. *Fix:* piece 5's beasts and bandits (question 3), and judging this phase on those three things and not on "is it a game yet".
2. **The design says worldgen runs "the actual Settlement + Economy macro rules", and the economy is Phase 2.** *Fix:* Phase 1 builds the yearly, coarse form of those rules (goods made and eaten by the year, no prices). Phase 2 adds prices and trade by the day on top of the same stores, so history stays real and nothing is thrown away.
3. **A world made in Phase 1 has no named people in its history.** When later phases add them to the pre-run, worlds already saved will not have them. *Fix:* on the alpha, worlds are simply made again when a phase changes worldgen (said on the title screen); before the first game is released this is decided properly.
4. **A test that fails at 300 milliseconds fails by chance on a slow machine.** The tests also run on GitHub's machines, which are slower than this one and vary. *Fix:* the test counts the work (years and steps, which never vary) and holds that to a hard cap; the time is printed on every run and fails only past a generous limit (2 seconds). The aim, a pre-run too quick to notice, is kept.
5. **Twenty seeds over a hundred years must not make the tests slow.** They take about 3 minutes today. *Fix:* the health tests run on the graph alone (no maps are built), which is what the graph is for; I expect them to add seconds.
6. **How many worlds a browser can hold.** The browser gives about 5 MB. *Fix (**Fable's pick**):* the 8 newest worlds are kept whole; an older one shrinks to its seed and its chronicle, and if you return to it, it is made again from the seed with the chronicle on top. The number is one constant.
7. **The starting place gets bigger, and the automated player walks it on every test.** Today's town is tiny. *Fix:* the path from where you appear to the tower gate is laid first and everything else is built around it; a test fails if that path is ever blocked (rule A6).
8. **Two players.** Everything is stored by place, and the rules never read "the player"; but in Phase 1 the party travels together. Splitting up comes with the second game.
9. **A slow clock and a world that must still move (from the owner's pace, N114).** At 90 seconds a day a whole climb of some three hours moves the calendar about a year, where today it moves five; so in one life the world changes little unless you travel. *Fix:* the rules of the world run every season (about 22 minutes of walking), the roads of the world map are measured in days, and the slider is on the pause screen. If the world still feels frozen when played, the next number to turn is the length of the roads, then the day.
10. **A home that cannot be lost in a world where everything else can.** Protected things invite an exploit later (a stash no army can touch, beside a gate no army can close). *Fix for now:* in Phase 1 nothing can be stolen or besieged anyway; when raids become things you can walk into (Phase 3), ask the owner whether the village around the protected three can be occupied.

## 7. Questions for the owner, one at a time, in this order

Only four need an answer; for the rest I have picked and said so above. **ALL FOUR WERE ANSWERED on 2026-12-23 (archive N114): 1, only robes and boots at the forge, then Phase 1; 2, yes, a border village in the contested belt with the tower beside it, and the Tower Gate, the House and Storage protected; 3, yes; 4, no, the clock alone moves time.** The questions as they were asked:

1. **What comes first on the alpha?** Your answers of 2026-12-23 leave five pieces of work outside the overworld (`docs/ROADMAP.md`, top). Which of them, if any, are built before Phase 1 starts? My pick: only robes and boots at the forge (small, about 2 hours); the others need skill trees or people that do not exist yet.
2. **Where do the tower and your first settlement stand?** My pick: a border village in the contested belt between the two kingdoms, with the tower beside it, so both kingdoms want the ground you start on and year 1 drops you into the tension. The other way: inside one kingdom, safe, with the war far off at first.
3. **Is there anything to fight in the overworld in Phase 1?** My pick: yes, a little (beasts in the wild, bandits at their camps), so walking is not empty. The other way: nothing until Phase 3 brings raids and parties.
4. **Does a year still jump when a land's ruler falls?** Today that is the only way time moves. My pick: no, the clock alone moves time now, and a climb takes a handful of years by itself.

**Questions that have come up since, one at a time, each before the piece that needs it:**

- **ANSWERED 2026-12-23 (N124; under piece 4, "Locked for piece 4"): the four questions below that are marked for piece 4** (the waystone; days after a death and the spawn bed; the floor after a death; the carriage). What is left of each is a hole of Fable's, listed there.
- ~~THE FIRST QUESTION OF PIECE 4 (N120)~~ **Answered (N124): "Waystone is good for testing".** As it was asked: the Tower stands in the middle of the map, about 4 roads and 8 days from the home village, through the belt. Does the home village keep a way straight to the Tower in Phase 1 (the owner's own example: "a temporary village waystone"), or is the road walked each time, also after a death in the tower? The automated player and the browser check follow whichever it is.
- ~~**Before piece 4 (asked 2026-12-23 with the three printed worlds):** when you die inside the tower, do you come back at your home and bed as in the overworld, or at the start of the floor as now?~~ **Answered 2026-12-23 (N115): "I think for now it should be wake up in your home."** One rule for a death anywhere; built in piece 4. For later: other ways to wake ("an old sage found you and brought you to his cave to train you").
- **BUILT 2026-12-23, on the alpha, not yet played (the owner, archive N122: "I guess A for now but shouldn't it be based on what you know?"): the map's three live cues, by what the party knows** (crossed swords on a border at war, smoke over a place attacked in the last 30 days, a glint on a place that grew; each only on a known place and only once word of it could have come by road, a day of news for a day of road: `cuesOf`, `warKnown` in `src/sim/atlas.ts`, `ATLAS` in `src/data/overworld.ts`). Who holds a place, its size, its Town Hall and its bandits are still the truth of the day: asked of the owner, not built. The seed's copy button was built with N124. (Asked 2026-12-23 with the first pictures of the map, from the six pillars, N116; `docs/V3_PLAN.md`, 9.7.)
- **At piece 4, with the death in the tower:** on Hard, the gear you dropped on a tower floor must be kept with the climb, since a floor is made again each time it is entered; is the floor you died on as you left it or full again; does any time pass before you wake. (Fable's holes, N115.)
- **At piece 4 (N117):** the hired carriage between towns, now "a must have": in piece 4 or after it; its price and how many days it saves.
- **At piece 4:** does the way home after a death in the overworld cost days on the clock? Can a bed in another settlement become your spawn point?

## 8. What is not in Phase 1

Prices, buying buildings, farming, founding your own settlement (Phase 2). Parties on the roads, raids you can walk into, tracks and marks (Phase 3). Named people, talking, companions, dojos (Phase 4). Beliefs, secrets, schemes, prayers, info hubs (Phase 5). Stats, interrogations, heirs, the cave (Phase 6). The slot machines of the overworld, a land's first floor as its own overworld, flying swords.

## 9. When Phase 1 is done

- Everything in section 2 can be done in the game on the alpha.
- `npm test` (with the new health tests), the build and the whole browser check pass, and the automated player still climbs all five lands and ascends.
- The testers' guide and `docs/HOW_IT_WORKS.md` describe it; `docs/REVIEW_LOG.md` has an entry for each piece.
- The owner has played it, looked at the inspector, and said whether it is worth building Phase 2 on.
