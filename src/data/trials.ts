// PUZZLE ROOMS (owner, 2026-12-19: the extra-hard fights of a first climb are "hidden behind puzzles",
// with "some classic puzzles out of older games"). About one tower floor in three hides a puzzle room. A puzzle
// opens it; inside waits one very strong warden, and behind the warden a chest better than the floor can drop.
// Nothing about it is needed to climb: it is there for whoever wants the fight and the loot.
//
// The four puzzles:
//   braziers  a few unlit braziers are scattered over the floor, off the roads. Light them all.
//   chimes    four chimes by the door play a tune. Strike them in the same order.
//   runes     nine rune tiles in a square. Stepping on one flips it and its neighbours. Light all nine.
//   stone     a stone on a polished floor. A kick sends it sliding until something stops it. Bring it to rest on the mark.
//
// A room is a picture in letters, like the key areas (src/data/areas.ts), with a few letters of its own:
//   P   a puzzle piece (a chime, or a rune tile), in reading order
//   i   polished floor the stone slides over      K   the stone starts here      G   the mark it must rest on

export type TrialKind = 'braziers' | 'chimes' | 'runes' | 'stone';

// the room itself: the chest at the back, the warden in the middle, the sealed door.
// (Owner, 2026-12-19, after playing: "the fight rooms were WAY too small". It was 11 by 4 tiles inside; it is 15 by 8, more than three times the floor.)
const CHAMBER = [
  '#################',
  '#.......C.......#',
  '#...............#',
  '#..o.........o..#',
  '#...............#',
  '#.......L.......#',
  '#...............#',
  '#..o.........o..#',
  '#...............#',
  '#######DDD#######',
];

const SMALL_CHAMBER = [
  '#############',
  '#.....C.....#',
  '#...........#',
  '#..o..L..o..#',
  '#...........#',
  '#####DDD#####',
];

// what lies in front of the door, by puzzle (13 tiles wide)
const FORECOURT: Record<TrialKind, string[]> = {
  braziers: [
    '.............',
    '.............',
  ],
  chimes: [
    '.............',
    '.P..P...P..P.',
    '.............',
    '.............',
  ],
  runes: [
    '.............',
    '.....PPP.....',
    '.....PPP.....',
    '.....PPP.....',
    '.............',
  ],
  // the way through: kick it up, left, down, right
  stone: [
    '.............',
    '..iiiiiiiii..',
    '..iiiiiiiii..',
    '..iiiiiGoii..',
    '..oiiiiiiii..',
    '..iiKiiiiii..',
    '.............',
  ],
};

const build = (chamber: string[]): Record<TrialKind, string[]> => {
  const pad = '.'.repeat((chamber[0].length - 13) / 2);
  const out = {} as Record<TrialKind, string[]>;
  for (const k of Object.keys(FORECOURT) as TrialKind[]) out[k] = [...chamber, ...FORECOURT[k].map((r) => pad + r + pad)];
  return out;
};
export const TRIAL_ROOMS = build(CHAMBER);
/** For the rare crowded floor of rooms where the big one fits nowhere. */
export const TRIAL_ROOMS_SMALL = build(SMALL_CHAMBER);

// The knobs.
export const TRIAL = {
  chance: 1 / 3, // how many tower floors hide a puzzle room (never a throne room)
  kinds: ['braziers', 'chimes', 'runes', 'stone'] as TrialKind[],
  braziers: 4, // how many to find and light
  brazierApart: 14, // tiles kept between two braziers...
  brazierFromRoom: 8, // ...and between a brazier and the puzzle room
  chimeNotes: 4, // how long the tune is
  chimeBeat: 0.6, // seconds between its notes
  chimeNear: 260, // the tune plays when someone comes this close
  runeFlips: 3, // how scrambled the rune tiles start (this many flips from all lit)
  stoneSpeed: 620, // how fast the stone slides, world pixels a second
  warden: { levels: 2, hp: 2.5, damage: 1.35 }, // on top of being a champion
  chestLuck: 3, // the chest behind the warden is this much luckier than a plain one...
  chestCap: 1, // ...may be this many rarity tiers above what the floor can drop...
  chestGems: 3, // ...and holds this many times the gems
};

/** What a player is told at the sealed door, by the puzzle that opens it. */
export const TRIAL_HINT: Record<TrialKind, string> = {
  braziers: 'Sealed. Unlit braziers stand hidden around this floor: light them all',
  chimes: 'Sealed. The chimes play a tune: strike them in the same order',
  runes: 'Sealed. Light all nine runes. Stepping on one flips it and the ones beside it',
  stone: 'Sealed. Kick the stone so it stops on the glowing mark. It slides until something stops it',
};

export const CHIME_COLORS = [0xff5a5a, 0xffd23e, 0x5ac8ff, 0x7affc8];
