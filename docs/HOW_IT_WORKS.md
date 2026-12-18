# How it works

A plain-language write-up of every mechanic and number in the current game (V1), and how the code is organized.
Every number below lives in `src/data/` and can be changed without touching the rules.

## The shape of a journey

1. **Title screen.** NEW GAME opens the difficulty box (Normal, Hard, Hardcore). CONTINUE appears when a journey is saved.
2. **The Overworld**, year 1. Safe. Heal, shop, repair, store, refine, then walk into the tower gate.
3. **The Demon Lands**, five floors. No way home until the Demon King is dead.
4. **The Overworld**, year 2. The shop has better stock.
5. **The Lands of the Dead**, four floors. Killing the Lich King opens ascension.
6. **The Heavenly Realm.** The life is written on the Stele of Incarnations. The World Gate lets you live the world again.

## Controls

| Key | What it does |
|---|---|
| W A S D | move |
| Mouse | aim |
| Left click | attack (hold to keep attacking; hold and release for Sword Intent) |
| Right click or F | kick |
| R | recharge qi |
| Shift | dash: you cannot be hurt mid-dash |
| Space | parry: press just before a hit lands |
| Q | switch weapon (an empty slot is your fists) |
| E | use, talk, pick up, close a menu |
| Esc, P or Tab | pause, and see everything about your weapons |
| M | sound on / off |

In menus, the number keys and F pick the options shown in [brackets]; the mouse works too.

## You

- 100 health, +6 per cultivation level. Walk speed 190.
- After being hit you cannot be hit again for half a second.
- **Dash:** very fast for 0.15 s, safe for 0.2 s, ready again after 0.8 s.
- **Parry:** lasts 0.2 s. A caught shot flies back 1.7 times faster and hits 5 times harder (at least twice one hit of your weapon). A parried melee attacker is hurt and stunned 1.7 s (a guardian 0.9 s) and takes 50% more damage while stunned. A parry that catches nothing has a 0.6 s wait. Purple attacks cannot be parried: dash.
- **Critical hits:** 5% chance, 2.5 times damage.
- **Battle momentum:** every kill heals 2 and gives +20% speed and +25% attack rate for 4 s, stacking up to 3 times.

### Cultivation level

- Experience comes from kills (more from higher-level enemies) and a lot from guardians.
- Level 2 needs 60; each level after needs 32% more than the last.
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

**Melee (no qi).** Iron Sword (quick, wide, extra crit), Great Saber (slow, huge, throws enemies back), Spear (long narrow thrust), Twin Daggers (very fast, very short). A swing hits everything in its arc.

**Fists.** What you use when the slot in your hands is empty. 10 damage, 3.4 punches a second, short reach.

**Legs.** A kick on right click or F, whatever you hold. 20 damage, a big shove and a 0.35 s stun, ready again after 0.75 s.

Fists and legs never break and use no qi.

### Rarity

Lowest to highest. Higher is rarer, stronger and has more inscription slots.

| Tier | Strength | Slots | Worth (gems) |
|---|---|---|---|
| Grey | x1.0 | 1 | 50 |
| Blue | x1.15 | 1 | 120 |
| Orange | x1.3 | 2 | 300 |
| Red | x1.5 | 2 | 700 |
| Gold | x1.75 | 3 | 1,500 |
| Radiant | x2.05 | 3 | 4,000 |
| Prismatic | x2.5 | 4 | 10,000 |
| Dark Matter | x3.1 | 5 | 25,000 |

### Inscriptions

Might (+20% damage), Swiftness (+20% attack speed), Insight (+15% crit), Life Drain (heal a little per hit), Fortune (+25% gems), Tempered (wears half as fast). Ranged only: Deep Well (+40% charge), Flowing Qi (-25% recharge time), Piercing, Rebound. Melee only: Long Reach (+20%), Mountain Force (+60% knockback).

### Durability

Every weapon has 100 durability and loses a little with each attack. At 0 it is **broken**: it still works, at half damage. The blacksmith repairs it. Dying damages it (see Death).

### The Refining Furnace

Stands in the overworld and on most tower floors. Put the weapon in your hands in, pay, and after 1.8 s:

- every unsealed inscription is re-rolled (15% chance a slot comes up blank),
- every unsealed stat line (damage, speed, qi charge or reach, recharge or force) is re-rolled between 85% and 130% of normal, high rolls being rarer,
- 6% chance of a **BREAKTHROUGH**: one rarity tier up, one more inscription slot, +10% to all stats. Each breakthrough a weapon already has makes the next one 25% less likely.

Price: 50 gems x the rarity's multiplier (1 for Grey up to 14 for Dark Matter) x 1.5 for every sealed inscription or line.

## Gems and drops

- Gems are the only currency. You start with 100. Enemies drop them; guardians drop a lot.
- An enemy may also drop a qi orb (20%, worth 2 full charges), a health orb (6%, heals 15) or a weapon (2.5%). Guardians always leave a weapon, luckier than usual; rulers leave two, luckier still.
- Things on the ground vanish after 40 s, except gear you dropped by dying on Hard.

## The Overworld

| Place | What it does | Price |
|---|---|---|
| Healer | fills your health | 0.5 gems per missing point |
| Shop | sells 3 weapons (4 after the Demons, and better), and spare qi | weapon: its worth x 1.6. Qi: 30 gems for 3 full charges per ranged weapon |
| Blacksmith | repairs the weapons you carry | 0.8 gems per missing point, more for higher rarity |
| Storage | keeps up to 12 weapons safe | free |
| Refining Furnace | see above | |
| Tower gate | enters the next segment | |

Time: year 1 at the start. Each cleared segment makes it one year later and restocks the shop.

## The tower

- A floor is a big open land with walls, low cover, and packs of 3 to 5 enemies. Nothing respawns.
- Somewhere on it is the **sealed chamber**. Step in and it seals behind you; the floor's guardian and its guards wake up. Clear the chamber and the portal inside it opens: that is the way up.
- You do not have to kill the packs outside.
- The last floor of a segment is a small throne room with only the ruler.
- If you run out of spare qi in a guardian fight, a qi orb appears every 8 s.

| Segment | Floor | Enemy level | Guardian |
|---|---|---|---|
| Demons | The Demon Wilds | 1 | The Horned Chieftain and his warband |
| Demons | The Demon Kingdom Outskirts | 2 | The Crimson Blade |
| Demons | The Demon Capital | 3 | The Hellfire Priest |
| Demons | The Demon Palace | 4 | The Demon General and the palace guard |
| Demons | The Demon Throne Room | 5 | THE DEMON KING |
| Undead | The Grave Wilds | 5 | The Grave Warden and his dead |
| Undead | The Necropolis Outskirts | 6 | The Wraith Blade |
| Undead | The City of the Dead | 7 | The Bone Colossus |
| Undead | The Bone Throne | 8 | THE LICH KING |

Each enemy level above 1 adds 32% health, 11% damage and 20% gems.

### Enemies

Ten kinds of behaviour, each used by one demon and one undead:

| Behaviour | Demon | Undead | What it does |
|---|---|---|---|
| Lobber | Imp | Bone Archer | throws single shots (three at once from level 3) |
| Lunger | Hellhound | Bone Hound, Ghoul | winds up, then leaps at you; dazed if it misses |
| Fanner | Flame Cultist | Wraith | fires fans and sweeping streams |
| Bomber | Brimstone Witch | Plague Bearer | lobs bombs that leave a burning pool (from level 2) |
| Ringer | Infernal Brute | Death Knight | big and slow, fires rings of shots (from level 3) |
| Swarmer | Fiendling | Skeleton Soldier | runs at you; only appears as a guardian's guard |
| Warlord (guardian) | Horned Chieftain, Demon General | Grave Warden | leads a warband and rallies it |
| Duelist (guardian) | Crimson Blade | Wraith Blade | darts about and slashes; parry it |
| Sorcerer (guardian) | Hellfire Priest | LICH KING | spells, then beams; pillars block them |
| Tyrant (guardian) | DEMON KING | Bone Colossus | an unparryable charge; make it hit a wall |

## Death

There is a 1.6 s pause, then what the difficulty box says:

- **Normal:** you wake at the start of the floor with full health. Every weapon you carry loses 40 durability.
- **Hard:** you wake at the start of the floor with empty hands. Both weapons lie where you died, each with 30 durability gone. They wait there for as long as it takes.
- **Hardcore:** the journey is over and its save is deleted. The life goes on the record as fallen.

On Normal and Hard: enemies keep the wounds you gave them, the guardian's chamber reopens, and you are safe for 2 s.

## Ascension and the Heavenly Realm

- After the Lich King, his portal asks whether to ascend.
- Ascending writes the life down: difficulty, level, year, deaths, kills, time played. V2 will use this to build the true form.
- The Heavenly Realm has the **Stele of Incarnations** (reads the record) and the **World Gate** (pick a difficulty and live the same world again as a new level-1 cultivator).

## Saving

- Saved in this browser, automatically: on arriving at any floor, after coming back from a death, and after anything done in the overworld.
- Continue puts you where you were: the overworld, the Heavenly Realm, or the start of the tower floor you were on.
- Each copy of the game (beta, main, each old version) has its own save.
- The save has a version number so future updates can upgrade old saves.
- Clearing the browser's site data deletes the save.

## How the code is organized

| Folder | What is in it |
|---|---|
| `src/data/` | Every number and content table. `balance.ts` (player, difficulty, town, drops), `weapons.ts`, `rarities.ts`, `enemies.ts`, `floors.ts` (tile sets, themes, segments, floors). |
| `src/sim/` | The rules, with no drawing or keyboard code. `sim.ts` (the world, a step of time, players, town actions, death, ascension), `core.ts` (damage, experience, drops), `enemies.ts` (the ten behaviours), `map.ts` (builds floors), `gear.ts` (weapons and refining), `path.ts` (enemy path-finding), `save.ts` (saves), `rng.ts` (seeded dice). |
| `src/assets/` | `manifest.ts` lists every picture and sound; `draw.ts` paints them in code; `loader.ts` hands them to the game. |
| `src/game/` | What you see. `TitleScene.ts`, `GameScene.ts`, `EndScene.ts`, `ui.ts`, `storage.ts` (the only file that touches browser storage). |
| `tests/` | `sim.test.ts` checks the rules; `bot.test.ts` runs an automated player through both segments to ascension on each difficulty. |
| `scripts/` | `browser-check.mjs` plays the built game in a real browser; `build-site.mjs` builds main + beta + old versions; `live-check.mjs` checks the published game. |

Adding a theme means: a tile set and a theme entry in `floors.ts`, its enemies in `enemies.ts` (each picks one of the ten behaviours), its floors in a segment, and looks for the new enemies in `manifest.ts`. No new rules code.

The rules take a list of players and a list of inputs each step, and all randomness comes from a seed, so the same code can run on a server later.
