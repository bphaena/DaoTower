# Roadmap

What gets built next, and in what order. The order of the versions is the owner's (brief, section 4).
**No version starts until the one before it is playable, pushed, live, and the owner has said go.** Everything lands on the beta link first.

## Now (2026-12-21)

- **THE ORDER OF WORK NOW: the owner's brief, dated 2026-12-22** (`docs/IDEAS_ARCHIVE.md`, N67, whole; `docs/DECISIONS.md`, "Brief 2026-12-22"). "one last push on loot and crafting, in three steps. When all three are playable, the overworld starts, whatever else has come up by then." **The owner said go for step 1 on 2026-12-21: "Go, build overnight as much as you can without me." (N78). All five pieces of step 1 are built and on the beta (2026-12-22), not yet played. Next: the owner plays it (pause, TEST ROOM, five scenes), then the questions for step 2, one at a time. Steps 2 and 3 are not started: their questions come first.** **The owner on 2026-12-22 (N79): the bind keys work "for now"; the parry is to become a skill that grows (block, then parry, then a "full counter" at 1.5 times the damage of the attack parried), not built and waiting for a go; what "a SUPER powerful attack" meant was asked again and answered (N80): the attack of someone far too strong, which fills your strain bar at once when you parry it and takes both timed presses and the stun to live through; not built yet.** **2026-12-22 (N80): the game as it stood before step 1 is released to the main link (V2.5); new work now goes to the branch `alpha` (`/DaoTower/alpha/`) and the beta moves only at the owner's word; and the owner gave the go for step 2, with its questions along the way.**
  - **Step 1, skills and strain:** one table for everything that happens (basic attacks, weapon skills, traits, arts); gear gives abilities and the body has skills, one system; a strain cost on every skill against a strain tolerance; three kinds of passive, none free; abilities on parts, whole or in pieces; a few bind slots in two sets; toggles. Ammo stays.
  - **Step 2, materials, the blacksmith and elements:** material forms (ingot, logs, clumps, sheets, buckets and more) with each floor's finds as skins; a forging screen at the blacksmith that makes parts, and assembly that makes gear; the five classic elements by the confirmed table, on weapons, enemies, forms and gear; the material carries the element; matchups add no damage overall.
  - **Step 3, bloods and the checks:** a land's last boss drops the last ingredient of a potion you make, which gives the true form; forms take their land's element; a printed list of the strongest thing makeable on each floor; a test room behind the test switches; focused tests for each feature.
  - **The split of step 1 into playable pieces, redrawn 2026-12-21 for the owner's answers (N68 to N77); each piece is shown to the owner before the next, and none starts without a go:**
    1. **BUILT 2026-12-22, on the beta, not yet played (`docs/REVIEW_LOG.md`; how it works: `docs/HOW_IT_WORKS.md`, "Strain"). The table, the strain bar, the rule past max, and the test room.** Every action is a row with a strain cost: basic attacks, the twelve weapon skills, the robe arts, dash, parry and kick. A strain bar on screen; tolerance from your level and your true form (which stops giving health and damage). Bond lowers a weapon's strain. The daggers' stamina bar goes. Past max: a quick timed press lets you push, twice (a miss stuns and uses up nothing); then a faint of 2 seconds; then half your remaining health and a stun each time; at 1 health the next one kills; a warning in every stun; the pushes come back when strain has fully recovered. A mark in the table for "super powerful" (two presses and a stun even on a pass: a reading, not confirmed; no skill carries the mark yet). The test room, with its first scenario. Save version 7.
    2. **BUILT 2026-12-22, on the beta, not yet played (`docs/REVIEW_LOG.md`; `docs/HOW_IT_WORKS.md`, "Strain", "Passives"; which trait is which kind is Fable's sorting: `docs/DECISIONS.md`). Passives.** The fifteen traits and the two boot arts become passives of three kinds: raising the base strain, spiking it when they trigger, or switched on and off.
    3. **BUILT 2026-12-22, on the beta, not yet played (`docs/REVIEW_LOG.md`; `docs/HOW_IT_WORKS.md`, "Skills on parts", "Practice"; the odds and the weaker versions are Fable's guesses: `docs/DECISIONS.md`). Skills on parts, and practice.** Every part gets a skill place of its own, holding a third of a skill or a whole one; three matching thirds give the skill, with no proficiency needed; good odds of a complete skill on a found weapon and now and then two; the machine rolls them; every skill and art has a practice level that shortens its rest time to none.
    4. **BUILT 2026-12-22, on the beta, not yet played (`docs/REVIEW_LOG.md`; `docs/HOW_IT_WORKS.md`, "Bind slots"; the keys are Fable's first guess, not the owner's choice: `docs/DECISIONS.md`). Bind slots.** Four slots (first guess: X, C, V, G) in two sets swapped with T; a set remembers which passives are on.
    5. **BUILT 2026-12-22, on the beta, not yet played (`docs/REVIEW_LOG.md`; `docs/HOW_IT_WORKS.md`, "The two sums"; what stands in for the body's stats is Fable's call: `docs/DECISIONS.md`). The two sums and the numbers.** An ability draws mainly from the item and a skill mainly from the body, each a limited share from the other; then a pass over every number, the automated player and the testers' guide.
  - **The split of step 2 into playable pieces (Fable's proposal, 2026-12-22; all of it on the branch `alpha`):**
    1. **BUILT 2026-12-22, on the alpha, not yet played, and REBUILT the same day to the owner's model, "an element is just another stats" (archive N81, N82; `docs/REVIEW_LOG.md`; `docs/HOW_IT_WORKS.md`, "Elements"). Elements in fights.** The ring of five; what each land and each enemy is made of; a weapon's elemental numbers, rolled on its parts (two at about half each in a land of two); an enemy's resistance to each element, with a lean by its kind in a land of two; what gets past the resistance is added on top of the hit and leaves its effect.
    2. **Materials.** The forms (ingot, logs, clumps, sheets, buckets and more), every floor's find as a skin of a form, and what a material gives a part.
    3. **The forging screen** at the blacksmith: a recipe, 1 to 3 ingredients, an add-in under each, a spin, a part. Luck from a craft skill.
    4. **Assembly:** parts into gear. Whether robes and boots are forged, and of parts (question 10).
    5. **Elements on what you wear and on forms; what an enemy's element does to you; what a machine leans toward (question 11); a pass over the numbers.**
  - **From the owner on 2026-12-22, while step 2 is being built (archive N83, N84):** (a) they played step 1's test room; their notes on strain were built the same day on the alpha (two kinds of strain on the one bar, weariness and sudden strain: `Player.linger`, N85; the first dash is free and holds strain still; a passed push leaves you at half; a weapon is heavy or light for your level, graded from the tier that suits you: `src/sim/heft.ts`; the SKILLS tab shows either weapon; a seventh scene HEAVY WEAPONS). Liked: passives, and a partial skill giving a partial effect. (b) **DECIDED: "I agree with A": each part of a weapon is ONE reel that lands on a whole named part** (its material, its tier, its trait, its ability or a piece of one); three reels; the small trait and skill reels go. **Not built: pieces 2 to 4 of step 2 are to be redrawn around named parts made of a land's material, and shown to the owner before building.** (c) **PLACED: the in-game wiki is made before the overworld** ("It fills out as you find things, go places, and fight enemies"). (d) **Still in discussion, to ask one at a time:** a weapon kind's basic skill back with proficiency and parts carrying only special abilities (this reverses N73 to N77, built as step 1 piece 3); elements that conflict on one weapon wash out, and what "opposite" means in a ring of five; full sets against hodgepodge weapons (only a part of the highest tier holds a whole ability by itself); feeding the machine leans it to the fed weapon's material; and whether each weapon keeps keys of its own.
  - **Questions owed for the push, one at a time, in this order:** (1) ~~what happens when strain passes tolerance~~ **answered 2026-12-21 (N68): a quick timed press lets you push beyond, twice; then you faint for 2 seconds; then each push takes half your remaining health and stuns you 2 seconds; at 1 health the next one kills (N69). A missed press stuns and uses up no push; pushes come back when strain has fully recovered; every stun shows a warning;** (2) ~~do rest times stay beside strain~~ **answered 2026-12-21 (N69): they stay, and shrink with skill proficiency to none, where strain alone is the limit;** (2b) ~~which proficiency does that~~ **answered 2026-12-21 (N70, "A"): every skill and art gets a practice level of its own now, for its rest time only; the rest of per-skill proficiency stays parked;** (3) ~~do dash, parry and kick cost strain~~ **answered 2026-12-21: all three do (N69, N71), and dash and kick can be levelled like any skill;** (3b) ~~does the daggers' stamina become strain~~ **answered 2026-12-21 (N72, "A"): yes, the stamina bar goes;** (4) ~~does proficiency 3 still open a weapon's skill~~ **answered 2026-12-21 (N73, "A"): no, the parts are the gate; and the odds of a complete skill must be good, with a weapon now and then carrying several;** (5) ~~where a skill sits on a part~~ **answered 2026-12-21 (N74, "A"): a place of its own on every part, beside the trait slots, which hold the passives;** what a weaker version of an incomplete skill is will be a first guess shown in play; (6) ~~how many bind slots and on which keys~~ **not chosen by the owner 2026-12-21 (N75); Fable's first guess: four slots on X, C, V and G, T swaps the two sets;** (7) ~~what a true form's level gives beside tolerance~~ **answered 2026-12-21 (N76, "A"): tolerance and the starting gems, and no more health or damage;** (8) ~~the test room first, with step 1, and not last~~ **answered 2026-12-21 (N77, "A"): first;** **so step 1 has no question left, and waits for the owner's go;** (9) step 2: which material carries which element in a land of two, and a weapon of mixed parts; (10) step 2: are robes and boots forged, and of parts; (11) step 2: does a slot machine lean toward an element; (12) step 3: what else is in the true form's potion, and where it is made; (13) left over: a GUIDE button on the title screen.
  - **Parked by the brief until the overworld has started:** combo keys, per-skill proficiency, re-forging old loot, stats, soul buffs, body innates, knowledge, the remaining slot machines, the Book of the Dao.
- **The owner set the order of work on 2026-12-21** (`docs/IDEAS_ARCHIVE.md`, N57): "right now the priorities are" **1. "Loot + full slots systems and better more interesting games"**; **2. "Over world build out (basics expansion)"**; **3. "Over world social system and living economy"**. This replaces the open order in the lines below.
  - **1 is the machine's second version** (`docs/HANDOFF_TASKS.md` Part 3), with what the owner added: about ten machines, from basic ones in the overworld to advanced ones in the dungeons; better little games; a first roll that is free and cannot regress. **Step 1 is built (2026-12-21, on the beta, not yet played):** a pull re-rolls numbers and costs gems and durability, the pull that takes a weapon to 0 breaks it, a weapon's first pull is free. **Step 2 is built too (2026-12-21, on the beta, not yet played):** spare weapons in the pack (six; tap E packs a find, hold E swaps it into your hand), and loot that spreads out on the ground. **Step 3 is built too (2026-12-21, on the beta, not yet played):** the heat bar, feeding it spare weapons, what the machine leans toward, and the feature in a first form (the True Fire). **Step 4 is built too (2026-12-21, on the beta, not yet played):** the True Fire's own screen, with a fate reel that takes one part or all. **Step 5 is built too (2026-12-21, on the beta, not yet played):** traits on parts with tiers of their own, never above their part (the owner: "A"), each trait slot a reel beside its part with a pull of its own, and Split Shot, Double Shot and Sky Piercer. **What was next (step 6, elements on parts and in what a machine leans toward; and more machines) was replaced by the brief above: elements come with its step 2, the other machines are parked.** The owner on what "the first roll" means, each weapon's first pull or the first pull at each machine: "C both is good." Built the same day.
  - **2 and 3 are V3 stages 3 to 5 and 7**, to be planned with the owner when 1 is done. The owner: the overworld "needs to be the deepest part because future floors will use that template", and the lands' own overworlds and the Heavenly Realm will reuse its social systems.
  - **Said the same day and not in the order** (so: written down, not built, ask before building): the bloods are "an extra button you have to press after beating a boss" (N55); caves or rooms past the edge of the map (N56); information on everything when you point at it (N56); books to complete with one of each item, perhaps the way to the path of ascension (N58).
- **A testers' guide is on the beta (2026-12-21;** the owner: "Sooner than later need wiki and guides for testers", then "Yeah make A for now"**):** `public/guide/index.html`, at `/DaoTower/beta/guide/`. The wiki is not built. The owner also said another agent is about to update the plans slightly: step 6 waits for that.
- **The owner played the beta on 2026-12-21, and the order below was open until they set the one above.** Their words: "it still feels mostly the same as it has felt since the "5 themes" update. Nothing feels much deeper or more interesting, and the way the racial "bloods" work doesn't jive with me idk." (`IDEAS_6.md`, last section.) Next, in their words: "we're going to discuss some ideas I had, and then we decide what comes next." **Until they choose, nothing below is started:** not the machine's second version, not the Book of the Dao, not elements. To ask, one question at a time: what it is about the bloods that does not sit right.
- **The first of those ideas, 2026-12-21** (`IDEAS_6.md`, entries marked "(2026-12-21)"; the owner's words in `docs/IDEAS_ARCHIVE.md`, N45 to N53). None placed, nothing decided: the Heavenly Realm starting full of NPCs (a court of twelve kings, two true kings, the goddess's tears, gods after five ascensions); a kingdom built economy first and then people, with two factions; values and classes; NPCs that plan (a custom GOAP; Fable's proposed design is in N49) and remember facts; a director; and a land's first floor as that land's overworld. They lean toward the world and its people (V3 stages 3 to 7) and away from the order below. **The owner has not yet said what comes next.**
- **The ideas file was split the same day** to cost less to read at the start of a session: `docs/IDEAS_ARCHIVE.md` is the old file, whole; `IDEAS_6.md` is a short list by topic. Where this roadmap names a section of `IDEAS_6.md` in quotes, that section is now in the archive under the same name. An outside reviewer's five proposed cuts wait in section 8 of `IDEAS_6.md` for the owner's word, one at a time.
- **Main game link:** V2.1. **Beta:** V2.1 plus V3 stage 1, stage 2 (complete, played by the owner on 2026-12-19), proficiency with affinity and weapon skills, weapons made of parts, and the first slot machine. `docs/CHECKLIST.md` lists all of it.
- **The owner played the parts and the machine on 2026-12-20 and gave six points** (`IDEAS_6.md`, "After playing the proficiency, parts and slot machine build"; answers in `docs/DECISIONS.md`, "Play feedback 2026-12-20"). What comes next, in order:
  1. ~~Small tasks, in `docs/HANDOFF_TASKS.md` Part 1~~ **Done 2026-12-20 (Opus; reviewed by Fable the same day, `docs/REVIEW_LOG.md`), on the beta, not yet played by the owner:** the cut-off line under the map, a browser check that can replay a chosen world, trees that show their fruit, awareness (hold Z to see further), rich guarded ground on about one floor in two. For the owner to judge in play: how hard the guards of rich ground are, and whether it should count in a floor's "areas cleared".
  1b. **From an outside code review the owner handed over on 2026-12-20** (`docs/reviews/2026-12-20-outside-review.md`; Fable checked all ten of its bugs against the code: all real). In order:
     - ~~For Opus, `docs/HANDOFF_TASKS.md` Part 1, tasks 14 to 25~~ **Done 2026-12-21 (Opus), on the beta, each written up in `docs/REVIEW_LOG.md`** (the owner, 2026-12-20: Opus does what it can, Fable reviews after): nine of the bugs (one key press counting twice, town spins not saving, Fire Lotus never levelling, Handles and Grips doing nothing, Demon Form's burn kills, an echo's wrong rarity, an emptied vault paying again, Iron Leg's range, unknown traits in a save), then housekeeping (the tests split into files, the browser check in parts, two out-of-date documents).
     - ~~Then Fable reviews that work~~ **Done 2026-12-21** (`docs/REVIEW_LOG.md`, "Fable's review of tasks 14 to 25"): all nine fixes are right as built; two tests added for cases Opus had not tried, three documents brought up to date. Not yet played by the owner.
     - ~~Then, no change to the game: move the HUD drawing and the camera out of `src/game/GameScene.ts`~~ **Done 2026-12-21 (Opus, task 29; reviewed by Fable the same day):** `src/game/hud.ts` and `src/game/camera.ts`.
     - ~~Next: the review's bug 5 (the machine's screen)~~ **Done 2026-12-21 (Opus, task 26; reviewed by Fable the same day).** All ten of the review's bugs are now fixed.
  2. **The machine's second version** (`docs/HANDOFF_TASKS.md` Part 3): spins re-roll stats only and cost durability, spare weapons in the pack, a heat bar fed by weapons, the feature on its own screen, traits with tiers on their own reels.
  3. **The Book of the Dao**: an in-game book on the pause screen with linked pages, a page for every weapon, robe and boots (skill, unlocks, parts, traits), tablets beside things in the tower and townsfolk who teach.
  4. Elements (the owner's piece C), then V3 stage 3, which needs its own go.
- **Before the owner's next play test (owner, 2026-12-21: "I have a feeling that I'm going to miss most of the optional content"):** built the same day, words only: prompts that say what a gathered thing makes, when the workbench can make something, and what a floor still holds at the way up. The round of polish (tasks 26 to 29: the machine's screen, the echo's words, the weapon card, the HUD and camera out of `GameScene.ts`) was done by Opus the same day, but for the weapon card, which already showed what the task asked for. Fable reviewed it the same day (`docs/REVIEW_LOG.md`) and found two overlaps on screen that are older than the set: task 31 (a line under the map running off the screen) and task 30 (the card of a thing on the ground, now on the left side of the screen by the owner's choice) are done, and Fable reviewed them the same day (`docs/REVIEW_LOG.md`, "Fable's review of tasks 30 and 31": a pointer at the screen's left edge no longer stands on the card, and a title of 22 to 26 letters no longer runs over the map). The larger answers (a guardian that grows with its floor, a mending stone) are questions 10 and 11 of Part 2: not built.
- **The owner's ideas of 2026-12-21**, all in `IDEAS_6.md`, none placed yet: machines of different rarities with full feature screens and little games; a story put at stake when you die or reset; the overworld teaches and the climb tests; the path of ascension, each ascension harder; flash step (a dash to the mouse, paid from a bar) and normal stats (strength, dexterity, magic); a wider view at higher levels; qi density of a place (too thin slows your recharge, too thick drains you), and aura that overloads weaker characters.
- Still owed to the owner: the questions in `docs/HANDOFF_TASKS.md` Part 2.

## Built before 2026-12-20 (the record)

Each line in full: `docs/CHECKLIST.md` (what and when), `docs/DECISIONS.md` (the owner's answers), `docs/HOW_IT_WORKS.md` (how it plays). V1 and the first V2 are still playable at `/DaoTower/v1/` and `/DaoTower/v2/`.

- **2026-12-18, V3 stage 1, the floor overhaul:** key areas with something to do in each, roads, two floor styles (the owner keeps both), map markers, a new attack for every kind of guardian, guards that come back, lands that fight differently. From the owner's play of it the same day: the furnace takes robes and boots; a refining with nothing sealed repairs; swords cut shots out of the air and riposte; solid rock is drawn near-black. Then the hidden market (`HIDEOUT` in `src/data/areas.ts`). The owner's words from playing stage 1: maps "much bigger and more interesting... like 70% of the way there"; "Bosses felt way better!".
- **2026-12-18 to 19, V3 stage 2** (its go, the owner: "Sure"): the menu pieces, things to gather, the pack, the belt, the workbench, the way back down, monster blood and the five forms, puzzle rooms (the owner: "A) but throw in extra stuff too maybe pull some classic puzzles out of older games"), tier 2 (elder) blood by crafting (the owner: "A"). Also the test rules and seeds (the owner: "Kinda B"). The owner played stage 2 on 2026-12-19. More kinds of puzzle are cheap to add (a room picture and a few lines in `src/sim/trials.ts`).
- **2026-12-19 to 20, before stage 3** (the owner, 2026-12-19: "A ... we do it sooner than later"): proficiency, affinity and weapon skills; weapons made of parts ("borderlands style"); the first slot machine. What came after is under "Now".

## Still open from earlier (ask the owner one at a time; build nothing unasked)

1. Not designed yet, and wanted: **"A reason to be a floor other than clearing it"**, which is also a reason to go back to a floor (the owner's words for the missing 30% of the maps). Things to gather, the hidden market and the way back down are part of it; for example things that grow back, so a cleared floor is worth another visit.
2. To confirm: "enemies in different areas are different to fight" was read as each land having a twist and each kind of area its own mix of enemies.
3. A way out of a land partway, or a new meaning for the difficulty settings? (Question 22 in the plan.)
4. The owner's new ideas of 2026-12-18 (`IDEAS_6.md`, "New ideas before stage 2") still waiting for a word: weapon alt fires (swords: a lunging slash; "can come in limited form throughout"), swords lengthening the dash and a held dash that charges, where the ancient chaotic magic system goes (potions, rituals, going too deep and becoming a monster), and a rule to confirm: balance belongs to the heavenly realm, so breaking one world with a strong build is allowed.
5. Later, with content updates (owner, 2026-12-19): each kind of ranged weapon gets its own part names instead of the shared core, channel, grip.

### The rest of V3 (each stage needs its own go; details and questions in `docs/V3_PLAN.md`)

| Stage | What | Questions to ask first |
|---|---|---|
| 2 | Things to gather, a pack, a belt, crafting (food, qi fruits, buffs) | Built (2026-12-19) |
| 3 | The big overworld: a city with a castle, villages, plots | 8, 9 |
| 4 | The economy, towns that grow, owning buildings | 10 to 13 |
| 5 | People you hire: companions and employees | 14, 15, 16 |
| 6 | Wild segments | 17, 18 |
| 7 | Stories and the tribulation | 19, 20, 21 |

Rough edges in stage 1, known:

- Nothing was rebalanced for how much a floor now gives (vault chests always hold gear; sealed chests wait behind fights).
- The areas of a floor are not saved: closing the browser partway through a floor resets it, as before.
- The automated player still only heads for the sealed chamber; it does not clear areas. Areas are covered by the rule tests and the browser check.
- Diagonal roads on natural floors are stepped, because the land is square tiles.

Small things the owner said to come back to: parry is "still a bit broken" (not game-breaking); bosses "could be a bit harder"; nobody has tried a run that leans on a robe art to see how fast the robe wears.

## V2 — The full incarnation (built)

All five themes. A house you can decorate (D10). The Heavenly Realm lets you revisit the world you left or enter a new one (D48, D50). True form and incarnation (D46). Copy one item per successful incarnation (D51). The power model (D52 to D56). Plus what the owner added: robes and boots with arts, choosing how you look, a more detailed player character, floors with different shapes, chests, champions.

Every judgment call is in `DECISIONS.md` under "V2".

Known rough edges in V2:

- **Maps (owner, 2026-12-18):** first "It still felt like a box that I was hunting for inside another box"; then, after the undead floors, "much better map, but I want them all a LOT bigger". They are now two to nearly four times bigger. The goal on each floor (find the sealed chamber) is still the same everywhere.
- Bigger floors give more experience, gems and gear than before; nothing was rebalanced for that.
- Owner, not yet placed: the difficulty settings make less sense with no way out of a land; house furniture feels useless; a real inventory (see many drops at once, take without equipping, break things down for materials) and a pause screen redesign to go with it. All in `IDEAS_6.md`.
- **Balance is untested by a person.** 22 floors is a much longer climb than V1's 9. The automated player, which plays carelessly, died about 80 times on Normal before ascending and could not finish Hard.
- The three new lands reuse the ten enemy behaviours from V1 with new looks and numbers. No new attack patterns.
- Only the player character got the nicer art. Weapons, enemies, buildings and floors are as before. There is still no music.
- The true form's numbers (what a life is worth, how fast it levels, how big the boon is) are a first guess.
- A "new world" is the same five lands in another order. Floor layouts differ, the lands do not.
- There are no skills, so only items can be copied to the true form.
- Robes and boots cannot be refined at the furnace.
- The house is one room and furniture is only for looks (the bed heals).
- Continuing mid-floor restarts that floor. Keyboard and mouse only.

Still open from the design:

- **C13**: do later incarnations count by order or by quality? Both are kept for now (ranked by quality; the first ascension never counts below 50%).
- **C2**: how different should a new world be?
- The other open questions: floors per land (Q2), classes (Q7), levelling (Q8), and the rest of Q3 to Q13.

Asked for but not placed in a version yet (see `IDEAS_6.md`):

- More to do on a floor; enemies gathered in a few key areas instead of scattered; "get stuck on walls".
- Going back to cleared floors mid-climb; people inside the tower (demon blacksmiths, skeleton traders).
- A way out of a land, or a rethink of what difficulty means.
- A real inventory, and furniture that does something.
- Nicer art for the weapons, then the rest of the game.
- Resources unique to each floor, consumables, the ultimate recipe.
- Loot built from parts, replacing the furnace.

## V3 — The overworld and its people

The proposed plan, in seven stages, with every open question, is in **`docs/V3_PLAN.md`**. In short: the floor overhaul (key areas with things to do), resources and crafting, a multi-area overworld, an economy with town growth and buildings, hired people and companions, wild segments, then stories and the tribulation. Families stay out.

## V4 — Online

Servers and accounts, the multiplayer hub (D60), flat-stat PvP (D62), summons (D44), tinkering with invades (D69). Saves move to the server; this is also when Hardcore's quit loophole closes.

Questions: **C7** (PvP stats), hosting and cost.

## V5 — Stakes

Dao dives (D67, D68), invasions (D69, D70), the talented child as a real player (D31), heavenly gear (D64 to D66), the player-driven economy (D71).

Questions: **C4**, **C5** (heavenly gear and the forge), **C6** (invading a cleared world), and the design-review worries in section 8 of the brief.

## The social simulation (no version number)

Owner, 2026-12-18: "The first little bit of social simulation can be added in whenever we add families and generations."

Families, marriage, bloodlines, aging, a lifetime and heirs (D29 to D33). Ask the owner where it goes when V3 is done. **C9**, **C10**.

## #6 — Everything else

Content, and every idea without a clear place. See `IDEAS_6.md`.
