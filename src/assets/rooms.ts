// Pictures of what stands inside a building (Phase 4 of the overworld, piece 2; src/data/rooms.ts), drawn in code:
// a fitting stands on one tile (16 wide; the tall ones 22 high, the ones that lie on the floor 16), and the door of a
// building the party can walk into (20 x 30: a door under a lit lantern).

import { outlined, r, type Ctx } from './draw';
import type { FitLook } from '../data/rooms';

type Painter = (c: Ctx) => void;
const WOOD = '#7a5230', WOOD_D = '#5a3a20', WOOD_L = '#9a6a3c', GOLD = '#c9a23a', RED = '#8a2a24', PAPER = '#e8dcc0', IRON = '#8a8a9c';

const tall = (paint: Painter): Painter => outlined(16, 22, paint);
const flat = (paint: Painter): Painter => outlined(16, 16, paint);

export const FIT_ART: Record<FitLook, { w: number; h: number; draw: Painter }> = {
  // a length of counter: its top, its panelled front, a cup and a jug on it
  counter: { w: 16, h: 22, draw: tall((c) => { r(c, 0, 8, 16, 3, WOOD_L); r(c, 0, 11, 16, 10, WOOD); r(c, 0, 11, 16, 1, WOOD_D); r(c, 2, 13, 5, 6, WOOD_D); r(c, 9, 13, 5, 6, WOOD_D); r(c, 3, 5, 3, 3, PAPER); r(c, 10, 3, 3, 5, '#b86a4a'); r(c, 11, 2, 1, 1, '#b86a4a'); }) },
  // a round table, a bowl and two cups
  table: { w: 16, h: 22, draw: tall((c) => { r(c, 1, 9, 14, 4, WOOD_L); r(c, 0, 10, 16, 2, WOOD_L); r(c, 1, 13, 14, 1, WOOD_D); r(c, 3, 14, 2, 7, WOOD_D); r(c, 11, 14, 2, 7, WOOD_D); r(c, 6, 7, 4, 2, PAPER); r(c, 3, 8, 2, 1, '#b86a4a'); r(c, 12, 8, 2, 1, '#b86a4a'); }) },
  // a low bench, seen from above
  bench: { w: 16, h: 16, draw: flat((c) => { r(c, 2, 5, 12, 6, WOOD); r(c, 2, 5, 12, 1, WOOD_L); r(c, 2, 10, 12, 1, WOOD_D); r(c, 3, 11, 2, 3, WOOD_D); r(c, 11, 11, 2, 3, WOOD_D); }) },
  // a writing desk: a ledger, an ink stone, a brush stand
  desk: { w: 16, h: 22, draw: tall((c) => { r(c, 0, 9, 16, 3, '#5a2a22'); r(c, 0, 12, 16, 9, '#7a3a2c'); r(c, 0, 12, 16, 1, '#3a1a14'); r(c, 2, 14, 12, 5, '#5a2a22'); r(c, 7, 16, 2, 1, GOLD); r(c, 2, 6, 7, 3, PAPER); r(c, 3, 7, 5, 1, '#8a7a5c'); r(c, 11, 7, 3, 2, '#22222c'); r(c, 13, 3, 1, 5, WOOD_L); r(c, 12, 3, 1, 4, WOOD_D); }) },
  // shelves of jars and scrolls against the wall
  shelf: { w: 16, h: 22, draw: tall((c) => { r(c, 0, 1, 16, 20, WOOD_D); r(c, 1, 2, 14, 5, '#2a1c16'); r(c, 1, 8, 14, 5, '#2a1c16'); r(c, 1, 14, 14, 6, '#2a1c16'); r(c, 2, 3, 3, 4, '#b86a4a'); r(c, 6, 4, 2, 3, PAPER); r(c, 9, 3, 3, 4, '#5a8ab0'); r(c, 2, 10, 5, 2, PAPER); r(c, 9, 9, 4, 4, '#8a6a3c'); r(c, 3, 15, 4, 5, '#6a8a5a'); r(c, 9, 16, 5, 2, PAPER); }) },
  // a kneeling mat of woven straw
  mat: { w: 16, h: 16, draw: flat((c) => { r(c, 2, 3, 12, 10, '#c8b070'); r(c, 2, 3, 12, 1, '#e0cc90'); r(c, 2, 12, 12, 1, '#9a8450'); for (let x = 4; x < 14; x += 3) r(c, x, 4, 1, 8, '#a89458'); r(c, 2, 3, 1, 10, RED); r(c, 13, 3, 1, 10, RED); }) },
  // a rack of practice weapons: two staves and a blade
  rack: { w: 16, h: 22, draw: tall((c) => { r(c, 1, 6, 14, 2, WOOD); r(c, 1, 16, 14, 2, WOOD); r(c, 1, 6, 2, 15, WOOD_D); r(c, 13, 6, 2, 15, WOOD_D); r(c, 5, 1, 1, 19, WOOD_L); r(c, 8, 2, 1, 18, IRON); r(c, 7, 14, 3, 1, GOLD); r(c, 8, 15, 1, 4, WOOD_D); r(c, 11, 1, 1, 19, WOOD_L); }) },
  // a stone hearth with a fire in it
  hearth: { w: 16, h: 22, draw: tall((c) => { r(c, 0, 3, 16, 18, '#6a6a76'); r(c, 0, 3, 16, 2, '#9a9aa8'); r(c, 3, 9, 10, 12, '#1c1418'); r(c, 5, 14, 6, 6, '#ff7a2e'); r(c, 6, 12, 4, 4, '#ffd23e'); r(c, 7, 16, 2, 3, '#fff0b0'); r(c, 4, 20, 8, 1, WOOD_D); }) },
  // a bedroll on the floor
  bedroll: { w: 16, h: 16, draw: flat((c) => { r(c, 1, 4, 14, 9, '#5a6a8a'); r(c, 1, 4, 14, 1, '#7a8aa8'); r(c, 1, 12, 14, 1, '#3a4a6a'); r(c, 1, 4, 4, 9, PAPER); r(c, 2, 6, 2, 5, '#c8bca0'); }) },
  // a crate and a sack
  crate: { w: 16, h: 22, draw: tall((c) => { r(c, 1, 9, 13, 12, WOOD); r(c, 1, 9, 13, 1, WOOD_L); r(c, 1, 14, 13, 1, WOOD_D); r(c, 6, 9, 2, 12, WOOD_D); r(c, 9, 4, 6, 6, '#a88a54'); r(c, 10, 3, 4, 2, '#8a6a3c'); }) },
  // a standing lamp
  lamp: { w: 16, h: 22, draw: tall((c) => { r(c, 7, 8, 2, 12, WOOD_D); r(c, 5, 20, 6, 1, WOOD_D); r(c, 4, 1, 8, 8, RED); r(c, 5, 2, 6, 6, '#ffd23e'); r(c, 6, 3, 4, 4, '#fff0b0'); r(c, 4, 1, 8, 1, GOLD); r(c, 4, 8, 8, 1, GOLD); }) },
  // a board of pinned notices
  noticeboard: { w: 16, h: 22, draw: tall((c) => { r(c, 1, 4, 2, 17, WOOD_D); r(c, 13, 4, 2, 17, WOOD_D); r(c, 0, 2, 16, 12, WOOD); r(c, 0, 2, 16, 1, WOOD_L); r(c, 2, 4, 5, 4, PAPER); r(c, 9, 4, 5, 6, PAPER); r(c, 3, 9, 4, 3, '#e8c8a0'); r(c, 4, 4, 1, 1, RED); r(c, 11, 4, 1, 1, RED); r(c, 10, 6, 3, 1, '#8a7a5c'); r(c, 10, 8, 3, 1, '#8a7a5c'); }) },
};

/** The door of a building the party can walk into (20 x 30): open a hand's width, a lit lantern over it. */
export const entry: Painter = outlined(20, 30, (c) => {
  r(c, 1, 7, 18, 22, '#3a2412'); r(c, 3, 9, 14, 20, '#1c1014'); r(c, 3, 9, 9, 20, '#8a5a2c'); r(c, 4, 11, 7, 7, '#7a4a22'); r(c, 4, 20, 7, 7, '#7a4a22'); r(c, 10, 19, 1, 2, '#ffd23e');
  r(c, 12, 9, 5, 20, '#ffe8a0'); r(c, 12, 9, 5, 3, '#fff4c8'); r(c, 1, 7, 18, 1, GOLD);
  r(c, 9, 0, 2, 2, WOOD_D); r(c, 7, 2, 6, 5, RED); r(c, 8, 3, 4, 3, '#ffd23e'); r(c, 7, 2, 6, 1, GOLD);
});
