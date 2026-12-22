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
//   - FROM THE WEAPON. What its parts carry (src/sim/partskills.ts: a whole one, three pieces, or two for a weaker
//     version) is an ability. You can use it before your practice has opened it, but you must know the weapon: each
//     ability has a GRADE, and a grade needs a bond with that weapon and a proficiency with its kind (ABILITY_NEEDS).
//     The kind's own skill is grade 1 and needs nothing; a skill borrowed from another kind of weapon is grade 2.
//
// partskills.ts says what a weapon carries. This file says what THIS PLAYER can do with it, and is what the keys,
// the HUD and the cards read. Nothing here is saved.

import { ABILITY_NEEDS, MASTERY, SKILLS, type SkillDef } from '../data/mastery';
import { affinityLevel, profLevel } from './mastery';
import { skillsHeld, weaponSkills, type WeaponSkill } from './partskills';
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
  if (own) {
    const i = out.findIndex((s) => s.id === own);
    if (i < 0) out.push({ id: own, weak: false, tree: true });
    else if (out[i].weak) out[i] = { id: own, weak: false, tree: true };
  }
  return out.sort((a, b) => Number(a.weak) - Number(b.weak));
}
/** The first skill of the weapon in your hands, if you have one. */
export function skillOf(p: Player): SkillDef | undefined {
  const s = skillsOf(p, p.weapon)[0];
  return s ? SKILLS[s.id] : undefined;
}

export interface HeldSkill {
  id: string;
  /** whole / weak: you can use it. pieces: the weapon holds too few. locked: the weapon gives it, but you do not know the weapon well enough. tree: yours by practice. later: the kind's own skill, which your practice has not opened yet. */
  state: 'whole' | 'weak' | 'pieces' | 'locked' | 'tree' | 'later';
  have: number; need: number; // pieces
  bond?: number; prof?: number; // locked: what it needs
}
/** Everything to say about this weapon's skills in these hands: for the cards and the HUD. */
export function heldFor(p: Player, g: Gear): HeldSkill[] {
  const own = treeSkill(p, g.baseId);
  const out: HeldSkill[] = skillsHeld(g).map((s) => {
    if (s.state === 'pieces') return s;
    if (own === s.id) return { ...s, state: 'tree' as const };
    if (!abilityReady(p, g, s.id)) return { ...s, state: 'locked' as const, ...abilityNeeds(s.id, g.baseId) };
    return s;
  });
  // the kind's own skill has a line of its own when the weapon does not give it: yours, or when it will be
  if (ownRow(g)) out.unshift(own ? { id: own, state: 'tree', have: 0, need: 0 } : { id: g.baseId, state: 'later', have: 0, need: 0, prof: MASTERY.skillAt });
  return out;
}
/** Does the kind's own skill get a line of its own on this weapon's card (the weapon does not give it, whole or weaker)? */
const ownRow = (g: Gear): boolean => !!SKILLS[g.baseId] && !skillsHeld(g).some((s) => s.id === g.baseId && s.state !== 'pieces');
/** How many lines heldFor gives for this weapon, whoever holds it: for the height of its card. */
export const heldRows = (g: Gear): number => skillsHeld(g).length + (ownRow(g) ? 1 : 0);
