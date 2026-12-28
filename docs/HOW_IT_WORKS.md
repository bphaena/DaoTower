# How it works

A plain-language write-up of every mechanic and number in the current game (V2), and how the code is organized.
Every number below lives in `src/data/` and can be changed without touching the rules.

## The shape of a journey

1. **Title screen.** NEW GAME opens the difficulty box (Normal, Hard, Hardcore), then a screen to choose how you look. CONTINUE appears when a journey is saved.
2. **The Overworld**. Safe. Heal, shop, repair, store, refine, visit your house, then walk into the tower gate.
3. **The tower: five lands**, in an order that is different in every world. You cannot go home from a land until its ruler is dead.
4. **The Overworld** again after each ruler, one year later each time, with new stock in the shop (better once the news of the cleared land has reached the place: "The Tower feeds the markets").
5. Killing the fifth ruler opens ascension.
6. **The Heavenly Realm.** The life is written on the Stele of Incarnations and makes your true form stronger. From the World Gate you go back down to the world you left, or are born into a new one.

## Controls

| Key | What it does |
|---|---|
| W A S D | move |
| Mouse | aim |
| Left click | attack (ranged and daggers: hold to keep attacking; sword, saber, spear: one press a swing; hold and release for Sword Intent) |
| Right click or F | kick |
| R | recharge qi |
| Shift | dash: you cannot be hurt mid-dash |
| Space | parry: press just before a hit lands |
| Q | switch weapon (an empty slot is your fists) |
| 1, 2, 3 | eat or drink what is in that place on your belt |
| V | transform, once you are a true monster |
| C | the skill of the weapon in your hands, once your proficiency with that kind is 3 |
| E | use, talk, pick up, open a chest, close a menu. In your house: put furniture on the spot you face. On a weapon, with a weapon already in each hand: a tap puts it in your pack, **holding E** swaps it into your hand |
| G | use your robe's art, if it has one |
| Esc, P or Tab | pause (there is a RESUME button too), and see everything about your weapons, robe and boots (C there shows the controls) |
| M | sound on / off |
| Z (hold) | **awareness**: while you stand still and do not attack, the view pulls out so you see further around you, and further the higher your level (15% more at level 1, 3% more each level after, never more than twice as far). Moving, attacking, kicking, dashing, being hit or letting go brings it straight back. Only what you see changes: enemies notice you from as far as ever. (Owner, 2026-12-20. Numbers: `AWARENESS` in `src/data/balance.ts`.) |

**Test switches.** On the pause screen, bottom left: GOD MODE (G) means nothing can hurt you, INSTAKILL (K) means everything you hit dies at once, NO STRAIN means nothing you do costs strain. All turn off whenever the game is loaded.

**Gems for testing** (owner, 2026-12-25, archive N137: "I need a button to give myself gems for testing"). On the pause screen, bottom right, under TEST ROOM: "+1000 GEMS (now N)". Each click gives 1,000 gems (`TEST_RULES.gems`) to the player whose pause screen it is, up to 9,999,999 (`gemsMost`); the button shows the purse. `giveGems` in `src/sim/testrules.ts`. Unlike the switches, the gems are kept: they are saved with the journey like any others. They are not counted among the gems a life earned.

**The test room** (owner's brief of 2026-12-22; built first: "A", archive N77). On the pause screen, bottom right: TEST ROOM opens a list of scenarios, and GO drops a set-up cultivator into one room with a few enemies, to try one thing. What to try is written at the left of the screen. It is a world of its own: nothing in it is saved, your journey is not touched, the enemies come back 3 seconds after the last one falls, and a death starts the room over. Leave through the pause screen (RETURN TO THE TITLE); CONTINUE on the title screen brings your journey back as it was last saved. Six scenarios so far. STRAIN: level 1, an Iron Sword, Twin Daggers, a robe with Fire Blast. PASSIVES: level 16, a dart and a sword with every trait slot filled, and Wind Step boots. SKILLS ON PARTS: level 10, a sword whose parts carry two whole skills (one of them well practised), and a dart with two of three pieces. BIND SETS: level 16, a dart with passives to switch, a sword with three skills, a robe with Fire Blast and Wind Step boots. THE TWO SUMS: level 10, a Grey sword and a Dark Matter sword, a Red robe with Fire Blast, three Rune Golems. ELEMENTS: level 6, a water sword and a fire dart against two imps (fire), a golem (metal), a goblin slinger (water) and a warg (wood). HEAVY WEAPONS: level 1, an all Gold sword (heavy, 6.3 times) and a Radiant sword (one swing nearly fills the bar), with no robe or boots. STRAIN's sword and daggers are Grey since that day. NAMED PARTS: level 10, a Red sword of two Demon parts and a Mire part that carries the saber's spin (which needs bond 2 and proficiency 2), and an all Silk dart; proficiency 1, so the sword's own skill opens as you fight. SKILLS ON PARTS and BIND SETS start at bond 2 and proficiency 2, which their borrowed skills need. (The levels of PASSIVES, SKILLS ON PARTS and BIND SETS were raised on 2026-12-22 to the level their weapons suit, so that those scenes show what they were made to show.) Scenarios are rows in `SCENARIOS` (`src/data/testroom.ts`); the rules are `src/sim/testroom.ts`. The room has a furnace of its own, bottom left (in no land). A ninth scene, MATERIALS (alpha): a Demon sword, gems and a pack of Raw Silk, Grave Moss and Quicksilver to feed it.

**Test rules** (owner, 2026-12-18: "keep inventory, enemy health, loot rarities"). On the pause screen, bottom right. Click a button to change it. Like the test switches they are never saved: they are off again whenever the game is loaded. Anything switched on is named in pink at the left of the screen while you play.

- **NO DEATH COST**: a death costs no durability, drops nothing, and does not end a Hardcore life.
- **ENEMY HEALTH**: each click turns it to x0.5, x2, x4, then back to x1. Enemies already on the floor change at once.
- **LOOT**: each click turns it to +1 tier, +2 tiers, then back to normal. Drops from enemies, guardians and chests may be that many tiers above what the floor allows, and are 3 or 5 times luckier. (Shops and the hidden merchant are not changed.)

**Seeds** (owner, 2026-12-18: "Seed picker for seeded runs", "Run seeds"). A world is built from one number, its seed: the order of the lands, every floor's map, where the hidden markets and puzzle rooms are. The pause screen shows it at the top left ("World seed"). On the title screen, where you choose what death costs, press **S** (or click the "World seed" line), type a number (or paste one with Ctrl+V: the world map and the World Inspector have a COPY SEED button) and press ENTER: the new game is that world. Leave it alone for a random world. Any seed the game itself gives can be typed (up to 2147483646; until 2026-12-23 only nine digits could be). Fights still play out differently each time.

In menus, the number keys and F pick the options shown in [brackets]; the mouse works too.

## You

- 100 health, +6 per cultivation level. Walk speed 190.
- After being hit you cannot be hit again for half a second.
- **Dash:** very fast for 0.15 s, safe for 0.2 s, ready again after 0.8 s.
- **Parry:** lasts 0.2 s. A caught shot flies back 1.7 times faster. A parried melee attacker is hurt and stunned 1.7 s (a guardian 0.9 s) and takes 50% more damage while stunned. A parry that catches nothing has a 0.6 s wait. Purple attacks cannot be parried: dash.
- **Parry chain:** the first shot a parry catches comes back with its own damage, or one hit of your weapon if that is more, times your chain. Any other shots caught by the same press come back with only their own damage. A parried melee attacker takes one hit of your weapon times your chain. The chain starts at x1 and each parry in a row adds 0.5, up to x3. A parry that catches nothing, 6 s without a parry, dying, or a new floor puts it back to x1.
- **Critical hits:** 5% chance, 2.5 times damage.
- **Battle momentum:** every kill heals 2 and gives +20% speed and +25% attack rate for 4 s, stacking up to 3 times.

### Strain

(The owner's brief of 2026-12-22, step 1, and their answers of 2026-12-21: archive N67 to N77. Piece 1 of five; every number is a first guess, in `STRAIN` in `src/data/skilltable.ts`. The rules are `src/sim/strain.ts`.)

**Everything you do is a row in one table of skills**, and every row costs strain: a basic attack with each kind of weapon, each kind's skill (C), each robe art (G), and your body's own moves: fists, the kick, the dash and the parry. What a piece of gear gives is called an ability, what your body does is called a skill; they work the same way. (`SKILL_TABLE` in `src/data/skilltable.ts`. The transformation on V and the boot arts are not in it yet.)

- **The strain bar** is beside your health. It fills with what you do and empties by itself. **There are two kinds of strain on it** (owner, 2026-12-22, after playing it: "not everything that hits the strain bar should be the same, some should build slowly and dissipate slowly, some should almost fill it in one swing, and drain pretty quick once you've recovered from that one swing"):
  - **Weariness, the slow kind.** Of every use, up to 10 is weariness. It leaves by 12 a second all the time, also while you fight, and by 16 a second once you have left your strain alone for 2.5 seconds. It is the deeper shade at the bottom of the bar.
  - **Sudden strain.** Whatever one use costs above 10. None of it leaves for 1 second after you last spent strain (you are recovering from the blow); then over 1.5 seconds it comes to drain by 50 a second. Every use of anything starts that second again. So a Fire Blast (28) puts on 10 of weariness and 18 of sudden strain, and left alone both are gone in under 2 seconds; a blow that fills the bar is gone in about 4.
  - The Twin Daggers are the exception: all of a cut is the sudden kind (their old stamina bar: it filled fast and came back fast).
  - (Until that day strain fell by 16 a second all the time, more than a weapon cost: the bar never filled.)
- **A dash holds your strain still.** Your first dash costs nothing: while it lasts your strain, of both kinds, and your recovery all stand where they were, and then they go on as if you had not dashed (the owner: "dashes should pause strain at first BEFORE causing it to go back up at all. So you can be high on strain and eek out a dodge"). A dash within 2.5 seconds of your last one costs its 12 and starts the recovery again.
- **A weapon is heavy or light for your level** (owner, 2026-12-22: "Traits and stats need to determine how much strain a weapons uses, finding an all gold weapon at level 1 should put a lot of strain on each use"; and: "the mid tier weapons on that floor should build up your strain a little, low tier weapons build it up almost not at all, and the best weapon on the floor should be draining to use for extended periods of time. This makes it so if you find a really good weapon 10 seconds into the first floor of a theme, you can't just use it to breeze through the rest of that theme. It will be useful in boss fights or certain scenarios"). A weapon is measured by the average tier of its parts.
  - Every level has a **best tier that turns up at it**: Orange at level 1, and one tier more for every 3 levels (Red at 4, Gold at 7, Radiant at 10, Prismatic at 13, Dark Matter at 16), counted in fractions between. **The tier that suits you is two under that**: Grey at level 1, Blue at 4, Orange at 7, Red at 10, Gold at 13, Radiant at 16.
  - A weapon of the tier that suits you costs its plain strain. **Each tier above that, up to the best, costs a quarter more** (x1.25). **Each tier above the best costs double** (x2). Each tier below the one that suits you costs a quarter less, down to half. This multiplies everything the weapon costs: its basic attack, its skills, and what its passives hold up, spike and add. Its card says `HEAVY x6.3` or `LIGHT x0.8`.
  - At level 1: Grey x1, Blue x1.25, Orange x1.56, Red x3.1, Gold x6.3, Radiant x12.5, Prismatic x25, Dark Matter x50.
  - **What that does** (measured, a sword swung without a rest at level 1): Grey never fills the bar. Blue fills it in about 27 seconds. Orange, the best of the floor, in about 12. Red, better than the floor should hold, in 3. Gold in three swings (37.5 each). A Radiant sword nearly fills it in one (75), and the swing after is a push. A Dark Matter sword costs more than the whole bar: every swing is a push, so it gives two swings and then a faint ("the perfect sword that ... puts them just one QTE over the strain bar ... might be worth keeping as a boss killer"). At the top of the bar a weapon swings only as fast as weariness leaves: the Orange sword at about half speed.
  - It is your level that counts, not the floor you stand on (Fable's reading: a floor's planned level and the level of the body that climbs it go together, and a weapon should not get heavier when you walk back down). (`src/sim/heft.ts`)
- **Tolerance** is how much you can bear: 100, +3 for each cultivation level above 1, and more from your true form (below).
- **What things cost:**

| What | Strain |
|---|---|
| A basic attack | 12 for every second of attacking: a slow weapon costs more a swing, a fast one less. That is what weariness leaves by, so a weapon that suits your level hardly builds any; a heavier one does (see above) |
| Twin Daggers | 6 a cut, about 39 a second, all of it the sudden kind: holding them fills the bar in about 3 seconds, and it drains fast after a second's rest. (Their stamina bar and WINDED are gone: owner, "A", N72) |
| Fists | 2.2 a punch |
| Kick | 9 |
| Dash | nothing for the first; 12 for one within 2.5 seconds of the last |
| Parry | 9 |
| A weapon's skill (C) | 12, +2 for each second it rests: 24 (Lunging Slash) to 36 (Shadow Flurry) |
| Frost Seal, Fire Blast, Bone Call (G) | 42, 28, 48 |

- **Bond** with a weapon makes it lighter: each bond level above the first takes 4% off the strain of its attacks and its skill.
- The rest times (a skill's seconds, the dash's 0.8) are unchanged for now; they will shrink with practice in a later piece.

**At your limit.** Something that would take you past your tolerance does not happen while you only hold its key down: the screen says AT YOUR LIMIT. Let go and press again, and you can **push beyond** (owner, 2026-12-21, N68 and N69):

1. A ring closes on you for 0.6 seconds. **Press the same key again as the ring meets its mark** (within 0.14 seconds of that moment; the mark turns white). Pass, and the thing happens: your strain goes past the end of the bar.
2. You have **two pushes** (the two pips beside the bar). They come back when your strain has **fully** recovered, and not before.
3. **Miss** (press at the wrong moment, or not at all): you are stunned for 2 seconds, and no push is used up.
4. **With no pushes left**, a fresh press at your limit still does the thing, and a moment later your body pays: the first time you **faint** for 2 seconds; each time after that you lose **half the health you have left** and are stunned for 2 seconds (100, 50, 25, 13, 7, 4, 2, 1); **at 1 health the next one kills you**.
5. While you are stunned or fainted you cannot move or act, and a box in the middle of the screen says what happened and what the next push will cost. The line under the strain bar says the same at all times.
6. While a ring is closing you can walk, but nothing else that costs strain will happen.

**Passives** (piece 2; owner: "so I guess traits are more like passives?", archive N74). A weapon's traits and the arts of boots are passives, and none is free of strain. There are three kinds (the brief: "Some can be toggled, others just lower your strain tolerance by raising your base line current strain, some are conditional and only spike your strain when they are triggered"). Which trait is which kind is Fable's sorting; the numbers are at Gold and first guesses (`PASSIVES` in `src/data/skilltable.ts`; the rules are `src/sim/passives.ts`).

| Kind | Passives | What it costs |
|---|---|---|
| Always there | Might 4, Swiftness 4, Deep Well 3, Flowing Qi 3, Long Reach 3, Mountain Force 3, Tempered 2 | Holds your strain at least that high while the weapon is in your hands: the dark end of the strain bar. The bar never empties below it |
| Conditional | Insight 3 a critical hit, Fortune 2 a kill, Piercing 1.5 for each enemy a shot passes through, Rebound 1.5 a bounce, Life Drain 0.8 a heal | A spike of strain each time it triggers |
| Toggled | Split Shot +40%, Double Shot +50%, Sky Piercer +60% | Every basic attack with the weapon costs that much more while it is on |
| Toggled, boots | Wind Step +6, Iron Leg +5 | Wind Step holds your strain 6 higher while on; Iron Leg makes every kick cost 5 more while on |

- A passive of a lower tier costs less and of a higher tier more: 0.6 of the Gold number at Grey, 1.5 at Dark Matter.
- Only the weapon in your hands counts. Passives never hold more than 80% of your tolerance.
- A spike never starts a push, and never lifts your strain past 125% of your tolerance. Above your tolerance you are simply at your limit until it falls.
- Your pushes come back when your strain is down to the base line your passives hold.
- **Switching a toggled passive:** pause, and on YOUR GEAR (or SPARES) click its row, marked [ON] or [OFF]; for boots, click the art's name. Switched off, it does nothing and costs nothing. It stays as you left it, and is saved.
- A weapon's card has a Strain row: what a swing or a shot costs you, and what the weapon holds your strain at. On the pause screen each trait is one short row with its strain at the right; point at it to read it in full.
- A robe's art is not a passive: it is used with G and costs strain when used.

- GOD MODE: a push still stuns, but takes no health and never kills. NO STRAIN: nothing costs anything.
- Nothing of strain is saved: you arrive everywhere rested.
- The table can mark a row "super" (a push needs both timed presses in a row, and stuns you even when passed). No row is marked yet: it is a reading of the owner's words that is not confirmed.

### Cultivation level

- Experience comes from kills (more from higher-level enemies) and a lot from guardians.
- Level 2 needs 60; each level after needs 20% more than the last.
- Each level: +6 health, +4% weapon damage, +10% fist and kick damage. Levelling up heals you fully.
- The level is shown as a realm with three stages each: Mortal, Qi Gathering, Foundation, Core Formation, Nascent Soul, Spirit Severing, Dao Seeking, Immortal Ascension.

## Weapons

You carry two slots. You start with a Grey Spirit Dart and one empty slot.

**Ranged (use qi).** Each holds a qi charge (shots before recharging) and spare qi. Recharging takes time. With no spare qi you can still "draw qi from the air", 3 times slower.

| Weapon | What it is | Damage | Attacks / s | Charge |
|---|---|---|---|---|
| Spirit Dart | steady, accurate, extra crit | 13 | 4.5 | 12 |
| Thunder Seal | slow heavy bolt, passes through one enemy, shoves | 34 | 1.7 | 6 |
| Needle Storm | a stream, short range, gets wilder | 6 | 12 | 32 |
| Dragon's Breath Gourd | seven embers in a cone, close range | 8 x 7 | 1.3 | 5 |
| Spirit Bow | three arrows per pull, long range | 11 x 3 | 1.9 | 24 |
| Fire Lotus | slow, bursts on landing | 38 in an area | 0.9 | 3 |
| Flying Talismans | bounce off walls twice, pass through one enemy | 9 | 5.5 | 20 |
| Sword Intent | hold to charge 0.8 s, release a blade through everything | up to 75 | 1.4 | 4 |

**Melee (no qi).** Iron Sword (quick, wide, extra crit), Great Saber (slow, huge, throws enemies back), Spear (long narrow thrust), Twin Daggers (very fast, very short). A swing hits everything in its arc. **A swing can also cut enemy shots out of the air.** Each shot inside the swing gets one roll of the dice. If it wins, the shot is destroyed (not sent back; that is what a parry is for) and the blade loses 0.6 durability, about ten swings' worth. The chance comes from the blade's hit against the shot's: strength = (blade damage ÷ shot damage) × (1 + 0.2 for each rarity tier of the blade), and chance = strength² ÷ (strength² + 2.5), never below 3% or above 99%. Roughly: a Grey Iron Sword cuts about 7 in 10 of what the first floor throws and almost none of what the last ruler throws; the rarest blades cut ordinary enemies' shots 99 times in 100. Heavy blades cut better than daggers, which swing more often. A broken blade cuts nothing. Fists and kicks do not cut. Shots that cannot be parried cannot be cut. Bombs, beams and shockwaves are not shots.

**Weapons are made of parts** (owner, 2026-12-19; the first steps of the loot made of parts). Every weapon has three parts for now: a sword, saber, spear or daggers has a **blade, hilt and handle**; a ranged weapon has a **core, channel and grip**. Each part has its own rarity. The blade or core's rarity sets the damage; the hilt or channel's sets the speed; the handle or grip's sets the third line (qi charges, or reach). A better **handle** also reaches further and throws harder (a share of its rarity's bonus: 15% into reach, 25% into knockback, so Gold +11% reach and +19% knockback, Dark Matter +32% and +53%), and a better **grip** recharges quicker (recharge time divided by 1 plus 25% of the bonus: Gold 16% quicker, Dark Matter 34%). These three are first guesses (`handleReach`, `handleForce`, `gripRecharge` in `GEAR_TUNING`, `src/data/weapons.ts`); a weapon from before parts reads them at its own rarity. A weapon you find rolls each part separately, so "a grey handle blue hilt and red blade" happens. The weapon's name and colour go by the **average** of its parts, and three small bars by its name show each part's own colour, in that order. Weapons bought in a shop, and old weapons, are the same rarity all through. A furnace breakthrough raises every part one tier. Not built yet: elements.

**The Furnace of Nine Fortunes** (owner, 2026-12-19: the furnace as a slot machine, "obvious that the parts are reels"). Put a weapon in the Refining Furnace and the whole screen becomes the machine; robes and boots (T) still get the furnace screen described below.

- **Each part is a reel.** It shows the part's tier in the middle, the tier above and below it, what the part gives the weapon, and its chances. **Beside each part stand its traits, each a small reel of its own** (see Traits, below).
- **Lock the reels you want to keep** (click a reel, its button, or keys 1, 2, 3) and **spin the rest** (the big button, or F). Each spinning reel costs gems: 0.45 of the old refining price at that part's tier (it was a third until 2026-12-23), more on a hot furnace, less for a worn item (below). The screen says the price before you pull.
- **A pull wears nothing, and mends a little** (owner, 2026-12-23, archive N122: "Spinning a weapon should not use durability anymore, in fact it should repair it, very slowly, and the cost of spinning should be discounted based on how damaged your weapon is (up to like 30% if it's under 30%) but over all should be a bit more expensive to spin, esp with a full health weapon."). Each spinning reel gives back 1 durability of 100 (`MACHINE.mendPerReel`; `spinMend`), never past whole, on a free pull too. **The more worn the item, the cheaper the pull** (`wornDiscount`): nothing off for a whole one, 30% off at 30% durability and below (`MACHINE.wornOff`, `wornAt`), evenly in between. So a whole item's pull costs 35% more than it did, and one at 30% or less about 5% less than it did. A broken item is pulled like any other. The numbers are Fable's first guesses. The same for robes and boots.
- **First pulls are free** (owner, 2026-12-21: "the first roll should always be free and have no chance of regression"; asked whether that meant each weapon or each machine: "C both"): no gems. Every weapon's first pull ever is free (the count is kept on the weapon, `spun`), and so is your first pull at each machine in a life (kept on the player, `machines`). One free pull uses up both. The button says FREE and the line under it says which.
- **A spinning part gets new numbers** (its stat lines; its traits are not touched; owner, 2026-12-20: "regular spins should just give you stats"). A regular pull never changes a part's tier: parts rise only in the True Fire, below. A pull never makes a part worse.
- **No pull breaks a weapon any more** (2026-12-23, archive N122). Until then (owner, 2026-12-20: "if you hit 0 durability there's a chance for each part to downgrade") a pull cost 5 durability a reel, and the pull that took the weapon to 0 broke it: each spinning part could drop a tier, and it could not be pulled again until mended. That rule, `spinWear`, `spinBreaks`, `canSpin`, `dropChance` and the landing `'down'` are gone.
- **Heat** (owner, 2026-12-20: "a bar that charges from cold to hot and each pull heats it up a little, at full it gives a much higher chance of a 'feature'"). The bar stands left of the reels, cold blue at the bottom and white-hot at the top. Each spinning reel adds 0.05 heat. A grey weapon's bar is full at 1, and **a better weapon needs more** (a quarter more for every tier: a gold weapon needs 2; the owner: "It should also be harder to build for higher tier weapons"), so the same heat fills less of a better weapon's bar. **The heat stays where you left it for the whole life** (owner, 2026-12-21: "A"), for each machine, and is saved. A new life starts cold.
- **Feeding** (owner: "paying in with a valuable weapon should boost that meter"). FEED, right of the reels, lists the spare weapons in your pack. Click one, then click it again to be sure: **a fed weapon is gone for good.** It adds 0.2 heat and 0.15 more for every tier it has (Grey 0.2, Red 0.65, Gold 0.8), never past a full bar.
- **The True Fire** is the furnace's feature. The chance a pull wakes it is shown under the bar: 2% cold, rising to 25% just under full (15% until the balance pass of 2026-12-22), and **60% at a full bar**. When it wakes, the furnace's reels turn for a moment and then **the fire has a screen of its own** (owner, 2026-12-20: "a more traditional slot machine screen where a certain reel causes one or all of the parts to upgrade"). First **the fate reel** says which spinning part the fire takes: one of them, or 1 time in 4 **all of them** (owner, 2026-12-21: "A is good for now"). Then a tier reel turns for each part taken: it lands on a tier, and the part **takes it if it is better than its own**: it can rise several tiers at once, and never falls. Each reel shows its chance to rise (a Grey part 90%, Blue 68%, Orange 41%, Red 21%, Gold 8%, Radiant under 3%: Gold is the standard and anything above is rare). Locked parts are left alone. Afterwards the furnace is cold. The pull that breaks the weapon never wakes it. Locking every reel but one aims the fire at that part. F, or the button, goes back to the furnace, which says what the fire did.
- **Leaning** (owner: "If you feed it a red ice element weapon you're more like to get red ice element part"; "It ups the odds of red parts but not just generally better rolls that includes for when your weapon is already higher than red"). The furnace leans toward the tier of the last weapon you fed it, shown right of the reels, until the True Fire next wakes. That tier is landed on four times as often, which crowds better tiers out: leaning Red helps a part below Red and hurts one at Red or above.
- **Every reel spinning, the fire taking them all, and every part rising is a BREAKTHROUGH** (no line gets worse, +10% to all stats, fully mended).
- **A pull of the traits** (the second button, or G; owner, 2026-12-20: "sub options to spin traits and have different rarities of traits so that there are more reels on screen"). Click a trait reel to lock it (or keys 4 and up). Every trait reel that is not locked comes up afresh: a new trait, or 15% of the time empty. Its tier is anything from the lowest that trait exists at up to its part's tier, lower tiers likelier (each tier up is four fifths as likely), and **never higher than its part** (owner, 2026-12-21: "A"). Each spinning trait reel costs a fifth of the old refining price at its part's tier and 3 durability, and warms the furnace by 0.03. First pulls are free here too. The True Fire wakes only on a pull of the parts. The pull that breaks the weapon may drop each part whose trait reel was spinning.
- The weapon's name and colour follow the average of its parts afterwards. Rules: `src/sim/machine.ts`; numbers: `MACHINES` in `src/data/machine.ts`, one row for each machine (there is one so far; the owner wants about ten); the screen: `src/game/menus/machineMenu.ts`. All numbers are first guesses. For weapons, the sealing and refining described below is gone: it is for robes and boots.

**How melee is swung** (owner, 2026-12-19, after playing: "with the sword I just ran into people holding it down and it usually worked out"; committed swings "for big and medium swords", stamina "with the daggers").

- **Iron Sword, Great Saber, Spear: one press, one swing.** Holding the button does nothing more. Each swing holds you still for a moment (sword 0.18 s, spear 0.22 s, saber 0.32 s); a dash still gets you out. A press up to 0.2 s too early still swings. To match, each hit is a little bigger and swings a little slower: sword 30 damage at 2 a second (was 24 at 2.6), saber 70 at 1 (was 62 at 1.05), spear 34 at 1.7 (was 30 at 2).
- **Twin Daggers: hold to keep cutting, on strain** (see "Strain"; until 2026-12-21 they had a stamina bar of their own, described in the rest of this line, which is gone). Each cut costs a tenth of the bar (shown by the weapon, bottom left). It starts to come back half a second after the last cut, at 70% of the bar a second. Cut until it is empty and you are **WINDED**: no cuts until half is back.
- Fists and the kick are unchanged. The numbers are `MELEE` and each weapon's `melee` entry in `src/data/weapons.ts`. All first guesses.

**Proficiency, affinity and weapon skills** (owner, 2026-12-19: weapons "level as you use it and hitting level milestones unlocks new abilities"; "your sword proficiency (general skill with a sword) and your sword affinity (skill with a particular sword)"). This is the first of three pieces the owner ordered: this, then weapons made of parts and the slot machine, then elements.

- **Proficiency** is your skill with a *kind* of weapon (all Iron Swords, all Spirit Bows...). Levels 1 to 10. It stays with you for the life, whatever you hold. Each level above the first: +1.5% damage with that kind.
- **Affinity** (shown as "bond") is with *one* weapon. Levels 1 to 5. It stays with that weapon. Each level above the first: +2% damage with it. A master knows any weapon of the kind at once: every 3 proficiency levels count as one bond level on a weapon you have never used.
- Both grow by 1 for every hit that lands with the weapon and 3 more for a kill. A Fire Lotus blast counts as one hit however many enemies it catches (3 more if any of them dies); its Insight and Life Drain work the same way, Life Drain healing once a blast. Fists, kicks, arts and allies grow nothing. Proficiency needs 30, 80, 150, 250, 380, 540, 740, 980, 1260 in all for levels 2 to 10; a bond needs 50, 130, 260, 450 for levels 2 to 5.
- **Milestone of proficiency:** at **10** the kind's own skill hits half again as hard. (Until 2026-12-22 the skill opened at 3 and was ready sooner at 6. Now a weapon's parts carry its skills, and a skill's own practice shortens its rest: see "Skills on parts" and "Practice" below.) A skill costs no qi.

**ON THE ALPHA SINCE 2026-12-22 (the owner's brief on step 2's refinements, archive N92): a part holds a WHOLE ability or nothing.** The thirds of skills described in this section, and the weaker version with two of three, are gone: they "feel weird and random on weapons". A found weapon: 1 in 10 carries two abilities (on two parts), 5 in 10 carry one, the rest none; of the weapon's own kind 6 times in 10, else of another kind that fits. A new part from the slot machine comes with an ability 1 time in 4 (so about 6 pulls of three reels in 10 bring at least one). A made weapon (the one you start with) carries its kind's own skill on its first part. Who may use an ability is unchanged (bond and proficiency by grade). **Old saves (save version 9):** every skill a weapon could use before, whole, in three pieces or as the weaker two of three, is a whole ability on one part now; a lone piece is gone. All these odds are Fable's first guesses.

**Skills on parts** (the owner's brief of 2026-12-22: "Abilities sit on parts. A part can carry a whole ability or a piece of one"; archive N73: no proficiency needed, "really make sure the odds are good on rolling complete skills and occasionally weapons with multiple!"; N74: a place of its own on each part).

- Every part of a weapon has one **skill place**, beside its trait slots. It holds a **piece** of a skill, a **whole** skill, or nothing.
- **Three matching pieces are the skill. A whole one on a part is a skill by itself.** Two matching pieces are a **weaker version** of some skills (the strikes: 60% of the damage and no stun; Needle Fan, Needle Ring, Dragon Roar, Arrow Rain, Talisman Ring: half the shots) and nothing for the rest. One piece is nothing.
- **Two ways to a skill** (owner, 2026-12-22, on the alpha: "there will be skill trees where you can unlock sword skills, some swords might come with sword skills (or special skills like fireball) letting you use a skill before you've technically unlocked it"; and: "Skill on weapons should require certain bond and proficiency levels that scales based on how good the skill (or I guess ability since it's on a weapon) is").
  - **From your own practice (a skill).** Skill trees are not built yet, so for now each kind of weapon has one skill, its own, and it is yours at **proficiency 3** with that kind, with any weapon of the kind, whatever its parts carry. (Fable's reading until trees exist; it is where the skill opened before 2026-12-21.)
  - **From the weapon (an ability).** What its parts carry, as below. You can use it before your practice has opened it, but you must know the weapon. Each ability has a grade: **grade 1 needs nothing** (the kind's own skill on a weapon that carries it); **grade 2 needs bond 2 with that weapon and proficiency 2 with its kind** (a skill borrowed from another kind of weapon: a sword carrying the saber's spin); grade 3 needs bond 3 and proficiency 4 (kept for the special abilities to come). A master of the kind knows any such weapon at once (every 3 proficiency levels count as a bond level, as before). (`ABILITY_NEEDS` in `src/data/mastery.ts`, `src/sim/abilities.ts`)
  - The weapon's abilities take the skill keys first, and your own skill comes after them. The card says which is which: gold for one you can use, "(yours)" for the one from your practice, orange with what it needs for one you do not know the weapon well enough for, and "at prof 3" for the kind's own skill before it opens.
- **A skill you have twice has a second charge** (owner, 2026-12-22, archive N100: "a weapon having a the skill on its self that you already unlocked should give you another charge of that skill and a slight bump to each casts power and strain"; on the alpha). A copy is: a part of the weapon in your hands that carries the skill (if you know the weapon well enough to use it), or your own practice having opened it. Each copy past the first is **one more charge**: you can use the skill again while it rests, and the charges come back one at a time, each after the skill's whole rest. Each copy past the first also makes **every use 10% stronger and 10% dearer in strain**. Three charges at most (the same ability on two parts, and yours by practice). The HUD says "Lunging Slash 1/2 READY"; the card says "x2". (`REPEAT` in `src/data/mastery.ts`; `skillCopies`, `skillCharges` in `src/sim/abilities.ts`. The numbers are Fable's first guesses. Nothing of the charges is saved.)
- The first skill is on **C**, its second on **X** (the bind slots: see below). Each skill rests by itself. (Between 2026-12-21 and this change, on the beta, parts were the only way to a skill.)
- **A weapon can carry a skill of another kind, if it fits**: any blade can carry any of the three strikes, any ranged weapon any volley. Shadow Flurry belongs to daggers and Instant Intent to weapons that gather qi. A volley on another kind of weapon is worth the same seconds of shooting (a slow weapon looses fewer shots, a fast one more, never more than 24).
- **A found weapon:** 1 in 10 carries two whole skills; 5 in 10 carry one skill in three matching pieces; the rest carry loose pieces (each part: a piece 7 times in 10). About 6 found weapons in 10 have a complete skill. A piece is of the weapon's own kind 6 times in 10.
- **A made weapon** (the dart you start with) carries its kind's own skill, whole. So does every weapon from a save made before this.
- **At the slot machine** each part's skill place is a small reel above its trait reels. The pull of the traits (G) turns every one that is not locked: it comes up empty 1 time in 10, else with a piece, or 6 times in 100 a whole skill. It costs gems and durability like a trait reel. **A skill reel that is part of a skill the weapon has starts locked**; click it to free it.
- A weapon's card says what its parts carry: the skill's name in gold, "(weaker)", or how many pieces of three.
- The numbers are `PART_SKILLS` and `SKILLS` in `src/data/mastery.ts`; the rules are `src/sim/partskills.ts` and `src/sim/skills.ts`. All first guesses.

**Practice** (owner, 2026-12-21: "Rest times go down faster with skill proficiency until it becomes spammable with your strain bar as the limit"; each skill has its own level, and dash and kick too).

- Every skill with a rest time has a **practice level**, 1 to 10: each weapon skill, each robe art, the dash, the kick, the parry. For this life.
- **Each use is practice**: 1, and 0.25 more for each second of the skill's own rest (a slow art is used less often). The levels need 8, 20, 40, 70, 110, 165, 240, 340 and 480 in all.
- **Each level takes some of the rest away.** What is left: 90% at level 2, then 80, 70, 60, 50, 40, 30, 15, and **none at level 10**: then only your strain holds it back.
- "None" still leaves a move its own time: a kick 0.2 s, a parry 0.2 s, a weapon skill 0.3 s, a robe art 0.6 s. A dash is ready as soon as the last one is over.
- The pause screen's **SKILLS** tab lists everything you can do right now: its key, what it costs in strain, its rest now (and what it was), and your practice. A new level is announced on screen.
- Saved with you. Save version 7. The numbers are `PRACTICE` in `src/data/skilltable.ts`; the rules are `src/sim/practice.ts`.

**The two sums** (the owner's brief of 2026-12-22: gear gives abilities, the body has skills; "functionally they are the same with difference being in the calculation").

- **An ability is the item's.** A weapon's hit, a skill on its parts, a robe's art. Its power is the item's own numbers, and a limited share of your body: **+4% for each level above 1.**
- **A skill is your body's.** A punch, a kick. Its power is your body's: **+10% for each level above 1**, and a limited share of the weapon in your hands, as its focus: a quarter of what that weapon is worth above a Grey one, **never more than +50%.**

| Weapon in your hand | A kick gets |
|---|---|
| Grey, broken, or none | nothing |
| Blue | +4% |
| Orange | +8% |
| Red | +13% |
| Gold | +19% |
| Radiant | +26% |
| Prismatic | +38% |
| Dark Matter | +50% |

- A punch has no weapon to go through, so it gets nothing from one.
- **A robe's art is an ability of the robe**: the art's own number, times the robe's rarity (Grey 1, Red 1.5, Dark Matter 3.6), times your body's share (+4% a level).
- What you wear (a Fierce line) multiplies both, as before.
- The parry returns a full hit of what you hold, as before. The dash and Frost Seal do no harm, so they have no sum.
- "The body's numbers" are its cultivation level for now: stats are not built.
- **Where to see it:** pause, SKILLS, and point at a row. The line under the list says where that row's power comes from.
- The numbers are `SUMS` in `src/data/skilltable.ts`; the rules are `src/sim/sums.ts`.

**Bind slots** (the owner's brief of 2026-12-22: "a few bind slots, two bind sets to swap between (a high strain set and a low strain set), and toggles for passives". How many and on which keys was not chosen by the owner: this is a first guess).

- **Four keys are yours to fill: X, C, V and G.** Each holds one thing: the first, second or third skill of the weapon in your hands, your robe's art, or your transformation.
- Until you change anything: **C** the first skill, **X** the second, **V** the transformation, **G** the art.
- **To change them:** pause, SKILLS. Each skill that can be bound has four small boxes, X C V G, and the one it is on is lit. Click a box to put the skill there; click the lit one to take it off. A thing is on one key at most; if you put it on a key that is taken, the two change places (or, if it had no key, the other loses its key).
- **There are two sets, and T swaps them.** Each set has its own keys.
- **A set also remembers which of your toggled passives are on** (Split Shot, Double Shot, Sky Piercer, and the boots' Wind Step and Iron Leg). Swapping sets switches them. **Set 2 starts with all of them off**: it is the low strain set. What you switch on or off while a set is up, that set remembers.
- A set remembers only what you are holding when you leave it: your two weapons and your boots.
- The HUD says which set is up, beside the strain bar. You cannot swap inside a menu or while stunned.
- Attack, kick, dash and parry keep their keys.
- Saved with you. The keys are `BINDS` in `src/data/skilltable.ts`; the rules are `src/sim/binds.ts`.

| Skill of | Skill | Rest |
|---|---|---|
| Iron Sword | Lunging Slash: leap forward and cut wide, twice as hard | 6 s |
| Great Saber | Mountain-Splitting Spin: one cut all the way around you that stuns | 9 s |
| Spear | Dragon Thrust: a charging thrust twice as long and twice as hard | 7 s |
| Twin Daggers | Shadow Flurry: for 3 seconds your cuts cost no strain | 12 s |
| Spirit Dart | Needle Fan: seven darts in a fan | 6 s |
| Thunder Seal | Heavenly Thunder: one bolt three times as strong, through everything | 9 s |
| Needle Storm | Needle Ring: twenty needles in every direction | 7 s |
| Dragon's Breath Gourd | Dragon Roar: a wide blast of twenty embers | 8 s |
| Spirit Bow | Arrow Rain: nine arrows in a tight fan | 7 s |
| Fire Lotus | Triple Lotus: three lotuses at once | 9 s |
| Flying Talismans | Talisman Ring: ten talismans in every direction | 8 s |
| Sword Intent | Instant Intent: a full blade of qi with no gathering | 8 s |

- The weapon panel (bottom left) shows your proficiency, your bond, and the weapon's skills on their keys (or the pieces it holds). Levelling is announced on screen.
- The pause screen's YOUR PACK tab shows a true monster's numbers as they are now, elder blood included (its bonuses, how much more it hits its own land's kind, and how long and how often its transformation is), from `formNow` in `src/sim/blood.ts`.
- The pause screen's YOUR GEAR tab shows the bond on each weapon card, and under the cards every kind of weapon you have practised: its level and a bar to the next level. The kind in your hands is gold.
- Saved with you (proficiency) and with the weapon (bond). Save version 6 (7 since practice and skills on parts). The numbers are `MASTERY` and `SKILLS` in `src/data/mastery.ts`; the sums are `src/sim/mastery.ts`, the skills `src/sim/skills.ts`. All first guesses.
- Not built yet: a weapon refusing someone whose proficiency is too low (the owner: "a wayyy off content thing"); proficiency carrying over between lives.

**Riposte.** Swing a blade just as an enemy's melee blow lands (within 0.2 s of starting the swing, with the enemy in front of you) and the blow is turned aside: you take nothing, and the enemy takes 1.25 times the blade's hit on top of the swing itself. It costs the blade 0.6 durability. It does not stun and does not build the parry chain: a real parry is still better. Blows that cannot be parried (a tyrant's charge) cannot be riposted.

**Fists.** What you use when the slot in your hands is empty. 10 damage, 3.4 punches a second, short reach.

**Legs.** A kick on right click or F, whatever you hold. 20 damage, a big shove and a 0.35 s stun, ready again after 0.75 s.

Fists and legs never break and use no qi.

### Rarity

Lowest to highest. Higher is rarer and stronger. The third column is for one **part** of a weapon; the fourth is how strong a trait of that tier is beside a Gold one.

| Tier | Strength | Trait slots on a part | A trait of this tier | Worth (gems) |
|---|---|---|---|---|
| Grey | x1.0 | 1 | 40% | 50 |
| Blue | x1.15 | 1 | 55% | 120 |
| Orange | x1.3 | 1 | 70% | 300 |
| Red | x1.5 | 1 | 85% | 700 |
| Gold | x1.75 | 1 | 100% | 1,500 |
| Radiant | x2.05 | 2 | 125% | 4,000 |
| Prismatic | x2.5 | 2 | 160% | 10,000 |
| Dark Matter | x3.6 | 3 | 175% | 25,000 |

### Traits (once called inscriptions)

(Since 2026-12-22 every trait is a **passive** and costs strain: see "Strain", "Passives". Three of them, Split Shot, Double Shot and Sky Piercer, can be switched off.)

**A trait sits in a slot on one part of a weapon, and has a tier of its own** (owner, 2026-12-20: "different rarities of traits"). A part has one slot; **a Radiant or Prismatic part has two, a Dark Matter part three** ("Only heavenly and above parts can have 2 or more trait slots"). **A trait is never a higher tier than its part** (owner, 2026-12-21: "A"): when a part drops a tier, its traits are cut down with it, a trait that does not exist that low is lost, and so is the trait in a slot the part no longer has. A weapon you find comes with each slot filled 6 times in 10. A weapon's card lists each trait in the colour of its tier.

A trait's tier says how strong it is. The numbers here are at **Gold**, the standard; the table above says how much of that the other tiers give. Two of the same trait on one weapon add up.

Might (+20% damage), Swiftness (+20% attack speed), Insight (+15% crit), Life Drain (heal 0.4 health per hit), Fortune (+25% gems), Tempered (wears out 50% slower; 20% at Grey, 80% at Dark Matter). Ranged only: Deep Well (+40% charge), Flowing Qi (-25% recharge time), Piercing and Rebound (1 more enemy or bounce up to Red, 2 at Gold and Radiant, 3 at Prismatic, 4 at Dark Matter). Melee only: Long Reach (+20%), Mountain Force (+60% knockback).

**Three exist only from a tier up** (owner, 2026-12-20: "split shot, double shot, a shot that pierces everything including walls (makes swords fire a small beam on every swing)"), and come up less often than the others:
- **Split Shot** (from Orange, ranged): two more shots fly out to the sides, each for 50% damage.
- **Double Shot** (from Red, ranged): every shot has a twin beside it, for 50% damage.
- **Sky Piercer** (from Gold, any weapon): shots fly through every enemy and every wall, and deal 50% damage past their first wall. On a melee weapon the swing is as it was, and every swing also fires a small beam through everything for 50% of the swing's damage.

The extra shots cost no qi. **From Radiant up a trait carries a grander name** ("upgraded versions of existing traits but we can rename them for impact"): Might is Titan Might, Swiftness Storm Hands, Insight Heaven's Eye, Life Drain Blood Feast, Fortune Dragon Hoard, Tempered Undying Steel, Deep Well Endless Well, Flowing Qi River of Qi, Piercing Sky Needle, Rebound Wild Echo, Long Reach Sky Reach, Mountain Force World Breaker, Split Shot Parting Heavens, Double Shot Twin Dragons, Sky Piercer World Piercer. Traits are re-rolled at the slot machine (a pull of the traits, above). Table: `TRAITS` and `TRAIT_TUNING` in `src/data/weapons.ts`; rules: `traitsOf`, `rollTrait`, `effectiveStats` in `src/sim/gear.ts`. Every number is a first guess.

### Elements

**A part is made of a material, and has a name** (2026-12-22, on the alpha; owner: "Maybe we do material based rolls like you could roll a demon part an undead part and an overworld part?"). A part's material is the land it comes from: **Demon, Silk, Death, Arcane or Mire** (the owner's names), or plain for a part from no land. The material carries the element. A part's name is its tier, its material and its place, then its passives, then its ability: "Gold Demon Core · Split Shot · Needle Ring piece" (`src/data/materials.ts`, `src/sim/partnames.ts`). The weapon's card has a line "Made of". The slot machine's reels each land on a whole named part: see "The slot machine, on the alpha" below.

**The slot machine, on the alpha: each reel lands on a whole named part** (2026-12-22; owner: "I agree with A": "Three reels. Each lands on a whole part, for example "Gold Demon Core · Split Shot · Fireball piece". You lock the parts you like and spin the rest."). This replaces, on the alpha, what the machine's section says of a pull's numbers and of the trait and skill reels.
- **A pull (F) gives every reel that is not locked a whole new part of the same tier**: its material and elemental rolls, its numbers, a passive in each trait slot (3 slots in 4 are filled, never above the part's tier), and its skill place (9 in 10 hold something: a piece, or 6 times in 100 a whole ability). A locked part stays exactly as it is. The pull of the traits (G) and the small reels are gone. Prices, wear, free first pulls, breaking, heat and the True Fire are as they were; parts still rise only in the True Fire (Fable's reading: a regular pull keeps the tier, as the owner decided on 2026-12-20).
- **Keep old or take new, reel by reel** (the owner's brief of 2026-12-22, archive N92: "you simply can't accidentally ruin a good weapon"; N93, N94). When the reels stop, nothing on the weapon has changed. Each reel that spun shows the part you hold above and the new part below, with the numbers each gives (▲ and ▼ mark a number that would get better or worse). A click, or 1 2 3, marks a new part; F answers: marked parts are taken with their numbers, every other part stays exactly as it was. Nothing marked is nothing taken. **Gems, wear and heat are spent either way.** Left unanswered, an offer waits; another pull, another weapon in the furnace, or a reloaded game drops it and the old parts stay. **What cannot be refused:** a tier lost to a break is gone from the old part and the new one alike. A part that rose (the True Fire, the 1 in 100) is a tier better only if you take it. A breakthrough mends the weapon at once.
- **A hot furnace costs more** (owner, archive N94: "each roll should already cost a bit more than the last (high heat spins should also cost more...)"): a pull's price is multiplied by 1 + the heat bar's share, so double at a full bar. A Grey weapon's pull of three reels fills about 24% of the bar (15% until the balance pass of 2026-12-22), so each pull costs about a quarter more than the one before, until the True Fire wakes and the furnace is cold. A free pull is free at any heat. First guess (`MACHINE.heatPrice`).
- **What a new part is made of** (owner: "A agree, though feeding the machine the right items can skew that to roll other things"): the land the furnace stands in, 2 times in 3; otherwise the part keeps its material. A furnace in no land (the overworld, the house) leaves the material alone. The screen says the chances under each reel.
- **Feeding skews the next pull** ("when multiple things are feed in at once they each contribute to the next roll"): every part of a fed weapon that is made of a land's material adds 15% to the chance that a reel lands on a fed material instead, up to 90%; among the fed materials each fed part counts once. The next pull uses them up. A fed weapon still warms the furnace and leans the True Fire to its tier. (`Player.fed`, saved; `materialOdds` in `src/sim/machine.ts`; `placeChance`, `fedPerPart`, `fedMost` in `src/data/machine.ts`. Feeding things that are not weapons is the owner's idea of the same day, not built.) **A material you gathered can be fed too** (owner, 2026-12-22: "allow you to feed anything"; "that works for me"): the things found only on a floor stand under the spare weapons in the FEED list, and a click feeds one. It counts as one part of its land's material (15%), warms the furnace a little (0.05, a quarter of a Grey weapon) and leans the True Fire toward no tier. **Each find is a material with a form**: an ingot (ore), logs (roots and reeds), a clump (moss, caps, filings, ash), a sheet (silk, petals) or a bucket (wax, paint, venom, ink); Quicksilver is an ingot or a bucket. The pack tab and the [E] prompt say so ("Demon ingot"). A form does nothing yet: the blacksmith's forge will ask for forms.
- **Now and then a regular pull lands a reel on a part one tier better**: 1 spinning reel in 33 (`MACHINE.riseOnPull`; owner, 2026-12-22: "maybe through a part upgrade on the reels as a 1 in 100 chance or something"; it was 1 in 100 until the balance pass below).
- **The balance pass of 2026-12-22** (owner, archive N100: the slots "stop giving a reason to spin after 2-3 spins maybe 5 at most per piece (aside from trying to pull arts/skills)"). After a few pulls a part's numbers are near their best and you have kept them; what is left to win is a better tier, and a tier comes from the True Fire. So the fire comes sooner: each spinning reel warms the furnace by 8% of a Grey weapon's bar (was 5%: a Grey weapon's bar now fills in 5 pulls of three reels, not 7; a Gold one's in 9, not 14), a warm furnace wakes more often (up to 25% just under full, was 15%), and a reel rises by itself 1 time in 33 (was 1 in 100). All three are Fable's first guesses (`heatPerReel`, `featureWarm`, `riseOnPull` in `src/data/machine.ts`). A pull still costs more the hotter the furnace is. Never a locked reel, never past the best tier, never on the pull that breaks the weapon. Otherwise parts rise only in the True Fire.
- **What a turning reel shows** (owner, 2026-12-22: "It should be going through whatever you are actually spinning for"): whole part cards roll down through the window, from the part the reel held, through parts it could have landed on (made as the rules make one, of the materials the pull could give; about 1 in 16 of them a tier better, for show), to the new part, and it eases to rest with no jump. A card is framed by its material (`MaterialDef.frame`; painted in `src/assets/cards.ts`): fire for Demon, bones for Death, a web for Silk ("demons have a red fire border, undead have a bone border, spiders have a web background, etc"), and Fable's two: runes for Arcane, vines for Mire; plain iron for a plain part.
- **A pull mends a weapon a little** (1 durability a spinning reel, since 2026-12-23, archive N122; from the machine's second version until then a pull cost durability). A breakthrough comes out whole; the blacksmith mends the rest at once, for gems. Robes and boots, at the old furnace screen, are still mended by a refining with nothing sealed.
- Save version 8: nothing is changed in an old save.

**Elements that conflict on one weapon wash out** (owner: "Rolling an element at +30 and then rolling it's opposite at +25 results in the first one being a +5 effectively"; which conflict: "A is good"). Two elements conflict when one beats the other, so each element conflicts with two and gets along with two: fire conflicts with water and metal, and gets along with wood and earth. Of each pair in conflict the smaller number is taken off both, the hardest clash first. No land is made of two elements that conflict, so a weapon all of one material loses nothing; a weapon of mixed parts can. The card says what was lost: "Mixed  -5 fire, -5 water (they clash)". (`washOut` in `src/sim/elements.ts`)

Built 2026-12-22 on the alpha (step 2 of the owner's brief, piece 1), and rebuilt the same day to the owner's model: **an element is a stat** ("weapons and enemies roll elemental stats based on the underlying elements", archive N81 and N82). Every number is a first guess (`src/data/elements.ts`; the rules are in `src/sim/elements.ts`).

- **Five elements, in a ring.** Each overcomes one other: wood breaks earth, earth dams water, water quenches fire, fire melts metal, metal cuts wood.
- **The lands** (the owner's table): the Demon Lands are fire; the Silk Deeps wood; the Lands of the Dead earth and metal; the Black Spire metal and water; the Sunken Mire water and wood. The overworld has none.
- **What an enemy is made of.** In a land of one element everything is that element. In a land of two, every enemy is made of both, and **each kind leans** toward one of them: three quarters to nearly all of it (75% to 95%, rolled for each enemy), the rest being the other. The Dead: ghouls, bone hounds, plague bearers and skeletons lean to earth; bone archers, wraiths and death knights to metal. The Spire: living armour, golems and homunculi lean to metal; apprentices, hexers and alchemists to water. The Mire: slingers, shamans and sappers lean to water; wargs, crushers and runts to wood. Guardians lean one way or the other, and **a land's ruler is an even mix** (40% to 60%). Two squares left of an enemy's name show what it is made of, the larger one what it leans to; a guardian's bar names them. For the first half minute on a floor the line under the map says what the foes are and what they are weak to.
- **An enemy's resistances.** Every enemy has a resistance to each of the five elements: a number. Against an element that has nothing to do with its own it is 8 at level 1 and 10% more for each level (level 10: 15), 1.4 times that for a guardian, 1.2 times for a champion, and each enemy rolls its own 15% above or below. Being made of an element changes it: **2.2 times** against the element its own overcomes (fire against metal), **1.5 times** against its own, and **0.3 times** against the element that overcomes it (fire against water). An enemy of two elements is in between, by how much of it is each.
- **A weapon's elemental numbers.** A weapon found in a land has a number for each of that land's elements, beside its damage: `Fire  35  (best on METAL)` on its card. Each part holds a roll (70% to 130%), and the weapon's number is 20 times the average over its parts of the roll times the part's rarity: a Grey weapon is about FIRE 20, Gold about 35, Dark Matter about 62. **A weapon from a land of two rolls two numbers, each at about half** (the owner: "with half the potency of a single element sword"), and the weapon leans toward one of them, so they differ: EARTH 13 and METAL 7. Weapons from the overworld (the shop, the one you start with) have none. The rolls are made with dice of the weapon's own, so the same weapon always has the same numbers.
- **A hit.** For each element of the weapon: its number, less the enemy's resistance to that element. **What is left gets through, and is added on top of the hit** (the owner's "A"): each point adds 1% of the hit. Nothing gets through a resistance that is higher, and nothing is taken away either: the wrong element is never worse than no element. So FIRE 35 against a golem that resists fire 4 adds 31%; against a goblin of the Mire that resists fire 30 it adds 5%. The number that floats up is the colour of the element that got through most, with an arrow up when the enemy is weak to it and down when it resists it or stopped all of it, and now and then the words WEAK TO WATER or RESISTS METAL.
- **The effect.** Each element leaves something behind, but only when some of it got past the target's resistance (the owner's rule: "only trigger if the elemental damage exceeds the elemental resistance of the target"). The same effect cannot take hold of the same enemy again for 6 seconds.

| Element | Effect | What it does |
|---|---|---|
| Fire | BURNING | it burns over 3 seconds, for 2% of the hit for each point of fire that got through |
| Water | CHILLED | it moves at half speed for 3 seconds |
| Wood | ROOTED | it cannot move for 1.6 seconds (a guardian: 0.64) |
| Metal | SUNDERED | it takes 25% more damage for 4 seconds |
| Earth | STAGGERED | it cannot act for 0.7 seconds (a guardian: 0.28) |

- **Fire Blast is fire**, with a number of its own: FIRE 30 times its robe's rarity. Fists, kicks, the parry, the other arts and Bone Call's skeletons carry no element yet.
- **A save from before elements:** a weapon found in a land rolls that land's numbers when the save is loaded (the same every time it is loaded).
- **Not built yet:** elements on forms; an enemy's hit putting an effect on you. (Elements on robes and boots: see "What you wear and the elements" under "Robes and boots".)
- The test room's sixth scenario is ELEMENTS.

### Durability

Every weapon has 100 durability and loses a little with each attack. At 0 it is **broken**: it still works, at half damage. The blacksmith repairs it. Dying damages it (see Death).

### The Refining Furnace

Stands in the overworld and on most tower floors (2 or 3 a floor). It takes the weapon in your hands, **or the robe or boots you are wearing**: the tabs at the top, or [T], choose which. Whatever lies in it is at the slot machine (above).

**On the beta** a robe or boots is still refined the old way: pay, and after 1.8 s it comes out re-rolled (its armour, a robe's extra stat, its art), with seals to keep a line and a 6% chance of a breakthrough; a refining with nothing sealed repairs it. **On the alpha since 2026-12-22 that is gone**: see "Robes and boots are made of three parts", below.

## Robes and boots

You wear one robe and one pair of boots. They have a rarity and durability like weapons, and are shown under your gems and in the pause screen.

- **Armour:** each point makes every hit hurt 1% less. 60 is the most that counts.
- **Robes** give armour and one extra stat, picked at random: Swift (move speed), Hale (health), Fierce (damage), Keen (critical chance) or Mending (heals over time).
- **Boots** give a little armour and some speed.

**Robes and boots are made of three parts, on the alpha (2026-12-22; the owner, archive N89: "I want robes and boots to spin the same as weapons"; their parts, N91, "A is good").** Rules in `src/sim/gear.ts` (`armorParts`, `armorTier`, `armorStats`) and `src/sim/machine.ts`; the table of parts is `ARMOR_SLOTS` in `src/data/armor.ts`.
- **A robe is Cloth, Lining and Sash. Boots are Sole, Upper and Binding.** Each part has a tier and a material of its own, as a weapon's part has. A found robe or boots has three parts of one tier, made of the land it was found in.
- **Each part carries one thing, and its tier multiplies that thing.** The Cloth, and the Upper: the armour. The Lining: the robe's extra stat. The Sole: the boots' speed (and a roll of 85% to 130% of its own, half of which counts). The Sash and the Binding: the art; a robe's art hits as hard as its Sash's tier. The robe's or boots' own rarity is the average of its three parts.
- **At the furnace it is on the slot machine, exactly as a weapon is:** three reels, locks, the price by tier, heat and wear, 1 durability mended a reel, the first pull free, the heat bar, feeding, the True Fire, and keep-or-take reel by reel. A new Cloth, Upper or Sole brings a new roll of its number. A new Lining brings an extra stat, which may be another one. A new Sash or Binding brings an art (12% at Grey, +7% a tier) or none.
- **While a pull's new parts wait for your answer, the furnace will not take something else** (another pull would throw away parts already paid for).
- **Not built:** forging a part of a robe or boots, fitting one, or taking one off, at the blacksmith. A robe or boots from before this has three plain parts of its own rarity, and boots are as fast as they were (save version 11).

**What you wear and the elements, on the alpha (2026-12-22; the owner's brief, archive N67: "A piece of gear's element decides its extra resistances and weaknesses and what kind of art it can hold", and "matchups move damage around without adding any overall").** Rules in `src/sim/worn.ts`; numbers in `ELEMENT_TUNING` (`worn`, `wornPlaces`, `wornLeast`).
- **A hit on you has elements.** An enemy's hit is of what that enemy is made of (in a land of two: mostly the one it leans to). A pool, a wave or anything with no enemy behind it is of the land's elements, in equal shares. In the overworld and the Heavenly Realm a hit has none.
- **What you wear is six parts, and each part made of an element counts a sixth.** Plain parts, and a place with nothing worn, count for nothing. A broken robe or boots counts half.
- **Resist and weakness come as a pair.** A whole outfit of one element takes 30% less from a hit of the element its own overcomes, and 30% more from the one that overcomes it. A Demon (fire) outfit: metal -30%, water +30%, the other three as they were. A robe alone is half of that. A robe and boots of different lands add up, and cancel where they pull opposite ways. A hit is never brought below 40% of itself.
- **This is on top of armour**, and changes nothing else: no burn, chill or root is put on you (not built; a question for the owner).
- **On the screen:** a robe's or boots' card has "Made of" and "Hits on you: METAL -15% · WATER +15%"; the red number over you has an arrow down for a resisted hit and up for one you are weak to, and now and then the words "RESISTED METAL" or "WEAK TO WATER".
- **An art has an element** (Fable's sorting): Fire Blast fire, Frost Seal water, Bone Call earth, Wind Step wood, Iron Leg metal. **A Sash or Binding cannot hold an art whose element clashes with its material's** (clash: one overcomes the other, the same rule as wash-out on a weapon). Demon: Fire Blast, Bone Call; Wind Step. Silk: Fire Blast, Frost Seal; Wind Step. Death: Bone Call; Iron Leg. Arcane: Frost Seal; Iron Leg. Mire: Frost Seal; Wind Step. A plain part holds any. This holds for found robes and boots and for a new part from the machine.

| Piece | Armour at Grey | Also |
|---|---|---|
| Daoist Robe | 6 | a normal extra stat |
| Spirit Silk Robe | 4 | a strong extra stat (x1.5) |
| Battle Robe | 10 | a weak extra stat (x0.7) |
| Cloud Sandals | 3 | +16% speed |
| Traveller's Boots | 6 | +11% speed |
| Iron-shod Boots | 10 | +6% speed |

Higher rarity makes all of it stronger. Each piece also rolls between 85% and 130% of its numbers.

**Arts.** Now and then a piece carries an art: 12% of Grey pieces, +7% for each rarity tier above.

| Art | On | What it does |
|---|---|---|
| Iron Leg | boots | always on: your kick hits twice as hard and reaches 30% further |
| Wind Step | boots | always on: you can dash twice in a row, but each dash takes 60% longer to come back |
| Frost Seal | robe | G: freezes every enemy within 230 for 2.5 s. Not guardians. Ready again after 28 s |
| Fire Blast | robe | G: burns every enemy within 210 for 38, more with the robe's rarity and a little more with your level (see "The two sums"). Ready again after 18 s |
| Bone Call | robe | G: three friendly skeletons fight beside you for 14 s. They hit for 11, more with the robe's rarity and a little more with your level. No more than six of yours at once: a call past that sends the oldest back. Ready again after 40 s |

At 0 durability a piece gives half its armour and stat, and its art sleeps until the blacksmith mends it. 

**Wear.** Out of 100: every hit you take wears your robe and boots by 1.5. Using a robe's art wears the robe by 2. The extra Wind Step dash wears the boots by 1, and every Iron Leg kick by 0.5. Dying wears them as the difficulty box says.

## How you look

Hair style (5), hair colour (8), headband colour (7, or none), skin (6) and clothes colour (7). You choose when you start and can change it at the mirror in your house, free. The robe you wear shows on you. None of it changes any number.

## Gems and drops

- Gems are the only currency. You start with 100. Enemies drop them; guardians drop a lot.
- An enemy may also drop a qi orb (20%, worth 2 full charges), a health orb (6%, heals 15) or a piece of gear (3%; about one in three of those is a robe or boots, the rest weapons). Guardians always leave gear, luckier than usual; rulers leave two, luckier still. Champions always leave one.
- **Rarity is capped by how far you have climbed:** floors 1 to 3 give Orange at most, and one tier more opens every 3 floors. Deeper floors are also luckier. The furnace can break through the cap.
- **Chests:** 8 are hidden on the big floors and 6 on the others (none in a throne room). Each holds gems (60, more on deeper floors) and, 6 times in 10, a piece of gear rolled with extra luck.
- Things on the ground vanish after 40 s, except gear you dropped by dying on Hard.
- Stand on a weapon, a robe or boots and its card shows on the left side of the screen, so you can compare before you take it.
- **Loot spreads out** (owner, 2026-12-21: a ruler "drop three things right on top of each other and it made it impossible to pickup the one thing I wanted"). Weapons, robes and boots on the ground slide apart until each lies 60 px from the others, never into a wall, wherever they came from. Gems and orbs are left alone.

## The Overworld

| Place | What it does | Price |
|---|---|---|
| Healer | fills your health | 0.5 gems per missing point |
| Shop | sells 3 to 5 weapons and 2 robes or boots, better for every cleared land the place has heard of ("The Tower feeds the markets"), and spare qi | weapon: its worth x 1.6. Qi: 30 gems for 3 full charges per ranged weapon |
| Blacksmith | repairs the weapons you carry and what you wear | 0.8 gems per missing point, more for higher rarity |
| Storage | keeps up to 12 weapons, robes or boots safe | free |
| Your house | see below | |
| Refining Furnace | see above | |
| Waystone | leads to the Tower's own place, where the tower gate stands, and back. Free; no time passes | |
| Tower gate (at the Tower) | enters the next land. After you have ascended from this world: any land you like, or back up to the Heavenly Realm | |

### Time: the world's clock (Phase 1 of the overworld, piece 1; on the alpha, 2026-12-23)

The world keeps a date by itself (`src/sim/clock.ts`; the numbers are `CLOCK` in `src/data/overworld.ts`).

| What | Number | Whose |
|---|---|---|
| A day in the overworld | 90 real seconds | the owner: "1–2 minutes per day" (N114); 90 is Fable's first number inside that |
| A day in the tower | 180 real seconds | the owner: "half speed in the tower" |
| A season | 15 days (22.5 minutes of walking the town, 45 of climbing) | Fable |
| A year | 4 seasons, 60 days (1.5 hours in the town, 3 in the tower) | Fable |

- **The clock stands still** while any menu is open (with more than one player: while every one of them has a menu open), while the game is paused, in the test room, in the Heavenly Realm, and once a journey is lost.
- **Felling a land's ruler moves no year** (the owner, N114: "let the clock alone move time"). It used to: one year a land.
- **What a season brings** (`src/sim/calendar.ts`): the shop has new stock (rolled with dice of the season's own, so a season that turns in the middle of a fight changes nothing in the fight), and a few words float over your head ("Summer has come.", "Year 2 begins."). The shop also still gets new stock when you come home from a land (better only once the news of the land has reached the place: "The Tower feeds the markets"). The rules of settlements run here too, every season and not once a year (the next section).
- **The date** ("Day 4 of Spring, Year 151") is at the top right of the screen and on the pause screen.
- **A world remembers its date.** The lasting state of a world is `World.overworld`, kept by the world's seed and apart from the life lived in it. A new life in the same world (the same seed) finds it as late as the last life left it; a world nobody has lived in starts on the first day of the year its history ends in, between about year 151 and 181 (the next section). The worlds a save has known that you are not in wait on a shelf (`World.shelf`).
- **To test:** the CLOCK switch on the pause screen makes the clock run x3, x10, x30, x120 or x0.5. The World Sim Inspector (below) steps a season, a year or ten years at once.
- **No season is skipped** (fixed 2026-12-23): the clock walks from one season's first moment to the next (`nextSeason` in `src/sim/clock.ts`), also when small steps leave the day a hair under the edge.

### The world: places, settlements and a history (Phase 1 of the overworld, piece 2; on the alpha, 2026-12-23)

**Nothing of this is on screen yet.** The town you walk in is still the one small screen. What is built is the world behind it: a map of places, the settlements on them, the rules they live by, and the 150 to 180 years of history the game runs by those rules before your first life. **To read a world: `npm run world:report`** (three sample worlds, each a page and a drawn map, are in `docs/worlds/`; `npm run world:report -- 12345` prints the world of any seed). Every number below is in `src/data/overworld.ts` and is Fable's first guess.

**The map** (`makeGraph` in `src/sim/worldgen.ts`; `GRAPH`, `GROUNDS`). **48 places in 8 columns and 6 rows** (30 in 6 by 5 until 2026-12-23: the owner, N124, "Maybe we can make the world a bit bigger?"), each a little off its spot, joined by roads so that every place can be reached and none hangs by one road. A road's length is in days on foot, about 1.5 to 4. The first capital stands one column in from the west edge and the second one column in from the east. In each row one place of the two middle columns is in **the belt**: every good is 1.6 times as rich there, and **every belt place has a road to the place on each side of it**, so both kingdoms always have a way in (the owner, N119). Each place is one of seven kinds of ground:

| Ground | Food | Ore | Wood | Luxuries | Its roads |
|---|---|---|---|---|---|
| plain | 1.0 | 0.1 | 0.3 | 0.2 | easy |
| valley | 0.9 | 0.3 | 0.6 | 0.4 | easy |
| river crossing | 0.8 | 0.1 | 0.3 | 0.7 | a little slow |
| forest | 0.5 | 0.1 | 1.0 | 0.3 | slow |
| ridge | 0.35 | 1.0 | 0.3 | 0.3 | slow |
| pass | 0.25 | 0.7 | 0.15 | 0.3 | slowest |
| marsh | 0.5 | 0.2 | 0.4 | 0.6 | slow |

(Each place is 0.7 to 1.3 times its kind.)

**The Tower** (`LANDMARKS.tower`, `towerOf`; the owner, N120: "its own landmark node in the MIDDLE of the map (the contested heart between the two kingdoms) from Year 1 of worldgen"). It stands in the middle row of the map, in the middle column the belt did not take, so the heart of the belt is one road away. It is nobody's: no settlement is ever founded at its foot, no bandit camps there, and its gate is never closed. It is not where you start: your home is out of the way (below), about 4 roads and 8 days from it. *(Until piece 4 is built the town on screen still has the gate in it, as before.)* Now and then a tide of beasts pours out of it (step 0).

**Landmarks** (`LANDMARKS`, `MapNode.mark`; the owner, N119). Tags on places as they are: no new ground and no new art. Every world has a **spirit vein** on a belt place (its ore 2.5 times as rich: worth a war), a **monsters' deep** and an **ancient temple** (nobody settles either; neither stands beside a capital), half the worlds an **ascetic peak**, and **one or two small sects** ("the White Lotus Sect", "the Azure Sword Clan": nobody settles a sect's ground and no bandit camps there). So four to six in all, each on ground of its kind where the map has any free. What a peak and a sect DO is for later; the vein, the deep and the temple act now (below).

**A settlement** (`Settlement` in `src/sim/overworld.ts`) has a name, a tier, a faction, a liege it answers to, people, stores of the four goods (Food, Ore, Wood, Luxuries), a Town Hall that stands or is broken, buildings in its slots, and its loyalty to its liege.

| Tier | Building slots | People at most (on average ground) | To raise the Town Hall to it |
|---|---|---|---|
| settlement | 3 | 120 | |
| village | 5 | 350 | 100 people, 40 wood, 10 ore |
| town | 9 | 1,000 | 300 people, 120 wood, 60 ore, 15 luxuries |
| city | 14 | 3,000 | 850 people, 300 wood, 200 ore, 80 luxuries |

**A kingdom is a city over towns over villages** (`tierCeiling`): only a capital becomes a city; a place stays a tier below the one it answers to; of the places under one liege, three at most stand just below it; a free settlement becomes a town at most. Buildings: farm, mine, sawmill, workshop (each adds 35% to what is made of its good), granary (more food kept), wall and barracks (defence and attack), market (loyalty).

**Names** (`NAMES`; the owner, N119). A kingdom is named for its capital, and only the two first capitals have a grand name ("Jade Court", "Frost Pavilion", "Amber Citadel", "Peach Palace": 32 first words). Every other place has a rustic one ("Cedar Ford", "Otter Mill", "Snow Hollow": 58 first words, 28 last) and keeps it when it grows. A settlement that has lived through storms **earns a name** (`epithetOf`, `EPITHET`): stormed three times (a blow to its Town Hall, or taken) it is "the Thrice-Stormed Crossing", four times "the Oft-Stormed", seven "the Ever-Besieged"; never stormed, with ten armies thrown back, "the Unbroken". The last word is its ground.

**The rules of a season** (`tickSeason` in `src/sim/settlements.ts`), the same before you arrive and while you play, in this order:

0. **Rare events** (`src/sim/omens.ts`; once a year, in spring, from year 25; the owner, N119). A **Great Blight**: the harvests within two roads of where it began are 45% of themselves for two years. A **Monster Awakening**: the beasts come out of the monsters' deep, every place within two roads loses a quarter of its people, and a settlement (the smallest tier) among them is abandoned. A **Beast Tide** (the owner, N119 and N120): a tide of beasts pours out of the Tower; every place within two roads loses a fifth of its people, a settlement among them is emptied, and at the Tower's own foot (one road) a village too; never the home, never a capital. The ruins it leaves say so ("emptied by a beast tide from the Tower in Year 75"), which is why ruins ring the Tower. Each of the three has 0.24% a year, **multiplied by the square of (1 + the years since anything shaped the world, divided by 5)**: a world that has been quiet 20 years is 25 times likelier to be shaken. Together about 1.7 a century (0.6 blights, 0.6 awakenings, 0.5 tides, measured over twenty worlds).
1. **Make.** Each head makes 1.5 food, 0.3 ore, 0.4 wood, 0.2 luxuries a season on ground of richness 1. Food follows the seasons (spring 0.8, summer 1.1, autumn 1.5, winter 0.6) and luck (0.75 to 1.25). About one year in eight is a drought: every harvest is 35% of itself. A broken Town Hall: 70% of everything.
2. **Trade, and feed.** Settlements a road or two apart trade goods for goods by their prices ("Prices and trade", below; until Phase 2 a hungry place bought 3 food for 1 of anything). Then a liege gives half of the food it can spare to its hungry vassals, and a place in a famine buys food from afar.
3. **Eat.** 1 food a head. A place with none loses a tenth of its people a season; three hungry seasons in a row is a famine. Ore, wood and luxuries are used up too, more of them a head the bigger the place (the sinks: "Prices and trade").
4. **Tribute.** A vassal sends a tenth of what it can spare to its liege (of ore, wood and luxuries: of what it holds past a season of its own use and what it has set aside).
5. **Build**, when there is a free slot and the wood and ore for it (`nextBuilding`; the owner, N119): **never more than two of one kind, three in a city**; a place in danger (bandits beside it, stormed before, or a place of the other kingdom within an army's march) builds a wall first and then a barracks; a hungry one a farm; then what its ground gives most (a ridge mines, a forest saws); a town or a city a market, a granary, a wall, a barracks; then whatever is left that its ground is good for, or nothing. A village in danger with no free slot and no wall pulls down the second of something for one. And raise a fallen Town Hall again (60 wood and 20 ore a tier), a year after it fell at the soonest; its liege pays what the place lacks.
6. **Grow** by 3% a season when fed and with two seasons of food in store, up to its cap; raise the Town Hall when the people and goods are there.
7. **Decline.** Below 60% of the people its tier needed it drops a tier; below 25 people it is abandoned and leaves ruins. **Never the home village; never a capital before your first life.** **Ruins linger**: nobody settles an abandoned place again for 5 to 15 years (`MapNode.quiet`), and bandits are three times likelier to camp there.
8. **Loyalty** drifts toward 75%, less for each road past the first to the capital, less in a war, hungry, or with a broken Town Hall; more when the liege fed it, and for a market. A place stormed with no help from its liege loses 15% at once and stands 20% lower for eight years. Below 30% a vassal may revolt, **one of two ways** (the owner, N119): a place that is hungry, without a Town Hall or was left alone, with a bigger, fed place of the other kingdom at the end of one of its roads, **defects** to it (one line with its reason; the kingdom it left wants it back, and in peace it adds 6% to the tension); any other **breaks away to stand alone, and swears itself to nobody for 5 to 10 years**. After that a free place beside a far bigger town may swear itself to it.
9. **Found.** A village or bigger of a kingdom, well fed, sends 50 settlers to the best free place beside it, or two roads off when there is none: the best is the richest ground, counted 3 times for the spirit vein and 1.5 times for each road nearer the belt, so both kingdoms grow toward each other. A kingdom founds two places for each tier of its capital at most.
10. **Feud.** **Tension is never a dice roll: it is the sum of named causes** (`tensionParts`; kept as a ledger, `Overworld.grudge`). Each season of peace it rises by 0.35% by itself (two crowns in one land), 0.07% for every road where their lands touch, 0.07% for every wild place with one of each beside it, 0.05% for every place of the rich belt both can reach in two roads, 0.2% while both can reach the spirit vein, and 0.07% for every place one holds that was the other's (taken, or gone over; for 30 years); a defection adds 6% at once. At 100% it is war, declared by the kingdom with more people, and the war is told with the share of each cause. **A war has a name** (`warName`; the owner, N119), from the greatest cause that is not the old rivalry (when it is a tenth or more) and that no earlier war is named for: "the War of the Dragon Vein", "the Whispering Thicket War" (a belt place), "the Cedar Mill Border War" (the newer of two places that touch), "the Reckoning of Cloud Shade" (a place not given back), "the War of the Turned Banners" (a defection), "the War of the Empty Marches", or "the War of Two Crowns"; a second war over the same thing is "the Second ...". A war three years old ends in a truce, by chance each season; what a truce leaves (10%) is counted as old rivalry.
11. **Raids, in summer** (**since Phase 3 an army bound for your home or for a settlement you founded marches there as a host, and is settled when it arrives:** "A host at your gates")**.** A kingdom tries one raid, and one more for every six places it holds, on enemy places within three roads (through wild places and its own), and never on a place with far more people than the army's own (`dare`). **A kingdom with no enemy place in reach marches from its strongest place as far as it must** (up to 12 roads, arriving at 60% of its strength), so no war is without a battle (the owner, N119). **An army picks its target for a reason** (`lure`): a place its kingdom lost counts 2.5 times, one whose Town Hall it has already struck 2.5, one on the spirit vein 2, one in the rich belt 1.5, one with no wall 1.5. **Help comes** (`reliefFor`): the place's liege, or its capital, within three roads, bigger than the place, fed, its own Town Hall standing and unstruck, and with no relief beaten or victorious already that summer, sends 20% of its strength: always to a place already struck, in the belt or on a landmark, else 4 times in 10 (the owner, N120: "Dial relief strength down slightly"; it was 30% and half the time). The attack (people, barracks, luck) against the defence (people, walls, home ground, and the relief): **thrown back** below 1 time (told: "Soldiers of X march to the relief of Y and throw back the army of Z" when the place would have lost without them, which is left alone one year; else "The walls of Y hold off the assault of Z", or its numbers did); **raided** (stores carried off); **struck** at 1.6 times (stores carried off, a tenth of its people lost, and a blow to its Town Hall); or **taken** at 2.5 times (a settlement or a village only). **A Town Hall falls at the third blow within five years** (the owner, N117): then the place loses a tier and a fifth of its people. An older blow is mended and forgotten. **Measured over sixty worlds: a Town Hall falls in about 4 worlds in 10 in a century** (the owner's line, N120: "~1 in 2–3 worlds per century"; a health test fails below 4 or above 16 of twenty). A place whose Town Hall fell is left alone four years, a place that was taken eight. **A place stormed with no help from its liege does not forget** (step 8).
12. **Bandit camps and strongholds** (`camps`; the owner, N119). A camp comes to a wild place beside a settled one: more in hunger and in war, twice as often in **rugged ground** (a pass, a marsh, a forest), three times in the ruins of an abandoned place, six times when the whole world has none; never on a sect's ground, in the monsters' deep, at the Tower's foot, on the home village, or on a road into a capital. Four at most. A camp grows to 80 and robs the weakest place beside it each season (**since Phase 3, when that place is your home or a settlement you founded, the raid of the year marches as a host and can be thrown back at the gate:** "A host at your gates"). **After six years, 50 strong, it is a STRONGHOLD with a name** ("Black Fang Lair", "Night Lantern Stockade") and grows to 120. **No name is given twice in one world** (`Overworld.lairs`; the owner, N120): each stronghold is a band the world has not had (twenty bands); only when every band has had its lair does one that was broken come back, under another name, and it is told as that. The strongest place within three roads clears a camp when it is strong enough: twice as hard in rugged ground, half as hard again against a stronghold (so a town cannot, and a city can), and a stronghold is stormed less than a third as often. **Who storms a stronghold is one of the things that shaped the world** (the owner, N120), told with how the two stood ("Amber Palace had 3,330 people and a barracks; the stronghold held 120 bandits"). A big camp may overrun a small settlement (never the home village): the chronicle and the ruins say whose bandits ("the bandits of Mad Ox Stockade"). A world is handed over with one to four camps, about two of them strongholds.
13. **The chronicle** keeps what happened as facts (who did what to whom, where, when, **and why**: `Fact`, `Why`). The reason is written by the rule that acted, at that moment, and is always one of the things that rule weighed: why settlers left, why a place grew, starved, shrank or was abandoned, why a vassal broke away or a free place swore itself to a kingdom, why bandits came, why a war began and ended, why an army chose that place. It keeps the newest 140 big ones and 60 small ones; how a place that still stands was founded is never dropped.

Every season's dice come from the world's seed and the number of the season, so **a world nobody has acted in is its seed and its date**: the game can make it again exactly (`worldAt`).

**A world's history** (`build` in `src/sim/worldgen.ts`; `WORLDGEN`). Two villages are placed, one at each end of the map, and the rules above run for at least 150 years. The world is handed over on the first day of a year, once the two kingdoms have been at war for a year and at least one bandit camp stands; if they are still at peace in year 180 a war is sparked, and it never runs past 250 years. Making a world takes about 170 ms (since Phase 2: each season of its history trades).

**Your home** (`chooseHome`, `homeScore`; the owner, N117: "one that starts out in the boonies"). The settlement most out of the way: 1.5 points for each road to the nearest place of the other kingdom (up to 6), 3 at the top or bottom edge of the map, 4 for a village or smaller, a quarter point for each day from its own capital, less 1 for every road that meets there and less 6 if an army struck or took it in the last 20 years. The report prints why it was chosen. It lives by the same rules as any other place (it can be raided, sacked and taken), but **your House and Storage are protected** (`PROTECTED`), it is never abandoned, and bandits never camp on it or overrun it. **The Tower does not stand beside it** (the owner, N120): the report and the home's card say where the Tower is, how many roads and days away, and by which places the way goes (`towerWords`). The third protected thing, the Tower Gate, is at the Tower.

**The inspector's words** (`src/sim/inspect.ts`): a sentence for every fact and a second for its reason (`whyWords`), what the tension is made of (`tensionWords`), a settlement's own story (`storyOf`), what the past left on a place (`ruinsWords`), a settlement's earned name (`epithetOf`), what a landmark is (`markWords`), a ticker, a card for any settlement, the state of the world in a few lines (bandits and strongholds by name, ruins and until when nobody settles them, landmarks, the war by name), the whole printed report and the drawn map. It reads every layer and writes to none. Its screen in the game is piece 3.

### The long run: kingdoms that rise and fall, a bigger map, and a world that never sets (2026-12-23, the owner, archive N124; on the alpha)

The owner watched one world (seed 1739456708) stand still for 300 years: "only bandits changed", and asked for a 1,000 year test, a bigger map, and "it's ok for third nations to pop up, and other nations to fall". What changed, every number a first guess in `src/data/overworld.ts`:

**A bigger map** (`GRAPH`): **48 places, 8 columns by 6 rows** (it was 30, 6 by 5). The two first capitals stand one column in from the west and east edges, so each kingdom has ground behind it too. After the roads are laid, more are added until **no group of places hangs from the rest of the map by one road or by one place** (`weakCut` in `src/sim/worldgen.ts`): the capitals, the belt and the Tower each have two roads at least, and with any one place closed each capital still reaches the Tower and the other capital. About six places in ten are ever lived in (`RULES.found.most`): the rest stay wild.

**More than two kingdoms** (`src/sim/realms.ts`; `Faction`, `Overworld.feuds` in `src/sim/overworld.ts`). A world is still handed over with its two first kingdoms, at war. From its first day on:

- **A free place is claimed.** In summer a place of a kingdom, within an army's march (3 roads), with 2.5 times the people of a free place, marches in and takes it without a battle, 3 times in 10. A place that broke away to stand alone is left alone for its 5 to 10 years. A free place also swears itself to a far bigger town of a kingdom within 3 roads now, not only one beside it. So no free place sits grey for ever.
- **A kingdom is proclaimed.** A free place that answers to nobody, and is a town, or has two places that follow it, or leads 700 people, may crown itself (3% a season; never a kingdom of one place: the small free places within 2 roads join it). It takes its capital's first word for a name ("the Tea Kingdom", "the Clay Realm") and a colour unlike the others'. **Four kingdoms at most stand at once.**
- **A succession crisis.** A kingdom of 6 places or more may split in two in spring (0.2% a year at 6 places, more for every place past that and for every five quiet years, and 6 times as likely when it is the only kingdom left): its largest place at least 2 roads from the capital crowns itself and takes the places nearer to it than to the old capital. Each half keeps 2 places or more, and they begin halfway to war. **The pretender is the strongest far place that another would follow** (the strongest alone was asked until Phase 3: where nobody lay nearer to it than to the capital, an empire could never split). **Where four kingdoms stand already, no fifth is raised:** after 15 years in which nothing changed the map, the pretender's side **breaks away and stands free** behind him instead (he swears himself to nobody for 5 to 10 years, and may proclaim a kingdom like any free town once a crown has fallen). Added in Phase 3, when the 10,000-year soak found a kingdom of 19 places standing a century beside three crowns of one or two walled cities.
- **A kingdom falls.** When a war ends, a kingdom that holds a third or less of the places of an enemy that took a place from it in that war **yields**: all its places become the victor's (held by force: they may break away later). And one whose capital is taken crowns its biggest place, or falls if little is left. A fallen kingdom is told with the year, its conqueror and the count of places ("yields to the Amber Kingdom and is no more"), and stays in the list only while the chronicle, a ruin or a place's memory still speaks of it; then a new kingdom takes its slot (`tidyFactions`), so the list stays short over ten thousand years.

**Tension and war are between two kingdoms at a time** (`Feud`, one for each pair of living kingdoms; `feudOf`, `enemies`, `warring`): each pair has its own tension from its own named causes, its own wars with their own names and count, and its own truce. Two kingdoms whose lands touch nowhere feel a quarter of the old rivalry. No alliances: that is for the people of Phases 4 and 5.

**The king's host** (the owner: capitals that "never march once border villages exist"). A kingdom whose war has brought it nothing for more than a year sends its capital itself, with a quarter of the people of its other places: up to 7 roads, at 85% of its strength, and it can take a town (other armies take a village at most). So a border of walled villages cracks.

**No stronghold is for ever** (the owner: "Immortal bandit strongholds"). A capital marches 6 roads to storm one (others 3), the places of its kingdom near the stronghold send half their soldiers with it, and for every 20 years a stronghold has stood half as many again march on it (three times at most); once it has stood 20 years the capital of the kingdom it robs comes for it from anywhere. In 10,000 years of two worlds the oldest stood 96 years. Five camps at most.

**The quiet brings shocks.** Blights, awakenings, tides and crises grow likelier for every five years in which **nothing changed the map** (a place founded, lost, taken, gone over, grown into a town, a kingdom risen or fallen: `isShift`; bandits coming and going do not count), up to 30 times.

**The chronicle's gaps closed.** A beast tide, an awakening and a blight **name the places they struck** ("Wind Meadow and Egret Ferry, within 2 roads, lose 20% of their people, and Carp Hamlet is emptied"), and each is part of that place's own story on its card. **The battered earn names** from more than storms: "the Twice-Burnt" and "the Oft-Burnt" (its Town Hall fell), "the Beast-Scarred" (two tides or awakenings), "the Unbowed" (struck twice and twice it threw an army back), "the Much-Tried" (three kinds of blow), beside the Thrice-Stormed, the Oft-Stormed, the Ever-Besieged and the Unbroken (six armies thrown back, never stormed); what earned a name fades by one every 40 years. **No camp vanishes untold**: one with nobody left to rob, or with settlers all around it, is written down as having drifted away, and the end of a named stronghold (stormed or withered) is one of the big things, with who did it and after how many years.

**The long-run tests** (`tests/longevity.test.ts`, `LONGEVITY`). In `npm test`: six worlds (the owner's stuck one among them) run 1,000 years and fail if any goes 100 years with nothing changing the map or no place changing hands, if a stronghold stands 250 years, if a camp vanishes untold, if the people or the settlements collapse, if a save passes 150 KB, or if no third kingdom rises and none falls. **`npm run world:soak`** runs two worlds 10,000 years (about 9 seconds each) and prints the wars, the kingdoms risen and fallen, the save's size and the time. A world can be made again from its seed up to 12,000 years on (`WORLDS.farthest`).

**The seed, copied** (`src/game/clipboard.ts`; the owner, N116 and N124): the world map (M) and the World Inspector show the world's seed with a COPY SEED button beside it.

**The health tests** (`tests/worldgen.test.ts`; `HEALTH`): twenty worlds, each run a hundred years on with nobody acting in it, fail on a world that is dead, collapsed, soft-locked, boring, too deadly, too slow to make, or over 500 KB saved; and (the owner, N119) on a phony war (the kingdoms meet nowhere, or a war has no battle), a first day with no bandits or no ruin (every world has its ancient temple; at least 8 of the 20 must also have the ruins of an abandoned place standing empty), a world where no defence holds or too few where a relief army wins, and a stretch of thirty years with nothing that shaped the world; and (N120) on wars that change nothing or wipe the map (a Town Hall must fall in 4 to 16 of the twenty worlds).

### The world map and the inspector (Phase 1 of the overworld, piece 3; on the alpha, 2026-12-23)

**The map of the world: M.** A full screen with the places you know, the roads between them and you. It is a menu of the rules (`worldMap`; `toggleMap` in `src/sim/atlas.ts`), so the clock stands still while it is open. M, E or Esc closes it; you stand still while it is open; a hit closes it (it hides the whole screen, and it opens inside the tower too). It does not open in the test room or the Heavenly Realm. Sound on and off moved from M to N.

- **What a new life knows** (`knownPlaces`): its home, the places at the end of the home's roads, and the Tower with the way to it. More is learned by walking (below): every place you stand in, and every place a signpost names. A road to a place you do not know is drawn for its first stretch and ends in a small ring.
- **Where you are** (`partyNode`): at home; inside the tower, at the Tower.
- **What is drawn** (`atlasOf` gives it as plain data; `drawAtlas` in `src/game/menus/worldMapMenu.ts` draws it): each realm's colour, a square for a capital, size by tier, a gold ring for home, a white arrow for you, the Tower, a red road where two places at war touch, a dashed road for one slower than 2.5 days, a thin line from a place to its liege, a hollow place for a fallen Town Hall, a red flag for bandits (with a stronghold's name), a diamond for a landmark, grey stones for ruins, a pale ground under the rich belt, and each road's length in days. A name is written only where it has room, the most telling first.
- **A click on a place** tells of it beside the map in a traveller's words (`placeLines`): what it is and whose, about how many people (rounded), its landmark, bandits, ruins, its roads, and how far it is from you. Not its stores or its loyalty.
- **Live cues, by what you know** (owner, 2026-12-23, archive N122: "I guess A for now but shouldn't it be based on what you know?"; `cuesOf`, `warKnown` in `src/sim/atlas.ts`; `ATLAS` in `src/data/overworld.ts`). Three marks: crossed swords on a road between two enemy places at war; smoke over a place raided, struck, sacked, taken, robbed or overrun in the last 30 days; a glint on a place that grew in the last 30 days. **Each is shown only on the map you know, and only once word of it could have reached you:** word travels 1 day for each day of road from where it happened to where you are (`ATLAS.news`), and word of a war or a truce sets out from the nearer capital. Until word of a new truce or a new war arrives, the map and its top line show what you last heard ("by the last word to reach you"). The place's words beside the map say it too. The test switch and the inspector show the truth at once. Worked out from the chronicle each time: nothing is saved. **Not covered, still the truth of the day:** who holds a place, its size, its Town Hall, its bandits (to ask the owner).
- **Walking from the map** (piece 4, step 3): pick a place you know that is not where you are; a button, WALK THERE with its days, stands over the key, and [1] does the same. You walk the shortest way over places you know, all at once.

**The World Sim Inspector** (the owner's standing rule B2): pause, then WORLD INSPECTOR among the test switches, bottom left (not in the test room). `src/game/menus/inspectorMenu.ts`.

- **The whole map**, every place, whatever the player knows.
- **A click on a place** gives its card (`inspectCard`): for a settlement everything the rules know (people and their ceiling, stores, Town Hall and blows, buildings, liege and loyalty, roads, its story, its ruins); with nothing picked, the state of the world (each realm, the Tower, bandits, ruins, landmarks, war or the tension and what feeds it).
- **The ticker** (`tickerRows`): what happened, the newest first, each fact with the reason the rule had for it; the big things only, or everything; the newest 300. What the last step brought is in gold.
- **Parties on the roads** (Phase 3; `roadMarks`, `partyCard` in `src/sim/roadwords.ts`): a mark for each party that is out today, beside its road, with a key along the map's foot. A click on a mark gives its card: whose it is, where it is going and why, what it carries, what it has bought, its guards, and what word it carries. A place's own disc wins a click over a mark on it.
- **STEP A DAY** (Phase 3) moves the world on one day, so a caravan can be watched along its road.
- **STEP A SEASON, A YEAR, 10 YEARS** (`stepWorld` in `src/sim/calendar.ts`): the clock moves on by the same road as when the days are lived, so a stepped year and a lived year give the same world (a test holds this). The step is for good and the world is saved after it; on a tower floor it is saved when the game next saves. Of the seasons that turned only the last is told over your head.
- **CLOCK** (the dial of piece 1) and **YOUR OWN MAP** (`cheats.map`: the player's map shows every place) are on the same screen. Neither is saved.

### Places you stand in (Phase 1 of the overworld, piece 4; on the alpha, 2026-12-23)

- **Where you are is a place of the world's graph** (`Location` is `{ kind: 'overworld', nodeId }`). Its map is built each time you arrive, by `src/sim/nodes.ts`, from what the world's state says stands there. Nothing of the map is saved: a place you come back to is as you left it unless the world changed it.
- **Sizes** (`PLACES.size` in `src/data/overworld.ts`): a settlement of the first tier 40 by 30 tiles, a village 48 by 36, a town 68 by 50, a city 90 by 66, a wild place 64 by 48.
- **A settlement's layout:** two roads cross at a square in the middle. You arrive on the square. Round the roads the ground is cut into building lots, counted outward from the square. The four lots round the square hold services; then the Town Hall (a ruin where it stood, when it has fallen); then a house (your own, in your home); then one lot for each building slot, so a building always stands on its slot's lot; then houses for the people (one for every 45, at least 2). A lane runs from each to the road.
- **Your home** has the healer, the shop, the blacksmith and storage round the square, the furnace and the workbench beside them, and your house, whatever its tier. The Tower Gate, your House and Storage are never lost (the owner, N114).
- **Buildings are to look at** in Phase 1: each has its name over it.
- **Walls are round the place, not in it** (piece 5; the owner, N128): a settlement that has built a wall has a stone rampart along its whole edge and a gatehouse at every road, with a guard beside it. A second wall makes the rampart heavier, with a tower at each corner and two guards a gate. A gate's guards stand a step further in than the gatehouse, one to each side of the way in, on open ground. The lot a wall would have stood in holds a house. A wall keeps nothing out on foot yet.
- **The ground looks like what it is** (`PLACES.grounds`; the tilesets `ground_<kind>` in `src/data/floors.ts`): a plain has fields of grain and hay; a valley meadows and flowers; a river crossing a river with a bridge where each road meets it; a forest pines over a dark floor with glades; a ridge rock, boulders and clumps of cliff; a pass grey stone and snow between cliffs; a marsh mud, dark pools and reeds. A settlement has the same ground with about half the clutter. Every gate, the square and every lot can always be walked to.
- **People in the streets** (`PLACES.folk`): about 3 in a settlement of the first tier, 5 in a village, 8 in a town, 12 in a city, walking a stretch of road there and back; a merchant among them where there is a market; two guards pacing the main road where there is a barracks. They are pictures: nobody talks, and you walk through them. People with names and lives are Phase 4.
- **The Tower is a place of its own**, in the middle of the world: its gate in the north wall, a paved court, a waystone. Nobody lives there. Its map is 40 by 30 tiles.
- **Towns and cities that are not your home** have a shop, a blacksmith, an inn and a carriage post round their square. A village has none of them. The healer, your storage and the waystone are only at home.
- **A town's shop** (`src/sim/shops.ts`) has its own things for sale, different from your home's: new each season, and a city's are a little luckier. What it can hold at best follows your climb, as at home.
- **The inn** (`src/sim/rest.ts`): press E, then 1. You sleep until morning, wake fully healed, and that bed is where you wake after a death from then on. Free. Your own bed in your house does the same and makes home your waking place again. If the inn's town is abandoned, overrun or shrinks below a town, you wake at home.
- **The headline** (`src/sim/headline.ts`): as you walk into a settlement, one line of news stands under its name and fades with it. It is the freshest thing the world's history tells of that place, from its own side: who sacked, stormed, raided, robbed or took it, or whom its soldiers did that to; that it grew, shrank, was founded, changed sides, raised its Town Hall again, or was struck by beasts or a blight. A thing that shaped the world is news for 2 years, a small one for 1. With no news the line says how the place stands (its Town Hall fallen, or its kingdom at war and since when), or there is no line. The wilds and the Tower have none.
- **Hired carriages** (`src/sim/travel.ts`; the numbers are `CARRIAGE` in `src/data/overworld.ts`): every town and city has a **carriage post** by its square. Press E at it: it lists up to six towns and cities, the nearest first, with the days and the price of each. Press the number. A carriage takes a third of the days the same roads take on foot, and costs 8 gems for each day it saves you (never less than 10). The one who asks pays and the whole party rides. The town need not be on your map: the driver knows the roads, and what you pass is on your map afterwards. The days of the ride pass and the world lives them. **A carriage does not cross a border at war:** it goes to no place of a kingdom that is at war with the kingdom of the post, and through none; it takes a longer way round if there is one.
- **Wild places** show their landmark, their bandit camp and the ruins of what once stood there, each with its name. What lives and grows there is told below, under "The wilds".
- **Roads** (`src/sim/travel.ts`): every road out of a place has a **gate** in the place's edge, on the side that faces where the road leads, and a **signpost** beside it: a tile inside the edge and two along it from the gate (three before a heavy wall), on the side away from the place's middle, on open ground. Come within 3.5 tiles of a signpost and the place it names is on your map (a yellow line above the prompt says so). **Since the land is one ("Walking the land", below) a gate is a way and not a menu: you walk through it and along the road, in the clock's own time.** The quick walk that is left is the world map's ([1] on a place you know): the clock moves on by the road's days divided by your speed (quick boots shorten it), the world lives those days, and you arrive at the gate that leads back. What a life has learned of the map is saved with the life; a new life starts with what every life knows.
- **The waystone** (a temporary stone, for testing): one stands in your home, by the square, and one at the Tower. Press E at it, then 1: you stand at the other stone. Both ways, free, and no time passes. Out of the tower by the pad you arrived on, you stand before the gate at the Tower. A land's ruler fallen, its portal leads home, as before.

### The wilds: beasts, bandits and things to gather (Phase 1 of the overworld, piece 5; on the alpha, 2026-12-24)

The rules are `src/sim/wild.ts`; every number is `WILDS` in `src/data/overworld.ts`, and all are first guesses.

- **A wild place is any place with no settlement on it**, but for the Tower's own place, where nothing fights.
- **Beasts, by the ground:** a plain has jackals and boars; a valley jackals, boars and wolves; a river crossing boars and fen lurkers; a forest wolves, thicket spiders and boars; a ridge stalkers and cliff spitters; a pass frost hounds and stalkers; a marsh fen lurkers and mire crawlers (`WILDS.beasts`). They roam in packs of two or three (one more for a kind that swarms): 4 packs on open ground, 5 on a ridge or a pass, 6 in a forest or a marsh. No pack stands within 10 tiles of a gate, so you never arrive in a fight.
- **Their level:** 1 beside your home and 1 more for every road further from it, 8 at most. **A monsters' deep** is 2 levels higher and has half again as many packs.
- **Bandits** stand round their camp, 2 to 6 tiles from it, on open ground or on the road itself (never within 5 tiles of a gate); where a river or a marsh leaves the band too little room, the ring widens a tile at a time, to 14 at most (`WILDS.bandits.ringMost`), so no camp is ever found empty. One for every 8 of the band the world counts, 4 at least and 10 at most; cutthroats, an archer for every third, 1 level above the place's beasts. **A stronghold** (a camp old enough to have a name) is 2 levels above, has a bruiser, and a chief who is a champion.
- **Breaking a camp:** beat every bandit of the band and the camp is gone from the world itself: the place has no camp any more, the chronicle tells it ("A wandering cultivator cleared ..."), every settlement within two roads has it as its news when you walk in, and the band's loot lies where the camp stood (3 gems for each of the band the world counted, and one find, luckier from a stronghold). The world can raise a new camp there later, as it does anywhere.
- **What comes back:** the beaten return one by one over 20 days from the day you left, the wounded mend over the same time, and a band beaten only in part is whole again after it. This is remembered with your life, by place (`Run.wilds`), not on the map.
- **Drops** are those of a low floor of the tower at the same level, of no land (plain parts).
- **Things to gather:** eight spots in every wild place, each one of four things: **Wild Millet** (food), **Ironstone** (ore), **Seasoned Pinewood** (wood), **River Jade** (fine things). Which a spot is follows what the ground is rich in: a plain is mostly millet, a forest mostly pinewood, a ridge mostly ironstone, a river crossing or a marsh has the most jade. Press E at one. A spot gathered is bare for 15 days: the day it has grown back is remembered by the tile it stands on, so it can never pass to another spot (a camp that comes or goes moves the trees of a place, and a spot with them). They always stand in the same spots of a place.
- **What they are for** (since Phase 2, piece 4): Wild Millet is grain, and two of it with a log of Seasoned Pinewood bake Bread at a stove; Ironstone is smelted and forged; River Jade is sold. All four are traded at a market's board. (The three placeholder recipes of Phase 1, Traveller's Bread and two qi fruits, are gone.)

### Prices and trade (Phase 2 of the overworld, piece 1, "a world with prices"; on the alpha, 2026-12-24)

**Nothing of this can be bought or sold by a player yet.** The world now has prices and trades by them; the counter where you buy and sell is piece 2. To read it: the **World Inspector** on the pause screen (a settlement's card tells what a unit of each good costs there and why; the buttons under THE MAP SHOWS colour the map by one good's price and draw last season's trade along the roads), and the printed page of a world's markets (`npm run world:report` writes `docs/worlds/world-<seed>-markets.md` beside the world's own page). Every number is `ECON` in `src/data/economy.ts`; the rules are `src/sim/economy.ts`; the words `src/sim/pricewords.ts`. All first guesses of Fable's, **tuned once on 2026-12-24 from the owner's read of the three printed markets (archive N133)**: capitals that buy, wider spreads, nothing sold that is dear. What changed in that pass is marked "(N133)" below.

**The price** (`priceOf`, `multOf`). A unit of a good costs, where a place holds exactly what it wants of it: **Food 2 gems, Ore 5, Wood 3, Luxuries 12**. The price there today is that, times (what it wants / what it holds) to the power 0.65 (N133; it was 0.6), never under half and never over two and a half times. So a place with half of what it wants pays a little over one and a half times the usual, and one with twice what it wants about two thirds; the ceiling is reached with a quarter of the want, the floor with nearly three times it. **Nothing is stored for a price**: it is worked out fresh each time it is asked, from the stores and the wants of that day. A price of 1.5 times the usual or more is called **dear**, 0.7 times or less **cheap**.

**What a place wants** (`wantsOf`): **a year of the food its people eat** (N133; it was three seasons), six seasons of the ore, wood and luxuries they use, and what it is saving for: the building it means to raise next, its Town Hall's next tier (once it has 70% of the people for it), a fallen Town Hall, the wood of the settlers it will send out, and for a capital its court and, in a war, arms and bread for its kingdom's host. **Why a year of food:** storehouses hold three seasons and more, so with three seasons wanted food was never dear. Now a place with a granary pays under the usual, a place down to its reserve of two seasons pays one and a half times (marked HIGH), and that is where a blight, a drought, a raid or a capital at war puts the places it bites. Food is never cheap: no storehouse holds enough for that.

**What a place uses, by its tier** (the sinks: `ECON.use`). Besides 1 food a head, each head uses up in a season:

| | Ore | Wood | Luxuries |
|---|---|---|---|
| settlement | 0.025 | 0.105 | 0.025 |
| village | 0.05 | 0.165 | 0.05 |
| town | 0.10 | 0.265 | 0.09 |
| city | 0.14 | 0.34 | 0.12 |

(Ore was a fifth to a quarter lower before N133, wood and luxuries a little; set so that the middle place of a world pays about the usual price in its first fifty years.) (Until Phase 2 every head used 0.01 ore, 0.04 wood and 0.03 luxuries wherever it lived.)

**A capital is a hungry buyer** (N133; `crownOf`, `ECON.court`, `courtHead`, `levy`). Its court uses 40 food, 10 ore and 15 luxuries a season, **and 0.035 luxuries more for every head of the whole kingdom**: the grander the kingdom, the grander its court (a kingdom of fifteen thousand: 540 luxuries a season, where it was 15). **In a war** its host uses 0.025 ore and 0.2 food for every head of the kingdom (it was 0.008 ore and no food). The court's table and the host's bread are taken after the capital's own people have eaten and never below its reserve: a court never starves a city. So a capital wants luxuries always and ore and grain in a war, sells none of them then, and has less grain to give its vassals. Before this a capital sat on full storehouses and sold all three cheap.

**People make do, and live well** (`ECON.thrift`): a place uses less of what it is short of and more of what it has plenty of, between a fifth and one and a half times its usual use, by what it holds against what it wants for its use. **How far they bend** (`thrift.give`, 0.55; N133): a place that holds half of what it wants uses two thirds as much (before, half as much: a shortage was over before the price could say so). So a place that gets two thirds of the ore it would use settles at about one and a half times the price, and one that gets half at about twice: it does not run dry, and its price says how far short it is. What is set aside for a building or a tier is never used up as firewood. A place keeps at most 3 times what it wants of ore, wood and luxuries (N133; it was 2.1, and no price could then fall under 0.64 times the usual: now a true glut reaches the floor of a half); food: its storehouses, as before; what is over is lost at the season's end.

**Going without** (kept mild on purpose). A place that held less than half of what it wants of a good for its own use (so the good is dear there) "went without" it that season. A town or a city without its luxuries is 5% less loyal to its liege, so towns where luxuries stay dear are the restless ones; a kingdom at war whose capital holds less ore than it uses in one season strikes 10% weaker that summer (N133: the measure was "went without", but with the wartime levy a capital at war is short by the year's measure almost as soon as the war begins). Nothing else: no place shrinks for lack of ore or wood.

**SINCE PHASE 3 (2026-12-26) the swap described here is made by caravans that take the road's days, after the season's eating, and a camp no longer "lets half through": see "Parties on the roads" below. What is traded for what, the 25% margin, what a seller holds back and that a war shuts a road are as written here.**

**Trade along the roads** (`routesOf`; until Phase 3 `trade`), each season after the harvest. Every two settlements joined by one road, or by two with nothing but a wild place between them, trade: **goods for goods, value for value**. The good that is dearest at the one end, measured against the others, goes there; the one that is dearest the other way comes back; so much of each that the two loads are worth the same, at the price half way between the two ends. Trade stops when no good is 25% dearer at one end than at the other (N133; it was 12%, which left neighbours' prices too close for anybody to carry anything). A road carries 90 gems' worth each way a season for each tier of the two places together (a village and a town: 450), twice that if either has a market; a bandit camp on the wild place between lets half through; **a war shuts the road between enemies**. A seller keeps a season of its own use (two of food) and all it has set aside, **and never sells a good down to where its own price for it would pass 1.3 times the usual** (N133; `trade.sellUnder`): a place does not export what it is short of. (Food given to the hungry, by a liege to its vassals or by a place with food to spare, is a reason of its own, `relief`: it is not called tribute.) **Food by its own measure:** it is eaten a season at a time after the selling, so a place sells no food below what would leave it dear (1.5 times) once this season is eaten. A place with less food than its people eat this season holds nothing back: it gives anything for grain. Goods the taker has room for go first; if nothing else is worth the road, a place takes in payment more than it can keep (settlements have no coin: the rest is lost at the season's end). A good does not go both ways along one road in one season. **Trade moves goods and never makes any** (tested to the unit). It took the place of the old rule by which a hungry place bought 3 food for 1 of anything.

**Food from afar** (`imports`; the owner's "shortage imports at about twice the price"). A place that has gone hungry three seasons running, which is when the chronicle calls it a famine, buys food from the nearest places within four roads that have food to spare and are not its enemies, at twice the seller's price, paid in whatever it has. Real food from a real place: nothing is made.

**Tribute** in ore, wood and luxuries is a tenth of what a vassal holds past what it would not sell either (see trade, above: so a vassal short of a good sends none of it; N133). **A liege's gift of food** to a hungry vassal is as before.

**The books and the roads.** Each settlement keeps what every good did there last season: made, used, bought, sold, tribute in or out, carried off by raiders or bandits (`Settlement.books`). The world keeps what went along each road last season (`Overworld.flows`: who sent how much of what to whom, and by which wild place). Both are written over every season. A shortage that begins (a price passes 1.8 times the usual) or ends (it is back at 1.25) is noted for the inspector's ticker (`Overworld.notes`, the newest 40).

**Why a price is what it is** (`priceParts`, `priceWords`). Never a number without what it is made of: what the place holds and wants, and what each part of the want is for; what it makes and uses in a season; what it made, used, bought and sold last season, and with whom; and the things that stand behind it, each one a term a rule weighed: poor or rich ground, a fallen Town Hall, a blight, a drought, what raiders took, tribute sent, **what it sold to its neighbours beyond what it bought of them** (N133: "it exported 187 to its neighbours last season"; named when it is a tenth of a season's use or more, so a mining town that is dear in ore does not look like a contradiction), a road shut by the war, bandits on the road, storehouses that are full, no neighbour within two roads. In the short reason for a dear price, what a place is saving for is named only when it is a tenth or more of what it wants.

**What it did to the worlds** (measured over twenty worlds and fifty years each; `tests/economy.test.ts`, `ECONOMY_HEALTH`). **As tuned on 2026-12-24 (N133):** the middle place of a world pays about the usual price. Between the dear tenth of a world's places and the cheap tenth, ore is typically 2.5 times dearer (1.9 to 4 by the world), luxuries 2.2 times (1.7 to 3.2), wood 2 times (1.5 to 2.8), food 1.5 times (1.3 to 1.8). Before the tuning: 1.5 to 2.5 for ore, wood and luxuries, and food 1.3 to 1.7. A good is dear about 11% of the time (food 9%, luxuries 13%) and cheap about 17% (ore 27%, at the floor of half the usual in about one place-season in ten; **food is never cheap**: no storehouse holds enough of it). Food is dear in about one place-season in six where a war, a drought or a blight has bitten (it was 1 in 80), and in one in twenty-five in a calm one. **In the capitals, on an average day: luxuries at 1.5 times the usual, ore at 1.2 (1.4 in a war), food 1.3 in a war and the usual in peace, wood at 1.1** (before: every good under the usual, 0.8 to 0.9). About 86 loads move a season (115 before: less is worth the road, and nothing dear is sold). **Standing shortages are part of the world now:** in a world's first fifty years, 0 to 8 of its 116 place-goods (29 places, 4 goods) stay short for forty years on end, about 3 on average: a capital's court that its kingdom cannot fill, a place on ground with no ore. Over a thousand and ten thousand years (`tests/longevity.test.ts`, `npm run world:soak`): every price stays a number within its bounds; **as a world ages its places grow into towns and cities, which use more luxuries a head, and luxuries grow dearer** (dear about a quarter of the time over six hundred years, and a capital's luxuries at about 1.7 times the usual); and a capital can be short of luxuries for thousands of years on end with nobody acting in the world (the plan's hole 15: Phase 2's later pieces give a player the means to mend it, and a reason). **Making a world now takes about 170 ms** (it took about 105 before Phase 2; the document said 45, measured on an earlier day).

**Two changes to the world's rules outside the economy, made with it:** your home is never within two roads of the Tower if any other place could be home (`WORLDGEN.home.fromTower`; a world first chose such a home); and a kingdom at war with no enemy in reach, walled off by free settlements, marches past them (`withinReach`'s `pastFree`; a world was found whose two kingdoms were at war for seventy years without a battle), and no world is handed over before its war has had a battle.

### Prices and markets (Phase 2 of the overworld, piece 2, "the market: buying, selling, shortages you can cause"; on the alpha, 2026-12-24)

The owner's go: archive N134. The numbers are `MARKET`, `GOODS_OF`, `GOOD_THING` and `SERVICE_GOOD` in `src/data/economy.ts`, all first guesses; the rules are `src/sim/market.ts`; the screen is `src/game/menus/marketMenu.ts`; the tests are `tests/market.test.ts`.

**Where.** A board stands on the square (the corner of the crossroads) of **every settlement** (`hasCounter`; the owner, 2026-12-25, archive N138, after walking wood to a village with no board: "Yeah do A"). **A plain village's is a TRADE BOARD: it buys and sells the four goods' own things and nothing else.** **A MARKET** stands at your home, in every town and city, and in a village that has built a `market` (`hasMarket`): only there does the board also have its WARES and SELL GEAR tabs (what came down from the Tower, cloth, materials and made things, gear sold or traded), and a `market` building also gives the better spread and is the deed of the stall. The place says which it has: under its name as you walk in, at the board's prompt ("the TRADE BOARD" or "the MARKET"), over the board, and on the world map's card of a place. A village's board is small by the same rules as any: its purse is half a gem a head a season, its shelf a fifth of what it can spare. E opens it. Under the prompt it says what is high and what is cheap there ("High here: ore. Cheap here: food"). **A price of 1.5 times the usual or more is marked HIGH on the board, in the price words and on the printed markets** (the word was DEAR until the owner's N136, 2026-12-24: "so it reads immediately cleanly to modern players"; where these pages say a good is "dear", that is the price the game marks HIGH; the number is still `ECON.dear`). Nowhere else is there a counter: not in the wilds, not in the Tower.

**The goods are things in your pack.** Each good has one thing a counter hands over, worth one unit of its bucket (`GOODS_OF`): Wild Millet is Food, Ironstone is Ore, Seasoned Pinewood is Wood, River Jade is Luxuries: the four things gathered in the wilds. So what you gather can be sold, and what you buy is the same thing you gather. (Wheat, bread, ingots and the like come with piece 4.)

**The counter's price.** It starts at the place's own price ("Prices and trade", above) and moves with every unit that crosses the counter, as if each unit were five in the storehouse (one divided by `MARKET.shelf`, 0.2): the counter trades a fifth of what the place can spare, so it feels a pack of goods five times as much as the storehouse does. It never goes under half the usual price (`glutMult`) nor over what a good comes in for from far away: twice the usual (`importMult`), and one and a half times at your home (`homeCap`, the owner's cap, N130). You pay 1.1 times that price and are paid 0.9 times it (`spread`; 1.05 and 0.95 where the place has built a market). Each unit is priced by itself, so every one you buy costs as much as the last or more, and every one you sell pays as much or less. Gems are whole: a sum is rounded up when you pay and down when you are paid.

**The shelf.** As a season opens a place puts on its shelf a fifth of what it holds above one season of its own need (`shelfOpen`). What you buy comes off the shelf and out of the place's stores. When the shelf is empty you can still buy: the goods come from far away at the cap price, and the stores are not touched. So a fighter can always buy, and nobody can empty a town's storehouse.

**The purse.** A place holds no gems of its own (piece 1). What a market can pay the party in a season is half a gem a head (`purseHead`: a village of 400 pays 200 gems, a capital of 3,600 pays 1,800; piece 3 makes it grow with the climb). What the party spends there is added to it. When it is spent the market buys nothing more that season.

**What stops free money**, each tested: the spread, the price by the unit, the shelf, the purse, and a stack that holds 99 when bought at a counter. A trader who buys and sells at one counter ends poorer, whatever the good, the amount and the order. The best run between two markets earns less each trip of a season (in practice: once, then nothing, because the purse is spent or the gap has closed) and never more than the purse of the place sold in. A trader who walks every market of a world in a season takes out no more than the purses hold. **Measured in five worlds:** the best single run earns 84 to 992 gems (luxuries carried five or six roads to a capital), once a season; the first floor of the Tower holds 1,500 to 1,900 gems. All the purses of a world together are 7,400 to 10,900 gems a season.

**What you do is in the world.** Buying takes units out of the place's stores and selling puts them in, at once: so the place's own price has moved (a little: its storehouse is large), its trade along the roads next season starts from the new stores, and the reasons for its price name you: "a wandering cultivator bought 54 here this season" (the cause `party`, this season and the one after; `partyTook` in `src/sim/economy.ts`). What crossed a counter in a season is kept on the settlement (`Settlement.counter`: the season, the units by good, the gems paid out) and forgotten a season after it. Nothing of it is on a `Floor`.

**Services follow the buckets** (`SERVICE_GOOD`, `serviceMult`): the healer and an inn's bed follow the price of food; the blacksmith (repairs, forging fees, the fee for taking a part off) and a shop's weapons follow ore; robes, boots and spare qi follow luxuries. Each is multiplied by the place's own price of its good as a share of the usual, held between half and twice (`MARKET.service`), and to one and a half times at your home. In the Tower, in your house and in the wilds nothing follows a market (the hidden smith and merchant ask what they always did). **A bed at an inn costs gems for the first time:** 10 at the usual price of food (`innBed`), paid by the one who asks; without the gems you are turned away.

**Shortages you can see.** Where ore is dear (1.5 times or more), each weapon past the first on a town's or city's shelf is there only half the time that season (`thinShelf`); the same for robes and boots where luxuries are dear. Never none. The home's own shop is not thinned (it is the fighter's floor). A place the world has told short of a good (its price passed 1.8 times: `Settlement.short`) says so in the line of news as you walk in: "Ore runs short here." (`src/sim/headline.ts`; it comes after a fallen Town Hall and before the war).

**What you buy shapes what gets built.** A place remembers what the party bought there (`Settlement.demand`, in units by good), halved every season (`demandFade`) and forgotten under 1. While it remembers a quarter of a season's own need or more of a good its ground can give (`demandBuilds`, `askedFor`), `nextBuilding` weighs the building that makes that good first among its wants, after walls and farms in danger and hunger. With nobody buying, nothing changes: the three printed worlds came out the same to the letter.

**The soft floor** (the owner: "non-crafter never soft-locked"; tested over twenty worlds and four seasons each): at your home and at the nearest town a heal, a repair, spare qi and at least one weapon can always be bought, none for more than twice what it cost before prices (one and a half times at home); no good at any counter costs more than its cap and the spread; and the gems the first floor of the Tower holds pay for a full heal and a full repair at the worst price.

**Not in this piece:** selling gear, a purse that grows with the climb, and purity from the ground (piece 3); farming, cooking and furniture, and the rule of half a day awake before sleeping again (piece 4: "Farming, cooking and a house that does something", below). The save version is still 15: `counter` and `demand` are fields a settlement may or may not have.

### The Tower feeds the markets, selling loot, purity from the ground (Phase 2 of the overworld, piece 3; on the alpha, 2026-12-24)

The owner's go: archive N135; the decision it builds: N129, decision 2 ("Floor 1 gear is the ceiling of common overworld market loot initially; as the player clears deeper Lands in the Tower, higher-tier loot and ingredients gradually enter that world's markets (persisting on `World.overworld` across lives)"). The numbers are `CLIMB`, `MARKET`, `GOODS_OF`, `FORM_GOOD` in `src/data/economy.ts` and `SMITHING` in `src/data/smithing.ts`, all first guesses; the rules are `src/sim/climb.ts`, `src/sim/market.ts`, `src/sim/purity.ts`; the tests are `tests/climb.test.ts`.

**The world remembers the climb.** When a land's ruler falls, the world writes down the day (`Overworld.climb`, by step of the climb: the first land of this world, the second, ...), the first time only. It is kept with the world, so **a new life in a world an earlier life climbed starts with that world's markets**. A world's lands stand in an order of its own, so a step is the same land in every life lived there. A world the save keeps only by its seed and its date keeps its climb too.

**The news travels.** A capital hears of a cleared land at once, a city a season later, a town two, and anywhere else (a village, your home while it is one) three (`CLIMB.seasons`, `landsHeard`). The top of a market's board says what the place has heard and how many days the next news is away. **So the first place to sell what a cleared land opened is a capital, and your home is the last.**

**What follows what a place has heard:**

- **Its shop.** With no land heard of, a shop sells up to Orange (what the Tower's first floor drops) and has the shortest shelf. Each land heard of is a tier more and a longer, luckier shelf (`rollStock`, `shopCapOf`). Until this piece a shop followed the climb of the life that walked in; now it follows the world's.
- **Its blacksmith.** Level 24 with no land heard of, and 12 more for each (`SMITHING.townLevel`, `townPerLand`, `townSmithLevel`; he was level 30 everywhere). He teaches free levels only while you are below him, so a first life is taught to 24 at home. A smith hidden in the tower is as before.
- **Its market's purse.** Half a gem a head a season, times one more for each land heard of (`purseOf`): a capital of 3,600 pays 1,800 gems a season at a world's start and 10,800 when all five lands are known.
- **What has come down from the Tower.** For each land heard of, that land's materials (the thing found only on each of its floors) and its fruit are on the board's second tab: 8 of each a season in a capital, 6 in a city, 4 in a town, 2 elsewhere (`CLIMB.stock`, `towerWares`), as pure as that land's first floor gives them. They are not taken from the place's stores. The Tower's higher floors stay the only source of anything purer.

**The board has three tabs** (`src/game/menus/marketMenu.ts`): GOODS (piece 2's four goods, with the keys 1 to 8), WARES, and SELL GEAR.

**WARES: what else a market sells and buys.** Left: Hemp Cloth, off its shelf of luxuries, and what came down from the Tower. Right: whatever else in your pack a counter buys. A thing is a ware by one of four rules (`wareOf`): one of the four goods' own things; a thing of the overworld made of them (an Iron Ingot is 3 units of ore, a jar of Pine Resin 4 of wood, each sold for 1.2 times its units, **but never for more than those units cost to buy at the same counter**: where a `market` stands, or at a stall of your own, the spread is small enough that buying wood, boiling it down and selling the resin back would otherwise have paid, every loop; Hemp Cloth is 1 unit of luxuries); a land's fruit (food, 3 times a unit); or **a material of the Tower, which goes into the bucket of its form** (an ingot or a clump: Ore; logs: Wood; a sheet or a bucket: Luxuries) **and is paid for by its purity**: a tenth of what a weapon of the best tier it can be forged into is worth (`materialWorth`: 30 gems for one that forges Orange, 150 for Gold, 2,500 for Dark Matter, where its bucket costs the usual). Its price is set by its form and its purity, never by the land it is from. A thing of the Tower bought at a board costs what it is worth at the counter's price of its bucket as it stands, never under the usual, and buying one moves no price.

**SELL GEAR.** Spare weapons from the pack, the robe and the boots you wear, loose parts from your bag (`lootOf`). The weapons in your hands are not listed: move one TO PACK on the pause screen first. A weapon, a robe or boots is worth **a third of what a shop would ask** (the owner, N130), a loose part a third of that (`lootWorth`; its wear does not count). **A part forged of the overworld's own plain materials is worth scrap, whatever its tier** (4 gems: the pinewood of one part where wood is cheapest; the part carries the mark `Part.plain`): forging at your own level costs nothing, so a part priced by its tier would turn wood bought at the board into gems at the same town's blacksmith. Fitted onto a weapon, a robe or boots it is scrap still: such a thing is worth its parts one by one, and never more than its tier makes it. Two ways:

- **SELL, for gems out of the purse.** Only when the purse still holds all it is worth: a market never pays a part of a price. What you wear asks for a second click.
- **Trade it for a good, outside the purse** (the owner, N130, fix 2). Its worth in Food, Ore, Wood or Luxuries off the shelf, at the counter's own buying prices, and no more than the shelf holds; the change comes in gems as far as the purse goes, and what is beyond both is lost (the button says how much). The goods leave the place's stores as if bought.

**Purity from the ground** (the owner, N96, N97; `groundPurity` in `src/sim/purity.ts`). What you gather in a place of the overworld, and what you buy at its board, is as pure as its ground is rich in that good: 4% on the poorest ground, 16% on the richest (it forges Blue), and **25% at a spirit vein** whatever the good (it forges Orange, as the Tower's first floor does). The overworld never out-forges the Tower's first floor.

**The overworld's own materials.** Every form has one, each of no land: a part forged of one is a plain part with no element.

| Thing | Form | Where it comes from |
|---|---|---|
| Ironstone | clump | gathered in the wilds; bought as Ore |
| Iron Ingot | ingot | smelted from 3 Ironstone at any blacksmith of the overworld (MEND tab, key 2): 4 gems each where ore costs the usual; as pure as the stone |
| Seasoned Pinewood | logs | gathered in the wilds; bought as Wood |
| Hemp Cloth | sheet | bought at a board, off the shelf of luxuries |
| Pine Resin | bucket | boiled down from 4 Seasoned Pinewood at your workbench; as pure as the wood |

They trade as the goods they are, whatever their purity. The slot machine takes none of them (they are of no land).

**What stops free money here**, each tested: a thing of the Tower bought at a board can never be sold back there for as much, whatever was done to the counter first; nine bought materials always cost more than the weapon they could become sells for, in every market of a world; smelting bought ironstone, boiling bought pinewood and selling hemp cloth back all lose at one counter; gear bought in a shop and sold or traded at a board loses at the best prices a place can have; a trade never takes more than the shelf holds. Everything sold for gems is bounded by the purse.

**The hooks left open, with nothing built on them:** `vesselCap` (how much Blacksmithing a body can use: all of it; the owner's forging-strain dial, N96 and N98, plugs in there) and the `mining` level `groundPurity` takes, which is always 0 (N96).

**Not in this piece:** a mine you own giving ore of its ground's purity (piece 5); trading gear for materials or wares (only for the four goods). The save version is still 15: `Overworld.climb` and `Counter.wares` are fields that may or may not be there.

### Farming, cooking and a house that does something (Phase 2 of the overworld, piece 4; on the alpha, 2026-12-24)

The owner's chain (archive N117, N129): "wheat, bread, meat, a sandwich". The rules are `src/sim/farming.ts` (and the bed's in `src/sim/rest.ts`); every number is `FARM`, `CROPS` and `KITCHEN` in `src/data/farming.ts`, a first guess.

**The yard.** Behind your house, on your home's own map, lie six plots of tilled earth. **What is planted is kept with the world** (`Overworld.fields`: by place and plot, the crop and the day it went in; standing rule A2). Nothing else is stored and nothing ticks: how far a crop has grown, whether it is ripe, whether winter took it and what it gives are worked out from the days gone by whenever somebody looks. The plots on the map are pictures of that (`plotLook`: bare furrows, first shoots, half grown, ripe in the crop's colour, withered). Planted fields are found again by the next life born into that world, and a world kept only by its seed and date keeps them.

| Crop | Ripe after | Planted in | A plot gives | At a market |
|---|---|---|---|---|
| Wheat | 12 days | spring, summer | 3 to 5 | food (1 unit) |
| Greens | 5 days | spring, summer, autumn | 2 to 3 | food (1 unit); eaten raw they heal 10% |
| Tea Leaves | 15 days (a whole season) | spring, summer | 2 to 3 | luxuries (1 unit) |

- **A handful of a crop is its own seed.** Press E at an empty plot, then 1, 2 or 3: one of the crop goes from your pack into the ground. Crops are bought at any market's board (the WARES tab) or kept from a harvest.
- **E at a ripe plot cuts it** (the prompt says how many it gives); at a growing one it opens the plot's screen (when it is ripe, what its harvest follows, how far winter is).
- **The world's weather is your weather.** What a plot gives is its own throw between the crop's two numbers, times **the ground** (0.6 on ground with no richness in food, up to 1.4 on the richest: the same richness the settlement's own farms live on), times **the season's luck** (0.75 to 1.25), times 0.6 in **a year of drought** and 0.5 under **a blight on the fields** (the world's own facts and numbers: `RULES.drought.food`, `RULES.omens.blight.food`). Never less than one. It is the same whoever looks and whenever (`yieldOf`, `yieldParts`).
- **What still stands when winter comes is lost** (ripe or not): E clears it away. So greens sown in the last days of autumn are lost; the plot's screen warns before you plant.

**Meat.** A beast of the wilds leaves Raw Meat about 1 time in 3 (`FARM.meat` 0.35); bandits never. A market sells Raw Meat (2 units of food) only where food costs the usual or less.

**Cooking** is done at a **stove**, not at the workbench: a new piece of furniture for your house (120 gems), or an inn's kitchen.

| Dish | Takes | Does |
|---|---|---|
| Bread | 2 grain (wheat or wild millet, wheat first) and 1 Seasoned Pinewood | heals 25% |
| Sandwich | 1 Bread and 1 Raw Meat | heals 70% and gives IRON SKIN (30% less damage taken) for 120 seconds |

The three placeholder recipes of Phase 1 (Traveller's Bread and the two qi fruits of ironstone and jade) are gone; a pack that held the old bread holds Bread. A dish is eaten, never sold: no market buys bread or a sandwich.

**An inn's kitchen** (the inn's screen, under the bed): it **sells** Bread (15 gems) and a Sandwich (45 gems) where food costs the usual, following the price of food there like the bed does (half to twice). Each dish is made of the place's own food (2 and 4 units out of its storehouse), so a starving town has a bare kitchen. **A kitchen has four dishes a day** (Fable's pick: food you carry heals in the Tower, and a purse of gems should not buy a hundred heals). Or it **cooks what you bring** for a fee of 3 gems a dish (by the price of food).

**Furniture with a use** (the owner: it "feels useless"). The list you choose from says what each does.

| Piece | Gems | What it does |
|---|---|---|
| Bed | 150 | Sleep until morning: healed, and **rested**: +10% strain tolerance for a day |
| Stove | 120 | Bake bread, make sandwiches |
| Larder | 90 | Holds food outside your pack (anything eaten or planted, meat, grain). Click a food to put all of it in, or to take all of it out. Taken away, it gives its food back |
| Planter | 80 | One more plot, indoors: any crop in any season, winter never takes it, and neither ground nor weather touches its harvest. One planter counts |
| Weapon rack | 110 | Your Storage holds 14 things, not 12. One rack counts |
| Incense burner | 70 | The rest of a night in your bed lasts two days, not one |

The other seven pieces are decoration.

**The bed's rule (the owner, archive N130, answer 7): you lie down again only after half a day awake**, at home and at an inn alike (`awakeLeft` in `src/sim/rest.ts`; `Run.woke`). A night is one day at most, so nobody winds the clock from harvest to harvest without living half of the days between. The bed's screen says how long until you are tired.

**Kept with the life** (`Run`, all optional, so **the save version is still 15**): when it last woke, until when it is rested, what lies in the larder, how many dishes each inn's kitchen has sold it today.

**Not in this piece:** a farm you own with twelve plots (piece 5); cooking more than two dishes; crops beyond three; food that spoils.

### Buildings you own, and rebuilding (Phase 2 of the overworld, piece 5; on the alpha, 2026-12-24)

**The Town Hall opens.** Stand before the Town Hall of any settlement and press E. Its screen has three tabs: LEDGER (every building slot of the place), BUILD (what you can raise in a free slot) and YOUR STALL. The numbers are `DEEDS` in `src/data/buildings.ts`, all first guesses; the rules are `src/sim/buildings.ts`; the screen is `src/game/menus/hallMenu.ts`.

**What is for sale.** A farm, a mine, a sawmill, a workshop and the market. A granary, a wall and a barracks are the place's own. Nothing is sold while the Town Hall lies fallen, and a building that would bring you less than 10 gems' worth over six seasons is not offered.

**What a deed costs.** Six seasons of what the building would bring you there, at that day's prices in that place, rounded up. A market is never under 120 gems. Across eight worlds a deed costs from about 11 gems (a mine on poor ground in a hamlet) to several thousand (a farm in a capital); half cost under 400.

**What it brings.** A place makes more of a good for each building of that good's kind (35% more a building). Your share is **a fifth of what your one building adds, less a tenth kept back for its upkeep**: 18% of the building's own addition, in the good it makes. It is taken out of what the place made that season, so nothing comes from nowhere: the place stores that much less. A place that went hungry keeps all its food that season. The share waits at the Town Hall, **two seasons of it at most**. [1] on the LEDGER collects everything that waits there: whole things into your pack (Wild Millet for food, Ironstone for ore, Seasoned Pinewood for wood, River Jade for luxuries), as pure as that ground gives them, as far as the pack has room (99 of a thing).

**The payback, measured.** The owner asked for a year or two in villages and towns alike (archive N130). Over twenty worlds, every building for sale in a village or town was bought and lived for three years, its share sold where it was made each season: of 1,659 buildings, 99% paid for themselves inside three years, half of them within 6 seasons, and 92% of those in a year to two years. The few that never did stood in places that war or hunger struck. `tests/buildings.test.ts` holds the game to this.

**A farm's field.** A farm you own has a field on the open ground behind and before it: up to 12 plots (as many as the ground there leaves room for; eight is common). They work as your yard's plots do, and what is planted is kept with the world the same way (`Overworld.fields`; their numbers come after a yard's six).

**A workshop's bench.** A workshop you own has a workbench beside it.

**A market stall.** Owning a place's market makes its counter yours: **you are paid the full price when you sell there** (the board usually keeps a twentieth), though the purse is as deep as before. On the YOUR STALL tab you can leave plain goods (anything a board buys as a good; never a dish or gear), 99 of a thing at most. **As each season opens the stall sells what lies there, at the full price, as far as the market's purse for the new season goes**; the gems wait for you, and what did not sell stays. What the stall took is gone from the purse you would sell from in person. A stall also has a share of its own: 18% of half of what came into the place by road last season, in those goods, out of the place's stores. A thing comes back from your stall as pure as it was left (`Deed.pure`), and a stack that is emptied forgets its purity: a poor stack is never made pure by being set down and picked up again onto one fine stone.

**What a deed outlives.** A deed is kept with the settlement (`Settlement.deeds`, by slot), so with the world: the next life born into that world owns it, and of the six worlds a save keeps whole, those where you own something are kept first. A place taken by another kingdom keeps your deed. **A deed is lost** when its building falls: when the place loses a tier (after hunger, or its Town Hall being sacked) and the building stood past the new number of slots, or when the place is abandoned. A place in danger that pulls down a building to raise a wall never picks one of yours.

**Ruins.** The buildings a place loses with a tier are remembered as ruins (`Settlement.ruined`, the last six), and drawn in the lots past its houses where there is room. A ruin can be raised again in a free slot for half the wood and ore. When the place itself builds that kind again, the ruin is forgotten.

**Raising a fallen Town Hall.** Left alone a place mends its hall after a year, once it has the wood and ore, or when its liege pays. You can do it at once: at the fallen hall, [1] gives all the wood you carry and [2] all the ore (a jar of Pine Resin counts for 4 wood, an Iron Ingot for 3 ore) as a gift into the place's stores, and [3] raises it once the stores hold 60 wood and 20 ore for each tier of the place. It takes several trips for a town. The chronicle and the place's headline tell who raised it.

**Building in a free slot.** On the BUILD tab, where the place has a slot with nothing in it: the building's wood and ore come out of your pack, and in gems you pay the rest of what its deed would cost there (so building is never a cheaper way to a deed than buying one, and where the ground is poor it costs little). It is yours from that day, stands on the map at once, and its share waits from the next season. A place holds two of a kind at most (three in a city) and one market; a village where you build a market gets a market's board. **In a world a century and a half old nearly every slot is built on** (2 places in 223 had one free): a free slot is found where a place has just grown a tier, where a tier was lost and regained, or in a settlement of your own (piece 6).

### A settlement of your own (Phase 2 of the overworld, piece 6; on the alpha, 2026-12-24)

**Where.** A surveyor's stake (a pole with a red pennant, labelled OPEN GROUND) stands at the crossroads of every wild place a settlement can be founded on. There is none where a bandit camp stands (break it first), where ruins are still fresh, at a landmark nobody settles, or at the Tower. Once you have a settlement of your own in a world, no stake stands anywhere in it: **one a world**. If yours is lost, the stakes are back.

**The screen.** E at the stake. It says what the ground is rich and poor in, and **what threatens it today, in the rules' own terms**: a bandit camp within two roads (bandits rob a small place and a stronghold can overrun it), and each kingdom with a place within an army's march that has at least two and a half times the people you would start with (it will lay claim to a free settlement). Then its name, and the two ways to found it.

**What it takes.** Everything is carried there in your pack, all at once: **60 wood and 20 ore**, which become its Town Hall, and food, which is its first store: **120 food under a kingdom, 200 on your own**. Wood is Seasoned Pinewood (a jar of Pine Resin counts for 4), ore is Ironstone (an Iron Ingot counts for 3), food is Wild Millet, wheat, greens or Raw Meat. A stack holds 99, so 200 food is more than one kind.

**Its name.** The world offers three names no place of it has had (the same three all season). Or click TYPE YOUR OWN and type one: letters, spaces, an apostrophe and a hyphen, 3 to 18 letters, never a name a place of this world has had. While you type, no key does anything else. ENTER ends the name.

**Under a kingdom ([1]).** First buy a charter: at the Town Hall of a **town or city of a kingdom**, the fourth tab, CHARTER, 300 gems. The town must keep at least 150 people after sending 50. You hold one charter at a time; a new one replaces it; it is void if the town falls or leaves its kingdom. The ground must lie within 3 roads of that town. Founding uses the charter up: 50 settlers leave the town, and your settlement is its vassal. It lives as every vassal does: a tenth of its spare goes to its liege, its liege sends help when it is stormed, its kingdom's wars are its own, and its kingdom's enemies can take it. No kingdom can lay claim to it.

**On your own ([2]).** No charter. 30 people follow you. It is a free settlement that answers to nobody. Each season up to 15 more people come to it from places within 2 roads that are hungry, were struck lately, or are disloyal (4% of such a place's people at most, from the one in the worst state), as long as your settlement is not hungry and holds a season of food for everybody. Nobody is made: the people who come leave the place they came from. No liege helps it or taxes it.

**It is an ordinary settlement.** From that day it makes, eats, trades, saves, builds, grows into a village and a town, can be robbed by bandits, raided, taken in a war and abandoned, by the same rules as every other place. The place is drawn again around you as a settlement, with its Town Hall, and you stand before it.

**You are its steward.** Its Town Hall has a fourth tab, STEWARD:

- **What it builds next.** Click a building: your order is built before anything the place would choose, as soon as it has a free slot and the wood and ore in its own stores, and is then done. "Its choice" clears your order. It holds at most one market, one granary, one barracks and two walls, and two of a kind otherwise.
- **Give it what you carry.** A button for each of the four goods gives the place all of that good you carry, as a gift to its stores.
- **Your share ([1]).** Each season a tenth of what it holds past its own needs is laid aside for you, out of its stores. Two seasons of it wait at most. A hungry place lays no food aside. You take it as whole things, as far as your pack has room.
- **Your bed ([2]).** Free, at any size of the place, after half a day awake like every bed. It becomes where you wake after a death.
- **Swear it to a kingdom.** A free settlement of yours can be sworn to a town of a kingdom within 3 roads, when you choose. It is then that kingdom's vassal for good. It never swears itself, never crowns itself a kingdom, and never follows a town that crowns itself, unasked. (As a vassal it can still break away from its liege by the world's loyalty rule, as any vassal can.)

**A claim.** A kingdom with a place within an army's march that has at least two and a half times your people may lay claim to a free settlement of yours (the same rule by which kingdoms take in free places; it looks in summer). For any other free place the claim is the end of it. **For yours, nothing happens yet: the claim waits one season for your answer.** It is said in red until you answer: a red box at the top of the STEWARD tab, a red line on every other tab of that hall, two red rings round the place on the world map with a red line at the top of the map, a red line under the name of **any** place you arrive at, the place's own line of news, and the prompt at its Town Hall. On the STEWARD tab:

- **YIELD:** it becomes that kingdom's vassal at once, with no battle.
- **REFUSE (since Phase 3):** their host musters 5 days and marches, and **nothing is decided until it reaches your gate** (see "A host at your gates", below). Be there on its day and it is yours to fight. If nobody of yours is there, it is decided by the war's own weights (their people and barracks against your people, your walls and the home ground, and the same luck). If the place holds, they are thrown back, both sides lose a few people, and no kingdom claims your settlement for 6 years. If it does not, it is looted of three tenths of its stores, loses some people, and is theirs.
- **If you say nothing for a season,** your steward answers for you: he yields to a claimant with four times your people or more, and refuses a smaller one.

You are still its steward whoever it answers to.

**Your name in the world's history.** The chronicle calls you "a wandering cultivator" until you found a settlement. From then on it calls you "the Founder of" it, in every line that names you, old ones too, and "the Lord of" it once it has grown into a town. If the settlement is lost, the name stays.

**It is your house's.** The settlement, your order, your share, a waiting claim and a charter you hold are kept with the world. A life born into that world again is its steward too, has it on its map from the first day, and sees the claim's red line. A world with a settlement of yours in it is among the first a save keeps whole.

**The wiki (Phase 3).** THE WORLD has five more pages again (the fifth: "An outlaw's camp", found at the fire of a camp you could keep), each found by doing the thing once: "The roads, and who walks them" (read a road's signpost), "A price on your head" (have one put on it), "A host at your gates" (a host sets out for a place of yours), "The Tower's law" (stand at the Tower's gate). Their numbers are written from the game's tables (`src/data/roads.ts`, `src/data/battle.ts`, `src/data/parties.ts`, `TOWER`). The page "A settlement of your own" now says a refused claim sends a host, and leads to that page.

**The wiki.** THE WORLD has five more pages, each found by doing the thing once: "A market's board" and "Prices" (open a board), "Farming and cooking" (open a plot), "Buildings of your own" (open a Town Hall), "A settlement of your own" (open the founding screen; founding one adds what a steward does). Their numbers are written from the game's tables.

**What was measured (twenty worlds, founded and then left alone for twenty years).** On your own: 14 of 19 still stood, 8 as villages and 6 as towns, about 455 people; 16 were claimed, the first claim after about a year and a third; the steward yielded 14 of them; 5 were taken in a war; 15 were robbed by bandits at some time; 5 were lost. Under a charter: 16 of 19 stood, 10 villages and 5 towns; 2 were ever claimed; 4 were taken by their kingdom's enemies; 3 were lost. The steward's share was worth about 28 gems a season in the first two years on your own (8 under a charter), about 72 (41) in years three to five, and some hundreds once the place is a town.

Numbers: `FOUNDING` in `src/data/founding.ts`. Rules: `src/sim/founding.ts`. Screens: `src/game/menus/foundMenu.ts`, and the STEWARD and CHARTER tabs in `src/game/menus/hallMenu.ts`.

### Parties on the roads (Phase 3 of the overworld, piece 1; on the alpha, 2026-12-26)

**How you meet all of this is the next part, "The road you walk".** Until Phase 3 nothing moved in the world but you: trade was numbers that changed at both ends of a road when a season turned. Now what a season trades rides in caravans that take the road's days, and there are carriages, patrols and bandits' bands on the roads beside them. To read the roads whole: the **World Inspector** (marks on the roads, a card for each, STEP A DAY) and the printed page of a world's markets ("On the roads"). Every number is `PARTIES`, `PARTY_KINDS` and `WORDS` in `src/data/parties.ts`; the rules are `src/sim/parties.ts`; the words are `src/sim/roadwords.ts`.

**The functions everything must go through.** `stepRoads(o, day)` is the only thing that moves the roads, whether days are lived or a thousand years are stepped. `sendParty(o, kind, of, way, left, aim, guards, more)` is the only way to put a party on a road (it works out the days from the roads itself). Word reaches a place only by `carryWord`. A world goes onto the shelf only through `restRoads`. A season is conducted by `tickSeason` (`src/sim/seasons.ts`), which hands the settlements' rules the roads' two steps (`ROADS.arrive` first, `ROADS.launch` last): the settlements never call up to the roads (rule A5). A loaded save is cleaned by `cleanParties`.

**One shape for everything that moves** (`Party` in `src/sim/overworld.ts`; kept with the world, `Overworld.parties`, plain JSON): an id, a kind, whose it is, where from, where to and by which wild place, the day it left and the days its road takes, how many of its stops are behind it, what it is for (`aim`), its guards, and what it carries. **Where it is on a given day is worked out from the day it left, never stored** (`whereIs`). **A kind is a row of a table** (`PARTY_KINDS`): how it travels, what it does at its stops, whom bandits stop, who keeps bandits off, what word it carries. The rules never ask a party for its kind's name, so a new kind is a new row (a test adds one). Five rows today:

| Kind | Mark in the inspector | What it does |
|---|---|---|
| caravan | a gold cart | carries a season's trade between two places and comes home |
| carriage | a white coach | runs from a carriage post to the nearest post, with a strongbox of 40 to 120 gems |
| patrol | a blue shield | 6 soldiers walk a road out of a place with a barracks, and back, all season |
| band | a red blade | a camp's bandits lie in wait on one road beside the camp |
| host | a red banner | an army on the march (piece 3; nothing sends one yet) |

**A caravan.** Each season, along every way two settlements trade by (one road, or two with a wild place between), **the bigger place sends one caravan** (of two alike, the one founded first). It leaves in the first 8 days of the season, and no caravan leaves that could not be home a day and a half before the season ends. **It is loaded at home** (`loadCart`) by what its own town can spare and by what its town has **heard** of the other town's prices (below): the good it believes dearest there, against the one it believes cheapest there, in a few steps, until nothing looks worth the road. **The goods leave its town's stores as it leaves.** A caravan that finds nothing worth carrying stays at home. **At the far end it trades by the true prices of that day** (`swapCart`: the same value-for-value swap every road made at once until Phase 3; its side is its cart, not its town's whole stores). What it sells goes into that place's stores then; what it buys rides home on the cart and **reaches its town when it arrives**; what was not worth selling comes home too. Whole units. The room on a cart is what the road carried in a season before: 90 gems' worth for each tier of the two places together, twice that if either has a market. **Trade now happens after the season's eating**, not before it. Its guards: 2, one more for each 150 gems' worth on the cart, 2 more from a town with a barracks, 8 at most.

**Word that travels** (the owner, N139: traders "act on delayed intel they actually gathered"). A place knows of another only what a party brought from there (`Settlement.heard`: a short list of words, each with its kind, whom it is about, its numbers and the day it was true; 24 at most). Phase 3 has one kind of word, a place's four prices. Every party that stops at a place takes on its word and leaves what it carries at its later stops (`carryWord`); nothing is taken on at a last stop. **What a town believes of another's prices** (`believed`): word up to 30 days old is taken as it is; older word is trusted less, sliding toward "the usual price" until it is forgotten at 120 days; with no word at all, the usual price. So a caravan can be wrong: it loads timber for a town that has since been sold timber by somebody else, and brings some of it home. **This is the first table in the game that somebody believes and that can be false**; Phase 5's rumours write into the same table as new rows of `WORDS`.

**A camp's band** took the place of "a camp on the wild place between lets half the trade through". Each season a camp's band (a quarter of the camp, 3 at least) lies in wait on **the road beside the camp that carried the most last season** (`Camp.watch`). Whatever a band preys on (caravans and carriages) that sets out along that road is stopped with a chance of the band's strength against one and a half times the guards' (a band of 10 against 4 guards: 10 in 16), **and never on a day a patrol is on that road**. A stopped party loses half of each good, in whole units, and its strongbox whole, to **the camp's chest** (`Camp.chest`: food, ore, wood, luxuries, gems). A camp spends a quarter of its chest each season; what the chest holds when a camp is beaten is piece 2's prize. What a town lost on the road is in its books as "lost". A robbery is a line of the inspector's ticker and of the printed page ("The bandits on the Cold Thicket stopped a caravan of Dawn Watch on its way to Quail Brook: 29 ore lost"; the newest 24 are kept). A band whose camp is broken leaves the road. **A price's reasons name a camp only when its band lies on the road that place's caravans take** ("bandits from the Cold Thicket lie in wait on the road its caravans take"). A camp's seasonal robbing of a neighbour's stores is as it was.

**Patrols.** One for each barracks, on the roads out of its place that carried the most last season (two barracks: the two busiest), there and back as many times as the season holds.

**Carriages.** From every carriage post to the nearest post that is no enemy's, one every 5 days, never through an enemy's town. Its strongbox is gems from nowhere, so it is small and there are few.

**Who passed** (`Overworld.passed`: a road, a kind, whose, the day; the last 3 whole days, 60 at most): the thin first transit log of the owner's rule B1. Piece 2 reads it at a road's signpost.

**Bounds.** A world holds 220 parties at most (`PARTIES.most`; the printed world 7919 has 60 in a season). A party whose whole road is days behind and that has nothing left to do is dropped without being walked. **A world at rest:** a world nobody is living in goes onto the shelf with its roads empty: everything on them walks its road out at once (the caravans come home with their goods), and who passed and the robbery notes are forgotten (`restRoads`); a season's parties are launched again when a season next turns there. A lived world saves at about 91 KB at most and a rested one at about 69 KB; one lived and five rested are about 440 KB of the 500 KB the owner's rule allows, which is little room for Phase 4.

**What it did to the worlds** (ten worlds, fifty years each, the same yardstick before and after; 2026-12-26). The roads carry about a third less than when every road traded at once: 61 loads a season worth 21,100 gems at the usual prices, where it was 86 loads worth 33,700. A good is high a little more often (food 13% of places and seasons, where it was 9%; ore 18%, was 14%; wood 18%, was 12%; luxuries 13%, was 11%). The economy's lines of Phase 2 still hold over twenty worlds, a thousand years and the 10,000-year soak. **Why less:** one cart a road a season, sent by one end, that can only sell what it loaded days before. Tried and not kept: carts counted in parts of a unit (5% more; a cart's load must be whole things when you rob it in piece 2); perfect knowledge of the far end's prices (about 10% more: so being wrong costs little); caravans that arrive at once (about 8% more). A world takes about 350 ms to make where it took about 200.

### The roads, met in the open: bands, carts, the witness, a price on your head (Phase 3 of the overworld, piece 2; rewritten for the continuous world, piece 3; on the alpha, 2026-12-27)

Every number is `ROAD` and `WANTED` in `src/data/roads.ts`, and `MUSTER` and `CARTS` in `src/data/muster.ts`. The rules: `src/sim/muster.ts` (a party near you becomes people on the land, walks, and is taken off again), `src/sim/roads.ts` (what passes between them and you, and the one function that writes it back), `src/sim/carts.ts` (a cart, its lock and its load), `src/sim/travel.ts` (the walk by the map, the watch) and `src/sim/wanted.ts` (a price on your head). **Phase 3 made a meeting a small map of its own (a `Location` of kind `road`, 32 by 16 tiles, with a frozen truce). That map is gone. Its sums stand unchanged.**

**A party near you is real people on the road** (`stepMuster`). A party of the roads is still only a row of numbers with the world (`Overworld.parties`), and where it is on a day is still worked out from the day it left (`whereIs`). When that place comes within **36 tiles** of you it is **set down**: its fighters as bodies, its carts as bodies with a lock, in a column of two files on the road's own line, walking at the pace the world's clock gives them (a caravan about half a tile a second; a carriage three times that). When all of it is **50 tiles** away again it is **taken off**. **At most six parties are bodies at once, the nearest, and never more than 80 bodies on the map**; the rest stay marks. On the small map in the corner each party's head is a small square (pale: at peace; red: steel is drawn).

**Who stands there is the party's own numbers** (`fightersOf`): a caravan's or a carriage's guards one for one (8 at most), a patrol's soldiers with a captain, a band one for every 3 of its bandits with a chief. A load fills one cart, two past 300 gems' worth, three past 900 (`wagonsOf`); a carriage is one coach with its strongbox. **How strong** (`roadLevel`): level 1 on the roads out of your home, one more for each road further, 8 at most; a captain or a chief 2 more. A cart whose people have all fallen still rolls on alone.

**Nobody is anybody's enemy until something makes them so.** A caravan's guards watch you pass and ask nothing. **Steel is drawn** (`drawSteel`) by a blow on one of them, by **a blow on a cart's lock** (a hand on a guarded cart), or by refusing what is asked. A party you fought and ran from gives you up when none of you has been within 20 tiles of it for 4 seconds: it puts up its steel, walks back to its place on the road, and **knows you on sight** (11 tiles, with a clear line) if you come back before it has gone.

**The world never learns that you looked.** The clock, the roads' own steps and every sum above them go on as they did. A party seen and left alone is written back as exactly what it was: nothing. A party you fought is not late for it: its survivors hurry back to where the world says they are.

**A band of bandits lies in the trees** at one place on its road (the road's ambush place: the narrowest, most wooded stretch; `ambushOf`), 3 to 8 tiles to both sides. **When you come within 10 tiles it steps out and bars the road** ("... steps out of the trees and bars the road."); **within 6 it asks its toll**: a fifth of the gems each of you carries, 20 at the least, or all you have if that is less. **[1] Pay** (the gems go into the camp's chest), and they stand aside and let you by for the rest of that day. **[2] Draw steel.** Or close the question (E; E beside them asks again) and **turn back: they do not follow**, and go back into their trees when you have been 16 tiles away for 6 seconds. **Push on unpaid** (within 2.6 tiles of their line) and they draw steel. A band never steps out on a day a patrol walks its road, and the band of a camp of your own never bars your way.

**A cart has a lock** (`src/sim/carts.ts`): 90 health, 45 more for each level of its road. It cannot be "killed": when the lock breaks the cart stands open, and **its real load falls on the road, piece for piece**: sacks of food, crates of ore, bundles of wood, caskets of luxuries (10 units a piece, bigger pieces for a big load, 14 pieces of a good at most), and a strongbox's gems as gems, whole. With several carts each holds an even share. **Goods leave the cart when you pick them up, and not before:** walking over a piece takes as much as the party still carries and your pack has room for (a stack is 99), out of the party's load and into its town's books as lost, and the words over it say `+10 ORE → PACK (sell at a Market Board)` the first time and `+10 ORE` after; with a full pack, `PACK FULL: 10 ORE stays on the road`. **What you leave lying is still the caravan's:** when its people leave the map the pieces go with them, and the next time it is met its cart is shut again and holds what was left. So nothing is made, nothing vanishes, and nothing is taken twice. The robbery is written into the roads' notes once a party a day, with you as the robber, so the price in that town says why.

**What the world's dice decided between two parties is shown, not fought.** A caravan or a carriage that a band robbed on the day it set out (`waylay`, the roads' own rule) halts at that band's ambush place for 9 seconds while the band stands in the road with it, and rolls on ("... stop a caravan of ... They take their half of its load, and let it roll on."). The half was taken that day; nothing more is. (Soldiers and bandits fighting each other is Phase 5's.)

**What is written back** (`noteMeet`, then `settleMeet`: the sums of Phase 3's `noteRoad`), **once, as a party's bodies leave the map**: because it is far again, or because you left the land by any way (a carriage, the waystone, the Tower's gate, a death, the walk by the map). Who fell is taken from the party's guards, and from a band's camp. A band with nobody left is broken: off the roads for what is left of the season, its camp still standing and the weaker for it. A patrol with nobody left is gone. A caravan or carriage goes on with the guards and the load it has left. **A save made in the middle of a meeting carries its tally** (who stood, who can still tell, what was taken), and a game loaded from it settles that tally at once: whoever stood then lived to tell.

**What cannot be done to them** (the continuous world's piece 4: its audit). **A party never stands more bodies than it has people:** a band cut down to its last man is one man when you come back, and then it is broken. **A leader falls once** (`Party.noLead`): a chief or a captain you killed is not at its head again. **A party that leaves the roads while its people still stand before you** (a caravan reaches its market, a band's season ends, a host comes to its gate) **is settled all the same**, to what it was: its camp's dead are dead, and the law hears of a robbery. A host that comes to its gate while you fight it from inside that place stands there without those who fell on the road; one the world settles on arrival, with nobody of you in the place, is settled by the world's own weights. **A toll you paid is the band's own memory** (`Party.paid`): a waystone, a death, or a game saved and loaded, and it still lets you by that day. **A column never jumps:** left behind by where it truly is (a halt, a fight), it hurries up the road at 260 pixels a second at most, on its feet. A quick walk sets you down at least 12 tiles from a band in a straight line where the road is long enough; on a road shorter than the band sees, it stands in the road at once. A cart takes the room of three ranks in its column.

**A price on your head** (`Overworld.wanted`; it stays with the world across lives). **Only if you robbed a party or drew steel on it AND one of its people lived to tell:** twice the worth of what you took, 50 gems at the least, added to what that law already had on you. It is set when the meeting is written back. **THE LAST OF A CART'S PEOPLE RUNS** (the owner, N144: "keep it!"): once steel is drawn on a caravan or a carriage that had 2 people or more and one is left standing, he leaves the cart and runs down the real road for its nearer end, away from you, a quarter faster than he walks (`ROAD.runs`). He guards nothing while he runs. Cut him down and nobody tells. **He has told once he is 34 tiles from every one of you, or at the road's end**; so does he if you leave while he still runs. Who can tell is `witnesses(w, m)` (everyone set down who has not fallen); who still guards is `standing(w, m)`. Bandits and patrols never run. **Whose law:** the kingdom's, of whoever's party it was; a free settlement keeps its own; bandits have none, and a settlement of your own never sets one on its steward. It is forgotten after 2 years, and goes with a kingdom that falls. **What it shuts, in that law's places only:** the carriage post, and the Town Hall's ledger (deeds and charters: "ITS LEDGER IS SHUT TO YOU"). **What it never shuts:** shops, the market, the inn, the healer, the board, your House and Storage, and collecting what waits for you at a hall. **How it ends:** pay it whole at any Town Hall of that law ("[1] PAY THE PRICE"), pay a patrol that asks it, or wait it out. **How you are told:** a red line as you arrive in a place of that law, and a line on the world map's card of each such place.

**A patrol of a law that wants you comes after you.** When one of its soldiers sees you (11 tiles, a clear line) it leaves its road and comes (150 pixels a second; you walk 190); within 4 tiles it asks the price. **[1] Pay** it whole, and that law has no more quarrel with you. **[2] Draw steel.** Close the question and stand there, and after 7 seconds in its sight it draws steel. **Or lose them:** out of their sight for 9 seconds, and "The patrol has lost you. It turns back to its road."

**What you see of them.** A party at peace has one name, over its first body ("A caravan of Clay Meadow"); once steel is drawn each fighter has his own name and level, as in the Tower. A cart says LOCKED with a bar for its lock, or OPEN. A piece of a load that lies behind a cart is drawn just in front of it. **The words over the land are a list:** each is read whole for the first six tenths of its two seconds, and a new one moves the older ones up a line, so a load gathered piece after piece reads from the newest at the bottom. A place's big name is not drawn over a meeting.

**The battle strip** (`meetLine`, with a siege's `battleLine`): one line in a dark band of its own at the top of the screen, only while something is asked, steel is drawn, or you have taken from a cart: who they are, how many still stand (and that one runs), and the worth of your haul. While it is up, no word of the world is drawn under it (a building's name, a militiaman's). **Nor, on the land, under the HUD's corners** (your life and gems, the date and the hint, the small map), where the roads' people walk as nobody of a Tower floor does.

**The walk by the map** (the world map's **[1] WALK**; `travel`, `walkLegs`) is the quick jump it always was: the days pass, and a line names whom you passed. **It stops only where somebody would stop you** (`stopOn`; no dice): a band lying on that road (never on a day a patrol shares it, never the band of your own camp), or a patrol of a law that has a price on your head. Then the days run to the day you would have come to them, and **you are set down on the real road 16 tiles short of them**; what happens next happens in the open. **A hired carriage is never stopped**: its price buys the driver's knowledge of the roads.

**WATCH THE ROAD** (at a signpost, **THE SIGNPOST**: E at it; `lieInWait`, 3 days at a time). The days run until somebody is about to come into sight of that gate (30 tiles of the road), and then they really come: out by the gate, or up the road toward it ("Somebody is coming along the road: ..."). What you do then is yours. Nobody comes: the days are gone. A band is not watched for: it lies at its ambush place, and is found there. No watch runs past a host's day.

**A camp's chest.** A camp you break in the wilds drops what its band took and has not yet spent: goods, and the tolls and strongboxes in gems.

**Word of the roads.** A market's board, and a plain notice board, have a tab **WORD OF THE ROADS**: what this place has heard of prices elsewhere, the freshest first, with how old the word is.

**Two test-room scenes on a real road of the test world's land (a third, THE SIEGE, is the next section's):** **THE ROAD: AN AMBUSH** (you wait at a road's ambush place, and a loaded caravan with five guards comes up the road: rob it or let it pass) and **THE ROAD: A TOLL** (a band lies in the trees fifteen tiles ahead: walk on, and it steps out). The test world's days stand still, so a scene has a clock of its own that moves its road's people (`World.testDay`). Nothing in the test room sets a price on your head.

**The outlaw's yardstick** (a test): the best a season of robbing could bring in the richest spot of a world is 5,500 to 7,000 gems' worth in the three printed worlds, against 7,400 to 13,000 for the same time in the first land of the Tower.

**For tests and the browser check:** the switch `w.cheats.roads` makes every road clear (nobody is set down, nobody stops the party). The browser check sets it everywhere but in its part `road` and the road half of its part `siege`. `src/sim/testroom.ts` stages a party under way on a road (`stageComing`), a band (`stageBand`) and a host on the last road to your home (`stageHostOnRoad`).

### A host at your gates: the march, the battle, and the rest that never sleeps past it (Phase 3 of the overworld, piece 3; on the alpha, 2026-12-26)

Every number is `BATTLE` in `src/data/battle.ts`. The rules are two files, one above the other: `src/sim/battle.ts` (a host on the road, and the weights that settle it; it knows the world's graph and nothing of a screen) and `src/sim/siege.ts` (the battle you fight, in the place you stand in).

**Who marches.** Until now an army was a sum worked out the moment a season picked its target. Three kinds of army now **march as a host, when they are bound for YOUR HOME or for A SETTLEMENT YOU FOUNDED** (every other army of the world is still a sum):

- **a refused claim:** the claimant's host (by you at the ledger, or by your steward when you say nothing for a season);
- **a war's army** whose target is one of those two places;
- **a camp's raid of the year** on one of them (the one told after the harvest; the other seasons' pilfering is still a sum): a quarter of the camp.

A host is a party on the roads like any other (`sendParty`, a row of `PARTY_KINDS`; it moves by `stepRoads`): it **musters 5 days** (a camp's raiders 2), then walks the shortest way at the roads' own days. It shows on the inspector's map as a red banner. One host of one sender marches on a place at a time, and none is sent on a place that has a host at its gate already. **A host can be met on the real road since the continuous world's piece 3** (the owner, N146: "let the player intercept and break a marching siege host right on the road before it reaches the gate"; `marchOf` in `src/sim/siege.ts`, `stepMeet` in `src/sim/roads.ts`). Near you it is a marching column of the same soldiers the gate would see (`hostOf`'s sums), 12 on the road at once, the next coming up behind as they fall, its captain last. **It marches at peace until one of you strikes it.** Struck, it fights. **It breaks on the road as at a gate:** its captain down, or half of those it was sent with (`BATTLE.breakAt`). A broken host is thrown back (`routHost`: settled by `settleSiege` as a place that held; the chronicle says so), its last soldiers run back the way they came, and it never reaches the gate. **What it loses short of breaking it has lost for good** (`hostLost`: `host.left`, the share still marching): fewer march on, and fewer stand at the gate. It is never late for it, and the weights that settle an unwatched arrival are unchanged. The strip at the top says "THE HOST OF X, ON THE ROAD: 14 of 16 still march. They break when 6 more are down, or their captain."

**It is seen coming, in red, wherever the waiting claim was:** a line under the name of any place you arrive at ("THE HOST OF X MARCHES ON Y: AT ITS GATE IN 4 DAYS"; "A HOST MUSTERS IN X AGAINST Y" before it sets out), the line at the top of the world map and two red rings round the place, the place's own lines on the map, its headline, a red line on every tab of its Town Hall and a red box on the STEWARD tab. And as a notice wherever you are (in the Tower too) on **the day it sets out** and **the day before it arrives**.

**A REST NEVER SLEEPS PAST A HOST (the owner's guard, archive N142).** Every way the clock moves goes through one function, `passTime` in `src/sim/calendar.ts`: the clock running by itself, a bed, a rest at your hall, a wait beside a road, a walk, a ride, the day a death costs, the inspector's step. If a host reaches the gate of the place you stand in (or arrive in) within the days asked for, **the clock stops on that day**: the rest of the days are not lived, you are told in red ("A HOST IS AT THE GATES OF X."), and the battle begins. A walk or a ride that ends in that place ends on the host's day (you arrive with it). The day a death costs is cut the same way if your bed is in that place. In your own house the host waits at the gate one day for you to come out; after that the weights settle it.

**When it reaches the gate (`reachGate`).** If the reason it marched is gone (the war ended in a truce, the place changed hands, the claim lapsed), it turns for home and nothing comes of it. Otherwise:

- **Nobody of yours is in sight of the place:** it is settled at once by `settleSiege`, with **the same weights and the same lines in the chronicle as before Phase 3** (`strike` for a war's army, `settleClaim` for a claim, `campRob` for a raid: the old code, moved into functions, its dice in the same order).
- **You are in sight of it:** it waits at the gate (`Settlement.siege`, saved with the world, with the marching party it is), and the battle begins.

**IN SIGHT OF A PLACE (Phase 4, piece 0; the owner, archive N148: a host "vanished at the gate" before the eyes of somebody standing just outside).** Until Phase 4 every one of these rules asked "do you stand IN the place", and on the one land a player a few steps outside the gate did not: the host was settled by dice and its soldiers were taken off the road in front of them. Now they ask one question, `sightOf(w)` in `src/sim/sight.ts`: **a place is in sight when its ground touches the three by three chunks of land round any living player** (about 48 tiles each way; `CONTINENT.sight`), and it stays in sight for 8 seconds after (`sightGrace`), so a step back and forth at the edge changes nothing. The place you stand in is always first; indoors in your house, only your home.

- **The clock stops** on the day a host reaches the gate of any place in sight, not only the one you stand in.
- **The soldiers who marched up the road ARE the host at the gate:** when the battle begins, the living bodies of the marching party become its first soldiers where they stand, and the rest come in by the gate in waves as before. They hold (at peace, as on the road) until the first wave comes or one of them is struck.
- **The battle is on the place's own ground whether you stand inside or outside it,** and you can walk in and out of the gate during it. **YOU ARE GONE** is the place passing out of sight (walked far off, a waystone, a carriage, a death, the Tower), never a step over the gate's line: then it is settled by the dice of war, once.
- **A save made while a host waits in sight** wakes with the host at the gate and the battle beginning again.
- Left as it is: a place taken or plundered while you watch from outside is drawn again when you next come near or at the day's turn, not at that instant.

**The battle (`src/sim/siege.ts`; `World.battle`, never saved, never on a `Floor`).**

- **Their side.** 8 soldiers, and 6 more for each whole time the sender's people outnumber the place's, 44 at most (a camp's raid: a third of the raiders, 3 to 12). A soldier's level is the place's level (as the wilds count it: 1 at your home, 1 more a road), 1 more for each tier of the sender above a village. They are the patrols' own kinds (soldier, soldier archer, a captain as a champion with the last of them); raiders are bandits, with a chief if the camp is a stronghold. They **come in by the gate of the road they marched**, 4 at a time every 9 seconds, never more than 12 on the ground, and **walk round the walls to the square** (where you arrive in the place) unless they see you.
- **A wall is time:** each wall holds the gate 15 seconds before the first wave, and puts **2 archers** beside the gate, who shoot whoever of the host comes within 8 tiles and never leave their post.
- **The militia:** 1 for each 20 of the place's people, 3 to 12, round the square. Each goes for the nearest of the host within sight, and comes back to his post. He can fall (each blow he lands is answered 6 times in 10); nothing strikes a wall's archer.
- **One line at the top of the screen** says how it stands: how many still stand, and when they break; or, in red, the seconds left while they hold the square.

**It always ends, by one of four ways:**

| How | What it takes | What the weights are told |
|---|---|---|
| THEY BREAK | their captain falls, or half of them are down | the place held |
| THEY WITHDRAW | six minutes have gone by | the place held |
| THEY HOLD THE SQUARE | one of them stands within 4 tiles of the square for 20 seconds with no defender in it (the count runs back down twice as fast while one of yours is there) | they won |
| YOU ARE GONE | you fell, or walked out of the place | the share of the host still standing, and the dice |

**Leaving by a road, a carriage or a waystone settles the battle first** (the clock asks `LEAVING.battle` before the party goes: `src/sim/calendar.ts`; the end-of-phase audit found a road's gate settling the host whole). How it went is handed to **the same function that settles a host nobody watched** (`settleSiege`, with what was fought): a place that held is told in the chronicle as held **by its defenders** ("The defenders of X break the host of Y at its gate."), a refused claim rests 6 years, a camp thrown back loses the raiders it sent; a lost square is a raid, a blow to the Town Hall or the place taken, as the war's weights say of a host that won; a battle you left is the old sum with the host cut to what still stood. If the place was plundered or taken, it is drawn again around you from what is left of it.

**If you fall,** the death rule holds as everywhere (a day, your last bed, what your difficulty takes). Nobody sleeps while a host is in the streets. **A save made in the middle of a battle** wakes you in the place with the host still at the gate: the battle begins again from its first wave.

**To see one without waiting a year.** The inspector has **SEND A HOST** (the nearest kingdom that does not hold the place sends one now, with no muster, on the place of yours you stand in, else on your settlement, else on your home; it comes whether or not there is a war on) and **SEND A CLAIM** (the nearest kingdom lays claim to your free settlement). The test room has **THE SIEGE**: a host of 20 at level 4 at the gate of a town, fought with the town's own militia and wall; falling in it starts it over.

**The functions everything must go through.** A host is sent only by `launchHost` (the season's rules are handed it as `HANDS.host` in `src/sim/seasons.ts`); a host at a gate is settled only by `settleSiege`, watched or not; every jump of the clock is `passTime`, which is told where the party will stand when the days are over (`to`: a place, -1 for the middle of a walk, nothing for "where it stands"); who stands where is told to the layer below by `standIn` and never saved; an enemy on the march has `march` (its pace) and walks to its `homeX, homeY` round the walls (`dirToSpot` in `src/sim/path.ts`); a defender is an `Ally` with a `post`, which Bone Call's rules skip.

**Not in Phase 3:** orders to the militia, squads you lead, the host striking the militia by its own blows (a militiaman's hurt is a chance on his own blow), meeting a host on the road, anything burning during the battle (what falls is what the weights say afterwards).

### The Tower's law: three cultivators at a time (Phase 3 of the overworld, piece 4; on the alpha, 2026-12-26)

The owner, archive N141: "The Tower admits three cultivators at a time."

- **One number:** `TOWER.partyMost` (3) in `src/data/balance.ts`. **One check:** `towerBars(w)` in `src/sim/towerlaw.ts`, asked in two places: where the gate is entered (the action `enterTower`) and where a pad leads up a floor.
- **Who counts:** players. From Phase 4, the companions who walk with them (the one function `cultivators(w)` is where they are added). Era 2's co-op is three too. **A summoned skeleton is not a cultivator and does not count.** Militia, soldiers and anyone else who fights beside you in the overworld never come in: a floor is loaded with no allies on it.
- **A party of more than three is refused whole.** The gate does not choose who waits: it says "The Tower admits three cultivators at a time. You are four: one must wait outside." as a notice, and its screen says the same in red with ENTER THE TOWER greyed out. To everybody else the screen says the law in grey under the button.
- **At a pad that leads up** the same words are said and nobody goes up (a party that has grown past three on a floor). The pad's way down and out is never barred.
- Nothing is saved for it. Today a game has one player, so nobody is barred yet: the rule is there for Phase 4's companions and Era 2's co-op. `tests/towerlaw.test.ts`.

### An outlaw's camp (Phase 3 of the overworld, piece 5; on the alpha, 2026-12-26)

The owner, archive N141: keep it, "small and gives a fun outlaw payoff right away". The numbers are `OUTLAW` in `src/data/outlaw.ts`; the rules are `src/sim/outlaw.ts`.

- **A beaten camp waits for its answer.** When the last bandit of a camp falls and you have no camp of your own in this world, the camp is BEATEN, not broken: big words say so, and its fire (the camp itself, press E) asks. **BREAK IT** is what always happened: its loot and chest lie at the fire, its band is gone, the chronicle says who did it. **KEEP IT** makes you its chief. Walk away without answering and nothing is decided: the camp stands, and its bandits come back over the days as beaten bandits do.
- **A party that already has a camp** (and the test room) is not asked: the camp is broken at once, as before.
- **One camp in a world,** kept with the world like a deed (`Camp.own`): it is your house's after you.
- **Keeping it:** half of its band yields and stays (`OUTLAW.yield`; 10 at the least); a stronghold keeps its name; **half of what lies in its chest is yours at once**, at the fire. Nobody in the place is an enemy any more (the beasts of the wilds still are). Some of the band sit at the fire: one for each 8 of its size, 2 to 8.
- **The band** grows as camps do and lies in wait on the road beside it that carries the most, as any band does. Of each load it stops it takes half; **half of that is put by for you at the fire** (`Camp.mine`), the rest goes into the band's own chest. Only goods and gems really taken from a cart: their buyer never gets them, and prices show it.
- **What you leave lying is drunk away:** a quarter a season, as the band's own chest is. So a fire never holds more than about a year's share.
- **What it costs, 1: a price on your head.** Each load the band takes puts half of its worth (at the usual prices) on your head with whoever's law the cart kept (`setPrice`): the kingdom, or the free town. It is paid, and forgotten, as any price ("The road you walk", above).
- **Your own are let by:** the band never stops a cart of your home or of a settlement you founded, never robs those places, and never bars your own way on its road. You cannot step out on your own band.
- **A bed at the fire,** free. It is the bed you wake in after a death until you sleep elsewhere; if the camp is gone, your home's.
- **What it costs, 2: soldiers.** Settlements storm camps as they always have, by the same weights and the same dice. But soldiers sent against YOUR camp march (a host: 5 days' muster, then the road), and are told in red wherever a host is told: under the name of every place you walk into, on the world map (two red rings round the camp), on the camp's card, and at its fire.
- **If you are not at the fire on their day,** the camp is cleared, as the rule had already weighed. **If you are,** no rest sleeps past them and you fight piece 3's battle there: the fire is the square, the band that sits at it stands where a place's militia would, and there is no wall. Half of the soldiers down (or their captain, or six minutes) and the camp has held: the chronicle says "The outlaws of X throw back the soldiers of Y at their fire." Lose the fire for twenty seconds, fall, or walk out, and the camp is cleared.
- **SEND THE BAND AWAY** at the fire (asked twice): the camp is no more, the road it watched is open, and the chronicle says you cleared it. What waited for you there is lost with it.
- **Testing:** the inspector's SEND A HOST, pressed while you stand in your camp, sends the nearest kingdom's soldiers on it.
- **How much it pays (measured):** a big camp of your own that is never fetched from held at most about 300 gems' worth at its fire over twenty years in one world; one climb of the Tower's first land is about 13,000. It is small on purpose (the plan's hole 5: no outlaw earns more than the Tower); whether it is too small is a question for the playtest.
- **Functions everything must go through:** a camp is kept by `keepCamp`, given up by `giveUpCamp`, its share taken by `takeMine`; the band's takings reach the price through `BAND_TOOK` (`src/sim/parties.ts`); soldiers are sent by `launchHost(o, from, <the camp's place>, { c: 'camp' })` and settled by `settleSiege(o, <the camp's place>)`; a camp cleared by soldiers goes through `stormCamp` (`src/sim/settlements.ts`). `tests/outlaw.test.ts`.

### The land between the places (the continuous world, pieces 0 and 1; on the alpha, 2026-12-27; walked since piece 2: the next section)

The owner's change of direction (archive N145, the go at N146): the separate maps of the overworld become **one continuous land**, made in chunks round the party. The plan is `docs/OVERWORLD_CONTINUOUS.md`. **What is built so far is the land as rules, seen in the World Sim Inspector (THE LAND). Piece 2 turned the switch: the game is walked on this land ("Walking the land", below).** Every number is `CONTINENT` in `src/data/continent.ts`.

**Two scales (the owner's rule A3).** The world's rules still live on the graph of places and know nothing of the land: no file of the graph, the clock, the settlements or the economy imports it. The land is worked out from the world's seed with dice of its own (`hash`, `noise` in `src/sim/continent.ts`), **never saved, never the size of the continent** (a test counts every array made), and laying it out changes nothing in the world (a test compares the world before and after).

**The plan of the land** (`planOf` in `src/sim/continent.ts`; made the first time it is asked for, a tenth of a millisecond).

- **Where a place lies:** its spot on the world's map times 0.75 tiles (the owner, N146), so neighbours are about 150 tiles apart from middle to middle. The whole land is about 1,400 by 1,050 tiles, with sea round it and a ragged shore.
- **Room is kept round every place for a city** (a "ring": 96 by 72 tiles; the Tower's is its court's). Two rings never lie nearer than 12 tiles: places too near on the map are nudged apart. So a place that grows still fits and no road has to move (a test grows a hamlet into a city: the land beyond its ring is the same to the last tile). **Inside a ring the land follows what stands there today** (how big the place is); outside it the land is the seed's alone.
- **Gates.** A road leaves a place by the side that faces where it leads. Several on one side are spread about its middle, **the same number of tiles from the middle whatever the place's size** (`gatesOf` in `src/sim/nodes.ts` now asks the plan). In today's game this moved the gates of a side that has two or three roads; a side with one road has its gate in the middle, as before.
- **Roads** are found the first time the party comes near (`roadLine`, `roadsIn`; one to four milliseconds each): straight out of the ring, then the cheapest way over a coarse grid, round every other ring, dearer where the land's grain is against it, so that it curves; its corners are rounded. A road is two tiles wide with a tile kept clear to each side. Twenty worlds: 1,389 roads, 15 to 208 tiles from ring to ring (half of them under 77), every one found.
- **Rivers.** A river runs through every river crossing, west to east: one arm down to the nearer shore, the other up to the lake it springs from. It winds as a road does, more. **Where a road meets it the road stays a road: a bridge,** four tiles wide. A river can be crossed nowhere else.
- **Which ground:** a place's own inside its ring; beyond that the nearest place's, with a ragged border.

**A chunk** (`makeChunk` in `src/sim/chunks.ts`) is 32 by 32 tiles, made from the seed, the plan and where it lies, in whole numbers only, so that every machine makes the same land (a fingerprint of a world's roads, rivers and 200 chunks is held in `tests/chunks.test.ts` and comes out the same on Windows and on Linux). It takes 0.22 milliseconds on average, 5 at worst. In order: the ground and the sea; rivers; a road's ambush place; the roads; inside a ring, the lanes from the ring's edge in to the place's gates and a river's way in; then what the ground is strewn with:

- **crags:** a wall of rock on a ridge and in a pass, a line of thick wood in a forest, a hedge in farmland, a mere in a marsh: two tiles thick, 4 to 13 long, each inside its own square of 16 tiles, a tile clear of the square's edge. So there is a way round every one, and a ridge is a maze with many ways through;
- **pools, clumps of rock and thickets** (two or three tiles a side), each inside its own square of 8;
- **patches** of the ground's second look (fields, flowers, glades, snow);
- **trees and low things,** one at a time, only where all eight tiles round one are open, and never two side by side.

Nothing is decided from "what this chunk holds so far": every rule reads a tile's own spot on the land, so two chunks side by side agree without seeing each other, and **nothing can close a way** (`tests/continent.test.ts` walks every road of three worlds from the square of one place to the square of the next, 212 roads, on foot and with a cart as wide as the road; 63 of them cross a bridge).

**A road's ambush place** (`ambushOf`; the owner's rule D, line 1: "full cover, low cover, a chokepoint and a second way round it"). For 15 tiles about a road's middle, banks close in on it from both sides, two tiles thick (rock, thick wood, a hedge; in a marsh, water), leaving the road and its verges, four tiles wide; a gap in the middle of each bank; beyond the banks, trees and low things to hide behind, and open ground round them. It is set on a stretch clear of every ring, river and other road. **A road with no such stretch has none: about 4 in 100** (two places whose rooms all but touch; a road beside a river all its way). A test reads the four things at every ambush place of three worlds (203 roads; 9 have none, and are named in its output).

**A place is still built by `buildPlace`,** as it always was, and **set into the land** where the plan says it lies (`setPlaces` in `src/sim/land.ts`): its tiles laid over the land's, its things moved to their true spots. Set into the land its edge is real: a wall where the settlement built one (and the Tower's own north side), open ground where it did not; a way two tiles wide through it at each road; a river runs out through it.

**Only the chunks round the party are ever kept** (`chunkAt`, `layLand`): the 25 of the party's own square of 5 by 5, and at most 64 in all; a chunk left behind is forgotten and made again, the same, on coming back. A chunk inside a ring is made again when what stands on its place changes.

**THE LAND, in the World Sim Inspector** (`landSketch` in `src/sim/landsketch.ts`; the button beside THE WORLD TODAY): the whole continent small, the ground sampled at one spot in every two tiles or so (the tiles themselves are never made), with every road and river as it runs, every place where it lies in its realm's colour, the Tower in pink, and dots for the parties on the roads today.

**Measured before the game was cut open** (piece 0; a probe walked a view along six roads in a headless browser: it is deleted since piece 2, whose real walk is measured by the browser check's part `walk`): painting a chunk's picture 5.6 ms as a rule, 17.6 at worst; the game's work in a frame while walking at four tiles a second: half the frames 0 ms, 99 in 100 under 0.1 ms, the worst 18.7 ms; at a flying sword's pace (14 tiles a second) the worst 21 ms; 16 pictures and 850 trees alive at most; memory after four walks of 186 chunks each, swept: 26.9 MB to 27.7 MB. Every line of the plan's section 7 that can be measured before the land is walked holds.

### Walking the land (the continuous world, piece 2; on the alpha, 2026-12-27)

**The world outside the Tower is one land now, and you walk it.** There are no separate maps for the places any more: your home, the fields beyond its gate, the road, the wood beside it and the next village are one ground, and nothing loads between them. The rules: `src/sim/window.ts` (the map round the party), `src/sim/wildland.ts` (the beasts and the things to gather between the places), `src/sim/here.ts` (the place you stand in). The numbers: the lower part of `CONTINENT` in `src/data/continent.ts`. **The world's own rules did not change:** the settlements, the prices, the seasons, the parties on the roads and the hosts live on the graph of places as before, and a world's history comes out the same to the last digit with the land or without it (a test).

**The map under your feet** is 5 chunks by 5 (160 tiles a side) round the chunk you stand in, and it is laid again when you walk four tiles into another chunk. **Everything stands at its true spot on the continent** (`Floor.ox`, `Floor.oy` say where the map's corner lies), so when the map is laid again nothing that stands, walks or flies is moved. Chunks are made ahead of you, one in a step of the game, in a square of 7 by 7; 64 are kept at most. Every rule reads a tile through `tileAt` or `tileIndex` (`src/sim/map.ts`): a test fails the build on any other read of the land.

**A place set into the land** is the same place `nodes.ts` always built: its buildings, its people, its board and its beds, with a real edge (a wall where the settlement built one, open ground where it did not) and a way two tiles wide at each gate. The rules that ask for "the place you stand in" ask `hereFloor(w)` (`src/sim/here.ts`): its own map, with its own things.

**Where you are** (`Location`): on a place's ground you are **in** that place, as before ('overworld', with its name on the screen); between the places you are on **the open land** ('land'), which names the ground and the nearest place ("The Ash Crossing", "the open land, near Swallow Watch"). You have left a place when you are three tiles outside its ground (ten while a battle is fought there). **Arriving is walking onto a place's ground:** its name and its line of news come up as they did, with no fade, and the game saves; walking out and back within half a minute does not say it again. **Things of a place (a stall, a board, a bed, a hall) answer E only from that place's own ground.**

**A gate is a way, not a menu.** E does nothing at a gate: you walk through it. **The signpost beside every gate** names the place its road leads to (which puts that place on your map, as before), and E at the signpost opens **THE SIGNPOST**: where the road leads, what you know of that place, how long a cart takes, who passed in the last days, and **[1] WATCH THE ROAD** (3 days at most: see "The roads, met in the open").

**Time on the road is the clock's own time.** Nothing is jumped: a day is 90 seconds, and you cross from one place to the next in about 40 seconds on foot, so a road a caravan takes a day and a half over costs you under half a day. The world's parties keep the days they always took (the owner, N146, question 1).

**Still a quick jump, for now:** the waystone to the Tower and back; a hired carriage; **the world map's [1] WALK to a place you know** (it costs the road's days, as the gate's "Set out" did); the bed you wake in after a death. Since piece 3 nothing opens the small road map of Phase 3 any more (it is gone): a band or a patrol that would stop the map's walk sets you down on the real road short of it, a watch ends as somebody really comes, and a hired carriage is not stopped (see "The roads, met in the open").

**The beasts of a wild place and the bandits of a camp** stand on their place's ground as they did (`populateWild`), and what you beat or gather there is remembered as it was (`Run.wilds`; back after 20 days, a spot after 15).

**The beasts between the places** (the owner, N146: "Thin wildlife (~1 pack per 3 wild chunks, clear near towns) + gathering spots"). About one chunk in three of wild land holds **a pack**: two or three beasts of that ground (three or four of a kind that comes in swarms), at the level of the nearest wild place. None inside the room kept round a place, none within 30 tiles of a settled place, none within 6 tiles of a road: **a road is safe from beasts** (not from who walks it). About one chunk in four holds **one thing to gather**, of that ground's own kind. **What a life remembers** (`Run.land`): for at most 60 chunks, how many of the pack are away and until which day (20 days), and when the spot grows back (15); the oldest is forgotten first. That list, and where you stand, is all of the land a save holds.

**A beast keeps to its ground.** One led 26 tiles from where it was set down, or to within two tiles of a settled place's ground, turns for home and notices nobody on the way; a blow lands as always, and it turns to fight again. Nothing can be dragged into a town.

**Each new day, what you are far from catches up with the world.** A place or a chunk on the map that you are 24 tiles or more from (beyond what the screen shows) is looked at when the day turns: what you beat and took there is written down, and if something is due back, or the world changed the place (a season built there, a band left its camp, a town fell), it is set down anew, exactly as if you had walked away and come back. The place you stand in changes under your feet only as it always did (a building you raise, a host at the gate).

**Dying out on the land** follows the difficulty as everywhere: on Normal you wake in your bed with everything; on Hard what you carried lies where you fell, at its true spot, kept by the nearest place (`Run.left`), and is on the ground again when you walk back to it.

**The save** (version 15 still) holds two new things: `at`, the spot you stand on, and `land`, a mark that what lies on the ground is written at its true spot. No chunk, tile or beast is in it: a walk across 300 chunks grows the save by under 4 KB (a test). **A save made before the land** wakes on the square of the place it stood in (the owner, N146, question 7); what a death left on a place's ground is moved to where that place lies now.

**The small map in the corner** (`src/game/landMap.ts`): the 160 tiles round you, a pixel a tile: the ground, the water, the roads, every place as a gold square with its name, and dots for the beasts, the things to gather and the waystone near enough to see; since piece 3 a small square where each party of the roads that is near walks (pale: at peace; red: steel is drawn), and pale dots for its people and carts. **The world map (M)** marks where you truly stand, between the places too.

**The pictures** (`src/game/landView.ts`): the ground is drawn as one small picture for each chunk near the screen: 16 kept at most, **one painted in a frame at most, none in a frame in which the map was laid again**; the pictures of a town's hundreds of things are made a few a frame as the town comes onto the map, long before you can see it.

**Measured on a real walk** (the browser check's part `walk`: out of the home's gate and along four roads by the keys, after three to warm up, with the wilds as they are): half the frames cost the game 0.1 ms of its own work, 99 in 100 under 0.3 ms, the worst 22 ms (the plan's lines: 8, 16 and 33); never more than one picture painted in a frame; 16 pictures and 64 chunks alive at most; what the game holds in memory the same before and after.

**The test room, the Tower and your house are as they were.** The Tower is entered and left by its gate and its waystone; a floor is a map of its own (the owner, N145: "zero changes to Tower combat, floors or `tests/bot.ts`"). The test room's scenes (THE ROAD: AN AMBUSH and the rest) still use the old boxes until piece 3.

**The functions everything must go through.** The map round the party is laid only by `layWindow` (through `loadFloor`, `enterPlace` and `stepLand`); where the party is, is set only by `setLoc`; the place you stand in is `hereFloor(w)`, a named place's map `placeFloor(w, node)`; a tile is read by `tileAt` / `tileIndex`; the wilds' memory is written only by `noteLand` (which calls `noteWild` and `noteChunk`), and it may be called any number of times.

### Your house

One room of your own. Face an empty spot and press E to choose a piece of furniture; it costs gems. Press E on a piece to take it away and get half back. Up to 60 pieces.

Six pieces do something (the table in "Farming, cooking and a house that does something", above): the bed, the stove, the larder, the planter, the weapon rack and the incense burner. Seven are decoration:

| Piece | Gems | | Piece | Gems |
|---|---|---|---|---|
| Tea table | 60 | | Paper lantern | 45 |
| Cushion | 20 | | Bookshelf | 90 |
| Rug | 40 | | Painted screen | 130 |
| Potted bamboo | 30 | | | |

The mirror by the wall changes how you look. The house belongs to that world: a new world has an empty one.

## The tower

- A floor is a very big land built from **key areas** joined by **roads**. The first two floors of each land have 8 areas, the later ones 6. Enemies live in the areas. Between them the land is quiet, with a few wanderers in ones and twos. Nothing respawns.
- Solid rock with nothing but rock around it is drawn near-black, so only the rim of a wall looks like a wall.
- Floors come in **two styles** (V3 stage 1, for the owner to compare). **Natural** floors are open land, caves, or land cut up by pools (water, lava or bog: you cannot cross, shots can), with the areas set into the land and winding roads between them. **Room** floors are solid rock with each area in its own room, plain halls between, and straight corridors. Every land has both. Room floors: the Demon Capital and Palace, the City of the Dead, the City of Silk, the Orc War Camp, the Apprentice Halls and the Forbidden Library. Everything else is natural.
- Roads are 3 tiles wide, paler than the ground, and show on the map. Every area, the place you arrive and the sealed chamber's door are joined by them.
- The six kinds of area, each with something to do (every land has its own name and its own mix of enemies for each):

| Area | What to do | What you get |
|---|---|---|
| Camp | Clear it out. A champion leads it | Its sealed chest opens |
| Ruined hall | Clear it out: they shoot from behind cover | Its two sealed chests open |
| Shrine | Defeat its keepers to break the seal | The shrine gives health and qi, and its chest opens |
| Nest | It looks empty, with a chest left out. Walk up and it comes at you in 3 waves | The chest opens after the last wave |
| Arena | A champion (one level higher again) and its seconds. Optional | The champion's gear, and **the key to the vault** |
| Vault | Shut until you bring the key to its door | Three chests that always hold gear, with twice the luck |

- Clearing an area also gives experience (about as much as a few kills). Each life counts the areas it cleared.
- The map marks every area: a hollow square where you have not been, a coloured one once found, green once cleared. The line under the floor's goal says what to do in the area you are standing in.

**Things to gather, and your pack** (V3 stage 2, first part).

- Every tower floor but a throne room has **one thing found only on that floor** (Ember Root in the Demon Wilds, Soul Wax in the City of the Dead, and so on: 17 in all). Its **gathering spots** are in the floor's key areas, two or so in each. Stand at one and press **E**: 1 or 2 go into your pack and the spot is bare.
- Every land has a **fruit** (Demon Fruit, Grave Pear, Bog Berries, Silk Fig, Star Plum). About **4 pieces of tall scenery in 10 hold that fruit, and you can see it hanging on them** in the fruit's colour (owner, 2026-12-20: "change how its looks so you know it doesn't have fruit and not every tree should have fruit"). **Kick one** and its fruit always drops; walk over it to take it. Bare scenery, and scenery already kicked, shows no fruit and drops nothing. Which pieces hold fruit is decided by the world's seed, so a floor has the same fruit trees each time, and they are full again when you come back to it. (`placeFruit` and `shakeScenery` in `src/sim/gather.ts`; the share is `GATHER.treeChance`.)
- A floor is built again whenever you come to it, so its spots and scenery are full again.
- The map shows gathering spots you have seen as small coloured dots.
- **The prompts say what things are for** (2026-12-21; the owner: "They don't seem to do anything I need right now", "There's no game systems that push you towards it"). A smaller yellow line under the [E] prompt: at a **gathering spot**, what the workbench makes of the thing and what that does ("Makes Ember Stew: heals 45% of your health"); at the **workbench**, how many things you have the makings of right now; at the **way up**, what you would be leaving on this floor ("Still on this floor: 3 areas not cleared, 4 gathering spots", and "a sealed chamber" once you have found one). A hidden market or a puzzle room nobody has found is never given away. On entering a shrine's area or an arena, the words under its name say what it gives.
- **Your pack** is the middle tab of the pause screen (Tab, then C): every kind you carry, how many, and where it comes from. It has no size limit yet. Robes and boots are not kept in it.
- **Spare weapons** (owner, 2026-12-20 and 2026-12-21) are carried in the pack too, on a tab of their own (SPARES, the third): **six fit**. They are not fought with. With a weapon in each hand, **a tap of E** on a weapon on the ground puts it there, and **holding E** (0.45 s; a bar fills under the prompt) swaps it into your hand instead, leaving the weapon you held on the ground. With a free hand E takes a weapon as it always did. When six are carried a tap is refused, and the prompt says to hold. On the SPARES tab, point at a spare to see its card beside the weapon in your hands; **TO HANDS** puts it in your hands (the weapon you held goes to your second slot if that is free, into the pack in the spare's place if not), **DROP** leaves it at your feet. On the YOUR GEAR tab, over each of the two weapons you hold (owner, 2026-12-21: "No way to drop weapons, or move them to or from inventory"): **TO PACK** puts it among the spares (greyed, PACK FULL, at six) and **DROP** leaves it at your feet; emptying your hands brings the second slot's weapon to them. Spares are saved, and are what you feed a slot machine.
- **Dying:** on Normal you keep your pack and your spare weapons. On Hard your spare weapons lie where you fell, each by itself, and the rest of the pack is left there in one sack beside your gear; it never fades, the save remembers it, and walking over it gives everything back. On Hardcore the journey is over.
- **Eating: the belt.** Three places at the bottom right of the screen, on keys **1, 2 and 3**. Each holds a kind of thing to eat and shows how many you have. Something you can eat goes onto an empty place by itself. To move it, open your pack (Tab, then C) and click it: each click moves it one place along, and off the end takes it off. There are 1.2 seconds between bites, and food is not eaten at full health.
- **Fruit** can be eaten as it is: 10% of your health.
- **The workbench** stands in the town, north-west, by the healer. Press E, then click a recipe you have the makings of (those are listed first). Each land has:
  - a **food** (2 of its fruit + 1 of its first floor's find): heals 45%.
  - a **qi fruit** from its second floor (1 fruit + 2 of the find): fills your ranged weapons, gives as much qi again in reserve, and +25% damage for 45 seconds.
  - a **qi fruit** from its third floor: heals 15% and +20% speed for 45 seconds.
  - in the Demon Lands and the Black Spire, a **qi fruit** from the fourth floor: heals 15% and 30% less damage taken for 45 seconds.
- Buffs that are on you are listed above the belt with their seconds left. The same buff does not stack: eating another only tops its time back up.

**Monster blood and the true monster** (the owner's idea, 2026-12-18; V3 stage 2).

- **Every guardian leaves its floor's blood potion**, the ruler too: Blood of the Demon I to V, Blood of the Dead I to IV, and so on. It lies where the guardian fell and does not fade. Walk over it and it goes to your pack and onto your belt; press its key (1, 2 or 3) to drink.
- **Drinking is for good** (for this life) and works **everywhere**: a little more damage against everything, and a lot more against that land's own kind (everything that lives in that land). A whole land's blood is worth +8% against everything and +40% against its kind.
- **A land's first potion gives far less than its last.** The shares grow with the square of the floor: of a 5-floor land the potions give 2%, 7%, 16%, 29% and 45% of the whole.
- Each potion can be drunk once. A guardian you have already drunk from leaves no more.
- **Drink a land's whole set, in any order, and you become its TRUE MONSTER.**
- **One kind of blood at a time** (owner, 2026-12-19: "if you take a potion for a new race you have to give up the entirety of the old one and there's a confirmation message the first time before you switch"). Drinking the blood of another land ends everything you had of the old one: its potions' bonuses, its true monster and form, and its elder blood. The first press of the belt key only **asks** (a red message naming what you would give up); press the same key again within 6 seconds to drink. After that, more potions of the new kind do not ask. The old kind can be drunk again from its first potion, if you find them again.
- A true monster's stats are always on, its bonus against its own kind falls to +10%, and **V** transforms you for 10 seconds (then 60 seconds of rest):

| Land | You become | Always | Drawback | V: the form |
|---|---|---|---|---|
| Demon Lands | True Demon | +15% damage | healing works 25% less on you | hits set enemies on fire (the whole hit again over 3 seconds). The fire itself gets none of your bonuses, but an enemy that dies of it is your kill: it counts, and gives Battle Momentum and Fortune's gems |
| Lands of the Dead | True Undead | +15% health | 10% slower | every hit heals 4% of your health; you cannot drop below 1 health |
| Sunken Mire | True Orc | +15% melee and kick damage | ranged weapons waste 15% of their qi | you grow by half; blows and kicks hit 2.5 times as hard and throw enemies twice as far |
| Silk Deeps | True Spider | +10% speed | 10% less health | 70% faster, leaving wide webs that slow enemies to under a third of their speed |
| Black Spire | True Arcane | +20% qi (one shot in six is free) | you take 10% more damage | shots cost no qi and pass through 4 more enemies |

The forms were made stronger and louder on 2026-12-19 (owner, after playing the orc: "didn't really notice what it did"; "not everything needs to be a big transformation but it should be obvious"). Pressing V flashes the screen in the form's colour and says in the middle of the screen what the form does; while it lasts a ring of that colour pulses at your feet and its name and seconds left are over your head.

- **To make up for it, enemies are stronger** (owner: "C"): everything in the tower has 10% more health and hits 10% harder than before. And a floor you **walk back down to** is *awakened*: 60% more health and 30% harder hits on everything, and its guardian's weapon is twice as lucky and may be one tier better than that floor normally allows.
- The game can still be finished without drinking anything: the automated player does it.
- Your pack tab shows the blood you have drunk and, once you are one, your true monster.
- **Tier 2: elder blood** (owner, 2026-12-19: made by crafting).
  - Once you are a land's true monster, **its guardians leave their blood again** when you beat them (one at a time: not while you carry that potion or the elder blood made from it). A potion you have already drunk does not go on your belt: it is kept for the workbench.
  - At the **workbench in town**, a true monster sees one more recipe for each floor of its land: **that floor's guardian potion + 3 of the thing found only on that floor** makes that floor's **Elder Blood**. (A ruler's throne room has nothing to gather: its recipe takes 3 of the land's fruit.) Nobody else can make it or drink it.
  - To get the potions again you walk back down from the ruler's floor: those floors are awakened (much stronger), and their things to gather are back. Their guardians are back 30 days after you left each floor (floors that refill, under "Death").
  - Each elder blood drunk is for good and gives its share (the first far less than the last, as with tier 1). The whole set: your true monster's always-on bonus is **doubled** (its drawback is not), the bonus against its own kind goes from +10% to **+40%**, the transformation lasts **20 seconds instead of 10** and is ready again after **40 seconds instead of 60**. A banner names you ELDER.
  - The numbers are `BLOOD2` in `src/data/blood.ts`.
- **Not built yet:** changing resistances and weaknesses; potions earned through stories. (The extra-hard fights of a first climb hidden behind puzzles are built: see "Puzzle rooms".)

**The way back: down a floor, or out to the overworld** (the way down: owner, 2026-12-18; the way out: owner, 2026-12-22, archive N100: "at the entry to any floor you can go to the floor below or the overworld"; on the alpha).

- On every floor, the pad you arrive on is also **the way back**. Walk a few steps away from it, come back, and press **E**: a small screen offers **[1] down a floor** (not on a land's first floor) and **[2] out to the overworld**. (The pad does nothing until you have stepped away, so the E that brought you up cannot bounce you back.)
- **Out to the overworld:** you arrive in the overworld as after a land, with everything you carry. **No time passes** (owner: "For now, no time passes until you beat the last floor"): a year passes only when a land's ruler falls, as before. The tower gate then reads "return to the TOWER" and its button "RETURN TO FLOOR 3", and it takes you to **the highest floor you reached in that land, at its start**. That floor is built again as any floor you arrive on: its enemies, its guardian and its things to gather are back, at their usual strength (not awakened).
- **What you took stays taken:** the chests you opened on that highest floor, and a vault or a puzzle room you emptied there, are still open and empty when you come back, whether you went out or down (`Run.reach.taken`, saved). Without this a walk to the pad and back would fill the chests again for nothing. (Fable's call.)
- Finishing a land (leaving by its ruler's portal) forgets the climb: the next land starts at its first floor. In a world you have ascended from, the gate's list says "back to floor N" beside a land you left part way.
- You arrive at the start of the floor below. Its **guardian, its enemies and its things to gather are back**; its **chests are already empty**, and its **vault stands open and counts as cleared** (so its champion carries no key, and walking in pays nothing; fixed 2026-12-21). Its other areas can be cleared again, and pay their XP again, since their enemies are back. The hidden market, if that floor has one, is there again with the same wares.
- To climb again you must beat that floor's guardian again. Floors you had not reached yet are untouched.

**Rich ground** (owner, 2026-12-20: "spots in floors that are resource nodes guarded by harder enemies"; answer A).

- About **one tower floor in two** has some (never a throne room): the Ember Field, the Barrow Garden, the Fat Bog, the Glowing Hollow or the Walled Garden, by land. The world's seed decides which floors.
- **Six gathering spots** of that floor's own find, close together, among a few trees. The floor's usual gathering spots in its other areas are still there.
- **Guarded** by four of the land's enemies round a champion, all **2 levels above the floor**. Clear them and it counts as a cleared area, like a camp. You can also slip in and gather while they live.
- It is tucked away off the roads, as far from the other areas as it will go (on a floor of rooms, cut into the rock with a narrow way in), but it is **on your map from the start** as a hollow square, so you can go looking for it.
- Walk back down to the floor and its spots, and its guards, are back. Numbers: `GROVE` in `src/data/areas.ts`; rules: `src/sim/grove.ts`.

**The hidden market** (owner, 2026-12-18: "a secrete shop or blacksmith to some floors").

- About **one tower floor in three** hides one (never a throne room). Which floors is decided by the world's seed, so it is the same every time you come back to that floor of that world.
- It is a small walled nook with one opening, on its south side. No road leads to it and it is set as far from the floor's other areas as it will go. On a floor of rooms it is cut into the solid rock, with a narrow passage dug through to it.
- **It is not on the map until you walk into it.** A floor that has one says so in the line under the floor's goal ("Forge smoke on the air: someone is hiding on this floor"), but not where. Once found, it is a pale green square on the map.
- Two people keep it, named after the land (the Demon Blacksmith and the Horned Pedlar, the Bone Smith and the Skeleton Trader, and so on). Nobody there fights, it is never "cleared", and it does not count among the floor's areas. Enemies can still follow you in.
- **The smith** repairs everything you carry, like the one in town, for **half again the town's price**. Unlike a furnace, it changes nothing about what it mends.
- **The merchant** has **3 things** of their own (not the town shop's stock): rolled with 3 times the floor's luck, never the lowest tier, never more than one tier below the best that floor can drop, and allowed to be **one tier higher** than it. Price: the thing's worth x 2.2 (the town: x 1.6). They also sell spare qi at the town's price. What you buy goes straight into your hands or onto you; what it replaces is left at your feet.
- The same floor of the same world always has the same wares. Like the rest of a floor, the market is not saved: leave the floor and come back, and it is stocked again.

**Puzzle rooms** (owner, 2026-12-19: the extra-hard fights of a first climb are "hidden behind puzzles", with "some classic puzzles out of older games").

- About **one tower floor in three** hides one (never a throne room; a floor can have a market, a chamber, both or neither). The world's seed decides which floors and which puzzle, so it is the same every time.
- It is a walled room with a barred door on its south side and a small court in front of it, tucked away off the roads like the market. **It is not on the map until you walk into its court** (or until its seal breaks). A floor that has one says so under the floor's goal ("A cold draught: something on this floor is sealed away"). On the map it is a violet square.
- **You never need it to climb.** It does not count among the floor's areas.
- **One of four puzzles opens it.** Walking into the court tells you which:
  - **Braziers.** 4 unlit braziers stand around the floor, off the roads and well apart. Press E at each. The line under the floor's goal counts them, and a brazier you have seen is a dot on the map (pale = unlit, orange = lit). You can light them before you ever find the room.
  - **Chimes.** 4 coloured chimes in the court play a tune of 4 notes when you walk up. Press E on them in the same order. A wrong note starts you again and the tune plays once more. Walk away and come back to hear it again.
  - **Runes.** 9 rune tiles in a square. Stepping onto one flips it and the ones beside it (not diagonally). Light all nine. They start 3 steps from solved, and there is always a way.
  - **Stone.** A stone on a patch of polished floor, and a glowing mark. Kick the stone (or press E beside it) and it slides away from you until the polished floor ends or a pillar stops it. Bring it to rest on the mark. It cannot get stuck.
- **When the seal breaks** the door opens, the room goes on your map, and its **warden** wakes: the land's biggest kind of enemy, alone, a champion, **2 levels above the floor, with 2.5 times a champion's health, hitting 35% harder**. It is meant to need a strong build or blood potions.
- **When the warden falls** the chest behind it opens. It always holds a weapon, robe or boots, rolled with **3 times a chest's luck** and allowed to be **one tier higher than the floor can drop**, and 3 times the gems.
- On a floor you walk back down to, the chamber stands open and empty (its chest was emptied the first time, like every chest).
- Every number is `TRIAL` in `src/data/trials.ts`; the rooms are letter pictures in the same file.
- Somewhere on it is the **sealed chamber**. Step in and it seals behind you; the floor's guardian and its guards wake up. Clear the chamber and the portal inside it opens: that is the way up.
- You do not have to clear anything outside the chamber.
- **Champions** are normal enemies, bigger, tougher and marked in gold. Each always drops gear. They lead camps and arenas: 2 or 3 a floor. There are also 2 loose chests off the roads. Chests and champions show on the map.
- The last floor of a land is a small throne room with only the ruler.
- If you run out of spare qi in a guardian fight, a qi orb appears every 8 s.

Five lands, 22 floors. Every world climbs them in its own order.

| Land | Floors | Looks like | Ruler |
|---|---|---|---|
| The Demon Lands | 5 | super red | THE DEMON KING |
| The Lands of the Dead | 4 | dark with glowing green | THE LICH KING |
| The Sunken Mire (orcs and goblins) | 4 | swamp, yellow-green | THE ORC WARLORD |
| The Silk Deeps (spiders and half spider people) | 4 | dark caves, purple | THE BROODMOTHER |
| The Black Spire (the dark wizard) | 5 | cold blue stone | THE ARCHMAGE |

**Enemy level = how many floors you have climbed in this world**, 1 on the first floor up to 22 on the last, whichever land it is. Each level above 1 adds 26% health, 8.5% damage and 20% gems. **The first floors are harder than that line says** (owner, 2026-12-22, archive N100: "first floors were too easy"; on the alpha): an enemy of level 1 has 40% more health and hits 30% harder, and that extra shrinks evenly to nothing at level 6 (level 2: +32% and +24%; level 3: +24% and +18%; level 4: +16% and +12%; level 5: +8% and +6%). So the first land is harder, the climb still gets harder with every floor, and the later lands are as they were. (`EARLY` in `src/data/balance.ts`; Fable's first guess.) Guardians and rulers have double health on top of that, and hit 25% harder.

### Enemies

Ten kinds of behaviour. Every land has its own creature for each:

| Behaviour | Demons | Undead | Mire | Silk Deeps | Spire | What it does |
|---|---|---|---|---|---|---|
| Lobber | Imp | Bone Archer | Goblin Slinger | Spitting Spider | Apprentice | throws single shots (three at once from level 3) |
| Lunger | Hellhound | Ghoul | Warg | Cave Spider | Living Armour | winds up, then leaps at you; dazed if it misses |
| Fanner | Flame Cultist | Wraith | Goblin Shaman | Silk Weaver | Hexer | fires fans and sweeping streams |
| Bomber | Brimstone Witch | Plague Bearer | Goblin Sapper | Venom Tender | Alchemist | lobs bombs that leave a pool (from level 2) |
| Ringer | Infernal Brute | Death Knight | Orc Crusher | Silk Guard | Rune Golem | big and slow, fires rings of shots (from level 3) |
| Swarmer | Fiendling | Skeleton Soldier | Goblin Runt | Spiderling | Homunculus | runs at you; only appears as a guardian's guard |

Guardians use four behaviours. Each gained an attack in V3 stage 1:

| Guardian | What it does | New in V3 |
|---|---|---|
| **Warlord** | leads a warband and rallies it | a line of blasts that walks out from it toward you (three lines below half health): step aside, not back. **At half health its guards come back, once** |
| **Duelist** | darts about and slashes; parry it | crossing lines of blade strikes through where you stood, then straight into a slash |
| **Sorcerer** | spells, then beams; pillars block them | a ring of slowing cloud closes round you with one gap, and the middle goes off: leave through the gap |
| **Tyrant** | an unparryable charge; make it hit a wall | a great leap: a circle shows where it lands, and a ring of shots flies out from there |

### Each land fights differently

Every enemy and guardian in a land carries that land's twist. The floor tells you what it is when you arrive.

| Land | Twist |
|---|---|
| Demons | Their fire keeps burning where it lands: nearly half their shots leave a small burning patch for 2.6 s |
| Undead | About a third of the fallen get up again after 2.4 s, once, at half health. The second time they give nothing |
| Mire | They come in mobs: half as many again in every area, each with 72% of the health |
| Silk Deeps | Every shot slows you for 1.2 s, and the leapers leap from 30% further and faster |
| Spire | Their spells follow you (a little slower), and a caster you get close to steps through the air to somewhere else, every 5 s |

## Death

There is a 1.6 s pause, then what the difficulty box says:

- **Normal:** you wake in your bed with full health, a day later. Every weapon you carry, and your robe and boots, lose 40 durability.
- **Hard:** you wake in your bed with empty hands, a day later. Both weapons, your robe, your boots, your pack and your spares lie where you died, each piece with 30 durability gone. They wait there for as long as it takes (a life remembers 8 such places): go back to that floor or that place and they lie where you fell. The world map says where.
- **Hardcore:** the journey is over and its save is deleted. The life goes on the record as fallen.

**Your bed** (`src/sim/rest.ts`) is the last one you slept in: your own, at home, until you sleep at an inn. You wake before your house, or before that inn. If the inn's town was abandoned, overrun or shrank below a town, you wake at home. The day you lose is lived by the world. In the Heavenly Realm, and with the test rule "nothing lost on death", you wake at the start of the floor as before.

**A floor of the tower remembers** (`src/sim/refill.ts`). The enemies you beat on it do not come back at once: they return one by one over 30 days from the day you left it, and a guardian's room comes back all together after those 30 days (until then the way up is open). An enemy you wounded and left keeps its wounds and mends over the same time. A key area you cleared stays cleared for 30 days. Chests, the vault and puzzle rooms stay emptied as before. This holds for a floor you come back to after a death, after walking out, and for one you walk back down to.

In a world you have already ascended from, death is always the Normal kind, whatever the world's difficulty.

## Ascension, the true form and new lives

After the fifth ruler, the portal asks whether to ascend. Ascending writes the life down and takes you to the Heavenly Realm. Three things stand there.

**The Stele of Incarnations** lists every life and shows your true form.

- A life is worth: 100, +3 per cultivation level, +5 per champion slain, +2 per chest opened, +4 per furnace breakthrough. That is multiplied by the difficulty (Normal 1, Hard 1.5, Hardcore 2.5) and loses 4% per death (never more than half). How long it took does not matter.
- Only lives that ascended count.
- Lives are ranked best first. The best counts in full, the next 60%, the next 36%, and so on. Your first ascension never counts less than 50%.
- Add those up: that is your true form's **power**. Its level is 1 + the square root of (power / 40), rounded down: level 2 at 40 power, level 3 at 160, level 4 at 360, and so on.
- Each true form level above 1 gives your next life +8% strain tolerance (150% at most) and 40 extra gems at the start. (Until 2026-12-21 it gave +3% health and damage; owner: "A", archive N76.)

**The Altar of the True Form** takes a copy of one thing you carry (a weapon, your robe or your boots) for each life that ascended. You keep the original. The choice cannot be changed afterwards.

**The World Gate** has two ways down.

- **Return** to the world you left. Everything is as it was. From its tower gate you may climb any land again, or press F to come back up.
- **Be born into a new world:** the same five lands in a new order, at a difficulty you pick. You start as a level 1 mortal with a Grey dart, as you did the first time, but with your true form's boon. You may also bring an **echo** of one thing on the altar: the same item, two rarity tiers weaker (a weapon made of parts: each part two tiers weaker, never below Grey, and the weapon's rarity is the average of those, as for any weapon). The old world, its house and its storage are let go.

## The wiki

Built 2026-12-23 on the alpha (owner, archive N84: "It fills out as you find things, go places, and fight enemies. It will have all data on things like enemies after you kill enough of them (like weaknesses and abilities)"; N105: what it knows is kept across lives). Every number is a first guess (`WIKI` in `src/data/wiki.ts`).

- **A web-page screen since 2026-12-27** (see "Web-page screens"): its lists scroll, a long page is read whole by scrolling (it used to be written smaller and then cut short), the arrow keys walk it, and a line that leads to another page shows that page's name when pointed at.
- **Where.** The sixth tab of the pause screen, WIKI. Eight sections on the left with how much of each is known ("ENEMIES 6/53"), the pages of the section in the middle, the open page on the right. A page not found yet is "? ? ?".
- **What lists a page, and what fills it in:**

| Section | Listed when | Fills in |
|---|---|---|
| Enemies (66) | a player hits one | with kills of its kind: 1 kill tells how it fights (and its hint, for a guardian), 5 its health, speed, gems and cultivation at level 1, 15 what it is made of, what it is weak to and what it resists. A guardian or a ruler: 1, 1 and 2 kills |
| Lands (5) | you arrive on any floor of it | each floor you reach adds a line: its name, what is found there (named once it has been in your pack) and who guards it (named once you have hit them) |
| The world (30) | ten pages on how the world lives, each found by doing the thing once (a board, a plot, a Town Hall, a stake, a road's signpost, a price on your head, a host on its way, the Tower's gate, a beaten camp's fire). The other twenty: you stand in one of its kind: a kind of ground (7), a size of settlement (4), a kind of landmark (6, the Tower among them), a bandit camp, a bandit stronghold, ruins. A new life knows the ground and the size of its home from its first step | at once: a ground tells what it is rich in, what is gathered there and its beasts (each named once you have carried or hit it). A camp's and a stronghold's page tell what breaking one gives once you have broken one. The pages are about kinds, never one place of one world: the wiki outlives the world |
| Places (9) | you walk into one (a war camp, a sealed shrine, an ambush, a ruined hall, a champion's ring, a locked vault, the hidden market, a puzzle room, rich ground), or break a puzzle room's seal | clearing one of the kind tells what it gives; the page also says what each land you found it in calls it, and tells each of the four puzzles once one of its kind is solved. The hidden market tells all at once |
| Materials (33) | it has been in your pack | at once: where it is found, what material it is, what eating it does, what the workbench makes of it |
| Gear (33) | you carry a weapon of that kind (in a hand or as a spare), a part of that material (weapon, robe or boots), or that passive | at once |
| Skills (17) | a weapon you carry holds the ability, or the kind's own skill is yours; or you wear the art | at once: its strain, its rest, how to have it |
| Elements (5) | you arrive in a land made of it, or carry a weapon that has it | at once: what it overcomes, what overcomes it, its effect, what wearing it does |

- **The pages are written from the game's own tables** every time they are shown (`wikiEntries` in `src/sim/wiki.ts`), so a page cannot disagree with the game. An enemy's weaknesses are worked out by the same sum the fight uses (`resistFactor`); for an enemy of two elements, which leans to one of them by its own dice, the numbers say "about" and are the middle.
- **Links.** A line in blue with an arrow leads to another page (an enemy to its land, a land to its element and its material, a skill to its weapon).
- **Being told.** When something is learned, a blue line stands for a moment just above the prompt at the bottom of the screen, on a dark plate: the notice lane (`NOTICES` in `src/game/hud.ts`; the event `notice`). Two lines stand at a time and the rest wait their turn. Until 2026-12-24 the line rose from the player's head, into the big words in the middle of the screen. The lines read ("WIKI: Imp", "WIKI: Imp, its weaknesses", "WIKI: Hidden market", "WIKI: Iron Sword and 3 more"). The page is marked NEW in its list until it is opened, its section has a yellow square, and so has the WIKI tab while another tab is up. A page is new again each time it fills in further.
- **What you carry is looked over once a second** (`stepWiki`), not at the moment of picking up.
- **The party learns together:** a kill, a floor or a find is written into every player's wiki.
- **Kept.** What a player knows is a list of counts in `World.kept.wiki`, beside the Blacksmithing level: kept through a death (Hardcore too), a new game and a new life. Save version 12; a save from before knows nothing yet.
- **It is saved when the game saves** (on arriving at a floor, after coming back from a death, after anything done in the overworld): close the browser part way through a floor and what the wiki learned on that floor is gone with the rest of it.
- **Nothing is learned in the test room.**
- **KNOW ALL** (a test switch on the WIKI tab, `cheats.lore`): every page reads as filled in. Nothing is written into what you know, and it is off again when the game is loaded.

## Web-page screens (the Hybrid UI)

Built 2026-12-27 on the alpha (Phase 4, piece 0; the owner's rule B6, answered in archive N143: "Keep walking around 2D pixel towns/maps in Phaser, AND upgrade text-, data-, and social-heavy screens ... to crisp HTML/DOM overlays").

- **One layer** (`src/game/dom.ts`) lies exactly over the game's picture and is scaled with it, so a screen on it is placed in the same 1280 by 720 units as everything else, in a window of any size. **One stylesheet** (`src/game/dom.css`) gives every such screen one look: dark lacquer panels with a thin gold line, a book face for titles and narration, Courier for numbers; no font is downloaded.
- **A screen on it is still one function in `src/game/menus/`**, given the scene as a `MenuHost`; it says what is in it and acts only by sending actions to the rules. A screen drawn every frame (`showScreen`) is built again only when what it shows changes, keeps where its lists were scrolled and which row had the keys, and comes down the first frame nobody asks for it. A box that stands until closed is `openScreen`.
- **The screens on it so far:** YOUR SAVE, the feedback box, the wiki, the Town Hall's ledger, the inspector's THE PEOPLE. The maps, the HUD and every other menu are drawn by Phaser as before.
- **What it gives:** lists that scroll with the wheel or a scroll bar, long lines that wrap instead of being written smaller or cut short, rows and links to click, and a card that opens when something is pointed at (in the wiki: a line that leads to another page shows that page's name).
- **The keys alone work every one.** A screen that takes the whole screen (the save box, the feedback box, the ledger) stills the game's own keys, as a text box does: the arrows (or W and S, or Tab) walk its rows and buttons, Enter or Space presses, a number written on a button presses it, Esc closes. The ledger: the number keys as before, left and right turn its tabs, E closes. The wiki leaves the pause screen its keys (C, Tab, Esc) and adds the arrows: up and down through the pages, left and right through the sections.
- **Its words are checked like Phaser's** (`src/game/domcheck.ts`): cut off, outside its panel, lying over other words, or holding a blank that was never filled in ("undefined", "NaN"). The browser check takes every picture with such a screen on it twice, in a window of 1280 by 720 and of 960 by 540, and fails on any of these in either.

## The people of a world (the cast)

Built 2026-12-27 on the alpha (Phase 4, piece 1). **Rules only so far: nobody is met yet.** They are read in the World Inspector (THE PEOPLE) and in `npm run people:report`. Pieces 2 and 3 put them in rooms and give them a voice.

- **Three tiers.** *Movers of the continent* (about 25 to 45): each kingdom's ruler, heir and marshal, each school's master and first disciple, three merchant princes, two prodigies, each named stronghold's bandit chief. *Notables of their places* (about 130): a settlement has 3, a village 3, a town 5, a city 7, a capital 9, from this list in order: its head (elder, magistrate, lord, lord warden), innkeeper, captain of the watch, smith, trader, healer, keeper of the shrine, scribe, steward of the granary. *Residents and grunts* (about 200): 4 a settlement or village, 8 a town, 12 a city, 16 a capital; each is seven numbers (a seed that gives his name, a job, a wage, loyalty, strength, traits, the day he was born) and nothing else.
- **A named person has:** a clan and a name, a sex, an age, a place he lives in, a post, one or two wants (to be looked up to, to be rich, to be safe, to command, to keep faith, to leave a name behind), four sliders from -100 to 100 (honor, greed, boldness, cunning), two traits out of twelve (three of them are *sparks*: bold, vengeful, a born fighter), might out of the Tower's 100, a purse of gems, kin and ties.
- **Kin and ties: never more than 20 a person, together** (the owner, N149). Kin are spouse, parent, child, concubine, and both ends always agree. Ties are master and disciple, patron and client, rival, friend, grudge, each with a strength up to 100. When the twenty are full the weakest tie gives way; kin never do. Nothing in the rules ever compares every person with every other: a person looks at his own links and at a handful of people in his own place (the test counts it: under 0.2 weighings a person a season; the line is 20).
- **Schools** (rows of `src/data/schools.ts`): a sect on a mark of the land (master's might 70 to 90), a hall in your home (30 to 50), a dojo in each capital (30 to 50), an ascetic's cave in the wilds (70 to 90), a knight order sworn to each kingdom (50 to 70). A world has 5 to 10. A dojo closes when its town is no capital any more, an order when its kingdom falls; a new kingdom gets both three years on.
- **The dead rulers are named from the world's own history.** Each kingdom gets up to three rulers before the living one, father to child, each remembered for something the chronicle says the kingdom did in his reign ("in whose reign Jade Court took Reed Haven (year 121)"). They are gravestones.
- **A season of everyone's lives** (`lifeRoll`, called by `tickSeason` after the season's own rules; 0.3 ms):
  1. *What befell their places.* The rules read the chronicle's facts of the season. Each named person of a place that was sacked dies with chance 25%, taken 12% (its captain 25% more; its head is turned out 70% of the time, and the new masters put in one of their own), struck 4%, abandoned 30% (the rest move to the nearest settlement), overrun 45%, starved 5%, lost to the tide 50%. A bandit chief dies when his stronghold is cleared. **Nobody ever dies of a thing the chronicle does not hold.**
  2. *Their own lives.* Past 60 a person may die of age (0.6% a season for each year past 60; nobody passes 104). The unwed between 18 and 46 may wed (5% a season: someone of the same place, or half the time someone further off; the one less bound moves). A wed ruler or merchant prince who wants status may take one concubine from his place's residents (1% a season). Two of a place may become friends or rivals (4%); a tie fades by 4 a year.
  3. *Empty posts are filled, the same season.* A crown goes to the heir, else the marshal, else the capital's head, else someone acclaimed. Any other post goes to a grown child of the last holder (45%), else to someone of the place with no post, else to **a resident whose job leads to it and who is past 20** (a guard to captain, a server to innkeeper, a forge hand to smith, a porter to trader: 40%), else to someone who comes from elsewhere. A person with no post for two years fades back among the residents.
- **The six changes** (`src/sim/acts.ts`): Position (he moves), Ownership (gems change hands), Body (he dies), Minds (what he makes of you: trust, fear, affection, lies caught), Membership (a post taken or lost, a wedding, a resident named), Structure (a school opens, closes or moves). Everything people do, and every social thing you will do, goes through them; each writes one fact, with its reason, to the people's own annals (the newest 220).
- **A resident becomes a named person in three ways only** (the owner, N143): raised to a post or hired; a bond with you of 60 or more; or you ruined his life. Of a place you raze, at most **one** standout is named, and only one with a spark; he holds a grudge at full strength that does not fade.
- **When you kill a named person:** each of his kin holds a grudge of 90 against you (kin of his spouse 50; a vengeful one, or one who holds grudges, 100) and thinks worse of you by up to 70 affection and 50 trust; whoever he kept as patron or master holds a lesser one; the door he kept is shut for a season (**never at your home**: an heir opens it), and his place hears to fear you. When another person kills him, the grudge is against that person.
- **The dead** are kept whole while a grudge is held over them (up to 5 years), and are gravestones after: a name, two years, a post, how he died. A world keeps the newest 400 stones, of which up to 240 are rulers and masters, who are forgotten last.
- **Word of you.** What you do is heard by the nearest settlement and carried on by caravans, carriages and patrols like the word of prices: *fame* for a camp broken (6), a stronghold broken (20), a land of the Tower climbed (12); *threat* for a price on your head (1 for every 50 gems), a killing (8), a place ruined (30). A person believes of you what his own place has heard; the word counts whole for 60 days and is gone after 480.
- **The people read the world and never change it.** A world's settlements, kingdoms and history are the same with people in it and without (tested over 150 years; the 10,000-year soak holds too). Phase 5's schemes are what will let them act.
- **Their size:** 140 to 220 named over a thousand years (the line is 120 to 260); the people's part of a save about 130 KB (the line is 150). A world lived in is now about 210 to 270 KB (the line is 400), a whole save of six worlds about 1.2 MB (the line is 2 MB).
- **An old save:** a world saved before Phase 4 gets its people the first time it is loaded, from the world as it stands that day. The save version stays 15.
- **To read them:** pause, WORLD INSPECTOR, THE PEOPLE: everyone place by place, `[1]` to `[4]` for everyone, movers, notables, residents; click anyone for a card with every number. `npm run people:report` writes three worlds' people, a hundred years of their lives and the people a hundred years on to `docs/people/`.

## The printed list of the strongest thing on each floor

`docs/STRONGEST_BY_FLOOR.md` is written by the game's own rules (`src/sim/ceiling.ts`), not by hand. `npm run list:strongest` prints it again, and a test fails when the printed copy no longer matches the game. It is a tool for balancing, not part of the game: nothing in play reads it.

- **Section 1, the ceiling of each floor.** The best tier a floor's drops and chests can give (`rarityCap`: Orange on floors 1 to 3, a tier more every 3 floors); what its hidden market or its puzzle chest can (one tier more; never on a ruler's floor); what its material can be forged into (the purity's cap), and what a blacksmith of the overworld (level 24, and 12 more for each cleared land his place has heard of; the column takes one who has heard of every land below the floor) and a smith hidden on that floor make of it.
- **Section 2, on paper.** For the best tier that can be found on the floor: the weapon kind that deals the most in a second with every number rolled as high as it goes and every passive slot holding the passive that adds most, and how long that takes to bring the floor's guardian down; the same with no passives. Only the weapon is counted, and every shot lands.
- **Section 3, the slot machine.** It has no ceiling by floor, only a price: what a pull and a mending cost at each tier; what 1,000, 5,000 and 20,000 gems buy, found by playing the machine's rules 1,200 times for each line; and about how many gems each floor holds.

## Saving

- Saved in this browser, automatically: on arriving at any floor, after coming back from a death, and after anything done in the overworld.
- **Where it is kept (Phase 4, piece 0; the owner, archive N143: "Kill the 500 KB `localStorage` ceiling permanently").** In the browser's large store, IndexedDB (`src/game/storage.ts` is still the only file that touches the browser's storage; the rules of it, with no browser in them, are `src/game/savestore.ts`). The save is **read once, before the title appears, and then lives in memory**, so every screen reads it at once as before. Each save queues a write; writes asked for while one is under way become one, the newest. **As a tab is hidden or closed** the newest text is also left in the old small store, and the next sitting takes whichever is newer, so nothing is lost to a closed tab.
- **The one-time move.** A save found in the old place (`localStorage`) is copied into the large store, read back to prove it, and marked as moved. The old text is left where it is and never read again.
- **A browser that refuses the large store** (some private windows) keeps saving the old way, and the title says so in red; one that keeps nothing at all says that, and to use EXPORT SAVE.
- **A save as a file: YOUR SAVE** (`src/game/menus/saveMenu.ts`; `src/sim/savefile.ts`). On the title (key F, or the button top left) and on the pause screen (top left). It says what the save holds (the life, each world with its year and home, finished lives, the vault, its size). **EXPORT SAVE** writes the whole save as `daotower-<date>.daotower` (plain text). **IMPORT A FILE**, on the title only (a game being played would write over it), reads a file and **first shows what it holds, changing nothing**; then **REPLACE MY SAVE** (asked twice) or **TAKE THIS WORLD** beside any world of the file you do not already have (it goes onto your shelf of worlds behind the one you live in; your life, records and vault are untouched; a world you already have is never written over). The save an import changed is kept for **one UNDO**, across closed browsers, until the next import; undoing also loses what was played since.
- **A file is refused in words, and nothing is changed,** when it is empty, too large (24 MB), broken, not a save of this game, or from a newer build than the one reading it.
- **The save's lines** (in place of the old 500 KB; `HEALTH` in `src/data/overworld.ts`, tested on twenty worlds after a hundred years): a world lived in under 400 KB, a whole save under 2 MB, read and cleaned in under 150 ms.
- Continue puts you where you were: the overworld, the Heavenly Realm, or the start of the tower floor you were on.
- Each copy of the game (beta, main, each old version) has its own save.
- The save has a version number so updates can upgrade old saves, one step per version: V1 saves gain the three new lands, V2 saves gain the count of areas cleared, V3 stage 1 saves gain an empty pack. Nothing is lost. A weapon in a save that carries a trait this version of the game does not know (renamed or removed by an update) is kept, with that one slot empty (2026-12-21). A weapon saved before traits had tiers keeps its traits: they move onto its parts in order, each at its part's tier, and one that finds no free slot is lost.
- Your true form (the record of lives, and the altar) is kept apart from the journey, so a Hardcore death or a new game does not erase it. So are your Blacksmithing level and what your wiki knows.
- **Save version 13 (the world's clock):** a save also holds the lasting state of every world it has known, the one you are in first, whether or not a journey is in progress: 6 worlds whole and 40 more by their seed and date alone (`WORLDS` in `src/data/overworld.ts`).
- **Save version 14 (a world with a history):** a saved world holds its places, settlements, factions and chronicle (20 to 30 KB each). A save from before has its world made from its seed, with its history, the first time it loads; so is any saved world that is not whole and sound (`cleanWorlds` in `src/sim/worlds.ts`): a save is never refused for it.
- **Save version 15 (a place you stand in):** the journey remembers which place of the world it stands in. A journey saved in the old town wakes in its home's place. A journey whose world has been made again by a newer version of the map maker wakes at its new home.
- Clearing the browser's site data deletes the save (a file made with EXPORT SAVE is yours to keep).

## How the code is organized

| Folder | What is in it |
|---|---|
| `src/data/` | Every number and content table. `balance.ts` (player, difficulty, town, drops), `weapons.ts`, `armor.ts` (robes, boots, arts), `rarities.ts`, `enemies.ts`, `floors.ts` (tile sets, lands (in the code: `THEMES`) and their twists, segments, floors, shapes), `areas.ts` (the key areas: their layouts drawn as letter grids, each land's version of them, the activity numbers), `looks.ts`, `house.ts`, `trueform.ts`. |
| `src/sim/` | The rules, with no drawing or keyboard code. `sim.ts` (a step of time, and what a death costs; everything else is imported through it), `world.ts` (starting a life, building floors, travelling, ascending, rebirth), `player.ts` (one player for one step), `combat.ts` (attacks, arts, allies, shots, hazards, the guardian room), `interact.ts` (E, chests, pickups, and every town, house and heaven action), `core.ts` (movement, damage, experience, drops), `enemies.ts` (the ten behaviours), `map.ts` (builds floors), `gear.ts` (weapons, robes, boots and refining), `trueform.ts` (what a life is worth and what the true form gives), `path.ts` (enemy path-finding), `save.ts` (saves), `rng.ts` (seeded dice). |
| `src/assets/` | `manifest.ts` lists every picture and sound; `draw.ts`, `hero.ts` (the player character) and `things.ts` (chests, furniture, gear icons) paint them in code; `loader.ts` hands them to the game. |
| `src/game/` | What you see. `TitleScene.ts`, `GameScene.ts` (draws the world, reads the input, answers the rules' events), `hud.ts` (the HUD, the map, the banner, the prompt), `camera.ts` (the view and awareness), `menus/` (one file per group of menus: town, house, heaven, furnace, pause, and the item cards), `EndScene.ts`, `ui.ts`, `storage.ts` (the only file that touches browser storage). |
| `tests/` | the rules are checked in one file per subject (`core`, `save`, `heaven`, `floors`, `gear-machine`, `stage2`, `mastery`, each `.test.ts`), sharing `helpers.ts`; `bot.test.ts` runs an automated player through all five lands to ascension. |
| `scripts/` | `browser-check.mjs` builds its own copy of the game and plays it in a real browser; `build-site.mjs` builds main + beta + old versions; `live-check.mjs` checks the published game. |

The floor's key areas are placed by `sim/layout.ts` (both styles) and run by `sim/areas.ts` (who lives in them, the activities, the vault key). Adding a kind of area is a letter grid and a line per land in `data/areas.ts`. The hidden market is one more kind of area (`hideout` in `data/areas.ts`, with its numbers in `HIDEOUT`); `sim/hideout.ts` decides which floors have one, what the merchant sells and what the smith charges. A puzzle room is another (`trial`; its rooms and numbers are `data/trials.ts`, and `sim/trials.ts` picks the floors and the puzzle and runs it, while `sim/areas.ts` wakes the warden). Things to gather are a table in `data/resources.ts`; `sim/gather.ts` puts the gathering spots on a floor and handles E and kicks, and `sim/inventory.ts` is the pack. The menu toolkit (`game/ui.ts`, with its plain arithmetic in `game/wrap.ts`) has tabs, wrapped text and scrolling lists for every menu to share. What can be eaten and the recipes are `data/recipes.ts`; `sim/belt.ts` is eating and buffs, `sim/crafting.ts` the workbench, `game/menus/craftMenu.ts` its menu. Monster blood is `data/blood.ts` (every number and the five forms), `sim/blood.ts` (what it is worth: sums only) and `sim/forms.ts` (dropping, drinking, transforming, fire and webs).

Adding a theme means: a tile set and a theme entry in `floors.ts`, its areas in `areas.ts`, its enemies in `enemies.ts` (each picks one of the ten behaviours), its floors in a segment, and looks for the new enemies in `manifest.ts`. No new rules code.

The rules take a list of players and a list of inputs each step, and all randomness comes from a seed, so the same code can run on a server later.

**The pause screen's room, on the alpha (2026-12-22; owner: "The menu has gotten too busy, text sometimes overlap making them unreadable").** A weapon's card is never taller than the room it has (`gearCard(..., maxH)` in `src/game/menus/itemCard.ts`): its elements are one row; at most three rows of skills, what you can use first, the last row counting the rest; more than four passives stand two to a row by name alone (point at one for all of it); its rows stand closer when it would still be too tall; a long name or number is written smaller and then cut with "…" (`Ui.fit`, which every button's label uses too). Proficiency with each kind of weapon is a panel of its own on the SKILLS tab. The test room's list scrolls. **The browser check reads every picture it takes for text over text and text off the screen** (`src/game/textcheck.ts`, `window.__dst.textFaults()`), lists them all at the end and fails on any; its part `strain` pictures every pause tab with the fullest weapons there can be.

**Blacksmithing and the forge, on the alpha (2026-12-22; the owner's brief, archive N92, section 3; N95 to N97).** Rules in `src/sim/smithing.ts`, numbers in `src/data/smithing.ts` (`SMITHING`, all first guesses), the screen in `src/game/menus/smithMenu.ts`.
- **The same world on every machine** (`src/sim/steady.ts`; found 2026-12-26, when GitHub's tests failed on a world that passed here). `Math.pow` with a power that is not a whole number gives a different last digit on different machines and versions of Node, and a world's history is 150 years of sums built on each other: one last digit is, in the end, a different war. **No rule uses `Math.pow`** (a test fails the build if one does): `pow(x, y)` of `steady.ts` multiplies whole powers out and works every other from `exp` and `log`, which agree everywhere we have looked (Windows and Linux, Node 22 and 24). `tests/steady.test.ts` holds the fingerprints of three worlds after fifty more years: if they differ on GitHub's machine, a rule has left the steady path. Drawing code may use what it likes.
- **The level.** Blacksmithing runs from 1 to 99. Nobody has it until a blacksmith teaches them: the first talk with any smith gives level 1 ("I'll teach ya to forge"). It is **kept across lives** (owner: "A"): it is stored on the world beside the true form (`World.kept.smith`, one number of experience for each player) and in the save even when no journey is in progress. A level asks 30 + 6 × the level in experience, about 32,000 in all.
- **Free lessons** (owner: "after every floor you can talk to him for a free blacksmithing level (but only while you are lower level than him)"). Every floor you clear for the first time in a land, and each land's last, is one lesson owed (`Player.lessons`, for this life). Walking up to a smith gives them at once, one level each, while you are below his level; the rest wait for a better smith. There is nothing to press. A blacksmith of the overworld is level 24, and 12 more for each cleared land his place has heard of (Phase 2, piece 3; he was level 30); one hidden in the tower is 36, + 10 for each land below him, + 1 for each floor of his land (so he forges about what his floor drops).
- **Your own work teaches**: forging a part gives 20 × (its tier + 1) experience; a part taken off whole 12 ×, a shattered one 4 ×. Work he does for gems teaches nothing. **Plain stuff beneath you teaches nothing either**: a part forged of the overworld's own materials (ironstone, an iron ingot, pinewood, hemp cloth, resin) gives experience only while it comes out at least as good as your level forges as a rule (your level divided by 12, rounded down). Plain wood is bought at any board for a few gems and forging is free, so without this gems alone bought level 99; with it the overworld's forge teaches to about level 24 (36 with what a spirit vein gives), which is what its own blacksmith knows. The Tower's materials teach as before.
- **Purity** (owner: "the purity of materials increases as you go up"; 2026-12-23, archive N108: the forge keeps pace with the loot). A floor's material is as pure as it takes to be forged into the best tier that floor drops: 25% to 29% on floors 1 to 3 (Orange), about 40% on floors 4 to 6 (Red), and so on, a step with every step of the drops and a little more with every floor between, to 100% on the last floor of the last land; 4% in the overworld. What you gather is that pure. A stack in the pack holds ONE purity (`Player.purity`): what goes in is blended with what was there. **Purity caps the tier** of what is forged (owner: "A"): cap = purity × 7, rounded (40% is Red, 100% Dark Matter). `docs/STRONGEST_BY_FLOOR.md` shows it floor by floor.
- **Forging** takes 3 of one material and makes one part of a kind you choose, for a weapon you carry. The material is its land (so its element and frame). The tier: (level, + 6 if the material's form is the one that kind of part likes best) ÷ 12, with the fraction as the chance of the tier above; 1 time in 20 a tier better; never above the cap. Passives, an ability (1 in 4) and the numbers are rolled as for a part from the slot machine. The part goes into the bag of loose parts (`Player.parts`, 6 fit, saved). Paid, the smith forges at his level for 40 gems × the tier's price mark.
- **Fitting** a loose part puts it on the weapon in a hand in place of the part of the same kind, with the stat lines it carries; the old part comes off whole into the bag. Nothing is risked and it is free. An ability the weapon's kind cannot use is lost.
- **Taking a part off** a spare weapon uses the weapon up. The part comes off whole with a chance of 50% at the level its tier asks (tier × 12), ± 2.5% for each level above or below, between 5% and 95%; else it shatters. The smith does it at his level and 25% surer, for 60 gems × the tier's price mark.
- **Robes and boots at the forge (2026-12-23, on the alpha; the owner, archive N110: "Yes we can add them to the forge").** All three work on what you WEAR as they do on a weapon you carry. *Forging:* pick your robe or your boots and one of its three parts (Cloth, Lining, Sash; Sole, Upper, Binding); the tier is found as for a weapon's part, and each kind likes a form best (cloth and upper: sheet; lining: clump; sash: bucket; sole: logs; binding: ingot; Fable's sorting). A Cloth, an Upper or a Sole carries a rolled number (85% to 130%); a Lining carries a number and an extra stat picked at random; a Sash or a Binding carries an art its material can hold, with the chance a new one has at the slot machine (12% + 7% a tier), or none. *Fitting:* a robe's part fits any robe and a boots' part any boots; the part's tier, material, number, stat or art become the robe's or the boots' own, and the old part comes off whole into the bag with its own number, stat or art (`liftPart`). *Taking apart:* there are no spare robes in the pack, so what is taken apart is the robe or the boots you are wearing, which are lost in the doing (Fable's call); the chances and the fees are a weapon's. A loose part's `baseId` is the kind of robe or boots it came from (`wornKind`, `kindsOf` in `src/sim/smithing.ts`). No new save version: a loose part of a robe or boots is checked when a save is loaded (`cleanLoose`). The test room's thirteenth scene, THE FORGE: ROBES AND BOOTS.
- **Not built:** setting your level against the body's strain (N96), a beaten land that gets harder, mining levels. A death on Hard leaves loose parts with you.
