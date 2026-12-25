// WHAT GATHERED THINGS ARE FOR (V3 stage 2): things to eat, and the recipes that make them.
// All data: a new food is one line in MADE, one in USES and one in RECIPES.
//
// - A land's fruit can be eaten as it is, for a little health.
// - FOOD (cooked at the workbench in town) heals a lot.
// - QI FRUITS (also made there) refill qi or make you stronger, faster or tougher for a while.
// Each land's floors give the makings of that land's food and qi fruits, so every thing gathered has a use.

import { BLOOD2, BLOODS, BLOODS2, blood2Id, blood2Text, bloodId, bloodText } from './blood';
import { SEGMENTS } from './floors';
import { FLOOR_RESOURCE, LAND_FRUIT, RESOURCES, type ResourceDef } from './resources';

export type BuffKind = 'might' | 'swift' | 'guard';

/** What eating one does. Fractions are of your full health; qi is in full charges of each ranged weapon you carry. */
export interface UseDef { heal?: number; qi?: number; buff?: BuffKind; seconds?: number; blood?: boolean } // blood: a monster's blood, drunk once and for good

export interface RecipeDef { id: string; needs: Record<string, number>; makes: number; form?: string; at?: 'stove' } // form: only this land's true monster can make it. at: cooked at a stove (yours, or an inn's kitchen), not made at the workbench

/**
 * A need that more than one thing answers (Phase 2, piece 4): "grain" is wheat from a yard or millet from the wilds.
 * A recipe names the group in its `needs`; what is taken from a pack is the first of these it holds, then the next.
 */
export const GROUPS: Record<string, { name: string; of: string[] }> = {
  grain: { name: 'Grain', of: ['wheat', 'wildmillet'] },
};

// The knobs.
export const BELT = { slots: 3, cooldown: 1.2 }; // seconds between one bite and the next
export const BUFFS: Record<BuffKind, { name: string; amount: number; color: number; about: string }> = {
  might: { name: 'MIGHT', amount: 0.25, color: 0xff7a2e, about: '+25% damage' },
  swift: { name: 'SWIFTNESS', amount: 0.2, color: 0x5af0ff, about: '+20% speed' },
  guard: { name: 'IRON SKIN', amount: 0.3, color: 0xc8c8d8, about: '30% less damage taken' },
};
const RAW = 0.1, MEAL = 0.45, SNACK = 0.15, LAST = 45;
const BREAD = 0.25, SANDWICH = 0.7, FED = 120; // (bread "heals a little", a sandwich "a lot and leaves you well fed for a while": the plan, piece 4)

const made = (id: string, name: string, kind: 'food' | 'qifruit', color: number, land: string, from = 'made at the workbench in town'): ResourceDef => ({ id, name, kind, color, land, from });

/** The things that are made, not found. */
export const MADE: Record<string, ResourceDef> = Object.fromEntries([
  made('emberstew', 'Ember Stew', 'food', 0xff7a2e, 'demons'),
  made('brimfruit', 'Brimstone Qi Fruit', 'qifruit', 0xffd23e, 'demons'),
  made('hornfruit', 'Horned Qi Fruit', 'qifruit', 0xc8402e, 'demons'),
  made('ashfruit', 'Ashen Qi Fruit', 'qifruit', 0xb8a0a0, 'demons'),
  made('mosspie', 'Grave Moss Pie', 'food', 0x3aff7a, 'undead'),
  made('dustfruit', 'Tomb Qi Fruit', 'qifruit', 0xc8c8b0, 'undead'),
  made('waxfruit', 'Soul Qi Fruit', 'qifruit', 0x9af0d0, 'undead'),
  made('reedbroth', 'Reed Broth', 'food', 0xa8c83a, 'swamp'),
  made('glowfruit', 'Glowing Qi Fruit', 'qifruit', 0x5af0c8, 'swamp'),
  made('paintfruit', 'War Qi Fruit', 'qifruit', 0xd8c832, 'swamp'),
  made('silkwrap', 'Silk-wrapped Figs', 'food', 0xe8e0ff, 'spiders'),
  made('shellfruit', 'Shell Qi Fruit', 'qifruit', 0xc84dff, 'spiders'),
  made('venomfruit', 'Venom Qi Fruit', 'qifruit', 0xa0ff4a, 'spiders'),
  made('mooncake', 'Moon Petal Cake', 'food', 0xa8d8ff, 'spire'),
  made('chalkfruit', 'Rune Qi Fruit', 'qifruit', 0xf2f2f2, 'spire'),
  made('inkfruit', 'Ink Qi Fruit', 'qifruit', 0x6a5aff, 'spire'),
  made('silverfruit', 'Quicksilver Qi Fruit', 'qifruit', 0xc8d8e8, 'spire'),
  // THE OWNER'S CHAIN (archive N117, N129): wheat, bread, meat, a sandwich. Cooked at a stove, or by an inn's kitchen
  made('bread', 'Bread', 'food', 0xe8c070, 'overworld', 'baked at a stove from grain and firewood, or bought at an inn'),
  made('sandwich', 'Sandwich', 'food', 0xd8a050, 'overworld', 'made at a stove from bread and meat, or bought at an inn'),
].map((d) => [d.id, d]));

/** Everything a pack can hold: what is found and what is made. */
export const THINGS: Record<string, ResourceDef> = { ...RESOURCES, ...MADE, ...BLOODS, ...BLOODS2 };

const meal: UseDef = { heal: MEAL };
const qi: UseDef = { qi: 1, buff: 'might', seconds: LAST };
const swift: UseDef = { heal: SNACK, buff: 'swift', seconds: LAST };
const guard: UseDef = { heal: SNACK, buff: 'guard', seconds: LAST };

/** What can be eaten, and what it does. */
export const USES: Record<string, UseDef> = {
  demonfruit: { heal: RAW }, gravepear: { heal: RAW }, bogberry: { heal: RAW }, silkfig: { heal: RAW }, starplum: { heal: RAW },
  emberstew: meal, mosspie: meal, reedbroth: meal, silkwrap: meal, mooncake: meal,
  brimfruit: qi, dustfruit: qi, glowfruit: qi, shellfruit: qi, chalkfruit: qi,
  hornfruit: swift, waxfruit: swift, paintfruit: swift, venomfruit: swift, inkfruit: swift,
  ashfruit: guard, silverfruit: guard,
  greens: { heal: RAW }, bread: { heal: BREAD }, sandwich: { heal: SANDWICH, buff: 'guard', seconds: FED },
  ...Object.fromEntries([...Object.keys(BLOODS), ...Object.keys(BLOODS2)].map((id) => [id, { blood: true }])),
};

const recipe = (id: string, needs: Record<string, number>): RecipeDef => ({ id, needs, makes: 1 });

/** What the workbench can make. A land's food takes two of its fruit and its first floor's find; its qi fruits take one fruit and two of a later floor's. */
export const RECIPES: RecipeDef[] = [
  recipe('emberstew', { demonfruit: 2, emberroot: 1 }), recipe('brimfruit', { demonfruit: 1, brimstone: 2 }), recipe('hornfruit', { demonfruit: 1, hornfiling: 2 }), recipe('ashfruit', { demonfruit: 1, royalash: 2 }),
  recipe('mosspie', { gravepear: 2, gravemoss: 1 }), recipe('dustfruit', { gravepear: 1, tombdust: 2 }), recipe('waxfruit', { gravepear: 1, soulwax: 2 }),
  recipe('reedbroth', { bogberry: 2, bogreed: 1 }), recipe('glowfruit', { bogberry: 1, glowcap: 2 }), recipe('paintfruit', { bogberry: 1, warpaint: 2 }),
  recipe('silkwrap', { silkfig: 2, rawsilk: 1 }), recipe('shellfruit', { silkfig: 1, broodshell: 2 }), recipe('venomfruit', { silkfig: 1, venomgland: 2 }),
  recipe('mooncake', { starplum: 2, moonpetal: 1 }), recipe('chalkfruit', { starplum: 1, runechalk: 2 }), recipe('inkfruit', { starplum: 1, blackink: 2 }), recipe('silverfruit', { starplum: 1, quicksilver: 2 }),
  // at a stove: bread from two of grain (wheat or wild millet) baked over a log of pinewood; a sandwich from bread and meat
  { ...recipe('bread', { grain: 2, pinewood: 1 }), at: 'stove' }, { ...recipe('sandwich', { bread: 1, rawmeat: 1 }), at: 'stove' },
  // a material of the overworld (Phase 2, piece 3): pinewood boiled down to resin, the "bucket" a Core or a Sash likes best
  recipe('pineresin', { pinewood: 4 }),
  // tier 2 blood: a guardian's potion and a few of the thing found only on its floor (a ruler's throne room has none: the land's fruit)
  ...SEGMENTS.flatMap((s) => s.floors.map((f, i): RecipeDef => ({ id: blood2Id(s.theme, i), needs: { [bloodId(s.theme, i)]: 1, [(!f.final && FLOOR_RESOURCE[f.tileset]) || LAND_FRUIT[s.theme]]: BLOOD2.need }, makes: 1, form: s.theme }))),
];

/** In plain words, what eating one does. */
export function useText(id: string): string {
  const u = USES[id];
  if (!u) return '';
  if (u.blood) return BLOODS2[id] ? blood2Text(id) : bloodText(id);
  const parts: string[] = [];
  if (u.heal) parts.push(`heals ${Math.round(u.heal * 100)}% of your health`);
  if (u.qi) parts.push('refills your qi');
  if (u.buff) parts.push(`${BUFFS[u.buff].about} for ${u.seconds}s`);
  return parts.join(', ');
}
