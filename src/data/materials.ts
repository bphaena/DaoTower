// WHAT A PART IS MADE OF (owner, 2026-12-22, archive N83: "Maybe we do material based rolls like you could roll a
// demon part an undead part and an overworld part?"; the brief of 2026-12-22: "the material carries the element (a
// demon-land ingot makes a fire part)"). A part is made of one land's material, or of none of them: plain, from the
// overworld. The material is the part's `land`, as it has been since parts were first found in lands.
//
// The names are the owner's, from the table of elements: "Demon = fire; Silk = wood; Death = earth + metal;
// Arcane = metal + water; Mire = water + wood". What each is made of is LAND_ELEMENTS in src/data/elements.ts.
// The rules that read this are in src/sim/partnames.ts.

export interface MaterialDef {
  id: string; // the land's id
  name: string; // in a part's name: "Gold Demon Core"
  frame: 'fire' | 'bone' | 'web' | 'rune' | 'vine'; // how a part of it is framed on a reel (owner, 2026-12-22: "demons have a red fire border, undead have a bone border, spiders have a web background, etc"; the last two are Fable's)
}

export const MATERIALS: Record<string, MaterialDef> = {
  demons: { id: 'demons', name: 'Demon', frame: 'fire' },
  spiders: { id: 'spiders', name: 'Silk', frame: 'web' },
  undead: { id: 'undead', name: 'Death', frame: 'bone' },
  spire: { id: 'spire', name: 'Arcane', frame: 'rune' },
  swamp: { id: 'swamp', name: 'Mire', frame: 'vine' },
};
/** The "land" of the overworld's own materials (ironstone, an iron ingot, pinewood, hemp cloth, pine resin): of no land of the Tower. A part forged of one is plain. */
export const OVERWORLD = 'overworld';
/** A part of no land's material. It has no word in a part's name: a "Grey Blade" is a plain one. */
export const PLAIN = 'Plain';

// THE FORMS A MATERIAL COMES IN (the owner's brief of 2026-12-22, step 2: "About 10 to 20 material forms for weapons
// and gear, and about 10 more for everything else. First forms: ingot (any metal), logs (any wood), clumps (any soft
// material), sheets (cloth or paper), buckets (liquid)."). These are the first five. Every thing found on a floor is
// a skin of one of them (src/data/resources.ts says which: Fable's sorting, first guesses), "and maybe rarely a
// single material that can fit in two slots". The blacksmith's recipes will ask for forms, not for things.
export type FormId = 'ingot' | 'logs' | 'clump' | 'sheet' | 'bucket';
export interface FormDef { id: FormId; name: string; of: string } // of: what it is, in the owner's words
export const MATERIAL_FORMS: Record<FormId, FormDef> = {
  ingot: { id: 'ingot', name: 'Ingot', of: 'any metal' },
  logs: { id: 'logs', name: 'Logs', of: 'any wood' },
  clump: { id: 'clump', name: 'Clump', of: 'any soft material' },
  sheet: { id: 'sheet', name: 'Sheet', of: 'cloth or paper' },
  bucket: { id: 'bucket', name: 'Bucket', of: 'liquid' },
};
