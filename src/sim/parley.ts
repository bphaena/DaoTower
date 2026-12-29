// WORDS IN A FIGHT (Phase 4 of the overworld, piece 6; the plan is docs/OVERWORLD_PHASE4.md).
//
// - WHO CAN BE SPOKEN TO: the one who speaks for a party of the roads that has drawn steel on you (its leader; with
//   none, its first fighter), and any of a place's own people who fights you. Never a beast, never one of the Tower's.
// - **V** WITHIN SIX TILES (the owner, archive N149) FREEZES EVERYTHING (`World.parley`: while it is set the world
//   does not step) and opens the strip: TAUNT, OFFER MERCY, DEMAND SURRENDER, STRIKE. Each is a sum (`weigh`) of your
//   Presence, how the fight stands (the share of his side that is down, the share of his health that is gone), the
//   levels between you, the fear of you as far as word has gone, and his boldness, with the dice of the world's seed.
//   The strip says how each stands before you say it, and names the heaviest thing for and against: only ever a term
//   the sum weighed. ONCE A PARTY BY YOU; and ONCE BY HIM: when its speaker is first under half his health, or half
//   his side is down, HE calls the halt, and what he offers follows his temper (the bold offer nothing).
// - A WATCH THAT ANSWERS IN A TOWN opens with the sergeant's challenge on the same strip: the cell, the price, or steel.
// - A band's toll and a patrol's demand are asked on the same panel (`faceDown`: a third answer, with no steel drawn).
//
// What it changes goes through the meeting's rules (`yieldMeet`, `drawSteel`: src/sim/roads.ts), the place's people
// (`calmPlace`: src/sim/presence.ts), the household (`recruit`: src/sim/hire.ts) and the law (src/sim/wanted.ts).
// Nothing of it is saved. THE LAYER (rule A5): people. The numbers: PARLEY in src/data/parley.ts.

import { TILE } from '../data/balance';
import { PARLEY, PARLEY_LINES, type Temper } from '../data/parley';
import { personOf } from './cast';
import { dist } from './core';
import { cellNear, heldOf, takenBy } from './defeat';
import { followMost, followers, recruit } from './hire';
import { settlementAt } from './overworld';
import { mark, pillarsNow } from './pillars';
import { bodies, calmPlace, seenOf } from './presence';
import { askedOf, asking, drawSteel, musterOf, mustersOf, partyOf, peopleOf, yieldMeet } from './roads';
import { partyWords } from './roadwords';
import { clearPrice, lawName, lawOf, priceAt } from './wanted';
import type { Enemy, InputCmd, Muster, Player, World } from './types';

export type Said = 'taunt' | 'mercy' | 'surrender' | 'face';
export interface Parley {
  foe: number; // the body that speaks
  party?: number; who?: string; // ...for a party of the roads, or as one of a place's own
  mode: 'you' | 'halt' | 'challenge'; // you called out; he called the halt; the watch's challenge
  name: string; // who he is, as the strip names him
  opener: string; // what is said first
  offer?: 'yield' | 'purse' | 'none'; // a halt: what he offers
  price?: number; // a challenge: the price on your head here
  said?: { text: string; ok: boolean }; // what came of your answer
  t: number; // seconds until the strip closes, once something came of it
}
export interface ParleyRow { n: number; id: string; label: string; hint: string; off?: boolean }

const mix = (a: number, b: number): number => { let x = (Math.imul(a ^ 0x9e3779b1, 0x85ebca6b) ^ Math.imul(b + 0x7f4a7c15, 0xc2b2ae35)) >>> 0; x ^= x >>> 15; x = Math.imul(x, 0x2c1b3c6d) >>> 0; return (x ^ (x >>> 12)) >>> 0; };
const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
/** What has been said already, to a party or to a place's people (1: you called out; 2: he called the halt; 4: the watch challenged). Never saved. */
const SAID = new WeakMap<object, number>();
const has = (k: object | undefined, bit: number): boolean => !!k && ((SAID.get(k) ?? 0) & bit) !== 0;
const note = (k: object | undefined, bit: number): void => { if (k) SAID.set(k, (SAID.get(k) ?? 0) | bit); };

/** The day each party, or place, last gave a mark of Presence for words: one a day from each, however often it is met again. Never saved. */
const EARNED = new WeakMap<object, Map<string, number>>();
function earn(w: World, e: Enemy): void {
  const o = w.overworld, key = e.party !== undefined ? `p${e.party}` : `n${w.loc.kind === 'overworld' ? w.loc.nodeId : w.loc.kind === 'room' ? w.loc.node : -1}`;
  let days = EARNED.get(o);
  if (!days) EARNED.set(o, (days = new Map()));
  if (days.get(key) === Math.floor(o.day)) return;
  days.set(key, Math.floor(o.day));
  mark(w, 'pre', 1);
}

// ------------------------------------------------------------------ who speaks
/** The one who speaks for a party: its leader while he stands, else its first fighter. */
export function speakerOf(w: World, m: Muster): Enemy | undefined {
  const up = peopleOf(w, m).filter((e) => !e.runs).sort((a, b) => (a.slot ?? 99) - (b.slot ?? 99));
  return up[0];
}
/** Those of a place's own people who fight the party now. */
const fighting = (w: World): Enemy[] => bodies(w).filter((e) => !e.peace && e.angry && !e.runs && !e.spar);
/** The key the flags of a body are kept under: its party's meeting, or the map it stands on. */
const keyOf = (w: World, e: Enemy): object | undefined => (e.party !== undefined ? musterOf(w, e.party) : w.floor);
/** The one within reach of this player who can be spoken to in this fight (null: nobody, or he has been spoken to). */
export function voiceTo(w: World, p: Player): Enemy | null {
  if (w.parley || p.dead || w.loc.kind === 'tower' || w.spar) return null;
  let best: Enemy | null = null, bd = PARLEY.reach * TILE;
  const tryOne = (e: Enemy | undefined): void => { if (!e || has(keyOf(w, e), 1)) return; const d = dist(e.x, e.y, p.x, p.y); if (d <= bd) { bd = d; best = e; } };
  for (const m of mustersOf(w)) if (!m.peace && !m.broke) tryOne(speakerOf(w, m));
  for (const e of fighting(w)) tryOne(e);
  return best;
}
/** His temper: a named person's own, else his party's kind's. */
function temperOf(w: World, e: Enemy): Temper {
  const o = w.overworld;
  if (e.who?.[0] === 'p') { const q = o.cast ? personOf(o.cast, Number(e.who.slice(1))) : undefined; if (q) return { honor: q.sl[0] ?? 0, greed: q.sl[1] ?? 0, bold: q.sl[2] ?? 0 }; }
  const k = e.party !== undefined ? partyOf(o, e.party)?.kind : undefined;
  return (k && PARLEY.kinds[k]) || PARLEY.other;
}
const nameOf = (w: World, e: Enemy): string => {
  if (e.who) { const s = seenOf(w.overworld, e.who); return s ? `${s.name}, ${s.what}` : 'one of the place'; }
  const p = e.party !== undefined ? partyOf(w.overworld, e.party) : undefined;
  return p ? `the one who speaks for ${partyWords(w.overworld, p)}` : 'their leader';
};

// ------------------------------------------------------------------ the sum
export interface Weighed { sum: number; odds: string; for: string; against: string }
/** HOW A THING SAID STANDS: the sum, how it reads, and the heaviest term for and against (each a term the sum weighed). */
export function weigh(w: World, p: Player, e: Enemy, what: Said): Weighed {
  const o = w.overworld, W = PARLEY[what], t = temperOf(w, e), m = e.party !== undefined ? musterOf(w, e.party) : undefined;
  const down = m ? (m.stood > 0 ? m.fell / m.stood : 0) : 0, hurt = e.maxHp > 0 ? 1 - Math.max(0, e.hp) / e.maxHp : 0;
  const lv = Math.max(-PARLEY.level, Math.min(PARLEY.level, p.level - e.level)), fear = Math.max(0, Math.min(PARLEY.threat, o.cast?.you?.threat ?? 0));
  const terms: [string, number][] = [
    ['your Presence', W.presence * pillarsNow(w.run).pre],
    [m && m.fell > 0 ? `${m.fell} of his ${m.stood} are down` : 'none of his are down', W.down * down],
    [hurt > 0 ? 'he is hurt' : 'he is unhurt', W.hurt * hurt],
    [lv > 0 ? 'you are the stronger' : lv < 0 ? 'he is the stronger' : 'you are his match', W.level * lv],
    ['the fear of you', W.fear * fear],
    [t.bold > 0 ? 'he is bold' : 'he is not bold', W.bold * t.bold],
  ];
  const sum = Math.round(W.base + terms.reduce((n, x) => n + x[1], 0));
  const best = terms.filter((x) => x[1] > 0.5).sort((a, b) => b[1] - a[1])[0], worst = terms.filter((x) => x[1] < -0.5).sort((a, b) => a[1] - b[1])[0];
  return { sum, odds: PARLEY.odds.find(([n]) => sum >= n)![1], for: best?.[0] ?? '', against: worst?.[0] ?? '' };
}
/** The dice of a thing said: the same for the same fight on the same day (the world's seed). */
const dice = (w: World, e: Enemy, k: number): number => (mix(mix(w.overworld.seed ^ 0x9a41e, Math.floor(w.overworld.day * 4)), (e.party ?? e.id) * 7 + k) % (PARLEY.dice * 2 + 1)) - PARLEY.dice;
const works = (w: World, p: Player, e: Enemy, what: Said, k: number): boolean => weigh(w, p, e, what).sum + dice(w, e, k) >= PARLEY.pass;
const hintOf = (x: Weighed): string => `${cap(x.odds)}.${x.for ? ` For you: ${x.for}.` : ''}${x.against ? ` Against: ${x.against}.` : ''}`;

// ------------------------------------------------------------------ opening it
function open(w: World, e: Enemy, mode: Parley['mode'], opener: string, more: Partial<Parley> = {}): void {
  w.parley = { foe: e.id, ...(e.party !== undefined ? { party: e.party } : {}), ...(e.who !== undefined ? { who: e.who } : {}), mode, name: nameOf(w, e), opener, t: 0, ...more };
  for (const q of w.players) if (!q.dead) q.menu = { kind: 'parley', propId: -1 };
  w.events.push({ type: 'sound', name: 'menu' });
}
/** V: this player calls out to the one who can be spoken to. False: there is nobody. */
export function callOut(w: World, p: Player): boolean {
  const e = voiceTo(w, p);
  if (!e) return false;
  note(keyOf(w, e), 1);
  open(w, e, 'you', PARLEY_LINES.open);
  return true;
}
/**
 * EACH STEP OF A FIGHT: a speaker first under half his health, or with half his side down, calls the halt (once a
 * party); and the first of a place's watch to draw steel on one with a price on his head challenges him (once a
 * visit).
 */
export function watchParley(w: World): void {
  if (w.parley || w.spar || w.loc.kind === 'tower') return;
  const live = w.players.filter((q) => !q.dead);
  if (!live.length) return;
  const near = (e: Enemy): boolean => live.some((q) => dist(q.x, q.y, e.x, e.y) <= PARLEY.reach * 2 * TILE);
  for (const m of mustersOf(w)) {
    if (m.peace || m.broke || has(m, 2)) continue;
    const e = speakerOf(w, m);
    if (!e || !near(e)) continue;
    const half = e.hp <= e.maxHp * PARLEY.halt.hp, side = m.stood > 1 && m.fell >= m.stood * PARLEY.halt.side;
    if (!half && !side) continue;
    note(m, 2);
    const t = temperOf(w, e), offer: Parley['offer'] = t.bold >= 40 ? 'none' : t.greed >= 40 ? 'purse' : 'yield';
    open(w, e, 'halt', PARLEY_LINES.halt[offer], { offer });
    return;
  }
  const at = w.loc.kind === 'overworld' ? w.loc.nodeId : w.loc.kind === 'room' ? w.loc.node : -1, s = at >= 0 ? settlementAt(w.overworld, at) : undefined;
  const price = priceAt(w.overworld, s);
  if (!s || price <= 0 || has(w.floor, 4) || heldOf(w.overworld)) return; // (one in its cell, or breaking out of it, is not asked anything)
  const e = fighting(w).find((x) => seenOf(w.overworld, x.who!)?.fights && near(x));
  if (!e) return;
  note(w.floor, 4);
  open(w, e, 'challenge', PARLEY_LINES.challenge, { price });
}

// ------------------------------------------------------------------ the strip
const speaker = (w: World): Enemy | undefined => (w.parley ? w.enemies.find((e) => e.id === w.parley!.foe && !e.dead) : undefined);
/** What can be said now, each with how it stands. */
export function parleyRows(w: World, p: Player): ParleyRow[] {
  const s = w.parley, e = speaker(w);
  if (!s || !e || s.said) return [];
  const row = (n: number, id: string, label: string, what?: Said): ParleyRow => ({ n, id, label, hint: what ? hintOf(weigh(w, p, e, what)) : '' });
  if (s.mode === 'challenge') return [
    { n: 1, id: 'cell', label: 'YIELD: GO TO THE CELL', hint: 'You are held, and what you carry is kept for you.' },
    { n: 2, id: 'pay', label: `PAY THE PRICE: ${s.price} gems`, hint: p.gems >= (s.price ?? 0) ? 'It is paid, and they stand down.' : `You carry ${p.gems} gems.`, off: p.gems < (s.price ?? 0) },
    { n: 3, id: 'strike', label: 'STRIKE', hint: 'Words are done.' },
  ];
  if (s.mode === 'halt' && s.offer !== 'none') return [
    { n: 1, id: 'accept', label: s.offer === 'purse' ? 'TAKE THE PURSE, LET THEM GO' : 'LET THEM GO', hint: s.offer === 'purse' ? 'They throw down their purse and walk away.' : 'They walk away. It is over.' },
    { n: 2, id: 'strike', label: 'STRIKE', hint: 'You finish it.' },
  ];
  if (s.mode === 'halt') return [row(1, 'surrender', 'DEMAND SURRENDER', 'surrender'), { n: 2, id: 'strike', label: 'STRIKE', hint: 'You finish it.' }];
  return [row(1, 'taunt', 'TAUNT', 'taunt'), row(2, 'mercy', 'OFFER MERCY', 'mercy'), row(3, 'surrender', 'DEMAND SURRENDER', 'surrender'), { n: 4, id: 'strike', label: 'STRIKE', hint: 'Words are done.' }];
}
/** The strip, for the screen (null: nothing is being said). */
export function parleyView(w: World, p: Player): { title: string; name: string; opener: string; rows: ParleyRow[]; said: Parley['said'] } | null {
  const s = w.parley;
  if (!s) return null;
  return { title: s.mode === 'you' ? 'YOU CALL OUT' : s.mode === 'halt' ? 'HE CALLS THE HALT' : 'THE WATCH CHALLENGES YOU', name: cap(s.name), opener: s.opener, rows: parleyRows(w, p), said: s.said };
}

// ------------------------------------------------------------------ what comes of it
const end = (w: World, text: string, ok: boolean): void => { if (w.parley) { w.parley.said = { text, ok }; w.parley.t = PARLEY.shown; } w.events.push({ type: 'sound', name: ok ? 'buy' : 'deny' }); };
/** Those who fight beside the speaker. */
const sideOf = (w: World, e: Enemy): Enemy[] => (e.party !== undefined ? w.enemies.filter((x) => x.party === e.party && !x.dead && !x.cart) : fighting(w));
/** They give it up: a party walks away and does not turn on you again; a place's people put up their steel. */
function standDown(w: World, e: Enemy): void {
  const m = e.party !== undefined ? musterOf(w, e.party) : undefined;
  if (m) yieldMeet(w, m); else calmPlace(w);
}
/** A band throws down a share of the gems in its camp's chest: real gems, every one taken from somebody on the roads. */
function purse(w: World, p: Player, e: Enemy): number {
  const o = w.overworld, party = e.party !== undefined ? partyOf(o, e.party) : undefined, chest = party ? o.nodes[party.from]?.camp?.chest : undefined;
  const n = chest ? Math.floor((chest[4] ?? 0) * PARLEY.surrender.purse) : 0;
  if (!chest || n <= 0) return 0;
  chest[4] -= n; p.gems += n;
  return n;
}
/** One of your answers on the strip (`id`: a row of `parleyRows`). */
export function answer(w: World, p: Player, id: string): void {
  const s = w.parley, e = speaker(w);
  if (!s || s.said || !e || !parleyRows(w, p).some((r) => r.id === id && !r.off)) return;
  const L = PARLEY_LINES;
  if (id === 'strike') { end(w, L.strike, false); s.t = 0.6; return; }
  if (id === 'taunt') {
    if (!works(w, p, e, 'taunt', 1)) { end(w, L.taunt.no, false); return; }
    for (const x of sideOf(w, e)) x.stunT = Math.max(x.stunT ?? 0, x === e ? PARLEY.taunt.lead : PARLEY.taunt.stun);
    end(w, L.taunt.ok, true);
    return;
  }
  if (id === 'mercy') {
    const x = weigh(w, p, e, 'mercy');
    if (x.sum + dice(w, e, 2) < PARLEY.pass) { end(w, L.mercy.no, false); return; }
    standDown(w, e);
    earn(w, e);
    let text = L.mercy.ok;
    if (e.party !== undefined && x.sum >= PARLEY.mercy.recruit && followers(w.overworld).length < followMost(w)) { const name = recruit(w, mix(w.overworld.seed ^ 0x51ed, e.party * 131 + Math.floor(w.overworld.day))); if (name) text += ` ${L.recruit} (${name}: YOUR HOUSEHOLD, on the pause screen.)`; }
    end(w, text, true);
    return;
  }
  if (id === 'surrender') {
    if (!works(w, p, e, 'surrender', 3)) { end(w, L.surrender.no, false); return; }
    const n = purse(w, p, e);
    standDown(w, e);
    earn(w, e);
    end(w, `${L.surrender.ok}${n > 0 ? ` They throw down ${n} gems.` : ''}`, true);
    return;
  }
  if (id === 'accept') {
    const n = s.offer === 'purse' ? purse(w, p, e) : 0;
    standDown(w, e);
    end(w, n > 0 ? `They throw down ${n} gems, and go.` : 'They go.', true);
    return;
  }
  if (id === 'pay') {
    const at = w.loc.kind === 'overworld' ? w.loc.nodeId : w.loc.kind === 'room' ? w.loc.node : -1, town = settlementAt(w.overworld, at);
    if (!town || p.gems < (s.price ?? 0)) return;
    p.gems -= s.price ?? 0;
    clearPrice(w.overworld, lawOf(w.overworld, town));
    calmPlace(w);
    end(w, `You pay ${s.price} gems. ${cap(lawName(w.overworld, lawOf(w.overworld, town)))} has no more quarrel with you.`, true);
    return;
  }
  if (id === 'cell') {
    // (he takes you without the beating: src/sim/defeat.ts; with no cell of that law to take you to, the answer is not one)
    if (!cellNear(w, { who: e.who })) { w.events.push({ type: 'notice', text: 'There is no cell of this law near enough to take you to.', color: 0xff9a7a }, { type: 'sound', name: 'deny' }); return; }
    delete w.parley;
    for (const q of w.players) if (q.menu?.kind === 'parley') q.menu = null;
    calmPlace(w);
    takenBy(w, { who: e.who }, 'cell');
  }
}
/**
 * Asked for a toll or a price, with no steel drawn: you face them down. It works: they stand aside unpaid. It does
 * not: steel is drawn.
 */
export function faceDown(w: World, p: Player, m: Muster): void {
  const e = speakerOf(w, m);
  if (!e || !asking(w, m)) return;
  for (const q of w.players) if (q.menu?.kind === 'meet' && q.menu.party === m.party) q.menu = null;
  if (works(w, p, e, 'face', 4)) { yieldMeet(w, m); earn(w, e); w.events.push({ type: 'notice', text: PARLEY_LINES.face.ok, color: 0x8affc8 }, { type: 'sound', name: 'buy' }); }
  else drawSteel(w, m, PARLEY_LINES.face.no);
}
/** How facing them down stands, for the panel that asks (null: nobody asks). */
export function faceHint(w: World, p: Player, m: Muster): string | null {
  const e = speakerOf(w, m);
  return e && asking(w, m) && askedOf(w, m) >= 0 ? hintOf(weigh(w, p, e, 'face')) : null;
}

/** THE WORLD STANDS STILL WHILE WORDS ARE SAID: only the strip's answers are heard, and its clock runs. */
export function stepParley(w: World, inputs: Record<number, InputCmd>, dt: number): void {
  const s = w.parley;
  if (!s) return;
  const close = (): void => { delete w.parley; for (const q of w.players) if (q.menu?.kind === 'parley') q.menu = null; };
  if (!speaker(w) || w.players.every((q) => q.dead)) { close(); return; }
  if (s.said) { s.t -= dt; if (s.t <= 0) close(); return; }
  for (const p of w.players) for (const a of inputs[p.id]?.actions ?? []) {
    if (a.type === 'parley') { answer(w, p, a.id); if (!w.parley || w.parley.said) return; }
    if (a.type === 'closeMenu') { answer(w, p, 'strike'); return; } // (to turn from the strip is to let the steel speak)
  }
  for (const q of w.players) if (!q.dead && q.menu?.kind !== 'parley') q.menu = { kind: 'parley', propId: -1 };
}
