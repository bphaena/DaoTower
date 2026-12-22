# V3 plan — The overworld and its people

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
