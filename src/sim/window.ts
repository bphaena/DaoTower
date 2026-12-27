// THE WINDOW ON THE LAND (the continuous world, piece 2; docs/OVERWORLD_CONTINUOUS.md, section 5, decision 4).
//
// The map under the party's feet is a square of 5 by 5 chunks of the land (src/sim/chunks.ts), with every place whose
// ground it touches set into it (src/sim/land.ts: each still built by src/sim/nodes.ts). EVERYTHING STANDS AT ITS
// TRUE SPOT ON THE LAND: the map only knows where its corner is (`Floor.ox`, `Floor.oy`), and when the party walks
// into another chunk the map is laid again round it and nothing that stands or moves is shifted. So a fight, a shot,
// a path round a wall work on the land exactly as they do on a floor of the tower.
//
// WHICH PLACE THE PARTY STANDS IN is asked each step: on a place's own ground, that place (`Location` 'overworld', as
// it always was, so the rules of a shop, a bed, a board or a hall learn nothing new); between the places, 'land'.
// Walking onto a place's ground is ARRIVING there: its name is said, its shop is stocked, the game is saved, with no
// loading and no fade.
//
// NOTHING OF THIS IS SAVED but the spot the party stands on (two numbers: src/sim/save.ts). The window, the chunks,
// the places set into them and everybody on them are made again from the world (the owner's rules A2 and A3).
//
// THERE IS NO OTHER WAY TO STAND IN A PLACE: until the continuous world's piece 4 a switch kept the old way, a map of
// its own for each place. It is deleted. The Tower's floors, a house's inside and the test room's arenas are still
// maps of their own (src/sim/world.ts, `loadFloor`).

import { PLAYER, POPULATION, TILE } from '../data/balance';
import { CONTINENT, LAND_GROUNDS } from '../data/continent';
import type { FloorDef } from '../data/floors';
import { chunkSpot, hasChunk, chunkAt, landOf, layLand, trimLand } from './chunks';
import { footOf, nearSite, planOf, siteAt, sitesIn, warmOne } from './continent';
import { blocked, newId, openGround } from './core';
import { setStand, standOf, type Stand } from './land';
import { layLeft, stashOutside } from './left';
import { settlementAt, type Overworld } from './overworld';
import { leaveSiege } from './siege';
import { stockPlace } from './shops';
import type { Enemy, Floor, Location, Prop, World } from './types';
import { wantedLine } from './wanted';
import { wikiWorld } from './wiki';
import { noteWild, populateWild } from './wild';
import { fillChunk, noteChunk } from './wildland';


const N = CONTINENT.chunk;
const ids = (w: World) => ({ next: () => newId(w) });
const chunkOf = (px: number): number => Math.floor(px / (TILE * N));
type LandLoc = Extract<Location, { kind: 'overworld' | 'land' }>;

/** Where the party is, as one spot: the middle of those of it who live (of all of it, if nobody does). The window stays round this, never round "the first player". */
export function partySpot(w: World): { x: number; y: number } {
  const live = w.players.filter((p) => !p.dead), all = live.length ? live : w.players;
  if (!all.length) return { ...w.floor.spawn };
  return { x: all.reduce((s, p) => s + p.x, 0) / all.length, y: all.reduce((s, p) => s + p.y, 0) / all.length };
}

/** The map's own words between the places: whose country it is. Written from the world each time the party crosses into it. */
function countryDef(o: Overworld, near: number): FloorDef {
  const n = o.nodes[near], ground = n && LAND_GROUNDS.includes(n.ground) ? n.ground : 'plain';
  return {
    kind: 'place', theme: 'overworld', tileset: `ground_${ground}`, title: n ? `The ${n.name}` : 'The open land',
    objective: 'The open land. The roads lead from place to place; a SIGNPOST says where', width: CONTINENT.window * N, height: CONTINENT.window * N,
  };
}

/**
 * A bare map for the land, before it is laid (`layWindow`). `spawn`: where the party will stand. Everything a map
 * must have that the land has none of (a guardian's room, key areas) is empty.
 */
export function blankLand(w: World, loc: LandLoc, spawn: { x: number; y: number }): Floor {
  return { def: countryDef(w.overworld, loc.kind === 'land' ? loc.near : loc.nodeId), w: 0, h: 0, ox: 0, oy: 0, tiles: new Uint8Array(0), props: [], spawn: { ...spawn }, time: 0, mercyT: 0, webs: [], objectiveDone: true, bossAwake: false, gate: [], gateClosed: false, fightT: 0, areas: [], keys: 0, risers: [], stock: [] };
}

/** Where the party stands when it is set down in a place: the place's own spot for that (a settlement's square, a wild place's first gate, the court before the Tower). */
export function arrivalSpot(w: World, node: number): { x: number; y: number } {
  const o = w.overworld, plan = planOf(o);
  return standOf(o, plan, node, w.run.seed, ids(w)).floor.spawn;
}

// ------------------------------------------------------------------ laying the window
/** The things on the map: those of the place the party stands in first (so that "the first inn on the map" is that place's), then the other places', then the land's own. */
function gatherProps(w: World, f: Floor): void {
  const l = f.land!, here = w.loc.kind === 'overworld' ? w.loc.nodeId : -1, out: Prop[] = [];
  for (const st of l.stands) if (st.node === here) out.push(...st.floor.props);
  for (const st of l.stands) if (st.node !== here) out.push(...st.floor.props);
  for (const v of l.wild.values()) if (v.spot) out.push(v.spot);
  f.props = out;
}

/**
 * LAY THE MAP round the chunk (cx, cy). What was on the map and no longer is, is written down and taken off (a wild
 * place's beasts, a pack of the land between, what a death dropped); what comes onto it is set down. A place that was
 * already on the map stays as it stood (its things are the same things), unless it has grown or shrunk since.
 */
export function layWindow(w: World, f: Floor, cx: number, cy: number): void {
  const o = w.overworld, plan = planOf(o), land = landOf(plan), id = ids(w), prev = f.land;
  const map = layLand(o, land, cx, cy, id), box = { x: map.ox, y: map.oy, w: map.w, h: map.h };
  // the places whose ground the map touches
  const stands: Stand[] = [], came: Stand[] = [];
  for (const s of sitesIn(plan, box)) {
    const foot = footOf(o, plan, s.node);
    if (foot.x >= box.x + box.w || foot.y >= box.y + box.h || foot.x + foot.w <= box.x || foot.y + foot.h <= box.y) continue;
    let st = prev?.stands.find((x) => x.node === s.node && x.floor.w === foot.w && x.floor.h === foot.h);
    if (!st) { st = standOf(o, plan, s.node, w.run.seed, id); came.push(st); }
    stands.push(st);
  }
  // what leaves the map: written down with the life, then taken off
  const stay = new Set(stands), keptChunks = new Set(map.chunks.map((c) => chunkSpot(c.cx, c.cy)));
  const gonePlaces = new Set<number>(), gonePacks = new Set<number>();
  for (const st of prev?.stands ?? []) if (!stay.has(st)) { noteWild(w, st); gonePlaces.add(st.node); }
  const wild: LandWindow['wild'] = new Map();
  for (const c of prev?.chunks ?? []) {
    const k = chunkSpot(c.cx, c.cy), v = prev!.wild.get(k);
    if (!v) continue;
    if (keptChunks.has(k)) wild.set(k, v); else { noteChunk(w, c, v); gonePacks.add(k); }
  }
  for (const st of stands) setStand(map, st);
  f.tiles = map.tiles; f.ox = map.ox; f.oy = map.oy; f.w = map.w; f.h = map.h;
  f.land = { cx, cy, chunks: map.chunks, ground: map.ground, stands, rev: (prev?.rev ?? 0) + 1, wild, day: prev?.day ?? Math.floor(o.day), musters: prev?.musters ?? new Map(), ...(prev?.loadTold ? { loadTold: true } : {}) };
  // nobody is left standing off the map
  const x0 = map.ox * TILE, y0 = map.oy * TILE, x1 = (map.ox + map.w) * TILE, y1 = (map.oy + map.h) * TILE;
  const off = (q: { x: number; y: number }): boolean => q.x < x0 || q.y < y0 || q.x >= x1 || q.y >= y1;
  if (prev) {
    w.enemies = w.enemies.filter((e) => !(e.place !== undefined && gonePlaces.has(e.place)) && !(e.pack !== undefined && gonePacks.has(e.pack)) && !off(e));
    w.allies = w.allies.filter((a) => !(a.post && off(a)));
    stashOutside(w, off);
    w.pickups = w.pickups.filter((k) => !off(k));
    w.zones = w.zones.filter((z) => !off(z));
  }
  // what comes onto it
  for (const st of came) populateWild(w, st.rng, st);
  for (const c of map.chunks) {
    const k = chunkSpot(c.cx, c.cy);
    if (wild.has(k)) continue;
    wild.set(k, fillChunk(w, plan, c));
  }
  layLeft(w, off);
  gatherProps(w, f);
  // (A PLACE THAT CAME ONTO THE MAP ANEW while somebody stood on its ground, because it grew or shrank: nobody is left inside a wall of it)
  if (prev && came.length) {
    for (const q of w.players) if (blocked(f, q.x, q.y, PLAYER.radius)) { const g = openGround(f, q.x, q.y); q.x = g.x; q.y = g.y; }
    for (const e of w.enemies) if (e.party !== undefined && !e.dead && blocked(f, e.x, e.y, 12)) { const g = openGround(f, e.x, e.y); e.x = g.x; e.y = g.y; }
  }
}
type LandWindow = NonNullable<Floor['land']>;

/** Write down what the life remembers of everything on the map under the party's feet, and take nothing off it: before the game is saved, and before the party is carried off the land. */
export function noteLand(w: World): void {
  const l = w.floor?.land;
  if (!l || w.test) return;
  for (const st of l.stands) noteWild(w, st);
  for (const c of l.chunks) { const v = l.wild.get(chunkSpot(c.cx, c.cy)); if (v) noteChunk(w, c, v); }
}

// ------------------------------------------------------------------ which place the party stands in
/** The party's place is now this: the map's own words, where a death would stand it up again, and which things come first on it. */
function setLoc(w: World, loc: LandLoc): void {
  const f = w.floor, st = loc.kind === 'overworld' ? f.land?.stands.find((s) => s.node === loc.nodeId) : undefined;
  w.loc = loc;
  if (st) { f.def = st.floor.def; f.spawn = st.floor.spawn; }
  else { f.def = countryDef(w.overworld, loc.kind === 'land' ? loc.near : loc.nodeId); const near = f.land?.stands.find((s) => s.node === (loc.kind === 'land' ? loc.near : -1)); if (near) f.spawn = near.floor.spawn; }
  gatherProps(w, f);
}

/** Where a spot of the land is: on a place's own ground, or in the country of the nearest. `was`: where the party stood (it has not left a place until it is a few tiles outside it). */
export function locAt(w: World, x: number, y: number, was?: Location): LandLoc {
  const o = w.overworld, plan = planOf(o), tx = Math.floor(x / TILE), ty = Math.floor(y / TILE);
  const on = siteAt(o, plan, tx, ty);
  if (on >= 0) return { kind: 'overworld', nodeId: on };
  if (was?.kind === 'overworld' && o.nodes[was.nodeId]) {
    const foot = footOf(o, plan, was.nodeId), far = w.battle?.node === was.nodeId ? CONTINENT.battleLeave : CONTINENT.leave;
    if (tx >= foot.x - far && ty >= foot.y - far && tx < foot.x + foot.w + far && ty < foot.y + foot.h + far) return was;
  }
  return { kind: 'land', near: Math.max(0, nearSite(plan, tx, ty)) };
}

/**
 * THE PARTY HAS WALKED ONTO A PLACE'S GROUND, or off it. What arriving in a place always did, without the loading:
 * its kind of ground goes into the wiki, its shop is stocked for the season, a price on the party's head there is
 * said, the screen is told (it says the place's name), and the game is saved.
 */
function cross(w: World, to: LandLoc): void {
  const was = w.loc;
  // (walking away from a battle leaves it to the weights, as leaving its place always did: src/sim/siege.ts)
  if (w.battle && was.kind === 'overworld' && was.nodeId === w.battle.node && !(to.kind === 'overworld' && to.nodeId === was.nodeId)) leaveSiege(w);
  setLoc(w, to);
  if (to.kind !== 'overworld') { w.events.push({ type: 'arrive', left: was.kind === 'overworld' ? was.nodeId : -1 }); return; }
  wikiWorld(w);
  stockPlace(w);
  const said = wantedLine(w.overworld, settlementAt(w.overworld, to.nodeId), true);
  if (said) w.events.push({ type: 'notice', text: said, color: 0xff6a5a });
  w.events.push({ type: 'arrive', node: to.nodeId });
  w.events.push({ type: 'save' });
}

/** The party has been set down on the land (a new life, a waystone, a carriage, a bed, a loaded game): the map is laid, and its words are its place's. */
export function enterLand(w: World): void {
  if (w.loc.kind === 'overworld' || w.loc.kind === 'land') setLoc(w, w.loc);
}

// ------------------------------------------------------------------ each step
/**
 * Each step on the land: the map follows the party (laid again when it is well into another chunk), the chunks ahead
 * are made one at a time so that crossing into them costs nothing, the party's place is asked, and a beast that has
 * strayed turns for home.
 */
export function stepLand(w: World): void {
  const f = w.floor, l = f.land;
  if (!l || (w.loc.kind !== 'overworld' && w.loc.kind !== 'land')) return;
  const at = partySpot(w), tx = at.x / TILE, ty = at.y / TILE, S = CONTINENT.slack;
  // (well into another chunk: past the middle chunk's edge by `slack` tiles)
  if (tx < l.cx * N - S || ty < l.cy * N - S || tx >= (l.cx + 1) * N + S || ty >= (l.cy + 1) * N + S) {
    layWindow(w, f, chunkOf(at.x), chunkOf(at.y));
    w.events.push({ type: 'land' });
  } else if (l.day !== Math.floor(w.overworld.day)) {
    l.day = Math.floor(w.overworld.day);
    if (newDay(w)) w.events.push({ type: 'land' });
  } else ahead(w, chunkOf(at.x), chunkOf(at.y));
  const to = locAt(w, at.x, at.y, w.loc);
  if (to.kind !== w.loc.kind || (to.kind === 'overworld' ? to.nodeId !== (w.loc as { nodeId: number }).nodeId : to.near !== (w.loc as { near: number }).near)) {
    // (from one place's country into another's, between the places: only the map's words change)
    if (to.kind === 'land' && w.loc.kind === 'land') setLoc(w, to); else cross(w, to);
  }
  leash(w);
}

/** ONE PIECE OF WORK AHEAD OF THE PARTY, at most: a road or a river that may cross the chunks round it is found, or one chunk of the square round its own is made. */
function ahead(w: World, cx: number, cy: number): void {
  const o = w.overworld, plan = planOf(o), land = landOf(plan), A = CONTINENT.ahead, half = A >> 1;
  if (warmOne(plan, { x: (cx - half) * N, y: (cy - half) * N, w: A * N, h: A * N })) return;
  // (the nearest first: a ring at a time)
  for (let r = 0; r <= half; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) !== r || hasChunk(o, land, cx + dx, cy + dy)) continue;
    chunkAt(o, land, cx + dx, cy + dy, ids(w));
    if (land.chunks.size > CONTINENT.cache) trimLand(land, new Set(w.floor.land!.chunks)); // (those walked away from longest ago are forgotten)
    return;
  }
}

/** What stands in a place, as one line: so that a place the world has changed is seen to have changed. (Not how a field's crop stands, nor whether a spot is gathered: those move by the day.) */
const sigOf = (st: Stand): string => (st.sig ??= `${st.floor.def.title}|${st.floor.def.walls ?? 0}|${st.floor.w}|` + st.floor.props.map((p) => `${p.kind},${Math.round(p.x)},${Math.round(p.y)},${p.kind === 'plot' ? '' : p.look ?? ''},${p.name ?? ''},${p.to ?? ''}`).join(';'));

/**
 * A DAY HAS TURNED. The world goes on while a place stands on the map under the party's feet: a season builds in a
 * town, a band leaves its camp, the beaten of a wild place come back and its spots grow again. So each day every
 * place and every chunk on the map that the party is far from (further than a screen shows) is looked at again: what
 * the life remembers of it is written down, and where something is due back or the world has changed what stands
 * there, it is set down anew, exactly as it would be on walking back to it. (The place the party stands in changes
 * under its feet only as it always did: `redrawPlace`.) Returns whether anything on the map changed.
 */
function newDay(w: World): boolean {
  const f = w.floor, l = f.land!, o = w.overworld, plan = planOf(o), at = partySpot(w), tx = at.x / TILE, ty = at.y / TILE, FAR = CONTINENT.refresh;
  const far = (x: number, y: number, bw: number, bh: number): boolean => Math.max(x - tx, tx - (x + bw), y - ty, ty - (y + bh)) >= FAR;
  let changed = false;
  l.stands = l.stands.map((st) => {
    if (!far(st.x, st.y, st.floor.w, st.floor.h) || w.battle?.node === st.node) return st;
    const foot = footOf(o, plan, st.node);
    if (foot.w !== st.floor.w || foot.h !== st.floor.h) return st; // (grown or shrunk: the map is laid again for that, the next time it moves)
    noteWild(w, st);
    const fresh = standOf(o, plan, st.node, w.run.seed, ids(w));
    if (!st.due && sigOf(fresh) === sigOf(st)) return st;
    w.enemies = w.enemies.filter((e) => e.place !== st.node);
    setStand({ ox: f.ox, oy: f.oy, w: f.w, h: f.h, tiles: f.tiles, ground: l.ground, chunks: l.chunks }, fresh);
    populateWild(w, fresh.rng, fresh);
    changed = true;
    return fresh;
  });
  for (const c of l.chunks) {
    const k = chunkSpot(c.cx, c.cy), v = l.wild.get(k);
    if (!v || !far(c.cx * N, c.cy * N, N, N)) continue;
    noteChunk(w, c, v);
    if (!v.due) continue;
    w.enemies = w.enemies.filter((e) => e.pack !== k);
    l.wild.set(k, fillChunk(w, plan, c));
    changed = true;
  }
  if (changed) { l.rev++; gatherProps(w, f); }
  return changed;
}

/**
 * BEASTS KEEP TO THEIR GROUND (the plan's hole 7). One of a wild place or of a pack of the land that has strayed too
 * far from where it was set down, or up to a settled place's ground, turns for home: it notices nobody until it is
 * there (a blow wakes it, as it wakes any beast).
 */
function leash(w: World): void {
  const o = w.overworld, B = CONTINENT.beasts, far = B.leash * TILE;
  let towns: { x0: number; y0: number; x1: number; y1: number }[] | null = null;
  for (const e of w.enemies) {
    if (e.dead || (e.place === undefined && e.pack === undefined)) continue;
    const d = Math.hypot(e.x - e.spawnX, e.y - e.spawnY);
    if (e.state === 'idle') { if (e.back && d < POPULATION.wanderRadius * 1.5) { delete e.back; delete e.march; } continue; }
    towns ??= w.floor.land!.stands.filter((s) => settlementAt(o, s.node)).map((s) => ({ x0: (s.x - B.settled) * TILE, y0: (s.y - B.settled) * TILE, x1: (s.x + s.floor.w + B.settled) * TILE, y1: (s.y + s.floor.h + B.settled) * TILE }));
    const settled = towns.some((t) => e.x >= t.x0 && e.y >= t.y0 && e.x < t.x1 && e.y < t.y1);
    // (struck on its way home, out in the open: it stands and fights where it is, and that is where it lives from now on)
    if (e.back && !settled) { delete e.back; delete e.march; e.spawnX = e.x; e.spawnY = e.y; continue; }
    if (settled || d > far) turnHome(e);
  }
}
function turnHome(e: Enemy): void {
  e.back = true; e.march = 1; e.angry = false; e.state = 'idle'; e.stateT = 0;
  e.homeX = e.spawnX; e.homeY = e.spawnY;
}
