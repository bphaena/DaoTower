// THE SLOT MACHINE, the rules, second version (owner, 2026-12-20 and 2026-12-21). A weapon's parts are its reels.
// What a pull can do, what it costs and what it did. No screen code: the menu that shows it is in src/game/menus/.
// Numbers: src/data/machine.ts.
//
// A pull re-rolls the numbers (and the inscriptions) of every part that is not locked. It costs gems and
// durability. The pull that takes the weapon to 0 durability BREAKS it: each spinning part may drop a tier, and
// no more pulls until it is mended. A weapon's first pull is free and safe, and so is your first pull at each
// machine you find (owner, 2026-12-21: "C both"). A part rises by good fortune.
//
// Every question here can be asked with the player who is pulling. Without one, only the weapon is looked at.

import { MACHINE } from '../data/machine';
import { RARITIES, RARITY_MAX } from '../data/rarities';
import { GEAR_TUNING, type StatLine } from '../data/weapons';
import { effectiveStats, overallRarity, partSlots, partsOf, rollLine, traitPool } from './gear';
import type { Rng } from './rng';
import type { Gear, Part, Player } from './types';

export type Landing = 'locked' | 'down' | 'same' | 'up';
export interface SpinResult {
  landings: Landing[]; // one for each part, in order
  rolls: Record<StatLine, number>; // the weapon's stat lines afterwards
  slots: (string | null)[]; // its inscriptions afterwards
  jackpot: boolean; // every reel spun and every one came up better: a breakthrough
  free: boolean; // the weapon's first pull: nothing paid, nothing worn, nothing risked
  wear: number; // the durability this pull costs
  broke: boolean; // this pull took the weapon to 0 durability
}

const GOLD = RARITIES.findIndex((r) => r.id === 'gold');
const spinning = (g: Gear, locked: boolean[]): number => partsOf(g).filter((_, i) => !locked[i]).length;

/** A weapon with no parts yet (from before there were any) gets them the first time it meets the machine. */
export function ensureParts(g: Gear): Part[] { if (!g.parts) g.parts = partsOf(g); return g.parts; }

/** "The first roll should always be free and have no chance of regression": a weapon that has never been pulled,
 *  or a machine this player has never pulled at in this life. One free pull uses up both. */
export const freeSpin = (g: Gear, p?: Player): boolean => MACHINE.firstFree && (!(g.spun ?? 0) || (!!p && !p.machines.includes(MACHINE.id)));
/** A broken weapon cannot be pulled again until it is mended (a first, free pull always can). */
export const canSpin = (g: Gear, p?: Player): boolean => freeSpin(g, p) || g.durability > 0;

export const upChance = (q: Part): number => (q.rarity >= RARITY_MAX ? 0 : MACHINE.up * Math.pow(MACHINE.upDecay, q.rarity));
/** The chance a spinning part drops a tier when a pull breaks the weapon: clearly higher above gold. */
export const dropChance = (q: Part): number => (q.rarity <= 0 ? 0 : q.rarity > GOLD ? MACHINE.dropAboveGold : MACHINE.drop);

/** What a pull costs in gems: each spinning reel, by its part's rarity. */
export function spinCost(g: Gear, locked: boolean[], p?: Player): number {
  if (freeSpin(g, p)) return 0;
  return Math.round(partsOf(g).reduce((s, q, i) => s + (locked[i] ? 0 : GEAR_TUNING.baseRefineCost * RARITIES[q.rarity].refineCostMult * MACHINE.costPerReel), 0));
}
/** What a pull costs in durability: each spinning reel. */
export const spinWear = (g: Gear, locked: boolean[], p?: Player): number => (freeSpin(g, p) ? 0 : spinning(g, locked) * MACHINE.wearPerReel);
/** Would this pull take the weapon to 0 durability? */
export const spinBreaks = (g: Gear, locked: boolean[], p?: Player): boolean => { const wear = spinWear(g, locked, p); return wear > 0 && g.durability - wear <= 0; };

/** Roll a pull. Nothing is changed until it is applied (so the screen can show the reels turning first). */
export function rollSpin(g: Gear, locked: boolean[], rng: Rng, p?: Player): SpinResult {
  const parts = partsOf(g), kinds = partSlots(g.baseId), pool = traitPool(g.baseId);
  const rolls = { ...g.rolls }, slots = [...g.slots];
  const free = freeSpin(g, p), wear = spinWear(g, locked, p), broke = spinBreaks(g, locked, p);
  const landings: Landing[] = parts.map((q, i) => {
    if (locked[i]) return 'locked';
    // a spinning part's stat lines and inscriptions are rolled afresh
    for (const line of kinds.find((k) => k.slot === q.slot)?.lines ?? []) rolls[line] = rollLine(rng);
    for (let s = 0; s < slots.length; s++) if (s % parts.length === i) slots[s] = rng.chance(GEAR_TUNING.traitChance) ? rng.pick(pool) : null;
    if (broke && rng.chance(dropChance(q))) return 'down';
    return rng.chance(upChance(q)) ? 'up' : 'same';
  });
  const spun = landings.filter((l) => l !== 'locked');
  const jackpot = spun.length === parts.length && parts.length > 0 && spun.every((l) => l === 'up');
  if (jackpot) {
    // a breakthrough never makes a line worse or leaves a slot empty, and adds a slot
    for (const k of Object.keys(rolls) as StatLine[]) rolls[k] = Math.max(rolls[k], g.rolls[k]);
    for (let s = 0; s < slots.length; s++) if (slots[s] === null) slots[s] = g.slots[s] ?? rng.pick(pool);
    if (slots.length < GEAR_TUNING.maxSlots) slots.push(rng.pick(pool));
  }
  return { landings, rolls, slots, jackpot, free, wear, broke };
}

export function applySpin(g: Gear, r: SpinResult, p?: Player): void {
  const parts = ensureParts(g);
  if (p && !p.machines.includes(MACHINE.id)) p.machines.push(MACHINE.id);
  r.landings.forEach((l, i) => {
    const q = parts[i];
    if (!q || l === 'locked') return;
    q.rarity = Math.max(0, Math.min(RARITY_MAX, q.rarity + (l === 'up' ? 1 : l === 'down' ? -1 : 0)));
  });
  g.spun = (g.spun ?? 0) + 1;
  g.rolls = { ...r.rolls };
  g.slots = [...r.slots];
  g.rarity = overallRarity(parts);
  // a better weapon has room for more inscriptions (it never loses a slot it has)
  while (g.slots.length < RARITIES[g.rarity].slots) g.slots.push(null);
  g.lockSlots = g.slots.map(() => false); g.lockLines = [];
  // a pull wears the weapon and never mends it (mending is the blacksmith's); only a breakthrough comes out whole
  g.durability = Math.max(0, g.durability - r.wear);
  if (r.jackpot) { g.breakthroughs += 1; g.durability = GEAR_TUNING.maxDurability; }
  g.mag = Math.min(g.mag, effectiveStats(g).magSize);
}
