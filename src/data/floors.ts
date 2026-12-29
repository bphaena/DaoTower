// The world: tile sets, themes, the tower's segments and floors, the overworld and the Heavenly Realm.
//
// THEMES ARE DATA (brief, section 1). To add a theme: add its tile sets and theme here, its enemies
// in enemies.ts and their looks in src/assets/manifest.ts, then add a segment to SEGMENTS. No new code.

import type { AreaKind } from './areas';
import type { Behavior } from './enemies';

// ------------------------------------------------------------------ tile sets (art descriptions)

export type FloorPattern = 'cracks' | 'flagstones' | 'brick' | 'carpet' | 'grass' | 'soil' | 'cloud' | 'furrows' | 'flowers' | 'rock' | 'litter' | 'mud';
export type LowKind = 'rock' | 'bush' | 'tomb' | 'brazier' | 'bones' | 'crate' | 'cloud' | 'pool' | 'web' | 'books' | 'hay' | 'reeds' | 'stump';
export type DecorKind = 'tree' | 'pillar' | 'statue' | 'spike' | 'lantern' | 'shelf' | 'mushroom' | 'pine' | 'boulder' | 'deadtree';
/** The edge of a place of the overworld that has no wall built round it: what the ground itself closes it with. */
export type EdgeKind = 'hedge' | 'canopy' | 'cliff' | 'reeds';

export interface TilesetDef {
  id: string;
  floor: { pattern: FloorPattern; base: number; alt: number; speck: number };
  alt?: { pattern: FloorPattern; base: number; alt: number; speck: number }; // a second open ground (T_ALT): a field, a meadow, bare rock, snow. Walked on like the floor
  edge?: EdgeKind; // a place of the overworld: its edge is the ground's own (painted in the wall's colours), not masonry
  wall: { base: number; light: number; dark: number };
  face: { base: number; trim: number; detail: number; glow?: number }; // the front of a wall, seen from below
  bossFloor: { base: number; alt: number; line: number; rune: number };
  low: { kind: LowKind; a: number; b: number; c: number }; // low obstacle: blocks walking, shots fly over
  pool?: { a: number; b: number; c: number }; // what the pools of a 'pools' shaped floor look like (water, lava, bog). Default: the low obstacle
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
    pool: { a: 0xd8400e, b: 0xff8a1e, c: 0xffe14a },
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
  // --- the sunken mire (orcs and goblins): murky olive and mud, with ochre war paint
  swamp_marsh: ts({
    id: 'swamp_marsh', floor: { pattern: 'grass', base: 0x3a4a22, alt: 0x4a5c2a, speck: 0xc8b432 },
    wall: { base: 0x1c2410, light: 0x2e3a1a, dark: 0x10160a }, face: { base: 0x3a3018, trim: 0x6a5a22, detail: 0x221c0e, glow: 0xd8c832 },
    bossFloor: { base: 0x2a2a14, alt: 0x34341a, line: 0x5a4a1c, rune: 0xd8c832 },
    low: { kind: 'bush', a: 0x2a3a18, b: 0x4a6a22, c: 0xd8c832 }, decor: { kind: 'tree', a: 0x2a1e10, b: 0x34481c, c: 0x8aa82e },
    pool: { a: 0x2a5a52, b: 0x3a7a6a, c: 0x9ad8b0 },
    minimap: { floor: '#3a4a22', wall: '#8a8a4a', low: '#2a5a52', boss: '#d8c832' },
  }),
  swamp_warrens: ts({
    id: 'swamp_warrens', floor: { pattern: 'soil', base: 0x3a2e1a, alt: 0x4a3a20, speck: 0xc8b432 },
    wall: { base: 0x1e160c, light: 0x34281a, dark: 0x120c06 }, face: { base: 0x3e2e18, trim: 0x7a6a2a, detail: 0x241a0c, glow: 0xd8c832 },
    bossFloor: { base: 0x2a2010, alt: 0x342814, line: 0x5a4a1c, rune: 0xd8c832 },
    low: { kind: 'bones', a: 0xd8d0b0, b: 0x6a5a3a, c: 0x1a1408 }, decor: { kind: 'mushroom', a: 0xc8c0a0, b: 0x8a9a2e, c: 0xe8e06a },
    minimap: { floor: '#3a2e1a', wall: '#8a7a4a', low: '#6a5a3a', boss: '#d8c832' },
  }),
  swamp_camp: ts({
    id: 'swamp_camp', floor: { pattern: 'flagstones', base: 0x4a4028, alt: 0x3a301c, speck: 0xc8b432 },
    wall: { base: 0x2a1e0e, light: 0x4a3418, dark: 0x180f06 }, face: { base: 0x5a3e1c, trim: 0xb8302a, detail: 0x34220e, glow: 0xd8c832 },
    bossFloor: { base: 0x2c2212, alt: 0x382c16, line: 0x7a2a1c, rune: 0xd8c832 },
    low: { kind: 'crate', a: 0x6a4a24, b: 0x8a6230, c: 0x3a2812 }, decor: { kind: 'spike', a: 0x4a3418, b: 0x7a5a2a, c: 0xb8302a },
    pool: { a: 0x2a5a52, b: 0x3a7a6a, c: 0x9ad8b0 },
    minimap: { floor: '#4a4028', wall: '#9a7a4a', low: '#6a4a24', boss: '#d8c832' },
  }),
  // --- the silk deeps (spiders and the half-spider folk): black stone, pale silk, violet venom
  spider_tunnels: ts({
    id: 'spider_tunnels', floor: { pattern: 'cracks', base: 0x1e1a2a, alt: 0x262034, speck: 0xc84dff },
    wall: { base: 0x0c0a14, light: 0x1c1828, dark: 0x06050a }, face: { base: 0x1a1626, trim: 0x4a2a6a, detail: 0x0e0c16, glow: 0xc84dff },
    bossFloor: { base: 0x120e1c, alt: 0x181226, line: 0x3a1e5a, rune: 0xc84dff },
    low: { kind: 'web', a: 0xe8e4f4, b: 0xb8b0d0, c: 0xc84dff }, decor: { kind: 'spike', a: 0x2a2438, b: 0x4a4060, c: 0xc84dff },
    minimap: { floor: '#1e1a2a', wall: '#7a6a9a', low: '#b8b0d0', boss: '#c84dff' },
  }),
  spider_hatchery: ts({
    id: 'spider_hatchery', floor: { pattern: 'soil', base: 0x241a2c, alt: 0x2e2238, speck: 0xe8e4f4 },
    wall: { base: 0x0e0a16, light: 0x201a2c, dark: 0x07050b }, face: { base: 0x221a2e, trim: 0xb8b0d0, detail: 0x100c18, glow: 0xc84dff },
    bossFloor: { base: 0x140e1e, alt: 0x1a1228, line: 0x3a1e5a, rune: 0xc84dff },
    low: { kind: 'web', a: 0xe8e4f4, b: 0xb8b0d0, c: 0xc84dff }, decor: { kind: 'mushroom', a: 0xd8d0e8, b: 0x6a2a9a, c: 0xe0a0ff },
    pool: { a: 0x4a1a7a, b: 0x7a2ab8, c: 0xe0a0ff },
    minimap: { floor: '#241a2c', wall: '#7a6a9a', low: '#b8b0d0', boss: '#c84dff' },
  }),
  spider_city: ts({
    id: 'spider_city', floor: { pattern: 'flagstones', base: 0x2a2440, alt: 0x1c1830, speck: 0xc84dff },
    wall: { base: 0x100c1e, light: 0x241e3a, dark: 0x08060f }, face: { base: 0x2a2244, trim: 0xe8e4f4, detail: 0x14102a, glow: 0xc84dff },
    bossFloor: { base: 0x161028, alt: 0x1e1634, line: 0x4a2a7a, rune: 0xe0a0ff },
    low: { kind: 'web', a: 0xe8e4f4, b: 0xb8b0d0, c: 0xc84dff }, decor: { kind: 'pillar', a: 0x2a2244, b: 0x4a4070, c: 0xe8e4f4 },
    minimap: { floor: '#2a2440', wall: '#8a7ab0', low: '#b8b0d0', boss: '#c84dff' },
  }),
  // --- the black spire (a dark wizard's tower): midnight blue stone and cold arcane light
  spire_gardens: ts({
    id: 'spire_gardens', floor: { pattern: 'grass', base: 0x16263a, alt: 0x1e3248, speck: 0x5ac8ff },
    wall: { base: 0x0a1020, light: 0x162238, dark: 0x050810 }, face: { base: 0x14203a, trim: 0x2a5a9a, detail: 0x0a1222, glow: 0x5ac8ff },
    bossFloor: { base: 0x0c1426, alt: 0x101a30, line: 0x1e3a6a, rune: 0x5ac8ff },
    low: { kind: 'bush', a: 0x122a3a, b: 0x1e4a5a, c: 0x5ac8ff }, decor: { kind: 'tree', a: 0x0c1420, b: 0x16344a, c: 0x8ae0ff },
    pool: { a: 0x1e3a8a, b: 0x3a6ad8, c: 0xc8e8ff },
    minimap: { floor: '#16263a', wall: '#5a7ab0', low: '#1e4a5a', boss: '#5ac8ff' },
  }),
  spire_halls: ts({
    id: 'spire_halls', floor: { pattern: 'flagstones', base: 0x22283e, alt: 0x181c30, speck: 0x5ac8ff },
    wall: { base: 0x0c0e1e, light: 0x1c2038, dark: 0x06070f }, face: { base: 0x1c2240, trim: 0x4a8cff, detail: 0x0e1226, glow: 0x5ac8ff },
    bossFloor: { base: 0x10142a, alt: 0x161a34, line: 0x2a3a7a, rune: 0x5ac8ff },
    low: { kind: 'books', a: 0x6a2a2a, b: 0x2a4a8a, c: 0xe8d8a8 }, decor: { kind: 'lantern', a: 0x1c2038, b: 0x2a3a6a, c: 0x5ac8ff },
    minimap: { floor: '#22283e', wall: '#6a7ab8', low: '#6a4a5a', boss: '#5ac8ff' },
  }),
  spire_library: ts({
    id: 'spire_library', floor: { pattern: 'carpet', base: 0x1e2a6a, alt: 0x10142a, speck: 0xffd23e },
    wall: { base: 0x0e0c1c, light: 0x201c36, dark: 0x07060e }, face: { base: 0x3a2412, trim: 0xffd23e, detail: 0x1e1208, glow: 0x5ac8ff },
    bossFloor: { base: 0x0e1024, alt: 0x14162e, line: 0x2a3a8a, rune: 0xffd23e },
    low: { kind: 'books', a: 0x6a2a2a, b: 0x2a4a8a, c: 0xe8d8a8 }, decor: { kind: 'shelf', a: 0x3a2412, b: 0x5a3a1c, c: 0x5ac8ff },
    minimap: { floor: '#1e2a6a', wall: '#7a6a9a', low: '#6a4a5a', boss: '#ffd23e' },
  }),
  spire_sanctum: ts({
    id: 'spire_sanctum', floor: { pattern: 'brick', base: 0x1a1c36, alt: 0x0e1022, speck: 0x5ac8ff },
    wall: { base: 0x08081a, light: 0x18183a, dark: 0x04040c }, face: { base: 0x14143a, trim: 0x5ac8ff, detail: 0x0a0a22, glow: 0xc8e8ff },
    bossFloor: { base: 0x0a0a20, alt: 0x10102c, line: 0x2a2a8a, rune: 0x5ac8ff },
    low: { kind: 'brazier', a: 0x14143a, b: 0x3a8aff, c: 0xc8e8ff }, decor: { kind: 'statue', a: 0x14143a, b: 0x2a2a5a, c: 0x5ac8ff },
    minimap: { floor: '#1a1c36', wall: '#6a6ab8', low: '#3a8aff', boss: '#5ac8ff' },
  }),
  // --- the safe places
  town: ts({
    id: 'town', floor: { pattern: 'grass', base: 0x3f7a3a, alt: 0x4a8a42, speck: 0xe8d06a },
    wall: { base: 0x5a3a20, light: 0x7a5230, dark: 0x3a2412 }, face: { base: 0x8a6238, trim: 0xb8302a, detail: 0x5a3a20, glow: 0xffd23e },
    bossFloor: { base: 0x3f7a3a, alt: 0x4a8a42, line: 0x3f7a3a, rune: 0xe8d06a },
    low: { kind: 'crate', a: 0x7a5230, b: 0x9a6a3c, c: 0x5a3a20 }, decor: { kind: 'tree', a: 0x4a2e16, b: 0x2f6a34, c: 0xff9ac8 },
    minimap: { floor: '#3f7a3a', wall: '#8a6238', low: '#7a5230', boss: '#3f7a3a' },
  }),
  // --- THE SEVEN KINDS OF GROUND of the overworld (owner, 2026-12-23, archive N128: "distinct visual identity"): a place of
  // the world is painted with its ground's own colours, second ground (`alt`: a field, a meadow, bare rock, snow), edge
  // (`edge`: a hedge, a treeline, a cliff, reeds), low things and tall scenery. What is laid where: src/sim/nodes.ts.
  ground_plain: ts({
    id: 'ground_plain', floor: { pattern: 'grass', base: 0x86a644, alt: 0x97b650, speck: 0xf2e27a }, alt: { pattern: 'furrows', base: 0xd0b050, alt: 0xb08c34, speck: 0xf4e08a },
    wall: { base: 0x4f7a2e, light: 0x6a9a3c, dark: 0x355a20 }, face: { base: 0x4f7a2e, trim: 0x6a9a3c, detail: 0x355a20 }, edge: 'hedge',
    bossFloor: { base: 0x86a644, alt: 0x97b650, line: 0x86a644, rune: 0xf2e27a },
    low: { kind: 'hay', a: 0xd8b450, b: 0xf0d478, c: 0xa88430 }, decor: { kind: 'tree', a: 0x5a3a1c, b: 0x5c9a34, c: 0xf2e27a },
    minimap: { floor: '#86a644', wall: '#4f7a2e', low: '#d8b450', boss: '#86a644' },
  }),
  ground_valley: ts({
    id: 'ground_valley', floor: { pattern: 'grass', base: 0x3f8a46, alt: 0x4c9a52, speck: 0xff9ac8 }, alt: { pattern: 'flowers', base: 0x469448, alt: 0xffd23e, speck: 0xff7ab0 },
    wall: { base: 0x2f6a34, light: 0x3f8a46, dark: 0x1e4a24 }, face: { base: 0x2f6a34, trim: 0x3f8a46, detail: 0x1e4a24 }, edge: 'hedge',
    bossFloor: { base: 0x3f8a46, alt: 0x4c9a52, line: 0x3f8a46, rune: 0xff9ac8 },
    low: { kind: 'bush', a: 0x2f6a34, b: 0x4c9a52, c: 0xff9ac8 }, decor: { kind: 'tree', a: 0x4a2e16, b: 0x2f7a3a, c: 0xff9ac8 },
    minimap: { floor: '#3f8a46', wall: '#2f6a34', low: '#2f6a34', boss: '#3f8a46' },
  }),
  ground_crossing: ts({
    id: 'ground_crossing', floor: { pattern: 'grass', base: 0x5a9a5a, alt: 0x6aaa66, speck: 0xe8f0c0 }, alt: { pattern: 'rock', base: 0xb8b49a, alt: 0xcac6ae, speck: 0x8a866e },
    wall: { base: 0x3f7a40, light: 0x58985a, dark: 0x285a2c }, face: { base: 0x3f7a40, trim: 0x58985a, detail: 0x285a2c }, edge: 'hedge',
    bossFloor: { base: 0x5a9a5a, alt: 0x6aaa66, line: 0x5a9a5a, rune: 0xe8f0c0 },
    low: { kind: 'reeds', a: 0x6a8a3a, b: 0x9ab85a, c: 0x8a5a2a }, decor: { kind: 'tree', a: 0x5a4a2a, b: 0x6aa84a, c: 0xc8e08a },
    pool: { a: 0x2a6ab8, b: 0x5a9ae0, c: 0xe8f8ff },
    minimap: { floor: '#5a9a5a', wall: '#3f7a40', low: '#6a8a3a', boss: '#5a9a5a' },
  }),
  ground_forest: ts({
    id: 'ground_forest', floor: { pattern: 'litter', base: 0x24482a, alt: 0x2c5632, speck: 0x9a7a32 }, alt: { pattern: 'grass', base: 0x356a34, alt: 0x418040, speck: 0xc8e06a },
    wall: { base: 0x14301c, light: 0x1e4428, dark: 0x0c1e12 }, face: { base: 0x14301c, trim: 0x1e4428, detail: 0x0c1e12 }, edge: 'canopy',
    bossFloor: { base: 0x24482a, alt: 0x2c5632, line: 0x24482a, rune: 0x9a7a32 },
    low: { kind: 'stump', a: 0x6a4a26, b: 0x8a6a3a, c: 0x3a2412 }, decor: { kind: 'pine', a: 0x3a2412, b: 0x1a4a2a, c: 0x2c6a3a },
    minimap: { floor: '#24482a', wall: '#14301c', low: '#6a4a26', boss: '#24482a' },
  }),
  ground_ridge: ts({
    id: 'ground_ridge', floor: { pattern: 'rock', base: 0x8a8272, alt: 0x9a9282, speck: 0x6a6456 }, alt: { pattern: 'grass', base: 0x7a8a52, alt: 0x8a9a5e, speck: 0xd8d0a0 },
    wall: { base: 0x5e584c, light: 0x7a7466, dark: 0x3e3a32 }, face: { base: 0x5e584c, trim: 0x7a7466, detail: 0x3e3a32 }, edge: 'cliff',
    bossFloor: { base: 0x8a8272, alt: 0x9a9282, line: 0x8a8272, rune: 0x6a6456 },
    low: { kind: 'rock', a: 0x6e6a60, b: 0x8e8a80, c: 0x4e4a42 }, decor: { kind: 'boulder', a: 0x5e5a52, b: 0x82807a, c: 0xa8a69e },
    minimap: { floor: '#8a8272', wall: '#5e584c', low: '#6e6a60', boss: '#8a8272' },
  }),
  ground_pass: ts({
    id: 'ground_pass', floor: { pattern: 'rock', base: 0x767a86, alt: 0x868a96, speck: 0x565a66 }, alt: { pattern: 'cloud', base: 0xe4eaf4, alt: 0xf6f9fd, speck: 0xb8c4d8 },
    wall: { base: 0x4a4e5a, light: 0x666a78, dark: 0x2e323c }, face: { base: 0x4a4e5a, trim: 0x666a78, detail: 0x2e323c }, edge: 'cliff',
    bossFloor: { base: 0x767a86, alt: 0x868a96, line: 0x767a86, rune: 0x565a66 },
    low: { kind: 'rock', a: 0x5a5e6a, b: 0x7a7e8a, c: 0x3a3e4a }, decor: { kind: 'boulder', a: 0x4e525e, b: 0x747886, c: 0xe8eef8 },
    minimap: { floor: '#767a86', wall: '#4a4e5a', low: '#5a5e6a', boss: '#767a86' },
  }),
  ground_marsh: ts({
    id: 'ground_marsh', floor: { pattern: 'mud', base: 0x3a4a34, alt: 0x46583c, speck: 0x8aa04a }, alt: { pattern: 'grass', base: 0x4a6a3a, alt: 0x587a44, speck: 0xb8d06a },
    wall: { base: 0x2a3a22, light: 0x4a6030, dark: 0x182214 }, face: { base: 0x2a3a22, trim: 0x4a6030, detail: 0x182214 }, edge: 'reeds',
    bossFloor: { base: 0x3a4a34, alt: 0x46583c, line: 0x3a4a34, rune: 0x8aa04a },
    low: { kind: 'reeds', a: 0x5a7030, b: 0x8a9a4a, c: 0x6a4a22 }, decor: { kind: 'deadtree', a: 0x3a3226, b: 0x56503c, c: 0x8aa04a },
    pool: { a: 0x1e3a34, b: 0x2e5448, c: 0x8ad0a0 },
    minimap: { floor: '#3a4a34', wall: '#2a3a22', low: '#5a7030', boss: '#3a4a34' },
  }),
  house: ts({
    id: 'house', floor: { pattern: 'flagstones', base: 0xa87a4a, alt: 0x8a6238, speck: 0xc89a62 },
    wall: { base: 0x3a2412, light: 0x5a3a20, dark: 0x1e1208 }, face: { base: 0xe8dcc0, trim: 0x8a2a24, detail: 0xb8a888, glow: 0xffd23e },
    bossFloor: { base: 0xa87a4a, alt: 0x8a6238, line: 0xa87a4a, rune: 0xc89a62 },
    low: { kind: 'crate', a: 0x7a5230, b: 0x9a6a3c, c: 0x5a3a20 }, decor: { kind: 'lantern', a: 0x5a3a20, b: 0x8a2a24, c: 0xffd23e },
    minimap: { floor: '#a87a4a', wall: '#3a2412', low: '#7a5230', boss: '#a87a4a' },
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
  enemyPool: string[]; // enemy types that wander between the key areas (how often, and from which level, is in enemies.ts)
  swarmer: string; // the pack enemy that comes with a warlord
  twist?: LandTwist; // what makes this land's enemies and guardians fight differently from every other land's
  twistLine?: string; // told to the player on arriving in the land
  hazard?: ArenaHazard; // what stands in pools on the floor of this land's guardian rooms while the fight lasts
}

// THE FLOOR OF A GUARDIAN ROOM. While a guardian fights, a few pools of its land's own hazard lie on the floor of its
// room, out toward the corners and the sides: never in the doorway, never in the middle. They are shown as warning
// circles first, they stay where they are for the whole fight (so they can be learned and fought around), and they
// are gone the moment the guardian falls. Standing in one hurts a little every moment; dashing across is free.
// Where the pools lie is one of three plans, rolled with the guardian's trait (src/sim/enemies.ts).
export interface ArenaHazard {
  name: string; // "lava", for the tests and the notes
  color: number;
  look: 'pool' | 'cloud';
  radius: number;
  tick: number; // damage a second while standing in it, at level 1 (it grows as the guardian's own blows do)
  effect: '' | 'slow' | 'weak';
  effectTime: number;
}
export const ARENA = {
  warn: 1.4, // seconds the pools show as warning circles before they are there
  renew: 8, // the pools are laid again this often, on the same spots (so a fight that is over leaves none behind)
  // the three plans: where each pool lies, as a share of the room's width and height from its middle (the door is at the bottom)
  plans: [
    [[-0.38, -0.34], [0.38, -0.34], [-0.38, 0.34], [0.38, 0.34]], // the four corners
    [[-0.4, 0], [0.4, 0], [0, -0.36]], // the two sides and the far wall
    [[-0.2, -0.33], [0.2, -0.33], [-0.4, 0.14], [0.4, 0.14]], // a crown round the far end
  ],
};

// Each land fights its own way. Every knob is optional; a land sets the few that make it itself.
export interface LandTwist {
  burn?: { chance: number; bossChance: number; radius: number; time: number; tick: number }; // shots leave fire where they land
  revive?: { chance: number; delay: number; hp: number }; // the fallen get up again, once
  horde?: { extra: number; hp: number }; // more of them, each a little weaker
  shotEffect?: { effect: 'slow' | 'weak'; time: number }; // what every shot does to you on top of its damage
  lunge?: number; // lungers leap this much further and faster
  homing?: number; // every shot curves toward you (radians a second)
  shotSpeed?: number; // ...and flies at this share of its usual speed
  blink?: { every: number; range: number }; // shooters step through the air when you get this close
}

export const THEMES: Record<string, ThemeDef> = {
  demons: {
    id: 'demons', name: 'Demons', color: 0xff3b1e, enemyPool: ['imp', 'hellhound', 'cultist', 'witch', 'brute'], swarmer: 'fiendling',
    twist: { burn: { chance: 0.45, bossChance: 0.14, radius: 34, time: 2.6, tick: 5 } }, twistLine: 'Their fire keeps burning where it lands.',
    hazard: { name: 'lava', color: 0xff5a1e, look: 'pool', radius: 80, tick: 5, effect: '', effectTime: 0 },
  },
  undead: {
    id: 'undead', name: 'Undead', color: 0x3aff7a, enemyPool: ['bonearcher', 'ghoul', 'wraith', 'plaguebearer', 'deathknight'], swarmer: 'skeleton',
    twist: { revive: { chance: 0.34, delay: 2.4, hp: 0.5 } }, twistLine: 'The dead do not always stay down.',
    hazard: { name: 'grave mist', color: 0x3aff7a, look: 'cloud', radius: 84, tick: 3, effect: 'weak', effectTime: 1.2 },
  },
  swamp: {
    id: 'swamp', name: 'Orcs and Goblins', color: 0xd8c832, enemyPool: ['slinger', 'warg', 'shaman', 'sapper', 'crusher'], swarmer: 'runt',
    twist: { horde: { extra: 0.5, hp: 0.72 } }, twistLine: 'They come in mobs. Each one is weak. There are a lot of them.',
    hazard: { name: 'mire', color: 0x6a8a2a, look: 'pool', radius: 84, tick: 3, effect: 'slow', effectTime: 0.6 },
  },
  spiders: {
    id: 'spiders', name: 'Spiders', color: 0xc84dff, enemyPool: ['spitter', 'cavespider', 'weaver', 'venomsac', 'silkguard'], swarmer: 'spiderling',
    twist: { shotEffect: { effect: 'slow', time: 1.2 }, lunge: 1.3 }, twistLine: 'Their venom slows you, and they leap from further away.',
    hazard: { name: 'venom', color: 0xa0ff4a, look: 'pool', radius: 78, tick: 4, effect: 'slow', effectTime: 0.4 },
  },
  spire: {
    id: 'spire', name: 'The Dark Wizard', color: 0x5ac8ff, enemyPool: ['apprentice', 'armor', 'hexer', 'alchemist', 'golem'], swarmer: 'homunculus',
    twist: { homing: 0.75, shotSpeed: 0.82, blink: { every: 5, range: 170 } }, twistLine: 'Their spells follow you, and their casters step through the air.',
    hazard: { name: 'aether', color: 0x8a6aff, look: 'pool', radius: 80, tick: 4, effect: 'weak', effectTime: 0.8 },
  },
  overworld: { id: 'overworld', name: 'Overworld', color: 0xffd23e, enemyPool: [], swarmer: '' },
  heaven: { id: 'heaven', name: 'Heavenly Realm', color: 0xffe89a, enemyPool: [], swarmer: '' },
};

// ------------------------------------------------------------------ floors

// fight  = enemies, and a sealed guardian room whose guardian holds the way up
// town   = the overworld: safe, with the services
// heaven = the Heavenly Realm: safe, where you can replay the world
export type FloorKind = 'fight' | 'place' | 'heaven' | 'house' | 'test'; // place: a place of the overworld (src/sim/nodes.ts writes its FloorDef from the world's state); test: the test room (src/data/testroom.ts)

// How a tower floor is laid out. This ONE WORD picks the floor's style (owner, 2026-12-18: build both, compare).
// NATURAL floors: the key areas are stamped into a natural land and joined by roads.
//   open  = a wide land broken up by free-standing walls
//   cave  = winding tunnels and caverns
//   pools = open ground cut up by pools (water, lava, bog) that you must walk around but can shoot across
// ROOM floors: nothing but hand-designed rooms joined by corridors.
//   rooms = every key area is a room; plain halls fill the gaps
export type FloorShape = 'open' | 'cave' | 'pools' | 'rooms';

export interface FloorDef {
  dojo?: boolean; // the rune dojo: one bare hall (src/sim/dojo.ts)
  kind: FloorKind;
  theme: string;
  tileset: string;
  title: string;
  objective: string;
  width: number; // in tiles
  height: number;
  walls?: number; // a place of the overworld: how many walls its settlement has built (0: the ground's own edge; 1: a stone wall with gatehouses; 2: a heavier one with corner towers)
  level?: number; // enemy level on this floor. Tower floors get theirs from how far up the climb they are (see floorDefAt in src/sim/sim.ts)
  shape?: FloorShape;
  chests?: number; // loose treasure chests hidden off the roads (the rest are in the key areas)
  areas?: AreaKind[]; // the key areas of this floor (src/data/areas.ts). A vault needs an arena on the same floor: its champion holds the key
  // Enemies are FINITE: they are placed when the floor is built. Between the areas there are only this many loose ones, in ones and twos.
  wanderers?: number;
  enemyPool?: string[]; // overrides the theme's pool for this floor's wanderers
  boss?: string; // the guardian sealed in the guardian room (an enemy id)
  bossLevel?: number;
  partySize?: number; // swarmers that come with a warlord
  furnaces?: number; // refining furnaces out on the open floor
  partitions?: number; // free-standing wall sections that break up the floor
  clutter?: number; // 0..1: how much of the floor is scattered with low obstacles and scenery
  final?: boolean; // the last floor of its segment: its guardian is the segment's ruler
  trial?: number; // not written here: the world sets it (src/sim/trials.ts). Not 0 = this floor hides a puzzle room, and the number decides where and which puzzle
  grove?: number; // not written here: the world sets it (src/sim/grove.ts). Not 0 = this floor has rich ground, and the number decides where
  hideout?: number; // not written here: the world sets it (src/sim/hideout.ts). Not 0 = this floor hides a market, and the number decides where
}

// Guardian room interior sizes in tiles (the screen shows about 27 x 15), by the guardian's behaviour.
// (Each two tiles wider and two taller than they were until 2026-12-28: the cover stands where it stood from the walls,
// so the middle of the room is that much more open ground to fight on, with room for the land's pools round the edge.)
export const BOSS_ROOM = { doorWidth: 3 };
export const BOSS_ROOMS: Record<Behavior | 'default', { width: number; height: number }> = {
  default: { width: 28, height: 20 },
  lobber: { width: 28, height: 20 }, lunger: { width: 28, height: 20 }, fanner: { width: 28, height: 20 }, bomber: { width: 28, height: 20 }, ringer: { width: 28, height: 20 }, swarmer: { width: 28, height: 20 },
  warlord: { width: 28, height: 20 },
  duelist: { width: 30, height: 20 },
  sorcerer: { width: 29, height: 21 }, // (an odd size: tests/save.test.ts, "the enemy health dial", reads the first enemy of one floor, and its health must halve evenly)
  tyrant: { width: 32, height: 22 },
  swordsman: { width: 28, height: 20 }, // (never a guardian: one of the world's people)
};

export interface SegmentDef {
  id: string;
  theme: string;
  name: string; // "The Demon Lands"
  blurb: string; // one line at the tower gate
  floors: FloorDef[];
}

const SEAL = 'Find the SEALED CHAMBER. Its guardian holds the way up';
const BIG: AreaKind[] = ['camp', 'nest', 'shrine', 'arena', 'vault', 'hall', 'camp', 'nest'];
const MID: AreaKind[] = ['camp', 'shrine', 'nest', 'arena', 'vault', 'hall'];
// A FLOOR OF ROOMS: EVERY ROOM IS WORTH THE WALK. A floor of rooms 128 by 86 has ten rooms to give out (sixteen cells,
// less the guardian's and the one you arrive in). Six areas left four of them as bare halls with nothing at the end of
// their corridors. Now seven of the ten are areas, and what is left over is where the floor's furnaces and loose
// chests stand (they are set down in bare halls: src/sim/map.ts) and where its rich ground is cut into the rock
// (eight left one floor in ninety with no rock for it: tests/floors.test.ts, "rich ground").
const ROOMY: AreaKind[] = [...MID, 'shrine'];
function fight(theme: string, tileset: string, title: string, shape: FloorShape, width: number, height: number, boss: string, o: Partial<FloorDef> = {}): FloorDef {
  const big = width >= 140;
  return { kind: 'fight', theme, tileset, title, objective: SEAL, shape, width, height, boss, areas: big ? BIG : shape === 'rooms' ? ROOMY : MID, wanderers: big ? 7 : 5, furnaces: big ? 3 : 2, partitions: Math.round((width * height) / 500), clutter: 0.36, chests: 2, ...o };
}
/** The last floor of a segment: nothing but an antechamber and the ruler's throne room. */
function throne(theme: string, tileset: string, title: string, boss: string): FloorDef {
  return { kind: 'fight', theme, tileset, title, objective: 'The ruler of this land waits beyond the door', shape: 'open', width: 44, height: 40, boss, areas: [], wanderers: 0, furnaces: 0, partitions: 0, clutter: 0, chests: 0, final: true };
}

// D2, D3, D4 — the five lands. Each world climbs them in its own order (Q1), and the enemies get
// stronger with every floor climbed, whichever land it belongs to.
// Every land has natural floors (its outdoors) and room floors (its built places), so both styles are met in any climb.
export const SEGMENTS: SegmentDef[] = [
  {
    id: 'demons', theme: 'demons', name: 'The Demon Lands', blurb: 'Five floors of fire. The Demon King holds the throne.',
    floors: [
      fight('demons', 'demon_wilds', 'The Demon Wilds', 'pools', 156, 104, 'chieftain', { partySize: 4, enemyPool: ['hellhound', 'imp'], clutter: 0.4 }),
      fight('demons', 'demon_outskirts', 'The Demon Kingdom Outskirts', 'cave', 156, 104, 'crimsonblade'),
      fight('demons', 'demon_city', 'The Demon Capital', 'rooms', 128, 86, 'hellpriest'),
      fight('demons', 'demon_palace', 'The Demon Palace', 'rooms', 128, 86, 'general', { partySize: 6, clutter: 0.28, areas: ['hall', 'camp', 'shrine', 'arena', 'vault', 'hall', 'camp'] }),
      throne('demons', 'demon_palace', 'The Demon Throne Room', 'demonking'),
    ],
  },
  {
    id: 'undead', theme: 'undead', name: 'The Lands of the Dead', blurb: 'Four floors of the restless dead. The Lich King holds the Bone Throne.',
    floors: [
      fight('undead', 'undead_wilds', 'The Grave Wilds', 'open', 156, 104, 'gravewarden', { partySize: 5, enemyPool: ['bonehound', 'bonearcher'], clutter: 0.5 }),
      fight('undead', 'undead_outskirts', 'The Necropolis Outskirts', 'cave', 156, 104, 'wraithblade'),
      fight('undead', 'undead_city', 'The City of the Dead', 'rooms', 128, 86, 'colossus'),
      throne('undead', 'undead_city', 'The Bone Throne', 'lichking'),
    ],
  },
  {
    id: 'swamp', theme: 'swamp', name: 'The Sunken Mire', blurb: 'Four floors of bog and war drums. The Orc Warlord holds the hall.',
    floors: [
      fight('swamp', 'swamp_marsh', 'The Drowned Marsh', 'pools', 156, 104, 'goblinking', { partySize: 6, enemyPool: ['warg', 'slinger'], clutter: 0.45 }),
      fight('swamp', 'swamp_warrens', 'The Goblin Warrens', 'cave', 156, 104, 'boghag'),
      fight('swamp', 'swamp_camp', 'The Orc War Camp', 'rooms', 128, 86, 'blademaster', { clutter: 0.42, areas: ['camp', 'camp', 'nest', 'arena', 'vault', 'hall', 'shrine'] }),
      throne('swamp', 'swamp_camp', "The Warlord's Hall", 'orcwarlord'),
    ],
  },
  {
    id: 'spiders', theme: 'spiders', name: 'The Silk Deeps', blurb: 'Four floors of web and venom. The Broodmother waits at the bottom of the dark.',
    floors: [
      fight('spiders', 'spider_tunnels', 'The Webbed Tunnels', 'cave', 156, 104, 'broodwarden', { partySize: 6, enemyPool: ['cavespider', 'spitter'], areas: ['nest', 'camp', 'nest', 'arena', 'vault', 'shrine', 'nest', 'hall'] }),
      fight('spiders', 'spider_hatchery', 'The Hatchery', 'pools', 156, 104, 'silkdancer', { areas: ['nest', 'nest', 'shrine', 'arena', 'vault', 'camp', 'nest', 'hall'] }),
      fight('spiders', 'spider_city', 'The City of Silk', 'rooms', 128, 86, 'venomseer'),
      throne('spiders', 'spider_city', "The Broodmother's Nest", 'broodmother'),
    ],
  },
  {
    id: 'spire', theme: 'spire', name: 'The Black Spire', blurb: 'Five floors of cold spellcraft. The Archmage holds the sanctum.',
    floors: [
      fight('spire', 'spire_gardens', 'The Spire Gardens', 'pools', 156, 104, 'headmaster', { partySize: 5, enemyPool: ['armor', 'apprentice'], clutter: 0.45 }),
      // (128 wide, not 156: fourteen rooms to give out in place of twenty-four, so twelve areas leave no row of bare halls)
      fight('spire', 'spire_halls', 'The Apprentice Halls', 'rooms', 128, 104, 'spellblade', { wanderers: 7, furnaces: 3, areas: ['hall', 'camp', 'shrine', 'arena', 'vault', 'hall', 'nest', 'camp', 'shrine', 'nest'] }),
      fight('spire', 'spire_library', 'The Forbidden Library', 'rooms', 128, 86, 'ironcolossus', { areas: ['hall', 'shrine', 'hall', 'arena', 'vault', 'camp', 'nest'] }),
      fight('spire', 'spire_sanctum', 'The Laboratory', 'cave', 128, 86, 'grandalchemist', { partySize: 6, areas: ['nest', 'shrine', 'nest', 'arena', 'vault', 'camp'] }),
      throne('spire', 'spire_sanctum', "The Archmage's Sanctum", 'archmage'),
    ],
  },
];

export const HEAVEN_FLOOR: FloorDef = {
  kind: 'heaven', theme: 'heaven', tileset: 'heaven', title: 'The Heavenly Realm', objective: 'The Heavenly Realm. Your true form rests here', width: 28, height: 18,
};
// D10 — the inside of your house in the overworld.
export const HOUSE_FLOOR: FloorDef = {
  kind: 'house', theme: 'overworld', tileset: 'house', title: 'Your House', objective: 'Home. Press E on an empty spot to put furniture there', width: 16, height: 11,
};

/** D25 — time. (A cleared land moved the year until 2026-12-23; now the clock alone moves time: owner, archive N114.) */
export const TIME = { startYear: 1 }; // the year a world's clock starts in, until the world has a history of its own (the clock: src/data/overworld.ts)
