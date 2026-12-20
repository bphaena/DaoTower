// THE SLOT MACHINE, the rules (owner, 2026-12-19). A weapon's parts are its reels. What a pull can do, what it
// costs and what it did. No screen code: the menu that shows it is in src/game/menus/. Numbers: src/data/machine.ts.

import { MACHINE } from '../data/machine';
import { RARITIES, RARITY_MAX } from '../data/rarities';
import { GEAR_TUNING, type StatLine } from '../data/weapons';
import { effectiveStats, overallRarity, partSlots, partsOf, rollLine, traitPool } from './gear';
import type { Rng } from './rng';
import type { Gear, Part } from './types';

export type Landing = 'locked' | 'down' | 'same' | 'up';
export interface SpinResult {
  landings: Landing[]; // one for each part, in order
  rolls: Record<StatLine, number>; // the weapon's stat lines afterwards
  slots: (string | null)[]; // its inscriptions afterwards
  jackpot: boolean; // every reel spun and every one came up better: a breakthrough
  repair: boolean; // nothing was locked: it comes out whole
}

/** A weapon with no parts yet (from before there were any) gets them the first time it meets the machine. */
export function ensureParts(g: Gear): Part[] { if (!g.parts) g.parts = partsOf(g); return g.parts; }

export const upChance = (q: Part): number => (q.rarity >= RARITY_MAX ? 0 : MACHINE.up * Math.pow(MACHINE.upDecay, q.rarity));
export const downChance = (q: Part): number => (q.rarity <= 0 ? 0 : Math.min(MACHINE.downMax, MACHINE.downBase + MACHINE.downPerPull * q.pulls));

/** What a pull costs: each spinning reel, by its part's rarity. */
export function spinCost(g: Gear, locked: boolean[]): number {
  return Math.round(partsOf(g).reduce((s, q, i) => s + (locked[i] ? 0 : GEAR_TUNING.baseRefineCost * RARITIES[q.rarity].refineCostMult * MACHINE.costPerReel), 0));
}

/** Roll a pull. Nothing is changed until it is applied (so the screen can show the reels turning first). */
export function rollSpin(g: Gear, locked: boolean[], rng: Rng): SpinResult {
  const parts = partsOf(g), kinds = partSlots(g.baseId), pool = traitPool(g.baseId);
  const rolls = { ...g.rolls }, slots = [...g.slots];
  const landings: Landing[] = parts.map((q, i) => {
    if (locked[i]) return 'locked';
    const r = rng.next(), up = upChance(q), down = downChance(q);
    // a spinning part's stat lines and inscriptions are rolled afresh
    for (const line of kinds.find((k) => k.slot === q.slot)?.lines ?? []) rolls[line] = rollLine(rng);
    for (let s = 0; s < slots.length; s++) if (s % parts.length === i) slots[s] = rng.chance(GEAR_TUNING.traitChance) ? rng.pick(pool) : null;
    return r < up ? 'up' : r < up + down ? 'down' : 'same';
  });
  const spun = landings.filter((l) => l !== 'locked');
  const jackpot = spun.length === parts.length && parts.length > 0 && spun.every((l) => l === 'up');
  if (jackpot) {
    // a breakthrough never makes a line worse or leaves a slot empty, and adds a slot
    for (const k of Object.keys(rolls) as StatLine[]) rolls[k] = Math.max(rolls[k], g.rolls[k]);
    for (let s = 0; s < slots.length; s++) if (slots[s] === null) slots[s] = g.slots[s] ?? rng.pick(pool);
    if (slots.length < GEAR_TUNING.maxSlots) slots.push(rng.pick(pool));
  }
  return { landings, rolls, slots, jackpot, repair: spun.length === parts.length };
}

export function applySpin(g: Gear, r: SpinResult): void {
  const parts = ensureParts(g);
  r.landings.forEach((l, i) => {
    const q = parts[i];
    if (!q || l === 'locked') return;
    q.rarity = Math.max(0, Math.min(RARITY_MAX, q.rarity + (l === 'up' ? 1 : l === 'down' ? -1 : 0)));
    q.pulls += 1;
  });
  g.rolls = { ...r.rolls };
  g.slots = [...r.slots];
  g.rarity = overallRarity(parts);
  // a better weapon has room for more inscriptions (it never loses a slot it has)
  while (g.slots.length < RARITIES[g.rarity].slots) g.slots.push(null);
  g.lockSlots = g.slots.map(() => false); g.lockLines = [];
  if (r.jackpot) g.breakthroughs += 1;
  if (r.jackpot || r.repair) g.durability = GEAR_TUNING.maxDurability;
  g.mag = Math.min(g.mag, effectiveStats(g).magSize);
}
