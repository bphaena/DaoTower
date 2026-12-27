// The plan of the land (the continuous world, piece 1; docs/OVERWORLD_CONTINUOUS.md): where the places lie, the roads
// and the rivers between them, the ambush place on every road. What is proved here:
//  - no two places touch, and every road finds its way round all of them (twenty worlds);
//  - EVERY ROAD CAN BE WALKED from the square of one place to the square of the next, and a cart as wide as the road
//    itself can roll from gate to gate, over every bridge (three worlds);
//  - every road's ambush place has what the owner's rule D asks of ground a fight is set on (line 1: full cover, low
//    cover, a chokepoint and a second way round it);
//  - a place that grows into a city still fits where it stands, and the land beyond its ring does not move;
//  - laying the land out never touches the world, and nothing is ever sized by the whole continent.
import { describe, expect, it } from 'vitest';
import { CONTINENT, LAND_LINES } from '../src/data/continent';
import { PLACES } from '../src/data/overworld';
import { chunkPrint, landOf, layRect, makeChunk, type LandMap } from '../src/sim/chunks';
import { ambushOf, footOf, planOf, roadLine, type Plan, type RoadLine } from '../src/sim/continent';
import { setPlaces } from '../src/sim/land';
import { settlementAt, type Overworld } from '../src/sim/overworld';
import { T_ALT, T_FLOOR, T_LOW, T_PATH, T_POOL, T_SOLID, T_WALL } from '../src/sim/types';
import { makeWorld } from '../src/sim/worldgen';

const N = CONTINENT.chunk;
const SLOW = process.env.CI ? LAND_LINES.slowBy : 1;
const ids = () => { let n = 1; return { next: () => n++ }; };
/** A test here makes twenty worlds, or walks every road of three: 3 to 8 seconds on this PC, three times that on the machine that tests a push. */
const LONG = 120_000;
const TWENTY = Array.from({ length: 20 }, (_, i) => (i + 1) * 7919), THREE = TWENTY.slice(0, 3);
const open = (t: number): boolean => t === T_FLOOR || t === T_PATH || t === T_ALT;

/** The land round a road, with the places at its two ends set in: every chunk its line and those two places touch, and `pad` tiles more. */
function roadMap(o: Overworld, plan: Plan, line: RoadLine, pad = 12): LandMap {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let k = 0; k < line.x.length; k++) { x0 = Math.min(x0, line.x[k]); y0 = Math.min(y0, line.y[k]); x1 = Math.max(x1, line.x[k]); y1 = Math.max(y1, line.y[k]); }
  for (const node of [line.a, line.b]) { const s = plan.sites[node]; x0 = Math.min(x0, s.cx - s.hw); y0 = Math.min(y0, s.cy - s.hh); x1 = Math.max(x1, s.cx + s.hw); y1 = Math.max(y1, s.cy + s.hh); }
  const cx0 = Math.floor((x0 - pad) / N), cy0 = Math.floor((y0 - pad) / N), id = ids();
  const map = layRect(o, landOf(plan), cx0, cy0, Math.floor((x1 + pad) / N) - cx0 + 1, Math.floor((y1 + pad) / N) - cy0 + 1, id);
  setPlaces(o, plan, map, o.seed, id);
  return map;
}
/** Which tiles of a map a body can reach from a tile, a step north, east, south or west at a time. `size`: it is this many tiles a side (its top left tile is the one counted). */
function reach(map: LandMap, from: [number, number], size = 1, shut?: Uint8Array): Uint8Array {
  const { w, h, tiles } = map, seen = new Uint8Array(w * h);
  const fits = (x: number, y: number): boolean => {
    if (x < 0 || y < 0 || x + size > w || y + size > h) return false;
    for (let dy = 0; dy < size; dy++) for (let dx = 0; dx < size; dx++) { const i = x + dx + (y + dy) * w; if (!open(tiles[i]) || (shut && shut[i])) return false; }
    return true;
  };
  const sx = from[0] - map.ox, sy = from[1] - map.oy;
  if (!fits(sx, sy)) return seen;
  const queue = [sx + sy * w];
  seen[queue[0]] = 1;
  for (let q = 0; q < queue.length; q++) {
    const i = queue[q], x = i % w, y = (i - x) / w;
    for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) { if (fits(nx, ny) && !seen[nx + ny * w]) { seen[nx + ny * w] = 1; queue.push(nx + ny * w); } }
  }
  return seen;
}
const at = (map: LandMap, seen: Uint8Array, x: number, y: number): boolean => !!seen[x - map.ox + (y - map.oy) * map.w];

describe('the plan of the land', () => {
  it('sets no two places down on each other, and finds every road its way round all of them (twenty worlds)', () => {
    let roads = 0, ms = 0, longest = 0, shortest = Infinity, gatesMost = 0;
    for (const seed of TWENTY) {
      const o = makeWorld(seed), t0 = performance.now(), plan = planOf(o);
      ms = Math.max(ms, performance.now() - t0);
      for (let i = 0; i < plan.sites.length; i++) for (let j = i + 1; j < plan.sites.length; j++) {
        const a = plan.sites[i], b = plan.sites[j];
        expect(Math.abs(a.cx - b.cx) >= a.hw + b.hw + CONTINENT.ringGap || Math.abs(a.cy - b.cy) >= a.hh + b.hh + CONTINENT.ringGap, `places ${i} and ${j} of world ${seed} keep clear of each other`).toBe(true);
      }
      for (const s of plan.sites) {
        // a place of any size it could ever be lies inside the room kept for it, and its gates are in its edge
        for (const [w, h] of s.node === plan.tower ? [PLACES.towerSize] : PLACES.size) expect(w / 2 <= s.hw - 1 && h / 2 <= s.hh - 1, 'room for a place of every size').toBe(true);
        for (const side of ['n', 'e', 's', 'w'] as const) gatesMost = Math.max(gatesMost, s.gates.filter((g) => g.side === side).length);
        expect(s.cx - s.hw > CONTINENT.coast + CONTINENT.shore && s.cy - s.hh > CONTINENT.coast + CONTINENT.shore && s.cx + s.hw < plan.w - CONTINENT.coast - CONTINENT.shore && s.cy + s.hh < plan.h - CONTINENT.coast - CONTINENT.shore, 'no place in the sea').toBe(true);
      }
      for (const e of o.edges) {
        const line = roadLine(plan, e.a, e.b)!;
        expect(line, `the road ${e.a}-${e.b} of world ${seed}`).toBeTruthy();
        roads++; longest = Math.max(longest, line.x.length); shortest = Math.min(shortest, line.x.length);
        for (let k = 1; k < line.x.length; k++) {
          expect(Math.abs(line.x[k] - line.x[k - 1]) <= 1 && Math.abs(line.y[k] - line.y[k - 1]) <= 1, 'a road goes a tile at a time').toBe(true);
          const x = line.x[k], y = line.y[k];
          for (const s of plan.sites) if (x >= s.cx - s.hw && x < s.cx + s.hw && y >= s.cy - s.hh && y < s.cy + s.hh) throw new Error(`the road ${e.a}-${e.b} of world ${seed} runs through the room kept for place ${s.node} at ${x},${y}`);
        }
      }
    }
    console.log(`the land of twenty worlds: ${roads} roads, from ${shortest} to ${longest} tiles long; ${gatesMost} gates at most on one side of a place; a plan took ${ms.toFixed(2)} ms at worst`);
    expect(ms).toBeLessThan(LAND_LINES.planMs * SLOW);
  }, LONG);

  it('lets every road be walked from square to square, and a cart roll from gate to gate (three worlds)', () => {
    let roads = 0, bridges = 0;
    for (const seed of THREE) {
      const o = makeWorld(seed), plan = planOf(o);
      for (const e of o.edges) {
        const line = roadLine(plan, e.a, e.b)!, map = roadMap(o, plan, line), n = line.x.length;
        // on foot: from where you arrive in the one place to where you arrive in the other
        const sa = plan.sites[line.a], sb = plan.sites[line.b];
        const walked = reach(map, [sa.cx, sa.cy]);
        expect(at(map, walked, sb.cx, sb.cy), `on foot from place ${line.a} to place ${line.b} of world ${seed}`).toBe(true);
        // a cart, two tiles by two (as wide as the road): from the road's first tile outside the one ring to its last outside the other
        const rolled = reach(map, [line.x[0] - 1, line.y[0] - 1], 2);
        expect(at(map, rolled, line.x[n - 1] - 1, line.y[n - 1] - 1), `a cart from place ${line.a} to place ${line.b} of world ${seed}`).toBe(true);
        // ...and all the way in to each place's own edge, along the lane inside the ring
        for (const [node, k] of [[line.a, 0], [line.b, n - 1]] as const) {
          const f = footOf(o, plan, node), g = plan.sites[node].gates.find((q) => q.to === (node === line.a ? line.b : line.a))!;
          const gx = g.side === 'w' ? f.x - 1 : g.side === 'e' ? f.x + f.w - 1 : line.x[k] - 1, gy = g.side === 'n' ? f.y - 1 : g.side === 's' ? f.y + f.h - 1 : line.y[k] - 1;
          expect(at(map, rolled, gx, gy), `a cart to the gate of place ${node} on the road ${line.a}-${line.b} of world ${seed}`).toBe(true);
        }
        // a bridge: a tile of road with water beside it
        for (let k = 0; k < n; k++) { const i = line.x[k] - map.ox + (line.y[k] - map.oy) * map.w; if (map.tiles[i] === T_PATH && [3, -3, 3 * map.w, -3 * map.w].some((d) => map.tiles[i + d] === T_POOL)) { bridges++; break; } }
        roads++;
      }
    }
    console.log(`walked: ${roads} roads of three worlds, on foot and by cart; ${bridges} of them cross water by a bridge`);
    expect(bridges, 'some road crosses a river').toBeGreaterThan(0);
  }, LONG);

  it("gives every road an ambush place with what a set fight needs: full cover, low cover, a chokepoint and a second way round it (the owner's rule D, line 1)", () => {
    const A = CONTINENT.ambush;
    let roads = 0;
    const poor: string[] = [], short: string[] = [];
    for (const seed of THREE) {
      const o = makeWorld(seed), plan = planOf(o);
      for (const e of o.edges) {
        const line = roadLine(plan, e.a, e.b)!, map = roadMap(o, plan, line), amb = ambushOf(plan, line), k = amb.k, n = line.x.length;
        const ax = line.x[k], ay = line.y[k], far = amb.half + A.reach;
        roads++;
        // (a road with no clear stretch at all: two places that nearly touch, or a river beside it all the way. Counted, and said)
        if (amb.poor) { short.push(`${seed}:${line.a}-${line.b} (${n} tiles)`); continue; }
        let full = 0, low = 0;
        for (let y = ay - far; y <= ay + far; y++) for (let x = ax - far; x <= ax + far; x++) {
          const t = map.tiles[x - map.ox + (y - map.oy) * map.w];
          if (t === T_WALL || t === T_SOLID) full++;
          if (t === T_LOW) low++;
        }
        // the chokepoint: part way along the stretch, how wide the open ground is across the road (the narrower of east to west and north to south)
        const width = (j: number): number => {
          const run = (dx: number, dy: number): number => { let c = 0; for (let x = line.x[j] + dx, y = line.y[j] + dy; open(map.tiles[x - map.ox + (y - map.oy) * map.w]) && c < 40; x += dx, y += dy) c++; return c; };
          return Math.min(run(1, 0) + run(-1, 0), run(0, 1) + run(0, -1)) + 1;
        };
        const k0 = Math.max(0, k - amb.half - 3), k1 = Math.min(n - 1, k + amb.half + 3);
        let choke = 99; // (the narrowest the way gets between the banks, either side of the gap in their middle)
        for (let j = k - amb.half + 1; j <= k + amb.half - 1; j++) if (Math.abs(j - k) > 2) choke = Math.min(choke, width(j));
        // the second way round: with the road itself shut for the middle of the stretch, the far end is still reached from the near end
        const shut = new Uint8Array(map.w * map.h);
        for (let j = k - 2; j <= k + 2; j++) for (let y = line.y[j] - 2; y <= line.y[j] + 1; y++) for (let x = line.x[j] - 2; x <= line.x[j] + 1; x++) shut[x - map.ox + (y - map.oy) * map.w] = 1;
        const round = at(map, reach(map, [line.x[k0], line.y[k0]], 1, shut), line.x[k1], line.y[k1]);
        if (full < 3 || low < 1 || choke > 8 || !round) poor.push(`${seed}:${line.a}-${line.b} (full ${full}, low ${low}, ${choke} wide, ${round ? 'a way round' : 'NO way round'})`);
      }
    }
    console.log(`ambush places: ${roads} roads of three worlds; ${poor.length} without all four: ${poor.join('; ')}\n  ${short.length} roads have no clear stretch to hold one: ${short.join('; ')}`);
    expect(short.length / roads, 'few roads are too short or too crowded to hold an ambush place').toBeLessThan(0.1);
    expect(poor, 'every road has an ambush place with full cover, low cover, a chokepoint and a way round').toEqual([]);
  }, LONG);

  it('keeps room for a place to grow: a hamlet that becomes a city still fits, its roads still lead in, and the land beyond its ring does not move', () => {
    const o = makeWorld(THREE[0]), plan = planOf(o), small = o.settlements.find((s) => s.tier === 1 && !s.home)!;
    const site = plan.sites[small.node], cx = Math.floor(site.cx / N), cy = Math.floor(site.cy / N);
    const far = makeChunk(o, plan, cx + 4, cy, ids()), nearBefore = makeChunk(o, plan, cx, cy, ids());
    const grown = JSON.parse(JSON.stringify(o)) as Overworld;
    settlementAt(grown, small.node)!.tier = PLACES.size.length - 1;
    const plan2 = planOf(grown), f = footOf(grown, plan2, small.node), s2 = plan2.sites[small.node];
    expect([s2.cx, s2.cy], 'the place has not moved').toEqual([site.cx, site.cy]);
    expect(f.x > s2.cx - s2.hw && f.y > s2.cy - s2.hh && f.x + f.w < s2.cx + s2.hw && f.y + f.h < s2.cy + s2.hh, 'a city lies inside the room kept for it').toBe(true);
    expect(chunkPrint(makeChunk(grown, plan2, cx + 4, cy, ids())), 'the land beyond the ring is as it was').toBe(chunkPrint(far));
    expect(makeChunk(grown, plan2, cx, cy, ids()).key, 'the land inside the ring is made again').not.toBe(nearBefore.key);
    for (const g of s2.gates) {
      const line = roadLine(plan2, small.node, g.to)!, map = roadMap(grown, plan2, line), other = plan2.sites[g.to];
      expect(at(map, reach(map, [s2.cx, s2.cy]), other.cx, other.cy), `from the grown city to place ${g.to}`).toBe(true);
    }
  }, LONG);

  it('never touches the world, and never holds anything the size of the continent', () => {
    const o = makeWorld(THREE[1]), before = JSON.stringify(o);
    // every array of numbers made while a road is laid out and its places are set in is counted
    const kinds = ['Uint8Array', 'Int8Array', 'Int32Array', 'Uint16Array', 'Int16Array', 'Float32Array', 'Float64Array', 'Uint32Array'] as const;
    const G = globalThis as unknown as Record<string, new (...a: unknown[]) => unknown>, real = kinds.map((k) => G[k]);
    let biggest = 0;
    kinds.forEach((k, i) => { G[k] = new Proxy(real[i], { construct(target, args) { if (typeof args[0] === 'number') biggest = Math.max(biggest, args[0]); return Reflect.construct(target, args) as object; } }) as never; });
    let plan: Plan, laid = 0;
    try {
      plan = planOf(o);
      const land = landOf(plan), id = ids();
      for (const e of o.edges.slice(0, 12)) {
        const line = roadLine(plan, e.a, e.b)!;
        for (let k = 0; k < line.x.length; k += 16) { const map = layRect(o, land, Math.floor(line.x[k] / N) - 2, Math.floor(line.y[k] / N) - 2, CONTINENT.window, CONTINENT.window, id); setPlaces(o, plan, map, o.seed, id); laid++; expect(land.chunks.size).toBeLessThanOrEqual(CONTINENT.cache); }
      }
    } finally { kinds.forEach((k, i) => { G[k] = real[i]; }); }
    console.log(`the party's map laid ${laid} times along twelve roads: the biggest array of numbers ever made held ${biggest} (the continent is ${plan!.w * plan!.h} tiles)`);
    expect(biggest, 'nothing is sized by the whole continent').toBeLessThan((plan!.w * plan!.h) / 16);
    expect(JSON.stringify(o), 'laying out the land changes nothing in the world').toBe(before);
  }, LONG);
});
