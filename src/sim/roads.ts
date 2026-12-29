// A MEETING ON A ROAD, IN THE OPEN (the continuous world, piece 3; the plan is docs/OVERWORLD_CONTINUOUS.md. Phase 3
// made a meeting a small map of its own; that map is gone, and its rules stand here unchanged). A party of the roads
// that is near the party of players is real bodies on the land (src/sim/muster.ts makes them and walks them; a cart is
// src/sim/carts.ts). THIS FILE IS WHAT PASSES BETWEEN THEM AND YOU: who stands, who can tell, what is asked, when
// steel is drawn, the last guard who runs, and the one function that writes it all back.
//
// NOTHING LASTING LIVES ON THE MAP (the owner's standing rule A2). A `Muster` is never saved. What happens is written
// back to the party itself, which is the world's (`Overworld.parties`):
//   what you take leaves its cart AS YOU PICK IT UP (src/sim/carts.ts), and its town's books say so
//   who fell, as its bodies leave the map (`noteMeet`): the party goes on with the guards it has left; a band's dead
//     are its camp's dead, and a band with nobody left is off its road for the season
//   and whether anybody lived to tell: only then is there a price on your head (src/sim/wanted.ts)
// A save made in the middle of a meeting carries its tally (`pendingMeets`), and a game loaded from it settles that
// tally at once (`settlePending`): whoever stood then lived to tell.
//
// NOBODY IS ANYBODY'S ENEMY UNTIL SOMETHING MAKES THEM SO. A caravan's guards watch you pass. A band steps out of the
// trees at its road's ambush place and asks its toll: pay, fight, or turn back. A patrol whose kingdom has a price on
// your head comes after you and asks it, and loses you when you are out of its sight for long enough. Steel is drawn
// by a blow, by a hand on a guarded cart (a blow on its lock), or by refusing what is asked.
//
// THE LAYER (rule A5): events and traces. It reads the graph, the settlements, the economy and the parties.
// The numbers: MUSTER in src/data/muster.ts, ROAD and WANTED in src/data/roads.ts; who fights for whom is a row of
// PARTY_KINDS (`fighters`, `wagon`).

import { ECON } from '../data/economy';
import { TILE } from '../data/balance';
import { BATTLE } from '../data/battle';
import { GOODS } from '../data/overworld';
import { MUSTER } from '../data/muster';
import { ROAD, WANTED } from '../data/roads';
import { routHost, hostLost } from './battle';
import type { RoadLine } from './continent';
import { MET, dist } from './core';
import { roadsFrom, settlementOf, type Overworld, type Party, type Settlement } from './overworld';
import { deedWord } from './people';
import { kindOf, waylaidOn, whereIs } from './parties';
import { clearLine } from './path';
import { campName, partyWords } from './roadwords';
import type { Enemy, Muster, Player, World } from './types';
import { lawName, lawOf, priceBy, clearPrice, setPrice } from './wanted';
import { wikiLife } from './wiki';

const num = (n: number): string => Math.round(n).toLocaleString('en-US');
const capital = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

/** A party of the world's, by its id. */
export const partyOf = (o: Overworld, id: number): Party | undefined => (o.parties ?? []).find((p) => p.id === id);
/** The parties of the roads that are bodies on the map under the party of players. */
export const mustersOf = (w: World): Muster[] => (w.floor?.land ? [...w.floor.land.musters.values()] : []);
export const musterOf = (w: World, id: number): Muster | undefined => w.floor?.land?.musters.get(id);
/** Whose a party is, when it is a settlement's. */
export const ownerOf = (o: Overworld, p: Party): Settlement | undefined => (p.of.kind === 'settlement' ? settlementOf(o, p.of.id) : undefined);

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
  // (NEVER MORE BODIES THAN IT HAS PEOPLE. `least` alone once stood three bandits for a band of one: a band cut down to
  // its last man and left was three again the next time, for ever, and each of them dropped what a bandit drops.)
  const n = Math.max(1, Math.min(Math.ceil(p.guards), Math.max(row.least, Math.min(row.most, Math.round(p.guards / row.per)))));
  // (a band has a chief only if its camp is a stronghold, as in the camp itself: src/sim/wild.ts. And a leader who
  // fell is not at its head the next time it is met: `Party.noLead`)
  const lead = !!row.lead && !p.noLead && (!def.stops || !!o.nodes[p.from]?.camp?.name);
  return { n, each: p.guards / n, lead };
}

/** What a party's load is worth at the usual prices, its strongbox with it. */
export function loadWorth(p: Party): number {
  let worth = p.gems ?? 0;
  for (const load of [p.cargo, p.got]) if (load) GOODS.forEach((g, k) => { worth += (load[k] ?? 0) * ECON.base[g]; });
  return worth;
}
/** How many carts a party's load fills (ROAD.wagons). */
export const wagonsOf = (p: Party): number => 1 + ROAD.wagons.filter((x) => loadWorth(p) > x).length;
/** Does a party still carry anything that could be taken? */
export const loaded = (p: Party | undefined): boolean => !!p && ((p.gems ?? 0) > 0 || [p.cargo, p.got].some((l) => !!l && l.some((n) => n >= 1)));

// ------------------------------------------------------------------ who stands, and who can tell
/** The people of a party that are bodies on the map and live (its carts are no people). */
export const peopleOf = (w: World, m: Muster): Enemy[] => w.enemies.filter((e) => e.party === m.party && !e.dead && !e.cart);
/** How many of a party still stand and fight (one who runs guards nothing). */
export const standing = (w: World, m: Muster): number => peopleOf(w, m).filter((e) => !e.runs).length;
/** How many of them can still tell of it: every one set down who has not fallen (one who got away is one of them). */
export const witnesses = (_w: World, m: Muster): number => Math.max(0, m.stood - m.fell);
/** One of a party has fallen (src/sim/core.ts tells it, as each falls). */
export function fellOf(w: World, e: Enemy): void {
  const m = e.party === undefined || e.cart ? undefined : musterOf(w, e.party);
  if (!m) return;
  m.fell++;
  if (m.lead && e.slot === 0) m.leadFell = true;
  if (m.runner === e.id) delete m.runner;
}

/** Steel is drawn on a party: its people are at peace no longer, and the meeting remembers that it came to blows. */
export function drawSteel(w: World, m: Muster, why?: string): void {
  if (!m.peace) return;
  m.peace = false; m.fought = true; m.quiet = 0; m.halt = 0;
  delete m.home;
  for (const e of w.enemies) if (e.party === m.party && !e.dead && !e.cart) { delete e.peace; e.angry = true; }
  for (const q of w.players) if (q.menu?.kind === 'meet' && q.menu.party === m.party) q.menu = null;
  if (why && standing(w, m) > 0) w.events.push({ type: 'notice', text: why, color: 0xff6a5a }, { type: 'sound', name: 'deny' });
}
/** One of a party was struck by one of you (src/sim/core.ts tells it): steel is drawn. */
export function struckOf(w: World, e: Enemy): void {
  const m = e.party === undefined ? undefined : musterOf(w, e.party);
  if (m) drawSteel(w, m, e.cart ? 'A hand on their cart: its guards draw steel.' : undefined);
}
MET.struck = struckOf;
MET.fell = fellOf;
/** A party gives up a fight: its people are at peace again, and walk back to their road. What happened is not forgotten. */
function sheathe(w: World, m: Muster): void {
  m.peace = true; m.quiet = 0; m.home = true; m.out = false; m.asked = false;
  for (const e of w.enemies) if (e.party === m.party && !e.dead && !e.cart && !e.runs) { e.peace = true; e.angry = false; e.state = 'idle'; e.stateT = 0; e.n = 0; }
}

/** A party yields to words (src/sim/parley.ts): it puts up its steel, walks on, and does not turn on you again; a band does not bar your way today. */
export function yieldMeet(w: World, m: Muster): void {
  const p = partyOf(w.overworld, m.party);
  sheathe(w, m);
  m.paid = true; delete m.ask;
  if (p && kindOf(p)?.stops) p.paid = Math.round(w.overworld.day * 100) / 100;
}

// ------------------------------------------------------------------ what is asked of you
/** The toll bandits ask of one of you: a share of the gems you carry, so many at the least, or all you have if that is less. */
export const tollOf = (p: Player): number => Math.max(0, Math.min(p.gems, Math.max(ROAD.toll.least, Math.ceil(p.gems * ROAD.toll.share))));
/** Does this party ask something of you that you have not paid, while any of it stands? */
export const asking = (w: World, m: Muster): boolean => !!m.ask && !!m.asked && !m.paid && m.peace && standing(w, m) > 0;
/** What a party asks of the party of players, in gems: a toll from each of you, or the price on its head. 0: nothing. */
export function askedOf(w: World, m: Muster): number {
  const o = w.overworld, p = partyOf(o, m.party);
  if (!m.ask || m.paid || !p) return 0;
  if (m.ask === 'toll') return w.players.reduce((n, q) => n + tollOf(q), 0);
  const owner = ownerOf(o, p);
  return owner ? priceBy(o, lawOf(o, owner)) : 0;
}
/** The party that asks something of this player now: the one whose question is open before them, or the nearest that asks. */
export function askerOf(w: World, q: Player): Muster | undefined {
  if (q.menu?.kind === 'meet' && q.menu.party !== undefined) { const m = musterOf(w, q.menu.party); if (m && asking(w, m)) return m; }
  let best: Muster | undefined, bd = MUSTER.band.ask * TILE * 1.2;
  for (const m of mustersOf(w)) {
    if (!asking(w, m)) continue;
    for (const e of peopleOf(w, m)) { const d = dist(e.x, e.y, q.x, q.y); if (d < bd) { bd = d; best = m; } }
  }
  return best;
}
/**
 * Pay what is asked. A toll: each of you pays theirs, and the gems go into the camp's chest (whoever breaks the camp
 * finds them there). A price on your head: `payer` pays it whole, and that law has no more quarrel with you. They
 * stand aside. False if it cannot be paid.
 */
export function payAsked(w: World, m: Muster, payer: Player): boolean {
  const o = w.overworld, p = partyOf(o, m.party);
  if (!m.ask || m.paid || !p || !m.peace) return false;
  if (m.ask === 'toll') {
    let sum = 0;
    for (const q of w.players) { const n = tollOf(q); q.gems -= n; sum += n; }
    const camp = o.nodes[p.from]?.camp;
    if (camp && sum > 0) { const chest = (camp.chest ??= [0, 0, 0, 0, 0]); chest[4] = (chest[4] ?? 0) + sum; }
    m.paid = true;
    p.paid = Math.round(o.day * 100) / 100; // (the band's own memory, saved with it: a map that is laid anew forgets nothing of it)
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
/** The question is put to whoever of you is near enough to hear it. */
function ask(w: World, m: Muster, near: (q: Player) => boolean): void {
  m.asked = true; m.t = 0;
  for (const q of w.players) if (!q.dead && near(q) && (!q.menu || q.menu.kind === 'meet')) q.menu = { kind: 'meet', propId: -1, party: m.party };
  w.events.push({ type: 'sound', name: 'menu' });
}
const asksOpen = (w: World, m: Muster): boolean => w.players.some((q) => q.menu?.kind === 'meet' && q.menu.party === m.party);

// ------------------------------------------------------------------ one step of a meeting
/** What the meeting's step is told of where its party is: the line of its road, and where its head is (a band: its ambush place), in pixels. */
export interface Stage { line: RoadLine; dir: 1 | -1; x: number; y: number; px: (k: number) => { x: number; y: number } } // dir: which way along the line it walks; px: the middle of the road at a tile of its line

/**
 * ONE STEP OF ONE PARTY that is bodies on the map: a fight is given up when none of you is near; a band steps out,
 * asks, and goes back to its trees; a patrol that wants you comes, asks, and loses you; a cart the world's dice had
 * a band stop is halted where the band lies; the last of a cart's people runs.
 */
export function stepMeet(w: World, m: Muster, p: Party, dt: number, at: Stage): void {
  const o = w.overworld, def = kindOf(p), f = w.floor, live = w.players.filter((q) => !q.dead), mine = peopleOf(w, m);
  if (!def) return;
  m.halt = Math.max(0, m.halt - dt);
  // the nearest of you to any of it, and whether any of it sees them
  let gap = Infinity, who: Player | null = null, by: Enemy | null = null;
  for (const q of live) for (const e of mine) { const d = dist(e.x, e.y, q.x, q.y); if (d < gap) { gap = d; who = q; by = e; } }
  const sees = !!who && !!by && gap < MUSTER.sight * TILE && clearLine(f, by.x, by.y, who.x, who.y);

  if (m.host && !m.broke) {
    // A HOST BREAKS ON THE ROAD as it does at a gate: its captain has fallen, or half of those it was sent with are down
    const down = m.host.full - (m.host.total - m.fell), leadDown = !!m.host.lead && m.stood >= m.host.total && !w.enemies.some((e) => e.party === m.party && !e.dead && e.champion);
    if (m.fell > 0 && (leadDown || down >= Math.ceil(m.host.full * BATTLE.breakAt))) { breakHost(w, m, p, at); return; }
  }
  if (!m.peace) {
    // A FIGHT: it is given up when none of you lives, or none of you has been near any of it for a while
    m.quiet = gap > MUSTER.leash * TILE ? m.quiet + dt : 0;
    if (!live.length || m.quiet >= MUSTER.cool) sheathe(w, m);
    witness(w, m, p, at);
    return;
  }
  witness(w, m, p, at); // (one who ran runs on, though the rest have put up their steel)
  if (w.cheats.calm) return;
  // it has fought you, and sees you again
  if (m.fought && !m.paid && !m.broke && sees) { drawSteel(w, m, `${capital(partyWords(o, p))} knows you. Steel is drawn.`); return; }

  if (def.stops) {
    // A BAND, at its road's ambush place
    const B = MUSTER.band, camp = o.nodes[p.from]?.camp, l = f.land;
    const d = live.reduce((n, q) => Math.min(n, dist(q.x, q.y, at.x, at.y) / TILE), Infinity);
    const paid = (p.paid ?? -99) > o.day - B.paidDays;
    if (!m.out) {
      // (the band of a camp of your own never bars your way, nor one you paid today; and none steps out on a day a patrol walks its road)
      if (!camp || camp.own || paid || d >= B.sight) return;
      if ((o.parties ?? []).some((q) => { if (!kindOf(q)?.wards) return false; const x = whereIs(o, q, o.day); return !!x && ((x.a === m.a && x.b === m.b) || (x.a === m.b && x.b === m.a)); })) return;
      m.out = true; m.ask = 'toll'; m.asked = false; m.paid = false; m.quiet = 0;
      wikiLife(w, 'road');
      w.events.push({ type: 'notice', text: `${capital(partyWords(o, p))} steps out of the trees and bars the road.`, color: 0xff6a5a }, { type: 'sound', name: 'bossRoom' });
      return;
    }
    // (back into the trees: nobody of you has been near for a while, or they have been paid and you have gone by)
    m.quiet = d > B.away ? m.quiet + dt : 0;
    if (m.quiet >= B.back || (m.paid && !asksOpen(w, m) && d > B.ask)) { m.out = false; m.asked = false; delete m.ask; m.quiet = 0; return; }
    if (m.paid) return;
    if (!m.asked) { if (d < B.ask) ask(w, m, (q) => dist(q.x, q.y, at.x, at.y) < (B.ask + 2) * TILE); return; }
    if (!asksOpen(w, m) && d < B.push) drawSteel(w, m, 'You push on unpaid. They draw steel.');
    return;
  }
  if (def.wards) {
    // A PATROL, when its kingdom has a price on your head
    const P = MUSTER.patrol, owner = ownerOf(o, p), price = owner ? priceBy(o, lawOf(o, owner)) : 0;
    if (price <= 0) { if (m.out) { m.out = false; m.asked = false; delete m.ask; m.home = true; } return; }
    if (!m.out) {
      if (!sees || m.paid) return; // (faced down, or yielded to words: it stands aside, and does not ask again)
      m.out = true; m.ask = 'price'; m.asked = false; m.paid = false; m.quiet = 0; m.t = 0;
      delete m.home;
      // (two lines: one was cut short in the notice lane. The lane stacks upwards, so the line to be read second is sent first)
      w.events.push({ type: 'notice', text: 'Pay it, fight, or lose them.', color: 0xff6a5a }, { type: 'notice', text: `${capital(partyWords(o, p))} has seen you: there is a price on your head.`, color: 0xff6a5a }, { type: 'sound', name: 'bossRoom' });
      return;
    }
    m.quiet = sees ? 0 : m.quiet + dt;
    if (m.quiet >= P.lose) {
      m.out = false; m.asked = false; delete m.ask; m.home = true; m.quiet = 0;
      for (const q of w.players) if (q.menu?.kind === 'meet' && q.menu.party === m.party) q.menu = null;
      w.events.push({ type: 'notice', text: 'The patrol has lost you. It turns back to its road.', color: 0x8affc8 });
      return;
    }
    if (!m.asked) { if (gap < P.ask * TILE) ask(w, m, (q) => mine.some((e) => dist(e.x, e.y, q.x, q.y) < (P.ask + 3) * TILE)); return; }
    if (asksOpen(w, m)) return;
    m.t += dt;
    if (m.t >= P.grace && sees) drawSteel(w, m, 'You do not pay. They draw steel.');
    return;
  }
  if (def.prey && m.halt <= 0) {
    // A CART THE WORLD'S DICE HAD A BAND STOP on this stretch of its road, the day it set out (src/sim/parties.ts): it
    // is shown where the band lies. The cart halts, the band takes its half (it did, that day), and it rolls on.
    const hit = waylaidOn(p), band = hit && m.shown !== hit.at ? partyOf(o, hit.band) : undefined;
    if (!hit || !band || hit.at !== p.at || !((hit.a === m.a && hit.b === m.b) || (hit.a === m.b && hit.b === m.a))) return;
    const amb = at.line.ambush >= 0 ? at.px(at.line.ambush) : null;
    if (!amb || dist(at.x, at.y, amb.x, amb.y) > MUSTER.halt.near * TILE) return;
    m.shown = hit.at; m.halt = MUSTER.halt.seconds;
    const bm = musterOf(w, band.id);
    if (bm && bm.peace) bm.halt = MUSTER.halt.seconds;
    w.events.push({ type: 'notice', text: `${capital(campName(o, band.from))} stop ${partyWords(o, p)}. They take their half of its load, and let it roll on.`, color: 0xffb070 });
  }
}

/**
 * THE LAST OF A CART'S PEOPLE RUNS (the end-of-phase audit of Phase 3; the owner, N144: "keep it!"). Once steel is
 * drawn on a caravan or a carriage and one of several is left standing, he leaves the cart and runs down the real
 * road for its nearer end, away from you. He guards nothing while he runs: the cart can be emptied. Cut him down and
 * nobody tells. He has told once he is through the gate at the road's end, or out of everybody's sight for good.
 */
function witness(w: World, m: Muster, p: Party, at: Stage): void {
  const W = MUSTER.witness, line = at.line, n = line.x.length, live = w.players.filter((q) => !q.dead);
  const spot = at.px;
  /** the tile of the road nearest a spot */
  const nearest = (x: number, y: number): number => { let bk = 0, bd = Infinity; for (let k = 0; k < n; k++) { const d = Math.abs(line.x[k] * TILE - x) + Math.abs(line.y[k] * TILE - y); if (d < bd) { bd = d; bk = k; } } return bk; };
  if (m.runner !== undefined) {
    const r = w.enemies.find((e) => e.id === m.runner && !e.dead);
    const k = r ? nearest(r.x, r.y) : 0, end = r ? Math.min(k, n - 1 - k) : 0;
    // (gone from the map without falling: he is away)
    const away = !r || end <= W.gate || live.every((q) => dist(q.x, q.y, r.x, r.y) > W.away * TILE);
    if (away) {
      if (r) w.enemies = w.enemies.filter((e) => e !== r);
      delete m.runner;
      m.fled = (m.fled ?? 0) + 1;
      w.events.push({ type: 'notice', text: 'He is away down the road. He will tell of it.', color: 0xff6a5a });
      return;
    }
    // (at the spot he made for, and still chased: on down the road)
    if (r && dist(r.x, r.y, r.homeX, r.homeY) < TILE * 1.5) { const to = spot(r.slot! > 0 ? Math.min(n - 1, k + W.ahead) : Math.max(0, k - W.ahead)); r.homeX = to.x; r.homeY = to.y; }
    return;
  }
  if (m.peace || m.ran || m.stood < ROAD.runs.least || !kindOf(p)?.wagon || n < 2) return;
  const up = peopleOf(w, m);
  if (up.length !== 1 || !live.length) return;
  const e = up[0], k = nearest(e.x, e.y);
  // (for the nearer end of the road, unless one of you stands that way: then the other)
  const pk = live.map((q) => nearest(q.x, q.y)), toStart = k <= n - 1 - k;
  const barred = (dir: number) => pk.some((x) => (x - k) * dir > 0 && Math.abs(x - k) < W.ahead / 2);
  const dir = (toStart ? -1 : 1) * (barred(toStart ? -1 : 1) && !barred(toStart ? 1 : -1) ? -1 : 1);
  const to = spot(Math.max(0, Math.min(n - 1, k + dir * W.ahead)));
  m.ran = true; m.runner = e.id;
  delete e.peace;
  e.runs = ROAD.runs.pace; e.slot = dir; // (his place in the column is his no more: the way he runs is kept there)
  e.homeX = to.x; e.homeY = to.y;
  w.events.push({ type: 'notice', text: 'The last of them runs for the gate. Cut him down, or he tells of it.', color: 0xffb070 });
}

/** A host breaks on the road: it is thrown back as at a gate (src/sim/battle.ts), and those of it still standing run. */
function breakHost(w: World, m: Muster, p: Party, at: Stage): void {
  const o = w.overworld, by = m.host!.by, left = Math.max(0, m.host!.total - m.fell);
  const to = settlementOf(o, p.aim.kind === 'settlement' ? p.aim.id : -1)?.name ?? o.nodes[p.to]?.camp?.name ?? `the ${o.nodes[p.to]?.name ?? 'place'}`;
  m.broke = true; m.peace = true;
  routHost(o, p, m.host!.full > 0 ? left / m.host!.full : 0);
  // (back down the road they came by)
  const n = at.line.x.length;
  for (const e of w.enemies) {
    if (e.party !== m.party || e.dead) continue;
    let bk = 0, bd = Infinity;
    for (let k = 0; k < n; k++) { const q = at.px(k), d = Math.abs(q.x - e.x) + Math.abs(q.y - e.y); if (d < bd) { bd = d; bk = k; } }
    const to = at.px(bk - at.dir * MUSTER.witness.ahead);
    e.leaves = true; e.runs = ROAD.runs.pace; e.homeX = to.x; e.homeY = to.y; e.angry = false;
    delete e.peace;
  }
  w.events.push({ type: 'siege', what: 'held', title: 'THE HOST BREAKS', sub: `The host of ${by} is broken on the road. It will not reach ${to}` });
  w.events.push({ type: 'notice', text: `THE HOST OF ${by.toUpperCase()} BREAKS AND RUNS: it will not reach ${to}.`, color: 0x8affc8 });
  if (!w.test) w.events.push({ type: 'save' });
}

// ------------------------------------------------------------------ how it stands, for the screen
/**
 * How a meeting stands, in one line for the battle strip (null: nobody near has drawn steel, and nobody asks):
 * who they are, how many still stand, and what you have taken.
 */
export function meetLine(w: World): { text: string; color: number } | null {
  const o = w.overworld;
  let best: Muster | undefined, rank = 0;
  for (const m of mustersOf(w)) { const r = m.broke ? 0 : !m.peace ? 3 : asking(w, m) ? 2 : m.took > 0 ? 1 : 0; if (r > rank) { rank = r; best = m; } }
  const p = best ? partyOf(o, best.party) : undefined;
  if (!best || !p) return null;
  const who = partyWords(o, p).toUpperCase(), crew = kindOf(p)?.crew ?? 'people', haul = best.took > 0 ? ` You have taken ${num(best.took)} gems' worth.` : '';
  if (best.host) {
    const left = best.host.total - best.fell, at = Math.max(0, Math.ceil(best.host.full * BATTLE.breakAt) - (best.host.full - left));
    return { text: `THE HOST OF ${best.host.by.toUpperCase()}, ON THE ROAD: ${left} of ${best.host.full} still march. They break when ${at} more are down${best.host.lead ? ', or their captain' : ''}.`, color: 0xff9a7a };
  }
  if (rank === 2) return { text: `${who} ${best.ask === 'toll' ? `asks a toll of ${num(askedOf(w, best))} gems` : `asks the price on your head: ${num(askedOf(w, best))} gems`}. Pay, fight, or turn back.`, color: 0xffd23e };
  const up = standing(w, best), ran = best.runner !== undefined;
  if (rank === 1 || (up === 0 && !ran)) return { text: `${who}: nobody guards it.${haul}`, color: 0xffd23e };
  return { text: `${who}: ${up} of ${best.stood} ${crew} still stand${ran ? ', and one runs for the gate' : ''}.${haul}`, color: 0xff9a7a };
}

// ------------------------------------------------------------------ writing it back
/** What a meeting came to, in numbers: how many of the party's people were set down, how many of them can still tell, how many of its people each stood for, what was taken, and whether steel was drawn. */
export interface Tally { id: number; stood: number; alive: number; each: number; took: number; fought: boolean; host?: [number, number]; noLead?: true } // host: how many soldiers marched when it was set down, and how many it was sent with; noLead: its leader fell

/**
 * THE PARTY A MUSTER WAS MADE OF, ITSELF. A party can leave the roads while its bodies still stand before you (a
 * caravan reaches its market, a band's season ends, a host comes to its gate): what happened is still written, to
 * the party as it was, so that its camp's dead are dead and the law hears of a robbery all the same.
 */
const WAS = new WeakMap<Muster, Party>();
export const keepParty = (m: Muster, p: Party): void => { WAS.set(m, p); };

/**
 * A MEETING IS SETTLED: what happened is written to the party, and to the law. The same sums as Phase 3's `noteRoad`.
 * Called once for a meeting: as its bodies leave the map (`noteMeet`), or as a game saved in the middle of it is
 * loaded (`settlePending`).
 */
export function settleMeet(w: World, p: Party, t: Tally): void {
  const o = w.overworld, def = kindOf(p), fell = Math.max(0, t.stood - t.alive);
  if (!def) return;
  if (p.host) { if (fell > 0 && t.host) hostLost(o, p, Math.max(0, t.host[0] - fell) / Math.max(1, t.host[1])); return; }
  const on = (o.parties ?? []).includes(p); // (false: it left the roads while its bodies stood, and this is written to what it was)
  if (t.noLead) p.noLead = true;
  if (fell > 0) {
    const lost = fell * t.each;
    p.guards = t.alive > 0 ? Math.max(1, Math.round(p.guards - lost)) : 0;
    // (a band's dead are its camp's dead)
    const camp = def.stops ? o.nodes[p.from]?.camp : undefined;
    if (camp) camp.size = Math.max(1, camp.size - lost);
  }
  if (!def.wagon && t.stood > 0 && t.alive === 0) {
    // nobody of it is left, and it had nothing but its people: it is off the roads. A band is broken for what is left
    // of the season (its camp stands, the weaker for it); a patrol walks no more, and nobody lived to tell
    if (!on) return; // (it is off the roads already, and the camp's watch may be a new band's)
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
  if (owner && !owner.steward && !def.stops && (t.fought || t.took > 0) && t.alive > 0 && !w.test) {
    const by = lawOf(o, owner), total = setPrice(o, by, Math.max(WANTED.least, Math.round(WANTED.times * t.took)));
    deedWord(o, 'price', owner.node, Math.max(WANTED.least, Math.round(WANTED.times * t.took))); // (and its place hears to fear you: word of the party, src/sim/people.ts)
    wikiLife(w, 'wanted');
    if (total > 0) w.events.push({ type: 'notice', text: `${t.alive === 1 ? 'One of them' : `${t.alive} of them`} lived to tell: ${lawName(o, by)} has a price of ${num(total)} gems on your head.`, color: 0xff6a5a });
  }
}
/** A meeting's tally as it stands. Null: nothing happened in it (a party seen and left alone is written back as exactly what it was). */
export function tallyOf(w: World, m: Muster): Tally | null {
  if (m.broke || (!m.fought && m.took <= 0 && m.fell <= 0)) return null;
  return { id: m.party, stood: m.stood, alive: witnesses(w, m), each: m.each, took: m.took, fought: !!m.fought, ...(m.host ? { host: [m.host.total, m.host.full] as [number, number] } : {}), ...(m.leadFell ? { noLead: true as const } : {}) };
}
/** A PARTY'S BODIES ARE LEAVING THE MAP: what happened is written back to it, once. (src/sim/muster.ts takes the bodies off.) */
export function noteMeet(w: World, m: Muster): void {
  const t = tallyOf(w, m), p = partyOf(w.overworld, m.party) ?? WAS.get(m);
  m.fought = false; m.took = 0; m.fell = 0; m.stood = 0; delete m.leadFell; // (settled: were it asked again, there is nothing more to write)
  if (t && p) settleMeet(w, p, t);
}
/** The tallies of the meetings going on now, for a save made in the middle of them (src/sim/save.ts). */
export const pendingMeets = (w: World): Tally[] => mustersOf(w).map((m) => tallyOf(w, m)).filter((t): t is Tally => !!t);
/** A game saved in the middle of a meeting is loaded: its tallies are settled at once. Whoever stood then lived to tell. */
export function settlePending(w: World, list: readonly Tally[]): void {
  for (const t of list) { const p = partyOf(w.overworld, t.id); if (p) settleMeet(w, p, t); }
}
/** A saved tally, whole (a save that was edited, or cut short: src/sim/save.ts). */
export function cleanTallies(x: unknown): Tally[] {
  const fin = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0;
  if (!Array.isArray(x)) return [];
  const out: Tally[] = [];
  for (const t of x.slice(0, MUSTER.most) as Partial<Tally>[]) {
    if (!t || typeof t !== 'object' || !fin(t.id) || !fin(t.stood) || !fin(t.alive) || !fin(t.each) || !fin(t.took)) continue;
    const host = Array.isArray(t.host) && t.host.length === 2 && t.host.every(fin) ? ([t.host[0], t.host[1]] as [number, number]) : undefined;
    out.push({ id: t.id, stood: Math.min(64, t.stood), alive: Math.min(t.stood, t.alive), each: Math.min(1e4, t.each), took: Math.min(1e7, t.took), fought: !!t.fought, ...(host ? { host } : {}), ...(t.noLead === true ? { noLead: true as const } : {}) });
  }
  return out;
}
