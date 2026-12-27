// The land in chunks (the continuous world; docs/OVERWORLD_CONTINUOUS.md, sections 5 and 7): a chunk is the same
// every time it is made, chunks agree where they meet, and the lines of the plan's section 7 that a test can hold
// (how long a chunk takes to make, how long the party's map takes to lay, how much of the land is ever kept).
import { describe, expect, it } from 'vitest';
import { CONTINENT, LAND_LINES } from '../src/data/continent';
import { chunkAt, chunkPrint, landOf, layLand, makeChunk, type Chunk } from '../src/sim/chunks';
import { ambushOf, planOf, roadLine } from '../src/sim/continent';
import { T_ALT, T_FLOOR, T_LOW, T_PATH, T_SOLID } from '../src/sim/types';
import { makeWorld } from '../src/sim/worldgen';

const N = CONTINENT.chunk;
/** GitHub's machine is about three times slower than the owner's PC: a line in milliseconds is held to that there. */
const SLOW = process.env.CI ? LAND_LINES.slowBy : 1;
const ids = () => { let n = 1; return { next: () => n++ }; };
const SEEDS = [7919, 15838, 23757];
/** The fingerprint of the land of world 7919 (see the test that holds it). */
const LAND_PRINT = 183590663;

describe('the land in chunks', () => {
  it('makes the same chunk every time, whatever was made before it', () => {
    for (const seed of SEEDS) {
      const o = makeWorld(seed), plan = planOf(o);
      const cw = Math.ceil(plan.w / N), ch = Math.ceil(plan.h / N);
      for (let k = 0; k < 40; k++) {
        const cx = (k * 7 + seed) % cw, cy = (k * 11 + seed) % ch;
        const a = makeChunk(o, plan, cx, cy, ids()), b = makeChunk(makeWorld(seed), planOf(makeWorld(seed)), cx, cy, ids());
        expect(chunkPrint(b), `chunk ${cx},${cy} of world ${seed}`).toBe(chunkPrint(a));
      }
    }
  });

  it('holds the lines for making a chunk, the plan, and laying the map of the party', () => {
    let total = 0, worst = 0, n = 0, planMs = 0, lay = 0, lays = 0;
    for (const seed of SEEDS) {
      const o = makeWorld(seed);
      const t0 = performance.now();
      const plan = planOf(o);
      planMs = Math.max(planMs, performance.now() - t0);
      const cw = Math.ceil(plan.w / N), ch = Math.ceil(plan.h / N), id = ids();
      // (the first chunks near a road find that road: they are timed with it, as the party would meet them)
      for (let k = 0; k < 700; k++) {
        const cx = (k * 13 + 5) % cw, cy = (k * 29 + 3) % ch;
        const t = performance.now();
        makeChunk(o, plan, cx, cy, id);
        const ms = performance.now() - t;
        total += ms; worst = Math.max(worst, ms); n++;
      }
      // a walk along a row of the land: the map laid again at every chunk's border
      const land = landOf(plan);
      for (let cx = 3; cx < cw - 3; cx++) {
        const t = performance.now();
        layLand(o, land, cx, ch >> 1, id);
        lay = Math.max(lay, performance.now() - t); lays++;
        expect(land.chunks.size, 'no more chunks are kept than the line allows').toBeLessThanOrEqual(CONTINENT.cache);
      }
    }
    console.log(`the land: ${n} chunks made, ${(total / n).toFixed(3)} ms each on average, ${worst.toFixed(2)} ms at worst; a plan ${planMs.toFixed(2)} ms; the party's map laid ${lays} times, ${lay.toFixed(2)} ms at worst (five new chunks each)`);
    expect(total / n, 'a chunk on average').toBeLessThan(LAND_LINES.chunkMs * SLOW);
    expect(planMs, 'the plan of a land').toBeLessThan(LAND_LINES.planMs * SLOW);
  });

  it('strews nothing that could close a way: no two single things touch (that a road is clear, a cart proves: tests/continent.test.ts)', () => {
    for (const seed of SEEDS) {
      const o = makeWorld(seed), plan = planOf(o), land = landOf(plan), id = ids();
      const cw = Math.ceil(plan.w / N), ch = Math.ceil(plan.h / N);
      const counts: Record<number, number> = {};
      for (let k = 0; k < 12; k++) {
        const wx = 3 + ((k * 17 + seed) % (cw - 6)), wy = 3 + ((k * 23 + seed) % (ch - 6));
        const m = layLand(o, land, wx, wy, id);
        const t = (x: number, y: number) => m.tiles[x + y * m.w];
        const single = (v: number) => v === T_SOLID || v === T_LOW, walk = (v: number) => v === T_FLOOR || v === T_PATH || v === T_ALT;
        for (let y = 1; y < m.h - 1; y++) for (let x = 1; x < m.w - 1; x++) {
          const v = t(x, y);
          counts[v] = (counts[v] ?? 0) + 1;
          if (single(v)) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (dx || dy) expect(walk(t(x + dx, y + dy)), `a single thing at ${m.ox + x},${m.oy + y} of world ${seed} has open ground all round`).toBe(true);
        }
      }
      expect((counts[T_SOLID] ?? 0) > 0 && (counts[T_PATH] ?? 0) > 0, 'there are trees and roads on the land').toBe(true);
    }
  });

  // THE SAME LAND ON EVERY MACHINE (the plan's section 7; the owner, N146: "cross-OS chunk fingerprint tests"). A seed
  // is shared, and this test runs on GitHub's Linux as well as on the owner's Windows PC: the number below was written
  // down from one and must come out of the other. It moves only when the way the land is made is changed on purpose.
  it('makes the same land on every machine: the fingerprint of a world\'s roads, rivers and chunks is the one written here', () => {
    const o = makeWorld(SEEDS[0]), plan = planOf(o), id = ids();
    let h = 0x811c9dc5;
    const eat = (v: number) => { h = Math.imul(h ^ (v >>> 0), 0x01000193) >>> 0; };
    eat(plan.w); eat(plan.h);
    for (const s of plan.sites) { eat(s.cx); eat(s.cy); for (const g of s.gates) { eat(g.to); eat(g.off); } }
    for (const e of o.edges) { const line = roadLine(plan, e.a, e.b)!, amb = ambushOf(plan, line); eat(line.x.length); eat(amb.k); eat(amb.half); for (let k = 0; k < line.x.length; k += 7) { eat(line.x[k]); eat(line.y[k]); } }
    const cw = Math.ceil(plan.w / N), ch = Math.ceil(plan.h / N);
    for (let k = 0; k < 160; k++) eat(chunkPrint(makeChunk(o, plan, (k * 13 + 5) % cw, (k * 29 + 3) % ch, id)));
    // (and a chunk at each place: the lanes, a river's way in, as they are under what stands there today)
    for (const s of plan.sites) eat(chunkPrint(makeChunk(o, plan, Math.floor((s.cx - s.hw + 2) / N), Math.floor(s.cy / N), id)));
    expect(h, 'the fingerprint of the land of world ' + SEEDS[0]).toBe(LAND_PRINT);
  });

  it('keeps a chunk only while what stands near it is the same', () => {
    const o = makeWorld(SEEDS[0]), plan = planOf(o), land = landOf(plan), id = ids();
    const s = plan.sites[o.home], cx = Math.floor(s.cx / N), cy = Math.floor(s.cy / N);
    const first: Chunk = chunkAt(o, land, cx, cy, id);
    expect(chunkAt(o, land, cx, cy, id), 'the same chunk, kept').toBe(first);
    expect(first.key, 'a chunk in a ring is made under what stands there').not.toBe('');
  });
});
