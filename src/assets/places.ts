// Pictures of the overworld's places, drawn in code (Phase 1 of the overworld, piece 4): a settlement's Town Hall
// and what stands in its building slots. Each is 98 x 62, the size of a village house, and stands on a lot of the
// same size (src/sim/nodes.ts).

import { dim, disc, lantern, lit, lite, outlined, r, texture, tiledRoof, windowLit, type Ctx, type Glow } from './draw';

type Painter = (c: Ctx) => void;

const W = 98, H = 62;
const WOOD = '#7a5230', WOOD_D = '#5a3a20', WOOD_L = '#9a6a3c', PLASTER = '#e8dcc0', STONE = '#8a8a96', STONE_D = '#5e5e6c', STONE_L = '#a8a8b4', GOLD = '#c9a23a', RED = '#8a2a24', THATCH = '#c8a050', THATCH_D = '#9a7a34';

/** A tiled roof in three steps, its eaves at row `y` + 17. */
const roof = tiledRoof;
/** A plastered wall on its foot of stone: a faint grain, a damp shade low down, a band under the eaves. */
function plaster(c: Ctx, x: number, y: number, w: number, h: number, color = PLASTER, foot = '#8a7a5c'): void {
  r(c, x, y, w, h, color); texture(c, x, y + 2, w, h - 6, x + y, 0.07); r(c, x, y, w, 2, dim(color, 0.22)); r(c, x, y + h - 14, w, 10, 'rgba(120,100,70,0.10)');
  r(c, x, y + h - 5, w, 5, foot); r(c, x, y + h - 5, w, 1, lite(foot, 0.25)); for (let i = x + 5; i < x + w; i += 9) r(c, i, y + h - 4, 1, 4, dim(foot, 0.3)); r(c, x, y + h - 1, w, 1, dim(foot, 0.4));
}
/** A double door of planks under a gilded lintel. */
function gateDoor(c: Ctx, x: number, y: number, w: number, h: number, wood = '#7a4a22'): void {
  r(c, x, y, w, h, '#3a2412'); r(c, x + 2, y + 2, w - 4, h - 2, wood); r(c, x + 2, y + 2, w - 4, 1, lite(wood, 0.25)); r(c, x + (w >> 1) - 1, y + 2, 2, h - 2, '#3a2412');
  for (let i = x + 4; i < x + w - 3; i += 3) r(c, i, y + 4, 1, h - 5, dim(wood, 0.22));
  r(c, x + (w >> 1) - 3, y + (h >> 1), 1, 2, '#ffd23e'); r(c, x + (w >> 1) + 2, y + (h >> 1), 1, 2, '#ffd23e'); r(c, x + 2, y + h - 2, w - 4, 2, 'rgba(20,12,34,0.3)');
}
const WARM = '#ff9a3a', PANE = '#ffb648';
const y0 = (_x: number): number => 30; // (the top of a wheel's rim)
/** the light of a lantern hung at (x, y), and of a window whose middle is (x, y) */
const lamp = (x: number, y: number): Glow[] => [[x + 1, y + 3, 6, WARM, 0.08], [x + 1, y + 3, 3, '#ffd27a', 0.12]];
const pane = (x: number, y: number, rad = 6): Glow[] => [[x, y, rad, PANE, 0.07], [x, y, Math.max(2, rad >> 1), '#ffe8a0', 0.08]];

/** The ends of a roof's eaves, turned up and tipped with gold (the eaves' lip at row `y`, from `x0` to `x1`). */
function upturn(c: Ctx, x0: number, x1: number, y: number, color: string): void {
  const l = lite(color, 0.16);
  r(c, x0 - 1, y - 2, 4, 2, l); r(c, x0 - 2, y - 4, 3, 2, l); r(c, x0 - 2, y - 5, 2, 1, GOLD); r(c, x0 - 2, y - 4, 1, 1, '#f0d070');
  r(c, x1 - 3, y - 2, 4, 2, color); r(c, x1 - 1, y - 4, 3, 2, color); r(c, x1, y - 5, 2, 1, GOLD); r(c, x1 + 1, y - 4, 1, 1, '#f0d070');
}
/** The Town Hall: raised on a plinth of stone with a red carpet down its steps, vermilion pillars, a great gold plaque, two roofs, stone guardians. */
export const hall: Painter = lit(outlined(W, H, (c) => {
  const VERM = '#d83a2a', ROOF = '#9a2a22';
  plaster(c, 6, 30, 86, 24);
  roof(c, 0, 14, 98, ROOF); upturn(c, 2, 96, 24, ROOF);
  r(c, 26, 8, 46, 8, PLASTER); roof(c, 20, -6, 58, ROOF); upturn(c, 22, 76, 4, ROOF); r(c, 44, -7, 10, 2, GOLD); r(c, 47, -9, 4, 2, '#f0d070');
  texture(c, 26, 9, 46, 6, 2, 0.07);
  // the plinth, and its steps under a red carpet
  r(c, 2, 53, 94, 9, STONE); r(c, 2, 53, 94, 1, '#d4d4e0'); r(c, 2, 54, 94, 1, STONE_L); for (let x = 9; x < 94; x += 10) r(c, x, 55, 1, 6, STONE_D); r(c, 2, 60, 94, 2, STONE_D);
  for (let k = 0; k < 3; k++) { const x = 35 - k * 2, w = 28 + k * 4, y = 53 + k * 3; r(c, x, y, w, 1, '#ececf4'); r(c, x, y + 1, w, 2, '#b4b4c0'); r(c, x, y + 2, w, 1, '#84848f'); }
  for (let k = 0; k < 3; k++) { const y = 53 + k * 3; r(c, 45, y, 8, 1, '#e05a44'); r(c, 45, y + 1, 8, 2, '#a8281e'); r(c, 45, y, 1, 3, GOLD); r(c, 52, y, 1, 3, GOLD); }
  // lacquered pillars, gold at head and foot
  for (const x of [10, 27, 66, 83]) { r(c, x, 32, 5, 21, VERM); r(c, x, 32, 1, 21, '#f6866a'); r(c, x + 1, 32, 1, 21, '#ec5a40'); r(c, x + 4, 32, 1, 21, '#8a1c18'); r(c, x - 1, 32, 7, 2, GOLD); r(c, x - 1, 32, 7, 1, '#f0d070'); r(c, x - 1, 51, 7, 2, GOLD); }
  // the doors: red lacquer, studded with gold, under a gilded lintel
  gateDoor(c, 38, 33, 22, 20, '#a8301e'); for (const y of [38, 43, 48]) for (const x of [42, 45, 52, 55]) r(c, x, y, 1, 1, '#ffd23e');
  r(c, 36, 30, 26, 3, GOLD); r(c, 36, 30, 26, 1, '#f0d070');
  windowLit(c, 16, 36, 9, 10); windowLit(c, 73, 36, 9, 10);
  // the plaque of the settlement: gold, in a dark frame, between the roofs
  r(c, 39, 18, 20, 11, '#1c1420'); r(c, 40, 19, 18, 9, GOLD); r(c, 40, 19, 18, 1, '#f8e08a'); r(c, 40, 27, 18, 1, '#8a6a1c');
  for (const x of [43, 48, 53]) { r(c, x, 21, 2, 5, '#6a1c18'); r(c, x - 1, 22, 4, 1, '#6a1c18'); r(c, x - 1, 25, 4, 1, '#6a1c18'); }
  // two stone guardians beside the steps
  for (const x of [24, 67]) { r(c, x, 50, 7, 7, '#b8b8c6'); r(c, x + 1, 46, 5, 5, '#c8c8d6'); r(c, x + 1, 46, 5, 1, '#e4e4ee'); r(c, x + 2, 48, 1, 1, '#2a2430'); r(c, x + 4, 48, 1, 1, '#2a2430'); r(c, x + 5, 51, 2, 6, '#8a8a98'); r(c, x - 1, 57, 9, 2, STONE_D); r(c, x - 1, 57, 9, 1, STONE_L); }
  lantern(c, 33, 35); lantern(c, 61, 35);
}), [...pane(20, 41), ...pane(77, 41), ...lamp(33, 35), ...lamp(61, 35), [49, 23, 7, '#ffd23e', 0.06], [49, 23, 4, '#ffe89a', 0.08]]);

/** A Town Hall that has fallen: broken walls, charred beams, rubble. */
export const hallRuin: Painter = lit(outlined(W, H, (c) => {
  r(c, 6, 40, 20, 20, '#b8ac94'); r(c, 6, 34, 10, 6, '#b8ac94'); r(c, 70, 44, 22, 16, '#b8ac94'); r(c, 82, 36, 10, 8, '#b8ac94');
  r(c, 6, 56, 86, 4, '#6a5e48'); r(c, 26, 52, 44, 8, '#8a7e68');
  r(c, 10, 30, 4, 30, '#3a2a22'); r(c, 84, 34, 4, 26, '#3a2a22'); r(c, 12, 30, 40, 3, '#2a1c16'); r(c, 48, 32, 3, 22, '#2a1c16');
  for (const [x, y, w] of [[30, 48, 10], [44, 50, 12], [58, 47, 9], [20, 54, 8], [66, 54, 9]]) { r(c, x, y, w, 5, STONE); r(c, x, y, w, 1, STONE_L); }
  r(c, 36, 44, 6, 4, RED); r(c, 54, 53, 8, 3, RED); r(c, 40, 40, 2, 2, '#ff7a2e'); r(c, 62, 42, 2, 2, '#ff7a2e');
  texture(c, 6, 34, 20, 26, 3, 0.12); texture(c, 70, 36, 22, 24, 4, 0.12); r(c, 10, 30, 1, 30, '#5a4638'); r(c, 12, 30, 40, 1, '#4a3428'); r(c, 40, 40, 1, 1, '#ffd23e'); r(c, 62, 42, 1, 1, '#ffd23e');
}), [[40, 41, 4, '#ff5a1e', 0.12], [62, 43, 4, '#ff5a1e', 0.12]]);

/** A farm: a thatched barn and its rows of crops. */
export const farm: Painter = lit(outlined(W, H, (c) => {
  r(c, 4, 30, 50, 30, WOOD); for (let x = 8; x < 54; x += 6) r(c, x, 30, 1, 30, WOOD_D);
  r(c, 0, 20, 58, 11, THATCH); r(c, 6, 13, 46, 8, THATCH); r(c, 14, 8, 30, 6, THATCH); r(c, 0, 29, 58, 2, THATCH_D);
  for (let x = 4; x < 56; x += 5) r(c, x, 12, 1, 18, THATCH_D);
  r(c, 20, 38, 18, 22, '#3a2412'); r(c, 22, 40, 14, 20, WOOD_D); r(c, 22, 40, 14, 1, WOOD_L); r(c, 28, 40, 2, 20, '#3a2412');
  r(c, 60, 34, 36, 26, '#6a4a2a');
  for (let y = 36; y < 60; y += 6) { r(c, 62, y, 32, 3, '#4a8a42'); for (let x = 63; x < 94; x += 5) r(c, x, y - 2, 2, 3, '#e8d06a'); }
  r(c, 58, 30, 2, 30, WOOD_D); r(c, 96, 30, 2, 30, WOOD_D); r(c, 58, 32, 40, 2, WOOD_D);
  texture(c, 4, 31, 50, 29, 5, 0.1); texture(c, 0, 9, 58, 20, 6, 0.14, 0.22); r(c, 14, 8, 30, 1, lite(THATCH, 0.35)); r(c, 6, 13, 8, 1, lite(THATCH, 0.3)); r(c, 0, 20, 6, 1, lite(THATCH, 0.3)); r(c, 0, 31, 58, 2, 'rgba(20,12,34,0.3)'); r(c, 4, 58, 50, 2, dim(WOOD, 0.4));
  windowLit(c, 42, 38, 8, 8); r(c, 58, 30, 1, 30, WOOD_L); for (let y = 36; y < 60; y += 6) r(c, 62, y + 3, 32, 1, '#4a321c');
  lantern(c, 15, 40);
}), [...pane(46, 42, 5), ...lamp(15, 40)]);

/** A mine: a timbered mouth in a mound of rock, and a cart of ore. */
export const mine: Painter = lit(outlined(W, H, (c) => {
  r(c, 4, 34, 70, 26, STONE_D); r(c, 10, 24, 56, 12, STONE_D); r(c, 20, 16, 36, 10, STONE_D); r(c, 28, 11, 20, 6, STONE_D);
  r(c, 12, 26, 20, 4, STONE); r(c, 40, 18, 14, 4, STONE); r(c, 54, 32, 16, 5, STONE); r(c, 8, 44, 12, 5, STONE);
  r(c, 26, 32, 28, 28, '#0c0810'); r(c, 24, 30, 4, 30, WOOD); r(c, 52, 30, 4, 30, WOOD); r(c, 22, 28, 36, 4, WOOD_L); r(c, 30, 36, 20, 2, WOOD_D);
  r(c, 34, 56, 12, 2, STONE_L); r(c, 36, 50, 2, 8, '#3a3440'); r(c, 42, 50, 2, 8, '#3a3440');
  r(c, 72, 44, 22, 10, WOOD); r(c, 72, 44, 22, 2, WOOD_L); r(c, 74, 40, 18, 5, '#3a3440'); r(c, 77, 39, 4, 3, '#c9a23a'); r(c, 85, 40, 4, 3, '#7ad8ff');
  r(c, 74, 54, 5, 5, '#2a2430'); r(c, 87, 54, 5, 5, '#2a2430');
  texture(c, 4, 12, 70, 48, 7, 0.14); r(c, 28, 11, 20, 1, STONE_L); r(c, 20, 16, 8, 1, STONE); r(c, 10, 24, 10, 1, STONE); r(c, 4, 34, 6, 1, STONE); r(c, 60, 36, 14, 24, 'rgba(20,12,34,0.22)');
  r(c, 24, 30, 1, 30, WOOD_L); r(c, 52, 30, 1, 30, WOOD_L); r(c, 22, 28, 36, 1, lite(WOOD_L, 0.3)); r(c, 28, 34, 24, 4, 'rgba(255,154,58,0.12)'); r(c, 75, 41, 3, 1, '#ffe89a'); r(c, 86, 40, 2, 1, '#e8fbff'); r(c, 82, 41, 3, 2, '#8a8a9c'); r(c, 75, 56, 3, 1, '#5a5464'); r(c, 88, 56, 3, 1, '#5a5464');
  lantern(c, 38, 33);
}), [...lamp(38, 33), [87, 41, 3, '#7ad8ff', 0.12]]);

/** A sawmill: an open shed, the great saw, and a pile of logs. */
export const sawmill: Painter = lit(outlined(W, H, (c) => {
  r(c, 4, 26, 4, 34, WOOD_D); r(c, 54, 26, 4, 34, WOOD_D); r(c, 28, 26, 3, 34, WOOD_D);
  r(c, 0, 16, 62, 11, WOOD); r(c, 6, 10, 50, 7, WOOD); r(c, 0, 25, 62, 2, WOOD_D); for (let x = 4; x < 60; x += 6) r(c, x, 11, 1, 15, WOOD_D);
  r(c, 8, 46, 46, 6, WOOD_L); r(c, 8, 52, 4, 8, WOOD_D); r(c, 50, 52, 4, 8, WOOD_D);
  r(c, 36, 34, 12, 12, '#c8c8d8'); r(c, 38, 32, 8, 2, '#c8c8d8'); r(c, 40, 38, 4, 4, '#55555f'); for (let x = 36; x < 48; x += 3) r(c, x, 34, 1, 2, '#8a8a9c');
  r(c, 12, 42, 22, 5, '#b8905a'); r(c, 12, 42, 3, 5, '#e8c890');
  for (const [x, y] of [[64, 52], [76, 52], [70, 44], [82, 44], [76, 36]]) { r(c, x, y, 14, 8, WOOD); r(c, x, y, 14, 2, WOOD_L); r(c, x, y + 1, 4, 6, '#e8c890'); r(c, x + 1, y + 3, 2, 2, WOOD_D); }
  texture(c, 0, 10, 62, 16, 8, 0.12); r(c, 6, 10, 50, 1, lite(WOOD_L, 0.3)); r(c, 0, 16, 6, 1, WOOD_L); r(c, 0, 27, 62, 2, 'rgba(20,12,34,0.3)'); r(c, 4, 26, 1, 34, WOOD_L); r(c, 54, 26, 1, 34, WOOD_L); r(c, 36, 34, 12, 1, '#ffffff'); r(c, 46, 35, 2, 11, '#9a9aac'); r(c, 8, 46, 46, 1, lite(WOOD_L, 0.3)); r(c, 16, 49, 4, 1, '#e8c890'); r(c, 30, 50, 3, 1, '#e8c890'); r(c, 22, 58, 6, 2, '#e8c890');
}), []);

/** A workshop: a craftsman's house with a smoking chimney and its wares set out. */
export const workshop: Painter = lit(outlined(W, H, (c) => {
  r(c, 72, 2, 10, 20, STONE_D); r(c, 70, 0, 14, 4, STONE); r(c, 75, -4, 5, 4, 'rgba(255,255,255,0.4)');
  plaster(c, 4, 26, 90, 34); for (let y = 4; y < 22; y += 4) { r(c, 72, y, 10, 1, STONE); r(c, 72 + (y % 8 ? 3 : 7), y + 1, 1, 3, STONE); } r(c, 70, 0, 14, 1, STONE_L); r(c, 74, -9, 4, 4, 'rgba(255,255,255,0.22)');
  roof(c, 1, 8, 96, '#2a5a7a');
  r(c, 8, 26, 3, 34, WOOD_D); r(c, 87, 26, 3, 34, WOOD_D); r(c, 46, 26, 3, 34, WOOD_D);
  r(c, 54, 34, 28, 4, '#c8402e'); for (let x = 54; x < 82; x += 8) r(c, x, 34, 4, 4, '#ffb48a');
  r(c, 54, 44, 28, 16, WOOD); r(c, 54, 44, 28, 2, WOOD_L); r(c, 58, 40, 5, 4, '#4a8cff'); r(c, 66, 39, 4, 5, '#e8d8a8'); r(c, 73, 40, 6, 4, '#c9a23a');
  r(c, 16, 36, 18, 24, '#3a2412'); r(c, 18, 38, 14, 22, '#7a4a22'); r(c, 28, 48, 2, 2, GOLD);
  r(c, 18, 38, 14, 1, WOOD_L); for (let x = 21; x < 32; x += 3) r(c, x, 40, 1, 20, '#5a3a20'); r(c, 54, 34, 28, 1, '#e8604a'); r(c, 54, 38, 28, 1, 'rgba(20,12,34,0.3)'); texture(c, 54, 46, 28, 14, 9, 0.1); r(c, 59, 40, 2, 1, '#c8e0ff'); r(c, 74, 40, 3, 1, '#ffe89a');
  lantern(c, 37, 38);
}), [...lamp(37, 38), [62, 42, 3, '#4a8cff', 0.1]]);

/** A granary: a round storehouse on stilts under a tall thatch. */
export const granary: Painter = lit(outlined(W, H, (c) => {
  for (const x of [22, 38, 56, 72]) r(c, x, 50, 4, 10, WOOD_D);
  r(c, 16, 26, 66, 26, '#d8c8a0'); r(c, 16, 26, 66, 2, '#b8a888'); for (let x = 22; x < 80; x += 8) r(c, x, 28, 1, 24, '#b8a888'); r(c, 16, 48, 66, 4, WOOD);
  r(c, 8, 18, 82, 9, THATCH); r(c, 18, 10, 62, 9, THATCH); r(c, 30, 3, 38, 8, THATCH); r(c, 42, -1, 14, 5, THATCH); r(c, 8, 25, 82, 2, THATCH_D);
  for (let x = 14; x < 88; x += 6) r(c, x, 6, 1, 20, THATCH_D);
  r(c, 42, 32, 14, 16, WOOD_D); r(c, 44, 34, 10, 14, WOOD); r(c, 46, 52, 2, 8, WOOD_L); r(c, 50, 52, 2, 8, WOOD_L); r(c, 44, 56, 10, 1, WOOD_L);
  r(c, 84, 50, 10, 10, '#c8b078'); r(c, 86, 47, 6, 4, '#c8b078'); r(c, 88, 46, 2, 2, WOOD_D);
  texture(c, 16, 28, 66, 20, 10, 0.08); texture(c, 8, 0, 82, 25, 11, 0.14, 0.22); r(c, 42, -1, 14, 1, lite(THATCH, 0.4)); r(c, 30, 3, 12, 1, lite(THATCH, 0.35)); r(c, 18, 10, 12, 1, lite(THATCH, 0.3)); r(c, 8, 18, 10, 1, lite(THATCH, 0.3)); r(c, 16, 27, 66, 2, 'rgba(20,12,34,0.28)'); r(c, 70, 28, 12, 20, 'rgba(20,12,34,0.14)');
  r(c, 44, 34, 10, 1, WOOD_L); r(c, 48, 40, 2, 2, GOLD); r(c, 84, 50, 3, 10, '#d8c490'); r(c, 91, 51, 3, 9, '#a89058'); for (const x of [22, 38, 56, 72]) r(c, x, 50, 1, 10, WOOD);
}), []);

/** A wall: a stone watchtower over the settlement's palisade. */
export const wall: Painter = lit(outlined(W, H, (c) => {
  r(c, 0, 36, 98, 24, WOOD); for (let x = 0; x < 98; x += 7) { r(c, x, 32, 5, 6, WOOD); r(c, x + 2, 30, 1, 2, WOOD_L); r(c, x + 5, 36, 2, 24, WOOD_D); } r(c, 0, 46, 98, 2, WOOD_D);
  r(c, 34, 12, 30, 48, STONE); r(c, 34, 12, 3, 48, STONE_L); r(c, 61, 12, 3, 48, STONE_D);
  for (let x = 32; x < 66; x += 8) r(c, x, 6, 5, 7, STONE); r(c, 32, 12, 34, 3, STONE_D);
  for (const [x, y] of [[38, 22], [50, 30], [42, 40], [54, 48], [40, 52]]) r(c, x, y, 8, 1, STONE_D);
  r(c, 44, 20, 10, 8, '#0c0810'); r(c, 42, 44, 14, 16, '#3a2412'); r(c, 44, 46, 10, 14, '#5a3a20'); r(c, 48, 46, 2, 14, '#3a2412');
  r(c, 48, -2, 1, 9, WOOD_D); r(c, 49, -2, 9, 5, '#b8302a');
  texture(c, 34, 12, 30, 48, 12, 0.12); texture(c, 0, 36, 34, 24, 13, 0.1); texture(c, 64, 36, 34, 24, 13, 0.1); for (let x = 32; x < 66; x += 8) r(c, x, 6, 5, 1, lite(STONE_L, 0.3)); r(c, 49, -2, 9, 1, '#d8584a'); r(c, 55, 1, 3, 2, '#8a1c18');
  r(c, 45, 21, 8, 6, '#2a1c16'); r(c, 46, 23, 6, 4, 'rgba(255,154,58,0.5)'); r(c, 44, 46, 10, 1, WOOD_L); r(c, 0, 58, 34, 2, dim(WOOD, 0.4)); r(c, 64, 58, 34, 2, dim(WOOD, 0.4));
  lantern(c, 37, 46); lantern(c, 57, 46);
}), [...lamp(37, 46), ...lamp(57, 46), [49, 24, 5, WARM, 0.08]]);

/** A barracks: a long low hall, a rack of spears, red banners. */
export const barracks: Painter = lit(outlined(W, H, (c) => {
  r(c, 2, 30, 94, 30, '#6a6a76'); r(c, 2, 30, 94, 2, STONE_L); r(c, 2, 56, 94, 4, STONE_D); for (let x = 10; x < 96; x += 12) r(c, x, 32, 1, 24, STONE_D);
  roof(c, 0, 12, 98, '#3a3a44');
  r(c, 40, 38, 18, 22, '#2a1c16'); r(c, 42, 40, 14, 20, '#5a3a20'); r(c, 48, 40, 2, 20, '#2a1c16');
  for (const x of [10, 80]) { r(c, x, 32, 8, 16, '#b8302a'); r(c, x, 46, 8, 2, GOLD); r(c, x + 3, 36, 2, 6, GOLD); }
  r(c, 22, 44, 14, 2, WOOD_D); for (const x of [24, 28, 32]) { r(c, x, 34, 1, 24, WOOD_L); r(c, x - 1, 32, 3, 3, '#c8c8d8'); }
  r(c, 62, 46, 14, 12, WOOD); r(c, 62, 46, 14, 2, WOOD_L); r(c, 66, 42, 6, 4, '#8a8a9c');
  texture(c, 2, 32, 94, 24, 14, 0.1); for (let y = 38; y < 56; y += 6) r(c, 2, y, 94, 1, 'rgba(20,12,34,0.18)'); r(c, 42, 40, 14, 1, WOOD_L); r(c, 38, 36, 22, 2, STONE_L);
  for (const x of [10, 80]) { r(c, x, 32, 8, 1, '#d8584a'); r(c, x + 6, 33, 2, 13, '#8a1c18'); r(c, x, 48, 2, 2, '#b8302a'); r(c, x + 6, 48, 2, 2, '#b8302a'); }
  r(c, 66, 42, 6, 1, '#c8c8d8'); for (const x of [24, 28, 32]) r(c, x, 32, 1, 1, '#ffffff');
  lantern(c, 35, 40); lantern(c, 59, 40);
}), [...lamp(35, 40), ...lamp(59, 40)]);

/** A school's court (a sect, a dojo, a hall of learning): white walls under dark tiles, a tiled arch to its yard, a rack of weapons, a striking post and a stack of woven mats. */
export const school: Painter = lit(outlined(W, H, (c) => {
  const TILE = '#2c3848', WALL = '#ece8e0', STEEL = '#dcdce8';
  plaster(c, 4, 30, 90, 30, WALL, '#8a8478');
  roof(c, 0, 12, 98, TILE); upturn(c, 2, 96, 22, TILE); r(c, 30, 6, 38, 8, WALL); roof(c, 24, -8, 50, TILE); upturn(c, 26, 72, 2, TILE);
  texture(c, 30, 7, 38, 6, 15, 0.07);
  // the school's sign: a pale jewel in a dark frame
  r(c, 44, 17, 10, 9, '#1c1420'); r(c, 46, 19, 6, 5, '#7ad8e8'); r(c, 47, 20, 3, 2, '#e8fbff');
  // the arch: an open gateway under its own roof of tiles, its red doors swung wide, the court and its mat seen through it
  r(c, 35, 34, 28, 26, '#b8b4aa'); r(c, 35, 34, 2, 26, '#d8d4ca'); r(c, 61, 34, 2, 26, '#8a867c');
  r(c, 31, 29, 36, 2, TILE); r(c, 33, 26, 32, 3, TILE); r(c, 33, 26, 32, 1, lite(TILE, 0.34)); r(c, 31, 30, 36, 1, dim(TILE, 0.35)); for (let x = 34; x < 64; x += 3) r(c, x, 28, 2, 2, dim(TILE, 0.25));
  r(c, 29, 28, 3, 2, TILE); r(c, 28, 27, 2, 1, GOLD); r(c, 66, 28, 3, 2, TILE); r(c, 68, 27, 2, 1, GOLD); r(c, 47, 24, 4, 2, GOLD);
  // (the way through: an arched top in shade, the far wall of the court, its sunlit paving running out to your feet)
  r(c, 41, 38, 16, 23, '#d8cca4'); r(c, 43, 36, 12, 2, '#2e2834'); r(c, 45, 35, 8, 1, '#2e2834'); r(c, 41, 38, 16, 2, '#2e2834'); r(c, 41, 40, 16, 6, '#6e6878'); r(c, 41, 46, 16, 1, '#3a3440'); r(c, 41, 47, 16, 1, '#f2e8c8');
  r(c, 47, 40, 4, 5, '#f4ecd4'); r(c, 47, 40, 4, 1, '#c8342a'); r(c, 48, 42, 2, 2, '#1c1420'); // (a scroll on the far wall)
  r(c, 43, 50, 12, 5, '#e8d488'); r(c, 43, 50, 12, 1, '#fbeeb8'); r(c, 43, 50, 2, 5, '#2c6a44'); r(c, 53, 50, 2, 5, '#2c6a44'); for (let x = 46; x < 53; x += 2) r(c, x, 52, 1, 2, '#b8a458');
  r(c, 41, 58, 16, 1, '#b8ac84'); r(c, 41, 59, 16, 2, '#e8dcb4'); // (the threshold)
  // (the doors: red lacquer, gold studs, swung back against the wall on either side)
  for (const x of [37, 57]) { r(c, x, 37, 4, 23, '#b8301e'); r(c, x, 37, 1, 23, '#e8644a'); r(c, x + 3, 37, 1, 23, '#7a1c12'); r(c, x, 37, 4, 1, '#e8644a'); for (let y = 41; y < 58; y += 5) r(c, x + 1, y, 2, 1, GOLD); }
  // banners on the gate's posts
  for (const x of [31, 64]) { r(c, x, 34, 4, 15, '#2c4a8a'); r(c, x, 34, 4, 1, '#5a7ac0'); r(c, x + 1, 38, 2, 5, WALL); r(c, x, 48, 4, 1, GOLD); r(c, x + 3, 35, 1, 13, '#1c3468'); }
  // the rack of weapons: a spear, a sword, a staff, a sabre
  r(c, 9, 31, 19, 27, '#3e3026'); r(c, 9, 31, 19, 1, '#2a2018'); r(c, 9, 32, 1, 26, '#54443a');
  r(c, 7, 37, 2, 23, WOOD_D); r(c, 28, 37, 2, 23, WOOD_D); r(c, 7, 37, 1, 23, WOOD); r(c, 6, 41, 25, 2, WOOD); r(c, 6, 41, 25, 1, WOOD_L); r(c, 6, 53, 25, 2, WOOD); r(c, 6, 53, 25, 1, WOOD_L);
  r(c, 12, 34, 1, 25, WOOD_L); r(c, 11, 29, 3, 5, STEEL); r(c, 12, 27, 1, 2, STEEL); r(c, 11, 34, 3, 2, '#d83a2a');
  r(c, 17, 33, 2, 17, STEEL); r(c, 17, 33, 1, 17, '#ffffff'); r(c, 15, 50, 6, 1, GOLD); r(c, 17, 51, 2, 6, '#3a2412'); r(c, 17, 57, 2, 1, GOLD);
  r(c, 22, 32, 1, 27, '#c8a060'); r(c, 22, 32, 1, 2, '#3a2412');
  r(c, 25, 38, 1, 21, WOOD_L); r(c, 24, 31, 3, 7, STEEL); r(c, 26, 30, 2, 4, STEEL); r(c, 24, 31, 1, 7, '#ffffff'); r(c, 24, 38, 3, 1, GOLD);
  // a straw target on its stand, and a broad woven training mat laid out before it
  r(c, 75, 44, 2, 12, WOOD_D); r(c, 83, 44, 2, 12, WOOD_D); r(c, 75, 44, 1, 12, WOOD_L); r(c, 79, 46, 2, 8, WOOD_D);
  disc(c, 80, 40, 8, '#8a6a3a'); disc(c, 80, 40, 7, '#f6ecd0'); disc(c, 80, 40, 5, '#d83a2a'); disc(c, 80, 40, 3, '#f6ecd0'); r(c, 79, 39, 2, 2, '#d83a2a'); r(c, 84, 34, 5, 1, WOOD_L); r(c, 82, 35, 3, 1, WOOD_L); r(c, 88, 33, 2, 3, '#f6f2e6'); // (an arrow in it)
  r(c, 66, 53, 28, 7, '#e4d088'); r(c, 66, 53, 28, 1, '#fbeeb8'); r(c, 66, 59, 28, 1, '#a89048'); for (let y = 55; y < 59; y += 2) for (let x = 70 + (y % 4 ? 0 : 1); x < 92; x += 3) r(c, x, y, 1, 1, '#b8a458');
  r(c, 66, 53, 3, 7, '#2c6a44'); r(c, 91, 53, 3, 7, '#2c6a44'); r(c, 66, 53, 1, 7, '#4a9a66'); r(c, 91, 53, 1, 7, '#4a9a66');
  lantern(c, 37, 33); lantern(c, 57, 33);
}), [...lamp(37, 33), ...lamp(57, 33), [48, 21, 4, '#7ad8e8', 0.12], [49, 55, 5, '#ffe8a0', 0.06]]);

/** A market: a row of stalls under bright awnings. */
export const market: Painter = lit(outlined(W, H, (c) => {
  const stallAt = (x: number, awning: string, light: string, goods: string) => {
    r(c, x, 30, 2, 30, WOOD_D); r(c, x + 28, 30, 2, 30, WOOD_D);
    r(c, x - 1, 22, 32, 9, awning); for (let i = x - 1; i < x + 30; i += 8) r(c, i, 22, 4, 9, light); r(c, x - 1, 30, 32, 2, 'rgba(0,0,0,0.3)');
    r(c, x, 44, 30, 16, WOOD); r(c, x, 44, 30, 2, WOOD_L); r(c, x + 2, 50, 26, 8, WOOD_D);
    r(c, x + 4, 40, 6, 4, goods); r(c, x + 12, 39, 5, 5, '#e8d8a8'); r(c, x + 20, 40, 6, 4, goods);
  };
  stallAt(2, '#c8402e', '#ffb48a', '#e0603a'); stallAt(34, '#3fa86a', '#7fe0a0', '#e8d06a'); stallAt(66, '#3a6ad8', '#8ab4ff', '#c84dff');
  r(c, 46, 8, 2, 14, WOOD_D); r(c, 40, 6, 14, 4, GOLD); r(c, 44, 2, 6, 4, '#b8302a');
  for (const x of [2, 34, 66]) { r(c, x - 1, 22, 32, 1, 'rgba(255,255,255,0.3)'); r(c, x - 1, 28, 32, 2, 'rgba(20,12,34,0.14)'); for (let i = x; i < x + 30; i += 6) r(c, i, 32, 4, 1, 'rgba(255,255,255,0.35)'); texture(c, x, 46, 30, 14, x, 0.1); r(c, x + 5, 40, 2, 1, 'rgba(255,255,255,0.5)'); r(c, x + 21, 40, 2, 1, 'rgba(255,255,255,0.5)'); r(c, x, 58, 30, 2, dim(WOOD, 0.4)); }
  r(c, 40, 6, 14, 1, '#f0d070'); r(c, 44, 2, 6, 1, '#d8584a');
  lantern(c, 31, 32); lantern(c, 63, 32);
}), [...lamp(31, 32), ...lamp(63, 32)]);

/** The waystone (20 x 34): a standing stone on a step, a rune of cold light cut into it. */
export const waystone: Painter = lit(outlined(20, 34, (c) => {
  r(c, 1, 29, 18, 4, STONE_D); r(c, 3, 26, 14, 4, STONE); r(c, 3, 26, 14, 1, STONE_L);
  r(c, 5, 4, 10, 23, '#6a7488'); r(c, 6, 2, 8, 3, '#6a7488'); r(c, 8, 1, 4, 2, '#6a7488'); r(c, 5, 4, 2, 23, '#8a94a8'); r(c, 13, 4, 2, 23, '#4a5266');
  r(c, 9, 7, 2, 14, '#7ad8ff'); r(c, 7, 10, 6, 2, '#7ad8ff'); r(c, 7, 17, 6, 2, '#7ad8ff'); r(c, 9, 12, 2, 4, '#e8f8ff');
  texture(c, 5, 4, 10, 23, 16, 0.12); r(c, 8, 1, 4, 1, '#a8b2c6'); r(c, 1, 29, 18, 1, STONE); r(c, 1, 32, 18, 1, '#3a3a48');
  r(c, 8, 6, 4, 16, 'rgba(122,216,255,0.25)'); r(c, 6, 9, 8, 4, 'rgba(122,216,255,0.25)'); r(c, 6, 16, 8, 4, 'rgba(122,216,255,0.25)'); r(c, 9, 7, 2, 14, '#7ad8ff'); r(c, 7, 10, 6, 2, '#7ad8ff'); r(c, 7, 17, 6, 2, '#7ad8ff'); r(c, 9, 9, 2, 10, '#e8f8ff'); r(c, 9, 12, 2, 4, '#ffffff'); r(c, 8, 10, 4, 1, '#c8f0ff');
}), [[9, 14, 9, '#4ab8ff', 0.07], [9, 14, 5, '#7ad8ff', 0.1], [9, 13, 2, '#c8f0ff', 0.16]]);

/** A road's gate in a place's edge (26 x 32): two posts, a beam, a lantern. The open road shows through it. */
export const roadGate: Painter = lit(outlined(26, 32, (c) => {
  r(c, 5, 8, 16, 24, '#c8a86a'); r(c, 7, 8, 12, 24, '#d8bc80'); r(c, 11, 8, 4, 24, '#e8d09a');
  r(c, 1, 4, 5, 28, WOOD); r(c, 20, 4, 5, 28, WOOD); r(c, 1, 4, 2, 28, WOOD_L); r(c, 23, 4, 2, 28, WOOD_D);
  r(c, 0, 2, 26, 5, RED); r(c, 0, 1, 26, 2, GOLD); r(c, 3, 7, 20, 2, WOOD_D);
  r(c, 11, 9, 4, 5, '#ff9a3a'); r(c, 12, 10, 2, 3, '#ffe8a0');
  r(c, 0, 2, 26, 1, '#b8463a'); r(c, 0, 1, 26, 1, '#f0d070'); r(c, 0, 6, 26, 1, '#5a1814'); r(c, 3, 4, 1, 28, WOOD_D); r(c, 21, 4, 1, 28, WOOD_L); r(c, 1, 30, 5, 2, STONE_D); r(c, 20, 30, 5, 2, STONE_D);
  lantern(c, 11, 9);
}), lamp(11, 9));

/** A fortified gatehouse in a settlement's stone wall (34 x 44): two turrets and a span over the road. `level` 2 is taller, with banners. */
export const gatehouse = (level: number): Painter => lit(outlined(34, 44, (c) => {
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
  texture(c, 0, top + 5, 10, 39 - top, 17, 0.12); texture(c, 24, top + 5, 10, 39 - top, 18, 0.12); texture(c, 8, 13, 18, 7, 19, 0.1);
  for (const x of [0, 4, 8, 24, 28, 32]) r(c, x, top, 2, 1, lite(sl, 0.3));
  r(c, 11, 21, 12, 2, 'rgba(20,12,34,0.35)'); r(c, 11, 23, 1, 21, 'rgba(20,12,34,0.2)'); r(c, 22, 23, 1, 21, 'rgba(20,12,34,0.2)');
  r(c, 11, 21, 2, 1, '#3a2412'); r(c, 21, 21, 2, 1, '#3a2412'); r(c, 11, 23, 2, 1, '#ffe8a0'); r(c, 21, 23, 2, 1, '#ffe8a0');
  if (level > 1) { r(c, 14, 13, 6, 7, RED); r(c, 14, 13, 6, 1, '#b8463a'); r(c, 16, 15, 2, 3, GOLD); r(c, 4, 0, 1, top + 1, WOOD_D); r(c, 5, 0, 4, 3, RED); r(c, 28, 0, 1, top + 1, WOOD_D); r(c, 29, 0, 4, 3, RED); r(c, 5, 0, 4, 1, '#d8584a'); r(c, 29, 0, 4, 1, '#d8584a'); }
}), [[11, 23, 5, WARM, 0.1], [22, 23, 5, WARM, 0.1], [11, 23, 2, '#ffd27a', 0.14], [22, 23, 2, '#ffd27a', 0.14]]);

/** A corner tower of a heavy wall (22 x 46): stone, battlements, a pennant. */
export const rampartTower: Painter = lit(outlined(22, 46, (c) => {
  r(c, 3, 14, 16, 32, '#74747f'); r(c, 3, 14, 3, 32, '#9494a0'); r(c, 16, 14, 3, 32, '#4e4e5a');
  r(c, 1, 10, 20, 5, '#74747f'); for (const x of [1, 6, 11, 16]) r(c, x, 7, 4, 4, '#74747f'); r(c, 1, 10, 20, 1, '#9494a0');
  r(c, 10, 20, 2, 6, '#1c1420'); r(c, 10, 32, 2, 6, '#1c1420');
  for (let y = 19; y < 46; y += 6) r(c, 3, y, 16, 1, '#4e4e5a');
  r(c, 10, 0, 1, 8, WOOD_D); r(c, 11, 0, 6, 4, RED);
  texture(c, 3, 14, 16, 32, 20, 0.12); for (const x of [1, 6, 11, 16]) r(c, x, 7, 4, 1, '#b4b4c0'); r(c, 1, 14, 20, 1, '#3a3a46'); r(c, 11, 0, 6, 1, '#d8584a'); r(c, 9, 19, 4, 8, '#5e5e6a'); r(c, 10, 20, 2, 6, '#1c1420'); r(c, 10, 23, 2, 2, 'rgba(255,154,58,0.7)');
}), [[10, 23, 4, WARM, 0.09]]);

/** A signpost (16 x 26): a post with two boards pointing down the road. */
export const signpost: Painter = lit(outlined(16, 26, (c) => {
  r(c, 7, 4, 2, 22, WOOD_D); r(c, 6, 24, 4, 2, STONE_D);
  r(c, 1, 5, 13, 5, '#d8bc80'); r(c, 1, 5, 13, 1, '#e8d09a'); r(c, 14, 6, 1, 3, '#d8bc80'); r(c, 15, 7, 1, 1, '#d8bc80'); for (let x = 3; x < 12; x += 3) r(c, x, 7, 2, 1, WOOD_D);
  r(c, 3, 12, 11, 4, '#c8a86a'); r(c, 2, 13, 1, 2, '#c8a86a'); for (let x = 5; x < 13; x += 3) r(c, x, 13, 2, 1, WOOD_D);
  r(c, 7, 4, 1, 22, WOOD); r(c, 1, 9, 13, 1, '#a88a54'); r(c, 3, 15, 11, 1, '#9a7c48'); r(c, 7, 6, 1, 1, '#3a2412'); r(c, 7, 13, 1, 1, '#3a2412'); r(c, 6, 3, 4, 1, WOOD_L);
}), []);

/** A surveyor's stake (18 x 30): a tall pole with a red pennant, and pegs and a cord marking out the ground at its foot. Wild ground that can be settled (src/sim/founding.ts). */
export const stake: Painter = lit(outlined(18, 30, (c) => {
  r(c, 8, 2, 2, 26, WOOD_D); r(c, 7, 27, 4, 2, STONE_D);
  r(c, 10, 3, 7, 2, '#d84a3a'); r(c, 10, 5, 5, 2, '#d84a3a'); r(c, 10, 7, 3, 1, '#b83a2e'); r(c, 10, 3, 7, 1, '#f06a5a');
  r(c, 1, 25, 2, 4, WOOD_D); r(c, 15, 25, 2, 4, WOOD_D); r(c, 3, 27, 4, 1, '#e8d09a'); r(c, 11, 27, 4, 1, '#e8d09a');
  r(c, 8, 2, 1, 26, WOOD_L); r(c, 8, 1, 2, 1, GOLD);
}), []);

/** An inn: timber and warm plaster under curved eaves, a row of amber lanterns, a red-and-gold wine banner, jars of wine, an open door with firelight in it. */
export const inn: Painter = lit(outlined(W, H, (c) => {
  const ROOF = '#7a4420', BANNER = '#c8302a';
  plaster(c, 4, 24, 90, 36, '#f2deb2', '#8a7250'); r(c, 4, 40, 90, 2, WOOD_D); r(c, 4, 40, 90, 1, WOOD);
  roof(c, 1, 6, 96, ROOF); upturn(c, 3, 95, 16, ROOF); upturn(c, 8, 90, 10, ROOF);
  for (const x of [8, 26, 68, 86]) { r(c, x, 24, 3, 36, WOOD_D); r(c, x, 24, 1, 36, WOOD); r(c, x + 2, 24, 1, 36, '#3a2412'); }
  for (const x of [14, 74]) { windowLit(c, x, 28, 9, 9); windowLit(c, x, 45, 9, 10); r(c, x - 1, 37, 11, 1, WOOD); r(c, x - 1, 55, 11, 1, WOOD); }
  // the open door: firelight inside, a short red curtain across its top
  r(c, 38, 34, 22, 26, '#3a2412'); r(c, 40, 36, 18, 24, '#ffb648'); r(c, 42, 44, 14, 16, '#ffd27a'); r(c, 45, 52, 8, 8, '#ffeeb0');
  r(c, 40, 36, 18, 6, BANNER); r(c, 40, 36, 18, 1, '#e8604a'); r(c, 45, 37, 1, 5, '#7a1c18'); r(c, 52, 37, 1, 5, '#7a1c18'); r(c, 42, 38, 2, 2, GOLD); r(c, 48, 38, 2, 2, GOLD); r(c, 54, 38, 2, 2, GOLD);
  r(c, 40, 42, 18, 1, 'rgba(60,20,10,0.35)'); r(c, 36, 31, 26, 3, GOLD); r(c, 36, 31, 26, 1, '#f0d070');
  // the sign over the door: a gourd of wine on a dark board
  r(c, 41, 19, 16, 12, '#2a1c16'); r(c, 41, 19, 16, 1, GOLD); r(c, 41, 30, 16, 1, '#8a6a1c'); r(c, 48, 21, 2, 1, '#8a2a24'); r(c, 47, 22, 4, 3, '#f0d070'); r(c, 46, 25, 6, 4, '#f0d070'); r(c, 47, 22, 1, 2, '#fff4c2'); r(c, 46, 25, 1, 3, '#fff4c2'); r(c, 46, 25, 6, 1, '#c8302a');
  // the wine banner: red, gold-edged, swallow-tailed
  r(c, 28, 26, 9, 1, WOOD_D); r(c, 29, 27, 7, 22, BANNER); r(c, 29, 27, 1, 22, '#e8604a'); r(c, 35, 27, 1, 22, '#7a1c18'); r(c, 29, 27, 7, 1, GOLD); r(c, 29, 47, 7, 1, GOLD); r(c, 29, 49, 3, 2, BANNER); r(c, 33, 49, 3, 2, BANNER);
  r(c, 31, 30, 3, 1, '#ffd23e'); r(c, 32, 30, 1, 7, '#ffd23e'); r(c, 30, 33, 5, 1, '#ffd23e'); r(c, 30, 37, 5, 1, '#ffd23e'); r(c, 30, 40, 1, 4, '#ffd23e'); r(c, 34, 40, 1, 4, '#ffd23e'); r(c, 30, 43, 5, 1, '#ffd23e');
  // jars of wine by the door
  for (const [x, y] of [[62, 51], [57, 54]] as [number, number][]) { r(c, x, y + 1, 6, 6, '#7a4a22'); r(c, x + 1, y, 4, 1, '#5a3a20'); r(c, x, y + 1, 1, 6, '#a06a34'); r(c, x + 1, y + 2, 4, 3, BANNER); r(c, x + 2, y + 3, 2, 1, '#ffd23e'); r(c, x, y + 6, 6, 1, '#4a2e16'); }
  // amber lanterns under the eaves and by the door
  lantern(c, 4, 26); lantern(c, 22, 43); lantern(c, 63, 27); lantern(c, 63, 41); lantern(c, 90, 26); lantern(c, 70, 43);
}), [...pane(18, 32), ...pane(78, 32), ...pane(18, 50), ...pane(78, 50), ...lamp(4, 26), ...lamp(22, 43), ...lamp(63, 27), ...lamp(63, 41), ...lamp(90, 26), ...lamp(70, 43), [49, 50, 10, '#ffb648', 0.07], [49, 50, 5, '#ffe8a0', 0.1]]);

/** A carriage post (66 x 44, a stall's size): a covered cart, its horse, a board of fares. */
export const carriage: Painter = lit(outlined(66, 44, (c) => {
  r(c, 4, 12, 34, 20, '#8a2a24'); r(c, 4, 12, 34, 3, '#b8302a'); r(c, 2, 8, 38, 5, GOLD); r(c, 8, 17, 10, 9, '#2a1c16'); r(c, 9, 18, 8, 7, '#ffe8a0'); r(c, 24, 17, 10, 15, '#5a1c18'); r(c, 31, 24, 2, 2, GOLD);
  r(c, 6, 30, 12, 12, '#2a2430'); r(c, 9, 33, 6, 6, WOOD_L); r(c, 11, 35, 2, 2, '#2a2430'); r(c, 26, 30, 12, 12, '#2a2430'); r(c, 29, 33, 6, 6, WOOD_L); r(c, 31, 35, 2, 2, '#2a2430');
  r(c, 38, 28, 8, 2, WOOD_D);
  r(c, 44, 20, 16, 10, '#8a6238'); r(c, 56, 14, 6, 9, '#8a6238'); r(c, 60, 12, 2, 3, '#5a3a20'); r(c, 59, 17, 1, 1, '#0c0810'); r(c, 55, 13, 3, 8, '#3a2412');
  r(c, 45, 30, 3, 12, '#6a4a2a'); r(c, 56, 30, 3, 12, '#6a4a2a'); r(c, 42, 22, 3, 8, '#3a2412');
  // lacquer and gilt, spoked wheels, the horse's mane, harness and hooves
  r(c, 4, 15, 34, 1, '#d8584a'); r(c, 34, 15, 4, 17, '#5a1814'); r(c, 2, 8, 38, 1, '#f0d070'); r(c, 2, 12, 38, 1, '#8a6a1c'); r(c, 4, 30, 34, 1, GOLD); r(c, 9, 18, 8, 3, '#fff0b0'); r(c, 12, 18, 1, 7, '#2a1c16'); r(c, 24, 17, 10, 1, '#7a2a24');
  for (const x of [6, 26]) { r(c, x + 1, y0(x), 10, 1, '#4a4454'); r(c, x + 5, 31, 2, 10, WOOD); r(c, x + 1, 35, 10, 2, WOOD); r(c, x + 5, 35, 2, 2, '#c9a23a'); }
  r(c, 44, 20, 16, 2, '#a87a4c'); r(c, 44, 27, 16, 3, '#6a4a2a'); r(c, 56, 14, 6, 2, '#a87a4c'); r(c, 61, 19, 2, 4, '#7a5430'); r(c, 62, 21, 1, 1, '#2a1c16'); r(c, 50, 20, 2, 10, '#b8302a'); r(c, 50, 20, 2, 1, GOLD); r(c, 56, 17, 6, 1, '#2a1c16'); r(c, 45, 40, 3, 2, '#1c1410'); r(c, 56, 40, 3, 2, '#1c1410'); r(c, 50, 30, 2, 9, '#4a321c'); r(c, 53, 30, 2, 8, '#4a321c');
  lantern(c, 39, 15);
}), [...lamp(39, 15), [13, 21, 5, PANE, 0.08]]);

/** A caravan's cart (66 x 44, a stall's size): sacks, a crate and a barrel under a tied cloth, and the ox that pulls it. */
export const cart: Painter = lit(outlined(66, 44, (c) => {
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
  // the grain of the bed, spoked wheels, rope over the load, the ox's yoke, horns and hooves
  texture(c, 3, 24, 38, 5, 21, 0.12); for (let x = 9; x < 40; x += 8) r(c, x, 24, 1, 5, WOOD_D); r(c, 6, 13, 2, 9, '#d8c490'); r(c, 13, 14, 2, 8, '#a89058'); r(c, 34, 13, 2, 9, '#4a321c'); r(c, 4, 11, 14, 1, '#2a4268'); r(c, 10, 9, 1, 5, '#e8d8a8'); r(c, 22, 10, 1, 12, '#e8d8a8');
  for (const x of [6, 26]) { r(c, x + 1, 29, 10, 1, '#4a4454'); r(c, x + 5, 30, 2, 10, WOOD); r(c, x + 1, 34, 10, 2, WOOD); r(c, x + 5, 34, 2, 2, '#c9a23a'); }
  r(c, 45, 27, 15, 3, '#806448'); r(c, 54, 20, 3, 10, '#5a4030'); r(c, 54, 20, 3, 1, GOLD); r(c, 57, 14, 7, 1, '#b89878'); r(c, 63, 19, 1, 1, '#2a1c16'); r(c, 46, 40, 3, 2, '#2a1c16'); r(c, 56, 40, 3, 2, '#2a1c16'); r(c, 50, 30, 2, 9, '#5a4434'); r(c, 53, 30, 2, 8, '#5a4434'); r(c, 56, 11, 2, 1, '#ffffff'); r(c, 63, 11, 2, 1, '#ffffff');
}), []);

/** A market's board (30 x 34): weathered posts under a striped cloth awning, parchment notices pinned to it (a tag for each of the four goods), a counter with a pair of scales. */
export const board: Painter = lit(outlined(30, 34, (c) => {
  // the posts: thick, grey with weather, lit down one side
  r(c, 1, 6, 4, 27, '#6a5236'); r(c, 25, 6, 4, 27, '#6a5236'); r(c, 1, 6, 1, 27, '#b09a72'); r(c, 25, 6, 1, 27, '#b09a72'); r(c, 4, 6, 1, 27, '#3a2a18'); r(c, 28, 6, 1, 27, '#3a2a18'); r(c, 2, 12, 1, 5, '#4a3824'); r(c, 26, 16, 1, 6, '#4a3824');
  // the awning: red and cream stripes, a scalloped hem, its shadow on the board
  r(c, 0, 1, 30, 5, '#d8402e'); for (let x = 3; x < 30; x += 6) r(c, x, 1, 3, 5, '#f8ecd0'); r(c, 0, 1, 30, 1, 'rgba(255,255,255,0.35)'); r(c, 0, 5, 30, 1, 'rgba(20,12,34,0.2)');
  for (let x = 0; x < 30; x += 3) r(c, x, 6, 2, 1, (x / 3) % 2 ? '#f8ecd0' : '#d8402e'); r(c, 2, 0, 26, 1, '#8a2a1c');
  // the board, and what is pinned to it
  r(c, 5, 7, 20, 14, '#8a6a42'); r(c, 5, 7, 20, 1, '#4a3420'); r(c, 5, 20, 20, 1, '#5a4228'); texture(c, 5, 8, 20, 12, 22, 0.1);
  for (const [x, y, w, h, col] of [[6, 8, 8, 11, '#fbf4dc'], [15, 9, 9, 6, '#f2e6c2'], [16, 16, 7, 4, '#fff8e4']] as [number, number, number, number, string][]) {
    r(c, x + 1, y + 1, w, h, 'rgba(20,12,34,0.35)'); r(c, x, y, w, h, col); r(c, x, y + h - 1, w, 1, 'rgba(120,100,60,0.35)');
    for (let l = 3; l < h - 1; l += 2) r(c, x + 1, y + l, w - 2 - (l % 4 ? 0 : 2), 1, '#8a7a5c');
    r(c, x + (w >> 1) - 1, y, 2, 2, '#e0382a'); r(c, x + (w >> 1) - 1, y, 1, 1, '#ff9a8a');
  }
  r(c, 7, 9, 2, 2, '#c8342a'); // (a red seal on the great notice)
  // the counter, and the scales on it
  r(c, 1, 24, 28, 3, WOOD_L); r(c, 1, 27, 28, 6, WOOD); r(c, 1, 27, 28, 1, WOOD_D); r(c, 1, 24, 28, 1, lite(WOOD_L, 0.3)); texture(c, 1, 28, 28, 5, 23, 0.1);
  r(c, 8, 22, 5, 2, '#e8c040'); r(c, 8, 22, 5, 1, '#fff0a0'); r(c, 17, 21, 4, 3, '#f0f4fa'); r(c, 17, 22, 4, 1, '#4a8cff'); // (a heap of grain, a jar)
}), [[15, 13, 8, '#ffe8a0', 0.04]]);

/** The ruins of a settlement that was abandoned (98 x 62): a few broken walls in the grass. */
export const ruin: Painter = lit(outlined(W, H, (c) => {
  r(c, 8, 42, 14, 18, '#9a9484'); r(c, 8, 36, 6, 6, '#9a9484'); r(c, 30, 50, 22, 10, '#9a9484'); r(c, 60, 38, 8, 22, '#9a9484'); r(c, 68, 48, 20, 12, '#9a9484'); r(c, 82, 42, 6, 6, '#9a9484');
  r(c, 8, 36, 6, 1, '#b8b2a0'); r(c, 30, 50, 22, 1, '#b8b2a0'); r(c, 60, 38, 8, 1, '#b8b2a0');
  for (const [x, y, w] of [[24, 56, 6], [46, 46, 5], [54, 56, 7], [74, 44, 5], [14, 50, 5]]) r(c, x, y, w, 4, '#7e786a');
  for (const [x, y] of [[20, 40], [40, 46], [70, 34], [90, 52], [4, 54]]) { r(c, x, y, 2, 6, '#4a8a42'); r(c, x - 1, y + 2, 4, 2, '#2f6a34'); }
  texture(c, 8, 36, 80, 24, 24, 0.14); r(c, 16, 44, 6, 16, 'rgba(20,12,34,0.2)'); r(c, 64, 40, 4, 20, 'rgba(20,12,34,0.2)'); r(c, 68, 48, 20, 1, '#b8b2a0'); r(c, 8, 42, 14, 1, '#aaa494'); r(c, 10, 46, 5, 3, '#5a8a4a'); r(c, 34, 52, 6, 2, '#5a8a4a'); r(c, 72, 52, 7, 2, '#5a8a4a');
}), []);

/** A bandit camp (98 x 62): two patched tents, a fire, a rack of stolen things. */
export const camp: Painter = lit(outlined(W, H, (c) => {
  const tent = (x: number, col: string, dark: string) => { for (let i = 0; i < 14; i++) r(c, x + 14 - i, 24 + i * 2, i * 2 + 2, 2, col); r(c, x + 13, 22, 4, 4, WOOD_D); r(c, x + 11, 38, 8, 14, '#1c1008'); for (let i = 0; i < 14; i += 3) r(c, x + 14 + i, 26 + i * 2, 2, 2, dark); r(c, x + 6, 40, 4, 4, dark); };
  tent(2, '#6a5a3a', '#4a3a22'); tent(62, '#5a4a4a', '#3a2a2a');
  r(c, 42, 48, 14, 4, '#3a3440'); r(c, 46, 42, 6, 6, '#ff7a2e'); r(c, 48, 40, 2, 4, '#ffd23e'); r(c, 44, 52, 10, 2, '#1c1008');
  r(c, 36, 28, 2, 20, WOOD_D); r(c, 58, 28, 2, 20, WOOD_D); r(c, 36, 30, 24, 2, WOOD_D); r(c, 40, 32, 3, 8, '#c8c8d8'); r(c, 46, 32, 4, 6, RED); r(c, 53, 32, 3, 9, '#c8c8d8');
  r(c, 47, 14, 1, 14, WOOD_D); r(c, 48, 14, 10, 6, '#1c1420'); r(c, 51, 16, 3, 2, '#e8e0f0');
  // light on the tents' near sides, patches, a fire with a white heart, a pot over it
  for (const x of [2, 62]) { for (let i = 2; i < 14; i++) r(c, x + 14 - i, 24 + i * 2, 2, 2, 'rgba(255,255,255,0.14)'); r(c, x + 20, 44, 4, 3, 'rgba(255,255,255,0.12)'); r(c, x + 11, 38, 8, 1, '#3a2a18'); r(c, x + 1, 50, 28, 2, 'rgba(20,12,34,0.3)'); }
  r(c, 41, 50, 3, 3, '#5a5464'); r(c, 54, 50, 3, 3, '#5a5464'); r(c, 45, 44, 8, 5, '#ff5a1e'); r(c, 46, 42, 6, 6, '#ff7a2e'); r(c, 47, 43, 4, 5, '#ffb42e'); r(c, 48, 40, 2, 7, '#ffd23e'); r(c, 48, 44, 2, 3, '#fff4c2'); r(c, 46, 38, 1, 2, '#ff7a2e'); r(c, 52, 39, 1, 1, '#ffd23e');
  r(c, 40, 32, 3, 1, '#ffffff'); r(c, 53, 32, 3, 1, '#ffffff'); r(c, 48, 14, 10, 1, '#3a2c40');
}), [[48, 45, 12, '#ff5a1e', 0.06], [48, 45, 7, '#ff8a2e', 0.09], [48, 44, 3, '#ffd23e', 0.14]]);

/** A landmark of the cultivation world (98 x 62), by its kind (LANDMARKS): to look at. */
export const landmark = (kind: string): Painter => lit(outlined(W, H, (c) => {
  if (kind === 'vein') {
    // a spirit vein: an outcrop of rock split by bright ore
    r(c, 10, 40, 78, 20, STONE_D); r(c, 20, 26, 56, 16, STONE_D); r(c, 34, 14, 30, 14, STONE_D); r(c, 22, 28, 20, 4, STONE); r(c, 50, 16, 12, 4, STONE);
    for (const [x, y, h] of [[30, 30, 26], [46, 18, 38], [62, 34, 22], [74, 44, 14]]) { r(c, x, y, 4, h, '#4affc8'); r(c, x + 1, y + 2, 2, h - 4, '#e8fff8'); }
    r(c, 26, 44, 6, 3, '#4affc8'); r(c, 52, 50, 8, 3, '#4affc8');
    texture(c, 10, 14, 78, 46, 25, 0.14); r(c, 34, 14, 30, 1, STONE); r(c, 20, 26, 14, 1, STONE); r(c, 10, 40, 10, 1, STONE); r(c, 66, 30, 10, 30, 'rgba(20,12,34,0.25)');
    for (const [x, y, h] of [[30, 30, 26], [46, 18, 38], [62, 34, 22], [74, 44, 14]]) { r(c, x - 1, y + 1, 6, h - 1, 'rgba(74,255,200,0.22)'); r(c, x, y, 4, h, '#2ad8a8'); r(c, x + 1, y, 2, h, '#4affc8'); r(c, x + 1, y + 2, 2, h - 4, '#e8fff8'); r(c, x + 1, y + 4, 1, h - 10, '#ffffff'); }
    r(c, 27, 45, 4, 1, '#e8fff8'); r(c, 53, 51, 6, 1, '#e8fff8'); r(c, 40, 40, 1, 1, '#e8fff8'); r(c, 56, 28, 1, 1, '#e8fff8'); r(c, 70, 38, 1, 1, '#e8fff8'); r(c, 24, 36, 1, 1, '#e8fff8');
  } else if (kind === 'peak') {
    // a sacred peak: three crags (the very shape of the word "mountain") in golden mist. Carved steps climb to a
    // terrace where a shrine pillar stands under its little roof, an incense bowl smoking before it, prayer ribbons
    // strung between two red posts. The steps come down to the very front, between two stone lanterns: walk up here.
    const crag = (ax: number, ay: number, n: number, snow: number) => {
      for (let i = 0; i < n; i++) {
        const y = ay + i * 2, half = 1 + Math.round(i * 1.25), lit = Math.max(1, Math.round(half * 0.55)), sh = Math.round(half * 0.4);
        r(c, ax - half, y, half * 2, 2, i < snow ? '#eef4fc' : '#7c8496'); r(c, ax + sh, y, half - sh, 2, i < snow ? '#b8c6dc' : '#4e566a');
        if (i >= snow) r(c, ax - half, y, lit, 2, '#a6aec0'); if (i === snow) r(c, ax - half + 1, y, half, 1, '#eef4fc');
      }
    };
    crag(21, 20, 14, 2); crag(78, 16, 16, 3); crag(49, 1, 23, 6);
    r(c, 44, 16, 1, 7, '#4e566a'); r(c, 55, 22, 1, 8, '#3e4658'); r(c, 38, 30, 1, 6, '#5e667a'); r(c, 16, 32, 1, 5, '#4e566a'); r(c, 82, 28, 1, 6, '#3e4658');
    // a court cut into the rock, dark, so that all that stands in it shows
    r(c, 33, 24, 33, 21, '#3c4458'); r(c, 35, 22, 29, 2, '#3c4458'); r(c, 33, 24, 33, 2, '#2a3044'); r(c, 35, 22, 29, 1, '#2a3044'); r(c, 33, 26, 1, 19, '#565e72'); r(c, 65, 26, 1, 19, '#2a3044');
    for (const x of [38, 60]) r(c, x, 30, 1, 12, '#323a4e');
    // the foot of the mountain, the terrace cut into it
    r(c, 5, 46, 88, 15, '#667084'); r(c, 5, 46, 88, 1, '#8a94a8'); texture(c, 5, 47, 88, 14, 31, 0.14); r(c, 5, 56, 88, 5, 'rgba(20,12,34,0.2)');
    for (const [x, y, w, h] of [[7, 42, 12, 5], [80, 41, 12, 6], [3, 50, 8, 5], [86, 51, 9, 5], [14, 53, 7, 4], [77, 54, 6, 4]] as [number, number, number, number][]) { r(c, x, y, w, h, '#7c8496'); r(c, x + 1, y - 1, w - 3, 1, '#7c8496'); r(c, x + 1, y - 1, w - 4, 1, '#c0c8d8'); r(c, x, y, 2, h - 1, '#a6aec0'); r(c, x + w - 3, y + 1, 3, h - 1, '#4e566a'); r(c, x, y + h - 1, w, 1, '#3e4658'); }
    r(c, 22, 44, 54, 5, '#c0bcae'); r(c, 22, 44, 54, 1, '#eae6d6'); r(c, 22, 48, 54, 1, '#7c786a'); for (let x = 27; x < 76; x += 8) r(c, x, 45, 1, 3, '#9a9688');
    // the steps: warm pale stone, a bright lip on each
    for (let k = 0; k < 4; k++) { const x = 37 - k * 2, w = 24 + k * 4, y = 49 + k * 3; r(c, x, y, w, 1, '#fbf0cc'); r(c, x, y + 1, w, 2, '#cdbf96'); r(c, x, y + 2, w, 1, '#96885e'); r(c, x - 1, y, 1, 3, '#5a6276'); r(c, x + w, y, 1, 3, '#48506a'); }
    r(c, 29, 61, 40, 1, '#e6d8ae');
    // the ribbons: a cord between two red posts, a prayer hung on every span of it
    for (const x of [28, 67]) { r(c, x, 25, 3, 20, '#c8342a'); r(c, x, 25, 1, 20, '#ee6a54'); r(c, x + 2, 25, 1, 20, '#7a1c18'); r(c, x - 1, 23, 5, 2, GOLD); r(c, x - 1, 23, 5, 1, '#f0d070'); }
    const RIBBON = ['#e0483a', '#ffd23e', '#f6f2e6', '#4a8cff', '#3fb876'];
    for (let x = 31, i = 0; x < 67; x++) { const y = 26 + Math.round(4 * Math.sin(Math.PI * (x - 31) / 35)); r(c, x, y, 1, 1, '#e8d8a8'); if ((x - 32) % 4 === 0) { r(c, x, y + 1, 2, 4 + (i % 2), RIBBON[i % 5]); r(c, x, y + 1, 1, 1, '#ffffff'); i++; } }
    // the shrine: a weathered pillar with a rune of gold, under a red roof
    r(c, 43, 42, 12, 2, '#9a9ea8'); r(c, 43, 42, 12, 1, '#c8ccd6'); r(c, 45, 23, 8, 19, '#c4c8d4'); r(c, 45, 23, 2, 19, '#e6eaf2'); r(c, 51, 23, 2, 19, '#868c9c'); r(c, 47, 38, 3, 1, '#868c9c'); r(c, 50, 26, 1, 2, '#868c9c');
    r(c, 41, 20, 16, 3, '#c8382e'); r(c, 43, 18, 12, 2, '#c8382e'); r(c, 41, 20, 16, 1, '#ec6a54'); r(c, 43, 18, 12, 1, '#ec6a54'); r(c, 41, 22, 16, 1, '#7a1c18'); r(c, 46, 17, 6, 1, GOLD); r(c, 39, 21, 2, 1, GOLD); r(c, 57, 21, 2, 1, GOLD);
    r(c, 48, 26, 2, 11, '#ffd23e'); r(c, 46, 28, 6, 1, '#ffd23e'); r(c, 46, 33, 6, 1, '#ffd23e'); r(c, 48, 29, 2, 4, '#fff4c2');
    // the incense bowl before it, its smoke
    r(c, 43, 44, 12, 1, '#ffe07a'); r(c, 44, 45, 10, 3, '#d09a2e'); r(c, 44, 45, 2, 3, '#f4c450'); r(c, 52, 45, 2, 3, '#8a641c'); r(c, 45, 48, 8, 1, '#8a641c'); r(c, 45, 49, 2, 1, '#6a4e1c'); r(c, 51, 49, 2, 1, '#6a4e1c');
    r(c, 46, 42, 6, 2, '#ff7a2e'); r(c, 47, 41, 4, 2, '#ffb43a'); r(c, 48, 41, 2, 2, '#fff4c2');
    r(c, 54, 39, 1, 3, 'rgba(255,255,255,0.7)'); r(c, 55, 36, 1, 3, 'rgba(255,255,255,0.6)'); r(c, 54, 33, 1, 3, 'rgba(255,255,255,0.45)'); r(c, 55, 30, 1, 2, 'rgba(255,255,255,0.3)');
    // a stone lantern either side of the steps
    for (const x of [25, 69]) { r(c, x, 51, 4, 9, '#9a9ea8'); r(c, x, 51, 1, 9, '#c8ccd6'); r(c, x - 1, 49, 6, 2, '#5e6272'); r(c, x - 1, 49, 6, 1, '#8a8e9c'); r(c, x + 1, 48, 2, 1, '#5e6272'); r(c, x + 1, 52, 2, 3, '#ffd27a'); r(c, x + 1, 53, 2, 1, '#fff4c2'); r(c, x - 1, 60, 6, 2, '#5e6272'); }
    // golden mist about the crags and at their foot
    for (const [x, y, w] of [[11, 38, 20], [68, 36, 21], [7, 57, 18], [73, 58, 18]] as [number, number, number][]) {
      const m = w >> 1;
      r(c, x + 2, y, w - 4, 1, 'rgba(255,244,206,0.5)'); r(c, x + 5, y, w - 11, 1, 'rgba(255,252,232,0.6)');
      r(c, x, y + 1, m - 2, 1, 'rgba(255,236,180,0.3)'); r(c, x + m + 1, y + 1, m - 3, 1, 'rgba(255,236,180,0.22)'); r(c, x + 6, y - 1, m - 3, 1, 'rgba(255,240,196,0.26)');
    }
  } else if (kind === 'deep') {
    // a monsters' deep: a pit with teeth of rock, eyes in the dark
    r(c, 8, 34, 82, 26, '#3a3440'); r(c, 16, 38, 66, 20, '#16101c'); r(c, 24, 42, 50, 14, '#08050c');
    for (const x of [14, 28, 44, 60, 76]) { r(c, x, 26, 6, 12, STONE_D); r(c, x + 1, 22, 4, 5, STONE_D); r(c, x + 2, 19, 2, 4, STONE); }
    for (const [x, y] of [[34, 46], [52, 50], [64, 45]]) { r(c, x, y, 2, 2, '#ff3a5a'); r(c, x + 5, y, 2, 2, '#ff3a5a'); }
    r(c, 20, 56, 8, 2, '#e8e8d0'); r(c, 70, 55, 6, 2, '#e8e8d0');
    r(c, 8, 34, 82, 1, '#5a5464'); r(c, 16, 38, 66, 1, '#241c2c'); for (const x of [14, 28, 44, 60, 76]) { r(c, x, 26, 1, 12, STONE); r(c, x + 5, 27, 1, 11, '#3a3a46'); }
    for (const [x, y] of [[34, 46], [52, 50], [64, 45]]) { r(c, x, y, 1, 1, '#ffd0d8'); r(c, x + 5, y, 1, 1, '#ffd0d8'); }
  } else if (kind === 'temple') {
    // an ancient temple, half sunk: broken pillars, a stair going down
    r(c, 6, 50, 86, 10, '#7a8a7a'); r(c, 6, 50, 86, 2, '#a0b0a0');
    for (const [x, h] of [[12, 34], [28, 22], [62, 30], [80, 16]]) { r(c, x, 50 - h, 8, h, '#9aa89a'); r(c, x, 50 - h, 2, h, '#c0ccc0'); r(c, x - 1, 50 - h - 3, 10, 3, '#7a8a7a'); }
    r(c, 40, 32, 18, 18, '#0c1410'); r(c, 38, 28, 22, 5, '#7a8a7a'); for (let i = 0; i < 4; i++) r(c, 42 + i * 2, 46 - i * 4, 14 - i * 4, 4, '#4a5a4a');
    r(c, 46, 22, 6, 6, '#3aff7a'); r(c, 47, 23, 4, 4, '#b0ffd0'); r(c, 48, 24, 2, 2, '#ffffff'); r(c, 16, 44, 6, 3, '#3a7a5a'); r(c, 70, 46, 10, 3, '#3a7a5a');
    texture(c, 6, 14, 86, 46, 26, 0.12); for (const [x, h] of [[12, 34], [28, 22], [62, 30], [80, 16]]) { r(c, x + 6, 50 - h, 2, h, '#6a7a6a'); for (let y = 50 - h + 5; y < 50; y += 6) r(c, x, y, 8, 1, '#7a8a7a'); }
    r(c, 42, 34, 14, 12, 'rgba(58,255,122,0.10)'); r(c, 6, 58, 86, 2, '#4a5a4a');
  } else {
    // a sect's seat: a gate of honour before a hall on a terrace
    r(c, 4, 48, 90, 12, STONE); r(c, 4, 48, 90, 2, STONE_L); for (let x = 30; x < 68; x += 6) r(c, x, 52, 38 - (x - 30) / 2, 2, STONE_D);
    r(c, 26, 26, 46, 22, PLASTER); roof(c, 20, 8, 58, '#1c5a4a'); r(c, 42, 32, 14, 16, '#3a2412'); r(c, 44, 34, 10, 14, '#7a4a22');
    r(c, 8, 20, 4, 28, '#b8302a'); r(c, 86, 20, 4, 28, '#b8302a'); r(c, 4, 16, 90, 4, '#1c5a4a'); r(c, 2, 14, 94, 2, GOLD);
    r(c, 44, 0, 10, 6, '#1c1420'); r(c, 46, 1, 6, 4, GOLD);
    texture(c, 26, 28, 46, 20, 27, 0.07); texture(c, 4, 50, 90, 10, 28, 0.1); r(c, 8, 20, 1, 28, '#d8584a'); r(c, 86, 20, 1, 28, '#d8584a'); r(c, 11, 20, 1, 28, '#7a1c18'); r(c, 89, 20, 1, 28, '#7a1c18'); r(c, 2, 14, 94, 1, '#f0d070'); r(c, 4, 19, 90, 1, '#0e3a30');
    r(c, 44, 34, 10, 1, WOOD_L); r(c, 48, 34, 2, 14, '#3a2412'); windowLit(c, 30, 32, 8, 9); windowLit(c, 60, 32, 8, 9); lantern(c, 39, 34); lantern(c, 55, 34);
  }
}), kind === 'vein' ? [[48, 36, 16, '#4affc8', 0.05], [32, 42, 7, '#4affc8', 0.09], [48, 36, 8, '#4affc8', 0.1], [64, 44, 6, '#4affc8', 0.09], [75, 50, 4, '#4affc8', 0.09]]
  : kind === 'deep' ? [[35, 46, 3, '#ff3a5a', 0.14], [53, 50, 3, '#ff3a5a', 0.14], [65, 45, 3, '#ff3a5a', 0.14]]
  : kind === 'temple' ? [[48, 25, 9, '#3aff7a', 0.07], [48, 25, 4, '#3aff7a', 0.12]]
  : kind === 'peak' ? [[49, 31, 16, '#ffd27a', 0.04], [49, 31, 5, '#ffd23e', 0.1], [49, 43, 4, WARM, 0.14], [27, 53, 4, '#ffd27a', 0.13], [71, 53, 4, '#ffd27a', 0.13], [13, 38, 9, '#ffe6a0', 0.05], [85, 36, 9, '#ffe6a0', 0.05]]
  : [...pane(34, 36, 5), ...pane(64, 36, 5), ...lamp(39, 34), ...lamp(55, 34)]);

/** Every building's painter, by the name src/sim/nodes.ts gives its prop (`look`). */
export const BUILDING_ART: Record<string, Painter> = {
  hall, hallRuin, farm, mine, sawmill, workshop, granary, wall, barracks, market, school,
  // what a wild place shows (src/sim/nodes.ts, `wildPlan`)
  ruin, camp, mark_vein: landmark('vein'), mark_peak: landmark('peak'), mark_deep: landmark('deep'), mark_temple: landmark('temple'), mark_sect: landmark('sect'),
};
export const BUILDING_SIZE = { w: W, h: H };
