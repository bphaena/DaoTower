// A SETTLEMENT OF YOUR OWN (Phase 2 of the overworld, piece 6; docs/OVERWORLD_PHASE2.md). On wild ground the world's
// own rule would let settlers take (`canSettle`), the party raises a Town Hall out of its pack: under a kingdom, by a
// charter bought at one of its towns, or on its own. What it founds is an ordinary `Settlement` with one mark
// (`Settlement.steward`): every rule of the world holds for it. This file is what the mark adds:
//   the party's name   "a wandering cultivator" until it founds; then "the Founder of X" ("the Lord of X" once X is a town)
//   a charter          bought at a kingdom's town or city, kept with the world until it is used
//   founding           the cost, the name (three offered, or typed), the first people
//   people who come    to a free settlement of yours, from places near that are hungry, struck or disloyal
//   the steward        what it builds next (your order in place of `nextBuilding`), a share of its spare each season
//   a claim            a kingdom's claim on it waits a season for your answer; unanswered, your steward answers
//   swearing           a free settlement of yours swears itself to a kingdom when you choose, never by itself
// Everything is kept with the settlement or the world (rule A2), so it is the next life's too (the owner, archive N130).

import { FOUNDING } from '../data/founding';
import { GOODS_OF, GOOD_THING } from '../data/economy';
import { BUILDINGS, CLOCK, GOODS, LANDMARKS, NAMES, PLACES, RULES, TIERS, TIER_MAX, YEAR_DAYS, type BuildingId, type Good } from '../data/overworld';
import { addToPack } from './inventory';
import { roomFor } from './market';
import { FREE, isKingdom, roadsFrom, settlementAt, settlementOf, towerOf, type Claim, type HostWhy, type MapNode, type Overworld, type Party, type Ref, type Settlement } from './overworld';
import { groundPurity } from './purity';
import { Rng } from './rng';
import { addSettlement, canSettle, foodNeed, freshName, join, note } from './settlements';
import type { Player, World } from './types';
import { payUnits, unitsCarried } from './buildings';

const PARTY: Ref = { kind: 'party', id: 0 };
const S = (s: Settlement): Ref => ({ kind: 'settlement', id: s.id });
const count = (s: Settlement, b: BuildingId): number => s.buildings.reduce((n, x) => n + (x === b ? 1 : 0), 0);

// ------------------------------------------------------------------ who the party is, in this world
/** The settlement the party founded in this world, if it still stands. */
export const stewardOf = (o: Overworld): Settlement | undefined => o.settlements.find((s) => s.steward);
/**
 * THE PARTY'S NAME IN THIS WORLD (the owner, archive N130, answer 6): "a wandering cultivator" until it founds a
 * settlement; from then "the Founder of X", and "the Lord of X" once X is a town. Asked fresh each time, so every old
 * line of the chronicle that names the party tells it by what it has become. The one place that words the party.
 */
export function partyName(o: Overworld): string {
  const s = stewardOf(o);
  if (s) return `the ${s.tier >= PLACES.townTier ? 'Lord' : 'Founder'} of ${s.name}`;
  return o.founder ? `the Founder of ${o.founder}` : 'a wandering cultivator';
}
/** The same, to begin a sentence. */
export const PartyName = (o: Overworld): string => { const n = partyName(o); return n[0].toUpperCase() + n.slice(1); };

// ------------------------------------------------------------------ where
/** Why the party cannot found a settlement on this place ('' when it can). */
export function siteBlock(o: Overworld, node: number): string {
  const n: MapNode | undefined = o.nodes[node], mine = stewardOf(o);
  if (!n) return 'not here';
  if (mine) return `you already have a settlement in this world: ${mine.name}`;
  if (node === towerOf(o)) return 'nobody settles at the foot of the Tower';
  if (settlementAt(o, node)) return 'a settlement stands here already';
  if (n.camp) return 'bandits camp here: break their camp first';
  if (n.quiet !== undefined && n.quiet > o.day) return 'the ruins here are too fresh: nobody will live among them yet';
  if (n.mark && !LANDMARKS[n.mark.kind].settled) return `nobody settles at the ${n.mark.name}`;
  return canSettle(o, n) ? '' : 'the ground cannot be settled';
}
/** Can the party found a settlement where it stands. */
export const siteHere = (w: World): boolean => w.loc.kind === 'overworld' && !w.test && !siteBlock(w.overworld, w.loc.nodeId);

// ------------------------------------------------------------------ a charter
/** The town whose charter the party holds, if it still stands as a kingdom's town with its Town Hall. (A charter of a town that fell, or changed hands to no kingdom, is void.) */
export function charterOf(o: Overworld): Settlement | null {
  const t = settlementOf(o, o.charter?.s ?? null);
  return t && isKingdom(o, t.faction) && t.tier >= FOUNDING.charter.tier ? t : null;
}
/** Does this settlement grant charters: a town or a city of a kingdom, its Town Hall standing. */
export const grantsCharter = (o: Overworld, s: Settlement): boolean => s.hall && isKingdom(o, s.faction) && s.tier >= FOUNDING.charter.tier && !s.steward;
/** Why a charter cannot be bought at this settlement by this player ('' when it can). */
export function charterBlock(o: Overworld, s: Settlement, p: Player): string {
  const mine = stewardOf(o);
  if (!grantsCharter(o, s)) return 'only a town or a city of a kingdom grants a charter';
  if (mine) return `you already have a settlement in this world: ${mine.name}`;
  if (charterOf(o)?.id === s.id) return 'you hold its charter already';
  if (s.people < FOUNDING.charter.leave + FOUNDING.charter.settlers) return 'it has too few people to send settlers';
  if (p.gems < FOUNDING.charter.gems) return 'not enough gems';
  return '';
}
/** Buy a charter at this settlement's Town Hall: the gems leave, and the world keeps the charter (a newer one replaces an older). */
export function buyCharter(w: World, p: Player, s: Settlement): string {
  const why = charterBlock(w.overworld, s, p);
  if (why) return why;
  p.gems -= FOUNDING.charter.gems;
  w.overworld.charter = { s: s.id, day: Math.floor(w.overworld.day) };
  return '';
}
/** The town that would send settlers to this place under the charter held: it must lie within the charter's roads. */
export function charterFor(o: Overworld, node: number): Settlement | null {
  const t = charterOf(o);
  return t && roadsFrom(o, t.node)[node] <= FOUNDING.charter.roads ? t : null;
}
/** The towns and cities of kingdoms near enough to this place to grant a charter for it, nearest first. */
export function chartersNear(o: Overworld, node: number): Settlement[] {
  const roads = roadsFrom(o, node);
  return o.settlements.filter((s) => grantsCharter(o, s) && roads[s.node] <= FOUNDING.charter.roads).sort((a, b) => roads[a.node] - roads[b.node] || b.people - a.people || a.id - b.id);
}

// ------------------------------------------------------------------ its name
/** Three names the world's own tables offer for a settlement on this place: the same three each time you look this season. */
export function nameChoices(o: Overworld, node: number): string[] {
  const rng = new Rng((((o.seed ^ 0x5eed1e) + node * 7919 + Math.floor(o.day / CLOCK.seasonDays) * 104729) >>> 0) || 1), out: string[] = [];
  for (let i = 0; i < 40 && out.length < FOUNDING.name.offered; i++) { const n = freshName(o, rng, NAMES.first, NAMES.last); if (!out.includes(n)) out.push(n); }
  return out;
}
/** A typed name made tidy (one space between words, each word begun with a capital), and why it will not do ('' when it will). */
export function nameOk(o: Overworld, raw: string): { name: string; why: string } {
  const N = FOUNDING.name;
  const name = String(raw ?? '').replace(/[^A-Za-z '\-]/g, '').replace(/\s+/g, ' ').trim().split(' ').map((x) => (x ? x[0].toUpperCase() + x.slice(1) : x)).join(' ');
  const letters = name.replace(/[^A-Za-z]/g, '').length;
  if (letters < N.least) return { name, why: `a name has at least ${N.least} letters` };
  if (name.length > N.most) return { name, why: `a name has at most ${N.most} letters` };
  const used = [...o.settlements.map((s) => s.name), ...o.gone.map((g) => g.name)].some((x) => x.toLowerCase() === name.toLowerCase());
  return { name, why: used ? 'a place of this world has had that name' : '' };
}

// ------------------------------------------------------------------ founding
/** What founding takes out of the pack, in units of the three goods. */
export const foundCost = (own: boolean): Record<'wood' | 'ore' | 'food', number> => ({ wood: FOUNDING.hall.wood, ore: FOUNDING.hall.ore, food: own ? FOUNDING.own.food : FOUNDING.charter.food });
/** Why this player cannot found a settlement of this name where the party stands, this way ('' when they can). */
export function foundBlock(w: World, p: Player, own: boolean, raw: string): string {
  const o = w.overworld;
  if (w.loc.kind !== 'overworld' || w.test) return 'not here';
  const site = siteBlock(o, w.loc.nodeId);
  if (site) return site;
  if (!own) {
    const t = charterFor(o, w.loc.nodeId);
    if (!t) return charterOf(o) ? `${charterOf(o)!.name}, whose charter you hold, lies more than ${FOUNDING.charter.roads} roads from here` : 'you hold no charter';
    if (t.people < FOUNDING.charter.leave + FOUNDING.charter.settlers) return `${t.name} has too few people left to send settlers`;
  }
  const named = nameOk(o, raw);
  if (named.why) return named.why;
  const c = foundCost(own);
  for (const g of ['wood', 'ore', 'food'] as const) if (unitsCarried(p, g) < c[g]) return `not enough ${g === 'food' ? 'food' : g}`;
  return '';
}
/**
 * FOUND IT. The wood and ore become its Town Hall, the food is its first store. Under a charter the town sends its
 * settlers and is its liege; on your own the first families follow you and it answers to nobody. Returns '' or why not.
 * (The caller draws the place again: it is a settlement now.)
 */
export function foundHere(w: World, p: Player, own: boolean, raw: string): string {
  const o = w.overworld, why = foundBlock(w, p, own, raw);
  if (why || w.loc.kind !== 'overworld') return why || 'not here';
  const node = w.loc.nodeId, c = foundCost(own), name = nameOk(o, raw).name, t = own ? null : charterFor(o, node)!;
  for (const g of ['wood', 'ore', 'food'] as const) payUnits(p, g, c[g]);
  const s = t ? addSettlement(o, node, name, t.faction, t.id, 1, FOUNDING.charter.settlers, { food: c.food })
    : addSettlement(o, node, name, FREE, null, 1, FOUNDING.own.first, { food: c.food });
  if (t) { t.people -= FOUNDING.charter.settlers; delete o.charter; }
  s.steward = true;
  // (who: the new settlement; whom: the party. Under a charter, why.s is the town that sent its settlers)
  note(o, 'founded', S(s), PARTY, node, undefined, t ? { k: 'charter', s: t.id, n: FOUNDING.charter.settlers } : { k: 'own', n: FOUNDING.own.first });
  o.founder = name;
  return '';
}

// ------------------------------------------------------------------ people who come (a free settlement of yours)
/**
 * A SEASON'S NEWCOMERS (R3: "getting people to willingly leave their current place"). To a free settlement of the
 * party's that is fed, people come from settlements near that are hungry, were struck lately, or are disloyal to
 * their liege: a few from each, so many in all, for as long as there is food in store. They leave where they were.
 */
export function drawSettlers(o: Overworld): void {
  const s = stewardOf(o), R = FOUNDING.own;
  if (!s) return;
  delete s.came;
  if (s.faction !== FREE || s.hungry > 0 || s.stores.food < foodNeed(s) * R.fed) return;
  const roads = roadsFrom(o, s.node);
  let room = Math.min(R.come, Math.floor(TIERS[s.tier].cap - s.people)), n = 0, most = 0, from = -1;
  const unhappy = (x: Settlement): boolean => x.hungry > 0 || !!x.blows?.length || (x.spared !== undefined && x.spared > o.day) || (x.liege !== null && x.loyalty < R.disloyal);
  for (const x of o.settlements.filter((v) => v !== s && roads[v.node] <= R.roads && unhappy(v)).sort((a, b) => roads[a.node] - roads[b.node] || a.id - b.id)) {
    if (room < 1) break;
    const go = Math.min(room, Math.floor(x.people * R.from), Math.floor(x.people - RULES.abandonBelow));
    if (go < 1) continue;
    x.people -= go; s.people += go; room -= go; n += go;
    if (go > most) { most = go; from = x.id; }
  }
  if (n > 0) s.came = { n, from };
}

// ------------------------------------------------------------------ the steward: orders, and a share
/** How many of this building a place may hold at a steward's order. */
export const orderMost = (s: Settlement, b: BuildingId): number => FOUNDING.orderMost[b] ?? (s.tier >= TIER_MAX ? RULES.mostAlikeCity : RULES.mostAlike);
/** Why a steward cannot order this built next ('' when they can). */
export function orderBlock(s: Settlement, b: BuildingId): string {
  if (!FOUNDING.orders.includes(b) || !BUILDINGS[b]) return 'not a building';
  if (count(s, b) >= orderMost(s, b)) return b === 'wall' ? 'it has its walls' : `it has ${count(s, b)} already`;
  return '';
}
/** THE STEWARD'S ORDER, where it still can be built: it takes the place of what the settlement would choose itself (`nextBuilding`). */
export const orderOf = (s: Settlement): BuildingId | null => (s.steward && s.order && !orderBlock(s, s.order) ? s.order : null);
/** Set, or take back, what your settlement builds next. */
export function setOrder(s: Settlement, b: BuildingId | null): string {
  if (!s.steward) return 'not yours to order';
  if (b === null) { delete s.order; return ''; }
  const why = orderBlock(s, b);
  if (!why) s.order = b;
  return why;
}
/** The place has built this: an order for it is done. */
export function orderDone(s: Settlement, b: BuildingId): void { if (s.order === b) delete s.order; }
/**
 * Lay a part of the steward's share aside (called by the season's tribute step, which knows what the place can
 * spare): never more than `keep` seasons of it waiting. Answers what was laid, which the place then no longer holds.
 */
export function layDue(s: Settlement, g: Good, part: number): number {
  if (!s.steward || !(part > 0)) return 0;
  const due = (s.due ??= {}), had = due[g] ?? 0, add = Math.max(0, Math.min(part, part * FOUNDING.keep - had));
  if (add > 0) due[g] = had + add;
  return add;
}
/** What waits for the steward here, in whole things. */
export function dueOf(s: Settlement | null | undefined): Partial<Record<Good, number>> {
  const out: Partial<Record<Good, number>> = {};
  for (const g of GOODS) { const n = Math.floor((s?.due?.[g] ?? 0) + 1e-9); if (n >= 1) out[g] = n; }
  return out;
}
/** Take the steward's share into this player's pack, as far as it has room. Answers how many things. */
export function collectDue(w: World, p: Player, s: Settlement): number {
  if (!s.steward || !s.due) return 0;
  let got = 0;
  for (const g of GOODS) {
    const n = Math.min(Math.floor((s.due[g] ?? 0) + 1e-9), roomFor(p, GOOD_THING[g]));
    if (n < 1) continue;
    addToPack(p, GOOD_THING[g], n, groundPurity(w.overworld, s.node, g));
    s.due[g] = Math.max(0, s.due[g]! - n);
    got += n;
  }
  if (GOODS.every((g) => !((s.due![g] ?? 0) > 1e-9))) delete s.due;
  return got;
}

// ------------------------------------------------------------------ a claim, and swearing
/** A kingdom lays claim to the party's free settlement: nothing happens yet. It waits for an answer (`answerClaim`), and is told. */
export function claimOn(o: Overworld, d: Settlement, a: Settlement, k: number, times: number): void {
  d.claim = { by: a.id, k, day: Math.floor(o.day), m: times };
  note(o, 'claimed', S(a), S(d), d.node, k, { k: 'claim', m: times });
}
/** The claim that waits on the party's settlement, with who makes it and how many days are left to answer; or null. */
export function claimAlert(o: Overworld): { s: Settlement; by: Settlement; kingdom: string; days: number; times: number } | null {
  const s = stewardOf(o), c = s?.claim, by = c ? settlementOf(o, c.by) : undefined;
  if (!s || !c || !by) return null;
  if (c.host) return null; // (refused: its host is on the road, and is told as a host. `hostAlert`, src/sim/battle.ts)
  return { s, by, kingdom: o.factions[c.k]?.name ?? 'a kingdom', days: Math.max(0, c.day + FOUNDING.claim.wait * CLOCK.seasonDays - o.day), times: Math.round((by.people / Math.max(1, s.people)) * 10) / 10 };
}
export const claimStands = (o: Overworld, s: Settlement, c: Claim): Settlement | null => {
  const a = settlementOf(o, c.by);
  return a && a.faction === c.k && isKingdom(o, c.k) && s.faction === FREE ? a : null;
};
/** Yield to the claim: the place becomes that kingdom's vassal, with no battle. */
function yieldClaim(o: Overworld, s: Settlement, a: Settlement, c: Claim): void {
  join(o, s, c.k, a.id, RULES.loyalty.taken);
  delete s.lost; delete s.claim;
  note(o, 'annexed', S(a), S(s), s.node, c.k, { k: 'claim', m: Math.round((a.people / Math.max(1, s.people)) * 10) / 10 });
}
/** How a host is sent marching on a place (src/sim/battle.ts, handed down: the roads are a layer above this one). False: none was sent. */
export type SendHost = (o: Overworld, from: Settlement | number, d: Settlement, h: HostWhy) => boolean;
/** How a battle that was fought went (src/sim/siege.ts): the share of the host still standing when the fighting stopped, and whether it was thrown back or held the square. */
export interface Fought { share: number; won?: boolean; held?: boolean }
/**
 * A REFUSED CLAIM IS SETTLED, by the war's own weights (RULES.war), when the claimant's host reaches the gate: thrown
 * back, the place is left alone for some years; beaten, it is taken, looted, and is that kingdom's. `live`: the
 * battle was fought, and this is how it went. True: it held.
 */
export function settleClaim(o: Overworld, s: Settlement, a: Settlement, c: Claim, rng: Rng, live?: Fought): boolean {
  const W = RULES.war;
  const attack = a.people * W.march * (1 + W.barracks * count(a, 'barracks')) * rng.range(W.luck[0], W.luck[1]);
  const own = s.people * W.march * (1 + W.wall * count(s, 'wall')) * W.homeGround * (s.hall ? 1 : RULES.brokenHall) * rng.range(0.8, 1.2);
  const m = Math.round((a.people / Math.max(1, s.people)) * 10) / 10;
  const left = live ? (live.held ? 0 : live.share) : 1;
  delete s.claim;
  if (!live?.won && (attack * left) / Math.max(1, own) < W.raid) {
    a.people *= 1 - W.lossRepelled;
    s.stood = (s.stood ?? 0) + 1;
    s.freeUntil = Math.floor(o.day) + FOUNDING.claim.restYears * YEAR_DAYS;
    note(o, 'held', S(s), S(a), s.node, undefined, live?.held ? { k: 'fought' } : count(s, 'wall') > 0 ? { k: 'walls', n: count(s, 'wall') } : { k: 'numbers' });
    return true;
  }
  for (const g of GOODS) { const loot = s.stores[g] * W.loot; s.stores[g] -= loot; a.stores[g] += loot; }
  s.people *= 1 - W.lossRaided;
  s.storms = (s.storms ?? 0) + 1;
  join(o, s, c.k, a.id, RULES.loyalty.taken);
  delete s.lost;
  note(o, 'took', S(a), S(s), s.node, FREE, { k: 'claim', n: count(s, 'wall'), m });
  return false;
}
/**
 * Refuse it: THE CLAIMANT'S HOST MARCHES (Phase 3, piece 3). Nothing is decided yet: the claim stays, marked refused,
 * until the host reaches the gate (src/sim/battle.ts). With nobody to send a host (`send` not given, or the roads
 * full) it is settled at once by the weights, as it was until Phase 3. 'marching', 'held' or 'taken'.
 */
function refuseClaim(o: Overworld, s: Settlement, a: Settlement, c: Claim, rng: Rng, send?: SendHost): 'marching' | 'held' | 'taken' {
  if (send && send(o, a, s, { c: 'claim', k: c.k })) { c.host = true; return 'marching'; }
  return settleClaim(o, s, a, c, rng) ? 'held' : 'taken';
}
/** The host of a refused claim, while it is on the road. */
export const claimHost = (o: Overworld, s: Settlement): Party | undefined => (o.parties ?? []).find((p) => p.host?.c === 'claim' && p.aim.kind === 'settlement' && p.aim.id === s.id);
/**
 * THE SEASON'S LOOK AT A WAITING CLAIM (called as the realms' step begins). A claim whose kingdom is gone lapses. One
 * that has waited its season is answered by the steward: it yields to a host `yield` times its people or more, and
 * refuses a smaller one. A refused claim waits for its host; one whose host is lost is settled by the weights.
 */
export function answerClaims(o: Overworld, rng: Rng, send?: SendHost): void {
  for (const s of o.settlements) {
    const c = s.claim;
    if (!c) continue;
    const a = claimStands(o, s, c);
    if (!a || !s.steward) { delete s.claim; continue; }
    if (c.host) { if (!claimHost(o, s) && !s.siege) settleClaim(o, s, a, c, rng); continue; }
    if (o.day < c.day + FOUNDING.claim.wait * CLOCK.seasonDays - 1e-6) continue;
    if (a.people >= s.people * FOUNDING.claim.yield) yieldClaim(o, s, a, c); else refuseClaim(o, s, a, c, rng, send);
  }
}
/** The party's own answer, at the ledger. Returns 'yielded', 'marching' (refused: the host is on its way), 'held', 'taken', or '' when there was nothing to answer. */
export function answerClaim(o: Overworld, s: Settlement, yields: boolean, rng: Rng, send?: SendHost): '' | 'yielded' | 'marching' | 'held' | 'taken' {
  const c = s.claim, a = c ? claimStands(o, s, c) : null;
  if (!c || !s.steward || c.host) return '';
  if (!a) { delete s.claim; return ''; }
  if (yields) { yieldClaim(o, s, a, c); return 'yielded'; }
  return refuseClaim(o, s, a, c, rng, send);
}
/** The kingdoms a free settlement of the party's could swear itself to: for each, its nearest town or city within the swearing roads. */
export function swearChoices(o: Overworld, s: Settlement): Settlement[] {
  if (!s.steward || s.faction !== FREE || s.claim) return [];
  const roads = roadsFrom(o, s.node), best = new Map<number, Settlement>();
  for (const t of o.settlements.filter((x) => isKingdom(o, x.faction) && x.tier >= RULES.swear.tier && roads[x.node] <= RULES.swear.roads).sort((a, b) => roads[a.node] - roads[b.node] || b.people - a.people || a.id - b.id))
    if (!best.has(t.faction)) best.set(t.faction, t);
  return [...best.values()];
}
/** Swear your free settlement to this town's kingdom: it is its vassal from now on, by the rules every vassal lives by. */
export function swearTo(o: Overworld, s: Settlement, town: number): string {
  const t = swearChoices(o, s).find((x) => x.id === town);
  if (!t) return 'it cannot swear itself to that place';
  join(o, s, t.faction, t.id, RULES.loyalty.start);
  delete s.lost; delete s.freeUntil;
  note(o, 'swore', S(s), S(t), s.node, undefined, { k: 'chose', n: Math.round(t.people / Math.max(1, s.people)) });
  return '';
}

// ------------------------------------------------------------------ loading
/** Make what a save says of stewardship safe to use (src/sim/worlds.ts): one steward's settlement a world, a real order, sensible numbers, a claim by a settlement that stands. */
export function cleanSteward(o: Overworld): void {
  let seen = false;
  for (const s of o.settlements) {
    if (s.steward !== true || seen) { delete s.steward; delete s.order; delete s.due; delete s.claim; delete s.came; continue; }
    seen = true;
    if (s.order !== undefined && !FOUNDING.orders.includes(s.order)) delete s.order;
    if (s.due !== undefined) {
      const due: Partial<Record<Good, number>> = {};
      if (s.due && typeof s.due === 'object') for (const g of GOODS) { const n = Number((s.due as Record<string, unknown>)[g]); if (Number.isFinite(n) && n > 0) due[g] = n; }
      if (Object.keys(due).length) s.due = due; else delete s.due;
    }
    const c = s.claim as Partial<Claim> | undefined;
    if (c !== undefined && !(c && typeof c === 'object' && settlementOf(o, Number(c.by)) && o.factions[Number(c.k)] && Number.isFinite(Number(c.day)))) delete s.claim;
    else if (c) s.claim = { by: Number(c.by), k: Number(c.k), day: Number(c.day), m: Number.isFinite(Number(c.m)) ? Number(c.m) : 0 };
    const came = s.came as { n?: unknown; from?: unknown } | undefined;
    if (came !== undefined && !(came && Number.isFinite(Number(came.n)) && Number(came.n) > 0)) delete s.came;
  }
  if (o.founder !== undefined && (typeof o.founder !== 'string' || !o.founder.trim())) delete o.founder;
  const ch = o.charter as { s?: unknown; day?: unknown } | undefined;
  if (ch !== undefined && !(ch && typeof ch === 'object' && settlementOf(o, Number(ch.s)) && Number.isFinite(Number(ch.day)))) delete o.charter;
}
/** What a thing in the pack counts for toward founding, for the screen: its good and its units (or null). */
export const foundUnit = (id: string): { g: Good; units: number } | null => (GOODS_OF[id] ? { g: GOODS_OF[id].g, units: GOODS_OF[id].units } : null);

// ------------------------------------------------------------------ what to know before founding (for the screen)
/** The ground of a place in a few words: what it is rich and poor in. */
export function siteWords(o: Overworld, node: number): string {
  const n = o.nodes[node];
  if (!n) return '';
  const name = (g: Good): string => (g === 'lux' ? 'luxuries' : g);
  const rich = GOODS.filter((g) => n.rich[g] >= 1.2).map(name), poor = GOODS.filter((g) => n.rich[g] <= 0.5).map(name);
  const list = (xs: string[]): string => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}` : xs[0]);
  return `${rich.length ? `Rich in ${list(rich)}` : 'Middling ground'}${poor.length ? `; poor in ${list(poor)}` : ''}.${n.mark ? ` The ${n.mark.name} is here.` : ''}`;
}
/**
 * WHAT THREATENS A NEW SETTLEMENT ON THIS PLACE, as the world stands today, in the rules' own terms: bandits a road
 * away rob it and a stronghold can overrun it; a kingdom with a place within an army's march that dwarfs it will
 * claim a free settlement. Each line is a thing a rule weighs, never a guess.
 */
export function siteDangers(o: Overworld, node: number): string[] {
  const roads = roadsFrom(o, node), out: string[] = [];
  const camps = o.nodes.filter((n) => n.camp && roads[n.id] <= 2).sort((a, b) => roads[a.id] - roads[b.id] || a.id - b.id);
  const campLine = (n: MapNode): string => (`${n.camp!.name ? `${n.camp!.name}, a bandit stronghold,` : 'A bandit camp'} lies ${roads[n.id] === 1 ? 'a road' : 'two roads'} away on the ${n.name}: bandits rob a small place, and a strong band can overrun it. Break it first.`);
  if (camps[0]) out.push(campLine(camps[0]));
  const first = FOUNDING.own.first, seen = new Set<number>();
  for (const a of o.settlements.filter((s) => isKingdom(o, s.faction) && s.hall && s.people >= 60 && roads[s.node] <= RULES.war.reach && s.people >= first * RULES.realms.claim.times).sort((x, y) => y.people - x.people || x.id - y.id)) {
    if (seen.has(a.faction)) continue;
    seen.add(a.faction);
    out.push(`${a.name} of ${o.factions[a.faction]?.name ?? 'a kingdom'} lies within an army's march, with ${Math.round(a.people / first)} times the people you would begin with: a free settlement here will be claimed.`);
  }
  // (a second camp is told last: the screen shows three lines, and a kingdom's must never be the one it has no room for)
  if (camps[1]) out.push(campLine(camps[1]));
  return out;
}
