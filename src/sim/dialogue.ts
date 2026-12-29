// A VOICE (Phase 4 of the overworld, piece 3): what can be said to one of the world's people, and what he answers.
//
// WHAT IS SAID IS ALWAYS THE RULES' OWN: a place's prices and their reasons (`boardWhy`), where its roads go, what
// its people's annals hold, what it has heard of the party, the person's own post, years, wants, kin and ties. The
// voice (src/data/lines.ts) only chooses HOW it is said: the narrator's line, by his mood toward the party and what
// his hands are busy with. It never invents a reason.
//
// WHETHER HE ANSWERS is the brief's sum: trust + Presence + warmth + the situation >= how touchy the topic is.
// Short of it he asks "why do you want to know?": answer plainly, turn it aside, or lie. A lie is weighed against
// how sharp he is, and a lie that is caught is remembered (`catchLie`).
//
// A person changes only by src/sim/acts.ts (`sway`, `catchLie`, `give`, `bond`); nothing here writes to the world.
// A conversation is the screen 'talk' of the one who speaks (`Player.menu.talk`): it is never saved.

import { DEEDS, type Deed, ASKS_WHY, DECLINES, GESTURES, LEADS, LEADS_PRICE, type Mood, ABOVE_BOUT, NO_TECHNIQUES, PILLARS, REFUSALS, SHAPES, TAG_SAID, TALK, TOPICS, type Topic, WHYS, type Why } from '../data/lines';
import { GOODS, GOOD_NAMES, TIERS, YEAR_DAYS } from '../data/overworld';
import { POSTS, type Tag, WANT_WORDS } from '../data/people';
import { HANDS, HIRES } from '../data/jobs';
import { bond, catchLie, give, sway } from './acts';
import { RANKS, TRIAL } from '../data/schools';
import { markTrust } from './defeat';
import { boutNeed, memberOf, practiceWith, rankTrust, schoolOfPerson, standingWords, startSpar, trialWith } from './schools';
import { partyRung } from './spine';
import { cheer, dismissHand, handOf, handOfPerson, handView, hire, hireOffers, setFollow } from './hire';
import { anyOf, type Cast, folkView, fullName, holderOf, nameById, PARTY_ID, type Person, personOf, placeName, stoneOf, yearsOld } from './cast';
import { priceParts } from './economy';
import { type Overworld, roadsFrom, type Settlement, settlementAt, settlementOf } from './overworld';
import { wordOfYou } from './people';
import { annalWords } from './peoplewords';
import { mark, pillarsNow } from './pillars';
import { type Seen, bodyOf, rowGone, seenOf } from './presence';
import { boardWhy, priceMark } from './pricewords';
import { heardRows } from './roadwords';
import { factWords } from './inspect';
import type { Player, TalkLine, World } from './types';
import { lawName, lawOf, priceAt } from './wanted';

// ------------------------------------------------------------------ whom the party speaks with
/** One of the world's people as a conversation needs him: a named person, or a resident (who has no sliders, and whose bond with the party stands for his mind). */
export interface Subject {
  key: string; seen: Seen;
  person?: Person; folk?: { s: Settlement; i: number; wage: number; job: string };
  /** one of the party's own hands (a resident in its service, or the named person who is its steward): his id; and what a resident or a hand does and is paid */
  hand?: number; job?: string; wage?: number;
  node: number; sett?: Settlement;
  trust: number; fear: number; aff: number; lies: number;
  tags: readonly Tag[]; honor: number; greed: number; boldness: number; cunning: number;
  /** what his hands are busy with: his post, or his job */
  craft: string;
  grudge: boolean;
}
export function subjectOf(o: Overworld, key: string): Subject | null {
  const c = o.cast, seen = seenOf(o, key);
  if (!c || !seen) return null;
  if (key[0] === 'p') {
    const p = personOf(c, Number(key.slice(1)));
    if (!p) return null;
    const m = p.mind;
    const mine = handOfPerson(o, p.id);
    const rank = rankTrust(o, p, settlementAt(o, p.node)?.faction) + markTrust(o); // (a school's mark on you: src/sim/defeat.ts)
    return { key, seen, person: p, ...(mine ? { hand: mine.id, job: HIRES[mine.job]?.name, wage: mine.wage } : {}), node: p.node, sett: settlementAt(o, p.node), trust: (m?.trust ?? 0) + rank, fear: m?.fear ?? 0, aff: m?.aff ?? 0, lies: m?.lies ?? 0, tags: p.tags, honor: p.sl[0] ?? 0, greed: p.sl[1] ?? 0, boldness: p.sl[2] ?? 0, cunning: p.sl[3] ?? 0, craft: p.post?.k ?? 'any', grudge: p.ties.some((t) => t.id === PARTY_ID && t.k === 'grudge') };
  }
  if (key[0] === 'h') {
    const h = handOf(o, Number(key.slice(1))), hs = h ? settlementOf(o, h.s) : undefined;
    if (!h || !hs || !h.f) return null;
    const hv = folkView(h.f), aff = h.loy - 50;
    return { key, seen, hand: h.id, job: HIRES[h.job]?.name ?? 'hand', wage: h.wage, node: hs.node, sett: hs, trust: Math.round(aff / 2) + 20, fear: 0, aff, lies: 0, tags: hv.tags, honor: 0, greed: 0, boldness: 0, cunning: 0, craft: hv.job, grudge: false };
  }
  const [sid, row] = key.slice(1).split(':').map(Number), s = settlementOf(o, sid), f = s ? c.folk[s.id]?.[row] : undefined;
  if (!s || !f) return null;
  const v = folkView(f), b = c.bonds?.[f[0]] ?? 0;
  return { key, seen, folk: { s, i: row, wage: v.wage, job: v.jobName }, job: v.jobName, wage: v.wage, node: s.node, sett: s, trust: Math.round(b / 2), fear: 0, aff: b, lies: 0, tags: v.tags, honor: 0, greed: 0, boldness: 0, cunning: 0, craft: v.job, grudge: false };
}

const mix = (a: number, b: number): number => { let x = (Math.imul(a ^ 0x9e3779b1, 0x85ebca6b) ^ Math.imul(b + 0x7f4a7c15, 0xc2b2ae35)) >>> 0; x ^= x >>> 15; x = Math.imul(x, 0x2c1b3c6d) >>> 0; return (x ^ (x >>> 13)) >>> 0; };
const pick = <T>(list: readonly T[], seed: number): T => list[seed % list.length];
const listed = (a: readonly string[]): string => (a.length > 1 ? `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}` : a[0] ?? '');
const today = (o: Overworld): number => Math.floor(o.day);

/** His mood toward the party: the first of these that holds. */
export function moodOf(o: Overworld, s: Subject): Mood {
  const word = wordOfYou(o, { node: s.node } as Person), price = priceAt(o, s.sett);
  if (s.grudge || s.aff <= -TALK.warm) return 'hostile';
  if (s.fear >= TALK.afraid) return 'afraid';
  if (price > 0 || s.trust <= -TALK.wary || s.lies > 0 || (word.threat >= TALK.heard && word.threat > word.fame)) return 'wary';
  if (s.aff >= TALK.warm) return 'warm';
  if (word.fame >= TALK.heard) return 'curious';
  return 'plain';
}
/** The mood in a word, for a page. */
export const MOOD_WORDS: Record<Mood, string> = { hostile: 'hates you', afraid: 'afraid of you', wary: 'wary of you', warm: 'warm toward you', curious: 'curious about you', plain: 'has no quarrel with you' };

/** THE SUM (the brief's): trust + Presence + warmth + the situation. */
export function openness(w: World, s: Subject): number {
  const o = w.overworld, word = wordOfYou(o, { node: s.node } as Person);
  const warmth = s.aff / 2 + (s.tags.includes('gossip') ? TALK.gossip : 0) + (s.tags.includes('soft_hearted') ? TALK.soft : 0) + (s.tags.includes('hates_small_talk') ? TALK.curt : 0);
  const situation = (priceAt(o, s.sett) > 0 ? TALK.price : 0) + (s.grudge ? TALK.grudge : 0) + (word.fame >= TALK.heard ? TALK.fame : 0) + (s.fear >= TALK.afraid ? TALK.fearful : 0);
  return s.trust + pillarsNow(w.run).pre * TALK.presence + warmth + situation;
}

// ------------------------------------------------------------------ the narrator
const fill = (t: string, s: Subject): string => {
  const f = s.seen.sex === 1;
  return t.replace(/\{He\}/g, f ? 'She' : 'He').replace(/\{he\}/g, f ? 'she' : 'he').replace(/\{his\}/g, f ? 'her' : 'his').replace(/\{him\}/g, f ? 'her' : 'him').replace(/\{what\}/g, s.seen.what.replace(/^an? /, 'the ')).replace(/\{What\}/g, s.seen.what.replace(/^an? /, 'the ').replace(/^./, (x) => x.toUpperCase()));
};
/** The narrator's line before an answer: how he is (his mood), and what his hands are busy with (what he is). */
export function narrate(w: World, s: Subject, turn: number): string {
  const o = w.overworld, mood = moodOf(o, s), seed = mix(mix(s.seen.seed ^ o.seed, today(o)), turn);
  const leads = mood === 'wary' && priceAt(o, s.sett) > 0 ? LEADS_PRICE : LEADS[mood];
  const own = GESTURES[s.craft] ?? [], gestures = own.length && seed % 3 ? own : GESTURES.any;
  // ("a price on HIS head" is the stranger's: the party's)
  const lead = pick(leads, seed >>> 3).replace('{his} head', 'his head');
  // (the line's shape varies, and mostly simply stops: the owner, archive N150)
  return fill(pick(SHAPES, seed >>> 15).replace('{lead}', lead).replace('{gesture}', pick(gestures, seed >>> 9)), s);
}

// ------------------------------------------------------------------ what he knows: the rules' own facts, in his words
function ofPlace(w: World, s: Subject): string {
  const o = w.overworld, c = o.cast!, t = s.sett, name = placeName(o, c, s.node);
  if (!t) { const sc = c.schools.find((x) => x.node === s.node); return sc ? `"This is ${name}. ${sc.name} keeps its court here, and keeps to itself."` : `"This is ${name}. There is not much to tell."`; }
  const out = [`${t.name}: a ${(TIERS[t.tier]?.name ?? 'place').toLowerCase()} of some ${Math.max(1, Math.round(t.people))} souls, under ${lawName(o, lawOf(o, t))}.`];
  const head = holderOf(c, 'head', { s: t.id });
  if (head && head !== s.person) out.push(`${fullName(head)} speaks for us.`);
  else if (head) out.push('I speak for it.');
  const marks = GOODS.map((g) => ({ g, mark: priceMark(priceParts(o, t, g).mult) }));
  const high = marks.find((m) => m.mark === 'high'), cheap = marks.find((m) => m.mark === 'cheap');
  const priced = (g: (typeof GOODS)[number]): string => `${GOOD_NAMES[g]} ${g === 'lux' ? 'are' : 'is'} ${boardWhy(o, t, g).replace(/^./, (x) => x.toLowerCase())}`;
  if (high) out.push(priced(high.g));
  if (cheap) out.push(priced(cheap.g));
  if (!high && !cheap) out.push('Prices are about what they are anywhere.');
  const sc = c.schools.find((x) => x.node === s.node);
  if (sc) out.push(`${sc.name.replace(/^./, (x) => x.toUpperCase())} keeps its court here.`);
  return `"${out.join(' ')}"`;
}
function ofRoads(w: World, s: Subject): string {
  const o = w.overworld, c = o.cast!, to = roadsFrom(o, s.node).map((h, i) => (h === 1 ? i : -1)).filter((i) => i >= 0);
  if (!to.length) return '"No road leaves here that I would call a road."';
  const out = [`From here the roads go to ${listed(to.map((n) => placeName(o, c, n)))}.`];
  const walked = [...new Set((o.parties ?? []).filter((p) => p.kind === 'patrol' && (p.from === s.node || p.to === s.node)).map((p) => (p.from === s.node ? p.to : p.from)))];
  if (walked.length) out.push(`Soldiers walk the road to ${listed(walked.map((n) => placeName(o, c, n)))} this season.`);
  const row = s.sett ? heardRows(o, s.sett)[0] : undefined;
  if (row) {
    const high = GOODS.filter((_, i) => priceMark(row.mult[i]) === 'high').map((g) => GOOD_NAMES[g].toLowerCase()), cheap = GOODS.filter((_, i) => priceMark(row.mult[i]) === 'cheap').map((g) => GOOD_NAMES[g].toLowerCase());
    if (high.length || cheap.length) out.push(`Word from ${row.name}, ${row.days} day${row.days === 1 ? '' : 's'} old: ${[high.length ? `${listed(high)} high there` : '', cheap.length ? `${listed(cheap)} cheap` : ''].filter(Boolean).join(', ')}.`);
  }
  return `"${out.join(' ')}"`;
}
function ofNews(w: World, s: Subject): string {
  const o = w.overworld, c = o.cast!, most = TALK.news + (s.tags.includes('gossip') ? 2 : 0);
  const told = c.annals.filter((a) => a.at === s.node).slice(-most).reverse().map((a) => annalWords(o, c, a)).filter((t) => !!t);
  // (and what befell the place itself: the chronicle's newest fact of it, with the reason the rules wrote down)
  const fact = [...o.chronicle].reverse().find((f) => f.where === s.node), words = fact ? factWords(o, fact) : '';
  if (words && told.length < most) told.push(words);
  return told.length ? `"${told.join(' ')}"` : '"Nothing worth the telling. It has been quiet here."';
}
/** How many roads lie between two places (the fewest), or -1. */
const roadsBetween = (o: Overworld, a: number, b: number): number => { const h = roadsFrom(o, a)[b]; return Number.isFinite(h) ? h : -1; };
function ofTower(w: World, s: Subject): string {
  const o = w.overworld, c = o.cast!, far = roadsBetween(o, s.node, o.home), word = wordOfYou(o, { node: s.node } as Person);
  const out = [far === 0 ? 'Its Gate stands here, as you well know.' : far > 0 ? `Its Gate stands at ${placeName(o, c, o.home)}, ${far} road${far === 1 ? '' : 's'} from here.` : `Its Gate stands at ${placeName(o, c, o.home)}.`];
  if (word.fame >= TALK.heard && w.run.segmentsCleared > 0) out.push(`They say you have cleared ${w.run.segmentsCleared} of its lands.`);
  out.push(s.tags.includes('pious') ? 'Heaven set it there to sort us.' : s.tags.includes('bold') || s.tags.includes('martial_talent') ? 'One day I will climb it myself.' : s.tags.includes('soft_hearted') ? 'I pray for those who go up.' : 'It is not for the likes of me.');
  return `"${out.join(' ')}"`;
}
function ofYou(w: World, s: Subject): string {
  const o = w.overworld, word = wordOfYou(o, { node: s.node } as Person), price = priceAt(o, s.sett), out: string[] = [];
  if (price > 0 && s.sett) out.push(`There is a price of ${Math.round(price)} gems on your head here, under ${lawName(o, lawOf(o, s.sett))}.`);
  if (word.threat >= TALK.heard) out.push('People here have heard what you have done, and are afraid of you.');
  if (word.fame >= TALK.heard) out.push('Your name is known here: they say you are one to watch.');
  if (!out.length) out.push('Nobody here has heard of you.');
  out.push(s.lies > 0 ? 'You lied to me once. I have not forgotten it.' : s.aff >= TALK.warm ? 'For myself, I like you well.' : s.trust <= -TALK.wary ? 'For myself, I do not trust you.' : 'For myself, I have no quarrel with you.');
  return `"${out.join(' ')}"`;
}
function ofSelf(w: World, s: Subject): string {
  const o = w.overworld, p = s.person;
  if (!p) return `"${s.seen.name}. I am ${s.hand !== undefined ? `your ${s.job}` : `a ${(s.job ?? 'hand').toLowerCase()}`} here, for ${s.wage ?? 0} gems a season. ${s.tags.length ? TAG_SAID[s.tags[0]].i : 'There is no more to me than that.'}"`;
  const held = p.since !== undefined ? Math.floor((o.day - p.since) / YEAR_DAYS) : 0;
  const out = [`${fullName(p)}. ${yearsOld(p, o.day)} years old.`, p.post ? `${s.seen.what.replace(/^./, (x) => x.toUpperCase())}${held >= 1 ? ` these ${held} year${held === 1 ? '' : 's'}` : ', and new to it'}.` : 'I hold no post.'];
  if (p.want[0]) out.push(`What I want is ${WANT_WORDS[p.want[0]]}${p.want[1] ? `, and ${WANT_WORDS[p.want[1]]}` : ''}.`);
  if (p.tags[0]) out.push(TAG_SAID[p.tags[0]].i);
  return `"${out.join(' ')}"`;
}
function ofKin(w: World, s: Subject): string {
  const o = w.overworld, c = o.cast!, p = s.person;
  if (!p) { const head = s.sett ? holderOf(c, 'head', { s: s.sett.id }) : undefined; return `"My people are nobody you would know.${head ? ` I answer to ${fullName(head)}, like everyone here.` : ''}"`; }
  const out: string[] = [];
  for (const k of p.kin) {
    const q = anyOf(c, k.id), st = q ? undefined : stoneOf(c, k.id), dead = !personOf(c, k.id), woman = q ? q.sex === 1 : !!st?.x;
    const word = k.r === 'parent' ? (woman ? 'mother' : 'father') : k.r === 'child' ? (woman ? 'daughter' : 'son') : k.r === 'concubine' ? 'concubine' : woman ? 'wife' : 'husband';
    out.push(`${nameById(c, k.id)} ${dead ? 'was' : 'is'} my ${word}.`);
  }
  for (const t of p.ties) {
    const n = t.id === PARTY_ID ? 'you' : nameById(c, t.id);
    out.push(t.k === 'master' ? `${n} taught me.` : t.k === 'disciple' ? `I teach ${n}.` : t.k === 'patron' ? `I serve ${n}.` : t.k === 'client' ? `${n} follows me.` : t.k === 'rival' ? `${n} and I do not agree, and never will.` : t.k === 'friend' ? `${n} is a friend.` : `I have a score to settle with ${n}.`);
  }
  return out.length ? `"${out.join(' ')}"` : '"I have nobody. It is a quiet life."';
}
const ANSWERS: Record<Topic, (w: World, s: Subject) => string> = { place: ofPlace, roads: ofRoads, news: ofNews, tower: ofTower, you: ofYou, self: ofSelf, kin: ofKin };

// ------------------------------------------------------------------ the conversation
export interface TalkOption { id: string; label: string }
/** What can be said now: the things to ask about and the things to do; or, when he has asked why, the three answers. */
export function talkOptions(w: World, p: Player): { ask: TalkOption[]; act: TalkOption[]; why: TalkOption[] } {
  const none = { ask: [], act: [], why: [] }, who = p.menu?.kind === 'talk' ? p.menu.who : undefined, s = who ? subjectOf(w.overworld, who) : null;
  if (!s) return none;
  if (p.menu?.talk?.ask) return { ask: [], act: [], why: (Object.keys(WHYS) as Why[]).map((k) => ({ id: `why:${k}`, label: WHYS[k].label })) };
  // (he has said what he would be hired as: the answers are the work, each with its wage; one that cannot be done now is not offered)
  // (he has named the trial: stand to it, or not)
  if (p.menu?.talk?.bout) return { ask: [], act: [], why: [{ id: 'bout:go', label: p.menu.talk.bout === 'trial' ? 'STAND TO THE TRIAL' : 'STEP ONTO THE MATS' }, { id: 'bout:no', label: 'NOT NOW' }] };
  if (p.menu?.talk?.offer) return { ask: [], act: [], why: [...hireOffers(w, p, s.key).offers.filter((x) => !x.block).map((x) => ({ id: `hire:${x.job}`, label: `HIRE AS ${x.name.toUpperCase()} (${x.fights ? 'FIGHTS beside you' : 'does NOT fight'}): ${x.wage} GEMS` })), { id: 'hire:no', label: 'NOT NOW' }] };
  const act: Deed[] = ['talk', 'flatter', 'give', 'threaten'];
  if (serviceOf(w, s)) act.push('service');
  if (s.hand !== undefined) { if (HIRES[handOf(w.overworld, s.hand)?.job ?? '']?.follows) act.push('follow'); act.push('dismiss'); }
  else act.push('hire');
  if (s.person?.post?.k === 'master') act.push('learn');
  if (s.seen.fights) act.push('spar');
  return { ask: (Object.keys(TOPICS) as Topic[]).map((k) => ({ id: `ask:${k}`, label: TOPICS[k].label })), act: act.map((k) => ({ id: `do:${k}`, label: k === 'give' ? `GIVE ${TALK.gift} GEMS` : DEEDS[k].label })), why: [] };
}

/** The screen he keeps, if the party stands where he keeps it today: the inn's counter, the Hall's desk. */
function serviceOf(w: World, s: Subject): { kind: 'inn' | 'hall'; propId: number } | null {
  const use = s.seen.keeps === 'innkeeper' ? 'inn' : s.seen.keeps && POSTS[s.seen.keeps] && ['head', 'scribe', 'steward'].includes(s.seen.keeps) ? 'hall' : null;
  const q = use ? w.floor.props.find((x) => x.kind === 'fitting' && x.use === use) : undefined;
  return use && q ? { kind: use, propId: q.id } : null;
}

// (warming someone: so many times a day a person. Kept beside the cast, not in it: a day is 90 seconds)
const warmed = new WeakMap<Cast, Map<string, number>>();
function mayWarm(o: Overworld, c: Cast, s: Subject): boolean {
  const m = warmed.get(c) ?? new Map<string, number>(), k = `${s.person ? `p${s.person.id}` : `f${s.seen.seed}`}:${today(o)}`, n = m.get(k) ?? 0;
  warmed.set(c, m);
  if (n >= TALK.aDay) return false;
  if (m.size > 400) m.clear();
  m.set(k, n + 1);
  return true;
}

/** His mind moves (a named person's by `sway`, a resident's bond by `bond`). Returns the person a resident became, if this made him somebody to the party. */
function move(w: World, p: Player, s: Subject, d: { aff?: number; trust?: number; fear?: number }, why: string, quiet: boolean): Person | null {
  const o = w.overworld, c = o.cast!;
  // (one of the party's own hands: a kind word or a gift keeps him; a hard one does not)
  if (s.hand !== undefined) cheer(o, s.hand, why === 'gift' ? HANDS.gift : why === 'threat' ? -HANDS.unpaid : Math.sign(d.aff ?? 0) * HANDS.word);
  if (s.person) {
    const before = { aff: s.aff, fear: s.fear }, m = sway(o, c, s.person, d, { k: why }, quiet);
    if (before.aff < TALK.warm && m.aff >= TALK.warm) mark(w, 'pre', PILLARS.warmed);
    if (before.fear < TALK.afraid && m.fear >= TALK.afraid) mark(w, 'pre', PILLARS.cowed);
    return null;
  }
  const made = s.folk && d.aff ? bond(o, c, s.folk.s, s.folk.i, d.aff) : null;
  if (made) { mark(w, 'pre', PILLARS.friend); if (p.menu?.kind === 'talk') p.menu.who = `p${made.id}`; }
  return made;
}

function push(w: World, p: Player, s: Subject, you: string, says: string, narr?: string): void {
  if (p.menu?.kind !== 'talk') return;
  const t = (p.menu.talk ??= { log: [], n: 0 });
  t.n += 1;
  const line: TalkLine = { you: fill(you, s), narr: narr ?? narrate(w, s, t.n), says };
  t.log.push(line);
  if (t.log.length > TALK.keeps) t.log.splice(0, t.log.length - TALK.keeps);
}

function ask(w: World, p: Player, s: Subject, topic: Topic, bonus: number, afterWhy: boolean, you: string): boolean {
  const o = w.overworld, seed = mix(mix(s.seen.seed ^ o.seed, today(o)), Object.keys(TOPICS).indexOf(topic));
  if (moodOf(o, s) === 'hostile') { push(w, p, s, you, pick(REFUSALS, seed)); return false; }
  if (openness(w, s) + bonus >= TOPICS[topic].touch) {
    push(w, p, s, you, ANSWERS[topic](w, s));
    // (what is learned of a named person is kept: his page in PEOPLE tells it, and the first telling is a thing noticed)
    const m = s.person?.mind;
    if (m && topic === 'self' && !m.self) { m.self = 1; mark(w, 'per', PILLARS.learned); }
    if (m && topic === 'kin' && !m.told) { m.told = 1; mark(w, 'per', PILLARS.learned); }
    return true;
  }
  if (!afterWhy) { push(w, p, s, you, pick(ASKS_WHY, seed)); p.menu!.talk!.ask = topic; return false; }
  push(w, p, s, you, pick(DECLINES, seed));
  return false;
}

/** Would he catch a lie today, about this? The same answer all day (asking again does not roll again). */
export function catchesLie(w: World, s: Subject, topic: Topic): boolean {
  const o = w.overworld, chance = Math.max(TALK.caughtLeast, Math.min(TALK.caughtMost, TALK.caught + s.cunning * TALK.perCunning - pillarsNow(w.run).pre * TALK.perPresence));
  return mix(mix(s.seen.seed ^ o.seed ^ 0x11e5, today(o)), Object.keys(TOPICS).indexOf(topic)) / 0x100000000 < chance;
}

/**
 * THE PARTY SAYS SOMETHING to the one it speaks with: `what` is one of `talkOptions` ('ask:<topic>', 'do:<deed>',
 * 'why:<answer>'). What he answers is added to the conversation.
 */
export function say(w: World, p: Player, what: string): void {
  const o = w.overworld, c = o.cast, menu = p.menu;
  if (!c || menu?.kind !== 'talk' || !menu.who) return;
  const s = subjectOf(o, menu.who);
  if (!s) { p.menu = null; return; }
  const [kind, id] = what.split(':'), pending = menu.talk?.ask as Topic | undefined;
  if (menu.talk?.offer) menu.talk.offer = undefined; // (whatever is said next, the offer is answered or let lie)
  const bout = menu.talk?.bout;
  if (bout) menu.talk!.bout = undefined;
  if (kind === 'bout') {
    if (id !== 'go' || !bout) { push(w, p, s, 'You say another day.', '"The mats will be here."'); return; }
    const why = startSpar(w, p, s.key, bout === 'trial');
    if (why) push(w, p, s, 'You step forward.', '"Not today."', `It cannot be done: ${why}.`);
    return;
  }
  if (kind === 'hire') {
    if (id === 'no') { push(w, p, s, 'You say you will think on it.', '"As you like."'); return; }
    const old = bodyOf(w, s.key), was = s.folk ? { sid: s.folk.s.id, i: s.folk.i } : null, made = hire(w, p, s.key, id);
    if (typeof made === 'string') { push(w, p, s, 'You offer the work.', '"Then it cannot be."', `It cannot be done: ${made}.`); return; }
    // (he is another to the world now: a hand, or a named steward. His body and this conversation are his still)
    const v = handView(w, made), key = made.pid !== undefined ? `p${made.pid}` : `h${made.id}`;
    if (was) rowGone(w, was.sid, was.i);
    if (old) { if (made.with) old.dead = true; else old.who = key; }
    menu.who = key;
    w.events.push({ type: 'notice', text: `${v.name} is your ${v.jobName} now: ${v.wage} gems a season, the first paid.`, color: 0x8affc8 }, { type: 'save' });
    const after = subjectOf(o, key);
    if (after) push(w, p, after, `You count out ${v.wage} gems.`, made.with ? '"Lead on. I am behind you."' : made.job === 'steward' ? '"I will keep it as if it were my own. Better."' : '"Then I am yours, while the wage comes."', fill(`{He} is your ${v.jobName} now: {he} ${HIRES[made.job].does}.`, after));
    else if (made.with) p.menu = null;
    return;
  }
  // (to see that he is a named person who has now been spoken with: `sway` with nothing sets the day you met)
  if (s.person && s.person.mind?.met === undefined) sway(o, c, s.person, {}, { k: 'met' }, true);
  if (pending) {
    if (kind !== 'why' || !(id in WHYS)) return;
    menu.talk!.ask = undefined;
    const how = id as Why;
    if (how === 'aside') { push(w, p, s, WHYS.aside.you, '"As you like."'); return; }
    if (how === 'truth') { if (ask(w, p, s, pending, TALK.truth, true, WHYS.truth.you)) move(w, p, s, { trust: 1 }, 'talk', true); return; }
    if (catchesLie(w, s, pending)) {
      if (s.person) catchLie(o, c, s.person, { k: 'lie' }); else if (s.folk) bond(o, c, s.folk.s, s.folk.i, TALK.caughtBond);
      const after = subjectOf(o, s.key) ?? s;
      push(w, p, after, WHYS.lie.you, '"That is a lie. I will remember that you tried it."');
      return;
    }
    ask(w, p, s, pending, TALK.lie, true, WHYS.lie.you);
    return;
  }
  if (kind === 'ask' && id in TOPICS) { ask(w, p, s, id as Topic, 0, false, TOPICS[id as Topic].you); return; }
  if (kind !== 'do' || !(id in DEEDS)) return;
  const deed = id as Deed, you = DEEDS[deed].you, pronoun = s.seen.sex === 1 ? 'she' : 'he';
  const again = (): Subject => subjectOf(o, p.menu?.kind === 'talk' && p.menu.who ? p.menu.who : s.key) ?? s;
  const friend = (made: Person | null): string => (made ? ` (${fullName(made)} is somebody to you now: ${pronoun} will be remembered, and will remember.)` : '');
  switch (deed) {
    case 'talk': {
      if (s.tags.includes('hates_small_talk')) { move(w, p, s, TALK.talkHated, 'talk', true); push(w, p, again(), you, '"Is there something you want?"', fill('{He} does not hide that this bores {him}: {what} hates small talk.', s)); return; }
      if (!mayWarm(o, c, s)) { push(w, p, s, you, '"We have talked enough for one day."'); return; }
      const gossip = s.tags.includes('gossip'), made = move(w, p, s, gossip ? TALK.talkGossip : TALK.talk, 'talk', true);
      push(w, p, again(), you, (gossip ? ofNews(w, s) : '"Well. It is good to pass the time with someone."') + friend(made));
      return;
    }
    case 'flatter': {
      if (!mayWarm(o, c, s)) { push(w, p, s, you, '"Enough of that for one day."'); return; }
      if (s.tags.includes('vain')) { const made = move(w, p, s, TALK.flatterVain, 'flattery', true); push(w, p, again(), you, `"You have an eye, I will say that."${friend(made)}`, fill('{He} drinks it in: {what} is vain.', s)); return; }
      if (s.cunning >= TALK.sharp) { move(w, p, s, TALK.flatterSharp, 'flattery', true); push(w, p, again(), you, '"And what is it you want from me?"', fill('{He} sees straight through it.', s)); return; }
      const made = move(w, p, s, TALK.flatter, 'flattery', true);
      push(w, p, again(), you, `"Kind of you to say."${friend(made)}`);
      return;
    }
    case 'give': {
      if (p.gems < TALK.gift) { push(w, p, s, you, '"Your purse is empty."', 'You have not the gems.'); return; }
      if (s.honor >= TALK.proud && s.trust < 0) { push(w, p, s, you, '"Keep it. I am not bought."', fill('{He} pushes the purse back across to you.', s)); return; }
      if (!mayWarm(o, c, s)) { push(w, p, s, you, '"No more today. People will talk."', fill('{He} waves the purse away.', s)); return; }
      p.gems -= TALK.gift;
      if (s.person) give(o, c, null, s.person, TALK.gift, { k: 'gift' });
      const made = move(w, p, s, { aff: Math.round(TALK.giftAff + Math.max(0, s.greed) * TALK.giftPerGreed), trust: TALK.giftTrust }, 'gift', true);
      push(w, p, again(), you, `"That is generous. I thank you."${friend(made)}`, fill(`{He} takes the ${TALK.gift} gems.`, s));
      return;
    }
    case 'threaten': {
      const his = s.seen.level + (s.tags.includes('bold') ? TALK.boldLevels : 0), tells = p.level >= his + TALK.threatOver || wordOfYou(o, { node: s.node } as Person).threat >= TALK.threatWord;
      if (s.person) move(w, p, s, tells ? TALK.threat : TALK.threatFails, 'threat', false);
      else if (s.folk) bond(o, c, s.folk.s, s.folk.i, TALK.threatBond);
      else if (s.hand !== undefined) cheer(o, s.hand, -HANDS.unpaid);
      push(w, p, again(), you, tells ? '"There is no need for that. Ask what you came to ask."' : '"You do not frighten me."', fill(tells ? '{He} goes pale, and steps back.' : '{He} looks at your hand, and then at you, and does not move.', s));
      return;
    }
    case 'service': {
      const sv = serviceOf(w, s);
      if (!sv) { push(w, p, s, you, '"Not here. Find me where I keep it."'); return; }
      p.menu = { kind: sv.kind, propId: sv.propId };
      return;
    }
    case 'hire': {
      const h = hireOffers(w, p, s.key), open = h.offers.filter((x) => !x.block), shut = h.offers.filter((x) => x.block);
      if (!h.offers.length) { push(w, p, s, you, h.no); return; }
      const cannot = (shut.length ? ` (Not as ${listed(shut.map((x) => `${x.name}: ${x.block}`))}.)` : '') + (h.note ? ` (${h.note})` : '');
      if (!open.length) { push(w, p, s, you, '"Not as things stand."', `It cannot be done: ${listed(shut.map((x) => `as ${x.name}, ${x.block}`))}.`); return; }
      push(w, p, s, you, `"I would. As ${listed(open.map((x) => `${x.name}${x.fights ? ', to fight beside you,' : ''} for ${x.wage} gems a season`))}; the first season paid now."${cannot}`);
      menu.talk!.offer = true;
      return;
    }
    case 'follow': {
      const why = s.hand !== undefined ? setFollow(w, s.hand, true) : 'not yours';
      if (why) { push(w, p, s, fill(you, s), '"Not now."', `It cannot be done: ${why}.`); return; }
      const e = bodyOf(w, s.key);
      if (e) e.dead = true;
      w.events.push({ type: 'notice', text: `${s.seen.name} walks with you.`, color: 0x8affc8 });
      p.menu = null;
      return;
    }
    case 'dismiss': {
      if (s.hand === undefined) return;
      const e = bodyOf(w, s.key), name = s.seen.name;
      dismissHand(w, s.hand);
      // (a resident goes back among his place's people: the last row of its list is his now)
      const back = s.sett && !s.person ? `f${s.sett.id}:${(c.folk[s.sett.id]?.length ?? 1) - 1}` : s.key;
      if (e && !s.person) e.who = back;
      menu.who = back;
      w.events.push({ type: 'notice', text: `${name} is in your service no longer.`, color: 0xc8bca8 }, { type: 'save' });
      const after = subjectOf(o, back);
      if (after) push(w, p, after, fill(you, s), '"So be it."'); else p.menu = null;
      return;
    }
    case 'learn':
      if (s.person?.post?.k !== 'master') { push(w, p, s, you, '"I am no master. Ask at a school."'); return; }
      push(w, p, s, you, `"${NO_TECHNIQUES}."`, fill('{He} shakes {his} head.', s));
      return;
    case 'spar':
      {
        if (!s.seen.fights) { push(w, p, s, you, '"I am no fighter."'); return; }
        const sc = schoolOfPerson(c, s.person), rung = partyRung(w), t = trialWith(o, s.person, rung), mine = memberOf(o), plain = boutNeed(TRIAL.practice, rung, s.person);
        if (!sc || !s.person) { push(w, p, s, you, '"I do not play at fighting. Ask at a school: its first disciple gives the trial."'); return; }
        if (bodyOf(w, s.key) === undefined) { push(w, p, s, you, '"Not here."'); return; }
        if (t && !t.block) {
          push(w, p, s, you, `"Then stand to the trial for a ${t.name} of ${sc.name}. ${t.you} touches of yours before ${t.him} of mine. Nobody is hurt on these mats."`,
            `A ${t.name}'s rank opens ${t.opens}. ${standingWords(o, sc)}${t.leaves ? ` You would be of ${t.leaves} no longer.` : ''}${t.below ? ` ${ABOVE_BOUT}` : ''}`);
          menu.talk!.bout = 'trial';
          return;
        }
        if (practiceWith(o, s.person)) {
          push(w, p, s, you, plain.below ? `"A bout, then. ${plain.you} touches of yours, before ${plain.him} of mine."` : `"A bout, then. ${plain.you} touches."`, plain.below ? ABOVE_BOUT : t?.block ? `(${t.block.charAt(0).toUpperCase()}${t.block.slice(1)}.)` : mine ? `You are a ${RANKS[mine.r].name} here: there is no rank above it.` : '');
          menu.talk!.bout = 'practice';
          return;
        }
        push(w, p, s, you, '"The court is for its own."', t?.block ? `It cannot be done: ${t.block}.` : '');
        return;
      }
  }
}
