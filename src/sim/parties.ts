// PARTIES ON THE ROADS (Phase 3 of the overworld, piece 1; the plan is docs/OVERWORLD_PHASE3.md, the owner's go is
// archive N142). Until Phase 3 nothing moved in the world but the player: trade was numbers that changed at both ends
// of a road when a season turned. Now the goods a season trades ride in caravans that take the road's days, carriages
// run between the posts, patrols walk the roads of places with a barracks, and a camp's band lies in wait on one road.
//
// THE LAYER (the owner's standing rule A5): events and traces. This file reads the graph, the clock, the settlements
// and the economy below it, and nothing below reads it: whoever conducts a season hands the settlements' rules these
// steps (`ROADS`, handed over by src/sim/seasons.ts).
//
// ONE SHAPE FOR EVERYTHING THAT MOVES: a `Party` (src/sim/overworld.ts), kept with the world (`Overworld.parties`),
// plain JSON. Its kind is a row of PARTY_KINDS (src/data/parties.ts): the row says how it travels, what it does at
// its stops (a key of `DOES`, below), whom bandits stop and who stops them. THE RULES NEVER ASK A PARTY FOR ITS
// KIND'S NAME, so a new kind is a new row (the owner's check, archive N141: enforcers, thugs and couriers later).
//
// WHERE A PARTY IS ON A GIVEN DAY IS WORKED OUT from the day it left and its road (`whereIs`): never stored. What is
// stored is how many of its stops are behind it. A STOP is a place on its way; what a party does, it does at a stop:
//   a caravan   is loaded as it leaves (by what its town has heard of the other end), trades at the far end (by the
//               true prices of that day), and unloads at home. THE GOODS LEAVE THE SELLER'S STORES WHEN IT LEAVES AND
//               REACH THE BUYER WHEN IT ARRIVES: nothing is made and nothing vanishes
//   a band      lies in wait on one road beside its camp. Whatever prey sets out along that road may be stopped, by
//               the band's strength against its guards', and never on a day a patrol walks that road. Half of a
//               stopped load goes into the camp's chest (it took the place of "a camp halves the trade")
//   a patrol    walks its place's road and back, all season
//   a carriage  runs from a post to the nearest post, with a strongbox
//
// THE SAME RULES WHEN NOBODY IS THERE: `stepRoads(o, day)` is the only thing that moves the roads, whether the days
// are lived one frame at a time or a thousand years are stepped at once. A season's parties are launched as the
// season's own rules end (`launch`), and every one of them is home before the next season turns.
//
// WORD THAT TRAVELS (the owner, archive N139: traders "act on delayed intel they actually gathered"): a place knows
// of another only what a party brought from there (`Settlement.heard`, `carryWord`). Phase 3 has one kind of word,
// the prices of a place; a rumour of the player is another row of WORDS, carried by the same function.

import { ECON } from '../data/economy';
import { CLOCK, GOODS, YEAR_DAYS, type Good } from '../data/overworld';
import { OUTLAW } from '../data/outlaw';
import { PARTIES, PARTY_KINDS, WORDS, type PartyKindDef } from '../data/parties';
import { desksOf, dealt, loadCart, multOf, roomOf, routesOf, scarceAt, swapCart, type Desks } from './economy';
import { daysTable, enemies, roadsOf, settlementAt, wayBetween, type Overworld, type Party, type Ref, type RoadNote, type Settlement, type Word } from './overworld';
import { nextSeason } from './clock';
import { Rng } from './rng';

const count = (s: Settlement, b: string): number => s.buildings.reduce((n, x) => n + (x === b ? 1 : 0), 0);
const S = (s: Settlement): Ref => ({ kind: 'settlement', id: s.id });
const P = (node: number): Ref => ({ kind: 'place', id: node });
const sameRef = (a: Ref, b: Ref): boolean => a.kind === b.kind && a.id === b.id;
/** The row of a party's kind (none: a party of a kind this game no longer has, which is dropped). */
export const kindOf = (p: Party): PartyKindDef | undefined => PARTY_KINDS[p.kind];
/** The dice of one party at one of its stops: the same whenever, and however often, they are asked for. */
const diceOf = (o: Overworld, p: Party, i: number): Rng => new Rng(((Math.imul(o.seed ^ 0x51ed27, 0x9e3779b1) + Math.imul(p.id, 0x85ebca6b) + Math.imul(i + 1, 0x27d4eb2f)) >>> 0) || 1);
/** A number from 0 to 1 that belongs to a few whole numbers of a world (when a caravan leaves, what a strongbox holds). */
const share = (o: Overworld, a: number, b: number, c: number): number => new Rng(((Math.imul(o.seed ^ 0x7a3d, 0x9e3779b1) + Math.imul(a, 0x85ebca6b) + Math.imul(b, 0xc2b2ae35) + Math.imul(c, 0x27d4eb2f)) >>> 0) || 1).next();

// ------------------------------------------------------------------ a party's road
/** How many days the road between two neighbouring places is (1 where there is none: a road a sound world always has). */
const roadDays = (o: Overworld, a: number, b: number): number => roadsOf(o, a).find((r) => r.to === b)?.days ?? 1;
/** The places a party passes, from the first to the last, one way. */
export const wayOf = (p: Party): number[] => [p.from, ...p.via, p.to];
/** A party's stops: the place of each and its day. (Worked out from its road; remembered on the party itself while the game runs, where no save and no comparison sees it.) */
export interface Stops { nodes: number[]; days: number[] }
const STOPS = Symbol('stops');
interface Stopped { [STOPS]?: Stops }
export function stopsOf(o: Overworld, p: Party): Stops {
  const known = (p as Stopped)[STOPS];
  if (known) return known;
  const def = kindOf(p), nodes: number[] = [], days: number[] = [];
  if (!def || def.travel === 'watch') { nodes.push(p.from, p.from); days.push(p.left, p.left + p.days); }
  else {
    const way = wayOf(p), L = way.length - 1, turns = def.travel === 'round' ? 2 * Math.max(1, p.n ?? 1) : 1;
    const legs: number[] = [];
    for (let j = 0; j < L; j++) legs.push(roadDays(o, way[j], way[j + 1]) * def.pace);
    let t = p.left;
    nodes.push(way[0]); days.push(t);
    for (let turn = 0; turn < turns; turn++) {
      const back = turn % 2 === 1;
      for (let j = 0; j < L; j++) { t += back ? legs[L - 1 - j] : legs[j]; nodes.push(back ? way[L - 1 - j] : way[j + 1]); days.push(t); }
    }
  }
  const s = { nodes, days };
  Object.defineProperty(p, STOPS, { value: s, enumerable: false, configurable: true, writable: true });
  return s;
}
/** The day of a party's next stop. */
export const nextOf = (o: Overworld, p: Party): number => { const s = stopsOf(o, p); return s.days[Math.min(p.at, s.days.length - 1)]; };
/** The day a party's road ends. */
export const endOf = (o: Overworld, p: Party): number => { const s = stopsOf(o, p); return s.days[s.days.length - 1]; };
/**
 * WHERE A PARTY IS on a day: on the road between two places (`a` behind it, `b` ahead, `f` how far along, 0 to 1), or
 * null before it has set out and after its road has ended. A band lies in wait on its road, half way.
 */
export function whereIs(o: Overworld, p: Party, day: number): { a: number; b: number; f: number } | null {
  const def = kindOf(p), s = stopsOf(o, p), last = s.days.length - 1;
  if (!def || day < s.days[0] || day > s.days[last]) return null;
  if (def.travel === 'watch') return { a: p.from, b: p.to, f: 0.5 };
  for (let i = 1; i <= last; i++) if (day <= s.days[i]) { const span = s.days[i] - s.days[i - 1]; return { a: s.nodes[i - 1], b: s.nodes[i], f: span > 0 ? (day - s.days[i - 1]) / span : 1 }; }
  return null;
}
/** Is this party on the road between these two places on that day (either way)? */
const onRoad = (o: Overworld, p: Party, a: number, b: number, day: number): boolean => { const at = whereIs(o, p, day); return !!at && ((at.a === a && at.b === b) || (at.a === b && at.b === a)); };

// ------------------------------------------------------------------ word that travels
/** What a place has heard of a kind about a subject, if anything. */
export const heardOf = (s: Settlement, k: string, of: Ref): Word | undefined => s.heard?.find((w) => w.k === k && sameRef(w.of, of));
/** A place hears a word: it keeps the newest of each kind about each subject, and never word about itself. */
export function hear(s: Settlement, w: Word, again = false): void {
  if (!WORDS[w.k] || (w.of.kind === 'settlement' && w.of.id === s.id)) return;
  const list = (s.heard ??= []), i = list.findIndex((x) => x.k === w.k && sameRef(x.of, w.of));
  // (`again`: a second thing done on the same day is news too; a word that only travelled is not)
  if (i >= 0) { if (list[i].day < w.day || (again && list[i].day === w.day)) list[i] = w; return; }
  list.push(w);
  if (list.length > PARTIES.heardMost) { list.sort((x, y) => y.day - x.day); list.length = PARTIES.heardMost; }
}
/** The makers of a place's own word, by kind: what is true of it on a day (the prices of its four goods, in hundredths of the usual price). */
const OWN_WORD: Record<string, (o: Overworld, s: Settlement, day: number, desks: Desks) => Word | null> = {
  prices: (_o, s, day, desks) => { const d = desks.get(s.id); return d ? { k: 'prices', of: S(s), v: GOODS.map((g) => Math.round(multOf(s.stores[g], d.want[g]) * 100)), day: Math.floor(day) } : null; },
};
/**
 * THE ONE FUNCTION BY WHICH WORD TRAVELS. A party stops at a place: the place hears every word the party carries,
 * and the party takes on the place's own word of each kind its row carries, and (for a kind that is passed on from
 * place to place: WORDS) whatever the place has heard of that kind.
 */
export function carryWord(o: Overworld, p: Party, s: Settlement, day: number, desks: () => Desks, last = false): void {
  const def = kindOf(p);
  if (!def) return;
  for (const w of p.word ?? []) hear(s, w);
  if (!def.word.length || last) return; // (at its road's end it has nobody left to tell)
  const take = (w: Word): void => {
    const list = (p.word ??= []), i = list.findIndex((x) => x.k === w.k && sameRef(x.of, w.of));
    if (i < 0) list.push(w); else if (list[i].day < w.day) list[i] = w;
  };
  for (const k of def.word) {
    const row = WORDS[k];
    if (!row) continue;
    const own = OWN_WORD[k]?.(o, s, day, desks());
    if (own) take(own);
    if (row.passes) for (const w of s.heard ?? []) if (w.k === k) take(w);
  }
}
/** How scarce a trader of one place believes each good to be in another: by the prices his town has heard, trusted less the older the word, and the usual prices where it has heard nothing. */
export function believed(a: Settlement, b: Settlement, day: number): number[] {
  const w = heardOf(a, 'prices', S(b)), C = PARTIES.caravan, keep = WORDS.prices.keep;
  if (!w || w.v.length !== GOODS.length) return GOODS.map(() => 1);
  const age = day - w.day, trust = age <= C.fresh ? 1 : Math.max(0, 1 - (age - C.fresh) / Math.max(1, keep - C.fresh));
  return w.v.map((v) => scarceAt(1 + (v / 100 - 1) * trust));
}

// ------------------------------------------------------------------ what a party does at its stops
interface Ctx { desks: () => Desks; quiet: boolean; now: number; bands: Party[]; wards: Party[]; byId: (id: number) => Settlement | undefined }
/** What a kind of party does at a stop (the row's `does`): `i` is the stop, `last` whether it is its road's end. Answering false ends the party here. */
type Does = (o: Overworld, p: Party, i: number, node: number, day: number, last: boolean, ctx: Ctx) => boolean | void;
export const DOES: Record<string, Does> = {
  none: () => undefined,
  ride: () => undefined, // (a carriage's strongbox reaches its post: gems that came from nowhere go nowhere)
  assault: () => undefined, // (a host: src/sim/battle.ts puts its own function here, `reachGate`)
  /** A caravan: loaded as it leaves, trading at the far end, unloaded at home. */
  trade: (o, p, i, node, day, last, ctx) => {
    const a = p.of.kind === 'settlement' ? ctx.byId(p.of.id) : undefined, b = settlementAt(o, p.to);
    if (!a) return false; // (its town is no more: the cart is lost with it)
    const desks = ctx.desks(), dA = desks.get(a.id);
    if (!dA) return false;
    if (i === 0) {
      if (!b || enemies(o, a.faction, b.faction)) return false;
      const cart = loadCart(a, dA, believed(a, b, day), roomOf(a, b));
      let worth = 0;
      for (let k = 0; k < GOODS.length; k++) worth += cart[k] * ECON.base[GOODS[k]];
      if (!(worth > 0)) return false; // (nothing looked worth the road: it stays at home)
      const C = PARTIES.caravan;
      p.cargo = cart; p.got = [0, 0, 0, 0];
      p.guards = Math.min(C.most, C.guards + Math.floor(worth / C.perWorth) + (a.buildings.includes('barracks') ? C.barracks : 0));
      return;
    }
    const cart = (p.cargo ??= [0, 0, 0, 0]), got = (p.got ??= [0, 0, 0, 0]);
    if (last) {
      // home: what it bought, and what it could not sell, goes into the stores
      for (let k = 0; k < GOODS.length; k++) { a.stores[GOODS[k]] += cart[k] + got[k]; if (got[k] > 0) dealt(a, k, 0, got[k]); cart[k] = 0; got[k] = 0; }
      return;
    }
    if (node === p.to && b && !enemies(o, a.faction, b.faction)) { const dB = desks.get(b.id); if (dB) swapCart(o, a, dA, b, dB, cart, got, roomOf(a, b), p.via.length === 1 ? p.via[0] : null); }
  },
};

/**
 * WHAT THE BAND OF THE PARTY'S OWN CAMP TOOK is told to the layer above (a price on the chief's head: src/sim/outlaw.ts
 * puts its function here, as src/sim/battle.ts puts a host's into `DOES`). `worth`: at the usual prices.
 */
export const BAND_TOOK: { told?: (o: Overworld, camp: number, owner: Settlement, worth: number) => void } = {};

/**
 * A party sets out along a road on a day: is it stopped? Only prey is, only by a band that lies in wait on that
 * very road on that day, and never on a day a patrol walks it. The band's strength against its guards' decides, by
 * the party's own dice. What the band takes goes into its camp's chest: real goods, which their buyer now never gets.
 */
/** The last time a band stopped a party: on which stretch of its road (the stops behind it then), and whose band. Kept while the game runs, never saved: for showing it on the land (src/sim/roads.ts). */
const WAYLAID = new WeakMap<Party, { a: number; b: number; at: number; band: number }>();
export const waylaidOn = (p: Party): { a: number; b: number; at: number; band: number } | undefined => WAYLAID.get(p);
function waylay(o: Overworld, p: Party, i: number, a: number, b: number, day: number, ctx: Ctx): void {
  const B = PARTIES.band;
  for (const q of ctx.bands) {
    if (q === p || !((q.from === a && q.to === b) || (q.from === b && q.to === a)) || day < q.left || day >= q.left + q.days) continue;
    const camp = o.nodes[q.from]?.camp;
    if (!camp) continue;
    // (the band of THE PARTY'S OWN CAMP lets the carts of the party's home, and of a settlement it founded, go by)
    if (camp.own) { const whose = p.of.kind === 'settlement' ? ctx.byId(p.of.id) : undefined; if (whose && (whose.home || whose.steward)) continue; }
    if (ctx.wards.some((w) => onRoad(o, w, a, b, day))) return; // (a patrol is on this road today)
    if (!diceOf(o, p, i).chance(q.guards / (q.guards + Math.max(0, p.guards) * B.guard))) return;
    const took = [0, 0, 0, 0, 0], owner = p.of.kind === 'settlement' ? ctx.byId(p.of.id) : undefined;
    for (const load of [p.cargo, p.got]) if (load) for (let k = 0; k < GOODS.length; k++) { const n = Math.floor((load[k] ?? 0) * B.take); if (n > 0) { load[k] -= n; took[k] += n; } }
    if (p.gems) { took[4] = p.gems; p.gems = 0; }
    if (!took.some((n) => n > 0)) return;
    const chest = (camp.chest ??= [0, 0, 0, 0, 0]);
    // (THE CHIEF'S SHARE: of what the band of the party's own camp takes, a share is put by for its chief: src/sim/outlaw.ts)
    const mine = camp.own ? (camp.mine ??= [0, 0, 0, 0, 0]) : null;
    for (let k = 0; k < 5; k++) { const m = mine ? Math.floor(took[k] * OUTLAW.share) : 0; if (mine) mine[k] = (mine[k] ?? 0) + m; chest[k] = (chest[k] ?? 0) + took[k] - m; }
    if (camp.own && owner) BAND_TOOK.told?.(o, q.from, owner, GOODS.reduce((sum, g, k) => sum + took[k] * ECON.base[g], 0) + took[4]);
    if (owner) for (let k = 0; k < GOODS.length; k++) if (took[k] > 0) dealt(owner, k, 2, took[k]);
    p.hit = q.from;
    WAYLAID.set(p, { a, b, at: i + 1, band: q.id });
    if (!ctx.quiet || day >= ctx.now - CLOCK.seasonDays) roadNote(o, { day: Math.floor(day), by: q.from, k: p.kind, of: p.of, to: p.to, took });
    return;
  }
}
function roadNote(o: Overworld, n: RoadNote): void {
  const list = (o.roadNotes ??= []);
  list.push(n);
  if (list.length > PARTIES.notesKept) list.splice(0, list.length - PARTIES.notesKept);
}

/** What a kind does at its stops that leaves nothing behind (the keys of `DOES` that do nothing). */
const IDLE = new Set(['none', 'ride']);
/** Does a party's way lie along a road some band watches? */
function preyOn(p: Party, watched: Set<number>): boolean {
  if (!watched.size) return false;
  let at = p.from;
  for (const v of p.via) { if (watched.has(roadKey(at, v))) return true; at = v; }
  return watched.has(roadKey(at, p.to));
}
/** One stop of one party. Answers whether its road goes on. */
function stopAt(o: Overworld, p: Party, i: number, ctx: Ctx): boolean {
  const def = kindOf(p);
  if (!def) return false;
  const s = stopsOf(o, p), node = s.nodes[i], day = s.days[i], last = i >= s.days.length - 1;
  if ((DOES[def.does] ?? DOES.none)(o, p, i, node, day, last, ctx) === false) return false;
  const here = settlementAt(o, node);
  if (here && (def.word.length || p.word?.length)) carryWord(o, p, here, day, ctx.desks, last);
  if (last) return false;
  if (def.travel !== 'watch') {
    const next = s.nodes[i + 1];
    if (day >= Math.floor(ctx.now) - PARTIES.passedDays) (o.passed ??= []).push({ a: Math.min(node, next), b: Math.max(node, next), k: p.kind, of: p.of, day: Math.round(day * 100) / 100 });
    if (def.prey) waylay(o, p, i, node, next, day, ctx);
  }
  return true;
}

/**
 * What each place wants, holds back and keeps, for the roads' dealings of a season: the desks the season's own
 * rules worked out, handed over when its parties are launched, and the same for every cart until the next are (so a
 * season comes out the same whether its days are lived or stepped). In a world just loaded they are worked out anew
 * when the first cart needs them. What a place holds back when it is starving is asked on the day (`holdNow`).
 */
const desked = new WeakMap<Overworld, { n: number; desks: Desks }>();
function seasonDesks(o: Overworld): Desks {
  const known = desked.get(o);
  if (known && known.n === o.settlements.length) return known.desks;
  const desks = desksOf(o);
  desked.set(o, { n: o.settlements.length, desks });
  return desks;
}
/**
 * MOVE THE ROADS ON to a day: every stop that falls due is made, in the order of its day (and, on the same day, of
 * its party's id), and a party whose road has ended is gone. This is the only thing that moves a party, whether the
 * days are lived or stepped (`quiet`: a long step, whose passings nobody could have seen).
 */
export function stepRoads(o: Overworld, day: number, quiet = false): void {
  // (a trace of who passed is kept for so many whole days, whatever else is due: the same whether the days are lived or stepped)
  const since = Math.floor(day) - PARTIES.passedDays;
  if (o.passed && o.passed.length && o.passed[0].day < since) { o.passed = o.passed.filter((x) => x.day >= since); if (!o.passed.length) delete o.passed; }
  const all = o.parties;
  if (!all || !all.length) return;
  // (nothing is due before the earliest day anything left or stops: asked every frame while the days are lived)
  let due = false;
  for (const p of all) if (p.left <= day && (p.at === 0 || nextOf(o, p) <= day)) { due = true; break; }
  if (!due) return;
  const todo: { p: Party; i: number; day: number }[] = [], seen = since, done = new Set<Party>();
  const bands = all.filter((p) => kindOf(p)?.stops), wards = all.filter((p) => kindOf(p)?.wards);
  const watched = new Set<number>();
  for (const q of bands) watched.add(roadKey(q.from, q.to));
  for (const p of all) {
    const def = kindOf(p);
    if (!def || (def.stops && !o.nodes[p.from]?.camp)) { done.add(p); continue; } // (a kind this game no longer has; a band whose camp is no more)
    // (A PARTY WITH NOTHING TO DO AT ITS STOPS, a patrol on its rounds, a carriage on a road no band watches, only
    // leaves a trace of its passing. Once its whole road lies more than a few days back, it is simply gone: nothing
    // is worked out for it. So a thousand stepped years cost little for what nobody could have seen)
    if (IDLE.has(def.does) && !def.word.length && !p.word?.length) {
      const span = def.travel === 'round' ? 2 * Math.max(1, p.n ?? 1) * p.days : p.days;
      if (p.left + span <= Math.min(seen, day) && !(def.prey && preyOn(p, watched))) { done.add(p); continue; }
      if (!def.prey) { const s = stopsOf(o, p); while (p.at < s.days.length - 1 && s.days[p.at] < seen && s.days[p.at] <= day) p.at++; }
    }
    if (p.left > day) continue;
    const s = stopsOf(o, p);
    for (let i = p.at; i < s.days.length && s.days[i] <= day; i++) todo.push({ p, i, day: s.days[i] });
  }
  todo.sort((x, y) => x.day - y.day || x.p.id - y.p.id || x.i - y.i);
  if (!todo.length && !done.size) return;
  let ids: Map<number, Settlement> | null = null;
  const byId = (id: number): Settlement | undefined => { if (!ids) { ids = new Map(); for (const s of o.settlements) ids.set(s.id, s); } return ids.get(id); };
  const ctx: Ctx = { desks: () => seasonDesks(o), quiet, now: day, bands, wards, byId };
  for (const e of todo) {
    if (done.has(e.p)) continue;
    const on = stopAt(o, e.p, e.i, ctx), s = stopsOf(o, e.p);
    e.p.at = e.i + 1;
    if (!on || e.p.at >= s.days.length) done.add(e.p);
  }
  if (done.size) o.parties = all.filter((p) => !done.has(p));
  if (o.passed && o.passed.length > PARTIES.passedMost) o.passed = o.passed.slice(-PARTIES.passedMost);
}

// ------------------------------------------------------------------ a season's parties
/**
 * A PARTY IS PUT ON THE ROAD: of this kind (a row of PARTY_KINDS), whose it is, the places of its way, the day it
 * sets out, what it is headed for, its guards. Everything that moves in the world begins here. How long its way
 * takes is the roads' own days at its kind's pace (a kind that stands on its road says for how many days:
 * `more.days`). A world that already holds as many parties as it may (PARTIES.most) sends no more: null.
 */
export function sendParty(o: Overworld, kind: string, of: Ref, way: number[], left: number, aim: Ref, guards: number, more: Partial<Party> = {}): Party | null {
  const def = PARTY_KINDS[kind];
  if (way.length < 2 || !def || (o.parties?.length ?? 0) >= PARTIES.most) return null;
  let days = more.days ?? 1;
  if (def.travel !== 'watch') { days = 0; for (let j = 1; j < way.length; j++) days += roadDays(o, way[j - 1], way[j]) * def.pace; }
  // (every party is made with the same fields in the same order, the ones it has no use for left empty: what is empty is not saved, and the rules read them all the faster)
  const p: Party = { id: (o.partySeq = (o.partySeq ?? 0) + 1), kind, of, from: way[0], to: way[way.length - 1], via: way.slice(1, -1), left: Math.round(left * 100) / 100, days: Math.round(days * 100) / 100, n: more.n, at: 0, aim, guards, level: more.level, cargo: more.cargo, got: more.got, gems: more.gems, word: more.word, hit: more.hit, host: more.host };
  (o.parties ??= []).push(p);
  return p;
}
/** What each road carried last season, in gems' worth at the usual prices (by its two places, the smaller id first). */
function roadWorth(o: Overworld): Map<number, number> {
  const worth = new Map<number, number>(), key = (a: number, b: number): number => Math.min(a, b) * 1000 + Math.max(a, b);
  const byId = new Map<number, Settlement>();
  for (const s of o.settlements) byId.set(s.id, s);
  for (const f of o.flows ?? []) {
    const a = byId.get(f.from), b = byId.get(f.to);
    if (!a || !b || f.far) continue;
    const v = f.n * ECON.base[f.g], way = f.via !== undefined ? [a.node, f.via, b.node] : [a.node, b.node];
    for (let j = 1; j < way.length; j++) worth.set(key(way[j - 1], way[j]), (worth.get(key(way[j - 1], way[j])) ?? 0) + v);
  }
  return worth;
}
function roadKey(a: number, b: number): number { return Math.min(a, b) * 1000 + Math.max(a, b); }
/** Does this place have a carriage post (a town or a city)? */
export const hasPost = (s: Settlement): boolean => s.tier >= 3;

/**
 * A SEASON'S PARTIES ARE LAUNCHED, as the season's own rules end: a caravan for every two settlements that trade, a
 * carriage from every post every few days, a patrol for every barracks, a band for every camp. Each has its day to
 * set out; nothing has moved yet. Old word is forgotten, and a camp spends a share of its chest.
 */
export function launch(o: Overworld, desks?: Desks): void {
  const day = o.day, end = nextSeason(day), season = Math.floor(day / CLOCK.seasonDays), worth = roadWorth(o);
  const C = PARTIES.caravan, K = PARTIES.carriage, G = PARTIES.patrol, B = PARTIES.band;
  if (desks) desked.set(o, { n: o.settlements.length, desks }); else desked.delete(o); // (this season's carts deal by this season's desks)
  for (const s of o.settlements) if (s.heard) { s.heard = s.heard.filter((w) => WORDS[w.k] && day - w.day <= WORDS[w.k].keep); if (!s.heard.length) delete s.heard; }
  for (const n of o.nodes) if (n.camp?.chest) { n.camp.chest = n.camp.chest.map((x) => Math.floor(x * (1 - B.spend))); if (!n.camp.chest.some((x) => x > 0)) delete n.camp.chest; }
  // (and what waits for the chief of the party's own camp is drunk away at the same pace: it never holds more than about a year's share)
  for (const n of o.nodes) if (n.camp?.mine) { n.camp.mine = n.camp.mine.map((x) => Math.floor(x * (1 - B.spend))); if (!n.camp.mine.some((x) => x > 0)) delete n.camp.mine; }
  // caravans: the bigger place sends it (the smaller id, of two alike), so that it is home before the season ends
  for (const R of routesOf(o)) {
    if (R.shut) continue;
    const a = R.a.tier >= R.b.tier ? R.a : R.b, b = a === R.a ? R.b : R.a, room = end - C.homeBy - day - 2 * R.days;
    if (room < 0) continue; // (a road too long to walk there and back in a season carries nothing)
    const left = day + Math.min(C.window, room) * share(o, a.id, b.id, season);
    sendParty(o, 'caravan', S(a), R.via === null ? [a.node, b.node] : [a.node, R.via, b.node], left, S(b), C.guards);
  }
  // carriages: from every post to the nearest post that is no enemy's
  const posts = o.settlements.filter(hasPost);
  const war = o.feuds.some((f) => f.warSince !== null); // (with no war on, nobody is anybody's enemy: asked once)
  for (const s of posts) {
    const dist = daysTable(o, s.node);
    let to: Settlement | null = null;
    for (const x of posts) if (x !== s && dist[x.node] < Infinity && (!to || dist[x.node] < dist[to.node] || (dist[x.node] === dist[to.node] && x.id < to.id)) && !(war && enemies(o, s.faction, x.faction))) to = x;
    if (!to) continue;
    const way = wayBetween(o, s.node, to.node), days = dist[to.node];
    if (way.length < 2) continue;
    let shut = false;
    if (war) for (let j = 1; j < way.length - 1 && !shut; j++) { const m = settlementAt(o, way[j]); shut = !!m && enemies(o, s.faction, m.faction); }
    if (shut) continue;
    for (let j = 0, left = day + 1; left + days * PARTY_KINDS.carriage.pace < end - 0.5; j++, left += K.every) {
      sendParty(o, 'carriage', S(s), way, left, S(to), K.guards, { gems: Math.round(K.box[0] + (K.box[1] - K.box[0]) * share(o, s.id, season, j + 7)) });
    }
  }
  // patrols: one for each barracks, on the roads out of its place that carried the most last season (the plan: "walking
  // its place's busiest road and back")
  for (const s of o.settlements) {
    const n = count(s, 'barracks');
    if (!n) continue;
    const roads = roadsOf(o, s.node).filter((r) => 2 * r.days <= end - day - 1 - G.leaves)
      .map((r) => ({ r, v: worth.get(roadKey(s.node, r.to)) ?? 0 }))
      .sort((x, y) => y.v - x.v || x.r.to - y.r.to);
    for (const { r } of roads.slice(0, n)) sendParty(o, 'patrol', S(s), [s.node, r.to], day + G.leaves, P(r.to), G.guards, { n: Math.max(1, Math.floor((end - day - 1 - G.leaves) / (2 * r.days))) });
  }
  // bands: each camp watches the road beside it that carried the most
  for (const n of o.nodes) {
    if (!n.camp) continue;
    delete n.camp.watch;
    const roads = roadsOf(o, n.id).map((r) => ({ r, v: worth.get(roadKey(n.id, r.to)) ?? 0, s: settlementAt(o, r.to) ? 1 : 0 })).sort((x, y) => y.v - x.v || y.s - x.s || x.r.to - y.r.to);
    if (!roads.length) continue;
    n.camp.watch = roads[0].r.to; // (the road its band lies on this season, told where a price is explained: src/sim/economy.ts)
    sendParty(o, 'band', P(n.id), [n.id, roads[0].r.to], day, P(roads[0].r.to), Math.max(B.least, Math.round(n.camp.size * B.share)), { days: end - day });
  }
}

/** THE ROADS' PART OF A SEASON, handed to the settlements' rules by whoever conducts the season (src/sim/seasons.ts): what is still on the road arrives before the season's rules begin, and the new season's parties are launched as they end. */
export const ROADS = {
  arrive: (o: Overworld): void => stepRoads(o, o.day, true),
  launch,
};

/**
 * A WORLD AT REST (the owner's standing rule B5: prune the save): a world nobody is living in goes onto the shelf
 * with its roads empty. Everything on them walks its road out at once (the caravans come home with their goods), and
 * who passed is forgotten. A season's parties are launched again when a season next turns there.
 */
export function restRoads(o: Overworld): void {
  stepRoads(o, Infinity, true);
  delete o.parties; delete o.passed; delete o.roadNotes;
}

// ------------------------------------------------------------------ a camp is no more
/** A camp was broken or withered: its band leaves the road. (What lay in its chest is the business of whoever broke it.) */
export function disband(o: Overworld, node: number): void {
  if (o.parties) o.parties = o.parties.filter((p) => !(kindOf(p)?.stops && p.from === node));
}

// ------------------------------------------------------------------ a loaded world
const fin = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);
const ref = (r: unknown): r is Ref => !!r && typeof r === 'object' && typeof (r as Ref).kind === 'string' && fin((r as Ref).id);
const nums = (x: unknown, n: number): x is number[] => Array.isArray(x) && x.length === n && x.every((v) => fin(v) && v >= 0);
const word = (w: unknown): w is Word => !!w && typeof w === 'object' && typeof (w as Word).k === 'string' && ref((w as Word).of) && Array.isArray((w as Word).v) && (w as Word).v.length <= 8 && (w as Word).v.every(fin) && fin((w as Word).day);
/** A loaded world's roads, made sound: a party that is not whole is dropped (its goods with it), and so is word that is not. */
export function cleanParties(o: Overworld): void {
  const N = o.nodes.length, node = (x: unknown): x is number => Number.isInteger(x) && (x as number) >= 0 && (x as number) < N;
  const ok = (p: Party): boolean => !!p && typeof p === 'object' && fin(p.id) && typeof p.kind === 'string' && !!PARTY_KINDS[p.kind] && ref(p.of) && ref(p.aim)
    && node(p.from) && node(p.to) && Array.isArray(p.via) && p.via.length <= 12 && p.via.every(node) && fin(p.left) && fin(p.days) && p.days > 0 && p.days < 1000
    && Number.isInteger(p.at) && p.at >= 0 && fin(p.guards) && (p.n === undefined || (Number.isInteger(p.n) && p.n >= 1 && p.n <= 40))
    && (p.cargo === undefined || nums(p.cargo, 4)) && (p.got === undefined || nums(p.got, 4)) && (p.gems === undefined || (fin(p.gems) && p.gems >= 0))
    && (p.word === undefined || (Array.isArray(p.word) && p.word.length <= 16 && p.word.every(word))) && (p.hit === undefined || p.hit === -1 || node(p.hit)) && (p.level === undefined || fin(p.level)) && (p.paid === undefined || fin(p.paid)) && (p.noLead === undefined || p.noLead === true)
    && (p.host === undefined || (!!p.host && typeof p.host === 'object' && ['claim', 'war', 'raid', 'camp'].includes(p.host.c) && (p.host.k === undefined || fin(p.host.k)) && (p.host.roads === undefined || fin(p.host.roads)) && (p.host.t === undefined || fin(p.host.t)) && (p.host.left === undefined || (fin(p.host.left) && p.host.left > 0 && p.host.left <= 1))));
  // (and one that could never leave the roads again is dropped too: a number twice, a day of setting out years from
  // now or years ago, a place on its way past its last)
  const had = new Set<number>(), day = fin(o.day) ? o.day : 0;
  const sound = (p: Party): boolean => {
    if (had.has(p.id) || Math.abs(p.left - day) > 2 * YEAR_DAYS) return false;
    const s = stopsOf(o, p);
    if (p.at > s.days.length || s.days.some((d) => !fin(d))) return false;
    had.add(p.id);
    return true;
  };
  const parties = Array.isArray(o.parties) ? o.parties.filter(ok).filter(sound).slice(0, PARTIES.most) : [];
  if (parties.length) o.parties = parties; else delete o.parties;
  if (!(fin(o.partySeq) && o.partySeq >= 0)) { if (parties.length) o.partySeq = parties.reduce((n, p) => Math.max(n, p.id), 0); else delete o.partySeq; }
  const passed = Array.isArray(o.passed) ? o.passed.filter((x) => x && node(x.a) && node(x.b) && typeof x.k === 'string' && ref(x.of) && fin(x.day)).slice(-PARTIES.passedMost) : [];
  if (passed.length) o.passed = passed; else delete o.passed;
  const notes = Array.isArray(o.roadNotes) ? o.roadNotes.filter((x) => x && fin(x.day) && (x.by === -1 || node(x.by)) && typeof x.k === 'string' && ref(x.of) && node(x.to) && nums(x.took, 5)).slice(-PARTIES.notesKept) : [];
  if (notes.length) o.roadNotes = notes; else delete o.roadNotes;
  const ids = new Set(o.settlements.map((s) => s.id));
  const good = (g: unknown): g is Good => GOODS.includes(g as Good);
  const moving = Array.isArray(o.moving) ? o.moving.filter((f) => f && ids.has(f.from) && ids.has(f.to) && good(f.g) && fin(f.n) && f.n >= 0) : [];
  if (moving.length) o.moving = moving; else delete o.moving;
  for (const s of o.settlements) {
    const heard = Array.isArray(s.heard) ? s.heard.filter((w) => word(w) && !!WORDS[w.k]).slice(0, PARTIES.heardMost) : [];
    if (heard.length) s.heard = heard; else delete s.heard;
    if (!(Array.isArray(s.road) && s.road.length === 12 && s.road.every((v) => fin(v) && v >= 0))) delete s.road;
  }
  let own = false; // (one camp of the party's own in a world)
  for (const n of o.nodes) if (n.camp) {
    if (n.camp.chest !== undefined && !nums(n.camp.chest, 5)) delete n.camp.chest;
    if (n.camp.watch !== undefined && !node(n.camp.watch)) delete n.camp.watch;
    if (n.camp.own !== undefined && (n.camp.own !== true || own)) delete n.camp.own;
    own = own || !!n.camp.own;
    if (n.camp.mine !== undefined && (!n.camp.own || !nums(n.camp.mine, 5))) delete n.camp.mine;
  }
}
