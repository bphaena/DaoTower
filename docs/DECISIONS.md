# Decisions

Every default and judgment call Claude made, one line each, so the owner can review and change them.
Nothing here is final. "Default" means the brief listed it as a default; "Call" means Claude had to pick something.
Each one is a number or a table entry in `src/data/` unless noted, so changing it is cheap.

## Open questions from the brief (all used their listed default; to be asked one at a time now that V1 is playable)

| # | Question | What V1 does | Asked? |
|---|---|---|---|
| Q1 | Segment order | Demons first, Undead second | **Answered 2026-12-17:** "It should be random ig? Idk we're gonna build more." Leaning random, not firm. V1 stays in fixed order; random order is planned with V2's five themes (it needs enemy strength to follow the position in the climb instead of the theme) |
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
| Q13 | The house | Not in V1 | not yet |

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

## Project

- Call: the main game link shows a short "not released yet, play the beta" page until the owner says "release it" for the first time.
- Call: the feedback box from LOOT LOOT SPINN is kept in the code but switched off (it needs the owner's own form).
- Call: LOOT LOOT SPINN's code was copied from a fresh throwaway clone at its newest commit. The owner's existing folder and repo were not touched.
