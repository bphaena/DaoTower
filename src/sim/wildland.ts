// THE LAND BETWEEN THE PLACES IS NOT EMPTY (the continuous world, piece 2; the owner, archive N146, question 5:
// "Thin wildlife (~1 pack per 3 wild chunks, clear near towns) + gathering spots").
//
// A wild PLACE is filled by src/sim/wild.ts, as it always was. This is the country between: about one chunk in three
// of wild land holds a pack of the beasts of its ground, and about one in four a thing to gather. Which chunks, and
// where in them, is worked out from the world's seed and the chunk alone (the land's own dice, src/sim/continent.ts:
// never the world's), so the same pack waits in the same wood every time.
//
// NOTHING OF IT IS KEPT ON THE MAP (the owner's rule A2). A pack is set down when its chunk comes onto the map under
// the party's feet and taken off when it leaves. What a life remembers is plain JSON with the life (`Run.land`): for
// a chunk, how many of its pack are beaten and the day they are back, and the day its spot has grown again. The list
// has a top (CONTINENT.memo), and an entry is dropped the day nothing in it is still true: so beasts that come back
// can never be farmed for ever, and the save never grows with the walking.

import { TILE } from '../data/balance';
import { CONTINENT, LAND_GROUNDS, SEA } from '../data/continent';
import { ENEMIES } from '../data/enemies';
import { GOODS, GROUNDS, WILDS, type GroundId } from '../data/overworld';
import { RESOURCES, WILD_RESOURCE } from '../data/resources';
import { chunkSpot, type Chunk } from './chunks';
import { hash, nearSite, roadsIn, type Plan } from './continent';
import { newId } from './core';
import { spawnEnemy } from './enemies';
import { center } from './map';
import { settlementAt, type Overworld } from './overworld';
import { T_ALT, T_FLOOR, type Prop, type World } from './types';
import { wildLevel } from './wild';

const N = CONTINENT.chunk;
/** What a life remembers of one chunk of the land between the places. k: the chunk (`chunkSpot`). n beasts of its pack are beaten until `day`. Its gathering spot is bare until `got`. */
export interface LandMemo { k: number; day?: number; n?: number; got?: number }
/**
 * A chunk's wild things while it is on the map under the party's feet: `set` beasts were set down, `away` more were
 * still away then (back on the day `till`); its thing to gather. And what has happened since, so that what the life
 * remembers says the same however often it is written: `beaten` of them, back on `day`; the spot gathered, grown again
 * on `got`. `due`: one of those days has come, and the chunk is to be filled anew.
 */
export interface ChunkWild { set: number; spot: Prop | null; away: number; till: number; beaten?: number; day?: number; got?: number; due?: true }

const walk = (t: number): boolean => t === T_FLOOR || t === T_ALT;
/** An open tile of a chunk, well inside it, with open ground all round: the first of a few the chunk's own dice name. Null: none of them is. */
function openSpot(plan: Plan, c: Chunk, salt: number): { x: number; y: number } | null {
  for (let k = 0; k < 6; k++) {
    const h = hash(plan.seed ^ salt, c.cx * 7 + k, c.cy * 13 - k), x = 4 + (h % (N - 8)), y = 4 + ((h >>> 8) % (N - 8));
    let ok = true;
    for (let dy = -1; dy <= 1 && ok; dy++) for (let dx = -1; dx <= 1; dx++) if (!walk(c.tiles[x + dx + (y + dy) * N])) { ok = false; break; }
    if (ok && c.ground[x + y * N] !== SEA) return { x, y };
  }
  return null;
}
/** Is this tile of the land in the room kept for a place (any place: a wild place has beasts of its own), or within `far` tiles of a settled one's? */
function nearPlace(o: Overworld, plan: Plan, x: number, y: number, far: number): boolean {
  for (const s of plan.sites) {
    const pad = settlementAt(o, s.node) ? far : 0;
    if (x >= s.cx - s.hw - pad && x < s.cx + s.hw + pad && y >= s.cy - s.hh - pad && y < s.cy + s.hh + pad) return true;
  }
  return false;
}
/** Is a road within `far` tiles of this tile? */
function nearRoad(plan: Plan, x: number, y: number, far: number): boolean {
  for (const line of roadsIn(plan, { x: x - far, y: y - far, w: 2 * far + 1, h: 2 * far + 1 })) {
    for (let k = 0; k < line.x.length; k++) if (Math.abs(line.x[k] - x) <= far && Math.abs(line.y[k] - y) <= far) return true;
  }
  return false;
}

/** The pack that lives in a chunk, if one does: the tile it gathers round, the kinds of its ground, and how many it is. */
export function packOf(o: Overworld, plan: Plan, c: Chunk): { x: number; y: number; kinds: string[]; size: number; level: number } | null {
  const B = CONTINENT.beasts, h = hash(plan.seed ^ 0xbea57, c.cx, c.cy);
  if ((h & 255) >= B.share * CONTINENT.wildness) return null;
  const at = openSpot(plan, c, 0x9a4c);
  if (!at) return null;
  const x = c.cx * N + at.x, y = c.cy * N + at.y;
  if (nearPlace(o, plan, x, y, B.town) || nearRoad(plan, x, y, B.road)) return null;
  const ground = LAND_GROUNDS[c.ground[at.x + at.y * N]] as GroundId, kinds = (WILDS.beasts[ground] ?? []).filter((id) => ENEMIES[id]);
  if (!kinds.length) return null;
  const type = kinds[(h >>> 8) % kinds.length], size = WILDS.pack[0] + ((h >>> 16) % (WILDS.pack[1] - WILDS.pack[0] + 1)) + (ENEMIES[type].behavior === 'swarmer' ? 1 : 0);
  return { x, y, kinds: [type], size, level: wildLevel(o, nearSite(plan, x, y)) };
}
/** The thing to gather in a chunk, if there is one: its tile, and what it is (one of the world's four goods, by what its ground is rich in). */
export function spotOf(o: Overworld, plan: Plan, c: Chunk): { x: number; y: number; look: string } | null {
  const h = hash(plan.seed ^ 0x6a7e4, c.cx, c.cy);
  if ((h & 255) >= CONTINENT.gather.share) return null;
  const at = openSpot(plan, c, 0x33d1);
  if (!at) return null;
  const x = c.cx * N + at.x, y = c.cy * N + at.y;
  if (nearPlace(o, plan, x, y, 0)) return null;
  const rich = GROUNDS[LAND_GROUNDS[c.ground[at.x + at.y * N]] as GroundId]?.rich;
  if (!rich) return null;
  const total = GOODS.reduce((sum, g) => sum + rich[g], 0);
  let roll = (((h >>> 8) & 0xffff) / 0x10000) * total, good: (typeof GOODS)[number] = GOODS[0];
  for (const g of GOODS) { good = g; roll -= rich[g]; if (roll < 0) break; }
  const look = WILD_RESOURCE[good];
  return RESOURCES[look] ? { x, y, look } : null;
}

const memoOf = (w: World, k: number): LandMemo | undefined => w.run.land?.find((m) => m.k === k);

/**
 * A chunk has come onto the map under the party's feet: its pack is set down (fewer by those the life remembers
 * beaten), and its thing to gather. Returns how many beasts were set down, and the spot (for the window to keep).
 */
export function fillChunk(w: World, plan: Plan, c: Chunk): ChunkWild {
  const o = w.overworld, k = chunkSpot(c.cx, c.cy), memo = memoOf(w, k), now = o.day;
  let beasts = 0, spot: Prop | null = null, gone = 0;
  const pack = w.cheats.roads || w.test ? null : packOf(o, plan, c); // (a test's walk is on a clear road: nothing comes out of the woods either)
  if (pack) {
    const away = memo && (memo.day ?? -Infinity) > now ? (memo.n ?? 0) : 0;
    gone = Math.min(away, pack.size);
    for (let i = 0, set = 0; set < pack.size - away && i < 25; i++) {
      // (round the pack's own tile: the eight tiles about it, then the ring beyond)
      const dx = (i % 5) - 2, dy = Math.floor(i / 5) - 2, x = pack.x + dx, y = pack.y + dy, lx = x - c.cx * N, ly = y - c.cy * N;
      if (lx < 1 || ly < 1 || lx > N - 2 || ly > N - 2 || !walk(c.tiles[lx + ly * N]) || (i * 7 + k) % 3 === 1) continue;
      const e = spawnEnemy(w, pack.kinds[0], center(x), center(y), pack.level);
      e.pack = k; e.slot = set++;
      beasts++;
    }
  }
  const s = spotOf(o, plan, c);
  if (s) spot = { id: newId(w), kind: 'node', x: s.x * TILE + TILE / 2, y: s.y * TILE + TILE / 2, look: s.look, open: !!memo && (memo.got ?? -Infinity) > now };
  return { set: beasts, spot, away: gone, till: gone ? memo!.day! : 0, ...(spot?.open ? { got: memo!.got! } : {}) };
}

/**
 * What the life remembers of a chunk, written down as it leaves the map under the party's feet (and when the game is
 * saved): `set` beasts were set down there and `alive` of them still stand; its spot was gathered or not.
 */
export function noteChunk(w: World, c: Chunk, v: ChunkWild): void {
  const o = w.overworld, k = chunkSpot(c.cx, c.cy), now = o.day;
  const { set, spot } = v, alive = w.enemies.reduce((n, e) => n + (!e.dead && e.pack === k ? 1 : 0), 0), beaten = Math.max(0, set - alive);
  const m: LandMemo = { k };
  // (those away when the pack was set down stay away until their day; with any beaten on this visit, all of them are away
  // from now. Counted from what was set down, never from what was last written: this is written at every save, and
  // again when the chunk leaves the map, and must say the same each time)
  const was = v.away > 0 && v.till > now ? v.away : 0;
  if (beaten > (v.beaten ?? 0)) { v.beaten = beaten; v.day = now + WILDS.days; }
  const down = (v.beaten ?? 0) > 0 && v.day! > now ? v.beaten! : 0;
  if (down > 0) { m.n = was + down; m.day = v.day; } else if (was > 0) { m.n = was; m.day = v.till; }
  if (((v.beaten ?? 0) > 0 && v.day! <= now) || (v.away > 0 && v.till <= now)) v.due = true;
  if (spot?.open) { v.got ??= now + WILDS.nodeDays; if (v.got > now) m.got = v.got; else v.due = true; }
  let list = (w.run.land ?? []).filter((x) => x.k !== k && ((x.day ?? -Infinity) > now || (x.got ?? -Infinity) > now));
  if (m.n !== undefined || m.got !== undefined) list.push(m);
  if (list.length > CONTINENT.memo) list = list.slice(list.length - CONTINENT.memo);
  if (list.length) w.run.land = list; else delete w.run.land;
}

/** A save's memory of the land, cleaned: only whole numbers of chunks and sensible days, and no more than the list may hold. */
export function cleanLandMemo(raw: unknown): LandMemo[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const fin = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
  const out: LandMemo[] = [];
  for (const m of raw) {
    if (!m || typeof m !== 'object' || !Number.isInteger(m.k) || out.some((x) => x.k === m.k)) continue;
    const e: LandMemo = { k: m.k };
    if (fin(m.day) && Number.isInteger(m.n) && m.n > 0 && m.n < 20) { e.day = m.day; e.n = m.n; }
    if (fin(m.got)) e.got = m.got;
    if (e.day !== undefined || e.got !== undefined) out.push(e);
  }
  return out.length ? out.slice(-CONTINENT.memo) : undefined;
}
