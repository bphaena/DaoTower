// The eight rarity tiers, lowest to highest. Every number here is a tuning knob.
// (Q5: the colours are LOOT LOOT SPINN's. "Chippy" is gone and "Heavenly" is renamed "Radiant",
//  because "heavenly gear" now means something else: D64.)

export interface RarityDef {
  id: string;
  name: string;
  color: number; // main colour
  color2?: number; // second colour, used for the glow
  glow: boolean;
  glowStrength?: number; // 1 = full glow (default), lower = softer
  statMult: number; // multiplies the weapon's base stats
  dropWeight: number; // relative chance when loot is rolled
  refineCostMult: number; // refining furnace price multiplier
  gemValue: number; // what the weapon is worth in gems (shop prices come from this)
}

export const RARITIES: RarityDef[] = [
  { id: 'grey', name: 'Grey', color: 0x9a9a9a, glow: false, statMult: 1.0, dropWeight: 60, refineCostMult: 1, gemValue: 50 },
  { id: 'blue', name: 'Blue', color: 0x4a8cff, glow: false, statMult: 1.15, dropWeight: 25, refineCostMult: 1.5, gemValue: 120 },
  { id: 'orange', name: 'Orange', color: 0xff9a2e, glow: false, statMult: 1.3, dropWeight: 9, refineCostMult: 2.25, gemValue: 300 },
  { id: 'red', name: 'Red', color: 0xff3b3b, glow: false, statMult: 1.5, dropWeight: 4, refineCostMult: 3.5, gemValue: 700 },
  { id: 'gold', name: 'Gold', color: 0xffd23e, glow: false, statMult: 1.75, dropWeight: 1.5, refineCostMult: 5, gemValue: 1500 },
  { id: 'radiant', name: 'Radiant', color: 0xffffff, color2: 0xfff0b0, glow: true, glowStrength: 0.55, statMult: 2.05, dropWeight: 0.4, refineCostMult: 7, gemValue: 4000 },
  { id: 'prismatic', name: 'Prismatic', color: 0x2ee6d6, glow: true, statMult: 2.5, dropWeight: 0.08, refineCostMult: 10, gemValue: 10000 },
  // (owner, 2026-12-23, archive N108, on a perfect Dark Matter weapon dealing 25 times what it deals bare: "maybe buff
  // the underlying stats to make it more like maxed out passives gives 20x dmg? Dark matter is already hard to get."
  // So Dark Matter's own numbers are higher (was 3.1) and its passives a little weaker (TRAIT_TUNING.tierMult): a
  // perfect one is as strong as it was, and more of that is the weapon itself. Fable's numbers, first guesses.)
  { id: 'darkmatter', name: 'Dark Matter', color: 0x1a1022, color2: 0x8a4dff, glow: true, statMult: 3.6, dropWeight: 0.015, refineCostMult: 14, gemValue: 25000 },
];

export const RARITY_MAX = RARITIES.length - 1;
