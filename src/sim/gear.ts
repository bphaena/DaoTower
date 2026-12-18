// Gear: weapons with a rarity, inscription slots and stat "lines", and the refining furnace that re-rolls them.

import { RARITIES, RARITY_MAX } from '../data/rarities';
import { GEAR_TUNING, STAT_LINES, TRAITS, TRAIT_IDS, TRAIT_TUNING, WEAPON_BASES, type StatLine } from '../data/weapons';
import type { Rng } from './rng';
import type { Gear, RefineResult } from './types';

export const isMelee = (baseId: string): boolean => !!WEAPON_BASES[baseId].melee;

/** The inscriptions that can appear on this kind of weapon. */
export function traitPool(baseId: string): string[] {
  const kind = isMelee(baseId) ? 'melee' : 'ranged';
  return TRAIT_IDS.filter((id) => !TRAITS[id].only || TRAITS[id].only === kind);
}

export function makeGear(id: number, baseId: string, rarity: number, rng?: Rng): Gear {
  const pool = traitPool(baseId);
  const slots: (string | null)[] = [];
  for (let i = 0; i < RARITIES[rarity].slots; i++) {
    // found gear comes with some inscriptions already; the starting weapon is blank
    slots.push(rng && rng.chance(GEAR_TUNING.traitChance) ? rng.pick(pool) : null);
  }
  const rolls = { damage: 1, fireRate: 1, magSize: 1, reloadTime: 1 } as Record<StatLine, number>;
  if (rng) for (const s of STAT_LINES) rolls[s] = rollLine(rng);
  const g: Gear = { id, baseId, rarity, slots, rolls, breakthroughs: 0, durability: GEAR_TUNING.maxDurability, mag: 0, reserve: WEAPON_BASES[baseId].startReserve, lockSlots: slots.map(() => false), lockLines: [] };
  g.mag = effectiveStats(g).magSize;
  return g;
}

function rollLine(rng: Rng): number {
  const g = GEAR_TUNING;
  return Math.round((g.rollMin + (g.rollMax - g.rollMin) * Math.pow(rng.next(), g.rollSkew)) * 100) / 100;
}

export function rollRarity(rng: Rng, luck = 1): number {
  // luck > 1 makes the rarer tiers more likely
  const idx = RARITIES.map((_, i) => i);
  return rng.weighted(idx, (i) => RARITIES[i].dropWeight * Math.pow(luck, i / 3));
}

export function rollGear(id: number, rng: Rng, luck = 1): Gear {
  const base = rng.weighted(Object.values(WEAPON_BASES), (b) => b.dropWeight);
  return makeGear(id, base.id, rollRarity(rng, luck), rng);
}

export function gearName(g: Gear | null): string {
  return g ? `${RARITIES[g.rarity].name} ${WEAPON_BASES[g.baseId].name}` : 'Fists';
}

function countTrait(g: Gear, id: string): number {
  let n = 0;
  for (const s of g.slots) if (s === id) n++;
  return n;
}

export interface EffectiveStats {
  melee: boolean;
  damage: number;
  fireRate: number;
  magSize: number;
  reloadTime: number;
  pellets: number;
  spread: number;
  bulletSpeed: number;
  range: number;
  knockback: number;
  bulletRadius: number;
  explodeRadius: number;
  critBonus: number;
  pierce: number;
  bounces: number;
  lifesteal: number;
  gemBonus: number;
  wearMult: number;
  reach: number; // melee: how far the swing reaches, in pixels
  arc: number; // melee: how wide the swing is, in radians
  broken: boolean;
}

// The numbers the weapon actually fights with: base x rarity x lines x breakthroughs x inscriptions.
export function effectiveStats(g: Gear): EffectiveStats {
  const b = WEAPON_BASES[g.baseId];
  const r = RARITIES[g.rarity];
  const brk = 1 + g.breakthroughs * GEAR_TUNING.breakthroughStatBonus;
  const t = TRAIT_TUNING;
  const broken = g.durability <= 0;
  const melee = !!b.melee;
  let damage = b.damage * r.statMult * brk * g.rolls.damage * (1 + t.mightDamage * countTrait(g, 'might'));
  if (broken) damage *= GEAR_TUNING.brokenDamageMult;
  return {
    melee,
    damage,
    fireRate: b.fireRate * (1 + (r.statMult - 1) * 0.25) * (1 + (brk - 1) * 0.5) * g.rolls.fireRate * (1 + t.swiftFireRate * countTrait(g, 'swift')),
    magSize: Math.max(1, Math.round(b.magSize * (1 + (r.statMult - 1) * 0.4) * brk * g.rolls.magSize * (1 + t.deepwellMag * countTrait(g, 'deepwell')))),
    // for recharge a HIGHER line is better, so it divides the time
    reloadTime: (b.reloadTime / (g.rolls.reloadTime * (1 + (brk - 1) * 0.5))) * Math.pow(1 - t.flowReload, countTrait(g, 'flow')),
    pellets: b.pellets,
    spread: b.spread,
    bulletSpeed: b.bulletSpeed,
    range: b.range,
    // melee: the fourth line is FORCE (knockback)
    knockback: (b.knockback ?? 0) * (melee ? g.rolls.reloadTime * (1 + t.forceKnockback * countTrait(g, 'force')) : 1),
    bulletRadius: b.bulletRadius ?? 4,
    explodeRadius: b.explode?.radius ?? 0,
    critBonus: (b.critBonus ?? 0) + t.insightCrit * countTrait(g, 'insight'),
    pierce: (b.pierce ?? 0) + countTrait(g, 'piercing'),
    bounces: (b.bounces ?? 0) + countTrait(g, 'rebound'),
    lifesteal: t.lifestealHeal * countTrait(g, 'lifesteal'),
    gemBonus: t.fortuneBonus * countTrait(g, 'fortune'),
    wearMult: Math.pow(t.temperedWear, countTrait(g, 'tempered')),
    // melee: the third line is REACH
    reach: (b.melee?.range ?? 0) * (1 + (g.rolls.magSize - 1) * GEAR_TUNING.meleeReachPerLine) * (1 + t.reachBonus * countTrait(g, 'reach')),
    arc: b.melee?.arc ?? 0,
    broken,
  };
}

export function sealCount(g: Gear): number {
  return g.lockSlots.filter(Boolean).length + g.lockLines.length;
}

/** Price of one refining: base x rarity x 1.5 for every sealed inscription or line. */
export function refineCost(g: Gear): number {
  return Math.round(GEAR_TUNING.baseRefineCost * RARITIES[g.rarity].refineCostMult * Math.pow(GEAR_TUNING.sealCostMult, sealCount(g)));
}

export function breakthroughChance(g: Gear): number {
  return GEAR_TUNING.breakthroughChance * Math.pow(GEAR_TUNING.breakthroughDecay, g.breakthroughs);
}

/** Seal or unseal one inscription slot or stat line. */
export function toggleSeal(g: Gear, what: 'slot' | 'line', index: number): void {
  if (what === 'slot') {
    if (index >= 0 && index < g.slots.length) g.lockSlots[index] = !g.lockSlots[index];
  } else {
    const s = STAT_LINES[index];
    if (!s) return;
    if (g.lockLines.includes(s)) g.lockLines = g.lockLines.filter((x) => x !== s); else g.lockLines.push(s);
  }
}

// Work out what one refining does to a weapon.
export function rollRefine(g: Gear, rng: Rng, forceBreakthrough = false): RefineResult {
  const gt = GEAR_TUNING;
  const pool = traitPool(g.baseId);
  // sealed inscriptions and lines keep what they have
  const slots: (string | null)[] = g.slots.map((cur, i) => (g.lockSlots[i] ? cur : rng.chance(gt.blankSlotChance) ? null : rng.pick(pool)));
  const rolls = {} as Record<StatLine, number>;
  for (const s of STAT_LINES) rolls[s] = g.lockLines.includes(s) ? g.rolls[s] : rollLine(rng);
  const breakthrough = forceBreakthrough || rng.chance(breakthroughChance(g));
  let newRarity = g.rarity;
  if (breakthrough) {
    // a breakthrough never makes a line worse or empties a slot
    for (const s of STAT_LINES) rolls[s] = Math.max(rolls[s], g.rolls[s]);
    for (let i = 0; i < slots.length; i++) if (slots[i] === null) slots[i] = g.slots[i] ?? rng.pick(pool);
    if (slots.length < gt.maxSlots) slots.push(rng.pick(pool));
    if (g.rarity < RARITY_MAX) newRarity = g.rarity + 1;
  }
  return { slots, rolls, breakthrough, newRarity };
}

export function applyRefine(g: Gear, r: RefineResult): void {
  g.slots = r.slots.slice();
  g.rolls = { ...r.rolls };
  while (g.lockSlots.length < g.slots.length) g.lockSlots.push(false);
  if (r.breakthrough) {
    g.breakthroughs += 1;
    g.rarity = r.newRarity;
    g.durability = GEAR_TUNING.maxDurability;
  }
  g.mag = Math.min(g.mag, effectiveStats(g).magSize);
}
