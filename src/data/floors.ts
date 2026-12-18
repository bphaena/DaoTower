// The world: tile sets, themes, the tower's segments and floors, the overworld and the Heavenly Realm.
//
// THEMES ARE DATA (brief, section 1). To add a theme: add its tile sets and theme here, its enemies
// in enemies.ts and their looks in src/assets/manifest.ts, then add a segment to SEGMENTS. No new code.

import type { Behavior } from './enemies';

// ------------------------------------------------------------------ tile sets (art descriptions)

export type FloorPattern = 'cracks' | 'flagstones' | 'brick' | 'carpet' | 'grass' | 'soil' | 'cloud';
export type LowKind = 'rock' | 'bush' | 'tomb' | 'brazier' | 'bones' | 'crate' | 'cloud';
export type DecorKind = 'tree' | 'pillar' | 'statue' | 'spike' | 'lantern';

export interface TilesetDef {
  id: string;
  floor: { pattern: FloorPattern; base: number; alt: number; speck: number };
  wall: { base: number; light: number; dark: number };
  face: { base: number; trim: number; detail: number; glow?: number }; // the front of a wall, seen from below
  bossFloor: { base: number; alt: number; line: number; rune: number };
  low: { kind: LowKind; a: number; b: number; c: number }; // low obstacle: blocks walking, shots fly over
  decor: { kind: DecorKind; a: number; b: number; c: number }; // tall scenery: blocks everything
  minimap: { floor: string; wall: string; low: string; boss: string };
}

const ts = (t: TilesetDef) => t;
export const TILESETS: Record<string, TilesetDef> = {
  // --- demons: super red
  demon_wilds: ts({
    id: 'demon_wilds', floor: { pattern: 'soil', base: 0x5a1410, alt: 0x6e1c14, speck: 0xff5a2e },
    wall: { base: 0x2a0a0c, light: 0x44100f, dark: 0x180506 }, face: { base: 0x4a0e0e, trim: 0x8a1c12, detail: 0x2a0808, glow: 0xff3b1e },
    bossFloor: { base: 0x240808, alt: 0x32090a, line: 0x5a100c, rune: 0xff3b1e },
    low: { kind: 'bush', a: 0x7a1a10, b: 0xb82a14, c: 0xff7a2e }, decor: { kind: 'tree', a: 0x1c0808, b: 0x3a0e0a, c: 0xff5a1e },
    minimap: { floor: '#4a1410', wall: '#c06050', low: '#7a2a1c', boss: '#ff3b1e' },
  }),
  demon_outskirts: ts({
    id: 'demon_outskirts', floor: { pattern: 'cracks', base: 0x4a1012, alt: 0x5c1616, speck: 0xff4a1e },
    wall: { base: 0x2c0c10, light: 0x481418, dark: 0x1a0608 }, face: { base: 0x5a1418, trim: 0xb8281c, detail: 0x30080c, glow: 0xff3b1e },
    bossFloor: { base: 0x240808, alt: 0x32090a, line: 0x5a100c, rune: 0xff3b1e },
    low: { kind: 'rock', a: 0x3a1010, b: 0x5a1a16, c: 0x7a2a20 }, decor: { kind: 'spike', a: 0x1c0808, b: 0x8a1c12, c: 0xff3b1e },
    minimap: { floor: '#431012', wall: '#c06050', low: '#7a2a1c', boss: '#ff3b1e' },
  }),
  demon_city: ts({
    id: 'demon_city', floor: { pattern: 'brick', base: 0x561018, alt: 0x40090f, speck: 0x7a1a20 },
    wall: { base: 0x2c0a12, light: 0x4a1220, dark: 0x1a050a }, face: { base: 0x6a1420, trim: 0xd43a1e, detail: 0x38080e, glow: 0xff5a1e },
    bossFloor: { base: 0x200610, alt: 0x2e0814, line: 0x5a1020, rune: 0xff3b1e },
    low: { kind: 'brazier', a: 0x2a0a0c, b: 0xff5a1e, c: 0xffd23e }, decor: { kind: 'statue', a: 0x2a0a0e, b: 0x4a121a, c: 0xff3b1e },
    minimap: { floor: '#4c0f17', wall: '#c8607a', low: '#8a3020', boss: '#ff3b1e' },
  }),
  demon_palace: ts({
    id: 'demon_palace', floor: { pattern: 'carpet', base: 0x8a0f16, alt: 0x1c0608, speck: 0xffb42e },
    wall: { base: 0x1c0608, light: 0x38090e, dark: 0x0e0304 }, face: { base: 0x3a0a10, trim: 0xffb42e, detail: 0x7a0f16, glow: 0xff3b1e },
    bossFloor: { base: 0x180406, alt: 0x26060a, line: 0x8a0f16, rune: 0xffb42e },
    low: { kind: 'brazier', a: 0x1c0608, b: 0xff3b1e, c: 0xffd23e }, decor: { kind: 'pillar', a: 0x1c0608, b: 0x4a0c12, c: 0xffb42e },
    minimap: { floor: '#5c0c12', wall: '#d07060', low: '#b0401c', boss: '#ffb42e' },
  }),
  // --- undead: dark with glowing green
  undead_wilds: ts({
    id: 'undead_wilds', floor: { pattern: 'soil', base: 0x12161c, alt: 0x181e22, speck: 0x3aff7a },
    wall: { base: 0x06080c, light: 0x10161a, dark: 0x030405 }, face: { base: 0x10161c, trim: 0x1e3a2a, detail: 0x080b0e, glow: 0x3aff7a },
    bossFloor: { base: 0x0a0d10, alt: 0x0e1418, line: 0x163024, rune: 0x3aff7a },
    low: { kind: 'tomb', a: 0x3a444c, b: 0x56646e, c: 0x3aff7a }, decor: { kind: 'tree', a: 0x0a0d10, b: 0x1a2226, c: 0x3aff7a },
    minimap: { floor: '#161c22', wall: '#6a8a80', low: '#3a4c48', boss: '#3aff7a' },
  }),
  undead_outskirts: ts({
    id: 'undead_outskirts', floor: { pattern: 'cracks', base: 0x14181e, alt: 0x1c2228, speck: 0x2ee66a },
    wall: { base: 0x07090c, light: 0x12181c, dark: 0x030405 }, face: { base: 0x141a20, trim: 0x2a5a3c, detail: 0x0a0d10, glow: 0x3aff7a },
    bossFloor: { base: 0x0a0d10, alt: 0x0e1418, line: 0x163024, rune: 0x3aff7a },
    low: { kind: 'bones', a: 0xc8c8b0, b: 0x8a8a78, c: 0x3aff7a }, decor: { kind: 'lantern', a: 0x0c1014, b: 0x2a343a, c: 0x3aff7a },
    minimap: { floor: '#171c22', wall: '#6a8a80', low: '#5a6a5c', boss: '#3aff7a' },
  }),
  undead_city: ts({
    id: 'undead_city', floor: { pattern: 'flagstones', base: 0x161a22, alt: 0x0e1016, speck: 0x2ee66a },
    wall: { base: 0x080a10, light: 0x141a24, dark: 0x030406 }, face: { base: 0x181e2a, trim: 0x3aff7a, detail: 0x0a0c12, glow: 0x3aff7a },
    bossFloor: { base: 0x08090e, alt: 0x0c1016, line: 0x1a3a2a, rune: 0x3aff7a },
    low: { kind: 'tomb', a: 0x2a323c, b: 0x44505c, c: 0x3aff7a }, decor: { kind: 'statue', a: 0x0c1016, b: 0x222a34, c: 0x3aff7a },
    minimap: { floor: '#181c26', wall: '#6a8a90', low: '#3a4654', boss: '#3aff7a' },
  }),
  // --- the safe places
  town: ts({
    id: 'town', floor: { pattern: 'grass', base: 0x3f7a3a, alt: 0x4a8a42, speck: 0xe8d06a },
    wall: { base: 0x5a3a20, light: 0x7a5230, dark: 0x3a2412 }, face: { base: 0x8a6238, trim: 0xb8302a, detail: 0x5a3a20, glow: 0xffd23e },
    bossFloor: { base: 0x3f7a3a, alt: 0x4a8a42, line: 0x3f7a3a, rune: 0xe8d06a },
    low: { kind: 'crate', a: 0x7a5230, b: 0x9a6a3c, c: 0x5a3a20 }, decor: { kind: 'tree', a: 0x4a2e16, b: 0x2f6a34, c: 0xff9ac8 },
    minimap: { floor: '#3f7a3a', wall: '#8a6238', low: '#7a5230', boss: '#3f7a3a' },
  }),
  heaven: ts({
    id: 'heaven', floor: { pattern: 'cloud', base: 0xdfeaf6, alt: 0xf4f8fc, speck: 0xffe89a },
    wall: { base: 0xb8c8e0, light: 0xe8f0fa, dark: 0x90a4c4 }, face: { base: 0xf0e2b0, trim: 0xffd23e, detail: 0xd8c488, glow: 0xffffff },
    bossFloor: { base: 0xdfeaf6, alt: 0xf4f8fc, line: 0xdfeaf6, rune: 0xffe89a },
    low: { kind: 'cloud', a: 0xffffff, b: 0xdfeaf6, c: 0xb8c8e0 }, decor: { kind: 'pillar', a: 0xd8c488, b: 0xf6ecc8, c: 0xffd23e },
    minimap: { floor: '#dfeaf6', wall: '#b8c8e0', low: '#ffffff', boss: '#dfeaf6' },
  }),
};

// ------------------------------------------------------------------ themes

export interface ThemeDef {
  id: string;
  name: string;
  color: number; // the theme's signature colour (banners, the map, the tower gate)
  enemyPool: string[]; // enemy types that make up the ordinary packs (how often, and from which level, is in enemies.ts)
  swarmer: string; // the pack enemy that comes with a warlord
}

export const THEMES: Record<string, ThemeDef> = {
  demons: { id: 'demons', name: 'Demons', color: 0xff3b1e, enemyPool: ['imp', 'hellhound', 'cultist', 'witch', 'brute'], swarmer: 'fiendling' },
  undead: { id: 'undead', name: 'Undead', color: 0x3aff7a, enemyPool: ['bonearcher', 'ghoul', 'wraith', 'plaguebearer', 'deathknight'], swarmer: 'skeleton' },
  overworld: { id: 'overworld', name: 'Overworld', color: 0xffd23e, enemyPool: [], swarmer: '' },
  heaven: { id: 'heaven', name: 'Heavenly Realm', color: 0xffe89a, enemyPool: [], swarmer: '' },
};

// ------------------------------------------------------------------ floors

// fight  = enemies, and a sealed guardian room whose guardian holds the way up
// town   = the overworld: safe, with the services
// heaven = the Heavenly Realm: safe, where you can replay the world
export type FloorKind = 'fight' | 'town' | 'heaven';

export interface FloorDef {
  kind: FloorKind;
  theme: string;
  tileset: string;
  title: string;
  objective: string;
  width: number; // in tiles
  height: number;
  level?: number; // enemy level on this floor
  // Enemies are FINITE: this many packs are placed when the floor is built and nothing respawns.
  packs?: number;
  enemyPool?: string[]; // overrides the theme's pool for this floor
  boss?: string; // the guardian sealed in the guardian room (an enemy id)
  bossLevel?: number;
  partySize?: number; // swarmers that come with a warlord
  furnaces?: number; // refining furnaces out on the open floor
  partitions?: number; // free-standing wall sections that break up the floor
  clutter?: number; // 0..1: how much of the floor is scattered with low obstacles and scenery
  final?: boolean; // the last floor of its segment: its guardian is the segment's ruler
}

// Guardian room interior sizes in tiles (the screen shows about 27 x 15), by the guardian's behaviour.
export const BOSS_ROOM = { doorWidth: 3 };
export const BOSS_ROOMS: Record<Behavior | 'default', { width: number; height: number }> = {
  default: { width: 26, height: 18 },
  lobber: { width: 26, height: 18 }, lunger: { width: 26, height: 18 }, fanner: { width: 26, height: 18 }, bomber: { width: 26, height: 18 }, ringer: { width: 26, height: 18 }, swarmer: { width: 26, height: 18 },
  warlord: { width: 26, height: 18 },
  duelist: { width: 28, height: 18 },
  sorcerer: { width: 28, height: 20 },
  tyrant: { width: 30, height: 20 },
};

export interface SegmentDef {
  id: string;
  theme: string;
  name: string; // "The Demon Lands"
  blurb: string; // one line at the tower gate
  floors: FloorDef[];
}

const SEAL = 'Find the SEALED CHAMBER. Its guardian holds the way up';
function fight(theme: string, tileset: string, title: string, level: number, width: number, height: number, packs: number, boss: string, o: Partial<FloorDef> = {}): FloorDef {
  return { kind: 'fight', theme, tileset, title, objective: SEAL, width, height, level, packs, boss, bossLevel: level, furnaces: 1, partitions: Math.round((width * height) / 300), clutter: 0.36, ...o };
}
/** The last floor of a segment: nothing but an antechamber and the ruler's throne room. */
function throne(theme: string, tileset: string, title: string, level: number, boss: string): FloorDef {
  return { kind: 'fight', theme, tileset, title, objective: 'The ruler of this land waits beyond the door', width: 42, height: 36, level, packs: 0, boss, bossLevel: level, furnaces: 0, partitions: 0, clutter: 0, final: true };
}

// D2, D3, D4, Q1, Q2, Q3 — V1's two segments. Demons is shaped exactly like D3; Undead follows the same shape in four floors.
export const SEGMENTS: SegmentDef[] = [
  {
    id: 'demons', theme: 'demons', name: 'The Demon Lands', blurb: 'Five floors of fire. The Demon King holds the throne.',
    floors: [
      fight('demons', 'demon_wilds', 'The Demon Wilds', 1, 78, 52, 7, 'chieftain', { partySize: 4, enemyPool: ['hellhound', 'imp'], clutter: 0.5 }),
      fight('demons', 'demon_outskirts', 'The Demon Kingdom Outskirts', 2, 84, 54, 8, 'crimsonblade'),
      fight('demons', 'demon_city', 'The Demon Capital', 3, 90, 58, 9, 'hellpriest'),
      fight('demons', 'demon_palace', 'The Demon Palace', 4, 90, 58, 10, 'general', { partySize: 6, clutter: 0.28 }),
      throne('demons', 'demon_palace', 'The Demon Throne Room', 5, 'demonking'),
    ],
  },
  {
    id: 'undead', theme: 'undead', name: 'The Lands of the Dead', blurb: 'Four floors of the restless dead. The Lich King holds the Bone Throne.',
    floors: [
      fight('undead', 'undead_wilds', 'The Grave Wilds', 5, 84, 54, 8, 'gravewarden', { partySize: 5, enemyPool: ['bonehound', 'bonearcher'], clutter: 0.5 }),
      fight('undead', 'undead_outskirts', 'The Necropolis Outskirts', 6, 90, 58, 9, 'wraithblade'),
      fight('undead', 'undead_city', 'The City of the Dead', 7, 94, 60, 10, 'colossus'),
      throne('undead', 'undead_city', 'The Bone Throne', 8, 'lichking'),
    ],
  },
];

export const TOWN_FLOOR: FloorDef = {
  kind: 'town', theme: 'overworld', tileset: 'town', title: 'The Overworld', objective: 'Safe. Heal, shop, repair and store here, then enter the TOWER', width: 36, height: 24,
};
export const HEAVEN_FLOOR: FloorDef = {
  kind: 'heaven', theme: 'heaven', tileset: 'heaven', title: 'The Heavenly Realm', objective: 'You have ascended. Read the STELE, or step into the WORLD GATE to live the world again', width: 26, height: 18,
};

/** D25 — time. Each cleared segment advances the overworld by this many years. */
export const TIME = { startYear: 1, yearsPerSegment: 1 };
