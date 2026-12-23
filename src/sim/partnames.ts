// A PART IS A NAMED THING (owner, 2026-12-22, archive N83: "I think we get away from "rarity" only as parts and
// start giving them names based on A) what traits it has (if any). B) what elements is has (if any). C) What skill it
// has (if any). D) the rarity"; N84, "I agree with A": "Three reels. Each lands on a whole part, for example "Gold
// Demon Core · Split Shot · Fireball piece"").
//
// A part's name is, in order: its tier, what it is made of, which part of the weapon it is; then each passive it
// holds; then the ability in its skill place, or the piece of one. Nothing here is saved: the name is read off the part.

import { ARMOR_BASES, ARMOR_SLOTS, ARTS, ROBE_STATS } from '../data/armor';
import { MATERIALS, PLAIN } from '../data/materials';
import { SKILLS } from '../data/mastery';
import { RARITIES } from '../data/rarities';
import { partSlots, traitName, traitsOf } from './gear';
import type { Part, Trait } from './types';

/** What a part is made of: a land's material, or null for a plain one. */
export const materialOf = (q: Part): string | null => (q.land && MATERIALS[q.land] ? q.land : null);
/** The material's word: "Demon", "Silk"... and "Plain" for none. */
export const materialName = (land: string | null | undefined): string => (land && MATERIALS[land] ? MATERIALS[land].name : PLAIN);
/** Which part of the weapon it is, in words: "Blade", "Core"... (of a robe or boots: "Cloth", "Sole"...) */
export function slotName(q: Part, baseId: string): string {
  const worn = ARMOR_BASES[baseId]?.slot;
  return (worn ? ARMOR_SLOTS[worn] : partSlots(baseId)).find((s) => s.slot === q.slot)?.name ?? q.slot;
}

/** "Gold Demon Core": its tier, its material (nothing for a plain one), its place. */
export function partTitle(q: Part, baseId: string): string {
  const mat = materialOf(q);
  return `${RARITIES[q.rarity]?.name ?? ''} ${mat ? MATERIALS[mat].name + ' ' : ''}${slotName(q, baseId)}`.trim();
}
/** The passives a part holds, by name. */
export const partPassives = (q: Part): string[] => (q.traits ? traitsOf(q) : []).filter((t): t is Trait => t !== null).map(traitName);
/** The ability a part holds, by name: "Lunging Slash" (a Sash's or a Binding's art: "Fire Blast"). Null: none. */
export function partAbility(q: Part): string | null {
  const s = q.skill, d = s ? SKILLS[s.id] ?? ARTS[s.id] : undefined;
  return s && d ? d.name : null;
}
/** The extra stat a loose Lining carries, by name: "Hale". Null: none. */
export const partStat = (q: Part): string | null => (q.stat && ROBE_STATS[q.stat] ? ROBE_STATS[q.stat].name : null);
/** What a weapon is made of, in a few words: "Demon", "Demon, Demon, Mire", "Plain". */
export function madeOf(g: { parts?: Part[] }): string {
  const names = (g.parts ?? []).map((q) => materialName(materialOf(q)));
  return names.length && names.every((n) => n === names[0]) ? names[0] : names.join(', ') || PLAIN;
}
/** The whole name: "Gold Demon Core · Split Shot · Fireball piece". */
export const partName = (q: Part, baseId: string): string => [partTitle(q, baseId), ...partPassives(q), partAbility(q)].filter((s): s is string => !!s).join(' · ');
