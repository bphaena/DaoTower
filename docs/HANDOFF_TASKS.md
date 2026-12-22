# Tasks for whoever picks this up next

Written 2026-12-19 at the owner's request ("I'm going to have opus take over when I hit my fable limit so make
some tasks for when that happens"). Read `CLAUDE.md` first, then this. Delete a task from this file when it is
done and pushed.

## Where things stand (2026-12-22, written by Fable after a night's building)

- **Step 1 of the owner's brief of 2026-12-22 is built, all five pieces, and on the beta. Nobody has played it.** The table of skills and strain; passives of three kinds; skills on parts and practice; four bind slots in two sets; the two sums. Each piece has an entry at the bottom of `docs/REVIEW_LOG.md` that says what changed, how it was checked and what is rough. `docs/HOW_IT_WORKS.md` has a part for each ("Strain", "Passives", "Skills on parts", "Practice", "Bind slots", "The two sums").
- **What comes next is the owner's:** they play it (pause, TEST ROOM, five scenes), and then step 2's questions are asked **one at a time** (the list is at the top of `docs/ROADMAP.md`). **Build nothing of step 2 or step 3 until the owner says go.**
- **Questions owed to the owner from this night, to ask one at a time, in this order:** (1) Are four bind slots on X, C, V and G, with T to swap sets, what they meant? (They were never chosen: archive N75.) (2) What is "a SUPER powerful attack" (archive N69)? The table's `super` mark is on no row. (3) Should the parry stay a full hit of what you hold, or become a skill of the body like the kick? **Answered 2026-12-22 (archive N79): (1) "that works for now"; (3) the parry is to become a skill that grows from a simple block to a parry to a "full counter" (reflects nearly anything at 1.5 times its damage), its damage based on the attack parried: written down, not built, waits for a go. (2) answered the same day (archive N80): it is the attack of someone far too strong; parrying it fills your strain bar at once, and you must pass both timed presses and take the stun just to live. Not built yet.** **Also that day (N80): the game as it stood before step 1 was released to the main link as `v2-5`; a branch `alpha` was made, published at `/DaoTower/alpha/`; new work goes to `alpha` and the beta (the `main` branch) moves only at the owner's word; and the owner gave the go for step 2, questions along the way.**
- **A task that needs no answer from the owner: review pieces 1 to 5.** No other model has read them. Read each entry in `docs/REVIEW_LOG.md` ("Step 1, piece N"), then the code it names, and look for bugs, for rules in `src/game`, and for anything that assumes one player. Write what you find as a new entry in the review log. Fix only plain bugs, each with a test that fails first; leave every number alone.
- Part 1 below has no tasks left. Part 3 (the machine's second version) is replaced by the brief; its notes are kept for what they say about the code.

## How to work here (the short version; `CLAUDE.md` and `GAME_BRIEF.md` section 0 are the full one)

- The owner designs and cannot code. Plain language, exact steps, **one question at a time**, never ask them to edit a file.
- Never decide a design question yourself when the owner has not answered it. Ask. Record their answer in their own words in `docs/DECISIONS.md` (and ideas, word for word, at the bottom of `docs/IDEAS_ARCHIVE.md`, with a short entry in `IDEAS_6.md`). Where this file names a section of `IDEAS_6.md` in quotes, that section is now in the archive under the same name.
- Before saying anything works: `npm test`, `npm run build`, `npm run check:browser` (about 10 minutes, run it in the background). **Read the last lines of the browser check's output yourself.** Then look at the screenshots in `scripts/shots/` for anything you changed on screen: text that overlaps or runs off the screen has been the most common mistake, and only a screenshot shows it.
- Small commits, plain-English messages, push after each. After a push wait about 5 minutes, then confirm the publish finished and the beta serves the new build (the commands are in `CLAUDE.md`).
- The main game link changes only when the owner says "release it". Everything goes to the beta.
- On this Windows machine long shell commands fail. Write a small script file and run it, or use the Edit tool.
- If the automated player (`tests/bot.ts`) fails after a change, find out whether the game or the test player is at fault before touching the test. Every time so far it was the test player (last time: it kept fighting with a broken weapon).
- **Do not retune balance numbers on your own** (a task may hand you specific numbers: use exactly those). The owner has someone researching how to balance generated loot and enemies automatically. Until that report is in, leave damage, health and drop numbers as they are unless the owner asks for a specific change.
- Do the tasks in order. If a task turns out bigger or less clear than written, stop and tell the owner instead of guessing. (A set of tasks may say otherwise for a night when the owner is away: Part 1's current set does.)
- **Write an entry in `docs/REVIEW_LOG.md` for every task you finish** (owner, 2026-12-20: "document everything for later review by other models"): what was wrong, what changed, what you tried and dropped, how it was checked, and what was not checked.

## Part 1: small, safe tasks (do these first)

Tasks 1 to 29 are done or closed (2026-12-20 and 2026-12-21); each is written up in `docs/REVIEW_LOG.md`, and Fable reviewed them. Tasks 30 and 31 are done and written up there, and Fable reviewed them too (2026-12-21). (Task 28 was closed with nothing built: the weapon card already showed what it asked for.)

**This set (tasks 30 and 31) is two overlaps on screen** that Fable found on 2026-12-21 while reviewing tasks 26 to 29. Neither is new; both are in pictures that had been looked at before.

**How to run a set (the owner may be away while it runs):**
- Do the tasks in order, one at a time, **without waiting for a go between them**.
- Each task ends with: `npm test`, `npm run build`, `npm run check:browser` (background; read its last lines yourself), a look at any screenshot the task changed, an entry in `docs/REVIEW_LOG.md`, the task deleted from this file, commit, push, then confirm the publish and the beta as `CLAUDE.md` says. While working on a task, `DST_ONLY=<part>` plays one part of the browser check quickly; the whole check is still needed before each push.
- **Every bug fix comes with a test that fails without the fix.** Say in the review log that you saw it fail first.
- If a task is bigger or less clear than written, or a check will not pass after an honest try: put back that task's uncommitted changes, write what happened in the review log under the task's name, leave the task in this file, and **go on to the next one**. Do not guess, and do not loosen a test to get past it.
- If the browser check fails on a step your task did not touch, find out why before running it again (so far it has always been the test player; the write-ups are in the review log). The seed it prints replays the same world.
- Do not start Part 2 or Part 3. Do not release to the main link.
- When all are done or skipped, finish with one plain-language summary for the owner: what each task changed, what was skipped and why, and what you did not check.

(No tasks in this set are left. The next set goes here.)

(Not for this set, because each needs the owner's word first: anything in Part 2. In particular do not build a guardian that grows with its floor, or a mending stone: they are questions 10 and 11.)

## Part 2: questions still owed to the owner (ask, one at a time, in this order; build nothing unasked)

**The owner has chosen (2026-12-21, later the same day; `docs/IDEAS_ARCHIVE.md`, N57): Part 3 comes first.** Their order: 1, loot and the machines; 2, the overworld's build-out; 3, the overworld's people and living economy. So Part 3 goes on, one step at a time. The questions below are no longer asked in this order: ask one when the work reaches it, one at a time. Questions about the bloods wait: the owner has said what is wrong with them (N55) and did not put them in the order.

(2026-12-20: the owner's play feedback of that day touched question 1: a rich guarded gathering place is decided, task 13. What gathered things are *for* is still not answered.)

**For Fable (owner, 2026-12-20, written down by Opus):** a signature craftable for every land (bombs, debuff potions, buff potions, string traps, food), land fruit as its base (demon trees drop bomb fruit, sometimes already lit), higher floors' finds as upgrade ingredients, maybe craftable weapons and armour, robes and boots made of parts "soon", and "the loot hasn't really been satisfying in the way borderlands is". The owner's exact words are in `IDEAS_6.md`, "A signature craftable for every land, and loot that satisfies". This is the owner's own answer to question 1 above, and more: take it up with them, one question at a time.

1. Gathering: the owner "gathered and didn't use anything", and went to the overworld only to repair. Ask what would make gathered things worth using. Offer two or three concrete options with a recommendation (for example: recipes that fix a problem you have right now, such as a durability stone; a hint on screen when you can craft something; ingredients needed by the slot machine).
2. The owner said the control scheme will "lean something moba adjacent". Ask what that means for today's keys before changing any: still WASD and mouse aim with skills on keys, or click to move?
3. Balance of the top rarity ("I find a red sword roll perfects and I just cut through everything"; "Idk about how to balance it"). Wait for the research report, then bring its recommendation to the owner as one question.
4. The older open questions listed in `docs/ROADMAP.md` (items 4 and 5) and the unanswered ideas in roadmap item 6 (alt fires beyond the sword's, the held dash, where the magic system fits).
5. A warden can walk out of its room through the open door to chase you (seen in a screenshot, 2026-12-20). Ask whether wardens should stay in their room.
6. Rich ground (built 2026-12-20, not yet played): after the owner has played it, ask whether its guards (five and a champion, 2 levels up) are too strong early in a land, and whether it should count in a floor's "areas cleared" or be optional like the hidden market.
7. An echo weapon carried into a new life keeps its bond with you from the old life (outside review, 2026-12-20, bug 7). Ask: should an echo keep its bond, or start again at none?
8. On a floor you walk back down to, champions count toward the true form's deeds every time (`w.run.champions`), so they can be farmed (outside review, 2026-12-20). Ask whether only a first visit should count.
9. The outside reviewer's idea (2026-12-20), to bring up **when the machine's second version is being built**, as one option under question 1: spend gathered land resources at the machine (to protect durability, or to add heat or a preference). It is the reviewer's idea, not the owner's: ask, do not build.
10. **Why the optional things get skipped** (the owner, 2026-12-21: the game is easy enough without them, nothing pushes you toward them, they give nothing you need right now; "without just adding a fetch quest to each floor"). Fable's proposal, to ask as one question after the owner's play test: **a guardian draws strength from its floor.** Every area left uncleared when you step into its room makes it stronger (more health, harder hits), and the banner at its door says so; clear the whole floor and it is as it is today. So skipping stays allowed and costs something, and each camp or shrine is worth doing for a reason you can feel at once. Options to offer: A as described; B the other way round (today's guardian, weaker for every area cleared: kinder, but the game is already easy); C leave it until the overworld gives the things uses. The numbers would be first guesses in `src/data/areas.ts`. The automated player does not clear areas: under A its test climb must still pass, or the player must learn to clear some, before this is pushed.
11. **Something made from gathered things that you need in the tower.** The owner went to town "only to repair". Ask: should the workbench make a mending stone from a floor's find (eaten from the belt, it gives back some durability), so gathering answers the one need the climb already has? Or should mending stay the blacksmith's, as the machine's second version assumes ("mending is the blacksmith's")? These two pull against each other: ask, do not build.
12. **Where a new life starts** (the owner, 2026-12-21, `IDEAS_6.md`, "The overworld teaches, the climb tests"): the first levels and weapons in the overworld, which teaches crafting, refining and true monsters through quests; a later incarnation flies through it. Ask about it when V3 stage 3 is planned: it changes the first hour of the game.
13. **The path of ascension, and each ascension harder than the last** (same note). Today ascension is offered the moment the last ruler falls. Ask with stage 7 (the tribulation, D20), or earlier if the owner wants it sooner.

## Part 3: the next big piece, weapons made of parts and the slot machine

**2026-12-22: the owner's brief replaces what was left of this part** (`docs/IDEAS_ARCHIVE.md`, N67; the new order and its questions are at the top of `docs/ROADMAP.md`). Steps 1 to 5 below are built and stay. Step 6 is not built as written: elements come with the brief's step 2 (materials and the blacksmith), after its step 1 (skills and strain). The other machines are parked. It is design-heavy work for Fable; build nothing until the owner says go.

### Read this first: the machine's second version (the owner, after playing, 2026-12-20)

**Step zero is done (task 26, 2026-12-21):** `GameScene.onEvent` hands the rules' `spin` event to the machine's screen (`machineSpun` in `src/game/menus/machineMenu.ts`), the screen no longer watches the weapon's parts, and it forgets everything when a journey starts (`resetMachine`). So `pulls` can be removed without breaking the reels.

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

1. ~~The new spin: stats only, the durability cost, the drop at 0, no mending. The machine screen says what a pull costs in both.~~ **Done 2026-12-21 (Fable; `docs/REVIEW_LOG.md`), with the owner's new rule of that day: a weapon's first pull is free and safe, and so is your first pull at each machine ("C both").** Until steps 3 and 4 exist, a spinning part can still rise a tier by the old chance, so the machine can still improve a weapon; the heat bar and the feature take that over. Machines are rows in `MACHINES` (`src/data/machine.ts`): the owner wants "like 10 different machines", basic ones in the overworld, "super specific and advanced ones" in the dungeons, with "better more interesting games". Build every later step so a second machine is a new row and, at most, a new feature screen.
2. **Done 2026-12-21 (Fable; `docs/REVIEW_LOG.md`).** Spare weapons in the pack: picking up (tap E packs, hold E swaps: the owner's "A"), swapping, the pause screen, the rule on death, the save (`src/sim/spares.ts`; no migration was needed, a save without spares reads as none).
3. **Done 2026-12-21 (Fable; `docs/REVIEW_LOG.md`).** The heat bar, feeding, and the preference (tier only; "leaning" in the code and on screen), with the bar on the machine screen. Heat is kept for the whole life (the owner: "A"). The feature's RULES were built here too, as the True Fire, because a bar that led to nothing was no use: a pull may wake it, each spinning part lands on a tier and takes it if better, and a regular pull no longer raises a tier.
4. **Done 2026-12-21 (Fable; `docs/REVIEW_LOG.md`): `drawFire` in `src/game/menus/machineMenu.ts`; a fate reel takes one part or all (the owner: "A is good for now").** The feature's own screen (its rules exist: `rollSpin` in `src/sim/machine.ts` settles it; today it plays on the machine's reels). The owner: "a more traditional slot machine screen where a certain reel causes one or all of the parts to upgrade". Asked and answered (archive N62).
5. **Done 2026-12-21 (Fable; `docs/REVIEW_LOG.md`).** Traits on parts, with tiers, their reels, and the three new traits (`TRAITS` in `src/data/weapons.ts`; `traitsOf` and `rollTrait` in `src/sim/gear.ts`; `rollTraitSpin` in `src/sim/machine.ts`). A trait is never a higher tier than its part (the owner: "A", archive N63). The weapon's old `slots`, its seals and its old refining are gone; a save from before moves its traits onto its parts (`oldTraits` in `src/sim/save.ts`).
6. ~~With piece C: elements on parts and in preferences.~~ **Replaced 2026-12-22 by the owner's brief (N67): elements are its step 2.** Whether a machine leans toward an element is a question for then.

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
3. ~~The machine, plain.~~ **The rules are done 2026-12-19, with no screen.** `src/sim/machine.ts` (`spinCost`, `upChance`, `downChance`, `rollSpin`, `applySpin`), numbers in `src/data/machine.ts`, tests in `tests/gear-machine.test.ts` ("the slot machine's rules"). The action `{ type: 'spin', locked: boolean[] }` works at the furnace on the weapon inside it, settles at once, and pushes a `spin` event with how each reel landed and whether it was the jackpot. **Nothing in the game sends that action yet**: the old furnace screen is still what the player sees. The owner chose (question 9) that the machine replaces the furnace for weapons only; robes and boots keep the old furnace screen.
4. **The machine, full-screen. A first version is DONE 2026-12-19** (`src/game/menus/machineMenu.ts`; shown by `drawFurnaceMenu` when a weapon is in the furnace; keys through `machineKey`; the HUD is hidden behind it). **Still worth doing, after the owner has tried it and said what they think:** ~~real moving reel strips~~ (done 2026-12-19: the owner chose motion first); the weapon's picture or a symbol on each tile; new sounds of its own (it borrows existing ones); a bigger jackpot moment; screenshots of the up, down and jackpot landings (only "the same tier" has been seen in a screenshot). Ask before adding. The original wording of this step: When a weapon is in the furnace, show the machine instead of the old furnace screen (robes and boots keep the old one; T still switches what is in the furnace). It sends the `spin` action and plays the `spin` event's landings. Keep a way to see the weapon's full card, the price of the pull, and your gems. Its own menu file in `src/game/menus/`. Reels that visibly spin and stop one after another, locked reels clearly marked, a big moment when a part upgrades. New pictures and sounds are painted in code in `src/assets/`. Screenshot every state and look at each one.
5. Only then piece C, elements, with its own questions.

If you are unsure whether a step is going well, stop after step 1: it is useful on its own and changes nothing the owner can see.
