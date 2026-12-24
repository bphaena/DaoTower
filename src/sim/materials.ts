// MATERIALS YOU GATHER (the owner's brief of 2026-12-22, step 2: "All the specific materials you find in floors are
// skins of the different things like ingots and maybe rarely a single material that can fit in two slots"). The thing
// found only on a floor is a material: it has a form (an ingot, logs, a clump, a sheet, a bucket) and it is of its
// land's material, which carries the element. The tables are MATERIAL_FORMS and MATERIALS in src/data/materials.ts,
// and each thing's forms are in src/data/resources.ts. What a slot machine does with one is in src/sim/machine.ts;
// what the blacksmith forges of them is the next piece.

import { MATERIAL_FORMS, MATERIALS, OVERWORLD, PLAIN, type FormId } from '../data/materials';
import { RESOURCES } from '../data/resources';
import { packCount } from './inventory';
import type { Player } from './types';

/** The forms a gathered thing can stand in for (none: it is not a material). */
export const formsOf = (id: string): FormId[] => RESOURCES[id]?.forms ?? [];
/** Is this thing a material: it has a form, and it is of a land of the Tower or of the overworld (Phase 2, piece 3: ironstone, an iron ingot, pinewood, hemp cloth, pine resin). */
export const isMaterial = (id: string): boolean => formsOf(id).length > 0 && (!!MATERIALS[RESOURCES[id].land] || RESOURCES[id].land === OVERWORLD);
/** Is it one of the overworld's own materials: of no land, so a part forged of it is plain. */
export const isPlainMaterial = (id: string): boolean => isMaterial(id) && RESOURCES[id].land === OVERWORLD;
/** The land whose material it is (the material carries the element), or null: no material, or a plain one of the overworld. */
export const materialLand = (id: string): string | null => (isMaterial(id) && !isPlainMaterial(id) ? RESOURCES[id].land : null);
/** In words: "Demon ingot", "Arcane ingot or bucket", "Plain clump". Empty for a thing that is no material. */
export function materialWords(id: string): string {
  if (!isMaterial(id)) return '';
  const land = materialLand(id);
  return `${land ? MATERIALS[land].name : PLAIN} ${formsOf(id).map((f) => MATERIAL_FORMS[f].name.toLowerCase()).join(' or ')}`;
}
/** What it is for, in a few words, where it is gathered. */
export function materialNote(id: string): string {
  if (!isMaterial(id)) return '';
  const land = materialLand(id);
  return land ? `${materialWords(id)}: feed a furnace for ${MATERIALS[land].name} parts` : `${materialWords(id)}: a blacksmith forges plain parts of it`;
}
/** The materials in a pack, in the order of the table (so the list does not jump about). The overworld's own are among them: `towerMaterials` leaves them out. */
export const towerMaterials = (p: Player): { id: string; n: number }[] => packMaterials(p).filter((m) => !isPlainMaterial(m.id));
export const packMaterials = (p: Player): { id: string; n: number }[] => Object.keys(RESOURCES).filter((id) => isMaterial(id) && packCount(p, id) > 0).map((id) => ({ id, n: packCount(p, id) }));
