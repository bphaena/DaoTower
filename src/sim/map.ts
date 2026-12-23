// Builds the floors: tower floors (with a sealed guardian room), the overworld and the Heavenly Realm.

import { TILE } from '../data/balance';
import { ENEMIES } from '../data/enemies';
import { BOSS_ROOM, BOSS_ROOMS, type FloorDef } from '../data/floors';
import type { Rng } from './rng';
import { TRIAL_ROOMS, TRIAL_ROOMS_SMALL } from '../data/trials';
import { inArea, layoutGrove, layoutHideout, layoutNatural, layoutRooms, layoutTrial, roomCells } from './layout';
import { trialKind } from './trials';
import { T_BOSS, T_FLOOR, T_LOW, T_PATH, T_POOL, T_SOLID, T_WALL, type Floor, type Furniture, type Prop, type PropKind } from './types';

export { T_PATH };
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
  if (t === T_LOW || t === T_POOL) return LOW_HEIGHT;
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

export function buildFloor(def: FloorDef, rng: Rng, ids: { next: () => number }, furniture: Furniture[] = []): Floor {
  const w = def.width, h = def.height;
  const tiles = new Uint8Array(w * h);
  const set = (x: number, y: number, t: number) => { tiles[y * w + x] = t; };
  const get = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? T_WALL : tiles[y * w + x]);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) set(x, y, x === 0 || y === 0 || x === w - 1 || y === h - 1 ? T_WALL : T_FLOOR);

  const props: Prop[] = [];
  const addProp = (kind: PropKind, tx: number, ty: number, solid = true): Prop => {
    const p: Prop = { id: ids.next(), kind, x: center(tx), y: center(ty) };
    if (kind === 'furnace') { p.refineT = 0; p.pending = null; p.lastBreakthrough = false; }
    if (kind === 'portal' || kind === 'chest') p.open = false;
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
  const floor: Floor = { def, w, h, tiles, props, spawn: { x: center(midX), y: center(h - 3) }, time: 0, mercyT: 0, webs: [], objectiveDone: false, bossAwake: false, gate: [], gateClosed: false, fightT: 0, areas: [], keys: 0, risers: [], stock: [] };

  if (def.kind === 'fight') {
    // a floor of rooms starts as solid rock, and the rooms are cut into it
    const roomy = def.shape === 'rooms';
    if (roomy) for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) set(x, y, T_WALL);
    addProp('arrival', midX, h - 2, false);
    let doorTile: { tx: number; ty: number } | null = null;

    // The guardian room: a big walled room in the far (top) part of the floor with one door on its south side.
    // The way up is inside it, on the far wall, behind the guardian.
    if (def.boss) {
      const behavior = ENEMIES[def.boss].behavior;
      const size = BOSS_ROOMS[behavior] ?? BOSS_ROOMS.default;
      const bw = size.width, bh = size.height;
      // on a floor of rooms the guardian room lines up with the grid the rooms sit in, so it costs as few of them as it can
      const cells = roomCells(w, h);
      const bx = roomy ? Math.round(cells.x0 + rng.int(0, cells.cols - 2) * cells.cw) + 3 : rng.int(4, Math.max(4, w - 5 - bw));
      const by = roomy ? 4 : rng.int(4, Math.max(4, Math.floor(h * 0.45) - bh));
      for (let y = by - 1; y <= by + bh; y++) for (let x = bx - 1; x <= bx + bw; x++) {
        const inside = x >= bx && x < bx + bw && y >= by && y < by + bh;
        set(x, y, inside ? T_BOSS : T_WALL);
      }
      const d0 = bx + Math.floor((bw - BOSS_ROOM.doorWidth) / 2);
      for (let x = d0; x < d0 + BOSS_ROOM.doorWidth; x++) { set(x, by + bh, T_BOSS); floor.gate.push((by + bh) * w + x); }
      floor.bossRoom = { tx: bx, ty: by, tw: bw, th: bh, doorX: center(d0 + 1), doorY: center(by + bh) };
      doorTile = { tx: d0 + 1, ty: by + bh + 1 };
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

    const shape = def.shape ?? 'open';
    /** the guardian room and its walls: nothing may be carved through these */
    const guarded = (tx: number, ty: number) => !!br && tx >= br.tx - 1 && tx <= br.tx + br.tw && ty >= br.ty - 1 && ty <= br.ty + br.th;
    const inner = (tx: number, ty: number) => tx > 0 && ty > 0 && tx < w - 1 && ty < h - 1;

    /** Grow natural-looking blobs of `tile` (cave rock, or pools) over the open floor. */
    const blobs = (tile: number, fill: number, rounds: number) => {
      let on = new Uint8Array(w * h);
      const free = (x: number, y: number) => inner(x, y) && get(x, y) === T_FLOOR && !keepClear(x, y);
      for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) if (free(x, y) && rng.chance(fill)) on[y * w + x] = 1;
      for (let k = 0; k < rounds; k++) {
        const next = new Uint8Array(w * h);
        for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
          if (!free(x, y)) continue;
          let n = 0;
          for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
            const ax = x + dx, ay = y + dy;
            if (!inner(ax, ay)) { if (tile === T_WALL) n++; } else if (on[ay * w + ax]) n++;
          }
          next[y * w + x] = n >= 5 ? 1 : 0;
        }
        on = next;
      }
      for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) if (on[y * w + x]) set(x, y, tile);
    };

    if (shape === 'cave') blobs(T_WALL, 0.43, 4);
    else if (shape === 'pools') blobs(T_POOL, 0.4, 3);

    // Free-standing wall sections break open ground into areas. Each keeps a 2-tile gap
    // from everything else, so they can never seal anything off.
    const partitions = shape === 'open' ? (def.partitions ?? 0) : shape === 'pools' ? Math.round((def.partitions ?? 0) / 2) : 0;
    for (let i = 0; i < partitions; i++) {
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

    // The key areas, and the roads (or corridors) that join them, where you arrive and the guardian room.
    const ground = { def, rng, floor, w, h, tiles, addProp, spawn: { tx: midX, ty: h - 3 }, guarded, keepClear };
    if (roomy) layoutRooms(ground, doorTile); else layoutNatural(ground, doorTile);
    // some floors hide a market, off the roads (src/sim/hideout.ts says which)
    if (def.hideout) layoutHideout(ground, def.hideout, roomy);
    // and some a puzzle room (src/sim/trials.ts says which, and which puzzle opens it)
    if (def.trial) layoutTrial(ground, def.trial, roomy, TRIAL_ROOMS[trialKind(def.trial)], TRIAL_ROOMS_SMALL[trialKind(def.trial)]);
    // and about one in two some rich ground, guarded (src/sim/grove.ts)
    if (def.grove) layoutGrove(ground, def.grove, roomy);

    // Whatever the shape, every piece of open ground must be reachable from where you arrive:
    // small cut-off pockets are filled in, bigger ones get a passage dug through to them.
    {
      const walk = (i: number) => tiles[i] === T_FLOOR || tiles[i] === T_BOSS || tiles[i] === T_PATH;
      const flood = (start: number, mark: Uint8Array, id: number): number[] => {
        const out = [start]; mark[start] = id;
        for (let k = 0; k < out.length; k++) {
          const i = out[k], x = i % w, y = (i - x) / w;
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const nx = x + dx, ny = y + dy, ni = ny * w + nx;
            if (!inner(nx, ny) || mark[ni] || !walk(ni)) continue;
            mark[ni] = id; out.push(ni);
          }
        }
        return out;
      };
      const start = (h - 3) * w + midX;
      tiles[start] = T_FLOOR;
      for (let guard = 0; guard < 200; guard++) {
        const mark = new Uint8Array(w * h);
        flood(start, mark, 1);
        let pocket: number[] | null = null;
        for (let i = 0; i < w * h && !pocket; i++) if (!mark[i] && walk(i)) pocket = flood(i, mark, 2);
        if (!pocket) break;
        const holdsRoom = pocket.some((i) => tiles[i] === T_BOSS);
        if (pocket.length < 24 && !holdsRoom) { for (const i of pocket) tiles[i] = shape === 'pools' ? T_POOL : T_WALL; continue; }
        // dig the shortest passage from this pocket to the main ground
        const from = new Int32Array(w * h).fill(-1);
        let q = pocket.filter((i) => tiles[i] !== T_BOSS || !holdsRoom).slice();
        if (!q.length) q = pocket.slice();
        for (const i of q) from[i] = i;
        let hit = -1;
        for (let k = 0; k < q.length && hit < 0; k++) {
          const i = q[k], x = i % w, y = (i - x) / w;
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const nx = x + dx, ny = y + dy, ni = ny * w + nx;
            // never dig through the guardian room's walls, nor through an area's own (a vault must stay a vault)
            if (!inner(nx, ny) || from[ni] >= 0 || ((guarded(nx, ny) || inArea(floor, nx, ny)) && !walk(ni))) continue;
            from[ni] = i;
            if (mark[ni] === 1) { hit = ni; break; }
            q.push(ni);
          }
        }
        if (hit < 0) { for (const i of pocket) if (tiles[i] === T_FLOOR) tiles[i] = T_WALL; continue; }
        for (let i = hit; from[i] !== i; i = from[i]) {
          if (!walk(i)) tiles[i] = T_FLOOR;
          const x = i % w, y = (i - x) / w;
          // two tiles wide, so nothing gets wedged in it
          for (const [dx, dy] of [[1, 0], [0, 1], [1, 1]]) { const nx = x + dx, ny = y + dy; if (inner(nx, ny) && !guarded(nx, ny) && !inArea(floor, nx, ny) && !walk(ny * w + nx)) tiles[ny * w + nx] = T_FLOOR; }
        }
      }
    }

    /** an obstacle may only stand where there is open floor all round it, so there is always a way past */
    const roomFor = (tx: number, ty: number, wide = 1) => {
      for (let y = ty - 1; y <= ty + 1; y++) for (let x = tx - 1; x <= tx + wide; x++) if (get(x, y) !== T_FLOOR || keepClear(x, y) || inArea(floor, x, y, 1)) return false;
      return true;
    };
    // Low obstacles and tall scenery on a coarse grid.
    const clutter = def.clutter ?? 0;
    for (let gy = 3; gy < h - 4; gy += 4) for (let gx = 3; gx < w - 4; gx += 4) {
      const tx = gx + rng.int(0, 1), ty = gy + rng.int(0, 1);
      if (!roomFor(tx, ty, 2)) continue;
      const roll = rng.next();
      if (roll < clutter * 0.6) { set(tx, ty, T_LOW); if (rng.chance(0.6)) set(tx + 1, ty, T_LOW); }
      else if (roll < clutter) { addProp('decor', tx, ty); if (rng.chance(0.35)) addProp('decor', tx + 1, ty); }
    }
    // Refining furnaces (risky to use mid-fight) and treasure chests, spread apart.
    const placed: { tx: number; ty: number }[] = [];
    const scatter = (kind: PropKind, count: number, apart: number, fromSpawn: number) => {
      for (let n = 0; n < count; n++) {
        for (let tries = 0; tries < 400; tries++) {
          const tx = rng.int(4, w - 5), ty = rng.int(4, h - 6);
          if (!roomFor(tx, ty)) continue;
          if (Math.hypot(tx - midX, ty - (h - 3)) < fromSpawn) continue;
          if (placed.some((s) => Math.hypot(s.tx - tx, s.ty - ty) < apart)) continue;
          addProp(kind, tx, ty);
          placed.push({ tx, ty });
          break;
        }
      }
    };
    scatter('furnace', def.furnaces ?? 0, 22, 8);
    scatter('chest', def.chests ?? 0, 14, 16);
    // a vault's door is shut until the key comes (see src/sim/areas.ts)
    for (const a of floor.areas) for (const i of a.door) tiles[i] = T_SOLID;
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
    addProp('workbench', 13, 6); // V3 stage 2: food and qi fruits are made here
    // D10 — your own house, at the south end of the village
    {
      const hx = midX + 4, hy = h - 5;
      for (let y = hy; y < hy + 3; y++) for (let x = hx; x < hx + 6; x++) set(x, y, T_SOLID);
      const home = addProp('home', hx + 2, hy + 2, false);
      home.x += TILE / 2;
      for (let y = 18; y < h - 1; y++) if (get(midX + 2, y) === T_FLOOR) set(midX + 2, y, T_PATH);
      for (let x = midX + 2; x < hx + 7; x++) if (get(x, h - 2) === T_FLOOR) set(x, h - 2, T_PATH);
    }
    // scenery: blossom trees round the edge, crates, a few villagers
    for (const [tx, ty] of [[2, 2], [2, 10], [2, 20], [w - 3, 2], [w - 3, 10], [w - 3, 20], [11, 21], [13, 3], [w - 14, 3], [7, 21], [w - 3, 15]]) addProp('decor', tx, ty);
    for (const [tx, ty] of [[11, 6], [w - 12, 6], [w - 12, 15], [14, 12], [w - 15, 12]]) set(tx, ty, T_LOW);
    const npc = (look: string, tx: number, ty: number) => { addProp('npc', tx, ty).look = look; };
    npc('elder', midX + 3, 4);
    npc('villager', 13, 10);
    npc('child', w - 14, 19);
  } else if (def.kind === 'house') {
    // D10 — inside your house: one room. The door is in the south wall; a mirror stands by the north one.
    floor.spawn = { x: center(midX), y: center(h - 3) };
    addProp('door', midX, h - 1, false);
    addProp('mirror', 3, 1, true);
    for (const it of furniture) {
      if (it.tx < 1 || it.ty < 1 || it.tx >= w - 1 || it.ty >= h - 1 || get(it.tx, it.ty) !== T_FLOOR) continue;
      addProp('furniture', it.tx, it.ty, it.solid).look = it.id;
    }
  } else if (def.kind === 'test') {
    // the test room: one bare room with a little cover
    floor.spawn = { x: center(midX), y: center(h - 4) };
    for (const [tx, ty] of [[6, 8], [w - 8, 8], [midX - 1, 6]]) { set(tx, ty, T_LOW); set(tx + 1, ty, T_LOW); }
    addProp('furnace', 3, h - 4); // a slot machine of its own, in no land: what it lands on is up to what you feed it
    addProp('smith', w - 4, h - 4); // and a blacksmith, for the forge
  } else {
    // D59 — the Heavenly Realm: one room. A stele that remembers, an altar for your true form, and a gate back into the world.
    floor.spawn = { x: center(midX), y: center(h - 6) };
    addProp('worldGate', midX, 0, false);
    addProp('stele', 6, 6);
    addProp('altar', w - 7, 6);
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
    if (tileAt(f, tx, ty) === T_FLOOR && !inArea(f, tx, ty, 1)) return { x: center(tx), y: center(ty) };
  }
  return { ...f.spawn };
}
