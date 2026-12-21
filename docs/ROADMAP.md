# Roadmap

What gets built next, and in what order. The order of the versions is the owner's (brief, section 4).
**No version starts until the one before it is playable, pushed, live, and the owner has said go.** Everything lands on the beta link first.

## Now (2026-12-20)

- **Main game link:** V2.1. **Beta:** V2.1 plus V3 stage 1, stage 2 (complete, played by the owner on 2026-12-19), proficiency with affinity and weapon skills, weapons made of parts, and the first slot machine. `docs/CHECKLIST.md` lists all of it.
- **The owner played the parts and the machine on 2026-12-20 and gave six points** (`IDEAS_6.md`, "After playing the proficiency, parts and slot machine build"; answers in `docs/DECISIONS.md`, "Play feedback 2026-12-20"). What comes next, in order:
  1. ~~Small tasks, in `docs/HANDOFF_TASKS.md` Part 1~~ **Done 2026-12-20 (Opus; reviewed by Fable the same day, `docs/REVIEW_LOG.md`), on the beta, not yet played by the owner:** the cut-off line under the map, a browser check that can replay a chosen world, trees that show their fruit, awareness (hold Z to see further), rich guarded ground on about one floor in two. For the owner to judge in play: how hard the guards of rich ground are, and whether it should count in a floor's "areas cleared".
  1b. **From an outside code review the owner handed over on 2026-12-20** (`docs/reviews/2026-12-20-outside-review.md`; Fable checked all ten of its bugs against the code: all real). In order:
     - **For Opus, `docs/HANDOFF_TASKS.md` Part 1, tasks 14 to 25** (the owner, 2026-12-20: Opus does what it can, Fable reviews after): eight of the bugs (one key press counting twice, town spins not saving, Fire Lotus never levelling, Handles and Grips doing nothing, Demon Form's burn kills, an echo's wrong rarity, an emptied vault paying again, Iron Leg's range, unknown traits in a save), then housekeeping (the tests split into files, the browser check in parts, two out-of-date documents).
     - **Then Fable reviews that work**, as on 2026-12-20.
     - **Then, no change to the game:** move the HUD drawing and the camera out of `src/game/GameScene.ts` (about 1,300 lines) into files of their own, before the Book of the Dao is added to it. Not assigned yet.
     - The review's bug 5 (the machine's screen) is step zero of the machine's second version, below.
  2. **The machine's second version** (`docs/HANDOFF_TASKS.md` Part 3): spins re-roll stats only and cost durability, spare weapons in the pack, a heat bar fed by weapons, the feature on its own screen, traits with tiers on their own reels.
  3. **The Book of the Dao**: an in-game book on the pause screen with linked pages, a page for every weapon, robe and boots (skill, unlocks, parts, traits), tablets beside things in the tower and townsfolk who teach.
  4. Elements (the owner's piece C), then V3 stage 3, which needs its own go.
- Still owed to the owner: the questions in `docs/HANDOFF_TASKS.md` Part 2.

## Earlier (kept for the record). The owner said GO for V3 stage 2 (2026-12-18). Its questions 4, 5 and 6 are being asked one at a time before building

- **Main game link:** V2.1. V1 and the first V2 are still playable at `/DaoTower/v1/` and `/DaoTower/v2/`.
- **Beta link:** V2.1 plus V3 stage 1 and what the owner asked for after playing it (all 2026-12-18):
  - the floor overhaul: key areas with something to do in each, roads, two floor styles (the owner keeps both), map markers, a new attack for every kind of guardian, guards that come back, lands that fight differently;
  - the furnace takes robes and boots; a refining with nothing sealed repairs;
  - swords: a swing can cut shots out of the air (a dice roll by blade strength, costs durability), and a well-timed swing ripostes a melee blow;
  - solid rock is drawn near-black;
  - the hidden market: about one floor in three hides a smith and a merchant, off the roads and not on the map until found (not yet played by the owner);
  - stage 2 (not yet played by the owner): things to gather, the pack, the belt, the workbench, the way back down, monster blood and the five forms, and **puzzle rooms** (2026-12-19): about one floor in three hides a room opened by a puzzle (braziers, chimes, runes or a sliding stone), with a very strong warden and a better chest inside.
- `docs/V3_PLAN.md` is the plan. Stages 2 to 7 are not started and **each needs its own go**.

### Next, in order

**First (owner, 2026-12-19: "A ... we do it sooner than later"): loot made of parts ("borderlands style"), weapons and skills that level with use and unlock abilities at milestones, and the re-rolling place as a full-screen slot machine whose reels are the parts. All in `IDEAS_6.md` in the owner's words. Ask its questions one at a time, then build, before stage 3.**

1. ~~The hidden shop and blacksmith~~ **Built 2026-12-18** (details in `docs/HOW_IT_WORKS.md`, "The hidden market"; its numbers are `HIDEOUT` in `src/data/areas.ts`). Waiting for the owner to play it.
2. **Stage 2 has its go** (owner, 2026-12-18: "Sure"): things to gather on each floor, a pack, a belt on keys 1 to 3, crafting food and qi fruits. Questions 4, 5 and 6 are answered (the simple pack; one workbench in the town; on death the pack follows the gear rule). **Build it.** It starts by adding scrolling lists, tabs and wrapped text to `src/game/ui.ts`. **Also to plan into it:** the owner's monster blood potions dropped by guardians (`IDEAS_6.md`, "Monster blood potions"), which need the pack and the floor-only things; ask their open points one at a time too. **Built so far (2026-12-18):** the menu pieces; one thing to gather on every floor and a fruit in every land; the pack (pause screen, middle tab), saved, and following the gear rule on death. Also built: eating from the belt on keys 1 to 3, and the workbench in town with a food and qi fruits for every land. And the way back down to cleared floors. **Still to build:** monster blood potions. The owner has answered: buffs are permanent and work everywhere (small stats plus a big bonus against that land's kind); the True Monster needs the full set in any order and is a quick transformation into an alt form on a key, with better stats and a smaller bonus; tier 2 waits. The owner approved the five forms and chose "C" for stronger enemies; **tier 1 blood, the forms on V, the 10% boost and awakened floors are built.** **Built 2026-12-19: puzzle rooms**, the extra-hard, good-loot fights of a first climb behind puzzles (the owner: "A) but throw in extra stuff too maybe pull some classic puzzles out of older games": braziers plus chimes, runes and a sliding stone; `docs/HOW_IT_WORKS.md`, "Puzzle rooms"). **Built 2026-12-19: tier 2 (elder) blood**, by crafting (the owner: "A"). **Stage 2 is complete; the owner has not played any of it yet.** More kinds of puzzle are cheap to add (a room picture and a few lines in `src/sim/trials.ts`).
3. Not designed yet, and wanted: **"A reason to be a floor other than clearing it"**, which is also a reason to go back to a floor (the owner's words for the missing 30% of the maps). Stage 2's things to gather and the hidden shop are part of it. Raise it when planning stage 2: for example things that grow back, so a cleared floor is worth another visit. **Decided 2026-12-18: a way back down to cleared floors is built in stage 2** (see the plan).
4. Still to confirm with the owner: "enemies in different areas are different to fight" was read as each land having a twist and each kind of area its own mix of enemies.
5. Still open: a way out of a land partway, or a new meaning for the difficulty settings? (Question 22 in the plan.)
6. **New ideas from the owner (2026-12-18), written in `IDEAS_6.md` under "New ideas before stage 2", none placed yet.** Small ones that can be built between stages once the owner says which: weapon alt fires (swords: a lunging slash; "can come in limited form throughout"), swords lengthening the dash and a held dash that charges, an advanced difficulty menu for testing (keep inventory, enemy health, loot rarities), a seed picker and showing the run seed. Big one that needs placing in a stage: the ancient chaotic magic system (potions, rituals, going too deep and becoming a monster). A rule to confirm: balance belongs to the heavenly realm, so breaking one world with a strong build is allowed. **Ask the owner about these one at a time; do not build them unasked.** **Built 2026-12-19 (the owner: "Kinda B"): the test rules menu (lose nothing on death, enemy health, loot) and seeds (shown on the pause screen, typed on the title screen).** Still waiting for a word from the owner: alt fires, the sword dash and held dash, the magic system's place, and the balance rule.

- Later, with content updates (owner, 2026-12-19): each kind of ranged weapon gets its own part names instead of the shared core, channel, grip.

### The rest of V3 after that (each stage needs its own go; details and questions in `docs/V3_PLAN.md`)

| Stage | What | Questions to ask first |
|---|---|---|
| 2 | Things to gather, a pack, a belt, crafting (food, qi fruits, buffs) | 4, 5, 6 |
| 3 | The big overworld: a city with a castle, villages, plots | 8, 9 |
| 4 | The economy, towns that grow, owning buildings | 10 to 13 |
| 5 | People you hire: companions and employees | 14, 15, 16 |
| 6 | Wild segments | 17, 18 |
| 7 | Stories and the tribulation | 19, 20, 21 |

The owner's words from playing stage 1: maps "much bigger and more interesting... like 70% of the way there"; "Bosses felt way better!".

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
