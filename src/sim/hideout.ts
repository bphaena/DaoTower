// THE HIDDEN MARKET (owner, 2026-12-18: "a secrete shop or blacksmith to some floors").
// About one tower floor in three hides a walled nook off the roads, with a blacksmith and a merchant in it.
// It is a key area like the others (its shape and each land's names are data in src/data/areas.ts;
// layout.ts puts it on the floor), but there is nothing to fight: this file decides which floors have one,
// what the merchant sells, and what the smith charges.
//
// Everything about it comes from the world's seed, so the same floor of the same world always hides the
// same market with the same wares. Nothing here is saved: like the rest of a floor, it is built again
// when you come back.

import { HIDEOUT, LAND_AREAS } from '../data/areas';
import type { FloorDef } from '../data/floors';
import { RARITY_MAX } from '../data/rarities';
import { newId } from './core';
import { itemValue, levelLuck, rarityCap, rollItem } from './gear';
import { Rng } from './rng';
import type { AreaState, Floor, Location, World } from './types';

/** Does this floor of this world hide a market? 0 = no. Otherwise a number that decides where it is and what it sells. */
export function hideoutSeed(seed: number, loc: Location, def: FloorDef): number {
  if (loc.kind !== 'tower' || def.final || !def.areas?.length) return 0;
  const rng = new Rng((((seed ^ 0x5eed1e55) + (loc.segment + 1) * 0x27d4eb2f + (loc.floor + 1) * 0x165667b1) >>> 0) || 1);
  rng.next();
  return rng.chance(HIDEOUT.chance) ? rng.int(1, 0x7ffffffe) : 0;
}

/** The floor's hidden market, if it has one. */
export function hideoutOf(f: Floor): AreaState | undefined {
  return f.areas.find((a) => a.activity === 'haven');
}

/** Fill the merchant's stall: a few things luckier than what this floor drops, and maybe a tier rarer than it can. */
export function stockHideout(w: World): void {
  const f = w.floor;
  f.stock = [];
  if (!f.def.hideout || !hideoutOf(f)) return;
  const rng = new Rng(((f.def.hideout ^ 0x3c6ef372) >>> 0) || 1);
  const level = f.def.level ?? 1;
  const cap = Math.min(RARITY_MAX, rarityCap(level) + HIDEOUT.capBonus);
  // nothing shabby: never the lowest tier, and never far below the best this floor can drop
  const least = Math.min(cap, Math.max(1, rarityCap(level) - HIDEOUT.floorBelowCap));
  for (let i = 0; i < HIDEOUT.stock; i++) {
    let item = rollItem(newId(w), rng, levelLuck(level, HIDEOUT.luck), cap, w.floor.def.theme);
    for (let tries = 0; tries < 40 && item.rarity < least; tries++) item = rollItem(item.id, rng, levelLuck(level, HIDEOUT.luck), cap, w.floor.def.theme);
    f.stock.push({ item, price: Math.round(itemValue(item) * HIDEOUT.priceMult) });
  }
}

/** A smith inside the tower charges more than the one in town. */
export function smithMarkup(w: World): number {
  return w.loc.kind === 'tower' ? HIDEOUT.repairMarkup : 1;
}

/** What this land calls its hidden smith or merchant. */
export function keeperName(w: World, who: 'smith' | 'merchant'): string {
  return LAND_AREAS[w.floor.def.theme]?.hideout?.[who] ?? (who === 'smith' ? 'Wandering Smith' : 'Hidden Merchant');
}
