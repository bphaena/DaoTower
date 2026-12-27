// TRAVEL (Phase 1 of the overworld, piece 4): the ways from one place of the world to another.
//
// THE WAYSTONE (the owner, archive N124: "Waystone is good for testing"): a temporary stone in your home that leads
// straight to the Tower's place in the middle of the map, and one there that leads back. Both ways, and no time
// passes (Fable's picks, approved by the owner at N126): it is a testing aid, and the Tower is also reached by road.

import { TILE } from '../data/balance';
import { CARRIAGE, PLACES } from '../data/overworld';
import { ROAD } from '../data/roads';
import { planOf, roadLine } from './continent';
import { shortOf, spotOf } from './muster';
import { knownPlaces } from './atlas';
import { passTime } from './calendar';
import { wornStats } from './gear';
import { placeTitle, postIn } from './nodes';
import { enemies, roadsOf, settlementAt, settlementOf, towerOf, type Overworld, type Party, type Ref } from './overworld';
import { kindOf, stopsOf, whereIs } from './parties';
import { fightersOf } from './roads';
import { partyWords, passedWords } from './roadwords';
import type { Player, World } from './types';
import { lawOf, priceAt, priceBy } from './wanted';
import { enterPlace, loadFloor } from './world';

/** Where the waystone of the place the party stands in leads: from your home to the Tower, from the Tower home. None elsewhere. */
export function waystoneTo(w: World): number | null {
  if (w.loc.kind !== 'overworld') return null;
  const o = w.overworld, t = towerOf(o);
  if (t < 0) return null;
  return w.loc.nodeId === o.home ? t : w.loc.nodeId === t ? o.home : null;
}

/** Step through the waystone: the party stands at the stone on the other side. No time passes. */
export function useWaystone(w: World): boolean {
  const to = waystoneTo(w);
  if (to === null) return false;
  enterPlace(w, to, 'waystone');
  return true;
}

// ROADS (step 3 of piece 4). Every road out of a place has a gate in the place's edge (src/sim/nodes.ts) and a
// signpost beside it. A gate is a way: you walk through it and along the road on your own feet (the continuous
// world). The quick walk is by picking a place you know on the world map: the world's clock moves on by the road's
// days divided by your speed (boots count), with everything those days bring, and you arrive at the gate you came by. A place is learned when a signpost names it or you stand in it; what a
// life has learned is kept with the life (`Run.seen`).

/** A place is on the party's map from now on. True if it was not before. */
export function learnPlace(w: World, id: number): boolean {
  if (!w.overworld.nodes[id]) return false;
  const seen = (w.run.seen ??= []);
  if (seen.includes(id)) return false;
  seen.push(id);
  return true;
}

/** How fast the party covers a road, against someone in plain shoes: the slowest of them sets the pace. Boots count. */
export function partySpeed(w: World): number {
  const all = w.players.map((p) => 1 + Math.max(0, wornStats(p).speed));
  return all.length ? Math.min(...all) : 1;
}

/** A number of days in words: "1 day", "2.5 days". */
export const daysWords = (d: number): string => (d === 1 ? '1 day' : `${d} days`);

/** A trip on foot: the places passed (the first is where the party stands, the last is where it goes) and the days it takes this party. */
export interface Trip { via: number[]; days: number; road: number } // road: the days a signpost would say (plain shoes)

/**
 * The way on foot from the place the party stands in to `to`: the road itself if `to` is at the end of one (its gate
 * is right there, whether or not you know what lies beyond it); else the shortest way along places you know. Null if
 * the party is not standing in a place of the overworld, or no way you know leads there.
 */
export function tripTo(w: World, to: number): Trip | null {
  if (w.loc.kind !== 'overworld' || w.status !== 'playing') return null;
  const o = w.overworld, from = w.loc.nodeId;
  if (!o.nodes[to] || !o.nodes[from] || to === from) return null;
  const speed = partySpeed(w), trip = (via: number[], road: number): Trip => ({ via, road, days: Math.max(0.1, Math.round((road / speed) * 10) / 10) });
  const direct = roadsOf(o, from).find((r) => r.to === to);
  // the shortest way over places the party knows (the one it stands in, and where it is going, count)
  const known = knownPlaces(w);
  known.add(from);
  if (!known.has(to)) return direct ? trip([from, to], direct.days) : null;
  const dist = o.nodes.map(() => Infinity), prev = o.nodes.map(() => -1), done = o.nodes.map(() => false);
  dist[from] = 0;
  for (;;) {
    let at = -1;
    for (let i = 0; i < dist.length; i++) if (!done[i] && dist[i] < Infinity && (at < 0 || dist[i] < dist[at])) at = i;
    if (at < 0 || at === to) break;
    done[at] = true;
    for (const r of roadsOf(o, at)) if (known.has(r.to) && dist[at] + r.days < dist[r.to]) { dist[r.to] = dist[at] + r.days; prev[r.to] = at; }
  }
  if (dist[to] === Infinity) return direct ? trip([from, to], direct.days) : null;
  const via = [to];
  while (via[0] !== from) via.unshift(prev[via[0]]);
  return trip(via, dist[to]);
}

// THE QUICK WALK (the world map's [1] WALK; Phase 3 walked it road by road and threw dice for who stopped it. On the
// one land those dice are gone: the continuous world, piece 3). A trip is still walked road by road, and the days
// still pass. IT STOPS ONLY WHERE SOMEBODY WOULD STOP YOU: a band of bandits lying in wait on that road, or a patrol
// whose kingdom has a price on your head. Then the party is set down ON THE REAL ROAD a little short of them, on the
// day it would have come there, and what happens next happens in the open (src/sim/roads.ts): the band steps out and
// asks its toll, the patrol comes for its price. What a stopped walk asks of you is what it always asked.
// A hired carriage is not stopped (Fable's pick: its price buys the driver's knowledge of the roads).

/** The days a party is on the road between two places (either way), if it ever is: from, to, and the place it walks from. A band is on its road for its days. */
function spansOn(o: Overworld, p: Party, a: number, b: number): [number, number, number][] {
  const def = kindOf(p), out: [number, number, number][] = [];
  if (!def) return out;
  if (def.travel === 'watch') { if ((p.from === a && p.to === b) || (p.from === b && p.to === a)) out.push([p.left, p.left + p.days, p.from]); return out; }
  const s = stopsOf(o, p);
  for (let i = 0; i + 1 < s.nodes.length; i++) if ((s.nodes[i] === a && s.nodes[i + 1] === b) || (s.nodes[i] === b && s.nodes[i + 1] === a)) out.push([s.days[i], s.days[i + 1], s.nodes[i]]);
  return out;
}
/** When a party and the party of players are on the same road in the days from t0 to t1: the middle of the days they share. Null: never. */
function sharedDay(o: Overworld, p: Party, a: number, b: number, t0: number, t1: number): number | null {
  for (const [s0, s1] of spansOn(o, p, a, b)) { const lo = Math.max(t0, s0), hi = Math.min(t1, s1); if (hi > lo) return (lo + hi) / 2; }
  return null;
}
/** Whose law a party keeps, when it is a settlement's. */
const lawOfParty = (o: Overworld, p: Party): Ref | null => { const s = p.of.kind === 'settlement' ? settlementOf(o, p.of.id) : undefined; return s ? lawOf(o, s) : null; };

/** Who would stop the party of players on the road from a to b between two days, and on which day; and whom it would only pass. */
interface Stop { p: Party; day: number; ask: 'toll' | 'price' }
function stopOn(w: World, a: number, b: number, t0: number, t1: number): { stop: Stop | null; passed: Party[] } {
  const o = w.overworld, passed: Party[] = [], stops: Stop[] = [];
  if (w.cheats.roads || w.test) return { stop: null, passed };
  const all = o.parties ?? [];
  for (const p of all) {
    const def = kindOf(p), day = def ? sharedDay(o, p, a, b, t0, t1) : null;
    if (!def || day === null) continue;
    if (def.stops) {
      // a band lying in wait on this road: always, but never on a day a patrol walks the road, and never the band of a camp of your own (src/sim/outlaw.ts)
      if (!o.nodes[p.from]?.camp || o.nodes[p.from].camp!.own || !fightersOf(o, p)) continue;
      if (all.some((q) => kindOf(q)?.wards && sharedDay(o, q, a, b, day, day + 1e-6) !== null)) continue;
      stops.push({ p, day, ask: 'toll' });
      continue;
    }
    const law = lawOfParty(o, p);
    if (def.wards && law && priceBy(o, law) > 0 && fightersOf(o, p)) { stops.push({ p, day, ask: 'price' }); continue; }
    passed.push(p);
  }
  stops.sort((x, y) => x.day - y.day || x.p.id - y.p.id);
  return { stop: stops[0] ?? null, passed };
}
const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

/** THE PARTY OF PLAYERS IS SET DOWN ON THE REAL ROAD from a to b, a little short of whoever stops it there (ROAD.short tiles), coming from a. */
function setDown(w: World, a: number, b: number, stop: Stop): void {
  // (where they are on the road: a band at its ambush place, a patrol where it walks today)
  const o = w.overworld, at = spotOf(w, stop.p), mine = at ? shortOf(o, a, b, at, ROAD.short) : null;
  if (!mine) { enterPlace(w, a, 'roadGate', b); return; }
  loadFloor(w, { kind: 'land', near: a }, [], mine);
  w.events.push({ type: 'notice', text: `On the road to ${placeTitle(o, b)}: ${partyWords(o, stop.p)} is ahead.`, color: 0xff6a5a });
}

/**
 * Walk (or ride) a way of places, road by road, from the first of `via`. Each road takes its days times `pace`. The
 * clock moves, the world lives the days, every place passed is learned. Answers whether the way was walked to its
 * end; if somebody would stop the party it stands on that road now, short of them, and walks on from there on its
 * own feet.
 */
function walkLegs(w: World, via: number[], pace: number, by: 'carriage' | undefined, total?: number): boolean {
  const o = w.overworld, day0 = o.day, met: Party[] = [];
  for (let i = 0; i + 1 < via.length; i++) {
    const a = via[i], b = via[i + 1], road = roadsOf(o, a).find((r) => r.to === b);
    if (!road) break;
    // (the last road ends on the day the whole trip was promised for: the days of the roads add up to it)
    const last = i + 2 === via.length, days = last && total !== undefined ? Math.max(0.01, day0 + total - o.day) : Math.max(0.01, road.days * pace);
    const t0 = o.day, { stop, passed } = by === 'carriage' ? { stop: null, passed: [] as Party[] } : stopOn(w, a, b, t0, t0 + days);
    if (stop) {
      const at = Math.max(t0, Math.min(t0 + days, stop.day));
      if (passTime(w, at - t0, -1)) return false; // (a host is at the gate of the place you stood in: the walk never began)
      for (const id of via.slice(0, i + 1)) learnPlace(w, id);
      // (the world has lived those days: are they still on the road?)
      if ((o.parties ?? []).includes(stop.p) && fightersOf(o, stop.p)) { setDown(w, a, b, stop); return false; }
    }
    for (const p of passed) if (!met.includes(p)) met.push(p);
    passTime(w, Math.max(0, t0 + days - o.day), last ? b : -1); // (a walk that ends in a place a host reaches on these days ends on the host's day: you arrive with it. src/sim/calendar.ts)
    learnPlace(w, b);
  }
  const to = via[via.length - 1];
  for (const id of via) learnPlace(w, id);
  w.events.push({ type: 'travel', to, days: Math.round((o.day - day0) * 10) / 10, ...(by ? { by } : {}) });
  if (met.length) w.events.push({ type: 'notice', text: `On the road you passed ${passedWords(met)}.`, color: 0xe8d09a });
  if (by === 'carriage') enterPlace(w, to, 'carriage'); else enterPlace(w, to, 'roadGate', via[via.length - 2]);
  return true;
}

/**
 * Walk to `to`, the quick way. The clock moves on by the trip's days, and the world lives them (a season may turn on
 * the road); every place passed is learned; the party arrives at the gate of the road it came by. True if you
 * arrived; false if nothing was walked, or somebody on the way would not let you by (you stand on that road now).
 */
export function travel(w: World, to: number): boolean {
  const t = tripTo(w, to);
  if (!t) return false;
  return walkLegs(w, t.via, t.days / t.road, undefined, t.days);
}

// WATCH THE ROAD (the road's screen at any signpost; Phase 3's "lying in wait"): the days run until somebody is about
// to come into sight on that road, ROAD.waitMost at most, and then THEY REALLY COME: the clock stops a moment before,
// and they walk out of the gate, or up the road toward it (src/sim/muster.ts). What you do then is yours: let them
// pass, shadow them, or strike. A band does not come along a road: it lies at its ambush place, and is found there.

/** Who comes into sight of the place the party stands in along the road to `to`, from today until `until`: the first, and the day. */
function nextAlong(w: World, to: number, until: number): { p: Party; day: number } | null {
  const o = w.overworld, here = w.loc.kind === 'overworld' ? w.loc.nodeId : -1, t0 = o.day;
  const line = roadLine(planOf(o), here, to), tiles = line && line.x.length ? line.at[line.x.length - 1] / 1000 : 150;
  const share = Math.min(1, ROAD.sight / Math.max(1, tiles)); // (of the road's length: how much of it is in sight of this gate)
  let best: { p: Party; day: number } | null = null;
  for (const p of o.parties ?? []) {
    const def = kindOf(p);
    if (!def || def.travel === 'watch' || (!fightersOf(o, p) && !p.host)) continue;
    for (const [s0, s1, from] of spansOn(o, p, here, to)) {
      // (setting out from here, it is in sight until it has gone that far; coming here, from when it has come that near)
      const lo = from === here ? s0 : s1 - (s1 - s0) * share, hi = from === here ? s0 + (s1 - s0) * share : s1;
      if (hi <= t0 || lo >= until) continue;
      const day = Math.max(t0, lo);
      if (!best || day < best.day || (day === best.day && p.id < best.p.id)) best = { p, day };
    }
  }
  return best;
}
/** Can the party watch the road to `to`? In a place of the overworld, with a road that leads there. */
export const canWait = (w: World, to: number): boolean => w.loc.kind === 'overworld' && w.status === 'playing' && !w.test && roadsOf(w.overworld, w.loc.nodeId).some((r) => r.to === to);
/**
 * Watch the road to `to`. The clock runs to the moment somebody comes into sight on it (the world lives the days),
 * or ROAD.waitMost days if nobody does. No rest sleeps past a host: the watch ends on the day one reaches the gate
 * of the place you watch from.
 */
export function lieInWait(w: World, to: number): boolean {
  if (!canWait(w, to)) return false;
  const o = w.overworld, until = o.day + ROAD.waitMost;
  for (const q of w.players) q.menu = null;
  for (let tries = 0; tries < 8; tries++) {
    const next = nextAlong(w, to, until);
    if (!next) break;
    if (passTime(w, Math.max(0, next.day - o.day))) return true; // (a host is at the gate: the watch is over)
    // (the world has lived those days: is it still on the roads?)
    if (!(o.parties ?? []).includes(next.p) || whereIs(o, next.p, o.day) === null) continue;
    w.events.push({ type: 'notice', text: `Somebody is coming along the road: ${partyWords(o, next.p)}.`, color: 0xffd23e }, { type: 'sound', name: 'menu' });
    return true;
  }
  if (passTime(w, Math.max(0, until - o.day))) return true;
  w.events.push({ type: 'notice', text: `Nobody comes along the road in ${daysWords(ROAD.waitMost)}.`, color: 0xe8d09a });
  return true;
}

// HIRED CARRIAGES (step 7 of piece 4; the owner, archive N117: "a must have"; N124: "fast travel for coin; the clock
// still moves, by less than on foot"). Every town and city has a carriage post (`postIn`). From one, a carriage takes
// the party to another post in a third of the days the roads take on foot, for a price by the days it saves. The
// driver knows the roads, so the place need not be on your map. A carriage does not cross a border at war: it enters
// no place held by a kingdom at war with the kingdom of the post it leaves from (Fable's picks, approved at N126).

/** A ride a post offers: where to, the places passed, the days it takes, the days the same way takes on foot in plain shoes, its price in gems. */
export interface Ride { to: number; via: number[]; days: number; foot: number; price: number }

/** The rides the carriage post of the place the party stands in offers now: the nearest first. None where there is no post. */
export function ridesFrom(w: World): Ride[] {
  if (w.loc.kind !== 'overworld' || w.status !== 'playing') return [];
  const o = w.overworld, from = w.loc.nodeId, here = settlementAt(o, from);
  if (!here || !postIn(here)) return [];
  if (priceAt(o, here) > 0) return []; // (no carriage carries the wanted: src/sim/wanted.ts)
  const shut = (id: number) => { const s = settlementAt(o, id); return !!s && enemies(o, here.faction, s.faction); };
  const dist = o.nodes.map(() => Infinity), prev = o.nodes.map(() => -1), done = o.nodes.map(() => false);
  dist[from] = 0;
  for (;;) {
    let at = -1;
    for (let i = 0; i < dist.length; i++) if (!done[i] && dist[i] < Infinity && (at < 0 || dist[i] < dist[at])) at = i;
    if (at < 0) break;
    done[at] = true;
    for (const r of roadsOf(o, at)) if (!shut(r.to) && dist[at] + r.days < dist[r.to]) { dist[r.to] = dist[at] + r.days; prev[r.to] = at; }
  }
  const rides: Ride[] = [];
  for (const s of o.settlements) {
    if (s.node === from || !postIn(s) || dist[s.node] === Infinity) continue;
    const via = [s.node];
    while (via[0] !== from) via.unshift(prev[via[0]]);
    const foot = Math.round(dist[s.node] * 10) / 10, days = Math.max(0.1, Math.round(foot * CARRIAGE.share * 10) / 10);
    rides.push({ to: s.node, via, days, foot, price: Math.max(CARRIAGE.least, Math.ceil((foot - days) * CARRIAGE.perDay)) });
  }
  return rides.sort((a, b) => a.foot - b.foot || a.to - b.to).slice(0, CARRIAGE.most);
}

/** How many towns and cities the post where the party stands does not drive to because of a war (for the menu's words). */
export function ridesShut(w: World): number {
  if (w.loc.kind !== 'overworld') return 0;
  const o = w.overworld, here = settlementAt(o, w.loc.nodeId);
  if (!here || !postIn(here)) return 0;
  return o.settlements.filter((s) => s.node !== here.node && postIn(s) && enemies(o, here.faction, s.faction)).length;
}

/**
 * `p` hires the carriage to `to` for the whole party: the gems are theirs to pay, the clock moves on by the ride's
 * days (the world lives them), the places passed are learned, and the party steps down at the post there.
 */
export function ride(w: World, p: Player, to: number): boolean {
  const r = ridesFrom(w).find((x) => x.to === to);
  if (!r || p.gems < r.price) return false;
  p.gems -= r.price;
  // (road by road, like a walk; nobody stops a hired carriage)
  walkLegs(w, r.via, r.days / r.foot, 'carriage', r.days);
  return true;
}

/** Each step in a place of the overworld: the place you stand in is learned, and so is any place a signpost you come near names. */
export function stepTravel(w: World): void {
  if ((w.loc.kind !== 'overworld' && w.loc.kind !== 'land') || w.floor.def.kind !== 'place') return;
  if (w.loc.kind === 'overworld') learnPlace(w, w.loc.nodeId);
  const near = PLACES.signRead * TILE;
  for (const q of w.floor.props) {
    if (q.kind !== 'signpost' || q.to === undefined || (w.run.seen ?? []).includes(q.to)) continue;
    if (!w.players.some((p) => !p.dead && Math.hypot(p.x - q.x, p.y - q.y) < near)) continue;
    const fresh = !knownPlaces(w).has(q.to);
    if (learnPlace(w, q.to) && fresh) w.events.push({ type: 'notice', text: `On your map: ${placeTitle(w.overworld, q.to)}`, color: 0xffd23e });
  }
}
