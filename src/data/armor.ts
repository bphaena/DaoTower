// Robes and boots: the gear you wear. Every number here is a tuning knob.
//
// Armour is simple: each point takes 1% off every hit you take, up to a cap.
// Robes give the most armour plus one extra stat. Boots give a little armour and some speed.
// Now and then one carries an ART: boots change your kick or your dash, robes give you a spell on [G].

export interface ArmorBase {
  id: string;
  slot: 'robe' | 'boots';
  name: string;
  blurb: string;
  armor: number; // at Grey rarity, before its roll
  speed?: number; // boots: move speed bonus (0.05 = +5%)
  statMult?: number; // robes: how strong its extra stat is
  color: number; // how it looks on you
  dropWeight: number;
}

const list: ArmorBase[] = [
  { id: 'daoist', slot: 'robe', name: 'Daoist Robe', blurb: 'Plain, well-made cloth. A little of everything.', armor: 6, statMult: 1, color: 0xf2f2f2, dropWeight: 4 },
  { id: 'silk', slot: 'robe', name: 'Spirit Silk Robe', blurb: 'Thin as mist. Little protection, but its extra stat is strong.', armor: 4, statMult: 1.5, color: 0xb8a0e8, dropWeight: 3 },
  { id: 'battle', slot: 'robe', name: 'Battle Robe', blurb: 'Layered and lacquered. The most armour, a weaker extra stat.', armor: 10, statMult: 0.7, color: 0x8a2a24, dropWeight: 3 },
  { id: 'sandals', slot: 'boots', name: 'Cloud Sandals', blurb: 'Almost nothing on your feet. The fastest.', armor: 3, speed: 0.16, color: 0xc8a070, dropWeight: 3 },
  { id: 'leather', slot: 'boots', name: 'Traveller\'s Boots', blurb: 'Good boots. Some armour, some speed.', armor: 6, speed: 0.11, color: 0x6a4a2a, dropWeight: 4 },
  { id: 'iron', slot: 'boots', name: 'Iron-shod Boots', blurb: 'Heavy and hard. The most armour for your feet.', armor: 10, speed: 0.06, color: 0x6a6a7a, dropWeight: 3 },
];
export const ARMOR_BASES: Record<string, ArmorBase> = Object.fromEntries(list.map((b) => [b.id, b]));

/**
 * The three parts a robe or a pair of boots is made of (owner, 2026-12-22, archive N91, "A is good": "a robe is
 * Cloth, Lining and Sash; boots are Sole, Upper and Binding; the robe's art sits on one part like a weapon's ability,
 * and the robe's extra stat or the boots' speed on another"). `holds`: what the part carries, and so what its own
 * tier multiplies. `lines`: the rolled number it brings with it (the art part brings none: it brings an art, or none).
 * Which part holds what is Fable's sorting. Each part is a reel at the slot machine (N89: "I want robes and boots to
 * spin the same as weapons").
 */
export interface ArmorPartSlot { slot: string; name: string; holds: 'armor' | 'stat' | 'speed' | 'art'; lines: string[] }
export const ARMOR_SLOTS: Record<'robe' | 'boots', ArmorPartSlot[]> = {
  robe: [{ slot: 'cloth', name: 'Cloth', holds: 'armor', lines: ['armor'] }, { slot: 'lining', name: 'Lining', holds: 'stat', lines: ['stat'] }, { slot: 'sash', name: 'Sash', holds: 'art', lines: [] }],
  boots: [{ slot: 'sole', name: 'Sole', holds: 'speed', lines: ['speed'] }, { slot: 'upper', name: 'Upper', holds: 'armor', lines: ['armor'] }, { slot: 'binding', name: 'Binding', holds: 'art', lines: [] }],
};

// The extra stat a robe carries (one of these, picked at random). `per` is its size at Grey rarity with statMult 1.
export interface RobeStat { id: string; name: string; per: number; desc: (v: number) => string }
export const ROBE_STATS: Record<string, RobeStat> = {
  speed: { id: 'speed', name: 'Swift', per: 0.04, desc: (v) => `+${Math.round(v * 100)}% move speed` },
  health: { id: 'health', name: 'Hale', per: 0.08, desc: (v) => `+${Math.round(v * 100)}% health` },
  damage: { id: 'damage', name: 'Fierce', per: 0.06, desc: (v) => `+${Math.round(v * 100)}% damage` },
  crit: { id: 'crit', name: 'Keen', per: 0.03, desc: (v) => `+${Math.round(v * 100)}% critical-hit chance` },
  regen: { id: 'regen', name: 'Mending', per: 0.5, desc: (v) => `heals ${v.toFixed(1)} health a second` },
};

import type { Element } from './elements';

// Arts. Boots arts are always on. Robe arts are used with [G] and then need time to gather again.
export interface ArtDef {
  id: string;
  slot: 'robe' | 'boots';
  name: string;
  desc: string;
  color: number;
  cooldown?: number; // robe arts: seconds
  radius?: number;
  time?: number; // how long the effect lasts
  damage?: number; // at level 1; grows like your fists and legs do
  count?: number;
  element?: Element; // the art's element: a part whose material conflicts with it cannot hold the art (src/sim/worn.ts). Which art is which element is Fable's sorting
}
export const ARTS: Record<string, ArtDef> = {
  ironleg: { id: 'ironleg', slot: 'boots', element: 'metal', name: 'Iron Leg', desc: 'your kick hits twice as hard and reaches further', color: 0xffb42e },
  windstep: { id: 'windstep', slot: 'boots', element: 'wood', name: 'Wind Step', desc: 'you can dash twice in a row', color: 0x5af0ff },
  frost: { id: 'frost', slot: 'robe', element: 'water', name: 'Frost Seal', desc: 'freezes every enemy near you for 2.5 seconds (not guardians)', color: 0x8ad8ff, cooldown: 28, radius: 230, time: 2.5 },
  fire: { id: 'fire', slot: 'robe', element: 'fire', name: 'Fire Blast', desc: 'a burst of fire burns every enemy near you', color: 0xff7a2e, cooldown: 18, radius: 210, damage: 38 },
  summon: { id: 'summon', slot: 'robe', element: 'earth', name: 'Bone Call', desc: 'three friendly skeletons rise and fight beside you for a while. They grow with the robe, and a little with you', color: 0x9aff6a, cooldown: 40, time: 14, damage: 11, count: 3 },
};

export const ARMOR_TUNING = {
  cap: 60, // most armour that counts (60 = hits do 40%)
  rollMin: 0.85, rollMax: 1.3,
  artChance: 0.12, artChancePerRarity: 0.07, // "occasionally"
  bootSpeedRarity: 0.5, // how much of a rarity's strength goes into boot speed
  bootSpeedRoll: 0.5, // how much of a Sole's roll goes into boot speed (boots made before they had parts have a roll of 1)
  brokenMult: 0.5, // at 0 durability: half armour, half stat, and its art sleeps
  ironlegDamage: 2, ironlegRange: 1.3,
  // Wear (durability is 0 to 100). Robes and boots also wear when you die: see DIFFICULTIES.
  wearPerHit: 1.5, // robe and boots, every time you are hurt
  wearPerArt: 2, // the robe, every time you use its art
  wearPerSecondDash: 1, // Wind Step boots, every time you use the extra dash
  wearPerIronKick: 0.5, // Iron Leg boots, every kick
  windstepDashes: 2,
  windstepRecharge: 1.6, // with Wind Step each dash takes this much longer to come back
  // friendly skeletons
  allyMost: 6, // skeletons of yours at once: a call past that sends the oldest back to the earth
  allySpeed: 170, allyReach: 38, allyHitEvery: 0.8, allySight: 520, allyLeash: 260,
  // an echo brought into a new incarnation is this many rarity tiers weaker than the real thing (D50)
  echoTiers: 2,
};
