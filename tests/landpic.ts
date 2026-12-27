// A picture of a piece of the land, for looking at while it is being built (a helper for throwaway tests and for
// tests/continent.test.ts, which writes the whole land of a world to docs/worlds/). One pixel block a tile.
import { deflateSync } from 'node:zlib';
import { writeFileSync } from 'node:fs';
import { CONTINENT, LAND_GROUNDS, SEA } from '../src/data/continent';
import { TILESETS } from '../src/data/floors';
import { chunkAt, landOf } from '../src/sim/chunks';
import { planOf } from '../src/sim/continent';
import type { Overworld } from '../src/sim/overworld';
import { T_ALT, T_LOW, T_PATH, T_POOL, T_SOLID, T_WALL } from '../src/sim/types';

const crcTable = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc = (b: Uint8Array): number => { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = crcTable[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
/** Write `rgb` (three bytes a pixel) as a PNG file. */
export function writePng(file: string, w: number, h: number, rgb: Uint8Array): void {
  const raw = new Uint8Array((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) raw.set(rgb.subarray(y * w * 3, (y + 1) * w * 3), y * (w * 3 + 1) + 1);
  const chunk = (type: string, data: Uint8Array): Uint8Array => {
    const out = new Uint8Array(12 + data.length), v = new DataView(out.buffer);
    v.setUint32(0, data.length); for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
    out.set(data, 8); v.setUint32(8 + data.length, crc(out.subarray(4, 8 + data.length)));
    return out;
  };
  const head = new Uint8Array(13), hv = new DataView(head.buffer);
  hv.setUint32(0, w); hv.setUint32(4, h); head[8] = 8; head[9] = 2;
  const parts = [new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', new Uint8Array(deflateSync(raw))), chunk('IEND', new Uint8Array(0))];
  const all = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0; for (const p of parts) { all.set(p, at); at += p.length; }
  writeFileSync(file, all);
}

/** The colour of a tile of the land: its ground's own, a road, water, rock, a tree, a low thing. */
export function tileColour(tile: number, ground: number): number {
  if (ground === SEA) return 0x2a5a9a;
  const ts = TILESETS[`ground_${LAND_GROUNDS[ground]}`];
  if (tile === T_PATH) return 0xc8a86a;
  if (tile === T_POOL) return ts.pool ? ts.pool.a : 0x2a6ab8;
  if (tile === T_WALL) return ts.wall.dark;
  if (tile === T_SOLID) return ts.decor.b & 0x7f7f7f;
  if (tile === T_LOW) return ts.low.a;
  if (tile === T_ALT) return ts.alt?.base ?? ts.floor.alt;
  return ts.floor.base;
}

/**
 * A picture of the tiles from (x0, y0), `w` by `h` of them, `px` pixels a tile, with whatever `over` paints on top
 * (given a way to set one tile's colour). It makes every chunk it shows: a tool for a test, never for the game.
 */
export function landPicture(o: Overworld, file: string, x0: number, y0: number, w: number, h: number, px = 1, over?: (set: (x: number, y: number, colour: number) => void) => void): void {
  const plan = planOf(o), land = landOf(plan), N = CONTINENT.chunk;
  let n = 1; const ids = { next: () => n++ };
  const W = w * px, H = h * px, rgb = new Uint8Array(W * H * 3);
  const set = (x: number, y: number, c: number) => {
    if (x < x0 || y < y0 || x >= x0 + w || y >= y0 + h) return;
    for (let dy = 0; dy < px; dy++) for (let dx = 0; dx < px; dx++) { const i = (((y - y0) * px + dy) * W + (x - x0) * px + dx) * 3; rgb[i] = c >> 16; rgb[i + 1] = (c >> 8) & 255; rgb[i + 2] = c & 255; }
  };
  for (let cy = Math.floor(y0 / N); cy * N < y0 + h; cy++) for (let cx = Math.floor(x0 / N); cx * N < x0 + w; cx++) {
    const c = chunkAt(o, land, cx, cy, ids);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) set(cx * N + x, cy * N + y, tileColour(c.tiles[x + y * N], c.ground[x + y * N]));
    land.chunks.clear(); // (a picture of the whole land must not be what breaks the line on chunks kept)
  }
  over?.(set);
  writePng(file, W, H, rgb);
}
