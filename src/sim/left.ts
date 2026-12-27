// WHAT A DEATH LEFT BEHIND (Phase 1 of the overworld, piece 4, step 5). On Hard everything you carry is dropped where
// you fall, and you wake in your bed somewhere else. What lies on a floor you are not on is kept with the life, by
// place (`Run.left`): never on a `Floor` (rule A2), and it outlives the floor being built again. Walking onto that
// floor lays it out where it fell; walking off it writes down whatever still lies there.

import { TILE } from '../data/balance';
import { REST } from '../data/overworld';
import { nearSite, planOf } from './continent';
import { dropItem } from './core';
import { placeFloor } from './here';
import { dropPack } from './inventory';
import type { FloorDrop, Location, World } from './types';

/** The name a place goes by in `Run.left`: a floor of the tower, a place of the overworld, or your house. */
export const locKey = (loc: Location): string => (loc.kind === 'tower' ? `t${loc.segment}:${loc.floor}` : loc.kind === 'overworld' ? `o${loc.nodeId}` : loc.kind === 'land' ? `o${loc.near}` : loc.kind === 'road' ? `o${loc.from}` : loc.kind);
/**
 * ON THE LAND (the continuous world: src/sim/window.ts) a thing lies at its true spot, and is written down under the
 * place whose country that spot is in (the nearest), wherever the party stands: the map under its feet may hold
 * several places.
 */
const keyAt = (w: World, q: { x: number; y: number }): string => (w.floor.land ? `o${Math.max(0, nearSite(planOf(w.overworld), Math.floor(q.x / TILE), Math.floor(q.y / TILE)))}` : locKey(w.loc)); // (a road's map is never the same twice: what falls on it lies in the place you left)

/** On leaving a floor: what a death dropped there and nobody picked up is written down under the floor's name. */
export function stashDrops(w: World): void {
  const lying = w.pickups.filter((k) => k.keep && !k.dead && (k.gear || k.armor || k.pack));
  if (!lying.length || w.test) return;
  const left = (w.run.left ??= []);
  // (from a road: with no spot of its own, x -1: it is laid where you walk into that place, src/sim/world.ts)
  const road = w.loc.kind === 'road';
  for (const k of lying) {
    const at = keyAt(w, k), x = road ? -1 : k.x, y = road ? -1 : k.y;
    let e = left.find((q) => q.at === at);
    if (!e) { e = { at, drops: [] }; left.push(e); }
    e.drops.push(k.pack ? { x, y, pack: k.pack } : { x, y, item: (k.armor ?? k.gear)! });
  }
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
  const lying = (at: string): boolean => (w.run.left ?? []).some((x) => x.at === at) || (w.loc.kind !== 'tower' && w.pickups.some((k) => k.keep && !k.dead && keyAt(w, k) === at));
  if (lying(`o${nodeId}`)) return true;
  return tower && ((w.run.left ?? []).some((x) => x.at.startsWith('t')) || (w.loc.kind === 'tower' && w.pickups.some((k) => k.keep && !k.dead)));
}

// ------------------------------------------------------------------ on the land (src/sim/window.ts)
/** Lay a thing a death left where it lies. */
export function layDrop(w: World, d: FloorDrop): void {
  if (d.pack) dropPack(w, d.x, d.y, d.pack);
  if (!d.item) return;
  const pk = dropItem(w, d.x, d.y, d.item, 0);
  pk.vx = 0; pk.vy = 0; pk.keep = true;
}
/**
 * The map under the party's feet has moved: what a death left on the ground that is `off` it now is written down
 * with the life (the caller takes it off the map).
 */
export function stashOutside(w: World, off: (q: { x: number; y: number }) => boolean): void {
  if (w.test) return;
  for (const k of w.pickups) {
    if (!k.keep || k.dead || !(k.gear || k.armor || k.pack) || !off(k)) continue;
    const left = (w.run.left ??= []), at = keyAt(w, k);
    let e = left.find((q) => q.at === at);
    if (!e) { e = { at, drops: [] }; left.push(e); }
    e.drops.push(k.pack ? { x: k.x, y: k.y, pack: k.pack } : { x: k.x, y: k.y, item: (k.armor ?? k.gear)! });
    while (left.length > REST.leftMax) left.shift();
  }
}
/** ...and what the life knows to lie on the ground that has come onto the map is laid there, and taken out of the life's list. */
export function layLeft(w: World, off: (q: { x: number; y: number }) => boolean): void {
  const left = w.run.left;
  if (!left || w.test) return;
  for (const e of left) {
    if (!e.at.startsWith('o')) continue;
    // (what fell on a road's own map has no spot: it lies where you walk into the place you had left)
    const pf = placeFloor(w, +e.at.slice(1));
    e.drops = e.drops.filter((d0) => {
      const d = d0.x < 0 ? (pf ? { ...d0, x: pf.spawn.x, y: pf.spawn.y + 30 } : null) : d0;
      if (!d || off(d)) return true;
      layDrop(w, d);
      return false;
    });
  }
  const some = left.filter((e) => e.drops.length);
  if (some.length) w.run.left = some; else delete w.run.left;
}
