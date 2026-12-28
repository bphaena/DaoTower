// THE LAND (the continuous world; the plan is docs/OVERWORLD_CONTINUOUS.md, the owner's go is archive N146).
//
// The world's rules live on the graph of places and know nothing of this file. These are the numbers of the land the
// graph is set down on: its scale, the chunks it is made in, the ring of them kept alive round the party, and the lines
// the whole thing must hold (the plan's section 7). Every one is a first guess unless it says whose it is.

import type { GroundId } from './overworld';

export const CONTINENT = {
  /** Tiles to one unit of the world's map (the owner, N146: "0.75 tiles/map-unit"): neighbours lie about 150 tiles apart, 38 seconds on foot. */
  scale: 0.75,
  /** A chunk is this many tiles a side (the owner, N145: "32×32 tile chunks"). */
  chunk: 32,
  /** The rules' map is this many chunks a side, round the party (the owner, N146: "5×5 sim chunk window"). */
  window: 5,
  /** Chunks kept made at most (the window's 25, and those just left behind): about 64 KB of tiles, never the continent. */
  cache: 64,
  /** Chunk pictures alive at most (the 3 by 3 in sight and a few behind: the owner, N146). */
  pictures: 16,
  /** Open land beyond the outermost places, in tiles; the last `coast` of it is sea, with a ragged shore `shore` tiles deep. */
  margin: 88, coast: 14, shore: 12,
  /**
   * ROOM KEPT ROUND EVERY PLACE, so that a place which grows into a city still fits where it stands and no road has to
   * move (the plan's hole 8): a ring the size of a city and `ringPad` tiles more. Inside it the land follows what
   * stands there now (the size of its settlement, its wall); outside it the land is the seed's alone.
   */
  ringPad: 3,
  /** Two rings never lie nearer than this (a road passes between them): places too near on the map are nudged apart. */
  ringGap: 12,
  /** The gates of a place: on each side they are spread over this many tiles about its middle (north and south sides; east and west), so that a gate is where it is whatever the place's size. */
  gateSpread: { ns: 28, ew: 20 },
  /** The Tower's own gate has the middle of its north side: a road's gate there stands this far to a side. */
  towerGate: 10,
  /**
   * HOW A ROAD FINDS ITS WAY from one ring to the next: over a grid of `cell` tiles, round every other ring (`clear`
   * tiles wide of it), dearer where the land's grain is against it (`wander`: how much dearer at most, so it curves),
   * looking no further than `reach` cells beyond the two ends. It leaves a ring straight, for `lead` tiles.
   */
  road: { cell: 4, clear: 2, wander: 9, grain: 6, reach: 14, lead: 6 },
  /** A road is this many tiles wide, with this many kept clear to each side (a cart, and the widest body, pass). */
  roadWide: 2, roadClear: 1,
  /** How far the border between two grounds strays from the straight line between their places, in tiles, and how coarse its wobble is. */
  ragged: 26, raggedGrain: 32,
  /** Patches of a ground's second look lie in squares of `patchCell` tiles, pools, rock and thickets in squares of `blobCell`: a chunk must be a whole number of each (so that none straddles two chunks). */
  patchCell: 16, blobCell: 8,
  /** Thickets (a clump of trees too close to walk through, two or three tiles a side): the chance of one in each square of blobs, by ground. */
  thicket: { forest: 0.3, valley: 0.06, marsh: 0.08, crossing: 0.04 } as Partial<Record<GroundId, number>>,
  /**
   * CRAGS: a long thing that stops a walker, one at most in each square of patches, two tiles thick and `len` long,
   * lying east to west or north to south: a wall of rock on a ridge and in a pass, a line of thick wood in a forest, a
   * hedge in farmland, a mere in a marsh (`water`). `share`: the chance of one in a square. Each lies inside its own
   * square, a tile clear of its edge, so there is always a way round it, and a ridge is a maze with many ways through.
   */
  crags: {
    ridge: { share: 0.55, len: [5, 12] }, pass: { share: 0.75, len: [6, 13] }, forest: { share: 0.3, len: [4, 10] },
    valley: { share: 0.08, len: [4, 8] }, marsh: { share: 0.3, len: [4, 10], water: true }, plain: { share: 0.04, len: [4, 8] },
  } as Partial<Record<GroundId, { share: number; len: [number, number]; water?: boolean }>>,
  /**
   * A RIVER runs through every river crossing, west to east: it leaves the ring `row` tiles south of the place's
   * middle, `wide` tiles wide. One arm runs down to the nearer shore (straying north or south by up to `drift`
   * tiles on the way), the other up to the lake it springs from (`lake` tiles across the middle), the first of
   * `spring` tiles away that lies clear of every place. Its way is found as a road's is, and winds more.
   */
  river: { row: 8, wide: 3, cell: 4, clear: 3, wander: 40, grain: 4, reach: 14, lead: 6, drift: 40, spring: [170, 140, 110, 80, 50], lake: 4 },
  /**
   * A ROAD'S AMBUSH PLACE (the plan's piece 1; the owner's rule D, line 1: "full cover, low cover, a chokepoint and a
   * second way round it"): for `half` tiles of the road to each side of its middle, banks (rock, thick wood, a
   * hedge; in a marsh, water) close in on the road two tiles thick, with a gap in the middle of each side; beyond
   * them stand things to hide behind. Nothing else of the land is strewn within `reach` tiles of that stretch.
   * On a short road the stretch is shorter (`least` tiles to each side at least), and it keeps `ring` tiles clear of
   * the room kept round a place. A road with no such stretch (about 3 in 100: two places whose rooms all but touch,
   * a road beside a river all its way) has no ambush place, and the land there is left as it is.
   */
  ambush: { half: 7, least: 6, reach: 6, ring: 4 },
  /** Away from any place the land is this much thicker with trees and low things than a wild place's own ground. */
  wildness: 1,

  // ---- walking it (piece 2: src/sim/window.ts)
  /** The map under the party's feet is laid again when the party is this many tiles past the edge of its middle chunk (so that a step back and forth over a chunk's edge lays nothing). */
  slack: 4,
  /** When a day turns, a place or a chunk on the map that the party is at least this many tiles from is looked at again: what the world has changed there, and what has come back (src/sim/window.ts). Beyond what a screen shows. */
  refresh: 24,
  /** Chunks are made ahead of the party in a square of this many round its own, one in a step (the kept chunks, `cache`, must hold them all). */
  ahead: 7,
  /** The party has left a place when it is this many tiles outside its ground; a place where it fights a host, this many. */
  leave: 3, battleLeave: 10,
  /**
   * IN SIGHT OF A PLACE (Phase 4, piece 0; the owner, N148: "Never auto-resolve a host off-screen while the player is
   * within active chunk-window sight of the target settlement"): any of its ground lies within this many chunks to
   * each side of the chunk one of the party stands in (1: the 3 by 3 round it). Out of that square for `sightGrace`
   * seconds, the party has left (src/sim/sight.ts).
   */
  sight: 1, sightGrace: 8,
  /**
   * THE BEASTS BETWEEN THE PLACES (the owner, N146: "Thin wildlife (~1 pack per 3 wild chunks, clear near towns) +
   * gathering spots"). `share`: of 256 chunks of wild land, how many hold a pack. None within `town` tiles of the
   * room kept for a settled place, nor within `road` tiles of a road. A beast that strays `leash` tiles from where
   * it lives, or to within `settled` tiles of a settled place's ground, turns for home and notices nobody on the way.
   */
  beasts: { share: 85, town: 30, road: 6, leash: 26, settled: 2 },
  /** Things to gather between the places: of 256 chunks, how many hold one spot. */
  gather: { share: 72 },
  /** What a life remembers of the land between the places (a pack beaten, a spot gathered): this many chunks at most, the oldest forgotten first. */
  memo: 60,
};

/** The grounds by number, as a chunk writes them (one byte a tile). The last is the sea. */
export const LAND_GROUNDS: readonly GroundId[] = ['plain', 'valley', 'crossing', 'forest', 'ridge', 'pass', 'marsh'];
export const SEA = LAND_GROUNDS.length;

/**
 * THE LINES THE LAND MUST HOLD (the plan's section 7; the owner, N146: "Section 7 performance/memory/save gates").
 * Each is a test (tests/chunks.test.ts, tests/continent.test.ts) or a measured part of the browser check.
 */
export const LAND_LINES = {
  /** Making a chunk, in milliseconds on this PC: on average, and at worst (GitHub's machine is allowed `slowBy` times as long). */
  chunkMs: 2, chunkWorstMs: 8, slowBy: 3,
  /** The plan of a world's land (where its places lie, before any road is found), once a session. */
  planMs: 50,
  /** Laying the rules' map out of made chunks, as the party crosses a chunk's border. */
  windowMs: 4,
  /** The game's own work in a frame while walking: half of them under, 99 in 100 under, and none over. */
  frameMs: { half: 8, most: 16, worst: 33 },
  /** The game's memory after ten minutes' walking, against where it began (MB). */
  heapGrowMb: 15,
  /** Bodies in the window at once: parties, and fighters and carts together. */
  parties: 6, bodies: 80,
  /** The save after a 300-chunk walk, against what it was before (bytes). */
  saveGrow: 4000,
};
