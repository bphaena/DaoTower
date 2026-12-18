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
  slots: number; // inscription slots a fresh weapon of this rarity has
  dropWeight: number; // relative chance when loot is rolled
  refineCostMult: number; // refining furnace price multiplier
  gemValue: number; // what the weapon is worth in gems (shop prices come from this)
}

export const RARITIES: RarityDef[] = [
  { id: 'grey', name: 'Grey', color: 0x9a9a9a, glow: false, statMult: 1.0, slots: 1, dropWeight: 60, refineCostMult: 1, gemValue: 50 },
  { id: 'blue', name: 'Blue', color: 0x4a8cff, glow: false, statMult: 1.15, slots: 1, dropWeight: 25, refineCostMult: 1.5, gemValue: 120 },
  { id: 'orange', name: 'Orange', color: 0xff9a2e, glow: false, statMult: 1.3, slots: 2, dropWeight: 9, refineCostMult: 2.25, gemValue: 300 },
  { id: 'red', name: 'Red', color: 0xff3b3b, glow: false, statMult: 1.5, slots: 2, dropWeight: 4, refineCostMult: 3.5, gemValue: 700 },
  { id: 'gold', name: 'Gold', color: 0xffd23e, glow: false, statMult: 1.75, slots: 3, dropWeight: 1.5, refineCostMult: 5, gemValue: 1500 },
  { id: 'radiant', name: 'Radiant', color: 0xffffff, color2: 0xfff0b0, glow: true, glowStrength: 0.55, statMult: 2.05, slots: 3, dropWeight: 0.4, refineCostMult: 7, gemValue: 4000 },
  { id: 'prismatic', name: 'Prismatic', color: 0x2ee6d6, glow: true, statMult: 2.5, slots: 4, dropWeight: 0.08, refineCostMult: 10, gemValue: 10000 },
  { id: 'darkmatter', name: 'Dark Matter', color: 0x1a1022, color2: 0x8a4dff, glow: true, statMult: 3.1, slots: 5, dropWeight: 0.015, refineCostMult: 14, gemValue: 25000 },
];

export const RARITY_MAX = RARITIES.length - 1;
