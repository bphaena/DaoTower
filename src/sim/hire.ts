// HANDS FOR HIRE (Phase 4 of the overworld, piece 4: docs/OVERWORLD_PHASE4.md). The party's household in a world:
// who it has hired, what each does, what they are paid, and what they keep for it.
//
// - A HAND IS ONE OF THE WORLD'S PEOPLE (`Hand`, src/sim/cast.ts; kept with the world's cast, `Cast.hands`): a
//   resident whose row has left his place's list while he serves, or a named person (a steward is always named: the
//   owner's trigger, archive N143). WHAT HE CAN BE HIRED AS IS A ROW OF `HIRES` (src/data/jobs.ts).
// - STAFF ADD, AND TAKE NOTHING AWAY (the plan's answer 5): nothing the party owned before stops paying because
//   nobody was hired. A FARMHAND cuts what is ripe in the party's plots and plants them again with what they bore;
//   a STALLKEEPER makes a stall take more of the trade; a STEWARD gathers every share that waits in his place into
//   the household's storeroom there (with no limit of seasons), pays the wages out of it, answers a kingdom's claim
//   by the party's standing word, and sends one line a season; a FIGHTER walks with the party.
// - WAGES: the first season's is paid at the hiring; then one each time a season turns, out of the storeroom's gems
//   first and then the party's purse. PAID, a hand grows more loyal; UNPAID, less. Under HANDS.leaves he leaves;
//   a GREEDY one under HANDS.robs may rob the storeroom (and a stall's takings) once and run DOWN A REAL ROAD, as a
//   party of the roads with the goods in a cart (`runaway`): catch him, and they are won back (`takeLoad`).
// - FIGHTERS FOLLOW (`standFollowers`): one, or two at Presence 4, on the land, into rooms and INTO THE TOWER, where
//   they count toward its three (src/sim/towerlaw.ts). Nothing of one is kept on a `Floor`: he is stood again
//   wherever the party is. He is as strong as the watch of the place that raised him, never as the party.
//
// A person changes only by src/sim/acts.ts (`takeOn`, `raise`, `letGo`, `sway`). THE LAYER (rule A5): people. It
// reads settlements, deeds and fields below it and calls their own functions; nothing below calls up, except through
// the two hooks it fills (`STALL` in src/sim/buildings.ts, `FOLLOW` in src/sim/towerlaw.ts).

import { TOWER } from '../data/balance';
import { BATTLE } from '../data/battle';
import { GOOD_THING } from '../data/economy';
import { CROPS, FARM } from '../data/farming';
import { HANDS, HIRES, HIRE_IDS, JOBS, JOB_IDS } from '../data/jobs';
import { PILLARS } from '../data/lines';
import { GOODS, GOOD_NAMES, YEAR_DAYS, type Good } from '../data/overworld';
import { RESOURCES } from '../data/resources';
import { PRESENCE } from '../data/rooms';
import { CHANGES, letGo, raise, sway, takeOn, takeOnNamed, takeOnStranger } from './acts';
import { launchHost } from './battle';
import { STALL, ownedSlot, waiting } from './buildings';
import { type Cast, type Hand, type Kept, folkView, fullName, personOf } from './cast';
import { seasonCount } from './clock';
import { blocked, newId } from './core';
import { plotView, reap, sow, winterAfter } from './farming';
import { answerClaim, dueOf } from './founding';
import { addToPack } from './inventory';
import { roomFor } from './market';
import { type Overworld, type Settlement, roadsOf, settlementAt, settlementOf } from './overworld';
import { sendParty } from './parties';
import { pillarsNow } from './pillars';
import { groundPurity } from './purity';
import { Rng } from './rng';
import { FOLLOW } from './towerlaw';
import type { Ally, Player, World } from './types';

const mix = (a: number, b: number): number => { let x = (Math.imul(a ^ 0x9e3779b1, 0x85ebca6b) ^ Math.imul(b + 0x7f4a7c15, 0xc2b2ae35)) >>> 0; x ^= x >>> 15; x = Math.imul(x, 0x2c1b3c6d) >>> 0; return (x ^ (x >>> 13)) >>> 0; };
const num = (n: number): string => String(Math.round(n));
const clampLoy = (n: number): number => Math.max(0, Math.min(100, Math.round(n)));

// ------------------------------------------------------------------ reading the household
/** The party's hands in this world. */
export const handsOf = (o: Overworld): Hand[] => o.cast?.hands ?? [];
export const handOf = (o: Overworld, id: number): Hand | undefined => handsOf(o).find((h) => h.id === id);
/** Is this named person one of the party's hands? */
export const handOfPerson = (o: Overworld, pid: number): Hand | undefined => handsOf(o).find((h) => h.pid === pid);
/** The household's storeroom in a settlement (what its hands keep there for the party), if there is one. */
export const storeOf = (o: Overworld, s: number): Kept | undefined => o.cast?.stores?.[s];
/** The party's steward in a settlement, if it has one. */
export const stewardAt = (o: Overworld, s: number): Hand | undefined => handsOf(o).find((h) => h.s === s && h.job === 'steward');
/** The plots the party has in a settlement: the yard of its house at home, and the field of a farm it owns there. */
export function plotsOf(s: Settlement): number[] {
  return [...(s.home ? Array.from({ length: FARM.yard }, (_, k) => k) : []), ...(ownedSlot(s, 'farm') >= 0 ? Array.from({ length: FARM.farm }, (_, k) => FARM.yard + k) : [])];
}
/** Is he greedy: a named person by his greed, a resident by his seed (about three in ten). */
export function greedyHand(o: Overworld, h: Hand): boolean {
  const p = h.pid !== undefined && o.cast ? personOf(o.cast, h.pid) : undefined;
  return p ? (p.sl[1] ?? 0) >= HANDS.greed : !!h.f && mix(h.f[0], 0x9eed) % 100 < HANDS.greedy;
}
/** A hand's loyalty, in a word. */
export const loyaltyWord = (loy: number): string => HANDS.words[HANDS.wordAt.filter((x) => loy >= x).length];

export interface HandView { id: number; name: string; sex: 0 | 1; job: string; jobName: string; does: string; s: number; place: string; wage: number; loyalty: string; owed: number; follows: boolean; hurt: number; greedy: boolean | null; told: string; years: number; seed: number; level: number; strength: number; word: string }
/** A hand, as the roster shows him. `greedy`: told only to a party whose Perception reads what people want (null: not read). */
export function handView(w: World, h: Hand): HandView {
  const o = w.overworld, c = o.cast!, p = h.pid !== undefined ? personOf(c, h.pid) : undefined, v = h.f ? folkView(h.f) : undefined, s = settlementOf(o, h.s);
  const sees = pillarsNow(w.run).per >= PILLARS.seesWants;
  return {
    id: h.id, name: p ? fullName(p) : v ? `${v.clan} ${v.name}` : 'someone', sex: p?.sex ?? v?.sex ?? 0, job: h.job, jobName: HIRES[h.job]?.name ?? 'hand', does: HIRES[h.job]?.does ?? '',
    s: h.s, place: s?.name ?? 'a place that is gone', wage: h.wage, loyalty: loyaltyWord(h.loy), owed: h.owed ?? 0, follows: !!h.with, hurt: h.hurt !== undefined && h.hurt > o.day ? Math.ceil(h.hurt - o.day) : 0,
    greedy: sees ? greedyHand(o, h) : null, told: h.told ?? '', years: Math.floor((o.day - (p?.born ?? v?.born ?? o.day)) / YEAR_DAYS), seed: p?.id ?? v?.seed ?? 0,
    level: PRESENCE.guardLevel[Math.min(s?.tier ?? 0, PRESENCE.guardLevel.length - 1)], strength: p?.might ?? v?.strength ?? 0, word: h.word ?? '',
  };
}
/** What a storeroom holds, in words ('' for nothing). */
export function keptWords(k: Kept | undefined): string {
  if (!k) return '';
  const out: string[] = [];
  GOODS.forEach((g, i) => { const n = Math.floor((k.g?.[i] ?? 0) + 1e-9); if (n >= 1) out.push(`${n} ${GOOD_NAMES[g].toLowerCase()}`); });
  for (const id of Object.keys(k.pack ?? {}).sort()) if (k.pack![id] >= 1) out.push(`${k.pack![id]} ${(RESOURCES[id]?.name ?? id).toLowerCase()}`);
  if ((k.gems ?? 0) >= 1) out.push(`${Math.floor(k.gems!)} gems`);
  return out.join(', ');
}
const keptCount = (k: Kept | undefined): number => (k ? Object.values(k.pack ?? {}).reduce((n, x) => n + x, 0) + (k.g ?? []).reduce((n, x) => n + Math.floor(x), 0) : 0);
function tidy(c: Cast, s: number): void {
  const k = c.stores?.[s];
  if (!k) return;
  if (k.pack) { for (const id of Object.keys(k.pack)) if (!(k.pack[id] >= 1)) delete k.pack[id]; if (!Object.keys(k.pack).length) delete k.pack; }
  if (k.g && !k.g.some((x) => x > 1e-9)) delete k.g;
  if (!((k.gems ?? 0) >= 1)) delete k.gems;
  if (!k.pack && !k.g && !k.gems) { delete c.stores![s]; if (!Object.keys(c.stores!).length) delete c.stores; }
}
const store = (c: Cast, s: number): Kept => ((c.stores ??= {})[s] ??= {});

// ------------------------------------------------------------------ hiring
export interface Offer { job: string; name: string; wage: number; block: string; /** does this work fight beside the party? (said on every row: the owner, archive N153) */ fights: boolean }
/** How many fighters may walk with this party: one, or two at Presence HANDS.presence (and never more than the Tower admits beside its players). */
export const followMost = (w: World): number => Math.max(0, Math.min(pillarsNow(w.run).pre >= HANDS.presence ? HANDS.followMore : HANDS.follow, TOWER.partyMost - w.players.length));
export const followers = (o: Overworld): Hand[] => handsOf(o).filter((h) => h.with);
/**
 * WHAT ONE OF A PLACE'S PEOPLE WOULD BE HIRED AS (`key`: 'p<id>' or 'f<settlement>:<row>', as src/sim/presence.ts
 * names them), each with the wage a season and, if it cannot be done now, why (`block`: a term the rule weighed).
 * `no`: when nothing is offered, what he says to being asked.
 */
export function hireOffers(w: World, p: Player, key: string): { offers: Offer[]; no: string; note?: string } {
  const o = w.overworld, c = o.cast;
  if (!c) return { offers: [], no: '"No."' };
  let s: Settlement | undefined, job = '', base = 0, loy = 50, age = 30, fights = false;
  if (key[0] === 'p') {
    const q = personOf(c, Number(key.slice(1)));
    if (!q) return { offers: [], no: '"No."' };
    if (handOfPerson(o, q.id)) return { offers: [], no: '"I am in your service already."' };
    if (q.post || q.mover) return { offers: [], no: '"I have my place in the world, and I will keep it."' };
    s = settlementAt(o, q.node); base = JOBS.porter.wage; loy = 50 + Math.round(((q.sl[0] ?? 0) + (q.mind?.aff ?? 0)) / 4); age = Math.floor((o.day - q.born) / YEAR_DAYS);
  } else if (key[0] === 'f') {
    const [sid, row] = key.slice(1).split(':').map(Number), f = c.folk[sid]?.[row];
    s = settlementOf(o, sid);
    if (!f || !s) return { offers: [], no: '"No."' };
    const v = folkView(f);
    job = v.job; base = v.wage; loy = v.loyalty; age = Math.floor((o.day - v.born) / YEAR_DAYS); fights = v.fights;
    if (job === 'guard') return { offers: [], no: '"I serve the watch of this place. Ask at an inn for a sword for hire."' };
  } else return { offers: [], no: '"I am in your service already."' };
  if (!s) return { offers: [], no: '"There is nothing here for me to keep for you."' };
  const here = handsOf(o).filter((h) => h.s === s!.id), offers: Offer[] = [];
  for (const id of HIRE_IDS) {
    const def = HIRES[id];
    if (key[0] === 'p' ? id !== 'steward' : def.from.length ? !def.from.includes(job) : fights) continue;
    const wage = Math.max(1, Math.round(base * def.wage));
    let block = '';
    if (handsOf(o).length >= HANDS.most) block = `your household is full (${HANDS.most} hands)`;
    else if (def.one && here.some((h) => h.job === id)) block = `you have a ${def.name} here already`;
    else if (id === 'farmhand' && !plotsOf(s).length) block = 'you have no plot here to be worked';
    else if (id === 'keeper' && ownedSlot(s, 'market') < 0) block = 'you have no stall here';
    else if (id === 'steward' && loy < HANDS.stewardLoyalty) block = 'not steady enough to be trusted with a strongroom';
    else if (id === 'steward' && age < HANDS.stewardAge) block = "too young to keep another's goods";
    else if (id === 'fighter' && followers(o).length >= followMost(w)) block = followMost(w) < HANDS.followMore && w.players.length === 1 ? `only ${followMost(w)} will follow you (two at Presence ${HANDS.presence})` : 'no more will follow you';
    else if (p.gems < wage) block = `you have not the ${wage} gems of the first season`;
    offers.push({ job: id, name: def.name, wage, block, fights: !!def.follows });
  }
  // (WHY NO FIGHTER'S ROW: only a sword for hire, a place's grunt, is hired to fight. Said, not left out in silence)
  const note = !offers.length || offers.some((x) => x.fights) ? undefined : `${job === 'porter' ? 'A PORTER is a PACKHAND: one who carries and works, and does not fight.' : 'Not a fighter: this one works, and does not fight.'} A sword for hire is found at an inn.`;
  return { offers, no: offers.length ? '' : '"There is no work of yours I could do."', ...(note ? { note } : {}) };
}

/**
 * THE PARTY HIRES SOMEONE (`key` and `job` as `hireOffers` gave them): the first season's wage is paid now. Returns
 * the hand, or the reason it could not be done. A resident hired as a steward becomes a named person.
 */
export function hire(w: World, p: Player, key: string, job: string): Hand | string {
  const o = w.overworld, c = o.cast, offer = hireOffers(w, p, key).offers.find((x) => x.job === job);
  if (!c || !offer) return 'no such work';
  if (offer.block) return offer.block;
  const h: Hand = { id: (c.handSeq = (c.handSeq ?? 0) + 1), job, s: -1, wage: offer.wage, loy: 50, since: Math.floor(o.day) };
  if (key[0] === 'p') {
    const q = personOf(c, Number(key.slice(1)))!, s = settlementAt(o, q.node)!;
    h.s = s.id; h.pid = q.id; h.loy = clampLoy(50 + ((q.sl[0] ?? 0) + (q.mind?.aff ?? 0)) / 4);
    takeOnNamed(o, c, q, job);
  } else {
    const [sid, row] = key.slice(1).split(':').map(Number), s = settlementOf(o, sid)!, v = folkView(c.folk[sid][row]);
    h.s = s.id; h.loy = v.loyalty;
    if (HIRES[job].named) {
      const q = raise(o, c, s, row, 'hired');
      if (!q) return 'no such person';
      h.pid = q.id; sway(o, c, q, { trust: 10, aff: 5 }, { k: 'hired' }, true);
    } else {
      const f = takeOn(o, c, s, row, job);
      if (!f) return 'no such person';
      h.f = f;
    }
  }
  p.gems -= offer.wage;
  if (HIRES[job].follows) h.with = 1;
  (c.hands ??= []).push(h);
  CHANGES.n++;
  return h;
}

/**
 * ONE OF A PARTY OF THE ROADS THAT YIELDED ASKS TO WALK WITH THE PARTY (src/sim/parley.ts): a fighter of its household,
 * kept at its home, walking with it from this moment. Nothing is paid now: his wage is owed at the season's turn, as
 * any hand's. Returns his name ('': the party has no home to keep him at, or no more will follow it).
 */
export function recruit(w: World, seed: number): string {
  const o = w.overworld, c = o.cast, home = settlementAt(o, o.home);
  if (!c || !home || followers(o).length >= followMost(w) || (c.hands?.length ?? 0) >= HANDS.most) return '';
  const wage = Math.max(1, Math.round(JOBS.grunt.wage * HIRES.fighter.wage));
  const f = [(seed >>> 0) || 1, JOB_IDS.indexOf('grunt'), JOBS.grunt.wage, HANDS.recruitLoyalty, 50, 0, Math.floor(o.day - 26 * YEAR_DAYS)];
  const h: Hand = { id: (c.handSeq = (c.handSeq ?? 0) + 1), job: 'fighter', s: home.id, f, wage, loy: HANDS.recruitLoyalty, since: Math.floor(o.day), with: 1 };
  takeOnStranger(o, c, home, f, 'fighter');
  (c.hands ??= []).push(h);
  CHANGES.n++;
  return handView(w, h).name;
}

/** A hand is gone from the household (`why`: the term `letGo` tells). */
function drop(o: Overworld, c: Cast, h: Hand, why: string, n = 0): void {
  c.hands = (c.hands ?? []).filter((x) => x !== h);
  if (!c.hands.length) delete c.hands;
  letGo(o, c, settlementOf(o, h.s), h.f, h.pid !== undefined ? personOf(c, h.pid) : undefined, h.job, why, n);
  CHANGES.n++;
}
/** The party lets a hand go. (No wage is given back.) */
export function dismissHand(w: World, id: number): boolean {
  const o = w.overworld, c = o.cast, h = handOf(o, id);
  if (!c || !h) return false;
  drop(o, c, h, 'dismissed');
  w.allies = w.allies.filter((a) => a.hand !== id);
  return true;
}
/** One of the party's hands was killed (src/sim/presence.ts: by the party's own hand, in his place). */
export function handSlain(o: Overworld, id: number): void {
  const c = o.cast, h = handOf(o, id);
  if (c && h) drop(o, c, h, 'slain');
}
/** A steward's standing word on a kingdom's claim: 'yield', 'refuse', or none (the season's usual rule answers). */
export function setWord(o: Overworld, id: number, word: 'yield' | 'refuse' | null): void {
  const h = handOf(o, id);
  if (!h || h.job !== 'steward') return;
  if (word) h.word = word; else delete h.word;
}
/** A kind word to a hand (small talk, a gift: src/sim/dialogue.ts): he is a little more loyal. */
export function cheer(o: Overworld, id: number, n: number): void {
  const h = handOf(o, id);
  if (h) h.loy = clampLoy(h.loy + n);
}

// ------------------------------------------------------------------ the storeroom
/** Where the party stands, if it is in a settlement (its streets, or a room of it; its own house is in its home). */
function settlementHere(w: World): Settlement | undefined {
  if (w.test && !w.testPeople) return undefined;
  const node = w.loc.kind === 'overworld' ? w.loc.nodeId : w.loc.kind === 'room' ? w.loc.node : w.loc.kind === 'house' ? w.overworld.home : -1;
  return node >= 0 ? settlementAt(w.overworld, node) : undefined;
}
/** The storeroom of the place the party stands in, if anything is kept there. */
export function storeHere(w: World): { s: Settlement; kept: Kept } | null {
  const s = settlementHere(w), kept = s ? storeOf(w.overworld, s.id) : undefined;
  return s && kept ? { s, kept } : null;
}
/**
 * TAKE WHAT THE HOUSEHOLD KEEPS HERE into this player's pack: the goods as the things a counter hands over, as pure
 * as this ground gives them; the harvest; the gems. What the pack has no room for stays. Answers how many things and gems.
 */
export function takeKept(w: World, p: Player): number {
  const o = w.overworld, c = o.cast, at = storeHere(w);
  if (!c || !at) return 0;
  const k = at.kept;
  let got = 0;
  GOODS.forEach((g: Good, i) => {
    const n = Math.min(Math.floor((k.g?.[i] ?? 0) + 1e-9), roomFor(p, GOOD_THING[g]));
    if (n < 1) return;
    addToPack(p, GOOD_THING[g], n, groundPurity(o, at.s.node, g));
    k.g![i] -= n; got += n;
  });
  for (const id of Object.keys(k.pack ?? {})) {
    const n = Math.min(k.pack![id], roomFor(p, id));
    if (n < 1) continue;
    addToPack(p, id, n);
    k.pack![id] -= n; got += n;
  }
  const gems = Math.floor(k.gems ?? 0);
  if (gems > 0) { p.gems += gems; got += gems; k.gems = (k.gems ?? 0) - gems; }
  tidy(c, at.s.id);
  return got;
}

// ------------------------------------------------------------------ a day's work (the farmhand)
const worked = new WeakMap<Cast, number>();
/** Once a day: each farmhand cuts what is ripe in the party's plots of his place, clears what winter took, and plants each empty plot again with what the barn holds of a crop that can go in now. */
function farmDay(o: Overworld, c: Cast): void {
  for (const s of new Set((c.hands ?? []).filter((h) => h.job === 'farmhand').map((h) => h.s))) {
    const sett = settlementOf(o, s);
    if (!sett) continue;
    const full = (): boolean => !stewardAt(o, s) && keptCount(c.stores?.[s]) >= HANDS.barn;
    for (const i of plotsOf(sett)) {
      const v = plotView(o, sett.node, i);
      if (v.state === 'ripe' && full()) continue; // (the barn is full: it stands until there is room, or winter takes it)
      const cut = reap(o, sett.node, i);
      if (cut && cut.n > 0) { const pack = (store(c, s).pack ??= {}); pack[cut.crop] = (pack[cut.crop] ?? 0) + cut.n; }
      if (plotView(o, sett.node, i).state !== 'empty') continue;
      // (he plants what this plot bore, if the season lets him and it will ripen before winter; else whatever of the barn can go in now)
      const pack = c.stores?.[s]?.pack ?? {}, crops = [...(cut ? [cut.crop] : []), ...Object.keys(pack).sort()];
      const crop = crops.find((id) => (pack[id] ?? 0) >= 1 && !!CROPS[id] && o.day + CROPS[id].days < winterAfter(o.day) && sow(o, sett.node, i, id));
      if (crop) pack[crop] -= 1;
    }
    tidy(c, s);
  }
}

// ------------------------------------------------------------------ fighters who follow
/** The first of the party still standing (a follower stands beside him). */
const lead = (w: World): Player | undefined => w.players.find((q) => !q.dead) ?? w.players.find(() => true);
/** Can fighters stand here: anywhere the game is played, but the test room and heaven. */
const fieldOpen = (w: World): boolean => !w.test && w.status === 'playing' && w.loc.kind !== 'test' && w.loc.kind !== 'heaven';
/** Is this fighter fit to walk today? */
const fit = (o: Overworld, h: Hand): boolean => !(h.hurt !== undefined && h.hurt > o.day);
/**
 * THE FIGHTERS WHO WALK WITH THE PARTY STAND BESIDE IT, wherever it is (called every step: a floor is loaded with
 * nobody on it, and they are stood again). Each is an ally with health (`Ally.hand`); nothing of him is kept on the map.
 */
export function standFollowers(w: World): void {
  const o = w.overworld, c = o.cast;
  if (!c?.hands || !fieldOpen(w)) return;
  const who = lead(w);
  if (!who) return;
  let n = 0;
  for (const h of c.hands) {
    if (!h.with || !fit(o, h)) continue;
    if (h.hurt !== undefined) delete h.hurt;
    n++;
    if (w.allies.some((a) => a.hand === h.id && !a.dead)) continue;
    const v = handView(w, h), M = BATTLE.militia, more = 1 + Math.max(0, v.strength - 10) * HANDS.perStrength;
    const a = n * 2.4;
    let x = who.x + Math.cos(a) * 46, y = who.y + Math.sin(a) * 46;
    if (blocked(w.floor, x, y, 12)) { x = who.x; y = who.y; }
    const hp = Math.round((M.hp + M.hpPerLevel * (v.level - 1)) * more);
    const ally: Ally = { id: newId(w), ownerId: who.id, kind: 'fighter', x, y, life: 1e9, cd: 0.4 + n * 0.1, damage: (M.damage + M.damagePerLevel * (v.level - 1)) * more, facing: 1, moving: false, dead: false, hp, maxHp: hp, hand: h.id, name: v.name };
    w.allies.push(ally);
  }
}
/** A fighter walks with the party, or waits in the place that raised him. He can be called only there, and only as many as will follow. '' or why not. */
export function setFollow(w: World, id: number, on: boolean): string {
  const o = w.overworld, h = handOf(o, id);
  if (!h || !HIRES[h.job]?.follows) return 'no such fighter';
  if (!on) { delete h.with; w.allies = w.allies.filter((a) => a.hand !== id); return ''; }
  if (h.with) return '';
  if (settlementHere(w)?.id !== h.s) return `waits at ${settlementOf(o, h.s)?.name ?? 'the place that raised him'}`;
  if (followers(o).length >= followMost(w)) return 'no more will follow you';
  h.with = 1;
  return '';
}
FOLLOW.count = (w) => followers(w.overworld).filter((h) => fit(w.overworld, h)).length;
FOLLOW.fell = (w, id) => {
  const h = handOf(w.overworld, id);
  if (!h) return;
  h.hurt = w.overworld.day + HANDS.hurtDays; h.loy = clampLoy(h.loy - HANDS.hurtLoyalty);
  w.events.push({ type: 'notice', text: `${handView(w, h).name} is down, and is carried out of the fight: fit again in ${HANDS.hurtDays} days.`, color: 0xff8a7a });
};
STALL.more = (o, s) => (handsOf(o).some((h) => h.s === s.id && h.job === 'keeper') ? HANDS.keeperMore : 0);

/** Once a step: the day's farm work, when a day has turned, and the fighters who follow. */
export function stepHands(w: World): void {
  const o = w.overworld, c = o.cast;
  if (!c?.hands || (w.test && !w.testPeople)) return;
  const day = Math.floor(o.day);
  if (worked.get(c) !== day) { worked.set(c, day); farmDay(o, c); }
  standFollowers(w);
}

// ------------------------------------------------------------------ a season of the household
/** Pay so many gems: out of a storeroom first, then the purses of the party, in order. Returns what was paid. */
function pay(w: World, c: Cast, s: number, gems: number): number {
  let left = gems;
  const k = c.stores?.[s];
  if (k?.gems) { const n = Math.min(left, Math.floor(k.gems)); k.gems -= n; left -= n; }
  for (const p of w.players) { const n = Math.max(0, Math.min(left, Math.floor(p.gems))); p.gems -= n; left -= n; }
  return gems - left;
}
/** A steward gathers every share that waits for the party in his place into the storeroom. Returns what he gathered, in words. */
function gather(c: Cast, s: Settlement): string {
  const k = store(c, s.id), before = { g: [...(k.g ?? [0, 0, 0, 0])], gems: k.gems ?? 0 };
  const g = (k.g ??= [0, 0, 0, 0]);
  for (const d of Object.values(s.deeds ?? {})) {
    const wt = waiting(d);
    GOODS.forEach((good, i) => { const n = wt.goods[good] ?? 0; if (n >= 1) { g[i] += n; d.wait![good] = Math.max(0, d.wait![good]! - n); } });
    if (d.wait && GOODS.every((good) => !((d.wait![good] ?? 0) > 1e-9))) delete d.wait;
    if (wt.gems > 0) { k.gems = (k.gems ?? 0) + wt.gems; d.gems = (d.gems ?? 0) - wt.gems; if (!(d.gems > 1e-9)) delete d.gems; }
  }
  if (s.steward && s.due) {
    const due = dueOf(s);
    GOODS.forEach((good, i) => { const n = due[good] ?? 0; if (n >= 1) { g[i] += n; s.due![good] = Math.max(0, s.due![good]! - n); } });
    if (GOODS.every((good) => !((s.due![good] ?? 0) > 1e-9))) delete s.due;
  }
  return keptWords({ g: g.map((x, i) => x - before.g[i]), gems: (k.gems ?? 0) - before.gems });
}
/** A greedy, disloyal hand robs the household and runs down a road out of his place: a party of the roads, with the goods in a cart. Returns the line that tells it. */
function rob(w: World, c: Cast, h: Hand, s: Settlement, rng: Rng): string {
  const o = w.overworld, k = c.stores?.[s.id], cargo = [0, 0, 0, 0];
  let gems = 0;
  if (k?.g) k.g.forEach((x, i) => { cargo[i] = Math.floor(x); k.g![i] = x - cargo[i]; });
  if (k?.gems) { gems += Math.floor(k.gems); k.gems -= Math.floor(k.gems); }
  if (h.job === 'keeper') { const slot = ownedSlot(s, 'market'), d = slot >= 0 ? s.deeds?.[slot] : undefined; if (d?.gems) { const n = Math.floor(d.gems); gems += n; d.gems -= n; if (!(d.gems > 1e-9)) delete d.gems; } }
  tidy(c, s.id);
  const v = handView(w, h), roads = roadsOf(o, s.node), to = roads.length ? roads[rng.int(0, roads.length - 1)].to : -1;
  const worth = gems + cargo.reduce((n, x) => n + x, 0);
  if (!worth) { drop(o, c, h, 'restless'); return `${v.name}, your ${v.jobName} at ${s.name}, has left your service.`; }
  const party = to >= 0 ? sendParty(o, HANDS.runaway, { kind: 'party', id: 0 }, [s.node, to], o.day, { kind: 'place', id: to }, 1, { cargo, ...(gems ? { gems } : {}), level: v.level }) : null;
  drop(o, c, h, 'robbed', gems);
  return `${v.name}, your ${v.jobName} at ${s.name}, HAS ROBBED YOU (${keptWords({ g: cargo, gems })}) and run${party ? ` down the road to ${settlementAt(o, to)?.name ?? o.nodes[to]?.name ?? 'the wilds'}: catch the cart, and it is yours again` : ''}.`;
}

/**
 * A SEASON OF THE HOUSEHOLD (src/sim/calendar.ts calls it when a season turns for a world the party lives in, after
 * the world's own rules): stewards gather; wages are paid; the loyal stay, the unpaid and the restless go, the greedy
 * may rob; a steward answers a claim by his standing word, and sends his line.
 */
export function handsSeason(w: World): void {
  const o = w.overworld, c = o.cast;
  if (!c?.hands?.length) return;
  const season = seasonCount(o.day), lines: { text: string; bad?: boolean }[] = [];
  for (const sid of [...new Set(c.hands.map((h) => h.s))].sort((a, b) => a - b)) {
    const s = settlementOf(o, sid), here = (c.hands ?? []).filter((h) => h.s === sid);
    if (!s) { for (const h of here) drop(o, c, h, 'gone'); if (c.stores?.[sid]) delete c.stores[sid]; lines.push({ text: 'Your hands at a place that is no more are lost with it.', bad: true }); continue; }
    // who is still there to serve
    for (const h of here) {
      const p = h.pid !== undefined ? personOf(c, h.pid) : undefined, v = handView(w, h);
      if (h.pid !== undefined && !p) { drop(o, c, h, 'died'); lines.push({ text: `Your ${v.jobName} at ${s.name} is dead.`, bad: true }); }
      else if (p && p.node !== s.node) { drop(o, c, h, 'moved'); lines.push({ text: `${v.name}, your ${v.jobName} at ${s.name}, has left the place, and your service.`, bad: true }); }
      else if (v.years >= HANDS.old) { drop(o, c, h, 'old'); lines.push({ text: `${v.name}, your ${v.jobName} at ${s.name}, is too old for the work, and has gone home.` }); }
    }
    const staff = (c.hands ?? []).filter((h) => h.s === sid), steward = staff.find((h) => h.job === 'steward');
    const gathered = steward ? gather(c, s) : '';
    // wages: a steward's first (he holds the keys), then the rest in the order hired
    let paid = 0, short = 0;
    for (const h of [...staff].sort((a, b) => Number(b === steward) - Number(a === steward) || a.id - b.id)) {
      const got = pay(w, c, sid, h.wage);
      paid += got;
      if (got >= h.wage) { delete h.owed; h.loy = clampLoy(h.loy + HANDS.paid); }
      else { h.owed = (h.owed ?? 0) + 1; h.loy = clampLoy(h.loy - HANDS.unpaid); short++; }
    }
    // who goes
    for (const h of staff) {
      const rng = new Rng(mix(mix(o.seed ^ 0x4a2d, season), h.id) || 1), v = handView(w, h);
      if (h.loy < HANDS.robs && greedyHand(o, h) && rng.chance(HANDS.robChance)) { lines.push({ text: rob(w, c, h, s, rng), bad: true }); w.allies = w.allies.filter((a) => a.hand !== h.id); }
      else if (h.loy < HANDS.leaves) { drop(o, c, h, h.owed ? 'unpaid' : 'restless'); w.allies = w.allies.filter((a) => a.hand !== h.id); lines.push({ text: `${v.name}, your ${v.jobName} at ${s.name}, has left your service${h.owed ? ', unpaid' : ''}.`, bad: true }); }
    }
    // the steward's standing word, and his line
    const st = (c.hands ?? []).find((h) => h === steward);
    if (st) {
      let claim = '';
      if (s.steward && s.claim && !s.claim.host && st.word) {
        const r = answerClaim(o, s, st.word === 'yield', new Rng(mix(o.seed ^ 0xc1a1, season) || 1), launchHost);
        claim = r === 'yielded' ? ' By your word, the claim on it was yielded to.' : r ? ' By your word, the claim on it was refused.' : '';
      }
      const v = handView(w, st), kept = keptWords(c.stores?.[sid]);
      st.told = `${gathered ? `Gathered ${gathered}.` : 'Nothing waited to be gathered.'} Wages paid: ${num(paid)} gems${short ? `; ${short} went unpaid` : ''}.${claim}${kept ? ` The strongroom holds ${kept}.` : ' The strongroom is empty.'}`;
      lines.push({ text: `${v.name}, your steward at ${s.name}: ${st.told}`, bad: short > 0 });
    } else if (short) lines.push({ text: `${short} of your hands at ${s.name} went unpaid this season.`, bad: true });
    tidy(c, sid);
  }
  for (const l of lines) w.events.push({ type: 'notice', text: l.text, color: l.bad ? 0xff8a7a : 0x8affc8 });
}

/** A loaded world's household is made sound: hands whose row or person or work is gone are dropped; numbers held to their bounds. */
export function cleanHands(o: Overworld): void {
  const c = o.cast;
  if (!c) return;
  const ok = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n);
  if (!Array.isArray(c.hands)) delete c.hands;
  else {
    const seen = new Set<number>();
    c.hands = c.hands.filter((h) => {
      if (!h || typeof h !== 'object' || !ok(h.id) || seen.has(h.id) || !HIRES[h.job] || !ok(h.s) || !ok(h.wage) || !ok(h.loy) || !ok(h.since)) return false;
      if (h.pid !== undefined ? !personOf(c, h.pid) : !(Array.isArray(h.f) && h.f.length >= 7 && h.f.every(ok))) return false;
      seen.add(h.id);
      h.loy = clampLoy(h.loy); h.wage = Math.max(1, Math.round(h.wage));
      if (h.with && !HIRES[h.job].follows) delete h.with;
      if (h.owed !== undefined && !ok(h.owed)) delete h.owed;
      if (h.hurt !== undefined && !ok(h.hurt)) delete h.hurt;
      if (h.word !== undefined && h.word !== 'yield' && h.word !== 'refuse') delete h.word;
      if (h.told !== undefined && typeof h.told !== 'string') delete h.told;
      return true;
    }).slice(0, HANDS.most);
    if (!c.hands.length) delete c.hands;
    else c.handSeq = Math.max(ok(c.handSeq) ? c.handSeq : 0, ...c.hands.map((h) => h.id));
  }
  if (c.handSeq !== undefined && !ok(c.handSeq)) delete c.handSeq;
  if (c.stores && typeof c.stores === 'object') {
    for (const k of Object.keys(c.stores)) {
      const v = c.stores[+k];
      if (!v || typeof v !== 'object') { delete c.stores[+k]; continue; }
      if (v.g && !(Array.isArray(v.g) && v.g.length === 4 && v.g.every((x) => ok(x) && x >= 0))) delete v.g;
      if (v.gems !== undefined && !(ok(v.gems) && v.gems >= 0)) delete v.gems;
      if (v.pack) { if (typeof v.pack !== 'object') delete v.pack; else for (const id of Object.keys(v.pack)) if (!(ok(v.pack[id]) && v.pack[id] >= 1)) delete v.pack[id]; else v.pack[id] = Math.floor(v.pack[id]); }
      tidy(c, +k);
    }
    if (c.stores && !Object.keys(c.stores).length) delete c.stores;
  } else delete c.stores;
}
