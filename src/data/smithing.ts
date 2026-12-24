// BLACKSMITHING: the numbers and the words (owner, 2026-12-22, archive N95 to N97). "There's a skill called
// blacksmithing that you get the first time you talk to the blacksmith ... after every floor you can talk to him
// for a free blacksmithing level (but only while you are lower level than him), you can also pay him to forge
// things for you using his level, I plan to make levels like runescape". It is kept across lives ("A", N96). A
// material's purity caps the tier of a part forged of it, and the level decides how close it comes ("A", N97).
// Every number here is Fable's first guess (docs/DECISIONS.md, "The forge, built"). The rules are src/sim/smithing.ts.

import type { FormId } from './materials';

export const SMITHING = {
  top: 99, // the highest level ("certain special things can push you beyond 99": nothing does yet)
  // experience to go from level L to L + 1: xpBase + xpStep * L (so about 32,000 in all to reach 99)
  xpBase: 30,
  xpStep: 6,
  // ---- forging a part
  perTier: 12, // levels for each tier: a smith of level 12 forges Blue as a rule, 24 Orange ... 84 Dark Matter
  lucky: 0.05, // the chance a forged part comes out a tier better than the level gave (never above what the material can bear)
  favoured: 6, // the form a slot likes best counts as this many levels more
  cost: 3, // how many of one material a part takes
  forgeXp: 20, // experience for a part you forged yourself: this, times (its tier + 1)
  // ---- purity (owner, N96: "the purity of materials increases as you go up"; N97: it caps the tier)
  purityLeast: 0.04, // what the poorest ground of the overworld gives
  // PURITY FROM THE GROUND (Phase 2, piece 3; owner, archive N96, N97): what is gathered, mined or bought in a place of
  // the overworld is as pure as its ground is rich in that good: this at the richest (it can be forged into Blue)...
  purityRich: 0.16,
  purityVein: 0.25, // ...and this at a spirit vein, whatever is gathered there: the purity of the Tower's first floor (Orange). The overworld never out-forges the Tower's first floor
  smelt: 3, // ironstone for one Iron Ingot, smelted at any blacksmith
  smeltFee: 4, // gems an ingot, where ore costs the usual
  // (owner, 2026-12-23, archive N108: the forge keeps pace with the loot. A floor's material can become the best tier
  // that floor drops; among the floors that drop the same best tier, the first is this much of a tier short of full)
  purityBand: 0.4,
  // ---- loose parts
  bag: 6, // how many loose parts you can carry
  // ---- taking a part off a weapon (the owner's brief, archive N92: "Low Blacksmithing skill / DIY extraction has
  // a high chance to shatter/break the part (risk scales up with part rarity)")
  extract: { even: 0.5, perLevel: 0.025, least: 0.05, most: 0.95 }, // the chance it comes off whole: `even` at the level its tier asks, and this much more or less for each level above or below
  extractXp: 12, // experience when it comes off whole: this, times (its tier + 1)
  shatterXp: 4, // and when it shatters (you learn from that too)
  // ---- the smith who does it for you ("Paying a specialist Blacksmith NPC ... sharply raises extraction success odds for a fee")
  edge: 0.25, // a smith's hands: this much surer than his level alone
  // (owner, archive N129, decision 2: the Tower's first floor is the ceiling of the overworld at a world's start. He
  // was level 30 everywhere until Phase 2, piece 3.)
  townLevel: 24, // a blacksmith of the overworld where no land of the Tower has been heard of: he forges Orange
  townPerLand: 12, // and a tier better for each land his place has heard was cleared (src/sim/climb.ts)
  hiddenLevel: 36, // a smith hidden in the tower, on the first land's first floor
  hiddenPerLand: 10, // and this much better for each land below him (was 8: with 10 he forges about what his floor drops, N108)
  hiddenPerFloor: 1, // and for each floor of his own land
  forgeFee: 40, // gems, times the tier's price mark (RARITIES.refineCostMult), for a part he forges of your material
  extractFee: 60, // the same for a part he takes off
};

/** The form each kind of part likes best (Fable's sorting): a part forged of it comes out as if you were a few levels better. */
export const SLOT_FORM: Record<string, FormId> = {
  blade: 'ingot', hilt: 'clump', handle: 'logs', core: 'bucket', channel: 'sheet', grip: 'logs',
  // a robe's and boots' parts (owner, 2026-12-23, archive N110: "Yes we can add them to the forge")
  cloth: 'sheet', lining: 'clump', sash: 'bucket', sole: 'logs', upper: 'sheet', binding: 'ingot',
};

/** What the blacksmith says. `learn`: the first time you talk to him. `lesson`: a free lesson. `done`: you have caught up with him. */
export const SMITH_TALK = {
  learn: ['"Hah! Look at those soft hands."', '"Hold this hammer. No, the other end."', '"I\'ll teach ya to forge. Come back after every floor ya clear,', 'and I\'ll show ya a bit more. No charge. Till ya know what I know."'],
  lesson: ['"Back in one piece? Good. Watch the colour of the steel, not the hammer."'],
  done: ['"I\'ve nothing left to teach ya. Find a better smith than me, higher up."'],
};
