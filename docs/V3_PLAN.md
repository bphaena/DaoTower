# V3 plan — The overworld and its people

**Status: a proposal for review. Nothing here is built. Do not start until the owner says go.**
Written 2026-12-18 by Claude, for the owner and the outside reviewer (AGY).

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

**Not in V3** (said by the owner): families, marriage, bloodlines, aging and heirs (the social simulation); AI dialog; the bigger dynamic overworld; mystery floors; everything marked #6. Also not in V3 unless the owner moves them: a full inventory system, loot made of parts, going back to cleared floors mid-climb, people inside the tower.

---

## 2. The honest size of it

V3 is several times larger than V2. V2 added content to systems that existed. V3 adds whole systems that do not exist yet: a multi-area overworld, resources, crafting, farming, buildings, an economy that runs by itself, hired people with jobs, companions that fight, wild areas, stories, and a new kind of tower floor.

So I propose building it in **seven stages**. Each stage ends playable, tested, on the beta, and reported to the owner, who says go before the next one starts. Any stage can be released to the main link by itself. If the owner tires of V3 partway, what exists still works.

---

## 3. The stages

### Stage 1 — Floors worth exploring (the floor overhaul)

First because it is the owner's loudest complaint, it touches the part of the game played most, and resources (stage 2) need somewhere to be found.

- **Places, not scatter.** A floor is built from a few **key areas** joined by paths: for example a camp, a shrine, a nest, a ruined hall, a treasure vault, plus the guardian's chamber. Each land has its own set. Enemies live in those areas, not spread evenly. Between them the land is quiet, with a few wanderers.
- **Something to do in each area.** A small menu of activity kinds, data-driven so lands can mix them: clear a camp to open its chest; survive an ambush; break a seal by defeating its keepers; a locked vault whose key is held by a champion; an optional elite.
- **A reason to do them.** Clearing areas is what gives resources, chests and champions. The guardian's chamber stays the way up.
- **The hook for stories.** Each area has an id and a state (untouched, entered, cleared). Stories in stage 7 attach to those.
- **Bosses "a bit harder".** A tuning pass on guardians and rulers, decided with the owner (see Q-list).

Code: `src/data/areas.ts` (area kinds and each land's set), `src/sim/areas.ts` (area state and activities), a rewrite of the layout part of `src/sim/map.ts`. Enemy placement moves out of `world.ts` into `areas.ts`.

### Stage 2 — Resources, an inventory, and crafting

- **Resources.** Each land has its own (the owner: "every floor should have unique resoruces"). They come from areas, chests, and things you can hit ("kicking demon trees should drop demon fruits").
- **A pack.** Resources need somewhere to go, so V3 needs a first inventory: stacks of resources and consumables. This is smaller than the "better inventory system" the owner described, and is a step toward it. See Q3.
- **Crafting.** A workbench in the overworld: recipes turn resources into consumables (healing, qi, short buffs) and into materials. Recipes are data.
- **The furnace is not replaced.** Loot made of parts stays where the owner put it ("eventually").

Code: `src/data/resources.ts`, `src/data/recipes.ts`, `src/sim/inventory.ts`, `src/sim/crafting.ts`, `src/game/menus/packMenu.ts`, `craftMenu.ts`.

### Stage 3 — The overworld (D11, D19, D25)

- **Several areas you walk between:** the city (with a castle you can enter), two or three small villages, and resource plots (field, mine, wood). The current one-screen town becomes the city's market square, with the tower gate beside it.
- **Travel** is on foot between neighbouring areas, through gates at the edges, the same way you enter your house now.
- **It changes between crawls (D19, basic):** each year, a few things differ: a building finished, a plot opened, a stall with new stock, a villager with something new to say.
- **Time stays simple (D25):** one year per land cleared.

Code: `src/data/overworld.ts` (areas, links, what stands where), `src/sim/overworld.ts`. `Location` gains an overworld area id. Save migration `v2to3`.

### Stage 4 — The economy, town growth and buildings (D12, D13, D14)

- **A small economy that runs by itself, once per year.** Villages produce raw resources. The city refines them. Stock and prices follow supply and demand. The castle buys up the surplus (the "final resource sink").
- **Growth (D13).** Each year a few plots open. What gets built is decided half by what the player bought and used (Q12's default) and half by what the market is short of.
- **Owning buildings (D14).** Buy one, use it, redecorate it with the furniture system that exists, or knock it down and build something else on the plot. A building you own gives you its output or its service.
- **Farming (D15).** A plot you own: plant, wait a year (or part of one), harvest. The "Stardew loop" at its simplest.
- This is also where **furniture gets a use** (the owner: it "feels useless"): pieces placed in a building you own give that building small bonuses. See Q-list.

Code: `src/data/buildings.ts`, `src/data/economy.ts`, `src/sim/economy.ts`, `src/sim/buildings.ts`, `src/sim/farming.ts`. The year tick is a pure function of the run's state and seed, so it can run on a server later.

### Stage 5 — People you hire (D26, D27, D28)

- **NPCs are simple:** a look, a name, a level, a role, a wage.
- **Employees** work a plot or a building you own: they mine, gather, or refine. Their output arrives with the yearly tick.
- **Companions** climb with you. They use the ally code that Bone Call already has, with gear slots and a level. They can never be stronger than you (a hard cap tied to your level), and they grow when you give them gear and training.
- **If a companion falls** in the tower: see Q-list.

Code: `src/data/npcs.ts`, `src/sim/npcs.ts`, `src/sim/companions.ts`.

### Stage 6 — Wild segments (D17, D18)

- **The starting wild segment** is in the overworld from year 1: a small, sealed area with weak enemies and basic resources, for farming.
- **Each land you clear** adds a wild segment modelled on it: a small floor built with stage 1's areas, at that land's level, with its resources.
- **They refresh every overworld year.**
- **You can bring companions** to train them, and **send employees** to gather there (results with the yearly tick).

Code: `src/sim/wild.ts`, reusing the floor builder.

### Stage 7 — Stories and the tribulation (D23, D20)

- **A handful of handmade stories:** proposed three to five, each a short chain of steps (talk to someone, bring something, clear an area, make a choice) with a reward: exclusive gear, a companion, a building, or a position. The owner's example of helping the king is the model.
- **Written as data**, with all dialog written ahead of time (no AI dialog; that is #6 and needs a server).
- **The tribulation (D20):** after the fifth ruler, a final trial opens the way to ascension. What it is, and whether it replaces or adds to what opens ascension now, is **C14** and must be asked, not assumed.
- **The life record** gains room for Influence deeds beside Combat Power deeds (the owner's two pillars), so stories and buildings can count toward the true form later. V3 only records them; what they are worth is a later decision.

Code: `src/data/stories.ts`, `src/sim/stories.ts`, `src/sim/tribulation.ts`.

---

## 4. Rules for all V3 code

Carried from the code review and the brief:

- Four layers stay apart: numbers and content in `src/data/`, rules in `src/sim/`, pictures and sounds in `src/assets/`, drawing and input in `src/game/`.
- **Every new system is its own file.** Nothing new goes into `sim.ts`, `world.ts` or `GameScene.ts` beyond a call to the new file.
- No new `w.players[0]` shortcuts. Who owns what is explicit: buildings, hired people and the pack belong to the **world's run** or to a **player**, and the code says which.
- All new state is plain JSON on `Run` (or `Player`), with a `v2to3` migration so every V2 save still loads.
- The yearly tick and every random choice use the world's seed. No clocks, no `Math.random` in the rules.
- New lands, areas, resources, recipes, buildings, NPC roles and stories are **data**. Adding one must not need new rules code.
- Each stage adds rules tests, extends the automated player enough to prove nothing can leave you stuck, and extends the browser check.
- `docs/CHECKLIST.md`, `DECISIONS.md`, `ROADMAP.md` and `HOW_IT_WORKS.md` are updated at the end of every stage.

## 5. What could go wrong

- **Size.** The stages are the answer. Each is useful alone.
- **The economy feeling like a spreadsheet.** The brief says the player should only see it "if the player even cares to look deep enough". So it stays small, runs once a year, and shows itself through prices, stock and what gets built.
- **Companions trivializing fights,** as the arts nearly did. The hard cap and a small party size are the guard. Expect a tuning round.
- **Bigger worlds, longer runs.** A climb is already long. The overworld adds time between lands. Worth watching from stage 3 on.
- **Balance has never been tuned by a person end to end.** V3 adds more to balance. A tuning pass after stage 5 is planned.
- **Art volume.** Every new place, building, resource and person needs a picture, all drawn in code. They will be simple.

---

## 6. Questions for the owner

Asked **one at a time**, each when its stage is reached. Listed here so the reviewer can see what is undecided. Defaults are what Claude would do if told "use your judgment"; none is decided.

**Before stage 1**

1. **Stage order.** Is the floor overhaul first, as proposed, or the overworld first?
2. **"A bit harder" bosses:** more health again, more damage, new attack patterns, or more guards? Default: one new attack per guardian kind, no more health.

**Stage 2**

3. **How much inventory?** Default: a simple pack for resources and consumables only; weapons and armour keep their four slots and storage. The full inventory the owner described waits.
4. **Where does crafting happen?** Default: one workbench in the city, more recipes as the city grows.

**Stage 3**

5. **C1 / D8:** is the overworld one place you return to between lands, as now? (Older notes say a safe floor every ten floors.) Default: as now.
6. **Does the house move** into the city, or stay where it is? Default: it becomes the first building you own.

**Stage 4**

7. **Q12:** "player demand" means what you buy and use most, not a menu where you ask for buildings. Confirm?
8. **What does the castle give back** for what it takes in? The brief only says it is the final sink.
9. **Should furniture do something?** Default: yes, small bonuses to a building you own.

**Stage 5**

10. **What happens to a companion who falls** in the tower? Does the difficulty box apply to them?
11. **How many companions at once?** Default: one, a second later.
12. **Paid how?** Default: a wage in gems each year.

**Stage 6**

13. **The starting wild segment:** what is in it? The brief says only "for farming".

**Stage 7**

14. **C14:** what opens ascension: the tribulation alone, or the tribulation plus something else?
15. **What is the tribulation?** A fight, a trial, a choice?
16. **Which stories?** The owner's example is helping the king. Three to five are needed.

**Any time**

17. **The difficulty settings** "make less sense with no way out". A way to leave a land partway, or a different meaning for the settings? (Asked on 2026-12-18, not yet answered.)
18. **C13** (do later lives count by order or by quality?) is still open. V3 does not depend on it.
19. **Where does the first piece of the social simulation go?** The owner: "whenever we add families and generations". Not V3 unless the owner says so.

---

## 7. What "done" means for V3

- Every row in the first table of section 1 is playable.
- A V2 save loads and carries on.
- The automated player can still finish a world, and one that plays carelessly still cannot get stuck.
- Tests, the build and the browser check pass, and the beta has been checked live.
- The owner has played it and said so.
