// THE PLAN OF THE LAND (the continuous world, piece 1; docs/OVERWORLD_CONTINUOUS.md, section 5, decision 1).
//
// The world's rules live on the graph of places (`Overworld`). This file sets that graph down as geography: where each
// place lies in tiles, where its gates are, how each road curves from one place to the next, which ground each stretch
// of land is. NOTHING HERE IS A RULE OF THE WORLD, AND NOTHING HERE IS SAVED:
//
//  - it READS the graph (the places, the roads between them, what stands on each place now) and writes nothing to it;
//  - it has dice of its own (`hash`, from the world's seed): it never touches the world's dice, so a world's history,
//    its soak and its fingerprints are the same whether or not its land is ever laid out (tests/continent.test.ts);
//  - it is worked out afresh each session, and kept beside the world's list of places while the game runs.
//
// EVERY SUM IS IN WHOLE NUMBERS (no sine and no power; a square root only where it is rounded), so the same seed gives the same land to the last
// tile on every machine: a seed is shared, and the tests run on GitHub's Linux as well as here.
//
// The lower layers never learn that a land exists: nothing in the graph, the clock, the settlements or the economy
// imports this file.

import { CONTINENT, LAND_GROUNDS, SEA } from '../data/continent';
import { PLACES } from '../data/overworld';
import { roadsOf, settlementAt, towerOf, type Overworld } from './overworld';

// ------------------------------------------------------------------ the land's own dice
/** A whole number from 0 to 2^32 - 1 for a spot of the land: the same for the same seed and spot, everywhere. */
export function hash(seed: number, x: number, y: number): number {
  let h = (seed ^ Math.imul(x | 0, 0x27d4eb2f) ^ Math.imul(y | 0, 0x165667b1)) | 0;
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}
/**
 * Smooth noise, 0 to 255: a value at every `cell`th tile, and between them the four nearest blended by how near each
 * is. Whole numbers only.
 */
export function noise(seed: number, x: number, y: number, cell: number): number {
  const gx = Math.floor(x / cell), gy = Math.floor(y / cell), fx = x - gx * cell, fy = y - gy * cell;
  const a = hash(seed, gx, gy) & 255, b = hash(seed, gx + 1, gy) & 255, c = hash(seed, gx, gy + 1) & 255, d = hash(seed, gx + 1, gy + 1) & 255;
  return Math.floor((a * (cell - fx) * (cell - fy) + b * fx * (cell - fy) + c * (cell - fx) * fy + d * fx * fy) / (cell * cell));
}

// ------------------------------------------------------------------ the shapes
export type Side = 'n' | 'e' | 's' | 'w';
/**
 * A road's way out of a place: which place it leads to, the side of the place it leaves by, how far along that side
 * from its middle (`off`, in tiles), and the first tile outside the place's ring (`ax`, `ay`), where the road begins.
 */
export interface LandGate { to: number; side: Side; off: number; ax: number; ay: number }
/** A place on the land: its middle tile, half the width and height of the ring of room kept for it, its ground (a number of LAND_GROUNDS), and its gates. */
export interface Site { node: number; cx: number; cy: number; hw: number; hh: number; ground: number; gates: LandGate[] }
/**
 * A road from ring to ring (from the place of the lower number, `a`, to the other): every tile of its middle line in
 * order (`x`, `y`), and how far along it each lies, in thousandths of a tile (`at`).
 */
export interface RoadLine { a: number; b: number; x: Int32Array; y: Int32Array; at: Int32Array; /** its ambush place, once asked for (`ambushOf`): -1 until then */ ambush: number; half: number; poor: boolean }
/**
 * A river's arm, from the edge of a river crossing's ring (`from`) out to the sea, or up to the lake it springs from
 * (`to`; `lake`: that lake's reach in tiles, 0 for the sea). `line`: every tile of its middle, once found.
 */
export interface River { node: number; from: [number, number]; to: [number, number]; side: 'e' | 'w'; lake: number; box: Rect; line?: { x: Int32Array; y: Int32Array } }
/** A rectangle of tiles: its top left corner, its width and its height. */
export interface Rect { x: number; y: number; w: number; h: number }
/** The plan of a world's land. `w`, `h`: its size in tiles, sea and all. */
export interface Plan {
  seed: number; w: number; h: number;
  sites: Site[];
  /** every road of the graph, by `roadKey`: where it may run (so that only the roads near the party are ever found), and its line once found */
  roads: Map<number, { a: number; b: number; box: Rect; line?: RoadLine }>;
  /** the rivers: two arms for each river crossing (one down to the sea, one up to its spring), found like the roads */
  rivers: River[];
  tower: number;
  /** how many roads the graph had when this was made (a plan is made again if that ever changes) */
  edges: number;
}

const plans = new WeakMap<object, Plan>();
export const roadKey = (a: number, b: number): number => Math.min(a, b) * 4096 + Math.max(a, b);

/** Half the width and height of the room kept for a place: a city's, and a little more (the Tower never grows). */
function ringOf(tower: boolean): { hw: number; hh: number } {
  const [w, h] = tower ? PLACES.towerSize : PLACES.size[PLACES.size.length - 1];
  return { hw: Math.ceil(w / 2) + CONTINENT.ringPad, hh: Math.ceil(h / 2) + CONTINENT.ringPad };
}

/**
 * The plan of this world's land, made the first time it is asked for and kept while the game runs (beside the world's
 * list of places, which never changes once a world is made).
 */
export function planOf(o: Overworld): Plan {
  let p = plans.get(o.nodes);
  if (!p || p.sites.length !== o.nodes.length || p.edges !== o.edges.length) { p = makePlan(o); plans.set(o.nodes, p); }
  return p;
}

function makePlan(o: Overworld): Plan {
  const C = CONTINENT, tower = towerOf(o), seed = hash(o.seed | 0, 0x1a2d, 0x7c0f) | 0;
  // each place where the world's map has it, in tiles
  const sites: Site[] = o.nodes.map((n) => ({ node: n.id, cx: Math.round(n.x * C.scale), cy: Math.round(n.y * C.scale), ...ringOf(n.id === tower), ground: Math.max(0, LAND_GROUNDS.indexOf(n.ground)), gates: [] }));
  // two rings never touch, and a road passes between them: places too near are nudged apart, each half the way
  for (let round = 0; round < 60; round++) {
    let moved = false;
    for (let i = 0; i < sites.length; i++) for (let j = i + 1; j < sites.length; j++) {
      const a = sites[i], b = sites[j], dx = b.cx - a.cx, dy = b.cy - a.cy;
      const px = a.hw + b.hw + C.ringGap - Math.abs(dx), py = a.hh + b.hh + C.ringGap - Math.abs(dy);
      if (px <= 0 || py <= 0) continue;
      moved = true;
      if (px <= py) { const s = dx >= 0 ? 1 : -1, half = px >> 1; a.cx -= s * half; b.cx += s * (px - half); }
      else { const s = dy >= 0 ? 1 : -1, half = py >> 1; a.cy -= s * half; b.cy += s * (py - half); }
    }
    if (!moved) break;
  }
  // the land begins `margin` tiles beyond the outermost ring
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const s of sites) { x0 = Math.min(x0, s.cx - s.hw); y0 = Math.min(y0, s.cy - s.hh); x1 = Math.max(x1, s.cx + s.hw); y1 = Math.max(y1, s.cy + s.hh); }
  if (!sites.length) { x0 = y0 = 0; x1 = y1 = 1; }
  for (const s of sites) { s.cx += C.margin - x0; s.cy += C.margin - y0; }
  const w = x1 - x0 + 2 * C.margin, h = y1 - y0 + 2 * C.margin;

  // THE GATES: one for each road, on the side that faces where it leads; several on a side are spread about its middle
  for (const s of sites) {
    const sides: Record<Side, { to: number; along: number }[]> = { n: [], e: [], s: [], w: [] };
    for (const r of roadsOf(o, s.node)) {
      const m = sites[r.to];
      if (!m) continue;
      const dx = m.cx - s.cx, dy = m.cy - s.cy;
      const side: Side = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'e' : 'w') : dy > 0 ? 's' : 'n';
      sides[side].push({ to: r.to, along: side === 'n' || side === 's' ? m.cx : m.cy });
    }
    for (const side of ['n', 'e', 's', 'w'] as const) {
      const list = sides[side].sort((p, q) => p.along - q.along || p.to - q.to), flat = side === 'n' || side === 's';
      const spread = flat ? C.gateSpread.ns : C.gateSpread.ew;
      list.forEach((g, i) => {
        let off = Math.round((spread * (i + 1)) / (list.length + 1)) - (spread >> 1);
        if (s.node === tower && side === 'n' && Math.abs(off) < 8) off = i % 2 ? -C.towerGate : C.towerGate; // (the Tower's own gate has the middle of its north side)
        s.gates.push({ to: g.to, side, off, ax: side === 'w' ? s.cx - s.hw - 1 : side === 'e' ? s.cx + s.hw : s.cx + off, ay: side === 'n' ? s.cy - s.hh - 1 : side === 's' ? s.cy + s.hh : s.cy + off });
      });
    }
  }

  // every road: where it may run (found only when the party comes near: `roadLine`)
  const roads: Plan['roads'] = new Map();
  const R = C.road, pad = R.reach * R.cell + R.lead + 4;
  for (const e of o.edges) {
    const ga = sites[e.a]?.gates.find((g) => g.to === e.b), gb = sites[e.b]?.gates.find((g) => g.to === e.a);
    if (!ga || !gb) continue;
    const bx = Math.min(ga.ax, gb.ax) - pad, by = Math.min(ga.ay, gb.ay) - pad;
    roads.set(roadKey(e.a, e.b), { a: Math.min(e.a, e.b), b: Math.max(e.a, e.b), box: { x: bx, y: by, w: Math.max(ga.ax, gb.ax) + pad - bx + 1, h: Math.max(ga.ay, gb.ay) + pad - by + 1 } });
  }
  const plan: Plan = { seed, w, h, sites, roads, rivers: [], tower, edges: o.edges.length };
  layRivers(plan);
  return plan;
}

// ------------------------------------------------------------------ what stands on a place now
/**
 * The ground a place takes up now: by what stands there (a wild place, a settlement of its tier, the Tower's court),
 * about its middle tile. It follows the world's state, and nothing outside the place's ring ever depends on it.
 */
export function footOf(o: Overworld, plan: Plan, node: number): Rect {
  const s = plan.sites[node], st = settlementAt(o, node);
  const [w, h] = node === plan.tower ? PLACES.towerSize : PLACES.size[Math.max(0, Math.min(PLACES.size.length - 1, st ? st.tier : 0))];
  return { x: s.cx - (w >> 1), y: s.cy - (h >> 1), w, h };
}
/** The tile of a gate in the edge of a place's ground, as a place of that size has it (in the place's own tiles: 0, 0 is its top left corner). */
export function gateTile(g: LandGate, w: number, h: number): { tx: number; ty: number } {
  const cx = w >> 1, cy = h >> 1;
  return { tx: g.side === 'w' ? 0 : g.side === 'e' ? w - 1 : cx + g.off, ty: g.side === 'n' ? 0 : g.side === 's' ? h - 1 : cy + g.off };
}
/**
 * The lane from a place's gate out to the edge of its ring, where the road begins: straight, as wide as a road. A
 * rectangle of tiles. (It is as long as the place is small: a hamlet's lanes are the room a city would fill.)
 */
export function laneOf(s: Site, g: LandGate, foot: Rect): Rect {
  const W = CONTINENT.roadWide;
  if (g.side === 'n') return { x: s.cx + g.off - W + 1, y: s.cy - s.hh, w: W, h: foot.y - (s.cy - s.hh) + 1 };
  if (g.side === 's') return { x: s.cx + g.off - W + 1, y: foot.y + foot.h - 1, w: W, h: s.cy + s.hh - (foot.y + foot.h - 1) };
  if (g.side === 'w') return { x: s.cx - s.hw, y: s.cy + g.off - W + 1, w: foot.x - (s.cx - s.hw) + 1, h: W };
  return { x: foot.x + foot.w - 1, y: s.cy + g.off - W + 1, w: s.cx + s.hw - (foot.x + foot.w - 1), h: W };
}

// ------------------------------------------------------------------ which ground, and the sea
/** Is this tile sea? Beyond the land's edge everything is; the shore is ragged. */
export function seaAt(plan: Plan, x: number, y: number): boolean {
  const d = Math.min(x, y, plan.w - 1 - x, plan.h - 1 - y);
  if (d < CONTINENT.coast) return true;
  if (d >= CONTINENT.coast + CONTINENT.shore) return false;
  return d < CONTINENT.coast + ((noise(plan.seed ^ 0x5ea5, x, y, 16) * CONTINENT.shore) >> 8);
}
/** The places whose ground could reach a square of the land: the nearest few. For `groundAt`, so that it need not look at every place for every tile. */
export function sitesNear(plan: Plan, x: number, y: number, r: number): Site[] {
  let best = Infinity;
  const d = plan.sites.map((s) => { const dx = s.cx - x, dy = s.cy - y, q = dx * dx + dy * dy; if (q < best) best = q; return q; });
  // (a place can be the nearest to some tile of the square only if it is no further from the square's middle than the nearest one and twice the square's reach)
  const lim = Math.floor(Math.sqrt(best)) + 1 + 2 * (r + CONTINENT.ragged);
  return plan.sites.filter((_, i) => d[i] <= lim * lim);
}
/**
 * Which ground a tile of the land is (a number of LAND_GROUNDS): its place's own inside a place's ring, and beyond
 * that the nearest place's, with a ragged border.
 */
export function groundAt(plan: Plan, x: number, y: number, near: readonly Site[] = plan.sites): number {
  const R = CONTINENT.ragged, G = CONTINENT.raggedGrain;
  let best = -1, bd = Infinity;
  for (const s of near) if (x >= s.cx - s.hw && x < s.cx + s.hw && y >= s.cy - s.hh && y < s.cy + s.hh) return s.ground;
  const wx = x + (((noise(plan.seed ^ 0x9b1, x, y, G) - 128) * R) >> 7), wy = y + (((noise(plan.seed ^ 0x3c7, x, y, G) - 128) * R) >> 7);
  for (const s of near) { const dx = s.cx - wx, dy = s.cy - wy, d = dx * dx + dy * dy; if (d < bd) { bd = d; best = s.ground; } }
  return best < 0 ? SEA : best;
}

// ------------------------------------------------------------------ finding a way over the land
/** How a way is found: over a grid of `cell` tiles, `clear` tiles wide of every ring, dearer against the land's grain (`wander`, `grain`), no further than `reach` cells beyond its two ends; `sea`: it may run out into the sea. */
interface WayRule { cell: number; clear: number; wander: number; grain: number; reach: number; sea: boolean; salt: number }

/**
 * The cheapest way from one tile to another over a coarse grid, round every ring: its corners in tiles times 16, the
 * start first (x, y, x, y, ...). Null if there is none within reach.
 */
function findWay(plan: Plan, from: readonly [number, number], to: readonly [number, number], R: WayRule): number[] | null {
  const C = R.cell;
  // the grid it is searched over: the two ends and `reach` cells more
  const cx0 = Math.floor(Math.min(from[0], to[0]) / C) - R.reach, cy0 = Math.floor(Math.min(from[1], to[1]) / C) - R.reach;
  const cw = Math.floor(Math.max(from[0], to[0]) / C) + R.reach - cx0 + 1, ch = Math.floor(Math.max(from[1], to[1]) / C) + R.reach - cy0 + 1;
  const edge = R.sea ? 2 : CONTINENT.coast + CONTINENT.shore + 4;
  // (only the rings this grid can touch are ever asked about)
  const rings = plan.sites.filter((s) => s.cx + s.hw + R.clear > cx0 * C && s.cx - s.hw - R.clear < (cx0 + cw) * C && s.cy + s.hh + R.clear > cy0 * C && s.cy - s.hh - R.clear < (cy0 + ch) * C);
  const shutAt = new Int8Array(cw * ch).fill(-1);
  const shut = (gx: number, gy: number): boolean => {
    const i = gx + gy * cw;
    if (shutAt[i] >= 0) return shutAt[i] === 1;
    const x = (gx + cx0) * C + (C >> 1), y = (gy + cy0) * C + (C >> 1);
    let s = x < edge || y < edge || x >= plan.w - edge || y >= plan.h - edge;
    if (!s) for (const r of rings) if (x >= r.cx - r.hw - R.clear && x < r.cx + r.hw + R.clear && y >= r.cy - r.hh - R.clear && y < r.cy + r.hh + R.clear) { s = true; break; }
    shutAt[i] = s ? 1 : 0;
    return s;
  };
  const start = Math.floor(from[0] / C) - cx0 + (Math.floor(from[1] / C) - cy0) * cw, goal = Math.floor(to[0] / C) - cx0 + (Math.floor(to[1] / C) - cy0) * cw;
  const gxOf = (i: number) => i % cw, gyOf = (i: number) => (i - (i % cw)) / cw;
  const cost = new Int32Array(cw * ch).fill(-1), prev = new Int32Array(cw * ch).fill(-1), done = new Uint8Array(cw * ch);
  // a heap of (what it has cost so far and at least will, the cell), the cheapest first
  const heap: number[] = [];
  const push = (f: number, i: number) => { let k = heap.length; heap.push(f, i); while (k > 0) { const p = ((k >> 1) - 1) & ~1; if (heap[p] <= heap[k]) break; const t0 = heap[p], t1 = heap[p + 1]; heap[p] = heap[k]; heap[p + 1] = heap[k + 1]; heap[k] = t0; heap[k + 1] = t1; k = p; } };
  const pop = (): number => {
    const top = heap[1], lf = heap.pop()!, lk = heap.pop()!;
    if (heap.length) {
      heap[0] = lk; heap[1] = lf;
      for (let k = 0; ;) {
        const l = 2 * k + 2, r = l + 2; let m = k;
        if (l < heap.length && heap[l] < heap[m]) m = l;
        if (r < heap.length && heap[r] < heap[m]) m = r;
        if (m === k) break;
        const t0 = heap[m], t1 = heap[m + 1]; heap[m] = heap[k]; heap[m + 1] = heap[k + 1]; heap[k] = t0; heap[k + 1] = t1; k = m;
      }
    }
    return top;
  };
  const guess = (i: number) => { const dx = Math.abs(gxOf(i) - gxOf(goal)), dy = Math.abs(gyOf(i) - gyOf(goal)); return (10 * Math.max(dx, dy) + 4 * Math.min(dx, dy)) * 32; };
  cost[start] = 0; push(guess(start), start);
  let found = false;
  while (heap.length) {
    const i = pop();
    if (done[i]) continue;
    done[i] = 1;
    if (i === goal) { found = true; break; }
    const x = gxOf(i), y = gyOf(i);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= cw || ny >= ch) continue;
      const ni = nx + ny * cw;
      if (done[ni] || (ni !== goal && shut(nx, ny))) continue;
      if (dx && dy && (shut(nx, y) || shut(x, ny))) continue; // (never between two corners)
      // (the land's grain: two sizes of it, and squared, so that the dear ground is a few hills to go round and the rest is easy)
      const grain = (noise(plan.seed ^ R.salt, nx + cx0, ny + cy0, R.grain) + noise(plan.seed ^ (R.salt * 3 + 1), nx + cx0, ny + cy0, R.grain >> 1)) >> 1;
      const c = cost[i] + (dx && dy ? 14 : 10) * (32 + ((32 * R.wander * grain * grain) >> 16));
      if (cost[ni] >= 0 && cost[ni] <= c) continue;
      cost[ni] = c; prev[ni] = i; push(c + guess(ni), ni);
    }
  }
  if (!found) return null;
  const cells: number[] = [];
  for (let i = goal; i >= 0; i = prev[i]) { cells.push(i); if (i === start) break; }
  const pts: number[] = [];
  for (let k = cells.length - 1; k >= 0; k--) pts.push(((gxOf(cells[k]) + cx0) * C + (C >> 1)) * 16, ((gyOf(cells[k]) + cy0) * C + (C >> 1)) * 16);
  return pts;
}

/** Corners (tiles times 16) into a line of tiles: its corners rounded twice (each cut a quarter of the way along both its sides; the two ends stay), then every tile from corner to corner, each a step from the last. */
function traceLine(corners: number[]): { x: Int32Array; y: Int32Array } {
  let pts = corners;
  for (let round = 0; round < 2; round++) {
    const next: number[] = [pts[0], pts[1]];
    for (let k = 0; k + 3 < pts.length; k += 2) {
      const x0 = pts[k], y0 = pts[k + 1], x1 = pts[k + 2], y1 = pts[k + 3];
      next.push((3 * x0 + x1) >> 2, (3 * y0 + y1) >> 2, (x0 + 3 * x1) >> 2, (y0 + 3 * y1) >> 2);
    }
    next.push(pts[pts.length - 2], pts[pts.length - 1]);
    pts = next;
  }
  const xs: number[] = [], ys: number[] = [];
  const put = (x: number, y: number) => { const n = xs.length; if (!n || xs[n - 1] !== x || ys[n - 1] !== y) { xs.push(x); ys.push(y); } };
  for (let k = 0; k + 3 < pts.length; k += 2) {
    let x = (pts[k] + 8) >> 4, y = (pts[k + 1] + 8) >> 4;
    const x1 = (pts[k + 2] + 8) >> 4, y1 = (pts[k + 3] + 8) >> 4, dx = Math.abs(x1 - x), dy = Math.abs(y1 - y), sx = x < x1 ? 1 : -1, sy = y < y1 ? 1 : -1;
    let err = dx - dy;
    for (;;) {
      put(x, y);
      if (x === x1 && y === y1) break;
      const e2 = 2 * err;
      if (e2 > -dy) { err -= dy; x += sx; }
      if (e2 < dx) { err += dx; y += sy; }
    }
  }
  return { x: Int32Array.from(xs), y: Int32Array.from(ys) };
}

// ------------------------------------------------------------------ a road's way
/**
 * The line of the road between two places, found the first time it is asked for. From the lower-numbered place's
 * gate to the other's: out of its ring straight, then by the cheapest way over a coarse grid (round every other
 * ring; dearer against the land's grain, so that it curves), its corners rounded.
 */
export function roadLine(plan: Plan, a: number, b: number): RoadLine | null {
  const road = plan.roads.get(roadKey(a, b));
  if (!road) return null;
  return (road.line ??= findRoad(plan, road.a, road.b));
}

function findRoad(plan: Plan, a: number, b: number): RoadLine {
  const R = CONTINENT.road, sa = plan.sites[a], sb = plan.sites[b];
  const ga = sa.gates.find((g) => g.to === b)!, gb = sb.gates.find((g) => g.to === a)!;
  const out = (g: LandGate, k: number): [number, number] => [g.ax + (g.side === 'e' ? k : g.side === 'w' ? -k : 0), g.ay + (g.side === 's' ? k : g.side === 'n' ? -k : 0)];
  const la = out(ga, R.lead), lb = out(gb, R.lead);
  const rule: WayRule = { cell: R.cell, clear: R.clear, wander: R.wander, grain: R.grain, reach: R.reach, sea: false, salt: 0x40ad };
  // (a way there always is, between two rings that do not touch: were it ever not found within reach, it is looked for twice as far)
  const mid = findWay(plan, la, lb, rule) ?? findWay(plan, la, lb, { ...rule, reach: R.reach * 3 }) ?? [];
  const { x, y } = traceLine([ga.ax * 16, ga.ay * 16, la[0] * 16, la[1] * 16, ...mid, lb[0] * 16, lb[1] * 16, gb.ax * 16, gb.ay * 16]);
  const at = new Int32Array(x.length);
  for (let k = 1; k < x.length; k++) at[k] = at[k - 1] + (x[k] !== x[k - 1] && y[k] !== y[k - 1] ? 1414 : 1000);
  return { a, b, x, y, at, ambush: -1, half: 0, poor: false };
}

/**
 * WHERE A ROAD'S AMBUSH PLACE IS (the plan's piece 1: "at least one on every road"): a stretch of its line, as near
 * its middle as may be, clear of every ring, of every river and of every other road. The land is shaped there
 * (src/sim/chunks.ts): banks, rock or thick wood close in on the road from both sides, with a way round behind them.
 * `half`: how many tiles of road it runs to each side of its middle tile `k` (shorter on a short road). `poor`: no
 * stretch of this road is clear (two places that nearly touch, a road beside a river all its way): its middle, as it is.
 */
export function ambushOf(plan: Plan, line: RoadLine): { k: number; half: number; poor: boolean } {
  if (line.ambush >= 0) return { k: line.ambush, half: line.half, poor: line.poor };
  const A = CONTINENT.ambush, n = line.x.length, far = A.reach + 1;
  const clear = new Uint8Array(n).fill(1);
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let k = 0; k < n; k++) {
    const x = line.x[k], y = line.y[k];
    x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
    for (const s of plan.sites) if (x >= s.cx - s.hw - A.ring && x < s.cx + s.hw + A.ring && y >= s.cy - s.hh - A.ring && y < s.cy + s.hh + A.ring) { clear[k] = 0; break; }
  }
  const box = { x: x0 - far, y: y0 - far, w: x1 - x0 + 2 * far + 1, h: y1 - y0 + 2 * far + 1 };
  const mark = (px: Int32Array, py: Int32Array) => {
    for (let i = 0; i < px.length; i++) {
      const x = px[i], y = py[i];
      if (x < box.x || y < box.y || x >= box.x + box.w || y >= box.y + box.h) continue;
      for (let k = 0; k < n; k++) if (clear[k] && Math.abs(line.x[k] - x) <= far && Math.abs(line.y[k] - y) <= far) clear[k] = 0;
    }
  };
  for (const rv of riversIn(plan, box)) mark(rv.x, rv.y);
  for (const other of roadsIn(plan, box)) if (other !== line) mark(other.x, other.y);
  const sum = new Int32Array(n + 1);
  for (let k = 0; k < n; k++) sum[k + 1] = sum[k] + clear[k];
  const mid = n >> 1, start = mid + Math.trunc((((hash(plan.seed ^ 0xa3b5, line.a, line.b) % 21) - 10) * n) / 100);
  let found = false;
  line.ambush = Math.max(0, Math.min(n - 1, mid)); line.half = A.least; line.poor = true;
  for (let half = A.half; half >= A.least && !found; half--) {
    const ok = (k: number): boolean => k - half >= 2 && k + half <= n - 3 && sum[k + half + 1] - sum[k - half] === 2 * half + 1;
    for (let d = 0; d < n && !found; d++) for (const k of [start + d, start - d]) if (ok(k)) { line.ambush = k; line.half = half; line.poor = false; found = true; break; }
  }
  return { k: line.ambush, half: line.half, poor: line.poor };
}

/**
 * ONE PIECE OF WORK AHEAD OF THE PARTY: of the roads and rivers that may cross a rectangle of the land, find one that
 * is not found yet; else settle one road's ambush place. True if something was done (so the caller does nothing else
 * heavy in that step: src/sim/window.ts), false when all of it is ready.
 */
export function warmOne(plan: Plan, r: Rect): boolean {
  const hits = (b: Rect): boolean => !(b.x >= r.x + r.w || b.y >= r.y + r.h || b.x + b.w <= r.x || b.y + b.h <= r.y);
  for (const road of plan.roads.values()) if (!road.line && hits(road.box)) { road.line = findRoad(plan, road.a, road.b); return true; }
  for (const rv of plan.rivers) if (!rv.line && hits(rv.box)) { rv.line = findRiver(plan, rv); return true; }
  for (const road of plan.roads.values()) if (road.line && road.line.ambush < 0 && hits(road.box)) { ambushOf(plan, road.line); return true; }
  return false;
}
/** The place nearest a tile of the land (by its middle): whose country that tile is. -1 on a land with no places. */
export function nearSite(plan: Plan, x: number, y: number): number {
  let best = -1, bd = Infinity;
  for (const s of plan.sites) { const dx = s.cx - x, dy = s.cy - y, d = dx * dx + dy * dy; if (d < bd) { bd = d; best = s.node; } }
  return best;
}

/** The roads that may cross a rectangle of the land, each found if it was not yet. */
export function roadsIn(plan: Plan, r: Rect): RoadLine[] {
  const out: RoadLine[] = [];
  for (const road of plan.roads.values()) {
    const b = road.box;
    if (b.x >= r.x + r.w || b.y >= r.y + r.h || b.x + b.w <= r.x || b.y + b.h <= r.y) continue;
    out.push((road.line ??= findRoad(plan, road.a, road.b)));
  }
  return out;
}

/**
 * Where a party is on the road between two places: the tile `f` of the way along the road's line from `a` (0 at
 * a's ring, 1 at b's). For the map of the land, and for setting a party down on it.
 */
export function pointOn(plan: Plan, a: number, b: number, f: number): { x: number; y: number; k: number } | null {
  const line = roadLine(plan, a, b);
  if (!line || !line.x.length) return null;
  const n = line.x.length, total = line.at[n - 1], want = Math.round(Math.max(0, Math.min(1, line.a === a ? f : 1 - f)) * total);
  let lo = 0, hi = n - 1;
  while (lo < hi) { const m = (lo + hi + 1) >> 1; if (line.at[m] <= want) lo = m; else hi = m - 1; }
  return { x: line.x[lo], y: line.y[lo], k: lo };
}

// ------------------------------------------------------------------ the rivers
/**
 * A river runs through every river crossing: out of the west and east sides of its ring (always the same tiles,
 * whatever stands there), down to the nearer shore on one side and up to the lake it springs from on the other.
 * Only its two ends are settled here; its way is found when the party first comes near (`riversIn`).
 */
function layRivers(plan: Plan): void {
  const V = CONTINENT.river, crossing = LAND_GROUNDS.indexOf('crossing');
  const pad = V.reach * V.cell + V.lead + V.lake + 6;
  const free = (x: number, y: number, far: number): boolean => {
    if (x < CONTINENT.coast + CONTINENT.shore + far || y < CONTINENT.coast + CONTINENT.shore + far || x >= plan.w - CONTINENT.coast - CONTINENT.shore - far || y >= plan.h - CONTINENT.coast - CONTINENT.shore - far) return false;
    return !plan.sites.some((s) => x >= s.cx - s.hw - far && x < s.cx + s.hw + far && y >= s.cy - s.hh - far && y < s.cy + s.hh + far);
  };
  for (const s of plan.sites) {
    if (s.ground !== crossing || s.node === plan.tower) continue;
    const y = s.cy + V.row, down: 'e' | 'w' = s.cx < plan.w >> 1 ? 'w' : 'e';
    for (const side of ['w', 'e'] as const) {
      const from: [number, number] = [side === 'w' ? s.cx - s.hw - 1 : s.cx + s.hw, y], dir = side === 'w' ? -1 : 1;
      const drift = (hash(plan.seed ^ 0x71e5, s.node, dir) % (2 * V.drift + 1)) - V.drift;
      let to: [number, number] | null = null, lake = 0;
      if (side === down) to = [side === 'w' ? 4 : plan.w - 5, Math.max(40, Math.min(plan.h - 41, y + drift))];
      else for (const far of V.spring) { const p: [number, number] = [from[0] + dir * far, y + drift]; if (free(p[0], p[1], V.lake + 8)) { to = p; lake = V.lake; break; } }
      if (!to) continue;
      const bx = Math.min(from[0], to[0]) - pad, by = Math.min(from[1], to[1]) - pad;
      plan.rivers.push({ node: s.node, from, to, side, lake, box: { x: bx, y: by, w: Math.max(from[0], to[0]) + pad - bx + 1, h: Math.max(from[1], to[1]) + pad - by + 1 } });
    }
  }
}
function findRiver(plan: Plan, rv: River): { x: Int32Array; y: Int32Array } {
  const V = CONTINENT.river, dir = rv.side === 'w' ? -1 : 1, lead: [number, number] = [rv.from[0] + dir * V.lead, rv.from[1]];
  const mid = findWay(plan, lead, rv.to, { cell: V.cell, clear: V.clear, wander: V.wander, grain: V.grain, reach: V.reach, sea: true, salt: 0x51de });
  // (a river that finds no way to its end is a short one: it stops in a pool where it left the ring)
  if (!mid) return traceLine([rv.from[0] * 16, rv.from[1] * 16, lead[0] * 16, lead[1] * 16]);
  return traceLine([rv.from[0] * 16, rv.from[1] * 16, lead[0] * 16, lead[1] * 16, ...mid, rv.to[0] * 16, rv.to[1] * 16]);
}
/** The rivers that may cross a rectangle of the land, each found if it was not yet: every tile of each one's middle line, and the lake at its end (its reach; 0 for none). */
export function riversIn(plan: Plan, r: Rect): { x: Int32Array; y: Int32Array; lake: number }[] {
  const out: { x: Int32Array; y: Int32Array; lake: number }[] = [];
  for (const rv of plan.rivers) {
    const b = rv.box;
    if (b.x >= r.x + r.w || b.y >= r.y + r.h || b.x + b.w <= r.x || b.y + b.h <= r.y) continue;
    const line = (rv.line ??= findRiver(plan, rv));
    out.push({ x: line.x, y: line.y, lake: line.x.length > CONTINENT.river.lead + 2 ? rv.lake : CONTINENT.river.lake });
  }
  return out;
}
/**
 * Where a river crossing's river lies inside its ring, on one side of the place: the rows it runs in from the ring's
 * edge (always the same), and the wider pool where it meets the place's own ground (whose river runs a little higher
 * through a settlement than through the wilds: src/sim/nodes.ts).
 */
export function riverRows(s: Site, settled: boolean): { from: number; to: number; poolFrom: number; poolTo: number } {
  const V = CONTINENT.river, half = V.wide >> 1, y = s.cy + V.row;
  const own = settled ? [s.cy + PLACES.river.town, s.cy + PLACES.river.town + 1] : [s.cy + PLACES.river.wild - PLACES.river.half - PLACES.river.sway, s.cy + PLACES.river.wild + PLACES.river.half + PLACES.river.sway];
  return { from: y - half, to: y + half, poolFrom: Math.min(y - half, own[0]), poolTo: Math.max(y + half, own[1]) };
}

/** The places whose ring touches a rectangle of the land. */
export function sitesIn(plan: Plan, r: Rect): Site[] {
  return plan.sites.filter((s) => s.cx - s.hw < r.x + r.w && s.cy - s.hh < r.y + r.h && s.cx + s.hw > r.x && s.cy + s.hh > r.y);
}
/** The place whose ground (as it stands now) a tile lies on, or -1. */
export function siteAt(o: Overworld, plan: Plan, x: number, y: number): number {
  for (const s of plan.sites) {
    if (x < s.cx - s.hw || x >= s.cx + s.hw || y < s.cy - s.hh || y >= s.cy + s.hh) continue;
    const f = footOf(o, plan, s.node);
    return x >= f.x && x < f.x + f.w && y >= f.y && y < f.y + f.h ? s.node : -1;
  }
  return -1;
}
