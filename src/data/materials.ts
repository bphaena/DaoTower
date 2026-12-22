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
}

export const MATERIALS: Record<string, MaterialDef> = {
  demons: { id: 'demons', name: 'Demon' },
  spiders: { id: 'spiders', name: 'Silk' },
  undead: { id: 'undead', name: 'Death' },
  spire: { id: 'spire', name: 'Arcane' },
  swamp: { id: 'swamp', name: 'Mire' },
};
/** A part of no land's material. It has no word in a part's name: a "Grey Blade" is a plain one. */
export const PLAIN = 'Plain';
