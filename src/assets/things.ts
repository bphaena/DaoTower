// More pictures drawn in code: treasure chests, your house and its furniture, the heavenly altar,
// and the robes and boots you can find.

import { lit, outlined, r, shade, type Ctx } from './draw';

type Painter = (c: Ctx) => void;

/** A treasure chest (22 x 20). Open = lid up, gold glinting inside. */
export const chest = (open: boolean): Painter => outlined(22, 20, (c) => {
  const wood = '#8a5a24', dark = '#5a3a14', gold = '#ffd23e', band = '#c9a23a';
  if (open) {
    r(c, 2, 1, 18, 6, dark); r(c, 3, 2, 16, 4, '#3a2410'); r(c, 2, 1, 18, 1, band);
    r(c, 2, 8, 18, 3, '#1c1008'); r(c, 4, 7, 14, 3, gold); r(c, 6, 6, 4, 2, gold); r(c, 12, 6, 3, 2, '#fff4a0'); r(c, 8, 8, 2, 1, '#ffffff'); r(c, 15, 7, 2, 2, '#4ad8ff');
  } else {
    r(c, 2, 3, 18, 7, wood); r(c, 3, 2, 16, 2, wood); r(c, 2, 3, 18, 1, '#a87234'); r(c, 2, 9, 18, 1, band);
  }
  r(c, 2, 10, 18, 9, wood); r(c, 2, 18, 18, 1, dark); r(c, 2, 10, 1, 9, '#a87234'); r(c, 19, 10, 1, 9, dark);
  r(c, 5, open ? 10 : 3, 2, open ? 9 : 16, band); r(c, 15, open ? 10 : 3, 2, open ? 9 : 16, band);
  r(c, 9, 10, 4, 4, gold); r(c, 10, 11, 2, 2, '#1c1008');
});

/** A chest that will not open yet: the same chest, bound in dark iron with a glowing seal (22 x 20). */
export const chestSealed: Painter = outlined(22, 20, (c) => {
  const wood = '#5a4a3a', dark = '#2a2018', iron = '#3a3440', seal = '#ff5a5a';
  r(c, 2, 3, 18, 7, wood); r(c, 3, 2, 16, 2, wood); r(c, 2, 10, 18, 9, wood); r(c, 2, 18, 18, 1, dark);
  r(c, 2, 6, 18, 2, iron); r(c, 2, 13, 18, 2, iron); r(c, 5, 2, 2, 17, iron); r(c, 15, 2, 2, 17, iron);
  r(c, 8, 8, 6, 6, iron); r(c, 9, 9, 4, 4, seal); r(c, 10, 10, 2, 2, '#ffd0d0');
});

/** A shrine in the tower (22 x 32): a stone lantern. Dark and red while its keepers live, bright once the seal is broken. */
export const shrine = (free: boolean): Painter => outlined(22, 32, (c) => {
  const stone = '#8a8a9a', light = '#b8b8c8', dark = '#4a4a5a', glow = free ? '#7affc8' : '#ff3b3b', core = free ? '#ffffff' : '#ffb0a0';
  r(c, 2, 27, 18, 4, dark); r(c, 4, 24, 14, 3, stone); r(c, 4, 24, 14, 1, light);
  r(c, 8, 16, 6, 8, stone); r(c, 8, 16, 1, 8, light);
  r(c, 5, 8, 12, 8, dark); r(c, 6, 9, 10, 6, glow); r(c, 9, 10, 4, 4, core); r(c, 10, 9, 2, 6, core);
  r(c, 2, 5, 18, 3, stone); r(c, 2, 5, 18, 1, light); r(c, 5, 3, 12, 2, stone); r(c, 9, 1, 4, 2, light);
  r(c, 1, 6, 2, 3, stone); r(c, 19, 6, 2, 3, stone);
});

/** Someone hiding in the tower (30 x 34): a hooded figure in the land's colour, at an anvil (the smith) or beside a pack and a cloth of wares (the merchant). */
export const keeper = (who: 'smith' | 'merchant', color: number): Painter => outlined(30, 34, (c) => {
  const cloak = shade(color, 0.42), fold = shade(color, 0.28), dark = '#120c18';
  // hood, and two eyes in its shadow
  r(c, 10, 3, 10, 9, cloak); r(c, 11, 2, 8, 1, cloak); r(c, 12, 6, 6, 5, dark); r(c, 13, 8, 1, 1, color); r(c, 16, 8, 1, 1, color);
  // the cloak
  r(c, 8, 12, 14, 17, cloak); r(c, 7, 26, 16, 4, cloak); r(c, 14, 12, 2, 18, color); r(c, 8, 12, 2, 17, fold); r(c, 20, 12, 2, 17, fold);
  if (who === 'smith') {
    // a hammer held up, an anvil in front, a spark on it
    r(c, 23, 9, 2, 11, '#6a4a2a'); r(c, 21, 6, 6, 4, '#8a8a9c'); r(c, 21, 6, 6, 1, '#c8c8d8'); r(c, 21, 16, 3, 3, cloak);
    r(c, 1, 24, 13, 3, '#8a8a9c'); r(c, 1, 24, 13, 1, '#c8c8d8'); r(c, 4, 27, 8, 2, '#55555f'); r(c, 5, 29, 6, 4, '#3a3a44');
    r(c, 6, 22, 3, 2, '#ff5a1e'); r(c, 7, 21, 1, 1, '#ffd23e');
  } else {
    // a pack as tall as the merchant, a lantern, and wares laid out on a cloth
    r(c, 21, 7, 8, 14, '#7a5230'); r(c, 21, 7, 8, 2, '#b8905a'); r(c, 21, 13, 8, 1, '#c9a23a'); r(c, 24, 5, 2, 2, '#b8905a');
    r(c, 26, 22, 3, 4, '#3a3440'); r(c, 27, 23, 1, 2, '#ffd23e');
    r(c, 0, 29, 15, 4, '#3a2a5c'); r(c, 0, 29, 15, 1, '#5a4a8c'); r(c, 2, 26, 3, 3, '#ffd23e'); r(c, 7, 27, 2, 2, '#4ad8ff'); r(c, 11, 25, 2, 4, '#e0453a'); r(c, 11, 25, 2, 1, '#c8c8d8');
  }
});

/** A gathered thing, small (12 x 12): a leaf, a stone, a bundle or a fruit, in its own colour. */
export const resIcon = (kind: string, color: number): Painter => outlined(12, 12, (c) => {
  const lite = shade(color, 1.35), dark = shade(color, 0.6);
  if (kind === 'plant') { r(c, 5, 6, 2, 5, '#4a6a2a'); r(c, 2, 2, 4, 5, color); r(c, 6, 1, 4, 5, color); r(c, 3, 3, 2, 2, lite); r(c, 7, 2, 2, 2, lite); r(c, 4, 6, 4, 1, dark); }
  else if (kind === 'ore') { r(c, 2, 5, 8, 6, '#5a5a6a'); r(c, 3, 4, 5, 2, '#6a6a7a'); r(c, 3, 2, 3, 5, color); r(c, 7, 4, 2, 4, color); r(c, 4, 3, 1, 2, lite); r(c, 2, 10, 8, 1, '#3a3a44'); }
  else if (kind === 'blood') { r(c, 5, 0, 2, 2, '#8a5a24'); r(c, 4, 2, 4, 2, '#dfe8f0'); r(c, 3, 4, 6, 7, '#dfe8f0'); r(c, 4, 5, 4, 5, color); r(c, 4, 5, 1, 2, lite); r(c, 3, 10, 6, 1, dark); r(c, 0, 3, 1, 1, lite); r(c, 10, 7, 1, 1, lite); }
  else if (kind === 'food') { r(c, 1, 6, 10, 2, '#e8dcc0'); r(c, 2, 8, 8, 2, '#c8b890'); r(c, 3, 10, 6, 1, '#8a7a5c'); r(c, 2, 5, 8, 2, color); r(c, 3, 4, 3, 1, lite); r(c, 4, 1, 1, 2, '#ffffff'); r(c, 7, 2, 1, 2, '#ffffff'); }
  else if (kind === 'qifruit') { r(c, 3, 3, 6, 7, color); r(c, 2, 4, 8, 5, color); r(c, 4, 4, 2, 2, '#ffffff'); r(c, 5, 6, 2, 2, lite); r(c, 5, 1, 2, 2, '#ffd23e'); r(c, 3, 10, 6, 1, dark); r(c, 0, 6, 1, 1, '#ffe89a'); r(c, 11, 3, 1, 1, '#ffe89a'); r(c, 10, 10, 1, 1, '#ffe89a'); }
  else if (kind === 'fruit') { r(c, 3, 4, 6, 6, color); r(c, 2, 5, 8, 4, color); r(c, 4, 5, 2, 2, lite); r(c, 5, 2, 1, 2, '#5a3a20'); r(c, 6, 2, 3, 1, '#4a8a3a'); r(c, 3, 9, 6, 1, dark); }
  else { r(c, 2, 3, 8, 8, color); r(c, 2, 3, 8, 2, lite); r(c, 2, 9, 8, 2, dark); r(c, 5, 2, 2, 10, '#c9a23a'); r(c, 1, 6, 10, 1, '#c9a23a'); }
});

/**
 * A plot of tilled earth (16 x 16, flat on the ground), by how it stands: 'empty' furrows, 'sown' with the first
 * shoots, 'grow' half grown, 'ripe' in the colour of its crop, 'lost' to winter.
 */
export const plotArt = (stage: 'empty' | 'sown' | 'grow' | 'ripe' | 'lost', color = 0xf0c850): Painter => (c) => {
  r(c, 0, 0, 16, 16, '#3a2a1c'); r(c, 1, 1, 14, 14, '#5a4028');
  for (let y = 2; y < 15; y += 4) { r(c, 1, y, 14, 1, '#6e5034'); r(c, 1, y + 1, 14, 1, '#463020'); } // furrows
  if (stage === 'empty') return;
  const lite = shade(color, 1.3), dark = shade(color, 0.65);
  for (let row = 0; row < 4; row++) for (let col = 0; col < 4; col++) {
    const x = 2 + col * 4 - (row % 2), y = 1 + row * 4;
    if (stage === 'sown') r(c, x + 1, y + 1, 1, 2, '#7ad85a');
    else if (stage === 'grow') { r(c, x + 1, y, 1, 3, '#4a9a3a'); r(c, x, y + 1, 3, 1, '#6ac84a'); }
    else if (stage === 'lost') { r(c, x + 1, y + 1, 1, 2, '#6a5a4a'); r(c, x, y + 2, 3, 1, '#4a3e34'); }
    else { r(c, x + 1, y + 1, 1, 2, '#4a8a3a'); r(c, x, y, 3, 2, color); r(c, x + 1, y, 1, 1, lite); r(c, x, y + 1, 1, 1, dark); }
  }
};

/** Somewhere to gather it (18 x 18): a bush, a seam of stone or a heap, showing the colour of what it gives. */
export const nodeProp = (kind: string, color: number): Painter => outlined(18, 18, (c) => {
  const lite = shade(color, 1.35);
  if (kind === 'plant') {
    r(c, 2, 8, 14, 8, '#2f5a2a'); r(c, 4, 5, 10, 4, '#3a6a30'); r(c, 1, 11, 16, 4, '#2f5a2a'); r(c, 3, 15, 12, 2, '#1e3a1c');
    for (const [x, y] of [[4, 7], [9, 5], [13, 9], [6, 11], [11, 12]]) { r(c, x, y, 3, 3, color); r(c, x, y, 1, 1, lite); }
  } else if (kind === 'ore') {
    r(c, 2, 9, 14, 8, '#5a5a6a'); r(c, 4, 6, 9, 4, '#6a6a7a'); r(c, 2, 16, 14, 1, '#3a3a44');
    r(c, 4, 3, 3, 8, color); r(c, 9, 5, 3, 7, color); r(c, 13, 9, 2, 5, color); r(c, 5, 4, 1, 4, lite); r(c, 10, 6, 1, 3, lite);
  } else {
    r(c, 2, 8, 14, 9, '#6a4a2a'); r(c, 2, 8, 14, 2, '#8a6a3c'); r(c, 2, 16, 14, 1, '#3a2410'); r(c, 8, 8, 2, 9, '#4a3018');
    r(c, 4, 4, 5, 5, color); r(c, 10, 5, 4, 4, color); r(c, 5, 5, 2, 1, lite); r(c, 11, 6, 1, 1, lite);
  }
});

/** A brazier of a puzzle room's puzzle (16 x 24): a bronze bowl on a stand, cold or burning. */
export const brazier = (lit: boolean): Painter => outlined(16, 24, (c) => {
  r(c, 6, 14, 4, 7, '#5a4a3a'); r(c, 3, 21, 10, 2, '#3a2e24'); r(c, 4, 20, 8, 1, '#6a5a48');
  r(c, 1, 10, 14, 4, '#8a6a2c'); r(c, 1, 10, 14, 1, '#c9a23a'); r(c, 3, 14, 10, 1, '#5a4218');
  if (lit) { r(c, 3, 5, 10, 5, '#ff7a2e'); r(c, 5, 2, 6, 4, '#ffb42e'); r(c, 7, 0, 2, 3, '#ffe89a'); r(c, 6, 6, 4, 3, '#ffe89a'); r(c, 2, 7, 1, 2, '#ff5a1e'); r(c, 13, 6, 1, 2, '#ff5a1e'); }
  else { r(c, 3, 8, 10, 2, '#2a2430'); r(c, 5, 7, 3, 1, '#3a3444'); r(c, 9, 7, 2, 1, '#3a3444'); }
});

/** A chime of a puzzle room's puzzle (14 x 28): a bell hung in a wooden frame, in its own colour. */
export const chime = (color: number): Painter => outlined(14, 28, (c) => {
  const lite = shade(color, 1.35), dark = shade(color, 0.6);
  r(c, 1, 2, 2, 25, '#6a4218'); r(c, 11, 2, 2, 25, '#6a4218'); r(c, 0, 1, 14, 2, '#8a5a24'); r(c, 0, 26, 4, 2, '#4a2e10'); r(c, 10, 26, 4, 2, '#4a2e10');
  r(c, 6, 3, 2, 3, '#c8c8d8');
  r(c, 4, 6, 6, 3, color); r(c, 3, 9, 8, 8, color); r(c, 4, 7, 2, 8, lite); r(c, 3, 16, 8, 1, dark); r(c, 6, 17, 2, 3, '#c9a23a');
});

/** A rune tile of a puzzle room's puzzle (16 x 16, lies flat): dark, or lit. */
export const rune = (lit: boolean): Painter => (c) => {
  r(c, 0, 0, 16, 16, lit ? '#2a3a5c' : '#1a1622'); r(c, 1, 1, 14, 14, lit ? '#3a5a8c' : '#241e30');
  const k = lit ? '#bfe8ff' : '#4a4260';
  r(c, 7, 3, 2, 10, k); r(c, 4, 5, 8, 2, k); r(c, 4, 10, 3, 2, k); r(c, 10, 9, 2, 3, k);
  if (lit) { r(c, 7, 5, 2, 2, '#ffffff'); r(c, 1, 1, 14, 1, '#5a8acc'); }
};

/** The mark a puzzle's stone must rest on (16 x 16, lies flat). */
export const plate: Painter = (c) => {
  r(c, 1, 1, 14, 14, '#3a2e10'); r(c, 2, 2, 12, 12, '#c9a23a'); r(c, 4, 4, 8, 8, '#3a2e10'); r(c, 6, 6, 4, 4, '#ffe89a');
};

/** The stone of a sliding puzzle (18 x 20): a squared block, carved. */
export const stone: Painter = outlined(18, 20, (c) => {
  r(c, 1, 3, 16, 16, '#6a6a7a'); r(c, 1, 3, 16, 3, '#9a9aac'); r(c, 1, 16, 16, 3, '#44444f'); r(c, 1, 3, 2, 16, '#82828f');
  r(c, 6, 8, 6, 1, '#c9a23a'); r(c, 6, 13, 6, 1, '#c9a23a'); r(c, 6, 8, 1, 6, '#c9a23a'); r(c, 11, 8, 1, 6, '#c9a23a'); r(c, 8, 10, 2, 2, '#ffe89a');
});

/** The workbench in town (26 x 22): a table with a pot, a board and a knife. */
export const workbench: Painter = outlined(26, 22, (c) => {
  r(c, 1, 9, 24, 4, '#a87234'); r(c, 1, 9, 24, 1, '#c89a54'); r(c, 2, 13, 3, 8, '#6a4218'); r(c, 21, 13, 3, 8, '#6a4218'); r(c, 5, 15, 16, 2, '#6a4218');
  r(c, 4, 3, 8, 6, '#5a5a6a'); r(c, 3, 3, 10, 1, '#b0b0c4'); r(c, 4, 4, 2, 5, '#7a7a8c'); r(c, 10, 4, 2, 5, '#3a3a48'); r(c, 5, 1, 2, 1, '#f4f4fa'); r(c, 8, 0, 2, 2, '#f4f4fa'); r(c, 1, 10, 24, 1, '#e0b068');
  r(c, 15, 7, 8, 2, '#e8dcc0'); r(c, 16, 5, 3, 2, '#ff5a3a'); r(c, 20, 6, 2, 1, '#5ac84a'); r(c, 14, 4, 1, 4, '#c8c8d8');
});

/** A whole pack left on the ground (14 x 14): a tied sack. */
export const bundle: Painter = outlined(14, 14, (c) => {
  r(c, 2, 5, 10, 8, '#8a6a3c'); r(c, 3, 4, 8, 2, '#8a6a3c'); r(c, 2, 5, 2, 8, '#a88a54'); r(c, 2, 12, 10, 1, '#5a3a20');
  r(c, 5, 2, 4, 3, '#a88a54'); r(c, 4, 4, 6, 1, '#c9a23a'); r(c, 7, 7, 3, 3, '#ffd23e');
});

// A PIECE OF A CART'S LOAD, fallen on the road (14 x 14 each; src/sim/carts.ts): a sack of food, a crate of ore, a
// bundle of wood, a casket of luxuries.
export const loadSack: Painter = outlined(14, 14, (c) => {
  r(c, 2, 6, 10, 7, '#c8b078'); r(c, 3, 4, 8, 3, '#c8b078'); r(c, 3, 4, 8, 1, '#d8c490'); r(c, 5, 2, 4, 2, '#a88a54'); r(c, 4, 4, 6, 1, '#8a7448'); r(c, 6, 8, 3, 1, '#8a7448'); r(c, 2, 12, 10, 1, '#8a7448');
});
export const loadCrate: Painter = outlined(14, 14, (c) => {
  r(c, 1, 5, 12, 8, '#8a6238'); r(c, 1, 5, 12, 2, '#a87a48'); r(c, 6, 7, 2, 6, '#5a3a20'); r(c, 1, 9, 12, 1, '#5a3a20'); r(c, 1, 12, 12, 1, '#5a3a20');
  r(c, 2, 3, 4, 2, '#6a6a78'); r(c, 7, 2, 4, 3, '#8a8a9a'); r(c, 8, 2, 1, 1, '#d8d8e8'); r(c, 3, 3, 1, 1, '#a8a8b8');
});
export const loadBundle: Painter = outlined(14, 14, (c) => {
  r(c, 1, 5, 12, 3, '#8a5a2c'); r(c, 1, 8, 12, 3, '#7a4a22'); r(c, 2, 3, 10, 2, '#9a6a3c'); r(c, 1, 5, 2, 3, '#d8b888'); r(c, 1, 8, 2, 3, '#c8a070'); r(c, 2, 3, 2, 2, '#d8b888');
  r(c, 6, 2, 2, 10, '#3a2412'); r(c, 6, 2, 2, 1, '#c9a23a');
});
export const loadCasket: Painter = outlined(14, 14, (c) => {
  r(c, 2, 6, 10, 7, '#2f8a68'); r(c, 2, 4, 10, 3, '#48b088'); r(c, 2, 4, 10, 1, '#7ad8b0'); r(c, 2, 7, 10, 1, '#c9a23a'); r(c, 6, 6, 2, 3, '#ffd23e'); r(c, 2, 12, 10, 1, '#1c5a44');
});

/** The way out of your house: a wooden door set in the wall (20 x 24). */
export const door: Painter = outlined(20, 24, (c) => {
  r(c, 1, 1, 18, 22, '#6a3c1a'); r(c, 1, 1, 1, 22, '#a8703a'); r(c, 18, 2, 1, 21, '#3a2010'); r(c, 3, 3, 14, 20, '#a8642c'); r(c, 9, 3, 2, 20, '#4a2a12');
  for (const [x, y] of [[4, 5], [12, 5], [4, 14], [12, 14]] as [number, number][]) { r(c, x, y, 4, 7, '#c88440'); r(c, x, y, 4, 1, '#f0b468'); r(c, x, y + 1, 1, 6, '#e09c54'); r(c, x + 3, y + 1, 1, 6, '#9a5c26'); r(c, x, y + 6, 4, 1, '#8a4e20'); }
  r(c, 7, 12, 1, 2, '#ffd23e'); r(c, 12, 12, 1, 2, '#ffd23e'); r(c, 1, 1, 18, 1, '#f0c040'); r(c, 1, 2, 18, 1, '#b8842a');
});

/** A standing bronze mirror (16 x 30). */
export const mirror: Painter = outlined(16, 30, (c) => {
  r(c, 2, 1, 12, 22, '#8a5a24'); r(c, 4, 0, 8, 1, '#c9a23a'); r(c, 2, 1, 12, 1, '#c9a23a');
  r(c, 4, 3, 8, 18, '#a8d8f0'); r(c, 4, 3, 8, 6, '#d8f0ff'); r(c, 5, 5, 2, 8, '#ffffff'); r(c, 9, 12, 2, 6, '#7ab8e0');
  r(c, 3, 23, 10, 2, '#6a4218'); r(c, 1, 25, 3, 4, '#5a3a14'); r(c, 12, 25, 3, 4, '#5a3a14'); r(c, 4, 25, 8, 1, '#5a3a14');
});

/** The Altar of the True Form (34 x 34): a jade slab with a still flame of light. */
export const altar: Painter = outlined(34, 34, (c) => {
  r(c, 1, 26, 32, 7, '#b8c8e0'); r(c, 1, 26, 32, 1, '#e8f0fa'); r(c, 4, 20, 26, 6, '#dfeaf6'); r(c, 4, 20, 26, 1, '#ffffff');
  r(c, 7, 14, 20, 6, '#f0e2b0'); r(c, 7, 14, 20, 1, '#fff4c2'); r(c, 9, 16, 16, 1, '#ffd23e'); r(c, 9, 18, 16, 1, '#c9a23a');
  r(c, 15, 4, 4, 10, '#fff4c2'); r(c, 14, 6, 6, 7, '#ffd23e'); r(c, 16, 1, 2, 4, '#ffffff'); r(c, 16, 7, 2, 5, '#ffffff'); r(c, 13, 9, 1, 3, '#ffd23e'); r(c, 20, 9, 1, 3, '#ffd23e');
  r(c, 4, 22, 3, 3, '#35d48a'); r(c, 27, 22, 3, 3, '#35d48a');
});

/**
 * Furniture for your house. Flat pieces are 16 x 16, tall ones 16 x 28 (standing on the bottom edge).
 * Each is also its own picture in the Furnish menu, small, on a dark row: so every piece is painted light and
 * clean (lacquered wood with a bright lip, silk, jade, porcelain, gold), with one thing on it that names it.
 */
const LAC = '#b8642a', LAC_L = '#f0b060', LAC_M = '#d88a3e', LAC_D = '#7a3c16', GILT = '#ffd23e', JADE = '#35d48a', JADE_L = '#b8ffd8', SILK = '#e0483a', SILK_L = '#ff8a6e', CREAM = '#f8f0dc', STEEL = '#e4ecf6';
export const FURNITURE_ART: Record<string, { w: number; h: number; draw: Painter }> = {
  // a bed: a lacquered frame with a gilded head, a white pillow, a crimson quilt sewn with gold, a jade hem
  bed: { w: 18, h: 26, draw: outlined(18, 26, (c) => {
    r(c, 1, 1, 16, 24, LAC_M); r(c, 1, 1, 16, 3, LAC_L); r(c, 1, 1, 16, 1, '#ffd898'); r(c, 6, 2, 6, 1, GILT); r(c, 2, 4, 14, 20, CREAM);
    r(c, 3, 5, 12, 5, '#ffffff'); r(c, 3, 9, 12, 1, '#c8c0d4');
    r(c, 2, 11, 14, 13, '#f0503e'); r(c, 2, 11, 14, 2, '#ffa088'); r(c, 2, 13, 14, 1, GILT);
    for (const [x, y] of [[4, 15], [11, 15], [7, 18], [4, 21], [11, 21]] as [number, number][]) { r(c, x, y, 2, 2, GILT); r(c, x, y, 1, 1, '#fff4c2'); }
    r(c, 2, 23, 14, 1, JADE); r(c, 1, 24, 16, 1, LAC);
  }) },
  // a tea table: lacquer with a bright lip, a white pot banded in blue, a jade cup
  table: { w: 16, h: 16, draw: outlined(16, 16, (c) => {
    r(c, 0, 6, 16, 5, LAC_L); r(c, 0, 6, 16, 1, '#ffd898'); r(c, 0, 10, 16, 1, LAC); r(c, 1, 11, 3, 5, LAC_M); r(c, 12, 11, 3, 5, LAC_M); r(c, 1, 11, 1, 5, LAC_L); r(c, 12, 11, 1, 5, LAC_L); r(c, 4, 12, 8, 1, LAC);
    r(c, 3, 2, 6, 4, '#ffffff'); r(c, 9, 3, 2, 1, '#ffffff'); r(c, 2, 3, 1, 2, '#ffffff'); r(c, 5, 1, 2, 1, '#4a8cff'); r(c, 3, 4, 6, 1, '#4a8cff'); r(c, 12, 3, 3, 3, JADE); r(c, 12, 3, 3, 1, JADE_L);
  }) },
  // a silk cushion: bright violet, a sheen across it, a gold knot, a tassel at each corner
  cushion: { w: 14, h: 12, draw: outlined(14, 12, (c) => {
    r(c, 2, 2, 10, 8, '#b85aff'); r(c, 1, 3, 12, 6, '#b85aff'); r(c, 3, 2, 8, 2, '#e4b0ff'); r(c, 2, 3, 3, 1, '#f6e4ff'); r(c, 10, 6, 3, 3, '#8a3ad0'); r(c, 2, 9, 10, 1, '#7a2ab8');
    r(c, 5, 4, 4, 4, '#8a3ad0'); r(c, 4, 5, 6, 2, '#8a3ad0'); r(c, 3, 4, 1, 1, '#8a3ad0'); r(c, 10, 4, 1, 1, '#8a3ad0'); r(c, 3, 8, 1, 1, '#7a2ab8'); r(c, 10, 8, 1, 1, '#7a2ab8'); // (the dimple, its creases)
    r(c, 6, 5, 2, 2, GILT); r(c, 6, 5, 1, 1, '#fff4c2'); r(c, 0, 1, 2, 2, GILT); r(c, 12, 1, 2, 2, GILT); r(c, 0, 9, 2, 2, GILT); r(c, 12, 9, 2, 2, GILT);
  }) },
  // a rug: crimson in a gold border, a jade medallion, a pale fringe at both ends
  rug: { w: 16, h: 16, draw: (c) => {
    r(c, 1, 2, 14, 12, '#8a1c18'); r(c, 2, 3, 12, 10, '#f0b83a'); r(c, 3, 4, 10, 8, SILK); r(c, 4, 5, 8, 6, '#c8342a');
    r(c, 6, 6, 4, 4, GILT); r(c, 7, 7, 2, 2, JADE); r(c, 7, 7, 1, 1, JADE_L); for (const [x, y] of [[4, 5], [11, 5], [4, 10], [11, 10]] as [number, number][]) r(c, x, y, 1, 1, GILT);
    r(c, 3, 4, 10, 1, SILK_L); r(c, 1, 2, 14, 1, '#b8302a');
    for (let x = 1; x < 15; x += 2) { r(c, x, 1, 1, 1, CREAM); r(c, x, 14, 1, 1, CREAM); }
  } },
  // a plant in a porcelain pot: white banded with blue, broad bright leaves, one blossom
  plant: { w: 16, h: 28, draw: outlined(16, 28, (c) => {
    r(c, 4, 20, 8, 7, '#f0f4fa'); r(c, 3, 19, 10, 2, '#ffffff'); r(c, 4, 23, 8, 1, '#4a8cff'); r(c, 6, 22, 1, 1, '#4a8cff'); r(c, 9, 24, 1, 1, '#4a8cff'); r(c, 10, 21, 2, 6, '#c0cce0'); r(c, 5, 26, 6, 1, '#8a98b0');
    r(c, 7, 4, 1, 16, '#3fa83a'); r(c, 10, 8, 1, 12, '#3fa83a'); r(c, 5, 10, 1, 10, '#2f8a34');
    for (const [x, y, w] of [[8, 5, 5], [2, 8, 5], [11, 10, 4], [1, 13, 4], [8, 13, 4], [3, 2, 4], [6, 16, 4]] as [number, number, number][]) { r(c, x, y, w, 2, '#4ac840'); r(c, x, y, w - 1, 1, '#9af07a'); }
    r(c, 11, 3, 3, 3, '#ff8ac8'); r(c, 12, 4, 1, 1, GILT); r(c, 11, 3, 1, 1, '#ffd0e8');
  }) },
  // a standing lantern: red silk round a white-hot heart, gold caps, a gold tassel; it glows
  lantern: { w: 14, h: 28, draw: lit(outlined(14, 28, (c) => {
    r(c, 6, 15, 2, 11, LAC); r(c, 6, 15, 1, 11, LAC_L); r(c, 3, 26, 8, 1, LAC_D); r(c, 2, 3, 10, 11, '#f04a32'); r(c, 1, 5, 12, 7, '#f04a32'); r(c, 1, 2, 12, 2, GILT); r(c, 1, 13, 12, 2, GILT); r(c, 1, 2, 12, 1, '#fff4c2');
    r(c, 3, 5, 8, 7, '#ffb060'); r(c, 4, 5, 6, 7, '#ffd88a'); r(c, 5, 6, 4, 5, '#fff4c2'); r(c, 6, 7, 2, 3, '#ffffff'); r(c, 4, 4, 1, 9, '#c8302a'); r(c, 9, 4, 1, 9, '#c8302a');
    r(c, 6, 0, 2, 2, GILT); r(c, 6, 15, 2, 3, GILT);
  }), [[6, 8, 6, '#ffb648', 0.1], [6, 8, 3, '#ffe8a0', 0.14]]) },
  // a bookshelf: a lacquered case, bright spines, a jade jar and a roll of scrolls
  shelf: { w: 16, h: 28, draw: outlined(16, 28, (c) => {
    r(c, 1, 1, 14, 26, LAC_M); r(c, 1, 1, 14, 1, '#ffd898'); r(c, 1, 1, 1, 26, LAC_L); r(c, 14, 2, 1, 25, LAC); r(c, 2, 2, 12, 24, '#6a4020');
    const cols = ['#e0483a', '#4a8cff', '#3fb876', '#ffd23e', '#b85aff', CREAM];
    for (let y = 3; y < 24; y += 8) {
      r(c, 2, y + 6, 12, 1, LAC_L); r(c, 2, y + 7, 12, 1, LAC);
      for (let i = 0; i < 6; i++) { const top = y + (i % 2); r(c, 2 + i * 2, top, 2, y + 6 - top, cols[(i + y) % cols.length]); r(c, 2 + i * 2, top, 1, 2, '#ffffff'); }
    }
    r(c, 9, 11, 5, 6, '#6a4020'); r(c, 10, 13, 3, 4, JADE); r(c, 10, 13, 1, 3, JADE_L); r(c, 11, 12, 1, 1, JADE); // (a jade jar on the middle shelf)
  }) },
  // a weapon rack: a pale frame, a bright sword with a gold guard, a spear with a red tassel
  rack: { w: 16, h: 28, draw: outlined(16, 28, (c) => {
    r(c, 1, 4, 2, 23, LAC); r(c, 13, 4, 2, 23, LAC); r(c, 1, 4, 1, 23, LAC_L); r(c, 13, 4, 1, 23, LAC_L); r(c, 1, 8, 14, 2, LAC_M); r(c, 1, 8, 14, 1, LAC_L); r(c, 1, 20, 14, 2, LAC_M); r(c, 1, 20, 14, 1, LAC_L); r(c, 0, 26, 16, 1, LAC_D);
    r(c, 5, 1, 2, 17, STEEL); r(c, 5, 1, 1, 17, '#ffffff'); r(c, 5, 0, 1, 1, STEEL); r(c, 4, 18, 4, 1, GILT); r(c, 5, 19, 2, 5, '#5a2a8a'); r(c, 5, 24, 2, 1, GILT);
    r(c, 10, 4, 1, 22, '#e0b070'); r(c, 9, 0, 3, 4, STEEL); r(c, 10, 0, 1, 1, '#ffffff'); r(c, 9, 4, 3, 2, SILK); r(c, 9, 4, 1, 1, SILK_L);
  }) },
  // an incense burner: polished bronze on three feet, a coal of fire, a thread of smoke
  incense: { w: 14, h: 18, draw: lit(outlined(14, 18, (c) => {
    r(c, 2, 9, 10, 5, '#d8a034'); r(c, 1, 8, 12, 2, GILT); r(c, 1, 8, 12, 1, '#fff4c2'); r(c, 2, 13, 10, 1, '#8a6a1c'); r(c, 3, 14, 2, 3, '#b8842a'); r(c, 9, 14, 2, 3, '#b8842a'); r(c, 3, 10, 2, 2, '#f8d878'); r(c, 10, 10, 2, 4, '#a87a24');
    r(c, 5, 10, 4, 2, JADE); r(c, 5, 10, 4, 1, JADE_L);
    r(c, 6, 6, 1, 2, '#e8c890'); r(c, 6, 5, 1, 1, '#ff7a2e'); r(c, 7, 3, 1, 2, '#eef2fa'); r(c, 6, 1, 1, 2, '#eef2fa'); r(c, 7, 0, 1, 1, '#dfe6f2'); // (a short stick, its smoke winding up)
  }), [[6, 5, 3, '#ff7a2e', 0.16]]) },
  // (Phase 2, piece 4: pieces with a use)
  // a stove: pale clay, a mouth full of fire, an iron pot and a loaf on top
  stove: { w: 18, h: 20, draw: lit(outlined(18, 20, (c) => {
    r(c, 1, 5, 16, 14, '#c89a6c'); r(c, 1, 5, 16, 2, '#f0c898'); r(c, 1, 7, 2, 12, '#deb080'); r(c, 14, 7, 3, 12, '#9a7048'); r(c, 2, 17, 14, 2, '#7a5636'); // the clay body
    r(c, 5, 10, 8, 7, '#2a1408'); r(c, 6, 12, 6, 5, '#ff7a2e'); r(c, 7, 12, 4, 4, '#ffb42e'); r(c, 7, 13, 4, 3, '#ffe14a'); r(c, 8, 14, 2, 2, '#ffffff'); r(c, 5, 10, 8, 1, '#7a5636'); // the fire door
    r(c, 3, 2, 5, 3, '#5a5a68'); r(c, 3, 2, 5, 1, '#a8a8b8'); r(c, 2, 2, 1, 1, '#5a5a68'); r(c, 8, 2, 1, 1, '#5a5a68'); r(c, 11, 3, 4, 2, '#f0c870'); r(c, 11, 3, 4, 1, '#fff0b0'); r(c, 5, 0, 1, 2, 'rgba(255,255,255,0.6)'); // a pot and a loaf on top
  }), [[9, 14, 5, '#ff7a2e', 0.12], [9, 14, 2, '#ffe14a', 0.14]]) },
  // a larder: an open cupboard, bread, meat, greens, jars
  larder: { w: 18, h: 28, draw: outlined(18, 28, (c) => {
    r(c, 1, 1, 16, 26, LAC_M); r(c, 1, 1, 16, 2, LAC_L); r(c, 1, 1, 16, 1, '#ffd898'); r(c, 1, 3, 1, 24, LAC_L); r(c, 16, 3, 1, 24, LAC); r(c, 2, 4, 14, 22, '#7a4c26');
    for (let i = 0; i < 3; i++) r(c, 2, 10 + i * 6, 14, 1, LAC_L); // shelves
    r(c, 3, 5, 5, 5, '#f8d070'); r(c, 3, 5, 5, 1, '#fff4c2'); r(c, 9, 6, 3, 4, '#ff7a66'); r(c, 9, 6, 3, 1, '#ffc0b0'); r(c, 13, 5, 3, 5, '#8af060'); r(c, 13, 5, 2, 1, '#d8ffb0'); // bread, meat, greens
    r(c, 3, 11, 5, 5, '#ffffff'); r(c, 3, 13, 5, 1, '#4a8cff'); r(c, 9, 12, 6, 4, GILT); r(c, 9, 12, 6, 1, '#fff4c2'); r(c, 3, 17, 5, 5, JADE); r(c, 3, 17, 2, 4, JADE_L); r(c, 10, 18, 5, 4, CREAM); r(c, 11, 17, 3, 1, SILK);
    r(c, 3, 23, 12, 3, '#f0c898'); r(c, 3, 23, 12, 1, '#fff0d0'); r(c, 8, 23, 1, 3, LAC); // (a sack of flour, a crock)
    r(c, 1, 26, 16, 1, LAC);
  }) },
  // a planter: a box of pale wood, dark earth, three bright shoots
  planter: { w: 18, h: 16, draw: outlined(18, 16, (c) => {
    r(c, 1, 7, 16, 8, LAC_M); r(c, 1, 7, 16, 2, LAC_L); r(c, 6, 9, 1, 5, LAC); r(c, 11, 9, 1, 5, LAC); r(c, 2, 14, 14, 1, LAC_D); // the box
    r(c, 2, 6, 14, 2, '#5a3a22'); r(c, 4, 6, 2, 1, '#7a5632'); r(c, 11, 6, 2, 1, '#7a5632'); // earth
    r(c, 4, 2, 1, 4, '#3fa83a'); r(c, 3, 3, 3, 1, '#8af060'); r(c, 3, 2, 1, 1, '#8af060'); r(c, 9, 1, 1, 5, '#3fa83a'); r(c, 8, 2, 3, 1, '#8af060'); r(c, 9, 0, 1, 1, '#c8ff9a'); r(c, 13, 3, 1, 3, '#3fa83a'); r(c, 12, 4, 3, 1, '#8af060');
  }) },
  // a folding screen: three leaves of pale silk in a lacquer frame with gold hinges; a mountain, a red sun, a pine, water
  screen: { w: 18, h: 28, draw: outlined(18, 28, (c) => {
    // (its leaves stand in a zigzag: the middle one set back, lower at the top and higher at the foot. One broad picture on each: a mountain, a red sun, a pine)
    for (let i = 0; i < 3; i++) { const x = 1 + i * 5, y = i === 1 ? 3 : 1, h = i === 1 ? 23 : 26; r(c, x, y, 6, h, i === 1 ? '#a04a22' : '#c05a28'); r(c, x, y, 6, 1, '#ffd898'); r(c, x, y + h - 1, 6, 1, '#7a3018'); r(c, x + 1, y + 2, 4, h - 4, i === 1 ? '#f4ecd4' : '#fffaea'); }
    r(c, 2, 12, 4, 8, '#5a82c8'); r(c, 3, 9, 2, 3, '#5a82c8'); r(c, 3, 9, 2, 2, '#f4f8ff'); r(c, 2, 20, 4, 4, '#8ab8ff');
    r(c, 7, 8, 4, 4, '#f0483a'); r(c, 8, 7, 2, 6, '#f0483a'); r(c, 7, 18, 4, 1, '#8ab8ff'); r(c, 7, 21, 4, 1, '#8ab8ff');
    r(c, 13, 6, 2, 16, '#7a4a22'); r(c, 12, 7, 4, 3, '#3fb84a'); r(c, 12, 12, 4, 3, '#3fb84a'); r(c, 12, 17, 4, 2, '#3fb84a'); r(c, 12, 7, 4, 1, '#9af07a');
  }) },
};

/** Robes and boots as you see them on the ground and in menus (16 x 16), in light grey so the game can tint them with the rarity colour. */
export const armorIcon = (baseId: string): Painter => outlined(16, 16, (c) => {
  const body = '#e8e8e8', dark = '#a8a8a8', deep = '#7a7a7a';
  switch (baseId) {
    case 'daoist': case 'silk': case 'battle':
      // a robe laid out: sleeves wide, collar crossed
      r(c, 4, 2, 8, 13, body); r(c, 1, 3, 3, 6, body); r(c, 12, 3, 3, 6, body); r(c, 3, 11, 10, 4, body);
      r(c, 7, 2, 2, 2, deep); r(c, 6, 3, 1, 3, dark); r(c, 9, 3, 1, 3, dark); r(c, 7, 6, 2, 1, dark); r(c, 4, 9, 8, 1, dark); r(c, 8, 10, 1, 5, dark);
      r(c, 1, 8, 3, 1, dark); r(c, 12, 8, 3, 1, dark);
      if (baseId === 'battle') { r(c, 4, 5, 8, 1, deep); r(c, 4, 7, 8, 1, deep); r(c, 3, 12, 2, 3, dark); r(c, 6, 12, 1, 3, dark); r(c, 10, 12, 1, 3, dark); r(c, 12, 12, 1, 3, dark); r(c, 1, 2, 4, 2, deep); r(c, 11, 2, 4, 2, deep); }
      if (baseId === 'silk') { r(c, 5, 4, 1, 1, '#ffffff'); r(c, 10, 12, 1, 1, '#ffffff'); r(c, 2, 5, 1, 1, '#ffffff'); r(c, 0, 4, 1, 5, body); r(c, 15, 4, 1, 5, body); }
      break;
    case 'sandals':
      r(c, 1, 10, 6, 2, body); r(c, 1, 12, 6, 1, deep); r(c, 2, 8, 1, 2, dark); r(c, 5, 8, 1, 2, dark); r(c, 2, 7, 4, 1, dark);
      r(c, 9, 11, 6, 2, body); r(c, 9, 13, 6, 1, deep); r(c, 10, 9, 1, 2, dark); r(c, 13, 9, 1, 2, dark); r(c, 10, 8, 4, 1, dark); break;
    default: {
      // a pair of boots, toes to the right
      const iron = baseId === 'iron';
      for (const [x, y] of [[1, 2], [8, 4]] as const) {
        r(c, x, y, 4, 8, body); r(c, x, y + 6, 7, 3, body); r(c, x, y + 9, 7, 1, deep); r(c, x, y, 4, 1, dark); r(c, x + 3, y + 1, 1, 5, dark);
        if (iron) { r(c, x + 4, y + 6, 3, 2, deep); r(c, x, y + 3, 4, 1, deep); }
      }
    }
  }
});
