// PURITY (owner, archive N96: "the purity of materials increases as you go up"; N97: it caps the tier of what is
// forged). How pure a floor of the Tower gives its material, how pure the ground of the overworld gives its own
// (Phase 2, piece 3), how pure a stack in a pack is, and the best tier a purity can become. It was part of
// src/sim/smithing.ts, which still hands these out; it stands alone so that the market (src/sim/market.ts), which
// the smith's fees read, can read purity without the two files leaning on each other.

import { SEGMENTS } from '../data/floors';
import type { Good } from '../data/overworld';
import { RARITY_MAX } from '../data/rarities';
import { SMITHING } from '../data/smithing';
import { rarityCap } from './gear';
import type { Overworld } from './overworld';
import type { Player } from './types';

/** The same for any floor of a climb through these lands in this order: the land at step `segment`, its floor `floor`. */
export function purityAt(order: number[], segment: number, floor: number): number {
  let below = 0, all = 0;
  order.forEach((land, step) => { const n = SEGMENTS[land].floors.length; all += n; if (step < segment) below += n; });
  const n = below + floor + 1, cap = rarityCap(n);
  // the floors of this climb that drop the same best tier: this one is number `at` of `band` of them
  let band = 0, at = 0;
  for (let k = 1; k <= Math.max(all, n); k++) if (rarityCap(k) === cap) { band++; if (k <= n) at++; }
  return Math.max(SMITHING.purityLeast, Math.min(1, (cap - SMITHING.purityBand * (1 - at / band)) / RARITY_MAX));
}
/** How pure your stack of this material is, 0 to 1 (a stack holds one purity: what goes in is blended with what was there). */
export const purityOf = (p: Player, id: string): number => Math.max(0, Math.min(1, p.purity[id] ?? SMITHING.purityLeast));
/** The best tier a material this pure can become. */
export const purityCap = (purity: number): number => Math.max(0, Math.min(RARITY_MAX, Math.round(purity * RARITY_MAX)));
/**
 * PURITY FROM THE GROUND (Phase 2, piece 3; owner, archive N96: "the purity of materials increases as you go up",
 * N97: it caps the tier). What a place of the overworld gives of a good is as pure as its ground is rich in it:
 * SMITHING.purityLeast on the poorest, SMITHING.purityRich on the richest; and at a spirit vein everything is as
 * pure as the Tower's first floor gives it. The overworld never out-forges that floor.
 * `mining`: THE HOOK for mining levels (N96: "when there are mining levels, that will also play a roll"): always 0
 * today, and nothing reads it yet.
 */
export function groundPurity(o: Overworld, node: number, g: Good = 'ore', mining = 0): number {
  void mining;
  const n = o.nodes[node];
  if (!n) return SMITHING.purityLeast;
  if (n.mark?.kind === 'vein') return SMITHING.purityVein;
  const rich = Math.max(0, Math.min(1, n.rich[g] ?? 0));
  return Math.round((SMITHING.purityLeast + (SMITHING.purityRich - SMITHING.purityLeast) * rich) * 1000) / 1000;
}
