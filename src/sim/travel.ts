// TRAVEL (Phase 1 of the overworld, piece 4): the ways from one place of the world to another.
//
// THE WAYSTONE (the owner, archive N124: "Waystone is good for testing"): a temporary stone in your home that leads
// straight to the Tower's place in the middle of the map, and one there that leads back. Both ways, and no time
// passes (Fable's picks, approved by the owner at N126): it is a testing aid, and the Tower is also reached by road.

import { TILE } from '../data/balance';
import { CARRIAGE, PLACES } from '../data/overworld';
import { PARTIES } from '../data/parties';
import { ROAD } from '../data/roads';
import { knownPlaces } from './atlas';
import { passTime } from './calendar';
import { wornStats } from './gear';
import { placeTitle, postIn } from './nodes';
import { enemies, roadsOf, settlementAt, settlementOf, towerOf, type Overworld, type Party, type Ref } from './overworld';
import { kindOf, stopsOf } from './parties';
import { barred, fightersOf, noteRoad } from './roads';
import { partyWords, passedWords } from './roadwords';
import { Rng } from './rng';
import type { Location, Player, World } from './types';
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
// signpost beside it. You travel on foot through a gate, or by picking a place you know on the world map: the
// world's clock moves on by the road's days divided by your speed (boots count), with everything those days bring,
// and you arrive at the gate you came by. A place is learned when a signpost names it or you stand in it; what a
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

// THE ROAD YOU WALK (Phase 3 of the overworld, piece 2; the plan is docs/OVERWORLD_PHASE3.md). A trip is walked road by
// road, and on each road the party asks who shares it on those days (the parties of src/sim/parties.ts: each one's
// place on a day is worked out from the day it left). IT STOPS ONLY WHEN SOMEBODY STOPS YOU (a band of bandits lying
// in wait on that road; a patrol, if its kingdom has a price on your head) OR WHEN YOU ASKED IT TO (`watch`).
// Otherwise it is the quick jump it always was, and tells you whom you passed. A stop is a meeting: the party stands
// on that road's own map (src/sim/roads.ts) until it walks on, or back.

type RoadLoc = Extract<Location, { kind: 'road' }>;
/** The days a party is on the road between two places (either way), if it ever is: from, to. A band is on its road for its days. */
function spansOn(o: Overworld, p: Party, a: number, b: number): [number, number][] {
  const def = kindOf(p), out: [number, number][] = [];
  if (!def) return out;
  if (def.travel === 'watch') { if ((p.from === a && p.to === b) || (p.from === b && p.to === a)) out.push([p.left, p.left + p.days]); return out; }
  const s = stopsOf(o, p);
  for (let i = 0; i + 1 < s.nodes.length; i++) if ((s.nodes[i] === a && s.nodes[i + 1] === b) || (s.nodes[i] === b && s.nodes[i + 1] === a)) out.push([s.days[i], s.days[i + 1]]);
  return out;
}
/** When a party and the party of players are on the same road in the days from t0 to t1: the middle of the days they share. Null: never. */
function sharedDay(o: Overworld, p: Party, a: number, b: number, t0: number, t1: number): number | null {
  for (const [s0, s1] of spansOn(o, p, a, b)) { const lo = Math.max(t0, s0), hi = Math.min(t1, s1); if (hi > lo) return (lo + hi) / 2; }
  return null;
}
/** Whose law a party keeps, when it is a settlement's. */
const lawOfParty = (o: Overworld, p: Party): Ref | null => { const s = p.of.kind === 'settlement' ? settlementOf(o, p.of.id) : undefined; return s ? lawOf(o, s) : null; };
/** The road's own dice for a day: from the world's seed, the road and the day. */
const roadDice = (o: Overworld, a: number, b: number, day: number): Rng => new Rng((((o.seed ^ 0x2f6b1d3) + Math.min(a, b) * 0x9e3779b1 + Math.max(a, b) * 0x85ebca6b + Math.floor(day * 100) * 0xc2b2ae35) >>> 0) || 1);

/** Who stops the party of players on the road from a to b between two days, and on which day; with `watch`, whoever it meets first. `guards`: how many the band's strength is weighed against. */
interface Stop { p: Party; day: number; ask?: 'toll' | 'price' }
function stopOn(w: World, a: number, b: number, t0: number, t1: number, watch: boolean, guards: number): { stop: Stop | null; passed: Party[] } {
  const o = w.overworld, passed: Party[] = [], stops: Stop[] = [];
  if (w.cheats.roads || w.test) return { stop: null, passed };
  const all = o.parties ?? [];
  for (const p of all) {
    const def = kindOf(p), day = def ? sharedDay(o, p, a, b, t0, t1) : null;
    if (!def || day === null) continue;
    if (def.stops) {
      // a band lying in wait on this road: by its strength against yours, and never on a day a patrol walks the road
      if (!o.nodes[p.from]?.camp || o.nodes[p.from].camp!.own || !fightersOf(o, p)) continue; // (the band of a camp of your own never bars your way: src/sim/outlaw.ts)
      if (all.some((q) => kindOf(q)?.wards && sharedDay(o, q, a, b, day, day + 1e-6) !== null)) continue;
      if (roadDice(o, a, b, t0).chance(p.guards / (p.guards + Math.max(1, guards) * PARTIES.band.guard))) stops.push({ p, day, ask: 'toll' });
      continue;
    }
    const law = lawOfParty(o, p);
    if (def.wards && law && priceBy(o, law) > 0 && fightersOf(o, p)) { stops.push({ p, day, ask: 'price' }); continue; }
    if (def.travel !== 'watch') passed.push(p);
    if (watch && fightersOf(o, p)) stops.push({ p, day });
  }
  stops.sort((x, y) => x.day - y.day || x.p.id - y.p.id);
  return { stop: stops[0] ?? null, passed };
}

/** The party of players stands on a road's map, met by a party (and asked for something, or not). */
function enterRoad(w: World, loc: RoadLoc, ask?: 'toll' | 'price'): void {
  loadFloor(w, loc);
  const m = w.floor.meet, p = (w.overworld.parties ?? []).find((x) => x.id === loc.party);
  if (m && ask && m.stood > 0) { m.ask = ask; for (const q of w.players) q.menu = { kind: 'meet', propId: -1 }; }
  if (p) w.events.push({ type: 'notice', text: ask === 'toll' ? `${cap(partyWords(w.overworld, p))} bars the road.` : ask === 'price' ? `${cap(partyWords(w.overworld, p))} stops you: there is a price on your head.` : `On the road: ${partyWords(w.overworld, p)}.`, color: ask ? 0xff6a5a : 0xe8d09a });
}
const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * Walk (or ride) a way of places, road by road, from the first of `via`. Each road takes its days times `pace`. The
 * clock moves, the world lives the days, every place passed is learned. Answers whether the way was walked to its
 * end; if somebody stopped the party it now stands on that road's map, and the rest of the way waits there.
 */
function walkLegs(w: World, via: number[], pace: number, by: 'carriage' | undefined, watch: boolean, total?: number): boolean {
  const o = w.overworld, day0 = o.day, met: Party[] = [];
  for (let i = 0; i + 1 < via.length; i++) {
    const a = via[i], b = via[i + 1], road = roadsOf(o, a).find((r) => r.to === b);
    if (!road) break;
    // (the last road ends on the day the whole trip was promised for: the days of the roads add up to it)
    const last = i + 2 === via.length, days = last && total !== undefined ? Math.max(0.01, day0 + total - o.day) : Math.max(0.01, road.days * pace);
    const t0 = o.day, { stop, passed } = stopOn(w, a, b, t0, t0 + days, watch, by === 'carriage' ? PARTIES.carriage.guards : w.players.filter((p) => !p.dead).length);
    if (stop) {
      const at = Math.max(t0, Math.min(t0 + days, stop.day));
      passTime(w, at - t0, -1);
      for (const id of via.slice(0, i + 1)) learnPlace(w, id);
      enterRoad(w, { kind: 'road', from: a, to: b, party: stop.p.id, left: t0 + days - at, back: at - t0, rest: via.slice(i + 2), pace, ...(by ? { by } : {}) }, stop.ask);
      return false;
    }
    for (const p of passed) if (!met.includes(p)) met.push(p);
    passTime(w, days, last ? b : -1); // (a walk that ends in a place a host reaches on these days ends on the host's day: you arrive with it. src/sim/calendar.ts)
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
 * Walk to `to`. The clock moves on by the trip's days, and the world lives them (a season may turn on the road);
 * every place passed is learned; the party arrives at the gate of the road it came by. `watch`: stop for whoever
 * you meet. True if you arrived; false if nothing was walked, or you were stopped on the way.
 */
export function travel(w: World, to: number, watch = false): boolean {
  const t = tripTo(w, to);
  if (!t) return false;
  return walkLegs(w, t.via, t.days / t.road, undefined, watch, t.days);
}

/**
 * LEAVE A ROAD'S MAP by one of its two gates: on to the place ahead (and then along the rest of your way), or back
 * to the place you left. What happened in the meeting is settled first (src/sim/roads.ts). Whoever asked something
 * of you that you have not paid bars the way on while any of them stands; the way back is never barred.
 */
export function leaveRoad(w: World, toward: number): boolean {
  const loc = w.loc;
  if (loc.kind !== 'road' || w.status !== 'playing' || (toward !== loc.to && toward !== loc.from)) return false;
  if (toward === loc.to && barred(w)) { w.events.push({ type: 'notice', text: 'They bar the way on. Pay, fight, or turn back.', color: 0xff6a5a }); return false; }
  if (w.test) { w.events.push({ type: 'notice', text: 'The road leads nowhere from the test room.', color: 0xe8d09a }); return false; }
  noteRoad(w);
  const day0 = w.overworld.day;
  if (toward === loc.from) {
    passTime(w, loc.back, loc.from);
    w.events.push({ type: 'travel', to: loc.from, days: Math.round(loc.back * 10) / 10 });
    enterPlace(w, loc.from, 'roadGate', loc.to);
    return true;
  }
  passTime(w, loc.left, loc.rest.length ? -1 : loc.to);
  learnPlace(w, loc.to);
  if (loc.rest.length) return walkLegs(w, [loc.to, ...loc.rest], loc.pace, loc.by, false);
  w.events.push({ type: 'travel', to: loc.to, days: Math.round((w.overworld.day - day0) * 10) / 10, ...(loc.by ? { by: loc.by } : {}) });
  if (loc.by === 'carriage') enterPlace(w, loc.to, 'carriage'); else enterPlace(w, loc.to, 'roadGate', loc.from);
  return true;
}

// LYING IN WAIT (the road's screen at any gate): the days run until somebody comes along that road, ROAD.waitMost at
// most. You see whose party it is, its wagons and its guards, and choose: stop it, or let it pass and wait on. A band
// already lying on that road finds you first, and a patrol that wants you does not ask what you choose.

/** Who comes along the road from the place the party stands in to `to`, from today until `until`: the first, and its day. `seen`: parties already let pass. */
function nextAlong(w: World, to: number, until: number, seen: number[]): Stop | null {
  const o = w.overworld, here = w.loc.kind === 'overworld' ? w.loc.nodeId : -1, t0 = o.day;
  let best: Stop | null = null;
  for (const p of o.parties ?? []) {
    const def = kindOf(p);
    if (!def || seen.includes(p.id) || !fightersOf(o, p)) continue;
    for (const [s0, s1] of spansOn(o, p, here, to)) {
      if (s1 <= t0 || s0 >= until) continue;
      const day = Math.max(t0, s0), law = lawOfParty(o, p);
      const ask = def.stops ? ('toll' as const) : def.wards && law && priceBy(o, law) > 0 ? ('price' as const) : undefined;
      if (def.stops && (!o.nodes[p.from]?.camp || o.nodes[p.from].camp!.own)) continue; // (nor is your own band yours to stop)
      if (!best || day < best.day || (day === best.day && p.id < best.p.id)) best = { p, day, ...(ask ? { ask } : {}) };
    }
  }
  return best;
}
/** Can the party lie in wait beside the road to `to`? In a place of the overworld, with a road that leads there. */
export const canWait = (w: World, to: number): boolean => w.loc.kind === 'overworld' && w.status === 'playing' && !w.test && roadsOf(w.overworld, w.loc.nodeId).some((r) => r.to === to);
/**
 * Lie in wait beside the road to `to`. The clock runs to the day somebody comes (the world lives the days), or
 * ROAD.waitMost days if nobody does. Somebody who stops YOU is a meeting at once; anybody else is yours to stop or
 * to let pass (`waitChoice`).
 */
export function lieInWait(w: World, to: number, until = w.overworld.day + ROAD.waitMost, seen: number[] = []): boolean {
  if (!canWait(w, to) || w.loc.kind !== 'overworld') return false;
  const o = w.overworld, here = w.loc.nodeId, road = roadsOf(o, here).find((r) => r.to === to)!;
  delete w.wait;
  const next = nextAlong(w, to, until, seen);
  if (!next) {
    const days = Math.max(0, until - o.day), cut = passTime(w, days);
    for (const q of w.players) q.menu = null;
    if (cut) return true; // (a host is at the gate of the place you wait in: the wait is over)
    w.events.push({ type: 'notice', text: seen.length ? 'Nobody else comes along the road.' : `Nobody comes along the road in ${daysWords(ROAD.waitMost)}.`, color: 0xe8d09a });
    return true;
  }
  if (passTime(w, next.day - o.day)) { for (const q of w.players) q.menu = null; return true; } // (a host is at the gate: the wait is over)
  // (the world has lived those days: is it still on the roads?)
  if (!(o.parties ?? []).includes(next.p) || !fightersOf(o, next.p)) return lieInWait(w, to, until, [...seen, next.p.id]);
  if (next.ask) { for (const q of w.players) q.menu = null; enterRoad(w, { kind: 'road', from: here, to, party: next.p.id, left: road.days / partySpeed(w), back: 0, rest: [], pace: 1 / partySpeed(w) }, next.ask); return true; }
  w.wait = { party: next.p.id, to, until, seen };
  for (const q of w.players) q.menu = { kind: 'wait', propId: -1 };
  w.events.push({ type: 'sound', name: 'menu' });
  return true;
}
/** Lying in wait, somebody has come: stop them (the meeting begins, in truce), or let them pass and wait on until your days are up. */
export function waitChoice(w: World, stop: boolean): boolean {
  const wait = w.wait, o = w.overworld;
  if (!wait || w.loc.kind !== 'overworld') return false;
  const here = w.loc.nodeId, seen = wait.seen, road = roadsOf(o, here).find((r) => r.to === wait.to);
  delete w.wait;
  for (const q of w.players) q.menu = null;
  if (!road) return false;
  if (!stop) return lieInWait(w, wait.to, wait.until, [...seen, wait.party]);
  enterRoad(w, { kind: 'road', from: here, to: wait.to, party: wait.party, left: road.days / partySpeed(w), back: 0, rest: [], pace: 1 / partySpeed(w) });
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
  // (road by road, like a walk: a band that lies in wait stops a hired carriage by the same rule as any other)
  walkLegs(w, r.via, r.days / r.foot, 'carriage', false, r.days);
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
