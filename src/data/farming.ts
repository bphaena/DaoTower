// FARMING, COOKING AND A HOUSE THAT DOES SOMETHING (Phase 2 of the overworld, piece 4; the plan is
// docs/OVERWORLD_PHASE2.md). The rules are src/sim/farming.ts. Every number is a first guess of Fable's.
//
// THE OWNER'S CHAIN (archive N117, N129, decision 1): "wheat, bread, meat, a sandwich": wheat grows in your yard,
// bread is baked of it at a stove, meat comes from the beasts of the wilds, and bread and meat make a sandwich.
// The world's stockpiles and prices stay on the four buckets: a crop is a thing in your pack that belongs to one.

import type { Good } from './overworld';

/** A crop. What you plant is the crop itself (grain is seed): bought at a market's board or kept from a harvest. */
export interface CropDef {
  id: string; // the thing planted and the thing harvested (a row of RESOURCES)
  days: number; // from planting to ripe
  plant: number[]; // the seasons it can be planted in (0 spring, 1 summer, 2 autumn, 3 winter)
  yield: [number, number]; // what a plot gives, before the ground and the weather
  good: Good; // the bucket it belongs to at a market
  about: string;
}
export const CROPS: Record<string, CropDef> = {
  wheat: { id: 'wheat', days: 12, plant: [0, 1], yield: [3, 5], good: 'food', about: 'grain for bread' },
  greens: { id: 'greens', days: 5, plant: [0, 1, 2], yield: [2, 3], good: 'food', about: 'quick, and eaten as they are' },
  tea: { id: 'tea', days: 15, plant: [0, 1], yield: [2, 3], good: 'lux', about: 'a luxury, worth carrying to a city' },
};
export const CROP_IDS = Object.keys(CROPS);

export const FARM = {
  /** Plots in the yard by your house (the plan: "small enough that a harvest is a meal and some coin, not an income"). A farm you own has `farm` of them (piece 5). */
  yard: 6, farm: 12,
  /** The season in which whatever still stands in a yard is lost ("Wheat left standing into winter is lost"). A planter indoors is spared, and can be planted in any season. */
  winter: 3,
  /** A harvest is multiplied by the ground: this on ground with no richness in food, up to that on the richest. */
  rich: [0.6, 1.4] as [number, number],
  /** ...and by the season's luck, between these (the settlements' own harvests are this lucky: RULES.harvest). A year of drought and a blight on the fields count as they do for the world (RULES.drought.food, RULES.omens.blight.food). */
  luck: [0.75, 1.25] as [number, number],
  /** A beast of the wilds leaves Raw Meat this often. */
  meat: 0.35,
  /** THE BED (the owner, archive N130, answer 7: "you can lie down again only after half a day awake"): in days. */
  awake: 0.5,
  /** A night in your own bed leaves you rested: this much more strain tolerance, for so many days; twice as long with an incense burner in the house. */
  rested: 0.1, restedDays: 1, incense: 2,
  /** A weapon rack keeps this many spare weapons at home. */
  rack: 2,
  /** An inn's kitchen cooks what you bring for this many gems a dish, where food costs the usual. */
  cookFee: 3,
};

const SEASON_WORDS = ['spring', 'summer', 'autumn', 'winter'];
/** When a crop is planted outdoors, in words: "spring or summer", "spring to autumn". */
export const plantWords = (def: CropDef): string => (def.plant.length > 2 ? `${SEASON_WORDS[def.plant[0]]} to ${SEASON_WORDS[def.plant[def.plant.length - 1]]}` : def.plant.map((s) => SEASON_WORDS[s]).join(' or '));
/** A stretch of days in words a person would say: never a long decimal. */
export const aboutDays = (days: number): string => (days <= 0 ? 'no time' : days < 0.75 ? 'less than a day' : days < 1.5 ? 'a day' : `${Math.round(days)} days`);

/**
 * AN INN'S KITCHEN ("an inn sells bread and sandwiches out of the place's Food, at its price"): what a dish costs
 * where food costs the usual, and how much of the place's food it is made of. A kitchen has only so many dishes a day
 * (Fable's pick: food you carry heals in the Tower, and a purse of gems should not buy a hundred heals).
 */
export const KITCHEN = {
  dish: { bread: { gems: 15, food: 2 }, sandwich: { gems: 45, food: 4 } } as Record<string, { gems: number; food: number }>,
  day: 4,
};
