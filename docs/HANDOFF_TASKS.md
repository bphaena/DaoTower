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
- **Do not retune balance numbers on your own** (a task may hand you specific numbers: use exactly those). The owner has someone researching how to balance generated loot and enemies automatically. Until that report is in, leave damage, health and drop numbers as they are unless the owner asks for a specific change.
- Do the tasks in order. If a task turns out bigger or less clear than written, stop and tell the owner instead of guessing. (A set of tasks may say otherwise for a night when the owner is away: Part 1's current set does.)
- **Write an entry in `docs/REVIEW_LOG.md` for every task you finish** (owner, 2026-12-20: "document everything for later review by other models"): what was wrong, what changed, what you tried and dropped, how it was checked, and what was not checked.

## Part 1: small, safe tasks (do these first)

The first thirteen are done (2026-12-20); each is written up in `docs/REVIEW_LOG.md`, and Fable reviewed them the same day.

**This set (tasks 14 to 25) comes from an outside code review** the owner handed over on 2026-12-20. It is saved as `docs/reviews/2026-12-20-outside-review.md`: read its section 2 for the reviewer's own description of each bug (its line numbers are from commit `2349dd1`, so they may be a few lines off now). Fable checked every claim against the code: all are real. The fix to make is the one written **here**, where it differs from the review's.

**How to run this set (owner, 2026-12-20: they are asleep while it runs):**
- Do tasks 14 to 25 in order, one at a time, **without waiting for a go between them**.
- Each task ends with: `npm test`, `npm run build`, `npm run check:browser` (background; read its last lines yourself), a look at any screenshot the task changed, an entry in `docs/REVIEW_LOG.md`, the task deleted from this file, commit, push, then confirm the publish and the beta as `CLAUDE.md` says.
- **Every bug fix comes with a test that fails without the fix.** Say in the review log that you saw it fail first.
- If a task is bigger or less clear than written, or a check will not pass after an honest try: put back that task's uncommitted changes, write what happened in the review log under the task's name, leave the task in this file, and **go on to the next one**. Do not guess, and do not loosen a test to get past it.
- If the browser check fails on a step your task did not touch, find out why before running it again (2026-12-20: it was the test player, a spire caster stepping out of the Frost Seal; the write-up is in the review log). The seed it prints replays the same world.
- Do not start Part 2 or Part 3. Do not release to the main link.
- When all are done or skipped, finish with one plain-language summary for the owner: what each task changed, what was skipped and why, and what you did not check.

### The bugs

14. **One key press must count once** (review bug 1; the worst one). In `GameScene.update` the loop that runs the rules clears the one-shot presses after the first step (`cmd.dash = cmd.parry = cmd.switchWeapon = ...`) but not `cmd.belt`, `cmd.form` or `cmd.skill`. When two steps run in one frame, which happens on ordinary frames, one press of 1, 2 or 3 eats two things; and a potion of another land's blood is asked about by the first step and **confirmed by the second**, so one press wipes the player's blood and true form. Fix: move the clearing into one function in the rules layer, next to `InputCmd` (for example `spendPresses(cmd)` in a new `src/sim/input.ts`, exported through `sim.ts`), which clears **every** one-shot field (`dash`, `parry`, `switchWeapon`, `reload`, `interact`, `art`, `belt`, `form`, `skill`, and empties `actions`), and call it from `GameScene`. Tests: step twice with the same command, calling it between the steps, with a belt key down: one thing is eaten, not two; with a foreign blood potion on the belt: it asks (`bloodAsk` is set) and nothing is drunk; with the form key and the skill key: each happens once.

15. **Spins in town must save** (review bug 4). `case 'spin'` in `src/sim/interact.ts` takes gems and changes parts but never pushes `{ type: 'save' }`, unlike every other town action (`done()` there). So closing the tab loses a jackpot, or gets the gems back after a bad spin. Fix: push the save event when `w.floor.def.kind !== 'fight'`, as `done()` does. Test: a spin in the overworld leaves a save event; a refused spin (no gems, every reel locked) leaves none.

16. **Fire Lotus must be able to grow** (review bug 3). A shot that explodes (`pr.explode > 0`) ends at `endProjectile` before `practise`, the crit bonus and life drain are reached (`stepProjectiles` in `src/sim/combat.ts`), and `explodeAt` in `src/sim/core.ts` hurts enemies with none of them. So Fire Lotus can never gain proficiency or bond, its skill never opens, and Insight and Life Drain on it do nothing. Fix: give `explodeAt` an optional last argument (the shot's `critBonus`, `lifesteal` and the weapon it came from), passed only from a player's exploding shot; other callers stay as they are. With it: every enemy the blast hurts is hurt with the crit bonus; **once per blast** that hurt at least one enemy, the weapon is practised (`practise(w, owner, gear, anyOfThemDied)`) and life drain heals once. (Once per blast, not once per enemy, is Fable's call so that a blast weapon does not level or heal several times faster than the others. Write it in `docs/DECISIONS.md` as a call for the owner to see.) A parried shot keeps today's rule (no crit bonus, no life drain). Tests: Fire Lotus hits gain proficiency and bond; a blast over three enemies practises once; Life Drain on it heals; Insight on it raises its crit chance (follow how the existing crit tests do it).

17. **A better Handle or Grip must do something** (review bug 2). In `effectiveStats` (`src/sim/gear.ts`) a part's rarity multiplies damage, fire rate and magazine size, but never **reach** or **knockback** (a melee weapon's Handle carries both, and nothing else) nor **recharge time** (a ranged weapon's Grip). A Dark Matter Handle is worth exactly a Grey one. Fix, with these numbers, which are Fable's first guesses for the owner to tune (this is the one place in this set where new balance numbers are allowed; add them to `GEAR_TUNING` in `src/data/balance.ts`, each with a comment, and list them in `docs/DECISIONS.md` and `docs/HOW_IT_WORKS.md`):
    - reach: times `1 + (mult('magSize') - 1) * 0.15` (Gold +11%, Dark Matter +32%), melee only;
    - knockback: times `1 + (mult('reloadTime') - 1) * 0.25` (Gold +19%, Dark Matter +53%), melee only, as the roll is today;
    - recharge time: **divided** by `1 + (mult('reloadTime') - 1) * 0.25` (Gold 16% quicker, Dark Matter 34% quicker), ranged.
    A weapon from before there were parts (no `parts`) reads every line at its own rarity, so old weapons get the same help: say so in the review log. Tests: for every weapon base, raising each one of its parts from Grey to Gold, alone, makes at least one fighting number better and none worse; a weapon with all Grey parts has exactly the numbers it has today. The automated player (`tests/bot.test.ts`) must still pass: if it does not, find out why before touching it.

18. **Demon Form's fire must count as yours** (review bug 6). `stepBlood` in `src/sim/forms.ts` passes `null` as the attacker when a burn ticks, so an enemy that dies of the burn gives no kill, no Battle Momentum and no Fortune bonus. Fix: `formHit` remembers who lit it (`e.burnBy = p.id`, a new optional field on `Enemy`; enemies are never saved), and `stepBlood` hurts with that player if they are still in the world. Test: an enemy finished by the burn raises that player's `kills`.

19. **An echo's rarity must match its parts** (review bug 7, **the rarity part only**). `echoOf` in `src/sim/gear.ts` lowers `c.rarity` by two and each part by two separately, so on a weapon of mixed parts the two can disagree (Grey, Red, Gold: the weapon says Grey, its parts average Blue). Fix: after lowering the parts, when the weapon has parts, set `c.rarity = overallRarity(c.parts)`, **before** the line that cuts its inscription slots to the rarity's count. **Do not reset its bond (`aff`) or its parts' `pulls`**: whether an echo keeps its bond is a question for the owner (Part 2), and `pulls` goes away with the machine's second version. Test: echoes of several mixed-part weapons always have `rarity === overallRarity(parts)`, and an echo of a weapon without parts is as before.

20. **An emptied vault must not pay again** (review bug 8). On a floor you have walked back down to (`f.again`), `loadFloor` in `src/sim/world.ts` opens every chest but leaves the vault's area untouched and shut, so killing the champion and walking to the door "clears" an empty vault: clear XP and `w.run.areas++` for nothing. Fix: on such a floor a vault area starts open and cleared (door tiles opened, `doorOpen`, `state = 'cleared'`), with no XP, no `run.areas` and no event, the way `src/sim/trials.ts` treats a puzzle room there. The champion then gives no key (the code already checks for a shut vault). Do **not** change what champions on such floors count for: that is a question for the owner (Part 2). Test: on a floor entered again, the vault is cleared and open from the start, and walking through it changes neither `run.areas` nor XP; on a first visit everything is as before.

21. **Iron Leg's longer kick must reach trees and stones too** (review bug 9). In the kick code of `src/sim/player.ts`, `meleeHit` gets `k.range * ironlegRange` but `shakeScenery` and `kickStone` get the bare `k.range`. Fix: work the range out once and give it to all three. Test: with Iron Leg boots, a fruit tree standing between the plain range and the longer one is shaken; without them it is not.

22. **A save with an unknown trait must not crash a menu** (review bug 10). `validGear` in `src/sim/save.ts` accepts any string as a trait; a trait name the game does not know then crashes where its name is looked up (`TRAITS[t].name`). The machine's second version will rename and add traits, so this will happen. Fix: **do not reject the save and do not drop the weapon** (the review suggests failing validation: that would lose the player's weapon or their whole save). Instead, where a loaded weapon is cleaned up, turn a trait the game does not know into an empty slot (`null`), keeping the slot. Test: a save holding a weapon with a made-up trait loads, the weapon is there, that slot is empty and its other traits are kept.

### Housekeeping (no change to the game at all)

23. **Split `tests/sim.test.ts`** (3,566 lines, one file, so nothing runs side by side; it already timed out one publish). Move its `describe` blocks into files by subject, for example `tests/core.test.ts`, `tests/floors.test.ts`, `tests/gear-machine.test.ts`, `tests/stage2.test.ts` (gathering, belt, crafting, blood, forms, puzzle rooms), `tests/mastery.test.ts`, `tests/save.test.ts`, with the shared helpers (`run`, `reach`, `FLOOR_TEST_TIME` and the like) in one `tests/helpers.ts`. **No test is changed, added or removed**: write down the number of tests before (`npm test` prints it) and show it is the same after. Update the `tests/` line in `CLAUDE.md` and anything in the docs that names `tests/sim.test.ts`. Put the before and after running times in the review log.

24. **The browser check in parts** (it takes 10 minutes, and every small change pays that). Add `DST_ONLY=<part>` beside `DST_SEED` (an environment variable, read at the top of `scripts/browser-check.mjs`): with it, the check starts a game the short way and plays only that part. Parts to aim for, at the script's own section headings: the title and overworld; the first floor's fights and gear; the tower's lands; stage 2 (gathering, belt, crafting, blood, puzzle rooms, rich ground, awareness); the machine; ascension and the Heavenly Realm. Rules: with no `DST_ONLY` the check does **exactly** what it does today (same steps, same checks, same screenshot names); a part run prints, first and last, that it was a part and that a part is not enough before a push; an unknown part name stops with the list of names. A part needs whatever earlier parts left behind (a weapon, a level, a place): set that up through the test hooks at the start of the part, do not weaken a check to make it stand alone. It is fine if only some parts can stand alone at first: say which in the review log. Add the command to the working notes in `CLAUDE.md`. **If making the parts independent means rewriting large pieces of the script, stop this task, write down what you found, and leave it for Fable.**

25. **Tidy two out-of-date documents.** `docs/V3_PLAN.md` still opens by saying stage 2 has its go and its questions come first: stage 2 is built and played. `docs/ROADMAP.md` carries a long "Earlier" section that says the owner has not played stage 2. Bring both status lines up to date and cut the "Earlier" section down to a short record of what was built when (keep every owner quote and every open question; lose nothing that is not written elsewhere: check `docs/CHECKLIST.md` and `docs/DECISIONS.md` before deleting a line).

(Kept back from this set, for Fable: the review's bug 5, the machine's screen, is the first step of Part 3. Moving the HUD and camera drawing out of `GameScene.ts` is on the roadmap after this set.)

## Part 2: questions still owed to the owner (ask, one at a time, in this order; build nothing unasked)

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

## Part 3: the next big piece, weapons made of parts and the slot machine

### Read this first: the machine's second version (the owner, after playing, 2026-12-20)

**Step zero, before anything else here (outside review, 2026-12-20, bug 5; checked by Fable):** `src/game/menus/machineMenu.ts` keeps `locks`, `pending` and `fx` as module-level variables (they outlive a new game) and learns that a spin happened by watching `q.pulls` and `q.rarity` change, instead of reading the `{ type: 'spin' }` event the rules already send. The second version removes `pulls` and stops regular spins changing rarity, so that watching will stop working. First make `GameScene.onEvent` hand the `spin` event to the machine's screen, drop the polling, and reset the screen's state when the scene is created.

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
