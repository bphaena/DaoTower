// HOW HEAVY A WEAPON IS FOR YOU (owner, 2026-12-22, archive N84): "Traits and stats need to determine how much
// strain a weapons uses, finding an all gold weapon at level 1 should put a lot of strain on each use. Which is why
// players will prefer to work their way up to higher tier loot. However if they find the perfect sword that does a
// ton of damage and puts them just one QTE over the strain bar, than it might be worth keeping as a boss killer!"
//
// A weapon's stats come from the tiers of its parts, and its traits are never of a higher tier than their part. So:
// every body is READY for a tier (the one that turns up at its level: DROPS.rarityCapBase and rarityCapEvery), and
// each tier a weapon's parts average above that multiplies everything the weapon costs in strain: its basic attack,
// its skills, and what its passives hold up, spike and add. A weapon at or below what you are ready for costs what
// it always did. The number is STRAIN.heavyPerTier; nothing here is saved.

import { DROPS } from '../data/balance';
import { STRAIN } from '../data/skilltable';
import type { Gear, Player } from './types';

/** The tier a body of this level is ready for (a fraction: it rises a little with every level). */
export const readyTier = (level: number): number => DROPS.rarityCapBase + (Math.max(1, level) - 1) / DROPS.rarityCapEvery;
/** The tier of a weapon as a whole: the average of its parts. */
export const weaponTier = (g: Gear): number => { const parts = g.parts ?? []; return parts.length ? parts.reduce((n, q) => n + q.rarity, 0) / parts.length : g.rarity; };
/** How many times its plain strain this weapon costs this player: 1 = it suits you. */
export const heft = (p: Player, g: Gear | null | undefined): number => (g ? Math.pow(STRAIN.heavyPerTier, Math.max(0, weaponTier(g) - readyTier(p.level))) : 1);
