# Tasks for whoever picks this up next

Written 2026-12-19 at the owner's request ("I'm going to have opus take over when I hit my fable limit so make
some tasks for when that happens"). Read `CLAUDE.md` first, then this. Delete a task from this file when it is
done and pushed.

## How to work here (the short version; `CLAUDE.md` and `GAME_BRIEF.md` section 0 are the full one)

- The owner designs and cannot code. Plain language, exact steps, **one question at a time**, never ask them to edit a file.
- Never decide a design question yourself when the owner has not answered it. Ask. Record their answer in their own words in `docs/DECISIONS.md` (and ideas in `IDEAS_6.md`).
- Before saying anything works: `npm test`, `npm run build`, `npm run check:browser` (about 10 minutes, run it in the background). **Read the last lines of the browser check's output yourself.** Then look at the screenshots in `scripts/shots/` for anything you changed on screen: text that overlaps or runs off the screen has been the most common mistake, and only a screenshot shows it.
- Small commits, plain-English messages, push after each. After a push wait about 5 minutes, then confirm the publish finished and the beta serves the new build (the commands are in `CLAUDE.md`).
- The main game link changes only when the owner says "release it". Everything goes to the beta.
- On this Windows machine long shell commands fail. Write a small script file and run it, or use the Edit tool.
- If the automated player (`tests/bot.ts`) fails after a change, find out whether the game or the test player is at fault before touching the test. Every time so far it was the test player (last time: it kept fighting with a broken weapon).
- **Do not retune balance numbers on your own.** The owner has someone researching how to balance generated loot and enemies automatically. Until that report is in, leave damage, health and drop numbers as they are unless the owner asks for a specific change.
- Do the tasks in order. If a task turns out bigger or less clear than written, stop and tell the owner instead of guessing.
- **Write an entry in `docs/REVIEW_LOG.md` for every task you finish** (owner, 2026-12-20: "document everything for later review by other models"): what was wrong, what changed, what you tried and dropped, how it was checked, and what was not checked.

## Part 1: small, safe tasks (do these first)

Each one is independent. Each ends with tests, build, browser check, a look at the screenshot, commit, push.

The first six are done (2026-12-20); each is written up in `docs/REVIEW_LOG.md`. A second set, from Fable's review of them (2026-12-20). **The owner gives a go for each task: report one, then wait.**

7. **The line under the map runs off the screen.** In `src/game/GameScene.ts`, `drawMinimap`, the line `'squares are areas: hollow = not found, green = cleared'` is centred under the map and its end is cut off at the right edge (see any in-tower screenshot, for example `81-weapon-skill.png`: it reads "green = clear"). Make it end at the map's right edge like the lines above it, or shorten it. Check the hint lines under it still do not overlap it, on a floor with both a market and a puzzle room.

9. **Let the browser check play a chosen world.** It plays a new random world every run, so a failure cannot be repeated (see "the flaky check" in `docs/REVIEW_LOG.md`). Let it take a seed (an environment variable, say `DST_SEED`), print the seed it used at the start of every run, and say in `CLAUDE.md`'s working notes how to repeat a run. Then run it once on a world that starts in the undead land and write down whether it passes.

11. **Trees show whether they hold fruit** (owner, 2026-12-20: "kicking the tree should change how its looks so you know it doesn't have fruit and not every tree should have fruit"). Today `shakeScenery` in `src/sim/gather.ts` rolls `GATHER.treeChance` at the moment of the kick and nothing looks different before or after. Change it so that: (a) when a floor is built, each piece of tall scenery is marked as holding fruit or not, `GATHER.treeChance` of them (keep 0.4), **from its own random stream** made from the floor's seed the way `hideoutSeed` does it, so no existing floor's layout changes (the test "a typed seed gives the same world" must still pass untouched); (b) a piece that holds fruit is drawn with fruit on it in the colour of that land's fruit, and a kick always knocks it down; (c) after the kick, and on pieces that never had any, no fruit is drawn. A floor you walk back down to gets its fruit back, as its gathering spots do. Update the tests that count on the old chance, `docs/HOW_IT_WORKS.md`, and take a screenshot before and after a kick in every land (the scenery differs by land: check the fruit can be seen on each).

12. **Awareness** (owner, 2026-12-20: "an option to zoom out around you character (call it awareness or perception) that scales with level and zooms you back in if you move. That way a higher level person has more vision when they focus and use the ability (focus as in not moving or shooting)"; held key, answer "A"). Hold **Z** while standing still and not attacking: the view pulls out smoothly over about half a second; letting go, moving, attacking, dashing or being hit brings it back quickly. How far it pulls out grows with the player's level: put the numbers in `src/data/balance.ts` as `AWARENESS` (a first guess: 1.15 times the normal view at level 1, 0.03 more per level, never more than 2 times). **Only the world zooms: the HUD, the map and the menus must stay the size they are** (find out how the world and the HUD are drawn before choosing how; they may share a camera). Nothing in the rules changes: enemies notice you from as far as before. Add the key to `CONTROLS` in `src/game/TitleScene.ts` and a line in `docs/HOW_IT_WORKS.md`. Screenshots at level 1 and at a high level, zoomed out, in a room and in the open; look for things that are not drawn near the edges of the wider view (enemies, scenery, the dark outside the floor) and fix what is missing.

13. **A rich, guarded gathering place** (owner, 2026-12-20: "spots in floors that are resource nodes guarded by harder enemies"; answer "A": about one floor in two, and the scattered spots stay). A new kind of key area, built the way the hidden market and the puzzle room were (`src/data/areas.ts`: a letter grid and a line per land; `hideoutSeed` in `src/sim/hideout.ts` is the pattern for "which floors, by the world's seed"). In it: six gathering spots of that floor's resource close together, and a pack of that land's enemies two levels above the floor led by a champion. It is never on a throne floor, it is shown on the map like any other key area once seen, and it comes back with the floor's other gathering spots when you walk back down. Its own file in `src/sim/`. Numbers in `src/data/areas.ts`, all first guesses. Tests: it appears on about half the floors over many seeds, it never overlaps another area, you can walk to it, its spots give the floor's resource. **Run the automated player's test several times**: a new area on the floors is the kind of change that has broken it before, and so far the fault was always the test player's. If this turns out bigger than it reads, stop and tell the owner.

(There is no task 8 or 10: the roadmap was brought up to date by Fable on 2026-12-20, and the screenshots of the machine's other landings were dropped because regular spins will no longer change a part's tier: see Part 3.)

## Part 2: questions still owed to the owner (ask, one at a time, in this order; build nothing unasked)

(2026-12-20: the owner's play feedback of that day touched question 1: a rich guarded gathering place is decided, task 13. What gathered things are *for* is still not answered.)

1. Gathering: the owner "gathered and didn't use anything", and went to the overworld only to repair. Ask what would make gathered things worth using. Offer two or three concrete options with a recommendation (for example: recipes that fix a problem you have right now, such as a durability stone; a hint on screen when you can craft something; ingredients needed by the slot machine).
2. The owner said the control scheme will "lean something moba adjacent". Ask what that means for today's keys before changing any: still WASD and mouse aim with skills on keys, or click to move?
3. Balance of the top rarity ("I find a red sword roll perfects and I just cut through everything"; "Idk about how to balance it"). Wait for the research report, then bring its recommendation to the owner as one question.
4. The older open questions listed in `docs/ROADMAP.md` (items 4 and 5) and the unanswered ideas in roadmap item 6 (alt fires beyond the sword's, the held dash, where the magic system fits).
5. A warden can walk out of its room through the open door to chase you (seen in a screenshot, 2026-12-20). Ask whether wardens should stay in their room.

## Part 3: the next big piece, weapons made of parts and the slot machine

### Read this first: the machine's second version (the owner, after playing, 2026-12-20)

The owner played the machine and changed its rules. Their words are in `IDEAS_6.md` ("After playing the proficiency, parts and slot machine build") and the answers are in `docs/DECISIONS.md` ("Play feedback 2026-12-20, question 1" to "question 8"). **Where this section and the older notes below disagree, this section wins.** This is a big, design-heavy build: it is meant for Fable. If you are another model, do Part 1 instead and leave this alone unless the owner tells you otherwise.

What is decided:

- **A regular spin only re-rolls the stats of the parts that spin.** It never changes a tier. (Today's `rollSpin` moves a part up or down: that goes.)
- **A spin costs gems and durability.** If a spin takes the weapon to 0 durability, each part has a chance to drop a tier, a clearly higher chance above Gold. Only at the machine: a weapon broken by fighting or dying is as today. The old "down chance grows with pulls, shrinks with hits" rule goes. A spin no longer mends the weapon; mending is the blacksmith's.
- **A bar that heats from cold to hot.** Each pull heats it a little. "It should also be harder to build for higher tier weapons." A full bar gives "a much higher chance of a feature".
- **Spare weapons live in the pack** (a first guess of six; not for fighting with; swapped into the hands or fed to a machine; the pack's rule on death).
- **Feeding a spare weapon** heats the bar, more for a valuable one, and leaves a **preference**: the machine leans toward that weapon's exact tier, and its element once elements exist. "It ups the odds of red parts but not just generally better rolls that includes for when your weapon is already higher than red."
- **The feature** is its own screen, "a more traditional slot machine screen where a certain reel causes one or all of the parts to upgrade". Claude's reading, to show the owner: its reels land on tiers; a part takes the tier landed if it is higher than its own (so it can rise more than one tier), and is unchanged otherwise. It must be this game's own: its own name, symbols, art and sounds.
- **Gold is the standard**; above it is rare, and "getting a full set becomes an achievement".
- **Traits get their own reels and their own tiers** ("sub options to spin traits ... so that there are more reels on screen"). A trait's tier changes how strong it is, and some traits exist only at high tiers; a stronger version of a plain trait can carry its own name. "Only heavenly and above parts can have 2 or more trait slots" (heavenly is the tier now called Radiant). New traits wanted: split shot, double shot, a shot that pierces everything including walls (on a sword: a small beam with every swing).
- Later, not now: elements shown on parts; skills and spells built like traits, with time slow and reversal as legendary effects.

A safe order, each step tested, pushed and shown to the owner before the next:

1. The new spin: stats only, the durability cost, the drop at 0, no mending. The machine screen says what a pull costs in both.
2. Spare weapons in the pack: picking up, swapping, the pause screen, the rule on death, a save migration.
3. The heat bar, feeding, and the preference (tier only), with the bar on the machine screen.
4. The feature and its screen.
5. Traits on parts, with tiers, their reels, and the three new traits.
6. With piece C: elements on parts and in preferences.

### The older notes (2026-12-19), kept for what they say about the code

**The owner's order: (B) proficiency and skills, done; (A) this; (C) elements.** Their answers so far are in
`docs/DECISIONS.md` under "Parts loot, question 1" to "question 6", and their own words are in `IDEAS_6.md`
("Loot made of parts", "The altars as a slot machine"). Read both before starting.

What is decided:

- Three parts for every weapon for now; "in the future it should vary". **Never write code that assumes three**: a weapon holds a list of parts.
- A sword's parts are blade, hilt, handle (the owner's example: "a grey handle blue hilt and red blade make a decent beginer sword, each part contributes stats and traits"). So **each part has its own rarity**.
- Parts "can be re rolled with a chance to upgrade or downgrade the part (down grade is a super low chance that grows as you roll it and goes back down as you use it)".
- At the machine you lock the reels you want to keep and spin the rest; the price depends on how many spin (question 6, answer "C").
- The machine is full-screen, and "it should be obvious that the parts are reels". Cultivation themed. **It must be this game's own machine: its own art, symbols and sounds. Do not copy any real slot machine's look, name or symbols.**
- "Enchantment slots" that open only with a full set (all parts the same rarity and the same element) belong to piece C. Leave room for them; do not build them.
- Elements (piece C): one per land, each made of one or two classic elements; matchups plus effects that trigger only when elemental damage exceeds the target's resistance. A part should already remember **which land it came from**, so piece C can give it an element without another save migration.

What is NOT decided (ask the owner, one at a time, before building the bit that needs it):

- ~~What the three parts of a ranged weapon are called.~~ Answered 2026-12-19: core, channel, grip "for now"; names per kind of weapon come "later ... with content updates". Do not build per-weapon names yet.
- ~~What happens to today's furnace features.~~ Answered 2026-12-19 (question 9 in `docs/DECISIONS.md`).
- Whether parts can be taken off one weapon and put on another ("craftable and modifyable"), and if so where.
- What a pull costs. (A first guess is built: a third of the old refining price for each spinning reel. Ask the owner once they can try the machine.)

A safe order to build it in, each step tested, pushed and shown to the owner before the next:

1. ~~The data, with no change the player can see.~~ **Done 2026-12-19.** `Gear.parts` is a list of `Part` (`slot`, `rarity`, `land`, `pulls`); `PART_SLOTS` in `src/data/weapons.ts` says which stat lines each part carries (blade or core: damage; hilt or channel: speed; handle or grip: the third and fourth lines); `lineRarity` and `effectiveStats` in `src/sim/gear.ts` multiply each line by its own part's rarity. A weapon saved before parts has no `parts` and reads as all of its own rarity, so no save migration was needed. Still true and to keep in mind: `g.rarity` is still the weapon's "overall" rarity (its name, colour, inscription slots, furnace price); a part's `land` is always `null` so far (step 2 should pass the floor's land when a weapon drops); the stat rolls still live in `g.rolls`, not on the parts; a breakthrough raises every part by one.
2. ~~Drops made of mixed parts.~~ **Done 2026-12-19.** `rollGear` in `src/sim/gear.ts` rolls each part; `overallRarity` (the average, the owner's choice) sets `g.rarity`; `partPips` in `src/game/menus/itemCard.ts` draws the three coloured bars on the weapon card and the HUD. Parts now remember their land. Not done: the pips have no labels saying which part is which (the machine should make that obvious), and the furnace menu does not show them.
3. ~~The machine, plain.~~ **The rules are done 2026-12-19, with no screen.** `src/sim/machine.ts` (`spinCost`, `upChance`, `downChance`, `rollSpin`, `applySpin`), numbers in `src/data/machine.ts`, tests in `tests/sim.test.ts` ("the slot machine's rules"). The action `{ type: 'spin', locked: boolean[] }` works at the furnace on the weapon inside it, settles at once, and pushes a `spin` event with how each reel landed and whether it was the jackpot. **Nothing in the game sends that action yet**: the old furnace screen is still what the player sees. The owner chose (question 9) that the machine replaces the furnace for weapons only; robes and boots keep the old furnace screen.
4. **The machine, full-screen. A first version is DONE 2026-12-19** (`src/game/menus/machineMenu.ts`; shown by `drawFurnaceMenu` when a weapon is in the furnace; keys through `machineKey`; the HUD is hidden behind it). **Still worth doing, after the owner has tried it and said what they think:** ~~real moving reel strips~~ (done 2026-12-19: the owner chose motion first); the weapon's picture or a symbol on each tile; new sounds of its own (it borrows existing ones); a bigger jackpot moment; screenshots of the up, down and jackpot landings (only "the same tier" has been seen in a screenshot). Ask before adding. The original wording of this step: When a weapon is in the furnace, show the machine instead of the old furnace screen (robes and boots keep the old one; T still switches what is in the furnace). It sends the `spin` action and plays the `spin` event's landings. Keep a way to see the weapon's full card, the price of the pull, and your gems. Its own menu file in `src/game/menus/`. Reels that visibly spin and stop one after another, locked reels clearly marked, a big moment when a part upgrades. New pictures and sounds are painted in code in `src/assets/`. Screenshot every state and look at each one.
5. Only then piece C, elements, with its own questions.

If you are unsure whether a step is going well, stop after step 1: it is useful on its own and changes nothing the owner can see.
