// THE ROOMS OF A SETTLEMENT, AND WHO IS SEEN WHERE (Phase 4 of the overworld, piece 2: docs/OVERWORLD_PHASE4.md).
//
// A room is the inside of one of a place's buildings: a small map of its own, built from this table by
// src/sim/nodes.ts (`buildRoom`) each time the party steps in. Nothing is kept on it. `placed`: the party can walk
// into one today. The Guild Hall and the Safehouse are rows that are drawn and tested and stand nowhere yet (the plan:
// pieces 4 and 6 place them).
//
// A fitting is a thing that stands in a room: [its picture, tile x, tile y]. `use`: the fitting that opens one of
// today's screens (the inn's counter, the Hall's desk). `stands`: the tiles its people stand on; the first is the
// keeper's, behind the counter or the desk.

export type FitLook = 'counter' | 'table' | 'bench' | 'desk' | 'shelf' | 'mat' | 'rack' | 'hearth' | 'bedroll' | 'crate' | 'lamp' | 'noticeboard';
/** The fittings nobody walks through (the others lie on the floor). */
export const FIT_SOLID: Record<FitLook, boolean> = { counter: true, table: true, bench: false, desk: true, shelf: true, mat: false, rack: true, hearth: true, bedroll: false, crate: true, lamp: true, noticeboard: true };

export interface RoomDef {
  name: string; // as the title of the floor, and after "go into"
  w: number; h: number;
  fit: readonly (readonly [FitLook, number, number])[];
  /** the fitting that opens a screen of today's: which of the fittings (its place in `fit`), and which screen */
  use?: { fit: number; menu: 'inn' | 'hall'; label: string };
  stands: readonly (readonly [number, number])[];
  /** the posts whose holders keep this room by day (src/data/people.ts), and the jobs of the residents who work in it */
  posts: readonly string[]; jobs: readonly string[];
  placed: boolean;
  /** the tile one who is held here wakes on (the Hall's cell, a camp's safehouse: src/sim/defeat.ts) */
  cell?: readonly [number, number];
}

// (24 tiles by 14: a room is seen whole on the screen, which is 26 and two thirds tiles by 15)
const W = 24, H = 14;
export const ROOMS: Record<string, RoomDef> = {
  inn: {
    name: 'the Inn', w: W, h: H, placed: true,
    fit: [
      ['counter', 4, 3], ['counter', 5, 3], ['counter', 6, 3], ['counter', 7, 3], ['shelf', 4, 1], ['shelf', 6, 1], ['crate', 2, 2],
      ['hearth', 20, 1], ['table', 13, 4], ['bench', 12, 4], ['bench', 14, 4], ['table', 18, 5], ['bench', 17, 5], ['bench', 19, 5],
      ['table', 16, 9], ['bench', 15, 9], ['bench', 17, 9], ['table', 20, 10], ['bench', 19, 10], ['bench', 21, 10],
      ['table', 5, 8], ['bench', 4, 8], ['bench', 6, 8], ['lamp', 1, 6], ['lamp', 22, 7], ['bedroll', 2, 11], ['bedroll', 4, 11],
    ],
    use: { fit: 1, menu: 'inn', label: 'the COUNTER: a bed for the night' },
    stands: [[5, 2], [9, 4], [12, 5], [14, 5], [17, 6], [19, 6], [15, 10], [17, 10], [19, 11], [21, 11], [4, 9], [6, 9], [10, 7], [8, 11], [21, 3], [16, 2]],
    posts: ['innkeeper'], jobs: ['server'],
  },
  hall: {
    name: 'the Town Hall', w: W, h: H, placed: true,
    fit: [
      ['desk', 11, 3], ['desk', 12, 3], ['shelf', 9, 1], ['shelf', 14, 1], ['noticeboard', 19, 1], ['noticeboard', 4, 1], ['mat', 11, 6], ['mat', 12, 6],
      ['bench', 5, 6], ['bench', 5, 8], ['bench', 5, 10], ['bench', 18, 6], ['bench', 18, 8], ['bench', 18, 10], ['lamp', 2, 2], ['lamp', 21, 2],
      ['desk', 2, 5], ['shelf', 1, 8], ['crate', 21, 11], ['crate', 22, 10], ['bedroll', 22, 12],
    ],
    cell: [22, 12],
    use: { fit: 0, menu: 'hall', label: "the STEWARD'S DESK: the ledger, deeds and orders" },
    stands: [[12, 2], [10, 2], [3, 4], [14, 5], [9, 5], [6, 7], [17, 7], [6, 9], [17, 9], [14, 9], [8, 11], [16, 11], [20, 5], [3, 11]],
    posts: ['head', 'scribe', 'steward', 'ruler', 'heir', 'marshal'], jobs: [],
  },
  school: {
    name: 'the School Court', w: W, h: H, placed: true,
    fit: [
      ['mat', 8, 5], ['mat', 11, 5], ['mat', 14, 5], ['mat', 8, 7], ['mat', 11, 7], ['mat', 14, 7], ['mat', 8, 9], ['mat', 14, 9],
      ['rack', 2, 1], ['rack', 4, 1], ['rack', 19, 1], ['rack', 21, 1], ['hearth', 11, 1], ['lamp', 1, 7], ['lamp', 22, 7], ['shelf', 21, 10], ['bench', 19, 5], ['bench', 19, 7],
    ],
    stands: [[12, 3], [9, 3], [8, 6], [11, 6], [14, 6], [8, 8], [14, 8], [8, 10], [14, 10], [18, 6], [4, 5], [4, 9], [17, 10]],
    posts: ['master', 'disciple'], jobs: [],
  },
  guild: {
    name: 'the Guild Hall', w: W, h: H, placed: false,
    fit: [
      ['counter', 9, 3], ['counter', 10, 3], ['counter', 11, 3], ['noticeboard', 15, 1], ['noticeboard', 17, 1], ['shelf', 9, 1], ['rack', 3, 1],
      ['table', 5, 7], ['bench', 4, 7], ['bench', 6, 7], ['table', 17, 8], ['bench', 16, 8], ['bench', 18, 8], ['crate', 21, 11], ['lamp', 1, 5], ['lamp', 22, 5],
    ],
    stands: [[10, 2], [13, 4], [16, 3], [5, 8], [17, 9], [8, 11], [15, 11], [20, 6]],
    posts: [], jobs: ['grunt', 'porter'],
  },
  safehouse: {
    name: 'a Safehouse', w: 16, h: 12, placed: false,
    fit: [['table', 7, 4], ['bench', 6, 4], ['bench', 8, 4], ['crate', 2, 2], ['crate', 3, 2], ['crate', 12, 8], ['bedroll', 12, 2], ['bedroll', 13, 2], ['lamp', 1, 6], ['shelf', 10, 1]],
    stands: [[7, 5], [5, 6], [10, 6], [4, 9], [11, 4]],
    cell: [12, 3],
    posts: [], jobs: [],
  },
};

/**
 * WHO IS SEEN WHERE. A person is nowhere stored: where he is today is worked out from the day and who he is
 * (src/sim/presence.ts), so the same person is in the same place for everyone, and nothing is added to the save.
 */
export const PRESENCE = {
  /** the most people who are bodies at once in one place, or in one room (the plan: 24, inside the land's 80) */
  most: 24,
  /** of ten days, how many a person with a post keeps it; on the others he is in the streets, or at the inn */
  keepsPost: 7,
  /** of ten of his free days, how many he sits at the inn (a drunkard: all of them) */
  atInn: 4,
  /** of ten days, how many a resident with no room to work in sits at the inn */
  folkAtInn: 2,
  /** how fast a person strolls, and how far from his spot (tiles) */
  stroll: 30, strollFar: 5,
  /** A BLOW IN A TOWN. `sight`: how far (pixels) another of the place's people sees it. `runs`: the share of his speed one who does not fight runs at. */
  sight: 520, runs: 1.3,
  /** the price a witnessed blow puts on your head, and a witnessed killing (gems), under the law of the place */
  blow: 60, blood: 500,
  /** what a blow, and a killing, costs you in the mind of one who saw it (Minds: trust, fear, affection) */
  saw: { trust: -20, fear: 15, aff: -20 }, sawBlood: { trust: -45, fear: 40, aff: -45 },
  /** the level a place's guard fights at, by the tier of the place (a hamlet's to a city's) */
  guardLevel: [1, 2, 4, 6, 9],
  /** the bond a first word with a resident begins (PEOPLE.bond names him: src/sim/acts.ts) */
  met: 2,
};

/** The picture a person is seen as: by his post, else by his job; a woman and the old have their own. */
export const BODY_LOOKS = {
  posts: { captain: 'captain', marshal: 'captain', trader: 'merchant', magnate: 'merchant', head: 'elder', priest: 'elder', master: 'elder' } as Record<string, string>,
  jobs: { guard: 'guard', grunt: 'guard', farmer: 'farmer', miner: 'farmer', cutter: 'farmer' } as Record<string, string>,
  man: 'townsman', woman: 'townswoman', old: 'elder', oldAge: 62,
};
