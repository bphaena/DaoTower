// Builds the floors: tower floors (with a sealed guardian room), the overworld and the Heavenly Realm.

import { TILE } from '../data/balance';
import { ENEMIES } from '../data/enemies';
import { BOSS_ROOM, BOSS_ROOMS, type FloorDef } from '../data/floors';
import type { Rng } from './rng';
import { T_BOSS, T_FLOOR, T_LOW, T_SOLID, T_WALL, type Floor, type Prop, type PropKind } from './types';

export const T_PATH = 7; // a walkable path (the overworld)
export const LOW_HEIGHT = 16;

export function tileAt(f: Floor, tx: number, ty: number): number {
  if (tx < 0 || ty < 0 || tx >= f.w || ty >= f.h) return T_WALL;
  return f.tiles[ty * f.w + tx];
}
export function tileAtWorld(f: Floor, x: number, y: number): number {
  return tileAt(f, Math.floor(x / TILE), Math.floor(y / TILE));
}
/** How tall the ground/obstacle is on a tile. Walls are "infinitely" tall. */
export function tileHeight(t: number): number {
  if (t === T_WALL || t === T_SOLID) return 9999;
  if (t === T_LOW) return LOW_HEIGHT;
  return 0;
}
export const center = (t: number) => t * TILE + TILE / 2;

/** Is this world position inside the floor's guardian room? */
export function inBossRoom(f: Floor, x: number, y: number): boolean {
  const b = f.bossRoom;
  if (!b) return false;
  const tx = x / TILE, ty = y / TILE;
  return tx >= b.tx && tx < b.tx + b.tw && ty >= b.ty && ty < b.ty + b.th;
}

export function buildFloor(def: FloorDef, rng: Rng, ids: { next: () => number }): Floor {
  const w = def.width, h = def.height;
  const tiles = new Uint8Array(w * h);
  const set = (x: number, y: number, t: number) => { tiles[y * w + x] = t; };
  const get = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? T_WALL : tiles[y * w + x]);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) set(x, y, x === 0 || y === 0 || x === w - 1 || y === h - 1 ? T_WALL : T_FLOOR);

  const props: Prop[] = [];
  const addProp = (kind: PropKind, tx: number, ty: number, solid = true): Prop => {
    const p: Prop = { id: ids.next(), kind, x: center(tx), y: center(ty) };
    if (kind === 'furnace') { p.refineT = 0; p.pending = null; p.lastBreakthrough = false; }
    if (kind === 'portal') p.open = false;
    if (solid) set(tx, ty, T_SOLID);
    props.push(p);
    return p;
  };
  /** a market stall or workshop: four tiles wide, with the prop centred on it */
  const addStall = (kind: PropKind, tx: number, ty: number): Prop => {
    for (let x = tx; x < tx + 4; x++) set(x, ty, T_SOLID);
    const p = addProp(kind, tx + 1, ty);
    p.x += TILE / 2;
    return p;
  };
  const midX = Math.floor(w / 2);
  const floor: Floor = { def, w, h, tiles, props, spawn: { x: center(midX), y: center(h - 3) }, time: 0, mercyT: 0, objectiveDone: false, bossAwake: false, gate: [], gateClosed: false, fightT: 0 };

  if (def.kind === 'fight') {
    addProp('arrival', midX, h - 2, false);

    // The guardian room: a big walled room in the far (top) part of the floor with one door on its south side.
    // The way up is inside it, on the far wall, behind the guardian.
    if (def.boss) {
      const behavior = ENEMIES[def.boss].behavior;
      const size = BOSS_ROOMS[behavior] ?? BOSS_ROOMS.default;
      const bw = size.width, bh = size.height;
      const bx = rng.int(4, Math.max(4, w - 5 - bw));
      const by = rng.int(4, Math.max(4, Math.floor(h * 0.45) - bh));
      for (let y = by - 1; y <= by + bh; y++) for (let x = bx - 1; x <= bx + bw; x++) {
        const inside = x >= bx && x < bx + bw && y >= by && y < by + bh;
        set(x, y, inside ? T_BOSS : T_WALL);
      }
      const d0 = bx + Math.floor((bw - BOSS_ROOM.doorWidth) / 2);
      for (let x = d0; x < d0 + BOSS_ROOM.doorWidth; x++) { set(x, by + bh, T_BOSS); floor.gate.push((by + bh) * w + x); }
      floor.bossRoom = { tx: bx, ty: by, tw: bw, th: bh, doorX: center(d0 + 1), doorY: center(by + bh) };
      const cx = bx + Math.floor(bw / 2), cy = by + Math.floor(bh / 2);
      const pillar = (x: number, y: number) => set(x, y, T_WALL);
      const low = (x: number, y: number) => { set(x, y, T_LOW); set(x + 1, y, T_LOW); };
      if (behavior === 'tyrant') {
        // four big pillars to break up the charge
        for (const [px, py] of [[bx + 6, by + 5], [bx + bw - 8, by + 5], [bx + 6, by + bh - 7], [bx + bw - 8, by + bh - 7]]) { pillar(px, py); pillar(px + 1, py); pillar(px, py + 1); pillar(px + 1, py + 1); }
      } else if (behavior === 'sorcerer') {
        // two rows of pillars: the only cover from the beams
        for (const px of [bx + 5, cx - 1, bx + bw - 6]) { pillar(px, by + 6); pillar(px, by + bh - 7); }
        pillar(bx + 9, cy); pillar(bx + bw - 10, cy);
      } else if (behavior === 'duelist') {
        // low cover (shots fly over it) and a pillar in each corner
        for (const [px, py] of [[bx + 4, by + 4], [bx + bw - 5, by + 4], [bx + 4, by + bh - 5], [bx + bw - 5, by + bh - 5]]) pillar(px, py);
        low(cx - 6, cy - 3); low(cx + 5, cy - 3); low(cx - 6, cy + 3); low(cx + 5, cy + 3);
      } else {
        // a war camp: low cover and a couple of pillars
        pillar(bx + 6, cy); pillar(bx + bw - 7, cy);
        for (const tx of [bx + 3, bx + 9, bx + bw - 11, bx + bw - 5]) { low(tx, by + 4); low(tx, by + bh - 5); }
      }
      addProp('portal', cx, by - 1, false);
      addProp('sealSign', d0 - 1, by + bh, false);
      addProp('sealSign', d0 + BOSS_ROOM.doorWidth, by + bh, false);
    }

    const br = floor.bossRoom;
    const keepClear = (tx: number, ty: number) =>
      (Math.abs(tx - midX) < 5 && ty > h - 8) || // where you arrive
      (!!br && tx >= br.tx - 3 && tx <= br.tx + br.tw + 2 && ty >= br.ty - 3 && ty <= br.ty + br.th + 6);

    // Free-standing wall sections break the floor into areas. Each keeps a 2-tile gap
    // from everything else, so they can never seal anything off.
    for (let i = 0; i < (def.partitions ?? 0); i++) {
      for (let tries = 0; tries < 30; tries++) {
        const horiz = rng.chance(0.5), len = rng.int(5, 12);
        const pw = horiz ? len : 1, ph = horiz ? 1 : len;
        const px = rng.int(4, w - 5 - pw), py = rng.int(4, h - 5 - ph);
        let ok = true;
        for (let y = py - 2; y < py + ph + 2 && ok; y++) for (let x = px - 2; x < px + pw + 2; x++) if (get(x, y) !== T_FLOOR || keepClear(x, y)) { ok = false; break; }
        if (!ok) continue;
        for (let y = py; y < py + ph; y++) for (let x = px; x < px + pw; x++) set(x, y, T_WALL);
        break;
      }
    }

    // Low obstacles and tall scenery on a coarse grid, so there is always a way around them.
    const clutter = def.clutter ?? 0;
    for (let gy = 3; gy < h - 4; gy += 4) for (let gx = 3; gx < w - 4; gx += 4) {
      const tx = gx + rng.int(0, 1), ty = gy + rng.int(0, 1);
      if (keepClear(tx, ty) || get(tx, ty) !== T_FLOOR || get(tx + 1, ty) !== T_FLOOR) continue;
      const roll = rng.next();
      if (roll < clutter * 0.6) { set(tx, ty, T_LOW); if (rng.chance(0.6)) set(tx + 1, ty, T_LOW); }
      else if (roll < clutter) { addProp('decor', tx, ty); if (rng.chance(0.35)) addProp('decor', tx + 1, ty); }
    }
    // Refining furnaces out on the open floor (risky to use mid-fight), spread apart.
    const placed: { tx: number; ty: number }[] = [];
    for (let n = 0; n < (def.furnaces ?? 0); n++) {
      for (let tries = 0; tries < 300; tries++) {
        const tx = rng.int(6, w - 7), ty = rng.int(6, h - 8);
        if (get(tx, ty) !== T_FLOOR || get(tx, ty + 1) !== T_FLOOR || keepClear(tx, ty)) continue;
        if (placed.some((s) => Math.hypot(s.tx - tx, s.ty - ty) < 22)) continue;
        addProp('furnace', tx, ty);
        placed.push({ tx, ty });
        break;
      }
    }
  } else if (def.kind === 'town') {
    // D9 — the overworld: a small safe village. The tower stands at the north end.
    floor.spawn = { x: center(midX), y: center(5) };
    addProp('towerGate', midX, 0, false);
    // paths: from the gate down the middle, and across to the four services
    for (let y = 1; y < h - 3; y++) { set(midX - 1, y, T_PATH); set(midX, y, T_PATH); }
    for (const py of [8, 17]) for (let x = 6; x < w - 6; x++) if (get(x, py) === T_FLOOR) set(x, py, T_PATH);
    // houses behind each service, then the service itself facing the path
    for (const [hx, hy] of [[4, 3], [w - 10, 3], [4, 12], [w - 10, 12]]) {
      for (let y = hy; y < hy + 3; y++) for (let x = hx; x < hx + 6; x++) set(x, y, T_SOLID);
      const house = addProp('house', hx + 2, hy + 2, false);
      house.x += TILE / 2;
    }
    addStall('healer', 5, 6);
    addStall('shop', w - 9, 6);
    addStall('smith', 5, 15);
    addStall('storage', w - 9, 15);
    addProp('furnace', 12, 15);
    // scenery: blossom trees round the edge, crates, a few villagers
    for (const [tx, ty] of [[2, 2], [2, 10], [2, 20], [w - 3, 2], [w - 3, 10], [w - 3, 20], [11, 21], [w - 12, 21], [13, 3], [w - 14, 3], [7, 21], [w - 8, 21]]) addProp('decor', tx, ty);
    for (const [tx, ty] of [[11, 6], [w - 12, 6], [w - 12, 15], [14, 12], [w - 15, 12]]) set(tx, ty, T_LOW);
    const npc = (look: string, tx: number, ty: number) => { addProp('npc', tx, ty).look = look; };
    npc('elder', midX + 3, 4);
    npc('villager', 13, 10);
    npc('child', w - 14, 19);
  } else {
    // D59 — the Heavenly Realm: one room. A stele that remembers, and a gate back into the world.
    floor.spawn = { x: center(midX), y: center(h - 6) };
    addProp('worldGate', midX, 0, false);
    const stele = addProp('stele', 6, 6);
    stele.y += 0;
    for (const [tx, ty] of [[3, 3], [w - 4, 3], [3, h - 4], [w - 4, h - 4], [midX - 5, 4], [midX + 5, 4]]) addProp('decor', tx, ty);
    for (const [tx, ty] of [[8, h - 5], [w - 9, h - 5], [w - 8, 7], [5, 11], [w - 6, 12]]) { set(tx, ty, T_LOW); set(tx + 1, ty, T_LOW); }
  }
  return floor;
}

/** The way up (tower floors only). */
export function portalOf(f: Floor): Prop | undefined {
  return f.props.find((p) => p.kind === 'portal');
}

/** A random open floor position (not a guardian room, obstacle or scenery). */
export function randomOpenSpot(f: Floor, rng: Rng): { x: number; y: number } {
  for (let i = 0; i < 500; i++) {
    const tx = rng.int(1, f.w - 2), ty = rng.int(1, f.h - 2);
    if (tileAt(f, tx, ty) === T_FLOOR) return { x: center(tx), y: center(ty) };
  }
  return { ...f.spawn };
}
