# The overworld, Phase 3.5: overworld combat as good as a Tower floor (the plan)

> **CANCELLED BY THE OWNER, 2026-12-27 (archive N145: "CANCEL `docs/OVERWORLD_PHASE3_5.md` (do NOT build the 5 separate ambush mini-arenas)!"). SUPERSEDED BY `docs/OVERWORLD_CONTINUOUS.md`: one continuous, chunk-streamed walkable world. NOTHING OF THIS PLAN WAS BUILT, AND NOTHING IS TO BE BUILT FROM THIS FILE.** It is kept as the record (nothing is ever deleted).
>
> - **What stands:** the bar itself (standing rule D, still locked). Its five lines (section 2 below) now live in section 5 of the new plan, read on open land.
> - **What the new plan carries over** (the owner, N145: "Keep the good combat/UX lessons from Phase 3.5"): ground loot with clear words, live moving convoys and the fleeing witness on real roads, a clean battle strip. The five ambush grounds become natural ambush places on the real roads.
> - **What is queued, not cut** (question 6 of the new plan): roles and formations, captains with told moves, the opening strike from hiding, a siege in named waves, a town dressed for battle, a camp behind a palisade.

Written 2026-12-26 by Fable at the owner's word, after the owner played Phase 3 (archive N144: "write a crisp, focused plan **`docs/OVERWORLD_PHASE3_5.md`** (2–3 tight pieces — do NOT rebuild Phase 3's sim/economy/party rules, ONLY overhaul the **combat arenas, enemy choreography/mini-bosses, loot feel, and battle HUD clarity**!)"). **NOT APPROVED YET, AND NOTHING OF IT IS BUILT. This is the one stop: the owner and the outside reviewer read it; the go is "Go on Phase 3.5 Autopilot!".** Then its three pieces are built straight through on the alpha, audited, and the owner plays the road and the siege again (`CLAUDE.md`, "How a phase is run"). Where it chooses something the owner did not say, it is marked **Fable's pick** and can be changed by a word. Every number is a first guess.

**Why, in the owner's words (N144):** THE ROAD: AN AMBUSH "felt like a second-week high school comp-sci class project. It was weak, flat, and boring — not even as good as a single fight on a Tower floor, and I would never want to do it twice": "A flat empty green rectangle with 2 frozen guards sitting beside a motionless cart waiting to be bonked"; "Zero actual *ambush* terrain, cover, chokepoints, surprise opening strike, formation choreography, or combat punch"; "Looting felt weird and disconnected".

## 1. What Phase 3.5 is, in one paragraph

Phase 3 made the world's roads, robberies and sieges true: the right people stand there, the right goods move, the right price lands on your head. It did not make them good to fight. Phase 3.5 changes **only the fight itself**: the ground it is fought on (five ambush grounds matched to the road's land, a town dressed for battle, a camp behind a palisade), who you fight and how they move (shields in front, archers behind, a captain with told moves; a siege in named waves that ends with its captain), and what you see when you win (a cart that breaks open and spills what it really carries, words that say where it went, one clean strip at the top of the screen). **Who is on a road, what a cart carries, what a robbery costs, how a host marches and what the chronicle writes are not touched.**

## 2. THE BAR (LOCKED by the owner, N144)

> **"Overworld combat (road ambushes, tolls, sieges, camp raids, duels) MUST be as good as a Tower floor — if not better."** "Never ship flat unit-test-fixture rectangles with frozen placeholder sprites for playable combat!"

So that it can be checked and not only felt, **every playable overworld fight must pass these five lines** before it is pushed (the tests hold the first two; the audit and the pictures hold the rest):

| | The line | How it is checked |
|---|---|---|
| 1 | **Ground:** full cover, low cover, at least one chokepoint, and a second way round it. **No lawn:** no open patch of 8 by 8 tiles anywhere on a fight's ground | a test reads every arena |
| 2 | **People:** three roles or more in a fight of four or more, and a leader with at least three told moves. Nobody stands frozen: everyone has something to do before steel is drawn | a test, and the pictures |
| 3 | **An opening:** the fight starts with a beat you see and hear (an ambush sprung, a horn, a line forming), never with people simply turning hostile | the audit plays it |
| 4 | **A payoff you see:** what you win falls on the ground, and words say what it is and where it went | the pictures |
| 5 | **A clean screen:** one strip says how the fight stands, and nothing lies over anything | the browser check, at the fullest |

Duels are not built yet (Phases 4 and 5): the bar binds them when they are.

## 3. What you will be able to do when it is done

1. Lie in wait, and when a convoy comes **spring the ambush**: you start hidden in the brush above a convoy halted at a felled tree, pick your target, and your first blow from hiding is an opening strike.
2. Fight on **five different grounds** by the land the road crosses: a Wooded Pass, a Rocky Canyon, a River Bridge, a Marsh Causeway, a Sunken Lane. Use the boulders, logs, wagons and water in each.
3. Watch guards **snap into a formation** at the first blow: shields between you and the wagons, archers falling back behind them, a **Caravan Master** in the middle with moves you can read and answer.
4. Be stopped by bandits who are really in ambush: the one who asks the toll stands in the road, and the brush on both banks is not empty.
5. See the last guard **run for the gate on his captain's order** while the captain still fights you, and choose whom to chase (the owner, N144: the fleeing witness is "a great mechanic — keep it!").
6. **Break a wagon open** and see crates, sacks and gems burst onto the road, pick them up, and read `+10 ORE → PACK (sell at a Market Board)` and `+85 GEMS`.
7. Hold a town against a host that comes in **named waves** through barricaded streets, with your militia on the barricades and your wall's archers loosing together over them, until **the Siege Captain takes the field himself**.
8. Storm a bandit camp that is a place: a palisade, a gate, archers on platforms, a way round the back.
9. Read one strip at the top of the screen in every such fight, with nothing lying over it.
10. Try all of it from the TEST ROOM in a few minutes, each ground included.

## 4. What is NOT touched (the owner: "do NOT rebuild Phase 3's sim/economy/party rules")

| Stays exactly as built | Where |
|---|---|
| Parties on the roads, caravans and what they carry, bands, patrols, carriages, word of prices | `src/sim/parties.ts`, `economy.ts` |
| **How many people a party puts on the ground** (a meeting is the party's own numbers) and how strong they are by the roads from home | `fightersOf`, `roadLevel` |
| When a walk is stopped, lying in wait, the toll, the truce when you step out in front of somebody | `src/sim/travel.ts`, `roads.ts` |
| What is written back when you leave a road, and the price on your head: only if somebody lived to tell | `noteRoad`, `witnesses`, `setPrice` |
| How big a host is, its march, the rest that never sleeps past it, the 20 seconds on the square, the six minutes, and what the weights and the chronicle are told | `launchHost`, `passTime`, `settleSiege` |
| A camp's size, its chest, keeping one, what the life remembers of a wild place | `src/sim/wild.ts`, `outlaw.ts` |
| The save (version 15, no new saved field: a ground is made from the road's land and the world's dice each time) and `WORLDGEN.version` (8) | |
| The Tower. None of the new enemies or grounds goes into it (its own pass is in the queue) | |

Three rules of a fight do change, and each is a question in section 9: **when a wagon can be opened** (question 3), **who runs** when a captain leads (question 5), and **what ends a siege** (question 4).

## 5. What stands today (checked against the code and the pictures, 2026-12-26)

- **The road's ground** (`buildRoad`): 32 by 16 tiles, about one screen. A straight road, wagons on the verge, a few trees kept well away from the middle. No cover, no chokepoint, nowhere to hide.
- **Its people** (`populateRoad`): set on a grid beside the wagons, two in three a blade and one an archer. **While the truce holds, nobody is moved at all** (the step that moves enemies is skipped): that is the "frozen guards". When steel is drawn each one simply chases you.
- **A leader** exists only for a patrol and a stronghold's band, and is an ordinary "fanner" with four times the health: no move of his own.
- **Loot** (`robWagon`): E at a cart once nobody guards it puts the goods straight into the pack and writes one line. Nothing falls, nothing is seen.
- **A siege** (`src/sim/siege.ts`): four soldiers every nine seconds from one gate, every third an archer, walking to the square of an unchanged town. The militia stands in a ring round the square. The captain is the very last soldier of the count: **in a host of 20 he cannot enter before eight are down, and ten down ends the battle.** He is barely met.
- **The screen:** the battle's line is drawn over the names of buildings (TOWN HALL, HEALER, STORAGE show through it); every militiaman carries the word "militia", so twelve of them are a heap of words; townsfolk keep strolling through the fight.
- **A bandit camp** is one picture in a lot with the band standing in a ring round it.
- **What is already there to build with:** walls and boulders (stop shots), low cover (stops walking, shots fly over), water (the same), solid props (a wagon is one), circles that warn before they strike, shockwaves, parries, a kick that staggers, pickups that burst out and fly to you, and **the Tower's own letter-pictures for hand-drawn places** (`src/data/areas.ts`). No new kind of tile is needed.

## 6. The pieces, in the order they would be built

Each piece ends committed and pushed to the alpha with the tests, the build, and the browser check's parts for the screens it changed, their pictures looked at. Times are my working time and are estimates.

### Piece 1. The ground (about 7 hours)

- **Five ambush grounds, hand-drawn** as letter-pictures in a new table (`src/data/arenas.ts`), 44 by 24 tiles (a little over a screen and a half each way). Laid by `src/sim/roads.ts`, still the only file that makes a road's map. Each is mirrored east to west by the road's own dice, and its loose scenery is scattered inside ground the picture marks for it, so two meetings on one road do not look the same.

| Ground | For the road's land | The chokepoint | Cover | Where you hide |
|---|---|---|---|---|
| **Wooded Pass** | forest | the road bends between two stands of old trees | trunks, a line of fallen logs | thick brush on both banks, a rise above the bend |
| **Rocky Canyon** | ridge, pass | a cut four tiles wide between rock walls | boulders on the road itself | a ledge over the cut, reached by a goat track behind the rocks |
| **River Bridge** | river crossing | a bridge three tiles wide, and a narrow ford upstream | the bridgehead posts, a toll hut | reeds on both banks |
| **Marsh Causeway** | marsh | a raised way three tiles wide through bog | a sunk cart; bog that arrows cross and feet do not | reed beds, two spits of firm ground off the causeway |
| **Sunken Lane** | plain, valley | a hollow road between hedgebanks and field walls with gaps | field walls, haystacks, an overturned farm cart | standing corn in the fields above the lane |

- **Every ground marks the same spots**, so the rules never ask which ground it is: **the block** (a felled tree, a rockfall: where a convoy is stopped), **wagon stands** behind it, **posts by role** (front, rear, flank, leader), **hiding spots** (brush and the vantage), the two gates. Phases 4 and 5's planned heist ("Set Up") places its people on these same spots: nothing here is built for it, and nothing will need undoing.
- **Three ways a meeting starts, each on the same ground:**
  - **You lay in wait and spring it** (new: the SOMEBODY COMES screen gains "**Spring the ambush**" beside "Step into the road" and "Let them pass"). The convoy is halted at the block, two guards heaving at the tree, sentries pacing the column. You start in the brush. They have not seen you.
  - **You stepped out, or met them on a walk:** the truce, as today, with the people in travelling order and alive (they turn to face you, hands on hilts, archers nock).
  - **They stopped you** (bandits, or a patrol if you are wanted): you stand at their block. The asker is in the road; a band's archers are on the vantage and its blades in the brush, and the brush moves, so it is fair. A patrol does not hide: it stands in its line.
- **The opening strike (Fable's pick, question 1):** your first blow on somebody who has not seen you does two and a half times its harm, and everyone within four tiles of him is caught off guard for a second and a quarter. Walk out of cover in their sight first, and there is no strike: they form up and it is the truce you know. It holds for anybody unaware in the overworld (a camp's sentry too), and nowhere in the Tower.
- **A town dressed for battle.** When a host is at the gate (`Settlement.siege`, which the world already holds), `src/sim/nodes.ts` builds the place in battle dress, as it already builds it again after a sack: **an outer barricade** a few tiles inside that gate with one gap, **an inner barricade** before the square with two, the ground between them cleared as a killing ground, the stalls shuttered, **the townsfolk indoors**. Barricades are low cover: nobody walks through them, and **arrows fly over them, yours and theirs**. A walled place gets a platform for its archers on each side of the killing ground. When the battle ends the place is built as it was.
- **A camp behind a palisade.** A bandit camp in the wilds (and your own) is laid from two pictures in the same table, a camp's and a stronghold's: a palisade with a gate and a broken stretch round the back, platforms for its archers, tents as cover, the fire and the chest in the middle. The band stands at its posts by role instead of in a ring. How many stand there, and what the life remembers of them, is unchanged.
- **Tests** (`tests/arenas.test.ts`): every ground is walkable gate to gate by a body as wide as the biggest enemy; every marked spot can be reached; every ground passes line 1 of the bar, the "no lawn" rule included; a town in battle dress keeps a way from each gate to the square and the home's clean way to the Tower Gate (rule A6); a place is the same before and after a battle.

### Piece 2. The fight (about 9 hours)

- **Roles, as rows of a table** (`src/data/formations.ts`: for each kind of party, in what order its people take which role). The count on the ground is still `fightersOf`'s.

| Role | Who | What he does | Your answer |
|---|---|---|---|
| **Shield** (the front) | new: Road Guard Shieldman, Shieldbearer (a soldier) | holds a line between you and what he guards; stops shots and blunts blows from the front; a told shield bash | go round (every ground has a second way), **kick him** (the shield is knocked wide for a second and a half), parry the bash, strike from behind |
| **Archer** (the rear) | the archers there are | holds a post behind the shields or on the vantage; a line on the ground shows each shot before it flies; gives ground from post to post | reach him, or put cover between you |
| **Blade** (the flank) | the guards, soldiers and cutthroats there are | goes wide round the cover to come at your side | parry the lunge, as in the Tower |
| **Bruiser** | the Bandit Bruiser there is | a band's front instead of shields | as in the Tower |
| **Captain** | new moves: Caravan Master (new), Captain, Bandit Chief, Siege Captain (new) | a mini-boss: below | below |

- **Before steel is drawn, people do things:** sentries pace, two work at the block, the leader walks the column. In the truce they watch you. This is a small step of its own for a road in truce, so the Tower's enemies are not touched.
- **"TO ARMS!":** at the first blow a shout and a beat of a second in which the line forms: shields step between you and the wagons, archers run to their posts, blades break for the flanks. A sprung ambush gets its opening strike inside that second.
- **The captain: one new behaviour with told moves** (a new file, `src/sim/captains.ts`; which moves a row has are numbers in `src/data/enemies.ts`). About the health he has today (80, four times over as a champion): **what changes is what he does**, not how long he takes. His name and health are on the battle strip. He drops a piece of gear, always, as a champion does.

| Move | The tell | The answer |
|---|---|---|
| **Shield Rush** | he lowers the shield and a lane lights along the ground | step aside: **if he hits a boulder, a log or a wagon he is dazed**, as the Tower's tyrants are by a wall |
| **"LOOSE!"** (the called volley) | he raises his sword; circles mark where his living archers' arrows will land | leave the circles. **Kill his archers first and he has no volley** |
| **Cleaving Sweep** | a wide arc flashes before him | parry it: he is stunned |
| **Rally, at half health** | a war cry | his people near him are faster for a while and the shields re-form on him; he strikes more often |
| **"GO! TELL THEM!"** (a Caravan Master only) | he points at the gate | the last of his people runs to tell, while he still stands in your way (question 5) |
| A Bandit Chief has instead of the Rush: **a firepot** (a circle, then a burning pool) and, at half health, **a whistle** | | two of the band who lay hidden come out of the brush. They are the band's own people, counted from the start: the meeting is still the party's numbers |
| A Siege Captain has also: **"BREAK THE LINE!"** | a great circle where he will come down | get out of it: the blow throws back everyone in it and smashes that stretch of barricade open |

- **Who has a captain on the road (Fable's pick, question 5):** a caravan of four guards or more (a load worth robbing) has a Caravan Master as one of its count; a village cart and a carriage have none; a patrol has its Captain and a stronghold's band its Chief, as now.
- **The witness, kept and made a scene (the owner, N144).** His rule stands (`stepRoadFight`). What is added: he shouts, he is marked, the strip counts his tiles to the gate, and every ground's road to the gate is a real run through the chokepoint with a shorter way for you across the rough.
- **A siege in waves** (`src/sim/siege.ts`; the host's size and level are `hostOf`'s, unchanged). Each wave is named on the strip and comes with a horn, when the last one is nearly spent or after 25 seconds, with a breath of six seconds between:
  1. **THE VANGUARD:** shields and blades, for the outer barricade.
  2. **THE BOWMEN:** archers behind a pair of shields. They stop at the outer barricade and shoot over it at whoever holds the inner one.
  3. **THE STORM:** blades at every gap at once.
  4. **THE CAPTAIN TAKES THE FIELD (Fable's pick, question 4):** when half the host is down the rank and file waver and fall back to the gate, and the Siege Captain comes through it with two shields and his banner. **They break when he falls.** A host with nobody to lead it (a plain camp's raid) breaks at half, as now. A small host (a raid, a host of eight) is two waves and then its leader.
- **Your side, with the same numbers as now:** the militia holds the gaps of the barricades instead of a ring round the square, and **a militiaman within five tiles of you is struck back half as often** (they hold where you hold: Fable's pick). The wall's archers loose **together**, every four seconds on a call, into the killing ground: so the place to fight is at the barricades, where they can see, and a square you fall back to is a square without them.
- **A camp's alarm:** a sentry on a platform who sees you blows a horn and the camp comes; come in by the broken palisade unseen and the opening strike is yours.
- **Tests** (`tests/formations.test.ts`, and more in `roads.test.ts`, `battle.test.ts`): each of the three starts; a meeting is still the party's numbers, hidden ones included; the opening strike only on the unaware and never in the Tower; a shield stops a shot from the front and not from behind; every captain's move can be answered (a circle can be left in its warning time by a walking player); every battle still ends, and a led host's captain is always met; what `settleSiege` and `noteRoad` are told is what they were told before, for the same deaths.

### Piece 3. The payoff: loot, the strip, the close (about 6 hours)

- **A wagon breaks open.** It has a lock with health (three good blows; E does it too once nobody guards it). The boards fly and what it carries bursts onto the road and rolls to rest: **crates of ore, sacks of food, bundles of wood, caskets of luxuries**, ten to a piece at most, and a strongbox's gems as gems. **It is the cart's real load, piece for piece.**
- **Picking it up says what happened.** The first of each good: `+10 ORE → PACK (sell at a Market Board)`; after that `+10 ORE`; gems `+85 GEMS`; and when the pack is full, `PACK FULL: 20 ORE stays on the road`. The words are the game's own names, through `Ui.fit`.
- **The goods leave the cart when you pick them up, not when they fall:** what you leave on the road is still the caravan's, and goes on with it, as what your pack had no room for does today. Nothing is made and nothing vanishes: Phase 3's own test.
- **"Occasional guard/merchant gear or materials" (the owner, N144; Fable's pick, question 6):** the captain's gear, always. And one cart in four carries **a merchant's lockbox**: a piece of gear or a few materials of the kind that caravan's own town sells, worth at most 15 in 100 of the load. It counts toward the price on your head like the rest, and the outlaw's yardstick test still holds a season of robbing under the same time in the Tower.
- **THE HAUL:** the strip keeps a running count while you loot, and as you leave the road one card says what you took, what it is worth at the usual prices, and what it cost: "Nobody lived to tell", or the price now on your head and whose.
- **A camp's chest** spills the same way, with the same words.
- **One battle strip for every overworld fight** (a road, a siege, a camp), in a band of its own under the top of the screen: who they are; how it stands (the wave and its name, how many still stand, a witness's run); the captain's name and health; your side as two counts (MILITIA 9 of 12, ARCHERS 4). **While it is up, the names of buildings and stalls beneath it are not drawn; no militiaman carries a word** (a small green mark and a health pip when hurt); the rank and file of the host show a health bar only when hurt; the line in the top right corner does not repeat it.
- **The test room:** THE ROAD: AN AMBUSH (sprung, with a Caravan Master), THE ROAD: A TOLL, THE SIEGE (a walled town, so the archers are there) and a new **THE CAMP: A RAID**; and a rule on its pause screen, **NEXT GROUND**, that plays the road scenes on each of the five in turn.
- **The close:** the browser check's parts `road`, `siege` and the wild camp played again, **every changed screen photographed at its fullest** (twelve militia, four archers, twelve of a host and its captain, the longest names) **and looked at**; the testers' guide with a new playtest path; the wiki's pages on the roads and the host; `docs/HOW_IT_WORKS.md`; `npm run world:soak` once, to show the world's rules did not move.
- **The self-audit by a fresh reviewer** (given the code and the pictures, not the conclusions): exploits (loot from nowhere, a fight that cannot end, a wagon robbed without cost), layers and `w.players[0]`, every picture, **and the five lines of the bar, fight by fight.** Medium and High faults are mended before the report.
- **Then the owner plays it: the road and the siege again.** That is the gate to Phase 4's plan.

**All three together: about 22 hours of my working time, over a few sessions.** Phase 3 whole was about 26. I will say at the start of each piece how long it should take; `/cost` shows the spend.

## 7. What the code will look like

| File | Layer | What it holds |
|---|---|---|
| `src/data/arenas.ts` (new) | data | the five ambush grounds, the barricades of a battle dress, the two camps, as letter-pictures with marked spots |
| `src/data/formations.ts` (new) | data | for each kind of party: which role each of its people takes, and where; the waves of a siege |
| `src/data/enemies.ts`, `roads.ts`, `battle.ts` | data | the new rows (two shields, Caravan Master, Siege Captain), the captain's moves, the opening strike, a wagon's lock, the waves' numbers |
| `src/sim/roads.ts` | events and traces | lays a road's ground from a picture; the three starts; a wagon that opens; goods that leave the cart when picked up |
| `src/sim/nodes.ts` | places | a town's battle dress; a camp's palisade |
| `src/sim/formations.ts` (new) | combat | holding a line, a post, a flank; what people do before steel is drawn |
| `src/sim/captains.ts` (new) | combat | the captain's behaviour and the shield's |
| `src/sim/siege.ts`, `wild.ts` | events and traces | waves, the captain's entrance, where the militia stands; a camp's posts and its alarm |
| `src/assets/` | pictures and sound | the new people, crates and sacks, barricades, a palisade, brush, a horn |
| `src/game/hud.ts`, `GameScene.ts`, `menus/travelMenus.ts` | UI | the battle strip, the words over loot, THE HAUL, "Spring the ambush" |

Rules kept: no rules in `src/game`; no new `w.players[0]`; all dice from the world's seed; nothing lasting on a `Floor`; kinds are rows of tables, and nothing asks a party for its kind's name or a ground for its own; `tests/bot.ts` and the browser check green on every commit.

## 8. Holes I see, each with what I would do about it

1. **"As good as a Tower floor" cannot be proved by a test.** *Fix:* the five lines of section 2 (two of them tests), the audit judging each fight against them from pictures, and the owner's play as the only real judge. I will say plainly in the report what I think still falls short.
2. **A harder road for a new life.** Shields and a captain at level 1 beside your home are more than two guards were. *Fix:* levels stay as they are; a village cart has no captain; the test-room character must win the ambush in one to two minutes with health to spare, and a level-1 life must be able to rob a village cart. If that cannot hold, I say so before changing a Phase 3 number.
3. **Twelve soldiers and a two-tile gap is a traffic jam.** *Fix:* no gap under three tiles; the walk test of piece 1 uses the widest enemy; a wave is sized to its gaps.
4. **A siege you must end by beating a mini-boss could be a wall for a weak life.** *Fix:* the six minutes still end it in your favour; the militia and the archers strike him too; his level is the host's plus two, as now. It is question 4 because it is the one change that makes a battle harder to win.
5. **Opening a wagon in the middle of the fight** lets a quick player grab and run. *Fix:* that is a choice with its price already built: the guards live, they tell, and the price is twice what you took. Question 3.
6. **New things from nowhere** (a lockbox). *Fix:* capped, counted in the price, and held by the yardstick test. Or left out: question 6.
7. **The automated checks walk these screens.** *Fix:* the browser check's `road` and `siege` parts are rewritten with the pieces, on a seeded world; the clear-road switch stays.
8. **Three ways to start one meeting** is three ways to get a state wrong. *Fix:* a test for each, and for leaving and dying in each.
9. **Battle dress must never trap anybody.** *Fix:* the walk test, and the home's way to the Tower Gate inside it.

## 9. Questions for the owner (each with Fable's pick; a word changes any of them)

1. **The opening strike.** **Fable's pick:** two and a half times the harm on your first blow from hiding, and those within four tiles caught off guard for a second and a quarter; only on the unaware, never in the Tower. Bandits who ambush you get no bonus harm: their gain is where they stand.
2. **Is the convoy halted, or does it roll in?** **Fable's pick:** halted at a felled tree and alive (pacing, heaving, watching), which is how a cart is stopped. Wagons that roll in and stop where they are struck are about three hours more and the riskiest part of the ground; they fit Phase 5's planned heist better.
3. **Can a guarded wagon be broken open?** Today a cart can be emptied only once nobody guards it. **Fable's pick:** yes, once steel is drawn, by blows on its lock: it gives the guards something to defend and you a grab-and-run, paid for by the witnesses you leave.
4. **What ends a siege.** Today: half down, or the captain. **Fable's pick:** at half down the Siege Captain takes the field, and they break when he falls (or after the six minutes, as now). Or keep today's rule and bring him in with the third wave, where a careful player may never need to face him.
5. **Captains on the road, and who runs.** **Fable's pick:** a Caravan Master for caravans of four guards or more; none for a village cart or a carriage. And the runner is **the last of the rank and file, sent by his captain while the captain still fights**: a captain never runs.
6. **Gear and materials from a cart.** **Fable's pick:** the captain's gear always; a merchant's lockbox on one cart in four, worth at most 15 in 100 of the load, counted in the price on your head. Or the captain's gear only, and nothing that the world did not already hold.
7. **How many grounds.** **Fable's pick:** five for the seven lands (ridge and pass share the canyon, plain and valley the lane), each mirrored and re-scattered. A sixth and a seventh are about an hour each, later.

**Phase 3's own owed questions** (`docs/OVERWORLD_PHASE3.md`, section 12) wait for the play of Phase 3.5: 1 and 2 (the home's defence, the militia) are asked of the new siege; 3 is answered ("keep it!"; too fast or too slow is asked then); 4 to 6 stand.

## 10. What is not in Phase 3.5

Anything of section 4. Named people, talking, banter in a frozen fight, companions and hired grunts (Phase 4). **The planned heist** (Scout, Plan, Recruit, Set Up, Execute, Fallout) and the Thieves' Guild (Phases 4 and 5: it is added on top; **the spontaneous ambush stays doable at any time**, the owner, N143 and N144). Duels. Wagons that roll; hostages; enemies who yield; weight in the pack. Orders to the militia, squads you lead, the host striking the militia by its own blows, anything burning. Walking wall tops. Meeting a host on the road. A sixth and seventh ground. Any of the new enemies or grounds in the Tower. Any change to a price, a level, a party or the save.

## 11. When Phase 3.5 is done

- Everything in section 3 can be done on the alpha, and every fight there passes the five lines of section 2.
- `npm test`, the build, `npm run world:soak` and the browser check's parts for every changed screen pass, their pictures looked at; the automated player still climbs all five lands and ascends.
- A fresh reviewer has audited it against the bar, and what it found is mended or said (`docs/REVIEW_LOG.md`).
- The guide, the wiki and `docs/HOW_IT_WORKS.md` describe it.
- **The owner has played the road and the siege again and said whether they are as good as a Tower floor.** Then what Phase 3 still owes, one at a time, and the plan for Phase 4.
