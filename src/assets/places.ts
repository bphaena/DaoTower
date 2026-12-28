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

/** A school's court (a sect, a dojo, a hall of learning): white walls, a dark curved roof, a round gate and two banners. */
export const school: Painter = outlined(W, H, (c) => {
  r(c, 4, 30, 90, 30, '#e8e4dc'); r(c, 4, 56, 90, 4, '#8a8478'); r(c, 4, 30, 90, 2, '#f8f4ec');
  roof(c, 0, 12, 98, '#2c3848'); r(c, 0, 22, 5, 3, GOLD); r(c, 93, 22, 5, 3, GOLD); r(c, 30, 6, 38, 8, '#e8e4dc'); roof(c, 24, -8, 50, '#2c3848');
  r(c, 38, 36, 22, 24, '#3a2412'); r(c, 40, 38, 18, 22, '#1c1418'); r(c, 42, 36, 14, 2, '#1c1418'); r(c, 44, 44, 10, 16, '#c8b070');
  for (const x of [14, 76]) { r(c, x, 32, 8, 20, '#2c4a8a'); r(c, x, 50, 8, 2, GOLD); r(c, x + 3, 37, 2, 8, '#e8e4dc'); }
  r(c, 28, 40, 6, 8, WOOD_D); r(c, 29, 41, 4, 6, '#ffe8a0'); r(c, 64, 40, 6, 8, WOOD_D); r(c, 65, 41, 4, 6, '#ffe8a0');
  r(c, 45, 18, 8, 8, '#1c1420'); r(c, 47, 20, 4, 4, '#7ad8e8');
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

/** A road's gate in a place's edge (26 x 32): two posts, a beam, a lantern. The open road shows through it. */
export const roadGate: Painter = outlined(26, 32, (c) => {
  r(c, 5, 8, 16, 24, '#c8a86a'); r(c, 7, 8, 12, 24, '#d8bc80'); r(c, 11, 8, 4, 24, '#e8d09a');
  r(c, 1, 4, 5, 28, WOOD); r(c, 20, 4, 5, 28, WOOD); r(c, 1, 4, 2, 28, WOOD_L); r(c, 23, 4, 2, 28, WOOD_D);
  r(c, 0, 2, 26, 5, RED); r(c, 0, 1, 26, 2, GOLD); r(c, 3, 7, 20, 2, WOOD_D);
  r(c, 11, 9, 4, 5, '#ff9a3a'); r(c, 12, 10, 2, 3, '#ffe8a0');
});

/** A fortified gatehouse in a settlement's stone wall (34 x 44): two turrets and a span over the road. `level` 2 is taller, with banners. */
export const gatehouse = (level: number): Painter => outlined(34, 44, (c) => {
  const s = level > 1 ? '#74747f' : STONE, sd = level > 1 ? '#4e4e5a' : STONE_D, sl = level > 1 ? '#9494a0' : STONE_L, top = level > 1 ? 3 : 9;
  r(c, 9, 20, 16, 24, '#c8a86a'); r(c, 11, 20, 12, 24, '#d8bc80'); r(c, 15, 20, 4, 24, '#e8d09a'); // the road through the arch
  r(c, 0, top + 4, 10, 40 - top, s); r(c, 24, top + 4, 10, 40 - top, s); r(c, 0, top + 4, 2, 40 - top, sl); r(c, 32, top + 4, 2, 40 - top, sd);
  for (const x of [0, 4, 8, 24, 28, 32]) r(c, x, top, 2, 4, s);
  r(c, 0, top + 4, 10, 1, sl); r(c, 24, top + 4, 10, 1, sl);
  r(c, 8, 12, 18, 9, s); r(c, 8, 12, 18, 1, sl); r(c, 10, 9, 3, 3, s); r(c, 15, 9, 4, 3, s); r(c, 21, 9, 3, 3, s);
  r(c, 9, 20, 16, 1, sd); r(c, 9, 21, 2, 3, sd); r(c, 23, 21, 2, 3, sd);
  r(c, 4, top + 12, 2, 5, '#1c1420'); r(c, 28, top + 12, 2, 5, '#1c1420');
  for (let y = top + 9; y < 44; y += 6) { r(c, 0, y, 10, 1, sd); r(c, 24, y, 10, 1, sd); }
  r(c, 11, 22, 2, 3, '#ff9a3a'); r(c, 21, 22, 2, 3, '#ff9a3a');
  if (level > 1) { r(c, 14, 13, 6, 7, RED); r(c, 16, 15, 2, 3, GOLD); r(c, 4, 0, 1, top + 1, WOOD_D); r(c, 5, 0, 4, 3, RED); r(c, 28, 0, 1, top + 1, WOOD_D); r(c, 29, 0, 4, 3, RED); }
});

/** A corner tower of a heavy wall (22 x 46): stone, battlements, a pennant. */
export const rampartTower: Painter = outlined(22, 46, (c) => {
  r(c, 3, 14, 16, 32, '#74747f'); r(c, 3, 14, 3, 32, '#9494a0'); r(c, 16, 14, 3, 32, '#4e4e5a');
  r(c, 1, 10, 20, 5, '#74747f'); for (const x of [1, 6, 11, 16]) r(c, x, 7, 4, 4, '#74747f'); r(c, 1, 10, 20, 1, '#9494a0');
  r(c, 10, 20, 2, 6, '#1c1420'); r(c, 10, 32, 2, 6, '#1c1420');
  for (let y = 19; y < 46; y += 6) r(c, 3, y, 16, 1, '#4e4e5a');
  r(c, 10, 0, 1, 8, WOOD_D); r(c, 11, 0, 6, 4, RED);
});

/** A signpost (16 x 26): a post with two boards pointing down the road. */
export const signpost: Painter = outlined(16, 26, (c) => {
  r(c, 7, 4, 2, 22, WOOD_D); r(c, 6, 24, 4, 2, STONE_D);
  r(c, 1, 5, 13, 5, '#d8bc80'); r(c, 1, 5, 13, 1, '#e8d09a'); r(c, 14, 6, 1, 3, '#d8bc80'); r(c, 15, 7, 1, 1, '#d8bc80'); for (let x = 3; x < 12; x += 3) r(c, x, 7, 2, 1, WOOD_D);
  r(c, 3, 12, 11, 4, '#c8a86a'); r(c, 2, 13, 1, 2, '#c8a86a'); for (let x = 5; x < 13; x += 3) r(c, x, 13, 2, 1, WOOD_D);
});

/** A surveyor's stake (18 x 30): a tall pole with a red pennant, and pegs and a cord marking out the ground at its foot. Wild ground that can be settled (src/sim/founding.ts). */
export const stake: Painter = outlined(18, 30, (c) => {
  r(c, 8, 2, 2, 26, WOOD_D); r(c, 7, 27, 4, 2, STONE_D);
  r(c, 10, 3, 7, 2, '#d84a3a'); r(c, 10, 5, 5, 2, '#d84a3a'); r(c, 10, 7, 3, 1, '#b83a2e'); r(c, 10, 3, 7, 1, '#f06a5a');
  r(c, 1, 25, 2, 4, WOOD_D); r(c, 15, 25, 2, 4, WOOD_D); r(c, 3, 27, 4, 1, '#e8d09a'); r(c, 11, 27, 4, 1, '#e8d09a');
});

/** An inn: a wide house with a lantern at the door, a sign with a bed, light in every window. */
export const inn: Painter = outlined(W, H, (c) => {
  r(c, 4, 24, 90, 36, PLASTER); r(c, 4, 56, 90, 4, '#8a7a5c'); r(c, 4, 40, 90, 2, WOOD_D);
  roof(c, 1, 6, 96, '#6a3a7a'); r(c, 0, 16, 4, 3, GOLD); r(c, 94, 16, 4, 3, GOLD);
  for (const x of [8, 26, 68, 86]) r(c, x, 24, 3, 36, WOOD_D);
  for (const x of [13, 73]) { r(c, x, 27, 10, 10, WOOD_D); r(c, x + 1, 28, 8, 8, '#ffe8a0'); r(c, x + 4, 28, 2, 8, WOOD_D); r(c, x, 44, 10, 10, WOOD_D); r(c, x + 1, 45, 8, 8, '#ffd27a'); r(c, x + 4, 45, 2, 8, WOOD_D); }
  r(c, 38, 36, 22, 24, '#3a2412'); r(c, 40, 38, 18, 22, '#7a4a22'); r(c, 48, 38, 2, 22, '#3a2412'); r(c, 36, 33, 26, 3, GOLD);
  r(c, 31, 40, 4, 7, '#ff9a3a'); r(c, 32, 41, 2, 4, '#ffe8a0'); r(c, 63, 40, 4, 7, '#ff9a3a'); r(c, 64, 41, 2, 4, '#ffe8a0');
  r(c, 40, 20, 18, 11, '#2a1c16'); r(c, 42, 25, 14, 3, '#e8e0f0'); r(c, 42, 23, 4, 3, '#b8302a'); r(c, 42, 28, 1, 2, WOOD_L); r(c, 55, 28, 1, 2, WOOD_L);
});

/** A carriage post (66 x 44, a stall's size): a covered cart, its horse, a board of fares. */
export const carriage: Painter = outlined(66, 44, (c) => {
  r(c, 4, 12, 34, 20, '#8a2a24'); r(c, 4, 12, 34, 3, '#b8302a'); r(c, 2, 8, 38, 5, GOLD); r(c, 8, 17, 10, 9, '#2a1c16'); r(c, 9, 18, 8, 7, '#ffe8a0'); r(c, 24, 17, 10, 15, '#5a1c18'); r(c, 31, 24, 2, 2, GOLD);
  r(c, 6, 30, 12, 12, '#2a2430'); r(c, 9, 33, 6, 6, WOOD_L); r(c, 11, 35, 2, 2, '#2a2430'); r(c, 26, 30, 12, 12, '#2a2430'); r(c, 29, 33, 6, 6, WOOD_L); r(c, 31, 35, 2, 2, '#2a2430');
  r(c, 38, 28, 8, 2, WOOD_D);
  r(c, 44, 20, 16, 10, '#8a6238'); r(c, 56, 14, 6, 9, '#8a6238'); r(c, 60, 12, 2, 3, '#5a3a20'); r(c, 59, 17, 1, 1, '#0c0810'); r(c, 55, 13, 3, 8, '#3a2412');
  r(c, 45, 30, 3, 12, '#6a4a2a'); r(c, 56, 30, 3, 12, '#6a4a2a'); r(c, 42, 22, 3, 8, '#3a2412');
});

/** A caravan's cart (66 x 44, a stall's size): sacks, a crate and a barrel under a tied cloth, and the ox that pulls it. */
export const cart: Painter = outlined(66, 44, (c) => {
  // the bed and its sides
  r(c, 3, 22, 38, 9, WOOD); r(c, 3, 22, 38, 2, WOOD_L); r(c, 3, 29, 38, 2, WOOD_D); r(c, 3, 14, 2, 10, WOOD_D); r(c, 39, 14, 2, 10, WOOD_D);
  // the load: sacks, a crate, a barrel, a cloth tied over the back of it
  r(c, 6, 13, 9, 9, '#c8b078'); r(c, 7, 12, 7, 2, '#d8c490'); r(c, 9, 16, 3, 1, '#8a7448');
  r(c, 15, 10, 11, 12, '#8a6238'); r(c, 15, 10, 11, 2, WOOD_L); r(c, 19, 12, 2, 10, WOOD_D); r(c, 15, 15, 11, 1, WOOD_D);
  r(c, 27, 12, 9, 10, '#6a4a2a'); r(c, 27, 14, 9, 1, '#3a3440'); r(c, 27, 19, 9, 1, '#3a3440'); r(c, 28, 11, 7, 2, '#8a6238');
  r(c, 4, 9, 14, 5, '#3a5a8a'); r(c, 4, 9, 14, 1, '#5a7aaa'); r(c, 16, 12, 3, 4, '#3a5a8a');
  // the wheels
  r(c, 6, 29, 12, 12, '#2a2430'); r(c, 9, 32, 6, 6, WOOD_L); r(c, 11, 34, 2, 2, '#2a2430'); r(c, 26, 29, 12, 12, '#2a2430'); r(c, 29, 32, 6, 6, WOOD_L); r(c, 31, 34, 2, 2, '#2a2430');
  // the shaft and the ox
  r(c, 41, 26, 6, 2, WOOD_D);
  r(c, 45, 19, 15, 11, '#a08060'); r(c, 45, 19, 15, 2, '#b89878'); r(c, 57, 14, 7, 9, '#a08060'); r(c, 62, 18, 2, 3, '#e8d8c0'); r(c, 60, 16, 1, 1, '#0c0810'); r(c, 57, 12, 2, 3, '#e8e0d0'); r(c, 62, 12, 2, 3, '#e8e0d0');
  r(c, 46, 30, 3, 12, '#7a6048'); r(c, 56, 30, 3, 12, '#7a6048'); r(c, 44, 21, 2, 7, '#5a4030');
});

/** A market's board (30 x 34): a roofed notice board with a tag for each of the four goods, and a counter with a pair of scales before it. */
export const board: Painter = outlined(30, 34, (c) => {
  r(c, 3, 6, 2, 26, WOOD_D); r(c, 25, 6, 2, 26, WOOD_D);
  r(c, 1, 2, 28, 4, RED); r(c, 3, 0, 24, 3, RED); r(c, 1, 5, 28, 1, 'rgba(0,0,0,0.3)');
  r(c, 5, 7, 20, 13, '#d8c8a0'); r(c, 5, 7, 20, 1, '#e8dcc0'); r(c, 5, 19, 20, 1, '#a89870');
  // the four goods: grain, ore, wood, fine things
  r(c, 7, 9, 3, 3, '#e8d06a'); r(c, 12, 9, 3, 3, '#b86a4a'); r(c, 17, 9, 3, 3, '#a8743a'); r(c, 21, 9, 3, 3, '#5ad8a0');
  for (const x of [7, 12, 17, 21]) { r(c, x, 14, 3, 1, WOOD_D); r(c, x, 16, 2, 1, WOOD_D); }
  // the counter, and the scales on it
  r(c, 1, 24, 28, 3, WOOD_L); r(c, 1, 27, 28, 5, WOOD); r(c, 1, 27, 28, 1, WOOD_D);
  r(c, 14, 20, 2, 4, GOLD); r(c, 9, 20, 12, 1, GOLD); r(c, 8, 21, 4, 2, GOLD); r(c, 18, 21, 4, 2, GOLD);
});

/** The ruins of a settlement that was abandoned (98 x 62): a few broken walls in the grass. */
export const ruin: Painter = outlined(W, H, (c) => {
  r(c, 8, 42, 14, 18, '#9a9484'); r(c, 8, 36, 6, 6, '#9a9484'); r(c, 30, 50, 22, 10, '#9a9484'); r(c, 60, 38, 8, 22, '#9a9484'); r(c, 68, 48, 20, 12, '#9a9484'); r(c, 82, 42, 6, 6, '#9a9484');
  r(c, 8, 36, 6, 1, '#b8b2a0'); r(c, 30, 50, 22, 1, '#b8b2a0'); r(c, 60, 38, 8, 1, '#b8b2a0');
  for (const [x, y, w] of [[24, 56, 6], [46, 46, 5], [54, 56, 7], [74, 44, 5], [14, 50, 5]]) r(c, x, y, w, 4, '#7e786a');
  for (const [x, y] of [[20, 40], [40, 46], [70, 34], [90, 52], [4, 54]]) { r(c, x, y, 2, 6, '#4a8a42'); r(c, x - 1, y + 2, 4, 2, '#2f6a34'); }
});

/** A bandit camp (98 x 62): two patched tents, a fire, a rack of stolen things. */
export const camp: Painter = outlined(W, H, (c) => {
  const tent = (x: number, col: string, dark: string) => { for (let i = 0; i < 14; i++) r(c, x + 14 - i, 24 + i * 2, i * 2 + 2, 2, col); r(c, x + 13, 22, 4, 4, WOOD_D); r(c, x + 11, 38, 8, 14, '#1c1008'); for (let i = 0; i < 14; i += 3) r(c, x + 14 + i, 26 + i * 2, 2, 2, dark); r(c, x + 6, 40, 4, 4, dark); };
  tent(2, '#6a5a3a', '#4a3a22'); tent(62, '#5a4a4a', '#3a2a2a');
  r(c, 42, 48, 14, 4, '#3a3440'); r(c, 46, 42, 6, 6, '#ff7a2e'); r(c, 48, 40, 2, 4, '#ffd23e'); r(c, 44, 52, 10, 2, '#1c1008');
  r(c, 36, 28, 2, 20, WOOD_D); r(c, 58, 28, 2, 20, WOOD_D); r(c, 36, 30, 24, 2, WOOD_D); r(c, 40, 32, 3, 8, '#c8c8d8'); r(c, 46, 32, 4, 6, RED); r(c, 53, 32, 3, 9, '#c8c8d8');
  r(c, 47, 14, 1, 14, WOOD_D); r(c, 48, 14, 10, 6, '#1c1420'); r(c, 51, 16, 3, 2, '#e8e0f0');
});

/** A landmark of the cultivation world (98 x 62), by its kind (LANDMARKS): to look at. */
export const landmark = (kind: string): Painter => outlined(W, H, (c) => {
  if (kind === 'vein') {
    // a spirit vein: an outcrop of rock split by bright ore
    r(c, 10, 40, 78, 20, STONE_D); r(c, 20, 26, 56, 16, STONE_D); r(c, 34, 14, 30, 14, STONE_D); r(c, 22, 28, 20, 4, STONE); r(c, 50, 16, 12, 4, STONE);
    for (const [x, y, h] of [[30, 30, 26], [46, 18, 38], [62, 34, 22], [74, 44, 14]]) { r(c, x, y, 4, h, '#4affc8'); r(c, x + 1, y + 2, 2, h - 4, '#e8fff8'); }
    r(c, 26, 44, 6, 3, '#4affc8'); r(c, 52, 50, 8, 3, '#4affc8');
  } else if (kind === 'peak') {
    // a peak where the qi is dense: a crag in cloud, a hermit's shrine on it
    for (let i = 0; i < 26; i++) r(c, 48 - i, 8 + i * 2, i * 2 + 2, 2, i < 6 ? '#e8f0fa' : STONE);
    for (let i = 0; i < 14; i++) r(c, 78 - i, 32 + i * 2, i * 2 + 2, 2, STONE_D);
    r(c, 10, 34, 30, 5, 'rgba(255,255,255,0.75)'); r(c, 54, 26, 34, 5, 'rgba(255,255,255,0.75)'); r(c, 30, 46, 40, 4, 'rgba(255,255,255,0.5)');
    r(c, 44, 20, 10, 8, PLASTER); r(c, 42, 17, 14, 4, RED); r(c, 47, 23, 4, 5, '#3a2412');
  } else if (kind === 'deep') {
    // a monsters' deep: a pit with teeth of rock, eyes in the dark
    r(c, 8, 34, 82, 26, '#3a3440'); r(c, 16, 38, 66, 20, '#16101c'); r(c, 24, 42, 50, 14, '#08050c');
    for (const x of [14, 28, 44, 60, 76]) { r(c, x, 26, 6, 12, STONE_D); r(c, x + 1, 22, 4, 5, STONE_D); r(c, x + 2, 19, 2, 4, STONE); }
    for (const [x, y] of [[34, 46], [52, 50], [64, 45]]) { r(c, x, y, 2, 2, '#ff3a5a'); r(c, x + 5, y, 2, 2, '#ff3a5a'); }
    r(c, 20, 56, 8, 2, '#e8e8d0'); r(c, 70, 55, 6, 2, '#e8e8d0');
  } else if (kind === 'temple') {
    // an ancient temple, half sunk: broken pillars, a stair going down
    r(c, 6, 50, 86, 10, '#7a8a7a'); r(c, 6, 50, 86, 2, '#a0b0a0');
    for (const [x, h] of [[12, 34], [28, 22], [62, 30], [80, 16]]) { r(c, x, 50 - h, 8, h, '#9aa89a'); r(c, x, 50 - h, 2, h, '#c0ccc0'); r(c, x - 1, 50 - h - 3, 10, 3, '#7a8a7a'); }
    r(c, 40, 32, 18, 18, '#0c1410'); r(c, 38, 28, 22, 5, '#7a8a7a'); for (let i = 0; i < 4; i++) r(c, 42 + i * 2, 46 - i * 4, 14 - i * 4, 4, '#4a5a4a');
    r(c, 46, 22, 6, 6, '#3aff7a'); r(c, 16, 44, 6, 3, '#3a7a5a'); r(c, 70, 46, 10, 3, '#3a7a5a');
  } else {
    // a sect's seat: a gate of honour before a hall on a terrace
    r(c, 4, 48, 90, 12, STONE); r(c, 4, 48, 90, 2, STONE_L); for (let x = 30; x < 68; x += 6) r(c, x, 52, 38 - (x - 30) / 2, 2, STONE_D);
    r(c, 26, 26, 46, 22, PLASTER); roof(c, 20, 8, 58, '#1c5a4a'); r(c, 42, 32, 14, 16, '#3a2412'); r(c, 44, 34, 10, 14, '#7a4a22');
    r(c, 8, 20, 4, 28, '#b8302a'); r(c, 86, 20, 4, 28, '#b8302a'); r(c, 4, 16, 90, 4, '#1c5a4a'); r(c, 2, 14, 94, 2, GOLD);
    r(c, 44, 0, 10, 6, '#1c1420'); r(c, 46, 1, 6, 4, GOLD);
  }
});

/** Every building's painter, by the name src/sim/nodes.ts gives its prop (`look`). */
export const BUILDING_ART: Record<string, Painter> = {
  hall, hallRuin, farm, mine, sawmill, workshop, granary, wall, barracks, market, school,
  // what a wild place shows (src/sim/nodes.ts, `wildPlan`)
  ruin, camp, mark_vein: landmark('vein'), mark_peak: landmark('peak'), mark_deep: landmark('deep'), mark_temple: landmark('temple'), mark_sect: landmark('sect'),
};
export const BUILDING_SIZE = { w: W, h: H };
