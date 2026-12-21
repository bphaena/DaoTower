# Decisions

Every default and judgment call Claude made, one line each, so the owner can review and change them.
Nothing here is final. "Default" means the brief listed it as a default; "Call" means Claude had to pick something.
Each one is a number or a table entry in `src/data/` unless noted, so changing it is cheap.

## Open questions from the brief (all used their listed default; to be asked one at a time now that V1 is playable)

| # | Question | What V1 does | Asked? |
|---|---|---|---|
| Q1 | Segment order | Demons first, Undead second | **Answered 2026-12-17:** "It should be random ig? Idk we're gonna build more." Leaning random, not firm. **V2 (2026-12-18): the order is random.** Every world shuffles the five lands; enemy strength follows how many floors you have climbed, not the land |
| Q2 | Floors per segment | Demons 5, Undead 4 | not yet |
| Q3 | What the Undead floors are | Same shape as Demons: The Grave Wilds, The Necropolis Outskirts, The City of the Dead, The Bone Throne. Built plain; not polished until the owner has seen them | not yet |
| Q4 | Casino mechanics | Blackjack, bathrooms, security, the jackpot meter and chip throwing are removed. Rarity, traits, durability and the kill reward are kept and renamed. The gear slot machine became the **Refining Furnace** (see below) | not yet |
| Q5 | Rarity ladder | Same colors, Chippy dropped, "Heavenly" renamed **Radiant**. Ladder: Grey, Blue, Orange, Red, Gold, Radiant, Prismatic, Dark Matter | **Answered 2026-12-17:** "I like radiant". The rest of the ladder not yet asked |
| Q6 | Ammo | Ranged weapons hold a **qi charge** and **recharge** (was magazine and reload). Melee, fists and legs use no qi | not yet |
| Q7 | Player characters | One cultivator, no classes | not yet |
| Q8 | Levelling | A cultivation level from kills and boss clears: +6 health and +4% weapon damage per level (+10% for fists and legs). Shown as a realm name (Mortal, Qi Gathering, Foundation, ...) | not yet |
| Q9 | Where you come back after dying | At the start of the floor you died on. On Hard your damaged gear lies where you died | not yet |
| Q10 | What "replay" means | The same world again from the beginning (you pick a difficulty again); every finished life stays on record | not yet |
| Q11 | How the overworld changes after the first segment | The shop's stock improves; nothing else | not yet |
| Q12 | "Player demand" in D13 | Not needed in V1 | not yet |
| Q13 | The house | Not in V1. **Built in V2** (the brief lists it under V2) | not yet |

## Things the brief told Claude to report

- **Call (Q4): the gear slot machine is now the Refining Furnace.** You put a weapon in, pay gems, and its inscriptions and stat lines are re-rolled. You can **seal** any inscription or line to keep it (each seal raises the price by half). A small chance of a **BREAKTHROUGH**: the weapon gains a rarity tier, an inscription slot and +10% to everything. One furnace stands in the overworld and one on most tower floors.
- **Call (Q5): the old "Heavenly" tier is called "Radiant".**
- **Owner's reply (2026-12-17):** Radiant is liked, the file rename is fine, and the Refining Furnace will one day be replaced by loot built from parts (see `IDEAS_6.md`).
- **Call: the brief file was renamed** from `GAME_BRIEF (1).md` to `GAME_BRIEF.md`, because the brief and the kickoff message both call it that. Nothing inside it was changed.

## Combat and gear

- Call: the eight reskinned guns are Spirit Dart, Thunder Seal, Needle Storm, Dragon's Breath Gourd, Spirit Bow, Fire Lotus, Flying Talismans and Sword Intent (hold to charge, release a blade of qi). These last few are the "Dao-inspired things".
- Call: the melee weapons are Iron Sword, Great Saber, Spear and Twin Daggers. They swing in an arc in front of you, hit everything in it, and use no qi.
- Call: **fists** are what you fight with when the weapon slot in your hands is empty. You start with one weapon and one empty slot, so fists are there from the first second (press Q).
- Call: **legs** are a kick on right click (or F). It is always available whatever you hold, shoves enemies back hard and stuns them briefly.
- Call: fists and legs never break and grow faster with your level than weapons do, so they stay useful when your weapons are broken or dropped.
- Call: a broken weapon (0 durability) still works at half damage, as in LOOT LOOT SPINN.
- Call: if a ranged weapon has no spare qi left you can still recharge it by "drawing qi from the air", three times slower. Nobody can run completely dry.
- Call: the kill reward is "battle momentum": each kill heals 2 and gives a short speed and attack-rate boost, stacking three times.
- Call: inscriptions (the old traits) that only make sense for one kind of weapon only appear on that kind (for example Piercing on ranged, Long Reach on melee).
- Call: LOOT LOOT SPINN's boss gimmicks that were casino jokes (the dealer shuffling your slots, the drain) were dropped rather than renamed.

## The tower

- Call: every tower floor except a throne room is a big open land with packs of enemies and one **sealed chamber**. The floor's guardian is inside it, and the way up (a portal) is inside the chamber behind the guardian.
- Call: you do not have to kill every pack. Only the guardian's chamber has to be cleared.
- Call: enemies never respawn on a floor.
- Call: the final floor of each segment is a small throne room with only the ruler.
- Call: once you enter the tower there is no way back to the overworld until that segment's ruler is dead (the brief requires this). To keep that from becoming a dead end: fists, legs and drawing qi from the air always work, and qi orbs appear in guardian fights when you are out.
- Call: **after you die, enemies keep the wounds you gave them.** The guardian's chamber reopens and the guardian goes back to waiting, but it does not heal. Without this, a player with broken weapons and no way home could get stuck forever.
- Call: guardians and what they do: Horned Chieftain and Demon General (a leader with a warband), Crimson Blade (a fast duelist to parry), Hellfire Priest (spells and fire beams, hide behind pillars), Demon King (an unparryable charge, make him hit a wall). Undead: Grave Warden, Wraith Blade, Bone Colossus, Lich King, built from the same five patterns.

## Death and difficulty

- Call: Normal takes 40 durability (out of 100) from every weapon you carry.
- Call: Hard drops both weapons where you died with 30 durability taken off. They lie there until you pick them up and never fade. They are part of the save.
- Call: Hardcore ends the journey and deletes its save. The life is written on the record as "fallen".
- Call: you can pick a different difficulty each time you replay from the Heavenly Realm.
- Call: on Hardcore, closing the browser in the middle of a fight puts you back at the start of that floor, alive. That is a loophole. Closing it properly needs the server (V4).

## Saving

- Default: saved in the browser, with a version number, one slot per copy of the game (dev, beta, main, each old version).
- Call: one journey at a time. Starting a new game while one is saved replaces it (the title screen says so).
- Call: the game saves when you arrive on a floor, when you come back from a death, and after anything you do in the overworld. It does not save in the middle of a floor: "Continue" puts you at the start of the floor you were on with what you had when you arrived.
- Call: because of that, quitting mid-floor and continuing lets enemies on that floor come back. It could be used to farm gems. Left alone for V1.
- Call: the list of finished lives (ascended or fallen, with difficulty, level, year, deaths and time) is kept separately from the journey and survives Hardcore deaths and new games.

## Overworld and time

- Call: time is counted in years. Year 1 at the start; each cleared segment makes it one year later.
- Call: the healer charges half a gem per missing health point; the blacksmith charges by missing durability and rarity; storage holds 12 weapons and is free.
- Call: the shop sells 3 weapons at first, 4 better ones after the Demons, and also sells spare qi.
- Call: the three townsfolk only say a line. They are placeholders for V3's NPCs.

## The Heavenly Realm

- Call: one small room with a **Stele of Incarnations** (the list of every finished life) and a **World Gate** (replay).
- Call: after you ascend, "Continue" puts you in the Heavenly Realm (this matches D61).
- Call: replaying starts a fresh level-1 cultivator. Nothing carries over yet; that is V2's "copy one thing" (D51).

## V2 (2026-12-18)

The owner said: "Yeah push V1 to main and then build V2", and added customization, robes and boots, and a nicer-looking character. Everything below is a call Claude made to build it. All of it is numbers and tables in `src/data/`.

**Lands and floors**

- Call: the three new themes are the three the owner listed on 2026-12-17: orcs and goblins in a swamp (**The Sunken Mire**, 4 floors), spiders and half spider people in a cave (**The Silk Deeps**, 4 floors), a dark wizard's tower (**The Black Spire**, 5 floors). 22 floors in all. The owner had not confirmed these as "the V2 three"; they were the only candidates.
- Call (Q1): every world puts the five lands in a random order. A saved V1 journey keeps Demons then Undead and gets the other three after, shuffled.
- Call: an enemy's level is the number of floors you have climbed in this world (1 to 22), whatever the land. Each level adds 26% health, 8.5% damage, 20% gems (was 32%, 11%, 20% in V1, when there were only 8 levels).
- Call: the new lands' enemies use the same ten behaviours as V1 with new looks and numbers. No new attack patterns yet.
- Call: four floor shapes: open land, caves, land broken up by pools (water, lava, bog: you cannot walk through, shots fly over), and halls of rooms. Each land favours some shapes.
- Call: every floor except a ruler's throne room hides up to 3 **chests** (gems, and 60% of the time a piece of gear, luckier than usual) and one **champion**: a bigger, tougher, gold-marked version of a normal enemy that always drops gear. This is the first take on "mini bosses, chests, and other loot to be found".
- Call: rarity is capped by how far you have climbed. Floors 1 to 3: Orange at most. One more tier every 3 floors. This is the answer to the Prismatic bow that carried the first playthrough. The furnace can still break through the cap.
- Call: you only go home after a land's ruler is beaten, as in V1. Time moves one year per land, so a full climb ends in year 6.
- Call: ascension opens after the **fifth** ruler (in V1, after the second).

**Robes and boots**

- Call: two new slots, one robe and one pair of boots. They drop, sit in chests, are sold in the shop (2 pieces at a time), go in storage, and are mended by the blacksmith. They use the same rarity ladder and durability as weapons.
- Call: armour is a plain percentage. 1 armour = hits hurt 1% less, 60 at most.
- Call: three robes (Daoist, Spirit Silk, Battle) and three boots (Cloud Sandals, Traveller's Boots, Iron-shod Boots). A robe has armour and one random extra stat (speed, health, damage, critical chance, or healing over time). Boots have a little armour and some speed.
- Call: "occasionally" an art means 12% of the time at Grey, +7% per rarity tier. Boots arts are always on: **Iron Leg** (kick hits twice as hard, reaches further) or **Wind Step** (two dashes in a row). Robe arts are used with **G**: **Frost Seal** (freezes enemies within reach for 2.5 s, not guardians, every 20 s), **Fire Blast** (every 14 s), **Bone Call** (three friendly skeletons for 16 s, every 30 s, stronger with your level).
- Call: frozen enemies cannot move or attack. Champions can be frozen; guardians and rulers cannot.
- Call: a robe or boots at 0 durability gives half its armour and stat and its art stops working until mended.
- Call: death treats worn gear like weapons: Normal wears it down, Hard drops it where you died.
- Call: robes and boots cannot go in the Refining Furnace yet. (The furnace is due to be replaced by loot made of parts, so it was left alone.)

**How you look**

- Call: five things to choose: hair style (5), hair colour (8), headband colour (7, or none), skin (6), clothes colour (7). Chosen on a new screen after the difficulty box, and changed any time at the mirror in your house. It costs nothing and changes no numbers.
- Call: the robe you wear shows on your character (its cut and colour); without one you wear the clothes you chose.
- Call: the player character was redrawn larger and with more detail (shading, a face, hair, a sash, a headband with tails). Weapons, enemies and the rest are unchanged, as asked ("at some point").

**The house (D10, C18)**

- Call: C18 asked which version the house belongs to. V1 did not have it, so it is in V2, which is what the brief's V2 paragraph says.
- Call: one room, entered from a house in the overworld. Stand facing an empty spot and press E to pick from ten pieces of furniture, paid in gems. E on a piece takes it away and gives back half. Up to 60 pieces. It is only for looks, except the **bed, which heals you for free**.
- Call: the house belongs to the world, not to you. A new world has an empty house.

**True form and incarnations (D46 to D56)**

- Call: your **true form** lives in the Heavenly Realm and is built only from lives that ascended. It belongs to the save slot, and survives Hardcore deaths and starting a new game from the title.
- Call (D52, D53): a life's **worth** = (100 + 3 per level + 5 per champion slain + 2 per chest opened + 4 per furnace breakthrough) x difficulty (Normal 1, Hard 1.5, Hardcore 2.5), minus 4% per death (never less than half). Time played is not counted anywhere.
- Call (D54, D55): lives are ranked best first. The best counts in full, the next 60%, the next 36%, and so on.
- **C13 was not resolved.** Both of the owner's statements are kept side by side: lives are ranked by quality, and the first ascension ("the base story") never counts for less than 50%, wherever it ranks. If the owner wants order to matter more, or less, it is one number.
- Call: true form level = 1 + the square root of (power / 40), rounded down. So level 2 needs 40 power, level 3 needs 160, level 4 needs 360: each level is harder to reach than the last. Each level above 1 gives the next life +3% health and damage (at most +150%) and 40 extra starting gems.
- Call (D51): after each ascension the **Altar of the True Form** takes a copy of one thing you are carrying (a weapon, the robe or the boots). You keep the original. One copy per ascended life, and the choice cannot be undone (the altar says so before you choose). Only items, because there are no skills yet.
- Call (D50, "nerfed but stronger than first time"): a new life starts at level 1 with a Grey dart, like the first time, plus the true form's boon, plus if you want an **echo** of one thing on the altar, two rarity tiers weaker than the real one.
- Call (D48): the World Gate offers **return** (the world you left, exactly as it was: house, storage, shop; climb any land again from the tower gate; press F there to go back up) or **a new world** (the same five lands in a new order; pick a difficulty).
- Call: only one world is kept. Being born into a new world lets go of the old one, with its house and storage. The gate says so.
- Call: in a world you have already ascended from, dying only wears your gear (the Normal rule) whatever its difficulty, and nothing you do there changes that life's worth. Its record is already written.
- Call: starting a new game from the title also gets the true form's boon, but no echo (echoes are chosen at the World Gate).

**Saving**

- Call: saves are now version 2. A V1 save is upgraded when loaded: nothing is lost, the journey gains the three new lands, and a V1 life that already ascended counts toward the true form.

**Checks**

- Call: the automated player still has to ascend on Normal through all five lands while dying freely. On Hard it only has to clear two lands in the time allowed: it is too simple to win its dropped gear back from a late ruler. A real player has not tried Hard in V2.

## After the owner played V2 (2026-12-18)

- Owner: floors "a LOT bigger, especially the first and second floors of each theme". Call: the first two floors of every land are 156 x 104 tiles (about 3.7 times the old area); later floors are 128 x 86 (about twice). Throne rooms are unchanged.
- Call: bigger floors hold more of everything so they are not empty: 21 or 22 packs on the big floors (was 7 to 9), 18 or 19 on the others; 8 or 6 chests (was 3); 3 or 2 champions (was 1); 3 or 2 furnaces (was 1). This means more experience, gems and gear per floor than before. Not rebalanced yet.
- Call: the map in the corner shrinks to fit the bigger floors.
- Owner: the parry chain. Call on the details: a parry gives back the caught shot's own damage, or one hit of your weapon if that is more, times the chain. The chain is x1, then +0.5 per parry: x1, x1.5, x2, x2.5, x3 (the fifth parry in a row hits at x3). One press counts once however many shots it catches. It is lost by a parry that catches nothing, by 6 seconds without a parry, by dying, and on every new floor. A parried melee attacker is still stunned and still takes 50% more damage while stunned.
- Call ("a bit OP"): Frost Seal every 28 s (was 20) and a smaller reach; Fire Blast every 18 s (was 14), smaller and about 30% weaker; Bone Call every 40 s (was 30) for 14 s (was 16). With Wind Step each dash takes 60% longer to come back.
- Call ("wasn't noticeable"): boots give +16%, +11% or +6% speed (was 8, 5, 2) and 3, 6 or 10 armour (was 1, 3, 5).
- Call: the automated player that plays carelessly can no longer finish five lands this size in two hours of game time, so its check is now "keeps climbing and clears at least three lands on Normal, one on Hard". The automated player that cannot die still has to finish the whole climb.

## At the V2 release (2026-12-18)

- Owner: "Parry is still broken". Claude read "broken" as "still too strong", and found why: one press could catch a whole burst, and every shot in it came back as a full weapon hit times the chain. Call: only the **first** shot a press catches returns a weapon hit times the chain; every other shot caught by that press returns only its own damage. The counter on a parried melee attacker no longer also gets the +50% that stunned enemies take. If "broken" meant something else, this needs another look.
- Owner: "all bosses could use about 2x the health". Call: every guardian and ruler has twice the health (one number, `bossHp`). Champions are not bosses and were left alone.
- Call: V2 was released to the main game link on the owner's word ("push what we have to main"). V1 stays playable at its own link.

## Test switches (2026-12-18)

- Owner asked for a cheat button with instakill and god mode, for speed-running when testing. Call: two switches on the pause screen (keys G and K while paused). **God mode:** nothing can hurt you. **Instakill:** anything you hit dies in one hit (a guardian still has to be woken by stepping into its chamber).
- Call: they are off every time the game is loaded, and a pink line on the screen shows when one is on.
- Call: they are in every copy of the game, the main link included, since only the owner and friends play. A life finished with them on counts toward the true form like any other. Both are easy to change (hide them outside the beta; mark such lives as not counting).

## The code review (2026-12-18)

The owner had the code reviewed outside this project and approved the findings. What was decided and done:

- Owner: the floor overhaul (enemies gathered in key areas, more to do on a floor) waits for **V3**. No partial version before then.
- Owner: the test switches stay, and lives finished with them on still count toward the true form, while only approved testers play.
- Owner: robes and boots wear when you are hurt, when you die, **and when you use their arts**. Numbers (all in `src/data/armor.ts`): 1.5 per hit taken, 2 per robe art, 1 per extra Wind Step dash, 0.5 per Iron Leg kick, out of 100. Call: the blow that kills you does not also add wear, because death already charges its own.
- Owner: a new level heals you fully.
- Owner: the altar's choice stays final for each life.
- Fixed: walking and dashing no longer stop dead a pixel short of a wall or on the corner of one. You end flush against a wall, and if only a corner is in the way (up to 12 pixels of it) you slide round. Passages dug to join up caves are a clean two tiles wide.
- Fixed: pressing parry over and over during a burst no longer climbs the chain. After a parry that catches something, the next press has to wait 0.25 s. (The review suggested about 0.2 s; 0.25 leaves a small gap so that mashing cannot cover a whole burst.)
- Fixed: the furnace gives its result to the weapon that went in. Before, switching weapons while it burned put a cheap weapon's refining onto an expensive one. If the weapon is no longer in your hands when it finishes, nothing happens and the gems are not returned.
- Fixed: gems, orbs and gear can no longer land in or slide into a pool or onto a crate where you cannot reach them.
- Fixed: the Wind Step dash bar fills smoothly; the pause-on-losing-focus listener is removed when a scene ends; a save with impossible values in it is refused instead of crashing the game; god mode also stops pools from slowing or weakening you.
- Changed: the hooks that let a script jump floors, clear rooms or hand out gear only exist in development and in the copy of the game the browser check builds for itself. The published game does not have them. (The pause-screen test switches are separate and stay.)

## Tidying before V3 (2026-12-18, from the code review)

- The two biggest files were split so each new system can live in its own file. Nothing about how the game plays changed.
- Call: the rules file became five: `sim.ts`, `world.ts`, `player.ts`, `combat.ts`, `interact.ts`. The review asked for `combat.ts` and `interact.ts`; `world.ts` and `player.ts` were added so no two files need each other in a circle. Everything is still imported through `sim.ts`.
- Call: the screen's menus moved to `src/game/menus/` (town, house, heaven, furnace, pause, item cards). `GameScene.ts` went from about 1,470 lines to about 1,000.

## V2.1 and the V3 plan (2026-12-18)

- Owner, after testing the review fixes: walls feel good; parry is fine but "still a bit broken", to revisit later; bosses felt better but "could be a bit harder"; armour wear is not too fast. Then: "I think this can be pushed to main".
- Call: released to the main link as **V2.1** (id `v2-1`). The first V2 stays at `/DaoTower/v2/`.
- Call: the V3 plan is written as `docs/V3_PLAN.md` for outside review, in seven stages, each playable by itself. It proposes; it decides nothing. Every gap in the design is listed there as a question to ask the owner one at a time.
- Owner, 2026-12-18: V3 stage 1 builds floors in **two styles** to compare: natural floors with areas stamped in, and room-and-corridor floors. The owner picks after playing. Call: outdoor floors are natural and built places are rooms, at least one of each per land; the style is one word in the floor's data.
- Owner, 2026-12-18: V3's menus extend the game's own menu toolkit, not web-page menus, **on the condition it can be changed later without breaking things**. Call: menus only describe their contents, keep their own state, and act through the rules, so the toolkit file is the only thing a swap would rewrite.
- Call: the stage order in the V3 plan is taken as settled, because the review the owner handed over says to keep it.
- Owner, 2026-12-18: harder bosses means new attacks and more damage, guards that respawn at half health, more interesting patterns, and "bosses and enemies in different areas are different to fight". No more health. Call: "different areas" is read as both the five lands and the key areas inside a floor.
- Owner, 2026-12-18: **GO for V3 stage 1.**
- Call (stage 1): six kinds of key area (camp, ruined hall, shrine, nest, arena, vault). 8 on a land's first two floors, 6 on the later ones, none in a throne room. Every floor has exactly one arena and one vault, and the arena's champion holds the vault's key.
- Call (stage 1): which floors are rooms and which are natural: built places (capitals, palaces, cities, the war camp, the halls and library of the Spire) are rooms; wilds, outskirts, caves and marshes are natural. Changing one floor's style is one word in `src/data/floors.ts`.
- Call (stage 1): a sealed chest cannot be opened until its area is cleared, so you cannot grab it and run. The two loose chests off the roads are still free.
- Call (stage 1): an area counts as cleared when nothing of it is left alive, even if you lured its enemies out and killed them elsewhere.
- Call (stage 1): clearing an area gives experience worth about three kills and nothing else by itself: the reward is the chest, the shrine or the key. Resources come in stage 2; the spots for them are already in every area.
- Call (stage 1): "more damage" for guardians is +25%, on top of nothing else. Their guards come back once, at half health, the same number as at the start.
- Call (stage 1): each land's twist (burning ground, the dead rising, mobs, slowing venom, spells that follow) is a few numbers on the land in `src/data/floors.ts`. A guardian's shots carry its land's twist at half strength, because it throws so many.
- Call (stage 1): the undead that rise again give no experience, gems or drops the second time, so the twist cannot be farmed.
- Owner, 2026-12-18, after playing stage 1: "I want a way to roll gear" and "rolling with no seals should restore durabillity allowing you to fix stuff mid climb". Call: "gear" is read as robes and boots, which the furnace could not take before. They re-roll armour, a robe's stat, and the art; each can be sealed; same price rule and breakthrough chance as weapons.
- Call: the repair is for weapons too, costs nothing extra, and happens only when nothing at all is sealed. So mending a prized item means risking its rolls, or walking it to the blacksmith.
- Call: a robe or boots remembers its seals and breakthroughs as two optional fields on the item, so no save upgrade was needed.
- Owner, 2026-12-18: on the Black Spire "there was only one surface type I couldn't clearly tell was a wall and not a walk way". Call: taken to be the flat tops of solid rock on room floors, which looked like paving. Deep rock is now near-black on every tower floor. To confirm with the owner.
- Owner, 2026-12-18: **keep both floor styles**: "it's def better with variety". Question 2 of the V3 plan is settled.
- Owner, 2026-12-18: swords cut shots out of the air (option A), "but make sure it uses durability to do so otherwise I think it would become op". Then: "Make the chance of a sword eating a bullet based on the rarity, not a hard yes or no, higher tiers can do better. Like maybe we take the damage of the projectile against the damage of the sword and basically roll a dice. However a Heavenly sword against a regular mob attack should be like a 99% success rate." Call: chance = s² / (s² + 2.5) where s = (blade damage / shot damage) x (1 + 0.2 x rarity), between 3% and 99%. The hard tiers built first were taken out. "Heavenly" is read as the rarest tiers. All numbers are in `SWORD_CUT` in `src/data/balance.ts`.
- Owner, 2026-12-18: "if you time your sword swing at the moment of a melee attack it does a \"riposte\" which blocks the melee attack and does back 1.25x the regular sword damage." Call: the window is 0.2 s from the start of the swing; the enemy must be in front of you; it costs 0.6 durability; no stun and no parry chain, so a parry stays the better answer; unparryable blows cannot be riposted.
- Owner, 2026-12-18: a hidden shop and blacksmith on some floors: "Yeah you can add the hidden shop and blacksmith whenever." **Built 2026-12-18.**
- Call (hidden market): the smith and the merchant are together in one hidden place, not two. About one floor in three has one (each floor rolls by itself, from the world's seed, so a land can have none or several); never a throne room.
- Call (hidden market): it is not on the map until you walk in, but a floor that has one tells you so ("Forge smoke on the air"), so hunting for it is a choice and not blind luck. Change `HIDEOUT` in `src/data/areas.ts` to tune any of this.
- Call (hidden market): the smith charges 1.5x the town's price (convenience mid-climb; the furnace still mends for a re-roll). The merchant: 3 things, 3x the floor's luck, never the lowest tier and from one tier below to one tier above the best the floor can drop, at 2.2x worth (town: 1.6x). Also sells spare qi at the town's price.
- Call (hidden market): what you buy from the merchant lands in your hands and what it replaces drops at your feet, because storage cannot be reached from inside the tower.
- Call (hidden market): nothing new is saved. Its stock comes from the world's seed, so the same floor always sells the same things, and it is restocked whenever the floor is built again (as chests are refilled). No save upgrade.
- Call: buying or repairing on a tower floor no longer writes the save (the town still does). A save part way through a floor restarts the floor, so it would have let you keep what you bought and find it for sale again.
- Call: the automated test player got wedged on a chest corner on one floor once the layouts shifted. The map was fine (a person steps round); the test player now walks on if it has not moved for three seconds. Its tests were not loosened.
- Owner, 2026-12-18: **GO for V3 stage 2** ("Sure"). With it: monster blood potions dropped by guardians, to be planned into stage 2.
- Owner, 2026-12-18 (plan question 4): "The simple pack is fine for now." Stacks of gathered things and consumables only; weapons and armour keep their four slots and storage. The full inventory waits.
- Owner, 2026-12-18 (plan question 5): crafting happens at one workbench in the town ("A"). No craft spots inside the tower for now.
- Owner, 2026-12-18 (plan question 6): on death the pack follows the gear rule ("B"). Normal: you keep it. Hard: it is left where you died with your gear. Hardcore: the journey is over, so it is gone.
- Owner, 2026-12-18: **you can walk back down to a floor you already cleared, mid-climb** ("A"). As proposed by Claude: from a floor's arrival pad you return to the floor below; a floor you come back to has its guardian and its gatherable things again, but not its chests. Accepted risk: a guardian can be farmed (the owner: breaking a world is allowed).
- Owner, 2026-12-18 (blood potions): a potion's buff is a "theme buff" that "never goes away" (not a one-floor buff). Tier 2 potions are gated "behind something you can't do until you have the true monster ability", so tier 2 cannot be started before tier 1 is complete.
- Owner, 2026-12-18 (blood potions): the buff works everywhere. Each potion gives "a little stats" and "a big buff against demon kind" (its own land's enemies); after becoming a true monster "you get better stats and a worse buff". The same for all enemy types. "Eventually" it also changes resistances and weaknesses (not built now).
- Owner, 2026-12-18 (blood potions): the True Monster comes from drinking every one of that land's potions, in any order, at any time ("A"). Tier 2 "will be wither easter egg and/or crafting gated" (not decided which; not built yet).
- Owner, 2026-12-18 (blood potions): the True Monster ability is a power on a key: "a quick transformation, like an alt form. Demon form, undead form, magical form, etc etc".
- Owner, 2026-12-18 (blood potions): approved the five forms as a starting point (Demon form (hits set enemies on fire; +15% damage; healing 25% weaker), Undead form (hits heal, cannot drop below 1 health; +15% health; 10% slower), Orc form (bigger, kicks and melee hit much harder; +15% melee damage; 15% less qi), Spider form (much faster, leaves slowing webs; +10% speed; 10% less health), Magical form (ranged uses no qi, shots pierce; +20% qi; takes 10% more damage). Each lasts 10 seconds on a 60 second cooldown.) "we will need to buff the enemies to compensate. Lock the really good loot behind fights that need the buff, and the T1 lvl1 potion should give far less than the last T1 potion. Make sure it can still be cleared without potions". Maybe later: potions gated by stories.
- Owner, 2026-12-18 (blood potions): stronger enemies are "C" (a small boost everywhere, and awakened floors on the way back down); "the ones on the first run are hidden behind puzzles or similar".
- Call (stage 2): "every floor should have unique resoruces" is built as exactly one thing per floor, found only there (17 floors; throne rooms have none), plus one fruit per land from kicked scenery ("kicking demon trees should drop demon fruits"). Any tall scenery counts as a "tree", in every land. All of it is the table in `src/data/resources.ts`.
- Call (stage 2): gathering is E at a spot, with nothing to wait for and no tool needed. A spot gives 1 or 2. Spots are not locked while their area's enemies live: the enemies are the lock.
- Call (stage 2): the pack belongs to each player (not shared by the party), has no size limit yet, and is saved with the player. Save version 4; older saves gain an empty pack.
- Call (stage 2): on Hard the whole pack is left as one sack that never fades, not item by item.
- Call (stage 2): the belt holds a KIND of thing in each of 3 places (not a single item), fills itself when a place is empty, and is rearranged from the pack tab. Keys 1 to 3 only eat when no menu is open (menus use the number keys).
- Call (stage 2): raw fruit heals 10%; food 45%; qi fruits give might (+25% damage), swiftness (+20% speed) or iron skin (30% less damage) for 45 seconds. Recipes need only things from one land, and every gathered thing is used by exactly one recipe. All numbers are in `src/data/recipes.ts`.
- Call (stage 2): crafting is instant and free (no gems), at one workbench in the town (owner: "A"). Things in the pack cannot be sold yet.
- Call (stage 2, the way back down): you arrive at the START of the floor below, not at its portal (which stands in the guardian's room). The pad only works after you step 130 pixels away from it. "Not its chests" covers every chest, the ones in key areas too. Going home, or starting another land, forgets how far you had climbed. The first floor of a land has no way down (the "way out of a land" question is still open).
- Call (blood potions): "that land's kind" means every enemy on a floor of that land (enemies have no kind of their own yet). A whole land's blood is worth +8% damage against everything and +40% against its kind; shares grow with the square of the floor, so the first is far smaller than the last. The ruler's potion is one of the set. All in `src/data/blood.ts`.
- Call (blood potions): potions go through the pack and the belt like food, and stay as items (tier 2 will need to combine them). A true monster's own stats REPLACE its land's small all-round bonus; its kind bonus becomes +10%. "+20% qi" is one shot in six free; "15% less qi" is 15% of shots costing double. The transformation is on V: 10 seconds, 60 seconds of rest.
- Call (blood potions, "buff the enemies to compensate", "C"): +10% health and damage on everything in the tower; an awakened floor (walked back down to) is +60% health, +30% damage, guardian loot twice as lucky and capped one tier higher. The automated player still ascends on Normal with no potions.
- Owner, 2026-12-19 (what hides the hard fights of a first climb): "A) but throw in extra stuff too maybe pull some classic puzzles out of older games". A = a sealed side room opened by lighting braziers around the floor.
- Call (puzzle rooms): four puzzles, one per chamber, picked by the world's seed: braziers to find and light, chimes to repeat (a memory tune), rune tiles that flip their neighbours (lights out), and a stone that slides until something stops it. All are the general kinds of puzzle old games share, drawn and named for this game; none copies a particular game's room.
- Call (puzzle rooms): about one floor in three, rolled apart from the hidden market (a floor can have both). Optional: never needed to climb, not one of the floor's listed areas. Hidden from the map like the market, but the floor says one is there.
- Call (puzzle rooms): the warden is the land's biggest ordinary enemy as a champion, +2 levels, x2.5 health, x1.35 damage. Its chest: always gear, 3x a chest's luck, up to one tier above the floor's cap, 3x gems. All in `TRIAL`, `src/data/trials.ts`. The numbers are a first guess: the owner has not fought one.
- Call (puzzle rooms): nothing is saved (a floor is rebuilt when you come back, as before). On a floor walked back down to, the chamber is open and empty rather than a second free chest.
- Call (puzzle rooms): the puzzles are kept gentle (4 braziers shown on the map once seen, a 4-note tune that replays, runes 3 steps from solved, a 4-move stone that cannot get stuck). Harder versions are numbers in `TRIAL` or a new room picture.
- Owner, 2026-12-19 (how tier 2 is made): "A" = crafting: as a true monster, a land's tier 1 potion plus the thing found only on that floor, at the workbench.
- Call (tier 2): to have a tier 1 potion to craft with, a true monster's guardians leave their blood again. In practice that means walking back down the awakened floors from the ruler's room. A ruler's floor has nothing to gather, so its recipe takes the land's fruit.
- Call (tier 2): what it gives was not specified, so a first guess: it strengthens the form you already have (bonus doubled, +30% against its kind, form 10 s longer and ready 20 s sooner at the full set). No new form, no new drawback. `BLOOD2` in `src/data/blood.ts`. Save version 5; older saves load with none drunk.
- NOT built: resistances and weaknesses.
- Owner, 2026-12-19: "Kinda B just do some clean up, bug fixing, and whatever else you gotta do while I test" (B = the two small test tools: seeds and the test rules menu).
- Call (test rules): three of them, the three the owner named: lose nothing on death, enemy health (x0.5, x2, x4), loot (+1 or +2 tiers and luckier). Never saved, like GOD MODE. `TEST_RULES` in `src/data/balance.ts`, `src/sim/testrules.ts`.
- Call (seeds): the seed decides the world (land order, maps, markets, puzzle rooms), not how fights roll. A typed seed is 1 to 9 digits.
- Noted, not changed (2026-12-19): in a first life a land cannot be entered again once you have gone home from it, so its elder blood has to be gathered before you leave: beat the ruler, walk back down for the potions and finds, climb up again, then craft in town. After ascending, any land can be entered again. This is part of the open question about a way out of a land (plan question 22).
- Call (stage 1): a floor you are on is still not saved, so closing the browser mid-floor resets its areas. Only the count of areas cleared is kept, per life.

## Project

- Call: the main game link showed a short "not released yet, play the beta" page until the owner said to release. **V1 was released to the main link on 2026-12-18** ("push V1 to main"), and **V2 replaced it there the same day** ("push what we have to main"). V1 is kept at `/DaoTower/v1/`.
- Call: the feedback box from LOOT LOOT SPINN is kept in the code but switched off (it needs the owner's own form).
- Call: LOOT LOOT SPINN's code was copied from a fresh throwaway clone at its newest commit. The owner's existing folder and repo were not touched.
- Owner, 2026-12-19, after playing two lands: "the balance is bad, I find a red sword roll perfects and I just cut through everything"; "overworld was basically just for durability"; "the levels have more going on". Balance not changed yet: to be asked about.
- Owner, 2026-12-19: "if you take a potion for a new race you have to give up the entirety of the old one and there's a confirmation message the first time before you switch asking you to confirm". Built: one kind of blood at a time. Call: the question comes every time a drink would end another kind (so once per switch), and is answered by pressing the same belt key again within `BLOOD.askTime` (6 s), since the game does not stop for a belt key. Call: an old save holding several kinds keeps them until the next new potion is drunk.
- Owner, 2026-12-19, more from playing two lands: "Puzzles were good I did two of them (push a block, stand on light up tiles) but the fight rooms were WAY too small"; "things were kinda op and most weapons felt the same and with the sword I just ran into people holding it down and it usually worked out so I think we need to reword the idea of things that swing fast, frankly with how the game works im not sure they have a place"; the ogre form: "it was fine, didn't really notice what it did"; "Didnt see the hidden market"; "Gathered and didn't use anything"; the red sword was in the second land (the demon realm, they think); balance: "Idk about how to balance it".
- Built from that: the warden's room is 15 by 8 tiles inside (it was 11 by 4). On the rare crowded floor of rooms where it fits nowhere (about 1 in 50), the old small room is used so the floor still has its puzzle.
- Open, to ask one at a time: what replaces fast-swinging melee; balance of top-rarity gear; making forms noticeable; making the hidden market findable; giving gathered things a use the player feels.
- Owner, 2026-12-19, asked what a fast sword should become (A committed swings, B stamina, C none): "Why not both A and B. A is for big and medium swords, B works with the daggers." Built. Call: the spear counts as a medium sword. Call: a committed swing roots you fully but a dash escapes it; a 0.2 s early press is remembered. Call: damage per hit up and rate down a little, so on paper each does a bit less than before; nothing else about balance is changed yet.
- NOT built (the owner: "eventually"): Sword Intent folded into the swords as an ability charged by slashes; skills and abilities per weapon path. Written in `IDEAS_6.md`.
- Owner, 2026-12-19, asked how a form should make itself felt (A louder, B stronger): "A and B - not everything needs to be a big transformation but it should be obvious". Built: a flash, a banner saying what it does, a ring and a label while it lasts; every form's power raised (`FORM_POWER`). Call: only the orc changes size, as before.
- Owner, 2026-12-19, asked how the hidden market should be found (A a hint, B on the map, C more of them): "A." The hint already existed but sat at the end of a HUD line that often showed something else (the owner never saw a market). Built: the market's and the puzzle room's hints have their own coloured lines under the map, always shown, and the market's changes to "is close" within `HIDEOUT.smellNear` (18) tiles.
- Owner, 2026-12-19, asked when the parts loot and weapon levelling should happen (A next, B after stage 3, C a small piece now): "A I think in the interest of making the game fun, we do it sooner than later." So it comes before V3 stage 3. Its design questions are asked one at a time before building.
- Parts loot, question 1 (how many parts a weapon has: A three for every weapon, B three to five by size, C five). Owner, 2026-12-19: "A for now, in the future it should vary". So: three parts each, and the code must not assume three (a list of parts, any length).
- Parts loot, question 2 (what a level belongs to: A the kind of weapon, B the single weapon, C both). Owner, 2026-12-19: "C both you have your sword proficiency (general skill with a sword) and your sword affinity (skill with a particular sword). A low level sword to a master is instantly unlocked and a high level sword might not even swing for someone with too low a sword level (but that is a wayyy off content thing)". So: **proficiency** per kind of weapon, **affinity** per single weapon. Not to build yet: a weapon refusing someone whose proficiency is too low.
- Parts loot, question 3 (the elements: A the classic five, B one per land, C none yet). Owner, 2026-12-19: "B one per land however they should be made up of 1-2 classic elements that way when people have runs with completely different themes their elements still know how to interact". So: each land has its own named element, and each of those is made of one or two of metal, wood, water, fire, earth; how elements act on each other is worked out from the classic ones. Which classic elements each land's is made of: proposed to the owner, not yet answered.
- Parts loot, question 4 (the recipe: A two classic elements for every land, B change some, C not all lands need two). Owner, 2026-12-19: "C". Call (Claude's, a first guess in one table, shown to the owner): Demon = fire; Silk = wood; Death = earth + metal; Arcane = metal + water; Mire = water + wood.
- Parts loot, question 5 (what an element does: A matchups, B an effect each, C both). Owner, 2026-12-19: "C is both elements have effects that only trigger if the elemental damage exceeds the elemental resistance of the target". So: matchups by the classic cycle, and each element has an effect that only happens when the elemental damage of the hit is more than the target's resistance to that element. Enemies therefore need elemental resistances (this is the "resistances and weaknesses" the owner asked for on 2026-12-18).
- Parts loot, the order (A parts and the slot machine, B proficiency and affinity, C elements; Claude proposed B, A, C). Owner, 2026-12-19: "Yes do that order."
- Built (B): proficiency per kind, affinity per weapon, one skill per kind on C. Calls, all Claude's and all first guesses: practice comes from landed hits (1) and kills (+3); proficiency lasts the life, not across lives; milestones at 3 (the skill), 6 (ready sooner), 10 (hits harder); "a low level sword to a master is instantly unlocked" read as every 3 proficiency levels counting as one bond level on any weapon of the kind; the sword's skill is the "lunging slash" the owner named on 2026-12-18 as its alt fire; the key is C (F is already the second kick key). Save version 6.
- The owner asked for a research prompt on auto-balancing generated loot and enemies, for someone else to run (research only). Given in the conversation; no balance numbers were changed for it.
- Parts loot, question 6 (what spins when you re-roll: A one part at a time, B all three, C lock the reels you keep and spin the rest, the price by how many spin). Owner, 2026-12-19: "C".
- Parts, step 1 built (nothing visible): every weapon holds a list of parts, each with its own rarity that multiplies the stat lines it carries. Calls: blade/core carries damage, hilt/channel carries speed, handle/grip carries the third and fourth lines; the ranged names (core, channel, grip) are placeholders the owner has not been asked about; old weapons need no conversion.
- Parts loot, question 7 (the three parts of a ranged weapon: A core, channel, grip for all; B named per weapon; C one set for everything). Owner, 2026-12-19: "A for now but make a note to change that later to B with content updates". So: core, channel, grip now; per-weapon part names (a bow's limb, string, grip...) are to come with later content.
- Parts loot, question 8 (how a weapon of mixed parts is shown: A by its best part, B by its average, C by its blade). Owner, 2026-12-19: "B". Built (parts, step 2): a found weapon rolls each part's rarity on its own (same luck and floor cap as before, for each part); it is named and coloured by the average of its parts (a half rounds up); three small bars by its name show each part's colour, in the order blade, hilt, handle (core, channel, grip). Weapons from shops and the starting weapon are still all one rarity. Effect on balance, not tuned: a weapon whose every part is top rarity is now much rarer than a top-rarity weapon was.
- Parts loot, question 9 (what happens to the furnace's other jobs: A the machine replaces the furnace for weapons only, locking replaces sealing, a breakthrough is the jackpot, repair stays, robes and boots keep the old screen; B the machine replaces everything; C keep both). Owner, 2026-12-19: "A as long as it doesn't block anything off for later". It does not: robes and boots stay on the old furnace screen until they have parts of their own, and can move to the machine then.
- Built (parts, step 3, rules only, no screen yet): `src/sim/machine.ts`, `MACHINE` in `src/data/machine.ts`, the `spin` action at the furnace. Calls, all first guesses: a spinning part re-rolls the stat lines it carries and its share of the inscriptions (slot i belongs to part i modulo the number of parts); up chance 16% falling 20% a tier; down chance 1% plus 3% for each recent pull of that part, at most 35%; 15 landed hits forget one pull; a reel costs a third of the old refining price at its part's rarity; the jackpot (every reel spinning, every one up) is a breakthrough; a pull with nothing locked mends the weapon. The cost of a pull was not asked: flagged to the owner.
- The machine, what next (A motion, B pictures on the tiles, C a bigger win moment). Owner, 2026-12-19: "A". Built: each reel is a strip rolling downward, fast as a blur, slowing over the last 0.6 s and settling with a small bounce; reels stop 0.7 s apart. B and C not built.
- Play feedback 2026-12-20, question 1 (feeding a spare weapon to the machine: A it pays for pulls, B it gives up a part, C both). Owner, 2026-12-20, answered with a new piece instead: "We need a more 'slot' like feature where you have a bar that charges from cold to hot and each pull heats it up a little, at full it gives a much higher chance of a 'feature' like in real slots, and paying in with a valuable weapon should boost that meter. It should also be harder to build for higher tier weapons." So: a fed weapon heats the bar, more for a more valuable one. **Not answered yet:** what the "feature" is; whether a fed weapon can also give up a part (B); where spare weapons are carried. Nothing built.
- Play feedback 2026-12-20, question 2 (what the feature gives: A a run of free pulls, B a sure upgrade on a reel you pick, C a bonus reel of prizes). Owner, 2026-12-20, in their own shape: "The feature should give you the chance to upgrade the part, regular spins should just give you stats, each time you spin it re rolls the stats for that part and when a feature triggers we see a more traditional slot machine screen where a certain reel causes one or all of the parts to upgrade. I'm trying to build a system so fun it's addictive!" So: **a regular spin only re-rolls the stats of the parts that spin; tiers change in the feature**, which is its own screen of reels where a certain result upgrades one part or all of them. This replaces the rule built on 2026-12-19 (a regular spin could move a part up or down a tier). **Not answered yet:** where the risk of a part dropping a tier now lives (the owner, same day: "roll a part above gold should have a higher chance of regressing"). Nothing built.
- Play feedback 2026-12-20, question 3 (where the risk of a part dropping a tier lives: A in regular spins, B in the feature, C nowhere). Owner, 2026-12-20, a fourth way: "Maybe part of what you pay with is durability and if you hit 0 durability there's a chance for each part to downgrade". So: **a spin costs durability as well as gems, and reaching 0 durability gives each part a chance to drop a tier** (higher above Gold, by the owner's earlier words). This replaces the 2026-12-19 rule of a down chance that grew with each pull and shrank with hits landed. It also means a spin can no longer mend the weapon (today a refining with nothing sealed repairs): mending is left to the blacksmith and the hidden smith. **Not answered yet:** whether this counts only at the machine or whenever the weapon reaches 0 (fighting, dying). Nothing built.
- Play feedback 2026-12-20, question 4 (parts risk dropping a tier: A only when a spin takes the weapon to 0 durability, B whenever it reaches 0, by spinning, fighting or dying). Owner, 2026-12-20: "Let's do A for now". So a weapon broken in a fight or by a death stays as today (half damage until mended, parts safe). Nothing built.
- Play feedback 2026-12-20, question 5 (where spare weapons live: A a weapons part of the pack with a limit, B only the two slots and the ground, C town storage only). Owner, 2026-12-20: "A". So: extra weapons go into the pack (a first guess of six), cannot be fought with from there, can be swapped into the hands or fed to a machine, and follow the pack's rule on death. Nothing built.
- Play feedback 2026-12-20, question 6 (can a fed weapon give up a part: A no, B yes, one part moved onto your weapon). Owner, 2026-12-20, a third way: "The fed weapon can give affinities and preferences. If you feed it a red ice element weapon you're more like to get red ice element part." So: **no part is moved; what you feed tilts what the machine gives**, toward the fed weapon's tier and (once elements exist) its element. A fed weapon therefore does two things: heats the bar and leaves a preference. **Not answered yet:** what a preference for a tier does to a part below that tier. Nothing built.
- Play feedback 2026-12-20, question 7 (what a preference for Red does for a Blue part: A makes its one-tier climb more likely, B lets it jump to Red). Owner, 2026-12-20: "It ups the odds of red parts but not just generally better rolls that includes for when your weapon is already higher than red". So: **a preference is for that exact tier, not luck in general.** Feeding Red makes Red results more likely and does nothing to help a part past Red (it crowds better results out). Claude's reading, to be shown to the owner in the first build, not yet confirmed: the feature's reels land on tiers; a part takes the tier landed when it is higher than its own (so it can rise more than one tier at once) and is unchanged otherwise, since tiers drop only at 0 durability (question 4). Nothing built.
- Play feedback 2026-12-20, question 8 (what a trait's rarity changes: A how strong it is, B which trait it is, C both). Owner, 2026-12-20: "C both, I want to add split shot, double shot, a shot that pierces everything including walls (makes swords fire a small beam on every swing), etc. in the future skills / spells will be built the same way and will have things like time slow and reversal as legendary spell effects/traits. Some things might as well just be upgraded versions of existing traits but we can rename them for impact and give them a higher rarity". So: traits have tiers; some traits exist only at high tiers; a stronger version of a plain trait can carry its own name. Wanted as new traits: split shot, double shot, a shot that pierces everything including walls (on a sword: a small beam with every swing). Skills and spells built the same way, with time slow and reversal as legendary effects, are for later. Nothing built.
- Play feedback 2026-12-20, question 9 (awareness, how it is switched on: A hold a key, B automatic when standing still, C a key that toggles). Owner, 2026-12-20: "A". So: stand still, hold the key, and the view pulls out, further at higher levels; letting go, moving or attacking snaps it back. Nothing built.
- Play feedback 2026-12-20, question 10 (guarded resource spots: A a rich guarded spot on about one floor in two, the scattered spots stay; B every spot guarded; C leave gathering as it is). Owner, 2026-12-20: "A". Nothing built.
- Play feedback 2026-12-20, question 11 (how you meet the teaching in the world: A writings beside the things they explain, B people in town, C both). Owner, 2026-12-20: "C". Claude's plan, told to the owner with the question and not objected to: a "Book of the Dao" on the pause screen, a page per subject, words that name another subject are links, and clicking any weapon, robe or boots opens its own page (its skill, what each proficiency level unlocks, its parts and traits); tablets and townsfolk open the same pages. Nothing built.
- Calls made while planning the above, all first guesses to show the owner: awareness is on **Z** (F, R, C, V, G, Q, E, M, T and K are taken); six spare weapons in the pack; a tree shows its fruit and always drops it when kicked, and 40% of trees have fruit (the same yield as before).
- Outside code review, 2026-12-20 (`docs/reviews/2026-12-20-outside-review.md`). Fable checked its ten bugs against the code: all real. Owner, 2026-12-20, on who fixes them: "Write up what it can do" (Opus), after Fable said Opus could handle most of the ten and the housekeeping. So nine of them (with the numbers for the Handle and Grip fix chosen by Fable) are tasks 14 to 22 in `docs/HANDOFF_TASKS.md`, with housekeeping as 23 to 25, all for Opus; Fable reviews after; the machine's screen (bug 5) waits for the machine's second version.
- Calls made by Fable while writing those tasks, all for the owner to see: (a) a better Handle or Grip adds reach (15% of the part's rarity bonus), knockback (25%) and quicker recharge (25%): first guesses, in `GEAR_TUNING` once built; (b) a Fire Lotus blast practises the weapon and drains life once per blast, not once per enemy; (c) a save with an unknown trait keeps the weapon and empties that slot (the review suggested refusing it, which would lose the weapon); (d) an echo's bond is **not** reset and champions on revisited floors are **not** changed: both are questions for the owner (`docs/HANDOFF_TASKS.md` Part 2, questions 7 and 8).
- Built 2026-12-21 (task 16, Opus): call (b) above. A Fire Lotus blast hurts every enemy in it with the lotus's crit bonus (Insight), and **once per blast** that hurt anyone it practises the weapon (proficiency and bond, counted as a kill if any of them died) and Life Drain heals. For the owner to see: once a blast, not once an enemy, is Fable's call. A parried shot that explodes still has no crit bonus and no life drain, as before.
- Built 2026-12-21 (task 17, Opus): call (a) above, with Fable's numbers exactly. A melee weapon's Handle: reach times 1 + 0.15 x (its rarity's statMult - 1), knockback times 1 + 0.25 x the same; a ranged weapon's Grip: recharge time divided by 1 + 0.25 x the same. Gold: reach +11%, knockback +19%, recharge 16% quicker; Dark Matter: +32%, +53%, 34% quicker. Grey: no change. They are `handleReach`, `handleForce` and `gripRecharge` in `GEAR_TUNING` (`src/data/weapons.ts`; the task said balance.ts, but GEAR_TUNING lives in weapons.ts). First guesses for the owner to tune. A weapon from before parts (no `parts`) reads every line at its own rarity, so old weapons above Grey got this help too.
- Built 2026-12-21 (tasks 18 to 22, Opus; calls checked by Fable the same day). **Demon Form's fire:** the task said the burn should hurt "with that player"; that would have lit the fire again on every tick while transformed (it never went out) and given each tick the player's damage bonuses. So the fire hurts as before, with no bonuses, and only the **kill** goes to whoever lit it (their kill count, Battle Momentum, Fortune's gems). **Echo:** a weapon of parts is as rare as its weakened parts average; where a part was already Grey or Blue it cannot drop two whole tiers, so such an echo can end up one tier below the original instead of two. **A floor walked back down to:** its vault stands open and cleared and pays nothing; its other areas (camps, the arena, ambushes, shrines) fill up again and pay their clear XP again, as before: whether they should, and what its champions count for, is the owner's (Part 2, question 8). **A save with an inscription the game does not know:** the slot is emptied and kept, the weapon and the save are kept (the outside review suggested refusing such a save).
- Optional content, 2026-12-21. The owner, before playing: "I have a feeling that I'm going to miss most of the optional content": the game is easy enough without it, nothing pushes you toward it, and it gives nothing you need right now; "Is there anything we can do pre my play test ... without just adding a fetch quest to each floor? I want it to feel fun and natural"; "let me know if there's any quick changes we can make ... and do them". **Built the same day (Fable), words only, no number changed:** a second line under the [E] prompt says what a gathered thing makes, when the workbench can make something, and what a floor still holds when you stand at the way up; a shrine's and an arena's hint say what they give. **Not built, because each changes how hard or how generous the game is and is the owner's to choose** (asked one at a time, `docs/HANDOFF_TASKS.md` Part 2, questions 10 to 13): a guardian that is stronger for every area of its floor left uncleared; something made from gathered things that mends gear in the tower; where a new life starts once the overworld teaches; the path of ascension. For this play test the owner can already feel a harder game with the test rule "enemy health x2" on the pause screen.
- Where the card of a thing on the ground goes, 2026-12-21 (task 30: under the map and beside it there is no room). Asked: A the left side of the screen, under your health and above your weapon, the map stays whole; B where it was, hiding the lines under the map; C where it was, hiding the map. Owner, 2026-12-21: "A". Built the same day (`src/game/hud.ts`).
