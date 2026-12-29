// THE ASSET MANIFEST — the single list of every picture and sound in the game.
//
// Game code only ever asks for an asset by its key (for example 'char_imp_0').
// To swap in a bought sprite pack later, change an entry here from
//   { kind: 'generated', ... }  to  { kind: 'file', url: 'assets/whatever.png' }
// and no game code has to change.

import { ARMOR_BASES } from '../data/armor';
import { GEM_DENOMS } from '../data/balance';
import { ENEMIES } from '../data/enemies';
import { THEMES, TILESETS } from '../data/floors';
import { CROP_IDS } from '../data/farming';
import { FURNITURE_IDS } from '../data/house';
import { THINGS } from '../data/recipes';
import { CHIME_COLORS } from '../data/trials';
import { WILD_RESOURCE, FLOOR_RESOURCE, LAND_FRUIT, RESOURCES } from '../data/resources';
import { WEAPON_BASES } from '../data/weapons';
import * as D from './draw';
import * as T from './things';
import { BUILDING_ART, BUILDING_SIZE, board, carriage, cart, gatehouse, inn, rampartTower, roadGate, signpost, stake, waystone } from './places';
import { CARD_H, CARD_W, partCard } from './cards';
import { FIT_ART, entry } from './rooms';
import * as DJ from './dojo';
import { MATERIALS } from '../data/materials';

export type ImageAsset =
  | { kind: 'generated'; w: number; h: number; draw: (c: CanvasRenderingContext2D) => void }
  | { kind: 'file'; url: string };

export type SoundAsset =
  | { kind: 'synth'; notes: SynthNote[] }
  | { kind: 'file'; url: string };

export interface SynthNote {
  wave: 'sine' | 'square' | 'sawtooth' | 'triangle' | 'noise';
  from: number; to?: number; // pitch in Hz (slides from -> to)
  dur: number; // seconds
  vol?: number;
  at?: number; // start delay in seconds
}

const gen = (w: number, h: number, draw: (c: CanvasRenderingContext2D) => void): ImageAsset => ({ kind: 'generated', w, h, draw });

// How each two-legged character looks. Readable at a glance: every type has its own silhouette + colours.
export const LOOKS: Record<string, D.Look> = {
  // you, and the people of the overworld
  cultivator: { skin: '#f0c8a0', hair: '#1a1420', head: 'topknot', top: '#f2f2f2', top2: '#3a8aff', pants: '#2a3a6a', shoes: '#1a1420', extra: ['robe', 'sash'] },
  elder: { skin: '#e8c4a8', hair: '#e8e8f0', head: 'long', top: '#7a5ab0', top2: '#ffd23e', pants: '#3a2a5a', shoes: '#2a1a0a', extra: ['robe', 'beard', 'staff', 'sash'], hunch: true, eye: '#1a1020' },
  villager: { skin: '#e0b088', hair: '#c8a05a', head: 'hat', top: '#5a8a4a', pants: '#6a5a3a', shoes: '#3a2a1a' },
  child: { skin: '#f0c8a0', hair: '#2a1a0a', head: 'messy', top: '#e0603a', pants: '#3a4a7a', shoes: '#3a2a1a' },
  // the people you see in a settlement's streets, and the guards of one with a wall or a barracks (owner, archive N128: "ambient background life")
  townsman: { skin: '#e0b088', hair: '#2a1a0a', head: 'topknot', top: '#4a6a9a', pants: '#3a3a4a', shoes: '#2a1a0a' },
  townswoman: { skin: '#f0c8a0', hair: '#1a1420', head: 'long', top: '#b84a6a', top2: '#ffd23e', pants: '#6a2a3a', shoes: '#2a1a0a', extra: ['robe', 'sash'] },
  farmer: { skin: '#d8a070', hair: '#c8a05a', head: 'hat', top: '#9a8a4a', pants: '#5a4a2a', shoes: '#3a2a1a', extra: ['apron'] },
  merchant: { skin: '#e8c4a8', hair: '#3a2a1a', head: 'hat', top: '#7a3a8a', top2: '#ffd23e', pants: '#3a2a4a', shoes: '#1a1020', extra: ['robe', 'sash'], wide: true },
  guard: { skin: '#e0b088', hair: '#3a3a44', head: 'helm', top: '#5a6a7a', top2: '#b8302a', pants: '#3a4450', shoes: '#1a1a22', extra: ['pauldrons', 'blade'] },
  // the people of the roads (Phase 3, piece 2): a caravan's hired guards (the `guard` above is one), a kingdom's soldiers in blue, their captain
  guardarcher: { skin: '#e0b088', hair: '#3a3a44', head: 'hat', top: '#5a6a7a', top2: '#b8302a', pants: '#3a4450', shoes: '#1a1a22', extra: ['bow'] },
  soldier: { skin: '#e0b088', hair: '#2a2a33', head: 'helm', top: '#3a5a9a', top2: '#c8c8d8', pants: '#2a3450', shoes: '#14141c', extra: ['pauldrons', 'blade'] },
  soldierarcher: { skin: '#e8c4a8', hair: '#2a2a33', head: 'helm', top: '#3a5a9a', top2: '#c8c8d8', pants: '#2a3450', shoes: '#14141c', extra: ['bow'] },
  captain: { skin: '#e0b088', hair: '#1a1420', head: 'helm', top: '#2a3a7a', top2: '#ffd23e', pants: '#1c2440', shoes: '#000', eye: '#1a1020', extra: ['pauldrons', 'cape', 'blade', 'sash'], wide: true },
  // the bandits of the world's camps and strongholds: leather, a red rag, whatever they stole
  bandit: { skin: '#d8a070', hair: '#2a1a0a', head: 'hood', top: '#5a3a2a', top2: '#8a2a24', pants: '#3a2a1a', shoes: '#1a1008', eye: '#1a1020', extra: ['blade', 'sash'] },
  banditarcher: { skin: '#e0b088', hair: '#3a2a1a', head: 'hat', top: '#4a5a3a', top2: '#8a2a24', pants: '#3a3a2a', shoes: '#1a1008', eye: '#1a1020', extra: ['bow'] },
  banditbrute: { skin: '#c89060', hair: '#1a1410', head: 'bald', top: '#4a3020', top2: '#8a8a8a', pants: '#2a1a10', shoes: '#140c06', eye: '#1a1020', extra: ['pauldrons', 'club'], wide: true },
  banditchief: { skin: '#d8a070', hair: '#3a3a44', head: 'helm', top: '#2a2a33', top2: '#c8a03a', pants: '#1c1c22', shoes: '#000', eye: '#ffe14a', extra: ['pauldrons', 'cape', 'blade', 'sash'], wide: true },
  // demons: super red
  imp: { skin: '#e0452e', hair: '#7a1410', head: 'horns', top: '#8a1a12', pants: '#5a100c', shoes: '#2a0806', eye: '#ffe14a', extra: ['wings'], top2: '#5a100c' },
  cultist: { skin: '#3a0a0a', hair: '#b81e14', head: 'hood', top: '#b81e14', top2: '#ffb42e', pants: '#5a100c', shoes: '#1c0606', eye: '#ffb42e', extra: ['robe', 'sash'] },
  witch: { skin: '#d87a6a', hair: '#2a0a10', head: 'hat', top: '#5a0f2a', top2: '#ff6a1e', pants: '#2a0810', shoes: '#1c0606', eye: '#ff6a1e', extra: ['robe', 'staff'] },
  brute: { skin: '#b8281c', hair: '#2a0a0a', head: 'bighorns', top: '#3a0c0c', top2: '#8a8a8a', pants: '#2a0808', shoes: '#140404', eye: '#ffe14a', extra: ['pauldrons', 'tusks'], wide: true },
  fiendling: { skin: '#ff5a3a', hair: '#7a1410', head: 'horns', top: '#c8301c', pants: '#7a1410', shoes: '#3a0a08', eye: '#ffffff' },
  chieftain: { skin: '#c8301c', hair: '#1c0606', head: 'bighorns', top: '#5a2a14', top2: '#ffb42e', pants: '#3a1a0c', shoes: '#140404', eye: '#ffe14a', extra: ['pauldrons', 'tusks', 'sash'], wide: true },
  crimsonblade: { skin: '#f0b8a8', hair: '#c81424', head: 'long', top: '#1c0608', top2: '#c81424', pants: '#1c0608', shoes: '#000', eye: '#ff2e4a', extra: ['sash', 'blade'] },
  hellpriest: { skin: '#d8907a', hair: '#ff6a1e', head: 'crown', top: '#7a0f16', top2: '#ffb42e', pants: '#3a060a', shoes: '#1c0406', eye: '#ff6a1e', extra: ['robe', 'staff', 'sash'], wide: true },
  general: { skin: '#b8281c', hair: '#3a3a44', head: 'helm', top: '#2a2a33', top2: '#c81424', pants: '#1c1c22', shoes: '#000', eye: '#ffe14a', extra: ['pauldrons', 'cape', 'blade'], wide: true },
  demonking: { skin: '#a81c14', hair: '#140404', head: 'crown', top: '#1c0608', top2: '#8a0f16', pants: '#140406', shoes: '#000', eye: '#ffe14a', extra: ['pauldrons', 'cape', 'tusks', 'wings'], wide: true },
  // undead: dark with glowing green
  bonearcher: { skin: '#d8d8c0', hair: '#d8d8c0', head: 'skull', top: '#2a323a', top2: '#0e1216', pants: '#8a8a78', shoes: '#5a5a4c', eye: '#3aff7a', extra: ['ribs', 'bow'] },
  ghoul: { skin: '#7a9a7a', hair: '#2a3a2a', head: 'messy', top: '#3a4438', pants: '#2a302a', shoes: '#1a1e1a', eye: '#3aff7a', extra: ['tatters'], hunch: true },
  wraith: { skin: '#0a0d10', hair: '#1a2a26', head: 'hood', top: '#1a2a26', pants: '#1a2a26', shoes: '#1a2a26', eye: '#3aff7a', extra: ['ghost'] },
  plaguebearer: { skin: '#8aa85a', hair: '#3a4a1a', head: 'bald', top: '#4a5a2a', top2: '#9aff3a', pants: '#2a341a', shoes: '#1a1e10', eye: '#d8ff6a', extra: ['apron'], wide: true },
  deathknight: { skin: '#d8d8c0', hair: '#1a2028', head: 'helm', top: '#1a2028', top2: '#3aff7a', pants: '#12161c', shoes: '#000', eye: '#3aff7a', extra: ['pauldrons', 'blade'], wide: true },
  skeleton: { skin: '#e8e8d0', hair: '#e8e8d0', head: 'skull', top: '#c8c8b0', top2: '#12161c', pants: '#c8c8b0', shoes: '#8a8a78', eye: '#3aff7a', extra: ['ribs'] },
  gravewarden: { skin: '#9ab09a', hair: '#12161c', head: 'hood', top: '#1e2a24', top2: '#3aff7a', pants: '#12161c', shoes: '#000', eye: '#3aff7a', extra: ['robe', 'staff', 'pauldrons'], wide: true },
  wraithblade: { skin: '#0a0d10', hair: '#22342e', head: 'hood', top: '#22342e', top2: '#5affc0', pants: '#22342e', shoes: '#22342e', eye: '#5affc0', extra: ['ghost', 'blade', 'sash'] },
  colossus: { skin: '#e8e8d0', hair: '#e8e8d0', head: 'skull', top: '#b8b8a0', top2: '#0e1216', pants: '#b8b8a0', shoes: '#8a8a78', eye: '#9aff6a', extra: ['ribs', 'pauldrons', 'tusks'], wide: true },
  // the Sunken Mire: goblins (small, big ears) and orcs (broad, tusked), mud and sickly yellow
  slinger: { skin: '#7ab83a', hair: '#3a2a1a', head: 'bald', top: '#6a4a2a', pants: '#4a3a2a', shoes: '#2a1a0a', eye: '#ffe14a', extra: ['ears'] },
  shaman: { skin: '#6aa83a', hair: '#4a2a5a', head: 'hood', top: '#4a2a5a', top2: '#9ad832', pants: '#2a1a3a', shoes: '#1a1020', eye: '#d8ff6a', extra: ['ears', 'robe', 'staff'] },
  sapper: { skin: '#8ab83a', hair: '#5a4a3a', head: 'helm', top: '#7a4a1a', top2: '#ff7a2e', pants: '#4a3a2a', shoes: '#2a1a0a', eye: '#ffe14a', extra: ['ears', 'apron'] },
  crusher: { skin: '#4a7a3a', hair: '#1a1a1a', head: 'messy', top: '#5a4a3a', top2: '#8a8a8a', pants: '#3a2a1a', shoes: '#1a1008', eye: '#ffe14a', extra: ['pauldrons', 'tusks', 'club'], wide: true },
  runt: { skin: '#9ad84a', hair: '#3a2a1a', head: 'bald', top: '#5a4a2a', pants: '#3a2a1a', shoes: '#2a1a0a', eye: '#ffffff', extra: ['ears'] },
  goblinking: { skin: '#7ab83a', hair: '#3a2a1a', head: 'crown', top: '#8a2a24', top2: '#ffd23e', pants: '#4a3a2a', shoes: '#2a1a0a', eye: '#ffe14a', extra: ['ears', 'cape', 'tusks'], wide: true },
  boghag: { skin: '#6a9a6a', hair: '#c8d8c0', head: 'long', top: '#2a3a2a', top2: '#9ad832', pants: '#1a2a1a', shoes: '#101a10', eye: '#d8ff6a', extra: ['robe', 'staff', 'tatters'], hunch: true, wide: true },
  blademaster: { skin: '#4a7a3a', hair: '#1a1a1a', head: 'topknot', top: '#3a2a1a', top2: '#d88a32', pants: '#2a1a10', shoes: '#000', eye: '#ffb42e', extra: ['tusks', 'blade', 'sash', 'pauldrons'], wide: true },
  orcwarlord: { skin: '#3a6a2a', hair: '#1a1a1a', head: 'bighorns', top: '#2a2a2a', top2: '#d8a032', pants: '#1a1a1a', shoes: '#000', eye: '#ffe14a', extra: ['pauldrons', 'cape', 'tusks', 'club'], wide: true },
  // the Silk Deeps: the half-spider folk, pale and violet
  weaver: { skin: '#c8b8e0', hair: '#e8e4f4', head: 'long', top: '#3a2a5a', top2: '#e8e4f4', pants: '#1a1026', shoes: '#1a1026', eye: '#c84dff', extra: ['spider', 'robe'] },
  venomsac: { skin: '#a8c87a', hair: '#2a3a1a', head: 'bald', top: '#2a3a1a', top2: '#a0ff4a', pants: '#1a2410', shoes: '#101808', eye: '#a0ff4a', extra: ['spider', 'apron', 'flask'], wide: true },
  silkguard: { skin: '#c8b8e0', hair: '#2a2244', head: 'helm', top: '#2a2244', top2: '#c84dff', pants: '#1a1026', shoes: '#000', eye: '#c84dff', extra: ['spider', 'pauldrons', 'blade'], wide: true },
  broodwarden: { skin: '#b8a8d0', hair: '#1a1026', head: 'hood', top: '#1a1026', top2: '#c84dff', pants: '#0e0a16', shoes: '#000', eye: '#c84dff', extra: ['spider', 'pauldrons', 'staff'], wide: true },
  silkdancer: { skin: '#e8dcf0', hair: '#e8e4f4', head: 'long', top: '#e8e4f4', top2: '#c84dff', pants: '#b8b0d0', shoes: '#3a2a5a', eye: '#c84dff', extra: ['spider', 'sash', 'blade'] },
  venomseer: { skin: '#b8d8a0', hair: '#2a1a3a', head: 'crown', top: '#2a1a3a', top2: '#a0ff4a', pants: '#1a1026', shoes: '#000', eye: '#a0ff4a', extra: ['spider', 'robe', 'staff', 'eyes'], wide: true },
  // the Black Spire: wizards and the things they made, midnight blue and cold light
  apprentice: { skin: '#e8c8a8', hair: '#2a3a8a', head: 'hat', top: '#2a3a8a', top2: '#5ac8ff', pants: '#1a2040', shoes: '#101428', extra: ['robe', 'staff'], eye: '#1a1020' },
  armor: { skin: '#0a0c14', hair: '#8ab4d8', head: 'helm', top: '#6a8ab0', top2: '#5ac8ff', pants: '#4a6a90', shoes: '#3a4a6a', eye: '#5ac8ff', extra: ['pauldrons', 'plate', 'blade'], wide: true },
  hexer: { skin: '#d8c0e0', hair: '#3a1a6a', head: 'hood', top: '#3a1a6a', top2: '#8a6aff', pants: '#1e0e3a', shoes: '#100820', eye: '#c8a0ff', extra: ['robe', 'sash'] },
  alchemist: { skin: '#e0c8a0', hair: '#e8e8f0', head: 'messy', top: '#e8e8d8', top2: '#4affc8', pants: '#3a3a4a', shoes: '#1a1a24', eye: '#1a1020', extra: ['apron', 'flask'] },
  golem: { skin: '#5a6a8a', hair: '#5a6a8a', head: 'bald', top: '#4a5a7a', top2: '#5ac8ff', pants: '#3a4a6a', shoes: '#2a3a5a', eye: '#5ac8ff', extra: ['pauldrons', 'plate'], wide: true },
  homunculus: { skin: '#7affd8', hair: '#3ac8a0', head: 'bald', top: '#3ac8a0', pants: '#2a9a7a', shoes: '#1a6a5a', eye: '#ffffff' },
  headmaster: { skin: '#e0c0a0', hair: '#1c2240', head: 'hat', top: '#1c2240', top2: '#ffd23e', pants: '#0e1226', shoes: '#000', eye: '#5ac8ff', extra: ['robe', 'staff', 'sash', 'cape'], wide: true },
  spellblade: { skin: '#e8d0c0', hair: '#5ac8ff', head: 'long', top: '#14203a', top2: '#5ac8ff', pants: '#0a1222', shoes: '#000', eye: '#5ac8ff', extra: ['sash', 'blade', 'cape'] },
  ironcolossus: { skin: '#3a4458', hair: '#8ab4d8', head: 'helm', top: '#55607a', top2: '#ffd23e', pants: '#3a4458', shoes: '#1c2230', eye: '#ffd23e', extra: ['pauldrons', 'plate'], wide: true },
  grandalchemist: { skin: '#d8c8a0', hair: '#4affc8', head: 'messy', top: '#2a2a3a', top2: '#4affc8', pants: '#1a1a24', shoes: '#000', eye: '#4affc8', extra: ['apron', 'flask', 'pauldrons'], wide: true },
  archmage: { skin: '#d8d8f0', hair: '#e8e8ff', head: 'crown', top: '#0e0e2a', top2: '#5ac8ff', pants: '#08081a', shoes: '#000', eye: '#5ac8ff', extra: ['robe', 'staff', 'cape', 'beard', 'sash'], wide: true },
  // friends
  // the defenders of a place, in a battle at its gate (src/sim/siege.ts): townsmen with spears' worth of courage, and the wall's archers
  ally_outlaw: { skin: '#d8a070', hair: '#2a1a0a', head: 'hood', top: '#5a3a2a', top2: '#c8a03a', pants: '#3a2a1a', shoes: '#1a1008', extra: ['blade', 'sash'] }, // (one of the band of a camp of your own: a bandit, with your gold at his belt)
  ally_fighter: { skin: '#dca880', hair: '#2a2420', head: 'long', top: '#3a4a6a', top2: '#c9a23a', pants: '#2a3044', shoes: '#16161e', extra: ['blade', 'sash'] }, // (a sword for hire who walks with you: src/sim/hire.ts)
  ally_militia: { skin: '#e0b088', hair: '#5a4030', head: 'hat', top: '#8a6a3a', top2: '#d8c890', pants: '#5a4a32', shoes: '#2a2018', extra: ['blade'] },
  ally_wallarcher: { skin: '#e0b088', hair: '#3a3a44', head: 'helm', top: '#5a6a7a', top2: '#d8c890', pants: '#3a4450', shoes: '#1a1a22', extra: ['bow'] },
  ally_skeleton: { skin: '#e8f0ff', hair: '#e8f0ff', head: 'skull', top: '#c8d8f0', top2: '#2a4a8a', pants: '#c8d8f0', shoes: '#8a9ab8', eye: '#5ac8ff', extra: ['ribs', 'blade'] },
  lichking: { skin: '#d8e8d0', hair: '#0e1216', head: 'crown', top: '#141a22', top2: '#3aff7a', pants: '#0e1216', shoes: '#000', eye: '#3aff7a', extra: ['robe', 'staff', 'cape', 'sash'], wide: true },
};
// (the watch and the swords of a place, Reset Pass 1, piece 1B: rows of how a person FIGHTS. Each is drawn with his own look, `Enemy.look`; these are what such a row looks like with none)
// (the Rune Dojo's sparring partners: src/data/runes.ts, FIGHTERS)
LOOKS.dojo_fighter = { skin: '#e0b088', hair: '#1a1420', head: 'topknot', top: '#b8302a', top2: '#1a1420', pants: '#2a2a33', shoes: '#14141c', extra: ['sash'] };
LOOKS.dojo_master = { skin: '#e8c4a8', hair: '#f0f0f8', head: 'long', top: '#1a1a26', top2: '#ffd23e', pants: '#12121a', shoes: '#000', eye: '#1a1020', extra: ['robe', 'beard', 'sash'] };
LOOKS.dojo_guard = { skin: '#e0b088', hair: '#3a3a44', head: 'helm', top: '#3a6a5a', top2: '#d8c890', pants: '#2a4038', shoes: '#14141c', extra: ['pauldrons', 'sash'] };
LOOKS.watch_spear = LOOKS.guard; LOOKS.watch_bow = LOOKS.guardarcher; LOOKS.swordsman = LOOKS.captain; LOOKS.swordmaster = LOOKS.elder;
// Four-legged ones.
export const BEASTS: Record<string, { body: string; dark: string; eye: string; bone?: boolean; spider?: boolean }> = {
  hellhound: { body: '#8a1a12', dark: '#3a0806', eye: '#ffb42e' },
  bonehound: { body: '#d8d8c0', dark: '#3a4438', eye: '#3aff7a', bone: true },
  warg: { body: '#6a5a3a', dark: '#3a2a1a', eye: '#ffe14a' },
  spitter: { body: '#3a2a5a', dark: '#1a1026', eye: '#a0ff4a', spider: true },
  cavespider: { body: '#2a2233', dark: '#0e0a16', eye: '#ff3a5a', spider: true },
  spiderling: { body: '#4a3a6a', dark: '#1a1026', eye: '#c84dff', spider: true },
  broodmother: { body: '#2a1a3a', dark: '#0e0816', eye: '#ff3a5a', spider: true },
  // the beasts of the overworld's wild places, by their ground
  jackal: { body: '#c8a05a', dark: '#7a5a2a', eye: '#ffe14a' },
  boar: { body: '#5a4030', dark: '#2a1a10', eye: '#ff5a3a' },
  wolf: { body: '#8a8a96', dark: '#4a4a56', eye: '#ffe14a' },
  thicketspider: { body: '#3a5a2a', dark: '#1a2a10', eye: '#ffd23e', spider: true },
  stalker: { body: '#b89a6a', dark: '#6a5230', eye: '#7affc8' },
  cliffspitter: { body: '#7a7a86', dark: '#3a3a44', eye: '#ff7a2e', spider: true },
  frosthound: { body: '#e0ecf8', dark: '#8aa0c0', eye: '#5ac8ff' },
  fenlurker: { body: '#4a6a3a', dark: '#22341a', eye: '#d8ff6a' },
  mirecrawler: { body: '#5a4a2a', dark: '#2a2210', eye: '#9aff3a', spider: true },
};

function build(): Record<string, ImageAsset> {
  const m: Record<string, ImageAsset> = {
    tile_path: gen(16, 16, D.tilePath),
    prop_furnace: gen(22, 34, D.furnace),
    prop_arrival: gen(16, 16, D.arrivalPad),
    prop_towerGate: gen(56, 62, D.towerGate),
    prop_healer: gen(66, 44, D.stall('healer')),
    prop_shop: gen(66, 44, D.stall('shop')),
    prop_smith: gen(66, 44, D.stall('smith')),
    prop_storage: gen(66, 44, D.stall('storage')),
    prop_house_0: gen(98, 62, D.house('#8a2a24')),
    prop_house_1: gen(98, 62, D.house('#2a5a7a')),
    prop_stele: gen(20, 34, D.stele),
    prop_worldGate: gen(56, 50, D.worldGate),
    prop_home: gen(98, 62, D.house('#2f6a4a', true)),
    prop_chest_closed: gen(22, 20, T.chest(false)),
    prop_chest_open: gen(22, 20, T.chest(true)),
    prop_chest_sealed: gen(22, 20, T.chestSealed),
    prop_shrine_sealed: gen(22, 32, T.shrine(false)),
    prop_shrine_free: gen(22, 32, T.shrine(true)),
    prop_door: gen(20, 24, T.door),
    prop_mirror: gen(16, 30, T.mirror),
    prop_altar: gen(34, 34, T.altar),
    pick_qi: gen(12, 12, D.qiOrb),
    pick_health: gen(11, 10, D.heart),
    fx_shadow: gen(16, 8, D.shadow),
    fx_glow: gen(64, 64, D.glow),
    fx_pixel: gen(2, 2, D.pixel),
    wpn_fists: gen(20, 11, D.weapon('fists')),
  };
  // every tile set paints its own floor, walls, guardian-room floor, obstacle and scenery
  for (const t of Object.values(TILESETS)) {
    m[`tile_${t.id}_floor`] = gen(16, 16, D.tileFloor(t.floor));
    m[`tile_${t.id}_road`] = gen(16, 16, D.tileRoad(t.floor));
    m[`tile_${t.id}_wall`] = gen(16, 16, t.edge ? D.tileEdge(t.edge, t.wall, false) : D.tileWall(t.wall));
    m[`tile_${t.id}_face`] = gen(16, 16, t.edge ? D.tileEdge(t.edge, t.wall, true) : D.tileFace(t.face));
    if (t.alt) m[`tile_${t.id}_alt`] = gen(16, 16, D.tileFloor(t.alt));
    m[`tile_${t.id}_boss`] = gen(16, 16, D.tileBoss(t.bossFloor));
    m[`tile_${t.id}_low`] = gen(16, 16, D.tileLow(t.low));
    if (t.pool) m[`tile_${t.id}_pool`] = gen(16, 16, D.tilePool(t.pool));
    m[`prop_${t.id}_decor`] = gen(18, 34, D.decor(t.decor));
  }
  // fruit hanging on tall scenery (owner, 2026-12-20): one picture for each kind of scenery and each land's fruit
  for (const kind of new Set(Object.values(TILESETS).map((t) => t.decor.kind))) for (const id of Object.values(LAND_FRUIT)) {
    if (RESOURCES[id]) m[`prop_fruit_${kind}_${id}`] = gen(18, 34, D.fruitOn(kind, RESOURCES[id].color));
  }
  for (const th of Object.values(THEMES)) {
    m[`prop_portal_${th.id}_closed`] = gen(20, 30, D.portal(false, th.color));
    m[`prop_portal_${th.id}_open`] = gen(20, 30, D.portal(true, th.color));
    m[`prop_seal_${th.id}`] = gen(14, 16, D.sealSign(th.color));
    // the hidden market's two keepers, in the land's colour
    m[`prop_towerSmith_${th.id}`] = gen(30, 34, T.keeper('smith', th.color));
    m[`prop_towerShop_${th.id}`] = gen(30, 34, T.keeper('merchant', th.color));
  }
  for (const [id, look] of Object.entries(LOOKS)) for (let f = 0; f < 3; f++) m[`char_${id}_${f}`] = gen(D.PERSON_W, D.PERSON_H, D.person(look, f));
  for (const [id, look] of Object.entries(BEASTS)) for (let f = 0; f < 3; f++) m[`char_${id}_${f}`] = gen(D.BEAST_W, D.BEAST_H, D.beast(look, f));
  GEM_DENOMS.forEach((d, i) => { m[`gem_${i}`] = gen(9, 10, D.gem(d.color)); });
  for (const id of Object.keys(WEAPON_BASES)) m[`wpn_${id}`] = gen(20, 11, D.weapon(id));
  for (const id of Object.keys(ARMOR_BASES)) m[`arm_${id}`] = gen(16, 16, T.armorIcon(id));
  // the Rune Dojo (src/assets/dojo.ts)
  m.prop_dojoBench = gen(36, 30, DJ.dojoBench); m.prop_dojoRack = gen(34, 36, DJ.dojoRack); m.prop_dojoGong = gen(28, 36, DJ.dojoGong); m.prop_dojoDoor = gen(44, 48, DJ.dojoDoor);
  for (let f = 0; f < 3; f++) m[`char_dojo_dummy_${f}`] = gen(24, 30, DJ.dojoDummy);
  m.fx_fist = gen(10, 10, DJ.fist);
  m.fx_arm = gen(8, 10, DJ.arm);
  if (!m.wpn_staff) m.wpn_staff = gen(20, 11, DJ.staffInHand);
  // a settlement's Town Hall and what stands in its building slots (src/sim/nodes.ts)
  for (const [id, paint] of Object.entries(BUILDING_ART)) m[`prop_building_${id}`] = gen(BUILDING_SIZE.w, BUILDING_SIZE.h, paint);
  // the inside of a building, and the door into it (src/data/rooms.ts)
  for (const [id, f] of Object.entries(FIT_ART)) m[`prop_fit_${id}`] = gen(f.w, f.h, f.draw);
  m.prop_entry = gen(20, 30, entry);
  m.prop_waystone = gen(20, 34, waystone);
  m.prop_roadgate = gen(26, 32, roadGate);
  // a settlement's stone wall (owner, archive N128): its tiles, its gatehouses, the corner towers of a heavy one; and a bridge
  for (const level of [1, 2]) {
    m[`tile_rampart${level}_wall`] = gen(16, 16, D.tileRampart(level, false));
    m[`tile_rampart${level}_face`] = gen(16, 16, D.tileRampart(level, true));
    m[`prop_gatehouse${level}`] = gen(34, 44, gatehouse(level));
  }
  m.prop_rampart = gen(22, 46, rampartTower);
  m.tile_bridge = gen(16, 16, D.tileBridge);
  m.prop_signpost = gen(16, 26, signpost);
  m.prop_inn = gen(BUILDING_SIZE.w, BUILDING_SIZE.h, inn);
  m.prop_carriage = gen(66, 44, carriage);
  m.prop_stake = gen(18, 30, stake); // wild ground that can be settled (src/sim/founding.ts)
  m.prop_board = gen(30, 34, board); // a market's board and counter (src/sim/market.ts)
  // a plot of the yard, by how it stands (src/sim/farming.ts: `plotLook`)
  for (const stage of ['empty', 'sown', 'grow', 'lost'] as const) m[`prop_plot_${stage}`] = gen(16, 16, T.plotArt(stage));
  for (const id of CROP_IDS) m[`prop_plot_ripe_${id}`] = gen(16, 16, T.plotArt('ripe', RESOURCES[id].color));
  // things to gather: each one's small picture, the spot it is gathered from, and a pack left on the ground
  m.prop_workbench = gen(26, 22, T.workbench);
  // the pieces of a puzzle room's puzzle
  m.prop_brazier_off = gen(16, 24, T.brazier(false)); m.prop_brazier_on = gen(16, 24, T.brazier(true));
  CHIME_COLORS.forEach((col, i) => { m[`prop_chime_${i}`] = gen(14, 28, T.chime(col)); });
  m.prop_rune_off = gen(16, 16, T.rune(false)); m.prop_rune_on = gen(16, 16, T.rune(true));
  m.prop_plate = gen(16, 16, T.plate); m.prop_stone = gen(18, 20, T.stone);
  for (const d of Object.values(THINGS)) m[`res_${d.id}`] = gen(12, 12, T.resIcon(d.kind, d.color));
  // the slot machine's part cards: a frame for each material, and a plain one
  m.card_plain = gen(CARD_W, CARD_H, partCard());
  for (const d of Object.values(MATERIALS)) m[`card_${d.id}`] = gen(CARD_W, CARD_H, partCard(d.frame));
  for (const id of [...Object.values(FLOOR_RESOURCE), ...Object.values(WILD_RESOURCE)]) m[`prop_node_${id}`] = gen(18, 18, T.nodeProp(RESOURCES[id].kind, RESOURCES[id].color));
  m.pick_pack = gen(14, 14, T.bundle);
  // what falls from a cart broken open, good by good (src/sim/carts.ts)
  [T.loadSack, T.loadCrate, T.loadBundle, T.loadCasket].forEach((paint, i) => { m[`load_${i}`] = gen(14, 14, paint); });
  // a cart and a carriage as bodies on the road: standing, and rolling (two pictures, a pixel apart: it jolts)
  for (let f = 0; f < 3; f++) { const jolt = (paint: (c: CanvasRenderingContext2D) => void) => (c: CanvasRenderingContext2D) => { if (f === 2) c.translate(0, 1); paint(c); }; m[`char_cart_${f}`] = gen(66, 44, jolt(cart)); m[`char_coach_${f}`] = gen(66, 44, jolt(carriage)); }
  for (const [id, f] of Object.entries(T.FURNITURE_ART)) m[`furn_${id}`] = gen(f.w, f.h, f.draw);
  for (const [id, s] of Object.entries(D.SHOTS)) m[`proj_${id}`] = gen(s.w, s.h, s.draw);
  return m;
}

export const IMAGES: Record<string, ImageAsset> = build();

/** Every enemy must have a picture, and every shot a picture. Used by the tests. */
export function missingAssets(): string[] {
  const missing: string[] = [];
  for (const e of Object.values(ENEMIES)) {
    if (!IMAGES[`char_${e.id}_0`]) missing.push(`char_${e.id}_0`);
    if (e.shot && !IMAGES[`proj_${e.shot}`]) missing.push(`proj_${e.shot}`);
  }
  for (const b of Object.values(WEAPON_BASES)) if (b.shot && !IMAGES[`proj_${b.shot}`]) missing.push(`proj_${b.shot}`);
  for (const t of Object.values(TILESETS)) for (const part of ['floor', 'wall', 'face', 'boss', 'low']) if (!IMAGES[`tile_${t.id}_${part}`]) missing.push(`tile_${t.id}_${part}`);
  for (const id of FURNITURE_IDS) if (!IMAGES[`furn_${id}`]) missing.push(`furn_${id}`);
  return missing;
}

const n = (wave: SynthNote['wave'], from: number, to: number, dur: number, vol = 0.2, at = 0): SynthNote => ({ wave, from, to, dur, vol, at });
const synth = (...notes: SynthNote[]): SoundAsset => ({ kind: 'synth', notes });

export const SOUNDS: Record<string, SoundAsset> = {
  // the Rune Dojo: runes shown, a counter, the three-stack, the Qi Shield (perfect, held, broken), a technique loosed
  runeTele: synth(n('triangle', 660, 990, 0.09, 0.14), n('triangle', 990, 1320, 0.12, 0.12, 0.09)),
  runeCounter: synth(n('square', 90, 40, 0.28, 0.3), n('noise', 0, 0, 0.22, 0.3), n('square', 1560, 2340, 0.1, 0.18, 0.02), n('sine', 2340, 3120, 0.3, 0.14, 0.08)),
  runeStack: synth(n('sine', 110, 30, 0.6, 0.36), n('noise', 0, 0, 0.5, 0.32), n('sawtooth', 220, 55, 0.5, 0.2), n('square', 1320, 2640, 0.14, 0.2, 0.04), n('sine', 2640, 3520, 0.5, 0.16, 0.14), n('square', 1760, 3520, 0.14, 0.16, 0.24)),
  runeClash: synth(n('sawtooth', 440, 880, 0.12, 0.14), n('square', 880, 660, 0.2, 0.12, 0.1)),
  runePerfect: synth(n('square', 1980, 2970, 0.07, 0.18), n('sine', 2970, 3960, 0.3, 0.16, 0.05), n('triangle', 1485, 1485, 0.25, 0.08, 0.05)),
  runeBlock: synth(n('square', 150, 70, 0.08, 0.16), n('noise', 0, 0, 0.06, 0.12)),
  runeBreak: synth(n('noise', 0, 0, 0.3, 0.3), n('sawtooth', 500, 60, 0.35, 0.22), n('square', 2200, 400, 0.12, 0.12)),
  runeCast: synth(n('sine', 380, 760, 0.1, 0.1), n('noise', 0, 0, 0.06, 0.06)),
  runeBurst: synth(n('sine', 160, 50, 0.24, 0.26), n('noise', 0, 0, 0.2, 0.2)),
  runeBeam: synth(n('sawtooth', 520, 480, 0.12, 0.1), n('sine', 1040, 960, 0.12, 0.06)),
  shot: synth(n('sine', 900, 300, 0.08, 0.12), n('noise', 0, 0, 0.04, 0.06)),
  shot_heavy: synth(n('square', 320, 70, 0.16, 0.14), n('noise', 0, 0, 0.14, 0.18)),
  swing: synth(n('noise', 0, 0, 0.07, 0.1), n('sine', 700, 250, 0.08, 0.05)),
  punch: synth(n('square', 160, 90, 0.05, 0.1), n('noise', 0, 0, 0.03, 0.08)),
  kick: synth(n('square', 130, 60, 0.09, 0.16), n('noise', 0, 0, 0.06, 0.12)),
  hit: synth(n('square', 220, 110, 0.05, 0.08)),
  kill: synth(n('sawtooth', 300, 60, 0.18, 0.12), n('noise', 0, 0, 0.1, 0.08)),
  hurt: synth(n('sawtooth', 180, 80, 0.2, 0.2)),
  gem: synth(n('sine', 1800, 2600, 0.05, 0.08)),
  pickup: synth(n('sine', 700, 1100, 0.1, 0.12)),
  reload: synth(n('sine', 300, 600, 0.12, 0.08), n('sine', 600, 900, 0.1, 0.06, 0.1)),
  dash: synth(n('noise', 0, 0, 0.09, 0.1), n('sine', 500, 180, 0.1, 0.08)),
  parrySwing: synth(n('triangle', 700, 1100, 0.05, 0.06)),
  parry: synth(n('square', 1800, 2600, 0.07, 0.16), n('sine', 2600, 3200, 0.2, 0.12, 0.05), n('noise', 0, 0, 0.05, 0.1)),
  switch: synth(n('square', 240, 240, 0.03, 0.08), n('square', 420, 420, 0.04, 0.08, 0.06)),
  seal: synth(n('square', 900, 600, 0.05, 0.1)),
  explosion: synth(n('sine', 140, 40, 0.3, 0.3), n('noise', 0, 0, 0.3, 0.25)),
  enemyShot: synth(n('square', 300, 700, 0.06, 0.1), n('noise', 0, 0, 0.04, 0.08)),
  enemyFan: synth(n('triangle', 1500, 900, 0.04, 0.05)),
  enemyRing: synth(n('square', 500, 300, 0.05, 0.08), n('square', 420, 260, 0.05, 0.08, 0.06)),
  enemyOrb: synth(n('sine', 900, 500, 0.08, 0.06)),
  curse: synth(n('sawtooth', 700, 200, 0.2, 0.1)),
  lob: synth(n('sine', 300, 700, 0.18, 0.08)),
  splash: synth(n('noise', 0, 0, 0.18, 0.12), n('sine', 200, 90, 0.15, 0.1)),
  morph: synth(n('sawtooth', 80, 320, 1.4, 0.18), n('square', 60, 240, 1.4, 0.08)),
  beamCharge: synth(n('sine', 300, 1800, 0.9, 0.1), n('sawtooth', 150, 900, 0.9, 0.05)),
  pause: synth(n('sine', 520, 390, 0.1, 0.1)),
  // strain: a ring starts to close, the press that meets it, the press that does not, a body giving way
  pushRing: synth(n('sine', 240, 880, 0.55, 0.09), n('triangle', 480, 1760, 0.55, 0.04)),
  pushPass: synth(n('square', 1320, 1980, 0.08, 0.14), n('sine', 1980, 2640, 0.22, 0.12, 0.06)),
  pushMiss: synth(n('sawtooth', 320, 90, 0.3, 0.16), n('noise', 0, 0, 0.12, 0.1)),
  faint: synth(n('sine', 420, 60, 0.9, 0.2), n('sawtooth', 210, 40, 0.9, 0.08)),
  menu: synth(n('sine', 660, 880, 0.08, 0.1)),
  // a puzzle room's puzzle: four chimes, a brazier catching, a stone sliding and stopping
  chime0: synth(n('sine', 523, 523, 0.45, 0.16), n('sine', 1046, 1046, 0.2, 0.05)),
  chime1: synth(n('sine', 659, 659, 0.45, 0.16), n('sine', 1318, 1318, 0.2, 0.05)),
  chime2: synth(n('sine', 784, 784, 0.45, 0.16), n('sine', 1568, 1568, 0.2, 0.05)),
  chime3: synth(n('sine', 1047, 1047, 0.45, 0.16), n('sine', 2094, 2094, 0.2, 0.05)),
  ignite: synth(n('noise', 0, 0, 0.3, 0.14), n('sine', 220, 520, 0.25, 0.1)),
  slide: synth(n('noise', 0, 0, 0.35, 0.08), n('sine', 90, 70, 0.35, 0.12)),
  thud: synth(n('sine', 120, 50, 0.16, 0.3), n('noise', 0, 0, 0.08, 0.12)),
  buy: synth(n('sine', 880, 880, 0.06, 0.12), n('sine', 1320, 1320, 0.12, 0.12, 0.07)),
  repair: synth(n('square', 1400, 1400, 0.04, 0.12), n('square', 1100, 1100, 0.04, 0.12, 0.14), n('square', 1400, 1400, 0.06, 0.12, 0.28)),
  deny: synth(n('square', 160, 120, 0.15, 0.1)),
  refineTick: synth(n('sine', 240, 300, 0.03, 0.05)),
  refineEnd: synth(n('sine', 520, 520, 0.08, 0.12), n('sine', 780, 780, 0.14, 0.12, 0.08)),
  breakthrough: synth(...[523, 659, 784, 1047, 1319, 1568, 2093].map((f, i) => n('sine', f, f, 0.16, 0.12, i * 0.09)), n('sine', 2093, 2093, 0.6, 0.1, 0.63)),
  levelUp: synth(...[392, 523, 659, 784].map((f, i) => n('triangle', f, f, 0.14, 0.14, i * 0.08))),
  counterStance: synth(n('sine', 1400, 1400, 0.3, 0.1), n('sine', 2100, 2100, 0.3, 0.05)),
  counter: synth(n('square', 1600, 400, 0.2, 0.18), n('noise', 0, 0, 0.12, 0.15)),
  portal: synth(n('sine', 523, 1047, 0.3, 0.12), n('sine', 784, 1568, 0.4, 0.1, 0.2)),
  shockwave: synth(n('sine', 110, 40, 0.4, 0.3), n('noise', 0, 0, 0.25, 0.15)),
  spray: synth(n('noise', 0, 0, 0.3, 0.12), n('sine', 500, 1200, 0.1, 0.06)),
  ascend: synth(...[523, 659, 784, 1047, 1319, 1568, 2093, 2637].map((f, i) => n('sine', f, f, 0.5, 0.1, i * 0.16))),
  segment: synth(...[523, 659, 784, 1047, 784, 1047, 1319].map((f, i) => n('square', f, f, 0.18, 0.1, i * 0.15))),
  bossRoom: synth(n('sawtooth', 110, 55, 0.6, 0.2), n('sawtooth', 165, 82, 0.6, 0.12, 0.1), n('noise', 0, 0, 0.3, 0.1)),
  death: synth(...[392, 330, 262, 196].map((f, i) => n('sawtooth', f, f * 0.95, 0.3, 0.1, i * 0.25))),
  respawn: synth(n('sine', 262, 523, 0.3, 0.12), n('sine', 392, 784, 0.3, 0.08, 0.15)),
  frost: synth(n('sine', 2400, 900, 0.35, 0.12), n('triangle', 1800, 3000, 0.2, 0.08, 0.05), n('noise', 0, 0, 0.2, 0.06)),
  summon: synth(n('sawtooth', 90, 180, 0.5, 0.12), n('square', 220, 330, 0.12, 0.08, 0.25), n('square', 330, 440, 0.12, 0.08, 0.4)),
  chest: synth(n('square', 200, 300, 0.08, 0.1), n('sine', 784, 784, 0.1, 0.12, 0.1), n('sine', 1047, 1047, 0.1, 0.12, 0.2), n('sine', 1568, 1568, 0.25, 0.12, 0.3)),
  imprint: synth(...[392, 523, 784, 1047, 1568].map((f, i) => n('sine', f, f * 2, 0.6, 0.1, i * 0.12))),
};
