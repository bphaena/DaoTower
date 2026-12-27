// THE LAND IN CHUNKS (the continuous world, piece 1; docs/OVERWORLD_CONTINUOUS.md, section 5, decision 2).
//
// The land is never held whole. It is made a chunk at a time (32 by 32 tiles), each from the world's seed, the plan of
// the land (src/sim/continent.ts) and where the chunk lies; only the chunks round the party are kept, and one that is
// left behind is forgotten and made again, the same, when the party comes back.
//
// WHAT A CHUNK DEPENDS ON: the seed and the graph alone, except inside the ring of room kept round a place, where it
// also follows what stands on that place now (how big its ground is: the lanes from its gates are as long as the place
// is small). Nothing of a chunk is ever saved, and nothing lasting is kept on one (the owner's rules A2 and B5).
//
// HOW IT STAYS WALKABLE, WHEREVER THE CHUNKS MEET. Every rule below is worked out from a tile's own place on the land,
// never from "what this chunk has so far", so two chunks side by side agree without seeing each other:
//  - patches and blobs (a field, a pool, a clump of rock, a thicket) lie each inside its own square of the land, a tile
//    clear of the square's edge: no two ever touch, and none ever lies on a chunk's edge;
//  - a single thing that stops a walker (a tree, a low thing) stands only where every tile round it is open ground,
//    and never beside another (of two that could, the one with the lower dice stands);
//  - a crag (a wall of rock, a line of thick wood, a mere) lies inside its own square too: there is a way round every one;
//  - a road, and a tile to each side of it, is kept clear of everything. Where it meets a river it stays a road: a bridge.

import { TILE } from '../data/balance';
import { CONTINENT, LAND_GROUNDS, SEA } from '../data/continent';
import { PLACES } from '../data/overworld';
import { ambushOf, footOf, groundAt, hash, laneOf, riverRows, riversIn, roadsIn, seaAt, sitesIn, sitesNear, type Plan } from './continent';
import { settlementAt, type Overworld } from './overworld';
import { T_ALT, T_FLOOR, T_LOW, T_PATH, T_POOL, T_SOLID, T_WALL, type Prop } from './types';

const N = CONTINENT.chunk;

/**
 * A chunk of the land: where it lies (in chunks), its tiles and the ground under each (a number of LAND_GROUNDS, or
 * the sea), the things that stand on it, and `key`: what stood on the places whose rings it touches when it was made
 * (a chunk made under another key is made again).
 */
export interface Chunk { cx: number; cy: number; tiles: Uint8Array; ground: Uint8Array; props: Prop[]; key: string; used: number }

/** What a ground is strewn with on the open land: how many of its tiles hold a tree, a low thing; the chance of a pool, a clump of rock or a thicket in each square of blobs; and its patches. */
interface Strew { tree: number; low: number; pool: number; rock: number; thicket: number; patch: number; size: readonly [number, number]; cut: number; treeShare: number }
/** How many tiles in a thousand would hold a thing if each stood wherever the dice allowed: turned into the dice's own line, given that of two neighbours only one stands. */
function lineFor(density: number): number {
  // a tile stands with chance (1 - (1 - p)^9) / 9 when every tile is asked with chance p: find the p that gives `density`
  let lo = 0, hi = 1;
  for (let i = 0; i < 40; i++) {
    const p = (lo + hi) / 2;
    let q = 1; for (let k = 0; k < 9; k++) q *= 1 - p;
    if ((1 - q) / 9 < density) lo = p; else hi = p;
  }
  return Math.floor(lo * 0x1000000);
}
const STREW: Strew[] = LAND_GROUNDS.map((g) => {
  const G = PLACES.grounds[g], tree = PLACES.trees * (PLACES.wildTrees[g] ?? 2) * CONTINENT.wildness, low = G.low * CONTINENT.wildness;
  const side = (G.size[0] + G.size[1]) / 2, blob = CONTINENT.blobCell * CONTINENT.blobCell, patch = CONTINENT.patchCell * CONTINENT.patchCell;
  return {
    tree, low, cut: lineFor(Math.min(0.1, tree + low)), treeShare: Math.floor((tree / (tree + low || 1)) * 1024),
    pool: Math.floor(Math.min(1, (G.pools * 6 * blob) / 6.25) * 1024), rock: Math.floor(Math.min(1, (G.spires * 4 * blob) / 4) * 1024),
    thicket: Math.floor((CONTINENT.thicket[g] ?? 0) * 1024),
    patch: Math.floor(Math.min(1, (G.alt * patch) / (2 * side * side)) * 1024), size: G.size,
  };
});

/** The crags of each ground (CONTINENT.crags), by the ground's number: the chance of one in a square, in 1024ths. */
const CRAGS = LAND_GROUNDS.map((g) => { const c = CONTINENT.crags[g]; return c ? { share: Math.floor(c.share * 1024), len: c.len, water: !!c.water } : null; });

/** What a chunk at (cx, cy) must be made under: what stands on each place whose ring it touches. */
export function chunkKey(o: Overworld, plan: Plan, cx: number, cy: number): string {
  const near = sitesIn(plan, { x: cx * N - 1, y: cy * N - 1, w: N + 2, h: N + 2 });
  if (!near.length) return '';
  return near.map((s) => { const f = footOf(o, plan, s.node); return `${s.node}:${f.w}x${f.h}${settlementAt(o, s.node) ? 's' : ''}`; }).join(',');
}

/** Make the chunk at (cx, cy). `ids` gives each thing that stands on it a number of its own (the world's counter: a number is never part of what a chunk IS). */
export function makeChunk(o: Overworld, plan: Plan, cx: number, cy: number, ids: { next: () => number }): Chunk {
  const x0 = cx * N, y0 = cy * N, P = N + 2, S = plan.seed;
  // THE BASE, on the chunk and one tile round it: the ground, the sea, the roads and the lanes, the places' own ground
  const base = new Uint8Array(P * P), gr = new Uint8Array(P * P), keep = new Uint8Array(P * P);
  const at = (x: number, y: number) => x - x0 + 1 + (y - y0 + 1) * P; // (a tile of the land, in the padded square)
  const inside = (x: number, y: number) => x >= x0 - 1 && y >= y0 - 1 && x <= x0 + N && y <= y0 + N;
  const near = sitesNear(plan, x0 + (N >> 1), y0 + (N >> 1), N);
  for (let y = y0 - 1; y <= y0 + N; y++) for (let x = x0 - 1; x <= x0 + N; x++) {
    const i = at(x, y);
    if (seaAt(plan, x, y)) { base[i] = T_POOL; gr[i] = SEA; keep[i] = 1; } else { base[i] = T_FLOOR; gr[i] = groundAt(plan, x, y, near); }
  }
  const rect = { x: x0 - 1, y: y0 - 1, w: P, h: P }, W = CONTINENT.roadWide, CL = CONTINENT.roadClear;
  const roads = roadsIn(plan, { x: rect.x - 12, y: rect.y - 12, w: P + 24, h: P + 24 });

  // THE RIVERS: water, three tiles wide along each one's line, and the lake one springs from
  const half = CONTINENT.river.wide >> 1;
  const wet = (x: number, y: number) => { if (inside(x, y)) { const i = at(x, y); base[i] = T_POOL; keep[i] = 1; } };
  for (const rv of riversIn(plan, { x: rect.x - 8, y: rect.y - 8, w: P + 16, h: P + 16 })) {
    const n = rv.x.length;
    for (let k = 0; k < n; k++) {
      const px = rv.x[k], py = rv.y[k];
      if (px < x0 - 3 - half || py < y0 - 3 - half || px > x0 + N + 2 + half || py > y0 + N + 2 + half) continue;
      for (let y = py - half; y <= py + half; y++) for (let x = px - half; x <= px + half; x++) wet(x, y);
    }
    if (rv.lake && n) {
      const lx = rv.x[n - 1], ly = rv.y[n - 1], L = rv.lake;
      if (lx >= x0 - L - 3 && ly >= y0 - L - 3 && lx <= x0 + N + L + 3 && ly <= y0 + N + L + 3) {
        for (let y = ly - L - 1; y <= ly + L + 1; y++) for (let x = lx - L - 1; x <= lx + L + 1; x++) { const dx = x - lx, dy = y - ly; if (dx * dx + dy * dy <= L * L + (hash(S ^ 0x1a4e, x, y) & 7)) wet(x, y); }
      }
    }
  }
  // A ROAD'S AMBUSH PLACE: banks close in on the road, with a gap in each side and things to hide behind beyond them
  // (on open ground only: water that lies there stays water)
  const A = CONTINENT.ambush, marsh = LAND_GROUNDS.indexOf('marsh'), rings = sitesIn(plan, rect);
  for (const r of roads) {
    // (a road whose stretch could not reach this chunk is never asked where its ambush place is: asking finds the roads round it)
    let close = false;
    for (let j = 0; j < r.x.length && !close; j += 4) close = r.x[j] >= x0 - 32 && r.y[j] >= y0 - 32 && r.x[j] <= x0 + N + 32 && r.y[j] <= y0 + N + 32;
    if (!close) continue;
    const { k, half: reachK, poor } = ambushOf(plan, r), ax = r.x[k], ay = r.y[k], far = reachK + A.reach + 3;
    if (poor) continue; // (no stretch of this road can hold one: the land is left as it is)
    if (ax < x0 - far || ay < y0 - far || ax > x0 + N + far || ay > y0 + N + far) continue;
    const k0 = Math.max(0, k - reachK), k1 = Math.min(r.x.length - 1, k + reachK);
    for (let y = y0 - 1; y <= y0 + N; y++) for (let x = x0 - 1; x <= x0 + N; x++) {
      // how far this tile is from that stretch of the road (as paved), and which tile of the stretch is nearest
      let d = 99, ni = k;
      for (let j = k0; j <= k1; j++) {
        const dx = Math.max(r.x[j] - W + 1 - x, 0, x - r.x[j]), dy = Math.max(r.y[j] - W + 1 - y, 0, y - r.y[j]), dd = Math.max(dx, dy);
        if (dd < d) { d = dd; ni = j; }
      }
      if (d > A.reach) continue;
      const i = at(x, y);
      if (gr[i] === SEA || base[i] !== T_FLOOR || rings.some((s) => x >= s.cx - s.hw && x < s.cx + s.hw && y >= s.cy - s.hh && y < s.cy + s.hh)) continue;
      keep[i] = 1;
      if (d === 2 || d === 3) { if (Math.abs(ni - k) > 1) base[i] = gr[i] === marsh ? T_POOL : T_WALL; }
      else if (d === 5 && (((x + 2 * y) % 5) + 5) % 5 === 0) {
        // (a thing to hide behind stands only where the ground all round it is open, as every single thing does)
        let free = true;
        for (let dy = -1; dy <= 1 && free; dy++) for (let dx = -1; dx <= 1; dx++) if (inside(x + dx, y + dy) && base[at(x + dx, y + dy)] !== T_FLOOR) { free = false; break; }
        if (free) base[i] = hash(S ^ 0xa3b, x, y) & 1 ? T_SOLID : T_LOW;
      }
    }
  }
  /** A road's tiles about a point of its line, and the tiles kept clear beside them (over a river the whole of it is road: a bridge, as wide as the road and its verges). */
  const pave = (px: number, py: number) => {
    for (let y = py - W + 1 - CL; y <= py + CL; y++) for (let x = px - W + 1 - CL; x <= px + CL; x++) {
      if (!inside(x, y)) continue;
      const i = at(x, y);
      keep[i] = 1;
      if (gr[i] === SEA) continue;
      if (x > px - W && x <= px && y > py - W && y <= py) base[i] = T_PATH;
      else if (base[i] === T_POOL) base[i] = T_PATH;
      else if (base[i] !== T_PATH) base[i] = T_FLOOR;
    }
  };
  for (const r of roads) {
    for (let k = 0; k < r.x.length; k++) { const px = r.x[k], py = r.y[k]; if (px >= x0 - 3 && py >= y0 - 3 && px <= x0 + N + 3 && py <= y0 + N + 3) pave(px, py); }
  }
  const crossing = LAND_GROUNDS.indexOf('crossing');
  for (const s of sitesIn(plan, rect)) {
    const f = footOf(o, plan, s.node);
    // a river crossing's river, from the ring's edge in to the place's own ground on both sides, and wider where they meet
    if (s.ground === crossing && s.node !== plan.tower) {
      const rows = riverRows(s, !!settlementAt(o, s.node));
      for (const [xa, xb, pool] of [[s.cx - s.hw, f.x - 1, f.x - 3], [f.x + f.w, s.cx + s.hw - 1, f.x + f.w]] as const) {
        for (let x = Math.max(xa, x0 - 1); x <= Math.min(xb, x0 + N); x++) {
          const wide = x >= pool && x < pool + 3;
          for (let y = Math.max(wide ? rows.poolFrom : rows.from, y0 - 1); y <= Math.min(wide ? rows.poolTo : rows.to, y0 + N); y++) wet(x, y);
        }
      }
    }
    // the lanes from its gates out to its ring
    for (const g of s.gates) {
      const l = laneOf(s, g, f);
      for (let y = Math.max(l.y - CL, y0 - 1); y < Math.min(l.y + l.h + CL, y0 + N + 1); y++) for (let x = Math.max(l.x - CL, x0 - 1); x < Math.min(l.x + l.w + CL, x0 + N + 1); x++) {
        const i = at(x, y);
        keep[i] = 1;
        if (x >= l.x && x < l.x + l.w && y >= l.y && y < l.y + l.h) base[i] = T_PATH;
      }
    }
    // the place's own ground: left bare here (what stands on it is laid over the land by whoever lays the party's map: src/sim/nodes.ts builds it)
    for (let y = Math.max(f.y - 1, y0 - 1); y < Math.min(f.y + f.h + 1, y0 + N + 1); y++) for (let x = Math.max(f.x - 1, x0 - 1); x < Math.min(f.x + f.w + 1, x0 + N + 1); x++) {
      const i = at(x, y), own = x >= f.x && x < f.x + f.w && y >= f.y && y < f.y + f.h;
      keep[i] = 1;
      if (own) base[i] = T_FLOOR;
    }
  }

  const tiles = base.slice(), PC = CONTINENT.patchCell, BC = CONTINENT.blobCell;
  /** Is every tile of a rectangle, and the tile round it, open ground that nothing has claimed? */
  const open = (bx: number, by: number, bw: number, bh: number): boolean => {
    for (let y = by - 1; y <= by + bh; y++) for (let x = bx - 1; x <= bx + bw; x++) { const i = at(x, y); if (tiles[i] !== T_FLOOR || keep[i]) return false; }
    return true;
  };
  // CRAGS: a wall of rock, a line of thick wood, a hedge, a mere: one at most in each square of the land, two tiles thick
  for (let qy = y0; qy < y0 + N; qy += PC) for (let qx = x0; qx < x0 + N; qx += PC) {
    const g = gr[at(qx + (PC >> 1), qy + (PC >> 1))];
    if (g === SEA) continue;
    const cr = CRAGS[g];
    if (!cr) continue;
    const h = hash(S ^ 0xc4a6, qx, qy);
    if ((h & 1023) >= cr.share) continue;
    const len = cr.len[0] + ((h >>> 10) % (cr.len[1] - cr.len[0] + 1)), flat = (h >>> 16) & 1;
    const bw = flat ? len : 2, bh = flat ? 2 : len;
    const bx = qx + 1 + ((h >>> 17) % (PC - 1 - bw)), by = qy + 1 + ((h >>> 24) % (PC - 1 - bh));
    if (!open(bx, by, bw, bh)) continue;
    for (let y = by; y < by + bh; y++) for (let x = bx; x < bx + bw; x++) tiles[at(x, y)] = cr.water ? T_POOL : T_WALL;
  }
  // BLOBS: a pool, a clump of rock or a thicket, one at most in each square of the land, only where the ground it
  // needs and a tile round it are open (a square of blobs never straddles two chunks: a chunk is a whole number of them)
  for (let qy = y0; qy < y0 + N; qy += BC) for (let qx = x0; qx < x0 + N; qx += BC) {
    const h = hash(S ^ 0xb10b, qx, qy), g = gr[at(qx + (BC >> 1), qy + (BC >> 1))];
    if (g === SEA) continue;
    const st = STREW[g], roll = h & 1023;
    const kind = roll < st.pool ? T_POOL : roll < st.pool + st.rock + st.thicket ? T_WALL : -1;
    if (kind < 0) continue;
    const bw = 2 + ((h >>> 10) & 1), bh = 2 + ((h >>> 11) & 1);
    const bx = qx + 1 + ((h >>> 12) % (BC - 1 - bw)), by = qy + 1 + ((h >>> 20) % (BC - 1 - bh));
    if (!open(bx, by, bw, bh)) continue;
    for (let y = by; y < by + bh; y++) for (let x = bx; x < bx + bw; x++) tiles[at(x, y)] = kind;
  }
  // PATCHES of a ground's second look (fields, flowers, glades, snow): up to two in each square of the land
  for (let qy = y0; qy < y0 + N; qy += PC) for (let qx = x0; qx < x0 + N; qx += PC) for (let n = 0; n < 2; n++) {
    const h = hash(S ^ (0x51a7 + n), qx, qy), g = gr[at(qx + (PC >> 1), qy + (PC >> 1))];
    if (g === SEA) continue;
    const st = STREW[g];
    if ((h & 1023) >= st.patch) continue;
    const span = st.size[1] - st.size[0] + 1, pw = Math.min(PC - 2, st.size[0] + ((h >>> 10) % span)), ph = Math.min(PC - 2, st.size[0] + ((h >>> 14) % span));
    const px = qx + 1 + ((h >>> 18) % (PC - 1 - pw)), py = qy + 1 + ((h >>> 24) % (PC - 1 - ph));
    for (let y = py; y < py + ph; y++) for (let x = px; x < px + pw; x++) {
      const i = at(x, y);
      if (tiles[i] === T_FLOOR && !keep[i] && gr[i] === g) tiles[i] = T_ALT;
    }
  }
  // SINGLE THINGS: a tree or a low thing, only where all nine tiles are open ground, and never beside another
  const line = (x: number, y: number): number => { const g = gr[at(x, y)]; return g === SEA ? 0 : STREW[g].cut; };
  const single = new Uint8Array(P * P);
  for (let y = y0; y < y0 + N; y++) for (let x = x0; x < x0 + N; x++) {
    const i = at(x, y);
    if (keep[i] || tiles[i] !== T_FLOOR) continue;
    const d = hash(S ^ 0x7ee5, x, y) >>> 8;
    if (d >= line(x, y)) continue;
    let stands = true;
    for (let dy = -1; dy <= 1 && stands; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      const j = at(x + dx, y + dy);
      if ((tiles[j] !== T_FLOOR && !single[j]) || keep[j]) { stands = false; break; }
      const dn = hash(S ^ 0x7ee5, x + dx, y + dy) >>> 8;
      if (dn < line(x + dx, y + dy) && (dn < d || (dn === d && (dy < 0 || (dy === 0 && dx < 0))))) { stands = false; break; }
    }
    if (!stands) continue;
    single[i] = 1;
    tiles[i] = (hash(S ^ 0x10e, x, y) & 1023) < STREW[gr[i]].treeShare ? T_SOLID : T_LOW;
  }

  // (a thing that stands as tall as a tree is drawn as one: a picture of its ground's own)
  const props: Prop[] = [];
  const out = new Uint8Array(N * N), og = new Uint8Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = x + 1 + (y + 1) * P;
    out[x + y * N] = tiles[i]; og[x + y * N] = gr[i];
    if (tiles[i] === T_SOLID) props.push({ id: ids.next(), kind: 'decor', x: (x0 + x) * TILE + TILE / 2, y: (y0 + y) * TILE + TILE / 2, look: `ground_${LAND_GROUNDS[gr[i]]}` });
  }
  return { cx, cy, tiles: out, ground: og, props, key: chunkKey(o, plan, cx, cy), used: 0 };
}

/** A fingerprint of what a chunk IS (its tiles, its grounds, where its things stand): never the numbers its things were given. */
export function chunkPrint(c: Chunk): number {
  let h = 0x811c9dc5;
  const eat = (v: number) => { h = Math.imul(h ^ (v & 0xffff), 0x01000193); };
  for (let i = 0; i < c.tiles.length; i++) eat(c.tiles[i] | (c.ground[i] << 8));
  for (const p of c.props) { eat(p.x / (TILE / 2)); eat(p.y / (TILE / 2)); }
  return h >>> 0;
}

// ------------------------------------------------------------------ the chunks kept
/** The chunks of one world's land that are made, by where they lie. Never saved. */
export interface Land { plan: Plan; chunks: Map<number, Chunk>; tick: number; made: number }
const lands = new WeakMap<Plan, Land>();
export function landOf(plan: Plan): Land {
  let l = lands.get(plan);
  if (!l) { l = { plan, chunks: new Map(), tick: 0, made: 0 }; lands.set(plan, l); }
  return l;
}
const spot = (cx: number, cy: number): number => (cx + 2048) * 4096 + (cy + 2048);

/** The chunk at (cx, cy): the one kept, if what stands on the places near it has not changed since; else made now. */
export function chunkAt(o: Overworld, land: Land, cx: number, cy: number, ids: { next: () => number }): Chunk {
  const k = spot(cx, cy);
  let c = land.chunks.get(k);
  if (!c || (c.key !== '' && c.key !== chunkKey(o, land.plan, cx, cy))) { c = makeChunk(o, land.plan, cx, cy, ids); land.chunks.set(k, c); land.made++; }
  c.used = ++land.tick;
  return c;
}
/** Is the chunk at (cx, cy) made, and still good for what stands near it? (So that the chunks ahead of the party can be made one at a time: src/sim/window.ts.) */
export function hasChunk(o: Overworld, land: Land, cx: number, cy: number): boolean {
  const c = land.chunks.get(spot(cx, cy));
  return !!c && (c.key === '' || c.key === chunkKey(o, land.plan, cx, cy));
}
/** A number for a chunk by where it lies: for what a life remembers of it (src/sim/wildland.ts). */
export const chunkSpot = (cx: number, cy: number): number => spot(cx, cy);
/** Forget the chunks used longest ago, down to what may be kept (never one of the `keepers`: the party's own window). */
export function trimLand(land: Land, keepers: ReadonlySet<Chunk>): void {
  const over = land.chunks.size - CONTINENT.cache;
  if (over <= 0) return;
  const old = [...land.chunks.entries()].filter(([, c]) => !keepers.has(c)).sort((p, q) => p[1].used - q[1].used);
  for (let i = 0; i < over && i < old.length; i++) land.chunks.delete(old[i][0]);
}

/**
 * THE RULES' MAP: the square of chunks round the chunk (wx, wy), laid out as one field of tiles. Its top left tile is
 * (ox, oy) of the land. The chunks themselves are kept by `land`; this copies their tiles, so that what stands on a
 * place can be laid over them without touching the land beneath.
 */
export interface LandMap { ox: number; oy: number; w: number; h: number; tiles: Uint8Array; ground: Uint8Array; chunks: Chunk[] }
export function layLand(o: Overworld, land: Land, wx: number, wy: number, ids: { next: () => number }): LandMap {
  const K = CONTINENT.window, half = K >> 1;
  return layRect(o, land, wx - half, wy - half, K, K, ids);
}
/** The same for any rectangle of chunks (its corner chunk, and how many across and down). The game only ever lays the party's own square; a test or a tool may lay the length of a road. */
export function layRect(o: Overworld, land: Land, cx0: number, cy0: number, kw: number, kh: number, ids: { next: () => number }): LandMap {
  const w = kw * N, h = kh * N;
  const tiles = new Uint8Array(w * h), ground = new Uint8Array(w * h), chunks: Chunk[] = [];
  for (let j = 0; j < kh; j++) for (let i = 0; i < kw; i++) {
    const c = chunkAt(o, land, cx0 + i, cy0 + j, ids);
    chunks.push(c);
    for (let y = 0; y < N; y++) {
      const to = i * N + (j * N + y) * w;
      tiles.set(c.tiles.subarray(y * N, y * N + N), to);
      ground.set(c.ground.subarray(y * N, y * N + N), to);
    }
  }
  trimLand(land, new Set(chunks));
  return { ox: cx0 * N, oy: cy0 * N, w, h, tiles, ground, chunks };
}
