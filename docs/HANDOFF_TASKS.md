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

## Part 1: small, safe tasks (do these first)

Each one is independent. Each ends with tests, build, browser check, a look at the screenshot, commit, push.

1. **The skill name floats on top of the form label.** When C is pressed while transformed, the floating skill name (`case 'skill'` in `src/game/GameScene.ts`, drawn at `ev.y - 84`) overlaps the "ORC FORM 9s" label over the player's head (drawn at `p.y - 108`). Move the floating name so the two never touch. Check: `scripts/shots/*weapon-skill.png`.

2. **Show all proficiencies on the pause screen.** The HUD only shows the kind of weapon in your hands. On the pause screen's YOUR GEAR tab (`src/game/menus/pauseMenu.ts`), add a compact list: every kind of weapon the player has practised (`p.prof`), its proficiency level (`profLevel`), a small progress bar (`profAlong`), and its skill's name, greyed out below proficiency 3 (`MASTERY.skillAt`, `SKILLS` in `src/data/mastery.ts`). Also show the bond level of each held weapon (`affinityLevel`). Nothing may overlap what is already on that tab: take a screenshot with at least six kinds practised (set `p.prof` in the browser check, as the existing steps do) and look at it.

3. **The pause screen's true monster line shows the base numbers.** A true monster who has drunk elder blood has stronger always-on bonuses (`tier2` and `stat()` in `src/sim/blood.ts`), but the pause screen's form line prints the plain text from `FORMS[...].stats`. Make it show the real, boosted numbers. Check: `scripts/shots/*pause-elder-blood.png`.

4. **Screenshots nobody has looked at yet.** Add browser-check screenshots for, and then look at: (a) the big warden room after a puzzle is solved (one per puzzle kind already exists: check the room is drawn whole and the warden and chest are inside it); (b) Twin Daggers in hand while holding attack, showing the yellow stamina bar and the WINDED state; (c) the "GIVE UP YOUR BLOOD" banner (`*blood-ask.png`): its second line was shortened after the last screenshot. Fix anything that overlaps or runs off screen.

5. **`docs/CHECKLIST.md` is behind.** Bring it up to date with what was built on 2026-12-19 (everything listed in `CLAUDE.md` under "Changed 2026-12-19" and the proficiency piece). Do not invent design item numbers: add the new things under a clearly labelled "Added from the owner's play, 2026-12-19" heading.

6. **A test that a typed seed really gives the same world.** In `tests/sim.test.ts` there is a describe for the test rules and seeds. Add: two worlds made with the same seed have the same land order and, for three floors, identical tiles, the same hidden market position and the same puzzle kind; a different seed differs.

## Part 2: questions still owed to the owner (ask, one at a time, in this order; build nothing unasked)

1. Gathering: the owner "gathered and didn't use anything", and went to the overworld only to repair. Ask what would make gathered things worth using. Offer two or three concrete options with a recommendation (for example: recipes that fix a problem you have right now, such as a durability stone; a hint on screen when you can craft something; ingredients needed by the slot machine).
2. The owner said the control scheme will "lean something moba adjacent". Ask what that means for today's keys before changing any: still WASD and mouse aim with skills on keys, or click to move?
3. Balance of the top rarity ("I find a red sword roll perfects and I just cut through everything"; "Idk about how to balance it"). Wait for the research report, then bring its recommendation to the owner as one question.
4. The older open questions listed in `docs/ROADMAP.md` (items 4 and 5) and the unanswered ideas in roadmap item 6 (alt fires beyond the sword's, the held dash, where the magic system fits).

## Part 3: the next big piece, weapons made of parts and the slot machine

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
