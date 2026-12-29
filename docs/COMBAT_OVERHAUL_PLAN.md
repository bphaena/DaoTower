# Step 1: the Grounded Wuxia Combat Overhaul (the plan)

Written 2026-12-28 by Fable at the owner's word (archive N155: "Write `docs/COMBAT_OVERHAUL_PLAN.md` ... and **STOP for our review** before writing any combat code"). **NOTHING HERE IS BUILT. It waits for the owner's go.** Where it chooses something the owner did not say, it is marked **Fable's pick** and listed in section 11. Every number is a first pick, and every one of them is a slider in the drawer of section 5.7: the owner's hands settle them, not this page.

## 0. Why this plan exists

The owner played piece 1A and 1B of Reset Pass 1 (Playtest Stop #1) and found it "only ~5% more refined — **the overworld and combat still feel like cardboard cutouts / Atari-era jank.**" Four findings, in the owner's words:

1. "**Kick-spam cheese broke the entire Power Spine:** Walking up and spamming Kick killed BOTH the 1st Disciple AND the School Master effortlessly (`feel:report` only tested ranged dart kiting, never melee/kick spam!)."
2. "**Zombie-horde enemy AI & zero body collision:** Enemies don't physically block movement (so hordes never corner or trap you), guards move like a zombie blob, and almost everyone just does one slow charge/dash instead of real close-range combos, guards, and martial skills/techniques."
3. "**Broken visual/spatial details:**" a sheathed weapon still in the hand; a painted door and a second, misaligned one; most buildings not enterable; the indoor camera "does NOT stay centered side-to-side"; a dojo "way too small for a serious 1v1"; a downward punch that looks wrong.
4. "**Disconnected NPC state:**" after a fight with the guards, a knock-out and a cell, the Guard Boss said "No one here knows you, I have no quarrel with you."

And the order of work it set: **Step 1, this plan,** "BEFORE ANY MORE OVERWORLD/ACT 1 WORK"; then **Step 2**, the Hybrid Overworld (a continent map, a town hub, action arenas), "RIGHT AFTER COMBAT FEELS AWESOME". Act 1's pieces 2 to 5 are paused. The goal of Step 1, in the owner's words: play "**1v1 Duels (Disciple / Captain / Master)** and **1v5 Guard/Bandit Brawls** and say *"THIS combat slaps"*".

**Two lessons this plan is built on (mine, said plainly):**

1. **The feel tests I wrote in piece 1B tested one way of playing.** One scripted fighter, at range, with a dart. Nothing walked up and mashed a button. From now a fight is tested by four different players and by a "cheese hunt" that mashes every button and every pair of buttons (section 7).
2. **A page of numbers cannot say a fight is good.** So the first thing built is the drawer of sliders, and the owner has it in hand at the first stop, before the player's half is built.

## 1. What I measured before writing this (2026-12-28, on the alpha as it stands)

I read the fighting code and played the kick with a throwaway script (deleted after). What I found is not quite what the playtest report assumed, and it changes what must be fixed.

**1. In a real fight, a fresh life that only kicks loses.** In the bare yard the feel tests use, a life at rung 0 walking up and mashing kick, in four worlds, three ways (starting far off; starting at his elbow before he is angry; kicking only on his wind-up):

| Against | Result |
|---|---|
| A village's spearman (rung 1) | lost every time, in 7 to 30 seconds; he was left with three quarters of his health or more |
| The first disciple / a village's captain (rung 1) | lost every time, in 3 seconds (two of his blows) |
| A village hall's master (rung 2) | lost every time, in 1 to 2 seconds (ONE blow) |

At rung 1 the kicker still lost to the disciple (5 to 6 seconds) and to the master (3 seconds). **While each fight lasted, the mashed kick kept the man stunned for a quarter to six tenths of the time.** So the spine's weight held in a real fight. **But two things in those numbers are faults all the same:** a man who is stunned half the time by one free button is not fighting; and a master who ends a duel in one blow is no duel either.

**2. Where the kick wins: the trial bout in a school's court. This is a plain bug, and I believe it is what the owner hit.** When a bout begins, the school's fighter "shows the form": he stands stunned for 4 seconds (`TRIAL.drill`, `src/sim/schools.ts`). During those 4 seconds **your touches count** (one every half second) **and his do not.** A trial against one above you asks 5 touches. Five kicks land at 0, 0.75, 1.5, 2.25 and 3 seconds. **The trial is won before he has moved**, against the first disciple and the master alike. Fists do it in 2 seconds, and so does a dart. (Read from the code line by line; not played by me in a school.) If the owner's kills were in a real fight with steel drawn, and not on the mats, I need to hear it: then there is a second hole I have not found.

**3. Why a kick stuns anyone at all, for nothing:**

- A kick stuns for 0.35 seconds, shoves about 60 pixels and can be thrown every 0.75 seconds. Its strain (9) is all of the slow kind, which leaves at 12 a second: **mashing it for ever costs nothing.** Measured: strain never rose above 12 of 100.
- **A stun does not stop an enemy's clock.** His blow keeps "playing" while he stands stunned, so a stun that covers the moment of his blow deletes the blow without it ever striking. That holds for the blows marked CAN'T PARRY as well. Nobody of the world's people can resist a stun: there is no poise in the game.
- A rung weighs on damage only. A kick from three rungs below stuns as long as a kick from above.

**4. Bodies.** Enemies push each other apart (`separateEnemies`), but nothing stands between an enemy and you: you walk through anyone, and anyone through you. So five guards are one pile, and a ring of them holds nobody.

**5. What the world's people can do today.** A spearman: one lunge, and a run if you keep away. An archer: one shot. A swordsman: one cut, and every third move one heavy blow. A master: the same and a ring of blade-light. Every one of them is "close, wind up, go in a straight line, rest". That is the "one slow charge/dash" the owner saw.

**6. A combo cannot land today.** After any blow you cannot be hurt for half a second (`PLAYER.hurtInvuln`). A second and third cut a quarter of a second apart would pass through you.

**7. The rooms.** Every room in the game is 24 tiles by 14 (1152 by 672 pixels), with furniture, a little smaller than the screen. A swordsman's cut carries him 160 pixels and a spearman's run 480: a duel has room for three exchanges before a wall. And since the room is narrower than the screen, the camera has nothing to scroll sideways: it is held still on that axis by design (`roomAxis`, `src/game/safe.ts`). That is the "not centred side-to-side".

**8. The weapon in the hand** is drawn whenever you are alive, sheathed or not (`GameScene`). Bare fists are drawn at the hip, so a punch aimed down moves at the groin.

**9. "No one here knows you."** That sentence is built from the place's rumour of you and the price on your head (`ofYou`, `src/sim/dialogue.ts`). A fight with the watch, a fall and a cell leave nothing on the man himself that his words read, and the cell settles the price. So he has, by the rule, nothing against you.

## 2. What Step 1 is, in one paragraph

A fight between people becomes a fight between bodies with weight. You cannot walk through a man, and five of them can box you in. Every fighter has **poise**: a light blow chips it and does not stop him; break it and he staggers. Every kind of fighter has a short list of real moves with tells: a spear's thrust and sweep, a sword's two or three cuts, a leap to catch one who runs, crossing cuts you must step out of, a guard, and for a master a palm, a waiting stance and a side-step. In a brawl they spread round you, two come in at a time, the rest hold the ring, and the archers stand behind the spears. Your own kit is fists, a plain weapon, a kick that no longer stuns for nothing, three learned moves, and a **Qi Shield**: tap it at the right moment and it flashes gold and turns the blow; hold it and it drinks the blow into your strain, until a blow too big breaks your guard. All of it is fought in arenas with room to move, in the test room, with a drawer of sliders on the right of the screen.

## 3. What you will be able to do when it is done

1. Open the test room and choose a duel (first disciple, captain, master) or a brawl (five of the watch in a courtyard, five bandits in a cave), your rung, and what you hold.
2. Walk into a guard and be stopped by him. Be boxed in by five, and get out with a kick at the weakest, a sweep, a dash through one man, or a leap over their heads.
3. Kick a master three times and have him catch your leg.
4. See a swordsman's three cuts coming, take the first on your shield, turn the second in gold and stagger him.
5. Hold your shield against one who stands above you, watch it crack, lose it, pass two timed presses and stand up alive: stunned, thrown clear, at full strain, with little health and no pushes left.
6. Fight a duel that lasts twenty to forty seconds on a floor five times the size of today's.
7. Open the drawer, slow every wind-up by a third, press **B** to compare it with what you had, and press **COPY TUNED NUMBERS**.
8. Put your weapon up and see empty hands. Punch downward and see a punch.
9. Start a life with a sword and a bow, and find the first rapid-fire spirit weapon in the Tower's second land.
10. Be arrested, walk up to the captain, and hear that he remembers.

## 4. The rules this plan must keep

- **The Tower stays as it plays today.** The owner: "keeping Tower progression fun without breaking existing Tower tests". A beast of the Tower has no poise row and no move table: it fights by today's code, untouched. The bot (`tests/bot.ts`) and every Tower test stay green **with no number loosened**. The one Tower change is which weapons its early floors drop (5.5), with the dice kept in step.
- **Four layers.** Every number is a row of a table in `src/data/`. Every rule is in `src/sim/`, with no screen code, and never assumes one player (no new `w.players[0]`). The drawer is a web-page screen (`showScreen` / `openScreen`), words set as text only.
- **No `Math.pow` in a rule; all dice from the world's seed; every new system its own file.**
- **Nothing lasting on a `Floor`.** An arena is a place like any room: `src/sim/nodes.ts` is still the only file that turns a place into a `Floor`, and it asks the new arena table.
- **The save stays version 15.** The new saved fields are optional and cleaned on load: the moves a life has learned (`Run.learned`), and what one of the world's people holds against you from a fight or a cell.
- **Rule D** (the combat bar's five lines, `docs/OVERWORLD_CONTINUOUS.md`): every brawl of the test room is checked against all five (5.6).
- **Told before it lands.** Whatever cannot be parried or blocked wears the one sign for "move" (crimson and gold, `NO_PARRY`). Poise is shown. A guard is shown. A blow from above you is said to be.
- **A reason the game tells is a term the rule weighed.** What the captain says he holds against you is the mark the rule read.
- **The main session never opens a picture.** A Sonnet sub-agent looks at every changed screen.

## 5. The design, with its first numbers (all Fable's picks)

### 5.1 Solid bodies (`src/sim/bodies.ts`; numbers `BODIES` in `src/data/feel.ts`)

- **Every living body is a circle that pushes on every other:** you, each of the world's people, each beast, each ally. Each step, two that overlap are moved apart by **half the overlap** (so it is a firm press and never a snap), shared out by weight. The move goes through `moveBody`, which never moves anything into a wall: **if one of the two cannot give way, the other gives all of it.** That is the whole of "zero getting stuck in walls", and a test scrambles bodies two thousand times in each arena to prove it (section 7, line 9).
- **Weight:** you 1. One of the world's people 1, and **4 while he is braced** (guarding, winding up or striking: you do not shove a man off his blow by walking at him). A townsman with nerve 0.7. A beast of the Tower 0.35: you wade through a swarm slowly, it does not wall you in. A guardian and a cart: never moved, as now.
- **A charge stops at a body.** A swordsman's cut no longer runs through you and out the far side: he arrives in front of you, which is where his next cut starts.
- **The dash goes through one man, not two.** While a dash lasts (0.15 seconds, 99 pixels) bodies do not stop you. One man is 54 pixels deep to cross; two in a row are not crossable. A dash that ends inside a body is pressed out along its own line.
- **Ways out of a ring**, so a ring is a problem and never a soft-lock: the dash (one row); a kick or a Sweeping Leg at one whose poise is low (he flies, and there is a gap); Cloud Step (over their heads, 5.4). A test holds that one of them is always ready within five seconds.

### 5.2 Poise: the end of the free stun (`src/sim/poise.ts`; `POISE` in `src/data/feel.ts`)

- **Every one of the world's people has poise**, a short bar under his health that shows once he is struck. **A blow has an impact.** While he has poise, a blow hurts him and does nothing else: no stun, no stopped move, a quarter of the shove. **When his poise is gone he STAGGERS:** 0.6 seconds helpless, the whole shove, and the half more damage a stunned body takes today. Then his poise is whole again and for 1 second nothing can stagger him.
- **Impact:** a punch 6 (the third of a string 14); **a kick 22**; a dagger's cut 5; a sword's 14; a spear's 16; a saber's 30; a weapon's skill twice its weapon's; Iron Palm 40; Sweeping Leg 18; a dart 2; a full-drawn arrow 10; **a perfect parry: all of it.**
- **Poise:** a townsman 20 (one kick and he flies: bullying the weak stays fun); an archer 30; a bandit with knives 30; a spearman 45; **a swordsman (first disciple, captain) 70**; a bandit brute 90; a cave's elite 90; **a master 110.** It comes back at 40 a second once he has gone 1.5 seconds unstruck.
- **A rung weighs on impact as it does on damage** (the spine's own share: 4 in 10 on one above you, 15 in 100 on two above). A fresh life's kick on a village master is worth 3 of his 110.
- **It wears off.** Each stagger within 8 seconds of the last is half as long, and he comes back with a quarter more poise.
- **Armour on the big blows.** While a blow marked CAN'T PARRY is coming, nothing staggers him: you move. During a combo's cuts impact counts half.
- **A stun stops his clock.** A staggered man's move is ended cleanly (he goes to "recovering"), never left running under the stun. The bug of section 1, point 3, is closed by the rule, not by a patch.
- **He reads a repeated move.** A swordsman, a master and a cave's elite count the kicks and learned moves that land on them. **The third of the same inside 4 seconds is the last that works:** the next is CAUGHT ("HE READS YOUR KICK"): it does nothing, you are staggered for 0.7 seconds, and he answers with one blow. Basic punches and weapon swings are never counted: they are the fight.
- **The kick itself:** its damage stays (20). It stuns nobody who has poise. **A kick within 1.5 seconds of your last costs double strain, of the sudden kind** (a second dash too soon already works so): three in a row is 45 strain of your 100, not 9.
- **You can take a combo.** A cut that is part of a string leaves you unhurtable for 0.12 seconds, not 0.5: block the next one or get out. (Hazards and the Tower keep the half second.)
- **Nobody locks you either.** A line of section 7 holds that two attackers never keep you stunned or staggered for more than 4 seconds in any 10.
- **The trial's bug:** during the drill neither side's touches count, and he is "showing the form" (playing his combo at the air, slowly, which teaches its tell), not stunned.

### 5.3 The world's people learn to fight (`src/data/moves.ts`, `src/sim/fighter.ts`, `src/sim/squad.ts`)

One new behaviour, `fighter`, driven by a table: **a kit is a list of moves, and a move is a row** (the distance it is chosen at, its tell in seconds, how far it carries him, its reach and arc, how many cuts and how far apart, its damage as a share of his main blow, whether it can be parried, how long he is open after it, how long before he may use it again). The hand-written `swordsman` code and the watch's two rows move onto it. A new kind of fighter is then a new row, and every number of every move is on the drawer.

**What his main blow is does not change** (`MARTIAL`: so many blows of his fell a peer). A combo's cuts share it out, so three cuts landing are worth about one and a third blows: more hits, each smaller.

| Who | Poise | His moves (the tell; what answers it; how long he is open after) |
|---|---|---|
| **Spearman of the watch** | 45 | **Thrust** (0.45 s; long and narrow; parry or step aside; open 0.7 s). **Sweep** (0.6 s; a wide low arc that throws you back 220 pixels; parry or step back; open 0.9 s). **Rush** (as built: he runs down one who keeps away). **Braced spear** (as built: your blow from the front is worth 6 in 10 while he walks at you; new: he backs off to keep you at his spear's length). |
| **Archer of the watch** | 30 | **Led shot** (as built). **Snap shot** (0.35 s, no lead, lighter, when you are inside 200 pixels). **Fall back** (inside 160 pixels he hops 140 away to a spot with a clear line, every 3 s). He never stands to be punched. |
| **Swordsman** (a first disciple: two cuts; a captain, a sword for hire: three) | 70 | **Combo** (0.32 s, cuts 0.22 s apart, each a step forward, each 45% of his blow; **a perfect parry of any cut ends the string**; open 0.8 s after the last). **Flying step** (when you have kept more than 220 pixels off for 1.2 s: 0.4 s, up to 360 pixels in a blink, a cut on landing; parry it; open 0.6 s). **Cross-slash** (two crossing lines drawn on the ground through where you stand, 0.6 s, CAN'T PARRY: step off the lines; open 1 s). **Heavy blow** (as built, CAN'T PARRY; now what he chooses against one who hides behind a shield). **Guard** (blade up when you swing at his front while he is not attacking: your blow worth half, half impact, and shots from the front turned aside, for 0.8 s; then 1.5 s before he can guard again). **Catch** (5.2). |
| **Master of a school** | 110 | All of the swordsman's, his combo three cuts at 0.26 s. **Palm** (inside 60 pixels, 0.2 s: half a blow, throws you 300 pixels and puts 20 on your strain; parry it). **Ring sweep** (as built: one gap, CAN'T PARRY). **Waiting stance** (1 s, told by a white stance and "HE WAITS": a blow on him is turned and answered; wait it out). **Side-step** (a quarter turn round you in 0.2 s before a combo, every 4 s). |
| **Bandit brute** (new) | 90 | **Cleave** (0.7 s, wide, 1.3 blows, throws you 260; open 1.1 s). **Shoulder** (a 300-pixel charge that shoves; open 0.9 s). |
| **Bandit with knives** (new) | 30 | **Two quick cuts** (0.22 s, 35% each). **Goes for your back**, and steps away after striking. |
| **A townsman with nerve** | 20 | One clumsy swing (0.5 s). |

**A squad, not a blob (`src/sim/squad.ts`).** Everyone fighting the same one of you shares a ring round that one.

- **Each takes a place on the ring at his own distance** (knives 50 pixels, a sword 70, a brute 80, a spear 140, a bow 300 or more), no two within 40 degrees of each other. The place behind your back goes to the knives first, then the swords. So five men are a ring, and with solid bodies the ring holds.
- **Two come in at once, and one archer shoots** (three with a captain alive to call it). Who goes is passed on as each finishes. **Those who wait do not stand still:** they hold their place fifty pixels further out, side-step, keep their guard up and call out (rule D: "nobody stands frozen").
- **An archer keeps a spear between you and him** while one lives.
- **Run from them and more come in:** one more attacker for every 3 seconds you have kept away from all of them.

### 5.4 Your own kit (`src/data/learned.ts`, `src/sim/learned.ts`; `src/sim/player.ts`)

- **Fists are a string:** jab, jab, cross (10, 10, 18; the cross has real impact). 3.4 a second as now. The string is lost after 0.6 seconds of not punching.
- **Three learned moves**, on the bind slots that exist (X, C, V, G). They are skills "of the body", in the one table of skills, with strain and rest like everything else:
  - **Iron Palm** (strike): a step in and a palm. 1.6 punches, **impact 40, and it goes through a guard.** Strain 16, rest 4 s. *The tool for the man who blocks.*
  - **Sweeping Leg** (space): a low turn that strikes everyone within 70 pixels, impact 18 each, and **pushes every body 90 pixels out.** Strain 18, rest 6 s. *The tool for the ring.*
  - **Cloud Step** (movement): a leap to where you point, up to 220 pixels, **over heads and low cover**, 0.28 seconds in the air (untouchable by a blade for the middle of it), a short landing in which you cannot act. Strain 14, rest 5 s. *Out of a ring; onto an archer; after one who runs.*
- **Your weapon's own skill** (Lunging Slash, Mountain Spin, Dragon Thrust) stays as it is, with impact added.
- **A plain bow** (new: the **Hunting Bow**): hold to draw (0.55 s), let go to loose one arrow; a tap is a weak shot. **Tuned to exactly the damage a second of today's Grey Spirit Dart** (about 52 on paper), for a reason: every one of the world's people has his health counted from what a fresh life's starting weapon deals (`heroAt`). Matched, nobody's health moves and the Tower's first floor takes as long as it did.
- **What a new life holds: an Iron Sword and a Hunting Bow; fists when a hand is empty.** It knows Iron Palm, Sweeping Leg and Cloud Step. (Question 2.)
- **Seen:** fists are drawn at the chest, left and right in turn, and a punch aimed down is an overhand that lands in front of your feet. **A sheathed weapon is not drawn at all:** empty hands. Drawing steel is a quarter-second flourish with a glint and a sound, so the moment is seen.

### 5.5 Spirit weapons become something earned (`from` on a row of `WEAPON_BASES`; `rollGear`)

The owner: "First ~30% of the game uses **fists and basic physical weapons** ... NOT rapid-fire spirit-dart machine guns! ... move to rarer/later Tower tiers so earning them actually feels transcendent."

| Kind | Which | Where it first turns up |
|---|---|---|
| **Martial** | Iron Sword, Great Saber, Spear, Twin Daggers, Hunting Bow | anywhere: a new life, a village smith, the Tower's first floor |
| **Spirit, slow and heavy** | Thunder Seal, Dragon's Breath Gourd, Fire Lotus, Sword Intent, Spirit Bow | the Tower, from floor 1, as now. Never in a shop of a village or a town |
| **Spirit, rapid-fire** | Spirit Dart (4.5 a second), Flying Talismans (5.5; I read "Card Shooter" as these) | the Tower's **second land** (floor 6 on) |
| | Needle Storm (12 a second) | the Tower's **third land** (floor 10 on) |

- **The dice stay in step:** a drop is still one roll; it chooses among the kinds that floor allows. So no world's dice move, only which kind a roll names on the early floors.
- **Nothing is taken from anyone.** A life that holds a dart keeps it. The tests that need a dart make one. `npm run list:strongest` is reprinted.

### 5.6 The Qi Shield (`src/sim/shield.ts`; `SHIELD` in `src/data/feel.ts`)

This is the owner's brief of N155, and it is also what the owner asked of the parry a week ago (N79: "starts off as a simple block but levels up into a parry"; N80: one "wayyyy too strong ... instantly maxes your strain bar and forces you to push through twice and take the stun just to not die").

- **Hold Space: the shield is up.** A shell of pale light on the side you face, **200 degrees wide.** Raising it costs 9 strain, as a parry does today. While it is up you walk at half pace, cannot strike, and your strain does not fall.
- **PERFECT: the first 0.16 seconds after the press** (today's parry is 0.2). The shell **flashes gold.**
  - *From one level with you or below:* you take nothing, **he is staggered for 1.2 seconds whatever his poise**, and the blow goes back into him (shots fly back as they do today). The parry chain stays.
  - *From one above you:* nothing goes back and nobody staggers. It is a better block: half the strain of a held one. "TOO STRONG TO TURN", as today.
  - No tapping your way to it: the shield must have been down for half a second before a press can be perfect.
- **HELD (after the gold has gone): the blow goes into your strain,** 0.8 strain for each point of damage, and nothing goes back. Arrows and shots too. From behind, outside the shell, it does nothing.
- **What cannot be parried cannot be blocked.** Crimson and gold still means move.
- **GUARD BREAK: a blocked blow that is more than the room left on your strain bar.**
  1. Your strain is full. What did not fit is the **overflow**, counted back into damage.
  2. **The two rings come, one after the other** (the Push Beyond rings the game has; the key is Space). While they close, he and you are locked blade to shield, and nobody else can hurt you.
  3. **Each ring passed takes a quarter of your full health off the overflow.** Whatever is left lands, and **never less than a tenth of your full health.**
  4. Then, passed or not: **you are stunned for 1.2 seconds and thrown 160 pixels clear, your strain is full, and you have no pushes left.** The shield will not rise again until your strain is under 70%.
  5. **A ring missed:** all of the overflow lands, and the stun. **No pushes left when it broke:** no rings, all of the overflow, and the stun.
- **Three examples, a fresh life (100 health, 100 strain):**
  - *A first disciple above you cuts for 56.* Held: 45 strain. The first is drunk. The second does not fit: a small overflow, two rings, the least bite. You stand at 90 health, full strain, no pushes, stunned. **Two blocks, and he has opened you.**
  - *A village master's blow, 105* (it kills unblocked). Held from fresh: 84 strain, it fits. The next breaks you.
  - *A town's captain, three rungs up, 160.* Held from fresh: 128 strain, 28 too many, which is 35 damage. Both rings passed: 10. One missed: 35. Unblocked: dead. **That is N80, as the owner told it.**
- **Seen and heard:** the shell; gold on a perfect; **cracks that spread as your strain passes 70%**; a shatter on the break; the rings as they are today.

### 5.7 Arenas with room in them (`src/data/arenas.ts`, `src/sim/arenas.ts`, asked by `src/sim/nodes.ts`)

Today's rooms: 24 by 14 tiles. The screen shows about 27 by 15.

| Arena | Size in tiles (in pixels) | What is in it | For |
|---|---|---|---|
| **The dojo floor** | 34 by 22 (1632 by 1056) | A clear mat field of 26 by 14 in the middle: more than the whole of today's room, with nothing on it. Four pillars at its corners, weapon racks and a dais along the walls | 1 against 1 |
| **The courtyard** | 44 by 30 (2112 by 1440) | An open middle of 20 by 14; a well; two low walls (low cover); a gate two tiles wide (a chokepoint) and a side alley round it (the second way); stacked crates (full cover) | 1 against 5, the watch |
| **The cave** | 40 by 28 (1920 by 1344) | A tunnel three tiles wide in; a chamber of about 22 by 16; rock pillars (full cover); a ledge the archers stand on; a back passage that loops round | 1 against 5, bandits; a cave's elite |

- **The camera follows you on both axes in an arena** (it is wider than the screen, so today's rule already lets it), and **in a duel it frames you and him together**, pulling out a little when you are far apart. The browser check measures it: you are never further than a quarter of the screen from its middle.
- **Rule D's five lines, for each brawl:** ground (cover, a chokepoint, a second way: the table above); people (three roles or more among five, a leader with three told moves or more: 5.3); **an opening** (a beat you see and hear: the captain's challenge and steel drawn together, the bandits stepping out of the dark); a payoff (what falls, and words for it); a clean screen (one strip for how the fight stands; the picture check).
- **The test room's new scenes:** DUEL: THE FIRST DISCIPLE. DUEL: THE CAPTAIN. DUEL: THE MASTER. BRAWL: FIVE OF THE WATCH. BRAWL: FIVE BANDITS. Each with **your rung** (0 to 5) and **your kit** (fists; sword; saber; spear; bow), changed without leaving.

### 5.8 The Live Feel Tuner (`src/data/feel.ts`, `src/sim/tune.ts`, `src/game/menus/tunerDrawer.ts`)

- **Every number of sections 5.1 to 5.6 is one row of one table** (`FEEL`): its name in plain words, what ships, the least and most the slider allows, its step. A rule asks `tuned(w, 'name')`. Outside the test room that is always the shipped number: **the drawer cannot touch a real journey**, and nothing of it is saved with a world.
- **The drawer:** a web-page panel 340 pixels wide down the right of the test room, opened and closed with **F8** or its tab. The fight goes on beside it. A slider moves the fight **at once**, with no restart.
- **A and B.** Two whole sets of the dials. **One key (B) swaps between them in the middle of a fight.** SAVE TO A, SAVE TO B, RESET TO SHIPPED. Both sets are kept by the browser, so a reload does not lose them.
- **COPY TUNED NUMBERS:** one press puts on the clipboard a short block of text holding **only the dials that differ from what ships**, and the build it was tuned on. The owner pastes it to me; I make those the shipped numbers.
- **Also on it:** RESTART THE FIGHT; FREEZE; and one live line (his poise, your strain, the seconds fought, blows taken and given, how long he has been stunned).

| Group | The dials (about thirty in all) |
|---|---|
| **A. Them** | move speed; length of every tell; speed of a combo (the gap between cuts); how long they are open after a move; their damage; their health; **how many come in at once** (1 to 5) |
| **B. Poise** | everyone's poise; how long a stagger lasts; how soon poise returns; **a kick's impact**; how many repeats before he reads you (2 to 6, or never) |
| **C. Bodies** | how hard bodies push apart; how heavy a braced man is; whether a dash passes through a body; every shove and knockback |
| **D. The Qi Shield** | **the perfect window** (0.06 to 0.30 s); **strain taken for each point blocked**; how wide the shell is; what a ring passed buys; the stun of a break; your pace behind it |
| **E. You** | your damage; your health; your rung; your strain bar; how far a dash goes; how long a combo's cut leaves you unhurtable |

## 6. The pieces, in the order they would be built

About **72 hours of work** in all (an estimate, in the same measure as the plans before it). Each piece is pushed to the alpha with its checks before the next begins. **Two stops for the owner's hands: after piece 3, and at the end.**

### Piece 1. The sandbox first: arenas, the drawer, four players, and the report that shows today's faults (about 10 hours)

- The three arenas, and the test room's five scenes (with today's fighters in them, as they are).
- The drawer, with A and B and the copy button, wired to the dials that exist today (speeds, damage, health, the parry's window).
- `tests/duel.ts` learns four players and the cheese hunt (section 7). `npm run feel:report` prints the new tables **with today's numbers in them: the faults, measured, before anything is mended.**
- The trial's drill bug is mended here (two lines, and its test).

### Piece 2. Bodies and poise (about 10 hours)

- `src/sim/bodies.ts` replaces `separateEnemies`. `src/sim/poise.ts`; the kick's and the fists' new rules; the stun that stops a clock; the short safety after a combo's cut.
- The poise bar on the screen; the dull sound and the chip of a blow that does not stagger; the crack of one that does.
- Lines 1 to 3, 9 and 12 of section 7 hold from here on.

### Piece 3. Kits and squads (about 22 hours). **Then STOP A: the owner plays the duels and the brawls with today's player, and dials the enemies.**

- `src/data/moves.ts`, `src/sim/fighter.ts`: the spearman, the archer, the swordsman, the master, the brute, the knives, the townsman. The old `swordsman` behaviour and the watch's rows are removed once their tests pass on the new one.
- `src/sim/squad.ts`: the ring, who comes in, who waits and what they do while they wait.
- The school's bout runs on the same kits.
- Lines 6, 7 and 8 hold. `npm run world:soak` and the health tests are run, though no rule of the world's own clock is touched.

### Piece 4. Your kit, and the Qi Shield (about 18 hours)

- `src/sim/shield.ts`: held, perfect, the break and its rings; the shell, its gold, its cracks.
- The fist string; Iron Palm, Sweeping Leg, Cloud Step; the Hunting Bow; what a new life holds; the spirit weapons' floors.
- The fists and the sheathed weapon as they are drawn (taken out of `GameScene.ts` into a small file of their own, so that file gets shorter, not longer).
- Lines 4, 5, 10 and 11 hold. `npm run list:strongest`.

### Piece 5. The whole table, the memory mend, the audit (about 12 hours). **Then PLAYTEST STOP #2.**

- Every line of section 7; the report reprinted; the owner's numbers from Stop A made the shipped ones.
- **"He remembers"** (section 8).
- `docs/HOW_IT_WORKS.md`, the testers' guide, `docs/REVIEW_LOG.md`.
- The self-audit by a fresh reviewer (new sums and exploits; the save; layer leaks; every changed picture at 1280 by 720 through the Sonnet picture check; every fight against rule D), its Medium and High faults mended.
- The whole browser check.

## 7. The lines it must hold (each a test; `npm run feel:report` prints them as tables)

**The four players** (`tests/duel.ts`), each of fixed skill, each twenty duels (five worlds, four in each), in the arenas:

- **The Kiter:** a bow, keeps its distance, circles, dashes once at a told blow. (Today's "average duelist".)
- **The Kick-Spammer:** walks up and mashes kick. Also a variant that times each kick on the wind-up.
- **The Shield Fighter:** a sword; raises the shield a fixed fifth of a second after a tell begins (so mostly held blocks, some perfect); strikes while he is open.
- **The Stand-and-Trader:** a sword; stands and swings; never blocks, never moves.

| # | The line |
|---|---|
| 1 | **A rung 0 Kick-Spammer cannot beat the first disciple, the captain or the master: 0 of 20 each**, in a real fight and in a trial bout. It never staggers the master once. |
| 2 | **Nor at their own rung:** it wins at most 2 of 20. Mashing one button is not a way to fight. |
| 3 | **The cheese hunt.** For **every single button and every pair of buttons** (fists, kick, each learned move, the weapon's skill, dash, shield), held and mashed at three rhythms, a rung 0 life fights the disciple, the captain and the master, and each fighter at his own rung. **No pattern wins more than 1 of 20 from below, nor 5 of 20 level.** And no pattern keeps anyone with poise stunned for more than a quarter of any ten seconds. *This is the line that looks for the next kick before the owner finds it.* |
| 4 | **The Shield Fighter, level with the disciple, wins 14 of 20 or more** with three tenths of its health left. From a rung below it loses 17 or more, its guard broken, and lasts at least half as long again as the Kick-Spammer did. |
| 5 | **The Stand-and-Trader, level, loses 15 of 20 or more** to the disciple and to the captain (their combo out-trades it), and beats a townsman. |
| 6 | **The Kiter, level with a swordsman, wins no more than 10 of 20** (today, with a dart: 20), and is closed on by his flying step at least twice a duel. Against a spearman, his rush catches it. |
| 7 | **The brawl, five of the watch.** At rung 0: dead inside 15 seconds, 20 of 20. At rung 2 (one above a village's watch), a fighter that blocks, sweeps when three are within reach and leaps when ringed: lasts 25 seconds on average and wins 6 of 20 or more. **The Stand-and-Trader is boxed in** (three bodies or more within 60 pixels, on two sides or more, for 2 seconds) in 15 of 20. |
| 8 | **A squad, not a blob.** Never more in an attack at once than the dial says. The watch stand 70 pixels apart on average. Over twenty seconds, two of five or more are behind your back for a third of the time. Nobody who waits stands still for more than 1.5 seconds. |
| 9 | **Bodies.** Two thousand scrambles in each arena: nobody ends inside a wall; no two stay overlapped by more than 4 pixels for half a second; five men pushing you into a corner never push you through it; a way out of a ring is ready within 5 seconds. |
| 10 | **The guard break's sums,** as a table: for each blow and each room left on the bar, the rings, the damage, the strain and the pushes are what 5.6 says. Both rings passed never kills one who had more than a tenth of their health. |
| 11 | **The Tower as it was.** The bot and every Tower test green with no number changed. No rapid-fire spirit weapon drops before floor 6. The world's dice fall as before. |
| 12 | **You are not locked either.** Two attackers never hold a player stunned or staggered for more than 4 seconds in any 10. |
| 13 | **A duel is a duel.** Level, against the disciple, the captain and the master, the Shield Fighter's duel lasts 15 to 45 seconds. No blow of anyone level with you takes more than 4 tenths of your health. |

**The browser check** gains a part `fight`: each scene of the test room opened; the drawer opened, a slider moved, B pressed, the copy read back; the shield raised, gold, cracked and broken; a weapon sheathed and drawn; a punch thrown downward. A Sonnet sub-agent looks at every picture.

## 8. "No one here knows you": mended in this step, small (question 9)

**Fable's pick: mend it now.** It is three hours, it is all in the rules (`src/sim/`), and Step 2's hub will speak through the same `dialogue.ts`, so nothing is thrown away.

- A fight, a fall and a cell leave a mark: on the named person who fought you, felled you or holds the post whose cell held you (through `src/sim/acts.ts`, the only file that changes a person), and on the place, for its unnamed watch.
- His first glance, and "what do you make of me?", read the mark: "You drew on my men two days ago, and sat in my cell for it. I have not forgotten." It weighs on what he thinks of you, as a term of the rule, with a number.
- It fades by the place's own clock, as a price on your head does.

## 9. What the code will look like

**New:** `src/data/feel.ts` (every dial: bodies, poise, shield, the safety after a blow), `src/data/moves.ts` (the kits), `src/data/arenas.ts`, `src/data/learned.ts`. `src/sim/bodies.ts`, `poise.ts`, `fighter.ts`, `squad.ts`, `shield.ts`, `learned.ts`, `tune.ts`, `arenas.ts`. `src/game/menus/tunerDrawer.ts`, `src/game/heldView.ts` (the weapon, the fists, the sheath), `src/game/shieldView.ts`. `tests/bodies.test.ts`, `poise.test.ts`, `shield.test.ts`, `squad.test.ts`, `cheese.test.ts`.

**Changed:** `src/sim/enemies.ts` (the people's code leaves it for `fighter.ts`; `strike` asks the shield; the beasts stay), `combat.ts` (a blow carries impact), `player.ts` (the shield, the string, the learned moves), `strain.ts` (the break uses the rings that are there), `core.ts` (the short safety), `martial.ts` and its table (poise by kit), `schools.ts` (the drill; the bout on the new kits), `gear.ts` and `weapons.ts` (the floors), `testroom.ts` and its table, `nodes.ts` (asks the arena table), `dialogue.ts`, `glance.ts`, `acts.ts` (the mark). `GameScene.ts` loses lines to the two new view files. `tests/duel.ts`, `tests/feel.test.ts`, `scripts/browser-check.mjs`.

**Not touched:** the world's clock, roads, economy, people's minds beyond the one mark; the Tower's floors, beasts and guardians; `src/game/portraits/*`.

## 10. What is not in this step

- **Step 2** (the continent map, the town hub, Shadow / Stake Out, Break In): not planned here. It has things to ask before it is planned (`docs/ROADMAP.md`, "Step 2").
- **The Technique Table** and the workbench (question 1). **Horn calls** to those at your side. **Sieges.** Companions who fight with kits of their own (an ally gets a body that pushes, and no more).
- **Doors and which buildings can be entered:** the two doors and the buildings that cannot be entered are findings about the walked village, which Step 2 replaces. Not mended here.
- **New Tower content, guardians' patterns, bullet-hell changes.** **Multiplayer.** **Portraits** (`portrait-builder` is parked).
- **Where a move is learned.** In this step a life knows its three from the start. Schools teaching them belongs with the hub.

## 11. Questions for the owner (each with Fable's pick; "approve all" takes every pick)

1. **Is the Technique Table part of Step 1?** N149 put it off "so all techniques are built together when we next touch combat", and this is that. The scope of N155 does not name it, and names the "Ultimate Technique" mini-game as coming "post-Technique Workbench". **Pick: not in Step 1.** The three learned moves are built as rows the Table can later take apart and recombine.
2. **What does a new life hold?** **Pick: an Iron Sword and a Hunting Bow, fists when a hand is empty, and the three learned moves.** The bow is there because the Tower's first floors throw shots that need an answer at range. Others: fists alone (the first weapon is earned); or a choice of one of four at the start.
3. **Where do spirit weapons begin?** **Pick: the table of 5.5** (slow ones from the Tower's floor 1; darts and talismans from its second land; Needle Storm from its third; none in a village's or a town's shop).
4. **Do the Tower's beasts block you too?** **Pick: yes, lightly** (you wade through a swarm). If the bot's clear times move by more than a tenth, the Tower keeps today's rule and I say so.
5. **Does a dash pass through a body?** **Pick: through one man, not two.**
6. **What does a perfect parry send back?** Today: one hit of your own weapon. N79 says "parry dmg should be based on the attack that was parried". **Pick: N79: the blow itself.**
7. **The shield: the side you face, or all round?** **Pick: the side you face, 200 degrees.** A ring of five then matters.
8. **How many come at you at once?** **Pick: two, and one archer; three with a captain.** A dial.
9. **The captain's memory: now, or with Step 2's hub?** **Pick: now** (section 8).
10. **Is "he reads your kick" too hard a punishment?** **Pick: only swordsmen, masters and elites; only from the fourth in a row; told in words.**
11. **Two stops, or one?** **Pick: two** (after piece 3, to dial the enemies; at the end, to play it whole).
12. **Were the disciple and the master beaten on the mats (a trial bout), or in a real fight?** Not a pick: I need it to know whether section 1 found the whole hole.

## 12. Holes I see, each with what I would do about it

1. **Solid bodies jam in doorways and corridors,** and a jam is worse than a blob. *So:* a fighter who has made no ground for 1.5 seconds side-steps or gives way; the scramble test; the Tower's beasts light, with a way back to today's rule.
2. **"Two at a time" can look like men queueing to be hit.** *So:* those who wait must move, guard and call; more come in when you run; and it is a dial.
3. **A blow that does not stop him can feel like a blow that did nothing.** *So:* the poise bar, a chip and a dull sound on every such blow, a loud crack on the stagger. If it still reads as "immune" at Stop A, poise comes down before anything else.
4. **A guard break in a brawl is death:** stunned among five. *So:* nobody else can hurt you while the rings close, and the break throws you clear of the ring. It is still the price the owner named.
5. **Everyone's health is counted in seconds of a ranged weapon's fire.** A sword lands fewer blows through guards and poise, so duels may run long. *So:* line 13 holds them to 15 to 45 seconds, and I expect to bring the `fell` numbers of `MARTIAL` down. They are on the drawer.
6. **A scripted player is not a person.** The kick was found by hands, not by a test. *So:* the cheese hunt (line 3), the drawer, and two stops. I do not promise there is no fourth trick; I promise a test that goes looking.
7. **An old life holding a dart still has it on the land.** *So:* a swordsman and a master turn shots aside from the front while they guard (they do so in a bout already), the flying step punishes distance, and line 6 measures it.
8. **Melee on the Tower's floors of bullets.** This step does not make the Tower kinder to a sword; it gives a new life a bow. Whether the Tower should change for the wuxia opening is a question for after Stop #2.
9. **This plan is large for "tight".** If it must be cut, the order to cut in is: the bandit kits (the watch's five stand in for both brawls), then the cave, then the master's side-step and waiting stance. Never: bodies, poise, the shield, the drawer, the cheese hunt.

## 13. When it is done

The owner opens the test room, fights the disciple, the captain and the master, then five of the watch and five bandits, with the drawer open, and says whether it slaps. What they dial becomes what ships. Then Step 2's plan is written (`docs/OVERWORLD_HUB_PLAN.md`), with its own stop, and its arenas, kits and shield are the ones built here.
