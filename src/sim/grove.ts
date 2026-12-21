// RICH GROUND (owner, 2026-12-20: "Maybe we can have spots in floors that are resource nodes guarded by harder
// enemies?"; answer "A": about one floor in two, and the usual gathering spots stay).
//
// A key area of its own kind (`grove` in src/data/areas.ts): six gathering spots of the floor's find close together,
// held by that land's enemies GROVE.levels above the floor, round a champion. It is tucked away off the roads the way
// the hidden market is (src/sim/layout.ts), but it is not hidden: the map shows it from the start, as a square to find.
// Clearing its guards counts like clearing any area. Its spots fill again with the floor's others when you come back.

import { GROVE } from '../data/areas';
import type { FloorDef } from '../data/floors';
import { Rng } from './rng';
import type { AreaState, Floor, Location } from './types';

/** Does this floor of this world have rich ground? 0 = no. Otherwise a number that decides where it is. It has dice of
 *  its own, so a floor without one is laid out exactly as it was before there were any. */
export function groveSeed(seed: number, loc: Location, def: FloorDef): number {
  if (loc.kind !== 'tower' || def.final || !def.areas?.length) return 0;
  const rng = new Rng((((seed ^ 0x3b9f0d27) + (loc.segment + 1) * 0x68e31da4 + (loc.floor + 1) * 0x1b56c4e9) >>> 0) || 1);
  rng.next();
  return rng.chance(GROVE.chance) ? rng.int(1, 0x7ffffffe) : 0;
}

/** The floor's rich ground, if it has some. */
export function groveOf(f: Floor): AreaState | undefined {
  return f.areas.find((a) => a.activity === 'grove');
}
