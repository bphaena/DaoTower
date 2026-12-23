// WHAT YOU CAN USE OF A WEAPON'S SKILLS (owner, 2026-12-22, archive N86 and N87).
//
// "there will be skill trees where you can unlock sword skills, some swords might come with sword skills (or special
// skills like fireball) letting you use a skill before you've technically unlocked it." (N86)
// "Skill on weapons should require certain bond and proficiency levels that scales based on how good the skill (or I
// guess ability since it's on a weapon) is." (N87)
//
// The owner's words for the kinds: a SKILL is learned by the character, on a skill tree; an ABILITY is what one weapon
// has, outside that tree. So there are two ways to a skill key:
//   - FROM YOUR OWN PRACTICE. Skill trees are not built yet (schools and teachers come later), so for now the tree of
//     a kind of weapon is one skill, that kind's own, and it opens at MASTERY.skillAt of that kind's proficiency: as
//     it did before 2026-12-22. It works with any weapon of the kind, whatever its parts carry. (Fable's reading.)
//   - FROM THE WEAPON. What its parts carry (src/sim/partskills.ts: a part holds a whole ability or nothing)
//     is an ability. You can use it before your practice has opened it, but you must know the weapon: each
//     ability has a GRADE, and a grade needs a bond with that weapon and a proficiency with its kind (ABILITY_NEEDS).
//     The kind's own skill is grade 1 and needs nothing; a skill borrowed from another kind of weapon is grade 2.
//
// partskills.ts says what a weapon carries. This file says what THIS PLAYER can do with it, and is what the keys,
// the HUD and the cards read. Nothing here is saved.

import { ABILITY_NEEDS, MASTERY, REPEAT, SKILLS, type SkillDef } from '../data/mastery';
import { affinityLevel, profLevel } from './mastery';
import { skillFits, weaponSkills, type WeaponSkill } from './partskills';
import type { Gear, Player } from './types';

/** How good an ability is on this kind of weapon: 1, 2, 3... */
export const abilityGrade = (id: string, baseId: string): number => SKILLS[id]?.grade ?? (id === baseId ? 1 : 2);
/** The bond and the proficiency an ability on a weapon of this kind needs. */
export const abilityNeeds = (id: string, baseId: string): { bond: number; prof: number } => ABILITY_NEEDS[Math.max(0, Math.min(ABILITY_NEEDS.length - 1, abilityGrade(id, baseId) - 1))];
/** Does this player know this weapon well enough to use this ability of it? */
export function abilityReady(p: Player, g: Gear, id: string): boolean {
  const n = abilityNeeds(id, g.baseId);
  return affinityLevel(p, g) >= n.bond && profLevel(p, g.baseId) >= n.prof;
}
/** The skill your own practice with this kind of weapon has opened, if any (until skill trees are built: the kind's own, at MASTERY.skillAt). */
export const treeSkill = (p: Player, baseId: string): string | null => (SKILLS[baseId] && profLevel(p, baseId) >= MASTERY.skillAt ? baseId : null);

/**
 * How many times over this player has this skill with this weapon in their hands (owner, archive N100): once for each
 * part of the weapon that carries it, if they know the weapon well enough to use it, and once more if their own
 * practice has opened it.
 */
export function skillCopies(p: Player, g: Gear | null | undefined, id: string): number {
  if (!g || !SKILLS[id]) return 0;
  const onParts = skillFits(id, g.baseId) && abilityReady(p, g, id) ? (g.parts ?? []).filter((q) => q.skill?.id === id).length : 0;
  return onParts + (treeSkill(p, g.baseId) === id ? 1 : 0);
}
/** Its charges: how many times it can be used before it must rest. One, and one more for each copy past the first. */
export const skillCharges = (p: Player, g: Gear | null | undefined, id: string): number => Math.max(1, Math.min(REPEAT.most, skillCopies(p, g, id)));
/** What having it more than once does to every use: a little more power, a little more strain. */
export const repeatPower = (p: Player, g: Gear | null | undefined, id: string): number => 1 + REPEAT.power * (skillCharges(p, g, id) - 1);
export const repeatStrain = (p: Player, g: Gear | null | undefined, id: string): number => 1 + REPEAT.strain * (skillCharges(p, g, id) - 1);
/** How many of its charges are spent and resting now. (A skill that is not resting has spent none.) */
export const chargesUsed = (p: Player, id: string): number => ((p.skillRest[id] ?? 0) > 0 ? Math.max(1, p.skillUsed?.[id] ?? 1) : 0);
/** ...and how many are ready. */
export const chargesLeft = (p: Player, g: Gear | null | undefined, id: string): number => Math.max(0, skillCharges(p, g, id) - chargesUsed(p, id));

export interface UsableSkill extends WeaponSkill { tree?: boolean } // tree: it is yours by practice, not the weapon's

/**
 * The skills this player can use with this weapon, in the order of the skill keys: the weapon's abilities they know it
 * well enough for (whole ones first), then the kind's own skill if their practice has opened it and the weapon does
 * not already give it whole.
 */
export function skillsOf(p: Player, g: Gear | null | undefined): UsableSkill[] {
  if (!g) return [];
  const out: UsableSkill[] = weaponSkills(g).filter((s) => abilityReady(p, g, s.id));
  const own = treeSkill(p, g.baseId);
  if (own && !out.some((s) => s.id === own)) out.push({ id: own, tree: true });
  return out;
}
/** The first skill of the weapon in your hands, if you have one. */
export function skillOf(p: Player): SkillDef | undefined {
  const s = skillsOf(p, p.weapon)[0];
  return s ? SKILLS[s.id] : undefined;
}

export interface HeldSkill {
  id: string;
  /** whole: the weapon gives it and you can use it. locked: the weapon gives it, but you do not know the weapon well enough. tree: yours by practice. later: the kind's own skill, which your practice has not opened yet. */
  state: 'whole' | 'locked' | 'tree' | 'later';
  bond?: number; prof?: number; // locked, later: what it needs
}
/** Everything to say about this weapon's skills in these hands: for the cards and the HUD. */
export function heldFor(p: Player, g: Gear): HeldSkill[] {
  const own = treeSkill(p, g.baseId);
  const out: HeldSkill[] = weaponSkills(g).map((s): HeldSkill => {
    if (own === s.id) return { id: s.id, state: 'tree' };
    if (!abilityReady(p, g, s.id)) return { id: s.id, state: 'locked', ...abilityNeeds(s.id, g.baseId) };
    return { id: s.id, state: 'whole' };
  });
  // the kind's own skill has a line of its own when the weapon does not give it: yours, or when it will be
  if (ownRow(g)) out.unshift(own ? { id: own, state: 'tree' } : { id: g.baseId, state: 'later', prof: MASTERY.skillAt });
  return out;
}
/** Does the kind's own skill get a line of its own on this weapon's card (the weapon does not give it)? */
const ownRow = (g: Gear): boolean => !!SKILLS[g.baseId] && !weaponSkills(g).some((s) => s.id === g.baseId);
/** How many lines heldFor gives for this weapon, whoever holds it: for the height of its card. */
export const heldRows = (g: Gear): number => weaponSkills(g).length + (ownRow(g) ? 1 : 0);
