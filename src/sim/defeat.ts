// LOSING TO PEOPLE (Phase 4 of the overworld, piece 6; the plan is docs/OVERWORLD_PHASE4.md).
//
// When the whole party falls to PEOPLE of the world (a party of the roads, or a place's own), on the land or in a
// place, it is not an ordinary death. THE ONE WHO WON CHOOSES (`choose`): a party with no named leader by its kind's
// row (DEFEAT.rows, the dice of the world's seed); a named person by a sum of his own temper.
//
// - **ROBBED** (a band): the gems go into the camp's chest, the pack (on Hard, what you wore and held too) into the
//   camp's keeping (`Camp.yours`): real goods, laid on the ground when the camp is broken. You wake in your bed.
// - **IMPRISONED** (the law: a patrol, a host, a caravan's owners, a town's watch): a cell in the Town Hall of the
//   law's place. Pay, serve the days, or break out.
// - **FORCED LABOUR** (a band): held in the camp. Work the days, slip away, or be bought out by your steward.
// - **EXPERIMENTED ON** (one of a school): you wake at its place days later, marked: people trust you less a while.
// - **RESCUED**: a hired fighter who walks with you, or one who cares for you and lives near, carries you out.
//   Nothing is lost, and the debt is remembered (`Cast.owed`: what Phase 5 will pull on).
// - **LEFT FOR DEAD** (the ruthless): your purse is his, and the death is an ordinary one (on Hardcore, a true one).
//
// THE GUARANTEE (a health test): from every captivity a party that presses nothing is free within six days
// (`Held.until`, never more than DEFEAT.most days on), with what was kept for it; nobody is taken twice in a day.
//
// Captivity is plain JSON with the world's people (`Cast.held`). THE LAYER (rule A5): people.

import { PLAYER, TILE } from '../data/balance';
import { DEFEAT, DEFEAT_LINES, OUTCOME_NAMES, type Outcome } from '../data/defeat';
import { PRESENCE, ROOMS } from '../data/rooms';
import { passTime } from './calendar';
import { fullName, personOf, type Cast, type Person } from './cast';
import { dist } from './core';
import { spawnEnemy } from './enemies';
import { refreshMaxHp } from './gear';
import { followers, handView, stewardAt, storeOf } from './hire';
import { noteMusters } from './muster';
import { campName } from './outlaw';
import { roadsFrom, settlementAt, type Overworld, type Settlement } from './overworld';
import { pillarsNow } from './pillars';
import { bodies, seenOf } from './presence';
import { wakeInBed } from './rest';
import { ownerOf, partyOf } from './roads';
import { partyWords } from './roadwords';
import { roomsAt } from './rooms';
import { schoolOfPerson } from './schools';
import { leaveSiege } from './siege';
import { clearPrice, lawName, lawOf, priceBy, setPrice } from './wanted';
import { clearMoment, enterPlace, loadFloor } from './world';
import type { Item, Player, World } from './types';

export interface Winner { party?: number; who?: string }
/** A captivity: where, from when until when, and what is kept for each of the party (by player). */
export interface Held { k: 'cell' | 'labour'; node: number; since: number; until: number; goods: Record<number, { gems: number; pack: Record<string, number> }>; out?: true; tried?: number }
export interface Owed { id?: number; hand?: number; name: string; day: number }

const mix = (a: number, b: number): number => { let x = (Math.imul(a ^ 0x9e3779b1, 0x85ebca6b) ^ Math.imul(b + 0x7f4a7c15, 0xc2b2ae35)) >>> 0; x ^= x >>> 15; x = Math.imul(x, 0x2c1b3c6d) >>> 0; return (x ^ (x >>> 12)) >>> 0; };
const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
const roll = (o: Overworld, k: number, n: number): number => mix(mix(o.seed ^ 0xdefea7, Math.floor(o.day)), k) % Math.max(1, n);
const between = (o: Overworld, k: number, [a, b]: [number, number]): number => a + roll(o, k, b - a + 1);
const placeName = (o: Overworld, node: number): string => settlementAt(o, node)?.name ?? (o.nodes[node]?.camp ? campName(o.nodes[node]) : `the ${o.nodes[node]?.name ?? 'wilds'}`);
const nodeHere = (w: World): number => (w.loc.kind === 'overworld' ? w.loc.nodeId : w.loc.kind === 'land' ? w.loc.near : w.loc.kind === 'room' ? w.loc.node : -1);

export const heldOf = (o: Overworld): Held | undefined => o.cast?.held;
/** The mark a school left on the party: how much less people trust it, while it lasts (0: none). */
export const markTrust = (o: Overworld): number => (o.cast?.mark && o.day < o.cast.mark.until ? DEFEAT.experiment.trust : 0);
export const markDays = (o: Overworld): number => (o.cast?.mark && o.day < o.cast.mark.until ? Math.ceil(o.cast.mark.until - o.day) : 0);
/** Does the party owe this person its life? */
export const owes = (o: Overworld, id: number): boolean => !!o.cast?.owed?.some((x) => x.id === id);

// ------------------------------------------------------------------ who won, and what he does
/** The one the party fell to: the last blow's, or the nearest of the people who fought it. Null: it did not fall to people. */
export function winnerOf(w: World): Winner | null {
  if (w.fellTo) return w.fellTo;
  let best: Winner | null = null, bd = DEFEAT.near * TILE;
  for (const e of w.enemies) {
    if (e.dead || e.cart || e.peace || e.runs || (e.party === undefined && e.who === undefined)) continue;
    for (const p of w.players) { const d = dist(e.x, e.y, p.deathX ?? p.x, p.deathY ?? p.y); if (d < bd) { bd = d; best = e.party !== undefined ? { party: e.party } : { who: e.who }; } }
  }
  return best;
}
/** The settlement whose Hall holds a cell for this law: the place itself, or the nearest of the same law that has a Hall. */
function cellFor(o: Overworld, s: Settlement | undefined): Settlement | undefined {
  if (!s) return undefined;
  if (roomsAt(o, s.node).includes('hall')) return s;
  const law = lawOf(o, s), at = o.nodes[s.node];
  return o.settlements.filter((x) => { const l = lawOf(o, x); return l.kind === law.kind && l.id === law.id && roomsAt(o, x.node).includes('hall'); })
    .sort((a, b) => Math.hypot(o.nodes[a.node].x - at.x, o.nodes[a.node].y - at.y) - Math.hypot(o.nodes[b.node].x - at.x, o.nodes[b.node].y - at.y))[0];
}
/** One who cares, near where the party fell: a fighter of its own who walks with it, or a person who likes or trusts it and lives within a road. */
export function rescuerOf(w: World): Owed | null {
  const o = w.overworld, c = o.cast, at = nodeHere(w);
  if (!c) return null;
  const hand = followers(o).find((h) => !h.hurt);
  if (hand) return { hand: hand.id, name: handView(w, hand).name, day: Math.floor(o.day) };
  const R = DEFEAT.rescue, near = new Set<number>([at]);
  if (R.roads >= 1 && o.nodes[at]) for (const n of roadsFrom(o, at)) near.add(n);
  const who = c.people.filter((p) => near.has(p.node) && p.mind && (p.mind.aff >= R.aff || p.mind.trust >= R.trust)).sort((a, b) => (b.mind!.aff + b.mind!.trust) - (a.mind!.aff + a.mind!.trust) || a.id - b.id)[0];
  return who ? { id: who.id, name: fullName(who), day: Math.floor(o.day) } : null;
}
/**
 * WHAT THE ONE WHO WON DOES WITH THE PARTY, and where (null: nothing of this file's; the death is an ordinary one).
 * A party by its kind's row and the dice; a named person by the sum of his temper; a row that cannot be done here
 * (no camp to carry you to, no Hall with a cell) is left out.
 */
export function choose(w: World, win: Winner): { what: Outcome; node: number; who: string } | null {
  const o = w.overworld, c = o.cast, here = nodeHere(w);
  if (!c || here < 0 || w.test) return null;
  if (c.taken !== undefined && o.day - c.taken < DEFEAT.grace) return null; // (nobody is taken twice in a day)
  if (win.party !== undefined) {
    const p = partyOf(o, win.party);
    if (!p) return null;
    const camp = o.nodes[p.from]?.camp && !o.nodes[p.from].camp!.own ? p.from : -1, hall = cellFor(o, ownerOf(o, p));
    const row = Object.entries(DEFEAT.rows[p.kind] ?? {}).filter(([k]) => (k === 'robbed' || k === 'labour' ? camp >= 0 : k === 'cell' ? !!hall : true)) as [Outcome, number][];
    const sum = row.reduce((n, x) => n + x[1], 0);
    if (sum <= 0) return null;
    let at = roll(o, win.party * 13 + 1, sum), what: Outcome = row[0][0];
    for (const [k, n] of row) { if (at < n) { what = k; break; } at -= n; }
    return { what, node: what === 'cell' ? hall!.node : what === 'execute' ? here : camp, who: cap(partyWords(o, p)) };
  }
  if (win.who === undefined) return null;
  const town = settlementAt(o, here), hall = cellFor(o, town), seen = seenOf(o, win.who), name = seen ? seen.name : 'One of the place';
  const q: Person | undefined = win.who[0] === 'p' ? personOf(c, Number(win.who.slice(1))) : undefined;
  if (!q) return hall ? { what: 'cell', node: hall.node, who: name } : null;
  const P = DEFEAT.person, sc = schoolOfPerson(c, q), [honor, , bold, cunning] = [q.sl[0] ?? 0, q.sl[1] ?? 0, q.sl[2] ?? 0, q.sl[3] ?? 0];
  const sums: [Outcome, number][] = [['execute', P.execute.base + P.execute.honor * honor + P.execute.bold * bold]];
  if (hall) sums.push(['cell', P.cell.base + P.cell.honor * honor]);
  if (sc) sums.push(['experiment', P.experiment.base + P.experiment.cunning * cunning]);
  sums.sort((a, b) => b[1] - a[1]);
  // (one whose temper is against killing, where there is no cell and no school to carry you to: an ordinary fall, the purse kept)
  if (sums[0][0] === 'execute' && sums[0][1] <= 0) return null;
  const what = sums[0][0];
  return { what, node: what === 'cell' ? hall!.node : what === 'experiment' ? sc!.node : here, who: name };
}

/** One outcome, asked for outright (the watch's challenge answered with "the cell"; a scene of the test room): where it would be done. */
function forced(w: World, win: Winner, what: Outcome): { what: Outcome; node: number; who: string } {
  const o = w.overworld, p = win.party !== undefined ? partyOf(o, win.party) : undefined, here = nodeHere(w);
  const camp = p && o.nodes[p.from]?.camp ? p.from : -1, hall = cellFor(o, p ? ownerOf(o, p) ?? settlementAt(o, here) : settlementAt(o, here));
  const who = p ? cap(partyWords(o, p)) : win.who ? seenOf(o, win.who)?.name ?? 'The watch' : 'The watch';
  return { what, node: what === 'cell' ? hall?.node ?? -1 : what === 'robbed' || what === 'labour' ? camp : here, who };
}

/** Is there a cell this one could take the party to (the watch's challenge offers it only then)? */
export const cellNear = (w: World, win: Winner): boolean => !w.overworld.cast?.held && forced(w, win, 'cell').node >= 0;

// ------------------------------------------------------------------ doing it
/** The fallen stand again, whole (as after any death that is not the end). */
function rise(w: World): void {
  noteMusters(w); // (each meeting on the road is settled before the party is carried off)
  leaveSiege(w);
  for (const p of w.players) { refreshMaxHp(p); p.dead = false; p.hp = p.maxHp; p.invuln = PLAYER.respawnInvuln; p.boostStacks = 0; p.boostT = 0; p.menu = null; clearMoment(p); }
  w.deathT = 0;
  delete w.fellTo;
  w.projectiles = []; w.shockwaves = []; w.zones = []; w.beams = [];
}
const tell = (w: World, what: Outcome, who: string, node: number): void => {
  const text = DEFEAT_LINES[what].split('{who}').join(who).split('{place}').join(placeName(w.overworld, node));
  w.events.push({ type: 'siege', what: what === 'rescued' ? 'held' : 'lost', title: OUTCOME_NAMES[what], sub: text }, { type: 'notice', text, color: what === 'rescued' ? 0x8affc8 : 0xff9a7a }, { type: 'save' });
};
/** What the party carried is taken from it: its gems and packs, by player. */
function strip(w: World): Held['goods'] {
  const goods: Held['goods'] = {};
  for (const p of w.players) { goods[p.id] = { gems: p.gems, pack: p.pack }; p.gems = 0; p.pack = {}; }
  return goods;
}
function giveBack(w: World, goods: Held['goods']): void {
  for (const p of w.players) { const g = goods[p.id]; if (!g) continue; p.gems += g.gems; for (const [k, n] of Object.entries(g.pack)) p.pack[k] = (p.pack[k] ?? 0) + n; }
}
/** A band carries off what the party had: gems into its camp's chest, the rest into the camp's keeping, to lie where it stood when it is broken. */
function toCamp(w: World, node: number, goods: Held['goods'], gear: boolean): void {
  const camp = w.overworld.nodes[node]?.camp;
  if (!camp) return;
  const chest = (camp.chest ??= [0, 0, 0, 0, 0]), yours = (camp.yours ??= {});
  for (const g of Object.values(goods)) {
    chest[4] = (chest[4] ?? 0) + g.gems;
    for (const [k, n] of Object.entries(g.pack)) if (n > 0) (yours.pack ??= {})[k] = (yours.pack![k] ?? 0) + n;
  }
  if (gear) for (const p of w.players) {
    const all: Item[] = [...p.spares, p.boots, p.robe, p.offhand, p.weapon].filter((x): x is NonNullable<typeof x> => !!x) as Item[];
    (yours.items ??= []).push(...all);
    p.weapon = null; p.offhand = null; p.robe = null; p.boots = null; p.spares = [];
    refreshMaxHp(p);
  }
  if (yours.items && yours.items.length > DEFEAT.yours) yours.items = yours.items.slice(-DEFEAT.yours);
  if (!yours.pack && !yours.items?.length) delete camp.yours;
}
/** The party is put where its captivity is kept: the Hall's cell, or the camp's safehouse. */
function putIn(w: World, h: Held): void {
  const room = h.k === 'cell' ? 'hall' : 'safehouse';
  if (!(w.loc.kind === 'room' && w.loc.node === h.node && w.loc.room === room)) loadFloor(w, { kind: 'room', node: h.node, room });
  const def = ROOMS[room], f = w.floor, [tx, ty] = def.cell ?? [Math.floor(def.w / 2), Math.floor(def.h / 2)];
  w.players.forEach((p, i) => { p.x = (f.ox + tx + 0.5) * TILE + i * 26; p.y = (f.oy + ty + 0.5) * TILE; p.menu = { kind: 'held', propId: -1 }; });
}
/**
 * THE PARTY HAS FALLEN TO PEOPLE (src/sim/sim.ts asks, before a death is paid for). True: it was this file's, and the
 * party lives. False: an ordinary death follows (and one left for dead has lost its purse).
 */
export function takenBy(w: World, win: Winner, force?: Outcome): boolean {
  const o = w.overworld, c = o.cast;
  if (!c) return false;
  // (felled while breaking out of the cell: back on the straw, the days as they were)
  if (c.held?.out) { delete c.held.out; rise(w); putIn(w, c.held); w.events.push({ type: 'notice', text: 'They drag you back to the cell.', color: 0xff9a7a }); return true; }
  if (c.held) return false;
  const done = force ? forced(w, win, force) : choose(w, win);
  if (!done || done.node < 0) return false;
  const rescuer = force ? null : rescuerOf(w), day = Math.round(o.day * 100) / 100;
  c.taken = day;
  if (rescuer && done.what !== 'cell') {
    // (the law's cell is no place to be carried out of: the rest are)
    rise(w);
    (c.owed ??= []).push(rescuer);
    while (c.owed.length > DEFEAT.rescue.owed) c.owed.shift();
    const who = rescuer.id !== undefined ? personOf(c, rescuer.id) : undefined;
    if (who) { passTime(w, 1, who.node); enterPlace(w, who.node, 'building'); } else wakeInBed(w);
    tell(w, 'rescued', rescuer.name, nodeHere(w));
    return true;
  }
  const { what, node, who } = done;
  if (what === 'execute') {
    for (const p of w.players) p.gems = 0;
    w.events.push({ type: 'notice', text: DEFEAT_LINES.execute.split('{who}').join(who), color: 0xff6a5a });
    return false;
  }
  rise(w);
  if (what === 'robbed') {
    toCamp(w, node, strip(w), !w.run.ascended && w.run.difficulty === 'hard');
    wakeInBed(w);
  } else if (what === 'experiment') {
    passTime(w, DEFEAT.experiment.days, node);
    c.mark = { sc: node, until: o.day + DEFEAT.experiment.mark };
    enterPlace(w, node, 'building');
  } else {
    const cell = what === 'cell', days = Math.min(DEFEAT.most, between(o, 7, cell ? DEFEAT.cell.days : DEFEAT.labour.days));
    const goods = strip(w);
    if (!cell) toCamp(w, node, goods, false);
    else {
      // (the days settle only what the purse could not: a cell is never the cheap way to clear a great price)
      const s = settlementAt(o, node), law = s ? lawOf(o, s) : undefined;
      let owe = law ? priceBy(o, law) : 0, took = 0;
      for (const g of Object.values(goods)) { const n = Math.min(g.gems, owe); g.gems -= n; owe -= n; took += n; }
      if (law && took > 0) { clearPrice(o, law); setPrice(o, law, owe); // (setPrice adds: the price is set down, then what is left of it put back)
        w.events.push({ type: 'notice', text: `The Hall takes ${took} gems of the price on your head from your purse.`, color: 0xffd23e }); }
    }
    c.held = { k: cell ? 'cell' : 'labour', node, since: day, until: day + days, goods: cell ? goods : {} };
    putIn(w, c.held);
  }
  tell(w, what, who, node);
  return true;
}

// ------------------------------------------------------------------ in captivity
/** What it costs to be let out now: so much a day still to serve. */
export const heldPrice = (o: Overworld, h: Held): number => Math.max(1, Math.ceil(Math.max(0, h.until - o.day))) * (h.k === 'cell' ? DEFEAT.cell.price : DEFEAT.labour.buy);
const heldGems = (h: Held): number => Object.values(h.goods).reduce((n, g) => n + g.gems, 0);
/** The gems your steward at home can buy you out with (the home's strongroom): 0 with no steward. */
function stewardGems(o: Overworld): number {
  const home = settlementAt(o, o.home);
  return home && stewardAt(o, home.id) ? Math.floor(storeOf(o, home.id)?.gems ?? 0) : 0;
}
export const slipChance = (w: World): number => Math.min(90, DEFEAT.labour.slip.base + DEFEAT.labour.slip.per * pillarsNow(w.run).per);
/** The party walks free: out of the Hall with what was kept for it, the law satisfied; or out of the camp, to the nearest place with people. */
function release(w: World, how: string): void {
  const o = w.overworld, c = o.cast, h = c?.held;
  if (!c || !h) return;
  delete c.held;
  for (const p of w.players) if (p.menu?.kind === 'held') p.menu = null;
  if (h.k === 'cell') {
    const s = settlementAt(o, h.node);
    giveBack(w, h.goods);
    if (s && !h.out) clearPrice(o, lawOf(o, s));
    if (!(w.loc.kind === 'overworld' && w.loc.nodeId === h.node)) enterPlace(w, h.node, 'building');
  } else {
    const at = o.nodes[h.node], to = [...o.settlements].sort((a, b) => Math.hypot(o.nodes[a.node].x - at.x, o.nodes[a.node].y - at.y) - Math.hypot(o.nodes[b.node].x - at.x, o.nodes[b.node].y - at.y))[0];
    enterPlace(w, to ? to.node : o.home, 'building');
  }
  w.events.push({ type: 'notice', text: how, color: 0x8affc8 }, { type: 'save' });
}
/** One of the held party's choices (the screen's buttons). */
export function heldChoice(w: World, p: Player, what: string): void {
  const o = w.overworld, c = o.cast, h = c?.held;
  if (!c || !h || h.out) return;
  const deny = (): void => { w.events.push({ type: 'sound', name: 'deny' }); };
  const left = Math.max(0, h.until - o.day);
  if (what === 'serve') {
    // (the days are lived by the world: a host at a gate can cut them short, and then they are asked again)
    passTime(w, left, h.node);
    if (c.held && o.day >= h.until - 0.001) release(w, h.k === 'cell' ? 'Your days are served. They give you back what was yours, and the door.' : 'The work is done. They walk you to the road, and you make for the nearest roofs.');
    else if (c.held) putIn(w, c.held);
    return;
  }
  if (what === 'pay') {
    const price = heldPrice(o, h);
    if (h.k === 'cell') {
      if (heldGems(h) < price) { deny(); return; }
      let owed = price;
      for (const g of Object.values(h.goods)) { const n = Math.min(g.gems, owed); g.gems -= n; owed -= n; }
      release(w, `${price} gems from your purse, and the door is opened. The rest is given back.`);
    } else {
      const home = settlementAt(o, o.home), store = home ? storeOf(o, home.id) : undefined;
      if (!store || stewardGems(o) < price) { deny(); return; }
      store.gems = (store.gems ?? 0) - price;
      release(w, `Your steward sends ${price} gems from the strongroom. They let you go.`);
    }
    return;
  }
  if (what === 'slip' && h.k === 'labour') {
    if (h.tried !== undefined && Math.floor(h.tried) === Math.floor(o.day)) { deny(); return; }
    h.tried = o.day;
    if (roll(o, 31 + p.id, 100) < slipChance(w)) { release(w, 'In the dark before morning you are over the fence and gone.'); return; }
    h.until = Math.min(h.since + DEFEAT.most, h.until + DEFEAT.labour.slip.fail);
    w.events.push({ type: 'notice', text: 'They catch you at the fence. A day more.', color: 0xff9a7a }, { type: 'sound', name: 'deny' });
    return;
  }
  if (what === 'break' && h.k === 'cell') {
    // THE BREAKOUT: the door is forced. Whoever of the Hall fights draws steel; with nobody there, the gaoler's two.
    h.out = true;
    for (const q of w.players) if (q.menu?.kind === 'held') q.menu = null;
    const s = settlementAt(o, h.node);
    if (s) setPrice(o, lawOf(o, s), DEFEAT.cell.breakout); // (setPrice adds to what the law already had)
    let up = 0;
    for (const e of bodies(w)) if (seenOf(o, e.who!)?.fights) { delete e.peace; e.angry = true; up++; }
    const f = w.floor, door = f.props.find((q) => q.kind === 'door');
    for (let i = up; i < 2; i++) { const e = spawnEnemy(w, 'guard', (door?.x ?? f.spawn.x) + (i ? 40 : -40), (door?.y ?? f.spawn.y) - TILE * 2, s ? PRESENCE.guardLevel[Math.min(s.tier, PRESENCE.guardLevel.length - 1)] : Math.max(1, p.level)); e.angry = true; }
    w.events.push({ type: 'notice', text: `You force the cell's door. The Hall's guards draw steel: reach the south door. (${s ? cap(lawName(o, lawOf(o, s))) : 'The law'} puts ${DEFEAT.cell.breakout} gems more on your head.)`, color: 0xff6a5a }, { type: 'sound', name: 'bossRoom' });
    return;
  }
  deny();
}
/** The captivity's screen: where, how long yet, and what can be done. Null: the party is free (or is breaking out). */
export function heldView(w: World): { title: string; lines: string[]; rows: { id: string; label: string; hint: string; off?: boolean }[] } | null {
  const o = w.overworld, h = heldOf(o);
  if (!h || h.out) return null;
  const left = Math.max(0, h.until - o.day), days = Math.max(1, Math.ceil(left)), d = `${days} ${days === 1 ? 'day' : 'days'}`, price = heldPrice(o, h), place = placeName(o, h.node);
  if (h.k === 'cell') return {
    title: `HELD IN THE CELL OF ${place.toUpperCase()}`,
    lines: [`You are held for ${d} more. What you carried (${heldGems(h)} gems, and your pack) is in the Hall's chest, and is given back when you leave.`, 'Do nothing, and the days pass by themselves: the door opens at the end of them.'],
    rows: [
      { id: 'serve', label: `SERVE THE ${days === 1 ? 'DAY' : 'DAYS'}`, hint: `${cap(d)} go by at once. The price on your head here is settled.` },
      { id: 'pay', label: `PAY ${price} GEMS`, hint: heldGems(h) >= price ? 'From your purse in the chest. You walk out now.' : `Your purse holds ${heldGems(h)} gems.`, off: heldGems(h) < price },
      { id: 'break', label: 'BREAK OUT', hint: `A fight with the Hall's guards, to the south door. ${DEFEAT.cell.breakout} gems more on your head here.` },
    ],
  };
  const tried = h.tried !== undefined && Math.floor(h.tried) === Math.floor(o.day), gems = stewardGems(o);
  return {
    title: `FORCED LABOUR: ${place.toUpperCase()}`,
    lines: [`They work you for ${d} more. What you carried is in their chest: break the camp, and it lies there.`, 'Do nothing, and the days pass by themselves: they turn you out at the end of them.'],
    rows: [
      { id: 'serve', label: `WORK THE ${days === 1 ? 'DAY' : 'DAYS'}`, hint: `${cap(d)} go by at once. They walk you to the road.` },
      { id: 'slip', label: 'SLIP AWAY', hint: tried ? 'Not again today: they are watching.' : `${slipChance(w)} chances in 100 (your Perception). Caught, it is a day more.`, off: tried },
      { id: 'pay', label: `BE BOUGHT OUT: ${price} GEMS`, hint: gems >= price ? 'Your steward sends it from the strongroom at home.' : gems > 0 ? `Your strongroom at home holds ${gems} gems.` : 'Only a steward at home, with gems in the strongroom, can send it.', off: gems < price },
    ],
  };
}
/**
 * EACH STEP: a held party is kept where it is held (a loaded game finds it there), its screen up; its days run out by
 * themselves; one that broke out of the Hall and is through its door is free, with its goods and a higher price.
 */
export function stepDefeat(w: World): void {
  const o = w.overworld, c = o.cast, h = c?.held;
  if (!c || !h || w.status !== 'playing' || w.players.every((p) => p.dead)) return;
  if (w.loc.kind === 'tower' || w.loc.kind === 'heaven' || (w.test && !w.testPeople)) return;
  const room = h.k === 'cell' ? 'hall' : 'safehouse', inside = w.loc.kind === 'room' && w.loc.node === h.node && w.loc.room === room;
  if (h.k === 'labour' && !o.nodes[h.node]?.camp) { release(w, 'The camp is broken, and nobody keeps you. You make for the nearest roofs.'); return; }
  if (h.out) { if (!inside) release(w, 'You are out, with what was yours from the chest. They will not forget it.'); return; }
  if (o.day >= h.until) { release(w, h.k === 'cell' ? 'Your days are served. They give you back what was yours, and the door.' : 'The work is done. They walk you to the road, and you make for the nearest roofs.'); return; }
  if (!inside) { putIn(w, h); return; }
  for (const p of w.players) if (!p.dead && p.menu?.kind !== 'held') p.menu = { kind: 'held', propId: -1 };
}

/** A loaded world's captivity, debts and mark are made sound. */
export function cleanDefeat(o: Overworld): void {
  const c = o.cast as (Cast & { held?: unknown; owed?: unknown; mark?: unknown; taken?: unknown }) | undefined;
  if (!c) return;
  const num = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);
  const h = c.held as Held | undefined;
  if (h && typeof h === 'object' && (h.k === 'cell' || h.k === 'labour') && num(h.node) && o.nodes[h.node] && num(h.since) && num(h.until) && h.goods && typeof h.goods === 'object') {
    h.since = Math.min(h.since, o.day);
    h.until = Math.min(h.until, h.since + DEFEAT.most, o.day + DEFEAT.most);
    const goods: Held['goods'] = {};
    for (const [k, g] of Object.entries(h.goods)) if (g && typeof g === 'object') { const pack: Record<string, number> = {}; for (const [m, n] of Object.entries(g.pack ?? {})) if (num(n) && n > 0) pack[m] = Math.floor(n); goods[Number(k)] = { gems: num(g.gems) ? Math.max(0, Math.floor(g.gems)) : 0, pack }; }
    c.held = { k: h.k, node: h.node, since: h.since, until: h.until, goods }; // (one that was breaking out wakes back on the straw)
  } else delete c.held;
  if (Array.isArray(c.owed)) { c.owed = (c.owed as Owed[]).filter((x) => x && typeof x.name === 'string' && num(x.day)).slice(-DEFEAT.rescue.owed); if (!(c.owed as Owed[]).length) delete c.owed; } else delete c.owed;
  const m = c.mark as { sc: number; until: number } | undefined;
  if (!(m && num(m.sc) && num(m.until) && m.until > o.day)) delete c.mark;
  if (!num(c.taken)) delete c.taken;
  for (const n of o.nodes) {
    const y = n.camp?.yours as { pack?: Record<string, number>; items?: Item[] } | undefined;
    if (!n.camp || y === undefined) continue;
    const pack: Record<string, number> = {};
    for (const [k, v] of Object.entries(y?.pack ?? {})) if (num(v) && v > 0) pack[k] = Math.floor(v);
    const items = (Array.isArray(y?.items) ? y!.items! : []).filter((x) => x && typeof x === 'object' && num((x as { durability?: number }).durability) && num((x as { id?: number }).id)).slice(-DEFEAT.yours);
    if (Object.keys(pack).length || items.length) n.camp.yours = { ...(Object.keys(pack).length ? { pack } : {}), ...(items.length ? { items } : {}) }; else delete n.camp.yours;
  }
}
