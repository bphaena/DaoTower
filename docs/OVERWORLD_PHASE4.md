# The overworld, Phase 4: named people, schools and hands for hire (the plan)

Written 2026-12-27 by Fable at the owner's word (archive N148: "Fresh Phase 4 planning kickoff (docs-only pass — do NOT start coding yet; stop once with `docs/OVERWORLD_PHASE4.md` for our review!)"). **THE GO IS GIVEN (the owner, N149, 2026-12-27): every pick of section 10 approved, with four changes (section 0), FOR HALF A ONLY: pieces 0, 1, 2 and 3. Pieces 4 to 7 and the self-audit wait for the owner's next word.** Where it chooses something the owner did not say, it is marked **Fable's pick**. Every number is a first guess. The blueprint it is cut from: `docs/V3_PLAN.md`, 9.14 to 9.17 and 9.20.

## 0. The owner's go, and what it changed (N149, 2026-12-27)

"Approve all `Fable's picks` across Questions 1–14 WITH these four clean adjustments". Each is carried into the sections below, marked N149.

1. **No Technique Table in Phase 4.** "defer the 3-slot Technique Table to the Post-Heart-Check Combat & Technique Pass ... so all techniques are built together when we next touch combat." **Kept, all of it:** "Piece 5's Schools, Dojos, Sects, Ascetic Caves, Knight Orders, Masters, Ranks, Trials & `Kingdom↔Sect` Patronage". A master's **Learn Technique** answers with the owner's honest line: **"Techniques are not yet added — coming in the combat pass"**.
2. **Twenty ties a person, not four** ("`kin` + social ties, still strictly `O(N)` with zero `N×N` all-pairs loops!"), "so Kings, Sect Masters, and rich merchants never run out of relationship slots in Phase 5."
3. **Parley is `V`** ("Voice/Parley"; **moved to LEFT ALT by the owner, N152, 2026-12-28**: V stayed a bind key). "Do **NOT** overload `T` (active weapon-set swap)."
4. **Log only, not built in Phase 4:** three to five real paths to ascension, and the overworld's "Wild Lands" (`IDEAS_6.md`, section 28; `docs/V3_PLAN.md`, 9.21).

**The go is for half A:** "Build **Pieces 0, 1, 2, and 3** straight through on `alpha` (do NOT promote to `beta`) ... **STOP after Piece 3 pushes**, report your status and point us to `people:report`". Half B (pieces 4 to 7 and the self-audit) is launched by the owner after they and the outside reviewer have looked at the web-page screens and read the dialogue samples.

**One reading of mine, said plainly:** the owner's list for piece 0 names "Wiki/Feedback/Ledger", so the Town Hall's ledger moves onto the web-page layer in piece 0 (the plan had it in piece 4); piece 4 only adds the staff to it.

## 1. What Phase 4 is, in one paragraph

Today the world has kingdoms, prices, roads and armies, and nobody in it has a name. After Phase 4 it has **people**: a king and his heir, a sect's master, the innkeeper of your home, the smith's daughter, each with a post, a family, a temper and something they want, living and dying by the world's seasons whether you watch or not. You can **walk into** an inn, a Town Hall and a school; **talk** to anyone, in narration that reads like a story and not like a table; **hire** hands to work your fields and stalls, a steward to run what you own while you climb, and fighters to walk beside you; **join a school**, pass its trial and take its rank (its techniques come with the combat pass, N149); **speak in the middle of a fight**; and **lose to people without it being a death**: robbed, gaoled, put to work, experimented on or rescued, always with a way out. **Phase 4 does not make people scheme.** That is Phase 5, and the two together are the Heart Check: this phase builds everyone and everything a scheme will need, and gives them a voice first.

## 2. What you will be able to do when it is done

1. Stand outside your wall as a host arrives, and see it reach the gate and fight, never vanish (the bug of N148).
2. Keep playing a save of today with nothing lost, and press **EXPORT SAVE** for a `.daotower` file, and **IMPORT** one.
3. Read the wiki, a person's page and every new screen in crisp text that scrolls, with rows you can click and cards that open when you point at them.
4. Start a first life through three short cards of your early years (or **[SKIP]**), and wake knowing one or two real people.
5. Walk into the inn and find its keeper and today's regulars; into the Town Hall; into a school's court.
6. Press E on anyone and talk: ask about the place, the roads, the news, the people they know, themselves, you. Flatter, give, threaten, hire.
7. Open **PEOPLE** and read everyone you have met: who they are, whose kin, how they stand to you, in words.
8. Hire a farmhand, a stallkeeper and a steward, climb the Tower, and come home to fields harvested, shares carried to your Storage and wages paid.
9. Hire two fighters at an inn, and take them along the road and into the Tower (the Tower admits three).
10. Join a school, pass its trial in the court and take its rank; ask its master to teach you and be told honestly: "Techniques are not yet added — coming in the combat pass" (N149).
11. Press **V** in a fight with people: everything stops, two or three lines are said, and the fight may end there.
12. Fall to a patrol and wake in a cell: pay, break out, or serve the days.

## 3. What is settled (not to be asked again)

| Settled | The owner's words, and where |
|---|---|
| **The continuous world is walked and stands** | "The seamless world works structurally, though caravans and sieges still feel rough/Atari-like right now" (N148) |
| **No fight pass now** | "we are **NOT** building an RTS and **NOT** detouring into the ~10h Q6 combat-roles pass right now. Queue Q6's combat roles / Captain mini-bosses / opening strike + **3 simple Mount & Blade horn calls (`Follow / Hold / Charge`)** cleanly into the **Post-Heart-Check Combat & World Overhaul**" (N148). So question 6 of `docs/OVERWORLD_CONTINUOUS.md` is answered: queued. **Rule D stays locked.** |
| **Piece 0, before any named NPC** | the bug (N148); the save to `IndexedDB` with `.daotower` files (N143, LOCKED); the HTML/DOM screens (rule B6: Hybrid, N143, LOCKED) |
| **One stack of three layers** | six world-state mutations, missions and parties, Action Cards (N141, fix 1). Phase 4 builds the bottom layer; the cards are Phase 5's. **Never an open-ended GOAP solver.** |
| **A cast of three tiers that scales** | movers, notables, residents and grunts, numbers; "NEVER `N × N` all-pairs"; three promotion triggers; one standout survivor a razed settlement; gravestones (N141, N143) |
| **The starter density** | "Keep 48 places and a crisp starter density for the Heart Check so debugging/tuning is fast, with Local-LOD scaling to ~100 places & 5–20 notables/town as config dials!" (N148) |
| **Three lean pillars** | `Might / Realm`, `Perception`, `Presence`. "Do NOT build a bloated RPG stat sheet" (N141, fix 3) |
| **Light `kin` links** | `{ npcId, role: 'spouse' \| 'parent' \| 'child' \| 'concubine' }`, "zero baby-raising sim needed yet" (N141, fix 4) |
| **One `School` system** | "Dojos, Sects, Ascetic Caves & Knight Orders"; a sect has a standing toward each kingdom near it and a terrifying master (N135, N141, N148) |
| **No Technique Table in Phase 4** | "defer the 3-slot Technique Table to the Post-Heart-Check Combat & Technique Pass" (N149; it takes the place of the thin table of N131, N143 and N148). Queued, never cut. |
| **Dialogue is narrated, and comes with the people** | second and third person; "NOT dry stat-table boxes!" (R12, N140, N148) |
| **Banter in a frozen fight** | "`T` key or boss phase/surrender thresholds: Taunt, Offer Mercy/Recruit, Demand Surrender, Strike" (N143). **The key is `V`, never `T`** (N149) |
| **Losing to people** | the five outcomes, "with anti-softlock escape/ransom guarantee"; beasts and the Tower keep the day and the bed (N141, fix 6); the one who won chooses (N143) |
| **A thin Fate Prelude** | 3 or 4 early-life cards "anchored to real places and NPCs", always with a skip (N139) |
| **The Tower admits three** | players and companions; summoned skeletons do not count (N141) |
| **The standing rules** | A1 to A6, B1 to B6, C, D; and 9.15's rule for the builder: a person is handed the graph, factions and chronicle he lives in; nothing keyed to "48 places" or "two kingdoms"; kinds are rows of tables |

## 4. What stands today, checked against the code (2026-12-27)

- **The bug's cause.** `standing(w)` in `src/sim/calendar.ts` answers "no place" on the land. `passTime` hands that to `src/sim/battle.ts`, and `reachGate` (line 105) and `settleLeft` (line 183) both ask "does the party stand *in* this place?", so a host arriving while you stand a step outside the wall is settled by the weights at once; it leaves `Overworld.parties`, and `src/sim/muster.ts` takes its bodies off the road. The clock's stop for a host's day (`hostDay`) has the same blind spot.
- **The save.** `src/game/storage.ts` (44 lines) is the only file that touches the browser's storage; it reads and writes `localStorage` at once. It is read by the title and the game scene and written on every `save` event; **nothing is written as a tab closes.** Version 15; 6 worlds kept; the tests hold one lived world under 125 KB and a save under 500 KB (`HEALTH.saveBytes`).
- **The screens.** Every menu is a function in `src/game/menus/` given a `MenuHost`; text is Phaser text in Courier New, shrunk or cut by `Ui.fit`. The one web-page element is the feedback box, which covers the window and does not follow the canvas. The browser check's text test (`src/game/textcheck.ts`) sees Phaser text only: off the screen, or two texts overlapping.
- **Rooms.** Only your house has an inside (`Location` kind `house`, a room of its own). An inn, a shop, a smithy and a Town Hall are lots you press E at. A settlement's buildings are eight kinds of lot; none is a school.
- **Sects.** One or two a world, each only a name on a place (`MapNode.mark`), with nobody in it.
- **People.** None. Townsfolk in a street are pictures. A founded settlement's "steward" is a yes/no flag. A deed pays with nobody working it; a field ripens but waits for your own hands; a kept camp's share waits at its fire.
- **Fighters at your side.** `Ally`: Bone Call's skeletons, and a siege's militia with a post. `loadFloor` empties the list, so nobody can follow you from floor to floor. The Tower's cap of three counts players only (`src/sim/towerlaw.ts`).
- **Death.** One function for every death (`resolveDeath`): a day passes and you wake in your last bed; Hard leaves your gear where you fell; Hardcore ends the journey.
- **You.** A level, proficiency, practice; no Perception, no Presence. `realmName(level)` is a word for the level. **T swaps your two sets of binds.**
- **Skills.** Rows of one table (`SKILL_TABLE`): gear gives abilities, the body has skills (fists, kick, dash, parry). Nothing teaches one.
- **Word.** `Settlement.heard` and `carryWord` (Phase 3) carry words of any kind with a subject and a day; the chronicle writes every fact with its reason. Both were shaped for people.

## 5. The first numbers (all Fable's picks; each a named constant in `src/data`)

| What | The number |
|---|---|
| **In sight of a place** (the bug) | any of its ground lies in the 3 by 3 chunks pictured round a player. Out of sight for 8 seconds: you have left |
| **Continent movers** (full rules everywhere) | about 30 to 40 a world: each kingdom's ruler, heir and marshal; each school's master and first disciple; 3 rich merchants; 2 rival prodigies; the chief of each named stronghold |
| **Local notables** (a name, a post, sliders, wants, kin) | a village 3, a town 5, a city 7, a capital 9: about 130 a world. (The owner's later dial: 5 to 10 and 10 to 20.) |
| **Residents and grunts** (packed: a seed, a job, a wage, loyalty, strength, 1 or 2 traits) | a village 4, a town 8, a city 12, a capital 16: about 220 a world |
| **Ties** | **20 a person at most, kin and social ties together (the owner, N149)**: kin first, then master or patron, rivals, friends. Made and read one person at a time; never a loop over every pair |
| **A person** | 1 or 2 of six wants (`Status`, `Wealth`, `Safety`, `Power`, `Loyalty`, `Legacy`); four sliders, -100 to 100; 2 tags of 12 |
| **A gravestone** | about 60 bytes, once nobody living holds a grievance over the dead, or 5 years on; 400 a world; rulers and masters are never dropped |
| **Schools** | 6 to 9 a world: the 1 or 2 sects there are; a branch hall at your home; a dojo in each capital; one ascetic's cave; one knight order a kingdom |
| **A master's might** | sect and cave: 70 to 90% of the Tower's peak (the owner's); an order: 50 to 70%; a dojo or a hall: 30 to 50% |
| **Rooms** | an inn, a Town Hall, a school: about 24 by 16 tiles each |
| **Bodies** | 24 people at most as bodies in the window, inside the 80 the land already holds to |
| **Perception, Presence** | 1 to 10 each; a new life starts at 2 and 2; the prelude gives 3 more to spread |
| **Technique Table** | none in Phase 4 (N149): built with every other technique in the combat pass |
| **Fighters who follow** | 1, or 2 at Presence 4 and over |
| **Parley** | within 6 tiles of a speaker; once by **V** (N149) and once by a threshold in a fight |
| **Captivity** | 6 days at most; a day of grace after it in which nobody can take you again |
| **The save's lines** | one lived world with its people under 400 KB; a whole save under 2 MB; read and cleaned in under 150 ms |

## 6. The pieces, in the order they would be built

Each piece ends committed and pushed to the alpha with the tests, the build and the browser check's parts for what changed, its pictures looked at by the Sonnet picture check (the owner, N147). **The game plays on every commit, and `tests/bot.ts` is never touched:** the automated player skips the prelude, hires nobody and climbs as now. Times are my working time, plus or minus a third.

### Piece 0. The foundation (about 12 hours). BEFORE any named person.

**(a) The host that vanished.** One new answer, "which places is the party in sight of" (given the list of players, never `w.players[0]`), and three callers that ask it in place of "stands in": the clock's stop on a host's day, `reachGate`, `settleLeft`. A host that reaches its gate in sight **waits there as the same bodies that marched** (rule A4), and the battle begins at once from the real gate, whether you stand inside the wall or behind the host on the road. Walk out of sight and it is "you are gone", settled once with what still stood, as leaving is today. It holds for any place you watch, not only your own. *Tests:* the owner's exact case replayed; a host watched from outside a town that is not yours; leaving settles once and only once; a save made in sight wakes with the host at the gate; the soak prints the same (nobody is in sight of anything there).

**(b) The save moves.** The save is read once before the title appears and then lives in memory, so every screen still reads it at once as now; each `save` event queues a write to `IndexedDB`, and a tab that is hidden or closed flushes the queue. **The one-time move:** a save found in `localStorage` is copied in, read back to prove it, and marked moved; the old text is left where it is and never read again. A browser that refuses `IndexedDB` (a private window) keeps saving as today and says so on the title. **EXPORT SAVE** on the title and pause screens downloads `daotower-<date>.daotower` (plain text: the whole save, the build that wrote it). **IMPORT** on the title reads a file through `migrate` and the cleaners like any old save, shows what it holds, and offers REPLACE MY SAVE or TAKE ONE WORLD; the save it replaced is kept as one UNDO. A file from a newer build, or one that will not read, is refused in words and changes nothing. *Tests:* a round trip is identical; the move; the refusal; a broken file; a write asked for as the tab hides.

**(c) Web-page screens.** One layer laid exactly over the canvas and scaled with it (`src/game/dom.ts`, one stylesheet): a panel, a scrolling list, rows you click or walk with the keys, a card that opens on pointing, buttons. A screen on it is still one function in `src/game/menus/` behind `MenuHost`, describes its contents and acts only through the rules. While one is open the scene's keys are stilled, as a text box stills them, and **every such screen can be worked by the keys alone.** A twin of the text check (`src/game/domcheck.ts`) reads every web-page text for being cut off, outside its panel, lying over another, or holding an unfilled blank, and the browser check calls it wherever it calls the old one. **Proved on four real screens before anything is built on it: the save box, the wiki, the feedback box and the Town Hall's ledger moved onto it (the ledger by the owner's list for piece 0, N149).** The look is question 10's: dark lacquer, a thin gold line. Phaser keeps the world, the HUD and every fight.

### Piece 1. The cast, as rules only (about 12 hours; read in the inspector and a printed report, not met)

**BUILT 2026-12-27.** Fable's picks are in `docs/DECISIONS.md` ("Phase 4, piece 1"): the people's facts live in annals of their own; people never write to the world in Phase 4; 400 gravestones of which 240 crowned; a postless person fades after two years; a dojo closes with its capital.

- **People are made on the day a world's history ends**, with dice of their own, from the world as it stands: who rules what, which places are rich, which fell. A world made before Phase 4 gets its people the first time it is loaded. The save version stays 15.
- **Three tiers** (section 5), kin links, ties (20 a person at most, N149), wants, sliders, tags. **A lineage pass** names the dead rulers of each kingdom from the chronicle's own facts, so a living king has a named father who "took Stonebridge in 212" (question 3).
- **The six mutations** (`src/sim/acts.ts`): `Position`, `Ownership`, `Body`, `Minds`, `Membership`, `Structure`. From here on, everything a person does, and every social thing the player does, changes the world only through them; each writes one fact with who did it and why. Promotion to tier 1 happens only inside them, by the owner's three triggers.
- **A season's life** (`lifeRoll`, called by `tickSeason`): a person may die (by what befell his place, or by age past 60), marry, take an empty post, or move. A post left empty is filled by an heir, a promoted resident, or someone new. **In Phase 4 this is the one rule for near and far alike** (the near and far split comes with Phase 5's cards). **People read the world's rules and never write to them:** a king is whoever leads his kingdom; when a town is sacked its people flee or die. So the soak prints the same with people in it.
- **Word of you** (the owner's pipe B): a deed's fact also sends a `fame` or `threat` word along `carryWord`; a person believes of your power what his place has heard.
- **The inspector gains THE PEOPLE** (a web-page list: by place, by tier; a card with every number), and **`npm run people:report`** prints a world's people, families, schools and a century of their lives to read.
- **Health tests** (20 worlds, 100 years): every kingdom has a ruler and every school a master; nobody is in two places or holds a job while dead; kin links agree from both ends; tier 1 stays inside a band; no loop over all pairs; the save's lines.

### Piece 2. Rooms, and people you can see (about 12 hours)

**BUILT 2026-12-27.** Fable's picks are in `docs/DECISIONS.md` ("Phase 4, piece 2"): a room is a place of its own kind that is never saved; the door is at the east end of a building's front and E before its middle is still today's screen; a thing is always E's first, a person only where no thing is in reach; a killing nobody saw names nobody. **Not built here:** a person on the road as a party (piece 4's), and bonding with a resident by speaking (piece 3's).

- **`ROOMS`, a table** (`src/data/rooms.ts`), built by `src/sim/nodes.ts` like your house: a new `Location` kind for the inside of a lot. **Walked in Phase 4: the inn, the Town Hall, the school.** A Guild Hall and a Safehouse are rows whose rooms are drawn and tested, and no settlement has one until Phase 5's organizations place them (**Fable's pick**). Cottages stay shells.
- **Where a person is, is worked out from the day, never stored:** at his post most days, at the inn on some, on the road when he travels (as a party of Phase 3). A day is 90 seconds, so nobody keeps hours.
- **In the window a person is a body** at peace, like a caravan's guard. A town's guards are residents now: they answer a blow struck in their sight and a patrol's chase through the gate (the hole the continuous world left open).
- **E on anyone** opens the dialogue panel with a first narrated glance (piece 3 makes it a conversation). The inn's counter, the Hall's desk and the board still open the menus they open today.
- **Striking a person** is `Body`: a fact, witnesses by Phase 3's rule, a price on your head, and a grievance for his kin.

### Piece 3. A voice (about 14 hours)

**BUILT 2026-12-27.** Fable's picks are in `docs/DECISIONS.md` ("Phase 4, piece 3"): Hire and Spar answer honestly that their rules come later (pieces 4 and 5), as Learn Technique does; the numbers of the sum; how the two pillars earn marks; a lie's dice are the same all day. Fifty conversations: `npm run people:report` (`docs/people/conversations.md`).

- **The dialogue screen** (web page, low on the screen, the world still visible behind): the person's portrait from their look, name and post, and narration in the second and third person: *"Wary of a stranger with a price on his head, the innkeeper wipes the same cup twice before she answers."*
- **ASK ABOUT:** this place, the roads, the news, people they are tied to, themselves, the Tower, you. **ACT:** the service they keep, Hire, Flatter, Give, Threaten, Learn Technique (a master's; in Phase 4 it answers "Techniques are not yet added — coming in the combat pass", N149), Challenge to spar. (Bribe, Propose and Confront with Evidence are Phase 5's.)
- **Whether they answer** is the brief's own sum (`trust + Presence + warmth + the situation >= how touchy the topic is`). Short of it they ask **"why do you want to know?"**: answer, turn it aside, or lie; a lie is weighed against how sharp they are, and a caught lie is remembered. Small talk warms most people and visibly annoys one who `hates_small_talk`.
- **Every fact said is the rule's own** (a price's reasons, the chronicle's why, what the place has heard): the voice chooses how it is said, by mood, temper and what is happening in the place that day; it never invents a reason.
- **The three pillars arrive here.** `Might / Realm` is no new number: the level, the lands cleared and the gear, said as one word. `Perception` and `Presence` grow by what you do (things noticed; deals kept, surrenders won, bonds made) and are read by the sum above, by what a person's page shows you, and by how far off a band lying in wait is seen.
- **PEOPLE**, on the pause screen: everyone you have met, in words (warm, wary, afraid), with the kin and ties you have learned. Numbers are the inspector's.
- *Tests:* every topic and act said to 500 people of 20 worlds with no blank, no `undefined`, no reason the rule did not weigh; a floor on variety.

### Piece 4. Hands for hire (about 10 hours)

- **Jobs are rows** (`src/data/jobs.ts`): farmhand, stallkeeper, steward, fighter. Hired by talking, from those a place has for hire; a wage a season from your Storage; loyalty that rises when paid and falls when not; a hand may leave, and a greedy, disloyal one may rob you once and run, down a real road.
- **Staff add, and take nothing away** (question 5): a farmhand harvests and replants; a keeper sells more at a stall; **a steward** gathers every share that waits for you in his place, carries it to your Storage past the two-season limit, pays the wages, answers a kingdom's claim by your standing word, and sends one line a season. Hiring a steward promotes him to tier 1 (the owner's trigger).
- **Fighters follow** on the land and into rooms, and **up to two enter the Tower with you**: across floors, into a ruler's room, saved by their own id. The Tower does not grow harder for them, and they are as strong as the place that raised them, not as you.
- **The household's roster** (web page), and the Town Hall's ledger (a web page since piece 0) gains its staff.

**BUILT 2026-12-27.** Fable's picks are in `docs/DECISIONS.md` ("Phase 4, piece 4"): "your Storage" is a strongroom in each place where you have hands, taken at its Hall; a fighter who falls is hurt for 6 days, not dead; one fighter follows, two at Presence 4, and they count toward the Tower's three.

### Piece 5. Schools (about 8 hours; no Technique Table, N149)

- **One `School`** (`src/sim/schools.ts`; kinds are rows: sect, dojo or hall, cave, order): a master, a first disciple, students; **a standing toward each kingdom within four roads** (allied, neutral, hostile) and, where one is allied, a patron link both ways. The link and the master are what Phase 5's `CallPatron` will pull on.
- **Joining:** outsider, student, disciple, by the school's trial. One school at a time.
- **Ranks and the trial:** the trial is the court's drill and a spar to three touches with the school's own fighter; passing it gives the rank, in words, and what the rank opens (the court, the master's ear, the school's standing with its patron counted as yours).
- **No Technique Table (the owner, N149).** A master's **Learn Technique** says, in his own voice and then plainly: **"Techniques are not yet added — coming in the combat pass"**. No school teaches a skill in Phase 4; nothing is added to the skill table. The table, the nine cards and every school's technique are built together in the Post-Heart-Check Combat & Technique Pass (`docs/ROADMAP.md`).
- **The trial is soft** (question 6): it gives a rank. The Tower stays open as today.

**BUILT 2026-12-27.** Fable's picks are in `docs/DECISIONS.md` ("Phase 4, piece 5"): a standing is worked out from the seed, never stored (so it cannot drift yet); the trial is one bout whose first seconds are the drill; nobody in the court can be hurt while a bout is on; a sect's and a cave's courts cannot be walked into yet.

### Piece 6. Words in a fight, and losing to people (about 10 hours)

- **Parley** (`src/sim/parley.ts`): a party's leader, and any named person, carries a small speech mark when steel is drawn. **V** within reach (the owner, N149; T stays the swap of your two sets of binds, always) freezes everything and opens a strip of two or three lines: TAUNT, OFFER MERCY (RECRUIT), DEMAND SURRENDER, STRIKE, each weighed on their boldness and fear, what they believe of your power, how the fight stands, and your Presence. When a leader is first under half his health, or half his side is down, **he** calls the halt, and what he offers follows his temper. A band's toll and a patrol's demand are asked on the same strip. Beasts and the Tower's enemies are never spoken to.
- **Defeat by people** (`src/sim/defeat.ts`; rows in `src/data/defeat.ts`): **ROBBED** (what you carried goes to their chest as real goods, to be won back; you wake at your last bed), **IMPRISONED** (a cell in a real Town Hall: pay the price, break out, or serve the days), **FORCED LABOUR** (a camp or a mine: work it off, slip away, be bought out), **EXPERIMENTED ON** (a hostile school: you wake at its gate days later with a mark on you), **RESCUED** (someone who cares was near: nothing lost, and you owe them). The one who won chooses by a sum of his own temper and wants; a party with no named leader uses its kind's row.
- **The guarantee, as a health test:** from every captivity, over 200 seeds, a player who presses nothing is free within six days with a clear way to the Tower Gate; nobody is taken twice in a day.

**BUILT 2026-12-27.** Fable's picks are in `docs/DECISIONS.md` ("Phase 4, piece 6"). The table has six rows, not five: the plan's five and **LEFT FOR DEAD** (the ruthless: your purse, and an ordinary death). Forced labour is a room of the camp you are kept in, not work done in the open. **ONE THING IS THE OWNER'S TO SETTLE, NOT PICKED: V is also the third bind key** (X, C, V, G). As built, V speaks only while someone who fights you can be spoken to, and is the bind at every other moment.

### Piece 7. The Fate Prelude, and the close (about 10 hours)

- **The prelude** (web page; first life in a world): three cards drawn from eight patterns (`src/data/prelude.ts`), each filled with real people and places round your home, each with **[SKIP]**. A choice gives a point of Perception or Presence, or a small start, and one real tie: a friend, a mentor, a grudge, a debt. Skipping gives the even start and no ties.
- **Four test-room scenes:** THE INN: A STRANGER; THE SCHOOL: A TRIAL; THE ROAD: A PARLEY; THE HALL: A CELL.
- The guide, the wiki, `docs/HOW_IT_WORKS.md`. `npm run world:soak` and the fingerprints. **The whole browser check.** **The self-audit by a fresh reviewer** (exploits: wages that pay more than they cost, a hand hired and robbed in a loop, a ransom that makes gems, a parley that ends any fight; the save and the move; the layers; every picture; rule D fight by fight). **Then the owner plays it** (section 12).

**BUILT 2026-12-27** (the prelude, the four scenes, the documents; the whole browser check and the self-audit are written up in `docs/REVIEW_LOG.md`). Fable's picks are in `docs/DECISIONS.md` ("Phase 4, piece 7"): the game opens the prelude, never the rules (so the automated player and every test begin as before); a card's person is the nearest holder of one of its pattern's posts; a tie is how that person thinks of you, and a debt is kept with the lives you owe; an old world that was never dealt its cards is dealt them at its next new life.

**All eight together: about 88 hours of my working time (half A, pieces 0 to 3: about 50)** (the continuous world was about 51). It is the heaviest phase, as the V3 plan said it would be. Question 1 is what waits if you want it shorter.

## 7. The lines it must hold (each a test, or a measured part of the browser check)

| What | The line |
|---|---|
| **The world's rules** | every fingerprint of the soak and the longevity tests identical with people in the world |
| **The Tower** | `tests/bot.ts` untouched and green; a Tower floor's fingerprint unchanged |
| **The save** | section 5's three lines; a round trip through a `.daotower` file identical; no save lost to a closed tab in the test |
| **Making people** | under 60 ms a world; a season of everyone's lives under 5 ms |
| **Ties** | never more than 20 (N149); a test fails the build on any loop over every pair of people |
| **A world's people over 1,000 years** | tier 1 between 120 and 260; under 150 KB of the save; no post of a ruler or a master empty for more than a season |
| **Web-page screens** | no fault from the twin text check at 1280 by 720 and at 960 by 540; every one worked by keys alone; the walk's frame lines unmoved |
| **Voice** | no blank, no invented reason; no one sentence more than 1 in 12 of 200 greetings |
| **Captivity** | free within 6 days doing nothing, on 200 seeds |
| **Hands** | no wage a hand cannot earn back at the usual prices, and none that turns into endless gems (the audit hunts it) |

### Rule D, read on Phase 4's fights (locked; said plainly)

Phase 4 adds three kinds of fight and changes how the old ones open. The fight pass is queued by the owner's word (N148), so **roles and a captain's told moves are still not here.**

| The fight | Ground | People | An opening | A payoff | A clean screen |
|---|---|---|---|---|---|
| A spar in a school's court | pillars, racks, a second way round | one opponent with three told moves | a bow and a called start | the rank, in words | the battle strip |
| The watch answering in a town | the town's own streets and buildings | **as a patrol today: no roles** | the sergeant's challenge, on the parley strip | none taken | the battle strip |
| Breaking out of a cell | the Hall's own room and door | a gaoler and the watch: **as above** | your own first move | your own goods, back from the chest | the battle strip |
| Every fight of the roads | as built | as built | **better:** the ask is spoken, and a halt can be called | as built | as built |

## 8. What the code will look like

| File | Layer | What it holds |
|---|---|---|
| `src/data/people.ts`, `jobs.ts`, `rooms.ts`, `schools.ts`, `lines.ts`, `pillars.ts`, `parley.ts`, `defeat.ts`, `prelude.ts` (new) | data | every count, row and sentence part of this phase |
| `src/sim/battle.ts`, `calendar.ts`, `siege.ts` | events | the bug: "in sight of", asked in three places |
| `src/sim/people.ts`, `kin.ts`, `acts.ts` (new) | people | the cast; who is where; the six mutations; promotion; gravestones |
| `src/sim/hire.ts`, `schools.ts`, `pillars.ts`, `defeat.ts`, `parley.ts`, `prelude.ts` (new) | people | one system a file |
| `src/sim/dialogue.ts` (new) | dialogue | topics, acts, the willingness sum, narration from parts |
| `src/sim/nodes.ts`, `world.ts`, `towerlaw.ts`, `save.ts`, `worlds.ts`, `inspect.ts` | as today | rooms; followers across floors; new saved fields, optional and cleaned on load |
| `src/game/storage.ts` | UI | `IndexedDB`, the move, files; still the only file that touches storage |
| `src/game/dom.ts`, `dom.css`, `domcheck.ts` (new) | UI | the web-page layer and its check |
| `src/game/menus/`: `dialogueMenu`, `peopleMenu`, `rosterMenu`, `preludeMenu`, `saveMenu` (new); `wikiMenu`, `hallMenu`, `inspectorMenu` | UI | one function a screen |
| `tests/`: `people`, `acts`, `hire`, `schools`, `dialogue`, `parley`, `defeat`, `prelude`, `storage`; `scripts/people-report.ts`; `scripts/browser-check.mjs` | checks | nine new test files; five new parts of the browser check |

Rules kept: no rules in `src/game`; layers only look down (people read settlements, never the other way); no new `w.players[0]`; nothing lasting on a `Floor`; all dice from the world's seed; no `Math.pow` in a rule.

## 9. Holes I see, each with what I would do about it

1. **It is the heaviest phase.** *Fix:* every piece plays by itself; question 1 names what could wait.
2. **People who do not scheme yet may feel like signposts with names.** *Fix:* their lives make news that the place hears and the voice tells; hiring, teaching, parley and defeat give four reasons to know them. I say it plainly: the drama is Phase 5's.
3. **What I am least sure of: the voice.** Narration built from parts can read wooden by the tenth conversation. *Fix:* the variety line, and `npm run people:report` prints fifty conversations for you and the outside reviewer to read at the close. If it reads flat, the dial is the table of sentence parts, not the rules.
4. **Web pages beside pixel art.** *Fix:* one look (question 10), the twin check, and every screen's picture looked at.
5. **A save that answers later.** A write lost as the tab closes; a private window. *Fix:* the copy in memory, the flush, the fallback, and tests against a stand-in store.
6. **The bug's real work** is that a siege's rules read the place's own map, and from outside the wall they must read the land round you. About three of piece 0's hours.
7. **New fights in towns, with no fight pass.** *Fix:* said in section 7's table. They will be as good as the roads' are today, and no better.
8. **A killing spree shuts the shops.** *Fix:* question 4.
9. **Promotion and the dead swelling the save.** *Fix:* the owner's three triggers and gravestones, held by the 1,000-year line.
10. **Old worlds get their people on loading,** made from the world as it stands that day, not as it stood when its history ended. Said, not hidden.
11. **Fighters in the Tower** may die in a breath on a late land, or make an early one too easy. *Fix:* a dial; the automated player hires nobody, so its climb still measures the Tower alone.
12. **Being robbed of everything feels bad.** *Fix:* the goods are real and lie in a chest you can take back; a day of grace.
13. **A frozen fight as a free breath.** *Fix:* the clock stands, so nothing recovers; once by V and once by a threshold.

## 10. Questions for the owner: ALL FOURTEEN PICKS APPROVED (N149, 2026-12-27), with the changes marked below

1. **The size (about 92 hours).** **Fable's pick:** all eight pieces in this order, since you named each. If shorter: the Fate Prelude and the school's technique wait until after Phase 5 (about 17 hours less), and nothing else moves. **N149: approved, and the school's technique alone waits (for the combat pass); built in two halves, pieces 0 to 3 first.**
2. **The starter cast (question 80).** **Fable's pick:** section 5's counts on the 48 places; a notable is always a named person of tier 1; the residents stay beside him; "your region" is three roads, a dial Phase 5 will use.
3. **How deep the history goes (question 81).** **Fable's pick:** now, the lineage pass (the dead rulers named from the chronicle, in milliseconds). The long person-by-person history with a progress bar, and libraries to read it in, wait in the queue with the larger map, so the Heart Check's worlds stay quick to make and tune.
4. **When the people a place runs on are dead (question 76).** **Fable's pick:** at your home an heir opens the door next morning (the Tower Gate, your House, your Storage and the home's four services never shut); anywhere else the door is shut for a season and says why.
5. **What staff are for (question 63's rest).** **Fable's pick:** they only add. Nothing Phase 2 gave you stops paying because nobody was hired.
6. **Trials and the Tower (question 64).** **Fable's pick:** soft. A school's trial gives a rank (N149: no technique in Phase 4); the Tower stays open to anyone, so the automated player needs no key. Hard gates and a Final Trial wait for the Tower's own pass.
7. **The Fate Prelude (question 65).** **Fable's pick:** three cards; your home stays the place most out of the way; first life in a world only (a later life's Awakening is Phase 6's).
8. **Losing to people, by difficulty (question 77).** **Fable's pick:** the five outcomes on every difficulty. A ruthless winner with no use for you chooses EXECUTE: on Normal and Hard you are left for dead (robbed, and you wake in your bed); **on Hardcore it is a true death.** On Hard, ROBBED takes what you wear as well, in place of gear lying where you fell.
9. **T (question 82).** **Fable's pick:** T is parley only while a speaker's mark is lit within reach; at every other moment it swaps your binds as today. Or: T always talks, and the swap moves to Tab. **N149, the owner's answer in place of the pick: "Do NOT overload `T` ... Bind Mid-Combat Parley to its own dedicated key `V` (Voice/Parley)."**
10. **Which old screens become web pages, and the look (question 79).** **Fable's pick:** the wiki, the feedback box and the Town Hall's ledger in this phase; the market's board with Phase 5; the maps stay Phaser. The look: dark lacquer panels with a thin gold line, a book face for narration, the game's own Courier for numbers, from fonts every computer already has.
11. **The save file (question 78).** **Fable's pick:** a file is the whole save; importing offers REPLACE or TAKE ONE WORLD, with one UNDO; the old `localStorage` save is copied, never deleted; section 5's lines in place of 500 KB.
12. **Pillars and the thin table (questions 85 and 86).** **Fable's pick:** no Realm number yet (`Might / Realm` is what you already have, as one word); Perception and Presence belong to the life; a taught technique is a real skill and, like every skill today, is not kept by the next life. What the soul keeps is the workbench's question, in the queue. **N149: approved; the thin table itself moves to the combat pass, so nothing is taught in Phase 4.**
13. **News (question 75).** **Fable's pick:** each of the three ways news moves stays as you approved it; a person simply knows what his place knows.
14. **Wagons, hijacked carts and bandit loot-carts (N148).** **Fable's pick:** none in Phase 4; all three in Phase 5's plan with the heist loop, where "bring your own wagons" already stands. Phase 4 keeps the shapes ready: a hired band on a road is a party, and a load moves only by `takeLoad`.

**Not asked here, because they are Phase 5's:** venues (69), courts and councils (83), the heist loop's steps (84), whether a resident at a venue runs cards (80's last line).

## 11. What is not in Phase 4

Schemes, Action Cards, venues, organizations, ranks in a guild, secrets, coups, romance, bribes and evidence (Phase 5). The fight pass and the horn calls; wagons of your own (the queue, N148). **The three-slot Technique Table and every school's technique (N149: the combat pass).** Several paths to ascension and the Wild Lands (N149: log only). A Realm with rules of its own; a sixth element; skills kept by the soul; the full workbench (the queue). Aging, births and child-rearing; the deep pre-run; more than 48 places. Day and night; hours. Two players. The old row's "3–5 handmade starter stories": the prelude's cards, filled from real people, stand in their place (**Fable's pick**; queued, not cut). **Still owed from Phase 3** (`docs/OVERWORLD_PHASE3.md`, section 12: the home's defence, the militia, the witness's speed, the chief's share): they concern the fights the queue will rework, and I will ask them there unless you say otherwise.

## 12. When it is done

- Everything in section 2 can be done on the alpha, and every line of section 7 is held and printed.
- `npm test`, the build, `npm run world:soak` and the whole browser check pass; the automated player still climbs all five lands and ascends.
- A fresh reviewer has audited it; what it found is mended or said (`docs/REVIEW_LOG.md`).
- **The Soul Milestone, played by the owner (about 30 minutes):** skip nothing of the prelude; talk to five people at home; walk into the inn and hire a fighter; join the home hall and pass its trial; fall to a patrol on purpose and get out of the cell; call a halt in a fight with a band; stand outside your wall as a host arrives.
- Then the plan for Phase 5, and the stop for its approval.
