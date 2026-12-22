// Weapon bases and traits. All balance numbers live here.
// Each base is built to PLAY differently, not just have different numbers.
//
// D39: the ranged ones are LOOT LOOT SPINN's guns reskinned as spirit weapons. They hold "qi"
// instead of bullets (Q6): a charge of qi, spare qi, and a recharge when the charge runs dry.
// The melee ones (melee: {...}) swing in an arc in front of you, and use no qi.

// How melee is swung (owner, 2026-12-19: "with the sword I just ran into people holding it down and it usually
// worked out"; committed swings "for big and medium swords", stamina "with the daggers").
export const MELEE = {
  buffer: 0.2, // a press a moment too early still swings, this many seconds later at most
  rootMove: 0, // how much of your walking speed is left during a committed swing (a dash still gets you out)
  staminaDelay: 0.5, // stamina starts coming back this long after the last swing...
  staminaRegen: 0.7, // ...at this much of the bar a second
  windedUntil: 0.5, // swung until it ran out: no swinging until this much is back
};

export interface WeaponBase {
  id: string;
  name: string;
  blurb: string; // one line on how it plays
  damage: number; // per hit
  fireRate: number; // attacks (or volleys) per second
  magSize: number; // qi charges (ranged). For melee it only sets how fast the weapon wears
  reloadTime: number; // seconds to recharge
  pellets: number; // shots per attack
  spread: number; // radians of random spread
  bulletSpeed: number;
  range: number; // seconds a shot flies before it fades
  startReserve: number; // spare qi a fresh one comes with
  dropWeight: number;
  shot: string; // which picture its shots use (proj_<shot>)
  // --- what makes it different
  pierce?: number; // enemies a shot passes through
  bounces?: number; // wall bounces
  knockback?: number; // how hard a hit shoves the enemy back
  critBonus?: number;
  burst?: { count: number; gap: number }; // one press fires several shots
  bloom?: { perShot: number; max: number; recover: number }; // spread that grows while you hold the button
  explode?: { radius: number }; // the shot blows up where it lands
  charge?: { time: number; minMult: number }; // hold to charge, release to fire
  bulletRadius?: number;
  // reach in pixels, and how wide the swing is in radians. `root`: one press is one swing, and it holds you still
  // for this many seconds (the committed swings of swords). `stamina`: holding the button keeps swinging, but
  // each swing costs this share of your stamina (daggers). See MELEE below.
  melee?: { range: number; arc: number; root?: number; stamina?: number };
}

export const WEAPON_BASES: Record<string, WeaponBase> = {
  // ------------------------------------------------------------------ spirit weapons (ranged)
  dart: {
    id: 'dart', name: 'Spirit Dart', blurb: 'Flying needles of qi. Steady, accurate, quick to recharge. Extra crit chance.',
    damage: 13, fireRate: 4.5, magSize: 12, reloadTime: 1.0, pellets: 1, spread: 0.03, bulletSpeed: 760, range: 1.0, startReserve: 144, dropWeight: 4, critBonus: 0.1, shot: 'dart',
  },
  seal: {
    id: 'seal', name: 'Thunder Seal', blurb: 'Slow, heavy thunderbolts that punch through one enemy and shove them back.',
    damage: 34, fireRate: 1.7, magSize: 6, reloadTime: 1.6, pellets: 1, spread: 0.01, bulletSpeed: 900, range: 1.0, startReserve: 54, dropWeight: 3, pierce: 1, knockback: 160, shot: 'thunder',
  },
  needles: {
    id: 'needles', name: 'Needle Storm', blurb: 'A stream of needles. Short range, and it gets wilder the longer you hold it.',
    damage: 6, fireRate: 12, magSize: 32, reloadTime: 1.5, pellets: 1, spread: 0.04, bulletSpeed: 700, range: 0.55, startReserve: 256, dropWeight: 3, bloom: { perShot: 0.022, max: 0.3, recover: 0.5 }, shot: 'needle',
  },
  breath: {
    id: 'breath', name: "Dragon's Breath Gourd", blurb: 'Seven embers in a cone. Brutal up close with a big shove, useless far away.',
    damage: 8, fireRate: 1.3, magSize: 5, reloadTime: 1.9, pellets: 7, spread: 0.34, bulletSpeed: 640, range: 0.33, startReserve: 40, dropWeight: 3, knockback: 90, shot: 'ember',
  },
  bow: {
    id: 'bow', name: 'Spirit Bow', blurb: 'Each pull looses a tight volley of three arrows. Long range.',
    damage: 11, fireRate: 1.9, magSize: 24, reloadTime: 1.7, pellets: 1, spread: 0.012, bulletSpeed: 1000, range: 1.2, startReserve: 144, dropWeight: 3, burst: { count: 3, gap: 0.07 }, shot: 'arrow',
  },
  lotus: {
    id: 'lotus', name: 'Fire Lotus', blurb: 'Throws a slow burning lotus that bursts and hits everything nearby.',
    damage: 38, fireRate: 0.9, magSize: 3, reloadTime: 2.2, pellets: 1, spread: 0.02, bulletSpeed: 430, range: 0.85, startReserve: 21, dropWeight: 2, explode: { radius: 84 }, bulletRadius: 7, shot: 'lotus',
  },
  talisman: {
    id: 'talisman', name: 'Flying Talismans', blurb: 'Paper talismans that bounce off walls twice and cut through one enemy.',
    damage: 9, fireRate: 5.5, magSize: 20, reloadTime: 1.3, pellets: 1, spread: 0.09, bulletSpeed: 560, range: 1.7, startReserve: 160, dropWeight: 2, bounces: 2, pierce: 1, shot: 'talisman',
  },
  intent: {
    id: 'intent', name: 'Sword Intent', blurb: 'HOLD to gather intent, RELEASE a blade of qi through everything in its path.',
    damage: 75, fireRate: 1.4, magSize: 4, reloadTime: 2.0, pellets: 1, spread: 0, bulletSpeed: 1700, range: 0.6, startReserve: 28, dropWeight: 2, pierce: 99, charge: { time: 0.8, minMult: 0.25 }, bulletRadius: 7, shot: 'intent',
  },
  // ------------------------------------------------------------------ swords and other melee (no qi)
  sword: {
    id: 'sword', name: 'Iron Sword', blurb: 'A straight sword. One press, one clean cut in a wide arc. Extra crit chance.',
    damage: 30, fireRate: 2.0, magSize: 12, reloadTime: 0, pellets: 1, spread: 0, bulletSpeed: 0, range: 0, startReserve: 0, dropWeight: 3, critBonus: 0.08, knockback: 60, shot: '', melee: { range: 74, arc: 1.9, root: 0.18 },
  },
  saber: {
    id: 'saber', name: 'Great Saber', blurb: 'Slow and heavy. One press, one huge sweeping cut that throws enemies back.',
    damage: 70, fireRate: 1.0, magSize: 6, reloadTime: 0, pellets: 1, spread: 0, bulletSpeed: 0, range: 0, startReserve: 0, dropWeight: 2, knockback: 260, shot: '', melee: { range: 92, arc: 2.5, root: 0.32 },
  },
  spear: {
    id: 'spear', name: 'Spear', blurb: 'One press, one long thrust in a narrow line. Keeps enemies at a distance.',
    damage: 34, fireRate: 1.7, magSize: 10, reloadTime: 0, pellets: 1, spread: 0, bulletSpeed: 0, range: 0, startReserve: 0, dropWeight: 2, knockback: 120, shot: '', melee: { range: 136, arc: 0.5, root: 0.22 },
  },
  daggers: {
    id: 'daggers', name: 'Twin Daggers', blurb: 'Very fast, very short. Hold to keep cutting, until your arms tire.',
    damage: 11, fireRate: 6.5, magSize: 24, reloadTime: 0, pellets: 1, spread: 0, bulletSpeed: 0, range: 0, startReserve: 0, dropWeight: 2, critBonus: 0.12, knockback: 20, shot: '', melee: { range: 56, arc: 1.5, stamina: 0.1 },
  },
};

// TRAITS (on screen: traits; in old notes: inscriptions). A trait sits in a slot on one PART of a weapon, and has a
// TIER of its own, grey to dark matter (owner, 2026-12-20: "sub options to spin traits and have different rarities
// of traits", "Only heavenly and above parts can have 2 or more trait slots"; "heavenly" is the tier now called
// Radiant). A trait's tier says how strong it is, and some traits exist only at high tiers ("C both"). A trait is
// never a higher tier than the part it sits on (owner, 2026-12-21: "A"). From Radiant up a trait carries a grander
// name ("upgraded versions of existing traits but we can rename them for impact").
export interface TraitDef {
  id: string;
  name: string;
  grand?: string; // the name it carries from TRAIT_TUNING.grandFrom up: the same trait, stronger
  symbol: string; // short text shown on its reel
  color: number;
  only?: 'ranged' | 'melee'; // some traits only make sense on one kind of weapon
  min?: number; // the lowest tier it exists at (grey if not said)
  weight?: number; // how often it comes up beside the others (1 if not said)
  at: number; // how strong it is at Gold, "the standard": the other tiers are this times TRAIT_TUNING.tierMult...
  per?: number[]; // ...or its strength tier by tier, grey first, where that scale does not fit (whole numbers; shares that must stay under 1)
  say: (v: number, melee: boolean) => string; // what it does, in words, at strength v
}

const pct = (v: number) => `${Math.round(v * 100)}%`;

// What each trait does is applied in src/sim/gear.ts (effectiveStats) and src/sim/combat.ts.
export const TRAITS: Record<string, TraitDef> = {
  might: { id: 'might', name: 'Might', grand: 'Titan Might', symbol: 'MGT', color: 0xffd23e, at: 0.2, say: (v) => `+${pct(v)} damage` },
  swift: { id: 'swift', name: 'Swiftness', grand: 'Storm Hands', symbol: 'SWF', color: 0xff6a2e, at: 0.2, say: (v) => `+${pct(v)} attack speed` },
  deepwell: { id: 'deepwell', name: 'Deep Well', grand: 'Endless Well', symbol: 'QI+', color: 0x6ac8ff, only: 'ranged', at: 0.4, say: (v) => `+${pct(v)} qi charge` },
  flow: { id: 'flow', name: 'Flowing Qi', grand: 'River of Qi', symbol: 'FLW', color: 0x9aff6a, only: 'ranged', at: 0.25, say: (v) => `-${pct(v)} recharge time` },
  insight: { id: 'insight', name: 'Insight', grand: "Heaven's Eye", symbol: 'EYE', color: 0xff3b3b, at: 0.15, say: (v) => `+${pct(v)} critical-hit chance` },
  piercing: { id: 'piercing', name: 'Piercing', grand: 'Sky Needle', symbol: '>>>', color: 0xffffff, only: 'ranged', at: 1, per: [1, 1, 1, 1, 2, 2, 3, 4], say: (v) => `shots pass through ${v} more ${v > 1 ? 'enemies' : 'enemy'}` },
  rebound: { id: 'rebound', name: 'Rebound', grand: 'Wild Echo', symbol: '<^>', color: 0xc08cff, only: 'ranged', at: 1, per: [1, 1, 1, 1, 2, 2, 3, 4], say: (v) => `shots bounce off walls ${v} more time${v > 1 ? 's' : ''}` },
  lifesteal: { id: 'lifesteal', name: 'Life Drain', grand: 'Blood Feast', symbol: 'LIF', color: 0xd4305a, at: 0.4, say: (v) => `heal ${v.toFixed(2)} health on every hit` },
  fortune: { id: 'fortune', name: 'Fortune', grand: 'Dragon Hoard', symbol: 'GEM', color: 0x35d455, at: 0.25, say: (v) => `+${pct(v)} gems from kills` },
  tempered: { id: 'tempered', name: 'Tempered', grand: 'Undying Steel', symbol: 'TMP', color: 0xa0a0b0, at: 0.5, per: [0.2, 0.28, 0.35, 0.42, 0.5, 0.6, 0.7, 0.8], say: (v) => `wears out ${pct(v)} slower` },
  reach: { id: 'reach', name: 'Long Reach', grand: 'Sky Reach', symbol: 'RCH', color: 0x6ac8ff, only: 'melee', at: 0.2, say: (v) => `+${pct(v)} reach` },
  force: { id: 'force', name: 'Mountain Force', grand: 'World Breaker', symbol: 'FRC', color: 0x9aff6a, only: 'melee', at: 0.6, say: (v) => `+${pct(v)} knockback` },
  // the three new ones (owner, 2026-12-20: "I want to add split shot, double shot, a shot that pierces everything
  // including walls (makes swords fire a small beam on every swing)"). They exist only from a tier up.
  split: { id: 'split', name: 'Split Shot', grand: 'Parting Heavens', symbol: '<|>', color: 0x5ad4ff, only: 'ranged', min: 2, weight: 0.6, at: 0.5, say: (v) => `two more shots fly out to the sides, each for ${pct(v)} damage` },
  double: { id: 'double', name: 'Double Shot', grand: 'Twin Dragons', symbol: 'x2', color: 0xffa040, only: 'ranged', min: 3, weight: 0.5, at: 0.5, say: (v) => `every shot has a twin beside it, for ${pct(v)} damage` },
  beam: { id: 'beam', name: 'Sky Piercer', grand: 'World Piercer', symbol: '==>', color: 0xfff2c0, min: 4, weight: 0.4, at: 0.5, say: (v, melee) => (melee ? `every swing fires a beam through everything, walls too, for ${pct(v)} of the swing` : `shots pass through everything, walls too (${pct(v)} damage past a wall)`) },
};

export const TRAIT_IDS = Object.keys(TRAITS);

// Every number here is a first guess.
export const TRAIT_TUNING = {
  slots: [1, 1, 1, 1, 1, 2, 2, 3], // the trait slots a part has, by its tier ("Only heavenly and above parts can have 2 or more trait slots")
  tierMult: [0.4, 0.55, 0.7, 0.85, 1, 1.25, 1.6, 2], // how strong a trait is at each tier, beside Gold ("the standard")
  tierFall: 0.8, // when a trait is rolled, each tier up from the lowest it can be is this much less likely than the one below
  grandFrom: 5, // from this tier (Radiant) a trait carries its grander name
  splitAngle: 0.3, // split shot: how far to each side the two extra shots fly, in radians
  twinGap: 9, // double shot: how far beside the shot its twin flies, in pixels
  beam: { speed: 900, life: 0.4, radius: 5, look: 'intent' }, // sky piercer on a melee weapon: the small beam each swing fires
};

export const GEAR_TUNING = {
  maxDurability: 100,
  wearPerShot: 0.06, // per attack, scaled so every kind of weapon lasts about the same number of charges
  brokenDamageMult: 0.5,
  traitChance: 0.6, // chance each trait slot on a found weapon is already filled
  // stat "lines" are re-rolled between these when the refining furnace is used
  rollMin: 0.85,
  rollMax: 1.3,
  rollSkew: 1.5, // higher = high rolls are rarer
  blankSlotChance: 0.15, // the chance a spun trait reel comes up empty
  breakthroughChance: 0.06,
  breakthroughDecay: 0.75, // each breakthrough a weapon already has makes the next one this much less likely
  breakthroughStatBonus: 0.1, // +10% all stats per breakthrough
  baseRefineCost: 50,
  sealCostMult: 1.5, // each sealed line of a robe or boots multiplies the refining price by this
  refineTime: 1.8, // seconds a refining takes
  meleeReachPerLine: 0.5, // how much of the third line's bonus goes into a melee weapon's reach
  // A part's rarity and the lines its Handle or Grip carries (outside review, 2026-12-20, bug 2). Fable's first guesses,
  // for the owner to tune. Each is the share of the part's rarity bonus (statMult - 1) that goes into the number.
  handleReach: 0.15, // melee Handle: reach x (1 + bonus x this). Gold +11%, Dark Matter +32%
  handleForce: 0.25, // melee Handle: knockback x (1 + bonus x this). Gold +19%, Dark Matter +53%
  gripRecharge: 0.25, // ranged Grip: recharge time / (1 + bonus x this). Gold 16% quicker, Dark Matter 34% quicker
};

// The four stat lines shown at the refining furnace. For melee weapons the last two read as REACH and FORCE.
export const STAT_LINES = ['damage', 'fireRate', 'magSize', 'reloadTime'] as const;
export type StatLine = (typeof STAT_LINES)[number];

// WEAPONS ARE MADE OF PARTS (owner, 2026-12-19: three for every weapon "for now, in the future it should vary";
// "a grey handle blue hilt and red blade make a decent beginer sword, each part contributes stats and traits").
// Each part has its own rarity, and that rarity is what its stat lines are multiplied by. A weapon holds a LIST
// of parts: nothing may assume there are three. Ranged weapons share core, channel, grip "for now" (owner,
// 2026-12-19): each kind of weapon is to get its own part names (a bow's limb, string, grip...) with later content.
export interface PartSlot { slot: string; name: string; lines: StatLine[] }
export const PART_SLOTS: Record<'melee' | 'ranged', PartSlot[]> = {
  melee: [{ slot: 'blade', name: 'Blade', lines: ['damage'] }, { slot: 'hilt', name: 'Hilt', lines: ['fireRate'] }, { slot: 'handle', name: 'Handle', lines: ['magSize', 'reloadTime'] }],
  ranged: [{ slot: 'core', name: 'Core', lines: ['damage'] }, { slot: 'channel', name: 'Channel', lines: ['fireRate'] }, { slot: 'grip', name: 'Grip', lines: ['magSize', 'reloadTime'] }],
};
