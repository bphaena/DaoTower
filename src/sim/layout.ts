// Laying out a tower floor's KEY AREAS and the roads between them (V3 stage 1).
//
// Two styles, picked by one word in the floor's data (FloorDef.shape):
//   natural floors (open / cave / pools): the areas are stamped into the land and joined by winding roads
//   room floors (rooms): every area is a room, plain halls fill the gaps, and corridors join them
// Both use the same area templates (src/data/areas.ts), so an area plays the same either way.

import { AREAS, AREA_TEMPLATES, HIDEOUT, LAND_AREAS, type AreaKind, type Side } from '../data/areas';
import { TILE } from '../data/balance';
import type { FloorDef } from '../data/floors';
import { Rng } from './rng';
import { T_BOSS, T_FLOOR, T_LOW, T_PATH, T_POOL, T_SOLID, T_WALL, type AreaState, type Floor, type Prop, type PropKind } from './types';

export interface Ground {
  def: FloorDef; rng: Rng; floor: Floor;
  w: number; h: number; tiles: Uint8Array;
  addProp(kind: PropKind, tx: number, ty: number, solid?: boolean): Prop;
  spawn: { tx: number; ty: number };
  /** the guardian room and its walls: nothing is ever carved through these */
  guarded(tx: number, ty: number): boolean;
  /** where you arrive, and the ground in front of the guardian room: nothing is built here */
  keepClear(tx: number, ty: number): boolean;
}

interface Rect { tx: number; ty: number; w: number; h: number }
interface Node { rect: Rect; cx: number; cy: number; sides: Side[]; point?: { tx: number; ty: number } }

const center = (t: number) => t * TILE + TILE / 2;
const inRect = (r: Rect, tx: number, ty: number, grow = 0) => tx >= r.tx - grow && tx < r.tx + r.w + grow && ty >= r.ty - grow && ty < r.ty + r.h + grow;

/** Is this tile inside (or within `grow` tiles of) one of the floor's key areas? */
export function inArea(f: Floor, tx: number, ty: number, grow = 0): boolean {
  return f.areas.some((a) => inRect(a, tx, ty, grow));
}

// ---------------------------------------------------------------- room floors: the grid the rooms sit in

export interface Cells { cols: number; rows: number; cw: number; ch: number; x0: number; y0: number }
/** A floor of rooms is divided into cells, one room to a cell. Each is big enough for the biggest area and its walls. */
export function roomCells(w: number, h: number): Cells {
  const cols = Math.max(2, Math.floor((w - 4) / 25)), rows = Math.max(2, Math.floor((h - 4) / 20));
  return { cols, rows, cw: (w - 4) / cols, ch: (h - 4) / rows, x0: 2, y0: 2 };
}

// ---------------------------------------------------------------- stamping an area

function stamp(g: Ground, kind: AreaKind, ox: number, oy: number, room: Rect | null, rows = AREA_TEMPLATES[kind].rows): AreaState {
  const t = { ...AREA_TEMPLATES[kind], rows }, spec = LAND_AREAS[g.def.theme]?.[kind];
  const tw = t.rows[0].length, th = t.rows.length;
  const set = (x: number, y: number, v: number) => { g.tiles[y * g.w + x] = v; };
  const rect = room ?? { tx: ox, ty: oy, w: tw, h: th };
  const a: AreaState = {
    id: g.floor.areas.length, kind, name: spec?.name ?? kind, activity: t.activity, hidden: !!t.hidden,
    tx: rect.tx, ty: rect.ty, w: rect.w, h: rect.h, x: (rect.tx + rect.w / 2) * TILE, y: (rect.ty + rect.h / 2) * TILE,
    state: 'untouched', spots: [], nodes: [], chests: [], shrine: -1, door: [], marks: [], doorOpen: false, wave: 0, waveT: 0,
  };
  g.floor.areas.push(a);
  if (room) for (let y = room.ty; y < room.ty + room.h; y++) for (let x = room.tx; x < room.tx + room.w; x++) set(x, y, T_FLOOR);
  for (let ry = 0; ry < th; ry++) for (let rx = 0; rx < tw; rx++) {
    const ch = t.rows[ry][rx], x = ox + rx, y = oy + ry;
    if (ch === ' ') continue;
    set(x, y, ch === '#' ? T_WALL : ch === 'o' ? T_LOW : ch === '~' ? T_POOL : T_FLOOR);
    if (ch === 'T') g.addProp('decor', x, y);
    else if (ch === 'e' || ch === 'L') a.spots.push({ x: center(x), y: center(y), leader: ch === 'L' });
    else if (ch === 'r') a.nodes.push({ x: center(x), y: center(y) });
    else if (ch === 'D') a.door.push(y * g.w + x);
    else if (ch === 'P' || ch === 'K' || ch === 'G' || ch === 'i') a.marks.push({ c: ch, tx: x, ty: y });
    else if (ch === 'C') {
      const p = g.addProp('chest', x, y);
      p.area = a.id;
      p.locked = t.activity === 'clear' || t.activity === 'seal' || t.activity === 'ambush' || t.activity === 'trial';
      if (t.activity === 'vault') p.rich = true;
      if (t.activity === 'trial') p.grand = true;
      a.chests.push(p.id);
    } else if (ch === 'S') {
      const p = g.addProp('shrine', x, y);
      p.area = a.id; p.open = false;
      a.shrine = p.id;
    } else if (ch === 'B' || ch === 'M') {
      g.addProp(ch === 'B' ? 'towerSmith' : 'towerShop', x, y).area = a.id;
    }
  }
  // the ways in: the middle three tiles of each side a road may use
  if (!room) for (const side of t.gates) {
    for (let k = -1; k <= 1; k++) {
      const x = side === 'W' ? ox : side === 'E' ? ox + tw - 1 : ox + Math.floor(tw / 2) + k;
      const y = side === 'N' ? oy : side === 'S' ? oy + th - 1 : oy + Math.floor(th / 2) + k;
      if (g.tiles[y * g.w + x] !== T_SOLID) set(x, y, T_FLOOR);
    }
  }
  return a;
}

// ---------------------------------------------------------------- natural floors

/** Stamp the floor's areas into the land, well apart from each other, then join everything with roads. */
export function layoutNatural(g: Ground, doorTile: { tx: number; ty: number } | null): void {
  const { w, h, rng } = g;
  const nodes: Node[] = [{ rect: { tx: g.spawn.tx, ty: g.spawn.ty, w: 1, h: 1 }, cx: g.spawn.tx, cy: g.spawn.ty, sides: [], point: g.spawn }];
  if (doorTile) nodes.push({ rect: { tx: doorTile.tx, ty: doorTile.ty, w: 1, h: 1 }, cx: doorTile.tx, cy: doorTile.ty, sides: [], point: doorTile });
  for (const kind of g.def.areas ?? []) {
    const t = AREA_TEMPLATES[kind], tw = t.rows[0].length, th = t.rows.length;
    let best: { x: number; y: number } | null = null, bestD = -1, found = 0;
    for (let tries = 0; tries < 500 && found < 14; tries++) {
      const x = rng.int(3, w - 4 - tw), y = rng.int(3, h - 4 - th);
      const cx = x + tw / 2, cy = y + th / 2;
      if (Math.hypot(cx - g.spawn.tx, cy - g.spawn.ty) < AREAS.fromSpawn) continue;
      let ok = true;
      // nothing on the guardian room, nor on where you arrive; and open land between areas
      for (let yy = y - 1; yy <= y + th && ok; yy++) for (let xx = x - 1; xx <= x + tw; xx++) if (g.keepClear(xx, yy) || g.guarded(xx, yy)) { ok = false; break; }
      if (!ok || g.floor.areas.some((a) => x < a.tx + a.w + AREAS.apart && x + tw + AREAS.apart > a.tx && y < a.ty + a.h + AREAS.apart && y + th + AREAS.apart > a.ty)) continue;
      found++;
      const d = Math.min(...nodes.map((n) => Math.hypot(n.cx - cx, n.cy - cy)));
      if (d > bestD) { bestD = d; best = { x, y }; }
    }
    if (!best) continue; // no room left for it on this floor (the tests check this never happens)
    const a = stamp(g, kind, best.x, best.y, null);
    nodes.push({ rect: a, cx: a.tx + a.w / 2, cy: a.ty + a.h / 2, sides: t.gates });
  }
  joinNodes(g, nodes, false);
}

// ---------------------------------------------------------------- room floors

/** Everything is rock; rooms are cut into it, one to a cell of the grid, and corridors join them. */
export function layoutRooms(g: Ground, doorTile: { tx: number; ty: number } | null): void {
  const { w, h, rng, tiles } = g;
  const c = roomCells(w, h);
  // the room you arrive in
  const sr: Rect = { tx: g.spawn.tx - 5, ty: h - 8, w: 11, h: 7 };
  for (let y = sr.ty; y < sr.ty + sr.h; y++) for (let x = sr.tx; x < sr.tx + sr.w; x++) tiles[y * w + x] = T_FLOOR;
  const nodes: Node[] = [{ rect: sr, cx: sr.tx + sr.w / 2, cy: sr.ty + sr.h / 2, sides: ['N', 'E', 'W'] }];
  if (doorTile) {
    // a little apron in front of the guardian room's door
    for (let y = doorTile.ty; y <= doorTile.ty + 1; y++) for (let x = doorTile.tx - 2; x <= doorTile.tx + 2; x++) tiles[y * w + x] = T_FLOOR;
    nodes.push({ rect: { tx: doorTile.tx, ty: doorTile.ty + 1, w: 1, h: 1 }, cx: doorTile.tx, cy: doorTile.ty + 1, sides: [], point: { tx: doorTile.tx, ty: doorTile.ty + 1 } });
  }
  const cells: Rect[] = [];
  for (let r = 0; r < c.rows; r++) for (let q = 0; q < c.cols; q++) {
    const cell: Rect = { tx: Math.round(c.x0 + q * c.cw), ty: Math.round(c.y0 + r * c.ch), w: Math.floor(c.cw), h: Math.floor(c.ch) };
    let free = true;
    for (let y = cell.ty; y < cell.ty + cell.h && free; y++) for (let x = cell.tx; x < cell.tx + cell.w; x++) if (g.keepClear(x, y) || g.guarded(x, y) || inRect(sr, x, y, 2)) { free = false; break; }
    if (free) cells.push(cell);
  }
  for (let i = cells.length - 1; i > 0; i--) { const k = rng.int(0, i); [cells[i], cells[k]] = [cells[k], cells[i]]; }
  const kinds = (g.def.areas ?? []).slice();
  for (const cell of cells) {
    const kind = kinds.shift();
    if (kind) {
      const t = AREA_TEMPLATES[kind], tw = t.rows[0].length, th = t.rows.length, pad = AREAS.roomPad;
      const rw = tw + pad * 2, rh = th + pad * 2;
      if (rw + 2 > cell.w || rh + 2 > cell.h) continue;
      const room: Rect = { tx: cell.tx + 1 + rng.int(0, cell.w - rw - 2), ty: cell.ty + 1 + rng.int(0, cell.h - rh - 2), w: rw, h: rh };
      stamp(g, kind, room.tx + pad, room.ty + pad, room);
      nodes.push({ rect: room, cx: room.tx + rw / 2, cy: room.ty + rh / 2, sides: ['N', 'S', 'E', 'W'] });
    } else if (rng.chance(0.65)) {
      // a plain hall
      const rw = rng.int(9, Math.min(17, cell.w - 2)), rh = rng.int(7, Math.min(12, cell.h - 2));
      const room: Rect = { tx: cell.tx + 1 + rng.int(0, cell.w - rw - 2), ty: cell.ty + 1 + rng.int(0, cell.h - rh - 2), w: rw, h: rh };
      for (let y = room.ty; y < room.ty + rh; y++) for (let x = room.tx; x < room.tx + rw; x++) tiles[y * w + x] = T_FLOOR;
      nodes.push({ rect: room, cx: room.tx + rw / 2, cy: room.ty + rh / 2, sides: ['N', 'S', 'E', 'W'] });
    }
  }
  joinNodes(g, nodes, true);
}

// ---------------------------------------------------------------- the hidden market

/**
 * Tuck the hidden market away somewhere: far from the other areas, off the roads, and with no road of its own.
 * On a natural floor it is stamped into the land; on a floor of rooms it is cut into solid rock, and the
 * repair pass in map.ts digs a narrow way through to it. It rolls its own dice (`seed`), so a floor
 * without one is laid out exactly as it was before there were any.
 */
export function layoutHideout(g: Ground, seed: number, rooms: boolean): void {
  tuck(g, seed, rooms, 'hideout', AREA_TEMPLATES.hideout.rows);
}

/** A puzzle room is tucked away the same way (which room it is depends on its puzzle: src/data/trials.ts). */
export function layoutTrial(g: Ground, seed: number, rooms: boolean, rows: string[], small: string[]): void {
  // a big room: it takes more looking to find a place for it, and on a rare crowded floor only the small one fits
  if (!tuck(g, seed, rooms, 'trial', rows, 12000)) tuck(g, seed, rooms, 'trial', small);
}

/** Rich ground is tucked away the same way too, after the market and the puzzle room, so neither moves (src/sim/grove.ts).
 *  If no place far enough from everything is found, the floor simply has none. */
export function layoutGrove(g: Ground, seed: number, rooms: boolean): void {
  tuck(g, seed, rooms, 'grove', AREA_TEMPLATES.grove.rows);
}

function tuck(g: Ground, seed: number, rooms: boolean, kind: AreaKind, rows: string[], looks = 1500): boolean {
  const { w, h, tiles } = g, rng = new Rng(seed);
  const tw = rows[0].length, th = rows.length;
  let m = rooms ? 2 : HIDEOUT.fromRoad;
  let best: { x: number; y: number } | null = null, bestD = -1, found = 0;
  // (a big room on a crowded floor of rooms: if nowhere has that much rock around it, settle for less rock)
  for (let tries = 0; tries < looks * 3 && found < 12; tries++) {
    if (tries > 0 && tries % looks === 0) { if (found || !rooms) break; m--; }
    const x = rng.int(3, w - 4 - tw), y = rng.int(3, h - 6 - th);
    const cx = x + tw / 2, cy = y + th / 2;
    if (Math.hypot(cx - g.spawn.tx, cy - g.spawn.ty) < AREAS.fromSpawn) continue;
    if (g.floor.areas.some((a) => x < a.tx + a.w + AREAS.apart && x + tw + AREAS.apart > a.tx && y < a.ty + a.h + AREAS.apart && y + th + AREAS.apart > a.ty)) continue;
    let ok = true;
    for (let yy = y - m; yy < y + th + m && ok; yy++) for (let xx = x - m; xx < x + tw + m; xx++) {
      if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
      const tile = tiles[yy * w + xx];
      if (g.keepClear(xx, yy) || g.guarded(xx, yy) || tile === T_BOSS || (rooms ? tile !== T_WALL : tile === T_PATH)) { ok = false; break; }
    }
    if (!ok) continue;
    found++;
    const d = Math.min(Math.hypot(cx - g.spawn.tx, cy - g.spawn.ty), ...g.floor.areas.map((a) => Math.hypot(a.tx + a.w / 2 - cx, a.ty + a.h / 2 - cy)));
    if (d > bestD) { bestD = d; best = { x, y }; }
  }
  if (best) stamp(g, kind, best.x, best.y, null, rows);
  return !!best;
}

// ---------------------------------------------------------------- roads and corridors

/** Join every node to the rest: the shortest set of roads that reaches them all, plus a few more so there are loops. */
function joinNodes(g: Ground, nodes: Node[], rooms: boolean): void {
  const n = nodes.length;
  if (n < 2) return;
  const d = (a: Node, b: Node) => Math.hypot(a.cx - b.cx, a.cy - b.cy);
  const edges: [number, number][] = [];
  const inTree = [0], has = new Set<string>();
  while (inTree.length < n) {
    let bi = -1, bj = -1, bd = Infinity;
    for (const i of inTree) for (let j = 0; j < n; j++) if (!inTree.includes(j) && d(nodes[i], nodes[j]) < bd) { bd = d(nodes[i], nodes[j]); bi = i; bj = j; }
    inTree.push(bj); edges.push([bi, bj]); has.add(`${Math.min(bi, bj)},${Math.max(bi, bj)}`);
  }
  // loops: some nodes also get a road to their next nearest neighbour (never the lone door or arrival points)
  for (let i = 0; i < n; i++) {
    if (nodes[i].point || !g.rng.chance(0.4)) continue;
    let bj = -1, bd = 46;
    for (let j = 0; j < n; j++) if (j !== i && !nodes[j].point && !has.has(`${Math.min(i, j)},${Math.max(i, j)}`) && d(nodes[i], nodes[j]) < bd) { bd = d(nodes[i], nodes[j]); bj = j; }
    if (bj >= 0) { edges.push([i, bj]); has.add(`${Math.min(i, bj)},${Math.max(i, bj)}`); }
  }
  const rects = nodes.filter((q) => !q.point).map((q) => q.rect);
  for (const [i, j] of edges) road(g, nodes[i], nodes[j], rects, rooms);
}

/** The tile just outside a node, on the side that faces (tx, ty). */
function gate(n: Node, tx: number, ty: number): { tx: number; ty: number } {
  if (n.point) return n.point;
  const r = n.rect, mx = r.tx + Math.floor(r.w / 2), my = r.ty + Math.floor(r.h / 2);
  const spots: Record<Side, { tx: number; ty: number }> = { N: { tx: mx, ty: r.ty - 1 }, S: { tx: mx, ty: r.ty + r.h }, W: { tx: r.tx - 1, ty: my }, E: { tx: r.tx + r.w, ty: my } };
  let best = spots[n.sides[0]], bd = Infinity;
  for (const s of n.sides) { const p = spots[s], dd = Math.hypot(p.tx - tx, p.ty - ty); if (dd < bd) { bd = dd; best = p; } }
  return best;
}

function road(g: Ground, a: Node, b: Node, rects: Rect[], rooms: boolean): void {
  const { w, h, tiles } = g;
  const ga = gate(a, b.cx, b.cy), gb = gate(b, a.cx, a.cy);
  const grow = rooms ? 1 : 0; // on a floor of rooms, a room's walls are part of it
  const isEnd = (x: number, y: number) => (x === ga.tx && y === ga.ty) || (x === gb.tx && y === gb.ty);
  const inner = (x: number, y: number) => x > 1 && y > 1 && x < w - 2 && y < h - 2;
  const forbidden = (x: number, y: number) => !inner(x, y) || g.guarded(x, y) || tiles[y * w + x] === T_BOSS || (!isEnd(x, y) && rects.some((r) => inRect(r, x, y, grow)));
  let path: number[] | null = null;
  if (rooms) {
    // corridors run straight, with one or two turns
    const line: number[] = [];
    const walk = (x1: number, y1: number, x2: number, y2: number) => {
      const sx = Math.sign(x2 - x1), sy = Math.sign(y2 - y1);
      for (let x = x1, y = y1; ; x += sx, y += sy) { line.push(y * w + x); if (x === x2 && y === y2) break; }
    };
    const horiz = Math.abs(gb.tx - ga.tx) >= Math.abs(gb.ty - ga.ty);
    if (horiz) { const mx = Math.round((ga.tx + gb.tx) / 2); walk(ga.tx, ga.ty, mx, ga.ty); walk(mx, ga.ty, mx, gb.ty); walk(mx, gb.ty, gb.tx, gb.ty); }
    else { const my = Math.round((ga.ty + gb.ty) / 2); walk(ga.tx, ga.ty, ga.tx, my); walk(ga.tx, my, gb.tx, my); walk(gb.tx, my, gb.tx, gb.ty); }
    if (line.every((i) => !forbidden(i % w, Math.floor(i / w)))) path = line;
  }
  if (!path) path = cheapest(g, ga, gb, forbidden, rooms);
  if (!path) return; // the repair pass in map.ts will dig a way through instead
  // lay it, three tiles wide (but never through a guardian room, another area, or a room's walls)
  const half = Math.floor(AREAS.roadWidth / 2);
  for (const i of path) {
    const px = i % w, py = Math.floor(i / w), end = isEnd(px, py);
    for (let dy = -half; dy <= half; dy++) for (let dx = -half; dx <= half; dx++) {
      const x = px + dx, y = py + dy, k = y * w + x;
      if (!inner(x, y) || g.guarded(x, y) || tiles[k] === T_BOSS || tiles[k] === T_SOLID) continue;
      if ((dx || dy) && !end && rects.some((r) => inRect(r, x, y, grow))) continue;
      if (rects.some((r) => inRect(r, x, y, 0))) continue; // the inside of an area is the area's own
      tiles[k] = T_PATH;
    }
  }
}

/** The cheapest way from a to b: along roads that exist if it can, over open ground next, through rock and water last. */
function cheapest(g: Ground, a: { tx: number; ty: number }, b: { tx: number; ty: number }, forbidden: (x: number, y: number) => boolean, straight: boolean): number[] | null {
  const { w, h, tiles } = g;
  const cost = new Float64Array(w * h).fill(Infinity), from = new Int32Array(w * h).fill(-1);
  const noise = g.rng.int(1, 0x7fffffff);
  const rough = (i: number) => (straight ? 0 : (((Math.imul(i ^ noise, 0x9e3779b1) >>> 0) % 1000) / 1000) * 2.5); // makes a road wander a little
  const heap: [number, number][] = [];
  const push = (c: number, i: number) => {
    heap.push([c, i]);
    for (let k = heap.length - 1; k > 0;) { const p = (k - 1) >> 1; if (heap[p][0] <= heap[k][0]) break; [heap[p], heap[k]] = [heap[k], heap[p]]; k = p; }
  };
  const pop = (): [number, number] => {
    const top = heap[0], last = heap.pop()!;
    if (heap.length) {
      heap[0] = last;
      for (let k = 0; ;) {
        const l = k * 2 + 1, r = l + 1; let m = k;
        if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
        if (r < heap.length && heap[r][0] < heap[m][0]) m = r;
        if (m === k) break;
        [heap[m], heap[k]] = [heap[k], heap[m]]; k = m;
      }
    }
    return top;
  };
  const start = a.ty * w + a.tx, goal = b.ty * w + b.tx;
  cost[start] = 0; push(0, start);
  while (heap.length) {
    const [c, i] = pop();
    if (i === goal) break;
    if (c > cost[i]) continue;
    const x = i % w, y = (i - x) / w;
    for (let k = 0; k < 4; k++) {
      const nx = x + (k === 0 ? 1 : k === 1 ? -1 : 0), ny = y + (k === 2 ? 1 : k === 3 ? -1 : 0);
      if (forbidden(nx, ny)) continue;
      const ni = ny * w + nx, t = tiles[ni];
      const nc = c + (t === T_PATH ? 1 : t === T_FLOOR ? 2.2 : t === T_SOLID ? 40 : 6) + rough(ni);
      if (nc < cost[ni]) { cost[ni] = nc; from[ni] = i; push(nc, ni); }
    }
  }
  if (cost[goal] === Infinity) return null;
  const out: number[] = [];
  for (let i = goal; i !== -1; i = from[i]) out.push(i);
  return out;
}
