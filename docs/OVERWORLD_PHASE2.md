# The overworld, Phase 2: the full plan

**CLOSED 2026-12-26 (the owner, archive N139): "Consider Phase 2 CLOSED and approved as built on `alpha` (26655c8). Accept all remaining Phase 2 `Fable's picks` (no need to ask them one by one)". Every "Owed to the owner" list below is kept for the record and is no longer asked. Phase 3's plan is `docs/OVERWORLD_PHASE3.md`.**

Written 2026-12-24 by Fable at the owner's word (archive N129: "Write `docs/OVERWORLD_PHASE2.md` (Same Clear Structure as `docs/OVERWORLD_PHASE1.md`)"). **APPROVED BY THE OWNER ON 2026-12-24 (archive N130), with seven answers and two fixes to its numbers, all written in below and marked "N130". THE GO IS FOR PIECE 1 ONLY: the work stops after it, and the owner reads three printed worlds with their markets and the long runs' numbers before any market screen is drawn. Pieces 2 to 6 have no go yet.** **PIECE 1 IS BUILT (2026-12-24, on the alpha, not yet read by the owner): what was built, and where it differs from the first numbers below, is under "Piece 1" in section 6. THE WORK STANDS AT THE STOP AFTER PIECE 1.** It follows the design and the phases the owner made with the outside reviewer (`docs/V3_PLAN.md`, section 9: R3, R5, E6, E7, E8, and the Phase 2 row of 9.3), the owner's standing rules (`docs/V3_PLAN.md`, section 10) and the three decisions the owner locked on 2026-12-24 (section 3 below). Where this plan chooses something those do not say, it is marked **Fable's pick** and can be changed by a word from the owner. Every number in it is a first guess.

**Why Phase 2, in the owner's words at the fun gate of Phase 1 (archive N129):** "the world is fine, big but shallow, like a worse version of the tower, but the stuff I want too add is in the plan already, so what's next?" Phase 1 made a world to walk through. Phase 2 has to give it things to do that the tower does not have: buy cheap and sell dear, grow and cook, own a workshop, raise a settlement of your own.

## 1. What Phase 2 is, in one paragraph

Today every settlement keeps stores of four goods (Food, Ore, Wood, Luxuries) and nothing has a price: a shop sells gear at fixed prices, nothing can be sold, and what you gather in the wilds has three placeholder uses. After Phase 2 every settlement has prices that follow what it really has and wants; goods move between settlements along the roads; a place that runs short pays double for imports and never shuts; you can buy and sell at a market, and your buying moves the price; what you clear in the Tower decides what the world's markets sell; you can farm a plot, bake bread, make a sandwich, smelt ironstone into ingots for the forge, own a farm or a mine or a market stall, rebuild what a war broke, and found a settlement of your own on wild ground. **Phase 2 has no caravans to rob, no named people, no conversations and no reputation: those are Phases 3 to 5.** Trade is numbers on the roads until Phase 3 turns them into parties.

## 2. What you will be able to do when it is done

1. Walk up to a market and read its board: the price of each of the four goods there today, and why ("Ore is dear: the mine's stores were carried off in spring, and the kingdom is at war").
2. Buy and sell goods there. Buy a town's whole shelf of ore and watch its blacksmith's prices rise; come back next season and find them eased, because ore came in by road.
3. Carry goods from where they are cheap to where they are dear, for a profit that shrinks as you repeat it.
4. Never be stuck on a pure fighting life: the healer, the blacksmith, the inn and a basic weapon are always for sale somewhere near, at worst at about twice their price.
5. Clear a land of the Tower and, over the next seasons, find better gear and that land's materials in the markets, first in the capitals, then in the towns. A new life in the same world starts with those markets.
6. Sell what the Tower gave you (weapons, robes, boots, materials) for gems.
7. Plant wheat in your yard, harvest it some days later, bake bread at a stove, add meat from a boar you hunted and eat a sandwich.
8. Smelt ironstone into ingots and forge a part from them: purer where the ground is richer, purest at a spirit vein.
9. Put furniture in your house that does something: a stove, a larder, a weapon rack, an incense burner, a planter.
10. Buy a farm, a mine, a sawmill, a workshop or a market stall in a settlement and collect its share each season; rebuild a building, or a fallen Town Hall.
11. Found a settlement on wild ground, under a kingdom or on your own, name it, decide what it builds, and see it in the chronicle.
12. On the test screen (the World Sim Inspector): every place's prices with their reasons, what it is short of, what moved along each road last season, and a map coloured by the price of a good.
13. From a command line: print any world's markets beside its history.

## 3. What is already settled (not to be asked again)

| Settled | By whom, where |
|---|---|
| **Four buckets, and concrete chains tied to them.** "Keep town-to-town macro stockpiles, trade, and dynamic prices on the **4 core buckets** (`Food / Ore / Wood / Luxuries`) so the macro economy stays fast and rock-solid, while **player farming, cooking, and town shops** support concrete chains (`wheat → bread → meat → sandwich` + equipment/building crafting inputs) tied cleanly into those 4 buckets." | the owner, N129, decision 1 (answers questions 20 and 26 of the V3 plan's 9.5; the wish itself is N117) |
| **The player's climb feeds the markets.** "Floor 1 gear is the ceiling of common overworld market loot initially; as **the player** clears deeper Lands in the Tower, higher-tier loot and ingredients gradually enter that world's markets (persisting on `World.overworld` across lives). Leave off-screen NPC Tower climbers for Phase 4." | the owner, N129, decision 2 (answers question 30; the idea is N120) |
| **Founding a settlement is Phase 2; founding a bandit camp is Phase 3.** "Build **Player Founding a Tier-1 Settlement** (as a kingdom's vassal OR starting your own independent faction) in Phase 2, and save **Founding your own Bandit Camp** for **Phase 3** (when live carriages and patrols actually exist on the roads to rob)." | the owner, N129, decision 3 (settles the "Phase 2 or 3" of question 39) |
| Four kinds of goods first, never dozens of commodities | the owner's rule B1, N111 |
| NPC market makers are the soft floor in a single-player world: a shortage means imports at about twice the price and a thinner shelf, never a closed door | R5 (N102); the owner's brief, N129 |
| The world's sinks run Village, Town, City, Capital | R5; the owner's brief, N129 |
| The forge keeps pace with loot; purity caps the tier of a forged part; the Blacksmithing level is kept across lives; the forging-strain dial is parked | the owner, N96, N97, N98, N108 |
| "As long as there's a way to go from wheat to bread and then add meat to the bread to make a sandwhich, and everything needed for crafting equipment and buildings, we've got enough infrastructure for now." | the owner, N117 |
| A world keeps its history across lives; nothing lasting on a `Floor`; a graph of places, only the one you stand in drawn | the owner, N104; rules A2, A3 |
| A test-only World Sim Inspector, built with Phases 1 and 2 | the owner's rule B2 |
| Health tests over 20 worlds; the save pruned behind named constants; every text-heavy screen behind `MenuHost` | the owner's rules B3, B5, B6 |
| Tell the player about the world in the world, not with more HUD | the owner's rule C |
| The Tower Gate, your House and Storage are permanent and protected | the owner, N114 |
| What the player buys is part of what the economy sees (the old "player demand is 50% of what gets built" lives on as plain demand) | the owner, N104 (question 7 of 9.5) |
| The alpha is not moved to the beta for now | the owner, N129 |
| **Stop after piece 1**: three printed worlds with their market pages and the 1,000-year and 10,000-year numbers are read before pieces 2 to 6 | the owner, N130, answer 1 |
| **Gear can be sold** (piece 3), at about a third of its shop price, inside the purse; and the purse is made big enough for high tiers (below) | the owner, N130, answer 2 and fix 2 |
| **A claim on your own settlement waits a season for your answer, and your steward answers if you do not**; "make sure the World Map and arrival headline flag an active claim loudly in red so I never miss the 1-season window" | the owner, N130, answer 3 |
| **What you own in a world carries over to your next life there**: "owned buildings and my founded settlement belong to my house/lineage and carry over across lives (just like my House, Storage, and unlocked market tiers)" | the owner, N130, answer 4 |
| **Your home's prices are capped at one and a half times**, "so a fresh Level 1 isn't punished on Day 1, while Towns/Cities still reward traveling for better prices and stock" | the owner, N130, answer 5 |
| **Naming your settlement: three suggested names and the option to type your own** "(like the seed input on the title screen)". The chronicle calls you "a wandering cultivator" until you found a settlement, then "Founder of [Settlement]" "(or "Lord of [Settlement]")" | the owner, N130, answer 6 |
| **A bed can be slept in again only after half a day awake** | the owner, N130, answer 7 |
| **Upkeep is a share of what a building brings, never wood from a building that makes none; payback about 1 to 2 years in villages and in towns alike** | the owner, N130, fix 1 |
| **A market's purse grows with the climb, and gear can be traded straight for goods** | the owner, N130, fix 2 |

## 4. What stands today, to build on (checked against the code, 2026-12-24)

- **Stores, with no prices.** Each `Settlement` has `stores` of the four goods (`src/sim/overworld.ts`). A season (`tickSeason` in `src/sim/settlements.ts`) makes goods from the ground and the people (`make`, `RULES.make`, `madeOf`), feeds the hungry from neighbours at a fixed barter of 3 food for 1 of anything else (`feed`, `RULES.barter`), eats, sends a tenth of the spare to the liege (`tribute`), builds (`nextBuilding`, `build`) and grows. `RULES.use` says what a head uses up of ore, wood and luxuries, and its own note says: "Going without costs nothing yet: prices and wants are Phase 2".
- **Shops with fixed prices.** Your home's shop is `Run.shop`; a town's or a city's is `Run.stock`, by place, filled once a season (`src/sim/shops.ts`, `rollStock` in `src/sim/core.ts`). A price is the item's worth times 1.6 (`TOWN.shopPriceMult`). What a shop can hold already follows the climb, but the climb of the **life** (`Run.segmentsCleared`, `climbLevel`), not of the world.
- **Nothing can be sold.** There is no action for it. Gems come from drops and broken camps and leave through shops, the healer, the blacksmith, the slot machine and carriages.
- **The blacksmith** is level 30 in every place of the overworld (`SMITHING.townLevel`, `keeperLevel`); a material has a purity that caps the tier of a part forged of it (`purityAt`, `SMITHING.purityBand`); what the overworld's ground gives is `SMITHING.purityLeast`, 4%.
- **What the wilds give** (`WILD_RESOURCE` in `src/data/resources.ts`): Wild Millet (Food), Ironstone (Ore), Seasoned Pinewood (Wood), River Jade (Luxuries), with three placeholder recipes. **None is a material for the forge.**
- **Furniture** (`src/data/house.ts`): ten pieces with prices. Only the bed does anything.
- **The Town Hall is a picture.** Nothing opens at it. A building in a settlement's slot is a picture too (`placePlan` in `src/sim/nodes.ts`).
- **A tier lost cuts the list of buildings short** (`decline`): nothing is left standing as a ruin in a slot. A place abandoned altogether leaves ruins on its ground (`MapNode.ruins`).
- **How settlements are founded and claimed today:** only a kingdom founds an outpost (`found`, `RULES.found`: 50 settlers, 120 food, 20 wood); `canSettle` says where (no camp, no ruins still quiet, no landmark that forbids it, never the Tower); a kingdom whose place within an army's march has two and a half times a free place's people takes it with no battle (`claims` in `src/sim/realms.ts`); a free place may swear itself to a bigger neighbour; a free town with followers may crown itself.
- **The inspector** (`src/sim/atlas.ts`, `src/sim/inspect.ts`, `src/game/menus/inspectorMenu.ts`): a card for any place, a ticker, steps of a season, a year, ten years. `npm run world:report` prints a world.
- **The tests of a world's health:** `HEALTH` and `LONGEVITY` in `src/data/overworld.ts`; `tests/worldgen.test.ts` (20 worlds, 50 and 100 years), `tests/longevity.test.ts` (6 worlds, 1,000 years), `npm run world:soak` (2 worlds, 10,000 years).
- **A bed can be slept in again at once** (`sleep` in `src/sim/rest.ts`): each sleep moves the clock to the next morning. Harmless today; see hole 4.

## 5. The first numbers (all Fable's picks; `src/data/economy.ts`)

| What | First number | Why this one |
|---|---|---|
| The price of one unit of a good where a place has exactly what it wants | Food 2 gems, Wood 3, Ore 5, Luxuries 12 | so a loaf is about 6 gems and a sandwich about 16, beside a full heal at 50, a Grey weapon in a shop at 80 and a Blue one at about 190 |
| What a place wants of a good | **as tuned (N133): a year of what its people eat** (storehouses hold three seasons and more, so with three wanted food was never dear; now a place down to its reserve pays one and a half times). As first built: three seasons of what its people eat, six seasons of the ore, wood and luxuries they use, plus what its next building, its next tier, a fallen Town Hall or its settlers ask (the plan said two seasons) | set so that the middle place of a world pays about the usual price: with two seasons nearly every price sat at two thirds of it |
| How a price follows the store | **as tuned (N133): the power is 0.65, and a place keeps up to 3 times its want** (it was 2.1, and no price could fall under 0.64 times the usual). The plan: price = base x (wanted / held) to the power 0.6, never under half and never over two and a half times the base | a place with half of what it wants pays about one and a half times; the bounds are the test's bounds |
| Trade along a road each season | **as tuned (N133): goods move only while one is 25% dearer at one end (it was 12%), and a place never sells a good down to where its own price would pass 1.3 times the usual.** As built: 90 gems' worth of goods each way for each tier of the two places together (the plan said 15 units of each good); the good that is dearest at one end, against the others, goes there and the one dearest the other way comes back, value for value; a market at either end doubles it; settlements a road apart, or two with a wild place between | counted in worth so that a road carries as much ore as luxuries by value; a village and a town move 450 gems' worth a season each way at most |
| Roads that carry nothing | between places of kingdoms at war with each other; a way through a wild place with a bandit camp on it carries half (**as built:** the camp does not grow on the rest: it robs its neighbours each season as it always did) | wars and bandits reach the prices through the roads, with no number of their own |
| What a tier uses up each season, a head | **as tuned (N133):** a settlement 0.025, 0.105, 0.025; a village 0.05, 0.165, 0.05; a town 0.10, 0.265, 0.09; a city 0.14, 0.34, 0.12; **a capital's court on top: 0.035 luxuries for every head of the whole kingdom, and in a war 0.025 ore and 0.2 food a head for its host**; and people bend less when short (a place with half of what it wants uses two thirds as much). As first built (ore, wood, luxuries): a settlement 0.02, 0.10, 0.02; a village 0.04, 0.15, 0.04; a town 0.08, 0.24, 0.08; a city 0.13, 0.32, 0.13; a capital's court on top: 40 food, 10 ore, 15 luxuries, and 0.008 ore a head of the whole kingdom while it is at war. **And people make do:** a place uses between a fifth and one and a half times that, by what it holds | "Village → Town → City → Capital sinks". The plan's first numbers (a town 0.01 ore more) left every world in a glut of everything, every price at its floor; these were found one step at a time, watching twenty worlds. Without "making do" a place that made less than it used ran dry and stayed at the ceiling for good |
| Going without | a town or city without its luxuries is a little less loyal (0.05); a kingdom at war without its ore strikes a tenth weaker. **As built:** "without" is holding under half of what it wants for its own use, which is when the good is dear there | mild on purpose: every new want can stall a world (hole 2) |
| The market's shelf, for the party | each season a fifth of what a place holds above one season of its own need is on the shelf | a town's shelf of ore is some tens of units, a hundred or so at most: it can be bought out |
| The price at the counter | the place's price, times 1.1 to buy and 0.9 to sell (1.05 and 0.95 where a `market` stands), worked out unit by unit as the shelf empties or fills | buying and selling back at one counter always loses gems |
| An empty shelf | imports: any amount, at twice the base price | the soft floor: never a closed door |
| A full shelf | the place buys at half the base price, down to nothing once its purse for the season is spent | the cap on gems made by selling |
| A market's purse for the season | half a gem a head, **times one more for each land of the Tower the place has heard was cleared** (N130, fix 2). At a world's start: a village of 200 has 100 gems, a town of 700 has 350, a city of 2,000 has 1,000. With all five lands cleared: 600, 2,100 and 6,000 | "richer Tower trade brings richer markets" (the owner). A Radiant weapon sells for about 2,133 gems: a city buys it once three lands are cleared, and before that it is bartered (the next row). To be set against what a floor of the Tower gives when the numbers are passed (hole 1) |
| Gear for goods | gear and loose parts can be traded straight for goods and materials off the place's shelf, at the counter's prices, **outside the purse** (N130, fix 2) | "great for funding a Town Hall!" (the owner). The shelf is its bound: a place cannot hand over more than it has to spare |
| Services follow the buckets | the blacksmith's fees and repairs, and weapons on a shelf: the price of ore; robes, boots and a qi refill: luxuries; the healer and an inn's bed: food. Each between half and twice today's price | so a shortage is felt where a fighter shops, and the worst case is bounded |
| An inn's bed | 10 gems at an even price of food | it was free "until Phase 2 has prices" |
| Your home's prices (**N130, answer 5**) | never more than one and a half times the even price, for goods and for services | "so a fresh Level 1 isn't punished on Day 1" |
| The bed (**N130, answer 7**) | you can lie down again only after half a day awake | crops and purses pay by the day |
| Selling gear (**yes**: N130, answer 2) | a third of the shop's price for it, out of the same purse | selling competes with feeding the slot machine, and never beats buying |
| Markets and the climb | at a world's start a shop sells up to what the Tower's first floor drops (Orange) and the town's smith is level 24 (he forges Orange); each land the player clears raises both a step (12 levels), in the capitals at once, in cities a season later, in towns two, in your home three | "gradually enter that world's markets" |
| Purity of what the ground gives | 4% on poor ground, up to 16% on the richest ore ground, 25% (the Tower's first floor) at a spirit vein | the overworld never out-forges the Tower's first floor |
| Wheat | ripe 12 days after planting (18 minutes of walking, 36 of climbing); planted in spring or summer; 3 to 5 from a plot, times the ground's richness in food and the year's weather | a climb of a floor or two, then a harvest |
| A yard | 6 plots by your house; a farm you own has 12 | small enough that a harvest is a meal and some coin, not an income |
| Bread, a sandwich | 2 wheat (or wild millet) and 1 firewood; 1 bread and 1 meat | the owner's chain, exactly |
| An owner's share | a fifth of what the building adds each season, kept for two seasons at most until you collect it | |
| Upkeep (**N130, fix 1**) | a tenth of that share, kept back in the building's own good. No wood, no gems | the first number (5 wood a season) ate the whole share of a village's mine: the owner's catch |
| A building's price (**N130, fix 1**) | six seasons of what it would bring its owner there, at the day's prices | so it pays for itself in about a year and two thirds wherever it stands, and a building that brings little costs little: a mine on a village's middling ground brings about 7 gems a season and costs about 45; the same mine in a town on a ridge brings about 70 and costs about 440. **A test checks the payback is between 1 and 2 years in every village and town of the 20 worlds** |
| Founding | a Town Hall: 60 wood, 20 ore, 120 food. Under a kingdom: a charter for 300 gems from a town or city within 3 roads, which sends 50 settlers. On your own: 200 food, and up to 15 people a season come from places within 2 roads that are hungry, struck or disloyal | the kingdoms' own outposts cost 120 food and 20 wood (`RULES.found`) |

## 6. The pieces, in the order they would be built

Each piece ends committed and pushed to the alpha with the tests, the build, and the parts of the browser check for the screens it changed (the owner's rule, N123). Times are my working time and are estimates. After every change to a rule of the world: `npm run world:report` (and read one), `npm run world:soak`, and, when shops or the forge change, `npm run list:strongest`.

### Piece 1. A world with prices (about 6 hours; read, not played)

**BUILT 2026-12-24, on the alpha; the three sample worlds printed again with a page of markets each (`docs/worlds/world-<seed>-markets.md`). How it works: `docs/HOW_IT_WORKS.md`, "Prices and trade"; Fable's calls: `docs/DECISIONS.md`, "Phase 2, piece 1"; what was checked: `docs/REVIEW_LOG.md`.** Everything in the list below is built, with these differences, each found while watching worlds:

- **Trade is goods for goods by comparative price**, counted in worth, not "15 units of each good" (section 5).
- **Three and six seasons of cover, not two**, and **people make do** (section 5): together they give prices that spread around the usual one instead of sitting at the floor or the ceiling.
- **The far food imports begin when the chronicle calls it a famine** (three hungry seasons), not at the first hunger: bought at once, they ended every famine in every world, and the plan says "still possible".
- **A place takes payment it cannot store** when nothing else is worth the road (settlements hold no gems: hole 5), and the rest is lost at the season's end.
- **No shelf and no purse yet** in the inspector: they are the counter's, piece 2.
- **The save version stays 15**: an old world is made again by the new worldgen (version 6), as with every earlier change.
- **Two changes to the world's rules outside the economy** (a home never at the Tower's foot; an army with nobody in reach marches past free settlements, and no world is handed over in a war without a battle): each mended a health line that one world of the twenty failed once the economy had moved the dice.
- **Making a world takes about 170 ms** (105 before; hole 14 guessed "about 30 ms" from an old note).
- **A hole found by the long runs, not mended:** an out-of-the-way place can stay short of one good for centuries (section 8, hole 15).

**TUNED 2026-12-24 from the owner's read of the three printed markets (archive N133; `docs/DECISIONS.md`, "the tuning pass"; the rows of section 5 marked "as tuned"):** capitals are hungry buyers (a court as grand as its kingdom; a wartime levy of ore and food); prices spread wider (a steeper curve, more room to keep so a glut reaches the floor, thrift that bends less, dearer carrying, a year of food wanted so that food is dear where a war, a drought or a blight bites); a place never sells what is dear there; net exports are a named reason for a price, a small saving goal is not, and "Luxuries run short". `WORLDGEN.version` 7. The three markets are printed again. **THE WORK STANDS AT THE STOP AFTER PIECE 1, for the owner's read of the new pages.**

*The plan as it was written:*

*The same step Phase 1's piece 2 was: the rules, with nothing of them on the game's screens but the inspector. Changing a rule here costs minutes; after the market screens are drawn it costs hours.*

- **`src/data/economy.ts`** (every number of section 5) and **`src/sim/economy.ts`**, in the layer of settlements and economy (rule A5): it reads the graph and the clock, and nothing below it reads it.
- **Prices.** `priceOf(o, s, good)`: a pure function of what the place holds and what it wants. Nothing is saved for it. **`priceParts(o, s, good)`** gives the named terms behind it (its ground is poor in it; its stores were carried off in a raid on a given day; the roads to its suppliers are shut by a war; a blight is on its fields; its people are many for its stores; the party bought its shelf), as tension has its parts today. **A reason is only ever a term the rule weighed: none is made up afterwards** (the owner's lesson of N117 and N118).
- **Trade along the roads**, a new step of the season after `make`: it takes the place of the fixed barter of 3 for 1. Goods go from the cheaper place to the dearer, paid in goods at the two prices. **Trade moves goods and never makes any**: the test counts them before and after. What moved along each road last season is kept (`Overworld.flows`, last season only): the inspector shows it, and it is what Phase 3 turns into caravans that can be robbed (rule A4: the same thing on and off screen).
- **Wars, blights and raids need no numbers of their own:** a war shuts roads, a raid empties stores, a blight cuts the harvest, a camp halves a road. All of them already happen; the prices follow.
- **Sinks by tier**, and the first cost of going without.
- **Market makers on the map:** a place short of food that no neighbour can sell to buys from the nearest place with food to spare within 4 roads, at twice the price. It still takes real food from a real place: a famine is rarer, and dearer, and still possible when nobody has any.
- **The pre-run runs the same rules** (R4), so `WORLDGEN.version` becomes 6 and every world on the alpha is made again (a life wakes at its new home, as with every earlier change). The three sample worlds are printed again.
- **World Sim Inspector v2:** a place's card gains its four prices with their reasons, its shelf and purse, and what it is short of; the ticker gains lines for a shortage that begins or ends; a new view colours the map by the price of a chosen good and draws last season's trade on the roads. `npm run world:report` gains a page "The markets" for each world.
- **Tests** (`tests/economy.test.ts`; lines as named constants, `ECONOMY_HEALTH`): over 20 worlds and 50 years, every price is a number, never negative, always inside its bounds; no store is negative or not a number; trade conserves goods; no place sits at the price ceiling for more than a few years in a row in most worlds (shortages end); every line of Phase 1's `HEALTH` still holds (wars, falls, founding, the save under 500 KB). `tests/longevity.test.ts` gains the same lines over 1,000 years, and `npm run world:soak` prints the range of every price over 10,000.
- **Save:** version 16 only if `Overworld.flows` needs a step (an old world simply has none).
- **Nothing a player presses changes in this piece.** I recommend the same stop as in Phase 1: **three printed worlds with their markets, read by the owner, before the market screens are drawn** (question 1).

### Piece 2. The market: buying, selling, shortages you can cause (about 5 hours)

**BUILT 2026-12-24, on the alpha, not yet played (the owner's go, archive N134). How it works: `docs/HOW_IT_WORKS.md`, "Prices and markets"; Fable's calls: `docs/DECISIONS.md`, "Phase 2, piece 2"; what was checked: `docs/REVIEW_LOG.md`.** Everything in the list below is built, with these differences:

- **Changed at the fun gate (the owner, 2026-12-25, archive N138): every settlement has a board.** A plain village's is a trade board (the four goods only); wares and gear need a market (`hasMarket`: the home, a town, a city, a village with a `market`). `docs/DECISIONS.md`, "A board in every settlement".
- **The board stands on the square, not "at the shop"**: your home has a shop but a village with a market has none, and one place for it everywhere is easier to find. It is a thing of its own (the prop `board`, the menu `market`).
- **The rules are in a file of their own, `src/sim/market.ts`**, and their tests in `tests/market.test.ts` (the plan said `economy.ts` and `tests/economy.test.ts`): every new system gets its own file.
- **The counter's price starts at the place's own price** and moves five times as fast as the storehouse's would (section 5's "the shelf is a fifth"): so the board and the world agree on what is dear, and a pack of goods still moves the price you are offered.
- **What is kept is `Settlement.counter`** (the season, the units that crossed by good, the gems paid out), not `Settlement.shelf` and `Settlement.purse`: the shelf and the purse are worked out from it, and the price's reasons read it ("a wandering cultivator bought 54 here").
- **No new save version: it stays 15.** `counter` and `demand` are fields a settlement may or may not have; an old save loads as it is.
- **The goods are the four wild things only** (Wild Millet, Ironstone, Seasoned Pinewood, River Jade), one unit each. Wheat, loaves and ingots, and a made thing selling for more than its parts, come with piece 4, where they are made.
- **The purse is net of what you spend there**: gems you pay a market, it can pay back that season.
- **A shortage on the board is the world's own told shortage** (1.8 times the usual, until it eases), so the headline and the shortage notes of piece 1 never disagree.
- **A thinner shelf of gear is by chance** (each weapon past the first is there half the time where ore is dear), in towns and cities only: the home's shop is the fighter's floor and is not thinned.
- **The bed's rule of half a day awake is not built**: it belongs with piece 4's beds and crops (answer 6). A bed at an inn costs gems now.

*The plan as it was written:*

- **A market's board and counter**: at the shop of every town and city, at a village with a `market`, and at your home. A new screen (`src/game/menus/marketMenu.ts`, behind `MenuHost`): the four goods, today's price to buy and to sell, how much is on the shelf, how much the place still buys this season, and the reasons from `priceParts`. This is the info hub of Phase 2 (rule C): prices are read at the board in the place, not on the HUD.
- **The goods are things in your pack**, each tied to one bucket and worth so many units of it (`GOODS_OF` in `src/data/economy.ts`): wild millet and wheat are Food; ironstone is Ore; pinewood is Wood; river jade is Luxuries. Buying takes units out of the place's stores; selling puts them in. So what you do is in the world's numbers the next season. A thing made of others (a loaf, an ingot) carries the units of what went into it and sells for more than they did: so cooking and smelting can make gems, and never make goods out of nothing.
- **Selling exists for the first time**, for goods (gear comes with piece 3): the actions `buyGood` and `sellGood` in `src/sim/interact.ts`, the rules in `src/sim/economy.ts`.
- **What stops free money:** the spread; a price worked out unit by unit, so every unit you buy costs more and every unit you sell pays less; the shelf; the purse of the season; the room in your pack. A test player buys and sells at one counter and always ends poorer; another runs the best loop between two towns, and its profit a trip must shrink and its profit a season must stay under the purses.
- **Shortages you can see** (R5: "Visible in the world, not Excel"): a short place has a thinner shelf of gear and dearer services; the blacksmith's fees, the healer, the inn's bed and the qi refill follow their bucket, each between half and twice today's price. The words over the place as you arrive already tell its news (`src/sim/headline.ts`): a shortage becomes one of the things it can tell.
- **The soft floor, tested** (the owner's "non-crafter never soft-locked"): in every world of the 20, at every season sampled, a healer, a repair, a qi refill and at least one weapon of the market's tier can be bought at the home and at the nearest town, at no more than twice their even price; and what a floor of the Tower drops in gems pays for a full heal and a full repair at that worst price (read from the same figures as `docs/STRONGEST_BY_FLOOR.md`).
- **What you buy shapes what gets built:** a place remembers, fading over a year, what the party bought there (`Settlement.demand`), and `nextBuilding` weighs it beside what the place is short of.
- **State, kept with the world** (rule A2): for a place the party has traded at this season, what is left on its shelf and of its purse (`Settlement.shelf`, `Settlement.purse`; gone when the season turns), and `Settlement.demand`. **Save version 16 or 17.**
- Tests in `tests/economy.test.ts`; the browser check gains a part `market` (a board read, a shelf bought out, the blacksmith's price before and after); the testers' guide; `docs/HOW_IT_WORKS.md`, "Prices and markets".

### Piece 3. The Tower feeds the markets; purity from the ground (about 4 hours)

**BUILT 2026-12-24, on the alpha, not yet played (the owner's go for pieces 3 to 6, archive N135). How it works: `docs/HOW_IT_WORKS.md`, "The Tower feeds the markets, selling loot, purity from the ground"; Fable's calls: `docs/DECISIONS.md`, "Phase 2, piece 3"; what was checked: `docs/REVIEW_LOG.md`.** Everything in the list below is built, with these differences:

- **Gear is sold at the market's board, on a tab of its own, not "at a shop"**: the purse is the board's, and a village with a market has no shop. The board has three tabs now: GOODS, WARES, SELL GEAR.
- **The rules are in files of their own**: `src/sim/climb.ts` (the world's memory of the climb, the news, what comes down from the Tower) and `src/sim/purity.ts` (`groundPurity` is there, not in `src/sim/smithing.ts`, which still hands it out). The tests are `tests/climb.test.ts`.
- **The plan's `marketTier(o, s)` is `landsHeard(o, s)`.**
- **Gear is traded for the four goods only**, not "goods and materials".
- **Only a material of the Tower is paid for by its purity.** The overworld's own (ironstone, an ingot, pinewood, resin, hemp cloth) trade as plain goods: else ironstone from a spirit vein would be a money loop through the smelter.
- **Purity from the ground is by the good gathered** (ore, wood or luxuries), not by ore alone.
- **"What a mine you own gives"** waits for piece 5, where mines can be owned.
- **The weapons in your hands cannot be sold**, and what you wear asks twice.
- **No new save version: it stays 15.**

*The plan as it was written:*

- **The world remembers the climb** (`Overworld.climb`: the day each land was cleared in this world, by anyone of the party, in any life). `marketTier(o, s)` counts the lands whose news has reached a place of that size. The shop's stock and its best tier (`rollStock`) and the smith's level (`keeperLevel`) read it; today they read the life. **A new life in a world its predecessor climbed starts with that world's markets** (the owner's decision 2).
- **Floor 1 is the ceiling at first:** shops sell up to Orange and the town's smith is level 24, where he is level 30 today. Each land cleared raises both. Nothing else about loot changes.
- **Ingredients follow:** once a land is cleared, its materials (the five forms' skins of that land) and its fruit come onto the markets' shelves, a few a season, at the purity of that land's first floor. The Tower's later floors stay the only source of the best.
- **Selling loot (the owner: yes, N130):** weapons, robes, boots, loose parts and materials can be sold at a shop, out of the same purse of the season. **The purse grows with the climb, and gear can be bartered straight for goods and materials off the shelf, outside the purse** (N130, fix 2; the numbers are in section 5). A material sold goes into the bucket it belongs to (an ingot or a clump: Ore; logs: Wood; a sheet or a bucket: Luxuries).
- **Purity from the ground (N96, N97):** `groundPurity(o, node)` in `src/sim/smithing.ts`: by how rich the place is in ore, with a spirit vein at the top. What you gather or mine there, and what a mine you own gives, has it. **Ironstone becomes a material** (a clump; smelted at any blacksmith into an Iron Ingot), pinewood counts as logs, and two more things of the overworld fill the other forms (Hemp Cloth, a sheet, bought at markets; Pine Resin, a bucket, made from pinewood): so every kind of part can be forged of the overworld's own materials, up to Orange at a vein.
- **The hooks left open, with nothing built on them:** one function says how much Blacksmithing a body can use (`vesselCap`, which returns "all of it" today): the forging-strain dial of N98 plugs in there; `groundPurity` takes a mining level that is always 0 (N96: "when there are mining levels, that will also play a roll").
- `docs/STRONGEST_BY_FLOOR.md` is printed again (the town smith's column changes) and committed with the change; `tests/ceiling.test.ts` keeps it honest. Tests in `tests/smithing.test.ts` and `tests/economy.test.ts`. A world shelved by its seed and date must keep its climb (hole 3).

### Piece 4. Farming, cooking and furniture that does something (about 6 hours)

**BUILT 2026-12-24, on the alpha, not yet played (the owner's go for pieces 3 to 6, archive N135). How it works: `docs/HOW_IT_WORKS.md`, "Farming, cooking and a house that does something"; Fable's calls: `docs/DECISIONS.md`, "Phase 2, piece 4"; what was checked: `docs/REVIEW_LOG.md`.** Everything in the list below is built, with these differences:

- **No seed items:** a handful of a crop is its own seed.
- **An inn's kitchen has four dishes a day** (not in the plan): gems alone should not buy a pack full of heals for the Tower.
- **A dish is never sold at a market.**
- **The weapon rack adds two places to the Storage** (the plan: "two more spare weapons kept at home"); one rack and one planter count.
- **Lost to winter is the rule for all three crops**, ripe or not.
- **The well-fed buff is IRON SKIN.** The placeholder qi fruits of ironstone and jade are gone with the placeholder bread, so River Jade is only traded.
- **No new save version** (every new field is optional).

- **`src/data/farming.ts`, `src/sim/farming.ts`.** Plots in the yard of your house, on the home's own map. **A plot is kept with the world** (`Overworld.fields`, by place: what is planted and the day it was planted; rule A2). Growing is worked out from the days gone by when you look: nothing ticks while you are away. Three crops to start: **wheat** (Food), **greens** (Food; quick and cheap), **tea** (Luxuries; a whole season, worth carrying to a city). Seeds are bought at a market or kept from a harvest.
- **The world's weather is your weather:** a harvest is multiplied by the richness of the place's ground in food, by the season's luck, and by a drought or a blight if the world has one there. Wheat left standing into winter is lost.
- **Meat:** boars, wolves and the other beasts of the wilds sometimes drop Raw Meat; markets sell it where food is plentiful.
- **Cooking at a stove** (a new piece of furniture; an inn's kitchen cooks for you for a fee): **wheat → bread → + meat → a sandwich**, the owner's chain. Bread heals a little, a sandwich a lot and leaves you well fed for a while (one of the buffs the game already has). The three placeholder recipes of piece 5 of Phase 1 are replaced by these.
- **Town shops sell the same things:** an inn sells bread and sandwiches out of the place's Food, at its price.
- **Furniture with a use** (the owner: it "feels useless"): the **bed** (as now; and a night in your own bed leaves you rested: a little more strain tolerance for a day), the **stove** (cook at home), the **larder** (holds food outside your pack), the **weapon rack** (two more spare weapons kept at home), the **incense burner** (the rest of a night lasts twice as long), the **planter** (one plot indoors that also grows in winter). The other pieces stay decoration.
- **What equipment and buildings are made of** is whole with this piece and piece 3: ingots, logs, cloth and resin for parts; timber and stone (Wood and Ore, bought or brought) for buildings.
- Tests in `tests/farming.test.ts` (a crop ripens by the days, the weather and the ground count, nothing grows on a `Floor`, the chain can be made from nothing but a yard and a hunt, a bed cannot be used to harvest faster than the clock allows: hole 4). The browser check gains a part `farm`. The wiki gains pages for the crops and the dishes with no new code (they are rows of the tables it reads). The guide.

### Piece 5. Buildings you own, and rebuilding (about 5 hours)

- **`src/data/buildings.ts`** (prices, shares, upkeep) and **`src/sim/buildings.ts`**. **The Town Hall opens** (E): its ledger (`src/game/menus/hallMenu.ts`) lists the place's buildings, which are for sale, what each would bring, and what stands broken.
- **Buy** a farm, a mine, a sawmill, a workshop or a market stall. A granary, a wall and a barracks are the place's own and are not for sale. Who owns what is kept with the settlement (`Settlement.deeds`, by slot).
- **What owning gives:** a fifth of what the building adds each season, as goods waiting in it for you to collect (two seasons' worth at most); a farm also gives you a field of 12 plots; a workshop is a workbench of your own there; a market stall lets you sell there without the spread and leave goods to be sold while you are away, within the place's purse. **Upkeep (N130, fix 1):** a tenth of the share, kept back in the building's own good. **Price (N130, fix 1):** six seasons of what the building would bring you there. A market stall makes no good: its share is a fifth of what the market adds to the place's trade, in the goods that passed.
- **What you own is your house's, not one life's (the owner, N130, answer 4):** deeds are kept with the world, and the next life born into that world owns them, as it has your House and your Storage.
- **Rebuild:** raise a fallen Town Hall at once by bringing its wood and ore (today it is mended after a year, and the liege pays); build in an empty slot the building you choose, which is then yours. The chronicle and the headline tell it (a fact by the party, as with a broken camp).
- **Ruins in a slot:** when a place loses a tier, the buildings past its new number of slots stay as ruins that can be rebuilt, where today they vanish (R3: "excess buildings beyond the lower cap become **Ruins** (lootable or rebuildable)"). *Looting them waits for Phase 3.*
- **What you can lose:** a building that falls with its tier, or with a place abandoned, is gone with its deed; a place taken by another kingdom keeps your deed (**Fable's pick**, until Phase 5 gives kingdoms an opinion of you).
- Tests in `tests/buildings.test.ts`; the browser check's part `overworld` buys and collects; the guide.

**BUILT 2026-12-24, on the alpha, not yet played (the owner's go for pieces 3 to 6, archive N135). How it works: `docs/HOW_IT_WORKS.md`, "Buildings you own, and rebuilding"; Fable's calls: `docs/DECISIONS.md`, "Phase 2, piece 5".** `DEEDS`, `DEED_PERKS` in `src/data/buildings.ts`; `src/sim/buildings.ts`; `src/game/menus/hallMenu.ts`; `tests/buildings.test.ts` (20 tests); the browser check's part `hall`. **Differences from the lines above, and what measuring showed:**
- The share comes out of what the place made (nothing is minted), and a hungry place keeps its food.
- A stall: paid the full price when selling (buying keeps the small spread); its share is 18% of half of last season's incoming loads.
- A farm's field is up to 12 plots, as the ground leaves room (often 8).
- Building in a free slot takes the wood and ore from the pack **and the rest of the deed's price in gems** (the plan named no price).
- A fallen Town Hall is raised out of the place's stores after gifts of wood and ore.
- The browser check has a part of its own, `hall`; `overworld` is as it was.
- **The payback (N130, fix 1), measured over twenty worlds:** half the buildings of villages and towns pay for themselves within 6 seasons, 92% of those that do in 4 to 8, 99% inside three years.
- **Nearly every slot of an old world is built on** (2 places in 223 had a free one): BUILD is rarely open before piece 6.
- **Owed to the owner at the gate, one at a time:** no selling a deed back; no news when a deed is lost; a city farm's share against a pack of 99; whether the house and its larder pass to the next life with the deeds (asked with piece 4).

### Piece 6. A settlement of your own; the wiki, the guide, a pass over the numbers (about 7 hours)

- **Where:** a wild place you stand in that the world's own rule allows (`canSettle`: no bandit camp, so break it first; no ruins still quiet; no landmark that forbids it; never the Tower). **One founded settlement a world in Phase 2** (**Fable's pick**).
- **How:** bring a Town Hall's worth of wood, ore and food, and choose:
  - **Under a kingdom:** buy a charter at the Town Hall of a town or city of that kingdom within 3 roads. It sends 50 settlers. Your place is its vassal by the rules every vassal lives by (a tenth of its spare as tribute, relief when it is stormed, its wars are yours).
  - **On your own:** no charter. You stock it yourself, and people come by themselves, some each season, from places near that are hungry, struck or disloyal, for as long as you can feed them (R3: "getting people to willingly leave their current place"). It is a free settlement of a faction of its own.
- **It is an ordinary `Settlement`** with one mark (`Settlement.steward`: founded by the party). Every rule of Phase 1 holds for it: it makes, eats, trades, grows, can be raided, can fall, can be abandoned. **You are its steward:** at its Town Hall's ledger you choose what it builds next (your order takes the place of `nextBuilding`, as the plan of N120 asks of every such rule), give it goods, and take a steward's share of its spare. It has a bed for you. Your Storage stays at your home, which stays protected.
- **The rising-nations rules meet it as they meet any free place:** a kingdom with a far bigger place within an army's march may claim it. **A claim on your settlement waits one season for your answer at the ledger** (yield and become its vassal, or refuse and be marched on, by the war's own dice); unanswered, your steward yields to a host four times your people and refuses a smaller one. **A claim that waits is flagged loudly in red (the owner, N130, answer 3):** a red mark on your settlement on the world map with the days left, and a red line in the words over any place you arrive at, until it is answered. A free settlement of yours can swear itself to a kingdom when you choose. **It cannot crown itself a kingdom in Phase 2** (**Fable's pick**: a player king is the commander's work of late Era 1, V3 plan 9.8).
- **Its name (the owner, N130, answer 6):** three names the world's own tables offer, and the option to type your own, as a seed is typed on the title screen. **Your name in the chronicle:** "a wandering cultivator" until you found a settlement; from then "the Founder of [Settlement]" (*Fable's reading of the owner's "or": "the Lord of [Settlement]" once it is a town; to confirm when the piece is built*).
- **It is your house's (the owner, N130, answer 4):** the next life born into that world is its steward too.
- **THE END-OF-PHASE AUDIT (2026-12-24; the owner's rule, archive N135): done.** A fresh reviewer; three Medium faults mended (made things capped at their goods' buying price at the same counter; plain parts marked and sold for scrap, and plain stuff beneath your level teaching nothing; the market's saved fields cleaned on load); the whole browser check played. `docs/REVIEW_LOG.md`, "Phase 2: the end-of-phase self-audit"; the picks in `docs/DECISIONS.md`, "Phase 2: the end-of-phase audit". The board says HIGH, not DEAR (the owner, N136).
- **Close the phase:** the wiki's section THE WORLD gains pages for markets, prices, crops, buildings you can own and founding; the testers' guide; `docs/HOW_IT_WORKS.md`; a pass over every number of section 5 with printed worlds and a played hour beside it; **the whole browser check; then the fun gate of Phase 2** (rule C): the owner plays it and looks at the inspector, and Phase 3 does not start without an explicit go.

**BUILT 2026-12-24, on the alpha, not yet played (the owner's go for pieces 3 to 6, archive N135). How it works: `docs/HOW_IT_WORKS.md`, "A settlement of your own"; Fable's calls: `docs/DECISIONS.md`, "Phase 2, piece 6". As built, and where it differs:**

- A stake on every wild place that can be settled opens the founding screen, which names what threatens the ground before you pay.
- Everything is carried at once; the wood and ore become the hall and the food its store. On your own 30 people follow you.
- The charter is a fourth tab, CHARTER, at a kingdom's town or city; the steward's work is a fourth tab, STEWARD, at your own hall.
- The steward's share is a tenth of the spare, two seasons kept.
- A refused claim is decided at once by the war's weights; a claim thrown back rests six years.
- A waiting claim is said in red on the STEWARD tab, every other tab of that hall, the world map (two red rings and a red line), every arrival anywhere, the place's news and the hall's prompt.
- The wiki's five pages; the guide; the browser check's part `found`.
- **The pass over the numbers changed none.** Measured over twenty worlds: see "A settlement of your own" in `docs/HOW_IT_WORKS.md`.
- **Owed to the owner at the gate, one at a time:** "the Lord of" at a town (to confirm); an independent settlement near a kingdom is claimed within about a year; bandits and no way to defend it yourself until Phase 3; a refused claim is dice off the screen; 200 food is two kinds; no handing it on or renaming it; a vassal settlement of yours can break away from its liege by the world's loyalty rule without asking you.

**All six together: about 33 hours of my working time, over several sessions.** I will say at the start of each piece how long it should take and report as it goes; `/cost` shows the spend.

## 7. What the code will look like

| File | Layer (rule A5) | What it holds |
|---|---|---|
| `src/data/economy.ts` | data | base prices, the price curve and its bounds, trade's reach, the sinks by tier, the shelf, the spread, the purse, which thing is which bucket, the market's steps with the climb, the health tests' lines |
| `src/data/farming.ts`, `src/data/buildings.ts` | data | crops and their days and yields; what can be owned, prices, shares, upkeep, founding's costs |
| `src/sim/economy.ts` | settlements and economy | prices and their reasons, trade along the roads, sinks, imports, the counter (buy and sell), the purse, the market's tier |
| `src/sim/farming.ts` | settlements and economy | plots, planting, what is ripe, a harvest |
| `src/sim/buildings.ts` | settlements and economy | deeds, shares, upkeep, rebuilding, founding, the steward's orders |
| `src/sim/settlements.ts` | settlements and economy | the season calls the new steps; `nextBuilding` weighs demand and a steward's order; ruins in a slot |
| `src/sim/smithing.ts`, `src/sim/shops.ts` | above the economy | purity from the ground; shelves, the smith's level and every fee read the economy |
| `src/sim/nodes.ts` | settlements and economy | the yard's plots, a market's board, an opened Town Hall, ruins in a slot: still the only file that touches a `Floor` |
| `src/sim/inspect.ts`, `src/sim/atlas.ts` | reads all, writes nothing | the inspector's new lines, the printed markets, the map coloured by a price |
| `src/game/menus/marketMenu.ts`, `hallMenu.ts`, `inspectorMenu.ts` | UI | the board and counter, the ledger, the inspector's new view; each behind `MenuHost` |
| `tests/economy.test.ts`, `tests/farming.test.ts`, `tests/buildings.test.ts` | tests | the rules above and the economy's health tests |

Rules kept throughout: no rules in `src/game`; no `w.players[0]` shortcuts; all new state plain JSON with a step in `save.ts`; all randomness from the world's seed; everything lasting with the world (`World.overworld`), never on a `Floor`; `tests/bot.ts` and the browser check green on every commit (rule A6: none of this stands between the home and the Tower).

## 8. Holes I see, each with what I would do about it

1. **Selling is a new source of gems, and the game has none today.** Everything in the game is priced against gems that only come from fighting. *Fix:* the purse of the season is the one cap on all selling (goods, loot, a stall of your own); the tests hold a trader's best season under what the same time in the Tower gives; and the first pass over the numbers is on this. Gear is worth far more than goods (a Red weapon is 700 gems, an Orange one 300), so with selling gear (question 2) the purse matters most there.
2. **Every new want can stall a world.** Phase 1's worlds were tuned for 10,000 years with wants that cost nothing. Sinks by tier and a price for going without change every history. *Fix:* add them one at a time in piece 1, each with `npm run world:soak` and a printed world read; keep the cost of going without mild at first (section 5).
3. **A world you have changed cannot be made again from its seed and its date, and a save keeps only 6 worlds whole.** This is already true since a broken camp is gone from the world (Phase 1, piece 5); Phase 2 makes it matter: the world's climb, your buildings, your settlement. *Fix:* a world shelved by seed and date also keeps a short list of the party's marks on it (the lands cleared with their days first; deeds and a founded place are a question: 4); worlds with a founded settlement are the last to be shelved that way.
4. **A bed moves the clock, and now things pay by the day.** Today you can sleep again the moment you wake, a night each time: harmless while nothing grows. With crops, shares and purses that fill by the season, sleeping would print money. *Fix (**approved by the owner, N130, answer 7**):* you can lie down again only after half a day awake, so a bed can at most double the clock; and a test farms and sleeps as hard as it can and must earn no more than the purses allow.
5. **Settlements hold no gems.** The world trades goods for goods; your gems appear and vanish at the counter, inside the purse's cap. So it is not a closed loop of coin. *Fix:* said plainly here, and kept so in Phase 2 (a coin for every settlement is a second economy to balance); taxes in coin can come with Phase 5's vassal taxes.
6. **Buying out a shelf must be worth seeing and not worth abusing.** If the price moved with the whole store, a player's pack could not move it; so the counter reads the shelf, which is small. *Fix:* the shelf and the store are two numbers (section 5); what you buy still leaves the store, so the world's price follows a season later, more gently.
7. **Your home is a small place in the boonies with no market, and it is where a new player shops.** If it follows the rules strictly it is dear and thinly stocked from the first minute. *Fix (**the owner's, N130, answer 5**):* the home follows its own stores like any place, but nothing there costs more than one and a half times the even price, and travelling to a town is cheaper and better stocked for those who want it.
8. **An independent settlement of yours lasts until the first kingdom looks at it.** The claim rule takes a free place with no battle. *Fix (**approved by the owner, N130, answer 3**):* the season's wait for your answer, flagged in red on the world map and on arriving anywhere (piece 6). And refusing is decided by dice off the screen until Phase 3 lets you stand on the wall: said to the owner, not hidden.
9. **The markets follow one player's climb, across lives.** The owner has locked it. What it means in play: the second life in a world starts with Red or Gold on the shelves, and the Tower's first lands are easier than they were for the first. No fix proposed: a consequence to know.
10. **"Floor 1" is a different land in every world**, so the ingredients that reach the markets differ by world. Good for flavour; the prices of materials are set by form and purity, never by which land.
11. **Wild Millet and wheat are two grains.** *Fix:* a recipe asks for "grain": either.
12. **There is nobody to buy from or to be thanked by** until Phase 4. A market is a board and a counter; a rebuilt Town Hall is a line in the chronicle. Phase 2 can be judged on whether trading, farming, owning and founding are worth doing for their own sake.
13. **The whole of Phase 2 is more screens of words than Phase 1 was** (a board, a ledger, a bigger inspector). All behind `MenuHost`, each photographed at its fullest by the browser check (the lesson of N90). The owner's question about web-page panels (rule B6) is owed before Phase 4, not now.
14. **A health test that fails at a price bound fails for a reason that takes reading.** *Fix:* every failing line prints the world's seed, the place, the season and the price's parts, so a red test is read in a minute.

15. **(After the tuning of N133 this is partly by design: the owner asked for shortages that are not "rubber-banded away", and a capital's court is always hungry. A world now has a few standing shortages, about 3 of its 116 place-goods for forty years on end, and the health line counts their share.)** **Found by piece 1's long runs: a shortage for ever.** With nobody acting in the world, a place that makes very little of a good and has nothing its neighbours lack stays short of it for a very long time (the longest of twenty worlds over fifty years: 36 years; of six worlds over a thousand: 41 to 139 years; and in one of the two worlds of the ten-thousand-year soak a place was short of luxuries for nearly five thousand years, where the other's longest was 62). It does the place no harm beyond the mild cost of going without. *What I would do:* leave it. It is the standing chance for a trader, and the counter of piece 2 is how the player ends it; if it reads badly at the counter, the far imports can be widened from food to every good.

## 9. Questions for the owner: ALL SEVEN ANSWERED ON 2026-12-24 (archive N130)

**The answers, in the owner's words:** (1) "**Stop after Piece 1** so we can read the 3 printed worlds (with their market pages) and check the 1,000-year / 10,000-year soak numbers before building Pieces 2–6." (2) "**Yes** (Piece 3, at ~1/3 shop value inside the purse — with Adjustment #2 below so high-tier gear is actually sellable)." (3) "**Yes** to your 1-season ultimatum + steward fallback — **and** make sure the World Map and arrival headline flag an active claim loudly in red so I never miss the 1-season window." (4) "**Yes** — owned buildings and my founded settlement belong to my house/lineage and carry over across lives (just like my House, Storage, and unlocked market tiers)." (5) "**Cap home prices at 1.5×** so a fresh Level 1 isn't punished on Day 1, while Towns/Cities still reward traveling for better prices and stock." (6) "Offer **3 generated name suggestions PLUS an option to type a custom name** (like the seed input on the title screen). Keep `"a wandering cultivator"` in the chronicle until I found a settlement, then call me `"Founder of [Settlement]"` (or `"Lord of [Settlement]"`)." (7) "**Yes** — require half a day awake before sleeping again." Each is written into its piece above. The questions as they were asked:

Only these needed an answer; for the rest I have picked and said so above.

1. **Where to stop inside Phase 2.** My pick: after piece 1, read three printed worlds with their markets before any market screen is drawn (ten minutes of reading; it saved days in Phase 1); then pieces 2 to 6 each pushed playable, with a go for each or one go for all, as you prefer.
2. **Selling gear.** Selling goods is in your brief. Is selling weapons, robes, boots and materials wanted too (piece 3)? It is a new source of gems beside fighting. My pick: yes, at a third of the shop's price, inside the purse.
3. **A claim on your own settlement** (piece 6): a season to answer, and a steward's rule while you are away, as written? Or should a founded place be safe from claims in Phase 2?
4. **What a new life inherits in a world.** The markets carry over (your decision 2). Do the buildings you owned and the settlement you founded stay yours for the next life in that world? My pick: yes, they belong to your house, as your House and Storage do.
5. **Your home's prices** (hole 7): capped at one and a half times, or the rules as everywhere?
6. **Names.** Your settlement's name picked from three, or typed? And the chronicle calls you "a wandering cultivator": does founding a settlement give you a name there, and whose?
7. **The bed** (hole 4): half a day awake before you can sleep again?

Still owed from Phase 1, one at a time, none of which blocks Phase 2: the lists in `docs/OVERWORLD_PHASE1.md`, "Piece 5: what to say to the owner" and "Piece 4: what to say to the owner".

## 10. What is not in Phase 2

Caravans, patrols and anything to rob on a road; walking a road; raids you can stand in; tracks and marks; **founding a bandit camp** (all Phase 3; the owner, N129). Named people, hiring, talking, companions, dojos and teachers, NPCs who climb the Tower (Phase 4). Reputation, taxes in coin, beliefs, schemes, prayers, being a king (Phase 5 and later). Stats, heirs, the cave (Phase 6). More than four buckets. Coin held by settlements. The forging-strain dial and mining levels (hooks only). The overworld's slot machines. More than one founded settlement a world. Looting ruins.

## 11. When Phase 2 is done

- Everything in section 2 can be done in the game on the alpha.
- `npm test` (with the economy's health tests over 50 and 1,000 years), `npm run world:soak`, the build and the whole browser check pass, and the automated player still climbs all five lands and ascends.
- The testers' guide, the in-game wiki and `docs/HOW_IT_WORKS.md` describe it; `docs/REVIEW_LOG.md` has an entry for each piece; `docs/STRONGEST_BY_FLOOR.md` and `docs/worlds/` are printed again.
- The owner has played it, looked at the inspector, and said whether it is worth building Phase 3 on.
