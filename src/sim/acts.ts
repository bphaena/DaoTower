// THE SIX CHANGES (Phase 4 of the overworld, piece 1). The owner's backbone (archive N135, N141): "6 clean world-state
// changes: `Position` (Move/Enter), `Ownership` (Buy/Sell/Give/Steal), `Body` (Fight/Kill/Capture), `Minds` (Tell a
// Fact / Lie / Expose / Bribe / Pitch Coup), `Membership` (Join/Promote/Expel/Take Over), and `Structure` (Build /
// Alter Property / Lock / Mark)", "the ONLY functions that edit world state".
//
// FROM PHASE 4 ON, EVERYTHING A PERSON DOES, AND EVERY SOCIAL THING THE PARTY DOES, CHANGES THE CAST ONLY THROUGH
// THIS FILE. Each change writes one fact into the annals (`Annal`): who did what to whom, where, and WHY: the term
// the rule weighed, never one made up afterwards. Phase 5's missions and Action Cards are built from these six and
// from nothing else (never an open-ended solver: the owner's standing rule B1).
//
// A RESIDENT BECOMES A NAMED PERSON ONLY HERE (`raise`), and only by the owner's three triggers (archive N143):
//  (a) hired or raised as a lieutenant or steward, or raised to a post;  (b) a deep bond (affection of PEOPLE.bond)
//  or kin;  (c) "Ruined Their Life": at most one standout survivor of a razed place, and only one with a spark.
//
// What this file may touch: the cast (`Overworld.cast`), and a place's ear (`hear`, src/sim/parties.ts: word of the
// party). It never changes a settlement, a faction, a road or a price: PEOPLE READ THE WORLD'S RULES AND NEVER WRITE
// TO THEM (so a world with nobody acting in it has the same history with people in it).

import { mightAt } from './spine';
import { JOB_IDS } from '../data/jobs';
import { CLOCK, YEAR_DAYS } from '../data/overworld';
import { PEOPLE, POSTS, SLIDERS, TAGS, type Slider, type Tag, type TieKind, type Want } from '../data/people';
import { drawWants, fitPerson, tagFits } from './fit';
import { type Annal, type AnnalWhy, type Cast, type DeathWhy, type Folk, type Mind, NOBODY, PARTY_ID, type Person, type Post, type School, type Stone, diceName, folkView, hasSpark, schoolOf, yearsOld } from './cast';
import { cutKin, makeKin, makeTie } from './kin';
import { type Overworld, type Settlement, daysTable, settlementAt, settlementOf } from './overworld';
import { hear } from './parties';
import { Rng } from './rng';

/** How many changes have been made since the game began (never saved): who keeps a list of the cast knows by it whether the list is still true. */
export const CHANGES = { n: 0 };
const clamp = (n: number, a = -100, b = 100): number => Math.max(a, Math.min(b, Math.round(n)));
const today = (o: Overworld): number => Math.floor(o.day);
/** One fact of people's lives, into the annals (the newest PEOPLE.annals are kept: the owner's rule B5). */
function tell(c: Cast, a: Annal): void {
  CHANGES.n++;
  c.annals.push(a);
  if (c.annals.length > PEOPLE.annals) c.annals.splice(0, c.annals.length - PEOPLE.annals);
}
/** Dice for a change made between seasons (the party's doing): from the world's seed, the day and how many people it has named. */
export const actDice = (o: Overworld, c: Cast): Rng => new Rng(((Math.imul(o.seed ^ 0x51ab, 0x9e3779b1) + Math.imul(today(o), 0x85ebca6b) + Math.imul(c.seq, 0xc2b2ae35)) >>> 0) || 1);
/** The settlement a place's people would go to, or hear word in: its own, or the nearest by road. */
export function nearestSettlement(o: Overworld, node: number, not = -1): Settlement | undefined {
  const here = settlementAt(o, node);
  if (here && here.id !== not) return here;
  const days = daysTable(o, node);
  let best: Settlement | undefined;
  for (const s of o.settlements) if (s.id !== not && Number.isFinite(days[s.node]) && (!best || days[s.node] < days[best.node] || (days[s.node] === days[best.node] && s.id < best.id))) best = s;
  return best;
}

// ------------------------------------------------------------------ a new named person (not yet a change: whoever makes one says what he is)
export interface Fresh { age?: [number, number]; clan?: string; sex?: 0 | 1; might?: [number, number] }
/** His sliders, his tags, and then the wants that fit them (src/sim/fit.ts): made to fit before anybody sees him. */
function traitsFor(rng: Rng, def: { wants: readonly Want[]; lean?: Partial<Record<Slider, number>> }, leans: boolean, have: Tag[] = []): { want: Want[]; sl: number[]; tags: Tag[] } {
  const t = { want: [] as Want[], sl: SLIDERS.map((s) => clamp(rng.int(-80, 80) + (leans ? def.lean?.[s] ?? 0 : 0))), tags: tagsFor(rng, have) };
  fitPerson(t);
  t.want = drawWants(rng, def.wants, t.sl, t.tags);
  return t;
}
function tagsFor(rng: Rng, have: Tag[] = []): Tag[] {
  const out = have.slice(0, 2);
  for (let tries = 0; out.length < 2 && tries < 8; tries++) { const t = rng.pick(TAGS); if (!out.includes(t) && tagFits(out, t)) out.push(t); }
  return out;
}
/** Someone is named: of this kind of post (a row of POSTS: it gives his age, might, purse and leanings), living in this place. He holds no post until he takes one. */
export function nameSomeone(o: Overworld, c: Cast, rng: Rng, k: string, node: number, x: Fresh = {}): Person {
  const def = POSTS[k] ?? POSTS.head, sex: 0 | 1 = x.sex ?? (rng.chance(0.5) ? 1 : 0), nm = diceName(rng, sex), age = x.age ?? def.age, might = x.might ?? (def.seat === 'place' ? mightAt(o, k, node, def.might) : null) ?? def.might; // (a place's own posts: by the size of the place. src/sim/spine.ts)
  const p: Person = {
    id: c.seq++, name: nm.name, clan: x.clan ?? nm.clan, sex,
    born: today(o) - rng.int(age[0], Math.max(age[0], age[1])) * YEAR_DAYS - rng.int(0, YEAR_DAYS - 1), node,
    ...traitsFor(rng, def, true),
    kin: [], ties: [], might: rng.int(might[0], Math.max(might[0], might[1])), gems: rng.int(def.gems[0], def.gems[1]),
  };
  c.people.push(p);
  CHANGES.n++;
  return p;
}

// ------------------------------------------------------------------ MEMBERSHIP: a resident is named (the owner's three triggers)
export type RaiseWhy = 'post' | 'hired' | 'bond' | 'kin' | 'ruined';
/**
 * THE ONE PLACE A RESIDENT BECOMES A NAMED PERSON. `i`: his place among the residents of `s`. His name, sex and age
 * are the ones he always had (his seed's); his strength is his might; his traits are his tags.
 */
export function raise(o: Overworld, c: Cast, s: Settlement, i: number, why: RaiseWhy, post?: string): Person | null {
  // (raised to a post: the post's own fact says so, with the job he had; one fact a change)
  const list = c.folk[s.id], f: Folk | undefined = list?.[i];
  if (!f) return null;
  const v = folkView(f), rng = new Rng(((f[0] ^ 0x7a15e) >>> 0) || 1), def = POSTS[post ?? ''] ?? POSTS.head;
  list.splice(i, 1);
  if (c.bonds) delete c.bonds[f[0]];
  const p: Person = {
    id: c.seq++, name: v.name, clan: v.clan, sex: v.sex, born: v.born, node: s.node,
    ...traitsFor(rng, def, !!post, v.tags),
    // (his strength is his might, held to what the place's own people are worth: src/sim/spine.ts. A post he takes sets it by the post: `takePost`)
    kin: [], ties: [], might: mightAt(o, '', s.node, [v.strength, v.strength])?.[0] ?? v.strength, gems: v.wage * 2, risen: 1,
  };
  c.people.push(p);
  CHANGES.n++;
  if (why !== 'post') tell(c, { day: today(o), a: 'membership', k: 'raised', who: p.id, at: s.node, why: { k: why, s: s.id, name: JOB_IDS[f[1]] } });
  return p;
}

// ------------------------------------------------------------------ MEMBERSHIP: the party's household (piece 4; src/sim/hire.ts)
/**
 * A RESIDENT ENTERS THE PARTY'S SERVICE: his row leaves his place's list (the hand keeps it: src/sim/hire.ts) and
 * the fact is told. One hired as a steward is named instead (`raise`, the owner's trigger (a)).
 */
export function takeOn(o: Overworld, c: Cast, s: Settlement, i: number, job: string): Folk | null {
  const list = c.folk[s.id], f = list?.[i];
  if (!list || !f) return null;
  list.splice(i, 1);
  const v = folkView(f);
  tell(c, { day: today(o), a: 'membership', k: 'hired', who: PARTY_ID, at: s.node, why: { k: job, name: `${v.clan} ${v.name}`, s: s.id } });
  return f;
}
/** One who was no resident of the place enters the party's service (a fighter of the roads who yielded: src/sim/parley.ts). */
export function takeOnStranger(o: Overworld, c: Cast, s: Settlement, f: Folk, job: string): void {
  const v = folkView(f);
  tell(c, { day: today(o), a: 'membership', k: 'hired', who: PARTY_ID, at: s.node, why: { k: job, name: `${v.clan} ${v.name}`, s: s.id } });
}
/** A named person enters the party's service (a steward). */
export function takeOnNamed(o: Overworld, c: Cast, p: Person, job: string): void {
  mindOf(p).met ??= today(o);
  tell(c, { day: today(o), a: 'membership', k: 'hired', who: PARTY_ID, whom: p.id, at: p.node, why: { k: job } });
}
/**
 * A HAND LEAVES THE PARTY'S SERVICE, and why (the term the rule weighed: 'dismissed', 'unpaid', 'restless', 'old',
 * 'robbed', 'slain', 'gone': his place fell). A resident's row goes back among his place's (`back`), unless he ran or died.
 */
export function letGo(o: Overworld, c: Cast, s: Settlement | undefined, f: Folk | undefined, p: Person | undefined, job: string, why: string, n = 0): void {
  const back = why !== 'robbed' && why !== 'slain' && why !== 'gone';
  if (f && s && back) (c.folk[s.id] ??= []).push(f);
  const v = f ? folkView(f) : undefined;
  tell(c, { day: today(o), a: 'membership', k: 'left', who: p?.id ?? NOBODY, ...(s ? { at: s.node } : {}), ...(n ? { n } : {}), why: { k: why, post: job, ...(v ? { name: `${v.clan} ${v.name}` } : {}), ...(s ? { s: s.id } : {}) } });
}

// ------------------------------------------------------------------ MEMBERSHIP: posts
/** Where the holder of a post lives: his settlement, his kingdom's capital, his school's seat, his stronghold. -1: nowhere (the seat is gone). */
export function seatNode(o: Overworld, c: Cast, post: Post): number {
  if (post.s !== undefined) return settlementOf(o, post.s)?.node ?? -1;
  if (post.f !== undefined) return settlementOf(o, o.factions[post.f]?.capital ?? null)?.node ?? -1;
  if (post.sc !== undefined) return schoolOf(c, post.sc)?.node ?? -1;
  return post.n ?? -1;
}
/** A person takes a post (and leaves the one he had). He lives where it is held. */
export function takePost(o: Overworld, c: Cast, p: Person, post: Post, why: AnnalWhy): void {
  const node = seatNode(o, c, post);
  p.post = post;
  // (A PLACE'S OWN POST: its holder is worth what the place's size says. A village's captain is no city's)
  const by = POSTS[post.k]?.seat === 'place' && node >= 0 ? mightAt(o, post.k, node, POSTS[post.k].might) : null;
  if (by) p.might = Math.max(by[0], Math.min(by[1], p.might));
  p.since = today(o);
  if (POSTS[post.k]?.mover) p.mover = 1; else delete p.mover;
  if (node >= 0) p.node = node;
  tell(c, { day: today(o), a: 'membership', k: 'post', who: p.id, at: p.node, why: { ...why, post: post.k } });
}
/** A person loses his post (turned out, his place or kingdom or school gone): he is nobody's man until he takes another. */
export function losePost(o: Overworld, c: Cast, p: Person, why: AnnalWhy): void {
  if (!p.post) return;
  const k = p.post.k;
  delete p.post; delete p.mover;
  p.since = today(o);
  tell(c, { day: today(o), a: 'membership', k: 'lost', who: p.id, at: p.node, why: { ...why, post: k } });
}
/**
 * AN EMPTY POST OF A PLACE IS FILLED (the plan: "by an heir, a promoted resident, or someone new"), in this order:
 * the late holder's grown child (so often: PEOPLE.heirChance), named now with the dead as his parent; someone of the
 * place who holds no post; a resident (so often; the owner's trigger (a)); someone new. `here`: the named people
 * who live in the place. Always returns the new holder.
 */
export function fillPost(o: Overworld, c: Cast, rng: Rng, s: Settlement, k: string, here: readonly Person[], late?: Person): Person {
  const post: Post = { k, s: s.id }, def = POSTS[k], day = today(o);
  if (late && rng.chance(PEOPLE.heirChance)) {
    const age = yearsOld(late, day);
    let heir = here.find((p) => !p.post && p.kin.some((x) => x.id === late.id && x.r === 'parent'));
    if (!heir && age >= PEOPLE.grown + 18) {
      heir = nameSomeone(o, c, rng, k, s.node, { clan: late.clan, age: [PEOPLE.grown, Math.min(def.age[1], age - 18)] });
      makeKin(c, heir, late, 'parent');
      // (his other parent, if the dead was wed to someone still living and named)
      const other = late.kin.find((x) => x.r === 'spouse'), mate = other ? here.find((p) => p.id === other.id) : undefined;
      if (mate) makeKin(c, heir, mate, 'parent');
    }
    if (heir) { takePost(o, c, heir, post, { k: 'heir', id: late.id }); return heir; }
  }
  const idle = here.find((p) => !p.post && !p.mover && yearsOld(p, day) >= PEOPLE.grown);
  if (idle) { takePost(o, c, idle, post, { k: 'idle' }); return idle; }
  const folk = c.folk[s.id] ?? [];
  if (folk.length && rng.chance(PEOPLE.risenChance)) {
    // (the resident whose job leads to the post: a guard to captain, a server to innkeeper. A post no job leads to is never a resident's)
    const want = def.from ? JOB_IDS.indexOf(def.from as (typeof JOB_IDS)[number]) : -1, at = want < 0 ? -1 : folk.findIndex((f) => f[1] === want && today(o) - f[6] >= 20 * YEAR_DAYS);
    const up = at < 0 ? null : raise(o, c, s, at, 'post', k);
    if (up) { takePost(o, c, up, post, { k: 'risen', name: def.from }); return up; }
  }
  const p = nameSomeone(o, c, rng, k, s.node);
  takePost(o, c, p, post, { k: 'came' });
  return p;
}

/**
 * A named person is one of the residents again (he holds no post, has no kin among the named, no grudge, and the
 * party never dealt with him): the owner's "all other survivors stay lightweight". No fact: nothing happened to him.
 */
export function fade(o: Overworld, c: Cast, p: Person): void {
  const at = c.people.indexOf(p), s = settlementAt(o, p.node);
  if (at < 0) return;
  CHANGES.n++;
  c.people.splice(at, 1);
  for (const t of p.ties) { const q = c.people.find((x) => x.id === t.id); if (q) q.ties = q.ties.filter((y) => y.id !== p.id); }
  for (const k of p.kin) { const q = c.people.find((x) => x.id === k.id) ?? c.dead.find((x) => x.id === k.id); if (q) q.kin = q.kin.filter((y) => y.id !== p.id); }
  const list = s ? (c.folk[s.id] ??= []) : null;
  if (list && yearsOld(p, today(o)) < 60) list.push([(Math.imul(p.id, 0x9e3779b1) ^ o.seed) >>> 1 || 1, JOB_IDS.indexOf('porter'), 20, 50, Math.min(40, p.might), p.tags.reduce((b, t) => b | (1 << TAGS.indexOf(t)), 0), p.born]);
}

// ------------------------------------------------------------------ MEMBERSHIP: marriage
/** Two people wed, or one takes the other as a concubine (`b` is then `a`'s concubine). The one who must move goes to the other's place (`mover`: who moves; a post of a place is left behind). False: they could not be joined. */
export function wed(o: Overworld, c: Cast, a: Person, b: Person, why: AnnalWhy, concubine = false, mover: Person | null = null): boolean {
  if (!makeKin(c, a, b, concubine ? 'concubine' : 'spouse')) return false;
  tell(c, { day: today(o), a: 'membership', k: concubine ? 'concubine' : 'wed', who: a.id, whom: b.id, at: a.node, why });
  if (mover && a.node !== b.node) move(o, c, mover, mover === a ? b.node : a.node, { k: 'wed', id: mover === a ? b.id : a.id });
  return true;
}
/** A marriage or a concubine's place is ended. */
export function part(o: Overworld, c: Cast, a: Person, b: Person, why: AnnalWhy): void {
  cutKin(a, b);
  tell(c, { day: today(o), a: 'membership', k: 'parted', who: a.id, whom: b.id, at: a.node, why });
}

// ------------------------------------------------------------------ POSITION
/** A person goes to live in another place. A post of the place he leaves is left behind. */
export function move(o: Overworld, c: Cast, p: Person, node: number, why: AnnalWhy): void {
  if (node < 0 || p.node === node) return;
  if (p.post?.s !== undefined && settlementOf(o, p.post.s)?.node !== node) { delete p.post; p.since = today(o); }
  p.node = node;
  tell(c, { day: today(o), a: 'position', k: 'moved', who: p.id, at: node, why });
}

// ------------------------------------------------------------------ OWNERSHIP
/** Gems change hands between two purses (a person's, or `null`: the party's, which the caller moves itself). Never more than the giver has. Returns what moved. */
export function give(o: Overworld, c: Cast, from: Person | null, to: Person | null, gems: number, why: AnnalWhy, quiet = false): number {
  const n = Math.max(0, Math.min(Math.round(gems), from ? from.gems : Infinity));
  if (!n || !Number.isFinite(n)) return 0;
  if (from) from.gems -= n;
  if (to) to.gems += n;
  if (!quiet) tell(c, { day: today(o), a: 'ownership', k: 'gave', who: from?.id ?? PARTY_ID, whom: to?.id ?? PARTY_ID, n, why });
  return n;
}

// ------------------------------------------------------------------ MINDS
/** What a person makes of the party, made if it was not there. */
export const mindOf = (p: Person): Mind => (p.mind ??= { ...PEOPLE.mind });
/** A person's mind toward the party changes: by so much trust, fear and affection (each held to -100..100). `quiet`: too small a thing for the annals (a word of small talk). */
export function sway(o: Overworld, c: Cast, p: Person, d: Partial<Pick<Mind, 'trust' | 'fear' | 'aff'>>, why: AnnalWhy, quiet = false): Mind {
  const m = mindOf(p);
  m.trust = clamp(m.trust + (d.trust ?? 0)); m.fear = clamp(m.fear + (d.fear ?? 0)); m.aff = clamp(m.aff + (d.aff ?? 0));
  m.met ??= today(o);
  if (!quiet) tell(c, { day: today(o), a: 'minds', k: 'swayed', who: PARTY_ID, whom: p.id, at: p.node, n: (d.aff ?? 0) + (d.trust ?? 0) - (d.fear ?? 0), why });
  return m;
}
/** A person catches the party in a lie: it is remembered. */
export function catchLie(o: Overworld, c: Cast, p: Person, why: AnnalWhy): void {
  const m = mindOf(p);
  m.lies = (m.lies ?? 0) + 1; m.trust = clamp(m.trust - 25); m.met ??= today(o);
  tell(c, { day: today(o), a: 'minds', k: 'caught', who: p.id, whom: PARTY_ID, at: p.node, why });
}
/**
 * THE PARTY'S BOND WITH A RESIDENT grows by so much. At PEOPLE.bond he is named (the owner's trigger (b)), with that
 * affection. Returns him then, else null.
 */
export function bond(o: Overworld, c: Cast, s: Settlement, i: number, n: number): Person | null {
  const f = c.folk[s.id]?.[i];
  if (!f) return null;
  const bonds = (c.bonds ??= {}), now = clamp((bonds[f[0]] ?? 0) + n);
  if (now < PEOPLE.bond) { if (now) bonds[f[0]] = now; else delete bonds[f[0]]; return null; }
  const p = raise(o, c, s, i, 'bond');
  if (p) p.mind = { trust: Math.round(now / 2), fear: 0, aff: now, met: today(o) };
  return p;
}
/** Two people of one place become friends or rivals, or a tie they have grows (no fact in the annals: a small thing). */
export function tie(o: Overworld, c: Cast, a: Person, b: Person, k: TieKind, v: number): boolean {
  return makeTie(c, a, b.id, k, v, today(o), b);
}
/**
 * WORD OF THE PARTY (the owner's pipe B): a deed adds to its fame or its threat, and the settlement nearest the deed
 * hears the new sum. From there the word travels only as every word does: with a party on the roads (`carryWord`).
 * A person believes of the party what his place has heard (`wordOfYou`, src/sim/people.ts).
 */
export function spreadWord(o: Overworld, c: Cast, node: number, k: 'fame' | 'threat', n: number): void {
  const you = (c.you ??= { fame: 0, threat: 0, day: today(o), n: 0 });
  if (!(n > 0)) return;
  you[k] = Math.round((you[k] + n) * 10) / 10;
  const s = nearestSettlement(o, node >= 0 && node < o.nodes.length ? node : o.home);
  if (s) hear(s, { k, of: { kind: 'party', id: PARTY_ID }, v: [you[k]], day: today(o) }, true);
}

// ------------------------------------------------------------------ BODY
/** A grudge over the dead: against the hand that did it (a person, or the party: then the mind turns too). */
function grudge(o: Overworld, c: Cast, p: Person, dead: Person, by: number, v: number): void {
  const hard = p.tags.includes('holds_grudges') || p.tags.includes('vengeful');
  makeTie(c, p, by, 'grudge', hard ? PEOPLE.tieMost : v, today(o), null, dead.id);
  if (by === PARTY_ID) { const m = mindOf(p); m.aff = clamp(m.aff + PEOPLE.grief.aff * (v / PEOPLE.grief.grudge)); m.trust = clamp(m.trust + PEOPLE.grief.trust * (v / PEOPLE.grief.grudge)); }
}
/**
 * A NAMED PERSON DIES. He leaves the living for the mourned (`Cast.dead`), with the day and the reason; his post is
 * empty. If a hand did it (`why.by`: a person, or the party), his kin hold a grudge against that hand, and so, less,
 * do those he taught or kept (the owner's "killed their kin/master"). If the party did it: the door he kept is shut
 * for PEOPLE.shutSeasons (never at home: the plan's answer 4), and the place hears of the threat.
 */
export function die(o: Overworld, c: Cast, p: Person, why: DeathWhy): void {
  const at = c.people.indexOf(p);
  if (at < 0) return;
  c.people.splice(at, 1);
  p.died = today(o); p.why = why;
  c.dead.push(p);
  const by = why.k === 'slain' ? why.by : undefined;
  if (by !== undefined) {
    const G = PEOPLE.grief;
    // (along the dead's own links only: his kin, his disciples and those he kept. Never a walk of every pair)
    for (const k of p.kin) { const x = c.people.find((q) => q.id === k.id); if (x && x.id !== by) grudge(o, c, x, p, by, G.grudge); }
    for (const t of p.ties) if (t.k === 'disciple' || t.k === 'client' || t.k === 'friend') { const x = c.people.find((q) => q.id === t.id); if (x && x.id !== by && !x.kin.some((k) => k.id === p.id)) grudge(o, c, x, p, by, t.k === 'friend' ? Math.round(G.grudgeKinOfKin * t.v / PEOPLE.tieMost) : G.grudgeKinOfKin); }
    tell(c, { day: p.died, a: 'body', k: 'slew', who: by, whom: p.id, at: p.node, why: { k: 'slain', post: p.post?.k } });
    if (by === PARTY_ID) {
      const s = p.post?.s !== undefined ? settlementOf(o, p.post.s) : undefined;
      if (s && !s.home && p.post) (c.shut ??= {})[`${s.id}:${p.post.k}`] = p.died + PEOPLE.shutSeasons * CLOCK.seasonDays;
      spreadWord(o, c, p.node, 'threat', PEOPLE.word.kill);
    }
  } else tell(c, { day: p.died, a: 'body', k: 'died', who: p.id, at: p.node, n: yearsOld(p, p.died), why: { k: why.k, ...(why.fact ? { fact: why.fact } : {}), ...(why.s !== undefined ? { s: why.s } : {}), ...(why.name ? { name: why.name } : {}), post: p.post?.k } });
}
/**
 * A RESIDENT IS KILLED BY THE PARTY (src/sim/presence.ts). His row is gone (another comes with the season), and the
 * fact is told with his name. `seen`: somebody saw whose hand it was; then the place hears of the threat. Returns his name.
 */
export function slay(o: Overworld, c: Cast, s: Settlement, i: number, seen: boolean): string | null {
  const l = c.folk[s.id], f = l?.[i];
  if (!l || !f) return null;
  const v = folkView(f), name = `${v.clan} ${v.name}`;
  l.splice(i, 1);
  if (c.bonds) delete c.bonds[f[0]];
  tell(c, { day: today(o), a: 'body', k: seen ? 'slew' : 'died', who: seen ? PARTY_ID : NOBODY, at: s.node, n: Math.floor((o.day - v.born) / YEAR_DAYS), why: { k: 'slain', name, post: v.jobName } });
  if (seen) spreadWord(o, c, s.node, 'threat', PEOPLE.word.kill);
  return name;
}
/** Is a door of this place shut because the party killed who kept it? The day it opens, or 0. */
export function doorShut(o: Overworld, s: Settlement, post: string): number {
  const until = o.cast?.shut?.[`${s.id}:${post}`];
  return until !== undefined && until > o.day ? until : 0;
}

// ------------------------------------------------------------------ STRUCTURE
/** A school opens: a hall is raised, a cave is taken, an order is sworn. */
export function openSchool(o: Overworld, c: Cast, k: string, name: string, node: number, why: AnnalWhy, f?: number): School {
  const sc: School = { id: c.schoolSeq++, k, name, node, since: today(o) };
  if (f !== undefined) sc.f = f;
  c.schools.push(sc);
  tell(c, { day: today(o), a: 'structure', k: 'opened', who: NOBODY, at: node, why: { ...why, name } });
  return sc;
}
/** The party is given a rank in a school (and is of no other school any more), or leaves it (rank 0). */
export function setRank(o: Overworld, c: Cast, sc: School, r: number, why: AnnalWhy): void {
  if (r <= 0) { if (c.member?.sc === sc.id) delete c.member; }
  else c.member = { sc: sc.id, r, day: today(o) };
  tell(c, { day: today(o), a: 'membership', k: r > 0 ? 'ranked' : 'unranked', who: PARTY_ID, at: sc.node, n: r, why: { ...why, post: sc.name } });
  CHANGES.n++;
}
/** A school closes: its doors are shut for good, and its people hold no post of it any more. */
export function closeSchool(o: Overworld, c: Cast, sc: School, why: AnnalWhy): void {
  c.schools = c.schools.filter((x) => x.id !== sc.id);
  for (const p of c.people) if (p.post?.sc === sc.id) { delete p.post; delete p.mover; p.since = today(o); }
  tell(c, { day: today(o), a: 'structure', k: 'closed', who: NOBODY, at: sc.node, why: { ...why, name: sc.name } });
}
/** A school's seat is another place now (a knight order follows its crown; the branch hall follows the home). */
export function seatSchool(o: Overworld, c: Cast, sc: School, node: number, why: AnnalWhy): void {
  if (sc.node === node) return;
  sc.node = node;
  tell(c, { day: today(o), a: 'structure', k: 'reseated', who: NOBODY, at: node, why: { ...why, name: sc.name } });
}
/** A gravestone is cut: all that is kept of the dead (about 60 bytes). */
export function stoneFor(o: Overworld, p: Person): Stone {
  const st: Stone = { id: p.id, n: `${p.clan} ${p.name}`, ...(p.sex ? { x: 1 as const } : {}), b: Math.floor(p.born / YEAR_DAYS) + 1, d: Math.floor((p.died ?? o.day) / YEAR_DAYS) + 1, at: p.node, w: p.why?.k === 'fall' ? p.why.fact ?? 'fall' : p.why?.k ?? 'age' };
  if (p.post) { st.p = p.post.k; if (p.post.f !== undefined) st.f = p.post.f; if (p.post.sc !== undefined) st.sc = p.post.sc; if (p.post.k === 'ruler' || p.post.k === 'master') st.k = 1; }
  return st;
}
/**
 * THE PARTY RAZED A PLACE (broke its hall, burnt it out, emptied it): the owner's "Ruined Their Life". Of its
 * residents AT MOST PEOPLE.standouts with a spark (`bold`, `vengeful`, `martial_talent`) is named, with a grudge
 * against the party; every other survivor stays a resident, and the place's fear is told as threat. Returns the
 * standout, if there was one.
 */
export function ruin(o: Overworld, c: Cast, s: Settlement, why: AnnalWhy): Person | null {
  tell(c, { day: today(o), a: 'structure', k: 'razed', who: PARTY_ID, at: s.node, why: { ...why, s: s.id } });
  spreadWord(o, c, s.node, 'threat', PEOPLE.word.ruin);
  const folk = c.folk[s.id] ?? [];
  let out: Person | null = null;
  for (let n = 0, i = 0; i < folk.length && n < PEOPLE.standouts; i++) {
    if (!hasSpark(folk[i])) continue;
    const p = raise(o, c, s, i, 'ruined');
    if (!p) continue;
    p.mind = { trust: -60, fear: 30, aff: -80, met: today(o) };
    makeTie(c, p, PARTY_ID, 'grudge', PEOPLE.tieMost, today(o));
    out ??= p; n++; i--;
  }
  return out;
}
