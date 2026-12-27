// PLACES SET INTO THE LAND (the continuous world, piece 1; docs/OVERWORLD_CONTINUOUS.md, section 5, decision 3).
//
// The land is made in chunks (src/sim/chunks.ts), and a chunk leaves a place's own ground bare. What stands on a
// place is still built by the one file that turns a place into a map (src/sim/nodes.ts), from the world's state, as
// it always was: a settlement with its lots and its square, a wild place with its camp or its landmark, the Tower's
// court. Here it is set down on the land where the plan says the place lies (src/sim/continent.ts): its tiles laid
// over the land's, and everything that stands in it moved to its true spot.
//
// NOTHING HERE IS KEPT: a place set into the land is made again from the world whenever the party's map is laid
// (the owner's rule A2).

import { TILE } from '../data/balance';
import type { LandMap } from './chunks';
import { footOf, sitesIn, type Plan } from './continent';
import { buildPlace, placeSeed } from './nodes';
import type { Overworld } from './overworld';
import { Rng } from './rng';
import type { Floor } from './types';

/**
 * A place as it stands on the land: which place, the tile of the land its top left corner is on, and its own map: its
 * things at their true spots on the land, each marked with the place it stands in, and its corner (`floor.ox`,
 * `floor.oy`) where the place lies, so that `tileAt` reads it like any map. `rng`: the place's own dice, as far as
 * building it has thrown them (its beasts are set down with what follows: src/sim/wild.ts).
 */
export interface Stand {
  node: number; x: number; y: number; floor: Floor; rng: Rng;
  /**
   * WHAT HAS HAPPENED HERE SINCE IT WAS SET DOWN (a wild place: src/sim/wild.ts), so that what the life remembers of
   * it says the same however often it is written: each beast beaten, by its slot, and each spot gathered, by its key,
   * with the day it is back. `due`: one of those days has come, and the place is to be set down anew.
   */
  gone?: Record<number, number>; picked?: Record<number, number>; due?: true;
  /** what stands here, as one line of text: to see whether the world has changed the place since (src/sim/window.ts) */
  sig?: string;
}

/** Build the place `node` to be set into the land. `seed`: the seed of the life (a place's trees are the same every time). */
export function standOf(o: Overworld, plan: Plan, node: number, seed: number, ids: { next: () => number }): Stand {
  const f = footOf(o, plan, node), rng = new Rng(placeSeed(seed, node)), floor = buildPlace(o, node, rng, ids, true);
  const dx = f.x * TILE, dy = f.y * TILE;
  for (const p of floor.props) { p.x += dx; p.y += dy; p.node = node; if (p.walk) { p.walk.x += dx; p.walk.y += dy; } }
  floor.spawn = { x: floor.spawn.x + dx, y: floor.spawn.y + dy };
  floor.ox = f.x; floor.oy = f.y;
  return { node, x: f.x, y: f.y, floor, rng };
}

/** Lay a place's tiles over the land's, as much of it as the map holds. */
export function setStand(map: LandMap, st: Stand): void {
  const f = st.floor;
  const x0 = Math.max(st.x, map.ox), x1 = Math.min(st.x + f.w, map.ox + map.w), y0 = Math.max(st.y, map.oy), y1 = Math.min(st.y + f.h, map.oy + map.h);
  if (x1 <= x0) return;
  for (let y = y0; y < y1; y++) map.tiles.set(f.tiles.subarray((y - st.y) * f.w + x0 - st.x, (y - st.y) * f.w + x1 - st.x), (y - map.oy) * map.w + x0 - map.ox);
}

/** Every place whose ground a map of the land touches, built and set into it. */
export function setPlaces(o: Overworld, plan: Plan, map: LandMap, seed: number, ids: { next: () => number }): Stand[] {
  const out: Stand[] = [];
  for (const s of sitesIn(plan, { x: map.ox, y: map.oy, w: map.w, h: map.h })) {
    const f = footOf(o, plan, s.node);
    if (f.x >= map.ox + map.w || f.y >= map.oy + map.h || f.x + f.w <= map.ox || f.y + f.h <= map.oy) continue;
    const st = standOf(o, plan, s.node, seed, ids);
    setStand(map, st);
    out.push(st);
  }
  return out;
}
