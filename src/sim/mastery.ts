// PROFICIENCY AND AFFINITY, the sums (owner, 2026-12-19). What your practice with a kind of weapon and your
// bond with one weapon are worth, and how they grow. The numbers are in src/data/mastery.ts; using a kind's
// skill is in skills.ts (kept apart so the fighting code can read these sums without a circle of imports).

import { MASTERY, SKILLS, type SkillDef } from '../data/mastery';
import { weaponSkills } from './partskills';
import type { Gear, Player, World } from './types';

const levelOf = (xp: number, table: number[]): number => { let l = 1; while (l < table.length && xp >= table[l]) l++; return l; };

/** Your skill with a kind of weapon: 1 to 10. */
export const profLevel = (p: Player, baseId: string): number => levelOf(p.prof[baseId] ?? 0, MASTERY.profLevels);
/** Your bond with this weapon alone, from using it: 1 to 5. */
export const ownAffinity = (g: Gear): number => levelOf(g.aff ?? 0, MASTERY.affLevels);
/** What counts: a master of the kind knows any such weapon at once. */
export const affinityLevel = (p: Player, g: Gear): number =>
  Math.min(MASTERY.affLevels.length, Math.max(ownAffinity(g), Math.floor(profLevel(p, g.baseId) / MASTERY.affPerProf)));

/** How far along the present level, 0 to 1 (1 at the top level). */
const along = (xp: number, table: number[]): number => { const l = levelOf(xp, table); return l >= table.length ? 1 : (xp - table[l - 1]) / (table[l] - table[l - 1]); };
export const profAlong = (p: Player, baseId: string): number => along(p.prof[baseId] ?? 0, MASTERY.profLevels);
export const affAlong = (g: Gear): number => along(g.aff ?? 0, MASTERY.affLevels);

/** How much harder this weapon hits in these hands. */
export const masteryDamage = (p: Player, g: Gear): number =>
  (1 + MASTERY.profDamage * (profLevel(p, g.baseId) - 1)) * (1 + MASTERY.affDamage * (affinityLevel(p, g) - 1));

/** The first skill of the weapon in your hands, if its parts carry one (no proficiency is needed: owner, 2026-12-21, archive N73). */
export function skillOf(p: Player): SkillDef | undefined {
  const s = weaponSkills(p.weapon)[0];
  return s ? SKILLS[s.id] : undefined;
}
/** A master of a kind (proficiency 10) hits harder with that kind's own skill. */
export const skillMight = (p: Player, g: Gear, skillId: string = g.baseId): number => (skillId === g.baseId && profLevel(p, g.baseId) >= MASTERY.mightAt ? MASTERY.might : 1);

/** A hit with this weapon landed (and perhaps killed): both kinds of practice grow. */
export function practise(w: World, p: Player, g: Gear, killed: boolean): void {
  const xp = MASTERY.xpHit + (killed ? MASTERY.xpKill : 0);
  const prof = profLevel(p, g.baseId), aff = ownAffinity(g);
  p.prof[g.baseId] = (p.prof[g.baseId] ?? 0) + xp;
  g.aff = (g.aff ?? 0) + xp;
  const now = profLevel(p, g.baseId);
  if (now > prof) w.events.push({ type: 'mastery', what: 'prof', baseId: g.baseId, level: now, playerId: p.id });
  if (ownAffinity(g) > aff) w.events.push({ type: 'mastery', what: 'aff', baseId: g.baseId, level: ownAffinity(g), playerId: p.id });
}
/** The weapon (in hand or in the second slot) that a shot came from. */
export const gearOf = (p: Player, gearId: number | undefined): Gear | undefined => [p.weapon, p.offhand].find((g): g is Gear => !!g && g.id === gearId);
