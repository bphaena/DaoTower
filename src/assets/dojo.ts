// THE RUNE DOJO'S PICTURES (Shot 1 of the `rune-tower` branch; the owner, archive N156): the four things that stand in
// the hall, the wooden dummy, and a closed fist that reads the same whichever way it is thrown.

import { outlined, r, type Ctx } from './draw';

type Painter = (c: Ctx) => void;
const WOOD = '#9a6a34', WOOD_L = '#d09a52', WOOD_D = '#5a3a18', GILT = '#ffd23e', GILT_D = '#c9a23a', LAC = '#7a1c1c', LAC_L = '#b8302a', STEEL = '#e8e8f0', STEEL_D = '#9a9aa8';

/** The Technique Workbench (36 x 30): a lacquered table, an open scroll, three rune tiles. */
export const dojoBench: Painter = outlined(36, 30, (c) => {
  r(c, 1, 14, 34, 5, LAC); r(c, 1, 14, 34, 1, LAC_L); r(c, 1, 18, 34, 1, '#4a0e0e'); r(c, 2, 13, 32, 1, GILT_D);
  r(c, 3, 19, 4, 10, WOOD_D); r(c, 29, 19, 4, 10, WOOD_D); r(c, 4, 19, 1, 10, WOOD); r(c, 30, 19, 1, 10, WOOD); r(c, 7, 22, 22, 2, WOOD_D);
  // the scroll, standing open against its rest
  r(c, 4, 3, 14, 10, '#f4e8c8'); r(c, 4, 3, 14, 1, '#fff8e0'); r(c, 3, 2, 1, 12, WOOD); r(c, 18, 2, 1, 12, WOOD);
  r(c, 7, 5, 5, 1, GILT_D); r(c, 9, 5, 1, 6, GILT_D); r(c, 7, 8, 7, 1, GILT_D); r(c, 13, 6, 1, 5, GILT_D); r(c, 6, 11, 9, 1, GILT_D);
  // three tiles of the runes
  r(c, 21, 9, 4, 5, '#ff7a2e'); r(c, 22, 10, 2, 1, '#fff0c0'); r(c, 26, 9, 4, 5, '#5ac8ff'); r(c, 27, 11, 2, 1, '#ffffff'); r(c, 31, 9, 3, 5, '#8ae86a'); r(c, 32, 12, 1, 1, '#ffffff');
  r(c, 22, 4, 9, 4, GILT); r(c, 23, 5, 7, 2, '#fff4c2');
});

/** The Weapon Rack (34 x 36): two posts, two bars, and what leans in it. */
export const dojoRack: Painter = outlined(34, 36, (c) => {
  r(c, 2, 6, 3, 29, WOOD_D); r(c, 29, 6, 3, 29, WOOD_D); r(c, 3, 6, 1, 29, WOOD); r(c, 30, 6, 1, 29, WOOD);
  r(c, 1, 12, 32, 2, WOOD); r(c, 1, 12, 32, 1, WOOD_L); r(c, 1, 27, 32, 2, WOOD); r(c, 1, 27, 32, 1, WOOD_L); r(c, 0, 33, 8, 2, WOOD_D); r(c, 26, 33, 8, 2, WOOD_D);
  // a sword
  r(c, 8, 3, 2, 20, STEEL); r(c, 8, 3, 1, 20, '#ffffff'); r(c, 6, 23, 6, 1, GILT); r(c, 8, 24, 2, 6, LAC_L); r(c, 8, 30, 2, 1, GILT);
  // a spear, with its tassel
  r(c, 14, 6, 1, 27, WOOD_L); r(c, 13, 1, 3, 5, STEEL); r(c, 14, 0, 1, 1, STEEL); r(c, 13, 6, 3, 2, LAC_L);
  // a heavy saber
  r(c, 19, 4, 3, 18, STEEL); r(c, 21, 2, 2, 8, STEEL); r(c, 19, 4, 1, 18, '#ffffff'); r(c, 21, 10, 1, 12, STEEL_D); r(c, 18, 22, 5, 1, GILT); r(c, 20, 23, 2, 7, '#2a1a3a');
  // a staff
  r(c, 26, 1, 2, 32, WOOD_L); r(c, 26, 1, 1, 32, '#f0c880'); r(c, 26, 5, 2, 1, GILT); r(c, 26, 28, 2, 1, GILT);
});

/** The Sparring Gong (28 x 36). */
export const dojoGong: Painter = outlined(28, 36, (c) => {
  r(c, 2, 2, 3, 33, LAC); r(c, 23, 2, 3, 33, LAC); r(c, 3, 2, 1, 33, LAC_L); r(c, 24, 2, 1, 33, LAC_L); r(c, 0, 2, 28, 3, LAC); r(c, 0, 2, 28, 1, LAC_L); r(c, 0, 33, 8, 2, WOOD_D); r(c, 20, 33, 8, 2, WOOD_D);
  r(c, 9, 5, 1, 4, '#3a2a1a'); r(c, 18, 5, 1, 4, '#3a2a1a');
  r(c, 9, 9, 10, 1, GILT_D); r(c, 7, 10, 14, 2, GILT_D); r(c, 6, 12, 16, 10, GILT_D); r(c, 7, 22, 14, 2, GILT_D); r(c, 9, 24, 10, 1, GILT_D);
  r(c, 8, 11, 12, 12, GILT); r(c, 9, 12, 6, 3, '#fff4c2'); r(c, 12, 15, 4, 4, '#fff4c2'); r(c, 13, 16, 2, 2, '#ffffff'); r(c, 9, 20, 10, 1, '#a87a1e');
});

/** The Tower Portal (44 x 48): a stone arch in the north wall, and the Tower's light in it. */
export const dojoDoor: Painter = outlined(44, 48, (c) => {
  r(c, 1, 6, 42, 41, '#6a6478'); r(c, 1, 6, 42, 2, '#9a94a8'); r(c, 4, 2, 36, 5, '#7a7488'); r(c, 4, 2, 36, 1, '#aaa4b8'); r(c, 1, 45, 42, 2, '#4a4458');
  r(c, 7, 11, 30, 36, '#160a2e'); r(c, 9, 9, 26, 2, '#160a2e');
  r(c, 10, 14, 24, 33, '#3a1c7a'); r(c, 13, 18, 18, 29, '#5a34c0'); r(c, 16, 22, 12, 25, '#7d6cff'); r(c, 19, 26, 6, 21, '#c8c0ff'); r(c, 21, 30, 2, 17, '#ffffff');
  r(c, 12, 16, 2, 2, '#c8c0ff'); r(c, 30, 20, 2, 2, '#c8c0ff'); r(c, 14, 34, 1, 2, '#ffffff'); r(c, 29, 38, 1, 2, '#ffffff');
  r(c, 15, 3, 14, 3, GILT); r(c, 16, 4, 12, 1, '#fff4c2'); r(c, 3, 12, 2, 2, GILT_D); r(c, 39, 12, 2, 2, GILT_D); r(c, 3, 30, 2, 2, GILT_D); r(c, 39, 30, 2, 2, GILT_D);
});

/** The Training Dummy (24 x 30, a body's size): a post with three arms and a leg, bound in red. */
export const dojoDummy: Painter = outlined(24, 30, (c) => {
  r(c, 9, 3, 6, 23, WOOD); r(c, 9, 3, 2, 23, WOOD_L); r(c, 14, 3, 1, 23, WOOD_D); r(c, 10, 2, 4, 1, WOOD_L);
  r(c, 9, 8, 6, 2, LAC_L); r(c, 9, 17, 6, 2, LAC_L);
  r(c, 3, 10, 6, 2, WOOD_L); r(c, 15, 10, 6, 2, WOOD_L); r(c, 3, 10, 1, 2, WOOD_D); r(c, 20, 10, 1, 2, WOOD_D);
  r(c, 15, 14, 7, 2, WOOD_L); r(c, 21, 14, 1, 2, WOOD_D);
  r(c, 4, 21, 5, 2, WOOD_L); r(c, 3, 23, 2, 3, WOOD);
  r(c, 5, 26, 14, 3, WOOD_D); r(c, 5, 26, 14, 1, WOOD); r(c, 11, 5, 2, 1, '#2a1a0a'); r(c, 11, 12, 2, 2, '#2a1a0a');
});

/** A closed fist (10 x 10), drawn pale so it takes a skin's colour. */
export const fist: Painter = outlined(10, 10, (c) => {
  r(c, 2, 1, 6, 8, '#ffffff'); r(c, 1, 2, 8, 6, '#ffffff'); r(c, 3, 2, 1, 2, '#c8c8c8'); r(c, 5, 2, 1, 2, '#c8c8c8'); r(c, 7, 2, 1, 2, '#c8c8c8'); r(c, 2, 7, 6, 1, '#b8b8b8');
}, '#0c0810', true);

/** An arm (8 x 10), pale for a sleeve's colour: stretched from the shoulder to the fist. Its ends are open, so it joins both. */
export const arm: Painter = outlined(8, 10, (c) => {
  // (a dark edge two deep along both sides: stretched over a robe of its own colour, the edge is what is seen)
  r(c, 0, 1, 8, 8, '#0c0810'); r(c, 0, 2, 8, 6, '#ffffff'); r(c, 0, 7, 8, 1, '#dcdcdc');
}, '#0c0810', true);

/** A staff in the hand (20 x 11, a weapon's size). */
export const staffInHand: Painter = outlined(20, 11, (c) => {
  r(c, 0, 5, 20, 1, '#e8e8e8'); r(c, 0, 4, 20, 1, '#ffffff'); r(c, 3, 4, 1, 2, '#a8a8a8'); r(c, 16, 4, 1, 2, '#a8a8a8');
});
