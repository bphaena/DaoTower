// ABILITIES ON PARTS. Every part of a weapon has one place for an ability, and it holds a WHOLE ability or nothing
// (the owner's brief of 2026-12-22 on step 2's refinements, archive N92: "Partial 1/3 skill pieces on a weapon ...
// feel weird and random on weapons"; before that a place could hold a third of a skill: archive N73, N74). This file
// says which abilities a weapon carries, which fit which weapons, and how the places are filled: on a found weapon
// and on a new part from the slot machine. The numbers are PART_SKILLS in src/data/mastery.ts; using one is in
// skills.ts; who may use it is in abilities.ts.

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

export interface WeaponSkill { id: string }

/** The abilities a weapon carries, in the order of its parts (the same one on two parts counts once). */
export function weaponSkills(g: Gear | null | undefined): WeaponSkill[] {
  if (!g) return [];
  const out: WeaponSkill[] = [];
  for (const q of g.parts ?? []) if (q.skill && skillFits(q.skill.id, g.baseId) && !out.some((o) => o.id === q.skill!.id)) out.push({ id: q.skill.id });
  return out;
}

/** The kind's own skill as an ability on the first part: a made weapon (the one you start with, the test room's), and every weapon from before skills sat on parts. */
export function ownSkill(parts: Part[], baseId: string): void {
  parts.forEach((q, i) => { q.skill = i === 0 && SKILLS[baseId] ? { id: baseId } : null; });
}

const pickSkill = (rng: Rng, baseId: string, not?: string): string | null => {
  const pool = skillPool(baseId).filter((id) => id !== not);
  if (!pool.length) return null;
  const others = pool.filter((id) => id !== baseId);
  return pool.includes(baseId) && (!others.length || rng.chance(PART_SKILLS.ownChance)) ? baseId : rng.pick(others);
};

/** Fill the ability places of a found weapon: often one ability, now and then two, else none. */
export function rollFoundSkills(rng: Rng, baseId: string, parts: Part[]): void {
  const k = PART_SKILLS, r = rng.next(), first = pickSkill(rng, baseId);
  for (const q of parts) q.skill = null;
  if (!first || !parts.length || r >= k.foundTwo + k.foundOne) return;
  const a = rng.int(0, parts.length - 1);
  parts[a].skill = { id: first };
  const second = pickSkill(rng, baseId, first);
  if (r < k.foundTwo && second && parts.length >= 2) parts[(a + rng.int(1, parts.length - 1)) % parts.length].skill = { id: second };
}
/** The ability a new part from the slot machine comes with, if any. */
export function rollReelSkill(rng: Rng, baseId: string): PartSkill | null {
  if (!rng.chance(PART_SKILLS.reelAbility)) return null;
  const id = pickSkill(rng, baseId);
  return id ? { id } : null;
}
/**
 * A weapon saved while a place could hold a third of a skill (save versions 7 and 8): every skill it could USE then
 * (whole on a part, three matching pieces, or the weaker two of three) is a whole ability on one part now, so nobody
 * loses a skill they had. A lone piece is gone.
 */
export function settlePieces(parts: Part[], baseId: string): void {
  const raw = parts.map((q) => q.skill as (PartSkill & { whole?: boolean }) | null | undefined);
  const ok = (s: typeof raw[number]): s is PartSkill & { whole?: boolean } => !!s && typeof s === 'object' && typeof s.id === 'string' && skillFits(s.id, baseId);
  const count: Record<string, number> = {};
  for (const s of raw) if (ok(s) && s.whole !== true) count[s.id] = (count[s.id] ?? 0) + 1;
  const need = Math.max(2, Math.min(3, parts.length) - 1), kept = new Set<string>();
  parts.forEach((q, i) => {
    const s = raw[i];
    if (ok(s) && !kept.has(s.id) && (s.whole === true || count[s.id] >= need)) { kept.add(s.id); q.skill = { id: s.id }; } else q.skill = null;
  });
}
/** A saved skill place, made safe: a skill this game knows that fits the weapon, or empty. */
export function cleanPartSkill(raw: unknown, baseId: string): PartSkill | null {
  const s = raw as PartSkill | null | undefined;
  if (!s || typeof s !== 'object' || typeof s.id !== 'string' || !skillFits(s.id, baseId)) return null;
  return { id: s.id };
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
