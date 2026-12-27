// A MEETING ON A ROAD (Phase 3 of the overworld, piece 2; the plan is docs/OVERWORLD_PHASE3.md). The one file that
// turns a road and the party met on it into a `Floor`, as src/sim/nodes.ts does for a place: a stretch of road across
// the ground of the wilder end, the wagons of whoever was met, its people as fighters, a way out at each end.
//
// NOTHING LASTING LIVES ON THIS MAP (the owner's standing rule A2). It is never saved: a save made here wakes you in
// the place you left. What happens on it is written back to the party itself, which is the world's (`Overworld.parties`):
//   what you take leaves its cart AT ONCE (`robWagon`), and its town's books say so: it never reaches its buyer
//   who fell, as the map is left (`noteRoad`): the party goes on with the guards it has left; a band's dead are its
//     camp's dead, and a band with nobody left is off its road for the season
//   and whether anybody lived to tell: only then is there a price on your head (src/sim/wanted.ts)
//
// A MEETING BEGINS IN TRUCE: nobody has drawn steel. A caravan's guards stand by their wagons; bandits ask their toll;
// a patrol asks the price on your head, if there is one. Steel is drawn by you (a blow, or a hand on a guarded wagon)
// or by refusing what is asked. Until then nobody on the map moves.
//
// THE LAYER (rule A5): events and traces. It reads the graph, the settlements, the economy and the parties.
// The numbers: ROAD in src/data/roads.ts; who fights for whom is a row of PARTY_KINDS (`fighters`, `wagon`).

import { ECON, GOOD_THING } from '../data/economy';
import type { FloorDef } from '../data/floors';
import { ENEMIES } from '../data/enemies';
import { TILE } from '../data/balance';
import { GOODS, GOOD_NAMES } from '../data/overworld';
import { PARTIES } from '../data/parties';
import { ROAD, WANTED } from '../data/roads';
import { dist, nearestPlayer } from './core';
import { dealt } from './economy';
import { makeChampion, spawnEnemy } from './enemies';
import { addToPack } from './inventory';
import { center, floorKit } from './map';
import { packRoom } from './market';
import { groundSet, placeTitle } from './nodes';
import { roadsFrom, settlementAt, settlementOf, type Overworld, type Party, type Settlement } from './overworld';
import { kindOf } from './parties';
import type { Rng } from './rng';
import { T_FLOOR, T_PATH, type Floor, type Location, type Player, type Prop, type World } from './types';
import { lawName, lawOf, priceBy, clearPrice, setPrice } from './wanted';
import { wikiLife } from './wiki';

type RoadLoc = Extract<Location, { kind: 'road' }>;
const num = (n: number): string => Math.round(n).toLocaleString('en-US');
const capital = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

/** The party met on the road the party of players stands on, if it is still on the roads. */
export const metParty = (w: World): Party | undefined => {
  const id = w.loc.kind === 'road' ? w.loc.party : -1;
  return id < 0 ? undefined : (w.overworld.parties ?? []).find((p) => p.id === id);
};
/** Whose a party is, when it is a settlement's. */
const ownerOf = (o: Overworld, p: Party): Settlement | undefined => (p.of.kind === 'settlement' ? settlementOf(o, p.of.id) : undefined);

/** How strong the people of a road are: by the roads from your home, as the wilds are (ROAD.level). */
export function roadLevel(o: Overworld, a: number, b: number): number {
  const L = ROAD.level, hops = o.home >= 0 ? roadsFrom(o, o.home) : [];
  const far = Math.min(hops[a] ?? 99, hops[b] ?? 99);
  return Math.max(1, Math.min(L.most, L.base + L.perRoad * (Number.isFinite(far) ? far : 99)));
}

/** Who of a party stands on the ground when it is met: how many, how many of its people each stands for, and whether one leads them. None for a kind that cannot be met, or with nobody left. */
export function fightersOf(o: Overworld, p: Party): { n: number; each: number; lead: boolean } | null {
  const def = kindOf(p), row = def?.fighters;
  if (!def || !row || !(p.guards > 0)) return null;
  const n = Math.max(row.least, Math.min(row.most, Math.round(p.guards / row.per)));
  // (a band has a chief only if its camp is a stronghold, as in the camp itself: src/sim/wild.ts)
  const lead = !!row.lead && (!def.stops || !!o.nodes[p.from]?.camp?.name);
  return { n, each: p.guards / n, lead };
}

/** How many wagons a party's load fills (ROAD.wagons), and what the load is worth at the usual prices. */
export function loadWorth(p: Party): number {
  let worth = p.gems ?? 0;
  for (const load of [p.cargo, p.got]) if (load) GOODS.forEach((g, k) => { worth += (load[k] ?? 0) * ECON.base[g]; });
  return worth;
}
const wagonsOf = (p: Party): number => 1 + ROAD.wagons.filter((x) => loadWorth(p) > x).length;
/** Does a party still carry anything that could be taken? */
export const loaded = (p: Party | undefined): boolean => !!p && ((p.gems ?? 0) > 0 || [p.cargo, p.got].some((l) => !!l && l.some((n) => n >= 1)));

/** The end of a road whose ground the meeting is fought on: the wild one, or of two alike the first. */
const groundOf = (o: Overworld, loc: RoadLoc): number => (!settlementAt(o, loc.to) && settlementAt(o, loc.from) ? loc.to : !settlementAt(o, loc.from) ? loc.from : loc.to);

/** The floor definition of a meeting on a road. Written from the world's state each time. */
export function roadDef(o: Overworld, loc: RoadLoc): FloorDef {
  return {
    kind: 'place', theme: 'overworld', tileset: groundSet(o, groundOf(o, loc)), walls: 0,
    title: `The road to ${placeTitle(o, loc.to)}`,
    objective: 'On the road. A gate at each end: on, or back the way you came',
    width: ROAD.size[0], height: ROAD.size[1],
  };
}

/** Build the map of a meeting on the road `loc`. `rng`: the road's own dice, for its trees. */
export function buildRoad(o: Overworld, loc: RoadLoc, rng: Rng, ids: { next: () => number }): Floor {
  const def = roadDef(o, loc);
  const { w, h, set, get, addProp, addStall, floor } = floorKit(def, ids);
  const cy = Math.floor(h / 2), mid = Math.floor(w / 2);
  for (let x = 1; x < w - 1; x++) { set(x, cy - 1, T_PATH); set(x, cy, T_PATH); }
  const round1 = (d: number) => Math.round(d * 10) / 10;
  const back = addProp('roadGate', 0, cy, false), on = addProp('roadGate', w - 1, cy, false);
  back.to = loc.from; back.days = round1(loc.back);
  on.to = loc.to; on.days = round1(loc.left);
  floor.spawn = { x: center(ROAD.spawn), y: center(cy) }; // (a little way in: whoever was met is on the screen as you arrive)
  // the wagons of whoever was met, on the road's north side, in its middle; the south side stays a way through
  const p = (o.parties ?? []).find((x) => x.id === loc.party), kind = p ? kindOf(p) : undefined;
  if (p && kind?.wagon) {
    const n = wagonsOf(p);
    for (let i = 0; i < n; i++) {
      const q = addStall('wagon', Math.round(mid - 1 + (i - (n - 1) / 2) * 7), cy - 2); // (drawn up on the verge: the road stays a way through)
      q.look = kind.wagon;
      q.open = !loaded(p);
    }
  }
  // the carriage you hired, drawn up behind you: to look at
  if (loc.by === 'carriage') { const q = addStall('wagon', 1, cy - 2); q.look = 'coach'; q.open = true; q.name = 'yours'; }
  // trees, well back from the road: the middle of the map is where people stand
  for (let i = 0; i < 44; i++) {
    const tx = rng.int(2, w - 3), ty = rng.int(2, h - 3);
    if (Math.abs(ty - cy + 0.5) < 4.5) continue;
    let clear = true;
    for (let y = ty - 1; y <= ty + 1 && clear; y++) for (let x = tx - 1; x <= tx + 1; x++) if (get(x, y) !== T_FLOOR) { clear = false; break; }
    if (clear) addProp('decor', tx, ty);
  }
  return floor;
}

/**
 * The people of the party met, on the road's map: beside its wagons, or (bandits) across the road itself. They stand
 * in truce until steel is drawn. Each is numbered (`slot`), and the meeting remembers how many stood.
 */
export function populateRoad(w: World): void {
  const f = w.floor, loc = w.loc, o = w.overworld;
  if (loc.kind !== 'road') return;
  const p = metParty(w), def = p ? kindOf(p) : undefined, who = p ? fightersOf(o, p) : null, row = def?.fighters;
  f.truce = true;
  f.meet = { party: p ? p.id : -1, stood: 0, each: 1, took: 0 };
  if (!p || !def || !who || !row) return;
  const cy = Math.floor(f.h / 2), mid = Math.floor(f.w / 2), level = p.level ?? roadLevel(o, loc.from, loc.to); // (a party with a level of its own stands at it)
  const open = (tx: number, ty: number) => tx > ROAD.clear && tx < f.w - 3 && ty > 1 && ty < f.h - 2 && (f.tiles[tx + ty * f.w] === T_FLOOR || f.tiles[tx + ty * f.w] === T_PATH);
  const rows = def.stops ? [0, -1, 1, -2, 2, -3] : [-1, 0, 1, 2, -3]; // (bandits bar the road itself; guards stand on it, before their wagons)
  const taken = new Set<number>();
  let stood = 0;
  for (let i = 0; i < who.n; i++) {
    const want = mid - 6 + Math.round(((i + 0.5) * 14) / who.n), ty = cy + rows[i % rows.length];
    let at = -1;
    for (let k = 0; k < 12 && at < 0; k++) { const tx = want + (k % 2 ? -1 : 1) * Math.ceil(k / 2); if (open(tx, ty) && !taken.has(tx + ty * f.w)) at = tx; }
    if (at < 0) continue;
    taken.add(at + ty * f.w);
    const lead = who.lead && i === 0, type = lead ? row.lead! : i % 3 === 2 ? row.archer : row.blade;
    if (!ENEMIES[type]) continue;
    const e = spawnEnemy(w, type, center(at), center(ty), level + (lead ? ROAD.level.lead : 0));
    if (lead) makeChampion(e);
    e.slot = stood++;
    e.facing = -1;
  }
  f.meet.stood = stood;
  f.meet.each = stood ? p.guards / stood : 1;
}

/** How many of the party met still stand on the map and fight (one who runs guards nothing). */
export const standing = (w: World): number => w.enemies.filter((e) => !e.dead && e.slot !== undefined && !e.runs).length;
/** How many of them can still tell of it: those who stand, one who runs, and one who got away. */
export const witnesses = (w: World): number => w.enemies.filter((e) => !e.dead && e.slot !== undefined).length + (w.floor.meet?.fled ?? 0);
/**
 * THE LAST OF A CART'S PEOPLE RUNS (the end-of-phase audit of Phase 3: the plan's price is owed "only if one of its
 * people got away", and nobody could). Once steel is drawn on a caravan or a carriage and one of several is left
 * standing, he leaves the cart and makes for the road's gate away from you. He guards nothing while he runs: the cart
 * can be emptied. Cut him down and nobody tells; at the gate he is gone from the map, and tells. One step of it.
 */
export function stepRoadFight(w: World): void {
  const f = w.floor, m = f?.meet;
  if (!m || w.loc.kind !== 'road' || f.truce) return;
  const up = w.enemies.filter((e) => !e.dead && e.slot !== undefined), r = up.find((e) => e.runs);
  if (r) {
    if (dist(r.x, r.y, r.homeX, r.homeY) > TILE * 1.5) return;
    w.enemies = w.enemies.filter((e) => e !== r);
    m.fled = (m.fled ?? 0) + 1;
    w.events.push({ type: 'notice', text: 'He is away down the road. He will tell of it.', color: 0xff6a5a });
    return;
  }
  if (m.ran || m.stood < ROAD.runs.least || up.length !== 1) return;
  const p = metParty(w), t = nearestPlayer(w, up[0].x, up[0].y);
  if (!p || !kindOf(p)?.wagon || !t) return;
  const e = up[0];
  m.ran = true;
  e.runs = ROAD.runs.pace;
  e.homeX = center(t.x > e.x ? 1 : f.w - 2); e.homeY = center(Math.floor(f.h / 2));
  w.events.push({ type: 'notice', text: 'The last of them runs for the gate. Cut him down, or he tells of it.', color: 0xffb070 });
}
/** Does somebody bar the way on? Whoever asked something of you that you have not paid, while any of them stands. */
export const barred = (w: World): boolean => !!w.floor.meet?.ask && !w.floor.meet.paid && standing(w) > 0;

/** Steel is drawn: the truce is over, and the meeting remembers that it came to blows. */
export function drawSteel(w: World, why?: string): void {
  const f = w.floor;
  if (!f.truce) return;
  f.truce = false;
  if (f.meet) f.meet.fought = true;
  for (const q of w.players) if (q.menu?.kind === 'meet') q.menu = null;
  if (why && standing(w) > 0) w.events.push({ type: 'notice', text: why, color: 0xff6a5a });
}

// ------------------------------------------------------------------ what is asked of you
/** The toll bandits ask of one of you: a share of the gems you carry, so many at the least, or all you have if that is less. */
export const tollOf = (p: Player): number => Math.max(0, Math.min(p.gems, Math.max(ROAD.toll.least, Math.ceil(p.gems * ROAD.toll.share))));
/** What is asked of the party of players on this road, in gems, by whoever stopped it: a toll from each, or the price on its head. 0: nothing. */
export function askedOf(w: World): number {
  const m = w.floor.meet, p = metParty(w), o = w.overworld;
  if (!m?.ask || m.paid || !p) return 0;
  if (m.ask === 'toll') return w.players.reduce((n, q) => n + tollOf(q), 0);
  const owner = ownerOf(o, p);
  return owner ? priceBy(o, lawOf(o, owner)) : 0;
}
/**
 * Pay what is asked. A toll: each of you pays theirs, and the gems go into the camp's chest (whoever breaks the camp
 * finds them there). A price on your head: `payer` pays it whole, and that law has no more quarrel with you. They
 * stand aside. False if it cannot be paid.
 */
export function payAsked(w: World, payer: Player): boolean {
  const m = w.floor.meet, p = metParty(w), o = w.overworld;
  if (!m?.ask || m.paid || !p || !w.floor.truce) return false;
  if (m.ask === 'toll') {
    let sum = 0;
    for (const q of w.players) { const n = tollOf(q); q.gems -= n; sum += n; }
    const camp = o.nodes[p.from]?.camp;
    if (camp && sum > 0) { const chest = (camp.chest ??= [0, 0, 0, 0, 0]); chest[4] = (chest[4] ?? 0) + sum; }
    m.paid = true;
    w.events.push({ type: 'notice', text: sum > 0 ? `You pay the toll: ${num(sum)} gems. They stand aside.` : 'You have nothing. They laugh, and stand aside.', color: 0xffd23e });
    return true;
  }
  const owner = ownerOf(o, p), price = owner ? priceBy(o, lawOf(o, owner)) : 0;
  if (!owner || payer.gems < price) return false;
  payer.gems -= price;
  clearPrice(o, lawOf(o, owner));
  m.paid = true;
  w.events.push({ type: 'notice', text: `You pay the price on your head: ${num(price)} gems. ${capital(lawName(o, lawOf(o, owner)))} has no more quarrel with you.`, color: 0x8affc8 });
  return true;
}

// ------------------------------------------------------------------ robbing
/** What E does at a wagon, in words for the prompt (none: nothing to do there). */
export function wagonLabel(w: World, q: Prop): string | undefined {
  const p = metParty(w);
  if (q.kind !== 'wagon' || q.open || q.name === 'yours' || !loaded(p)) return undefined;
  if (standing(w) > 0) return w.floor.truce ? `ROB the ${q.look === 'coach' ? 'carriage' : 'cart'}: its guards will fight` : undefined;
  return `TAKE what the ${q.look === 'coach' ? 'carriage' : 'cart'} carries`;
}
/**
 * E at a wagon. While its guards stand: steel is drawn. Once nobody guards it: what it carries goes into `p`'s pack
 * as far as there is room (a strongbox's gems whole), out of the party's load at once, and into its town's books as
 * lost. What is taken never reaches its buyer.
 */
export function robWagon(w: World, p: Player, q: Prop): void {
  const o = w.overworld, party = metParty(w), m = w.floor.meet;
  if (q.kind !== 'wagon' || q.open || q.name === 'yours' || !party || !m || !loaded(party)) return;
  if (standing(w) > 0) { if (w.floor.truce) { drawSteel(w, 'Its guards draw steel.'); w.events.push({ type: 'sound', name: 'deny' }); } return; }
  m.fought = true;
  const owner = ownerOf(o, party), got: string[] = [], left: string[] = [], took = [0, 0, 0, 0, 0];
  let worth = 0;
  GOODS.forEach((g, k) => {
    let n = 0;
    for (const load of [party.cargo, party.got]) {
      if (!load) continue;
      const take = Math.min(Math.floor(load[k] ?? 0), packRoom(p, g));
      if (take <= 0) continue;
      load[k] -= take; n += take;
      addToPack(p, GOOD_THING[g], take);
    }
    if (n > 0) { got.push(`${num(n)} ${GOOD_NAMES[g].toLowerCase()}`); worth += n * ECON.base[g]; took[k] = n; if (owner) dealt(owner, k, 2, n); }
    const still = Math.floor(party.cargo?.[k] ?? 0) + Math.floor(party.got?.[k] ?? 0);
    if (still > 0) left.push(`${num(still)} ${GOOD_NAMES[g].toLowerCase()}`);
  });
  if (party.gems) { p.gems += party.gems; worth += party.gems; took[4] = party.gems; got.push(`its strongbox of ${num(party.gems)} gems`); party.gems = 0; }
  m.took += worth;
  if (worth > 0) {
    party.hit = -1; // (stopped on its road, and not by a camp)
    // (told with the roads' other robberies: `by` -1 is the party of players)
    const notes = (o.roadNotes ??= []);
    notes.push({ day: Math.floor(o.day), by: -1, k: party.kind, of: party.of, to: party.to, took });
    if (notes.length > PARTIES.notesKept) notes.splice(0, notes.length - PARTIES.notesKept);
    w.events.push({ type: 'sound', name: 'buy' });
  }
  const said = got.length ? `Taken: ${got.join(', ')}.` : 'Your pack has no room for any of it.';
  w.events.push({ type: 'notice', text: left.length ? `${said} Your pack has no room for the rest (${left.join(', ')}).` : said, color: got.length ? 0xffd23e : 0xff9a7a });
  if (!loaded(party)) for (const x of w.floor.props) if (x.kind === 'wagon' && x.name !== 'yours') x.open = true;
}

// ------------------------------------------------------------------ leaving
/**
 * THE MAP OF A ROAD IS LEFT (by either gate, or by a death): what happened is written back to the party met, and to
 * the law. Once: the meeting is over.
 */
export function noteRoad(w: World): void {
  const f = w.floor, o = w.overworld;
  if (!f || w.loc.kind !== 'road' || !f.meet) return;
  const m = f.meet, p = metParty(w), def = p ? kindOf(p) : undefined, alive = witnesses(w); // (counted while the meeting is still known: one who got away is the meeting's to remember)
  f.meet = undefined;
  if (!p || !def) return;
  const fell = Math.max(0, m.stood - alive);
  if (fell > 0) {
    const lost = fell * m.each;
    p.guards = alive > 0 ? Math.max(1, Math.round(p.guards - lost)) : 0;
    // (a band's dead are its camp's dead)
    const camp = def.stops ? o.nodes[p.from]?.camp : undefined;
    if (camp) camp.size = Math.max(1, camp.size - lost);
  }
  if (!def.wagon && m.stood > 0 && alive === 0) {
    // nobody of it is left, and it had nothing but its people: it is off the roads. A band is broken for what is left
    // of the season (its camp stands, the weaker for it); a patrol walks no more, and nobody lived to tell
    o.parties = (o.parties ?? []).filter((x) => x !== p);
    const camp = def.stops ? o.nodes[p.from]?.camp : undefined;
    if (camp) delete camp.watch;
    if (def.stops) w.events.push({ type: 'notice', text: 'The band is broken. This road is open for the rest of the season.', color: 0x8affc8 });
    return;
  }
  // THE LAW: a price on your head with whoever's party it was, if you robbed it or drew steel on it AND ONE OF ITS
  // PEOPLE LIVED TO TELL. Bandits have no law.
  const owner = ownerOf(o, p);
  // (nor has a settlement of your own a price for its steward)
  if (owner && !owner.steward && !def.stops && (m.fought || m.took > 0) && alive > 0 && !w.test) {
    const by = lawOf(o, owner), total = setPrice(o, by, Math.max(WANTED.least, Math.round(WANTED.times * m.took)));
    wikiLife(w, 'wanted');
    if (total > 0) w.events.push({ type: 'notice', text: `${alive === 1 ? 'One of them' : `${alive} of them`} lived to tell: ${lawName(o, by)} has a price of ${num(total)} gems on your head.`, color: 0xff6a5a });
  }
}
