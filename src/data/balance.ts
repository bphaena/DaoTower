// All general balance numbers in one place. Every number here is a tuning knob.

export const TILE = 48; // world pixels per map tile

export const PLAYER = {
  maxHp: 100,
  speed: 190,
  radius: 13,
  hurtInvuln: 0.5,
  startGems: 100,
  startWeapon: 'dart', // a Grey Spirit Dart; the second slot starts empty (= bare fists)
  baseCritChance: 0.05,
  critMult: 2.5,
  pickupRadius: 26,
  magnetRadius: 110,
  interactRadius: 70,
  respawnInvuln: 2, // seconds of safety after coming back from a death
};

// One overall dial. 1 = as designed. Raise or lower these to make the whole game harder or easier.
export const TUNING = {
  enemyHp: 1.1, // owner, 2026-12-18: a little stronger everywhere, to make up for monster blood
  bossHp: 2, // guardians and rulers have this much more health on top (owner, 2026-12-18: "about 2x")
  enemyDamage: 1.1,
  bossDamage: 1.25, // guardians and rulers hit this much harder (owner, 2026-12-18: harder bosses, but no more health)
  enemySpeed: 1,
};

// THE FIRST FLOORS (owner, 2026-12-22, archive N100: "first floors were too easy"). Enemies of the lowest levels have
// this much more health and hit this much harder; it fades level by level and is gone at `levels`, so the climb still
// gets harder every floor and the later lands are as they were. Fable's first guess.
export const EARLY = { hp: 0.4, damage: 0.3, levels: 6 };
/** What the first floors add at this enemy level: 1 + amount at level 1, down to 1 at EARLY.levels and above. */
export const earlyMult = (level: number, amount: number): number => 1 + amount * Math.max(0, 1 - (Math.max(1, level) - 1) / (EARLY.levels - 1));

// D41 — the difficulty box, chosen when a journey starts. It decides what dying costs.
export type DifficultyId = 'normal' | 'hard' | 'hardcore';
export interface DifficultyDef {
  id: DifficultyId;
  name: string;
  blurb: string; // one line for the title screen
  detail: string[];
  color: number;
  onDeath: 'wear' | 'drop' | 'permadeath';
  durabilityLoss: number; // durability points every carried weapon loses on death (wear and drop)
}
export const DIFFICULTIES: Record<DifficultyId, DifficultyDef> = {
  normal: {
    id: 'normal', name: 'NORMAL', blurb: 'Death wears your gear down.', color: 0x35d455, onDeath: 'wear', durabilityLoss: 40,
    detail: ['When you die you wake at the start', 'of the floor. Every weapon you carry', 'takes heavy durability damage.', 'The blacksmith repairs it for gems.'],
  },
  hard: {
    id: 'hard', name: 'HARD', blurb: 'Death makes you drop everything.', color: 0xffa23e, onDeath: 'drop', durabilityLoss: 30,
    detail: ['When you die you wake at the start', 'of the floor with empty hands. Your', 'gear lies where you fell, damaged.', 'Go back and get it with fists and legs.'],
  },
  hardcore: {
    id: 'hardcore', name: 'HARDCORE', blurb: 'Death is the end.', color: 0xff3b3b, onDeath: 'permadeath', durabilityLoss: 0,
    detail: ['Permadeath. One life.', 'When you die the journey is over', 'and its save is gone for good.', ''],
  },
};
// A floor of the tower that was fought on is full again this many days after you left it (the owner, archive N124:
// the Tower's enemies come back over "months", read as 1 to 2 seasons; approved N126). The rules: src/sim/refill.ts.
export const REFILL = {
  days: 30,
};

export const DEATH = {
  delay: 1.6, // seconds between the last player falling and what happens next
};

// Shift: a quick dash. You cannot be hurt while dashing.
// Walking into the very corner of a wall: if stepping sideways by up to this many pixels would clear it, you slide round.
export const MOVE = { cornerNudge: 12 };

/** The Tower's law (the owner, archive N141): it admits this many cultivators at a time. Players, and from Phase 4 companions; a summoned skeleton is not one (src/sim/towerlaw.ts). */
export const TOWER = { partyMost: 3 };
/** A CLICK WITH THE WEAPON PUT UP (src/sim/reach.ts): how near the pointer must be to one of the place's people, and to a thing, to mean it; and how much further than E a click reaches from where you stand. Pixels. */
export const REACH = { body: 26, thing: 72, slack: 30 };

export const DASH = {
  speed: 660,
  time: 0.15,
  cooldown: 0.8,
  invuln: 0.2,
};

// Space: parry. Press it just before a hit lands.
// What a blade does besides hitting (owner, 2026-12-18: swords get almost no time to parry).
//
// CUTTING: a blade in mid-swing can cut enemy shots out of the air. The shot is destroyed, not sent back: that stays
// the reward for a real parry. It is a roll of the dice, the blade's hit against the shot's:
//   strength = (blade damage / shot damage) x (1 + perRarity x the blade's rarity)
//   chance   = strength^power / (strength^power + even), kept between min and max
// So a Grey sword cuts most of what the first floors throw, almost none of what the last ruler throws, and the
// rarest blades cut ordinary enemies' shots 99 times in 100. Each shot cut costs the blade durability.
//
// RIPOSTE: swing just as an enemy's melee blow lands, with the enemy in front of you, and the blow is turned aside
// and the enemy takes the swing again, harder.
export const SWORD_CUT = {
  wear: 0.6, // durability lost for each shot cut (about ten swings' worth)
  reach: 12, // pixels past the blade's reach that still count
  power: 2, even: 2.5, perRarity: 0.2,
  min: 0.03, max: 0.99,
  riposteWindow: 0.2, // seconds after a swing starts in which it turns a melee blow aside
  riposteDamage: 1.25, // times the blade's usual hit
  riposteWear: 0.6,
};

export const PARRY = {
  window: 0.2, // seconds the parry is "up" after pressing
  cooldown: 0.6, // wait after a parry that caught nothing
  radius: 46, // shots this close are caught
  successInvuln: 0.35,
  reflectSpeedMult: 1.7, // a caught shot flies back this much faster...
  // What a parry gives back: the FIRST shot a press catches returns its own damage, or one hit of your weapon
  // if that is more, times your PARRY CHAIN. Every other shot caught by the same press returns only its own
  // damage. The chain starts at 1 and grows with every parry in a row.
  chainStart: 1,
  chainStep: 0.5, // added by each parry that catches something
  chainMax: 3,
  chainCooldown: 0.25, // after a parry that caught something, this long before the next press (so mashing cannot ride one burst up the chain)
  chainTime: 6, // seconds without a parry before the chain is lost. A parry that catches nothing loses it at once
  stunTime: 1.7, // a parried melee attacker is stunned this long
  bossStunTime: 0.9,
  stunnedDamageTaken: 1.5, // stunned enemies take this much more damage
  // parrying a melee hit also hurts the attacker: one hit of your weapon x your parry chain
};

export const WEAPON_SLOTS = {
  switchTime: 0.25, // seconds before the other weapon can attack
};

// D39 — "fists" and "legs". Fists are what you fight with when the slot in your hands is empty.
// Legs are a kick on right click that is always there, whatever you are holding.
// Both get stronger with your cultivation level, never break and use no qi.
export const UNARMED = {
  fists: { damage: 10, rate: 3.4, range: 48, arc: 1.7, knockback: 70 },
  kick: { damage: 20, cooldown: 0.75, range: 60, arc: 1.3, knockback: 380, stun: 0.35 },
  damagePerLevel: 0.1, // what the body grows by for each cultivation level above 1: all of it for a punch or a kick, a share of it for a weapon or an art (SUMS in src/data/skilltable.ts)
};

export const DEBUFFS = {
  slowMult: 0.6, // SLOWED: move speed
  weakMult: 0.6, // WEAKENED: damage you deal
  slowTime: 2.5,
  weakTime: 6,
};

// Battle momentum: every kill heals a little and stacks a short speed / attack-rate boost.
export const KILL_REWARD = {
  heal: 2,
  boostTime: 4,
  speedBonus: 0.2,
  fireRateBonus: 0.25,
  maxStacks: 3,
};

// Q8 — cultivation level. Rises from kills and boss clears; each level is a small, permanent gain.
export const CULTIVATION = {
  xpBase: 60, // xp needed to go from level 1 to 2
  xpGrowth: 1.2, // each level needs this much more than the one before
  hpPerLevel: 6,
  xpPerEnemyLevel: 0.25, // an enemy gives this much more xp per level above 1
  stagesPerRealm: 3,
  realms: ['Mortal', 'Qi Gathering', 'Foundation', 'Core Formation', 'Nascent Soul', 'Spirit Severing', 'Dao Seeking', 'Immortal Ascension'],
};

// D43 — gems, the currency. Dropped gems come in these sizes (value, colour).
export const GEM_DENOMS = [
  { value: 1, name: 'Sliver of jade', color: 0x8fe0a8 },
  { value: 5, name: 'Jade', color: 0x35d455 },
  { value: 25, name: 'Sapphire', color: 0x4a8cff },
  { value: 100, name: 'Ruby', color: 0xff3b5a },
  { value: 500, name: 'Amethyst', color: 0xb04dff },
  { value: 1000, name: 'Sun stone', color: 0xffd23e },
];

// SPARE WEAPONS (owner, 2026-12-20 and 2026-12-21): carried in the pack, not fought with. First guesses.
export const SPARES = {
  max: 6, // how many fit
  hold: 0.45, // seconds: E held this long on a weapon on the ground swaps it into your hand; let go sooner and it goes into the pack
};

export const DROPS = {
  qiChance: 0.2, // a qi orb (refills ranged weapons)
  healthChance: 0.06,
  healthAmount: 15,
  gearChance: 0.03,
  armorShare: 0.35, // how many gear drops are robes or boots instead of weapons
  // the rarest tiers only turn up higher in the climb: floor levels 1-3 give up to Orange, then one more tier every 3 floors
  rarityCapBase: 2, rarityCapEvery: 3,
  luckPerLevel: 0.08, // drops get a little luckier with every floor climbed
  // treasure chests
  chestGems: 60, chestGemsPerLevel: 0.25, chestGearChance: 0.6, chestLuck: 2,
  guardianLuck: 2.5, // a floor guardian's weapon drop is this much luckier
  rulerLuck: 5, // a segment ruler's weapon drop
  rulerExtraGear: 1, // rulers leave this many extra weapons
  pickupLife: 40,
  // weapons, robes and boots on the ground slide apart until they lie this far from each other (owner, 2026-12-21:
  // "loot spreads out on the ground"), so each can be picked up by itself. E reaches 44.
  itemSpread: 60, spreadSpeed: 160,
  // guardian rooms: if a player in the fight has no spare qi, a qi orb appears this often so the fight can't dead-end
  mercyQiEvery: 8,
  qiOrbCharges: 2, // a qi orb is worth this many full charges
  // With no spare qi at all you can still recharge by drawing qi from the air: free, but this many times slower
  drawQiMult: 3,
};

// Enemies are finite: they are placed in the floor's key areas when it is built (src/data/areas.ts).
export const POPULATION = {
  minDistFromSpawn: 700, // no wanderer closer than this to where you arrive
  aggroRange: 430, // an idle enemy notices a player this close
  alertRange: 260, // ...and wakes its friends within this distance
  wanderRadius: 44,
  eliteChance: 0.2, // chance a pack member is one level higher
};

// D9 — the overworld's services.
export const TOWN = {
  healPricePerHp: 0.5, // healer: gems per missing health point
  qiPrice: 30, // shop: a qi refill for both weapons...
  qiCharges: 3, // ...worth this many full charges each
  repairPricePerPoint: 0.8, // blacksmith: gems per missing durability point...
  repairRarityMult: 0.35, // ...plus this much per rarity tier
  storageSlots: 12,
  shopPriceMult: 1.6, // shop price = the weapon's gem value x this
  // Q11 — the shop's stock improves each time a segment is cleared: [number of weapons, luck]
  shopTiers: [{ count: 3, luck: 1 }, { count: 3, luck: 2 }, { count: 4, luck: 3 }, { count: 4, luck: 4.5 }, { count: 5, luck: 6 }, { count: 5, luck: 8 }],
  shopArmor: 2, // robes or boots for sale as well
};

// The test rules on the pause screen (src/sim/testrules.ts): what each dial can be turned to. The first is the game as it is meant to be.
export const TEST_RULES = {
  enemyHp: [1, 0.5, 2, 4], // enemy health, times this
  loot: [0, 1, 2], // drops may be this many rarity tiers above what the floor allows...
  time: [1, 3, 10, 30, 120, 0.5], // the world's clock runs this many times as fast (src/sim/clock.ts)
  lootLuckPerTier: 2, // ...and are this much luckier again for each of those tiers
  gems: 1000, // one click of the pause screen's gems button gives this many (owner, 2026-12-25, archive N137)...
  gemsMost: 9999999, // ...up to this many in the purse
};

// Saving (browser for now; a server in V4). Bump `version` when the save's shape changes and add a step in src/sim/save.ts.
export const SAVE = {
  version: 15,
  maxRecords: 200,
};

// V3 stage 2 — the way back down: the arrival pad works once you have walked this far from it (pixels).
export const WAY_DOWN = { stepAway: 130 };

// AWARENESS (owner, 2026-12-20: "an option to zoom out around you character (call it awareness or perception) that
// scales with level and zooms you back in if you move"; a held key). Hold the key while standing still and not
// attacking, and the view pulls out. Only what you see changes: enemies notice you from as far as ever.
export const AWARENESS = {
  base: 1.15, // how much more of the world you see at level 1 (1.15 = 15% wider and taller)...
  perLevel: 0.03, // ...plus this for every level above the first...
  max: 2, // ...never more than twice as far
  pullOut: 0.15, // seconds: how quickly the view pulls out (it has nearly settled after about three times this)
  snapBack: 0.04, // seconds: how quickly it comes back when you move, attack, dash, are hit or let go
};
