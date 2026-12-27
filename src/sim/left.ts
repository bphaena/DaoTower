// WHAT A DEATH LEFT BEHIND (Phase 1 of the overworld, piece 4, step 5). On Hard everything you carry is dropped where
// you fall, and you wake in your bed somewhere else. What lies on a floor you are not on is kept with the life, by
// place (`Run.left`): never on a `Floor` (rule A2), and it outlives the floor being built again. Walking onto that
// floor lays it out where it fell; walking off it writes down whatever still lies there.

import { REST } from '../data/overworld';
import type { FloorDrop, Location, World } from './types';

/** The name a place goes by in `Run.left`: a floor of the tower, a place of the overworld, or your house. */
export const locKey = (loc: Location): string => (loc.kind === 'tower' ? `t${loc.segment}:${loc.floor}` : loc.kind === 'overworld' ? `o${loc.nodeId}` : loc.kind === 'road' ? `o${loc.from}` : loc.kind); // (a road's map is never the same twice: what falls on it lies in the place you left)

/** On leaving a floor: what a death dropped there and nobody picked up is written down under the floor's name. */
export function stashDrops(w: World): void {
  const lying = w.pickups.filter((k) => k.keep && !k.dead && (k.gear || k.armor || k.pack));
  if (!lying.length || w.test) return;
  const left = (w.run.left ??= []), at = locKey(w.loc);
  let e = left.find((x) => x.at === at);
  if (!e) { e = { at, drops: [] }; left.push(e); }
  // (from a road: with no spot of its own, x -1: it is laid where you walk into that place, src/sim/world.ts)
  const road = w.loc.kind === 'road';
  for (const k of lying) { const x = road ? -1 : k.x, y = road ? -1 : k.y; e.drops.push(k.pack ? { x, y, pack: k.pack } : { x, y, item: (k.armor ?? k.gear)! }); }
  // (a life remembers only so many places: the oldest is forgotten, with what lay there)
  while (left.length > REST.leftMax) left.shift();
}

/** On arriving on a floor: what lies there, taken out of the life's list (it lies on the floor again, and is saved as the floor's own). */
export function takeLeft(w: World, loc: Location): FloorDrop[] {
  const left = w.run.left, at = locKey(loc);
  const i = left ? left.findIndex((x) => x.at === at) : -1;
  if (!left || i < 0) return [];
  const [e] = left.splice(i, 1);
  if (!left.length) delete w.run.left;
  return e.drops;
}

/** Does something a death dropped lie in this place of the overworld (or, for the Tower's place, on a floor of the tower)? */
export function liesAt(w: World, nodeId: number, tower: boolean): boolean {
  const here = locKey(w.loc);
  const lying = (at: string): boolean => (w.run.left ?? []).some((x) => x.at === at) || (here === at && w.pickups.some((k) => k.keep && !k.dead));
  if (lying(`o${nodeId}`)) return true;
  return tower && ((w.run.left ?? []).some((x) => x.at.startsWith('t')) || (w.loc.kind === 'tower' && w.pickups.some((k) => k.keep && !k.dead)));
}
