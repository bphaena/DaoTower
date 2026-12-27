// THE LAND ON THE SCREEN (the continuous world; docs/OVERWORLD_CONTINUOUS.md, section 5). The land is painted a chunk
// at a time: one small picture for each chunk in sight (16 art pixels a tile, shown at 3x, as a floor's picture is),
// made as the chunk comes into the ring round the party and dropped as it leaves. No rules in here.

import type Phaser from 'phaser';
import { assetImage } from '../assets/loader';
import { TILE } from '../data/balance';
import { CONTINENT, LAND_GROUNDS, SEA } from '../data/continent';
import { TILESETS } from '../data/floors';
import type { LandMap } from '../sim/chunks';
import { T_ALT, T_LOW, T_PATH, T_POOL, T_WALL } from '../sim/types';
import { S } from './menus/host';

const N = CONTINENT.chunk, A = TILE / S;
/** The tileset of a ground by its number (the sea is painted with a river crossing's water). */
const SETS = [...LAND_GROUNDS.map((g) => `ground_${g}`), 'ground_crossing'];
/** Water wherever a ground has none of its own to paint (a river through a plain). */
const WATER = 'tile_ground_crossing_pool';

/**
 * Paint the chunk (cx, cy) of the land from the party's map `m` (which must hold it). A tile at the map's own edge is
 * painted as if the land went on the same beyond it. `rim`: for a tile of a settlement's stone wall, how heavy that
 * wall is (1 or 2); 0 or nothing for every other tile.
 */
export function paintChunk(scene: Phaser.Scene, m: LandMap, cx: number, cy: number, rim?: (x: number, y: number) => number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = N * A; canvas.height = N * A;
  const c = canvas.getContext('2d')!;
  c.imageSmoothingEnabled = false;
  const x0 = cx * N - m.ox, y0 = cy * N - m.oy; // (the chunk's corner, in the map's own tiles)
  const at = (x: number, y: number) => m.tiles[Math.max(0, Math.min(m.w - 1, x)) + Math.max(0, Math.min(m.h - 1, y)) * m.w];
  const put = (key: string, tx: number, ty: number) => c.drawImage(assetImage(scene, key), tx * A, ty * A, A, A);
  for (let ty = 0; ty < N; ty++) for (let tx = 0; tx < N; tx++) {
    const x = x0 + tx, y = y0 + ty, i = x + y * m.w, t = m.tiles[i], g = m.ground[i], set = SETS[g], ts = TILESETS[set];
    if (g === SEA || t === T_POOL) {
      // water (the sea, a river, a pool; a marsh's own bog), with a dark lip where the bank is
      put(g !== SEA && ts.pool ? `tile_${set}_pool` : WATER, tx, ty);
      c.fillStyle = 'rgba(0,0,0,0.42)';
      if (at(x, y - 1) !== T_POOL) c.fillRect(tx * A, ty * A, A, 3);
      c.fillStyle = 'rgba(0,0,0,0.25)';
      if (at(x - 1, y) !== T_POOL) c.fillRect(tx * A, ty * A, 1, A);
      if (at(x + 1, y) !== T_POOL) c.fillRect(tx * A + A - 1, ty * A, 1, A);
      c.fillStyle = 'rgba(255,255,255,0.16)';
      if (at(x, y + 1) !== T_POOL) c.fillRect(tx * A, ty * A + A - 1, A, 1);
    } else if (t === T_WALL) {
      const heavy = rim?.(x + m.ox, y + m.oy) ?? 0;
      put(`tile_${heavy ? `rampart${heavy}` : set}_${at(x, y + 1) === T_WALL ? 'wall' : 'face'}`, tx, ty);
    } else if (t === T_PATH) {
      // a road with water beside it is a bridge
      put(at(x - 1, y) === T_POOL || at(x + 1, y) === T_POOL || at(x, y - 1) === T_POOL || at(x, y + 1) === T_POOL ? 'tile_bridge' : 'tile_path', tx, ty);
    } else if (t === T_ALT) put(ts.alt ? `tile_${set}_alt` : `tile_${set}_floor`, tx, ty);
    else {
      put(`tile_${set}_floor`, tx, ty);
      if (t === T_LOW) put(`tile_${set}_low`, tx, ty);
    }
  }
  return canvas;
}
