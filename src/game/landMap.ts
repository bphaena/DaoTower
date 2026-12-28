// THE SMALL MAP IN THE CORNER, ON THE LAND (the continuous world, piece 2): where you truly are. It shows the land the
// rules hold round the party (160 tiles a side, a pixel a tile, the party near its middle): the grounds, the water,
// the roads, the places and their names, and what is near enough to see. It is painted again each time that map is
// laid again round the party, and holds nothing of the land beyond it. No rules in here.

import type Phaser from 'phaser';
import { shade } from '../assets/draw';
import { TILE } from '../data/balance';
import { LAND_GROUNDS } from '../data/continent';
import { TILESETS } from '../data/floors';
import { RESOURCES } from '../data/resources';
import { musterMarks, placeTitle } from '../sim/sim';
import { T_LOW, T_PATH, T_POOL, T_SOLID, T_WALL, type Floor } from '../sim/types';
import type { HudHost } from './hud';
import { W } from './menus/host';
import { css } from './ui';

const SETS = [...LAND_GROUNDS.map((g) => `ground_${g}`), 'ground_crossing'];
const rgb = (s: string): [number, number, number] => { const n = parseInt(s.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const WATER = rgb(css(TILESETS.ground_crossing.pool?.a ?? 0x2a5a8a));
/** For each ground: the colour of its floor, wall, low thing, water and road. */
const COLS = SETS.map((set, g) => {
  const ts = TILESETS[set], mm = ts.minimap;
  return { floor: rgb(mm.floor), wall: rgb(mm.wall), low: rgb(mm.low), pool: g === SETS.length - 1 ? WATER : ts.pool ? rgb(css(ts.pool.a)) : WATER, path: rgb(shade(ts.floor.base, 1.9)) };
});
/** How far the party sees what moves, in tiles (as on a floor's map). */
const SEEN = 15;

/** Paint the map again from the land under the party's feet. */
export function paintLandMap(tex: Phaser.Textures.CanvasTexture, f: Floor): void {
  const l = f.land;
  if (!l) return;
  const c = tex.getContext(), img = c.createImageData(f.w, f.h), d = img.data;
  for (let i = 0, n = f.w * f.h; i < n; i++) {
    const t = f.tiles[i], k = COLS[l.ground[i]] ?? COLS[0];
    const col = l.ground[i] === SETS.length - 1 || t === T_POOL ? k.pool : t === T_WALL ? k.wall : t === T_PATH ? k.path : t === T_LOW || t === T_SOLID ? k.low : k.floor;
    d[i * 4] = col[0]; d[i * 4 + 1] = col[1]; d[i * 4 + 2] = col[2]; d[i * 4 + 3] = 255;
  }
  c.putImageData(img, 0, 0);
  tex.refresh();
}

/** Draw the marks over the map, and the names beside it. Returns the box all of it stands in (for the pointers at the screen's edge). */
export function drawLandMap(m: HudHost, time: number): { x: number; y: number; w: number; h: number } | null {
  const g = m.miniG, w = m.world, f = w.floor, l = f.land, p = m.me, u = m.hud;
  if (!m.miniImg || !l) return null;
  const x0 = m.miniImg.x, y0 = m.miniImg.y, k = m.miniK / TILE, side = f.w * m.miniK;
  const X = (x: number) => x0 + (x - f.ox * TILE) * k, Y = (y: number) => y0 + (y - f.oy * TILE) * k;
  const inside = (x: number, y: number) => x >= f.ox * TILE && y >= f.oy * TILE && x < (f.ox + f.w) * TILE && y < (f.oy + f.h) * TILE;
  u.rect(x0 - 3, y0 - 3, side + 6, side + 6, 0x05030a, 0.7);
  u.frame(x0 - 3, y0 - 3, side + 6, side + 6, 0x4a2f66, 2);
  const dot = (x: number, y: number, size: number, color: number) => { if (inside(x, y)) g.fillStyle(color, 1).fillRect(X(x) - size / 2, Y(y) - size / 2, size, size); };
  // the places on it: the ground of each, and its name over it (kept on the map, and never over another name)
  const names: { x: number; y: number; w: number; h: number }[] = [];
  const stands = l.stands.slice().sort((a, b) => Number(w.loc.kind === 'overworld' && w.loc.nodeId === b.node) - Number(w.loc.kind === 'overworld' && w.loc.nodeId === a.node));
  for (const st of stands) {
    const ax = Math.max(x0, x0 + (st.x - f.ox) * m.miniK), ay = Math.max(y0, y0 + (st.y - f.oy) * m.miniK);
    const bx = Math.min(x0 + side, x0 + (st.x + st.floor.w - f.ox) * m.miniK), by = Math.min(y0 + side, y0 + (st.y + st.floor.h - f.oy) * m.miniK);
    if (bx - ax < 4 || by - ay < 4) continue;
    const here = w.loc.kind === 'overworld' && w.loc.nodeId === st.node;
    g.lineStyle(1, here ? 0xffffff : 0xffd23e, here ? 1 : 0.8).strokeRect(ax, ay, bx - ax, by - ay);
    const title = placeTitle(w.overworld, st.node), tw = Math.min(96, title.length * 6.2 + 4), cx = Math.max(x0 + tw / 2, Math.min(x0 + side - tw / 2, (ax + bx) / 2));
    for (const ty of [Math.max(y0 + 1, ay - 12), Math.min(y0 + side - 12, by + 1)]) {
      const box = { x: cx - tw / 2, y: ty, w: tw, h: 12 };
      if (names.some((n) => box.x < n.x + n.w && n.x < box.x + box.w && box.y < n.y + n.h && n.y < box.y + box.h)) continue;
      names.push(box);
      u.onMap.add(u.fit(cx, ty, title, 10, here ? '#ffffff' : '#ffe9a0', tw, 0.5, 0));
      break;
    }
  }
  const near = (x: number, y: number) => (x - p.x) * (x - p.x) + (y - p.y) * (y - p.y) < SEEN * TILE * SEEN * TILE;
  for (const q of f.props) {
    if (q.kind === 'node' && !q.open && near(q.x, q.y)) dot(q.x, q.y, 3, RESOURCES[q.look ?? '']?.color ?? 0x8ad86a);
    else if (q.kind === 'waystone') dot(q.x, q.y, 3, 0x7ad8ff);
  }
  for (const kp of w.pickups) if (kp.keep) dot(kp.x, kp.y, 5, 0xffa23e);
  // the people of the roads who are near enough to be bodies: a mark where each party's head walks (pale: at peace; red: steel is drawn), and each body as it comes into sight
  for (const mk of musterMarks(w)) { const mx = mk.x * TILE, my = mk.y * TILE; if (!inside(mx, my)) continue; g.lineStyle(1, mk.peace ? 0xf0e0b0 : 0xff3b3b, 1).strokeRect(X(mx) - 3, Y(my) - 3, 6, 6); }
  for (const e of w.enemies) if (near(e.x, e.y)) dot(e.x, e.y, e.cart ? 4 : e.champion ? 5 : 3, e.peace || e.cart ? 0xf0e0b0 : e.champion ? 0xff9a2e : 0xff3b3b);
  dot(p.x, p.y, 5, Math.floor(time / 250) % 2 ? 0xffffff : 0x5af0ff);
  const note = u.fit(x0 + side, y0 + side + 8, w.loc.kind === 'land' ? `the open land, near ${placeTitle(w.overworld, w.loc.near)}` : 'gold squares are places', 10, '#a8a0c0', side + 60, 1, 0);
  const edge = Math.min(x0 - 3, note.x - note.width);
  return { x: edge, y: y0 - 3, w: W - edge, h: side + 26 };
}
