# The strongest thing on each floor

**This page is written by the game, not by hand.** Every figure is read from the same tables and rules the game plays by. To print it again after a change: `npm run list:strongest`. The tests fail if this copy no longer matches the game.

What it counts is the owner's choice (archive N107, "A"): what a floor's **drops**, its **hidden market**, its **puzzle chest** and the **forge** can give, floor by floor; with the **slot machine** shown apart, as what a sum of gems buys, because the machine has no ceiling by floor.

The lands are listed in the order The Demon Lands, The Lands of the Dead, The Sunken Mire, The Silk Deeps, The Black Spire. Every world climbs them in an order of its own, but **the tiers depend only on how many floors up you are**, so the list holds for any world (the lands are not all the same length, so in another order a land's floors can sit a line higher or lower).

The tiers, lowest first: Grey (numbers x1), Blue (numbers x1.15), Orange (numbers x1.3), Red (numbers x1.5), Gold (numbers x1.75), Radiant (numbers x2.05), Prismatic (numbers x2.5), Dark Matter (numbers x3.6).

## 1. The ceiling of each floor

| Floor | Where | Drops and chests | Hidden market or puzzle chest | Forge: its material can become | A blacksmith of the overworld makes of it | A smith hidden here makes of it |
|---|---|---|---|---|---|---|
| 1 | The Demon Lands: The Demon Wilds | Orange | Red | Orange (25% pure) | Orange | Orange, level 36 |
| 2 | The Demon Lands: The Demon Kingdom Outskirts | Orange | Red | Orange (27% pure) | Orange | Orange, level 37 |
| 3 | The Demon Lands: The Demon Capital | Orange | Red | Orange (29% pure) | Orange | Orange, level 38 |
| 4 | The Demon Lands: The Demon Palace | Red | Gold | Red (39% pure) | Red | Red, level 39 |
| 5 | The Demon Lands: The Demon Throne Room | Red | none here | Red (41% pure) | Red | none here |
| 6 | The Lands of the Dead: The Grave Wilds | Red | Gold | Red (43% pure) | Red | Red, level 46 |
| 7 | The Lands of the Dead: The Necropolis Outskirts | Gold | Radiant | Gold (53% pure) | Gold | Gold, level 47 |
| 8 | The Lands of the Dead: The City of the Dead | Gold | Radiant | Gold (55% pure) | Gold | Gold, level 48 |
| 9 | The Lands of the Dead: The Bone Throne | Gold | none here | Gold (57% pure) | Gold | none here |
| 10 | The Sunken Mire: The Drowned Marsh | Radiant | Prismatic | Radiant (68% pure) | Radiant | Radiant, level 56 |
| 11 | The Sunken Mire: The Goblin Warrens | Radiant | Prismatic | Radiant (70% pure) | Radiant | Radiant, level 57 |
| 12 | The Sunken Mire: The Orc War Camp | Radiant | Prismatic | Radiant (71% pure) | Radiant | Radiant, level 58 |
| 13 | The Sunken Mire: The Warlord's Hall | Prismatic | none here | Prismatic (82% pure) | Radiant (at best Prismatic) | none here |
| 14 | The Silk Deeps: The Webbed Tunnels | Prismatic | Dark Matter | Prismatic (84% pure) | Prismatic | Prismatic, level 66 |
| 15 | The Silk Deeps: The Hatchery | Prismatic | Dark Matter | Prismatic (86% pure) | Prismatic | Prismatic, level 67 |
| 16 | The Silk Deeps: The City of Silk | Dark Matter | Dark Matter | Dark Matter (95% pure) | Prismatic (at best Dark Matter) | Prismatic (at best Dark Matter), level 68 |
| 17 | The Silk Deeps: The Broodmother's Nest | Dark Matter | none here | Dark Matter (96% pure) | Prismatic (at best Dark Matter) | none here |
| 18 | The Black Spire: The Spire Gardens | Dark Matter | Dark Matter | Dark Matter (97% pure) | Dark Matter | Dark Matter, level 76 |
| 19 | The Black Spire: The Apprentice Halls | Dark Matter | Dark Matter | Dark Matter (98% pure) | Dark Matter | Dark Matter, level 77 |
| 20 | The Black Spire: The Forbidden Library | Dark Matter | Dark Matter | Dark Matter (98% pure) | Dark Matter | Dark Matter, level 78 |
| 21 | The Black Spire: The Laboratory | Dark Matter | Dark Matter | Dark Matter (99% pure) | Dark Matter | Dark Matter, level 79 |
| 22 | The Black Spire: The Archmage's Sanctum | Dark Matter | none here | Dark Matter (100% pure) | Dark Matter | none here |

How to read it:
- **Drops and chests**: the best tier any part of a dropped weapon, robe or boots can be. It starts at Orange and rises a tier every 3 floors. **The shops of the overworld follow the world's climb, not yours**: where no land has been heard of they sell up to Orange (what the first floor drops), and a tier more for each land the place has heard was cleared, in any life lived in that world. A capital hears at once, a city 1 season later, a town 2, a village or your home 3.
- **Hidden market or puzzle chest**: 1 tier above the drops. About 1 floor in 3 hides a market and about 1 in 3 a puzzle room, never a ruler's floor.
- **Forge**: a material's purity caps the tier, and purity rises with every floor. The smith's level decides how close he comes (12 levels for each tier; a blacksmith of the overworld is level 24 where no land has been heard of, and 12 more for each land his place has heard was cleared: the column takes one who has heard of every land below the floor). The tier given is for the kind of part that likes the material best. **Your own Blacksmithing level is kept across lives**: at level 84 you reach every floor's cap yourself. In a first life you are about as many levels as floors you have cleared.

## 2. What that is worth in a fight, on paper

For each floor: the weapon kind that deals the most damage in a second at the best tier that can be **found** there, every number rolled as high as it goes and every passive slot holding the passive that adds most; and how long that takes to bring the floor's guardian down. "On paper" means every shot lands, and nothing is counted but the weapon: no elements, no skills or arts, not your level, your proficiency or what you wear. It is a yardstick for comparing floors with each other, not a forecast.

| Floor | Guardian | Its health | Best find | Hardest-hitting spirit weapon | kills it in | with no passives | Hardest-hitting blade | kills it in | with no passives |
|---|---|---|---|---|---|---|---|---|---|
| 1 | The Horned Chieftain | 2,156 | Red | Spirit Dart, 522 a second | 4.1 s | 13 s | Twin Daggers, 404 a second | 5.3 s | 8.4 s |
| 2 | The Crimson Blade | 3,476 | Red | Spirit Dart, 522 a second | 6.7 s | 21 s | Twin Daggers, 404 a second | 8.6 s | 14 s |
| 3 | The Hellfire Priest | 3,939 | Red | Spirit Dart, 522 a second | 7.5 s | 24 s | Twin Daggers, 404 a second | 9.8 s | 15 s |
| 4 | The Demon General | 3,543 | Gold | Spirit Dart, 740 a second | 4.8 s | 17 s | Twin Daggers, 756 a second | 4.7 s | 11 s |
| 5 | THE DEMON KING | 6,786 | Red | Spirit Dart, 522 a second | 13 s | 41 s | Twin Daggers, 404 a second | 17 s | 27 s |
| 6 | The Grave Warden | 3,542 | Gold | Spirit Dart, 740 a second | 4.8 s | 17 s | Twin Daggers, 756 a second | 4.7 s | 11 s |
| 7 | The Wraith Blade | 5,350 | Radiant | Needle Storm, 1,790 a second | 3.0 s | 21 s | Twin Daggers, 1,802 a second | 3.0 s | 14 s |
| 8 | The Bone Colossus | 7,755 | Radiant | Needle Storm, 1,790 a second | 4.3 s | 30 s | Twin Daggers, 1,802 a second | 4.3 s | 20 s |
| 9 | THE LICH KING | 7,792 | Gold | Spirit Dart, 740 a second | 11 s | 38 s | Twin Daggers, 756 a second | 10 s | 25 s |
| 10 | The Goblin King | 5,144 | Prismatic | Needle Storm, 3,300 a second | 1.6 s | 15 s | Twin Daggers, 3,248 a second | 1.6 s | 9.9 s |
| 11 | The Bog Hag | 7,762 | Prismatic | Needle Storm, 3,300 a second | 2.4 s | 22 s | Twin Daggers, 3,248 a second | 2.4 s | 15 s |
| 12 | The Orc Blademaster | 8,067 | Prismatic | Needle Storm, 3,300 a second | 2.4 s | 23 s | Twin Daggers, 3,248 a second | 2.5 s | 15 s |
| 13 | THE ORC WARLORD | 12,690 | Prismatic | Needle Storm, 3,300 a second | 3.8 s | 36 s | Twin Daggers, 3,248 a second | 3.9 s | 24 s |
| 14 | The Brood Warden | 6,745 | Dark Matter | Needle Storm, 12,723 a second | 0.5 s | 11 s | Twin Daggers, 11,552 a second | 0.6 s | 7.5 s |
| 15 | The Silk Dancer | 9,698 | Dark Matter | Needle Storm, 12,723 a second | 0.8 s | 15 s | Twin Daggers, 11,552 a second | 0.8 s | 11 s |
| 16 | The Venom Seer | 10,780 | Dark Matter | Needle Storm, 12,723 a second | 0.8 s | 17 s | Twin Daggers, 11,552 a second | 0.9 s | 12 s |
| 17 | THE BROODMOTHER | 15,893 | Dark Matter | Needle Storm, 12,723 a second | 1.2 s | 25 s | Twin Daggers, 11,552 a second | 1.4 s | 18 s |
| 18 | The Headmaster | 8,347 | Dark Matter | Needle Storm, 12,723 a second | 0.7 s | 13 s | Twin Daggers, 11,552 a second | 0.7 s | 9.3 s |
| 19 | The Spellblade | 11,871 | Dark Matter | Needle Storm, 12,723 a second | 0.9 s | 19 s | Twin Daggers, 11,552 a second | 1.0 s | 13 s |
| 20 | The Iron Librarian | 16,335 | Dark Matter | Needle Storm, 12,723 a second | 1.3 s | 25 s | Twin Daggers, 11,552 a second | 1.4 s | 18 s |
| 21 | The Grand Alchemist | 11,185 | Dark Matter | Needle Storm, 12,723 a second | 0.9 s | 17 s | Twin Daggers, 11,552 a second | 1.0 s | 12 s |
| 22 | THE ARCHMAGE | 17,054 | Dark Matter | Needle Storm, 12,723 a second | 1.3 s | 27 s | Twin Daggers, 11,552 a second | 1.5 s | 19 s |

For scale: the Grey Spirit Dart a new life starts with deals 52 a second on paper, and would need 41 s for the first floor's guardian.

## 3. The slot machine: no ceiling, only a price

A reel that spins lands on a part one tier better 1 time in 33, at any furnace, on any floor; and when the True Fire wakes, a part can jump several tiers. So with enough gems any weapon reaches Dark Matter on floor 1. What holds it back is the price: a pull costs more for better parts and more the hotter the machine is. A pull wears nothing and mends the weapon a little (3 of its 100 for all three reels), and a worn weapon's pull costs less: up to 30% less at 30% durability and below.

| A weapon of | One pull of all three reels, the weapon whole | The same on a full heat bar | The same pull with the weapon at 30% durability or less |
|---|---|---|---|
| Orange | 152 gems | 304 gems | 106 gems |
| Red | 236 gems | 472 gems | 165 gems |
| Gold | 338 gems | 676 gems | 236 gems |
| Radiant | 473 gems | 946 gems | 331 gems |
| Prismatic | 675 gems | 1,350 gems | 472 gems |

What a sum of gems buys, found by playing the machine's own rules with 1,200 weapons for each line. The player spins all three reels every pull, and takes a new part only when its tier is better. The weapon goes in whole, so every pull is at the full price. A weapon's first pull is free.

| The weapon goes in as | Gems spent | Pulls | Parts better than before | Tiers gained by a part, on average | It comes out as (the usual case) | 1 weapon in 10 comes out at least |
|---|---|---|---|---|---|---|
| all Orange | 1,000 | 5 | at least one, 54 times in 100 | 0.3 | Orange | Red |
| all Orange | 5,000 | 18 | at least one, 99 times in 100 | 1.3 | Red | Gold |
| all Orange | 20,000 | 49 | at least one, 100 times in 100 | 2.6 | Radiant | Radiant |
| all Red | 1,000 | 4 | at least one, 35 times in 100 | 0.2 | Red | Red |
| all Red | 5,000 | 14 | at least one, 85 times in 100 | 0.6 | Gold | Gold |
| all Red | 20,000 | 43 | at least one, 100 times in 100 | 1.7 | Radiant | Radiant |
| all Gold | 1,000 | 3 | at least one, 25 times in 100 | 0.1 | Gold | Gold |
| all Gold | 5,000 | 11 | at least one, 67 times in 100 | 0.4 | Gold | Radiant |
| all Gold | 20,000 | 35 | at least one, 98 times in 100 | 1.1 | Radiant | Prismatic |
| all Radiant | 1,000 | 2 | at least one, 16 times in 100 | 0.1 | Radiant | Radiant |
| all Radiant | 5,000 | 8 | at least one, 53 times in 100 | 0.2 | Radiant | Prismatic |
| all Radiant | 20,000 | 28 | at least one, 93 times in 100 | 0.7 | Prismatic | Prismatic |
| all Prismatic | 1,000 | 2 | at least one, 15 times in 100 | 0.1 | Prismatic | Prismatic |
| all Prismatic | 5,000 | 6 | at least one, 40 times in 100 | 0.2 | Prismatic | Prismatic |
| all Prismatic | 20,000 | 21 | at least one, 82 times in 100 | 0.4 | Prismatic | Dark Matter |

And what those sums mean: about how many gems a floor holds as you arrive (what its enemies, its champions and its guardian carry and what lies in its chests; an ambush comes on top), in one world with the lands in the order above.

| Floor | Where | Gems on the floor, about | Gems from the first floor to here, about |
|---|---|---|---|
| 1 | The Demon Lands: The Demon Wilds | 1,844 | 1,844 |
| 2 | The Demon Lands: The Demon Kingdom Outskirts | 2,237 | 4,081 |
| 3 | The Demon Lands: The Demon Capital | 2,859 | 6,940 |
| 4 | The Demon Lands: The Demon Palace | 3,560 | 10,500 |
| 5 | The Demon Lands: The Demon Throne Room | 1,080 | 11,580 |
| 6 | The Lands of the Dead: The Grave Wilds | 5,552 | 17,132 |
| 7 | The Lands of the Dead: The Necropolis Outskirts | 4,982 | 22,114 |
| 8 | The Lands of the Dead: The City of the Dead | 5,012 | 27,126 |
| 9 | The Lands of the Dead: The Bone Throne | 1,820 | 28,946 |
| 10 | The Sunken Mire: The Drowned Marsh | 6,621 | 35,567 |
| 11 | The Sunken Mire: The Goblin Warrens | 7,380 | 42,947 |
| 12 | The Sunken Mire: The Orc War Camp | 6,553 | 49,500 |
| 13 | The Sunken Mire: The Warlord's Hall | 2,040 | 51,540 |
| 14 | The Silk Deeps: The Webbed Tunnels | 9,299 | 60,839 |
| 15 | The Silk Deeps: The Hatchery | 7,937 | 68,776 |
| 16 | The Silk Deeps: The City of Silk | 10,414 | 79,190 |
| 17 | The Silk Deeps: The Broodmother's Nest | 2,730 | 81,920 |
| 18 | The Black Spire: The Spire Gardens | 11,907 | 93,827 |
| 19 | The Black Spire: The Apprentice Halls | 13,512 | 107,339 |
| 20 | The Black Spire: The Forbidden Library | 10,301 | 117,640 |
| 21 | The Black Spire: The Laboratory | 8,490 | 126,130 |
| 22 | The Black Spire: The Archmage's Sanctum | 3,640 | 129,770 |

## What this list leaves out

- **What is carried in.** A weapon kept from an earlier floor, an echo of what the true form holds, and anything taken out of storage are as strong as they were.
- **Robes and boots.** They follow the same tiers from the same sources (a robe's or boots' parts are found, bought and spun as a weapon's are). Only weapon parts can be forged so far.
- **Elements, skills, arts, monster blood and forms, your level and proficiency.** Section 2 counts the weapon alone.
- **Luck.** A ceiling is the best that can happen, not what usually does: on floor 1 about 1 dropped part in 10 is of the best tier, and on the last floor about 1 in 877.
