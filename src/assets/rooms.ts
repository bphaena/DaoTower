// Pictures of what stands inside a building (Phase 4 of the overworld, piece 2; src/data/rooms.ts), drawn in code:
// a fitting stands on one tile (16 wide; the tall ones 22 high, the ones that lie on the floor 16), and the door of a
// building the party can walk into (20 x 30: a door under a lit lantern).

import { lit, outlined, r, type Ctx } from './draw';
import type { FitLook } from '../data/rooms';

type Painter = (c: Ctx) => void;
const WOOD = '#9a6434', WOOD_D = '#5e3a1c', WOOD_L = '#d09a58', GOLD = '#f0c040', RED = '#c8342a', PAPER = '#f8f0dc', IRON = '#dce4ee', JADE = '#35d48a';

const tall = (paint: Painter): Painter => outlined(16, 22, paint);
const flat = (paint: Painter): Painter => outlined(16, 16, paint);

export const FIT_ART: Record<FitLook, { w: number; h: number; draw: Painter }> = {
  // a length of counter: a bright top, a panelled front, a white cup and a red jar of wine on it
  counter: { w: 16, h: 22, draw: tall((c) => { r(c, 0, 8, 16, 3, WOOD_L); r(c, 0, 8, 16, 1, '#f0c888'); r(c, 0, 11, 16, 10, WOOD); r(c, 0, 11, 16, 1, WOOD_D); r(c, 2, 13, 5, 6, WOOD_D); r(c, 9, 13, 5, 6, WOOD_D); r(c, 2, 13, 5, 1, '#3a2010'); r(c, 9, 13, 5, 1, '#3a2010'); r(c, 3, 14, 3, 1, WOOD); r(c, 10, 14, 3, 1, WOOD); r(c, 3, 5, 3, 3, '#ffffff'); r(c, 3, 6, 3, 1, '#4a8cff'); r(c, 10, 3, 4, 5, RED); r(c, 11, 2, 2, 1, '#7a3a1c'); r(c, 10, 3, 1, 5, '#f06a54'); r(c, 11, 5, 2, 1, GOLD); }) },
  // a round table, a bowl of rice and two cups
  table: { w: 16, h: 22, draw: tall((c) => { r(c, 1, 9, 14, 4, WOOD_L); r(c, 0, 10, 16, 2, WOOD_L); r(c, 1, 9, 14, 1, '#f0c888'); r(c, 1, 13, 14, 1, WOOD_D); r(c, 3, 14, 2, 7, WOOD); r(c, 11, 14, 2, 7, WOOD); r(c, 4, 14, 1, 7, WOOD_D); r(c, 12, 14, 1, 7, WOOD_D); r(c, 6, 7, 4, 2, '#ffffff'); r(c, 6, 8, 4, 1, '#4a8cff'); r(c, 7, 6, 2, 1, PAPER); r(c, 3, 8, 2, 1, JADE); r(c, 12, 8, 2, 1, JADE); }) },
  // a low bench, seen from above: pale planks, a cushion of red silk
  bench: { w: 16, h: 16, draw: flat((c) => { r(c, 0, 5, 16, 5, WOOD_L); r(c, 0, 5, 16, 1, '#f0c888'); r(c, 0, 7, 16, 1, WOOD); r(c, 0, 9, 16, 1, WOOD_D); r(c, 1, 10, 2, 4, WOOD); r(c, 13, 10, 2, 4, WOOD); r(c, 2, 10, 1, 4, WOOD_D); r(c, 14, 10, 1, 4, WOOD_D); r(c, 3, 11, 10, 1, WOOD_D); }) },
  // a writing desk of red lacquer: an open ledger, an ink stone, a brush in its stand, a seal of jade
  desk: { w: 16, h: 22, draw: tall((c) => { r(c, 0, 9, 16, 3, '#a83a28'); r(c, 0, 9, 16, 1, '#e8705a'); r(c, 0, 12, 16, 9, '#8a2a1e'); r(c, 0, 12, 16, 1, '#4a1410'); r(c, 2, 14, 12, 5, '#6a1e16'); r(c, 2, 14, 12, 1, '#4a1410'); r(c, 7, 16, 2, 1, GOLD); r(c, 1, 12, 1, 9, '#a83a28'); r(c, 2, 6, 8, 3, PAPER); r(c, 6, 6, 1, 3, '#c8bc9c'); r(c, 3, 7, 2, 1, '#6a5a44'); r(c, 7, 7, 2, 1, '#6a5a44'); r(c, 11, 7, 2, 2, '#22222c'); r(c, 14, 3, 1, 5, WOOD_L); r(c, 14, 2, 1, 1, '#22222c'); r(c, 13, 7, 2, 2, JADE); }) },
  // shelves of jars and scrolls against the wall
  shelf: { w: 16, h: 22, draw: tall((c) => { r(c, 0, 1, 16, 20, WOOD); r(c, 0, 1, 16, 1, WOOD_L); r(c, 0, 1, 1, 20, WOOD_L); r(c, 15, 2, 1, 19, WOOD_D); r(c, 1, 2, 14, 5, '#3a2212'); r(c, 1, 8, 14, 5, '#3a2212'); r(c, 1, 14, 14, 6, '#3a2212'); r(c, 2, 3, 3, 4, '#e0603a'); r(c, 2, 3, 1, 3, '#ff9a7a'); r(c, 6, 4, 2, 3, PAPER); r(c, 9, 3, 3, 4, '#5aa8f0'); r(c, 9, 3, 1, 3, '#b8dcff'); r(c, 13, 5, 1, 2, GOLD); r(c, 2, 10, 5, 2, PAPER); r(c, 2, 11, 5, 1, '#c8bc9c'); r(c, 9, 9, 4, 4, '#d8a44a'); r(c, 9, 9, 1, 3, '#f8d488'); r(c, 3, 15, 4, 5, JADE); r(c, 3, 15, 1, 4, '#b8ffd8'); r(c, 9, 16, 5, 2, PAPER); r(c, 9, 18, 5, 1, RED); }) },
  // a training mat of woven straw: pale gold, a clear weave, a border of dark green cloth
  mat: { w: 16, h: 16, draw: flat((c) => { r(c, 1, 2, 14, 12, '#e4d088'); r(c, 1, 2, 14, 1, '#fbeeb8'); for (let y = 4; y < 13; y += 2) for (let x = 3 + (y % 4 ? 0 : 1); x < 13; x += 2) r(c, x, y, 1, 1, '#b8a458'); for (let x = 5; x < 12; x += 3) r(c, x, 3, 1, 10, 'rgba(120,100,40,0.2)'); r(c, 1, 2, 2, 12, '#2c6a44'); r(c, 13, 2, 2, 12, '#2c6a44'); r(c, 1, 2, 1, 12, '#4a9a66'); r(c, 13, 2, 1, 12, '#4a9a66'); r(c, 1, 13, 14, 1, '#a89048'); }) },
  // a rack of practice weapons: a staff, a bright blade with a gold guard, a spear with a red tassel
  rack: { w: 16, h: 22, draw: tall((c) => { r(c, 1, 6, 14, 2, WOOD); r(c, 1, 6, 14, 1, WOOD_L); r(c, 1, 16, 14, 2, WOOD); r(c, 1, 16, 14, 1, WOOD_L); r(c, 1, 6, 2, 15, WOOD_D); r(c, 13, 6, 2, 15, WOOD_D); r(c, 1, 6, 1, 15, WOOD); r(c, 13, 6, 1, 15, WOOD); r(c, 4, 1, 1, 19, '#e0b070'); r(c, 7, 2, 2, 12, IRON); r(c, 7, 2, 1, 12, '#ffffff'); r(c, 7, 1, 1, 1, IRON); r(c, 6, 14, 4, 1, GOLD); r(c, 7, 15, 2, 4, '#5a2a8a'); r(c, 11, 3, 1, 17, WOOD_L); r(c, 10, 0, 3, 3, IRON); r(c, 11, 0, 1, 1, '#ffffff'); r(c, 10, 3, 3, 2, RED); }) },
  // a stone hearth: a pale mantel with a kettle on it, a deep mouth, a high fire on its logs; it lights the room
  hearth: { w: 16, h: 22, draw: lit(tall((c) => { r(c, 0, 3, 16, 18, '#a89a94'); r(c, 0, 3, 16, 2, '#e4dcd4'); r(c, 0, 5, 16, 1, '#6e6468'); r(c, 0, 6, 2, 15, '#d8b08a'); r(c, 14, 6, 2, 15, '#b08a6a'); r(c, 2, 7, 12, 14, '#241214'); r(c, 2, 7, 12, 1, '#6e6468'); r(c, 3, 12, 10, 8, '#ff5a1e'); r(c, 4, 10, 8, 9, '#ff8a2e'); r(c, 5, 11, 6, 8, '#ffc23e'); r(c, 6, 9, 3, 3, '#ffc23e'); r(c, 6, 13, 4, 6, '#fff4c2'); r(c, 7, 14, 2, 4, '#ffffff'); r(c, 4, 9, 1, 1, '#ff8a2e'); r(c, 11, 8, 1, 2, '#ff8a2e'); r(c, 9, 8, 1, 1, '#ffc23e'); r(c, 2, 19, 12, 2, WOOD_D); r(c, 3, 19, 4, 1, WOOD); r(c, 9, 19, 4, 1, WOOD); r(c, 6, 0, 4, 3, '#3a3a48'); r(c, 6, 0, 4, 1, '#8a8a9c'); r(c, 10, 1, 1, 1, '#3a3a48'); }), [[8, 14, 8, '#ff7a2e', 0.12], [8, 14, 5, '#ffb648', 0.14], [8, 14, 2, '#ffe8a0', 0.16]]) },
  // a bedroll on the floor: a blue quilt with a pale fold, a white pillow
  bedroll: { w: 16, h: 16, draw: flat((c) => { r(c, 0, 3, 16, 10, '#5a82c8'); r(c, 0, 3, 16, 1, '#9abcf0'); r(c, 0, 12, 16, 1, '#34508a'); r(c, 6, 3, 10, 10, '#6a92d8'); r(c, 6, 3, 2, 10, '#c8dcf8'); r(c, 10, 6, 1, 1, GOLD); r(c, 13, 9, 1, 1, GOLD); r(c, 10, 10, 1, 1, '#9abcf0'); r(c, 13, 5, 1, 1, '#9abcf0'); r(c, 0, 3, 5, 10, '#ffffff'); r(c, 1, 5, 3, 6, '#dcd4e8'); r(c, 0, 12, 5, 1, '#b8b0c8'); }) },
  // a crate and a sack
  crate: { w: 16, h: 22, draw: tall((c) => { r(c, 1, 9, 13, 12, WOOD); r(c, 1, 9, 13, 1, WOOD_L); r(c, 1, 14, 13, 1, WOOD_D); r(c, 1, 20, 13, 1, WOOD_D); r(c, 6, 9, 2, 12, WOOD_D); r(c, 1, 10, 1, 11, WOOD_L); r(c, 12, 10, 1, 1, IRON); r(c, 12, 19, 1, 1, IRON); r(c, 9, 4, 6, 6, '#d8b878'); r(c, 9, 4, 2, 5, '#f0dcaa'); r(c, 10, 3, 4, 2, '#b8945a'); r(c, 11, 3, 2, 1, RED); }) },
  // a standing lamp: red silk, a white-hot heart, gold caps; it glows
  lamp: { w: 16, h: 22, draw: lit(tall((c) => { r(c, 7, 9, 2, 11, WOOD); r(c, 7, 9, 1, 11, WOOD_L); r(c, 5, 20, 6, 1, WOOD_D); r(c, 4, 1, 8, 8, '#f04a32'); r(c, 5, 2, 6, 6, '#ffc060'); r(c, 6, 2, 4, 6, '#ffe8a0'); r(c, 7, 3, 2, 4, '#ffffff'); r(c, 4, 1, 8, 1, GOLD); r(c, 4, 8, 8, 1, GOLD); r(c, 7, 0, 2, 1, GOLD); }), [[7, 5, 6, '#ffb648', 0.1], [7, 5, 3, '#ffe8a0', 0.14]]) },
  // a board of notices: weathered posts, a striped strip of awning, sheets of parchment each under a red pin
  noticeboard: { w: 16, h: 22, draw: tall((c) => { r(c, 1, 3, 2, 18, '#6a5236'); r(c, 13, 3, 2, 18, '#6a5236'); r(c, 1, 3, 1, 18, '#a08a64'); r(c, 13, 3, 1, 18, '#a08a64'); r(c, 0, 0, 16, 3, '#d8402e'); for (let x = 2; x < 16; x += 4) r(c, x, 0, 2, 3, '#f8ecd0'); r(c, 0, 0, 16, 1, 'rgba(255,255,255,0.3)'); r(c, 0, 3, 16, 12, '#8a6a42'); r(c, 0, 3, 16, 1, '#4a3420'); r(c, 0, 14, 16, 1, '#5a4228'); r(c, 1, 5, 5, 5, PAPER); r(c, 8, 4, 6, 6, '#fff8e4'); r(c, 3, 10, 5, 4, '#f0e4c0'); r(c, 9, 11, 5, 3, PAPER); r(c, 3, 5, 1, 1, RED); r(c, 11, 4, 1, 1, RED); r(c, 5, 10, 1, 1, RED); r(c, 11, 11, 1, 1, RED); r(c, 2, 7, 3, 1, '#8a7a5c'); r(c, 9, 6, 4, 1, '#8a7a5c'); r(c, 9, 8, 3, 1, '#8a7a5c'); r(c, 4, 12, 3, 1, '#8a7a5c'); r(c, 12, 7, 1, 1, JADE); }) },
};

/** The door of a building the party can walk into (20 x 30): open a hand's width, a lit lantern over it. */
export const entry: Painter = outlined(20, 30, (c) => {
  r(c, 1, 7, 18, 22, '#3a2412'); r(c, 3, 9, 14, 20, '#1c1014'); r(c, 3, 9, 9, 20, '#8a5a2c'); r(c, 4, 11, 7, 7, '#7a4a22'); r(c, 4, 20, 7, 7, '#7a4a22'); r(c, 10, 19, 1, 2, '#ffd23e');
  r(c, 12, 9, 5, 20, '#ffe8a0'); r(c, 12, 9, 5, 3, '#fff4c8'); r(c, 1, 7, 18, 1, GOLD);
  r(c, 9, 0, 2, 2, WOOD_D); r(c, 7, 2, 6, 5, '#f04a32'); r(c, 8, 3, 4, 3, '#ffd88a'); r(c, 9, 3, 2, 3, '#fff4c2'); r(c, 7, 2, 6, 1, GOLD); r(c, 7, 6, 6, 1, GOLD);
});
