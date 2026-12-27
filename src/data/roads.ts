// THE ROAD YOU WALK: every number (Phase 3 of the overworld, piece 2; the plan is docs/OVERWORLD_PHASE3.md, section 5).
// The rules that read these: src/sim/roads.ts (a meeting on a road as a map), src/sim/wanted.ts (a price on your
// head), src/sim/travel.ts (a walk that can be stopped, lying in wait). Every number is a first guess of Fable's.

export const ROAD = {
  /** The map of a meeting, in tiles: a stretch of road across the ground of the wilder end. */
  size: [32, 16] as readonly [number, number],
  /** You lie in wait beside a road for this many days at a time, at most. */
  waitMost: 3,
  short: 16, // tiles short of whoever would stop it a quick walk sets you down on the real road (src/sim/travel.ts)
  sight: 30, // tiles of a road that are in sight of a gate, for a watch from its signpost
  /** The toll bandits ask: this share of the gems each of you carries, this many at the least (or all you have, if less). */
  toll: { share: 0.2, least: 20 },
  /**
   * How strong the road's people are: by the roads from your home, as the wilds are. Level `base` on the roads out of
   * your home, `perRoad` more for each road further, `most` at most. A leader (a captain, a chief) is `lead` more.
   */
  level: { base: 1, perRoad: 1, most: 8, lead: 2 },
  /** You walk in this many tiles from the road's end, and nobody stands nearer that end than `clear` tiles. */
  spawn: 5,
  clear: 8,
  /**
   * THE LAST OF A CART'S PEOPLE RUNS: once steel is drawn on a caravan or a carriage that had `least` people or more and
   * one is left standing, he makes for the road's far gate at `pace` times his speed. If he gets there, he tells.
   */
  runs: { least: 2, pace: 1.25 },
  /** A wagon for the first load, another past each of these worths in gems (at the usual prices). */
  wagons: [300, 900] as readonly number[],
};

/** A price on your head (src/sim/wanted.ts). */
export const WANTED = {
  /** The price: this many times the worth of what you took, and this many gems at the least. */
  times: 2, least: 50,
  /** It is forgotten after this many years. */
  years: 2,
};
