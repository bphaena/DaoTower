# Reset Pass 1: a playable Act 1, "ANY Two Villages" (the plan)

Written 2026-12-28 by Fable at the owner's word (archive N153: "Write a complete, piece-by-piece engineering plan in `docs/ACT1_RESET_PLAN.md`, then **STOP and wait for the owner's review** before coding"). **THE GO IS GIVEN (the owner, N154, 2026-12-28): all sixteen picks of section 11 approved, with four revisions (the section below), and PIECE 1 (1A AND 1B) IS TO BE BUILT, THEN THE STOP FOR THE OWNER'S FIRST PLAYTEST. Pieces 2 to 5 wait for the owner's word after it.** Where it chooses something the owner did not say, it is marked **Fable's pick**; every pick is a question in section 11, and "go" with no answers takes them all. Every number is a first guess and a named constant in `src/data`. What the code holds today (section 3) was read from the code on 2026-12-28, with file and line.

## The owner's go, and what it changed (N154, 2026-12-28)

"Approve all 16 of your Section 11 picks WITH these 4 exact revisions". Each is carried into the sections below, marked N154.

1. **A village's cave has a rung 0 mini-boss.** "Starting **settlement/village caves** must have **Rung 0 elite mini-bosses** (tense, beatable ~12–15s solo or ~8s with a friend BEFORE clearing Tower Floor 1, so Act 1 board quests are fun right away instead of a 69-second bullet sponge!)". "**Town & Road caves** stay Rung 1–2. Village Watch & Captain stay Rung 1 (so a fresh starter STILL gets wrecked by guards until clearing Tower Floor 1!)." (5.1, 5.6, piece 4, line 23.)
2. **The Hermit Crag (question 12): the meditation.** "pressing `E` at a Sacred Peak describes it AND lets you sit/meditate there to clear Strain and cut remaining **Broken** duration in half." (Piece 1A. **Fable's pick on what was not said:** once a day, so that it cannot be sat at five times to end Broken; the day is the bed's own, so a bed and the peak do not both halve it the same day.)
3. **The Lego speed guardrail (piece 3).** "building any custom Lego block stays **≤2 clicks** (no nested menu soup), alongside the 3 ready-made likely blocks on open."
4. **Logged, not built in Act 1** (`docs/ROADMAP.md`): Act 2's piece 1 is a **Traditional Drag-and-Drop Paper-Doll Inventory & Equipment Overhaul**; and a **Layered Stateful Anime Portrait Builder** runs in parallel on the branch `portrait-builder`, strictly inside `src/game/portraits/*`, against a shared `PortraitState` contract. **"Do NOT create or touch `src/game/portraits/*` in this session".** It is wired into `talkBox.ts`, `metBox.ts` and `rosterBox.ts` "in a tiny merge step after Piece 1 or Piece 3".

**The go:** "IMMEDIATELY BUILD PIECE 1 (1A + 1B) AND STOP FOR PLAYTEST STOP #1"; "do NOT start Piece 2 until the owner plays Piece 1 and reports back!"

## 0. Why this plan exists

The owner's first deep playtest of the merged alpha (`8d3b1f7`), in their words:

- "The Tower roguelike core already has ~30 minutes of real fun, **but the overworld currently feels like a dry tech demo / spreadsheet with opaque menus and paper-thin moment-to-moment gameplay.**"
- "We went 2 miles wide and 1 inch deep: 1,028 unit tests verified backend invariants (`gems conserved`, `no crash`) while missing glaring human-feel failures".
- "STOP adding continent-wide Phase 5 social plumbing on top of an un-fun overworld loop. Re-center Era 1 around a **5-Act Sandbox-Aware Spine**, building **ONE Act to genuinely fun before starting the next**."

So this pass builds no new continent-wide system. It makes **one village and the village next to it** worth an hour of play, by rules that hold for every village of every world.

**Two lessons this plan is built on (mine, said plainly):**

1. **The tests proved the wrong things.** They proved that sums add up. None asked "can a newcomer kill the Captain of the Watch?" Every piece below ends in **feel tests**: a scripted fighter of fixed, average skill plays a duel and must lose or win it; a conversation is walked link by link; a village is played from its first day to a new chief. And `npm run feel:report` prints the table a person can read (who beats whom, in how many seconds, with how much health left).
2. **A test still cannot say "this is fun".** Only the owner can. So the pass has three short stops for the owner's hands (section 9), not one at the end.

## 1. What Reset Pass 1 is, in one paragraph

You wake in your village knowing who you are: your house, the elder, two or three friends you grew up with, and the one who has been a step ahead of you all your life. Your weapon is sheathed inside the wall, and a click talks instead of shooting. The watch can break you; when it does you are **Broken**, not reset. Talking is built from clear blocks, and every name in an answer can be asked about. The board on the square has real work raised by the real state of the place; friends come along for a share; the work leads off the road into woods and a cave with something big at the bottom. Clear the Tower's first floor and you are the strongest fighter your village has. The village next door has a history with yours that you piece together at its inn. And when the elder's seat falls empty you may take it, give it to a friend, or watch your rival sit in it.

## 2. What you will be able to do when it is done

1. Walk into any settlement with your weapon sheathed; left-click a person or a board to use it; press **H** to draw steel.
2. Walk a room wall to wall and always see yourself and what you stand beside.
3. Put a spare weapon straight into either hand.
4. Fight a village guard on your first day and lose; clear the Tower's first floor and beat him, and the captain.
5. Strike someone in a town and have the watch, a few townsfolk with the nerve for it, and everyone who saw it answer at once.
6. Fall, lie Broken for six hours while whoever felled you decides what to do with you, and limp for two days.
7. Meet a guardian's crimson-and-gold wall and learn that it cannot be parried.
8. Start a life with a page that tells you where you are and who matters, and find those people where it said.
9. Ask anyone `[Ask About] [their relationship with] [a person]`, and follow every name they say.
10. Take a request from the board, ask a friend along for a share, and split what you bring back.
11. Leave the road into the woods, find the cave the request named, and clear it down to its mini-boss.
12. Learn at the next village's inn who the man drinking alone used to be.
13. Stand for chief, back a friend, or stay out of it, and see your village change by what happened.

## 3. What stands today, checked against the code (2026-12-28)

| What the owner met | What the code holds |
|---|---|
| A click shoots in town | `fire` is the held left button (`GameScene.ts:517`, `readInput`), used by `src/sim/player.ts:119`. **No notion of a sheathed weapon exists.** A click can never start an interaction: only E (`interactTarget`, `interact.ts:62`), and a thing always beats a person. |
| Left Alt | Already as asked: `keydown-ALT` with `ev.location === 1` (`GameScene.ts:224`), and `ev.code === 'AltLeft'` → `preventDefault()` on keydown **and** keyup (`:229`). **Missing: nothing clears held keys when the window loses focus** (Alt+Tab). |
| Rooms hide you under the HUD | A room (24 by 14 tiles of 48 = 1152 by 672) is "shown whole and held still" (`camera.ts:55`): it fills the screen from x 64 to 1216 and y 38 to 710, **under** the bars (y 24 to 62), the right-hand lines (y 16 to 74), the minimap (y 92 down) and the weapon panel (the last 166 pixels). |
| Objective lines over the minimap; piled name-tags | The right-hand lines sit at fixed y 16, 38, 56, 74 and the minimap at a fixed y 92 (`hud.ts:220`); a line that wraps runs into it. Name-tags (`GameScene.syncEnemies`, `:1141`) are never pushed apart. |
| No spare into the second hand | `spareToHand(p, i)` (`src/sim/spares.ts:29`) only ever fills the main hand. |
| The Captain died in 3 to 4 darts | People fight with the Tower's **fodder** numbers: every body is a `lunger` (48 health at level 1). A village guard is level 4: 109 health, 24.7 a blow. A captain (might 18 to 38, level 5 to 10) has 116 to 176 health. The starting dart does 13 a hit, 4.5 a second (about 52 a second with crits): **9 to 14 hits, two to three seconds.** *Not explained: "3–4 shots". The first job of piece 1 is to reproduce it.* |
| Nobody fought back | A settlement or village has **one** resident guard and the captain; a town about two; a city about three. The elder never fights. Those who do not fight run 12 tiles. |
| The Master watched a double murder | In a breakout (`defeat.ts:309`) the missing guards are made as plain bodies with no person behind them: **killing them calls no witness rule at all**, and `rouse` does nothing to a body already roused. |
| A fall is "an instant soft reset" | To people: `takenBy` (`defeat.ts:193`) picks robbed, cell, labour, experiment, rescued or left for dead, and you wake there at once. To beasts and in the Tower: `wakeInBed`, a day later. No lasting weakness exists for the player (a hired fighter has `Hand.hurt`). |
| Parry beats every wall | `Projectile.unblockable` exists (`types.ts:311`, drawn with a purple glow) and **no enemy shot sets it.** Only the tyrant's charge, the silk pounce and the arcane lance and runes cannot be parried. The soulfire wall, the STORM-CROWNED ring, every ring, spray and spiral can. |
| "Wants to be rich", greed -62 | Wants, sliders and tags are rolled apart (`acts.ts:52` to `:82`). |
| The spar | Touches only (`schools.ts:190`). `endSpar` (`:163`) resets health and place **but not `state`/`stateT`**: the wind-up plays on. "does not know you" (`glance.ts:50`) shows whenever you first met him today, whatever happened since. |
| Mannequins | Three painted figures (elder, villager, child) stand in the **home** village only (`nodes.ts:293`): no label, no E. |
| The Porter | `hireOffers` (`hire.ts:118`) silently leaves out the fighter's row for anyone who is not a sword for hire. |
| Hermit Crag | One of four names of the `peak` landmark (`data/overworld.ts:100`). **Nothing in the rules reads a peak.** |
| The test room hides the inspector | `pauseMenu.ts:232`, `:251` to `:255`: WORLD INSPECTOR, PEOPLE and HOUSEHOLD are not drawn when `w.test`. |
| HOUSEHOLD's buttons | `rosterBox.ts:50` to `:56` call `setFollow`, `setWord`, `dismissHand` directly, because no action runs while the game is paused. The pause screen's gear buttons do the same. |
| `TOWER.partyMost` | Defined once (`balance.ts:76`), read by `towerlaw.ts`. `hire.ts:111` writes `3 -` in its place; `rosterBox.ts:41` writes "among its three". |
| The opening | Three cards about strangers (`src/sim/prelude.ts`), opened only by the scene (`GameScene.ts:203`); tests and the automated player never see them. |
| Dialogue | Seven topics and ten deeds (`src/sim/dialogue.ts`). **Every answer is a finished string: nothing remembers who or what it named.** It assumes the player is one end (`Player.menu`). |
| Neighbouring villages | Roads join grid neighbours and about four places in ten are wild: **two settlements are often not one road apart** (in world 7919 the home has one road, to a forest). No person exists during the 150 to 250 years of history: the cast is made at its end (`makeCast`, `people.ts:495`). A person has no birthplace and no former post. A head turned out when his place is taken (`people.ts:98`, 7 in 10) stays where he was, with no post. |
| Quests | None. A `noticeboard` is furniture. A **Guild Hall** room is a row of `ROOMS` that stands nowhere (`data/rooms.ts:66`). |
| Off the road | Beast packs already keep 6 tiles from a road (`wildland.ts:68`); no beast spawns on one. Nothing off the road can be entered. The Tower's floor maker (`buildFloor`, `map.ts:83`) could make a cave; `populateFloor` and the land's moves (`kitOn`) read only the Tower's lands. |
| Standing with a place | None. Only fame and threat, world-wide (`Cast.you`), as each place has heard it. |
| The party as head of a place | Only a founded settlement (`Settlement.steward`, one a world); its head's post is still filled by someone else. |

## 4. The rules this pass must keep

- **"ANY Two Villages"** (the owner, N153): no system here reads "the home" to work. Each takes a settlement, or a pair of them, and is tested on **every** settlement of twenty worlds. The home is only where the player happens to begin. *(The three painted figures at home are removed for this reason too.)*
- **Neighbours are "the next settlement along each road".** `neighboursOf(o, s)` walks the roads from a settlement through wild places only, up to `NEIGH.roads` (3), and returns the settlements it reaches; if it reaches none, the nearest one by days. Every settlement has at least one neighbour; the pairs are the same from both ends. (`src/sim/neighbours.ts`.)
- **The standing rules stand** (`CLAUDE.md`): nothing lasting on a `Floor`; the save version stays 15, new fields optional and cleaned on load; a reason told is only a term the rule weighed; a hand changes only by `src/sim/hire.ts`; a person only by `src/sim/acts.ts`; people talk only by `say`; no `Math.pow`; all dice from the world's seed; the automated player (`tests/bot.ts`, never edited) and the browser check stay green on every commit.
- **`WORLDGEN.version` goes from 8 to 9** (the watch, the youths, might by place, roots, shared history). A world from before gets all of it on its next load, from the world as it stands that day (the way Phase 4's people came).
- **No Act 2 to 5 work.** What a later Act needs is a field or a hook, listed in section 10.
- **Rule D (the combat bar).** The cave is built by the Tower's own floor maker and fights with the Tower's own kits, so it is a Tower floor by construction. The watch gets two kinds of body and a captain with a told move. *The roads' fights, the siege and the horn calls stay queued; said plainly in section 10.*

## 5. The first numbers (all Fable's picks)

### 5.1 The Tower-Floor Power Spine (`src/data/spine.ts`, `src/sim/spine.ts`)

The owner: "You start WEAK (town guards wreck a fresh mortal). Clearing **Tower Floor 1** makes you the strongest fighter in your starting village, and **every Tower floor after that unlocks the next overworld NPC tier**."

**The problem in numbers.** One floor is one level: +6 health and 4% more damage. No tuning of health bars makes a level-1 life lose to a guard and a level-2 life beat his captain. The step has to be a step.

**The pick: rungs, and the weight of a realm.**

- **A rung is a floor of the Tower.** The party's rung is the number of floors this life has cleared (`Run.seals`, raised when a floor's guardian falls). 0 at the start, 22 at the top.
- **Every person stands on a rung**, from his might: `rungOf = round(might × 22 / 100)` (might is already "out of the Tower's 100"). Might is re-based by post **and the size of the place** (table below). A body's level is its rung + 1, so "Lv" and the realm's name over a head stay true.
- **Between people, a rung weighs** (`pressure(mine, his)`); never against beasts, never inside the Tower:

| He is above you by | Your blow on him | His blow on you | Your parry of his blow |
|---|---|---|---|
| 0 | ×1 | ×1 | as today |
| 1 | ×0.4 | ×1.75 | halves it; no stun, nothing sent back |
| 2 | ×0.15 | ×3 | halves it |
| 3 or more | ×0.05 | ×5 | halves it |

  Below you by 1, 2, 3: your blow ×1.25, ×1.5, ×1.5; his ×0.8, ×0.6, ×0.6. The same sum holds between any two people (a friend at your side, a guard and a bandit).
- **It is always told.** Over a drawn body: his level and realm, in red when he is above you. The first glance says "He stands a realm above you." A parley's hint may name it (the sum already weighs your level against his: it weighs rungs now).

**Who stands where** (rungs 0 to 3 are tuned in this pass; the rest are first guesses for later Acts):

| Rung | Floors cleared | Who |
|---|---|---|
| 0 | none | you on your first day; common folk; a militia of townsfolk; the beasts and footpads of the woods near a village; **the elite mini-boss of a settlement's or village's cave (N154)** |
| 1 | 1 | the watch of a settlement or village, and its captain (N154: they stay here, so a fresh life is still wrecked by the watch); a village hall's first disciple; your Rival at the start; the mini-boss of a town's cave |
| 2 | 2 | a town's watch; a sword for hire; a toll band of the roads; a village hall's master; the mini-boss of a cave by the roads, far from any village |
| 3 | 3 | a town's captain; a patrol's soldiers; caravan guards |
| 4, 5 | 4, 5 (the first land) | a city's watch, then its captain; a stronghold's men, then its chief |
| 6 to 8 | the second land | a capital's watch and captain; knights; a dojo's master; a host's soldiers; prodigies |
| 9 to 14 | the third and fourth | marshals, heirs, rulers |
| 15 to 20 | the fifth | a sect's master, an ascetic ("70 to 90" of the Tower's peak, as built) |

**A person is a peer, not fodder** (`src/data/martial.ts`). A body's health and blow come from what a first life is worth at that rung, read from the game's own sums (`src/sim/ceiling.ts` gains `heroAt(floor)`: damage a second and health), times a row:

| Body | Seconds of your fire to fell him, at his rung | Blows of his to fell you | His kit |
|---|---|---|---|
| militia (a townsman with nerve) | 3 | 8 | lunger |
| watch, spear | 8 | 4 | lunger with a guard stance |
| watch, bow (1 in 3) | 6 | 5 | shooter; keeps his distance |
| captain | 14 | 3.3 | duelist, and one told heavy blow that cannot be parried |
| master | 22 | 3 | duelist, two told moves |
| a village cave's elite mini-boss, rung 0 (N154) | 13 (about 8 with a friend) | 5 | his kind's own (piece 4) |
| a town's or a road's cave mini-boss, rung 1 to 2 | 25 | 4 | his kind's own |

  *Worked, a village (rung 1):* a first life at rung 1 does about 58 a second and has 106 health: a spear guard has about 460 health and hits for 27; the captain about 810 and 32. *The same guard against a fresh mortal (rung 0, 52 a second, 100 health):* 21 a second gets through, so 22 seconds to fell him, and his blow lands for 47: three of them.
- **The watch, counted** (`PEOPLE.watch`): settlement 2, village 3, town 5, city 8, capital 12, **besides** the captain; residents rise to match (6, 7, 11, 16, capital 22).
- **Might by place** (`POSTS[k].mightBy`): captain 3 to 5 in a settlement or village, 12 to 15 in a town, 20 to 24 in a city, 28 to 36 in a capital. A village's head 0 to 3. A village hall: first disciple 4 to 5, master 8 to 10. Dojos, sects, caves, orders and crowns as built.

### 5.2 Witnesses and the alarm (`ALARM`, `src/data/rooms.ts`)

- Sight stays 520 pixels, by distance.
- **Who fights** (`willFight`): the watch and the fighting posts; anyone of rung 1 or more; the kin of whoever was struck, always; and up to 4 townsfolk with nerve (strength 12 or more, or a spark: bold, vengeful, a born fighter) as militia.
- **The alarm.** A blow or a killing that was seen raises the place's alarm 2 seconds later (someone shouts), for 90 seconds: **every guard of the place comes** to where it was. Into a room they come through its door, 4 to 8 seconds after. A second crime during an alarm rouses again everyone who sees it (today a roused body never re-reacts).
- **A price of 200 gems or more is challenged on sight** by the watch of that law (today only after steel is drawn).

### 5.3 Broken (`BROKEN`, `src/data/defeat.ts`)

- **You lie where you fell for 6 hours** (`passTime(0.25)`), on a dark screen that tells what is done with you as the hours pass. Then what the victor chose happens, by the table as built (robbed, the cell, worked, the mark, rescued, left for dead).
- **Then Broken for 2 days:** your blows 40% lighter, 30% less health, 15% slower. The HUD says how long is left. A night in a bed halves what is left; a healer mends it for 40 gems a day left.
- **Left for dead** no longer ends an ordinary life: you come to where you fell, purse gone, Broken. (Hardcore: the end, as now.)
- *Fable's pick, question 4:* a fall to **beasts on the land** is the same (you come to at the edge of the woods, or at the cave's mouth). **A fall inside the Tower stays as it is** (the day and the bed, N141).

### 5.4 What cannot be parried (`src/data/enemies.ts`)

- **One rule a player can learn: a wall or a ring with a gap in it cannot be parried or cut. A shot aimed at you, and a spiral, can.**
- **One cue:** a crimson core with a gold rim and a dark outline, two pixels larger (`0xff2a3c`, `0xffd24a`), and the same colours on its warning. It replaces today's purple glow, so the game has one sign for "move".
- So: the soulfire wall; the STORM-CROWNED ring; the ringers' rings; the warlord's spin; the snare rings; the spore ring. Left parryable: the warlord's spray, duelist and sorcerer spirals, the prism, the hook.
- **Every guardian and ruler of all five lands has at least one** (a test counts them, by land). A dash still passes through (it is movement; it is ready every 0.8 seconds).

### 5.5 The Spiritual Root (`ROOTS`, `src/data/people.ts`)

| Grade | How many | The highest rung it can ever reach |
|---|---|---|
| Mortal | 62 in 100 | 2 |
| Common | 30 | 6 |
| Fine | 6.8 | 12 |
| Rare | 1.2 | 18 |
| Hero (Heavenly) | **placed: 2 or 3 living in each kingdom** | none |

- Rolled from the person's own seed; never lower than his might already needs. A resident's is worked out from his seed, never stored.
- **It gives nothing at level 1** (a test: a fresh life's every number is the same with the field removed). It is a ceiling.
- **Untested** for everyone at the start: nobody in a village can test one. In Act 1 it is read in the World Inspector and `npm run people:report`, and by one line of talk ("Never been tested. Nobody out here has.").
- **Fable's pick, question 3: the party's root is Hero-grade, hidden**, and counts as one of its kingdom's two or three (a free home counts with the nearest kingdom).

### 5.6 Friends, shares, requests, caves, the moot

| Constant | First number |
|---|---|
| Friends at the start | 2 or 3, aged within 6 years of you; 1 Rival |
| A share asked (`splitAsk`) | by what he is (fighter 30%, archer 25%, packhand 10%), +5% for each rung he stands above you, + greed/8, − affection/10, − the place's favour of you/20; between 5% and 50%; offers move in steps of 5 |
| Requests on a board | settlement 2, village 3, town 4, city 6; a new one every 5 days; one stands 20 days |
| A request's pay | 20 to 60 gems near a village, from the place's market purse (real gems; none are made), and 4 to 10 favour |
| Favour of a place | −100 to 100, kept by place; fades 1 a season toward 0 |
| Caves | 1 or 2 within 2 to 5 chunks of every settlement, off the road; one between each pair of neighbours |
| A cave | 3 to 5 rooms and a mini-boss room; level 1 to 3 near a village; refills after 60 days with someone new. **Its mini-boss's rung (N154): 0 by a settlement or village, 1 by a town or city, 2 by the roads far from any village** |
| A cave's best find | Blue; never above what the Tower's first floor drops |
| A moot | called at favour 60, or by an ambitious rival after two seasons; 12 days from call to count |

## 6. The pieces, in the order they would be built

About **105 hours of work** in all (an estimate; earlier plans ran close to theirs). Each piece is pushed to the alpha with its checks before the next begins.

### Piece 1. Controls, camera, HUD and the feel of a fight (about 24 hours, in two pushes)

**1A. Hands and eyes (about 9 hours).**

- **Sheathed in a settlement.** `Player.sheathed` (never saved): set when the party steps onto a settlement's ground, into a room or into its house, unless a fight is on; cleared when it steps off, when anyone draws on it, or by **H** (`{ type: 'steel' }`). Sheathed: `fire`, the kick and every skill do nothing; **a left click on a person or a thing in reach is E on that one** (`interactAt(w, p, x, y)` in a new `src/sim/reach.ts`, so a click may choose a person even when a thing is nearer). The weapon panel reads "SHEATHED [H]"; the pointer changes over what a click would use. Drawing steel in a street is seen and is no crime (Act 3's trespass rules may make it one).
- **Left Alt:** as built; add a `blur` listener that clears every held key and button, and a line of the browser check's part `parley` that sends a real Left Alt and reads `defaultPrevented` and where the focus is.
- **The room camera** (`src/game/camera.ts`): follows you indoors as it does outdoors, held inside the room's edge **plus** a margin the size of the HUD (`HUD_SAFE`: top 96, bottom 176, sides 24), so any tile of a room can be brought clear of every bar. With the talk panel open, it lifts so both speakers stand above it.
- **The right-hand column** (`src/game/hud.ts`): the lines and the minimap become one stack (each line fitted or wrapped to two rows; the minimap begins 8 pixels under the last). The text check learns the minimap's box, so a line over it fails the browser check.
- **Name-tags** (new `src/game/tags.ts`, taken out of `GameScene.syncEnemies`): nearest first, each pushed up a row when it would cover another, three rows at most, six tags at most; the one E or a click would reach is always shown, and lit.
- **Either hand:** `spareToHand(p, i, hand)`; the SPARES tab's rows read TO MAIN [1] and TO SECOND [2].
- **Actions while paused** (new `src/sim/menuacts.ts`, `runPaused(w, playerId, actions)`): the short list of actions a paused screen may send (equip, to the pack, drop, follow, wait, a steward's word, dismiss) runs through `doAction` at once. HOUSEHOLD and the gear buttons send actions; the dev cheats stay direct calls, and are listed as such in the review log.
- **`TOWER.partyMost`:** `followMost` and the roster's words read it; `towerAdmits` is used by the gate or removed.
- **The small things:** `endSpar` clears `state` and `stateT`. The first glance says what you are to him today (a student of his school; the one who beat him on the mats) and keeps "does not know you" for before the first word. The three painted figures leave the home. A porter's offer says "PACKHAND: carries and works; he does not fight", and every hire row names fighter or non-fighter. A landmark has E: its name, what it is and what it gives today, from the wiki's own page. **At a sacred peak (the Hermit Crag) E also offers to sit and meditate (N154): your strain is cleared and what is left of being Broken is cut in half, once a day** (`src/sim/peak.ts`). In a test-room scene with people, WORLD INSPECTOR, PEOPLE and HOUSEHOLD are shown (sending a host stays off).
- **Wants that fit** (`src/sim/acts.ts`, `CONTRA` in `src/data/people.ts`): a want is drawn weighted by the slider it leans on (rich: greed; to command: boldness; to be safe: the lack of it; to keep faith: honor), and the opposites cannot meet (rich with greed under −20; safe with reckless or the bold spark; command with timid; faith with faithless; soft-hearted with bloodthirsty; the bold spark with a timid slider). A world from before is mended once on load, the want giving way to the slider.

**1B. The spine, the watch, Broken, the walls (about 15 hours).**

> **BUILT, 2026-12-28 (on the alpha). Playtest Stop #1 is now.** What differs from the lines below, each a Fable's pick in `docs/DECISIONS.md`: a spearman of the watch rushes one who keeps out of his reach, and his spear takes 4 in 10 off a blow, not half; an archer of the watch leads his shot; the watch comes to an alarm at a run; the duelist guardian's spiral cannot be parried; the duels of section 7 are fought in a bare yard, five worlds of four; the cave elite's numbers are written (`CAVE_ELITE`) and built in piece 4. What was measured: `docs/feel/duels.md`.

- `src/data/spine.ts`, `src/sim/spine.ts` (`rungOf`, `partyRung`, `pressure`), `src/data/martial.ts`, `heroAt` in `src/sim/ceiling.ts`; `seenAt` (`presence.ts`) builds a body from the peer table; two new rows of `ENEMIES` (`watch_spear`, `watch_bow`) and a captain's told blow.
- The watch's count and the residents' (`data/people.ts`); might by place; the alarm (`src/sim/alarm.ts`: `w.alarm`, never saved); `willFight`; the breakout's guards are the place's own watch, so a killing among them is a killing; the price challenged on sight.
- The trial under the spine (`TRIAL.need`): a rung below him you need 5 touches and he 2; level with him, 3 and 3, and he turns aside shots from the front while he is not winding up.
- Broken: `Run.broken?: { until: number }` (cleaned on load), `src/sim/broken.ts`, the six-hour screen (a web-page screen), the HUD line; `takenBy` and the beasts' fall go through it.
- The walls: the flag set on the patterns of 5.4, the new cue in `GameScene.drawHazards` and the shot painter, the wiki's and the guide's line.
- `npm run feel:report` → `docs/feel/duels.md`: every rung 0 to 5 against every body of 5.1.

### Piece 2. A grounded start, the root, friends and a rival, and the village next door (about 18 hours)

- **The root:** `Person.root?: 0|1|2|3|4`; `Run.root?: { g: number; known?: 1 }`; `rootOf(seed)` for a resident; the yearly count that keeps a kingdom's Hero roots at 2 or 3 (a newcomer is born with one when a kingdom is short; nobody ever loses one). `src/sim/roots.ts`.
- **Youths.** Every settlement's residents hold at least 3 aged 15 to 22 (`PEOPLE.youths`), so any village can give a cohort.
- **Who you are** (`src/sim/act1.ts`, `Cast.act1?: { at: number; friends: number[]; rival: number; day: number; said?: 1 }`). `castAct1(o, c, s, day, rng)` takes **any** settlement:
  - *Friends:* the two or three of the place nearest your age who are not its watch, best first by a sum (age, no grudge, a different trade from the last one picked). Each becomes a named person by the owner's own rule (a bond of 60: `raise`), with a friend's tie, a trade that says what he is at your side (fighter, archer, packhand) and the share he asks.
  - *The Rival:* the age-peer with the highest sum of boldness, a want to be looked up to or to command, and a parent in a post; a rival's tie both ways; rung 1; a Fine root. He takes requests from the same board, climbs a rung when you do while he stands within one of you, and stands at the moot.
- **The first page** (web-page screen, `src/game/menus/spawnMenu.ts`, in place of BEFORE THE ROAD for a new world): your village (its name, size, whose law, who speaks for it, what it is short of, the last great thing its chronicle holds), your house, your friends and your rival (a line each, with where they are today by `whereOf`), the village next door and the one thing everybody knows of it, and the first two things to do. PEOPLE holds them from the first minute. **The Fate Prelude is dealt to no new world; a world that has its cards keeps their ties** (question 11).
- **Shared history** (`src/sim/shared.ts`, `Cast.shared?: Shared[]`), made by `makeShared` after the cast, for **every pair of neighbours**:

  ```ts
  interface Shared {
    a: number; b: number;            // the two settlements, a < b
    k: 'ousted' | 'feud' | 'kin' | 'debt' | 'match' | 'refuge';
    who: number[];                   // the one to three people it is about
    day: number;                     // when it happened
    fact?: number;                   // the chronicle's fact it grew from, when there is one
    n?: number;                      // gems owed, years gone
    open?: 1;                        // not settled yet
    known?: number;                  // which of its three pieces the party has learned (bits)
  }
  ```
  - **The kind is chosen by what the world holds between the two**, never by a script: the chronicle has one taking, sacking or raiding the other → *feud* or *refuge* (people of the one living in the other since that year); trade flowed between them last season → *debt* between two named people; otherwise *kin* (a child of one married or apprenticed into the other), *match* (a wedding refused), or *ousted*.
  - **Ousted** is the owner's example, made of real links: a former head of A lives in B with no post, at B's inn every evening (the drunkard's rule of `whereOf`); A's head is his sibling (they share a parent's gravestone) and is wed to his former spouse. `Person.was?: { k: string; s: number; until: number; why: string }` holds a former post; the people's annals get the losing, the parting and the wedding with their days.
  - **And it keeps happening:** from now on a head turned out when his place is taken **moves to a neighbour** and a `Shared` of kind *ousted* is written; a wedding across two neighbours writes a *match*.
  - **Three pieces, held by different people:** who he is (he himself, if he trusts you; the innkeeper of B); what happened (anyone of A); what is still open (the other one it is about). A piece learned is a mark of Perception. A story that is open raises requests in piece 4.
- The World Inspector's place card shows its neighbours and what is shared; `people:report` prints every pair's story.

### Piece 3. Lego dialogue, version 1 (about 20 hours)

- **One pipe** (`src/sim/legoTalk.ts`; rows in `src/data/talk.ts`):

  ```ts
  type Ref =
    | { k: 'you' } | { k: 'person'; id: string }      // 'p12', 'f3:4', 'h7': the keys the game already uses
    | { k: 'place'; id: number } | { k: 'fact'; i: number }
    | { k: 'shared'; i: number } | { k: 'request'; id: number };
  interface Block { verb: VerbId; about?: AspectId; obj?: Ref; obj2?: Ref }
  type Part = string | { ref: Ref; text: string };     // an answer keeps what it names
  interface Reply {
    ok: boolean;
    parts: Part[];                                     // what is said
    why?: Term[];                                      // if not: the heaviest terms the sum weighed
    follow: Block[];                                   // what can be asked next of what was named
    effects: Effect[];                                 // each one of the six changes of acts.ts
  }
  function speak(w: World, from: Ref, to: Ref, block: Block): Reply;
  ```
- **`speak` takes two ends.** The player is `{ k: 'you' }`; a person may be either end. Nothing in it reads `Player.menu`. `say` stays the one door a screen uses and calls it.
- **The verbs of version 1** (a row each: its slots, how touchy it is, who may say it, what answers it):
  - **Ask About:** `[who they are] [what they are like] [where they are] [what they do] [their relationship with] [what is said of] [the way to]` + a person, a place, the news, the Tower, a shared story, a request.
  - **Tell About:** `[who I am] [that time I ...] [what I heard]` + a deed of yours the world holds, a fact from elsewhere he has not heard (it is carried: `hear`), a piece of a shared story, a tie you share with him ("I am a friend of ..."), **or a claim that is not true** (the lie, with the catching rule as built).
  - **Give:** gems, or a thing from your pack.
  - **Invite:** to come along for a share (piece 4); to stand at a moot (piece 5).
  - **Request:** their service; work; their voice at a moot; that they teach (a master's honest line as built).
  - **Challenge:** to a spar; to a duel; for the headship.
  - **Threaten** and **Praise**, as built, as blocks.
  - **Report** (`[a crime] [by] [a person]`) is a row with its slots and no button: Act 3 switches it on.
- **Every name is a door.** Each `Part` with a `Ref` is a link; a click or its number opens the blocks that fit it (a person: "Where are they?", "What are they like?", "What do they do?", "What are they to you?"; a place: "Where is it?", "Who speaks for it?", "What is said of it?"). A thread can go as deep as you follow it, with a way back.
- **He only knows what he could know:** his kin and ties, the people of his own place, the movers his place has heard of. Otherwise he says so, and names someone who would know.
- **"Why do you want to know?" is gone.** Short of the sum, the answer says what stands between you ("He does not speak of his family to someone he met today") and the follow-ups are things you can do about it: tell him who you are, name a friend you share, buy him a drink at an inn, or ask the one he points to. Small talk as a button is gone: a person warms to what you **tell** him and bring him.
- **The narrator** speaks when a mood changes, not on every line.
- **The other way round, proved:** your Rival's challenge, a friend's invitation to a request and a neighbour's news reach you as blocks through the same `speak`.
- **The panel** (`talkBox.ts`, rewritten): what was said, with its links; three columns of blocks (verb, about, whom), by number keys or the mouse.
- **The speed guardrail (the owner, N154): "building any custom Lego block stays ≤2 clicks (no nested menu soup), alongside the 3 ready-made likely blocks on open."** So: the three likeliest blocks for this person stand ready-made when the panel opens (one press each); any other block is a verb and then one more choice, the "about" and the "whom" being offered together as one list of whole endings ("their relationship with Wen Hua"). A link in an answer is one click and opens its follow-ups already built. A test walks every block the panel can build and counts the presses.
- `people:report` writes fifty conversations in the new form for the owner and the reviewer to read **before piece 4**.

### Piece 4. The board, companions for a share, the woods and the caves (about 25 hours)

- **Requests** (`src/sim/guild.ts`, `GUILD` in `src/data/guild.ts`, `Overworld.requests?: Request[]`):

  ```ts
  interface Request {
    id: number; at: number;                  // the settlement whose board holds it
    by: Ref;                                 // who asks: a person, or the place itself
    k: 'cull' | 'clear' | 'fetch' | 'bounty' | 'tie';
    where?: number; cave?: number;           // a wild place, a cave
    what?: string; n?: number; whom?: Ref;
    pay: { gems: number; favour: number };
    posted: number; until: number;
    why: Why;                                // what in the world raised it
    src?: { kpi?: number };                  // Act 4: the order from above that raised it
    taken?: { by: Ref; day: number }; done?: number; failed?: number;
  }
  ```
  - **Raised by the state of the place, with its reason on the card:** a good the market is short of (*fetch*); a pack the land remembers near its fields (*cull*); a cave within reach (*clear*); a camp on one of its roads (*bounty*); an open shared story (*tie*: carry word, collect the debt, bring them to one table).
  - **Paid** from the place's market purse, or the asker's own; nothing is made. Done, it gives favour there and a little fame; taken and left to lapse, it costs favour.
  - **Your Rival takes them too**, off the screen, by his rung against the work; the board shows who has what.
- **The board and the Guild.** Every settlement gets a **request board** on its square (a new thing E can use, beside the market board). A town or city also gets the **Guild Hall** (the room that already waits in `ROOMS`), with a clerk, the board, and the people looking for work at its tables; in a village they sit at the inn. *Hook for Act 2: `Guild.hold` (the mail kept for you) is a named, empty list.*
- **The favour of a place** (`src/sim/standing.ts`, `Overworld.standing?: Record<number, { f: number; n: number; day: number }>`): favour and notoriety, by place. Read by talk's sum, by a share asked, by the moot. Fame and threat stay the world-wide word they are.
- **Companions for a share** (`src/sim/hire.ts`, the one door): a new way to keep a hand, `Hand.split` (a percent) in place of a wage. `[Invite] [to come along]`: he names his share and the heaviest reasons for it; you may offer; he says yes, or why not. **The tally:** when you part, or come back inside a wall, the gems and request pay taken since he joined, and the gear kept (counted at what the board would pay), are shared out; short-change him and he leaves, and the place's people looking for work hear of it. A packhand carries (6 more pack places, 2 more spares) and never fights; his label says so.
- **The woods** (`src/sim/wildland.ts`): forest ground in chunks 8 tiles or more from a road, with its own packs (wolves, boars, goblin scouts) by the level of the wild as built. The roads stay as quiet as they are.
- **Caves** (`src/sim/caves.ts`, `src/data/caves.ts`, `Overworld.caves?: Record<number, { cleared?: number; by?: Ref; kind: string }>`):
  - Where they are is worked out from the world's seed and the settlement (never stored); a mouth stands in the woods with a path of trampled ground to it.
  - **A new kind of place you stand in**, `{ kind: 'cave', id }`, built only by `src/sim/nodes.ts` (`buildCave`) with the Tower's `buildFloor` and a row of `CAVE_KINDS` shaped like a land (`ThemeDef`), so `populateFloor` and the kits work in it.
  - Three kinds to begin with: a **goblin warren** (slingers and wargs; a Goblin Chief), a **bandit den** (people, so words work in the fight; a Bandit Captain, with a real chest of real gems), a **beast lair** (an Ogre with a told slam that cannot be parried). **The mini-boss stands on the rung of where the cave is (N154): 0 by a settlement or village, an elite who is tense and falls to about 13 seconds of a fresh life's fire (about 8 with a friend); 1 by a town; 2 by the far roads.**
  - Cleared: the chronicle and the nearest places hear it (fame 3, favour 8), the request is done, and after 60 days someone new moves in.
  - Fall in one and you are Broken at its mouth; the den robs you into its chest, to be won back.
  - A game saved in a cave wakes at its mouth (as a room does).

### Piece 5. The succession, and the gate (about 18 hours, with the audit)

- **A moot is the world's, in any village** (`src/sim/succession.ts`, `Overworld.moots?: Record<number, Moot>`):

  ```ts
  interface Moot {
    s: number; since: number; ends: number;
    why: Why;                                 // died, laid the post down, challenged
    claims: { who: Ref; backs?: Ref[]; sum?: number }[];
    out?: { who: Ref; how: 'unopposed' | 'voices' | 'duel' };
  }
  ```
- **What calls one** (all three hold everywhere): the head dies; a head past 68 lays the post down (a new rule of a season's lives); or a claimant with favour 60 there calls it. An ambitious person of the place does so of his own accord two seasons on, once in five years a place.
- **Where the party is not, it is settled the same season** by the same sum, and the annals hold it (so the villages next door keep making history). **Where the party lives, or has favour 30, it stands open 12 days.**
- **The sum of a claimant** (each term shown): the blood of the last head; the place's favour; each **voice** (a named person of the place speaks for whoever he likes and trusts most, kin and ties counted, fear counted for the timid); the strongest arm (the higher rung); what was given to the place's stores.
- **What you can do in the twelve days:** ask each voice for it (each says what would win it: a request done, a gift, a story settled, the truth about your rival); do the board's work; challenge your Rival to a duel (the loser withdraws; killing him is a killing, seen); ask a friend to stand, and your favour stands behind him; or nothing.
- **What comes of it:**
  - **You are chief.** `Settlement.chief?: true`; the head's post is not filled by another. You have what a steward of a founded place has (what it builds next, a share of its spare, its answer to a kingdom's claim) and you may post requests to its board. A steward you hire answers for you when you are gone.
  - **Your friend is chief.** He holds the post; you are his patron; the Hall's desk and the inn are open-handed to you.
  - **Your rival is chief.** He holds the post and the rivalry: the board's pay to you is cut, favour is harder won, and he says so to your face.
  - **Every one of them points down the road without pushing:** the kingdom that holds the village expects its new chief's oath at its capital within a season (yours to swear; your friend's to carry; your rival's to contest before the lord). A free village is noticed by the nearest capital instead.
- **The gate.** The whole browser check; the end-of-phase self-audit by a fresh reviewer, with a fifth line added: **every item of N153's section 2A, replayed by hand in the browser**; the guide's news with a 45-minute path through Act 1; then **the owner plays it**. Act 2 is not planned until the owner says Act 1 is fun.

## 7. The lines it must hold (each a test, or a measured part of the browser check)

**The duelist** (`tests/duel.ts`): a scripted fighter of fixed skill, two of them. *Average:* keeps its distance, circles, fires, never parries, dashes once when a told blow is shown. *Plain:* stands and fires. Dice from the test's own seed.

| # | The line | Where |
|---|---|---|
| 1 | A fresh life, average duelist, **loses** to one village spear guard in 20 of 20 seeds, inside 30 seconds | `tests/feel.test.ts` |
| 2 | The same life with the first floor cleared (level 2, the dart it would hold) **beats** that guard in 20 of 20, and the village captain in at least 17 of 20, with health left | the same |
| 3 | At rung 1 it loses to a town's captain (rung 3); at rung 3 it wins. The same step holds for rungs 0 to 5 against each row of 5.1 | the same; printed by `feel:report` |
| 4 | A blow struck in sight of others: within 3 seconds every fighter who saw it has drawn; within 12 every guard of the place has come; in a room, through its door | `tests/alarm.test.ts` |
| 5 | Two guards killed in a Hall with a master in the room: he has drawn before the second falls. A killing during a breakout puts a price on your head | the same |
| 6 | Every settlement of 20 worlds has its watch's count; no place of people has fewer than two who would fight | `tests/people.test.ts` |
| 7 | A fall to people or beasts on the land: six hours pass, `Run.broken` is set and ends two days on; a bed halves it; no captivity longer than 6 days, nobody taken twice in a day (the 200-world line as built) | `tests/defeat.test.ts` |
| 8 | A shot marked unblockable passes a parry and a blade's cut, and hurts. **Every guardian and ruler of every land has a pattern that sets it.** A wall with a gap is never parryable | `tests/tower-content.test.ts` |
| 9 | Sheathed: a click strikes nobody in 1,000 clicks across a town; a click on a person opens talk; H draws; a hostile within sight draws for you | `tests/reach.test.ts`, the browser check's part `rooms` |
| 10 | A real Left Alt: default prevented on down and up, the focus still the game's; after a blur no key is held | the browser check's part `parley` |
| 11 | In every room of `ROOMS`, standing in each corner, you and the nearest fitting are outside every HUD box. No right-hand line touches the minimap, at 1280 by 720 and 960 by 540. Twenty-four bodies on a square: no two name-tags overlap | the browser check's parts `rooms`, `walk`; `tags` |
| 12 | A spare goes to either hand; every paused button's change arrives as an action | `tests/core.test.ts`, `tests/hire.test.ts` |
| 13 | **No person of 20 worlds over 100 years holds a want and a slider or tag that `CONTRA` forbids;** a save from before is mended on load | `tests/people.test.ts` |
| 14 | A spar ended in a wind-up leaves the body at rest; the glance after a trial does not say "does not know you" | `tests/schools.test.ts` |
| 15 | **Roots:** each kingdom of 20 worlds begins with 2 or 3 Hero roots (the party's counted); over 100 years never more than 5, never none for more than 20 years; the shares of the other grades within 2 points of 5.5; a fresh life is number for number the same with the field removed | `tests/roots.test.ts` |
| 16 | **`castAct1` on every settlement of tier 1 and 2 in 20 worlds:** two or three friends and a rival, all different, all living there, each friend with a share between 5 and 50 | `tests/act1.test.ts` |
| 17 | **Every pair of neighbours in 20 worlds has a shared story;** each names people who live, links that agree at both ends, and a day the annals hold; every kind turns up; each of its pieces can be reached by blocks from a first meeting | `tests/shared.test.ts` |
| 18 | **Every `Part` that names a person or a place carries its `Ref`; every such `Ref` has at least three follow-ups that answer or honestly decline and point elsewhere.** No string of the old filler ("why do you want to know", "plainly why you ask") is left in `src` | `tests/legotalk.test.ts` |
| 19 | `speak` between two people changes nothing of the player's and returns a `Reply` | the same |
| 20 | Every settlement of 20 worlds holds its count of requests within 10 days, each with a reason the world holds; gems are conserved across 500 requests done; no request can be done twice | `tests/guild.test.ts` |
| 21 | A share: the tally pays him his percent to the gem; parting never skips it; an offer under his ask by more than the slack is refused with its heaviest term | `tests/hire.test.ts` |
| 22 | **Every settlement of 20 worlds has a cave in reach whose mouth can be walked to from its gate** (checked on the laid land for 3 worlds, by the chunks' rule for all); a cave is the same from its seed; cleared, it writes its fact and refills in 60 days; nothing in it is better than Blue | `tests/caves.test.ts` |
| 23 | **A village cave's mini-boss is rung 0 (N154):** a fresh life's fire fells him in 12 to 15 seconds alone and about 8 with a friend (on paper, printed by `feel:report`); an average duelist clears the first cave of a village at rung 0 alone in at least 12 of 20, and with one friend in at least 16. A town's cave mini-boss is rung 1, a far road's rung 2 | `tests/feel.test.ts` |
| 24 | **A moot forced in every village of 20 worlds ends within its days with one chief;** each of the three endings is reached by a scripted party; a village the party never saw fills its head the same season | `tests/succession.test.ts` |
| 25 | The world is unchanged where it must be: the 1,000-year and 10,000-year lines, the health lines, a world's size (under 400 KB; this pass adds under 20 KB), a save's read time | `tests/longevity.test.ts`, `npm run world:soak` |
| 26 | `src/game/GameScene.ts` no longer than 1,450 lines and `src/sim/interact.ts` no longer than 950; nothing in `src/sim` imports the screen, the clock of the machine, or `Math.random` | `tests/hygiene.test.ts` |
| 27 | The automated player still reaches the Tower Gate from a new life, on every commit | `tests/bot.test.ts` |
| 28 | Every new or changed screen's pictures looked at by the Sonnet picture check, at their fullest: the first page, the block panel with a long thread, a board of six requests, the tally, the Broken screen, the moot, a crowd's name-tags, each land's crimson wall against its own floor | `scripts/shots/` |

## 8. What the code will look like

- **New rules files:** `src/sim/spine.ts`, `alarm.ts`, `broken.ts`, `reach.ts`, `menuacts.ts`, `roots.ts`, `neighbours.ts`, `act1.ts`, `shared.ts`, `legoTalk.ts`, `standing.ts`, `guild.ts`, `caves.ts`, `succession.ts`. **New tables:** `src/data/spine.ts`, `martial.ts`, `talk.ts`, `guild.ts`, `caves.ts`. **New screen files:** `src/game/tags.ts`, `src/game/menus/spawnMenu.ts`, `boardMenu.ts`, `tallyBox.ts`, `brokenBox.ts`, `mootMenu.ts`.
- **`GameScene.ts` and `interact.ts` do not grow.** Name-tags and the key table move out of the scene first. Each new action is a row of a table (`ACTIONS[type]`, in the file of the system it belongs to) that `doAction` looks in before its own long list.
- **`src/sim/dialogue.ts`** becomes the library of answers (each returning `Part[]`); `legoTalk.ts` is the pipe; `src/data/lines.ts` keeps the words.
- **Saved, all optional, each with its `cleanX` in `cleanWorlds`:** with the world, `Cast.act1`, `Cast.shared`, `Person.root`, `Person.was`, `Hand.split` and `Hand.due`, `Overworld.requests`, `Overworld.standing`, `Overworld.caves`, `Overworld.moots`, `Settlement.chief`; with the life, `Run.seals`, `Run.root`, `Run.broken`. Pruned from day one behind named constants (requests done: the newest 40; stories: one or two a pair).
- **Never saved:** being sheathed, the alarm, a cave's floor, a conversation.
- **The inspector (dev only)** gains THE SPINE (everyone's rung in a place, and the party's), a place's neighbours and stories, its board, its favour, a moot's sums.
- **Written with each piece:** `docs/HOW_IT_WORKS.md`, the testers' guide and `npm run check:guide`, the wiki's pages, `docs/DECISIONS.md`, `docs/REVIEW_LOG.md`.

## 9. How it would be run

- **The checks of each push** (the owner, N123): the tests, the build, the browser check's parts for what changed, their pictures looked at; the whole browser check at the end.
- **Fable's pick, question 8: three short stops for the owner's hands, not one.**
  1. **After piece 1** (15 minutes): draw and sheathe in a town; fight a guard fresh and after a floor; be Broken; meet a crimson wall. *The numbers of section 5 need a human hand before four more pieces stand on them.*
  2. **After piece 3** (15 minutes, and a read of `docs/people/conversations.md`): talk to five people.
  3. **After piece 5:** the gate. Act 1, start to finish.
- Pieces 2 and 4 are pushed and the next begins.

## 10. What is not in this pass

- **Acts 2 to 5, all of them** (`docs/ROADMAP.md`, "The 5-Act Sandbox Spine"): mail and couriers, the carry progression, day and night, every building enterable, town growth; the Demon Clock, the Other Hero, the prison, corpses and justice; autonomous brains, KPIs, slavery and laws, tactical sieges, cultists, portraits, the workbench and flight; ascension.
- **Phase 5's Utility AI.** People still do not scheme. The Rival is one person following four plain rules (he takes requests, keeps pace, challenges, stands at the moot), not a brain.
- **The fight pass** (roles for every party of the roads, three horn calls) and **the siege**, which the owner found "awful": queued, and Act 4's by N153. *The roads' bands and patrols get a rung, so the spine holds on the road; their fights are otherwise as they are.*
- **The Technique Table** (N149).
- **The portrait builder and the paper-doll inventory (N154).** The Layered Stateful Anime Portrait Builder is built on its own branch (`portrait-builder`) inside `src/game/portraits/*`, which this pass never creates or touches; its merge is a small step after piece 1 or piece 3. The drag-and-drop inventory is Act 2's piece 1.
- **Hooks left for later, and nothing more:** `Request.src.kpi` (Act 4); `Guild.hold` (Act 2's mail); the `Report` row (Act 3); the root's `known` (whoever tests it, Acts 2 and 3); `Settlement.chief` and the oath owed at the capital (Act 2).

## 11. Questions for the owner: ALL SIXTEEN PICKS APPROVED (N154, 2026-12-28), with the revisions marked

**The owner: "Approve all 16 of your Section 11 picks WITH these 4 exact revisions". Nothing below is to be asked again.** Question 12 was answered otherwise than the pick (the meditation); the cave's mini-boss and the Lego guardrail are revisions to sections 5 and 6.

1. **"Tower Floor 1": one floor, or one land?** The Tower has 22 floors in 5 lands. **Fable's pick: one floor**, as written (N153 says "Lands" where it means lands: "Tower Lands 1–5"). Then the first land alone is five rungs. *It matters again in Act 3 ("train in Tower Floors 1–2 for a 1-year deadline"): two floors are a quarter of an hour's play. Asked again when Act 3 is planned.*
2. **The weight of a realm (5.1) as the way the spine is made true.** A level is too small a step for "loses to the guard, then beats the captain"; a rung's weight makes it a rule a player can see. **Pick: yes.** The other way is health bars alone, which a good player will always get round.
3. **Is the party's root always Hero-grade?** Act 3 needs it ("the King summons *specifically* you"). **Pick: yes, hidden, in every first life;** what an heir's life gets is asked with generations.
4. **Broken: to people and to beasts on the land; the Tower as it is.** **Pick: yes.** (N141 gave the Tower and beasts "the day and the bed"; N153 says "Losing all HP". The Tower's half-hour of fun is left alone unless you say otherwise.)
5. **The home's school against "the strongest fighter in your starting village".** Phase 4 seats a hall in the home with a master of might 30 to 50. **Pick: a village hall is a humble school:** its first disciple at rung 1 (beaten after the first floor: the proof on the mats), its master at rung 2, the first "next tier" you can see. So after one floor you are the strongest but for one old man.
6. **One sign for "cannot be parried": crimson with a gold rim, in place of today's purple**, and a dash still passes through. **Pick: yes.**
7. **Sheathing: H; the kick and skills are off too; sheathed again each time you come inside a wall.** **Pick: yes.**
8. **Three stops for your hands** (after pieces 1, 3 and 5), or straight through to one? **Pick: three.**
9. **A share is settled in gems at the tally,** gear kept counted at what the board would pay, rather than a friend choosing things from the loot. **Pick: gems.**
10. **A request is paid from the place's market purse** (real gems that trade brought there), so a poor village pays little. **Pick: yes.**
11. **The Fate Prelude is dealt to no new world;** a world that has its cards keeps their ties. **Pick: yes.**
12. **What should a sacred peak (the Hermit Crag) do?** Nothing reads it today. ~~Pick for now: E tells what it is, honestly.~~ **ANSWERED (N154): the meditation.** E describes it and lets you sit: strain cleared, what is left of Broken cut in half (once a day: Fable's pick).
13. **The Guild Hall as a room in towns and cities; in a village the board on the square and the hopefuls at the inn.** **Pick: yes.**
14. **If your Rival dies**, nobody is named in his place in Act 1; the moot runs with whoever else would claim. **Pick: yes.**
15. **As chief you get what a founder's steward has, and a board to post to; no taxes, laws or orders to the watch yet.** **Pick: yes** (Act 4).
16. **Broken is counted in the world's days** (2 days are three minutes at today's 90 seconds a day). When Act 2 makes a day half an hour long, these numbers are set again. **Pick: days.**

**Not for now, owed before their Act is planned (never settled unasked):** "Tactical RTS-Style Sieges" (N153, Act 4) against "we are **NOT** building an RTS" (N148); a day of 30 to 45 minutes (N153, Act 2) against "1 to 2 minutes" (N114); where the rest of the queue after the Heart Check sits among the Acts.

## 12. Holes I see, each with what I would do about it

1. **A weighted rung can feel like a wall, not a fight.** A mortal's 21 a second against 460 health reads as "immune". *So:* it is always told before the blow (red level, the glance's line), and the report's table is the owner's to tune at the first stop.
2. **A very good player may still kite one guard at rung 0.** *So:* the watch never comes alone (the alarm), a third of it shoots, and a parry of a blow from above only halves it. The line tested is the average duelist; the owner's hands judge the rest.
3. **A friend at rung 0 dies beside you in a cave.** *So:* a companion who falls is carried out and hurt for days (as a hired fighter is today), never killed by beasts in Act 1.
4. **Shares can be gamed** (stash the loot, tally nothing). *So:* the tally counts what was picked up since he joined, wherever it is now.
5. **Requests could print money** as packs and caves refill. *So:* pay comes from a purse that trade fills; the test conserves gems over 500 requests.
6. **A village of seven residents is a thin cast.** *So:* the youths; and the first page names the neighbours' people too, so the two villages read as one small world.
7. **Stories made at the end of history have no annals behind them.** *So:* `makeShared` writes the annals it needs, with their days, at the moment the cast is made, and from then on the same kinds arise by the season's own rules.
8. **The block panel could be three menus deep for "hello".** *So:* E on a person opens with the three likeliest blocks for him already built (his service; the news; the open thread you last had), and any other block is two presses at most (the owner's guardrail, N154).
9. **A moot in every village every few years could churn the world.** *So:* once in five years a place, measured in the soak; the health lines must not move.
10. **Changing might and the watch changes every new world's people.** *So:* `WORLDGEN.version` 9, `people:report` and `world:report` printed and read, the soak run.
11. **Old saves.** *So:* every new field is optional; a world from before is given roots, youths, the watch, stories and its first board on load; a life already begun gets no first page, only the PEOPLE entries.
12. **This is five pieces and about 105 hours on a plan that has not met a player.** *So:* the stop after piece 1 is the cheapest place to find out the spine is wrong.

## 13. When it is done

The owner plays Act 1 from a new world to a new chief, in any village the world gives them, and says whether it is fun. If it is: the plan for Act 2 is written, and that is the next stop. If it is not: what was not fun is mended here first. Nothing of Act 2 is built before that word.
