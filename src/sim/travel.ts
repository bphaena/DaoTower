// TRAVEL (Phase 1 of the overworld, piece 4): the ways from one place of the world to another.
//
// THE WAYSTONE (the owner, archive N124: "Waystone is good for testing"): a temporary stone in your home that leads
// straight to the Tower's place in the middle of the map, and one there that leads back. Both ways, and no time
// passes (Fable's picks, approved by the owner at N126): it is a testing aid, and the Tower is also reached by road.

import { TILE } from '../data/balance';
import { CARRIAGE, PLACES } from '../data/overworld';
import { knownPlaces } from './atlas';
import { passTime } from './calendar';
import { wornStats } from './gear';
import { placeTitle, postIn } from './nodes';
import { enemies, roadsOf, settlementAt, towerOf } from './overworld';
import type { Player, World } from './types';
import { enterPlace } from './world';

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

/**
 * Walk to `to`. The clock moves on by the trip's days, and the world lives them (a season may turn on the road);
 * every place passed is learned; the party arrives at the gate of the road it came by.
 */
export function travel(w: World, to: number): boolean {
  const t = tripTo(w, to);
  if (!t) return false;
  passTime(w, t.days);
  for (const id of t.via) learnPlace(w, id);
  w.events.push({ type: 'travel', to, days: t.days });
  enterPlace(w, to, 'roadGate', t.via[t.via.length - 2]);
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
  passTime(w, r.days);
  for (const id of r.via) learnPlace(w, id);
  w.events.push({ type: 'travel', to, days: r.days, by: 'carriage' });
  enterPlace(w, to, 'carriage');
  return true;
}

/** Each step in a place of the overworld: the place you stand in is learned, and so is any place a signpost you come near names. */
export function stepTravel(w: World): void {
  if (w.loc.kind !== 'overworld' || w.floor.def.kind !== 'place') return;
  learnPlace(w, w.loc.nodeId);
  const near = PLACES.signRead * TILE;
  for (const q of w.floor.props) {
    if (q.kind !== 'signpost' || q.to === undefined || (w.run.seen ?? []).includes(q.to)) continue;
    if (!w.players.some((p) => !p.dead && Math.hypot(p.x - q.x, p.y - q.y) < near)) continue;
    const fresh = !knownPlaces(w).has(q.to);
    if (learnPlace(w, q.to) && fresh) w.events.push({ type: 'text', x: q.x, y: q.y - 60, text: `On your map: ${placeTitle(w.overworld, q.to)}`, color: 0xffd23e });
  }
}
