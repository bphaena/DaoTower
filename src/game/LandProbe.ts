// PIECE 0 OF THE CONTINUOUS WORLD: PROVE THE NUMBERS (docs/OVERWORLD_CONTINUOUS.md, section 6). A scene for a
// development or check build only (it is never in the published game): it walks a view along a road of the land at
// a chosen pace, laying the rules' map and painting chunk pictures as the real game will, and reports what each
// frame cost. scripts/land-probe.mjs runs it. Once the game itself walks the land, the browser check's part `walk`
// measures the real thing and this scene is deleted.

import Phaser from 'phaser';
import { createAssets } from '../assets/loader';
import { TILE } from '../data/balance';
import { CONTINENT } from '../data/continent';
import { landOf, layLand, type Chunk, type LandMap } from '../sim/chunks';
import { planOf, roadLine } from '../sim/continent';
import { makeWorld } from '../sim/worldgen';
import { paintChunk } from './chunkPicture';
import { RES } from './main';
import { H, S, W } from './menus/host';

const N = CONTINENT.chunk;
interface Picture { key: string; img: Phaser.GameObjects.Image; trees: Phaser.GameObjects.Image[]; chunk: Chunk }

export class LandProbe extends Phaser.Scene {
  private pace = 4; // tiles a second
  private seed = 7919;
  private map!: LandMap;
  private pics = new Map<string, Picture>();
  private line: { x: Int32Array; y: Int32Array; at: Int32Array }[] = [];
  private leg = 0; private far = 0;
  private frames: number[] = []; private paints: number[] = []; private lays: number[] = [];
  private most = { pictures: 0, sprites: 0 };
  private heap0 = 0; private done = false; private wcx = NaN; private wcy = NaN;
  private nextId = 1;

  constructor() { super('LandProbe'); }
  init(data: { pace?: number; seed?: number }) { this.pace = data.pace ?? 4; this.seed = data.seed ?? 7919; }

  create() {
    createAssets(this);
    this.cameras.main.setZoom(RES);
    // (pictures outlive a scene: those of a walk before this one are dropped here)
    for (const key of this.textures.getTextureKeys()) if (key.startsWith('land_')) this.textures.remove(key);
    this.pics = new Map(); this.frames = []; this.paints = []; this.lays = []; this.most = { pictures: 0, sprites: 0 }; this.done = false; this.leg = 0; this.far = 0; this.wcx = NaN;
    const o = makeWorld(this.seed), plan = planOf(o);
    // a walk of six roads on end, from the home: each from where the last one ended
    let at = o.home; const seen = new Set<number>([at]);
    this.line = [];
    for (let k = 0; k < 6; k++) {
      const next = plan.sites[at].gates.map((g) => g.to).find((to) => !seen.has(to)) ?? plan.sites[at].gates[0]?.to;
      if (next === undefined) break;
      const r = roadLine(plan, at, next)!;
      const back = r.a !== at;
      this.line.push(back ? { x: r.x.slice().reverse(), y: r.y.slice().reverse(), at: r.at.map((_, i) => r.at[r.at.length - 1] - r.at[r.at.length - 1 - i]) } : r);
      at = next; seen.add(at);
    }
    (this as unknown as { o: unknown }).o = o;
    (window as unknown as { gc?: () => void }).gc?.(); // (where the browser allows it: what is counted is what is still held, not what waits to be swept)
    this.heap0 = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory?.usedJSHeapSize ?? 0;
    (window as unknown as { __dst: Record<string, unknown> }).__dst.landProbeResult = null;
  }

  update(_time: number, deltaMs: number) {
    if (this.done) return;
    const t0 = performance.now();
    const o = (this as unknown as { o: ReturnType<typeof makeWorld> }).o, plan = planOf(o), land = landOf(plan);
    // along the road, at the pace
    this.far += (Math.min(100, deltaMs) / 1000) * this.pace * 1000;
    let r = this.line[this.leg];
    while (r && this.far >= r.at[r.at.length - 1]) { this.far -= r.at[r.at.length - 1]; r = this.line[++this.leg]; }
    if (!r) { this.finish(); return; }
    let k = 0; while (k + 1 < r.at.length && r.at[k + 1] <= this.far) k++;
    const f = k + 1 < r.at.length ? (this.far - r.at[k]) / (r.at[k + 1] - r.at[k]) : 0, k1 = Math.min(r.x.length - 1, k + 1);
    const px = (r.x[k] + (r.x[k1] - r.x[k]) * f) * TILE, py = (r.y[k] + (r.y[k1] - r.y[k]) * f) * TILE;
    // the rules' map, laid again when a chunk's border is crossed
    const cx = Math.floor(px / TILE / N), cy = Math.floor(py / TILE / N);
    if (cx !== this.wcx || cy !== this.wcy) {
      const t = performance.now();
      this.map = layLand(o, land, cx, cy, { next: () => this.nextId++ });
      this.lays.push(performance.now() - t);
      this.wcx = cx; this.wcy = cy;
      for (const [key, p] of this.pics) if (Math.abs(p.chunk.cx - cx) > 2 || Math.abs(p.chunk.cy - cy) > 2 || !this.map.chunks.includes(p.chunk)) this.drop(key);
    }
    // the pictures: the three by three in sight, one new one a frame at most
    let painted = false;
    for (let j = -1; j <= 1 && !painted; j++) for (let i = -1; i <= 1 && !painted; i++) {
      const key = `land_${cx + i}_${cy + j}`;
      if (this.pics.has(key)) continue;
      const t = performance.now();
      const chunk = this.map.chunks.find((c) => c.cx === cx + i && c.cy === cy + j)!;
      this.textures.addCanvas(key, paintChunk(this, this.map, cx + i, cy + j));
      const img = this.add.image((cx + i) * N * TILE, (cy + j) * N * TILE, key).setOrigin(0).setScale(S).setDepth(0);
      const trees = chunk.props.map((q) => this.add.image(q.x, q.y + TILE / 2, `prop_${q.look}_decor`).setOrigin(0.5, 1).setScale(S).setDepth(q.y + TILE / 2 - 2));
      this.pics.set(key, { key, img, trees, chunk });
      this.paints.push(performance.now() - t);
      painted = true;
    }
    while (this.pics.size > CONTINENT.pictures) this.drop(this.pics.keys().next().value as string);
    this.most.pictures = Math.max(this.most.pictures, this.pics.size);
    let sprites = 0; for (const p of this.pics.values()) sprites += p.trees.length;
    this.most.sprites = Math.max(this.most.sprites, sprites);
    this.cameras.main.setScroll(px - W / 2, py - H / 2);
    this.frames.push(performance.now() - t0);
  }

  private drop(key: string) {
    const p = this.pics.get(key);
    if (!p) return;
    p.img.destroy(); for (const t of p.trees) t.destroy();
    this.textures.remove(key);
    this.pics.delete(key);
  }

  private finish() {
    this.done = true;
    const sorted = (a: number[]) => a.slice().sort((x, y) => x - y), at = (a: number[], q: number) => (a.length ? sorted(a)[Math.min(a.length - 1, Math.floor(a.length * q))] : 0);
    for (const key of [...this.pics.keys()]) this.drop(key);
    (window as unknown as { gc?: () => void }).gc?.();
    const heap = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory?.usedJSHeapSize ?? 0;
    const o = (this as unknown as { o: ReturnType<typeof makeWorld> }).o;
    (window as unknown as { __dst: Record<string, unknown> }).__dst.landProbeResult = {
      pace: this.pace, frames: this.frames.length,
      frameMs: { half: at(this.frames, 0.5), most: at(this.frames, 0.99), worst: at(this.frames, 1) },
      paintMs: { n: this.paints.length, half: at(this.paints, 0.5), worst: at(this.paints, 1) },
      layMs: { n: this.lays.length, half: at(this.lays, 0.5), worst: at(this.lays, 1) },
      most: this.most, chunksKept: landOf(planOf(o)).chunks.size, chunksMade: landOf(planOf(o)).made,
      heapMb: { start: this.heap0 / 1e6, end: heap / 1e6 },
    };
  }
}
