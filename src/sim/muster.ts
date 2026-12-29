// THE MUSTER (the continuous world, piece 3; the plan is docs/OVERWORLD_CONTINUOUS.md, decision 5): "a party in the
// window is real bodies; outside it, a row of numbers, as now."
//
// A party of the roads is never stored anywhere but in `Overworld.parties`, and where it is on a day is worked out
// from the day it left (`whereIs`, src/sim/parties.ts). THIS FILE TURNS THAT INTO PEOPLE ON THE LAND: when a party's
// place on its road comes near the party of players it is SET DOWN (`raise`): its fighters as rows of the enemies'
// table, its carts as bodies with a lock (src/sim/carts.ts), in a column on the road's own line. Each step the column
// walks to where the party truly is; a band lies in the trees at its road's ambush place instead. When it is far
// again, or the party of players leaves the land by any way, it is TAKEN OFF (`dismiss`), and the one function that
// closes a meeting writes back what happened to it (`noteMeet`, src/sim/roads.ts). A party seen and left alone is
// written back as exactly what it was: nothing.
//
// THE WORLD'S RULES NEVER LEARN OF IT. The clock, the roads' own steps (`stepRoads`) and every sum above them go on
// as they did; a muster only reads them. What it writes goes through the meeting's rules.
//
// AT MOST SIX PARTIES ARE BODIES AT ONCE, the nearest (MUSTER.most), and never more bodies on the map than
// MUSTER.bodies. The rest stay marks on the map.
//
// THE LAYER (rule A5): events and traces. The numbers: MUSTER in src/data/muster.ts.

import { SPINE } from '../data/spine';
import { roadRung } from './spine';
import { TILE } from '../data/balance';
import { BATTLE } from '../data/battle';
import { CONTINENT } from '../data/continent';
import { ENEMIES } from '../data/enemies';
import { MUSTER } from '../data/muster';
import { ROAD } from '../data/roads';
import { spawnCart } from './carts';
import { ambushOf, planOf, roadLine, type Plan, type RoadLine } from './continent';
import { blocked, dist, moveBody, openGround } from './core';
import { makeChampion, spawnEnemy } from './enemies';
import { tileAtWorld } from './map';
import type { Overworld, Party } from './overworld';
import { kindOf, whereIs } from './parties';
import { dirToSpot } from './path';
import { fightersOf, keepParty, mustersOf, noteMeet, partyOf, peopleOf, roadLevel, stepMeet, wagonsOf, type Stage } from './roads';
import { marchOf } from './siege';
import { T_PATH, type Enemy, type Floor, type Muster, type Player, type World } from './types';

type Spot = { x: number; y: number };
type LandWindow = NonNullable<Floor['land']>;

/** The day the roads' people are placed by: the world's own (in a scene of the test room, whose clock stands still, the scene's). */
export const roadDay = (w: World): number => w.overworld.day + (w.testDay ?? 0);

// ------------------------------------------------------------------ a road's line, in pixels
const HALF = 1 - CONTINENT.roadWide / 2;
/** The middle of the road at the k-th tile of its line. */
const mid = (line: RoadLine, k: number): Spot => ({ x: (line.x[k] + HALF) * TILE, y: (line.y[k] + HALF) * TILE });
/** The middle of the road so far along its line (thousandths of a tile from its start), and which tile of the line that is. */
function along(line: RoadLine, u: number): Spot & { k: number } {
  const n = line.x.length, want = Math.max(0, Math.min(line.at[n - 1], u));
  let lo = 0, hi = n - 1;
  while (lo < hi) { const m = (lo + hi + 1) >> 1; if (line.at[m] <= want) lo = m; else hi = m - 1; }
  const a = mid(line, lo);
  if (lo >= n - 1) return { ...a, k: lo };
  const b = mid(line, lo + 1), t = (want - line.at[lo]) / Math.max(1, line.at[lo + 1] - line.at[lo]);
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, k: lo };
}
/** Which way the road runs at a tile of its line (a unit vector, toward its end). */
function runOf(line: RoadLine, k: number): Spot {
  const n = line.x.length, a = Math.max(0, k - 2), b = Math.min(n - 1, k + 2);
  const dx = line.x[b] - line.x[a], dy = line.y[b] - line.y[a], d = Math.hypot(dx, dy) || 1;
  return { x: dx / d, y: dy / d };
}

// ------------------------------------------------------------------ where a party truly is
interface Place { a: number; b: number; line: RoadLine; u: number; dir: 1 | -1; x: number; y: number }
/** Roughly where a party is, in tiles, without asking for its road's line (which is found the first time it is asked for): between the middles of the two places. */
function rough(o: Overworld, plan: Plan, p: Party, day: number): Spot | null {
  const at = whereIs(o, p, day), a = at ? plan.sites[at.a] : undefined, b = at ? plan.sites[at.b] : undefined;
  if (!at || !a || !b) return null;
  return { x: a.cx + (b.cx - a.cx) * at.f, y: a.cy + (b.cy - a.cy) * at.f };
}
/** Where a party is on a day: the road it is on, how far along that road's own line, which way it walks, and the spot. A band: its road's ambush place. */
function placeOf(o: Overworld, plan: Plan, p: Party, day: number): Place | null {
  const def = kindOf(p), at = whereIs(o, p, day);
  if (!def || !at) return null;
  const line = roadLine(plan, at.a, at.b);
  if (!line || line.x.length < 2) return null;
  const dir = line.a === at.a ? 1 : -1;
  const u = def.travel === 'watch' ? line.at[ambushOf(plan, line).k] : (dir > 0 ? at.f : 1 - at.f) * line.at[line.x.length - 1];
  return { a: at.a, b: at.b, line, u, dir, ...along(line, u) };
}

/** Where a party is on its road today: the road, and the spot (for the quick walk, which is set down short of it: src/sim/travel.ts). */
export function spotOf(w: World, p: Party): { a: number; b: number; x: number; y: number } | null {
  const at = placeOf(w.overworld, planOf(w.overworld), p, roadDay(w));
  return at ? { a: at.a, b: at.b, x: at.x, y: at.y } : null;
}
/** The ambush place of the road between two places: the spot, how far along the road it is coming from `a` (0 to 1), and how many tiles long the road is. */
export function ambushAt(o: Overworld, a: number, b: number): (Spot & { f: number; tiles: number }) | null {
  const plan = planOf(o), line = roadLine(plan, a, b);
  if (!line || line.x.length < 2) return null;
  const total = Math.max(1, line.at[line.x.length - 1]), k = ambushOf(plan, line).k, f = line.at[k] / total;
  return { ...mid(line, k), f: line.a === a ? f : 1 - f, tiles: total / 1000 };
}
/**
 * A SPOT ON THE ROAD from a to b, so many tiles short of another spot of it, coming from a: where a quick walk that
 * somebody would stop is set down (src/sim/travel.ts), and where a scene of the test room begins.
 */
export function shortOf(o: Overworld, a: number, b: number, of: Spot, short: number): Spot | null {
  const line = roadLine(planOf(o), a, b);
  if (!line || line.x.length < 2) return null;
  let bk = 0, bd = Infinity;
  for (let k = 0; k < line.x.length; k++) { const q = mid(line, k), d = Math.abs(q.x - of.x) + Math.abs(q.y - of.y); if (d < bd) { bd = d; bk = k; } }
  // (SO MANY TILES BY THE ROAD IS NOT SO MANY AS THE CROW FLIES: where the road winds, a spot `short` tiles back along
  // it lay within a band's sight, and the band stood in the road before the party had taken a step. So the spot goes
  // further back along the road, a tile at a time, until it is MUSTER.clear of that way off in a straight line, or
  // the road ends.)
  const dir = line.a === a ? 1 : -1, end = line.at[line.x.length - 1], far = short * MUSTER.clear * TILE;
  let u = line.at[bk] - dir * short * 1000, q = along(line, u);
  while (Math.hypot(q.x - of.x, q.y - of.y) < far && u > 0 && u < end) { u -= dir * 1000; q = along(line, u); }
  return { x: q.x, y: q.y };
}

// ------------------------------------------------------------------ where each of it stands
/** How far behind its column's head a body walks (tiles), and to which side of the road's middle. `rank`: a host's soldier, by his place among those who live. */
function slotOf(m: Muster, e: Enemy, rank: number): { back: number; side: number } {
  const S = MUSTER.spacing, C = MUSTER.cart, i = m.host ? rank : e.slot ?? 0;
  if (m.host) return { back: Math.floor(i / 2) * S, side: i % 2 ? 1 : -1 };
  const front = Math.ceil(m.stood / 2), ranks = Math.ceil(front / 2);
  // (a cart with its mule is as long as three ranks of people: MUSTER.cart. On a road that runs across the screen two carts closer than that lay on each other)
  if (e.cart) return { back: (ranks + i * C + C / 2 - 0.25) * S, side: 0 };
  if (i < front) return { back: Math.floor(i / 2) * S, side: i % 2 ? 1 : -1 };
  return { back: (ranks + m.carts * C + Math.floor((i - front) / 2) + 0.5) * S, side: (i - front) % 2 ? 1 : -1 };
}
/** A body's place in its column on the road. */
function columnSpot(m: Muster, at: Place, e: Enemy, rank: number): Spot {
  const s = slotOf(m, e, rank), q = along(at.line, m.s - at.dir * s.back * 1000), run = runOf(at.line, q.k);
  return { x: q.x - run.y * s.side * MUSTER.file * TILE, y: q.y + run.x * s.side * MUSTER.file * TILE };
}
/** A BAND'S TWO PLACES at its road's ambush place: lying in the trees to both sides of the road, and standing across it. Found once for a band, on the map as it lies. */
const lairs = new WeakMap<Muster, { hide: Spot[]; bar: Spot[] }>();
function lairOf(f: Floor, m: Muster, at: Place): { hide: Spot[]; bar: Spot[] } {
  const had = lairs.get(m);
  if (had) return had;
  const B = MUSTER.band, k = along(at.line, m.s).k, c = mid(at.line, k), run = runOf(at.line, k), nx = -run.y, ny = run.x;
  const hide: Spot[] = [], bar: Spot[] = [], taken = new Set<string>();
  const free = (x: number, y: number): boolean => !blocked(f, x, y, 13) && tileAtWorld(f, x, y) !== T_PATH && !taken.has(`${Math.floor(x / TILE)},${Math.floor(y / TILE)}`);
  for (let i = 0; i < m.stood; i++) {
    const side = i % 2 ? 1 : -1, row = (Math.floor(i / 2) - (m.stood - 1) / 4) * 1.4;
    let got: Spot | null = null;
    for (let d = B.hide[0]; d <= B.hide[1] && !got; d++) for (const da of [0, 0.8, -0.8, 1.6, -1.6, 2.4, -2.4]) {
      const x = c.x + (nx * side * d + run.x * (row + da)) * TILE, y = c.y + (ny * side * d + run.y * (row + da)) * TILE;
      if (free(x, y)) { got = { x, y }; break; }
    }
    got ??= openGround(f, c.x + nx * side * B.hide[0] * TILE, c.y + ny * side * B.hide[0] * TILE);
    taken.add(`${Math.floor(got.x / TILE)},${Math.floor(got.y / TILE)}`);
    hide.push(got);
    // (across the road, three abreast, the first rank nearest its middle)
    const col = (i % 3) - 1, deep = Math.floor(i / 3);
    bar.push({ x: c.x + (nx * col * 0.85 + run.x * (deep - 0.5) * 1.1) * TILE, y: c.y + (ny * col * 0.85 + run.y * (deep - 0.5) * 1.1) * TILE });
  }
  const out = { hide, bar };
  lairs.set(m, out);
  return out;
}
/** Where a body at peace is making for. */
function targetOf(w: World, m: Muster, p: Party, at: Place, e: Enemy, rank: number, who: Player | null): Spot {
  const def = kindOf(p);
  if (def?.stops) { const lair = lairOf(w.floor, m, at), i = (e.slot ?? 0) % Math.max(1, lair.hide.length); return m.out || m.halt > 0 ? lair.bar[i] ?? lair.hide[i] : lair.hide[i]; }
  // (a patrol that has left its road to come for you: round whoever of you is nearest)
  if (def?.wards && m.out && who) { const a = ((e.slot ?? 0) * 2.4) % (Math.PI * 2), r = TILE * (1.6 + ((e.slot ?? 0) % 3) * 0.7); return { x: who.x + Math.cos(a) * r, y: who.y + Math.sin(a) * r }; }
  return columnSpot(m, at, e, rank);
}

// ------------------------------------------------------------------ setting a party down, and taking it off
/** The next soldier of a host comes up (a host is more than can stand on the screen at once: BATTLE.host). Its captain comes last, as at a gate. */
function addSoldier(w: World, m: Muster, x: number, y: number): Enemy | null {
  const H = m.host!, i = m.stood, lead = i === H.total - 1 && !!H.lead && !!ENEMIES[H.lead];
  const type = lead ? H.lead! : i % BATTLE.host.archerEvery === BATTLE.host.archerEvery - 1 ? H.archer : H.blade;
  m.stood++;
  if (!ENEMIES[type]) { m.fell++; return null; }
  const g = openGround(w.floor, x, y), e = spawnEnemy(w, type, g.x, g.y, H.level + (lead ? ROAD.level.lead : 0));
  if (lead) makeChampion(e);
  e.party = m.party; e.slot = i;
  if (m.peace) e.peace = true; else e.angry = true;
  return e;
}
/** A PARTY IS SET DOWN on the land as bodies, where it truly is. Null: it has nobody to set down. */
function raise(w: World, l: LandWindow, p: Party, at: Place): Muster | null {
  const o = w.overworld, def = kindOf(p), host = p.host ? marchOf(w, p) : null, who = p.host ? null : fightersOf(o, p), row = def?.fighters;
  // (a cart whose people all fell rolls on with nobody beside it: it is still a cart on the road)
  if (!def || (!host && !row) || (!host && !who && !def.wagon)) return null;
  const m: Muster = { party: p.id, a: at.a, b: at.b, s: at.u, stood: 0, carts: 0, fell: 0, each: who ? who.each : 1, took: 0, peace: true, quiet: 0, t: 0, halt: 0, ...(host ? { host } : {}) };
  const made: Enemy[] = [];
  if (host) {
    const n = Math.min(MUSTER.host.most, host.total);
    for (let i = 0; i < n; i++) { const e = addSoldier(w, m, at.x, at.y); if (e) made.push(e); }
  } else if (row) {
    // (THE SPINE: the roads' people stand on a rung of the Tower by what they are, and their level is the rung and one. src/sim/spine.ts)
    const rung = roadRung(w, p), level = rung !== undefined ? rung + 1 : p.level ?? roadLevel(o, at.a, at.b); // (a party with a level of its own stands at it)
    m.stood = who?.n ?? 0;
    for (let i = 0; who && i < who.n; i++) {
      const lead = who.lead && i === 0, type = lead ? row.lead! : i % 3 === 2 ? row.archer : row.blade;
      if (!ENEMIES[type]) { m.fell++; continue; }
      const e = spawnEnemy(w, type, at.x, at.y, level + (lead ? (rung !== undefined ? SPINE.lead : ROAD.level.lead) : 0));
      if (rung !== undefined) e.rung = rung + (lead ? SPINE.lead : 0);
      if (lead) { makeChampion(e); m.lead = true; }
      e.party = p.id; e.slot = i; e.peace = true;
      made.push(e);
    }
    if (def.wagon) { m.carts = wagonsOf(p); for (let c = 0; c < m.carts; c++) made.push(spawnCart(w, m, p, c, level, at.x, at.y)); }
  }
  l.musters.set(p.id, m);
  keepParty(m, p);
  stand(w, m, p, at, made);
  return m;
}
/** Each of these bodies is put where it belongs, at once (a party set down, or set down afresh). */
function stand(w: World, m: Muster, p: Party, at: Place, bodies: Enemy[]): void {
  const order = [...bodies].sort((x, y) => (x.slot ?? 0) - (y.slot ?? 0)), face = runOf(at.line, along(at.line, m.s).k).x * at.dir;
  order.forEach((e, rank) => {
    const t = targetOf(w, m, p, at, e, m.host ? rank : 0, null), r = ENEMIES[e.type].radius;
    const g = blocked(w.floor, t.x, t.y, r) ? openGround(w.floor, t.x, t.y) : t;
    e.x = g.x; e.y = g.y; e.homeX = g.x; e.homeY = g.y; e.spawnX = g.x; e.spawnY = g.y; e.stuck = 0;
    if (Math.abs(face) > 0.2) e.facing = face > 0 ? 1 : -1;
  });
}
/** A PARTY'S BODIES ARE TAKEN OFF THE MAP: what happened is written back to it first, once (src/sim/roads.ts). What fell from its cart and was not picked up goes with it: it is still the party's. */
export function dismiss(w: World, m: Muster): void {
  noteMeet(w, m);
  w.enemies = w.enemies.filter((e) => e.party !== m.party || e.leaves);
  w.pickups = w.pickups.filter((k) => !(k.kind === 'load' && k.party === m.party));
  for (const q of w.players) if (q.menu?.kind === 'meet' && q.menu.party === m.party) q.menu = null;
  w.floor.land?.musters.delete(m.party);
}
/** THE PARTY OF PLAYERS IS LEAVING THE LAND, by any way (a carriage, the waystone, the Tower's gate, a death, a bed that moves the clock): every party that is bodies is written back and taken off. */
export function noteMusters(w: World): void {
  for (const m of mustersOf(w)) dismiss(w, m);
  if (w.floor?.land) w.enemies = w.enemies.filter((e) => !e.leaves);
}

// ------------------------------------------------------------------ each step
/** A body at peace walks toward a spot, round whatever is in its way. */
function walk(w: World, e: Enemy, t: Spot, speed: number, dt: number): void {
  const dx = t.x - e.x, dy = t.y - e.y, d = Math.hypot(dx, dy);
  if (d < 0.05) return;
  const r = ENEMIES[e.type].radius, step = Math.min(d, speed * dt), ox = e.x, oy = e.y;
  // (straight while it goes; after pushing at something for a while, the way round it)
  const v = (e.stuck ?? 0) > 0.6 ? dirToSpot(w, e, t.x, t.y, r) : { x: dx / d, y: dy / d };
  moveBody(w.floor, e, v.x * step, v.y * step, r);
  const went = Math.hypot(e.x - ox, e.y - oy);
  // (pushing at something: the time is counted; once it is finding its way round, it does so for a good while before it trusts the straight line again)
  const s = e.stuck ?? 0;
  e.stuck = went >= step * 0.4 ? Math.max(0, s - dt * 0.25) : s > 0.6 ? 3 : s + dt;
  if (went > 0.05) { e.moving = true; if (Math.abs(e.x - ox) > Math.abs(e.y - oy) * 0.3 && Math.abs(e.x - ox) > 0.01) e.facing = e.x > ox ? 1 : -1; }
}
const scans = new WeakMap<World, number>();

/**
 * EACH STEP ON THE LAND: every party that is bodies walks to where it truly is (or lies in wait, or comes for you),
 * and its meeting is stepped (src/sim/roads.ts); one that is far again is written back and taken off; and, a few
 * times a second, the parties that have come near are set down, the nearest first.
 */
export function stepMuster(w: World, dt: number): void {
  const f = w.floor, l = f?.land;
  if (!l) return;
  const live = w.players.filter((q) => !q.dead);
  // (those of a host that broke run until nobody is near, and are gone)
  if (w.enemies.some((e) => e.leaves)) w.enemies = w.enemies.filter((e) => !e.leaves || e.dead || (live.some((q) => dist(q.x, q.y, e.x, e.y) < MUSTER.witness.away * TILE * 0.6) && dist(e.x, e.y, e.homeX, e.homeY) > TILE * 1.5));
  // (a test's walk is on a clear road; and nobody is set down round a party that is not on the land)
  if (w.cheats.roads || (w.loc.kind !== 'overworld' && w.loc.kind !== 'land') || w.status !== 'playing') { if (l.musters.size) noteMusters(w); return; }
  const o = w.overworld, plan = planOf(o), day = roadDay(w);
  const gap = (x: number, y: number): number => (live.length ? live : w.players).reduce((n, q) => Math.min(n, dist(q.x, q.y, x, y) / TILE), Infinity);

  for (const m of [...l.musters.values()]) {
    const p = partyOf(o, m.party), bodies = w.enemies.filter((e) => e.party === m.party && !e.dead);
    if (m.broke) { if (!bodies.length) l.musters.delete(m.party); continue; }
    const now = p ? placeOf(o, plan, p, day) : null, same = !!now && now.a === m.a && now.b === m.b;
    // (A HOST THAT HAS REACHED ITS GATE IN SIGHT OF THE PARTY: it is off the roads, and its bodies stand where they are
    // until the battle takes them as its own. src/sim/siege.ts; the owner, N148: it never vanishes in front of you)
    if (!p && m.host && atGate(o, m.party)) continue;
    // (off the roads, or on another road now: at peace it is taken off, and set down again where it is; in a fight it fights on where it stands)
    if (!p || (m.peace && !same)) { dismiss(w, m); continue; }
    const line = same ? now!.line : roadLine(plan, m.a, m.b);
    if (!line) { dismiss(w, m); continue; }
    const at: Place = same ? now! : { a: m.a, b: m.b, line, u: m.s, dir: line.a === m.a ? 1 : -1, ...along(line, m.s) };
    const head = along(line, m.s);
    // far from everybody, all of it: a row of numbers again
    if (gap(head.x, head.y) > MUSTER.far && bodies.every((e) => gap(e.x, e.y) > MUSTER.far)) { dismiss(w, m); continue; }
    // THE COLUMN'S HEAD goes to where the party truly is: with it step for step; a long way behind (a fight, a halt), it
    // hurries; and when the gap is more than a walk and nobody is by to see, it is set down afresh
    const was = m.s;
    if (m.peace && m.halt <= 0 && !m.home) {
      // (NEVER FURTHER IN A STEP THAN A COLUMN CAN WALK. Once its head was put at its true place whenever that was within
      // MUSTER.jump tiles: after a halt of nine seconds, or a short fight, the whole column was seven tiles further on
      // in one frame, through whatever stood between.)
      const off = at.u - m.s, most = (MUSTER.pace.most / TILE) * 1000 * dt;
      if (Math.abs(off) <= most) m.s = at.u;
      else if (Math.abs(off) > MUSTER.jump * 1000 && gap(head.x, head.y) > MUSTER.near * 0.6 && gap(at.x, at.y) > MUSTER.near * 0.6) { m.s = at.u; stand(w, m, p, at, bodies); }
      else m.s += Math.sign(off) * most;
    }
    const pace = dt > 0 ? Math.min(MUSTER.pace.most, ((Math.abs(m.s - was) / 1000) * TILE) / dt) : 0;
    const stage: Stage = { line, dir: at.dir, x: head.x, y: head.y, px: (k) => mid(line, Math.max(0, Math.min(line.x.length - 1, k))) };
    stepMeet(w, m, p, dt, stage);
    if (!l.musters.has(m.party) || m.broke) continue;
    // a host is more than stands on the screen: as its soldiers fall the next come up the road behind
    if (m.host && m.stood < m.host.total && peopleOf(w, m).length < MUSTER.host.most) {
      const tail = along(line, m.s - at.dir * (Math.ceil(peopleOf(w, m).length / 2) + MUSTER.host.tail) * MUSTER.spacing * 1000);
      addSoldier(w, m, tail.x, tail.y);
    }
    if (!m.peace) continue; // (a fight: its people are the enemies' own to step; its cart stands)
    // EVERYBODY AT PEACE WALKS: in the column, to a band's place, or after whoever of you a patrol wants
    const def = kindOf(p), order = m.host ? bodies.filter((e) => !e.runs).sort((x, y) => (x.slot ?? 0) - (y.slot ?? 0)) : bodies;
    let near: Player | null = null, nd = Infinity;
    for (const q of live) { const d = dist(q.x, q.y, head.x, head.y); if (d < nd) { nd = d; near = q; } }
    let home = true;
    order.forEach((e, rank) => {
      if (e.runs || !e.peace) return;
      const t = targetOf(w, m, p, at, e, rank, near), d = dist(e.x, e.y, t.x, t.y);
      e.homeX = t.x; e.homeY = t.y;
      if (d > TILE * 2) home = false;
      const speed = m.home || d > TILE * 3 ? Math.max(MUSTER.rejoin, pace * MUSTER.hurry)
        : def?.stops ? MUSTER.rejoin
          : def?.wards && m.out ? MUSTER.patrol.pace
            : Math.min(MUSTER.pace.most * 1.15, Math.max(MUSTER.pace.least, pace * MUSTER.hurry));
      if (!(e.cart && m.halt > 0)) walk(w, e, t, speed, dt);
      // (standing: they watch whoever of you comes near)
      if (!e.moving && !e.cart) { const q = live.find((x) => dist(x.x, x.y, e.x, e.y) < MUSTER.watch * TILE); if (q && Math.abs(q.x - e.x) > 6) e.facing = q.x > e.x ? 1 : -1; }
    });
    if (m.home && home) delete m.home;
  }

  // WHO ELSE HAS COME NEAR, a few times a second: the nearest are set down, as far as there is room
  const next = scans.get(w) ?? 0;
  if (w.time < next && next - w.time < 1) return;
  scans.set(w, w.time + 0.35);
  const at0 = live.length ? live : w.players;
  if (!at0.length) return;
  const cx = at0.reduce((s, q) => s + q.x, 0) / at0.length / TILE, cy = at0.reduce((s, q) => s + q.y, 0) / at0.length / TILE;
  const come: { p: Party; at: Place; d: number }[] = [];
  for (const p of o.parties ?? []) {
    const def = kindOf(p);
    if (!def || l.musters.has(p.id) || (!def.fighters && !p.host)) continue;
    const r = rough(o, plan, p, day);
    if (!r || Math.hypot(r.x - cx, r.y - cy) > MUSTER.near + 50) continue;
    const at = placeOf(o, plan, p, day);
    if (!at) continue;
    const d = gap(at.x, at.y);
    if (d < MUSTER.near) come.push({ p, at, d });
  }
  come.sort((x, y) => x.d - y.d || x.p.id - y.p.id);
  for (const c of come) {
    const n = bodiesOf(o, c.p), up = w.enemies.reduce((k, e) => k + (e.dead ? 0 : 1), 0);
    if (l.musters.size >= MUSTER.most) {
      // (full: one at peace, untouched and further off than this one makes room for it)
      let far: Muster | null = null, fd = c.d + 6;
      for (const m of l.musters.values()) { if (!m.peace || m.fought || m.took > 0 || m.out || m.broke) continue; const h = along(roadLine(plan, m.a, m.b)!, m.s), d = gap(h.x, h.y); if (d > fd) { fd = d; far = m; } }
      if (!far) break;
      // (and only if the nearer one then has room to stand: else the further one was taken off for nothing, and set down again at the next look)
      const out: Muster = far, frees = w.enemies.reduce((k, e) => k + (!e.dead && e.party === out.party ? 1 : 0), 0);
      if (up - frees + n > MUSTER.bodies) continue;
      dismiss(w, out);
    } else if (up + n > MUSTER.bodies) continue;
    raise(w, l, c.p, c.at);
  }
}
/** Does the host that was this party wait at a gate now (src/sim/battle.ts: `Siege.p`)? */
const atGate = (o: Overworld, party: number): boolean => o.settlements.some((s) => s.siege?.p === party) || o.nodes.some((n) => n.camp?.siege?.p === party);
/** How many bodies a party would be, at most. */
function bodiesOf(o: Overworld, p: Party): number {
  if (p.host) return MUSTER.host.most;
  const who = fightersOf(o, p);
  return (who?.n ?? 0) + (kindOf(p)?.wagon ? wagonsOf(p) : 0);
}

/** For the map in the corner and the inspector: where each party that is bodies stands now, in tiles. */
export function musterMarks(w: World): { id: number; x: number; y: number; peace: boolean }[] {
  const plan = planOf(w.overworld), out: { id: number; x: number; y: number; peace: boolean }[] = [];
  for (const m of mustersOf(w)) { const line = roadLine(plan, m.a, m.b); if (!line) continue; const h = along(line, m.s); out.push({ id: m.party, x: h.x / TILE, y: h.y / TILE, peace: m.peace }); }
  return out;
}
