# Checklist

Every design item from `GAME_BRIEF.md`, with the version it belongs to and where it stands.
Status is one of: **done**, **in progress**, **not started**. "Done (V1 part)" means the piece scheduled for V1 is built and more comes later.

Last updated: 2026-12-21 (V2.1 on the main link; V3 stages 1 and 2, the owner's follow-ups, the first pieces of the weapon parts and the fixes from the outside code review are on the beta; stages 3 to 7 not started).

## The ten V1 items (brief, section 4)

| # | Item | Status |
|---|---|---|
| 1 | Title screen with the name, new game, continue, the difficulty box | done |
| 2 | Saving | done |
| 3 | Overworld with tower entrance, healing, storage, shop, walk-up blacksmith | done |
| 4 | Combat: LOOT LOOT SPINN controls, reskinned guns, swords and melee, Dao-inspired things, fists and legs, durability, gems | done |
| 5 | Demons segment (super red), shaped like D3, ends in a boss, no going home until he is beaten | done |
| 6 | Back to the overworld, time advances one step | done (since 2026-12-23 the clock alone moves time: the owner, N114) |
| 7 | Undead segment (dark with glowing green), ends in a boss, beating it opens ascension | done |
| 8 | Ascension into a one-room Heavenly Realm with replay; the finished incarnation and its difficulty are recorded in the save | done |
| 9 | Death follows the difficulty box | done |
| 10 | No casino content visible anywhere | done |

## V2 (brief, section 4, plus what the owner added on 2026-12-18)

| Item | Status |
|---|---|
| All five themes: Demons, Undead, Orcs and Goblins (swamp), Spiders (cave), the Dark Wizard (tower) | done |
| A house you can decorate (D10) | done |
| From the Heavenly Realm: revisit the world you left, or enter a new one (D48, D50) | done |
| True form and incarnation (D46) | done |
| Copy one skill or item per successful incarnation (D51) | done (items only: weapon skills exist since 2026-12-19, but copying one is not built) |
| The power model (D52 to D56) | done (first numbers; not tuned by a real player) |
| Owner, 2026-12-18: small character customizations (hair, headband colour and so on) | done |
| Owner, 2026-12-18: inventory slots for armour and gear; robes and boots; arts on some of them | done |
| Owner, 2026-12-18: a higher quality, more detailed player character | done (first pass) |
| Owner, 2026-12-18: the same for weapons "at some point", and "eventually the rest of the game" | not started (no version yet, see `IDEAS_6.md`) |
| Owner, 2026-12-17: floors that are not all boxes; mini bosses; chests | done (four floor shapes; a champion and chests on every floor) |
| Owner, 2026-12-17: a very rare weapon should not carry a whole run from the first floor | done (rarity is capped by how far you have climbed) |
| Owner, 2026-12-17: random order of the lands (Q1) | done |

## A. The tower and its floors

| Item | What | Version | Status |
|---|---|---|---|
| D1 | Tower climb, floor by floor | V1 | done |
| D2 | Themed segments | V1: two themes. V2: five | done (five themes) |
| D3 | What a segment looks like (wilds, outskirts, capital, palace, boss room) | V1 | done |
| D4 | V1's two themes: Demons and Undead | V1 | done |
| D5 | The tower is never explained | always | done (the game says nothing about it) |
| D6 | Mystery themes | #6 | not started |
| D7 | Free travel through cleared floors | #6 | not started |

## B. The overworld

| Item | What | Version | Status |
|---|---|---|---|
| D8 | The overworld is the safe place between segments | V1 basic | done (V1 part) |
| D9 | V1's overworld: tower entrance, healing, storage, shop, blacksmith | V1 | done |
| D10 | A house you can decorate | V2, if not in V1 | done; **six pieces of furniture do something** since Phase 2, piece 4 (2026-12-24, on the alpha: bed, stove, larder, planter, weapon rack, incense burner) |
| D11 | V3's overworld: a city with a castle, villages, resource plots | V3 | started 2026-12-23, on the alpha: **Phase 1, all five pieces, built 2026-12-24 and waiting for the owner's play (the fun gate)** (the world's clock; places, settlements and a world with a history, read with `npm run world:report`; the world map on M and the World Sim Inspector on the pause screen; **piece 4, walking it:** every place can be stood in and walked to by road, the Tower is a place of its own with a waystone, towns and cities have a shop, a blacksmith, an inn and carriages, a death wakes you in your bed a day later, tower floors fill again over 30 days; **piece 5, the wilds:** walls round a settlement, seven grounds with looks of their own, people in the streets, beasts by the ground and bandits at their camps, a camp broken on foot gone from the world, things to gather, the wiki's section on the world). Phases 2 to 6 are not started: each needs the owner's go |
| D12 | The inner-world economy | V3 | planned, not built: `docs/OVERWORLD_PHASE2.md`, pieces 1 to 3 (2026-12-24) |
| D13 | Towns grow as you climb | V3 | settlements grow by the world's rules since Phase 1; what the player buys shapes what is built (Phase 2, piece 2); **shops, blacksmiths, market purses and what the boards sell grow with the lands the world has heard were cleared** (Phase 2, piece 3, 2026-12-24, on the alpha: `src/sim/climb.ts`) |
| D14 | Owning buildings | V3 | **a settlement of your own built too** (Phase 2, piece 6, 2026-12-24, on the alpha, not yet played: founding under a charter or on your own, the steward's orders and share, a kingdom's claim that waits a season; `src/sim/founding.ts`). **built** (Phase 2, piece 5, 2026-12-24, on the alpha, not yet played): a Town Hall's ledger, deeds to a farm, mine, sawmill, workshop or market stall, a share each season, a farm's field, building in a free slot, raising a fallen Town Hall (`src/sim/buildings.ts`) |
| D15 | Crafting and farming | V3 | crafting built (V3 stage 2); **farming and cooking built** (Phase 2, piece 4, 2026-12-24, on the alpha, not yet played: six plots, three crops, bread and a sandwich; `src/sim/farming.ts`). A farm you own: piece 5 |
| D16 | The blacksmith | V1 walk-up. #6 mini game | done (V1 part) |
| D17 | Wild segments | V3 | not started |
| D18 | The starting wild segment | V3 | not started |
| D19 | The overworld changes between crawls | V3 basic. #6 more | not started (V1 only improves the shop: Q11) |
| D20 | The tribulation | V3 | not started |
| D21 | The final-form overworld | #6 | not started |
| D22 | A bigger overworld | #6 | not started |
| D23 | Overworld storylines | V3 a handful. #6 the rest | not started |
| D24 | Stories tied to the floors | #6 | not started |
| D25 | Time | V3 simple. social: full | done (V1 part: each cleared segment advances one year) |

## C. NPCs, families and stories

| Item | What | Version | Status |
|---|---|---|---|
| D26 | NPCs are basic sprites you hire into a role | V3 | not started (V1 has three townsfolk who only say a line) |
| D27 | Companions | V3 | not started |
| D28 | Employees | V3 | not started |
| D29 | Marriage as a chore, for now | social | the yearly "love" click was cut 2026-12-23 (archive N109, `docs/CUT_IDEAS.md`); marriage itself not started |
| D30 | Bloodlines | social | not started |
| D31 | The talented child | social, V5 for the player part | not started |
| D32 | Going back to a cleared world | #6 | not started |
| D33 | A lifetime, and heirs | social | not started |
| D34 | AI dialog | #6 | not started |
| D35 | Economy plus society | #6 | not started |
| D36 | Dynamic civilizations | #6 | not started |
| D37 | Faith and a sect | #6 | not started |

## D. Combat, gear and death

| Item | What | Version | Status |
|---|---|---|---|
| D38 | Controls: WASD, mouse aim, dash, parry, two weapon slots, pause | V1 | done |
| D39 | Weapons: reskinned guns, swords and melee, Dao-inspired things, fists, legs | V1 | done |
| D40 | Durability and repair | V1 | done |
| D41 | Difficulty box: Hardcore, Hard, Normal | V1 | done |
| D42 | Difficulty raises what an incarnation is worth | agreed; used from V2 | done (Normal x1, Hard x1.5, Hardcore x2.5 on what a life is worth) |
| D43 | Currency: gems | V1 | done |
| D44 | Summons | V4 | not started |
| D45 | Time slow and super speed | #6 | not started |

## E. True form and incarnations

| Item | What | Version | Status |
|---|---|---|---|
| D46 | Two characters: true form and incarnation | V2 | done |
| D47 | Establishing the true form | V1 records the clear. V2 uses it | done |
| D48 | Incarnation worlds | V2 simple. #6 full | done (V2 part: the same five lands in a new order) |
| D49 | Harder starting worlds | #6 | not started |
| D50 | The "haven't ascended yet" ruleset | V2 | done (V2 part: you begin again at level 1, with your true form's boon and an optional weakened echo) |
| D51 | Copy one thing per successful incarnation | V2 | done (one item per ascended life, at the Altar of the True Form; weapon skills exist since 2026-12-19, but copying one is not built) |
| D52 | Incarnations are how the true form levels up | V2 | done |
| D53 | Quality beats count | V2 | done |
| D54 | The curve | V2 | done (first numbers) |
| D55 | Rank by quality, and the base always counts | V2 | done (see C13 in `DECISIONS.md`: both of the owner's statements are kept) |
| D56 | Permadeath and the yearly rhythm | design intent | in progress (Hardcore is permadeath and worth the most; the yearly rhythm is later) |
| D57 | Co-op incarnations | #6 | not started |
| D58 | Getting back in when you die | #6 | not started |

## F. The Heavenly Realm

| Item | What | Version | Status |
|---|---|---|---|
| D59 | V1's Heavenly Realm: arrive after ascension, replay the world | V1 | done (now three things in the room: the stele, the altar, the world gate) |
| D60 | The hub | V4 | not started |
| D61 | Logging out (after ascending you are in the Heavenly Realm; before, you sleep where you are) | always | done (V1 part: continuing after ascension puts you in the Heavenly Realm; before it, in the overworld or at the start of your tower floor) |
| D62 | PvP and mini games | V4 | not started; parkour and shooting mini games in the base realm were cut 2026-12-23 (archive N109) |
| D63 | The inner world | #6 | not started |
| D64 | The forge and heavenly gear | V4 and V5 | not started |
| D65 | Heavenly materials | V5 | not started |
| D66 | Weapons stay based in the realm they came from | V5 | not started |

## G. Dao dives

| Item | What | Version | Status |
|---|---|---|---|
| D67 | Dao dives | V5 | not started |
| D68 | Dying in a dive | V5 | not started |

## H. Other players in your world

| Item | What | Version | Status |
|---|---|---|---|
| D69 | Invading | V4 tinker. V5 real | not started; the invader's lock-out was cut 2026-12-23 (archive N109) |
| D70 | Invaders weaken | V5 | not started |
| D71 | Player-driven economy | V5 or later | not started |
| D72 | PvP | V4 flat-stat. V5 full | not started |

## I. The project itself

| Item | What | Version | Status |
|---|---|---|---|
| D73 | Content: systems first, content volume later | #6 | in progress (V1 is systems with thin content, as asked) |
| D74 | What "#6" means | always | done (`IDEAS_6.md` is kept) |
| D75 | Who plays it: the owner and friends for now | always | done (nothing is advertised; the repo has to be public for free Pages) |
| D76 | 3D one day | #6 | not started (rules are kept apart from the 2D drawing so a 3D version can reuse them) |

## V3 stages (`docs/V3_PLAN.md`)

| Stage | What | Status |
|---|---|---|
| 1 | Floors worth exploring: key areas with something to do in each, roads, two floor styles (both kept), map markers, harder guardians, lands that fight differently | done, on the beta |
| 1+ | Asked for after playing stage 1: robes and boots at the furnace; repair by refining with nothing sealed; swords cut shots and riposte | done, on the beta |
| 1+ | A hidden shop and blacksmith on some floors | done, on the beta (about one floor in three; not on the map until found) |
| 2 | Things to gather, a pack, a belt, crafting | built, on the beta: the menu pieces, one thing to gather on every floor, fruit from kicked scenery, the pack, the belt, the workbench with food and qi fruits, the way back down, monster blood tier 1 with the five true-monster forms, stronger enemies, puzzle rooms (a puzzle, a warden, a better chest). tier 2 (elder) blood made at the workbench. Complete. Played by the owner on 2026-12-19 (two lands); what changed from that play is in the next section |
| 3 | The big overworld | not started |
| 4 | The economy, town growth, owning buildings | not started |
| 5 | People you hire | not started |
| 6 | Wild segments | not started |
| 7 | Stories and the tribulation | not started |

## Added from the owner's play, 2026-12-19

These have no design item number: they came from the owner playing stage 2 and from the order the owner set
for the next pieces ("Parts loot" in `docs/DECISIONS.md`). All on the beta, none on the main link.

| What | Status |
|---|---|
| Test rules on the pause screen (no death cost, enemy health, loot) and seeds (shown on the pause screen, typed on the title screen) | done (`src/sim/testrules.ts`; never saved) |
| One kind of monster blood at a time: a new land's potion ends the old blood, and asks first | done |
| Bigger warden rooms behind the puzzles (more than three times the old size) | done |
| Committed melee: swords, sabers and spears swing once per press and hold you still; Twin Daggers cut while held, on strain (their stamina bar and "WINDED" are gone since 2026-12-21) | done (`MELEE` in `src/data/weapons.ts`) |
| Brief 2026-12-22, step 1, piece 1: one table of skills (every basic attack, weapon skill, robe art, fists, kick, dash, parry), each with a strain cost; the strain bar; tolerance from level and true form (which no longer gives health and damage); bond lowers a weapon's strain | done 2026-12-22 (`src/data/skilltable.ts`, `src/sim/strain.ts`; first-guess numbers; not yet played) |
| Step 1, piece 1: past max strain, a timed press pushes beyond, twice; a miss stuns; then a faint, then half your health each time, and death at 1 health; a warning in every stun; pushes return when strain has fully recovered | done 2026-12-22 (not yet played) |
| Step 1, piece 1: the test room (TEST ROOM on the pause screen; a world of its own, never saved) with its first scenario, STRAIN; the test rule NO STRAIN | done 2026-12-22 (`src/data/testroom.ts`, `src/sim/testroom.ts`) |
| Step 1, piece 2: the fifteen traits and the two boot arts are passives of three kinds (always there: a base line of strain; conditional: a spike; toggled: switched on the pause screen); a Strain row on every weapon's card; the test room's second scenario, PASSIVES | done 2026-12-22 (`PASSIVES` in `src/data/skilltable.ts`, `src/sim/passives.ts`; which trait is which kind is Fable's sorting; not yet played) |
| Step 1, piece 3: skills sit on a weapon's parts (a piece, a whole one, or nothing; three matching pieces or one whole; two pieces a weaker version of some); no proficiency needed; a second skill on X; good odds on found weapons; a skill reel for each part at the slot machine; a practice level for every skill, art, dash, kick and parry that shortens its rest to none; a SKILLS tab on the pause screen; the test room's third scenario | done 2026-12-22 (`PART_SKILLS` in `src/data/mastery.ts`, `PRACTICE` in `src/data/skilltable.ts`, `src/sim/partskills.ts`, `src/sim/practice.ts`; save version 7; not yet played) |
| Step 1, piece 4: four bind slots (X, C, V, G) in two sets swapped with T; a set has its own keys and remembers which toggled passives are on (the second starts with them off); set on the pause screen's SKILLS tab; the test room's fourth scenario | done 2026-12-22 (`BINDS` in `src/data/skilltable.ts`, `src/sim/binds.ts`; the keys are Fable's first guess; not yet played) |
| Step 1, piece 5: the two sums (an ability is the item's and takes +4% a level from the body; a skill is the body's and takes up to +50% from the weapon in your hands; a robe's art is the robe's), shown on the SKILLS tab; a pass over the numbers (Frost Seal and Bone Call cost more strain, six skeletons at most); the test room's fifth scenario | done 2026-12-22 (`SUMS` in `src/data/skilltable.ts`, `src/sim/sums.ts`; the body's numbers are its level until stats are built; not yet played) |
| Step 2, piece 1: elements in fights, to the owner's model: an element is a stat (the classic ring; each land's elements by the owner's table; a weapon rolls a number for each of its elements, two at about half each in a land of two; an enemy rolls a resistance to each of the five and in a land of two leans to one element by its kind; what gets past the resistance is added on top of the hit; five effects that take hold only when something got through; Fire Blast is fire); the test room's sixth scenario | done 2026-12-22, on the alpha only (`src/data/elements.ts`, `src/sim/elements.ts`; rebuilt the same day from a first version with one mark to a part and a fixed 30%; not yet played) |
| Strain, from the owner's play of the test room (N84, N85): two kinds of strain on the one bar (weariness that builds and leaves slowly, sudden strain that a heavy use puts on at once and that drains fast after a second); a weapon is heavy or light for your level (the tier that suits you, a quarter more a tier up to the best of your level, double a tier above it); the first dash is free and holds strain still; a passed push leaves you at half; the SKILLS tab shows either weapon; the test room's seventh scenario, HEAVY WEAPONS | done 2026-12-22, on the alpha only (`STRAIN` in `src/data/skilltable.ts`, `src/sim/strain.ts`, `src/sim/heft.ts`; not yet played) |
| Step 2, piece 2, first half (N83, N86, N87): a part is made of a material and has a name; elements that conflict on one weapon wash out; a weapon kind's own skill opens with that kind's proficiency again; an ability on a weapon needs bond and proficiency by its grade; the test room's eighth scenario, NAMED PARTS | done 2026-12-22, on the alpha only (`src/data/materials.ts`, `src/sim/partnames.ts`, `src/sim/abilities.ts`, `washOut` in `src/sim/elements.ts`; not yet played). |
| Step 2, piece 2, second half (N84 "I agree with A", N88): the slot machine's three reels each land on a whole named part (material, passives, ability or a piece, numbers); the small trait and skill reels and the pull on G are gone; the land a machine stands in decides a new part's material and fed weapons skew the next pull; save version 8 | done 2026-12-22, on the alpha only (`src/sim/machine.ts`, `src/game/menus/machineMenu.ts`; not yet played) |
| Step 2, piece 3, first half (N88, N89): every floor's find is a material of a form; a material is fed to the slot machine like a spare weapon and skews the next pull to its land | done 2026-12-22, on the alpha only (`src/sim/materials.ts`, `feedMaterial` in `src/sim/machine.ts`; not yet played) |
| Step 2's refinements (N92 to N94): after a pull you keep the old part or take the new one, reel by reel, and a hot furnace costs more; a part holds a whole ability or nothing (save version 9) | done 2026-12-22, on the alpha only (`settleSpin`, `takeSpin` in `src/sim/machine.ts`; `src/sim/partskills.ts`; not yet played) |
| Step 2, piece 4 (N92, N95 to N97): the forge and Blacksmithing: a level kept across lives, lessons for floors cleared, purity of materials, forge a part, fit a part, take a part off a spare weapon at a risk, or pay the smith (save version 10) | done 2026-12-22, on the alpha only (`src/sim/smithing.ts`, `src/data/smithing.ts`, `src/game/menus/smithMenu.ts`; not yet played) |
| Robes and boots at the forge (N110, N114): a part forged for the robe or boots you wear, fitted onto them, and taken off them (what you wear is then lost) | done 2026-12-23, on the alpha only (`src/sim/smithing.ts`, `src/game/menus/smithMenu.ts`; a thirteenth test-room scene; not yet played) |
| Step 2, last piece, first half (N89, N91): robes and boots are made of three parts each (Cloth, Lining, Sash; Sole, Upper, Binding) and spun at the slot machine like a weapon, with keep or take; the old refining of them is gone (save version 11) | done 2026-12-22, on the alpha only (`ARMOR_SLOTS` in `src/data/armor.ts`, `src/sim/gear.ts`, `src/sim/machine.ts`; not yet played) |
| Step 2, last piece, second half (the brief, N67): what you wear has elements: less from hits of the element its own overcomes, as much more from the one that overcomes it; an art has an element and a part cannot hold one that clashes with its material | done 2026-12-22, on the alpha only (`src/sim/worn.ts`; not yet played). Not built, to ask: an enemy's hit putting burn, chill or root on the player |
| A world that does not freeze (owner, N124): 48 places, kingdoms that rise and fall (four at most), the king's host, strongholds that fall, the 1,000-year test and the 10,000-year soak, the Copy Seed button | built 2026-12-23, on the alpha, not yet played |
| The way out (owner, N100): the pad you arrive on leads down a floor or out to the overworld; no time passes; the tower gate leads back to the highest floor reached; what you took from it stays taken | built 2026-12-22, on the alpha, not yet played |
| A quick balance pass (owner, N100): harder first floors (`EARLY`); the slot machine's fire comes sooner and a reel rises by itself 1 time in 33 | built 2026-12-22, on the alpha, not yet played; numbers are first guesses |
| A skill you have twice has a second charge, and each use is a little stronger and dearer (owner, N100) | built 2026-12-22, on the alpha, not yet played |
| Forms you can't miss: a flash, a banner, a ring and a label when you transform, and every form's power is stronger | done |
| Hints for the hidden market and the puzzle room on their own lines under the map; the market's says when you are close | done |
| Proficiency with a kind of weapon, affinity ("bond") with one weapon, and a skill for every kind on C (opens at proficiency 3) | done (`src/data/mastery.ts`, `src/sim/mastery.ts`, `src/sim/skills.ts`; save version 6; numbers are first guesses) |
| Weapons made of parts, step 1: every weapon holds a list of parts (three for now), each with its own rarity that drives its stat lines | done (`Gear.parts`, `PART_SLOTS`; built so the number of parts can vary later) |
| Weapons made of parts, step 2: found weapons roll each part on its own, are named by the average, show a coloured bar per part, and remember the land they came from | done (the bars have no labels yet; the furnace screen does not show them) |
| The slot machine, its rules: lock reels and spin the rest; a part can come up better or, rarely, worse | done, then changed by the second version below (`src/sim/machine.ts`, `src/data/machine.ts`) |
| The machine's second version, step 5 (owner, 2026-12-20 and 2026-12-21): traits sit on parts and have tiers of their own, never above their part ("A"); every trait slot is a reel beside its part, with a pull of its own ("sub options to spin traits ... so that there are more reels on screen"); "Only heavenly and above parts can have 2 or more trait slots"; Split Shot, Double Shot and Sky Piercer (the beam through walls) | done (2026-12-21, on the beta, not yet played) |
| The machine's second version, step 4 (owner, 2026-12-20 and 2026-12-21): the feature on a screen of its own, "a more traditional slot machine screen where a certain reel causes one or all of the parts to upgrade": a fate reel takes one part or all ("A is good for now"), then a tier reel for each part taken | done (2026-12-21, on the beta, not yet played) |
| The machine's second version, step 3 (owner, 2026-12-20 and 2026-12-21): a heat bar that pulls and fed spare weapons fill, harder for a better weapon, kept for the whole life ("A"); a fed weapon makes the machine lean toward its tier; a hot machine wakes the feature (the True Fire, in a first form on the machine's own screen), where parts rise; a regular pull is numbers only | done (2026-12-21, on the beta, not yet played) |
| The machine's second version, step 2 (owner, 2026-12-20 and 2026-12-21): spare weapons in the pack, six at most; with a weapon in each hand a tap of E packs a find and holding E swaps it into your hand ("A"); a SPARES tab on the pause screen; kept on Normal, left where you fell on Hard; saved | done (2026-12-21, on the beta, not yet played) |
| Loot spreads out on the ground (owner, 2026-12-21): weapons, robes and boots slide apart so each can be picked up by itself | done (2026-12-21, on the beta, not yet played) |
| The machine's second version, step 1 (owner, 2026-12-20 and 2026-12-21): a pull re-rolls numbers and costs gems and durability; the pull that takes the weapon to 0 breaks it and spinning parts may drop a tier; a pull no longer mends; a weapon's first pull is free and safe, and so is your first pull at each machine (the owner: "C both"); machines are rows in a table | done 2026-12-21, on the beta, not yet played (every number a first guess; steps 2 to 6 in `docs/HANDOFF_TASKS.md` Part 3 are not started) |
| The slot machine, full screen: "The Furnace of Nine Fortunes" opens when a weapon is in the furnace; the reels roll as strips, slow down and settle one after another | first version done (robes and boots keep the old furnace screen; own sounds, pictures on the tiles and a bigger jackpot moment are waiting for the owner's opinion) |
| Elements with matchups and resistances (the owner's piece C) | not started (decided so far: one element per land, made of one or two classic elements) |
| Swapping parts between weapons | not started (not decided: ask the owner) |

Small follow-ups on 2026-12-20 (the handoff tasks in `docs/HANDOFF_TASKS.md`; each is written up in
`docs/REVIEW_LOG.md`): a weapon skill's name shows under the player and moves with them; the pause screen shows
every kind of weapon you have practised, each weapon's bond, and a true monster's real numbers with elder blood;
long messages across the screen no longer run into the map.

A second set on 2026-12-20, from the owner's play of the parts and the machine (also in `docs/REVIEW_LOG.md`; on the
beta, not yet played by the owner):

| What | Status |
|---|---|
| The line under the map ends at the map's edge | done |
| The browser check prints its world's seed and can play a chosen world again (`DST_SEED`) | done |
| Trees show their fruit: about 4 in 10 hold some, a kick always knocks it down and the tree is then bare | done (`placeFruit` in `src/sim/gather.ts`) |
| Awareness: hold Z standing still and the view pulls out, further at higher levels | done (`AWARENESS` in `src/data/balance.ts`; the HUD has a camera of its own) |
| Rich ground: about one floor in two has six gathering spots held by guards 2 levels up and a champion | done (`src/sim/grove.ts`, `GROVE` in `src/data/areas.ts`; how hard it is, and whether it counts as an area to clear, are the owner's to judge) |

A third set on 2026-12-21, from the outside code review of 2026-12-20 (`docs/reviews/2026-12-20-outside-review.md`;
done by Opus, reviewed by Fable the same day, both in `docs/REVIEW_LOG.md`; on the beta, not yet played by the owner):

| What | Status |
|---|---|
| One key press counts once, however long the frame (belt, form and skill keys too) | done (`src/sim/input.ts`) |
| A spin at the machine in town is saved at once | done |
| A Fire Lotus blast is a hit of its weapon: it grows proficiency and bond once a blast, and carries Insight and Life Drain | done |
| A better Handle reaches further and throws harder; a better Grip recharges quicker | done (`handleReach`, `handleForce`, `gripRecharge` in `GEAR_TUNING`, `src/data/weapons.ts`; first guesses for the owner to tune) |
| An enemy that dies of Demon Form's fire is your kill | done |
| An echo's rarity is the average of its weakened parts | done |
| On a floor you walk back down to, the vault stands open and cleared and pays nothing | done |
| Iron Leg's longer kick reaches fruit trees and the puzzle stone | done |
| A save holding a trait the game does not know still loads: that slot is emptied. A weapon saved before traits had tiers keeps its traits, moved onto its parts | done |
| The rules tests are split into seven files; the browser check can play one part alone (`DST_ONLY`) | done (no change to the game) |
| The review's bug 5, the machine's screen keeping its locks from one game to the next | done 2026-12-21 (`docs/REVIEW_LOG.md`, task 26; reviewed by Fable) |
| Prompts that say what things are for: what a gathered thing makes, when the workbench can make something, what a floor still holds at the way up (owner, 2026-12-21) | done (`goesInto`, `craftable` in `src/sim/crafting.ts`; `floorLeft` in `src/sim/areas.ts`) |

## Technical promises (brief, section 1)

| Promise | Status |
|---|---|
| Four layers: data, sim, assets, game | done |
| Themes are data | done |
| Saving in the browser, with a version number, a separate slot per beta / main / old version, movable to a server | done |
| Never assume exactly one player; the sim can run on a server | done (the rules take a list of players; only one is wired to a keyboard) |
| Every balance number lives in `src/data/` | done |
| No real money, no AI inside the rules | done |
| Main link, beta link, every old version at its own link | done (V2.1 is on the main link; V1 and V2 are kept at `/DaoTower/v1/` and `/DaoTower/v2/`) |
