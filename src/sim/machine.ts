// THE SLOT MACHINE, the rules, second version (owner, 2026-12-20 and 2026-12-21). A weapon's parts are its reels.
// What a pull can do, what it costs and what it did. No screen code: the menu that shows it is in src/game/menus/.
// Numbers: src/data/machine.ts.
//
// A pull re-rolls the numbers (and the inscriptions) of every part that is not locked. It costs gems and
// durability. The pull that takes the weapon to 0 durability BREAKS it: each spinning part may drop a tier, and
// no more pulls until it is mended. A weapon's first pull is free and safe, and so is your first pull at each
// machine you find (owner, 2026-12-21: "C both").
//
// HEAT (owner, 2026-12-20). Every pull warms the machine, and so does feeding it a spare weapon, more for a rarer
// one. The heat is the player's, for each machine, and is kept for the whole life (owner, 2026-12-21: "A"). How
// full the bar is depends on the weapon in the machine: a better weapon needs more heat. The warmer, the likelier
// a pull wakes THE FEATURE (the furnace's is the True Fire), and at a full bar much likelier. Parts rise ONLY in
// the feature. First a reel says which spinning part it takes: one of them, or (more rarely) all (owner,
// 2026-12-21: "a certain reel causes one or all of the parts to upgrade"; how: "A is good for now"). Then each
// part taken lands on a tier and takes it if it is better than its own, so it can rise several tiers at once and
// never falls. Then the machine is cold again.
// A fed weapon also makes the machine LEAN toward its tier until the next feature: that tier is landed on more
// often, which crowds better tiers out ("It ups the odds of red parts but not just generally better rolls").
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
  tiers: number[]; // each part's tier afterwards
  feature: boolean; // this pull woke the feature
  all: boolean; // ...and it took every spinning part (else one of them)
  landed: (number | null)[]; // ...the tier each part it took landed on (null: not taken). The part has it if it is better than its own
  from: number[]; // each part's tier before the pull
  heat: number; // the machine's heat afterwards (cold again after the feature)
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

// ---- heat
/** The machine's heat, as this player left it. */
export const heatOf = (p?: Player): number => p?.heat[MACHINE.id] ?? 0;
/** How much heat fills the bar for this weapon: more for a better one. */
export const heatFull = (g: Gear): number => MACHINE.heatFull * (1 + MACHINE.heatHarder * g.rarity);
/** How full the bar is, 0 to 1, with this weapon in the machine. */
export const heatShare = (g: Gear, heat: number): number => Math.max(0, Math.min(1, heat / heatFull(g)));
/** Heat with some added: never past a full bar for the weapon in the machine, and never less than there was. */
const warmed = (g: Gear, heat: number, by: number): number => Math.max(heat, Math.min(heatFull(g), heat + by));
/** The machine's heat after a pull of these reels. */
export const heatAfterPull = (g: Gear, locked: boolean[], p?: Player): number => (p ? warmed(g, heatOf(p), spinning(g, locked) * MACHINE.heatPerReel) : 0);
/** How much a fed weapon warms the machine: more for a rarer one. */
export const feedHeat = (spare: Gear): number => MACHINE.feedHeat + MACHINE.feedHeatPerTier * spare.rarity;
/** The chance a pull wakes the feature, by how full the bar is. */
export const featureChance = (share: number): number => (share >= 1 ? MACHINE.featureFull : MACHINE.featureCold + (MACHINE.featureWarm - MACHINE.featureCold) * Math.max(0, share));
/** The tier this machine leans toward for this player (the last weapon fed), or null. */
export const leanOf = (p?: Player): number | null => p?.leans[MACHINE.id] ?? null;
/** The weight of each tier a part can land on in the feature. */
export const featureWeights = (lean: number | null): number[] => RARITIES.map((_, t) => (MACHINE.featureTiers[t] ?? 0) * (t === lean ? MACHINE.leanMult : 1));
/** The chance a part rises if the feature wakes. */
export function riseChance(q: Part, lean: number | null): number {
  const ws = featureWeights(lean), all = ws.reduce((s, x) => s + x, 0);
  return all > 0 ? ws.reduce((s, x, t) => s + (t > q.rarity ? x : 0), 0) / all : 0;
}
function landOn(rng: Rng, lean: number | null): number {
  const ws = featureWeights(lean);
  let x = rng.next() * ws.reduce((s, y) => s + y, 0);
  for (let t = 0; t < ws.length; t++) { x -= ws[t]; if (x < 0) return t; }
  return 0;
}

/** Feed spare weapon number `i` to the machine: it is gone, the machine is warmer, and it leans toward that
 *  weapon's tier. The weapon in your hands is the one in the machine. Null if there is no such spare. */
export function feedSpare(p: Player, i: number): { tier: number; heat: number } | null {
  const spare = p.spares[i], g = p.weapon;
  if (!spare || !g) return null;
  p.spares.splice(i, 1);
  p.heat[MACHINE.id] = warmed(g, heatOf(p), feedHeat(spare));
  p.leans[MACHINE.id] = spare.rarity;
  return { tier: spare.rarity, heat: p.heat[MACHINE.id] };
}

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
  // the pull warms the machine first, then the feature is rolled for (never on the pull that breaks the weapon)
  const warm = heatAfterPull(g, locked, p), lean = leanOf(p);
  const feature = !!p && !broke && spinning(g, locked) > 0 && rng.chance(featureChance(heatShare(g, warm)));
  const from = parts.map((q) => q.rarity), tiers = [...from];
  // which spinning parts the feature takes: all of them, or one
  const free2 = parts.map((_, i) => i).filter((i) => !locked[i]);
  const all = feature && free2.length > 1 && rng.chance(MACHINE.featureAll);
  const one = feature && !all ? free2[Math.min(free2.length - 1, Math.floor(rng.next() * free2.length))] : -1;
  const landed: (number | null)[] = parts.map(() => null);
  const landings: Landing[] = parts.map((q, i) => {
    if (locked[i]) return 'locked';
    // a spinning part's stat lines and inscriptions are rolled afresh
    for (const line of kinds.find((k) => k.slot === q.slot)?.lines ?? []) rolls[line] = rollLine(rng);
    for (let s = 0; s < slots.length; s++) if (s % parts.length === i) slots[s] = rng.chance(GEAR_TUNING.traitChance) ? rng.pick(pool) : null;
    if (broke && rng.chance(dropChance(q))) { tiers[i] = q.rarity - 1; return 'down'; }
    // a regular pull is numbers only; in the feature the part lands on a tier and takes it if it is better
    if (feature && (all || one === i)) { const t = landOn(rng, lean); landed[i] = t; if (t > q.rarity) { tiers[i] = t; return 'up'; } }
    return 'same';
  });
  const spun = landings.filter((l) => l !== 'locked');
  const jackpot = spun.length === parts.length && parts.length > 0 && spun.every((l) => l === 'up');
  if (jackpot) {
    // a breakthrough never makes a line worse or leaves a slot empty, and adds a slot
    for (const k of Object.keys(rolls) as StatLine[]) rolls[k] = Math.max(rolls[k], g.rolls[k]);
    for (let s = 0; s < slots.length; s++) if (slots[s] === null) slots[s] = g.slots[s] ?? rng.pick(pool);
    if (slots.length < GEAR_TUNING.maxSlots) slots.push(rng.pick(pool));
  }
  return { landings, tiers, feature, all, landed, from, heat: feature ? 0 : warm, rolls, slots, jackpot, free, wear, broke };
}

export function applySpin(g: Gear, r: SpinResult, p?: Player): void {
  const parts = ensureParts(g);
  if (p && !p.machines.includes(MACHINE.id)) p.machines.push(MACHINE.id);
  if (p) { p.heat[MACHINE.id] = r.heat; if (r.feature) delete p.leans[MACHINE.id]; } // (the feature uses up what the machine leaned toward)
  r.landings.forEach((l, i) => {
    const q = parts[i];
    if (!q || l === 'locked') return;
    q.rarity = Math.max(0, Math.min(RARITY_MAX, r.tiers[i] ?? q.rarity));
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
