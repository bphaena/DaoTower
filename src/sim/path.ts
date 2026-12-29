// Path-finding for enemies, so they walk around walls and furniture instead of pushing into them.
// For each player we keep a "distance to the player" number for every nearby tile; an enemy that
// cannot see its target simply steps to whichever neighbouring tile has the lower number.

import { TILE } from '../data/balance';
import { tileAt, tileAtWorld, tileHeight, tileIndex } from './map';
import type { Enemy, Floor, World } from './types';

const REACH = 90; // tiles: how far from a player the field is worked out
const REFRESH = 0.3; // seconds between updates

interface Field { floor: Floor; ox: number; oy: number; tx: number; ty: number; at: number; dist: Int16Array }
const fields = new WeakMap<World, Map<number, Field>>();

const walkable = (f: Floor, tx: number, ty: number) => { const t = tileAt(f, tx, ty); return tileHeight(t) === 0; };

/** Big enemies (wider than a tile) need a path that stays one tile clear of every obstacle. */
function roomy(f: Floor, tx: number, ty: number): boolean {
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (!walkable(f, tx + dx, ty + dy)) return false;
  return true;
}

function fieldFor(w: World, p: { id: number; x: number; y: number }, big: boolean): Field {
  let m = fields.get(w);
  if (!m) { m = new Map(); fields.set(w, m); }
  const f = w.floor;
  const tx = Math.floor(p.x / TILE), ty = Math.floor(p.y / TILE);
  const key = p.id * 2 + (big ? 1 : 0);
  let fl = m.get(key);
  // (on the land the map is a window that slides: a field worked out before it moved is of no use)
  if (fl && fl.floor === f && fl.ox === f.ox && fl.oy === f.oy && ((fl.tx === tx && fl.ty === ty) || w.time - fl.at < REFRESH)) return fl;
  const dist = new Int16Array(f.w * f.h).fill(-1);
  // (the field is kept by a tile's place on the map; `walkable` is asked by its true spot)
  const lx = tx - f.ox, ly = ty - f.oy;
  if (lx < 0 || ly < 0 || lx >= f.w || ly >= f.h) { fl = { floor: f, ox: f.ox, oy: f.oy, tx, ty, at: w.time, dist }; m.set(key, fl); return fl; }
  let q = [lx + ly * f.w];
  dist[q[0]] = 0;
  for (let d = 1; d <= REACH && q.length; d++) {
    const next: number[] = [];
    for (const i of q) {
      const x = i % f.w, y = (i - x) / f.w;
      for (let k = 0; k < 4; k++) {
        const nx = x + (k === 0 ? 1 : k === 1 ? -1 : 0), ny = y + (k === 2 ? 1 : k === 3 ? -1 : 0);
        const ni = nx + ny * f.w;
        if (nx < 0 || ny < 0 || nx >= f.w || ny >= f.h || dist[ni] >= 0 || !(big ? roomy(f, nx + f.ox, ny + f.oy) : walkable(f, nx + f.ox, ny + f.oy))) continue;
        dist[ni] = d; next.push(ni);
      }
    }
    q = next;
  }
  fl = { floor: f, ox: f.ox, oy: f.oy, tx, ty, at: w.time, dist };
  m.set(key, fl);
  // (the fields of spots are kept by the spot: those nobody has asked for in a while are forgotten, so that people walking the land's roads do not leave one behind for every tile they made for)
  if (m.size > KEPT) for (const [k, v] of m) if (k < 0 && (w.time - v.at > 4 || v.floor !== f)) m.delete(k);
  return fl;
}
const KEPT = 40; // fields kept before the stale ones of spots are dropped

/** Can something at ground level walk in a straight line from a to b? */
export function clearLine(f: Floor, ax: number, ay: number, bx: number, by: number): boolean {
  const d = Math.hypot(bx - ax, by - ay);
  const n = Math.ceil(d / 20);
  for (let i = 1; i < n; i++) {
    const t = tileAtWorld(f, ax + ((bx - ax) * i) / n, ay + ((by - ay) * i) / n);
    if (tileHeight(t) > 0) return false;
  }
  return true;
}

/** The direction an enemy should walk to get to a player: straight if the way is clear, around obstacles if not. */
export function dirToPlayer(w: World, e: Enemy, p: { id: number; x: number; y: number }, radius = 13, byTiles = false): { x: number; y: number } {
  const f = w.floor;
  const straight = () => { const d = Math.hypot(p.x - e.x, p.y - e.y) || 1; return { x: (p.x - e.x) / d, y: (p.y - e.y) / d }; };
  const big = radius > 20;
  if (byTiles) { /* (tile by tile, whatever lies straight ahead: a body's width does not always fit where a line does) */ } else if (big) {
    // a wide body needs a clear lane, not just a clear line
    const d = Math.hypot(p.x - e.x, p.y - e.y) || 1, ox = (-(p.y - e.y) / d) * radius, oy = ((p.x - e.x) / d) * radius;
    if (clearLine(f, e.x + ox, e.y + oy, p.x + ox, p.y + oy) && clearLine(f, e.x - ox, e.y - oy, p.x - ox, p.y - oy) && clearLine(f, e.x, e.y, p.x, p.y)) return straight();
  } else if (clearLine(f, e.x, e.y, p.x, p.y)) return straight();
  const fl = fieldFor(w, p, big);
  const tx = Math.floor(e.x / TILE), ty = Math.floor(e.y / TILE);
  const at = (x: number, y: number): number => { const i = tileIndex(f, x, y); return i < 0 ? -1 : fl.dist[i]; };
  const here = at(tx, ty);
  let best = here < 0 ? 32767 : here, bx = -1, by = -1;
  for (let k = 0; k < 4; k++) {
    const nx = tx + (k === 0 ? 1 : k === 1 ? -1 : 0), ny = ty + (k === 2 ? 1 : k === 3 ? -1 : 0);
    const v = at(nx, ny);
    if (v >= 0 && v < best) { best = v; bx = nx; by = ny; }
  }
  if (bx < 0) return straight(); // too far away or boxed in: just head toward them
  const gx = (bx + 0.5) * TILE - e.x, gy = (by + 0.5) * TILE - e.y;
  // aim at the middle of the next tile, nudged toward the middle of the current one so corners are not clipped
  const cx = (tx + 0.5) * TILE - e.x, cy = (ty + 0.5) * TILE - e.y;
  const vx = gx + cx * 0.6, vy = gy + cy * 0.6;
  const d = Math.hypot(vx, vy) || 1;
  return { x: vx / d, y: vy / d };
}

/**
 * The direction an enemy should walk to get to a spot of the floor (a host making for a town's square: src/sim/siege.ts):
 * the same way round the walls as to a player. The spot's field is kept under a number of its own, below every player's.
 */
export function dirToSpot(w: World, e: Enemy, x: number, y: number, radius = 13, byTiles = false): { x: number; y: number } {
  return dirToPlayer(w, e, { id: spotId(x, y), x, y }, radius, byTiles);
}
const spotId = (x: number, y: number): number => -1 - ((Math.floor(x / TILE) & 0xffff) + (Math.floor(y / TILE) & 0xffff) * 65536);

/**
 * WHERE ONE'S OWN WAY TO A SPOT COMES WITHIN `near` PIXELS OF IT (the watch, running to an alarm from across a
 * town: src/sim/alarm.ts runs the part of his way that nobody sees for him). His way is the same one `dirToSpot`
 * would walk him: tile by tile down the spot's field. One who stands beyond the field (too far, or walled off from
 * it) comes in by the walkable tile of that ring nearest to him. Null: he is that near already, or no way is known.
 */
export function wayIn(w: World, e: { x: number; y: number }, x: number, y: number, near: number): { x: number; y: number } | null {
  if (Math.hypot(e.x - x, e.y - y) <= near) return null;
  const f = w.floor, fl = fieldFor(w, { id: spotId(x, y), x, y }, false);
  const at = (tx: number, ty: number): number => { const i = tileIndex(f, tx, ty); return i < 0 ? -1 : fl.dist[i]; };
  const mid = (tx: number, ty: number) => ({ x: (tx + 0.5) * TILE, y: (ty + 0.5) * TILE });
  let tx = Math.floor(e.x / TILE), ty = Math.floor(e.y / TILE), here = at(tx, ty);
  if (here < 0) {
    let best = Infinity, bx = 0, by = 0;
    for (let ly = 0; ly < f.h; ly++) for (let lx = 0; lx < f.w; lx++) {
      if (fl.dist[lx + ly * f.w] < 0) continue;
      const m = mid(lx + f.ox, ly + f.oy);
      if (Math.abs(Math.hypot(m.x - x, m.y - y) - near) > TILE) continue;
      const d = Math.hypot(m.x - e.x, m.y - e.y);
      if (d < best) { best = d; bx = m.x; by = m.y; }
    }
    return best < Infinity ? { x: bx, y: by } : null;
  }
  for (let n = 0; n < 400; n++) {
    const m = mid(tx, ty);
    if (Math.hypot(m.x - x, m.y - y) <= near) return m;
    let nx = -1, ny = -1;
    for (let k = 0; k < 4; k++) {
      const ax = tx + (k === 0 ? 1 : k === 1 ? -1 : 0), ay = ty + (k === 2 ? 1 : k === 3 ? -1 : 0), v = at(ax, ay);
      if (v >= 0 && v < here) { here = v; nx = ax; ny = ay; }
    }
    if (nx < 0) return null;
    tx = nx; ty = ny;
  }
  return null;
}
