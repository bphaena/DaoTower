// HOW HEAVY A WEAPON IS FOR YOU (owner, 2026-12-22, archive N84 and N85).
//
// "Traits and stats need to determine how much strain a weapons uses, finding an all gold weapon at level 1 should
// put a lot of strain on each use. Which is why players will prefer to work their way up to higher tier loot."
// "A floor should have a planned level, the mid tier weapons on that floor should build up your strain a little, low
// tier weapons build it up almost not at all, and the best weapon on the floor should be draining to use for extended
// periods of time. This makes it so if you find a really good weapon 10 seconds into the first floor of a theme, you
// can't just use it to breeze through the rest of that theme. It will be useful in boss fights or certain scenarios."
//
// A weapon's stats come from the tiers of its parts, and its traits are never of a higher tier than their part. So a
// weapon is measured by the average tier of its parts, against the body that holds it:
//   - every level has a BEST tier that turns up at it (DROPS.rarityCapBase and rarityCapEvery: Orange at level 1,
//     one tier more every three levels), counted in fractions between;
//   - the tier that SUITS you is STRAIN.suitBelow tiers under that (Grey at level 1): a weapon there costs its plain
//     strain, which is just what leaves while you fight, so it builds almost nothing;
//   - each tier above that, up to the best, multiplies everything the weapon costs by STRAIN.heavyPerTier: the
//     middle tier of a floor builds a little, its best is draining over a long fight;
//   - each tier above the BEST multiplies it by STRAIN.heavyAbove: a weapon better than anything its floor should
//     hold costs a great deal a use, and is for a boss or a moment;
//   - each tier below the one that suits you divides it by heavyPerTier, down to STRAIN.lightest.
// "Everything it costs": its basic attack, its skills, and what its passives hold up, spike and add.
// A floor's planned level and the level of the body that climbs it go together, so the body's level is the measure
// (Fable's reading: a weapon does not get heavier when you walk back down). Nothing here is saved.

import { DROPS } from '../data/balance';
import { STRAIN } from '../data/skilltable';
import type { Gear, Player } from './types';
import { pow } from './steady';

/** The best tier that turns up at this level (a fraction: it rises a little with every level). */
export const readyTier = (level: number): number => DROPS.rarityCapBase + (Math.max(1, level) - 1) / DROPS.rarityCapEvery;
/** The tier that suits a body of this level: a weapon there costs its plain strain. */
export const suitTier = (level: number): number => readyTier(level) - STRAIN.suitBelow;
/** The tier of a weapon as a whole: the average of its parts. */
export const weaponTier = (g: Gear): number => { const parts = g.parts ?? []; return parts.length ? parts.reduce((n, q) => n + q.rarity, 0) / parts.length : g.rarity; };
/** How many times its plain strain this weapon costs this player: 1 = it suits you, more = heavy, less = light. */
export function heft(p: Player, g: Gear | null | undefined): number {
  if (!g) return 1;
  const tier = weaponTier(g), best = readyTier(p.level);
  return Math.max(STRAIN.lightest, pow(STRAIN.heavyPerTier, Math.min(tier, best) - suitTier(p.level)) * pow(STRAIN.heavyAbove, Math.max(0, tier - best)));
}
