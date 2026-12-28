# V3 plan — The overworld and its people

**2026-12-23: the owner handed over a plan for the overworld, made with the outside reviewer (`docs/IDEAS_ARCHIVE.md`, N101 to N103): a design of nineteen items and an engineering plan of twelve rules and six phases. It is written down whole in section 9 below, with what was checked against the code and the questions it raises. It is not yet approved piece by piece, the owner has not said that it replaces stages 3 to 7 below, and nothing of it is built. Step 3 of the push comes first, and the owner has changed it (N101): the in-game wiki is its first step, and the bloods stay as they are.**

**2026-12-22, the owner's brief (`docs/IDEAS_ARCHIVE.md`, N67): the overworld (stages 3 to 5 and 7 here) starts when a last push on loot and crafting is playable** (skills and strain; materials, the blacksmith and elements; bloods and the checks: top of `docs/ROADMAP.md`). The brief also says where the overworld is heading: "Villages farm (all materials) -> cities craft -> kings fight", two kingdoms with border villages that can change hands, resource nodes, wild forests and mountains with caves, and two stories (your ascension, and the struggle of the two kingdoms). **This plan has not been rewritten for it.** Stage 3 below still describes one city with a castle (C8): ask the owner when the overworld starts.

**Status (2026-12-21): stages 1 and 2 are built and on the beta, and the owner has played both.** Stage 1 (2026-12-18; the owner keeps both floor styles) and the hidden market the owner agreed to; stage 2 (2026-12-18 to 19: gathering, the pack, the belt, the workbench, the way back down, monster blood and the five forms, puzzle rooms, elder blood), played by the owner on 2026-12-19. Before stage 3 the owner asked for three pieces, in this order: proficiency, affinity and weapon skills (built), weapons made of parts with the first slot machine (built; its second version is next), then elements (not started). **Stages 3 to 7 are not started, and each still waits for its own go.** `docs/ROADMAP.md` has the order.
Written 2026-12-18 by Claude. Reviewed the same day by the outside reviewer (AGY); the owner handed the review over and this version includes it. What the review changed is listed in section 8.

Everything in "What V3 is" comes from `GAME_BRIEF.md` (D numbers) or from what the owner said on 2026-12-18. Everything in "How I propose to build it" is Claude's proposal and can be changed. Where the design does not say, the gap is listed under "Questions" and is **not** filled in here.

---

## 1. What V3 is

From the brief, section 4: V2 plus

| Item | What the owner said |
|---|---|
| D11 | "a basic over world with a city I can enter with a castle, a few small villages, a few small resource plots". Not so dynamic, not so crazy. |
| D12 | A basic economy: resources are farmed in the villages and refined in the city. The castle is "the ultimate final resource sink". |
| D13 | Cities and villages start small. As you climb, new plots open, allowing more buildings. "Player demand will be 50% of what determines what gets built with the other 50% being the market and the necessity of things." |
| D14 | You can buy buildings, destroy and rebuild them, or redecorate and use them as they are. |
| D15 | Crafting and farming, as part of the "Stardew loops". |
| D26 to D28 | NPCs are basic sprites you hire into a role: a companion in the climb, or an employee who mines, collects or refines. Companions can never out-scale you, but scale with you to an extent when given items and training. |
| D17, D18 | Wild segments, first versions. After you clear a theme the overworld grows a sealed-off section modelled on it, with enemies and other things, much smaller, that refreshes every overworld year. You start with one wild segment for farming. You can bring NPCs there to train them, or send them to collect resources. |
| D19 | Basic changes to the overworld between crawls. |
| D23 | A handful of handmade stories. |
| D25 | Simple time: each cleared theme advances one year. |
| D20 | After the last theme, a tribulation opens the way to ascension. |

Added by the owner on 2026-12-18:

| Item | What the owner said |
|---|---|
| Floor overhaul | Enemies "aren't just randomly around a floor but clustered in a few key areas", and floors need "a bit more to do aside from get stuck on walls and run around blowing up small groups on enemies for little to no reason". Deferred to V3 as a full overhaul, so floors can host more complex activities. |
| Carried feedback | Bosses "could be a bit harder". Parry is "still a bit broken", to revisit later. House furniture "feels useless". The difficulty settings make less sense with no way out of a land. |
| Stories, long term (through the review) | Stories should one day grow out of small rules of the form "X wants Y, so X does Z". Dialog starts as a large set of options written ahead of time. Neither is built in V3; V3 only shapes its story data so they can plug in later (stages 5 and 7). Logged in `IDEAS_6.md`. |

**Not in V3** (said by the owner): families, marriage, bloodlines, aging and heirs (the social simulation); AI dialog; the bigger dynamic overworld; mystery floors; everything marked #6; stories that write themselves. Also not in V3 unless the owner moves them: a full inventory system, loot made of parts, going back to cleared floors mid-climb, people inside the tower.

---

## 2. The honest size of it

V3 is several times larger than V2. V2 added content to systems that existed. V3 adds whole systems that do not exist yet: a multi-area overworld, resources, crafting, farming, buildings, an economy that runs by itself, hired people with jobs, companions that fight, wild areas, stories, and a new kind of tower floor.

So I propose building it in **seven stages**. Each stage ends playable, tested, on the beta, and reported to the owner, who says go before the next one starts. Any stage can be released to the main link by itself. If the owner tires of V3 partway, what exists still works.

---

## 3. The stages

### Stage 1 — Floors worth exploring (the floor overhaul) — BUILT

Built as written below. What exactly was built, with every number, is in `docs/HOW_IT_WORKS.md` under "The tower". Judgment calls are in `docs/DECISIONS.md`.

First because it is the owner's loudest complaint, it touches the part of the game played most, and resources (stage 2) need somewhere to be found.

- **Places, not scatter.** A floor is built from a few **key areas** joined by roads: for example a camp, a shrine, a nest, a ruined hall, a locked vault, an arena, plus the guardian's chamber. Each land has its own set. Enemies live in those areas, not spread evenly. Between them the land is quiet, with a few wanderers.
- **Each area is a hand-designed layout, not a circle of enemies** (from the review). An area template is a small grid written as data: its walls, cover, props, where its enemies stand, where its chest goes. The floor builder stamps a handful of them onto the floor. This is what makes a camp look like a camp.
- **Wide, visible roads** (3 to 4 tiles) join the areas and the guardian's chamber, so you follow the land and do not wander blind. The road tile already exists (the town uses it).
- **Spots for resources are in the templates from the start**, even though resources arrive in stage 2, so stage 2 does not have to redo the floor builder.
- **The minimap shows the areas** with a simple icon each: not yet found, found, cleared.
- **Something to do in each area.** A small menu of activity kinds, data-driven so lands can mix them: clear a camp to open its chest; survive an ambush; break a seal by defeating its keepers; a locked vault whose key is held by a champion; an optional elite.
- **A reason to do them.** Clearing areas is what gives resources, chests and champions. The guardian's chamber stays the way up.
- **The hook for stories.** Each area has an id and a state (untouched, entered, cleared). Stories in stage 7 attach to those.
- **Bosses "a bit harder"** (the owner's answer, 2026-12-18: "A and C, add respawns of guards at 50% hp or something, I clear them super fast and then forget they were ever there. Throw in some more interesting patterns and make it so bosses and enemies in different areas are different to fight."):
  - a new attack for each kind of guardian, and guardians hit harder. No more health.
  - a guardian with guards calls them back when it falls to half health.
  - each land fights differently: its enemies and guardians carry that land's own twist, and each key area has its own mix of enemies. (Claude read "different areas" as both the lands and the key areas inside a floor. To confirm when the owner plays it.)

- **Two styles of floor, side by side, as a trial** (the owner, 2026-12-18: "Can we do some in this style and some not and take the feed back on them to tell us which is correct?"):
  - **Natural floors:** the caves, pools and open ground the floors have now, with the areas stamped into them and roads between. Proposed for the outdoor floors of each land (the wilds, the outskirts, the tunnels).
  - **Room floors:** made only of hand-designed rooms joined by corridors, in the style of Enter the Gungeon and Hades. Proposed for the built places (the cities, palaces and halls).
  - Every land gets at least one of each, so the owner meets both in any climb. Which style a floor uses is one word in that floor's data, so any floor can be switched in a minute.
  - Both styles use the same area templates, activities and area states. Only how the areas are joined differs.
  - At the end of stage 1 the owner plays both and says which is right: one, the other, or the mix kept for good. That answer is recorded and the losing style is removed or kept accordingly.

Code: `src/data/areas.ts` (the area templates and each land's set), `src/sim/areas.ts` (area state and activities), a rewrite of the layout part of `src/sim/map.ts`. Enemy placement moves out of `world.ts` into `areas.ts`.

### Stage 2 — Resources, an inventory, and crafting

- **From the owner after playing stage 1 (2026-12-18):** the maps still lack "A reason to be a floor other than clearing it", which would also be a reason to go back to a floor. And: "when are we adding consumable like food (for healing) or qi fruits (for buffs and qi refills)?" Both belong here. Plan the things to gather with going back in mind.
- **From the owner with the go (2026-12-18):** guardians drop monster blood potions ("Blood of the demon tier 1", then tier 2 from the next guardian...). Each is a floor buff; drink a land's whole set in a row and you become "True [monster name]": an ability and some stats, buffs and drawbacks. One at a time for now. The tier 2 form needs each potion combined with something found only on that floor. The owner's words are in `IDEAS_6.md`. This is the first piece of the magic system and a reason to refight floors.
- **Changed by the owner the same day:** a potion's buff is a "theme buff" that never goes away, not a buff for one floor. Tier 2 potions are gated behind something only the True Monster ability lets you do, so tier 1 is always finished first. The buff works everywhere: a little stats plus a big bonus against that land's own kind of enemy; on becoming the True Monster, better stats and a smaller bonus against that kind. Later it also changes resistances and weaknesses. The True Monster needs the complete set of a land's potions, in any order. Tier 2 will be gated by an easter egg and/or crafting (undecided). The True Monster ability is a quick transformation into that land's alt form, on a key. The five forms are approved as a starting point (listed in `docs/DECISIONS.md`). Enemies are to be buffed to compensate, the best loot locked behind fights that need the buff, a land's first potion far weaker than its last, and the game still clearable without potions. Maybe later: potions gated by stories (stage 5).
- **Going back down (owner, 2026-12-18: "A"):** each floor's arrival pad leads back to the floor below. A floor you return to has its guardian and its things to gather again, but not its chests. This is the "reason to go BACK and revisit a floor", and what makes refighting a guardian for its potion possible. It moves "going back to cleared floors mid-climb" into V3.
- **Puzzle rooms (owner, 2026-12-19: "A) but throw in extra stuff too maybe pull some classic puzzles out of older games"):** built. About one floor in three hides a room opened by a puzzle (braziers to light, chimes to repeat, rune tiles, a sliding stone); inside, a very strong warden guards a chest better than the floor can drop. These are the hard, good-loot fights of a first climb that the owner wanted kept out of the way.

- **Menus first.** The game's menu toolkit (`src/game/ui.ts`) can draw text, bars, boxes and buttons, and nothing else: no scrolling lists, no text that wraps. Stages 2 to 7 add about eight menus that need those. So stage 2 starts by adding scrolling lists, tabs and wrapped text once, for every later menu to share.
- **Decided (question 7): the game's own toolkit is extended; no web-page menus.** The owner: "Yeah you're probably right, just really think about this one before locking it in and make sure we can change it later without breaking things." So it is built to be swappable, by three rules:
  1. **A menu only says what is in it.** It hands the toolkit its rows, tabs and text and is told what was clicked. It never touches the drawing engine or pixel-level layout of a list itself. (Checked: today's menus already work this way; none of them touches the engine directly.)
  2. **What a menu remembers** (which tab, how far it is scrolled, what is selected) lives with the menu, not inside the drawing.
  3. **Everything a menu does** goes to the rules as an action, as now. No menu changes the game directly.
  With those three, swapping to web-page menus later, or adding controller support, means rewriting the one toolkit file, not the menus and not the rules. The new pieces are built and proven on the pause screen (which already has tabs) before the pack menu uses them.
- **Resources.** Each land has its own (the owner: "every floor should have unique resoruces"). They come from areas, chests, and things you can hit ("kicking demon trees should drop demon fruits").
- **A pack.** Resources need somewhere to go, so V3 needs a first inventory: stacks of resources and consumables. This is smaller than the "better inventory system" the owner described, and is a step toward it. See question 4.
- **A belt for fights** (from the review). Number keys only work inside menus today, so there is no way to drink something mid-fight. Two or three belt slots on keys 1, 2 and 3 while playing, shown on the screen beside the dash, parry and kick markers.
- **Crafting.** A workbench in the overworld: recipes turn resources into consumables (healing, qi, short buffs) and into materials. Recipes are data.
- **What a death does to the pack** is question 6.
- **The furnace is not replaced.** Loot made of parts stays where the owner put it ("eventually").

Code: `src/data/resources.ts`, `src/data/recipes.ts`, `src/sim/inventory.ts`, `src/sim/crafting.ts`, `src/game/menus/packMenu.ts`, `craftMenu.ts`, and the additions to `src/game/ui.ts`. `InputCmd` gains the belt keys.

### Stage 3 — The overworld (D11, D19, D25)

- **Several areas you walk between:** the city (with a castle you can enter), two or three small villages, and resource plots (field, mine, wood). The current one-screen town becomes the city's market square, with the tower gate beside it.
- **Travel** is on foot between neighbouring areas, through gates at the edges, the same way you enter your house now.
- **A signpost at each gate** (from the review) lets you jump straight to any area you have already walked to, so the fifth visit to town is not a long walk.
- **Nothing is forgotten when you leave an area.** Today a place is rebuilt from scratch each time you enter it. Buildings, plots, crops and people are kept on the run, not on the place.
- **It changes between crawls (D19, basic):** each year, a few things differ: a building finished, a plot opened, a stall with new stock, a villager with something new to say.
- **Time stays simple (D25):** one year per land cleared.

Code: `src/data/overworld.ts` (areas, links, what stands where), `src/sim/overworld.ts`. `Location` gains an overworld area id.

### Stage 4 — The economy, town growth and buildings (D12, D13, D14)

- **A small economy that runs by itself.** Villages produce raw resources. The city refines them. Stock and prices follow supply and demand. The castle buys up the surplus (the "final resource sink").
- **How often it runs is question 10.** The review found a real problem: a year passes only when a land is cleared, so a whole life has four or five years in it. If crops and workers only pay out once a year, that is four or five harvests in a life.
- **Growth (D13).** Each year a few plots open. What gets built is decided half by what the player bought and used (Q12's default) and half by what the market is short of.
- **Owning buildings (D14).** Buy one, use it, redecorate it with the furniture system that exists, or knock it down and build something else on the plot. A building you own gives you its output or its service.
- **Farming (D15).** A plot you own: plant, wait, harvest. The "Stardew loop" at its simplest.
- This is also where **furniture gets a use** (the owner: it "feels useless"), **starting with your own house**: for example a bed that leaves you rested, an incense burner, a weapon rack that makes repairs cheaper. Pieces in other buildings you own give those buildings small bonuses. See question 13.

Code: `src/data/buildings.ts`, `src/data/economy.ts`, `src/sim/economy.ts`, `src/sim/buildings.ts`, `src/sim/farming.ts`. The tick is a pure function of the run's state and seed, so it can run on a server later.

### Stage 5 — People you hire (D26, D27, D28)

- **NPCs are simple:** a look, a name, a level, a role, a wage.
- **Named people carry four extra facts from the start** (from the review): which side they belong to, what they want, how they feel about you, and a few yes/no flags. In V3 only the stories read these. They are there so that later "X wants Y, so X does Z" rules have something to work on.
- **Employees** work a plot or a building you own: they mine, gather, or refine. Their output arrives with the tick from stage 4.
- **Companions** climb with you. They start from the ally code that Bone Call has, with gear slots and a level. They can never be stronger than you (a hard cap tied to your level), and they grow when you give them gear and training.
- **What the Bone Call code lacks, and stage 5 must add** (the review found these; all checked in the code):
  - **Finding their way.** Skeletons walk in a straight line and get stuck on walls until they are far enough away to be teleported. Companions use the same path-finding the enemies use.
  - **Getting into the guardian's chamber.** When the door seals, players left outside are pulled in. Allies are not. Companions must be.
  - **Health.** Skeletons have only a timer. Enemies never attack them. Companions need health, enemies that will fight them, and a "down" state.
  - **Coming with you.** Allies are wiped whenever a new floor loads. Companions must come along, and be saved.
- **If a companion falls** in the tower: see the questions.

Code: `src/data/npcs.ts`, `src/sim/npcs.ts`, `src/sim/companions.ts`.

### Stage 6 — Wild segments (D17, D18)

- **The starting wild segment** is in the overworld from year 1: a small, sealed area with weak enemies and basic resources, for farming.
- **Each land you clear** adds a wild segment modelled on it: a small floor built with stage 1's areas, at that land's level, with its resources.
- **They refresh every overworld year.**
- **You can bring companions** to train them, and **send employees** to gather there.
- **A wild segment is its own kind of place** (from the review), separate from the tower. Clearing one never counts as clearing a land and never opens ascension.
- **Dying there is question 18.** You can walk out of a wild segment, which you cannot do in a land, so the tower's death rules do not carry over cleanly. One thing to solve whatever the answer: on Hard, gear dropped at a death is only remembered for the floor you are standing on. In a wild segment it has to be remembered after you leave.

Code: `src/sim/wild.ts`, reusing the floor builder. `Location` gains a `wild` kind.

### Stage 7 — Stories and the tribulation (D23, D20)

- **A handful of handmade stories:** three to five, each a short chain of steps (talk to someone, bring something, clear an area, make a choice) with a reward: exclusive gear, a companion, a building, or a position. The owner's example of helping the king is the model.
- **Written as data**, with all dialog written ahead of time (no AI dialog; that is #6 and needs a server).
- **One shape for every conversation** (from the review): when it can happen, what is said, the choices offered, and what each choice changes in the world. The stories run on that and on the four facts from stage 5. No story writes itself in V3. The shape is chosen so that later, wants that turn into actions, and an AI that picks among written options, can use it without stage 7 being rebuilt.
- **The tribulation (D20):** after the fifth ruler, a final trial opens the way to ascension. What it is, and whether it replaces or adds to what opens ascension now, is **C14** and must be asked, not assumed.
- **The life record** gains room for Influence deeds beside Combat Power deeds (the owner's two pillars), so stories and buildings can count toward the true form later. V3 only records them; what they are worth is a later decision.

Code: `src/data/stories.ts`, `src/sim/stories.ts`, `src/sim/tribulation.ts`.

---

## 4. Rules for all V3 code

Carried from the code review and the brief:

- Four layers stay apart: numbers and content in `src/data/`, rules in `src/sim/`, pictures and sounds in `src/assets/`, drawing and input in `src/game/`.
- **Every new system is its own file.** Nothing new goes into `sim.ts`, `world.ts` or `GameScene.ts` beyond a call to the new file.
- No new `w.players[0]` shortcuts. Who owns what is explicit: buildings, hired people and the pack belong to the **world's run** or to a **player**, and the code says which.
- All new state is plain JSON on `Run` (or `Player`).
- **Saves never break, from stage 1 on** (from the review; the first plan only mentioned this at stage 3). Every stage that adds saved state raises the save's version number by one and adds one upgrade step. A test loads a saved game from every earlier version, V2.1 and each earlier V3 stage, and checks it carries on.
- The tick and every random choice use the world's seed. No clocks, no `Math.random` in the rules.
- New lands, areas, resources, recipes, buildings, NPC roles and stories are **data**. Adding one must not need new rules code.
- Each stage adds rules tests, extends the automated player enough to prove nothing can leave you stuck, and extends the browser check.
- **The browser check is split into parts** (from the review) before it grows: it takes about ten minutes already. Each part can run alone while building; all of them run before anything is called done.
- `docs/CHECKLIST.md`, `DECISIONS.md`, `ROADMAP.md` and `HOW_IT_WORKS.md` are updated at the end of every stage.

## 5. What could go wrong

- **Size.** The stages are the answer. Each is useful alone.
- **Floors turning back into boxes.** The owner's first complaint about floors was "a box that I was hunting for inside another box". Floors made only of rooms and corridors could bring that back. Stage 1 builds both styles so the owner can judge by playing.
- **Two floor styles cost more than one.** About a third more work in stage 1's floor builder, and both must be proven never to leave you stuck. Accepted, because guessing wrong would cost more.
- **The economy feeling like a spreadsheet.** The brief says the player should only see it "if the player even cares to look deep enough". So it stays small and shows itself through prices, stock and what gets built.
- **Too few years in a life** for farming and workers to matter. Question 10.
- **Companions trivializing fights,** as the arts nearly did. The hard cap and a small party size are the guard. Expect a tuning round.
- **Bigger worlds, longer runs.** A climb is already long. The overworld adds time between lands. The signposts in stage 3 are the first guard. Worth watching from stage 3 on.
- **Balance has never been tuned by a person end to end.** V3 adds more to balance. A tuning pass after stage 5 is planned.
- **Art volume.** Every new place, building, resource and person needs a picture, all drawn in code. They will be simple.

---

## 6. Questions for the owner

Asked **one at a time**, each when its stage is reached. Defaults are what Claude would do if told "use your judgment"; none is decided.

**Before stage 1**

1. **Stage order.** *Settled by the review, which says to keep it:* floors, resources and crafting, overworld, economy and buildings, hired people, wild segments, stories and the tribulation. The owner can still change it.
2. **How are the hand-designed areas set into a floor?** *Answered 2026-12-18: build both and compare.* Natural floors with areas stamped in for the outdoor floors, room-and-corridor floors for the built places, at least one of each in every land. The owner picks after playing stage 1. **Picked 2026-12-18: keep both. "it's def better with variety".**
3. **"A bit harder" bosses.** *Answered 2026-12-18:* new attacks and more damage, guards that come back at half health, more interesting patterns, and lands and areas that fight differently. No more health.

**Stage 2**

4. **How much inventory?** Default: a simple pack for resources and consumables only; weapons and armour keep their four slots and storage. The full inventory the owner described waits. **Answered 2026-12-18: "The simple pack is fine for now."**
5. **Where does crafting happen?** Default: one workbench in the city, more recipes as the city grows. **Answered 2026-12-18: one workbench in the town ("A").** Craft spots inside the tower can be added later.
6. **What happens to your pack when you die,** on Normal, Hard and Hardcore? (New, from the review.) No default: the brief only speaks of gear. **Answered 2026-12-18: it follows the gear rule ("B").** Normal: kept. Hard: left where you died with your gear. Hardcore: gone with the journey.
7. **How the new menus are built.** *Answered 2026-12-18: the game's own toolkit, built so it can be swapped later* (the three rules in stage 2).

**Stage 3**

8. **C1 / D8:** is the overworld one place you return to between lands, as now? (Older notes say a safe floor every ten floors.) Default: as now.
9. **Does the house move** into the city, or stay where it is? Default: it becomes the first building you own.

**Stage 4**

10. **How often do crops and workers pay out?** (New, from the review.) Only when a year passes, which is four or five times in a life, or also on something smaller, such as a season that passes each time you clear a wild segment or a tower floor? It must be tied to something you do, so that resting cannot print money. No default: this changes D25.
11. **Q12:** "player demand" means what you buy and use most, not a menu where you ask for buildings. Confirm?
12. **What does the castle give back** for what it takes in? The brief only says it is the final sink.
13. **What should furniture do?** Default: small bonuses, in your own house first, then in other buildings you own.

**Stage 5**

14. **What happens to a companion who falls** in the tower? Does the difficulty box apply to them?
15. **How many companions at once?** Default: one, a second later.
16. **Paid how?** Default: a wage in gems each year.

**Stage 6**

17. **The starting wild segment:** what is in it? The brief says only "for farming".
18. **Dying in a wild segment:** the same rules as the tower, Hardcore's permadeath included? (New, from the review.)

**Stage 7**

19. **C14:** what opens ascension: the tribulation alone, or the tribulation plus something else?
20. **What is the tribulation?** A fight, a trial, a choice?
21. **Which stories?** The owner's example is helping the king. Three to five are needed.

**Any time**

22. **The difficulty settings** "make less sense with no way out". A way to leave a land partway, or a different meaning for the settings? (Asked on 2026-12-18, not yet answered.)
23. **C13** (do later lives count by order or by quality?) is still open. V3 does not depend on it.
24. **Where does the first piece of the social simulation go?** The owner: "whenever we add families and generations". Not V3 unless the owner says so.

---

## 7. What "done" means for V3

- Every row in the first table of section 1 is playable.
- A V2.1 save loads and carries on, and so does a save from every earlier V3 stage.
- The automated player can still finish a world, and one that plays carelessly still cannot get stuck.
- Tests, the build and the browser check pass, and the beta has been checked live.
- The owner has played it and said so.

---

## 8. What the review changed (2026-12-18)

Every claim in the review was checked against the code at `e6b7da0` before it went in.

| Review point | In the plan as | Checked |
|---|---|---|
| A. Hand-designed areas, wide roads, resource spots, minimap icons | Stage 1 | The road tile exists and only the town uses it. |
| B. A belt for consumables; the pack on death | Stage 2, question 6 | True: number keys only act inside menus. |
| C. Save upgrades from stage 1 | Section 4 | True: the save is at version 2 with one upgrade step. |
| D. Menus need scrolling, tabs, wrapping | Stage 2, question 7 | True: the toolkit is 80 lines with none of them. |
| E. Signposts; town state kept | Stage 3 | True: a place is rebuilt each time you enter. |
| F. Too few years; furniture in your own house | Stage 4, questions 10 and 13 | True: a year passes only when a land is cleared. Four or five in a life, not exactly four. |
| G. Companion path-finding, guardian's chamber, health | Stage 5 | All three true. Added a fourth: allies are wiped on every new floor. |
| H. Wild segments as their own kind of place; death there | Stage 6, question 18 | True. Added: Hard's dropped gear is only remembered on the current floor. |
| I. Story data shaped for "X wants Y, so X does Z" | Stages 5 and 7 | Fits the brief's rule that code decides and AI only chooses words. |
| J. Split the browser check | Section 4 | True, and it takes about ten minutes, not five. |

Where Claude differs from the review:

- **A, replacing the floor shapes.** The review suggests replacing the natural shapes with rooms and roads. Claude would have kept the shapes, because the owner called the shaped floors "much better" and had complained about boxes inside boxes. **The owner settled it: build some floors each way and decide from playing them.**
- **A, faster floor building.** Not adopted as a goal. Only the cave and pool floors use the slow method, the repair step usually finishes in a few passes, and building floors is not what makes the tests slow.
- **D, web-page menus.** Not used (the owner agreed, on the condition that it can be changed later; see stage 2). They would sit outside the game's picture (which scales as one piece), the browser check's screenshots, and any later controller or console version. The review's other option, extending the game's own toolkit, is the default.
- **D, "hardcoded 1280 x 720".** Not a fault: the game is drawn in 1280 x 720 units on purpose and scaled to fit.

---

## 9. The overworld plan of 2026-12-22 (two briefs, handed over 2026-12-23)

**Status: written down only. Nothing in this section is built, and nothing of it starts before step 3 is done and the owner says go.** The owner planned the overworld at length with the outside reviewer (AGY) and handed over two briefs on 2026-12-23: the design, R1 to R19, and the engineering rules E1 to E12 with a build plan of six phases. Their words are whole in `docs/IDEAS_ARCHIVE.md`, N102 and N103; the owner's own message with them is N101. The short entries are section 9 of `IDEAS_6.md`.

**How to read it.**

- Under each heading below is the brief's own text, **unchanged**, so that no detail is lost between the archive and the plan.
- **`[AGY proposal — confirm before coding]`** marks a recommendation of the outside reviewer. It is **not** the owner's decision. Each is asked of the owner, one at a time, when its phase begins, before any of it is coded. All twelve are listed in 9.4.
- Plain bullets are the owner's intent and examples, as the briefs give them. The brief says so itself: "Plain bullets reflect the owner's stated intent/examples".
- After each item, **"Checked (Fable, 2026-12-23)"** says what was checked against the code on the alpha (`5c79b97`) and what the item sits against in what the owner said before. Nothing is resolved there: every clash is a question in 9.5.
- This section **does not yet replace** stages 3 to 7 above. How the six phases sit on them is in 9.3, and the owner has not yet said that the old stages are gone.

**What the briefs got wrong about the repo, or could not know.**

- They are "synced to `alpha` @ `d2465fa`". The alpha is one commit on, at `5c79b97`: the way out of a land part way, a balance pass and a second charge (archive N100). Nothing in the briefs depends on it, except that the way out touches E1 (no time passes when you walk out).
- They say "Step 3 (bloods + checks) finishes first". The owner on 2026-12-23 (N101): "Bloods can stay as is for now", and "The in game wiki is the first step of stage three plus writing down the plans". So step 3 is now the in-game wiki first; what else it holds is a question (9.5).
- R2's "~25x larger than today's biggest tower floor" is about 15 times (see R2).
- E2's `w.run.overworld`: a `Run` is one life, not one world (see E2).
- Part 1 tells Claude to update `docs/CUT_IDEAS.md`, while its own R19 says to check with the owner before moving anything there. The file was made and left empty.
- Everything else they claim about the code is true (see each item).

### 9.1 The design: R1 to R19 (the brief's text, then the check)

#### R1. Three-Era "Xianxia Creation Myth" Rollout & The Economy ↔ Social Bridge

- **Three-Era staged rollout (owner's words & unlock triggers):**
  1. **Era 1 — Pre-Ascension Standalone:** Make the single-player 0 → Ascension experience stand completely on its own first.
  2. **Era 2 — Early Multiplayer + Heavenly Kings:** Add MP for players who have run **10+ worlds** and want to test their mettle against other players and the busted endgame NPC Heavenly Kings.
  3. **Era 3 — Orgs & Outer Worlds:** Once players can actually take those Heavenly Kings down, add the org/sect system and Outer Worlds—mirroring how worlds in Xianxia novels take shape from nothing as a few powerful individuals push each other and shape the realm in their wake.
- **The magic is at the intersection of a SIMPLE Economy and a SIMPLE Social Sim** (neither needs to be an over-engineered silo):
  - *Canonical example:* Demon Iron supply drops 50% (bandit raid or player buyout) → a **dumb** local smith panics, hikes prices 2x, and complains in the tavern → a **smart** rival merchant prince notices the shortage, secretly pays bandits to keep the mine closed, and sells stockpiled iron to the Castle at 3x profit → the player investigates, exposes him to the King, blackmails him for a cut, or robs his warehouse.

**Checked (Fable, 2026-12-23).** Nothing in the code to check. The eras cut across the brief's versions (V3 the overworld, V4 online, V5 stakes): how they line up is not said. **Against D47:** the brief opens multiplayer after ONE cleared world ("Before you can hop worlds you have to clear one ... Then you can enter multiplayer"); R1 says 10+ worlds. To ask. The kings as strong end-game NPCs are the owner's (N45); orgs and outer worlds are N22 and N11.

#### R2. Continent Scale: 20–30 Connected Map Nodes (10x–100x Total Space at 60 FPS)

- **Never** build one giant continuous `1,280 × 860` tilemap (browser memory/pathfinding/FPS choke + boring empty walking).
- Instead, build **20–30 connected Map Nodes** per continent (`[AGY proposal — confirm before coding]`, easily expandable to 50–100+ later), where **only the node the player stands in renders at 60 FPS** (`~80×60` to `140×100` tiles each = ~250,000+ total playable tiles = ~25x larger than today's biggest tower floor with zero FPS loss).
- **Two seamless travel scales:**
  - **Local (On Foot):** Walk around cities, villages, mines, bandit camps, mountain sects, ruins, and walk out edge gates.
  - **Continent (World Map Travel):** Open the World Map (or exit a border gate) to travel roads in accelerated world time, viewing kingdom borders, vassal links, caravans, and smoke over active raids.
  - **Speed matters:** Travel time scales with player movement/flight speed (on foot at Level 1, crossing from the Eastern Mine to the Capital takes real world time and risks road ambushes/encounters; late-game on a **Flying Sword**, you streak across the continent in seconds).
- **Template reuse:** Future themed floor overworlds and the Heavenly Realm reuse this exact overworld/node architecture.

**Checked (Fable, 2026-12-23).** **Numbers checked:** today's biggest tower floor is 156 x 104 tiles = 16,224 (`src/data/floors.ts`), so about 250,000 tiles is some 15 times it, not 25; and a node of 80 x 60 to 140 x 100 is no bigger than today's floors, which already run well. "1,280 x 860" is a 128 x 86 floor ten times each way. Only one place is ever loaded today (`World.floor`), which fits "only the node the player stands in". With two players (never assume one) two nodes can be stood in at once: to settle in Phase 1. The flying sword is an idea (N30), not built. Reuse of the template by the lands' own overworlds and the Heavenly Realm is the owner's own wish (N57, N53, N37). **The node count is a proposal.**

#### R3. Unified Dynamic Settlement System (Replaces Fixed Cities & Static Plots)

Move away from fixed, hardcoded cities/villages to **one unified `Settlement` system** built on pre-seeded geographic Map Nodes (valleys, iron ridges, river crossings, forest clearings, mountain passes) (`[AGY proposal — confirm before coding]` so nothing overlaps or breaks roads):
- **Founding via Town Hall:** Building a **Town Hall** claims a Tier-0 Wild/Resource Map Node and caps the number of buildings allowed until the Town Hall is upgraded.
- **Full Tier Hierarchy (4 settled tiers, matching the owner's progression):**
  - **Tier 0 (Wild / Resource Site):** Unclaimed wilderness or resource deposit.
  - **Tier 1 (Settlement / Outpost):** Newly founded camp/outpost started by a Town, an organic resource boom, or the Player (e.g., ~2–3 building slots). Grows into a Village.
  - **Tier 2 (Village):** Upgraded Settlement (e.g., ~5 building slots). When sponsored by a Town, serves as a **vassal village** paying taxes in exchange for protection + trade rights—unless loyalty drops and it decides to **revolt**!
  - **Tier 3 (Town):** Upgraded Village (e.g., ~9 building slots). Can **start new Settlements** that grow into vassal Villages under it.
  - **Tier 4 (City):** Upgraded Town (e.g., ~14+ slots + Castle/keep), allowing it to **take in / vassalize other Towns**.
- **Organic Resource Villages:** Settlements/villages can pop up naturally around a resource node if it is valuable enough to warrant it.
- **Destruction & Downgrades:** If a settlement, village, town, or city is attacked enough and its **main building (Town Hall)** is destroyed, it **drops by 1 tier**; excess buildings beyond the lower cap become **Ruins** (lootable or rebuildable), and vassal loyalty takes a hit (potentially sparking revolts).
- **Player Founding:** The player can found their own settlement or village on an empty node either **under an existing faction as a vassal** OR by **starting their own faction** and getting people to willingly leave their current place.

**Checked (Fable, 2026-12-23).** Nothing of it exists. It **replaces** stage 3's fixed city, villages and plots, and with them D11 and D13 (plots open as you climb; "Player demand is 50% of what decides what gets built"): contradiction C8, to ask, with whether D13's rule survives. **Against the owner's own words:** N67 has "villages that always farm" and "a few border villages that can change hands" (here a village can grow into a town and a city, and any place can fall a tier); N46 has "village - town - capital - kingdom - empire" (here Settlement, Village, Town, City). The slot counts are examples ("e.g."). **Pre-seeded geographic nodes are a proposal.**

#### R4. Organic 2-Kingdom War Worldgen (Real History, Not Fake Lore)

- **No separate fake history script:** Worldgen uses the **actual Settlement + Economy macro rules** to generate a lived-in world with centuries of real history (*Caves of Qud* / *Dwarf Fortress* style, enabling dynamic stories across generations):
  - Start by founding **2 seed cities** on opposite sides of a **contested high-value resource belt** (`[AGY proposal — confirm before coding]` to guarantee economic/territorial friction).
  - Simulate forward (capped at **150–250 macro-years**, running in `<300 ms` on the lightweight node graph `[AGY proposal — confirm before coding]`) until **two rival kingdoms are at war**, naturally birthing vassal settlements/villages/towns, borders, ruins, lost named relic weapons, noble grudges, **bandits**, and **thieves guilds** along the way.
  - **Safety rails `[AGY proposal — confirm before coding]`:** Neither founding capital can be wiped out completely during pre-sim; if peace holds all the way to Year ~180, a border incident or God Prayer sparks the war so Year 1 always drops the player into live tension.

**Checked (Fable, 2026-12-23).** Nothing of it exists. The rules' randomness must come from the world's seed (section 4), so the same seed gives the same history. **Against N46:** "Two factions (good and evil) ... At first evil is just bandits": here two rival kingdoms, with bandits and thieves' guilds born along the way; whether either kingdom is "evil" is not said. N67 already has two kingdoms. **The resource belt, the 150 to 250 year cap, the 300 ms and the safety rails are proposals.**

#### R5. Living Economy & NPC Market Makers as Soft Floor

- **Core flow:** Resource nodes & Villages produce raw goods → Towns/Cities refine them → Castle/Capital acts as the ultimate resource sink; supply/demand moves prices and drives settlement upgrades.
- **Keep V1 lean `[AGY proposal — confirm before coding]`:** Start with **4 core resource buckets** (`Food`, `Ore`, `Wood`, `Luxuries`) before ever expanding to dozens of commodities.
- **NPC Market Makers ARE the soft floor in single-player worlds too:**
  - Essential so a player doing a **non-crafting / pure combat run** is never soft-locked.
  - NPC craftsmen, merchants, and floor-farming clans keep baseline goods/gear available.
  - When a mine or supply line is disrupted, NPC market makers do **not** vanish—they import from farther away, causing **prices to spike (~2x) and selection to shrink** until the player fixes it or works around it (pressure without deadlock).
- **Faucets vs. Sinks:** Match tower loot, harvests, and NPC farming with real sinks (Castle upkeep/sink, slot machine gem burns, gear durability/repairs, risky Blacksmith part extraction failures, building/settlement upkeep, wars).
- **Visible in the world, not Excel:** Sparse smith racks, higher prices, tavern rumors/jobs, new buildings physically appearing on plots, wandering master smiths during booms.
- **Era 1 vs. Era 2–3 Boundary:** Single-player NPC market makers stay simple and local; **do NOT over-engineer multiplayer population-scaled market makers or the Albion Black Market during Era 1 / V3** (keep those parked for Era 2–3).

**Checked (Fable, 2026-12-23).** Fits D12 (villages farm, the city refines, the castle is the final sink). Of the sinks named, these exist today: the slot machine's gems, durability and repairs, the risk of taking a part off a weapon; castle upkeep, building upkeep and wars do not. **Not said:** how four buckets meet step 2's materials (five forms, each land's finds as skins) and N67's "Villages farm (all materials)". Floor-farming clans are N37; the black market is N22 and stays parked, as R5 says. **The four buckets are a proposal.**

#### R6. Tiny Personality Engine & Background Crowd Promotion

- **5–15 Named Important NPCs per world** run the full social engine (start with **~6 in V1** `[AGY proposal — confirm before coding]`: e.g., King, Chancellor, Bandit Chief, Smith, Baker's Daughter, Rival).
- **~200 lightweight crowd townsfolk** track only aggregate mood/rumors/labor—and any background NPC can **awaken/promote** into a full Named NPC if something dramatic happens to them (`D34`).
- **4 Personality Sliders (`-100` to `+100`) per Named NPC:**
  1. `Greed ↔ Generosity` *(takes bribes? hoards? helps broke players?)*
  2. `Bold ↔ Cautious` *(attacks head-on vs. plots/flees?)*
  3. `Honorable ↔ Ruthless` *(keeps promises? betrays allies? hates framing?)*
  4. `Sharp ↔ Gullible` *(the Smart vs. Dumb intelligence knob)*
- **2–3 Flavor Tags per Named NPC:** e.g., `hates_small_talk`, `loyal_to_family`, `holds_grudges`, `vain`, `bloodthirsty`.

**Checked (Fable, 2026-12-23).** D34 checked, its words: "Background NPCs can have awakenings into full NPCs if something crazy happens." Stage 5's "four extra facts" for named people (side, want, feeling toward you, flags) is replaced by sliders, tags and wants. **Against N46:** "actions taken define the NPC and their futures with only big events able to make big changes in people": whether a slider ever moves is not said. **About six named NPCs at first is a proposal.**

#### R7. Smart vs. Dumb NPCs, Private Belief Tables & Scout Interception

- Every Named NPC runs the **same clean loop** (`Want → Check Private Beliefs → Pick Plan`), differentiated by their sliders:
  - **Private Belief Tables:** Each Named NPC stores `(fact, source, confidence)`—acting strictly on what they *believe*, **never** omniscient world truth.
  - **Physical Information Propagation (Interceptable!):** If a scout or witness sees you, **only that witness knows** until they physically travel back and report it. The player can **intercept, kill, or bribe a witness/scout before they reach their boss**!
  - **Gullibility / Trust Threshold:**
    - *Dumb NPC:* Believes a single tavern rumor or bribe; easy to bait into an ambush.
    - *Smart NPC:* Ignores rumors; demands **2 independent sources** or proof from a high-trust source (`trust >= 70`). To fool a smart NPC, the player must trick or corrupt *their own trusted scout* first.
  - **Memory / Pattern Detection:**
    - *Dumb NPC:* Short memory; falls for the same trick twice.
    - *Smart NPC:* Notices cross-time patterns (*"Every merchant who visits this player disappears"*) and permanently caps trust if caught in a lie.
  - **Planning Horizon:**
    - *Dumb NPC:* 1-step greedy plans (*"want gold → raid closest farm"*).
    - *Smart NPC:* 2-step conditional plans (*"leak fake monster sighting to lure player away, or bribe baker to poison gate → raid undefended farm"*).
- **Outwitting Smart NPCs via Dilemmas (not just a Bluff roll):** Weaponize their known Wants (`X wants Y → does Z`)—e.g., expose the Chancellor's embezzlement to the King *while* the Chancellor's troops are pinned down fighting demons, or buy out local healing herbs before challenging a rival sect's tournament.

**Checked (Fable, 2026-12-23).** Nothing of it exists. Fits N49 ("NPCs talk about each other using pre built and observable facts"; "who can know", "who can't know"). `trust >= 70` is on a scale that is not defined anywhere (the sliders run -100 to +100; trust is not one of the four). Written for one player throughout ("the player"): the rules must not assume one.

#### R8. Parameterized Scheme "LEGO Bricks" (No Open-Ended GOAP Solver)

- Do **NOT** build an open-ended general-purpose GOAP solver (fragile, causes bizarre loops).
- Instead, build a tiny composable **Scheme Library** (~9 small pieces yielding 20+ conspiracies across *any* NPC, node, or resource):
  - **6 Base 1-Step Actions (Dumb or Direct):** `Raid`, `Bribe`, `Threaten`, `Court/Ally`, `Hoard/Sell`, `Ambush/Assassinate`.
  - **3 Smart 2-Step Wrappers (wrap any base action):** `Distract + [Action]`, `HireMiddleman + [Action]`, `Frame + [Action]` (plus `CornerMarket = Hire Raid → Hoard`).
- **Start V1 with just 3 schemes** (`Raid`, `CornerMarket`, `ExposeSecret`) `[AGY proposal — confirm before coding]` and prove they feel awesome before expanding.

**Checked (Fable, 2026-12-23).** **Against N49:** the owner asked "Can we build a custom GOAP?" and gave fourteen questions an NPC asks; Fable's design beside it was never approved. R8 says no open-ended solver. To ask: does R8 replace N49, and what becomes of the questions R8 and R7 do not cover ("do I have authority", "is this what the majority wants", "how can I justify it", the alignment system)? **Inside the brief:** six base actions and three wrappers make nine pieces; `ExposeSecret`, one of the three first schemes, is neither a base action nor a wrapper: what it is built from is not said. **Starting with three schemes is a proposal.**

#### R9. Society Standing, Unified `Fact`s & Automatic Secret Double-Lives

- **3 Separate Reputation Axes (not one Karma bar):** `Fame`, `Reverence`, and `Fear` (e.g., villages revere you while the Royal Court fears you, or everyone fears you like a Demonic Patriarch).
- **Never hardcode every possible secret — a Secret is just a hidden `Fact`:**
  - Every meaningful world action emits one unified **`Fact`**: `{ verb, actor, target, where, when, witnesses: [npcIds], tags: [...] }` (`married`, `led_raid`, `defended`, `killed`, `stole`, `hired`, `met_secretly`, etc.).
  - **Two universal reaction rules** handle infinite combinations automatically:
    1. *Relationship/Loyalty rule:* A spouse/ally turns hostile/heartbroken if they learn a Fact breaking loyalty (e.g., another `married` Fact or hurting their family).
    2. *Faction/Law rule:* A faction reacts harshly if they learn a `raided` / `killed` / `stole` Fact against their people or property.
- **Double-life example (must work naturally without special-case scripting):** Player marries the baker's daughter AND the princess at the same time while secretly running a bandit guild. It holds as long as those `Fact`s stay out of the King's and Princess's Belief Tables; active secrets carry **Exposure Risk** (jealous lieutenant defects, royal spy spots you in the village, smart Chancellor notices raids skip your shops); once evidence reaches the King/Princess → **Scandal Event** (princess confronts you, royal guard flips hostile, baker reacts, Reverence craters while Infamy spikes).

**Checked (Fable, 2026-12-23).** **Against N22:** the two pillars, Combat Power and Influence, which everything feeds; here three axes of standing. How they meet is not said. **Inside the brief:** "Infamy spikes" names a fourth thing that is not one of the three axes (N7 has "supporters or infamy"): is it Fear? **Marriage:** the owner kept families and marriage out of V3 (C9; "Not in V3" above), and proposed cut 1 is about marriage; here marrying is an ordinary `Fact` from Phase 5. To ask.

#### R10. 100% Procedural Evidence — ZERO Cartoon "Business Cards"

- **Hard anti-pattern:** NEVER spawn handmade quest clues, guaranteed guild logos stamped at every raid, or dead bandits magically carrying signed confession orders by default.
- **4 Universal Procedural Trace Rules** applied equally to **EVERYONE** (merchants, hunters, guards, bandits, named NPCs, AND the player):
  1. **Combat Marks:** Read directly from the actual weapon kind + element used (e.g., Demon Fire Sword → *"Deep blade cuts with scorched edges"* = `sword + fire`; Silk Wood Daggers → *"Twin narrow punctures, wood splinters"* = `daggers + wood`). **Player counter-play:** Gives a real reason to equip a plain Grey throwaway weapon for secret crimes instead of your famous signature blade!
  2. **Fading Area Transit Logs (Tracks & Real False Leads):** No per-tile footstep spam. Each Map Node keeps a tiny rolling log (~100 bytes) of recent exits/movements: `{ groupSize, heavyCargo, rushed, exit, age }`, fading over ~2–3 days (or faster with heavy road traffic / rain). Because merchants, hunters, patrols, bandits, AND the player all write to it, scenes naturally have **red herrings** (e.g., yesterday's neat iron wagon heading west, today's 2 light-booted hunters heading north, and 5–6 fresh scuffed boots dragging heavy crates north). **Works both ways:** Smart bounty hunters/trackers can follow *the player's* fresh tracks unless the player travels light, blends into busy city roads, or waits for tracks to fade.
  3. **Economic / Inventory Trail:** Stolen goods physically move into the culprit's stash or appear in a crooked merchant's market inventory while the mine is shut.
  4. **Imperfect Witnesses & Dumb-vs-Smart Paper Trails:** Witnesses record only 1–2 plausible observable traits (group size, robe/headband color, weapon style, mask, or name if known). Secret meetings/marriages leave **zero items**—only witnesses. Paper trails/sloppy orders **only** exist when a **Dumb** patron hires clumsily or pays openly; a **Smart** mastermind pays through an untraceable **middleman** (crooked innkeeper/courier), so catching them requires following stolen inventory, shortage profiteers, or courier/witness trails.

**Checked (Fable, 2026-12-23).** What a mark reads from exists: a weapon's kind (`baseId`) and its elements (`weaponElements`, `src/sim/elements.ts`); the two examples agree with the confirmed table (Demon is fire, Silk is wood). Headband and robe colours exist as looks (`src/data/looks.ts`). There is no weather, so "rain" is new. An enemy has no gear of its own today, only a kind: a bandit that carries "actual weapons" (E4) is new.

#### R11. Real-Time Intervenable Events & Travel-Speed Arrival Scaling

- World events (like a mine raid) are **real, intervenable events**:
  - **Defend the mine** (arrived early / already there): emits `{ defended }` → miners witness it (`Reverence` up), Bandit Chief gains a personal grudge.
  - **Ignore it:** bandits win off-screen → real weapon/element marks, transit logs, stolen goods moved, surviving miner witnesses.
  - **Join the bandits:** if a miner escapes alive, they become a live witness; if you leave **zero witnesses**, nobody magically knows—only combat marks, transit tracks, and stolen-goods trails exist!
- **Macro Tick + On-Screen Hydration with Phased Timelines:**
  - Off-screen parties carry their real `members[]`, actual weapons/elements, origin, and cargo so off-screen resolution emits the exact same traces as live combat.
  - Active events run a world-clock timeline (`startTime`, `duration`, `phase: 'approaching' | 'fighting' | 'looting' | 'fleeing'`, `defenderHpPct`, `lootLoaded`).
  - Traveling advances the world clock by your actual travel time:
    - **Flying Master (arrives in ~3s, `approaching`):** Full bandit squad at the edge, zero miners hurt, zero crates touched.
    - **Foot Fighter (arrives in ~70s, `looting/fleeing`):** Wounded surviving bandits dragging crates toward the exit, downed miners, fires burning.
    - **Late Arrival (~120s, finished):** Smoldering aftermath, surviving witnesses, combat marks, fresh tracks.

**Checked (Fable, 2026-12-23).** **Against the clock:** these timings are in seconds (3, 70, 120) and E1's clock is in days; how many seconds a day is, and whether the clock runs in a menu, in the tower (N100: "For now, no time passes until you beat the last floor") or while one of two players is elsewhere, is not said. To ask at Phase 1 with E1.

#### R12. 2nd / 3rd-Person Contextual Narrative Dialogue

- **Start in 2nd / 3rd-person narration** (*CK3 / Wildermyth / Caves of Qud* style) instead of wooden quoted templates:
  - *Example:* Click `"Ask about family"` → *"Intrigued by your question, he tells you he has two brothers and a mother."*
- **Context-driven willingness & follow-ups:**
  - Driven by **conversation context, their perception of you, the topic, and the current situation at hand** (e.g., asking at a raided mine vs. a festival):
    `trust + charisma + smallTalkBonus + situationContext >= topicSensitivity`.
  - **Two-step questioning for strangers / sensitive topics:** NPCs can ask **"why do you want to know?"** before telling you → you answer, deflect, or lie → *then* they decide whether to open up.
  - **Small talk + high Charisma** warms NPCs up in conversation—**unless** they have a tag like `hates_small_talk` (*"Annoyed by your small talk, she cuts you off"*), which visibly telegraphs their personality!
- **Topic + Intent UI:** **Ask About** (events, shortages, rumors, NPCs), **Act** (Trade, Bribe, Threaten, Flatter, Propose, Confront with Evidence), **React** (to their current Want). Cleanly ready for an optional LLM voice rewrite layer far later, while deterministic code owns all logic.

**Checked (Fable, 2026-12-23).** **Against N25, N5:** "First a large library of written lines" (spoken lines); here the game tells you what they said. The far-later voice layer fits the brief's default "No AI inside the rules". `charisma` waits for R14; `trust` and `topicSensitivity` are new numbers. Stage 7's "one shape for every conversation" is the kin of Topic + Intent.

#### R13. Investigations & 3-Step Interrogations

- **Investigate:** Inspect scene marks/transit logs, talk to witnesses, check economic/warehouse spikes, tail scouts/couriers on the map.
- **3-Step Interrogation Loop:**
  1. **Present Evidence:** Lowers denial; Smart NPCs reject weak/unrelated claims and demand contradictions to their alibi.
  2. **Pick Leverage:** *Bribe* (beats greedy), *Intimidate / Qi Aura* (beats lower willpower), *Appeal to Honor/Loyalty* (beats righteous), or *Bluff* (beats dumb NPCs; backfires hard on smart ones!).
  3. **Outcome:** Spill a Secret, reveal a hideout/patron, flip into an informant, or flee/attack and warn their master.

**Checked (Fable, 2026-12-23).** The Qi Aura is an idea (N43), not built. "lower willpower" is not a slider, a tag or a stat anywhere in the two briefs: to ask what it reads.

#### R14. Player Stats (`Perception`, `Mind`, `Charisma`) & The "3 Doors" Guarantee

- **Note for planning:** `Perception / Spirit Sense`, `Mind / INT`, and `Charisma / Presence` do **not** exist on `Player` yet—decide and record explicitly when they enter (recommended `[AGY proposal]`: introduced cleanly alongside **Phase 4 / Phase 6**, or with simple defaults earlier).
- **Perception / Spirit Sense** (connects directly to existing `Z` Awareness):
  - Controls how much detail and how far back you can read an area's **Transit Log** and **Combat Marks** (Low = vague tracks; Mid = group size, cargo, rushed, weapon/element; High = older fading tracks, estimated realm/rarity, faint Qi residue).
  - Spots **dialogue tells and contradictions** (*"He swears he was home all night, but his eyes flick to the cellar and his boots are caked in Eastern Mine mud"*)—hands the clue to the player rather than auto-winning.
  - Combat synergy: wider `Z` Awareness, spotting traps/hidden doors, resisting future illusions/reality-bending slows.
  - *(Optional **Mind/INT**: auto-flags clashing testimonies in notes, faster skill practice, better Blacksmith extraction, elemental/formation power. **Charisma/Presence**: small talk, persuasion, Influence, aura intimidation.)*
- **"3 Doors" Guarantee (Both High-Perception AND Low-Perception Runs Fully Playable):**
  1. **Sharp Door (High Perception/Mind):** Solo detective reads faint tracks, catches lies, connects witness/economic clues.
  2. **Influence / Delegate Door (Hire Someone Smart!):** Bring a high-Perception companion/scout/advisor (`max(player.perception, companion.perception)`), bribe informants, or pay a faction to investigate. **Xianxia twist:** You must keep your hired genius paid, alive, and loyal—a disloyal ruthless advisor might hide clues or steer you toward their own rival!
  3. **Martial / Direct Door:** Camp/ambush a mine or site directly to catch raids red-handed, storm suspect camps, or use **Qi Aura / Intimidation** (raises Fear, hurts Reverence) to make witnesses crack.

**Checked (Fable, 2026-12-23).** **True:** `Player` has none of the three (`src/sim/types.ts`), and awareness exists (hold Z; `AWARENESS` in `src/data/balance.ts`). **Against the parked stats:** N67 has strength/damage, dexterity/stamina, spirit/qi; N42 "strength, dexterity, and magic"; N47 values. One list or two, and is "Perception / Spirit Sense" the owner's spirit? Companions come in Phase 4, so the second door needs Phase 4. **When the stats enter is a proposal.**

#### R15. Smart NPC Info Hubs (In-World Maps, Logs & Boards)

- Solve "how does the player see what's going on in the world?" in-world: create **stationary Info Hubs** run by specific Smart NPCs who maintain live maps, logs, and rumor boards:
  - *Examples:* **Knight's Strategist** (Kingdom War Map: troops, raids, bounties), **Wise Bandit Chief** (Underworld Board: smuggling routes, rich caravans, corrupt officials), **Demon of Seduction** (Whisper Ledger: affairs, blackmail, noble scandals).
- **Network-accurate:** Each hub only displays what *its own* network knows (not omniscient!).
- Visiting them lets you watch the world unfold in near real-time; **reporting fresh info/evidence to them** makes them grateful (trust up) and can pay gems/favors.

**Checked (Fable, 2026-12-23).** Nothing of it exists. Kin to "information on everything" (N56) and the in-game wiki (N84, N101), which shows what YOU have learned; a hub shows what ITS network knows. Where a Demon of Seduction lives in a mortal overworld is not said.

#### R16. Gods / Heavenly Kings Answering Unfulfilled NPC Prayers (Lore + Deadlock Breaker)

- When an NPC's or settlement's Want goes unfulfilled for a long time (starving village, deadlocked war, trapped minor clan), a **Prayer Event** can fire—answered by one of the world's **Gods / future Heavenly Kings**:
  - **Good / Fair Gods:** Grant a clean boon (wandering merchant, bumper harvest, protective blessing).
  - **Evil / Chaotic Gods (Monkey's Paw):** Grant the wish at a terrible twist (*starving village prays for food → Demon King grants cursed blood-grain that saves them from famine, turning half the village into demon cultists*; *losing general prays for victory → Martial God grants a cursed divine spear that breaks the deadlock and spawns a legendary boss/weapon for the player*).
- Serves **two purposes at once:** spices up Xianxia lore (foreshadowing the actual Heavenly Kings post-ascension) AND acts as a tiny, lore-friendly **AI Director that automatically breaks economy/war deadlocks**.

**Checked (Fable, 2026-12-23).** **Beside N50** (the director: the NPC heavenly kings to start; in an incarnation world "a subtle hand that stirs the pot"): R16 gives the director a face and a rule for when it acts. The brief's default "No AI inside the rules" stands: plain rules. The "Demon King" who answers here shares a name with a ruler in the tower's demon land: same being or not is not said. The court of kings is N45.

#### R17. Making the World *FEEL* Alive, NPC Attachment & True Form Chronicles

- **4 Attachment Mechanics (so players actually care about 2D NPCs):**
  1. **Shared Scar Tissue:** Named NPCs remember 2–3 specific moments lived through *together* (*saved on Demon Floor 3 at 10 HP, forged first Blue sword, spared brother*)—not "click Give Gift 10x."
  2. **Asymmetric Need:** Let NPCs help *you* when you're weak/broke in Year 1 (e.g., baker's daughter slips you free food) so you care when they need you in Year 3.
  3. **Recurring Rivals Who Escape & Grow:** Xianxia "Young Master" rivals who flee with a grudge, return stronger, or send their furious Uncle.
  4. **Physical World Echoes:** Guards salute when revered; wanted posters with your sprite appear when exposed as a Bandit King; invested shops visibly upgrade.
- **True Form Chronicles (Turning-Point Legend Scrolls + Epithets):**
  - Instead of dry stat sheets, save **5–8 Turning-Point Beats** + an earned **Epithet** (e.g., *"The Two-Faced Demon Consort"*) that grants a real True Form bonus and displays on your Heavenly Realm stele for friends to read.

**Checked (Fable, 2026-12-23).** A life's record exists (`World.records`, shown on the Stele of Incarnations; the true form's worth comes from a life's deeds, `src/sim/trueform.ts`). An epithet with "a real True Form bonus" adds to that sum (D52 to D55, C13): its size is not said. **Beside:** N45, N48 (a god's moniker "drawn from your stories and stats"), N40 (one of your top 5 stories at stake), N52 (the dead rival's uncle). The Demon Floor 3 example needs a companion who climbs with you (Phase 4).

#### R18. Post-Ascension Immortal Return, Generations & 100-Year Cave Seclusion

- **Owner's intent:** Eventually players can **return to a cleared world after ascending** to have kids/heirs and keep playing/nurturing their world as an immortal, **OR** hole up in a **cultivation cave they've been upgrading** and not come out for **100 in-world years** (owner's example: *maybe ~12 hrs real time*), giving high-level players a real reason to cultivate in late game AND some control over how quickly time passes in their worlds.
- **Era 1 vs. Era 2–3 Pacing `[AGY proposal — confirm with owner before coding]`:**
  - **Era 1 (Single-Player):** Offer selectable **fast-forward seclusion** (`1 / 10 / 50 / 100 years`) with an accelerated Chronicle montage showing kingdoms rising, vassals revolting, and eras passing outside your cave while your cultivation surges (requires automatic heir/leader succession when NPCs die of old age).
  - **Era 2–3 (Multiplayer Persistent Worlds):** Support **real-time offline seclusion** (~12 hours real time = 100 in-world years while friends actively play in the shared timeline).

**Checked (Fable, 2026-12-23).** A simple form is built: after ascending you can walk back down into the world you left (`revisit` in `src/sim/world.ts`, D48). Kids, heirs and aging are D29 to D33, which the owner kept out of V3 ("when we do all the social stuff"): here they are late Era 1 (Phase 6). The 12 hours is the owner's "maybe". The rules use no real clock today (section 4): offline seclusion would be the first, and is Era 2 to 3. **The pacing of both eras is a proposal.**

#### R19. Carry-Overs From Earlier in This Conversation Thread (Log Only — Not for Step 3)

1. **Reality-Bending Ability:** Keep an expensive endgame ability that feels *almost* like a lag switch—call it a **Reality-Bending** ability, and **invert colors inside its AoE** so it reads clearly as an intentional reality warp instead of broken Wi-Fi.
2. **Cut Content Reference File (`docs/CUT_IDEAS.md`):** The owner confirmed earlier that nothing should ever be deleted permanently, and wants a separate **`docs/CUT_IDEAS.md`** personal reference file (that agents do NOT read regularly). The owner was generally fine with moving the proposed cuts listed in `IDEAS_6.md` Section 8 there—confirm the exact 4–5 items in `IDEAS_6.md` Section 8 with the owner in one quick check before moving them out of `IDEAS_6.md` into `docs/CUT_IDEAS.md`.

**Checked (Fable, 2026-12-23).** (1) Kin to N9 and N35 ("Input lag for those without a counter"); the outside reviewer's own earlier note (section 8 of `IDEAS_6.md`) proposed the opposite, no delay of keys: this carry-over keeps the lag-like feel and marks it with inverted colours. Filed with COOL POWERS in `IDEAS_6.md`. (2) `docs/CUT_IDEAS.md` was created on 2026-12-23, empty but for its heading. **Nothing was moved:** the brief itself says to check the items with the owner first, and nothing in this repo records the owner approving any cut (`CLAUDE.md`: "the owner approved neither"). Section 8 has five items and one note.

### 9.2 The engineering rules: E1 to E12 (the brief's text, then the check)

**E1 to E5, "Codebase Integration & Architectural Guardrails".** The brief: Must be respected from **Day 1 of Overworld Phase 1** so later phases never force a rewrite:

#### E1. Finer World Clock (`day / season / year`)

Today `w.run.year` (`src/sim/world.ts`) only advances when a whole tower land is cleared (4–5 ticks per life—far too coarse for raids, tracks, prices, or scandals). Add a finer clock (`day`, or `hour/day/season`) driven by overworld travel time, tower floor clears, resting, and cave seclusion; `year` rolls over every N days (`[AGY proposal — confirm before coding]`: e.g., 30 or 60 days).

**Checked (Fable, 2026-12-23).** **True:** `run.year` is the start year plus the lands cleared (`src/sim/world.ts`), so five ticks in a life. **Against what stands:** D25 and C12 (a year per cleared land, "for now"); N100 ("For now, no time passes until you beat the last floor"); and question 10 of this plan, which says a payout "must be tied to something you do, so that resting cannot print money", while E1 lists resting as something that moves the clock. Not said: how many real seconds a day is (R11 counts in seconds). **Days per year is a proposal.**

#### E2. Zero Persistent Overworld State on `Floor`

Today `loadFloor()` rebuilds `town` from scratch every visit. ALL persistent overworld state (Map Nodes, Settlements, Town Halls, Buildings, Ruins, Economy inventories/prices, Crops, Named NPCs, Active Events, Combat Marks, Transit Logs, Major Facts) **must live as plain JSON on `w.run.overworld`**. `loadFloor()` is strictly a hydrator that renders/spawns from `w.run.overworld`.

**Checked (Fable, 2026-12-23).** **True:** `loadFloor` builds the town anew from `TOWN_FLOOR` on every arrival; stage 3 already said the same ("kept on the run, not on the place"). **A hole, Fable's:** a `Run` is one LIFE. `beginLife` makes a new `Run` at every new life, and only `revisit` keeps it. A world's history that must outlive a life (an heir taking over, R18; getting back in after a death, D58; replaying a world) cannot live on `w.run` alone: it needs a home that outlives the life (on `World`, by the world's seed). To settle before Phase 1's save format. The save is at version 11; this is a new version with an upgrade step.

#### E3. Strategic Node Graph Separate From Tilemaps

Store the continent as a lightweight **Node & Edge Graph** (20–30 geographic nodes + road edges with distance/terrain). Worldgen, Economy, Off-Screen Parties, Transit Logs, Schemes, Vassals, and 100-Year Seclusion ALL tick on that graph—never on 200×200 tile arrays. Extend `Location` (`src/sim/types.ts`) with `{ kind: 'overworld', nodeId: string }`.

**Checked (Fable, 2026-12-23).** **True:** `Location` is `town`, `tower`, `house`, `test` or `heaven`. Stage 3 said the same ("`Location` gains an overworld area id").

#### E4. Stable Persistent Actor IDs & Real Gear Across Off-Screen and On-Screen

Every Named NPC and off-screen party member keeps the same `npcId`, faction, weapon (`baseId` + element), and inventory whether ticking off-screen on the graph OR hydrated onto the tilemap in the player's current node.

**Checked (Fable, 2026-12-23).** Nothing like it yet: enemies and allies get an id from `World.nextId` and are wiped whenever a floor loads, and an enemy has a kind, not gear. A weapon is a real `Gear` object (three parts, elements): keeping one for every party member costs save size (E11).

#### E5. Unbreakable Tower Path for Automated Tests

Ensure the starting settlement always keeps a clean, reachable path to the Tower Gate so `tests/bot.ts` and `scripts/browser-check.mjs` remain green across every Overworld phase.

**Checked (Fable, 2026-12-23).** **True** that both exist and both walk from the town to the tower gate, which stands in the one town screen today.

**E6 to E12, "Anti-Screwup Engineering Rules".** The brief: Complex interacting simulations fail silently (all unit tests pass while the world feels dead, chaotic, or unreadable). Enforce these **7 ironclad engineering rules**:

#### E6. Ruthless "80/20" Thin Verticals First

Prove every layer is fun in its smallest possible form before widening it:
- Economy V1: **4 resource buckets** (`Food`, `Ore`, `Wood`, `Luxuries`), not 25 goods.
- Named NPCs V1: **~6 Named NPCs** (King, Chancellor, Bandit Chief, Smith, Baker's Daughter, Rival), not 30.
- Schemes V1: **3 schemes** (`Raid`, `CornerMarket`, `ExposeSecret`), not 20.
- Traces V1: **Transit Logs + Combat Marks** before middleman ledgers.

**Checked (Fable, 2026-12-23).** Restates the proposals of R5, R6 and R8, which are still to be confirmed one at a time. New here: traces start with transit logs and combat marks, before any middleman ledger.

#### E7. Build a Dev-Only "World Sim Inspector" With Phases 1–2 (NON-NEGOTIABLE)

Just like the in-game Test Room unlocked fast combat tuning, build a dev-only **Sim Inspector** (in-game test switch and/or CLI reporter) that lets the owner click **"Step 1 Year / 10 Years"** and read a plain-English ticker (`Yr 12: Red Hand raids East Mine → Iron 2.1x → Merchant Vane hoards → Scout reports to King`), plus 1-click inspection of any Settlement's tier/vassals/prices and any Named NPC's Belief Table, Sliders, and Active Scheme.

**Checked (Fable, 2026-12-23).** The test room exists (`src/sim/testroom.ts`, twelve scenes, behind the pause screen's test switches). A printed reporter fits `scripts/`. The inspector reads the rules and never writes to them.

#### E8. Automated "Health & Fun" Simulation Invariant Tests

In Vitest, simulate **20 random seeds across 50–100 years** and **FAIL** the suite if:
- Worldgen fails to produce 2 warring kingdoms within cap (`150–250 yrs`, `<300 ms`).
- All settlements die out OR grow unchecked to max tier everywhere.
- Prices stay flat at `1.0x` forever *(dead economy)* OR stay stuck at max cap forever *(collapsed economy)*.
- A non-crafting player cannot buy basic gear during a mine disruption *(soft-lock check)*.
- Zero raids/schemes/prayers/scandals fire over 10 years *(boring world)*.
- Over 50% of Named NPCs die by Year 3 *(too chaotic)*.
- Save JSON exceeds `500 KB` after 100 simulated years *(save bloat)*.

**Checked (Fable, 2026-12-23).** `npm test` takes about 3 minutes today (365 tests); 20 seeds over 50 to 100 years each must fit in that, which is one more reason for E3's small graph. The thresholds are the brief's numbers, to be tuned.

#### E9. Strict One-Way Layer Dependencies

`World Graph & Clock` → `Settlements & Economy` → `Macro Events & Traces` → `NPCs, Beliefs, Schemes & Prayers` → `Dialogue, Info Hubs & UI`. Higher layers only read lower layers; a dialogue or UI bug can never corrupt saves or economy math.

**Checked (Fable, 2026-12-23).** Fits the four code layers (the first four sit in `src/sim`, the last is drawn in `src/game`) and "every new system gets its own file".

#### E10. Hard Playtest "Fun Gate" Between Phases

Never start Phase N+1 until the owner has played Phase N and confirmed it feels fun (never pile Social Sim onto a boring Economy hoping Social will rescue it).

**Checked (Fable, 2026-12-23).** The same rule this project already has (top of `docs/ROADMAP.md`: no stage starts until the one before is playable, live, and the owner has said go), with "fun" added to it.

#### E11. Save Size Pruning Now — Expandable Later

Browser `localStorage` has a **~5 MB limit**. For now:
- Auto-expire `Transit Logs` after ~2–3 days.
- Prune minor trade/gossip `Fact`s after 1–2 years.
- Keep **major `Fact`s** (wars, city founding/falling, marriages, murders, raids, scandals, legendary deeds) permanently in History/Chronicles.
- **Design for expansion:** Keep pruning thresholds as clean config constants so history/fact retention can be expanded cleanly once local PC file export / `IndexedDB` (hundreds of MB) or Era 2 online server saves are added.

**Checked (Fable, 2026-12-23).** **True:** the save is in the browser's `localStorage` (`src/game/storage.ts`). Not measured: how big today's save is. **Measured since (piece 2 of Phase 1):** 20 to 30 KB a saved world, 6 kept whole, about 120 to 180 KB a save. **The move to `IndexedDB` with export and import is parked by the owner (N121; section 9.9): "do not touch saves now".**

#### E12. Text-Heavy Social UI Strategy (Canvas vs. HTML/DOM Overlays) `[AGY proposal — confirm before coding]`

Recent review logs show Phaser `1280×720` pixel-math menus repeatedly suffer from text overlaps and clipping—and Overworld Maps, Info Hub boards, contextual Dialogue, and Clue Journals are far more text-heavy than weapon cards. Keep all new social/world screens strictly decoupled behind `MenuHost`, and **ask the owner cleanly in plain language before Phase 4** (with a clear pros/cons recommendation, since the owner doesn't code) whether text-heavy social/map/dialogue panels should render as **HTML/DOM overlays** (CSS flexbox/scrolling, vastly faster & cleaner) while combat stays 100% in Phaser.

**Checked (Fable, 2026-12-23).** **Against a decision.** Question 7 of this plan, answered 2026-12-18: "the game's own toolkit is extended; no web-page menus", which the owner agreed to on the condition "make sure we can change it later without breaking things"; the three rules of stage 2 were built for exactly such a swap, so the door is open. The faults E12 names are real (archive N90). The costs written down in section 8 still hold: web-page panels sit outside the game's scaled picture, outside the browser check's pictures and its text check (`textFaults` reads the game's own text only), and outside any later controller version. **A proposal: to ask before Phase 4, with both sides laid out.**

### 9.3 The six phases (the brief's table, unchanged; "Starts After Step 3 Finishes")

Each phase ships playable on `alpha`, passes its tests + Sim Inspector checks, and waits for the owner's go:

| Phase | Exact Modules & Scope | Verification & Playable Exit Gate |
|---|---|---|
| **Phase 1: World Graph, Clock, Dynamic Settlements & 2-Kingdom Worldgen** | `src/data/overworld.ts`, `src/sim/overworld.ts`, `src/sim/settlements.ts`, `src/sim/worldgen.ts`, `src/game/menus/worldMapMenu.ts` + **Sim Inspector v1**. 20–30 geographic Map Nodes + road edges, `day/season/year` clock, unified `Settlement` (`tier 0..4`: Wild → Settlement → Village → Town → City, Town Hall cap, `parentId`, `factionId`), **2-seed-city macro worldgen** into 2 warring kingdoms + vassals + bandits (`<300 ms`), walkable hydrated nodes, edge gates, signposts, World Map travel (speed-scaled travel time), save migration. | **Tests:** All nodes connected; 20 seeds finish worldgen `<300 ms` with 2 warring kingdoms & >=6 settlements; leaving/returning preserves state; old saves migrate; `tests/bot.ts` ascends. **Playtest:** Walk across nodes, open World Map, step years in Sim Inspector. |
| **Phase 2: Living Economy, NPC Market Makers, Buildings, Farming & Player Founding** | `src/sim/economy.ts`, `src/sim/buildings.ts`, `src/sim/farming.ts`. 4 core resource buckets, Village→Town→City→Castle sink, dynamic prices, **NPC market makers as single-player soft floor** (~2x import spike during shortages, never deadlocks), buying/rebuilding buildings, useful house furniture, farming, organic resource settlements/villages, and **Player founding a Tier-1 settlement** (as faction vassal OR new faction recruiting settlers). *Step 2 tie-ins:* connect Overworld mines/nodes to **material purity (`N96–N97`)** and keep room for the parked **reincarnated forging-strain dial (`N98`)**. | **Tests:** 50-year Health Test (bounded prices, zero `NaN`, non-crafting player never soft-locked, settlements upgrade/downgrade cleanly). **Playtest:** Buy out Ore, watch smith prices spike, farm, own a shop, found a settlement. |
| **Phase 3: Macro Parties, Phased Events, Hydration & Procedural Traces** | `src/sim/events.ts`, `src/sim/traces.ts`. Off-screen parties (`bandits`, `merchants`, `patrols`) with real gear/inventory, phased timelines (`approaching → fighting → looting → fleeing`), live hydration on player arrival (Flying Master vs. Foot Fighter vs. aftermath), defend/ignore/join-bandits outcomes, **Combat Marks** (weapon + element), **Fading Area Transit Logs** (including normal merchant/hunter red herrings), stolen goods moved in economy. | **Tests:** Arrival tests at `t=3s`, `t=70s`, `t=120s`; off-screen raid leaves identical weapon/element marks + transit logs + moves stolen goods; Transit Logs fade after 3 days. **Playtest:** Rush to a raid early vs. late; tell bandit tracks apart from hunters & wagons. **N139 (2026-12-26; section 9.14): lean. Live roads, carriages, ambushes and banditry, parties and traders that move, and a refused claim on the player's settlement fought as a live siege ("MUST become live combat"); traders begin to act on what they have heard, not on true prices; the Tower admits three. The plan: `docs/OVERWORLD_PHASE3.md`.** |
| **Phase 4: Named NPCs, Personality Engine, Contextual Dialogue, Companions, Dojos & Starter Stories** | `src/sim/npcs.ts`, `src/sim/facts.ts`, `src/sim/dialogue.ts`, `src/sim/companions.ts`, `src/game/menus/dialogueMenu.ts`. ~6–15 Named NPCs (4 sliders + tags + Shared Scar Tissue memories + crowd awakening), unified `Fact` log + pruning (`E11`), **2nd/3rd-person contextual Topic+Intent dialogue** (small talk, Charisma, situation context, `"why do you ask?"` two-step follow-up, `hates_small_talk` telegraphs), employees & fighting companions (pathfinding, health, boss-room pull-in, saved), **Overworld Dojos & Teachers (`N92`: Body Skills including gear-specific recipes like Spiked Boots, plus Parry & Push Beyond QTE practice)**, 3–5 handmade starter stories, **HTML/DOM vs. Canvas UI decision (`E12`)**. | **Tests:** Willingness gate, `hates_small_talk`, `"why do you ask?"` flow, companion follows across floors/boss rooms, 100-yr `Fact` pruning `<500 KB`. **Playtest:** Chat, build a bond, visit a dojo, hire a companion, run a starter story. **N139 (2026-12-26; section 9.14), added: hireable NPCs, grunts and stewards who keep farms, shops, estates and orgs running ("Essential"); the overworld and the Tower taking turns by trials, up to a Final Trial that opens the Path of Ascension; a thin Fate Prelude (3 or 4 early-life cards with a skip; whole in Phase 6). The owner's name for the phase: "Named NPCs, Sects & Hireable Grunts".** |
| **Phase 5: Beliefs, Propagation, Secrets, Schemes, Vassal Wars, God Prayers & Info Hubs** | `src/sim/beliefs.ts`, `src/sim/schemes.ts`, `src/sim/reputation.ts`, `src/sim/prayers.ts`, `src/sim/infohubs.ts`. Private Belief Tables, **interceptable scout/witness propagation**, `Fame/Reverence/Fear`, universal loyalty/faction Secret exposure + **Scandals** (bigamy + secret bandit guild!), **6×3 Scheme LEGO bricks** (starting with 3 schemes, Dumb 1-step vs. Smart 2-step + middlemen), Vassal taxes/revolts + Town Hall attack downgrades (spawning Ruins), **God / Heavenly King Prayers** (fair + monkey's paw deadlock breaker), **Smart NPC Info Hubs** (Strategist / Bandit Chief / Seduction Demon boards + intel rewards). | **Tests:** Zero-witness raid stays hidden; intercepting scout stops exposure; exposed bigamy/bandit secret triggers Scandal; Smart patron uses middleman while Dumb patron leaves sloppy clue; God Prayer breaks forced starvation deadlock; Info Hub only shows its own network's beliefs. **Playtest:** Run a double life, dismantle a conspiracy, visit an Info Hub. **North-star (the owner, 2026-12-24, archive N135): the Era 1 north-star playthrough can be played from its first line to its last (section 9.12): the small town with a sect, the tavern sighting, the red door and the secret knock, the jobs, the headquarters under a mayor who leads the guild, the coup, the climb with the guild's help, the ascension.** **N139 (2026-12-26; section 9.14), changed: NPCs choose by a small utility rule from a deck of scored Social Action Cards (Root Wants, four sliders, private beliefs with delayed intel; 12 to 15 cards first, built to grow to 40 to 60 and more), "NO rigid `"if broken goal → automatic vendetta"` scripts"; each offer is paired with a venue; honest traders become whole here (speculation, rumour boards, false rumours, Merchant Guilds). The owner's name for the phase: "Schemes, Betrayal & Romance". How the cards sit with the scheme bricks of rule B1: question 66.** |
| **Phase 6: Perception/Stats, Interrogations, Chronicles & (Late Era 1) Generations + 100-Yr Seclusion** | `src/sim/investigate.ts`, `src/sim/chronicle.ts`, `src/sim/seclusion.ts`, `src/game/menus/journalMenu.ts`. `Perception / Mind / Charisma` stats (`Z` Awareness + trace depth + dialogue tells), **3-step Interrogations**, **"3 Doors" companion delegation** (`max(player, companion)` + loyalty twist), Turning-Point **Legend Scrolls & Epithets** on True Form stele. Then (Late Era 1 / Social Generations): aging/heirs/automatic succession, **Post-Ascension Immortal Return**, and **Upgradable Cave 100-Year Seclusion** (fast-forward montage in Era 1; offline real-time option in Era 2–3). | **Tests:** 3-Doors test proves both 1-Perception brute + companion/force AND 10-Perception solo detective solve a conspiracy; 100-year cave fast-forward keeps world alive across 3–4 generations with `<500 KB` save; Chronicles & Epithets record cleanly. **Playtest:** Full 0 → Ascension life, inspect Legend Scroll in Heaven, test multi-decade cave seclusion! |

**2026-12-26 (archive N141; section 9.16): six structural fixes for Phases 4 and 5, decided by the owner, and the answers to Phase 3's nine questions.** One stack of three layers takes the place of the "6×3 Scheme LEGO bricks" in the row of Phase 5 above (six mutations, missions and parties, Action Cards and venues); three pipes are added (a snub that is re-scored at once, word of you that moves what people believe of your power, and a sect's master a king can call down); three lean pillars from Phase 4 (`Might / Realm`, `Perception`, `Presence / Charisma`, where the rows of Phases 4 and 6 say "Perception / Mind / Charisma"); light `kin` links on named NPCs; a cast of three tiers (15 to 25 named movers, not the "~6–15" of the row of Phase 4); and from Phases 4 and 5 a fight lost to people brings the five-outcome defeat table, while beasts and the Tower keep the day and the bed. **Phase 3's picks are all approved, its piece 5 is kept, and three is the Tower's cap for players and companions; Phase 3 still waits for its go.**

**2026-12-26 (archive N140): Phases 4 and 5 together are the Era 1 "Heart Check" milestone, with narrated dialogue and scene cards arriving alongside the scheming NPCs; everything put off stays in a queue after it and nothing is cut (section 9.15, with living Tower Lands). The question of web-page text panels (rule B6; question 19) is asked before Phase 4 starts.**

**2026-12-26 (archive N139): Phase 2 is closed and approved as built, the fun gate is refined (section 10, "C, refined"), and the rows of Phases 3, 4 and 5 above each gain a line marked "N139" (section 9.14 has each change with what it meets today).** Phase 3 is planned lean in `docs/OVERWORLD_PHASE3.md`: parties on the roads, the road you walk, ambushes, a host at your gates when a claim is refused, the Tower's three. Of the brief's own row for Phase 3, Combat Marks and arriving part way through a fight are proposed to wait for Phase 5 (Fable's pick, asked with the plan: question 61). **Not approved yet and nothing of it built.**

**2026-12-24 (archive N135): the owner's north-star playthrough is added to Phase 5's exit gate in the table above (the one change to the brief's table besides the bandit camp's phase), and Phases 4 and 5 gain the additions of section 9.12, all written down only. From the same message: the remaining pieces of Phase 2 (3 to 6) are built straight through with no stop between them, and a skeptical self-audit comes before each phase's fun gate (`CLAUDE.md`, "How a phase is run").**

**2026-12-24 (archive N130): the plan for Phase 2 is approved with seven answers and two fixes to its numbers, and its piece 1, "a world with prices", is built on the alpha; the work stands at the stop after it** (the owner reads three printed markets and the long runs' numbers before piece 2). What was built and where it differs from the plan's first numbers: `docs/OVERWORLD_PHASE2.md`, section 6, "Piece 1".

**2026-12-24 (archive N129): the fun gate of Phase 1 is passed** ("the world is fine, big but shallow, like a worse version of the tower, but the stuff I want too add is in the plan already, so what's next?"), and **the plan for Phase 2 is `docs/OVERWORLD_PHASE2.md`**: six pieces (a world with prices; the market; the Tower feeds the markets and purity from the ground; farming, cooking and furniture; buildings you own; a settlement of your own). **Not approved yet and nothing of it built.** Three things the owner locked with it are answered below (questions 20, 26 and 30 of 9.5), and one line of the table above is changed by the owner's word: **founding your own bandit camp is Phase 3, not Phase 2** (9.10).

**Parked at the back of Phases 5 and 6 (the owner, 2026-12-23, archive N121; section 9.9):** orders and commander defiance after everything else of Phase 5; subjective justice, summons scrolls and rare trials after everything else of Phase 6, and only if the owner has found Phase 5's social drama fun (E10's gate); a move of the save to `IndexedDB` with export and import, at Phase 5 or 6 or when a save passes about 1 MB. None of them is in the table above, and none may delay Phases 1 to 4.

**Checked (Fable, 2026-12-23), the six phases.** None of the files named exists yet; their names agree with the ones this plan already used (`overworld.ts`, `economy.ts`, `buildings.ts`, `farming.ts`, `npcs.ts`, `companions.ts`). The pointers are right: N96 and N97 are purity, N98 the forging-strain dial (parked), N92 the dojos and teachers with the Spiked Boots. What Phase 4 lists for companions (path-finding, health, being pulled into a ruler's room, being saved) is stage 5's list above.

**How the six phases sit on the old stages 3 to 7 (Fable's reading; the owner has not said the old stages are replaced):**

| Old stage (section 3) | In the six phases | What changes |
|---|---|---|
| Stage 3, the overworld (one city, villages, plots, gates, signposts) | Phase 1 | Much bigger: a graph of 20 to 30 nodes, settlements that rise and fall, a world made by running the rules, a World Map. Gates and signposts stay. |
| Stage 4, the economy, growth, buildings, farming, furniture | Phase 2 | NPC market makers as the soft floor, four buckets, founding a settlement. D13's "player demand is 50%" is not mentioned. |
| Stage 5, people you hire | Phase 4 (companions, employees), Phases 4 and 5 (named people) | The "four extra facts" become sliders, tags, wants and belief tables. |
| Stage 6, wild segments (D17, D18) | **Not in the six phases** | To ask. |
| Stage 7, stories and the tribulation | Phase 4 has "3–5 handmade starter stories"; the life record's deeds are Phase 6's chronicles | **The tribulation (D20, C14) is not in the six phases.** To ask. |
| (nothing) | Phase 3 (events and traces), Phase 5 (beliefs, schemes, prayers, info hubs), Phase 6 (stats, interrogations, generations, seclusion) | New. |

**Also not in the six phases, though the owner has asked for them around the overworld:** the path of ascension (N41); a land's first floor as that land's overworld (N53; R2 only says the template is reused); the overworld's own slot machines (N57: "the basic ones you can find in the overworld"); the in-game wiki, which the owner has placed before all of this (N84, N101).

**After Phase 6, in this order (the owner, 2026-12-23, N104): wild segments (D17, D18), then the tribulation (D20, C14), then the path of ascension (N41).** The old stages 6 and 7 above say what was planned for the first two.

### 9.4 The twelve proposals of the outside reviewer (each to confirm with the owner before coding, when its phase begins)

**2026-12-26 (archive N143; section 9.17): P12 is answered by the owner: Hybrid (HTML/DOM overlays for text-heavy screens, the world in Phaser).**

**2026-12-26 (archive N141; section 9.16): P7, P8 and P9 are settled by the owner.** P7: not six named NPCs but about 15 to 25 named movers, over a tier of residents and grunts. P8: the three first schemes become missions in one stack of three layers. P9: three lean pillars enter with Phase 4 (`Might / Realm`, `Perception`, `Presence / Charisma`). P12 (web-page panels) is still asked before Phase 4; P10 with Phase 6.

**2026-12-23 (archive N111): through the standing rules of section 10 the owner took as their own P1 (rule A3), P3, P4 and P5 (rule B4), and P6, P7 and P8 (rule B1). P12 is asked before Phase 4, as rule B6 says. Still the reviewer's proposals, to confirm: P2, P9, P10, P11 (Fable's picks for P2 and P11 are in `docs/OVERWORLD_PHASE1.md`).**

| # | Where | The proposal | Asked when |
|---|---|---|---|
| P1 | R2 | 20 to 30 map nodes a continent (50 to 100+ later). **48 since 2026-12-23, the owner's word (N124).** | Phase 1 |
| P2 | R3 | Settlements stand on pre-seeded geographic nodes, so nothing overlaps or breaks roads | Phase 1 |
| P3 | R4 | The two seed cities start on opposite sides of a contested high-value resource belt | Phase 1 |
| P4 | R4 | The pre-run is capped at 150 to 250 macro-years and under 300 ms | Phase 1 |
| P5 | R4 | Safety rails: neither capital can be wiped out in the pre-run; a war is sparked by about year 180 | Phase 1 |
| P6 | R5, E6 | Four resource buckets first: Food, Ore, Wood, Luxuries | Phase 2 |
| P7 | R6, E6 | About six named NPCs first (King, Chancellor, Bandit Chief, Smith, Baker's Daughter, Rival) | Phase 4 |
| P8 | R8, E6 | Three schemes first: Raid, CornerMarket, ExposeSecret | Phase 5 |
| P9 | R14 | Perception, Mind and Charisma enter with Phase 4 or Phase 6, or with simple defaults earlier | Phase 4 |
| P10 | R18 | Era 1: chosen fast-forward seclusion (1, 10, 50, 100 years) with a montage and automatic succession; Eras 2 to 3: real-time offline seclusion | Phase 6 |
| P11 | E1 | A year rolls over every N days (30 or 60) | Phase 1 |
| P12 | E12 | Text-heavy social, map and dialogue panels drawn as web-page overlays; combat stays in Phaser | Before Phase 4 |

### 9.5 Questions and contradictions (ask ONE AT A TIME; none is resolved here)

**Now, before anything is built** (the order they are asked in is at the top of `docs/ROADMAP.md`):

1. **What is step 3 now?** The briefs say bloods and the checks. The owner (N101): bloods stay as they are; the in-game wiki is its first step. Still wanted before the overworld, or not: the printed list of the strongest thing per floor, and the focused tests? **Taken as read 2026-12-23 (the owner did not answer; N104): the wiki, then the printed list (the owner's own brief asks for it), then the overworld. The owner can still say otherwise.**
2. **The cut list (R19).** May the five proposed cuts of section 8 of `IDEAS_6.md` (and its one note) move to `docs/CUT_IDEAS.md`, all of them or only some? **Answered 2026-12-23 (N109): "cut the top 4 and leave the 5th one for later". The four were moved the same day; the note was not spoken of and stays a note.**
3. **Do the six phases replace stages 3 to 7 of this plan?** And with them: are wild segments (D17, D18), the tribulation (D20, C14) and the path of ascension (N41) dropped, later, or simply missing from the six? **Answered 2026-12-23 (N104).** The owner: "should they?" Fable: yes, they cover all that stages 3, 4, 5 and the stories of 7 held; read as replaced unless the owner says otherwise. **The owner: "those three can go in that order at the end of the overworld": after Phase 6, wild segments, then the tribulation, then the path of ascension.**
4. **The in-game wiki's own questions** (what it shows first, where it opens), when it starts.

**Where the briefs sit against what the owner said before** (each when its phase begins, or sooner if the owner wishes):

5. **Multiplayer after how many worlds?** D47: after one cleared world. R1: for players who have run 10+ worlds. (Era 2.)
6. **Time.** D25 and N100 ("For now, no time passes until you beat the last floor") against E1 (travel, floor clears, resting and seclusion all move the clock). And this plan's question 10: "resting cannot print money". What moves a day, how many real seconds a day is (R11 counts raids in seconds), and whether the clock runs while you are in the tower or in a menu. (Phase 1.) **Answered 2026-12-23 (N104): "Time moves at half speed while you are in the tower. Otherwise it just runs on a clock of like idk whatever feels good? We can have a slider for testing."** So: a running clock, half speed in the tower, the length of a day found by feel, a test slider. Still to settle at Phase 1 (Fable's holes): the clock stops when the game is paused or a full-screen menu is open; standing still must not pay; with two players, half speed only when everyone is in the tower; and whether felling a ruler still jumps the year (D25).
7. **C8, and D13.** One city with a castle (D11) and plots that open as you climb, half by player demand (D13), against R3's settlements with Town Hall caps and R4's two kingdoms. Is D13's 50% rule kept in some form? (Phase 1 and 2.) **Answered 2026-12-23 (N104): "Yes? WDYM?"; explained the same day and read as yes: settlements replace the fixed city and its plots.** D13's 50% rule lives on as plain demand: what the player buys is part of what the economy sees.
8. **Villages.** N67: "villages that always farm" and "a few border villages that can change hands". R3: a village can become a town and a city, and anything can fall a tier. (Phase 1.) **Answered 2026-12-23 (N104): "Yes": a village can grow into a town.** To guard at Phase 1: something must still farm (a town needs villages under it; E8 fails a world that starves itself).
9. **Good and evil.** N46: two factions, good and evil, "At first evil is just bandits". R4: two rival kingdoms, with bandits and thieves' guilds as by-products. Is either kingdom the evil one? (Phase 1.) **Answered 2026-12-23 (N104): "evil is subjective": neither kingdom is the evil one.**
10. **Where a world's history lives across lives (E2).** A `Run` is one life. Does a world keep its overworld when its player dies and comes back, replays it, or hands it to an heir? (Phase 1; it decides the save's shape.) **Answered 2026-12-23 (N104): "Yes? Right?": a world keeps its history across lives.** So the overworld's lasting state is stored with the world, apart from the life. To settle at Phase 1: how many whole worlds one browser can hold (about eight to ten at 500 KB each), and what an older world shrinks to.
11. **Two players.** The briefs speak of "the player" and of drawing "only the node the player stands in". The rules must never assume one player: may two players stand in different nodes? (Phase 1.) **Answered 2026-12-23 (N104).** The owner: "why not?" Fable: because of cost; the rules hold one live place for the whole party today. Fable's pick, unless the owner says otherwise: Phase 1 keeps the party together and stores everything by node, so splitting up can come with online play.
12. **The GOAP.** N49: "Can we build a custom GOAP?", with fourteen questions. R8: no open-ended solver, small scheme bricks. Does R8 replace N49, and what of "do I have authority", "is this what the majority wants", "how can I justify it" and the alignment system? Also: what `ExposeSecret` is built from, since it is none of the nine bricks. (Phase 5.) **2026-12-23 (N111): the owner's standing rule B1 says "NEVER build an open-ended general-purpose GOAP solver". Read as R8's bricks taking the place of N49's solver, and said to the owner. What becomes of the fourteen questions (they can live on as what each brick checks) is still to ask at Phase 5.**
13. **Marriage and heirs.** The owner kept families, marriage, aging and heirs out of V3 ("when we do all the social stuff"); proposed cut 1 is about marriage. R9 makes marrying an ordinary Fact (Phase 5) and R18 brings heirs and aging (Phase 6). Is this plan where the social simulation goes (question 24 above)? **ANSWERED FOR PHASES 4 AND 5, 2026-12-26 (N141, fix 4; section 9.16): named NPCs carry light `kin` links made at worldgen (`spouse`, `parent`, `child`, `concubine`); "Full pregnancy/aging/multi-generation child-rearing stays parked for later".**
14. **Standing.** The two pillars, Combat Power and Influence (N22), against Fame, Reverence and Fear (R9). And "Infamy", which R9 names once: is it Fear? (Phase 5.) **2026-12-26 (N141, fix 3): still open. The owner's third pillar, Presence / Charisma, is "influenced by Fame, Realm, and social choices"; how it sits beside Fame, Reverence and Fear is to settle in Phase 5's plan.**
15. **Stats.** Strength, dexterity and spirit (N67, N42; parked) against Perception, Mind and Charisma (R14). One list or two? Is "Spirit Sense" the owner's spirit? What "willpower" in R13 reads from. (Phase 4 or 6: P9.) **ANSWERED 2026-12-26 (N141, fix 3; section 9.16): one list of three lean pillars from Phase 4 on: `Might / Realm` (level, Tower clears, gear), `Perception`, `Presence / Charisma`. "Do NOT build a bloated RPG stat sheet." Strength, dexterity and spirit stay parked; R14's Mind is not among the three.**
16. **The director.** N50 (the NPC heavenly kings to start; a subtle hand that injects drama) and R16 (gods who answer prayers): one and the same, or both? Is the "Demon King" who answers a prayer the ruler in the tower? (Phase 5.)
17. **Spoken lines or narration.** N25: "a large library of written lines". R12: the game tells you what was said. (Phase 4.)
18. **The epithet's bonus.** How big next to the worth of a life's deeds (D52 to D55, C13)? And the god's moniker of N45 and N48: the same thing as an epithet? (Phase 6.)
19. **Web-page panels (P12)** against the decision of 2026-12-18. (Before Phase 4.) **ANSWERED 2026-12-26 (N143; section 9.17, item 2): Hybrid. The world is walked in Phaser; text-, data- and social-heavy screens become HTML/DOM overlays. It replaces the decision of 2026-12-18. What is left to settle is question 79.**
20. **Four buckets and step 2's materials.** How Food, Ore, Wood and Luxuries meet the five forms, each land's finds and N67's "Villages farm (all materials)". (Phase 2: P6.) **ANSWERED 2026-12-24 (N129, decision 1): four buckets and concrete chains tied to them.** The owner: "Keep town-to-town macro stockpiles, trade, and dynamic prices on the **4 core buckets** (`Food / Ore / Wood / Luxuries`) so the macro economy stays fast and rock-solid, while **player farming, cooking, and town shops** support concrete chains (`wheat → bread → meat → sandwich` + equipment/building crafting inputs) tied cleanly into those 4 buckets." So a settlement never keeps wheat or ingots: it keeps the four. A concrete thing belongs to one bucket and is worth so many units of it; buying one takes those units out of the place's stores and selling one puts them in. The five forms meet the buckets the same way (an ingot or a clump is Ore, logs are Wood, a sheet or a bucket is Luxuries): Fable's sorting, in `docs/OVERWORLD_PHASE2.md`, pieces 2 to 4. With it P6 (four buckets first) is the owner's own.

**From the six pillars of presentation (N116; section 9.7), each when its piece is reached:**

21. **ANSWERED IN PART 2026-12-23 (N127, "A"): the headline is one line under the place's name as you arrive, and Phase 1 has it, from the chronicle (built: `src/sim/headline.ts`). The Event Cards are still to ask.** As it was asked: **The headline and the cards against "not more HUD".** The owner's standing rule C: "Tell the player about the world through info hubs and prayers in the world, not more HUD." Pillar 3's World Pulse Headline shows on screen when you step into a settlement, and pillar 1's Event Cards pop up over the game. Do they count as HUD? If the headline is wanted: where it is shown (under the place's name as you arrive, on a notice board in the square, both), and whether Phase 1 already gets one from what a world knows. (Phase 1, piece 4, or Phase 2.)
22. **The first 15 minutes against the clock.** The world's rules run once a season, and a season is 22 minutes of walking or 45 of climbing (N114's pace), so a new player who climbs for ten minutes usually comes home to a world that has not turned. To "see something visibly shifted while they climbed": stage the first return, let some things move by the day, or leave it to chance? (Phase 1, piece 5, or Phase 2.)
23. **The pillars with no phase.** Collector-card loot and True Fire pulls; music and ambience; the small feedback; the seed copied with a click. When is each wanted: woven in as small pieces now, or kept for the last rework of loot and dungeons (N109)? (Any time; Fable's places are in 9.7.)
24. **N112's "do NOT build any of these now".** Its item 6 ("A pass over game feel": hit-stop on parries, crits and kills, scars left by a fight) is the same work as pillar 2's micro feedback. Does N116 lift the hold for that item, or does it still wait? (When the first of it is reached.)
25. **An Event Card with no choices.** The brief gives a card "2–3 bold choices", which need the people of Phases 4 and 5. Kingdoms already declare war and sack your home in Phase 1: is a plain card for those wanted before there are choices to offer, or do they stay in the chronicle and on the map until Phase 4? (Phase 1, piece 5.)
26. **Wheat, bread and a sandwich against four buckets (N117).** The owner: "As long as there's a way to go from wheat to bread and then add meat to the bread to make a sandwhich, and everything needed for crafting equipment and buildings, we've got enough infrastructure for now." Standing rule B1 starts the economy with four buckets (Food, Ore, Wood, Luxuries). A chain inside Food is three goods and two workshops: are chains like it part of Phase 2's first slice, in settlements' own stores or only in what the player crafts? (Phase 2, with question 20.) **ANSWERED 2026-12-24 (N129, decision 1): in what the player farms and cooks and in what the towns' shops sell, never in the settlements' own stores.** The chain is wheat, bread, meat, a sandwich, with what equipment and buildings are made of beside it. Planned in `docs/OVERWORLD_PHASE2.md`, piece 4.
27. **ANSWERED 2026-12-23 (N124): "Add them early for testing's sake?": yes, inside piece 4** (its price and speed are first guesses to make). As it was asked: **The hired carriage (N117: fast travel "a must have").** In piece 4 of Phase 1 with the first travel, or after it has been walked once? From where to where, for what price, and how many of the road's days it saves. (Phase 1, piece 4.)
28. **Where the Tower stands during history (N119: the Tower Beast Tide).** The brief asks for a rare surge of monsters out of the Tower into nearby lands. The Tower stands beside the home village, and the home is chosen on the last day of history as the place most out of the way then (N117). (a) Fix the Tower's place when the map is made, at an edge far from both capitals; the home is then the settlement nearest it (or one founded at its foot), and the tide can empty outposts near it for 150 years. This changes how the home is chosen. (b) Keep the home chosen at the end, and leave the tide until the Tower has a place of its own on the map (piece 3 or 4). ASKED 2026-12-23. **ANSWERED 2026-12-23 (N120), neither: "Option C". "Put the Tower as its own landmark node in the MIDDLE of the map (the contested heart between the two kingdoms) from Year 1 of worldgen—separate from my starting home village!" and "Keep my starting home village out in the boonies". Built the same day, with the tide.**
29. **ANSWERED 2026-12-23 (N124): "Waystone is good for testing"** (a temporary waystone at home, and the road too). As it was asked: **How a new life reaches the Tower (N120).** The Tower stands in the middle of the map and the home about 4 roads and 8 days from it, through the belt. The owner: "keep a clean way for the bot and player to reach the Tower without breaking automated climbs—ask me one quick question if needed, e.g., whether the bot travels to the central Tower node or uses a temporary village waystone during Phase 1." (a) A waystone in the home village in Phase 1: one step to the Tower's foot and back, the road still there for those who want it. (b) The road is walked (or ridden: the carriage of question 27) each time, also after a death in the tower (N115). Nothing playable changes before piece 4. **THE FIRST QUESTION OF PIECE 4.**
30. **Who clears the Tower's floors for the markets (N120, idea 1).** "As deeper floors/Lands get cleared, more NPCs venture higher": cleared by the player only (then a world's markets follow one life's climb, and the next life in that world begins with better goods on sale), or by NPCs too (then the Tower needs a rule for who climbs, how far and how many die, while nobody looks)? And how today's level-30 town blacksmith and the shop that improves with each land sit under "Floor 1 is the top of common loot". (Phase 2; the people in Phase 4.) **ANSWERED 2026-12-24 (N129, decision 2): by the player, and kept with the world.** The owner: "Floor 1 gear is the ceiling of common overworld market loot initially; as **the player** clears deeper Lands in the Tower, higher-tier loot and ingredients gradually enter that world's markets (persisting on `World.overworld` across lives). Leave off-screen NPC Tower climbers for Phase 4." So the next life in a world begins with the markets its predecessor's climb opened. How the smith and the shop are set under it is Fable's pick (the shop sells up to Orange and the smith is level 24 at a world's start, each a step better for every land cleared, in the capitals first): `docs/OVERWORLD_PHASE2.md`, piece 3.
31. **The power ceiling and the Land teachers (N120, idea 2).** Which "final boss" (the last land's ruler, or what waits after ascension); whether a teacher's fight is a sparring fight with rules of its own (it ends before death, nothing dropped), as with the dojos of N92; whether the teachers are among a world's 5 to 15 named people (rule B1) or besides them. (Phase 4.) **2026-12-26 (N141, fix 2, pipe C): in part. Every sect has "at least 1 terrifying Sect Master / Elder (scaled ~70–90% of Tower peak, alongside 1–2 rare high-floor survivors)". The teachers' sparring fight, and one scale with N120's ceiling, are still to settle in Phase 4's plan.**
32. **The player as a commander (N120, idea 3).** Field commander (leading troops yourself) and strategy commander (plans from a map): one, both, and from what rank (a village's owner, a city's, a king). It needs armies that are things on the map, which are Phase 3's parties. (After Phase 5.)
33. **Who a commander is (N121, item 1).** One of the 5 to 15 named NPCs of a world (rule B1), or more people than that? And where do `loyaltyToKing`, `fearOfKing`, `homeAttachment` and `familyThere` live: R6 has four sliders and R7 has beliefs, neither has relationships, and an NPC's family is question 13. (The back of Phase 5.)
34. **One word, two shapes: the Fact (N121, item 1).** Phase 1's chronicle writes `{ what, who, whom, where, why }` (`src/sim/overworld.ts`); R9's planned Fact is `{ verb, actor, target, where, when, witnesses, tags }`; N121 writes `{ what: 'defied_order' }` and `Fact.witnesses`. One shape for both, or the chronicle beside the facts? To settle when Phase 5's facts are designed.
35. **Who keeps a Code (N121, item 2).** Kingdoms are factions. A sect is a tag on a place and a "Bandit Guild" is single camps and strongholds: do both become factions with people of their own, and when? (Phase 6; sects as factions touch Phase 4's teachers.) **2026-12-26 (N141, fix 2, pipe C): in part. A sect is a body with a master and a standing toward each kingdom near it (allied, neutral, hostile). Who keeps a Code is still open.**
36. **An execution, and losing a fight alive (N121, item 2).** Is an execution that is not escaped a death like any other, by the difficulty chosen (on Hardcore: the end of the journey by a verdict)? And "losing a fight to a faction you had decent standing with" needs a fight that can be lost without dying: the same rule as the Land teachers' sparring (question 31)? (Phase 6.) **2026-12-26 (N141, fix 6): in part. From Phases 4 and 5 a fight lost to people brings one of five outcomes, none of them death (robbed, imprisoned, forced labour, experimented on, rescued), each with a way out. An execution by a court's verdict (N121) is still to ask.**
37. **When the save moves (N121, item 3).** At Phase 5, at Phase 6, or only when a save passes about 1 MB? The cap of 5 MB is shared by the main game, the beta, the alpha and every old version, which are served from one address. And the tests' line of 500 KB (rule B3) is raised with the move, not before. (Phase 5 or 6.) **ANSWERED 2026-12-26 (N143; section 9.17, item 1): now. It is piece 0 of Phase 4, "BEFORE ADDING ANY NAMED NPCs". What the tests' line becomes is question 78.**

38. **The road as a place (N128, feature 1).** When walking a road meets a party: always a stop, a choice (pass, greet, rob), or only when one side wants something? Can your own hired carriage be stopped by bandits? How long may you lie in wait? (Phase 3.) **Fable's picks, asked with the plan of Phase 3 (`docs/OVERWORLD_PHASE3.md`, section 9, question 5): the walk stops only when someone stops you or you chose to watch or to wait; a hired carriage can be stopped; three days of waiting at a time.** **ANSWERED 2026-12-26 (N141): the picks are approved (`docs/OVERWORLD_PHASE3.md`, section 9, question 5).**
39. **Your own bandit camp (N128, feature 2).** Found a new one, or take over one you have beaten? Named recruits or a crowd? Lost off screen, or defended by you when an expedition comes? A second home with a bed? (Phase 2 or 3.) **ANSWERED IN PART 2026-12-24 (N129, decision 3): Phase 3**, "when live carriages and patrols actually exist on the roads to rob". The questions themselves are still to ask, when Phase 3 begins. **Fable's pick, asked with the plan of Phase 3 (`docs/OVERWORLD_PHASE3.md`, piece 5 and question 6): take over a camp you have beaten, thin and last; founding on fresh ground and named recruits wait for Phase 4.** **ANSWERED 2026-12-26 (N141): "KEEP Piece 5 in Phase 3 (small and gives a fun outlaw payoff right away)": taking over a camp you have beaten.**
40. **The first dojo and the thin Technique Table (N131 and its follow-up).** Where the dojo of the tutorial stands (a new life wakes in a home in the boonies, with no dojo); whether a wrong build at the table fails or works badly; whether a later life can skip it; and whether a table belongs in Phase 4 at all beside everything else that phase holds. (Phase 4; see 9.11.) **2026-12-26 (N143; section 9.17, item 8): the thin three-slot table in Phase 4's dojo stands; the table is a workbench of squares over four families of cards, and an HTML screen. The questions here stay, with question 86.**
41. **Six world-state changes and R8's bricks (N135).** `Position`, `Ownership`, `Body`, `Minds`, `Membership`, `Structure` beside R8's six base actions (Raid, Bribe, Threaten, Court/Ally, Hoard/Sell, Ambush/Assassinate) and three wrappers, which are standing rule B1. Are the six changes the layer under the bricks (a Raid is `Position`, then `Body`, then `Ownership`), or do they take the bricks' place? (Phase 4, before the first action is coded.) **ANSWERED 2026-12-26 (N141, fix 1; section 9.16): the six are the bottom layer of one stack, "the ONLY functions that edit world state"; missions and parties are the middle, Action Cards and venues the top. Rule B1's "6 base actions × 3 smart wrappers" is retired.**
42. **Residents against named people (N135; rule B1).** "~12–25 real job-bound residents" a city is 50 to 150 people a world; rule B1 says "about 6 named NPCs (5 to 15 a world) and a light crowd". Are residents a middle kind (a name, a job, a building, a routine; no beliefs, no schemes), with the 5 to 15 as the only ones who run the full engine? And how many a town and a village. The save's 500 KB line counts them all. (Phase 4.) **ANSWERED 2026-12-26 (N141, fix 5; section 9.16): three tiers. About 15 to 25 named movers a world run the cards and hold beliefs; job-bound residents and hireable grunts are a light middle tier ("~40 bytes each") who can be promoted; the rest is numbers.** **CHANGED 2026-12-26 (N143; section 9.17, item 4): the count is no longer 15 to 25. About 30 to 60 continent movers, and local notables by place (5 to 10 a village, 10 to 20 a big city), run in full only in the player's region. Question 80.**
43. **Which buildings open first (N135).** Inns, Town Halls, Schools, Guild Halls, Safehouses, Target Buildings: all in Phase 4, or the inn and the school first? An interior belongs to a building's slot in a settlement and is drawn from the world's state (rule A2). Phase 2's Town Hall opens as a ledger, not a room. (Phase 4.)
44. **Sightings before orgs (N135).** Chance sightings of org agents are listed under Phase 4; organizations, ranks and customs under Phase 5. A first org with a handful of agents in Phase 4, or the sightings in Phase 5? (Phase 4.)
45. **What an organization is (N135; with question 35).** Kingdoms are factions; a sect is a tag on a place; a bandit camp belongs to nobody. A Thieves' Guild with branches, ranks and a secret leader is a third kind of body. One shape for all (`Membership` in one place), and which of them keep a Code. (Phase 5.) **2026-12-26 (N141, fix 2, pipe C): in part, for sects (a master, a standing toward each kingdom near). One shape for guilds, sects and camps is still to settle in Phase 5's plan.**
46. **Being caught (N135; with N121).** The north-star playthrough says "not being caught by the local police"; there is no law before N121's justice, which is parked behind Phase 6 and only "if Phase 5 social drama is fun". A thin rule in Phase 5 (seen, wanted, caught: a fine, a fight or a cell), or N121 pulled forward? (Phase 5.) **2026-12-26 (N141): in part. Phase 3's thin rule is approved: a price on your head with a kingdom whose people got away to tell (`docs/OVERWORLD_PHASE3.md`, piece 2). From Phases 4 and 5 being beaten by its patrols brings the defeat table (fix 6). Law and courts stay with N121.**
47. **Missions and schemes (N135; rule B1).** Five kinds of mission (`Steal`, `Assassinate`, `EstablishBranch`, `HuntAgent`, `InfiltrateAndPuppetCoup`) beside the three first schemes (Raid, CornerMarket, ExposeSecret). Is a mission what a scheme hands out to whoever takes it, or a second list? Which missions are in the first slice. (Phase 5.) **ANSWERED 2026-12-26 (N141, fix 1; section 9.16): a mission is the middle layer, what "executes over days on the map"; a card of the top layer launches it. One list. The three starter schemes become missions (Fable's reading).**
48. **"AI Minds" (N135) against "No AI inside the rules"** (the brief, section 1, a default; R12: "plain code owns the logic"). A language model choosing among the six legal changes for a key NPC is the model deciding what happens. Parked and off by default; when it is reached: is that wanted, and where is a player's own key kept (never in the save). (Late Era 1 or later.)
49. **Perception before stats (N136, item 1; with question 15).** Glyphs over a cast "depending on your perception"; stats are parked by the brief of 2026-12-22 until the overworld has started, and the nearest thing built is awareness (hold Z). R14 already names Perception among its three (question 15: one list of stats or two). Is Perception a stat of its own, a level of awareness, or a skill that is practised by watching? And reading a technique off a master: is that the whole of learning it, or the first step of the dojo's drill (9.11)? (Phase 4.) **ANSWERED 2026-12-26 (N141, fix 3): Perception is a pillar of its own from Phase 4 on ("combat cast-glyphs, spotting disguises/tracks, discovering hidden doors/knocks"). How it grows, and reading a technique off a master, are for Phase 4's plan.** **2026-12-26 (N143; section 9.17, item 8): "`Perception` gates how many glyphs you can read from a master's cast; **Strain & Stability** gate casting observed recipes early". Reading is the first step; whether the dojo's drill follows is for Phase 4's plan (question 86).**
50. **Weight, and two standings (N136, item 2; with question 14).** A pack has stacks and no weight. Is weight a rule of every pack, in the Tower too, or only of a haul taken on a raid? And "an unjust king who still has good standing with civilians": a standing with each crown and another with its people is two numbers a kingdom, before there is one. Which is first. (Phases 3 and 5.)
51. **Sight, noise and evidence (N136, item 3; rule B1; with question 46).** Nothing in the rules sees or hears: an enemy chases what is near. Disguises, distractions and witnesses need sight and a noise's reach as a system of their own, on screen and off. Which phase holds its first slice, and how thin. And planted evidence is a clue made by hand, by the player: beside rule B1 ("never handmade clues or confession letters") is it a mark like any other, laid by a player's act? (Phases 4 to 6.)
52. **How many people live a life (N136, item 4; rule B1; with question 42).** A five-stage life run for every person of a world over 250 years is tens of thousands of lives; rule B1 keeps 5 to 15 named people a world and a save under 500 KB, and worldgen under its time limit. Lives for the named only, with the crowd as numbers? (Phase 4.) **ANSWERED 2026-12-26 (N141, fix 5): the cast has three tiers. Fable's reading: the five-stage life is lived by the 15 to 25 named movers only; a resident has none until promoted.**
53. **The owner's own open question (N136, item 4):** "Should we model a basic life structure for NPCs (esp important when we have generations) or let it be open ended and see what emerges?" To answer with them when Phase 4 is planned; generations and families are question 13's ground (marriage and heirs, kept out of V3 by the owner). **2026-12-26 (N141): still open (modelled or emergent). Fix 5 bounds whom it is for.**
54. **The defeat table beside the death rule (N136, item 5; N124, N126; with question 36).** Locked for Phase 1: a death anywhere costs a day and wakes you at the last bed slept in; Hard leaves your gear where you fell; Hardcore ends the life. Which of the five outcomes are deaths and which are not, on each difficulty? And prison, forced work and experiments must each have a way out a player can always find: a health test of its own ("soft-locked"). (Phases 4 to 6.) **ANSWERED 2026-12-26 (N141, fix 6; section 9.16): "Keep "1 day + wake at last bed" for wild beasts and Tower floors"; from Phases 4 and 5, losing to humanoid factions brings the five-outcome table, "with a strict anti-softlock guarantee (always an escape, ransom, or recruitment path out)". What the difficulties then mean: question 77.**
55. **A new life that is not chosen (N136, item 6).** "maybe you never get to choose what items and skills you will start with": it meets choosing how you look (V2), the Storage and the house that are "permanent and protected" (N114), and deeds and a founded settlement that "belong to the house" across lives (N130). Does being born into a living NPC replace those, or sit beside them as another way to be born? (Phase 6.)
56. **Trapping a guest (N136, item 7).** An inner world whose owner "has intentionally trapped you here" is, between players, a way to hold someone against their will. What always lets a player leave. (Era 2; nothing to ask before then.)
57. **A world armed by your own climb (N136, item 8).** The next life is level 1 in a world where the last one cleared five lands. Today the wilds beside the home are level 1 whatever was cleared. If guards and bandits carry what the Tower trade brings, what keeps the ground near a home safe for a new life: the roads from home still deciding, with the climb only raising the ceiling far away? (Phases 3 and 4.) **2026-12-26 (N141): answered for Phase 3 (the pick is approved: the road's people are as strong as the roads from home make them, as the wilds are). Arming them by the Tower trade waits for Phase 4.**

**From the closing of Phase 2 (N139; section 9.14). Those of Phase 3 are asked with its plan (`docs/OVERWORLD_PHASE3.md`, section 9); the rest when their phase is planned:**

58. **Who counts toward the Tower's three (N139).** Players, surely. The companions of Phase 4 (D27: they follow you into a ruler's room)? Summoned things (the skeletons of Bone Call, six at most)? And how the three sit with D57 ("incarnate with a team member ... scaled for two people") and with Era 2's parties. (Phase 3 for the rule itself; Phase 4 for companions.) **ANSWERED 2026-12-26 (N141): "YES — `3` is the unified Tower cultivator cap for players + Phase 4 companions (and Era 2 co-op too, updating D57 from 2 to 3); summoned skeletons do not count."**
59. **What "stand on your walls" is (N139).** A wall today is the edge of a place's map with a gatehouse on each road. Holding the gate, with the wall giving a gate to break and archers; or wall tops you can walk and shoot from, which is a second level of ground on every walled place. (Phase 3.) **ANSWERED 2026-12-26 (N141): the pick is approved. You hold the gate; a wall gives a gate to break and archers; walking the wall tops is for later.**
60. **A battle you are not there for, and which armies are live (N139).** A host marches for days: if you are not in the place when it arrives, the old weights decide. And besides the host of a refused claim: a war's army bound for your home or your own settlement, a bandit raid on them, every army of every war? (Phase 3.) **ANSWERED 2026-12-26 (N141): the picks are approved. Live: the host of a refused claim, and a war's army or a bandit raid bound for your home or your own settlement. A host that arrives without you is settled by the old weights.**
61. **What of the brief's Phase 3 waits (N139: "lean and punchy").** Combat Marks, arriving part way through a fight (the brief's `t=3s`, `t=70s`, `t=120s`), joining the bandits in a raid, and what robbing costs before there is any standing (with questions 46 and 50). (Phase 3.) **ANSWERED 2026-12-26 (N141): the picks are approved. Combat Marks, arriving part way through a fight and joining the bandits go to Phase 5; "who passed" stays, thin; robbing costs a price on your head only if someone got away.**
62. **Honest traders beside the soft floor (N139; R5).** A caravan that knows only what it has seen can serve a shortage a season late. The far imports of food for a place in a famine (`imports`, within 4 roads at twice the price) know where food is without being told: an honest exception (the hungry send word), or do they go by heard prices too, with famines lasting longer? (Phase 3 for the groundwork, Phase 5 for the whole.) **ANSWERED 2026-12-26 (N141): the pick is approved. Caravans go by what their town has heard; the far food for a place in a famine stays as it is.**
63. **Hireable grunts beside rule B1 (N139; with question 42).** Are grunts and staff part of the "light crowd" (a job, a wage, no beliefs), or named people? What a grunt costs, whether he can leave, steal or die, and whether Phase 2's deeds and stalls then need staff to pay at all. (Phase 4.) **ANSWERED 2026-12-26 (N141, fix 5): grunts and staff are the middle tier (a name, a look, a job, a wage, loyalty, strength, 1 or 2 traits), promoted to a named mover "if the player hires, bonds with, or betrays them". What a grunt costs and whether deeds then need staff: Phase 4's plan.** **CHANGED 2026-12-26 (N143; section 9.17, item 4): promoted only on being hired or promoted as lieutenant or steward, a deep bond (`affection >= 60` or `kin`), or a life the player ruined; at most one standout survivor a razed settlement.**
64. **Trials that open the Tower (N139; with question 31).** A hard gate (the next land's door is shut until a trial is passed) or a soft one (the trial gives what makes the next land bearable)? The Tower is climbed freely today, and the automated player and the browser check climb all five lands (rule A6): they must pass the trials or be given a key. What a trial is (a sect's test, an overworld boss, a tribulation). And the owner's order of N104: the tribulation and the path of ascension "at the end of the overworld", after Phase 6. (Phase 4.)
65. **The Fate Prelude (N139; with questions 52, 53, 55).** "starting stats/traits": stats are parked. "1–2 real NPC relationships or grudges": among rule B1's 5 to 15 named people. Whether the prelude chooses the home, or the home stays the place most out of the way (N117). And what a Living Vessel keeps of the house, the Storage, the deeds and the look. (Phase 4 for the thin one.)
66. **Action cards beside the scheme bricks (N139; rule B1; with questions 41 and 47).** "3 schemes (Raid, CornerMarket, ExposeSecret) from 6 base actions and 3 wrappers", and "NEVER build an open-ended general-purpose GOAP solver". A deck of scored cards is not a solver: each NPC picks one card by a sum. Is a card one of the bricks with a score added, a layer above the bricks (a card `deliver`s a scheme), or does the deck take the bricks' place? And a card's `canDo`, `score` and `deliver` are code, so the deck is a table in `src/data`, never in a save. (Phase 5.) **ANSWERED 2026-12-26 (N141, fix 1; section 9.16): a card is the top layer of one stack and never changes the world itself: `{ canDo, score, launch }`. "Retire the old Rule B1 wording". The ban on an open-ended GOAP solver stands.**
67. **A spouse, a concubine and kin (N139; with question 13).** `ProposeConcubine` checks `target.spouse != null`, an "open concubine slot" and "unmarried kin"; the example has a merchant's son, a daughter and a princess. Families, marriage and heirs were kept out of V3 by the owner; R9 makes a marriage an ordinary Fact and R18 brings heirs in Phase 6. How much of a family a named NPC has in Phase 5: a spouse and children as fields of the 5 to 15, or people of their own? (Phase 5.) **ANSWERED 2026-12-26 (N141, fix 4): a light `kin` array on named NPCs, `{ npcId, role: 'spouse' | 'parent' | 'child' | 'concubine' }`, "zero baby-raising sim needed yet".**
68. **Wants, beliefs and Charisma (N139; with questions 14 and 15).** Five Root Wants beside R6's tags; `perceivedPower`, `fear` and `trust` beside R7's belief tables and R9's Fame, Reverence and Fear; "Lv 99 Charisma" beside the two lists of stats. One list of each. (Phase 5.) **ANSWERED 2026-12-26 (N141, fixes 3 and 5): "Charisma" is the pillar `Presence / Charisma`; private beliefs are held by the named movers, and `perceivedPower` is moved by word of you (fix 2, pipe B). The five Root Wants beside R6's tags are for Phase 5's plan.**
69. **Venues (N139; with question 43).** Which gatherings are places you stand in (a tea house, a garden, an alley, a tournament ground) and which are a card with a picture; "chosen by culture": kingdoms have no culture yet. (Phase 5.)
70. **The Card Writer (N139; with question 48).** A language model writes cards "built strictly out of the game's valid deterministic verbs": what checks a card before the rules take it, what happens to one that fails, where the player's key is kept (never in a save), and whether a world played with it can still be played again from its seed. Beside the brief's default "No AI inside the rules". (After Phase 5.)
71. **Spirit herb gardening (N139).** Growing a cleared land's botanicals at home beside the wares that land already sends to the markets (`towerWares`), the tests of what stops free money, and "that floor's cap" on purity (`purityAt`). Which things count as botanicals. (A content pass, Phase 4 or 6.)
72. **Skill checks on crafting (N139).** "Masterwork / Spirit-Infused" are grades beside the tiers: what they change, and how the printed list of the strongest thing per floor counts them. A check on taking a part off meets the forge's own risk, and one on forging meets the Blacksmithing level. (A content pass.)
73. **Where Phase 6 stands against the queue (N140).** "post-Heart-Check" is after Phase 5. Phase 6 (stats, interrogations, chronicles and epithets, generations, the cave's seclusion) was the last phase before "wild segments, then the tribulation, then the path of ascension" (N104). Does the Tower's pass come before Phase 6, after it, or between its halves? And the order inside the queue. (After the Heart Check.)
74. **A living land (N140; with N53).** One land with its own graph, factions and people, or every land; whether its conflict runs while the player is in the overworld; whether its ruler's fall ends it; and how it sits with the trials that open each land (question 64). (The queue after the Heart Check.)

**From the six fixes (N141; section 9.16), each for the plan of its phase:**

75. **Three ways news travels (N141, fix 2, pipe B).** Word of you is to ride Phase 3's `Settlement.heard`, carried by caravans. Word of the climb already moves by a rule of its own (`landsHeard`: a capital at once, a city a season later, a town two, anywhere else three), and the world map's cues by a third (a day of news for a day of road, `cuesOf`). One pipe for all three, or each kept? Markets that open by the climb's news were read and approved by the owner (N130, N134), so moving them changes when a shop improves. (Phase 4 or 5.)
76. **Killing the people a town runs on (N141, fixes 2 and 5).** "slaughtering everyone in your first realm to ascend" is a valid story, and Phase 2 promises a fighter "never a closed door". When the staff of a shop, a healer or a smithy are dead: someone new takes the job after a time, the door shuts in that place only, or the protected things (the Tower Gate, the House, the Storage, the home's services) stay out of reach of it? And what caps the named movers when residents are promoted. (Phase 4.) **2026-12-26 (N143; section 9.17, item 4): the second half is answered (three promotion triggers, one standout survivor a razed settlement, and no fixed cap on the cast). The first half, the door of a shop whose staff are dead, stays open.**
77. **The defeat table and the difficulties (N141, fix 6; with question 36).** With no death at the hands of people: what Hardcore ends a journey on, and what Hard's "your gear stays where you fell" becomes beside "robbed". The guarantee as a health test (from any captivity a way out that a player can always find). And who picks the outcome: who beat you and who is near (N136). (Phase 4.) **The owner, 2026-12-26 (N142): parked for Phase 4's plan, with "restoring "killed/sacrificed" for lethal/Hardcore cases in the Phase 4 Defeat Table" in mind.** **Widened 2026-12-26 (N143; section 9.17, item 5): the winner's own cards pick the outcome. A Sect Master who wants the Tower cleared chooses "`Imprison & Reform / Force-Train at Sect HQ`"; "ruthless enemies with no use for you DO choose `Execute / Sacrifice` (Hardcore = true death; Normal behavior finalized in Phase 4 Q77)". So still to ask here: what an execution is on Normal and on Hard; and whether the five outcomes of N141 stay a table for those with no cards (a patrol, a band of bandits).**

**From the notes before the Phase 3 playtest feedback (N143; section 9.17), each for the plan of its phase:**

78. **The save's new home (N143, item 1; rule B3; closes 37).** With `IndexedDB` the 500 KB line is gone "permanently": what line do the health tests hold instead, so that a world still loads quickly and a `.daotower` file can still be sent to a friend? Does a file hold one world or the whole save ("backups and sharing worlds" are two things)? Where the buttons are (N121: the title and pause screens). What an imported file of a newer build, or one changed by hand, does. Whether the old `localStorage` save is copied or moved (the old versions under `/versions/` read it still). And the two things `IndexedDB` changes for the code: the title screen waits for the save, and a save asked for as the tab closes must not be lost. (Phase 4, piece 0.)
79. **Which screens become HTML, and when (N143, item 2; closes 19).** The new screens of Phase 4 (dialogue, scene cards, rosters) can be born as HTML. The market's board and the Town Hall's ledger are built in Phaser: are they redone in Phase 4, or in the queue? And for all of them: the browser check's test for text over text reads Phaser's text only and needs a twin for web-page text; a web-page screen must still the scene's keys; it must scale with the canvas at 1280 by 720 and smaller; and how crisp text sits beside the pixel art (one look to choose). (Phase 4's plan.)
80. **How many people, and two rules for one person (N143, item 4; replaces the counts of questions 42, 52 and 63).** What "a clean starter density on 48 places" is in numbers (Fable's pick in Phase 4's plan unless the owner says). Whether a notable is always tier 1 (cards and beliefs), with the job-bound residents of 9.16 still beside him. How far "the player's region" reaches, in roads. And the hole of the bubble: a notable far away lives by one roll a season and a near one by the full cards, so the same seed with the same deeds gives another history by where the player stood; the two rules must agree in the large (the same odds of a death, a marriage, a feud), which is a health test of its own. The maid of item 3: does a resident at a venue run cards? (Phases 4 and 5.)
81. **The deep-history pre-run (N143, item 4; rules B3 and B4; with questions 13 and 53).** How deep: the years (rule B4: 150 to 250), and how many people are followed. Person-level history needs births, deaths and heirs in the pre-run, while "Full pregnancy/aging/multi-generation child-rearing stays parked" (N141): births and deaths by dice in the pre-run only, or aging pulled forward? The fast mode: if it makes a different world from the same seed, the tests no longer test the world a player gets (Fable's leaning: one generator with depth as a dial, the tests on a shallow depth plus a deep world or two in `npm run world:soak`). A couple of minutes must not freeze the browser's tab (the pre-run in steps, with the bar and the ticker). And where a historian reads it: the inspector, the wiki, or libraries in the world (rule C: in the world). (Phase 4.)
82. **Banter in a frozen fight (N143, item 5).** `T` swaps the two sets of binds today: which key instead, or does `T` change. Who can be spoken to: named people only, or any humanoid. "Offer Mercy/Recruit" beside hireable grunts and the Tower's three; "Demand Surrender" beside Phase 3's band, half of whom yield. What freezes when there are two players (Era 2). (Phase 4 or 5.)
83. **Courts and councils (N143, item 5; with N121 and question 36).** N121's trials are parked at the back of Phase 6, "Do NOT Build Unless Phase 5 Social Drama Is Fun". Is a court as a multi-speaker venue that trial pulled forward into Phases 4 and 5, or only the venue made able to hold one later? And a war council's "battle plan" beside the player as a commander, placed after Phase 5 (9.8; question 32). (Phase 5's plan.)
84. **The heist loop (N143, item 6; with questions 45, 50 and 51).** Which step is in which phase (grunts are Phase 4's, the guild Phase 5's). The Thieves' Guild's "questline": a hand-written chain, or missions of the stack that teach as they go (rule B1: never handmade clues). "ransom hostages" is new: a captive of the player's, the mirror of the defeat table, with someone who pays. "steal carriages / bring your own wagons / carry-only" beside weight (question 50) and Phase 3's "what you could carry". Scouting beside Phase 3's gate ("who passed") and `Perception`. (Phases 4 and 5.)
85. **Progression (N143, item 7; with questions 14, 15 and 55).** (a) What a Realm is beside the level, how many there are ("Realm-8"), and what raises one. (b) The sixth element: five are built (wood, fire, earth, metal, water); "Lightning/Void" is an example, not a choice. (c) "skills live permanently in your soul across incarnations": a new life keeps no skill today, and N136 has "maybe you never get to choose what items and skills you will start with". (d) The SKILLS tab of N110 ("skill trees", "paths", skill points) beside "ZERO 50-TREE BLOAT" and manuals of 4 to 7 nodes: do the manuals take the trees' place? (e) Cooking and Alchemy as one craft, with a level; Gardening as a craft while spirit herb gardening is in the queue. (Phase 4's plan for the pillars and the Realm; the rest with the workbench.)
86. **The workbench (N143, item 8; with questions 40 and 49; 9.11).** What the thin table of Phase 4 holds of this (three squares, how many cards). How a stacked recipe's strain and power follow from its cards by rule, so that the printed list of the strongest thing per floor can count it. What "Stability" is (a new number beside strain) and what a Qi Deviation does. Whether the combo sequencer lifts the hold on N67's combo keys. A Gear Bond Epiphany at bond 5 beside a skill had twice (its second charge, built). And the schisms need a sect founded by the player and the long seclusion of Phase 6. (Phase 4 for the thin table; the queue for the rest.)
87. **The names of the later games (N143, item 9; N109; N139).** The owner's road: "Dao tower 1: offline", "Dao Tower 2: Online", "Dao Tower 3: Across the third Dimension". N139 and N143 call the 3D game "Dao Tower 2". One question, whenever it matters; nothing depends on it now.

**2026-12-27 (N148; section 9.20): questions 64, 65, 75 to 82, 85 and 86 are put to the owner, each with a Fable's pick, in `docs/OVERWORLD_PHASE4.md`, section 10. They stay open here until the owner answers there.**

### 9.6 The verification checklist: where each of the 31 items is recorded

Every row: the brief's words whole in `docs/IDEAS_ARCHIVE.md`; the working copy with the check in this file; the short entry in `IDEAS_6.md`; and the phase that carries it in `docs/ROADMAP.md` ("Now", the bullet "THE OVERWORLD PLAN").

| Item | `docs/IDEAS_ARCHIVE.md` | `docs/V3_PLAN.md` | `IDEAS_6.md` | `docs/ROADMAP.md` |
|---|---|---|---|---|
| R1 three eras; economy meets social | N102, "R1" | 9.1, "R1" | section 9, R1 | all phases (Era 1 only) |
| R2 map nodes, scale, travel speed | N102, "R2" | 9.1, "R2" | section 9, R2 | Phase 1 |
| R3 one Settlement system, tiers 0 to 4 | N102, "R3" | 9.1, "R3" | section 9, R3 | Phases 1, 2, 5 |
| R4 two-seed-city war worldgen | N102, "R4" | 9.1, "R4" | section 9, R4 | Phase 1 |
| R5 economy, NPC market makers | N102, "R5" | 9.1, "R5" | section 9, R5 | Phase 2 |
| R6 sliders, tags, named NPCs, crowd | N102, "R6" | 9.1, "R6" | section 9, R6 | Phase 4 |
| R7 smart and dumb, beliefs, scouts | N102, "R7" | 9.1, "R7" | section 9, R7 | Phase 5 |
| R8 scheme bricks, no open GOAP | N102, "R8" | 9.1, "R8" | section 9, R8 | Phase 5 |
| R9 Fame, Reverence, Fear; Facts; secrets | N102, "R9" | 9.1, "R9" | section 9, R9 | Phase 5 |
| R10 four procedural trace rules | N102, "R10" | 9.1, "R10" | section 9, R10 | Phases 3, 5 |
| R11 intervenable events, arrival | N102, "R11" | 9.1, "R11" | section 9, R11 | Phase 3 |
| R12 narrated contextual dialogue | N102, "R12" | 9.1, "R12" | section 9, R12 | Phase 4 |
| R13 investigations, interrogations | N102, "R13" | 9.1, "R13" | section 9, R13 | Phase 6 |
| R14 Perception, Mind, Charisma; 3 doors | N102, "R14" | 9.1, "R14" | section 9, R14 | Phase 6 |
| R15 info hubs | N102, "R15" | 9.1, "R15" | section 9, R15 | Phase 5 |
| R16 gods answering prayers | N102, "R16" | 9.1, "R16" | section 9, R16 | Phase 5 |
| R17 attachment; chronicles, epithets | N102, "R17" | 9.1, "R17" | section 9, R17 | Phases 4, 5, 6 |
| R18 immortal return, cave seclusion | N102, "R18" | 9.1, "R18" | section 9, R18 | Phase 6 |
| R19 reality-bending; the cut file | N102, "R19" | 9.1, "R19" | section 9, R19; section 3, COOL POWERS; `docs/CUT_IDEAS.md` | logged only; question 2 |
| E1 finer clock | N103, "E1" | 9.2, "E1" | section 9, E1 | Phase 1 |
| E2 no lasting state on a floor | N103, "E2" | 9.2, "E2" | section 9, E2 | Phase 1 |
| E3 node graph apart from maps | N103, "E3" | 9.2, "E3" | section 9, E3 | Phase 1 |
| E4 stable actor ids, real gear | N103, "E4" | 9.2, "E4" | section 9, E4 | Phase 3 |
| E5 the tower path for the tests | N103, "E5" | 9.2, "E5" | section 9, E5 | every phase |
| E6 thin slices first | N103, "E6" | 9.2, "E6" | section 9, E6 | every phase |
| E7 World Sim Inspector | N103, "E7" | 9.2, "E7" | section 9, E7 | Phases 1, 2 |
| E8 health-and-fun tests | N103, "E8" | 9.2, "E8" | section 9, E8 | every phase |
| E9 one-way layers | N103, "E9" | 9.2, "E9" | section 9, E9 | every phase |
| E10 fun gate between phases | N103, "E10" | 9.2, "E10" | section 9, E10 | every phase |
| E11 save pruning, expandable | N103, "E11" | 9.2, "E11" | section 9, E11 | Phase 4 |
| E12 web-page panels (proposal) | N103, "E12" | 9.2, "E12" | section 9, E12 | before Phase 4 |
| The six-phase plan | N103, section 3 | 9.3 | section 9, last entry | "THE OVERWORLD PLAN" |
### 9.9 Three add-ons parked behind Phase 5's fun gate (the owner, 2026-12-23, archive N121)

**Status: written down only.** The owner: "PLANNING DOCS ONLY — do NOT build any of this now, and do NOT delay Phase 1 (Pieces 3–5) or Phases 2–4", "strictly parked at the back of Phase 5 / Phase 6 and gated behind the Phase 5 Fun Gate". Their words are whole in N121 and in short in `IDEAS_6.md`, section 13. The numbers in them ("~40–50 lines", "5–8 rule Code", "1–3× per life", "5–7 in-game days", "60-Second 3-Round") are taken as the wished size of each thing, to confirm when its phase comes. Questions 33 to 37 of 9.5 belong to these. **2026-12-26 (N143; section 9.17, item 1): the third row, the save upgrade, is pulled forward to piece 0 of Phase 4, with a `.daotower` file. Courts as multi-speaker venues touch the second row: question 83.**

| When | What | What it stands on, and the hole to raise first |
|---|---|---|
| **The back of Phase 5**, "Only After Phases 1–4 Are Built & Fun" | **Orders and commander defiance.** A ruler gives a military `Order`; a commander weighs `obedience` (`Honorable + loyaltyToKing + fearOfKing`) against `protectHome` (`homeAttachment + familyThere + Boldness`). Defying emits `defied_order`; saving the hometown emits `saved_town`. The ruler's own R6 sliders judge it: "Rigid/Honorable ruler punishes treason despite victory; Pragmatic/Sharp ruler pardons/promotes but watches closely; Paranoid/Ruthless ruler plots against a popular general." **One rule for every commander, two tiers of telling:** strangers' cases go to tavern rumours and Info Hubs; those touching what the player knows (`home`, `friend`, `rival`, `mentor`, "or an order the player carried") "spotlight as a CK3 Event Card". | R6 and R7 are plans (Phases 4 and 5); the relationships named are in neither (question 33). It needs commanders who are people, armies that are things on the map (Phase 3) and a ruler who orders: "~40–50 lines" is the rule alone. **Ready for it:** the war's steps are kept apart in `src/sim/settlements.ts` (N120), so an order can stand where "who marches, on what" is decided. **Its built cousin:** a settlement's loyalty and revolt (N119). The Event Card's own questions are 21 and 25. With the player as a commander (9.8), the same rule runs for the player. |
| **The back of Phase 6**, "STRICTLY Gated Behind Phase 5's Fun Test — Do NOT Build Unless Phase 5 Social Drama Is Fun" | **Subjective justice.** "No global Karma": each Kingdom, Sect and Bandit Guild keeps a Code of 5 to 8 rules. **Petty crimes fast:** a fine ("pay within N days or prison—no courtroom scene"); "caught red-handed with lots of witnesses: instant arrest/fight". **Rare trials, 1 to 3 a life at most:** a serious discovered crime, "or losing a fight to a faction you had decent standing with", brings a **Summons Scroll**, "never abruptly hijacking combat flow": charges, evidence (`traces.ts`), named witnesses (`Fact.witnesses`), a court date 5 to 7 days off. **The prep window:** track down witnesses (bribe, persuade, intimidate, silence), find counter-evidence, climb and train for Trial by Combat, or flee to a rival kingdom as an outlaw. **A 60-second hearing of 3 rounds** on an Event Card, reusing `investigate.ts`: cross-examine, justify or plead to the judge's sliders, or the "Mandatory Xianxia Escape Valve" (Trial by Combat, Qi Aura intimidation, a blood-price fine, a prison break) "so combat-first players are never trapped". **Verdicts:** acquitted (with compensation if wrongly accused), fined or stripped of title, exiled, imprisoned ("escape or wait out years"), outlaw, execution ("triggers duel/jailbreak/rescue"). **False charges** (R8's `Frame`): a corrupt official pays a fake witness for a false Fact; the player can expose the bribe, win acquittal and compensation, and ruin the official. | It answers the owner's own question of N49 ("an alignment system determining who considers what justice and crime?") and agrees with R9 ("not one Karma bar"). All it reuses is planned, none built: `traces.ts` (Phase 3), witnesses on facts (Phase 5), `investigate.ts` and the stats (Phase 6, proposal P9), `Frame` (a wrapper of R8; rule B1 begins with three schemes). Sects and bandit guilds are not factions (question 35). Prison, titles, and being an outlaw in one realm only are systems of their own. **The court date against the map:** 5 to 7 days are 7 to 10 minutes of play and a road is 1.5 to 4 days, so the date must follow the distances. Execution against what death costs, and a fight lost alive: question 36. A false charge must always leave a trace that can be found, or an innocent player is punished for nothing. |
| **Phase 5 or 6, or a save past about 1 MB** ("do not touch saves now") | **The save upgrade** (reinforces E11): the browser's auto-save moves from `localStorage` to `IndexedDB` ("hundreds of MB automatically, zero extra clicks"), "plus Export / Import Save File buttons on Title/Pause screens (downloadable `.json` backup/sharing) so Chronicle/Fact retention (E11) can expand freely". | **Measured:** a saved world is 20 to 30 KB and a save keeps 6 whole, so about 120 to 180 KB: 2 to 4% of 5 MB (the brief: "~2–6%"). The tests fail a save over 500 KB (`HEALTH.saveBytes`). **The cap is shared** by main, beta, alpha and every old version (one address; a key each: `CHANNEL` in `src/game/storage.ts`). Cheap to swap: that file is the only one that touches the browser's storage. More than a swap: `IndexedDB` answers later, so the title screen must wait for the save, and a save asked for as the tab closes must not be lost. An imported file goes through `migrate` and `soundWorld` like any old save. Fits the seed's copy button and the Legend Scroll (N116). Question 37. |

### 9.8 Three ideas for later phases, from the owner's word on the second reprint (2026-12-23, archive N120)

**Status: written down only.** The owner: "do NOT build the later-phase ideas yet — keep Phase 1 scope tight!" Their words are whole in N120 and in short in `IDEAS_6.md`, section 12. Each row is a thing to design with the owner when its phase begins, with its questions in 9.5 (30 to 32). **Decided 2026-12-24 (N129, decision 2), for the first two rows:** the markets follow the *player's* climb, kept with the world across lives; NPCs who climb wait for Phase 4. Planned in `docs/OVERWORLD_PHASE2.md`, piece 3.

| When | What | What stands today, and the hole to raise first |
|---|---|---|
| **Phase 2** (economy) | **Floor 1 is the top of common loot.** At a world's start the markets sell what the Tower's first floor gives, and "only a few rare powerful people" hold better. | Goods are four buckets (Food, Ore, Wood, Luxuries: rule B1) with no items in them yet; the town's shop improves with each land cleared and its blacksmith is level 30. Both are to be set under this line. The lands come in another order in every world, so "Floor 1" is another material in each. |
| **Phases 2 and 4** | **The markets follow the climb.** "As deeper floors/Lands get cleared, more NPCs venture higher—gradually introducing Tier 2+ ingredients, products, and weapons into the overworld economy and markets." | Nothing tracks who has climbed how far but the player's own `Run.reach`. Cleared by whom is question 30. If NPCs climb, it is a rule of the world (a season's step, like the war), not people walking floors. |
| **Phase 4** (named NPCs) | **The power ceiling:** "The single most powerful mortal NPC in the world should be just slightly weaker than the final boss." | NPCs have no strength yet. It needs one scale for the tower's enemies and the world's people: the enemy level (1 to 22) is the one that exists. Stats are parked (the brief of 2026-12-22). |
| **Phase 4** | **Land teachers:** veterans of each Land to "safely test their strength against each Land's style without risking death": "a handful of career Floor-1 farmers, progressively fewer sole survivors of deeper Lands, up to only 1–2 legendary survivors at most who have actually seen the final boss". | Sits beside the dojos and teachers of N92 (written down only) and the skill trees (not built). A sparring fight is a new kind of fight. Within rule B1's 5 to 15 named people or besides them: question 31. |
| **After Phase 5, late Era 1** | **The player as a commander:** "lead troops directly as a field commander or issue battle plans as a strategy commander", once "a player may one day become a King or City Owner". | **A rule for the code from now on:** in `src/sim/settlements.ts` the war keeps its steps apart: who marches, on what and why (`targetsOf`, `lure`); how strong it arrives; who comes to help (`reliefFor`); the outcome. A player's order can later take the place of the first step. An army is not yet a thing on the map: Phase 3's parties make it one. |

### 9.7 Presentation, feel and shareability: six pillars, and where each ties into the phases (the owner with the outside reviewer, 2026-12-23, archive N116)

**Status: written down only. None of it is built and none is to be built unasked.** The owner: "note lightweight phase tie-ins ... so these weave in naturally as Phases 1–6 roll out (rather than being treated as an afterthought). Ask me one question at a time when we actually reach each piece before building it." The aim, in the brief's words: "friends play unprompted and start sharing screenshots of wild Dark Matter pulls, busted kingdom wars, double-life scandals, and Legend Scrolls in Discord"; "clarity, drama, juice, and screenshotable moments". The brief whole, and what was checked against the game: N116. The short entries: `IDEAS_6.md`, section 11.

**The pillars.** (1) Moments made to be screenshotted: collector-card loot and True Fire pulls; Event Cards with a title, a short text and 2 to 3 bold choices; the Legend Scroll at the end of a life, with "Copy Legend & Seed". (2) Music and ambience made in code, by place, and small feedback (hit-stop, reels that climb in pitch, a heartbeat on the Push Beyond ring, scars on the floor). (3) The world's drama shown without homework: a World Pulse Headline on entering a settlement, cues on the world map, info hubs styled as War Rooms and Whisper Boards. (4) Web-page panels for text-heavy screens (E12 again), proposed before Phase 4. (5) The first 15 minutes: one whole trip from the overworld to the tower and back. (6) The world's seed, visible and copied with one click, for friends who play the same world.

**The tie-ins, phase by phase.** "The brief" marks a place the brief itself names. **"Fable's place"** marks one it does not name: a proposal, to confirm when that piece is reached. Each line is a question to the owner before it is built, not a task.

| When | What ties in | From |
|---|---|---|
| **Phase 1, piece 3** (the world map; **the cues built 2026-12-23 by what the party has heard, archive N122**) | **Live map cues**: crossed swords where the war is, smoke over a place raided, sacked or taken lately, a glint on a place that grew, a mark for a bandit camp and for ruins. The world already holds all of these (`Settlement.spared`, `Overworld.warSince`, `MapNode.camp`, `MapNode.ruins`, the chronicle). | Pillar 3; the brief ("Phases 1–5"); R2 |
| **Phase 1, piece 3 or any small piece** | **The seed, copied with a click**, on the pause screen and the title screen (the end screen gets it with the Legend Scroll, or sooner). Small; needs one place that touches the browser's clipboard, as `storage.ts` is the one place for saves. | Pillar 6; **Fable's place** |
| **Phase 1, piece 4** (walking it) | **A first headline on entering a settlement**, from what the world already knows ("Sacked last summer by Amber Ford"; "At war since Year 157"), under the place's name. Only if the owner wants it before prices exist, and only after question 21. **Overworld ambience** (the plucked notes) could start here too, since this is the first piece with an overworld to walk in. | Pillars 3 and 2; **Fable's place** (the brief names Phases 2 to 5 for the headline and no phase for music) |
| **Phase 1, piece 5** (the pass over Phase 1) | **The first 15 minutes, measured**: how long a new player takes from waking in the village to the first guardian and home again, and what they see changed. The first check of the hook loop, with what Phase 1 has (no named NPC, no prices yet). | Pillar 5; **Fable's place** |
| **Phase 2** (economy) | **The World Pulse Headline** proper: prices that moved and why. **A glint on booming towns** on the map. The hook loop's "price change". | Pillar 3; the brief |
| **Phase 3** (parties, events, traces) | **Rising drums in a raid**, and smoke on the map while an event is on, by its stage. The hook loop's "raid" as something you can walk into. **Scars left by a fight** sit well beside combat marks (R10), which are also traces of a fight. | Pillars 2 and 3; the brief ("raids"); **Fable's place** for the scars |
| **Before Phase 4** | **The proposal on web-page panels**, in plain words with both sides, now naming the screens: Dialogue, Event Cards, Info Hub Boards, Clue Journals, Legend Scrolls. Combat, particles and the slot machine's reels stay in Phaser. To carry into it: the browser check's test for unreadable text reads Phaser's text only. | Pillar 4; the brief; E12, P12, standing rule B6, question 19 |
| **Phase 4** (named NPCs, dialogue, stories) | **Event Cards**, first for the starter stories and for what a named NPC does to you. **The one memorable NPC of the first 15 minutes.** | Pillars 1 and 5; the brief |
| **Phase 5** (beliefs, schemes, wars, prayers, hubs) | **Event Cards** for scandals, prayers answered, wars and vassal revolts. **The three info hubs** drawn as War Room and Whisper Boards. The headline's "rumour". | Pillars 1 and 3; the brief; R15, R16, R9 |
| **Phase 6** (chronicles) | **The Legend Scroll**: epithet, 5 turning points, signature weapon, world seed, "Copy Legend & Seed". | Pillar 1; the brief; R17 |
| **No phase named: to place with the owner** | **Collector-card loot and True Fire pulls** (Fable's place: the "last rework of loot and dungeons" the owner plans after the overworld, N109; or small touches whenever the machine's screen is next opened). **Music for the tower's lands and for guardians, the gong on a True Fire** (any time; they need nothing from the overworld). **Hit-stop, reels that climb in pitch, the heartbeat on the ring** (small, any time; see question 24). | Pillars 1 and 2 |

**What stands today of each** is in N116's note (the part cards and their frames; 70 ms of hit-stop on a parry; the reels' sounds; the Push Beyond ring's sounds; no music; the seed as plain text on the pause screen).

### 9.10 The outlaw's road: two features for Phases 2 and 3 (the owner with the outside reviewer, 2026-12-23, archive N128). WRITTEN DOWN ONLY

The owner, after playing piece 4: "I don't love that you can't walk the full 2.5 days on the road and rob a carriage you run across or start your own bandit camp." The brief: "never a giant empty seamless road map—keep `Rule A3`'s 48-node graph, and deliver the exact outlaw fantasy cleanly on top of it". **Neither is built in Phase 1.**

**1. Phase 3: interactive road travel, road ambushes and robbing carriages.** The brief's words: "Once Phase 3 adds live off-screen parties (`merchants`, `hired carriages`, `patrols`, `bandits`) moving along road edges, traveling a multi-day road can intersect those parties mid-journey — AND the player can explicitly choose **"Camp / Lie in Wait on this Road"** to ambush passing traffic." "Intersecting or ambushing a carriage/caravan drops you directly onto a **Roadway combat map** (matching that road's terrain: forest road, mountain pass, marsh causeway) with that exact carriage, its guards, and its real cargo to rob — leaving real Phase 3 Combat Marks, Transit Logs, and witness/reputation consequences."

*What it meets in the code today:* a road is two numbers (`roadsOf`: where it leads, its days); a walk or a ride is one step of the clock (`travel`, `ride` in `src/sim/travel.ts`); a hired carriage is nobody (no actor rides in it); `Location` has no kind for a road.
*Fable's holes, to ask one at a time when Phase 3 begins:*
- A road needs a place to stand on: a new `Location` (`{ kind: 'road', from, to }`) and one small map per terrain, built like a place and never saved (rule A2). Which ground a road has when its two ends differ.
- The parties must exist first, as the same actor on and off screen (rule A4), with real cargo: so this cannot come before Phase 3's parties and Phase 2's stores.
- Meeting somebody on the road: does the walk always stop, or only when one side wants something (a robber, a patrol that knows your face)? A walk of 14 days that stops six times is a chore.
- Lying in wait costs days, and the clock moves: for how long at most, and what is shown while nothing comes.
- Does it cut both ways: can bandits stop the carriage you hired?
- Robbing a carriage before Marks and reputation exist has no cost: it should not be playable earlier than they are.

**2. Phase 3 (the owner, 2026-12-24, archive N129: "save **Founding your own Bandit Camp** for **Phase 3** (when live carriages and patrols actually exist on the roads to rob)"; until then this read "Phase 2 and Phase 3"): starting your own bandit camp.** The brief's words: "Add an outlaw counterpart to Phase 2's player-founded Tier-1 settlement: allow the player to **found their own Bandit Camp** on a wild node (`pass`/`forest`/`marsh`), recruit bandits, raid neighboring roads/settlements, and defend the camp when kingdoms send expeditions to clear it (feeding directly into Phase 5's Bandit Guild & secret double-life scandals)."

*What it meets in the code today:* a camp is `MapNode.camp` (its size, its name once a stronghold, the year it was made), owned by nobody in particular; the season's rules make camps grow, rob, overrun and be cleared (`src/sim/settlements.ts`); no camp may stand on a road into a capital or at the Tower's foot; **since piece 5 a player who beats every bandit of a camp clears it in the world.**
*Fable's holes, to ask one at a time:*
- Founding against taking over: may you become the chief of a camp you have just beaten, instead of clearing it?
- Recruits: numbers in a crowd (rule B1 allows about six named people a world), or named bandits.
- The kingdoms already storm camps while you are away (`RULES.lair`). Is your camp lost off screen while you climb the Tower, or are you called to defend it, and how does word reach you (rule C: in the world, not on the HUD)?
- Your House and Storage stay protected at your home (N114). Is the camp a second home with a bed?
- It leans on Phase 2's player-founded settlement, which is itself still to confirm with the owner. *(Confirmed 2026-12-24, N129: founding a settlement, under a kingdom or on your own, is built in Phase 2.)*

### 9.11 The forge of techniques, and a thin table in Phase 4's dojo (the owner with the outside reviewer, 2026-12-24, archive N131 with its follow-up). WRITTEN DOWN ONLY

**Status: "LOG ONLY ... do NOT build now".** The owner's words are whole in N131 and in short in `IDEAS_6.md`, section 3. A first addendum was taken back by the owner (N132) and is not to be read. **2026-12-26 (N143; section 9.17, item 8): the line of five slots is now a workbench of squares over four families of cards, and the deep forge moves from "Late Era 1 / Phase 6" to the queue after the Heart Check. The thin three-slot table in Phase 4's dojo stands.**

**The idea.** A technique is put together in a line from parts that mastering skill trees gives you: a form, a motion, an effect, and later a finisher and a material. The owner: "when you master a skill tree you can then make a new ultimate skill for it."

**Where the brief places it:**

| When | What |
| --- | --- |
| **Phase 4**, in an early dojo tutorial | A thin first Technique Table: three slots, Form → Motion → Effect. Learned by "Watch Master → Recreate at Table (with a 'Show me slower' hint option) → Brief Courtyard Practice Drill". The owner: "learning a skill at a dojo involves watching someone use it, recreating it at the spell making table, and training with it a bit, and making spells/skills can be part of the early tutorial sections of the world". |
| **Late Era 1 / Phase 6** | The deep forge: ultimates from many schools, finishers, elemental creatures (a phoenix of fire, a dragon of water), the material that sets stats and stability. High Perception helps read rare glyphs faster. |
| **Era 2** | Visiting a friend's world to learn at its schools. |

*What it meets in the code today:* every skill is a row of one table with a strain cost (`SKILL_TABLE`); practice is counted by use (`PRACTICE`); gear is made of three named parts put together at the machine and the forge; a sect is a tag on a place (`MapNode.mark`), with nobody in it; there is no dojo, no teacher and no tutorial.

*Fable's holes, to ask one at a time when Phase 4 begins (question 40 of 9.5):* where the first dojo stands; Phase 4 is already the heaviest phase, and the table is a new screen with a rule of its own; a master's technique must be made of the same parts the table offers; what a wrong build does; Perception does not exist yet (P9); a second life should not sit through the tutorial again; and, for the deep forge, its balance (the printed list of the strongest thing per floor cannot count free combinations, so a technique's strain has to follow from its parts by rule).

### 9.12 The minimalist sandbox: six world-state changes, additions to Phases 4 and 5, and the Era 1 north-star playthrough (the owner with the outside reviewer, 2026-12-24, archive N135). WRITTEN DOWN ONLY

**Status: "LOG ONLY (Do NOT Build in Phase 2 ...)".** **ANSWERED 2026-12-26 (N141; section 9.16): the six changes are the bottom layer of one stack of three; a cast of three tiers; light `kin` links; the defeat table for fights lost to people. Questions 41, 42 and 47 are closed.** The owner's words are whole in N135 and in short in `IDEAS_6.md`, section 16. Their aim: "so Phases 4–5 are built on universal LEGO rules instead of one-off bandaids".

**1. The backbone: six universal world-state changes.** "Build Phase 4–5 actions, NPC goal chains, and future optional BYO-API-key "AI Minds" around 6 clean world-state changes":

| Change | The brief's words | What stands of it today |
| --- | --- | --- |
| `Position` | Move/Enter | `travel`, `ride`, `enterPlace` (`src/sim/travel.ts`, `src/sim/world.ts`); only the party moves |
| `Ownership` | Buy/Sell/Give/Steal | the market's counter (`buyGood`, `sellGood`); Phase 2's deeds; settlements trade goods for goods |
| `Body` | Fight/Kill/Capture | fights with beasts and bandits; a camp broken for good (`breakCamp`); nothing can be captured |
| `Minds` | Tell a Fact / Lie / Expose / Bribe / Pitch Coup | the chronicle's facts, read by everybody alike; no beliefs (Phase 5) |
| `Membership` | Join/Promote/Expel/Take Over | a settlement's faction and liege; Phase 2's steward of a founded settlement |
| `Structure` | Build / Alter Property / Lock / Mark | a settlement's buildings by slot; Phase 2's rebuilding and founding |

*How to build toward it without building it:* each new action of Phases 2 and 3 that the party takes on the world is written as one function that changes the world's state and writes one fact with who did it and why (as `breakCamp` does), so that an NPC can later call the same function. Nothing more is owed now.

**2. Phase 4, added (to the row of 9.3):**

- **One `School` system** for "Dojos, Ascetic Caves & Knight Order Training Grounds". It is the home of N92's dojos and teachers and of N131's thin Technique Table (9.11).
- **Residents.** "represent cities with ~12–25 real job-bound residents tied to actual buildings (owners, staff, guards, tavern regulars) while macro population drives the economy".
- **Key buildings you can walk into.** "make key buildings enterable (reusing Your House — Inns, Town Halls, Schools, Guild Halls, Safehouses, Target Buildings) keeping generic cottages as shells".
- **Sightings.** "include chance tavern/street sightings of org agents".

**3. Phase 5, added (to the row of 9.3):**

- **Building properties and faction customs.** "Buildings/doors hold composable properties (`ownerNpcId`, `staffNpcIds[]`, `doorColor`, `frontProps[]`, `patrolHeat`, `access`: `public/members_only/private` for room-level Trespassing). Each Org rolls (or lets a player founder define) a **Faction Custom** `{ mark, placeRule, visibility, meaning }` (e.g., `red_door + secret_knock` or `chalk_sign + low_patrol`), learnable as an ordinary `Fact` (enabling discovery, raids if leaked to guards, and even counterfeit traps!)."
- **Organizations.** "Cap org buildings (1–2 per HQ city, 1 per branch), grow regionally (2–4 roads), give an explicit **Org Rank ladder** (`Initiate → Agent → Lieutenant → Branch Master → Leader`), and allow **NPCs** to hold `secret_org_leader` Secrets (e.g., a city's Mayor secretly leading the Thieves' Guild)."
- **Missions and coups.** "Every mission (`Steal`, `Assassinate`, `EstablishBranch` when a village becomes a town, `HuntAgent`, `InfiltrateAndPuppetCoup`) is a real world object that EITHER the player takes, a rival NPC takes (so you can hunt/capture them!), OR you assign to your own faction's hired NPCs. Add a **"Plot a Coup / Recruit Co-Conspirators"** dialogue intent so players (or loyal infiltrators) can flip lower-ranked members and overthrow leadership of any org."
- **Parked toys (late Era 1, Eras 2 and 3).** "Player-wired `When [Trigger] → [Effect]` custom secret doors (great for Outer Worlds) + optional BYO-API-key "AI Minds" toggle handing the 6 world-state tools to an LLM for key NPCs (rule-based offline NPCs stay the default)."

**4. The Era 1 north-star playthrough (the owner's words; the test of Phase 5's exit gate):**

> "The player starts off in a small town on the outskirts that has a single small sect, some wilderness, and some resources, they build up money, fight local things and maybe even pick up some skills at the local sect. into a city where they meet with someone in the Guild at a tavern by chance seeing something, and that triggers them to be recruited by the [Thieves Guild], and brought to a safe house in the city that is hidden behind a red door with a secret knock. All of the things up to this point should've been [discoverable by the] player, the knock, the tavern, the [safehouse]. after completing a few local [jobs] for the thieves guild, like stealing things, and maybe even assassinating someone, and not being caught by the local police, you get sent to the headquarters [which] is in [a] larger city, that is secretly controlled by the thieves guild with the mayor also being the leader. Then after rising up through the ranks of the thieves [guild] you convince a few of the lower [ranks to side] with you and kill everyone above you taking over for yourself, [and] after climbing the tower with the help of the thieves guild, you ascend"

**Each line of it, and the phase that makes it playable:**

| The line | Needs | Phase |
| --- | --- | --- |
| a small town on the outskirts with a single small sect, wilderness, resources | a home given a sect (today a world's one or two sects stand anywhere, and the home may be a hamlet) | 1 and 2 stand; the sect at home is Phase 4 |
| build up money, fight local things | the wilds, the market, farming, owning | built in Phases 1 and 2 |
| pick up some skills at the local sect | Schools and teachers | 4 |
| a city; someone of the Guild seen by chance in a tavern | an inn you can walk into, residents, an org with agents | 4 (the org: question 44) |
| recruited; a safe house behind a red door with a secret knock, all of it discoverable | faction customs as facts, building properties, `Membership` | 5 |
| local jobs: stealing, an assassination, not caught by the police | missions as world objects, `Ownership` and `Body`, a rule for being caught (question 46) | 5 |
| the headquarters in a larger city, its mayor the guild's secret leader | orgs across cities, secrets | 5 |
| rise through the ranks; turn the lower ranks; kill everyone above; take over | the rank ladder, "Plot a Coup", `Membership` | 5 |
| climb the tower with the guild's help; ascend | companions in the tower (D27) | 4 |

*Fable's holes, to ask one at a time (questions 41 to 48 of 9.5):* the six changes beside R8's bricks; residents beside rule B1's named people, and the save's size; which interiors first; sightings in Phase 4 of orgs that are Phase 5; what an organization is beside a kingdom, a sect and a camp; being caught before there is law; missions beside schemes; "AI Minds" beside "No AI inside the rules". And one note for the builder of Phase 2: **a deed is kept as a record for each building slot, so that an owner, staff and a door's properties can be added to it later without a new shape.**

### 9.13 Eight ideas for Phases 3 to 6 and Eras 2 and 3 (the owner with the outside reviewer, 2026-12-24, archive N136). WRITTEN DOWN ONLY

**Status: "LOG ONLY (do NOT build any of Items 1–8 now)".** The owner's words are whole in N136 and in short in `IDEAS_6.md`, section 17. Each item, the phase the message gives it, what stands of it today, and Fable's hole (a question of 9.5, to ask when its phase begins, one at a time):

| The idea | Phase | What stands today | The hole (question) |
| --- | --- | --- | --- |
| 1. Perception glyphs over a cast: its element, its form (a shot that can be parried, a beam that cannot; invisibility or a teleport), the caster's species or true form; and learning a technique by reading it off a master, a rival or a boss | 4 (with the thin Technique Table of 9.11) and 6 | elements on every enemy and hit (`src/sim/elements.ts`); awareness on Z (`AWARENESS`); the wiki, which fills in an enemy's weaknesses by kills; a parry that tells shots from beams by rule, not by sign | there is no Perception: stats are parked (49, with 15) |
| 2. Outlaw options and intel: weight against worth on a haul, hostages and enemies who yield, standing with a crown apart from its people, the road from prison to the king's guard to his death and over the border | 3 (hauls, carriages, hostages) and 5 (standing, prisons, the guard) | the outlaw's road of 9.10 (Phase 3); a pack of stacks with no weight; no standing of any kind; no enemy yields | weight in the pack; two standings a kingdom (50) |
| 3. Stealth and crime both ways: `apparentId` on every witness check, distractions by a noise's reach, controllable spells (`Remote Control` in the Technique Forge), three ways through a door, poison, planted evidence, bribes, vengeance goals for the kin of the dead, prisons by faction, break-ins at your own house | 4 to 6 | transit logs and combat marks are rule B1's first traces (not built yet); food and dishes (Phase 2, piece 4); the house; no sight, hearing or witness in the rules | sight and noise as a system; planted evidence beside B1 (51, with 46) |
| 4. A five-stage life for an NPC (birth, upbringing, young adulthood, adult life, retirement, then death or a breakthrough that makes a hidden old monster), run in the pre-run and over a seclusion of 100 years; and each kind of body recruiting in its own way | 4 and 6 | a world's history of 150 to 250 years of settlements, with no people in it; sects as landmarks; rule B1: 5 to 15 named people a world | how many people live a life, and at what cost (52); the owner's own open question, modelled or emergent (53) |
| 5. Five outcomes of a defeat, by who beat you and who is near: left and robbed; killed or sacrificed; imprisoned or put to work; experimented on; rescued | 4 to 6 | a death anywhere costs a day and wakes you at your last bed (N124, N126); on Hard what you dropped stays where you fell; Hardcore | it meets a locked rule and the difficulties; captivity must never be a dead end (54) |
| 6. Past-life skills locked behind the new body's milestones; past-life gear scattered into the new world; being born into a living NPC whose leanings match, with no character creator | 6, the many-lives loop | what a house keeps across lives in a world (Storage, deeds, a founded settlement, the Blacksmithing level, the wiki); choosing how you look; the altar; the echo | what of those it replaces (55) |
| 7. One `PocketWorld` for inner worlds (private, the owner present, a guest can be trapped) and outer worlds (always online: sects, casinos, markets, player-made trials); the Heavenly Realm's six-part loop up to the top two kings, and wars with true death | Eras 2 and 3 | the Heavenly Realm as built in V2; the court of twelve kings as written in N45 to N53; multiplayer parked (rule C) | nothing to ask before Era 2; trapping a guest is a way to grief (56) |
| 8. Guards, bandits, chiefs and named NPCs carry gear whose tier follows the Tower trade | 3 and 4 | `landsHeard(o, s)`: what each settlement has heard of the climb (there is no one `marketTier` for a world: the news travels); wild beasts and bandits scaled by the roads from home, level 8 at most | a new life is level 1 in a world its last life armed (57) |

**None of it is built, and none changes the order of the phases.** Where an item meets something the owner locked before, it is a question of 9.5 and is never settled here.

### 9.14 The closing of Phase 2, and the changes to Phases 3 to 6 (the owner with the outside reviewer, 2026-12-26, archive N139)

**Status: the owner's word on the plan. Phase 3's part is planned in `docs/OVERWORLD_PHASE3.md`; the rest is built only with its phase.** The owner's aim: "I want to move as fast as we safely can toward the core soul of the game: schemes and plots, betrayal and romance, combat and honor, getting stronger and getting cut down." Their words are whole in N139 and in short in `IDEAS_6.md`, section 19. The owner's names for the phases from now on: Phase 4 is "Named NPCs, Sects & Hireable Grunts", Phase 5 "Schemes, Betrayal & Romance".

**Phase 2 is closed**, approved as built, with every Fable's pick that was still owed accepted (`docs/DECISIONS.md`, "Phase 2 closed"). **The fun gate is refined** (section 10, "C, refined").

**2026-12-26 (N141; section 9.16): the holes of this table marked 58 to 63 and 66 to 68 are answered by the owner; 64, 65 and 69 to 72 stay open.**

| What the owner said | Where it goes | What stands of it today | The hole (question of 9.5) |
| --- | --- | --- | --- |
| **Refusing a kingdom's claim "MUST become live combat"**: "a real marching siege force heading for your settlement so you can physically stand on your walls and fight them back (and later lead squads/armies as field or strategy commander)" | Phase 3 (`docs/OVERWORLD_PHASE3.md`, piece 3) | `refuseClaim` in `src/sim/founding.ts` rolls the war's weights at once; a wall is a rampart round a place with a gatehouse and guards who are pictures (`wallsOf`, `src/sim/nodes.ts`); the only fighters at a player's side are the skeletons of Bone Call (`w.allies`); an army is a number inside the summer's step (`raids` in `src/sim/settlements.ts`), not a thing on the map | what "stand on your walls" is on a map whose ramparts are its edge; how big a battle the screen holds; what happens when you are not there (59, 60) |
| **Phase 3 "lean and punchy"**: "live roads, carriages, ambushing/banditry, live claim siege defense, and any minimal trader groundwork" | Phase 3 | the brief's row for Phase 3 (9.3) also holds phased timelines with arrivals part way through, Combat Marks, Transit Logs with red herrings, and joining the bandits | which of those wait (Fable's pick in the plan: Combat Marks and arrivals part way through go to Phase 5; a thin transit log stays) (61) |
| **Honest traders**: "should NOT cheat with omniscient market prices — they act on delayed intel they actually gathered (visited towns, tavern rumors, hired scouts)" | groundwork in Phase 3, whole in Phase 5 (speculation, rumour boards, false rumours, Merchant Guilds, a blacksmith and his supplier) | `trade` in `src/sim/economy.ts` reads the true price at both ends of a road each season; `imports` finds food within 4 roads for a place in a famine; `Overworld.flows` is last season's loads | the soft floor of R5 knows where food is without being told (62) |
| **"The Tower itself only admits up to 3 cultivators at a time."** | a rule of the world, from Phase 3 on | a party is its players (one today; `beginLife` takes a count); nothing but players and their summoned skeletons enters the Tower | who counts; D57's co-op "scaled for two"; D27's companions; Era 2 (58) |
| **Hireable NPCs, grunts and stewards, "Essential in Phase 4"**: staff "who keep farms, shops, estates, and orgs running while the player is off adventuring or delving in the Tower" | Phase 4 | a deed pays its share with nobody working it; a stall sells while you are away; a founded settlement's steward is a rule that answers a claim, not a person (`src/sim/buildings.ts`, `src/sim/founding.ts`) | rule B1's 5 to 15 named people beside residents and staff; what a grunt costs and whether he can leave, steal or die (63, with 42) |
| **The overworld and the Tower take turns** ("Phase 4+ once Sects, Trials & Hireable Grunts exist"): grow in the overworld, pass a trial, clear a land, come back for its riches, beat "the next overworld boss / tribulation / sect trial", climb again, "until the **Final Trial** opens the **Path of Ascension** (the true final floor)" | Phase 4 and after | the Tower is climbed freely, five lands in a row; the automated player does exactly that (rule A6); a world remembers its climb and its markets follow it (`src/sim/climb.ts`); the Land teachers of 9.8 are written down only | a hard gate or a soft one; what a trial is; the tests' climb; the tribulation and the path of ascension were placed after Phase 6 (64, with 31) |
| **The Fate Prelude** ("Phase 4 thin v1 → Phase 6 full"): for a first life 3 or 4 early-life cards "anchored to real places and NPCs on the generated map", always with a skip, "shaping starting stats/traits and creating 1–2 real NPC relationships or grudges"; for a later life, born fresh with a Past-Life Awakening card or woken in a living NPC "who touched your old heirloom" | Phase 4 (thin), Phase 6 | a new life wakes in its home in the boonies; you choose how you look; no stats; N136's five-stage life and its vessel are written down only (9.13, items 4 and 6) | stats are parked; how many people have a life to step into; what of the house, the Storage and the look it replaces (65, with 52, 53, 55) |
| **"NO rigid `"if broken goal → automatic vendetta"` scripts!"**: 1 or 2 Root Wants (`Status`, `Wealth`, `Safety`, `Power`, `Loyalty`), four sliders (`Honor`, `Greed`, `Boldness`, `Cunning`), private beliefs (`perceivedPower`, `fear`, `trust`, delayed intel), and "a **scalable deck of Social Action Cards**", each `{ canDo(actor, target), score(want, personality, beliefs), deliver }`; 12 to 15 cards first, 40 to 60 and more later; "~60-Line Utility AI" | Phase 5 | nothing of people. The four sliders are R6's own four (Honorable, Greed, Bold, Sharp). The nearest built thing: a settlement's loyalty weighing named causes, and every rule writing its reason with its fact (`Why`) | rule B1's three schemes of six actions and three wrappers, and N135's six changes and missions: is a card the brick, or a layer over it (66, with 41, 47); a spouse, a concubine and kin need families (67, with 13); the wants and beliefs beside R6, R7 and R9, and "Lv 99 Charisma" beside the stats (68, with 14, 15) |
| **Venues**: an offer is paired with a gathering (`Dinner`, `Sparring Match / Martial Tournament`, `Banquet / Party`, `Tea House`, `Hunting Trip`, `Moonlit Garden`, `Secret Midnight Alley`) "chosen by culture, wealth, personality, and secrecy" | Phase 5 | no building can be walked into but your own house; an inn is a menu | which venues are rooms and which are a card's picture; cultures are not a thing yet (69, with 43) |

**A rule for the builder of Phase 3, from these:** an army, a caravan and a patrol are each a party with one id, the same on the map and on the screen, and a battle is settled by one function whether or not anyone watches, so that a commander's order (9.8), a hired grunt and an action card can later use the same things.

**Put off by the same message, and queued for after the Heart Check, never cut (N139, section 4; N140; section 9.15; `IDEAS_6.md`, section 19):** an optional LLM "Card Writer" after Phase 5 (question 70); spirit herb gardening (71); optional two-second skill checks for cooking, forging, taking parts off and inscribing (72); market auctions; a note on a 3D engine.

### 9.15 The Heart Check, the queue after it, and living Tower Lands (the owner's addendum, 2026-12-26, archive N140)

**Status: the owner's word on the order of work. Nothing here is built.** Their words are whole in N140 and in short in `IDEAS_6.md`, section 20.

**1. The Heart Check.** "**Phase 4 + Phase 5 together are our Era 1 "Heart Check" milestone**". The sprint: "Lean Phase 3 → Phase 4 Expressive Dialogue → Phase 5 Dynamic Schemes". Its test is three things together: "voice + dynamic scheming NPCs + live combat stakes". "expressive second/third-person narrative dialogue & scene cards MUST arrive alongside dynamic scheming NPCs (not dry number-only menus — remember Rule B6 to ask about clean HTML/DOM text panels before Phase 4 starts). Neither dry numbers nor static prose alone is enough".

| The three | Where it comes from | What stands of it today |
| --- | --- | --- |
| voice: narrated dialogue in the second and third person, and scene cards | R12 (Phase 4), the Event Cards of 9.7 (pillar 1), the venues of 9.14 | nothing: every line a player reads is a rule's own sentence (a headline, a price's reasons, a fact of the chronicle) |
| dynamic scheming NPCs | R6 to R9 (Phases 4 and 5), the Social Action Cards of 9.14 | nothing of people; a settlement's loyalty weighs named causes |
| live combat stakes | Phase 3 (`docs/OVERWORLD_PHASE3.md`): roads, ambushes, a host at your gates | fights with beasts and bandit camps in the wilds |

*What follows for the plans:* Phase 4's plan cannot put dialogue off to a later piece behind menus of numbers, and Phase 5's cannot ship schemes that are only lines in the inspector: each scheme that reaches the player reaches them as a scene. The question of standing rule B6 (web-page panels for text-heavy screens: question 19 of 9.5, proposal P12) is the first thing asked before Phase 4's plan is written. **Answered 2026-12-26 (N143; section 9.17, item 2): Hybrid.** Phase 3 is kept lean so that this comes soon.

**2. Queue, never cut.** "Everything we are deferring so we can move fast right now ... MUST stay in the **post-Heart-Check build queue** ... do **NOT** move any of it to `docs/CUT_IDEAS.md`. We are sequencing, not cutting." The queue itself is kept at the top of `docs/ROADMAP.md` ("THE QUEUE AFTER THE HEART CHECK"): market auctions; spirit herb gardening and watering cans; the optional skill checks and the cooking mini-game; the deck of Action Cards grown to 40 to 60 and more; the optional LLM Story Director; the Tower's combat, art and level overhaul; living Tower Lands; "etc." (read as: whatever else these notes call parked or written down only and no phase holds). The order inside the queue is not set. `docs/CUT_IDEAS.md` holds only what the owner cut on 2026-12-23 (N109).

**3. Living Tower Lands (in the queue).** The owner: "The Tower shooter is already a solid ~7/10 base and will get its full content/level-design/enemy/weapon/short-story pass once the Overworld + Social core proves itself at the Heart Check." And: "the Overworld + Social simulation primitives (factions, named NPCs, succession, schemes, alliances, wars) are meant to be clean and reusable enough that **future Tower Lands can host their own living conflicts and floor personality — e.g., a complex Demon War for an Emperor's Succession playing out across the Demon Land**! Keep Phase 3–5 sim structures clean and world/domain-agnostic where practical so a Tower Land can reuse them later without a rewrite."

*What it meets today:* a land is data (`ThemeDef` in `THEMES`) and its floors are made from a seed, with nothing that lasts but what a floor remembers of the beaten (`src/sim/refill.ts`); factions, settlements, wars and the chronicle all live on one `Overworld` (one graph of 48 places, one list of factions, one clock). The owner's own earlier idea is the nearest: "a land's first floor as that land's overworld, with its other floors as places and events inside it" (N53).

*The rule for the builder of Phases 3 to 5 (cheap now, dear later):*
- A new structure names the world it lives in by what it is handed, never by reaching for `w.overworld` from deep inside: a party, a battle, a named person or a scheme takes the graph, the factions and the chronicle it belongs to as arguments. (The overworld's rules already take an `Overworld` and never a `World`: keep to that.)
- A place is a node of a graph, and a faction an entry of a list: nothing new is keyed to "the 48 places" or to "two kingdoms".
- Kinds are rows of tables in `src/data` (a party's kinds, a battle's soldiers, later a card's deck), so a land can bring rows of its own.
- **Not now:** no second graph, no land with factions, no code written for a case that does not exist yet. "where practical" is the owner's own bound.

*Fable's holes, to raise when it is reached:* a land is climbed in one go today and left for good when its ruler falls, so a war there has nobody to watch it unless the turns between the overworld and the Tower (9.14) bring the player back; a second living world is a second save's worth of state inside the 500 KB line; and whether a land's conflict runs while the player is elsewhere, by which clock (the Tower's runs at half speed). Questions 73 and 74 of 9.5.

### 9.16 Six structural fixes for Phases 4 and 5, and the answers to Phase 3's questions (the owner with the outside reviewer, 2026-12-26, archive N141)

**Status: DECIDED by the owner. Nothing of it is built; Phases 4 and 5 are built to it when their plans are approved.** **2026-12-26 (N143; section 9.17): fix 5's count of movers is replaced by a cast that scales; promotion has three named triggers; and fix 6's outcome is picked by the one who won.** The owner: "An audit of `docs/V3_PLAN.md` (9.12–9.15) found six real seams/handwaves where planned schemes relied on missing or conflicting systems." Their words are whole in N141. Each fix below closes questions of 9.5, which are marked there. After each: what it meets in what stands, and **Fable's reading** where the words leave something open (a reading is said to the owner, and a word from them changes it).

**Fix 1. One stack of three layers (closes questions 41, 47 and 66).** "Retire the old Rule B1 wording (`"6 base actions × 3 smart wrappers"`). Standardize Phases 4–5 on one clean 3-layer hierarchy":

| Layer | The owner's words | What it takes in |
| --- | --- | --- |
| **1, bottom: six world-state mutations** | "`Position`, `Ownership`, `Body`, `Minds`, `Membership`, `Structure` — the ONLY functions that edit world state" | the six changes of 9.12 |
| **2, middle: missions and parties** | "What executes over days on the map (`Party` on roads, hired thugs, envoys carrying invites, thieves robbing safehouses, assassins, infiltrators)" | Phase 3's `Party`; the missions of 9.12 (`Steal`, `Assassinate`, `EstablishBranch`, `HuntAgent`, `InfiltrateAndPuppetCoup`); R8's schemes |
| **3, top: Utility-AI Action Cards and venues** | "How Named NPCs choose which Offer or Mission to launch (`{ canDo, score, launch }`)" | the Social Action Cards and venues of 9.14 (N139 wrote a card's third part as `deliver`; `launch` is the newer word) |

So a card never changes the world itself: it launches an offer or a mission; a mission is carried by a party or a person over days; and only the six mutations write. *Fable's readings:* (a) "the ONLY functions that edit world state" binds what people do (a card, a mission, the player's own social acts) from Phase 4 on. The season's own rules of Phases 1 to 3 (making, eating, trading, a war's outcome, a market's counter) are not rewritten to pass through them; new acts of Phase 3 are already written as one function that changes the world and writes one fact with who did it (9.12, "how to build toward it"). (b) The three starter schemes of rule B1 (`Raid`, `CornerMarket`, `ExposeSecret`) are not dropped: each becomes a mission of layer 2 that cards can launch. (c) R8's "Smart" and "Dumb" (a middleman, a second step) become what a card's `launch` does by the launcher's Cunning: one mission, or one through a hired hand. (d) **"NEVER build an open-ended general-purpose GOAP solver" stands**: picking the best-scoring card is a sum, not a search. Section 10 has the changed wording ("B1, changed").

**Fix 2. Three pipes: escalation, reputation, "always a bigger fish".** The owner's principle: "Xianxia itself solves the "murderhobo vs. politics" balance problem. Skipping dialogue, rejecting every banquet, or even slaughtering everyone in your first realm to ascend are all 100% valid cultivation stories — the world simply escalates organically in response!"

| Pipe | The owner's words | What it stands on | The hole to raise in its phase's plan |
| --- | --- | --- | --- |
| **A. The snub** | "Rejecting a banquet or offer records an explicit insult/grudge on the host and lets their Utility AI immediately re-score (e.g., an insulted bold/low-honor lord who thinks you're a nobody plays `HireThugs`, spawning a real Phase 3 `Party` of enforcers to "teach you manners")" | Phase 3's `Party`, whose kinds are rows of a table and whose aim may be a person as well as a place (`docs/OVERWORLD_PHASE3.md`, piece 1) | saying nothing must also be an answer an NPC can read: an offer that is never answered lapses into a snub after its days |
| **B. Word of you** | "Beating up hired thugs, defying a lord, or clearing Tower floors writes a **Fame / Threat Rumor** that travels along Phase 3's `Settlement.heard` caravan/rumor pipe. When an NPC receives that rumor, it updates their Private Belief `perceivedPower(player)`" ("~15 lines") | Phase 3's `Settlement.heard`, shaped as words of any kind with a subject and a day (piece 1). An NPC hears what the place he lives in has heard | word of the climb already travels by a rule of its own (`landsHeard`: a capital at once, a town two seasons later), and the map's cues by a third (a day of news for a day of road): three ways news moves. Question 75 |
| **C. A patron** | "Give every Sect a `patronage / standing` relationship with nearby Kingdoms (allied / neutral / hostile) + at least **1 terrifying Sect Master / Elder** (scaled ~70–90% of Tower peak, alongside 1–2 rare high-floor survivors). If a player clears ~60% of the Tower and becomes stronger than any Kingdom's army, a humiliated King/Noble's Utility AI can score **`CallPatron`** — invoking their allied Sect Master to warn you or come down the mountain and humble you!" | a sect is a tag on a place today (`MapNode.mark`; one or two a world, with nobody in them). The "1–2 rare high-floor survivors" are N120's Land teachers (9.8) | N120's ceiling says the strongest mortal is "just slightly weaker than the final boss", and a master is 70 to 90% of the Tower's peak: one scale for both (question 31 stays open for the teachers' sparring). A master who "humbles you" is a fight lost to a humanoid: fix 6 decides what follows |

It answers in part what an organization is (questions 35 and 45): **a sect is a body with a master and a standing toward each kingdom near it.** Whether it keeps a Code, and its ranks, stay open.

**Fix 3. Three lean pillars, from Phase 4 on (closes questions 15, 49 and 68; proposal P9).** "Do NOT build a bloated RPG stat sheet. Lock in **3 lean pillars**":

| Pillar | The owner's words | Today |
| --- | --- | --- |
| **`Might / Realm`** | "already exists: level, Tower clears, gear" | the level, `Overworld.climb`, what is worn and held |
| **`Perception`** | "combat cast-glyphs, spotting disguises/tracks, discovering hidden doors/knocks" | awareness (hold Z); nothing else |
| **`Presence / Charisma`** | "romance, banquet leverage, flipping co-conspirators, persuasion — influenced by Fame, Realm, and social choices" | nothing |

So there is one list, and it is these three. Strength, dexterity and spirit (N42, N67) stay parked; "Mind" of R14 is not among them. *Fable's readings, to settle in Phase 4's plan:* how Perception and Presence grow (the Fate Prelude's cards, use, choices); what R13's "willpower" and its "Sharp Door (High Perception/Mind)" read in Phase 6 with no Mind (Perception, most likely); and how Presence sits beside R9's Fame, Reverence and Fear (question 14, still open: the owner says Presence is "influenced by Fame").

**Fix 4. Light `kin` links (closes question 67, and question 13 for Phases 4 and 5).** "Full pregnancy/aging/multi-generation child-rearing stays parked for later, **but** Phase 5 schemes (Princess courtship, offering a daughter as concubine, family vengeance) require relatives. Give Named NPCs a lightweight **`kin` array** generated at worldgen (`{ npcId, role: 'spouse' | 'parent' | 'child' | 'concubine' }`) — ~15 lines of data, zero baby-raising sim needed yet." *Fable's readings:* "at worldgen" is the day the pre-run ends and the world's people are made (the pre-run itself has no people); a `kin` link may point at a mover of tier 1 or a resident of tier 2 (a merchant's daughter need not run cards until something happens to her); a marriage made in play adds a link, as R9's Fact; with no aging, a throne changes hands by death or by a scheme only. The player's own links (a spouse, a concubine) are to place: with the life, or with the house across lives (with question 55).

**Fix 5. A cast of three tiers (closes questions 42, 52 and 63; changes rule B1's count and proposal P7).**

| Tier | The owner's words | What it replaces |
| --- | --- | --- |
| **1. Named movers, about 15 to 25 a world** | "Kings, Heirs/Princesses, Sect Masters, Rich Merchants, Guild Bosses, Rival Prodigies, Old Monsters. *They* run Utility-AI Action Cards and hold Private Beliefs." | rule B1's "~6 Named NPCs (5–15 max per world)" |
| **2. Job-bound residents and hireable grunts, "~40 bytes each"** | "Name, look, job/building link, wage, loyalty, strength, 1–2 traits. They staff shops, farms, estates, and safehouses, witness crimes, guard doors, and can be **promoted to Tier 1** if the player hires, bonds with, or betrays them." | 9.12's "~12–25 real job-bound residents" a city; N139's hireable grunts; R6's crowd that can awaken (D34) |
| **3. Macro population** | "Pure numbers driving economy, taxes, and militia." | `Settlement.people`, as built |

*Fable's readings:* the five-stage life of N136 (question 52) is lived by tier 1 only, and a resident has none until promoted; the owner's own open question, modelled or emergent (53), stays open. *Holes for Phase 4's plan:* "~40 bytes" holds only if a resident is stored packed (a name and a look drawn from a seed, not written out): plain JSON with those fields is nearer 120, so 300 residents are about 12 to 36 KB of a 500 KB line, which the save test judges; promotion makes tier 1 grow past 25 unless something caps it; and if "slaughtering everyone" is a valid story, a shop whose staff are dead must still not shut the fighter's soft floor (Phase 2: "never a closed door"). Question 76.

**Fix 6. The bed and the defeat table (closes question 54; question 36 in part).** "Keep `"1 day + wake at last bed"` for wild beasts and Tower floors. Starting in Phases 4–5, losing to **humanoid factions** (Patrols, Bandits, Sects, Assassins) triggers the **5-Outcome Defeat Table** (robbed / imprisoned / forced labor / experimented on / rescued) with a strict anti-softlock guarantee (always an escape, ransom, or recruitment path out)." Against N136's table: "taken and killed" and "sacrificed" are not among these five, and prison and forced labour are two; so no defeat by people ends in death here. **In Phase 3 nothing changes: a fight lost to bandits, a patrol or a host still costs a day and wakes you at your last bed** (`docs/OVERWORLD_PHASE3.md`). *Holes for Phase 4's plan:* what the difficulties mean when people no longer kill (on Hardcore a death ends the journey; on Hard what you dropped stays where you fell, and "robbed" takes its place); the guarantee as a health test of its own (from any captivity, a way out a player can always find); who decides the outcome (who beat you and who is near, as N136 says). Question 77.

**The answers to Phase 3's nine questions.** "Approve all `Fable's picks` across Questions 1–9 of `docs/OVERWORLD_PHASE3.md`", with: piece 5 is **kept** ("small and gives a fun outlaw payoff right away"); **three is the Tower's cap for players and Phase 4's companions, "and Era 2 co-op too, updating D57 from 2 to 3"; summoned skeletons do not count**; and the plan confirms that `Party` and `Settlement.heard` are shaped so "Phases 4–5 can later plug in `enforcers / thugs / couriers` as party rows and Fame/Threat rumors into the same word-travel pipe without rewriting Phase 3" (its section 7, "Shaped for Phases 4 and 5"). With them questions 38, 39 and 58 to 62 of 9.5 are answered. **Phase 3 still waits for the owner's "Go on Phase 3 Autopilot!".**

### 9.17 Phase 4's piece 0, rule B6 answered, and nine notes on Phases 4 and 5, progression, the workbench and the queue (the owner with the outside reviewer, 2026-12-26, archive N143)

**Status: the owner's word, written down before their Phase 3 playtest feedback. Nothing of it is built. Items 1 and 2 are LOCKED for the start of Phase 4. Items 3 to 8 are built with Phases 4 and 5 when their plans are approved (item 8's full pass after the Heart Check). Item 9 is log only, for the queue.** Their words are whole in N143 and in short in `IDEAS_6.md`, section 22. After each: what it meets in what stands, and **Fable's holes**, each a question of 9.5 (78 to 87) for the plan of its phase. None is settled here.

**1. Phase 4, piece 0: the save moves (LOCKED; closes question 37).** "**PHASE 4 PIECE 0 (ASAP — BEFORE ADDING ANY NAMED NPCs): SAVE STORAGE UPGRADE**": "Kill the 500 KB `localStorage` ceiling permanently before Phase 4 adds people. Migrate automatic browser persistence from `localStorage` → **`IndexedDB`** (50 MB–1 GB+, async, auto-migrating existing saves) **PLUS** a 1-click **`Export / Import Save (.daotower)`** file download/upload button for backups and sharing worlds."

*What it replaces:* 9.9's third row (N121: "Phase 5 or 6, or a save past about 1 MB", a `.json` file). *What it meets today:* `src/game/storage.ts` is the only file that touches the browser's storage, and it reads and writes at once; `IndexedDB` answers later, so the title screen must wait for the save and a save asked for as the tab closes must not be lost. Each place to play has a slot of its own (`CHANNEL`), and the old versions under `/DaoTower/versions/` still read `localStorage`. The tests hold a save to 500 KB (`HEALTH.saveBytes`) and a save keeps 6 worlds whole (`WORLDS.kept`). An imported file goes through `migrate` and the cleaners like any old save. Question 78.

**2. Rule B6 is answered: Hybrid (LOCKED; closes question 19 and proposal P12).** "Owner's choice: **Hybrid**. Keep walking around 2D pixel towns/maps in Phaser, **AND** upgrade text-, data-, and social-heavy screens (Dialogue, Venue Scene Cards, Rumors, People/Town rosters, Heist Planning, Markets/Ledgers, Technique Workbench) to crisp **HTML/DOM overlays** on top of Phaser! (Bonus: those HTML overlays also transfer straight onto a future 3D Three.js canvas.)"

*What it replaces:* the decision of 2026-12-18 (V3's menus extend the game's own toolkit, "on the condition it can be changed later without breaking things"). The condition was kept: every menu is its own function behind `MenuHost`, describes its contents and acts through the rules. *What it meets today:* of the screens named, the market's board and the Town Hall's ledger are built, in Phaser; the others are new. The game already lays one web-page element over the canvas, the feedback box (`src/game/feedback.ts`). *The other side, which rule B6 asked to be laid out (not to reopen the choice, but for the plan):* the browser check's test for text over text reads Phaser's text only; a web-page screen must still the scene's keys as a text box does; it must scale with the canvas; and its look beside the pixel art is a choice. Question 79.

**3. Three hard causality laws, and tests for the social simulation (Phase 5).** The north-star test: "Being the Princess's secret lover, attending a Duke's ball where he offers his daughter, and having the Princess *who is legitimately there* see you dancing and blow up the royal social circle — NEVER a maid randomly teleporting from across the kingdom to confront you at a noble ball!"

| Law | The owner's words | What it stands on |
| --- | --- | --- |
| **1. Presence** | "Every Venue builds its Guest List ONLY from NPCs physically at that node who pass `venue.canEnter(npc)` (nobles, invited guests, or local mansion staff — zero teleporting!)" | standing rule A4 (one actor, the same on and off the screen); a person who travels is a party on the roads (Phase 3's `sendParty`); an invitation is a mission of layer 2 ("envoys carrying invites", 9.16) |
| **2. Witnessing** | "Reactions fire ONLY when witnessed inside the room or heard via a `Word` rumor — never off omniscient global affinity triggers." | Phase 3's `Settlement.heard` and `carryWord` (word travels only by it); `witnesses(w)`, the first rule of who can tell (a robbery) |
| **3. Status and fear** | "A Royal Princess at the Duke's Ball scores `PublicConfrontation` #1; a Commoner Maid pouring wine at the exact same ball fails `PublicConfrontation` and instead scores `SlipOutInTears`, `LeakSecretToRival`, or **`Poison / Sabotage`** (1 of our ~15 starter cards: checks food/drink/room access + grievance + low honor + cunning; counterable with High `Perception` to spot/expose/swap cups!)" | a card's `canDo` and `score` (9.14, 9.16); the pillar `Perception` (9.16, fix 3) |

**The tests (they widen standing rules B2 and B3 to people):** "Headless **Social Soak Fuzzing** (100 simulated lives in Vitest asserting zero teleporting, zero unauthorized gate-crashing, zero nonsense targets, variety floor, zero captivity soft-locks)"; "Printed story transcripts (**`npm run social:report`**) showing guest lists, witnesses, and winning Action Card scores"; "1-click Test-Room smoke scenarios (*Duke's Ball w/ Secret Princess*, *Merchant Concubine Pivot*, *Snubbed Banquet → Thugs → Allied Sect Master*, *Thieves' Guild Red Door → Coup*)". "zero captivity soft-locks" is the health test question 77 asked for. *Fable's holes, with question 80:* the maid is "local mansion staff", a resident of tier 2, and she scores cards: so a resident present at a venue runs the cards there, or is promoted first; and a simulated life needs a stand-in for the player's choices (as `tests/bot.ts` is for the climb).

**4. A cast that scales, concrete promotion, and a deep-history pre-run (replaces the count of 9.16's fix 5 and of rule B1).** "**Drop any artificial 30-mover cap** (now that IndexedDB removes the 500 KB limit!). Architect Phase 4–5 cleanly for **~5–10 notables per village & ~10–20 per big city** (scaling later alongside growing the map from 48 → **~80–100 places**, ~500–1,000 living notables total; start Phase 4–5 Heart Check with a clean starter density on 48 places so `social:report` is fast to tune, with scaling as config dials)". (N141 wrote the count as "~15–25 per world"; "30" is written nowhere in these notes.)

| Part | The owner's words |
| --- | --- |
| **The active bubble** | "~30–60 Continent Movers (Kings, Heirs, Sect Masters, Guild Bosses, player's close allies/lovers/rivals) run full schemes anywhere; Local Notables run full Utility AI in the player's region + lightweight 1-roll seasonal updates far away." |
| **Local ties only** | "`O(N × ~4)` — NEVER `N × N` all-pairs!" |
| **Gravestones** | "~60-byte gravestones once dead movers' active feuds settle" (with standing rule B5) |
| **Promotion, tier 2 to tier 1** | "Inside the 6 World-State Mutations, promote ONLY on (a) hired/promoted as lieutenant/steward, (b) deep bond/romance (`affection >= 60` or `kin`), or (c) **"Ruined Their Life"** (player killed their `kin`/master, destroyed their workplace/home, framed/imprisoned them, or stole their livelihood) — capped at **at most 1 standout survivor per razed settlement** with a qualifying spark (`bold`/`vengeful`/`martial_talent`), while all other widows/survivors stay lightweight Tier 2 and spread `atrocity`/`terror` rumors triggering a Righteous Coalition Hunt!" |
| **The pre-run** | "Owner is completely happy with a longer New World generation (even up to a couple minutes with a progress bar / live history ticker) if it creates person-level history deep enough that becoming an **in-world historian** is possible and fascinating! *(Keep a fast-mode toggle for Vitest/GitHub CI tests so automated checks stay fast.)*" |

*What it meets today:* standing rule A3 names 48 places and the code keys nothing to that number (9.15's rule for the builder); a world is made in about 350 ms, and the tests make many worlds on a machine three times slower with a limit of 40 seconds a test; rule B4 bounds the pre-run to 150 to 250 years in under 300 ms; the pre-run has no people in it, and 9.16's reading of fix 4 made a world's people on the day it ends; aging and births are parked (9.16, fix 4). The promotion triggers answer the second half of question 76 (what caps the movers when residents are promoted). *Fable's holes:* questions 80 (the cast) and 81 (the pre-run).

**5. Banter in a frozen fight, courts and councils, and the winner picks the defeat.**

- **Banter.** "Freeze combat cleanly for crisp 2–3 line parley/banter moments (`T` key or boss phase/surrender thresholds: Taunt, Offer Mercy/Recruit, Demand Surrender, Strike) that can shift enemy `fear`/`boldness` — plus optional ~1.5s Ultimate Skill cut-in barks later." *It meets:* **`T` is already a key** (it swaps the two sets of binds; in the furnace it changes the item); the clock already stands still in any menu; Phase 3's camp, where half a beaten band yields; `fear` is a private belief and `Boldness` a slider of Phase 5's people. Question 82.
- **Courts and councils.** "Same Venue + GuestList engine with a Multi-Speaker Queue where each advisor/judge/witness speaks 1 sharp line from their `sliders + wants + beliefs`, and the player chooses verdict/battle plan/cross-exam (always opt-in; auto-resolved by stewards/generals if skipped)." *It meets:* N121's justice and its rare trials, parked at the back of Phase 6 and only "if Phase 5 social drama is fun" (9.9); the player as a commander, after Phase 5 (9.8). Question 83.
- **Defeat.** "Orthodox Sect Masters carry a `TowerClear / Legacy` Root Want and read `tower_climb` rumors. When defeating the top Tower climber via `CallPatron`, the Sect Master chooses **`Imprison & Reform / Force-Train at Sect HQ`** instead of killing a priceless asset — while ruthless enemies with no use for you DO choose **`Execute / Sacrifice`** (Hardcore = true death; Normal behavior finalized in Phase 4 Q77)." *It changes 9.16's fix 6:* the outcome is no longer a table rolled but a choice scored by the one who won, and death at the hands of people is back for those with no use for you (as N142 said). `TowerClear / Legacy` is a sixth Root Want beside N139's five. `tower_climb` rumours are the word of the climb, which travels by a rule of its own today (question 75). Question 77, widened.

**6. The heist loop (Phases 4 and 5).** "Give ambushes/heists a full reusable operation loop: **Scout** target merchant/convoy (guards, route, cargo, patrol timing) → **Make a Plan** (steal carriages / bring your own wagons / carry-only? kill everyone vs. ransom hostages?) → **Recruit Grunts** → **Set Up** → **Execute Plan** in a real high-juice combat arena → **Fallout**." "**Both routes work:** Early game, the **Thieves' Guild** questline teaches and guides you through planning heists; **spontaneous caravan heists** remain doable anytime if you spot a caravan on the road and are strong enough on your own!"

*What it meets today (Phase 3):* a gate tells who passed; you can lie in wait; a cart is robbed of what you can carry and stays on the roads with the rest; the last of its people runs to tell, and a price is put on your head; a kept camp has a band. Hireable grunts are Phase 4's; a Thieves' Guild is an organization (9.12; question 45); `Steal` is a mission of layer 2. Question 84.

**7. Four buckets of progression ("ZERO 50-TREE BLOAT").**

| Bucket | The owner's words | What stands today |
| --- | --- | --- |
| **1. Realm and three pillars** | "Realm sets global raw strength/speed/HP/Qi (a Realm-8 Sword God with Fists Lv 0 still flattens a Realm-1 Mortal Boxer unarmed! Weapon Mastery gives efficiency/strain reduction/techniques/edge vs. same-Realm peers). `Perception` & `Presence` carry all insight and social checks without cluttered sub-trees." | a level; no Realm; the three pillars are 9.16's fix 3 |
| **2. Three use-based proficiencies** | "Weapon Masteries (built), **6 Elemental Attunements** (level by using elements, demon blood, spirit veins → unlocks Yin/Yang & advanced Forge glyphs), and **3 Crafts** (Blacksmithing, merged **Cooking & Alchemy**, Gardening)." | proficiency with a kind of weapon (levels 1 to 10 by use) and bond with one weapon (1 to 5); five elements, with no level; a Blacksmithing level, kept across lives; cooking at a stove with no level; no alchemy; gardening is in the queue (N139) |
| **3. Manuals** | "Start with basics + Fate Prelude starter; hunt focused 4–7 node School Manuals in the world." | skills are rows of one table; no school, no manual |
| **4. Gear** | "Removable raw stats & item-bound perks (e.g., Wind Boots for dashes/low strain); skills live permanently in your soul across incarnations." | parts, passives and abilities on gear; a new life keeps the true form, the Blacksmithing level and the wiki, and no skill |

Question 85.

**8. The technique workbench (reshapes 9.11; a thin three-slot table in Phase 4's dojo, the full pass after the Heart Check).** "Left-to-right **Workbench Squares** scaling with Realm (Mortal 2–3, Mid 4–5, Ultimate 6–8) over **~35–50 core cards across 4 families** (`Shape/Delivery` [req ≥1], `Motion/Trigger`, `Element/Intent`, `Amplifier/Twist`) executed by ONE generic left-to-right executor (stackable cards like `[Charge]→[Beam]→[Force]×3` = massive Kamehameha blast with steep Strain!)."

- **Schools.** "Cards belong to elemental schools (Pure Element Resonance = +power/+stability; Dual-Element Fusion = fusion effect at stability cost)."
- **Why manuals, schools and gear always matter.** "(1) Exclusive **Signature / Apex Cards** found only in specific Sects/worlds; (2) **Manual Usage Mastery** ("becoming one with the skill" in order, respecting weapon/stat reqs) grants a Perfected Blueprint (-30–50% Strain/Qi, +Stability) that can later be customized on the bench; (3) **Gear Bond Epiphany** — maxing Bond on gear carrying a basic art permanently internalizes it AND unlocks a hidden Advanced Card variant!"
- **A combo sequencer.** "2–3 quick combo slots chaining finished skills (e.g., `Shield + Elemental Ward`), paying exact combined Qi/Strain/cooldowns."
- **Observation.** "`Perception` gates how many glyphs you can read from a master's cast; **Strain & Stability** gate casting observed recipes early (allowing dangerous Qi-Deviation attempts or stabilized watered-down mortal-shadow blueprints)."
- **Worldgen and schisms.** "Worldgen procedurally mutates/recombines base school manuals so every world's schools feel distinct; during long seclusion (100–1,000 yrs), player-founded Sects (teaching your saved custom techniques!) can split into **2–3 feuding descendant branches**, each mutating 1 slot of your recipe!"

*What it replaces of 9.11:* a line of five named slots (Form, Motion, Effect, then a finisher and a material) becomes squares that take any card of four families; the deep forge moves from "Late Era 1 / Phase 6" to the queue after the Heart Check. The three-slot table of Phase 4's dojo stands. *What it meets today:* every skill is a row of one table with a strain cost; bond runs to 5; the combo keys were parked by the owner on 2026-12-22 (N67: "One key, multiple things happen. Like a macro"); it is one of the screens of item 2. Question 86, with 40 and 49.

**9. For the queue after the Heart Check, and long-term north stars (LOG ONLY; queued, never cut).** Added to the queue at the top of `docs/ROADMAP.md`:

- **Flight and endgame movement (the Tower's and the techniques' pass).** "Overworld Flight (3×–5× speed ignoring ground tolls/patrols, unlocked mid-late realm) + 2D Combat Flight (elevated sprite over shadow gliding over lava/mire/shockwaves, balanced by Qi/Strain drain & zero sky cover; thunder/stagger knocks flyers down) + varied endgame styles (Flying Sword, Cloud-Step, Ice-Path skating, Teleport Kunai, Body-Cultivator Sky-Leaps)." (Flying was logged with N114; the kunai is one of the "cool powers" of N101.)
- **The Dao Pullback.** "Pushing the world too far in one direction causes the Dao itself to accelerate rival prodigies, empower opposing factions, or sharpen Tribulations." (Beside the director of N50 and the gods of R16: question 16.)
- **A zero-weapon puppetmaster's road.** "Viable path to ascend via closed-door cultivation + puppetry/minions controlling rulers and fighting for you." (Beside the mission `InfiltrateAndPuppetCoup` of 9.12.)
- **The Heavenly Court (Eras 2 and 3).** "**2 Heavenly Kings (Yin & Yang)** balancing the Dao, each commanding **6 Elemental Heavenly Lords (12 Lords total)** across **6 base elements** (5 Wuxing + 1 sixth element like Lightning/Void) split into Yin/Yang forms, expanding later with **3rd & 4th advanced forms** plus **combined/fusion elements**." (It agrees with N136's "become one of the top 2". Five elements are built; the sixth is not chosen: question 85.)
- **The symmetry rule.** "*The world is made and moved by things players do — if a player isn't doing it, an NPC does it (either can be King or foot soldier)*" ("100% symmetric roles/mutations paired with player-only fast-forward & delegation"). It is the six mutations of 9.16 said as a law: a thing a player can do is a thing a person of the world can do. It reaches back to question 30 (who climbs the Tower).
- **A 3D voxel north star ("Dao Tower 2").** "Voxel world (slightly better looking than Valheim via lighting/fog/water) with **prefab buildings** placed by players and NPCs, tree chopping, road making, and *Ne Zha*-style terrain/cloud-island shaping, reusing our engine-agnostic `src/sim/` + HTML/DOM UI!" (The owner's road of N109 names the online game Dao Tower 2 and the 3D one Dao Tower 3: question 87.)

### 9.18 Phase 3.5, the combat overhaul, comes before Phase 4 (the owner with the outside reviewer, 2026-12-26, archive N144)

**CANCELLED by the owner the next day (2026-12-27, archive N145): see 9.19. The standing rule D below stands; the plan it names does not.**

The owner played Phase 3 and found its fights flat ("not even as good as a single fight on a Tower floor"). **Before Phase 4:** `docs/OVERWORLD_PHASE3_5.md`, three pieces that change only the fight (the ground, the fight, the payoff and the battle strip) and none of Phase 3's rules of the world. It waits for the owner's go.

- **A new standing rule, D (LOCKED): "Overworld combat (road ambushes, tolls, sieges, camp raids, duels) MUST be as good as a Tower floor — if not better."** It binds every later phase: Phase 4's duels and snubs that come to blows, Phase 5's planned heist ("**Execute Plan** in a real high-juice combat arena", 9.17, item 6) and the commander's work.
- **With question 84 (the heist loop):** the owner again: "Keep spontaneous caravan ambushes doable anytime". The grounds of Phase 3.5 mark the spots (the block, hiding spots, posts by role) that the heist's "Set Up" step will place people on.
- **With question 3 of Phase 3's owed list:** the fleeing last witness is kept ("a great mechanic — keep it!").

### 9.19 One continuous, chunk-streamed walkable world replaces Phase 3.5, before Phase 4 (the owner with the outside reviewer, 2026-12-27, archive N145)

"**CANCEL `docs/OVERWORLD_PHASE3_5.md` (do NOT build the 5 separate ambush mini-arenas)!** ... we want to replace the disconnected node-boxes with **ONE CONTINUOUS, CHUNK-STREAMED WALKABLE WORLD** (like *Elder Scrolls: Arena* / *Kenshi*) right now ... **BEFORE** Phases 4 & 5 build Named NPCs, interiors, schedules, and companions on top of them!" The plan is `docs/OVERWORLD_CONTINUOUS.md`; it waits for the owner's go.

- **Standing rule A3 is clarified: Dual-Scale Chunk Streaming.** "off-screen sim stays 100% on the lightweight 48-node graph; on-screen view streams only a small active ring of deterministic chunks — NEVER allocating one giant full-continent tile array in RAM!" (Written under the rule's own words in section 10.)
- **The six phases of 9.3 keep their numbers.** This is a step between Phase 3 and Phase 4, as Phase 3.5 was to be. Phase 4's piece 0 (the save to `IndexedDB`) and rule B6 (Hybrid) are untouched.
- **What it changes for the blueprint of Phases 4 and 5 (9.14 to 9.17):** named people, interiors, schedules and companions are built on a land, not on boxes: a person on a road is a body in the ring like a party's; "transit logs and combat marks" (rule B1) have real ground to lie on; the planned heist (9.17, item 6) is set at a real bend or bridge; flight (the queue) has distance to be fast over; the 3D north star reuses the same chunk streaming ("directly proves out the exact chunk-streaming architecture we will later reuse for 3D Voxels").
- **What it does not change:** rule A5's layers (the lower layers never learn a continent exists); rule A2 (nothing lasting on a `Floor`, and now nothing lasting in a chunk); rule B5 (no chunk is ever saved); rule D.
- **With question 81 (a deeper, slower pre-run) and the 80 to 100 places of the queue:** the land's size becomes a number of the plan, not a rebuild.
- **Log only, for the queue after the Heart Check:** Legendary World Events (`IDEAS_6.md`, section 25).

### 9.20 The continuous world walked; the fight pass queued; the plan for Phase 4; wagons and loot-carts (the owner with the outside reviewer, 2026-12-27, archive N148)

**Status: the owner's word. Of it only the plan is written (`docs/OVERWORLD_PHASE4.md`); nothing is built.**

- **The continuous world is walked.** "The seamless world works structurally, though caravans and sieges still feel rough/Atari-like right now". Its plan's question 6 (the fight pass) is answered: **queued**, with "**3 simple Mount & Blade horn calls (`Follow / Hold / Charge`)**", in the "**Post-Heart-Check Combat & World Overhaul**" (`docs/ROADMAP.md`; `IDEAS_6.md`, section 26). "we are **NOT** building an RTS". Standing rule D stays locked.
- **A bug for Phase 4's piece 0.** A host marching on the owner's town reached it while they stood "just outside the city wall (`Location: 'land'`)", and "the sim saw `standsIn !== s.node`, auto-resolved the whole siege off-screen ... and vanished the entire army right in front of me!" **The rule from now on: "Never auto-resolve a host off-screen while the player is within active chunk-window sight of the target settlement — trigger the live siege / keep the host live on screen instead!"** *What it meets:* `reachGate` and `settleLeft` in `src/sim/battle.ts`, and the clock's stop in `src/sim/calendar.ts`, ask the place the party stands in, which on the land is none.
- **Piece 0 has three parts** (the bug; the save to `IndexedDB` with `.daotower` files; the HTML/DOM screens of rule B6), all before any named NPC. The owner on the third: "crisp typography, scrolling, clickable rows, hover cards, zero canvas text-clipping!", "powering ALL new Phase 4–5 social/people/dialogue/school screens AND upgrading key cluttered menus where cleanly helpful (while keeping Phaser 100% for 60 FPS walking & combat)".
- **Phase 4's core, as the owner listed it:** a three-tier cast with local detail and hireable grunts and stewards ("Keep 48 places and a crisp starter density for the Heart Check so debugging/tuning is fast, with Local-LOD scaling to ~100 places & 5–20 notables/town as config dials!"); enterable key buildings and one `School` system with a thin three-slot Technique Table and `Kingdom ↔ Sect` patronage; narrated HTML/DOM dialogue and character sheets ("NOT dry stat-table boxes!") with a frozen-fight parley; the three pillars, `kin` links, a thin Fate Prelude with `[Skip]`, and the five-outcome defeat table.
- **Logged for Phases 4 and 5: player wagons and caravans, hijacking an intact cart, and bandit loot-carts** (`IDEAS_6.md`, section 27). "Bandits returning from a robbery should also roll a **real loot-cart back to camp** so righteous players or rival outlaws can intercept it mid-haul (fulfilling the Core World Symmetry Rule!)". *What it meets:* 9.17's heist loop ("steal carriages / bring your own wagons / carry-only?", question 84) and its symmetry rule (item 9); a band's takings are a number moved at once today. **Fable's pick in Phase 4's plan (its question 14): Phase 5's plan, with the heist loop.**
- **Where the open questions went.** Questions 64, 65, 75 to 82, 85 and 86 of 9.5 are each put to the owner with a Fable's pick in `docs/OVERWORLD_PHASE4.md`, section 10; none is settled until the owner's word. 69, 83 and 84 are Phase 5's plan's.

### 9.21 The go for Phase 4's first half; the Technique Table moved to the combat pass; several paths to ascension and the Wild Lands (the owner with the outside reviewer, 2026-12-27, archive N149)

**Status: the owner's word. Pieces 0 to 3 of `docs/OVERWORLD_PHASE4.md` are being built; the last item here is LOG ONLY.**

- **Every pick of Phase 4's fourteen questions is approved,** so questions 64, 65, 75 to 82, 85 and 86 of 9.5 are settled as the plan's section 10 says, with three changes: **no Technique Table in Phase 4** ("defer the 3-slot Technique Table to the Post-Heart-Check Combat & Technique Pass ... so all techniques are built together when we next touch combat"; schools, masters, ranks, trials and patronage stay); **20 ties a person** ("`kin` + social ties, still strictly `O(N)` with zero `N×N` all-pairs loops!"); **parley on `V`** ("Do **NOT** overload `T`").
- **Built in two halves.** Half A is pieces 0 to 3, then a stop so the owner and the outside reviewer can look at the web-page screens and read `npm run people:report`; half B is pieces 4 to 7 and the self-audit.
- **LOG ONLY ("do NOT build in Phase 4"): "3–5 Viable Paths to Ascension & Overworld "Wild Lands" (Tower Bleed)".** The owner: "Keep multiple real ascension paths (Tower Grinder, Sect Prodigy, Outlaw/Shadow King, Merchant/Lord/Crafter, Explorer/Historian). Explain Final-Boss-tier Overworld Old Monsters via Tower-Seal scars / broken Dao-hearts (hoarding relics in Sect vaults rather than village markets), and use dangerous outer **Wild Lands** (Mystic Mountains, Dark Forests, Demon Rifts, Ancient Ruins — Tower Qi leaking into the overworld) to provide mid-to-high-tier materials, exp, and safer-to-retreat testing grounds from Day 1 while Tower clears still boost public markets!" *What it meets (Fable's note, not a design):* a sect's master at 70 to 90% of the Tower's peak (Phase 4's first numbers) is the "Old Monster" this explains; a cleared land already raises what the markets sell; the continuous world has ground between the roads where a Wild Land could lie. *Holes to ask when it is planned:* what "ascension" asks of a path that never climbs; how strong a Wild Land may be beside the Tower's lands without making the climb needless; whether the Tower's law of three holds there. `IDEAS_6.md`, section 28.

### 9.22 The reset: the 5-Act Sandbox Spine replaces "Phase 5 next"; Reset Pass 1 is a playable Act 1 (the owner, 2026-12-28, archive N153)

**Status: the owner's word. `docs/ACT1_RESET_PLAN.md` is written and waits for their review; nothing is built.**

- **What changed in this blueprint.** After 9.21 the next step was Phase 5 (beliefs, secrets, schemes: 9.14 to 9.17). The owner's first deep playtest of Phases 1 to 4 together: "the overworld currently feels like a dry tech demo / spreadsheet with opaque menus and paper-thin moment-to-moment gameplay". **Phase 5's continent-wide Utility AI is paused and is Act 4's.** Its design in 9.14 to 9.17, 9.20 and 9.21 stands as written, for then.
- **The order of Era 1 is five Acts** (`docs/ROADMAP.md`, "The 5-Act Sandbox Spine"), "building ONE Act to genuinely fun before starting the next". Phase 6's items (9.3) and the queue after the Heart Check are not re-ordered here: the owner placed some in an Act; the rest are asked when their Act is planned.
- **A new standing rule, "ANY Two Villages"** (section 10 is the owner's of N111 and is not rewritten; the rule is carried in `CLAUDE.md`): "we NEVER hardcode a special "Starter Village." Every system built for Act 1 MUST work procedurally for any village and any pair of adjacent road-connected villages on the continent".
- **Two pillars:** the Spiritual Root (its data model in Act 1) and Literal Mail (Act 2). `IDEAS_6.md`, sections 31 and 32.
- **What Reset Pass 1 changes of what Phases 3 and 4 built** (all in its plan, none built): people fight as peers on a rung of the Tower's floors, not with the Tower's fodder numbers; a place has a watch of several and an alarm; a fall leaves you Broken; the Fate Prelude gives way to a grounded start; the seven topics and "why do you want to know?" give way to blocks that keep what they name; a place has a board, a favour of you, caves in reach and a moot for its headship.
- **Clashes with earlier words, found and not settled:** `docs/DECISIONS.md`, "The reset after the first deep playtest".

## 10. The standing engineering and build rules (the owner's, 2026-12-23, archive N111)

**Status: the owner's rules, to be followed strictly in all overworld, economy and social work.** The owner wrote them with the outside reviewer and handed them over with the words "I think they're worth writing down and sticking to". They restate E1 to E12 (9.2) as rules. Their text is below, unchanged. After it: what Fable said about them to the owner the same day. **The plan for Phase 1 that follows them is `docs/OVERWORLD_PHASE1.md`.**

Their heading: "Standing Engineering & Build Rules — Overworld, Economy & Social Sim. Add these standing rules to `CLAUDE.md` and `docs/V3_PLAN.md` for all Overworld, Economy, and Social Simulation work (starting after Step 3 finishes on `alpha`). Follow every rule strictly:"

### A. Six Non-Negotiable Architecture Locks (From Phase 1 Day 1)
1. **Finer World Clock First:** Never run Economy or Social sims on the coarse `year` tick alone. Build a `day / season / year` clock driven by overworld travel time, tower floor clears, resting, and seclusion.
2. **Zero Persistent State on `Floor`:** All persistent overworld state (Map Nodes, Settlements, Town Halls, Buildings, Ruins, Economy inventories/prices, Crops, Named NPCs, Active Events, Combat Marks, Transit Logs, Major Facts) MUST live as plain JSON on `w.run.overworld`. `loadFloor()` only hydrates the current node from `w.run.overworld`.
3. **Node Graph Separate From Tilemaps:** Never build one giant continuous tilemap. Use a lightweight strategic Node & Edge Graph (20–30 geographic nodes); only the node the player stands in renders at 60 FPS, while all off-screen worldgen, economy, parties, vassals, and schemes tick on the graph.
   - **Clarified by the owner, 2026-12-27 (archive N145), as Dual-Scale Chunk Streaming:** "off-screen sim stays 100% on the lightweight 48-node graph; on-screen view streams only a small active ring of deterministic chunks — NEVER allocating one giant full-continent tile array in RAM!" This is the owner's newer word, and it replaces "Never build one giant continuous tilemap" and "only the node the player stands in renders" above: the world is one continuous land to walk, streamed in chunks; everything off the screen still ticks on the graph. The plan is `docs/OVERWORLD_CONTINUOUS.md` (9.19).
4. **Stable Actor IDs & Real Gear Everywhere:** Every Named NPC and moving party keeps the same `npcId`, faction, weapon (`baseId` + element), and inventory off-screen and on-screen so procedural traces and mid-event arrivals stay 100% consistent.
5. **Strict One-Way Layer Dependencies:** `World Graph & Clock` → `Settlements & Economy` → `Events & Traces` → `NPCs, Beliefs, Schemes & Prayers` → `Dialogue, Info Hubs & UI`. Higher layers may read lower layers; never create circular dependencies.
6. **Keep the Automated Bot Path Alive:** The starting settlement must always keep a clean, reachable path to the Tower Gate so `tests/bot.ts` and `scripts/browser-check.mjs` stay green on every commit.

### B. Six Anti-Screwup Engineering Guardrails
1. **Ruthless 80/20 Thin Verticals First:** Prove each system is fun at its smallest scope before expanding:
   - Economy V1: 4 resource buckets (`Food`, `Ore`, `Wood`, `Luxuries`), not 25 commodities.
   - Named NPCs V1: ~6 Named NPCs (5–15 max per world) + lightweight crowd townsfolk.
   - Schemes V1: 3 starter schemes (`Raid`, `CornerMarket`, `ExposeSecret`) built as composable LEGO bricks (`6 base actions × 3 smart wrappers`). **NEVER** build an open-ended general-purpose GOAP solver.
   - Traces V1: Universal **Transit Logs + Combat Marks** first. **NEVER** hardcode per-quest clues or cartoon "business card" confession letters.
2. **Build a Dev-Only "World Sim Inspector" With Phases 1–2:** Include a test-only inspector ("Step 1 Year / 10 Years" plain-English ticker + 1-click view of any settlement's tier/vassals/prices and any Named NPC's Belief Table, Sliders, and active Scheme) so sim bugs are visible in seconds.
3. **Automated 50–100 Year "Health & Fun" Sim Tests:** In Vitest, run 20 random seeds across 50–100 simulated years and FAIL if: worldgen takes `>300 ms` or fails to produce 2 warring kingdoms + ≥6 settlements; prices stay stuck at `1.0x` (dead) or maxed out (collapsed); a non-crafting player gets soft-locked during a mine disruption; zero raids/schemes/prayers/scandals fire in 10 years; >50% of Named NPCs die by Year 3; or save JSON exceeds `500 KB` after 100 years.
4. **Bound 2-Kingdom Worldgen Strictly:** Seed the 2 cities on opposite sides of a contested high-value resource belt, cap pre-sim at `150–250` macro-years (`<300 ms`), protect founding capitals from extinction during pre-sim, and trigger a border incident / God Prayer around Year ~180 if peace stalls.
5. **Prune Saves From Day 1 (Behind Expandable Config):** Auto-expire Transit Logs after ~2–3 days, prune minor trade/gossip Facts after 1–2 years, keep major Chronicle/History Facts permanently—behind clean config constants so retention expands easily once local PC/IndexedDB or online server saves arrive.
6. **Decoupled Social UI (Canvas vs. HTML/DOM):** Keep all text-heavy Overworld/Social screens (World Map, Info Hub boards, Dialogue, Clue Journal) strictly decoupled behind `MenuHost`. Before Phase 4, ask the owner (with plain-English pros/cons) whether to render text-heavy social panels as clean HTML/DOM overlays while keeping combat in Phaser.

### C. Process & Scope Discipline (Hard Stops)
- **Hard Fun Gate Between Phases:** NEVER start Phase N+1 until the owner has playtested Phase N (and seen Sim Inspector output) and given an explicit go.
- **Hold the Era 1 Scope Line:** Finish Step 3 first, then build Era 1 (pre-ascension single-player) one phase at a time. Keep all Era 2–3 multiplayer features (population-scaled market makers, Albion Black Market, real-time offline seclusion, extra slot machines) parked until Era 1 stands alone.
- **One Question at a Time:** Never silently lock in `[AGY proposal]` items or resolve design contradictions without asking the owner one question at a time.
- **In-World Solutions Over HUD Bloat:** Deliver world intel through Smart NPC Info Hubs and break deadlocks through God/Heavenly King Prayers rather than cluttering the HUD.

### B1, changed by the owner (2026-12-26, archive N141)

The owner: "Retire the old Rule B1 wording (`"6 base actions × 3 smart wrappers"`). Standardize Phases 4–5 on one clean 3-layer hierarchy" (section 9.16, fix 1), and a cast of three tiers with "Named Movers (~15–25 per world)" (fix 5). So two lines of B1 above now read:

- **Named NPCs:** about 15 to 25 named movers a world, who run the Action Cards and hold private beliefs; job-bound residents and hireable grunts as a light middle tier; the population as numbers. (It was "~6 Named NPCs (5–15 max per world) + lightweight crowd townsfolk".)
- **Schemes:** one stack of three layers: six world-state mutations at the bottom, the only functions through which people change the world; missions and parties in the middle; Utility-AI Action Cards and venues on top (`{ canDo, score, launch }`). Start small (12 to 15 cards, N139) and prove it fun before it widens. **"NEVER build an open-ended general-purpose GOAP solver" stands.** (It was "3 starter schemes ... built as composable LEGO bricks (`6 base actions × 3 smart wrappers`)"; the three become missions.)

The other lines of B1 (four resource buckets; transit logs and combat marks first, never handmade clues) stand as they are.

### B6 answered, and B1's count, B3's save line and B4's pre-run changed by the owner (2026-12-26, archive N143)

Section 9.17 has the owner's words whole. So four lines of B above now read:

- **B6: answered, Hybrid.** The world is walked in Phaser; text-, data- and social-heavy screens (dialogue, venue scene cards, rumours, rosters of people and towns, heist planning, markets and ledgers, the technique workbench) are HTML/DOM overlays on top of it. Every such screen still sits behind `MenuHost` and holds no rules. (It was "Before Phase 4, ask the owner".)
- **B1, named NPCs:** no fixed cap. About 30 to 60 continent movers who run full schemes anywhere; local notables by place (about 5 to 10 a village, 10 to 20 a big city) who run the full Utility AI in the player's region and one roll a season far away; ties weighed locally, "NEVER `N × N` all-pairs"; a starter density on 48 places for the Heart Check, the rest as dials. (It was "about 15 to 25 named movers a world", N141.) The other lines of "B1, changed" above stand.
- **B3, the save:** the 500 KB line goes with Phase 4's piece 0 ("Kill the 500 KB `localStorage` ceiling permanently"). It stands in the tests until piece 0 is built; what line takes its place is question 78. The tests gain the social soak and `npm run social:report` in Phase 5.
- **B4, the pre-run:** a played world may take far longer to make ("even up to a couple minutes with a progress bar / live history ticker") if its history reaches people; the tests keep a fast mode. The bounds on years and the capitals that cannot die are not spoken of and stand; how deep and how fast is question 81.

### C, refined by the owner (2026-12-26, archive N139)

The owner: "Keep our Autopilot-inside-a-phase rule and our fresh-reviewer End-of-Phase Self-Audit rule, and refine Rule C (Fun Gates) slightly:
- Do NOT hold progress waiting for exhaustive manual owner QA on mechanical/plumbing phases. Your automated tests + browser-check screenshots + fresh-reviewer self-audit + AGY's code/screenshot review handle mechanical verification.
- Save the owner's hands-on playtesting for **Soul Milestones** (live road combat/ambushes/sieges, Named NPCs & Sects, schemes, romance, betrayal, honor).
- Still ALWAYS write `docs/OVERWORLD_PHASE<N>.md` first and pause ONCE for explicit owner approval of the phase plan before turning on Autopilot for that phase's pieces."

So the first line of C above ("NEVER start Phase N+1 until the owner has playtested Phase N ... and given an explicit go") now reads: never start a phase until the owner has approved its written plan; the owner plays the phases that hold a Soul Milestone. The other three lines of C stand as they are. How a phase runs from plan to report: `CLAUDE.md`, "How a phase is run".

### What Fable said about them (2026-12-23; holes, each with a fix; none changes a rule's aim)

Good, and worth keeping whole: every one of them guards against a way this kind of game usually fails (a simulation that passes its tests and feels dead; a save that grows without end; layers that reach into each other; a plan that outruns the playing). Five places where a rule's words meet something already decided or already in the code:

- **A1, the clock.** The rule's clock is "driven by overworld travel time, tower floor clears, resting, and seclusion". The owner's own answer (N104) is a clock that runs: "Time moves at half speed while you are in the tower. Otherwise it just runs on a clock". *How both hold:* the clock runs by itself (half speed in the tower), and travel on the world map, resting and seclusion skip it forward. A cleared floor does not jump it.
- **A3, the number of nodes (added 2026-12-23).** The rule says "20–30 geographic nodes". The owner then asked for a bigger map (N124: "Maybe we can make the world a bit bigger?"; the brief: "~42–48 places"), and it is 48 (8 by 6). The rule's aim holds as it was: a light graph apart from the tile maps, only the node the party stands in drawn. A world of 48 places is made in about 75 ms and saves in under 60 KB after a thousand years.
- **B4, two kingdoms (added 2026-12-23).** The rule: "two cities across a contested resource belt ... capitals cannot die in the pre-run". Still so: the pre-run hands over the two seed kingdoms, at war. After the first day a third and a fourth may rise and kingdoms may fall (the owner, N124: "it's ok for third nations to pop up, and other nations to fall").
- **A2, where the state lives.** The rule says `w.run.overworld`. A `Run` is one life (9.2, E2), and the owner decided a world keeps its history across lives (N104). *How both hold:* the lasting state lives with the world (`World.overworld`, saved by the world's seed); the rule's aim, nothing lasting on a `Floor`, is kept to the letter.
- **A4, real gear.** "weapon (`baseId` + element)": a weapon here is three parts, and their materials carry its elements. *How it is kept:* a named NPC holds a real weapon; a member of the rank and file holds a small recipe (kind, material, tier) that always makes the same weapon, so the marks agree on and off screen and the save stays small (rule B5).
- **B3, the tests.** A test that fails at 300 ms on the clock fails by chance on a slow machine (the tests also run on GitHub). *How it is kept:* count the work done (years, steps), which never varies, and hold that to a hard cap; print the time on every run and fail only past a generous limit. And each check is switched on by the phase that builds what it checks: Phase 1 can test worlds, kingdoms, settlements and save size; prices from Phase 2; raids from Phase 3; named NPCs from Phase 4; schemes, prayers and scandals from Phase 5.
- **B1, no GOAP solver.** This reverses the owner's own "Can we build a custom GOAP?" (N49). Taken as the owner's newer word. The fourteen questions of N49 are not lost: they are what a brick checks before an NPC uses it ("who can know", "who would report or block").
- **C, "Finish Step 3 first".** Done as the owner redrew it (N101): the wiki and the printed list are built, and the bloods stay as they are.
