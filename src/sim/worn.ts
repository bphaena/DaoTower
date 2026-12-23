// WHAT YOU WEAR, AND THE ELEMENTS (the owner's brief of 2026-12-22, archive N67, step 2: "Elements go on weapons,
// enemies, monster forms and gear ... A piece of gear's element decides its extra resistances and weaknesses and
// what kind of art it can hold", and "matchups move damage around without adding any overall (a weakness is paired
// with a resistance so the average stays about even)").
//
// - A robe and a pair of boots are six parts, and each part is made of a land's material, which carries that land's
//   elements (Part.els, as on a weapon's part). wornAffinity: how much of what a player wears is each element.
// - An enemy's hit is of the elements that enemy is made of (enemyAffinity), or, where no enemy is known (a pool,
//   a wave), of its land's. wornHit: what you wear takes off a hit of the element its own overcomes, and adds as
//   much to a hit of the element that overcomes its own. Nothing else changes: the average stays even.
// - An art has an element, and a part cannot hold an art whose element conflicts with one of its own (canHoldArt).
//   A plain part, of no element, can hold any.
// Nothing here is saved: it is all read off the parts.

import { ARMOR_TUNING, ARTS } from '../data/armor';
import { ELEMENTS, ELEMENT_IDS, ELEMENT_TUNING, LAND_ELEMENTS, type Element } from '../data/elements';
import { conflicts, elementsIn, enemyAffinity, type ElemStats } from './elements';
import type { Armor, Enemy, Player, World } from './types';

/** How much of one robe or pair of boots is each element: each of its parts counts as one of the six places. (Broken: half, as its armour is.) */
export function armorAffinity(a: Armor | null | undefined): ElemStats {
  const out: ElemStats = {};
  if (!a) return out;
  const k = (a.durability <= 0 ? ARMOR_TUNING.brokenMult : 1) / ELEMENT_TUNING.wornPlaces;
  for (const q of a.parts ?? []) for (const el of ELEMENT_IDS) if ((q.els?.[el] ?? 0) > 0) out[el] = (out[el] ?? 0) + (q.els![el] ?? 0) * k;
  return out;
}
/** How much of everything a player wears is each element. */
export function wornAffinity(p: Player): ElemStats {
  const out = armorAffinity(p.robe);
  for (const [el, v] of Object.entries(armorAffinity(p.boots)) as [Element, number][]) out[el] = (out[el] ?? 0) + v;
  return out;
}

/** What wearing `worn` does to a hit of these elements (their shares add up to 1): 1 = nothing, less = resisted, more = weak to it. */
export function wornFactor(worn: ElemStats, hit: ElemStats): number {
  const t = ELEMENT_TUNING;
  let f = 1;
  for (const a of elementsIn(hit)) for (const o of elementsIn(worn)) {
    const way = ELEMENTS[o].beats === a ? -1 : ELEMENTS[a].beats === o ? 1 : 0;
    f += way * (hit[a] ?? 0) * (worn[o] ?? 0) * t.worn;
  }
  return Math.max(t.wornLeast, f);
}

/** A land's elements in equal shares (a land of none, the overworld: nothing). */
export function landAffinity(land: string | null | undefined): ElemStats {
  const els = (land ? LAND_ELEMENTS[land] : undefined) ?? [], out: ElemStats = {};
  for (const el of els) out[el] = 1 / els.length;
  return out;
}
/** The elements of a hit on a player: those of the enemy it came from, or of the land where no enemy is known. */
export const hitElements = (w: World, from?: Enemy | null): ElemStats => (from ? enemyAffinity(from) : landAffinity(w.floor.def.theme));

export interface WornHit {
  mult: number; // what the hit is multiplied by
  el?: Element; // the element of the hit that what you wear moved the most
  match: number; // -1: what you wear resists it; 1: it is weak to it; 0: neither
}
/** What this player's robe and boots do to a hit of these elements. */
export function wornHit(p: Player, hit: ElemStats): WornHit {
  const worn = wornAffinity(p), mult = wornFactor(worn, hit);
  let el: Element | undefined, most = 0;
  for (const a of elementsIn(hit)) { const moved = Math.abs(wornFactor(worn, { [a]: hit[a] }) - 1); if (moved > most) { most = moved; el = a; } }
  return { mult, el, match: mult < 1 - ELEMENT_TUNING.wornSaid ? -1 : mult > 1 + ELEMENT_TUNING.wornSaid ? 1 : 0 };
}

/** For the screens: what a whole hit of each element is changed by, in percent ("METAL -15", "WATER +15"); those of no change are left out. */
export const matchupsOf = (worn: ElemStats): { el: Element; pct: number }[] =>
  ELEMENT_IDS.map((el) => ({ el, pct: Math.round((wornFactor(worn, { [el]: 1 }) - 1) * 100) })).filter((x) => x.pct !== 0);
/** ...in words: "METAL -15%  ·  WATER +15%" (nothing: ''). */
export const matchupWords = (worn: ElemStats): string => matchupsOf(worn).sort((a, b) => a.pct - b.pct).map((x) => `${ELEMENTS[x.el].name} ${x.pct > 0 ? '+' : ''}${x.pct}%`).join('  ·  ');

/** Can a part made of this land's material hold this art? Not when the art's element conflicts with one of the material's. A plain part holds any. */
export function canHoldArt(land: string | null | undefined, artId: string): boolean {
  const el = ARTS[artId]?.element, own = (land ? LAND_ELEMENTS[land] : undefined) ?? [];
  return !!ARTS[artId] && (!el || !own.some((o) => conflicts(o, el)));
}
/** The arts of a robe or of boots that a part of this material can hold. */
export const artsFor = (slot: 'robe' | 'boots', land: string | null | undefined): string[] =>
  Object.values(ARTS).filter((a) => a.slot === slot && canHoldArt(land, a.id)).map((a) => a.id);
