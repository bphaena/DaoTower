# The overworld, Phase 3: the full plan

Written 2026-12-26 by Fable at the owner's word (archive N139: "Write **`docs/OVERWORLD_PHASE3.md`** (in the same crisp pieces/files/holes/questions format as `docs/OVERWORLD_PHASE2.md`) — keeping Phase 3 lean, focused on live roads, carriages, ambushing/banditry, live marching siege defense on refused Kingdom Claims, the 3-person Tower cap, and moving parties/traders, so we get to Phases 4 & 5 ASAP"; and the addendum, N140: "Keep `docs/OVERWORLD_PHASE3.md` lean and punchy"). **ITS NINE QUESTIONS ARE ANSWERED (the owner, 2026-12-26, archive N141: every Fable's pick approved, piece 5 kept, three as the Tower's cap for players and companions; written in below and marked "N141"). **THE GO: "GO ON PHASE 3 AUTOPILOT!" (the owner, 2026-12-26, archive N142), with one guard for piece 3 (a rest never sleeps past a host). Its pieces are built straight through on the alpha, with no stop between them (piece 1's 1,000-year tests and `npm run world:soak` green before piece 2), to the whole browser check, the self-audit and the stop at the Soul Milestone, where the owner plays it. What is built so far is said at the end of each piece below ("BUILT")** (`CLAUDE.md`, "How a phase is run"). It follows the six phases the owner made with the outside reviewer (`docs/V3_PLAN.md`, 9.3, the row of Phase 3; R10, R11, E4), the changes of N139 and N140 (9.14, 9.15), the outlaw's road (9.10) and the standing rules (section 10). Where it chooses something those do not say, it is marked **Fable's pick** and can be changed by a word. Every number in it is a first guess.

**Why Phase 3, in the owner's words (N139):** "I want to move as fast as we safely can toward the core soul of the game: schemes and plots, betrayal and romance, combat and honor, getting stronger and getting cut down." Phases 4 and 5 are the Heart Check (N140): "voice + dynamic scheming NPCs + live combat stakes together are the test". **Phase 3 is the third of those three: the live combat stakes.** It gives the overworld things that move and can be met, robbed and fought, and nothing else.

## 1. What Phase 3 is, in one paragraph

Today nothing moves in the world but you. Trade is numbers that change at both ends of a road when a season turns; an army is a sum inside the summer's step; a walk or a ride is one jump of the clock; refusing a kingdom's claim on your settlement is dice you never see. After Phase 3 the goods a season trades ride in caravans that take the road's days to arrive and can be robbed on the way, by bandits or by you; carriages run between the posts; patrols walk the roads of places with a barracks; a walk can be stopped, and you can lie in wait beside a road and choose whom to stop; a robbery somebody lives to tell puts a price on your head in that kingdom; and **a refused claim is a host that marches for days to your gate, where you stand with your people and fight it**. Traders begin to act on what they have heard, not on prices they could not know. And the Tower's law is written down: it admits three. **Phase 3 has no named people, no talking, no standing with anyone but that price on your head, no clues to read: those are the Heart Check.**

## 2. What you will be able to do when it is done

1. See caravans, carriages, patrols and armies on the World Sim Inspector's map, moving day by day, each with a card: whose it is, what it carries, how many guard it, where it is bound.
2. Read at any gate who passed that way in the last three days.
3. Walk a road and be stopped: by bandits who want a toll or a fight, or by a patrol if you are wanted.
4. Lie in wait beside a road, see what comes (how many wagons, how many guards) and choose: let it pass, or stop it.
5. Fight a caravan's guards on a stretch of that road and carry off its real cargo; the town that was waiting for it goes short, and its board says why.
6. Rob a carriage of its strongbox. Have your own hired carriage stopped.
7. Carry a price on your head in a kingdom whose people saw you, be hunted on its roads, and pay it off or wait it out.
8. Beat a bandit camp and find in its chest what it took from the caravans.
9. Refuse a kingdom's claim on your settlement, watch its host come nearer on the map for days, and hold your gate against it with your militia and the archers on your wall. Lose, and the place is theirs, as now.
10. Stand in your home or your own settlement when a war's army or a bandit raid reaches it, and fight that too.
11. Read at a market's board what that place has heard of prices elsewhere, and how old the word is.
12. Take over a camp you have beaten and be its chief (the thinnest piece: section 6, piece 5).
13. Try the road and the siege in two minutes from the pause screen's TEST ROOM, without founding anything.

## 3. What is already settled (not to be asked again)

| Settled | By whom, where |
|---|---|
| **A refused claim is live combat.** "Instead of resolving instantly via off-screen war dice, refusing a kingdom's claim spawns a real marching siege force heading for your settlement so you can physically stand on your walls and fight them back (and later lead squads/armies as field or strategy commander)." | the owner, N139, 3A |
| **Phase 3 is lean:** "live roads, carriages, ambushing/banditry, live claim siege defense, and any minimal trader groundwork", "without economy bloat" | the owner, N139, 3A; N140 |
| **Honest traders, groundwork now:** "they act on delayed intel they actually gathered (visited towns, tavern rumors, hired scouts)"; whole in Phase 5 | the owner, N139, 3A |
| **"The Tower itself only admits up to 3 cultivators at a time."** | the owner, N139, 3B |
| **Structures "clean and world/domain-agnostic where practical so a Tower Land can reuse them later without a rewrite"** | the owner, N140 |
| Never one seamless road map: the graph of 48 places stays, and a meeting on a road is a small map of its own | the owner with the reviewer, N128; rule A3 |
| Founding your own bandit camp belongs to Phase 3, "when live carriages and patrols actually exist on the roads to rob" | the owner, N129 |
| The same actor on and off the screen: one id, faction, weapon and inventory | rule A4 |
| Nothing lasting on a `Floor`; the layers only look down; the home keeps a clean way to the Tower | rules A2, A5, A6 |
| Transit logs and combat marks are the first traces, never handmade clues; the save is pruned behind named constants | rules B1, B5 |
| A claim waits a season for your answer and is flagged in red everywhere; your steward answers if you do not | the owner, N130 |
| The Tower Gate, your House and your Storage are permanent and protected | the owner, N114 |
| A death anywhere costs a day and wakes you at the last bed slept in | the owner, N124, N126 |
| **Every pick of section 9 is approved**: you hold the gate (a wall is a gate to break, and archers); live fights are the claim's host and any army or raid bound for your home or your own settlement; a host that arrives without you is settled by the old weights; robbing costs a price on your head only if someone got away; a walk stops only when someone stops you or you chose to watch or wait, and a hired carriage can be stopped; Combat Marks, arriving part way through a fight and joining the bandits wait for Phase 5; caravans go by what their town has heard, and famine food stays as it is | the owner, N141 |
| **Piece 5 is kept**: "small and gives a fun outlaw payoff right away" | the owner, N141 |
| **Three is the Tower's cap** "for players + Phase 4 companions (and Era 2 co-op too, updating D57 from 2 to 3); summoned skeletons do not count" | the owner, N141 |
| **A fight lost in Phase 3 still costs a day and wakes you at your last bed**, bandits, patrols and a host included: the five-outcome defeat table for fights lost to people starts "in Phases 4–5" | the owner, N141, fix 6 |
| **`Party` and `Settlement.heard` are shaped so Phases 4 and 5 plug in** "`enforcers / thugs / couriers` as party rows and Fame/Threat rumors into the same word-travel pipe without rewriting Phase 3" (section 7) | the owner, N141 |
| **A rest never sleeps past a host:** "If the player sleeps/rests/waits inside a settlement that has a host marching toward it, resting MUST stop cleanly on the day the host reaches the gate so the player wakes up for their own battle (never sleeping straight past it and letting it resolve off-screen by dice)." | the owner, N142 |
| A plan first, one pause for its approval, then the pieces straight through; the owner plays the Soul Milestones, and "live road combat/ambushes/sieges" is the first named | the owner, N139, 2 |

## 4. What stands today, to build on (checked against the code, 2026-12-26)

- **Trade is instant.** `trade` in `src/sim/economy.ts` moves goods between settlements a road apart (or two with a wild place between) when the season turns, reading the true price at both ends. `Overworld.flows` keeps last season's loads "to become Phase 3's caravans". Measured in three worlds: about 80 loads a season between about 30 pairs of places, a load about 100 units; a road is 1 to 6.5 days and a season 15.
- **A bandit camp is a number on a wild place** (`MapNode.camp`: its size, a name once it is a stronghold). Each season it robs the weakest place beside it of food and luxuries, halves the trade that passes it (`ECON.trade.camp`), may overrun a hamlet, and may be stormed by a kingdom (`camps` in `src/sim/settlements.ts`). On screen it is a band you can beat, which breaks the camp for good (`breakCamp` in `src/sim/wild.ts`). Bandits are four rows of `ENEMIES`.
- **An army is a sum.** In summer each kingdom at war picks who marches on what and why (`targetsOf`, `lure`), and the outcome is decided in the same line by weights (`RULES.war`): thrown back, raided, struck, sacked or taken. The steps are kept apart so an order can replace the first (N120).
- **A refused claim** (`refuseClaim` in `src/sim/founding.ts`) throws those same weights at once.
- **A walk and a ride are one jump of the clock** (`travel`, `ride` in `src/sim/travel.ts`); a hired carriage has nobody in it. `Location` has no kind for a road.
- **A wall** is a rampart round a place, with a gatehouse on each road; its guards and the people in the streets are pictures with no rules (`src/sim/nodes.ts`).
- **The only fighters at your side** are the skeletons of the robe art Bone Call (`w.allies`, six at most): they seek the nearest enemy and strike it.
- **A party is its players** (one today). Nothing counts who enters the Tower (`enterTower` in `src/sim/world.ts`).
- **There is no standing of any kind**, and nothing in the rules sees or hears.
- **The inspector** steps a season, a year or ten years; a saved world is about 56 KB.

## 5. The first numbers (all Fable's picks; `src/data/parties.ts`, `src/data/battle.ts`)

| What | First number | Why this one |
|---|---|---|
| Caravans | one for each pair of places that trades in a season (about 30 a world); it leaves in the first 8 days of the season, walks the road's days, trades, and walks home | every load that moves is on a road for somebody to meet |
| A caravan's guards | 2, one more for each 150 gems' worth of cargo, 2 more from a place with a barracks; 8 at most | a rich load is a hard fight; a village's cart is not |
| Carriages | each post sends one to its nearest post every 5 days: 2 guards and a strongbox of 40 to 120 gems | gems from nowhere, so few and small (hole 5) |
| Patrols | one for each barracks, walking its place's busiest road and back: 5 soldiers and a captain | a barracks makes its roads safer, and is who hunts the wanted |
| Bandits on the road | a camp watches one road beside it. A caravan there is stopped by the band's strength against its guards'; never on a day a patrol walks that road. It loses half its load to the camp's chest | it takes the place of "a camp halves the trade": the same toll on average, as something that happens |
| A camp's chest | holds what the band took in the last year; whoever beats the camp takes it | "stolen goods moved in economy" (the brief) |
| The toll bandits ask of you | a fifth of your gems, 20 at least; or fight | a choice, not a wall |
| Lying in wait | up to 3 days at a time | the clock moves; shares and crops elsewhere pay by the day |
| Who passed | each gate remembers 3 days | rule B5: "expire Transit Logs after ~2–3 days" |
| A price on your head | twice the worth of what you took, 50 gems at least, with the kingdom you robbed; **only if one of its people got away**. Paid at any of its Town Halls, or gone after 2 years | "zero-witness raid stays hidden" is Phase 5's own test; this is its seed |
| What being wanted does | that kingdom's patrols stop you on its roads (pay or fight); its carriage posts and its Town Halls' ledgers are shut to you. Shops, boards, healers, inns and your home never are | the soft floor of Phase 2 holds |
| How strong the road's people are | by the roads from your home, as the wilds are: level 1 beside it, 1 more a road, 8 at most; a captain 2 more | a new life is safe near home. Arming them by the Tower trade (N136, item 8) waits for Phase 4 |
| A host's march | 5 days of muster, then the road's days | time to get home: a day is 90 seconds outdoors |
| A host on the screen | 8 soldiers and 6 more for each time it outnumbers your people, 44 at most, 12 on the screen at once, a captain with the last of them; a soldier's level is the place's, 1 more for each tier of the claimant above a village | the old weights, turned into people: each soldier stands for a share of the host's strength |
| Your side | a militia of 1 for each 20 of your people, 3 to 12; 2 archers on the wall for each wall; a gate that must be broken first where there is a wall | walls did the same in the weights |
| How a battle ends | they break when their captain falls or half of them are down; they win when they have held the square before your Town Hall for 20 seconds with no defender in it; after 6 minutes they withdraw | always an end (hole 2) |
| The Tower | 3 cultivators: players, and from Phase 4 companions; a summoned skeleton is not one (N141) | the owner's rule |

## 6. The pieces, in the order they would be built

Each piece ends committed and pushed to the alpha with the tests, the build and the parts of the browser check for the screens it changed. After every change to a rule of the world: `npm run world:report` (and read one) and `npm run world:soak`. Times are my working time and are estimates.

### Piece 1. Parties on the roads (about 5 hours; read in the inspector, not played)

**BUILT AND PUSHED TO THE ALPHA, 2026-12-26.** How it works: `docs/HOW_IT_WORKS.md`, "Parties on the roads". How it was checked: `docs/REVIEW_LOG.md`. **Where the build differs from the lines below (each a Fable's pick, in `docs/DECISIONS.md`):** (1) the caravan itself decides what goes where: it is loaded by heard prices and trades at the far end by true prices, where the plan had the season's trade decide and the caravan only carry; (2) one caravan a road a season, sent by the bigger place; (3) trade happens after the season's eating; (4) a camp's chest is spent a quarter a season, which keeps about a year's takings in it; (5) a world on the shelf is saved with its roads empty; (6) the pre-run's numbers moved, so `WORLDGEN.version` is 8; (7) the tests' time limit is 40 seconds (a world takes about 350 ms to make, where it took about 200). **To know:** the roads carry about a third less than Phase 2's trade did, and prices are high a little more often; the health lines hold. Piece 6's pass over the numbers looks at it again.

*The rules first, with nothing on the game's screens but the inspector: the step that saved days in Phases 1 and 2.*

- **`src/data/parties.ts`, `src/sim/parties.ts`**, in the layer of events and traces (rule A5): it reads the graph, the clock, the settlements and the economy, and nothing below reads it. **One shape for everything that moves** (`Party`: an id, a kind, whose it is, where from and to, the day it left, what it carries, how many guard it and how strong, what it is for), kept with the world (`Overworld.parties`), plain JSON. Kinds are rows of a table (`PARTY_KINDS`): `caravan`, `carriage`, `patrol`, `band`, `host`. **Where a party is on a given day is worked out from the day it left; it is never stored.** Its exact shape, and why Phases 4 and 5 can add to it without a rewrite, is in section 7, "Shaped for Phases 4 and 5" (the owner's check, N141).
- **Caravans.** The season's trade still decides what goes where. What changes: the goods leave the seller's stores when the caravan leaves and reach the buyer when it arrives. A load that is robbed never arrives. Goods are counted in stores, on the road and in camps' chests: **nothing is made and nothing vanishes** (a test).
- **Honest traders, the groundwork (N139).** Each place keeps what it has heard (`Settlement.heard`): **a short list of words, each with its kind, whom or what it is about, its numbers and the day it was true.** Phase 3 has one kind, `prices`: the four prices of a place it trades with. Word comes only with a party that has been there (`carryWord`, the one function by which word travels). **A caravan is loaded by its own town's true prices and the other town's heard prices**; what it gets there is by the true prices on the day it arrives, and it carries home what is not worth selling. This table is the first thing in the game that somebody believes and that can be wrong: Phase 5's rumours, scouts and false word write into the same table.
- **Bandits, patrols, carriages** by the numbers of section 5. A camp's halving of trade is replaced by its band stopping real caravans; its seasonal robbing of a neighbour's stores stays as it is.
- **Who passed** (`Overworld.passed`: a road, a kind, whose, the day; 3 days kept): the thin first transit log of rule B1.
- **The same rules when nobody is there.** Where the clock jumps (the pre-run, the long-run tests, the inspector's long steps), a season's parties leave and arrive inside that season's step, stopped by the same weights. The lower layers never call up: whoever conducts the season hands it the parties' step (rule A5).
- **World Sim Inspector v3:** parties as marks on the roads, a card for each, lines in the ticker ("the Iron Wolf Lair stopped a caravan of Amber Ford: 40 ore lost"), and **STEP A DAY**. `npm run world:report` gains "On the roads" on each world's market page.
- **Tests** (`tests/parties.test.ts`; lines as named constants): goods are conserved; no party outlives its road; a world holds no more than a set number of parties; the economy's health lines of Phase 2 still hold over 20 worlds, 1,000 years and the soak; the save stays under 500 KB; making a world is no slower than a set bound.
- **Save:** new fields a world may or may not have, cleaned on load (`cleanWorlds`): the save version stays 15 unless that proves impossible. `WORLDGEN.version` 8 only if the pre-run's numbers move.

### Piece 2. The road you walk: meetings, ambushes, carriages, a price on your head (about 6 hours)

**BUILT AND PUSHED TO THE ALPHA, 2026-12-26.** How it works: `docs/HOW_IT_WORKS.md`, "The road you walk". How it was checked: `docs/REVIEW_LOG.md`. **Where the build differs from the lines below (each a Fable's pick, in `docs/DECISIONS.md`):** (1) a save made on a road wakes you in the place you left, not at the gate you would have reached; (2) the price is by LAW: a kingdom's, or a free settlement's own; (3) two test-room scenes, THE ROAD: AN AMBUSH and THE ROAD: A TOLL; (4) the walk's third way reads "Walk, and stop who I pass"; (5) wagons stand on the verge. **Mended on the way:** GitHub's tests had failed on piece 1 (machines differ in the last digit of `Math.pow`: every rule now uses `pow` of `src/sim/steady.ts`), and the 10,000-year soak found a century with no change of hands (a succession crisis could not act while four crowns stood: it now sets the pretender's side free).

- **A walk can be stopped.** `travel` walks the trip road by road and asks who shares each road on those days. **It stops only when someone stops you** (bandits; a patrol, if you are wanted) **or when you asked it to** (the road's screen gains "watch for travellers"). Otherwise it is the quick jump it is today, and tells you whom you passed.
- **Lying in wait** (the road's screen at any gate, key 2): the days run; when a party comes you see whose it is, its wagons and its guards, and choose to stop it or let it pass.
- **A meeting is a small map of that road** (`src/sim/roads.ts`: the only file that turns a road and the parties on it into a `Floor`, as `nodes.ts` does for a place; a new `Location` kind `road`). The ground of the wilder end, the road across it, the wagons, the guards as enemies, a way out at each end. Never saved: what happened is written back to the party (who fell, who fled, what was taken) and to the chronicle.
- **Robbing.** The guards down or fled, E at a wagon takes its goods into your pack as far as there is room; a carriage has a strongbox. What you take never reaches its buyer, and that town's price says why (a new named reason, only where it was weighed).
- **Being robbed.** Bandits ask a toll or a fight. A carriage you hired can be stopped by the same rule as any other.
- **A price on your head** (`src/sim/wanted.ts`; `Overworld.wanted`, by kingdom): by the numbers of section 5. Said as you arrive in that kingdom's places and on the world map's card of them, in the world's own words (rule C).
- **A camp's chest:** beating a band gives what it took.
- **Word from the road:** a market's board shows what the place has heard of prices elsewhere, with the age of the word.
- Tests in `tests/roads.test.ts` (a meeting is the party's own numbers; a robbery moves real goods; nobody got away, no price; the price never shuts a shop; an outlaw's best season earns no more than the same time in the Tower). The browser check gains a part `road`. A test-room scene, **THE ROAD: AN AMBUSH**.

### Piece 3. A host at your gates: the live battle (about 7 hours)

**BUILT AND PUSHED TO THE ALPHA, 2026-12-26.** How it works: `docs/HOW_IT_WORKS.md`, "A host at your gates". How it was checked: `docs/REVIEW_LOG.md`. **Where the build differs from the lines below (each a Fable's pick, in `docs/DECISIONS.md`):** (1) the square is where you arrive in the place, not a spot before the Town Hall; (2) a wall is time (15 seconds a wall before the first wave) and two archers, not a gate with health; (3) of a camp's raids only the one of the year marches; (4) a militiaman's hurt is a chance on his own blow, since the host aims at players only; (5) a host cannot be met on the road. The strength of a host against a life that has climbed far is a question kept for the playtest.

- **Refusing a claim launches a host** (`launchHost`), by you at the ledger or by your steward. `refuseClaim` no longer throws anything. The host musters and marches (section 5), and **is said in red wherever the waiting claim was** (every arrival, the world map, the hall), with the days left, and as a notice wherever you are on the day it sets out and on its last day.
- **One function settles an assault, watched or not** (`src/sim/battle.ts`; the war's weights move here out of the summer's step, unchanged). When the host arrives and no player stands in the place, it is settled at once by those weights, as today.
- **When you stand there, it is fought** (`src/data/battle.ts`). The place is drawn as always; the host comes in by the gate of the road it marched, in waves; your militia and your wall's archers fight beside you (the allies' rules of Bone Call, widened to a second kind); it ends by section 5's rules. Every soldier you fell counts against the host. If you die (the death rule: a day, your last bed) or walk out, what is left of each side is settled by the weights.
- **A rest never sleeps past a host (the owner's guard, N142).** Whatever moves the clock by the party's own act while it stands in a place a host is marching on (a bed, a rest at your hall, a wait) goes through one function, which **stops the clock on the day the host reaches the gate**: you are woken, told why in red, and the battle begins. **Fable's pick, the same rule a step wider:** a walk or a ride that ends in that place on or after that day is stopped at the gate on that day if it set out before it (you arrive with the host, and fight); the day a death costs is cut the same way if your bed is there. A host is settled by the weights only when no player stands in the place at the moment it arrives. A test for each way the clock can jump.
- **What follows is what the weights already bring:** held (the claim rests six years, and the chronicle says who held it) or taken (looted, the kingdom's vassal).
- **Two sides, each a list of fighters:** so a squad you lead, a hired grunt or a commander's order can be added later without a new battle (N139; `docs/V3_PLAN.md`, 9.8).
- **The same battle, two more callers** (**Fable's pick**, question 2): a war's army bound for your home or your own settlement marches as a host, and so does a camp's raid on them. Every other army of the world stays a sum.
- **To see it without waiting a year:** the inspector gains SEND A CLAIM and SEND A HOST (rule B2), and the test room a scene, **THE SIEGE**.
- Tests in `tests/battle.test.ts` (a refusal launches and decides nothing; the host arrives on its day; away, the outcomes fall as they did before; present, a battle begins and always ends; every caller writes the same facts; nothing of a battle is left on a `Floor`; **sleeping, resting or waiting in a place a host marches on stops on the day it arrives, and the battle is fought**). The browser check gains a part `siege`.

### Piece 4. The Tower admits three (about 1 hour)

**BUILT AND PUSHED TO THE ALPHA, 2026-12-26.** How it works: `docs/HOW_IT_WORKS.md`, "The Tower's law". How it was checked: `docs/REVIEW_LOG.md`. **Where the build differs from the lines below (Fable's picks, `docs/DECISIONS.md`):** a party over three is refused whole (the gate does not choose who waits); the gate's screen says the law to everyone, in red to a party it bars. **All four wiki pages of piece 6 were written here** (the roads, a price on your head, a host at your gates, the Tower's law), each found by doing the thing once.

- **One number and one check** (`TOWER.partyMost` in `src/data/balance.ts`; asked where the gate is entered and where a pad leads up): more than three cultivators do not pass, and the gate says why in the world's words. Militia, soldiers and anyone who fights beside you in the overworld stay outside it.
- **Who counts (the owner, N141):** players, and from Phase 4 companions; Era 2's co-op is three too (D57 said two). A summoned skeleton is not a cultivator and does not count.
- A page in the wiki's THE WORLD; a test.

### Piece 5. An outlaw's camp, thin (about 3 hours; KEPT: the owner, N141, "small and gives a fun outlaw payoff right away")

**BUILT AND PUSHED TO THE ALPHA, 2026-12-26.** How it works: `docs/HOW_IT_WORKS.md`, "An outlaw's camp". How it was checked: `docs/REVIEW_LOG.md`. **Where the build differs from the lines below (Fable's picks, `docs/DECISIONS.md`):** the fire asks only a party that has no camp yet (for any other a beaten camp is broken at once, as before); walking away decides nothing; a new chief gets half of the camp's chest at once ("a fun outlaw payoff right away"); the band's takings put half their worth on your head; your band lets your home's carts by; the soldiers who storm it march for five days and are told in red.

- **Take over a camp you have beaten:** at its fire, break it (as now) or keep it. One camp a world, kept with the world like a deed.
- **What a chief has:** a bed there; the chest, where a chief's share of what the band takes waits for you; the band itself, a number that grows as camps do and keeps stopping caravans while you are away.
- **What it costs:** what your band takes is on your head with the kingdom it robs; kingdoms storm camps as they always have, and a storming is piece 3's battle, with you in it if you are there.
- **Not in Phase 3:** founding a camp on fresh ground, named recruits, raids you lead on a settlement. Those need Phase 4's hireable grunts.

### Piece 6. Closing the phase (about 4 hours)

**DONE, 2026-12-26.** The audit and what it found: `docs/REVIEW_LOG.md`, "Phase 3, piece 6". One rule was added by it, a Fable's pick: the last of a cart's people runs (`docs/DECISIONS.md`, "Phase 3: the end-of-phase audit").

- The wiki's THE WORLD gains pages (the roads and who walks them, a price on your head, a host and a siege, the Tower's law: **written with piece 4**); the testers' guide; `docs/HOW_IT_WORKS.md`; a pass over every number of section 5 with the test-room scenes; `npm run world:report`, `npm run world:soak`; the whole browser check.
- **The end-of-phase self-audit** by a fresh reviewer (N135): new sums and exploits, save and layers, every new picture. Medium and High faults are mended before the report.
- **Then the owner plays it: the first Soul Milestone.** A twenty-minute path is written into the guide: the two test-room scenes; then, in a world, a gate's "who passed", a wait beside a road, a robbery, a price on your head, and SEND A HOST from the inspector at a settlement of yours.

**All six together: about 26 hours of my working time, over several sessions.** Phase 2 was about 33. I will say at the start of each piece how long it should take; `/cost` shows the spend.

## 7. What the code will look like

| File | Layer (rule A5) | What it holds |
|---|---|---|
| `src/data/parties.ts`, `src/data/battle.ts` | data | the kinds of party as rows, guards, schedules, tolls, the price on a head; a host's soldiers, a militia, how a battle ends |
| `src/sim/parties.ts` | events and traces | the one shape of a party, where it is on a day, launching, arriving, being stopped, who passed |
| `src/sim/roads.ts` | events and traces | a road and its parties turned into a `Floor`; what a meeting writes back |
| `src/sim/battle.ts` | events and traces | an assault settled by the weights, or fought; two sides of fighters |
| `src/sim/wanted.ts` | events and traces | the price on a head, what it shuts, paying it |
| `src/sim/economy.ts` | settlements and economy | trade puts goods on the road and takes them off; what a place has heard |
| `src/sim/settlements.ts`, `src/sim/founding.ts` | settlements and economy | the summer's step and a refused claim hand an assault over; the season is handed the parties' step |
| `src/sim/travel.ts`, `src/sim/world.ts` | above | a walk that can stop; the `road` location; the Tower's three |
| `src/sim/inspect.ts`, `src/sim/atlas.ts` | reads all, writes nothing | parties on the map, their cards, the ticker |
| `src/game/menus/travelMenus.ts`, `marketMenu.ts`, `inspectorMenu.ts` | UI | the road's screen (walk, watch, wait, a meeting, a toll), word from the road, the inspector's new view |
| `tests/parties.test.ts`, `roads.test.ts`, `battle.test.ts` | tests | the rules above |

**Written so a land of the Tower could use it later (the owner, N140: "world/domain-agnostic where practical"):** a party, a road's meeting and a battle are handed the graph, the factions and the chronicle they live in, and never reach for the overworld from inside; nothing is keyed to "the 48 places" or to "two kingdoms"; every kind is a row of a table in `src/data`. Nothing is built for a land now.

**Shaped for Phases 4 and 5 (the owner's check, N141; `docs/V3_PLAN.md`, 9.16). Phase 3 builds only the rows it uses, and the shapes already have room for the rest:**

- **A party** is `{ id, kind, of, from, to, via, left, days, aim, cargo, gems, word, guards, level }`.
  - `kind` is the key of a row of `PARTY_KINDS` in `src/data/parties.ts`. A row says how the kind travels, what it may carry, who it stops and what it does on arriving. **A new kind is a new row**: `enforcers`, `thugs`, `couriers` and `envoys` later need no change to `src/sim/parties.ts`.
  - `of` is whose it is, as a `Ref` (the chronicle's own "who"): a settlement or a camp in Phase 3, a named NPC from Phase 4. Never a bare settlement id.
  - `aim` is what it is for and at what: a place (a caravan's market, a host's target) **or a `Ref`** (the party of players, later a person). A patrol that stops the wanted and a band of enforcers sent "to teach you manners" are the same aim with a different sender.
  - `word` is the words it carries, beside its goods: a caravan carries prices; a courier later carries an invite or a rumour.
  - What a party does on arriving is looked up by its kind (`trade`, `patrol`, `assault`, later `deliver`, `seek`): a table of small functions, never a chain of ifs on the kind's name.
- **A word** is `{ k, of, v, day }`: its kind (a row of `WORDS`), whom or what it is about (a `Ref`), its numbers, the day it was true. `Settlement.heard` is a list of them, the newest of each kind about each subject, pruned behind named constants (rule B5).
  - Phase 3 writes one kind: `prices` of a settlement.
  - **A Fame / Threat rumour of Phases 4 and 5 is another row**, about the party of players (`{ k: 'threat', of: the party, v: [how strong] }`), carried by the same `carryWord` and kept in the same list. A named NPC hears what the place he lives in has heard; his `perceivedPower` of you is read from it.
  - `WORDS` says for each kind how long it is kept and whether it is passed on from place to place (a price is not: only who went there knows it; a rumour is).
- **A battle** takes two sides, each a list of fighters with whose they are: hired thugs, a sect's master or a squad you lead join a side as rows.
- **Not built in Phase 3:** any of those later rows, any named sender, any rumour. A test adds a made-up party kind and a made-up word kind as rows only, and they must travel, arrive and be heard with no change to the rules' files.

Rules kept throughout: no rules in `src/game`; no `w.players[0]` shortcuts; all new state plain JSON, cleaned on load; all dice from the world's seed; everything lasting with the world, never on a `Floor`; `tests/bot.ts` and the browser check green on every commit (rule A6: the waystone between the home and the Tower stays free and instant, and no road stands between them).

## 8. Holes I see, each with what I would do about it

1. **A battle that is always won, or never.** A high-level player walks through level-3 soldiers; a new one cannot hold a gate at all. *Fix:* soldiers by the roads from home, like the wilds; the count by how far the host outnumbers you; the test-room scene to set them; and it is the first thing the owner's play is for.
2. **A battle that never ends, or ends unseen.** *Fix:* three endings and a clock (section 5), and a test that every battle ends.
3. **A host that arrives while you are in the Tower.** You are told when it sets out and on its last day, wherever you are, and the muster gives five days. Not told: nothing. *Fix:* the red line, as the owner asked for the claim (N130).
4. **Honest traders can serve a shortage late.** A caravan loaded by old word may arrive to a worse price. *Fix:* each end still judges by its own true prices (a seller's hold, a buyer's price on the day), so nothing is forced; the health lines of Phase 2 are the judge; if a line cannot hold, I say so before changing it.
5. **New gems from nowhere:** a carriage's strongbox, a bandit's toll paid to nobody, a camp's chest. *Fix:* the chest holds only goods that were really taken; strongboxes are few and small; a test holds an outlaw's best season under the same time in the Tower.
6. **Robbery with no cost when nobody lives to tell.** By design: it is what Phase 5's witnesses and rumours grow from. Said, not hidden.
7. **A price on your head must never lock a fighter out.** *Fix:* it never shuts a shop, a board, a healer, an inn or your home; a test walks a wanted player through the soft floor of Phase 2.
8. **Allies are new.** A militia that walks a town's streets, picks targets and does not block a gate is more than the skeletons do. *Fix:* the smallest step: they hold a line near the gate and the hall and strike what comes near; no orders in Phase 3.
9. **The world's long run.** Goods that take days to arrive, and can be lost, move every history. *Fix:* piece 1 is rules only, with the 1,000-year tests and the soak before anything is drawn.
10. **The browser check walks roads.** A bandit stopping its walk would fail it by chance. *Fix:* a test hook for a clear road, and one seeded meeting played on purpose.
11. **Saved in the middle of a road.** *Fix:* nothing is saved on a road's map; a save made there wakes you at the gate you left by.
12. **Words on the screen.** The road's screen, a meeting, the red line of a host: each photographed at its fullest by the browser check, every name through `Ui.fit`.
14. **Sleeping through your own siege** (the owner, N142). *Fix:* one function for every jump of the clock the party makes in a place under march; it stops on the host's day (piece 3).
13. **Cut from the brief's own Phase 3 to keep it lean** (question 8; approved by the owner, N141): arriving part way through a fight (its `t=3s`, `t=70s`, `t=120s`), Combat Marks by weapon and element, joining the bandits in a raid on a town. Each has a home in Phase 5.

## 9. Questions for the owner: ALL NINE ANSWERED ON 2026-12-26 (archive N141)

**The owner: "Approve all `Fable's picks` across Questions 1–9 of `docs/OVERWORLD_PHASE3.md`, with these explicit confirmations: Q6 (Piece 5 — Thin Bandit Camp Takeover, ~3 hrs): KEEP Piece 5 in Phase 3 (small and gives a fun outlaw payoff right away). Q7 (Tower Cap = 3): YES — `3` is the unified Tower cultivator cap for players + Phase 4 companions (and Era 2 co-op too, updating D57 from 2 to 3); summoned skeletons do not count." So each pick below stands as written, and question 7's last line is answered: three for players too.** The questions as they were asked:

1. **"Stand on your walls."** A wall today is the edge of the place with a gatehouse on each road. **Fable's pick:** you hold the gate; a wall gives a gate that must be broken and archers who shoot from it. Walking the wall tops is a second level of ground on every walled place: later.
2. **Which fights are live.** **Fable's pick:** the host of a refused claim, and any war army or bandit raid bound for your home or your own settlement. Every other army stays a sum until the commander's work. (Every army as a marching party is about 3 hours more and moves every world's history a little.)
3. **When you are not there.** **Fable's pick:** a host that arrives without you is settled by the old weights, and you find the outcome. No arriving in the middle.
4. **What robbing costs.** **Fable's pick:** a price on your head with that kingdom, only if someone got away; it shuts its carriage posts and ledgers and sets its patrols on you, never its shops.
5. **How a road is walked.** **Fable's pick:** still a quick jump, which stops only when someone stops you or when you chose to watch or to wait; a hired carriage can be stopped too.
6. **Your own bandit camp.** **Fable's pick:** the thin take-over of piece 5, last, and the first thing cut if the phase runs long. Or leave it whole for Phase 4's grunts.
7. **Who counts toward the Tower's three.** **Fable's pick:** players, and Phase 4's companions; summoned skeletons do not. D57 said co-op "scaled for two": is three the new number for players too?
8. **What waits.** **Fable's pick:** Combat Marks, arriving part way through a fight, and joining the bandits go to Phase 5; "who passed" stays, thin.
9. **Honest traders and famine.** **Fable's pick:** caravans go by what their town has heard; the far food for a place in a famine stays as it is (the hungry send word).

## 10. What is not in Phase 3

Named people, hiring, talking, companions, schools, residents, interiors (Phase 4). Standing beyond the price on a head; beliefs, rumours you can plant or stop, witnesses, schemes, Social Action Cards, venues, Merchant Guilds, speculation (Phase 5). Combat Marks and reading tracks; arriving part way through a fight; joining a raid. Armies you lead; every army of the world on the map. Walking wall tops. Weight in the pack; hostages; enemies who yield. Founding a camp on fresh ground; named bandits. NPCs armed by the Tower trade. Trials that open the Tower's lands; the Fate Prelude. The five-outcome defeat table (from Phases 4 and 5: in Phase 3 every lost fight is a day and the bed). Enforcers, thugs, couriers and rumours of you (rows for Phases 4 and 5). Anything of the queue after the Heart Check (`docs/ROADMAP.md`), and anything built for a land of the Tower.

## 11. When Phase 3 is done

- Everything in section 2 can be done in the game on the alpha.
- `npm test` (with Phase 2's economy lines and the new ones over 50 and 1,000 years), `npm run world:soak`, the build and the whole browser check pass, and the automated player still climbs all five lands and ascends.
- A fresh reviewer has audited it, and what it found is mended or said (`docs/REVIEW_LOG.md`).
- The testers' guide, the in-game wiki and `docs/HOW_IT_WORKS.md` describe it; `docs/worlds/` is printed again.
- **The owner has played the road and the siege** and said whether the combat stakes are there. Then the question of web-page text panels (rule B6), and the plan for Phase 4.

## 12. THE PHASE 3 SOUL MILESTONE: built, audited, PLAYED BY THE OWNER (2026-12-26, archive N144)

**THE OWNER PLAYED IT (N144). The rules of the world stand; the fights do not pass.** THE ROAD: AN AMBUSH "felt like a second-week high school comp-sci class project ... not even as good as a single fight on a Tower floor". **Next was to be `docs/OVERWORLD_PHASE3_5.md`, the combat overhaul; the owner cancelled it the next day (2026-12-27, N145) for `docs/OVERWORLD_CONTINUOUS.md`, one continuous walkable world, which waits for the owner's go.** Of what is owed below: **3 is answered in part** (the last of a cart's people runs: "a great mechanic — keep it!"; too fast or too slow is still to ask); **1, 2 and 4 to 6 stand.** All of it waits until the continuous world has been walked. What follows is as it was written before the play.

All six pieces are on the alpha. Sections 2 and 11 hold but for their last line: **the owner has not played it yet.**

**The twenty-minute path** is at the top of the guide's news ("The roads, the host and the camp"): the test room's THE ROAD: AN AMBUSH and THE SIEGE; then, in a world, a road gate's "who passed" and a wait beside the road, a robbery, the price it puts on your head, and SEND A HOST from the inspector with a night's sleep at home until it arrives; if there is time, a bandit camp kept and held.

**Owed to the owner after the play (each is in `docs/DECISIONS.md` under its piece):**

1. *Is the home's defence too easy, about right, or too hard* for the character you played? (A soldier's level follows the place, 1 at a quiet home. It could follow the defender instead.)
2. *Did the militia feel like help?* (A town's 12 break a small host by themselves; a village's 6 cannot.)
3. *The last of a cart's people runs* (added by the audit, a Fable's pick): should he, and is he too fast or too slow to catch?
4. *Is a chief's share worth the price on your head?* (It is small on purpose: about 300 gems' worth at a big camp's fire at most, against 13,000 for a climb of the first land.)
5. *The picks of pieces 2 to 5,* to confirm or change: the toll is a fifth of your gems; a price is twice what you took and shuts only the carriage post and the ledger; a refused claim's host waits a day at the gate for you; a battle you leave is settled with what still stood; a beaten camp waits at its fire; half the band yields; soldiers march on your camp and it is cleared if you are away.
6. *Known and left:* the roads carry a third less than Phase 2's trade; one place can stay short of one good for the whole of a 10,000-year run; a battle starts over if the game is loaded in the middle of it; a price your own band raises never lapses while the band works.

**Then:** the plan for Phase 4, with questions 64, 65 and 69 to 87 of `docs/V3_PLAN.md`, 9.5. Its piece 0 is the save's move to `IndexedDB` with `.daotower` files, and rule B6 is already answered, Hybrid (the owner, 2026-12-26, archive N143; `docs/V3_PLAN.md`, 9.17).
