// SKILLS ON PARTS (the owner's brief of 2026-12-22, step 1; archive N73, N74). Every part of a weapon has one
// skill place, holding a piece of a weapon skill, a whole one, or nothing. This file says which skills a weapon
// has, which skills fit which weapons, and how the places are filled: on a found weapon and on the slot machine's
// skill reels. The numbers are PART_SKILLS in src/data/mastery.ts; using a skill is in skills.ts.

import { PART_SKILLS, SKILLS } from '../data/mastery';
import { WEAPON_BASES } from '../data/weapons';
import type { Rng } from './rng';
import type { Gear, Part, PartSkill } from './types';

/** Can a weapon of this kind use this skill? Any blade can strike, any ranged weapon can loose a volley; the daggers' flurry and the blade of intent's full blade belong to their own kind. */
export function skillFits(id: string, baseId: string): boolean {
  const s = SKILLS[id], b = WEAPON_BASES[baseId];
  if (!s || !b) return false;
  if (s.flurry) return id === baseId;
  if (s.strike) return !!b.melee;
  return !b.melee && (!s.volley?.full || !!b.charge);
}
/** Every skill a weapon of this kind can carry, its own first. */
export const skillPool = (baseId: string): string[] => Object.keys(SKILLS).filter((id) => skillFits(id, baseId)).sort((a, b) => Number(b === baseId) - Number(a === baseId));

export interface WeaponSkill { id: string; weak: boolean }

/** How many pieces a skill needs on this weapon (three; fewer only if it has fewer parts). */
const need = (g: Gear): number => Math.min(PART_SKILLS.pieces, (g.parts ?? []).length);

/**
 * The skills a weapon gives, whole ones first, then in the order of its parts: a whole skill on a part, three
 * matching pieces, or (weaker, where the skill has such a version) two matching pieces. One piece alone is nothing.
 */
export function weaponSkills(g: Gear | null | undefined): WeaponSkill[] {
  if (!g) return [];
  const out: WeaponSkill[] = [], pieces = skillPieces(g);
  for (const q of g.parts ?? []) if (q.skill?.whole && skillFits(q.skill.id, g.baseId) && !out.some((o) => o.id === q.skill!.id)) out.push({ id: q.skill.id, weak: false });
  for (const [id, n] of Object.entries(pieces)) {
    if (out.some((o) => o.id === id)) continue;
    if (n >= need(g)) out.push({ id, weak: false });
    else if (n === need(g) - 1 && n > 0 && SKILLS[id].weak) out.push({ id, weak: true });
  }
  return out.sort((a, b) => Number(a.weak) - Number(b.weak));
}
/** How many pieces of each skill the weapon's parts hold (whole ones are not counted here). */
export function skillPieces(g: Gear): Record<string, number> {
  const n: Record<string, number> = {};
  for (const q of g.parts ?? []) if (q.skill && !q.skill.whole && skillFits(q.skill.id, g.baseId)) n[q.skill.id] = (n[q.skill.id] ?? 0) + 1;
  return n;
}
/** Every skill the weapon holds anything of, with how far along it is: for the cards. */
export function skillsHeld(g: Gear): { id: string; state: 'whole' | 'weak' | 'pieces'; have: number; need: number }[] {
  const has = weaponSkills(g), pieces = skillPieces(g);
  const rest = Object.keys(pieces).filter((id) => !has.some((o) => o.id === id));
  return [
    ...has.map((o) => ({ id: o.id, state: o.weak ? ('weak' as const) : ('whole' as const), have: o.weak ? pieces[o.id] : need(g), need: need(g) })),
    ...rest.map((id) => ({ id, state: 'pieces' as const, have: pieces[id], need: need(g) })),
  ];
}

/** The kind's own skill in three matching pieces: a made weapon (the one you start with, the test room's), and every weapon from before skills sat on parts. */
export function ownSkill(parts: Part[], baseId: string): void {
  for (const q of parts) q.skill = SKILLS[baseId] ? { id: baseId } : null;
}

const pickSkill = (rng: Rng, baseId: string, not?: string): string | null => {
  const pool = skillPool(baseId).filter((id) => id !== not);
  if (!pool.length) return null;
  const others = pool.filter((id) => id !== baseId);
  return pool.includes(baseId) && (!others.length || rng.chance(PART_SKILLS.ownChance)) ? baseId : rng.pick(others);
};
const pieceOrNothing = (rng: Rng, baseId: string): PartSkill | null => { const id = rng.chance(PART_SKILLS.pieceChance) ? pickSkill(rng, baseId) : null; return id ? { id } : null; };

/** Fill the skill places of a found weapon: often one complete skill, now and then two, else pieces. */
export function rollFoundSkills(rng: Rng, baseId: string, parts: Part[]): void {
  const k = PART_SKILLS, r = rng.next(), first = pickSkill(rng, baseId);
  if (!first) { for (const q of parts) q.skill = null; return; }
  const second = pickSkill(rng, baseId, first);
  if (r < k.foundTwo && second && parts.length >= 2) {
    const a = rng.int(0, parts.length - 1), b = (a + rng.int(1, parts.length - 1)) % parts.length;
    parts.forEach((q, i) => { q.skill = i === a ? { id: first, whole: true } : i === b ? { id: second, whole: true } : pieceOrNothing(rng, baseId); });
  } else if (r < k.foundTwo + k.foundWhole) for (const q of parts) q.skill = { id: first };
  else for (const q of parts) q.skill = pieceOrNothing(rng, baseId);
}
/** What a skill reel of the slot machine lands on. */
export function rollReelSkill(rng: Rng, baseId: string): PartSkill | null {
  if (rng.chance(PART_SKILLS.reelEmpty)) return null;
  const id = pickSkill(rng, baseId);
  return !id ? null : rng.chance(PART_SKILLS.reelWhole) ? { id, whole: true } : { id };
}
/** A saved skill place, made safe: a skill this game knows that fits the weapon, or empty. */
export function cleanPartSkill(raw: unknown, baseId: string): PartSkill | null {
  const s = raw as PartSkill | null | undefined;
  if (!s || typeof s !== 'object' || typeof s.id !== 'string' || !skillFits(s.id, baseId)) return null;
  return s.whole === true ? { id: s.id, whole: true } : { id: s.id };
}

/** How many shots a volley is on this weapon: its own number on its own kind; on another, the same seconds of shooting. */
export function volleyCount(skillId: string, baseId: string): number {
  const v = SKILLS[skillId]?.volley;
  if (!v) return 0;
  if (skillId === baseId || v.count <= 1) return v.count;
  // (shots a second: a kind that looses several at once, or in bursts, counts every one of them)
  const rate = (id: string): number => { const b = WEAPON_BASES[id]; return b ? b.fireRate * Math.max(1, b.pellets) * (b.burst?.count ?? 1) : 1; };
  return Math.max(1, Math.min(PART_SKILLS.volleyMost, Math.round((v.count * rate(baseId)) / rate(skillId))));
}
