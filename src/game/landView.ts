// THE LAND ON THE SCREEN, AS THE PARTY WALKS IT (the continuous world, piece 2). The rules keep a window of 25 chunks
// round the party (src/sim/window.ts). The screen paints only the chunks near what the camera shows: one small
// picture each (src/game/chunkPicture.ts), with the trees that stand in it, made as it comes near and dropped as it
// falls behind. AT MOST ONE PICTURE IS PAINTED IN A FRAME (the plan's section 7), but for the frame the party is set
// down somewhere, when everything in sight is painted at once (as a place's own picture always was).
// No rules in here.

import type Phaser from 'phaser';
import { TILE } from '../data/balance';
import { CONTINENT } from '../data/continent';
import type { Chunk } from '../sim/chunks';
import type { Floor } from '../sim/types';
import { paintChunk } from './chunkPicture';
import { S } from './menus/host';

type Img = Phaser.GameObjects.Image;
const N = CONTINENT.chunk, SIDE = N * TILE;
/** A picture is ready this many tiles before the camera would show its chunk. */
const LOOK = 12;

interface Pic { key: string; img: Img; trees: Img[]; chunk: Chunk; sig: string; used: number }

export class LandView {
  private pics = new Map<number, Pic>();
  private n = 0;
  private tick = 0;
  /** how many pictures were painted, and the most alive at once: for the browser check (the plan's section 7) */
  painted = 0; most = 0; paintMs: number[] = [];
  /** the most painted in one frame, but for the frames in which the party had just been set down */
  mostInFrame = 0;
  private names = new WeakMap<object, number>();

  constructor(private scene: Phaser.Scene) {
    // (pictures outlive a scene: those of a journey before this one are dropped here)
    for (const key of scene.textures.getTextureKeys()) if (key.startsWith('land_')) scene.textures.remove(key);
  }

  get count(): number { return this.pics.size; }
  get trees(): number { let t = 0; for (const p of this.pics.values()) t += p.trees.length; return t; }

  /** Drop every picture (the party was set down somewhere else, or left the land). */
  reset(): void { for (const k of [...this.pics.keys()]) this.drop(k); }

  private drop(k: number): void {
    const p = this.pics.get(k);
    if (!p) return;
    p.img.destroy(); for (const t of p.trees) t.destroy();
    this.scene.textures.remove(p.key);
    this.pics.delete(k);
  }

  /** What a chunk's picture was painted from, beyond the chunk itself: the places that lie on it, as they stood. */
  private sigOf(f: Floor, c: Chunk): string {
    const x0 = c.cx * N, y0 = c.cy * N;
    let s = '';
    for (const st of f.land!.stands) {
      if (st.x >= x0 + N + 1 || st.y >= y0 + N + 1 || st.x + st.floor.w <= x0 - 1 || st.y + st.floor.h <= y0 - 1) continue;
      let id = this.names.get(st.floor);
      if (id === undefined) { id = ++this.n; this.names.set(st.floor, id); }
      s += `${id},`;
    }
    return s;
  }

  /**
   * Each frame: the pictures of the chunks the camera shows, and of those a little beyond, are there. `all`: paint
   * every one that is missing now (the party has just been set down); else `most` (one, or none in a frame in which
   * the rules laid the map again).
   */
  sync(f: Floor, view: { x: number; y: number; width: number; height: number }, all: boolean, most = 1): void {
    const l = f.land;
    if (!l) { if (this.pics.size) this.reset(); return; }
    this.tick++;
    // a picture whose chunk has left the rules' window, or was made again, or whose places have changed, is dropped
    const live = new Map<number, Chunk>();
    for (const c of l.chunks) live.set(c.cx * 65536 + c.cy, c);
    for (const [k, p] of this.pics) { const c = live.get(k); if (c !== p.chunk || this.sigOf(f, p.chunk) !== p.sig) this.drop(k); }
    const pad = LOOK * TILE;
    const cx0 = Math.floor((view.x - pad) / SIDE), cx1 = Math.floor((view.x + view.width + pad) / SIDE), cy0 = Math.floor((view.y - pad) / SIDE), cy1 = Math.floor((view.y + view.height + pad) / SIDE);
    const inView = (cx: number, cy: number): boolean => (cx + 1) * SIDE > view.x - TILE * 3 && cx * SIDE < view.x + view.width + TILE * 3 && (cy + 1) * SIDE > view.y - TILE * 3 && cy * SIDE < view.y + view.height + TILE * 6;
    // (those in sight first: a tree stands taller than its tile, so a little beyond the view's foot counts as in sight)
    const want: [number, number, boolean][] = [];
    for (let cy = cy0; cy <= cy1; cy++) for (let cx = cx0; cx <= cx1; cx++) want.push([cx, cy, inView(cx, cy)]);
    want.sort((a, b) => Number(b[2]) - Number(a[2]));
    let budget = most;
    const before = this.painted;
    for (const [cx, cy, seen] of want) {
      const k = cx * 65536 + cy, have = this.pics.get(k);
      if (have) { have.used = this.tick; continue; }
      const c = live.get(k);
      if (!c) continue;
      if (!(all && seen) && budget <= 0) continue;
      if (!(all && seen)) budget--;
      this.paint(f, c, k);
    }
    // no more than may be alive: the one looked at longest ago goes
    while (this.pics.size > CONTINENT.pictures) {
      let old = -1, at = Infinity;
      for (const [k, p] of this.pics) if (p.used < at) { at = p.used; old = k; }
      this.drop(old);
    }
    this.most = Math.max(this.most, this.pics.size);
    if (!all) this.mostInFrame = Math.max(this.mostInFrame, this.painted - before);
  }

  private paint(f: Floor, c: Chunk, k: number): void {
    const l = f.land!, t0 = performance.now(), key = `land_${++this.n}`;
    // a settlement's stone wall is its ground's edge
    const walled = l.stands.filter((st) => st.floor.def.walls);
    const rim = (x: number, y: number): number => {
      for (const st of walled) if (x >= st.x && y >= st.y && x < st.x + st.floor.w && y < st.y + st.floor.h && (x === st.x || y === st.y || x === st.x + st.floor.w - 1 || y === st.y + st.floor.h - 1)) return st.floor.def.walls ?? 0;
      return 0;
    };
    this.scene.textures.addCanvas(key, paintChunk(this.scene, { ox: f.ox, oy: f.oy, w: f.w, h: f.h, tiles: f.tiles, ground: l.ground, chunks: l.chunks }, c.cx, c.cy, rim));
    const img = this.scene.add.image(c.cx * SIDE, c.cy * SIDE, key).setOrigin(0).setScale(S).setDepth(0);
    const trees = c.props.map((q) => this.scene.add.image(q.x, q.y + TILE / 2, `prop_${q.look}_decor`).setOrigin(0.5, 1).setScale(S).setDepth(q.y + TILE / 2 - 2));
    this.pics.set(k, { key, img, trees, chunk: c, sig: this.sigOf(f, c), used: this.tick });
    this.painted++;
    this.paintMs.push(performance.now() - t0);
    if (this.paintMs.length > 4000) this.paintMs.splice(0, 2000);
  }
}
