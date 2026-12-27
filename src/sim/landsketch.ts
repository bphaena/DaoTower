// THE LAND, SEEN WHOLE AND SMALL (the continuous world, piece 1; the owner's standing rule B2: a World Sim Inspector).
//
// A sketch of the whole continent for the inspector's THE LAND: the ground at one spot in every few tiles (a dot of
// the sketch stands for a square of the land a few tiles a side: THE TILES THEMSELVES ARE NEVER MADE, and nothing here
// is the size of the continent), with every road and river as it runs, every place where it lies, and the parties
// on the roads today. It finds every road and river of the world, which the game itself never does at once: a
// testing screen may take a moment to open.

import { SEA } from '../data/continent';
import { footOf, groundAt, planOf, pointOn, riversIn, roadLine, seaAt, sitesNear } from './continent';
import type { Overworld } from './overworld';
import { roadMarks } from './roadwords';

/** What a dot of the sketch shows over its ground: nothing, a road, water. */
export const SKETCH_ROAD = 16, SKETCH_RIVER = 32;
/**
 * The sketch: `w` by `h` dots, each a number of LAND_GROUNDS (or the sea), with SKETCH_ROAD or SKETCH_RIVER added
 * where one runs; `tiles`: how many tiles of the land a dot is across. `places`: each place's own ground now, in dots
 * (the Tower's says so). `marks`: the parties on the roads today, in dots.
 */
export interface LandSketch {
  w: number; h: number; tiles: number; dots: Uint8Array;
  places: { node: number; x: number; y: number; w: number; h: number; tower: boolean }[];
  marks: { id: number; x: number; y: number; color: number }[];
}
const kept = new WeakMap<object, { w: number; h: number; tiles: number; dots: Uint8Array }>();

/** The sketch of this world's land, no wider than `maxW` dots and no taller than `maxH`. */
export function landSketch(o: Overworld, maxW: number, maxH: number): LandSketch {
  const plan = planOf(o);
  let base = kept.get(plan);
  if (!base || base.w > maxW || base.h > maxH) {
    const tiles = Math.max(plan.w / maxW, plan.h / maxH), w = Math.floor(plan.w / tiles), h = Math.floor(plan.h / tiles);
    const dots = new Uint8Array(w * h), B = 16;
    const tx = (i: number) => Math.min(plan.w - 1, Math.floor((i + 0.5) * tiles)), ty = (j: number) => Math.min(plan.h - 1, Math.floor((j + 0.5) * tiles));
    // the ground, a block of dots at a time (the places that could reach a block are looked up once for it)
    for (let bj = 0; bj < h; bj += B) for (let bi = 0; bi < w; bi += B) {
      const near = sitesNear(plan, tx(bi + B / 2), ty(bj + B / 2), Math.ceil(B * tiles));
      for (let j = bj; j < Math.min(h, bj + B); j++) for (let i = bi; i < Math.min(w, bi + B); i++) { const x = tx(i), y = ty(j); dots[i + j * w] = seaAt(plan, x, y) ? SEA : groundAt(plan, x, y, near); }
    }
    const dot = (x: number, y: number, what: number) => { const i = Math.floor(x / tiles), j = Math.floor(y / tiles); if (i >= 0 && j >= 0 && i < w && j < h) dots[i + j * w] = (dots[i + j * w] & 15) | what; };
    for (const rv of riversIn(plan, { x: 0, y: 0, w: plan.w, h: plan.h })) for (let k = 0; k < rv.x.length; k++) dot(rv.x[k], rv.y[k], SKETCH_RIVER);
    for (const e of o.edges) { const line = roadLine(plan, e.a, e.b); if (line) for (let k = 0; k < line.x.length; k++) dot(line.x[k], line.y[k], SKETCH_ROAD); }
    base = { w, h, tiles, dots };
    kept.set(plan, base);
  }
  const t = base.tiles;
  const places = plan.sites.map((s) => { const f = footOf(o, plan, s.node); return { node: s.node, x: f.x / t, y: f.y / t, w: f.w / t, h: f.h / t, tower: s.node === plan.tower }; });
  const marks: LandSketch['marks'] = [];
  for (const m of roadMarks(o)) { const p = pointOn(plan, m.a, m.b, m.f); if (p) marks.push({ id: m.id, x: p.x / t, y: p.y / t, color: m.color }); }
  return { ...base, places, marks };
}
