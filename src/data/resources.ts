// THINGS TO GATHER (V3 stage 2). Everything here is data: to add one, add a line.
//
// The owner: "every floor should have unique resoruces" and "kicking demon trees should drop demon fruits".
// So: every tower floor (but a throne room) has ONE thing found only there, gathered from the spots in its
// key areas; and every land has a fruit, shaken out of its tall scenery with a kick.
// What they are made into is in recipes (the next step of stage 2).
// A floor's find is also a MATERIAL (the owner's brief of 2026-12-22): a skin of a form, the last thing on its line.
// Which thing is which form is Fable's sorting. Quicksilver, a liquid metal, is the one that "can fit in two slots".

import type { FormId } from './materials';
import type { Good } from './overworld';

export type ResourceKind = 'plant' | 'ore' | 'part' | 'fruit' | 'food' | 'qifruit' | 'blood'; // the last two are made, not found (src/data/recipes.ts)

export interface ResourceDef {
  id: string;
  name: string;
  kind: ResourceKind; // decides its picture
  color: number;
  land: string; // the theme it comes from
  from: string; // told to the player: where it is found
  forms?: FormId[]; // a floor's find is a material: the form it is a skin of (MATERIAL_FORMS in src/data/materials.ts); rarely two
}

const res = (id: string, name: string, kind: ResourceKind, color: number, land: string, from: string, ...forms: FormId[]): ResourceDef => ({ id, name, kind, color, land, from, ...(forms.length ? { forms } : {}) });

export const RESOURCES: Record<string, ResourceDef> = Object.fromEntries([
  // the Demon Lands
  res('emberroot', 'Ember Root', 'plant', 0xff7a2e, 'demons', 'The Demon Wilds', 'logs'),
  res('brimstone', 'Brimstone Shard', 'ore', 0xffd23e, 'demons', 'The Demon Kingdom Outskirts', 'ingot'),
  res('hornfiling', 'Horn Filings', 'part', 0xc8402e, 'demons', 'The Demon Capital', 'clump'),
  res('royalash', 'Royal Ash', 'ore', 0xb8a0a0, 'demons', 'The Demon Palace', 'clump'),
  res('demonfruit', 'Demon Fruit', 'fruit', 0xff3b1e, 'demons', 'kicked out of the scenery of the Demon Lands'),
  // the Lands of the Dead
  res('gravemoss', 'Grave Moss', 'plant', 0x3aff7a, 'undead', 'The Grave Wilds', 'clump'),
  res('tombdust', 'Tomb Dust', 'ore', 0xc8c8b0, 'undead', 'The Necropolis Outskirts', 'ingot'),
  res('soulwax', 'Soul Wax', 'part', 0x9af0d0, 'undead', 'The City of the Dead', 'bucket'),
  res('gravepear', 'Grave Pear', 'fruit', 0x8affb0, 'undead', 'kicked out of the scenery of the Lands of the Dead'),
  // the Sunken Mire
  res('bogreed', 'Bog Reed', 'plant', 0xa8c83a, 'swamp', 'The Drowned Marsh', 'logs'),
  res('glowcap', 'Glowcap', 'plant', 0x5af0c8, 'swamp', 'The Goblin Warrens', 'clump'),
  res('warpaint', 'War Paint', 'part', 0xd8c832, 'swamp', 'The Orc War Camp', 'bucket'),
  res('bogberry', 'Bog Berries', 'fruit', 0xd8e04a, 'swamp', 'kicked out of the scenery of the Sunken Mire'),
  // the Silk Deeps
  res('rawsilk', 'Raw Silk', 'part', 0xe8e0ff, 'spiders', 'The Webbed Tunnels', 'sheet'),
  res('broodshell', 'Brood Shell', 'ore', 0xc84dff, 'spiders', 'The Hatchery', 'ingot'),
  res('venomgland', 'Venom Gland', 'part', 0xa0ff4a, 'spiders', 'The City of Silk', 'bucket'),
  res('silkfig', 'Silk Fig', 'fruit', 0xd88aff, 'spiders', 'kicked out of the scenery of the Silk Deeps'),
  // the Black Spire
  res('moonpetal', 'Moon Petal', 'plant', 0xa8d8ff, 'spire', 'The Spire Gardens', 'sheet'),
  res('runechalk', 'Rune Chalk', 'ore', 0xf2f2f2, 'spire', 'The Apprentice Halls', 'ingot'),
  res('blackink', 'Forbidden Ink', 'part', 0x6a5aff, 'spire', 'The Forbidden Library', 'bucket'),
  res('quicksilver', 'Quicksilver', 'ore', 0xc8d8e8, 'spire', 'The Laboratory', 'ingot', 'bucket'),
  res('starplum', 'Star Plum', 'fruit', 0x5ac8ff, 'spire', 'kicked out of the scenery of the Black Spire'),
  // THE WILDS of the overworld (Phase 1, piece 5; owner, archive N128): one thing for each of the world's four goods,
  // gathered where the ground is rich in it (WILD_RESOURCE). They are cooked at the workbench (src/data/recipes.ts) and
  // traded at a market's board (GOODS_OF in src/data/economy.ts).
  res('wildmillet', 'Wild Millet', 'plant', 0xe8d06a, 'overworld', 'gathered in the wild places of the world, most where the ground is rich in food'),
  // (Phase 2, piece 3: the overworld's own materials. They are of no land, so a part forged of them is a plain one,
  // with no element; how pure they are follows the ground they came from: `groundPurity` in src/sim/smithing.ts)
  res('ironstone', 'Ironstone', 'ore', 0xb86a4a, 'overworld', 'gathered in the wild places of the world, most where the ground is rich in ore', 'clump'),
  res('pinewood', 'Seasoned Pinewood', 'plant', 0xa8743a, 'overworld', 'gathered in the wild places of the world, most where the ground is rich in wood', 'logs'),
  res('riverjade', 'River Jade', 'ore', 0x5ad8a0, 'overworld', 'gathered in the wild places of the world, most where the ground is rich in fine things'),
  res('ironingot', 'Iron Ingot', 'ore', 0xc8c8d8, 'overworld', 'smelted from ironstone by any blacksmith of the overworld', 'ingot'),
  res('hempcloth', 'Hemp Cloth', 'part', 0xd8c8a0, 'overworld', 'bought at a market\'s board', 'sheet'),
  res('pineresin', 'Pine Resin', 'part', 0xd89a3a, 'overworld', 'boiled down from pinewood at the workbench', 'bucket'),
  // (Phase 2, piece 4: what a yard grows and a hunt brings. CROPS in src/data/farming.ts; the rules are src/sim/farming.ts)
  res('wheat', 'Wheat', 'plant', 0xf0c850, 'overworld', 'grown in a plot from a handful of itself, or bought at a market\'s board'),
  res('greens', 'Greens', 'plant', 0x7ad85a, 'overworld', 'grown in a plot from a handful of itself, or bought at a market\'s board'),
  res('tea', 'Tea Leaves', 'plant', 0x4a9a6a, 'overworld', 'grown in a plot from a handful of itself, or bought at a market\'s board'),
  res('rawmeat', 'Raw Meat', 'part', 0xd85a5a, 'overworld', 'left by the beasts of the wilds, or bought at a market where food is plentiful'),
].map((d) => [d.id, d]));

/** What is gathered in the wild places of the world, for each of the four goods a ground can be rich in (GROUNDS in src/data/overworld.ts). */
export const WILD_RESOURCE: Record<Good, string> = { food: 'wildmillet', ore: 'ironstone', wood: 'pinewood', lux: 'riverjade' };

/** The one thing found only on each floor, by the floor's tile set (see src/data/floors.ts). Throne rooms have none. */
export const FLOOR_RESOURCE: Record<string, string> = {
  demon_wilds: 'emberroot', demon_outskirts: 'brimstone', demon_city: 'hornfiling', demon_palace: 'royalash',
  undead_wilds: 'gravemoss', undead_outskirts: 'tombdust', undead_city: 'soulwax',
  swamp_marsh: 'bogreed', swamp_warrens: 'glowcap', swamp_camp: 'warpaint',
  spider_tunnels: 'rawsilk', spider_hatchery: 'broodshell', spider_city: 'venomgland',
  spire_gardens: 'moonpetal', spire_halls: 'runechalk', spire_library: 'blackink', spire_sanctum: 'quicksilver',
};

/** Each land's fruit, by theme. */
export const LAND_FRUIT: Record<string, string> = { demons: 'demonfruit', undead: 'gravepear', swamp: 'bogberry', spiders: 'silkfig', spire: 'starplum' };

// The knobs.
export const GATHER = {
  nodeMin: 1, nodeMax: 2, // what one gathering spot gives
  treeChance: 0.4, // this share of a floor's tall scenery holds its land's fruit, shown on it; a kick always knocks it down (owner, 2026-12-20)
};
