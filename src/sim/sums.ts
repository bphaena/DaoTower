// THE TWO SUMS (the owner's brief of 2026-12-22, step 1). Gear gives ABILITIES and the body has SKILLS: one system,
// two calculations. An ability draws mainly from its item and takes a limited share from the body; a skill draws
// mainly from the body and takes a limited share from the item in your hands (its focus). What you wear adds to both.
// The numbers are SUMS in src/data/skilltable.ts. Stats are not built yet: the body's numbers are its cultivation level.

import { ARTS } from '../data/armor';
import { UNARMED } from '../data/balance';
import { RARITIES } from '../data/rarities';
import { SKILL_TABLE, SUMS } from '../data/skilltable';
import { armorTier, wornStats } from './gear';
import type { Player } from './types';

/** How far the body has grown: 0 at level 1, 0.9 at level 10. */
export const bodyGrowth = (p: Player): number => (p.level - 1) * UNARMED.damagePerLevel;

/** What a skill takes from the weapon in your hands: nothing from a Grey one, a broken one or none; never above the most. */
export function focusShare(p: Player): number {
  const g = p.weapon;
  if (!g || g.durability <= 0) return 0;
  return Math.min(SUMS.skillFromItemMost, Math.max(0, RARITIES[g.rarity].statMult - 1) * SUMS.skillFromItem);
}

/** An ABILITY's sum, for the item's own numbers to be multiplied by: a share of the body, and what you wear. */
export function abilityMult(p: Player): number {
  return (1 + bodyGrowth(p) * SUMS.abilityFromBody) * (1 + wornStats(p).damage);
}

/** A SKILL's sum, for the skill's own numbers to be multiplied by: the body, a share of the weapon in your hands (not for a punch: `focus` false), and what you wear. */
export function skillMult(p: Player, focus = true): number {
  return (1 + bodyGrowth(p)) * (1 + (focus ? focusShare(p) : 0)) * (1 + wornStats(p).damage);
}

/** A robe's art: the art's own number, the robe's rarity, and the ability's sum. */
export function artPower(p: Player): number {
  return RARITIES[p.robe ? armorTier(p.robe, 'art') : 0].statMult * abilityMult(p); // (the tier of the Sash, which holds the art)
}

/** Where a row of the table gets its power, for the screens. (item, body and worn are shares: 0.36 is +36%.) */
export interface Sum { of: 'ability' | 'skill'; from: 'weapon' | 'robe' | 'body'; item: number; body: number; worn: number; total: number }

/** null: the row does no harm of its own to sum (the dash, Frost Seal), or returns another's (the parry: a full hit of what you hold). */
export function sumOf(p: Player, rowId: string): Sum | null {
  const row = SKILL_TABLE[rowId];
  if (!row || row.key === 'dash' || row.key === 'parry') return null;
  const worn = wornStats(p).damage;
  if (row.of === 'ability') {
    if (row.from === 'robe' && !ARTS[rowId.slice(4)]?.damage) return null;
    const item = row.from === 'robe' ? RARITIES[p.robe ? armorTier(p.robe, 'art') : 0].statMult - 1 : 0, body = bodyGrowth(p) * SUMS.abilityFromBody;
    return { of: 'ability', from: row.from, item, body, worn, total: (1 + item) * (1 + body) * (1 + worn) };
  }
  const item = row.id === 'fists' ? 0 : focusShare(p), body = bodyGrowth(p);
  return { of: 'skill', from: row.from, item, body, worn, total: (1 + body) * (1 + item) * (1 + worn) };
}
