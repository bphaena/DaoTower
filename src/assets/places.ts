// Pictures of the overworld's places, drawn in code (Phase 1 of the overworld, piece 4): a settlement's Town Hall
// and what stands in its building slots. Each is 98 x 62, the size of a village house, and stands on a lot of the
// same size (src/sim/nodes.ts).

import { outlined, r, type Ctx } from './draw';

type Painter = (c: Ctx) => void;

const W = 98, H = 62;
const WOOD = '#7a5230', WOOD_D = '#5a3a20', WOOD_L = '#9a6a3c', PLASTER = '#e8dcc0', STONE = '#8a8a96', STONE_D = '#5e5e6c', STONE_L = '#a8a8b4', GOLD = '#c9a23a', RED = '#8a2a24', THATCH = '#c8a050', THATCH_D = '#9a7a34';

/** A tiled roof in three steps, its eaves at row `y` + 12. */
function roof(c: Ctx, x: number, y: number, w: number, color: string): void {
  r(c, x, y + 10, w, 8, color); r(c, x + 5, y + 4, w - 10, 7, color); r(c, x + 12, y, w - 24, 5, color);
  r(c, x, y + 17, w, 2, 'rgba(0,0,0,0.3)');
  for (let i = x + 7; i < x + w - 6; i += 8) r(c, i, y + 2, 1, 14, 'rgba(0,0,0,0.18)');
}

/** The Town Hall: two roofs, red pillars, a wide door and the settlement's banner. */
export const hall: Painter = outlined(W, H, (c) => {
  r(c, 6, 30, 86, 30, PLASTER); r(c, 6, 56, 86, 4, '#8a7a5c'); r(c, 6, 30, 86, 2, '#b8a888');
  roof(c, 0, 14, 98, RED); r(c, 0, 24, 4, 3, GOLD); r(c, 94, 24, 4, 3, GOLD);
  r(c, 26, 8, 46, 8, PLASTER); roof(c, 20, -6, 58, RED); r(c, 20, 4, 3, 3, GOLD); r(c, 75, 4, 3, 3, GOLD);
  for (const x of [10, 28, 66, 84]) { r(c, x, 32, 4, 28, '#b8302a'); r(c, x, 32, 4, 2, GOLD); }
  r(c, 38, 36, 22, 24, '#3a2412'); r(c, 40, 38, 18, 22, '#7a4a22'); r(c, 48, 38, 2, 22, '#3a2412'); r(c, 36, 33, 26, 3, GOLD);
  r(c, 16, 38, 9, 10, WOOD_D); r(c, 17, 39, 7, 8, '#ffe8a0'); r(c, 73, 38, 9, 10, WOOD_D); r(c, 74, 39, 7, 8, '#ffe8a0');
  r(c, 44, 20, 10, 9, '#1c1420'); r(c, 46, 22, 6, 5, '#ffd23e');
});

/** A Town Hall that has fallen: broken walls, charred beams, rubble. */
export const hallRuin: Painter = outlined(W, H, (c) => {
  r(c, 6, 40, 20, 20, '#b8ac94'); r(c, 6, 34, 10, 6, '#b8ac94'); r(c, 70, 44, 22, 16, '#b8ac94'); r(c, 82, 36, 10, 8, '#b8ac94');
  r(c, 6, 56, 86, 4, '#6a5e48'); r(c, 26, 52, 44, 8, '#8a7e68');
  r(c, 10, 30, 4, 30, '#3a2a22'); r(c, 84, 34, 4, 26, '#3a2a22'); r(c, 12, 30, 40, 3, '#2a1c16'); r(c, 48, 32, 3, 22, '#2a1c16');
  for (const [x, y, w] of [[30, 48, 10], [44, 50, 12], [58, 47, 9], [20, 54, 8], [66, 54, 9]]) { r(c, x, y, w, 5, STONE); r(c, x, y, w, 1, STONE_L); }
  r(c, 36, 44, 6, 4, RED); r(c, 54, 53, 8, 3, RED); r(c, 40, 40, 2, 2, '#ff7a2e'); r(c, 62, 42, 2, 2, '#ff7a2e');
});

/** A farm: a thatched barn and its rows of crops. */
export const farm: Painter = outlined(W, H, (c) => {
  r(c, 4, 30, 50, 30, WOOD); for (let x = 8; x < 54; x += 6) r(c, x, 30, 1, 30, WOOD_D);
  r(c, 0, 20, 58, 11, THATCH); r(c, 6, 13, 46, 8, THATCH); r(c, 14, 8, 30, 6, THATCH); r(c, 0, 29, 58, 2, THATCH_D);
  for (let x = 4; x < 56; x += 5) r(c, x, 12, 1, 18, THATCH_D);
  r(c, 20, 38, 18, 22, '#3a2412'); r(c, 22, 40, 14, 20, WOOD_D); r(c, 22, 40, 14, 1, WOOD_L); r(c, 28, 40, 2, 20, '#3a2412');
  r(c, 60, 34, 36, 26, '#6a4a2a');
  for (let y = 36; y < 60; y += 6) { r(c, 62, y, 32, 3, '#4a8a42'); for (let x = 63; x < 94; x += 5) r(c, x, y - 2, 2, 3, '#e8d06a'); }
  r(c, 58, 30, 2, 30, WOOD_D); r(c, 96, 30, 2, 30, WOOD_D); r(c, 58, 32, 40, 2, WOOD_D);
});

/** A mine: a timbered mouth in a mound of rock, and a cart of ore. */
export const mine: Painter = outlined(W, H, (c) => {
  r(c, 4, 34, 70, 26, STONE_D); r(c, 10, 24, 56, 12, STONE_D); r(c, 20, 16, 36, 10, STONE_D); r(c, 28, 11, 20, 6, STONE_D);
  r(c, 12, 26, 20, 4, STONE); r(c, 40, 18, 14, 4, STONE); r(c, 54, 32, 16, 5, STONE); r(c, 8, 44, 12, 5, STONE);
  r(c, 26, 32, 28, 28, '#0c0810'); r(c, 24, 30, 4, 30, WOOD); r(c, 52, 30, 4, 30, WOOD); r(c, 22, 28, 36, 4, WOOD_L); r(c, 30, 36, 20, 2, WOOD_D);
  r(c, 34, 56, 12, 2, STONE_L); r(c, 36, 50, 2, 8, '#3a3440'); r(c, 42, 50, 2, 8, '#3a3440');
  r(c, 72, 44, 22, 10, WOOD); r(c, 72, 44, 22, 2, WOOD_L); r(c, 74, 40, 18, 5, '#3a3440'); r(c, 77, 39, 4, 3, '#c9a23a'); r(c, 85, 40, 4, 3, '#7ad8ff');
  r(c, 74, 54, 5, 5, '#2a2430'); r(c, 87, 54, 5, 5, '#2a2430');
});

/** A sawmill: an open shed, the great saw, and a pile of logs. */
export const sawmill: Painter = outlined(W, H, (c) => {
  r(c, 4, 26, 4, 34, WOOD_D); r(c, 54, 26, 4, 34, WOOD_D); r(c, 28, 26, 3, 34, WOOD_D);
  r(c, 0, 16, 62, 11, WOOD); r(c, 6, 10, 50, 7, WOOD); r(c, 0, 25, 62, 2, WOOD_D); for (let x = 4; x < 60; x += 6) r(c, x, 11, 1, 15, WOOD_D);
  r(c, 8, 46, 46, 6, WOOD_L); r(c, 8, 52, 4, 8, WOOD_D); r(c, 50, 52, 4, 8, WOOD_D);
  r(c, 36, 34, 12, 12, '#c8c8d8'); r(c, 38, 32, 8, 2, '#c8c8d8'); r(c, 40, 38, 4, 4, '#55555f'); for (let x = 36; x < 48; x += 3) r(c, x, 34, 1, 2, '#8a8a9c');
  r(c, 12, 42, 22, 5, '#b8905a'); r(c, 12, 42, 3, 5, '#e8c890');
  for (const [x, y] of [[64, 52], [76, 52], [70, 44], [82, 44], [76, 36]]) { r(c, x, y, 14, 8, WOOD); r(c, x, y, 14, 2, WOOD_L); r(c, x, y + 1, 4, 6, '#e8c890'); r(c, x + 1, y + 3, 2, 2, WOOD_D); }
});

/** A workshop: a craftsman's house with a smoking chimney and its wares set out. */
export const workshop: Painter = outlined(W, H, (c) => {
  r(c, 72, 2, 10, 20, STONE_D); r(c, 70, 0, 14, 4, STONE); r(c, 75, -4, 5, 4, 'rgba(255,255,255,0.4)');
  r(c, 4, 26, 90, 34, PLASTER); r(c, 4, 56, 90, 4, '#8a7a5c');
  roof(c, 1, 8, 96, '#2a5a7a');
  r(c, 8, 26, 3, 34, WOOD_D); r(c, 87, 26, 3, 34, WOOD_D); r(c, 46, 26, 3, 34, WOOD_D);
  r(c, 54, 34, 28, 4, '#c8402e'); for (let x = 54; x < 82; x += 8) r(c, x, 34, 4, 4, '#ffb48a');
  r(c, 54, 44, 28, 16, WOOD); r(c, 54, 44, 28, 2, WOOD_L); r(c, 58, 40, 5, 4, '#4a8cff'); r(c, 66, 39, 4, 5, '#e8d8a8'); r(c, 73, 40, 6, 4, '#c9a23a');
  r(c, 16, 36, 18, 24, '#3a2412'); r(c, 18, 38, 14, 22, '#7a4a22'); r(c, 28, 48, 2, 2, GOLD);
});

/** A granary: a round storehouse on stilts under a tall thatch. */
export const granary: Painter = outlined(W, H, (c) => {
  for (const x of [22, 38, 56, 72]) r(c, x, 50, 4, 10, WOOD_D);
  r(c, 16, 26, 66, 26, '#d8c8a0'); r(c, 16, 26, 66, 2, '#b8a888'); for (let x = 22; x < 80; x += 8) r(c, x, 28, 1, 24, '#b8a888'); r(c, 16, 48, 66, 4, WOOD);
  r(c, 8, 18, 82, 9, THATCH); r(c, 18, 10, 62, 9, THATCH); r(c, 30, 3, 38, 8, THATCH); r(c, 42, -1, 14, 5, THATCH); r(c, 8, 25, 82, 2, THATCH_D);
  for (let x = 14; x < 88; x += 6) r(c, x, 6, 1, 20, THATCH_D);
  r(c, 42, 32, 14, 16, WOOD_D); r(c, 44, 34, 10, 14, WOOD); r(c, 46, 52, 2, 8, WOOD_L); r(c, 50, 52, 2, 8, WOOD_L); r(c, 44, 56, 10, 1, WOOD_L);
  r(c, 84, 50, 10, 10, '#c8b078'); r(c, 86, 47, 6, 4, '#c8b078'); r(c, 88, 46, 2, 2, WOOD_D);
});

/** A wall: a stone watchtower over the settlement's palisade. */
export const wall: Painter = outlined(W, H, (c) => {
  r(c, 0, 36, 98, 24, WOOD); for (let x = 0; x < 98; x += 7) { r(c, x, 32, 5, 6, WOOD); r(c, x + 2, 30, 1, 2, WOOD_L); r(c, x + 5, 36, 2, 24, WOOD_D); } r(c, 0, 46, 98, 2, WOOD_D);
  r(c, 34, 12, 30, 48, STONE); r(c, 34, 12, 3, 48, STONE_L); r(c, 61, 12, 3, 48, STONE_D);
  for (let x = 32; x < 66; x += 8) r(c, x, 6, 5, 7, STONE); r(c, 32, 12, 34, 3, STONE_D);
  for (const [x, y] of [[38, 22], [50, 30], [42, 40], [54, 48], [40, 52]]) r(c, x, y, 8, 1, STONE_D);
  r(c, 44, 20, 10, 8, '#0c0810'); r(c, 42, 44, 14, 16, '#3a2412'); r(c, 44, 46, 10, 14, '#5a3a20'); r(c, 48, 46, 2, 14, '#3a2412');
  r(c, 48, -2, 1, 9, WOOD_D); r(c, 49, -2, 9, 5, '#b8302a');
});

/** A barracks: a long low hall, a rack of spears, red banners. */
export const barracks: Painter = outlined(W, H, (c) => {
  r(c, 2, 30, 94, 30, '#6a6a76'); r(c, 2, 30, 94, 2, STONE_L); r(c, 2, 56, 94, 4, STONE_D); for (let x = 10; x < 96; x += 12) r(c, x, 32, 1, 24, STONE_D);
  roof(c, 0, 12, 98, '#3a3a44');
  r(c, 40, 38, 18, 22, '#2a1c16'); r(c, 42, 40, 14, 20, '#5a3a20'); r(c, 48, 40, 2, 20, '#2a1c16');
  for (const x of [10, 80]) { r(c, x, 32, 8, 16, '#b8302a'); r(c, x, 46, 8, 2, GOLD); r(c, x + 3, 36, 2, 6, GOLD); }
  r(c, 22, 44, 14, 2, WOOD_D); for (const x of [24, 28, 32]) { r(c, x, 34, 1, 24, WOOD_L); r(c, x - 1, 32, 3, 3, '#c8c8d8'); }
  r(c, 62, 46, 14, 12, WOOD); r(c, 62, 46, 14, 2, WOOD_L); r(c, 66, 42, 6, 4, '#8a8a9c');
});

/** A market: a row of stalls under bright awnings. */
export const market: Painter = outlined(W, H, (c) => {
  const stallAt = (x: number, awning: string, light: string, goods: string) => {
    r(c, x, 30, 2, 30, WOOD_D); r(c, x + 28, 30, 2, 30, WOOD_D);
    r(c, x - 1, 22, 32, 9, awning); for (let i = x - 1; i < x + 30; i += 8) r(c, i, 22, 4, 9, light); r(c, x - 1, 30, 32, 2, 'rgba(0,0,0,0.3)');
    r(c, x, 44, 30, 16, WOOD); r(c, x, 44, 30, 2, WOOD_L); r(c, x + 2, 50, 26, 8, WOOD_D);
    r(c, x + 4, 40, 6, 4, goods); r(c, x + 12, 39, 5, 5, '#e8d8a8'); r(c, x + 20, 40, 6, 4, goods);
  };
  stallAt(2, '#c8402e', '#ffb48a', '#e0603a'); stallAt(34, '#3fa86a', '#7fe0a0', '#e8d06a'); stallAt(66, '#3a6ad8', '#8ab4ff', '#c84dff');
  r(c, 46, 8, 2, 14, WOOD_D); r(c, 40, 6, 14, 4, GOLD); r(c, 44, 2, 6, 4, '#b8302a');
});

/** The waystone (20 x 34): a standing stone on a step, a rune of cold light cut into it. */
export const waystone: Painter = outlined(20, 34, (c) => {
  r(c, 1, 29, 18, 4, STONE_D); r(c, 3, 26, 14, 4, STONE); r(c, 3, 26, 14, 1, STONE_L);
  r(c, 5, 4, 10, 23, '#6a7488'); r(c, 6, 2, 8, 3, '#6a7488'); r(c, 8, 1, 4, 2, '#6a7488'); r(c, 5, 4, 2, 23, '#8a94a8'); r(c, 13, 4, 2, 23, '#4a5266');
  r(c, 9, 7, 2, 14, '#7ad8ff'); r(c, 7, 10, 6, 2, '#7ad8ff'); r(c, 7, 17, 6, 2, '#7ad8ff'); r(c, 9, 12, 2, 4, '#e8f8ff');
});

/** Every building's painter, by the name src/sim/nodes.ts gives its prop (`look`). */
export const BUILDING_ART: Record<string, Painter> = { hall, hallRuin, farm, mine, sawmill, workshop, granary, wall, barracks, market };
export const BUILDING_SIZE = { w: W, h: H };
