// THE WORLD'S PEOPLE, SEEN (Phase 4 of the overworld, piece 2: docs/OVERWORLD_PHASE4.md).
//
// The cast (src/sim/cast.ts) says who lives in a place. This file says where each of them is TODAY, and stands them
// there as bodies while the party is in the place.
//
// - WHERE A PERSON IS IS NEVER STORED. It is worked out from the day and who he is (`whereOf`): at his post on most
//   days (the innkeeper behind his counter, the elder in the Hall, a master in his court), in the streets or at the
//   inn on the others. The same answer for everyone, on every machine, and nothing added to the save.
// - A BODY IS A ROW OF `w.enemies` AT PEACE, with `who`: the key of the person he is ('p<id>', or 'f<place>:<row>'
//   for a resident: the keys of `peopleCard`). At most PRESENCE.most at once. They are set down when the party walks
//   in and taken off when it leaves; the anonymous people of the streets (the `folk` of src/sim/nodes.ts) are now
//   only the spots these stand on.
// - A BLOW IS THE WORLD'S (the owner's mutation "Body"): whoever of the place sees it is a witness (the same rule as
//   on the roads: the living who saw). Witnessed, the law of the place puts a price on the party's head (`setPrice`)
//   and those who saw think the worse of it; a guard draws steel, the others run. A killing is `die` (a named person:
//   his kin hold the grudge) or `slay` (a resident), with the party's hand named only if somebody saw.

import { PLAYER, TILE } from '../data/balance';
import { POSTS } from '../data/people';
import { HIRES, JOBS } from '../data/jobs';
import { handOf, handSlain } from './hire';
import { BODY_LOOKS, PRESENCE, ROOMS } from '../data/rooms';
import { PILLARS } from '../data/lines';
import { mark } from './pillars';
import { YEAR_DAYS } from '../data/overworld';
import { CHANGES, die, slay, spreadWord, sway } from './acts';
import { PEOPLE } from '../data/people';
import { type Folk, type Hand, type Person, PARTY_ID, folkView, fullName, hasSpark, livingAt, personOf, yearsOld } from './cast';
import { blocked, dist, MET, moveBody } from './core';
import { ALARM, SPINE } from '../data/spine';
import { SPARKS } from '../data/people';
import { endAlarm, raiseAlarm, willFight } from './alarm';
import { kitOfPost, kitOfWatch, standUp } from './martial';
import { rungOf, watchRung } from './spine';
import { hereFloor } from './here';
import { type Overworld, type Settlement, settlementAt, settlementOf } from './overworld';
import { partyOf } from './roads';
import { roomsAt } from './rooms';
import type { Enemy, Floor, World } from './types';
import { lawName, lawOf, setPrice } from './wanted';

/** One of a place's people, as he is seen today. */
export interface Seen {
  key: string; // 'p<id>' or 'f<settlement>:<row>'
  name: string; // his whole name
  what: string; // what he is seen to be: "the innkeeper", "a guard"
  look: string; // his picture
  sex: 0 | 1; age: number;
  fights: boolean; // he answers a blow with steel: the watch, a fighting post, anyone who stands on the Tower's first rung or higher
  level: number; // the level he fights at: his rung and one
  rung: number; kit: string; // THE SPINE: the rung he stands on, and how he fights (a row of MARTIAL: src/sim/martial.ts)
  watch?: true; // he is of the place's watch: he comes to its alarm (src/sim/alarm.ts)
  nerve?: true; // no fighter, but one who may take up what is to hand when the alarm is raised (militia)
  named: boolean; mover: boolean;
  keeps?: string; // the post he keeps today, if he is at it
  seed: number; // (a resident's own seed: so a row that moved is never taken for him)
}

const mix = (a: number, b: number): number => { let x = (Math.imul(a ^ 0x9e3779b1, 0x85ebca6b) ^ Math.imul(b + 0x7f4a7c15, 0xc2b2ae35)) >>> 0; x ^= x >>> 15; x = Math.imul(x, 0x2c1b3c6d) >>> 0; return (x ^ (x >>> 13)) >>> 0; };
const day0 = (o: Overworld): number => Math.floor(o.day);

/** The posts of fighters: their holders answer a blow. */
const FIGHTING = new Set(['captain', 'marshal', 'master', 'disciple', 'prodigy', 'chief', 'ruler', 'heir']);
/** ...and those of them who lead a place's watch: they come to its alarm with it. */
const WATCH_POSTS = new Set(['captain', 'marshal']);

/** The room a named person is in today (one of the place's rooms), or null: in the streets. */
export function whereOf(o: Overworld, p: Person, day = day0(o), rooms: readonly string[] = roomsAt(o, p.node)): string | null {
  const h = mix(p.id, day), own = p.post ? rooms.find((r) => ROOMS[r].posts.includes(p.post!.k)) : undefined;
  if (own && h % 10 < PRESENCE.keepsPost) return own;
  if (rooms.includes('inn') && (p.tags.includes('drunkard') || (h >>> 8) % 10 < PRESENCE.atInn)) return 'inn';
  return null;
}
/** The room a resident is in today, or null: in the streets. */
function whereFolk(seed: number, job: string, day: number, rooms: readonly string[]): string | null {
  const own = rooms.find((r) => ROOMS[r].jobs.includes(job));
  if (own) return own;
  if (JOBS[job]?.fights) return null; // (a guard walks his streets)
  return rooms.includes('inn') && mix(seed, day) % 10 < PRESENCE.folkAtInn ? 'inn' : null;
}

function seenPerson(o: Overworld, p: Person, keeps: boolean): Seen {
  const k = p.post?.k, age = yearsOld(p, o.day), rung = rungOf(p.might), fighter = (!!k && FIGHTING.has(k)) || p.might >= 25;
  const look = (k && BODY_LOOKS.posts[k]) || (age >= BODY_LOOKS.oldAge ? BODY_LOOKS.old : p.sex ? BODY_LOOKS.woman : BODY_LOOKS.man);
  return { key: `p${p.id}`, name: fullName(p), what: k ? `the ${POSTS[k]?.name ?? k}` : p.sex ? 'a woman of the place' : 'a man of the place', look, sex: p.sex, age,
    fights: fighter || rung >= 1, level: rung + 1, rung, kit: fighter ? kitOfPost(k) : 'folk', ...(k && WATCH_POSTS.has(k) ? { watch: true as const } : {}), ...(SPARKS.some((t) => p.tags.includes(t)) ? { nerve: true as const } : {}),
    named: true, mover: !!p.mover, ...(keeps && k ? { keeps: k } : {}), seed: p.id };
}

function seenFolk(o: Overworld, s: Settlement, f: Folk, i: number): Seen {
  const v = folkView(f), grunt = v.job === 'grunt', rung = !v.fights ? 0 : grunt ? SPINE.grunt : watchRung(o, s); // (a sword for hire is no man of the watch: he stands on his own rung)
  return { key: `f${s.id}:${i}`, name: `${v.clan} ${v.name}`, what: `a ${v.jobName}`, look: BODY_LOOKS.jobs[v.job] ?? (v.sex ? BODY_LOOKS.woman : BODY_LOOKS.man), sex: v.sex, age: Math.floor((o.day - v.born) / YEAR_DAYS),
    fights: v.fights, level: rung + 1, rung, kit: v.fights ? kitOfWatch(v.seed) : 'folk', ...(v.fights && !grunt ? { watch: true as const } : {}), ...(!v.fights && (v.strength >= ALARM.nerve || hasSpark(f)) ? { nerve: true as const } : {}), named: false, mover: false, seed: v.seed };
}

/** One of the party's own hands who works in this place (a resident in its service: src/sim/hire.ts), as he is seen. His key is 'h<the hand's id>'. */
function seenHand(o: Overworld, s: Settlement, h: Hand): Seen | null {
  if (!h.f) return null;
  const v = folkView(h.f);
  return { key: `h${h.id}`, name: `${v.clan} ${v.name}`, what: `your ${HIRES[h.job]?.name ?? 'hand'}`, look: BODY_LOOKS.jobs[v.job] ?? (v.sex ? BODY_LOOKS.woman : BODY_LOOKS.man), sex: v.sex, age: Math.floor((o.day - v.born) / YEAR_DAYS),
    fights: false, level: 1, rung: 0, kit: 'folk', named: false, mover: false, seed: v.seed };
}

/**
 * WHO IS IN THIS PLACE TODAY, in its streets (`room` null) or in one of its rooms: the named first (the movers before
 * the notables), then the residents; never more than PRESENCE.most. In a room, whoever keeps it stands first.
 */
export function seenAt(o: Overworld, node: number, room: string | null, day = day0(o)): Seen[] {
  const c = o.cast;
  if (!c) return [];
  const rooms = roomsAt(o, node), out: Seen[] = [];
  for (const p of livingAt(c, node).sort((a, b) => (b.mover ?? 0) - (a.mover ?? 0) || a.id - b.id)) {
    const at = whereOf(o, p, day, rooms);
    if (at === room) out.push(seenPerson(o, p, !!room && !!p.post && ROOMS[room].posts.includes(p.post.k)));
  }
  const s = settlementAt(o, node);
  if (s) (c.folk[s.id] ?? []).forEach((f, i) => { if (whereFolk(f[0], folkView(f).job, day, rooms) === room) out.push(seenFolk(o, s, f, i)); });
  // (the party's own hands who work here stand in its streets; one who walks with it is at its side, not here)
  if (s && !room) for (const h of c.hands ?? []) if (h.s === s.id && !h.with) { const x = seenHand(o, s, h); if (x) out.push(x); }
  if (room) { const first = ROOMS[room].posts[0]; out.sort((a, b) => Number(b.keeps === first) - Number(a.keeps === first)); }
  return out.slice(0, PRESENCE.most);
}

/** The person a key names, as he is seen today (wherever in his place he is), or null: dead, gone, or another now. */
export function seenOf(o: Overworld, key: string): Seen | null {
  const c = o.cast;
  if (!c) return null;
  if (key[0] === 'p') { const p = personOf(c, Number(key.slice(1))); return p ? seenPerson(o, p, false) : null; }
  if (key[0] === 'h') { const h = handOf(o, Number(key.slice(1))), hs = h ? settlementOf(o, h.s) : undefined; return h && hs ? seenHand(o, hs, h) : null; }
  const [sid, i] = key.slice(1).split(':').map(Number), s = settlementOf(o, sid), f = s ? c.folk[s.id]?.[i] : undefined;
  return s && f ? seenFolk(o, s, f, i) : null;
}

// ------------------------------------------------------------------ bodies
/** What the map under the party's feet was last filled for (never saved: a map is filled again when it is laid). */
const FILLED = new WeakMap<Floor, string>();
/** A resident's body: whose row it was when he was set down. */
const SEED = new WeakMap<Enemy, number>();

/** The place and the room whose people are bodies now, or null: the party is in no place. */
export function placeHere(w: World): { node: number; room: string | null } | null {
  if ((w.test && !w.testPeople) || w.status !== 'playing') return null;
  if (w.loc.kind === 'room') return { node: w.loc.node, room: w.loc.room };
  return w.loc.kind === 'overworld' ? { node: w.loc.nodeId, room: null } : null;
}
/** The bodies of the world's people on the map now. */
export const bodies = (w: World): Enemy[] => w.enemies.filter((e) => e.who !== undefined && !e.dead);
/** The body of this person, if he is one now. */
export const bodyOf = (w: World, key: string): Enemy | undefined => w.enemies.find((e) => e.who === key && !e.dead);

/** The spots a place's people stand on: in a room its table's; in the streets the spots src/sim/nodes.ts laid (guards' apart). */
interface Spot { x: number; y: number; walk?: { x: number; y: number } }
function spotsOf(w: World, room: string | null): { guards: Spot[]; rest: Spot[] } {
  const f = hereFloor(w);
  if (room) return { guards: [], rest: ROOMS[room].stands.map(([tx, ty]) => ({ x: (tx + 0.5) * TILE, y: (ty + 0.5) * TILE })) };
  const folk = f.props.filter((q) => q.kind === 'folk');
  const at = (q: (typeof folk)[number]) => ({ x: q.x, y: q.y, ...(q.walk ? { walk: q.walk } : {}) });
  return { guards: folk.filter((q) => q.look === 'guard').map(at), rest: folk.filter((q) => q.look !== 'guard').map(at) };
}
/** Open ground near a spot (a ring of tries about it), for one more than the spots there are. */
export function nearSpot(w: World, x: number, y: number, n: number): { x: number; y: number } {
  for (let k = 0; k < 14; k++) {
    const a = (n + k) * 2.4, r = 70 + ((n + k) % 7) * 22, px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
    if (!blocked(w.floor, px, py, 14)) return { x: px, y: py };
  }
  return { x, y };
}

/**
 * THE PEOPLE OF THE PLACE THE PARTY STANDS IN ARE BODIES, and nobody else's are. Called every step; it does its work
 * only when the place, the room, the day, the map or somebody's life has changed.
 */
export function syncPresence(w: World): void {
  const at = placeHere(w), o = w.overworld, f = w.floor;
  const sig = at ? `${at.node}:${at.room ?? ''}:${day0(o)}:${CHANGES.n}:${f.land?.rev ?? 0}` : '';
  if (FILLED.get(f) === sig) return;
  FILLED.set(f, sig);
  const want = at ? seenAt(o, at.node, at.room) : [], byKey = new Map(want.map((s) => [s.key, s]));
  // whoever is no longer here, or is another man's row now, is taken off (one who has drawn steel or runs stays till the map is left)
  w.enemies = w.enemies.filter((e) => e.who === undefined || e.dead || !e.peace || (byKey.has(e.who) && (e.who[0] === 'p' || SEED.get(e) === byKey.get(e.who)!.seed)));
  if (!at) return;
  const have = new Set(w.enemies.filter((e) => e.who !== undefined).map((e) => e.who!));
  const spots = spotsOf(w, at.room), taken = (p: { x: number; y: number }) => w.enemies.some((e) => e.who !== undefined && !e.dead && dist(e.homeX, e.homeY, p.x, p.y) < 20);
  const mid = hereFloor(w).spawn;
  let extra = 0;
  for (const s of want) {
    if (have.has(s.key)) continue;
    const list = !at.room && s.fights && !s.named ? spots.guards : spots.rest;
    const spot: Spot = list.find((p) => !taken(p)) ?? (at.room ? spots.rest.find((p) => !taken(p)) : undefined) ?? nearSpot(w, mid.x, mid.y, extra++);
    const e = standBody(w, s, spot.x, spot.y);
    if (spot.walk) e.walk = { x: spot.walk.x, y: spot.walk.y };
  }
}
/** Stand one of the place's people up as a body, at peace: his kit's row, his own look, his rung's health and blow (src/sim/martial.ts). */
export function standBody(w: World, s: Seen, x: number, y: number): Enemy {
  const e = standUp(w, s.kit === 'bow' && s.look === 'guard' ? 'guardarcher' : s.look, { k: s.kit, rung: s.rung }, x, y);
  e.who = s.key; e.peace = true; e.angry = false;
  SEED.set(e, s.seed);
  return e;
}

/** The people at peace stroll: to the far end of their walk and back. */
export function stepPresence(w: World, dt: number): void {
  syncPresence(w);
  // (whoever you were speaking with is gone, or at peace no longer: the words stop)
  // (or you have walked away from him)
  for (const p of w.players) if (p.menu?.kind === 'talk' && !w.enemies.some((e) => e.who === p.menu!.who && e.peace && !e.dead && dist(e.x, e.y, p.x, p.y) < PLAYER.interactRadius + 80)) p.menu = null;
  for (const e of w.enemies) {
    if (e.who === undefined || e.dead || !e.peace) continue;
    e.moving = false;
    if (!e.walk || e.comes || e.stunT > 0 || e.hurtT > 0) continue; // (one who answers the alarm is walked by it: src/sim/alarm.ts)
    // (he stops to let you speak to him)
    if (w.players.some((p) => !p.dead && dist(p.x, p.y, e.x, e.y) < 70)) continue;
    const tx = e.walk.back ? e.homeX : e.walk.x, ty = e.walk.back ? e.homeY : e.walk.y, d = dist(e.x, e.y, tx, ty);
    if (d < 6) { if (e.walk.back) delete e.walk.back; else e.walk.back = true; continue; }
    const dx = (tx - e.x) / d, dy = (ty - e.y) / d;
    if (!moveBody(w.floor, e, dx * PRESENCE.stroll * dt, dy * PRESENCE.stroll * dt, 10)) { if (e.walk.back) delete e.walk.back; else e.walk.back = true; continue; }
    e.moving = true; e.dirX = dx; e.dirY = dy;
    if (Math.abs(dx) > 0.2) e.facing = dx > 0 ? 1 : -1;
  }
  // A PATROL'S CHASE THROUGH THE GATE (the hole the continuous world left): soldiers with steel drawn on the party, in
  // sight of a place's guard, are joined by him
  const chase = w.enemies.filter((e) => e.party !== undefined && !e.peace && !e.cart && !e.dead && !e.runs && partyOf(w.overworld, e.party)?.kind === 'patrol');
  if (chase.length) for (const g of w.enemies) if (g.who !== undefined && g.peace && !g.dead && seenOf(w.overworld, g.who)?.watch && chase.some((e) => dist(e.x, e.y, g.x, g.y) <= PRESENCE.sight)) rouse(w, g);
}

// ------------------------------------------------------------------ a blow
/** The law of the place the party is in (its settlement's), or null in the wilds. */
function lawHere(w: World): { s: Settlement; node: number } | null {
  const at = placeHere(w), s = at ? settlementAt(w.overworld, at.node) : undefined;
  return at && s ? { s, node: at.node } : null;
}
/** Who of the place's people sees what happens to this one: the living within sight of him (never himself). */
export const witnessesOf = (w: World, e: Enemy): Enemy[] => bodies(w).filter((x) => x !== e && dist(x.x, x.y, e.x, e.y) <= PRESENCE.sight);

/** One who is at peace no longer: whoever will fight (`willFight`, src/sim/alarm.ts) draws steel on the party, anybody else runs from it. `struck`: whose blood it was. */
export function rouse(w: World, e: Enemy, struck?: string): void {
  if (!e.peace) return;
  delete e.peace; delete e.walk; delete e.comes;
  if (willFight(w, e, struck)) { e.angry = true; return; }
  const p = w.players.find((q) => !q.dead) ?? w.players[0], d = Math.max(1, dist(e.x, e.y, p.x, p.y));
  e.runs = PRESENCE.runs;
  e.homeX = e.x + ((e.x - p.x) / d) * TILE * 12; e.homeY = e.y + ((e.y - p.y) / d) * TILE * 12;
}
/** The place's people put up their steel (words in a fight: src/sim/parley.ts). One who runs runs on; what was done is not forgotten. */
export function calmPlace(w: World): void {
  for (const e of bodies(w)) if (!e.peace && !e.runs) { e.peace = true; e.angry = false; e.state = 'idle'; e.stateT = 0; e.stunT = 0; }
  endAlarm(w); // (and its alarm is called off)
}
/** What those who saw make of it: the named among them remember (their minds turn), by the hand that did it. */
function seenBy(w: World, saw: readonly Enemy[], d: { trust: number; fear: number; aff: number }, k: string): void {
  const o = w.overworld, c = o.cast;
  if (!c) return;
  for (const x of saw) { const p = x.who?.[0] === 'p' ? personOf(c, Number(x.who.slice(1))) : undefined; if (p) sway(o, c, p, d, { k }, true); }
}

/** THE PARTY STRIKES ONE OF A PLACE'S PEOPLE (src/sim/core.ts tells it, at each blow). The first blow on one at peace is the deed. */
function struckWho(w: World, e: Enemy): void {
  if (!e.peace) return;
  const saw = witnessesOf(w, e), law = lawHere(w);
  if (saw.length) raiseAlarm(w, e.x, e.y, e.who); // (seen: somebody shouts, and the watch comes. src/sim/alarm.ts)
  rouse(w, e, e.who);
  for (const x of saw) rouse(w, x, e.who);
  if (!saw.length) return;
  seenBy(w, saw, PRESENCE.saw, 'blow');
  if (law) {
    const by = lawOf(w.overworld, law.s), price = setPrice(w.overworld, by, PRESENCE.blow);
    w.events.push({ type: 'notice', text: `Seen striking ${seenOf(w.overworld, e.who!)?.what ?? 'one of its people'}: ${price} gems on your head (${lawName(w.overworld, by)}).`, color: 0xff6a5a });
  }
}
/** ONE OF A PLACE'S PEOPLE FALLS TO THE PARTY (src/sim/core.ts tells it). */
function fellWho(w: World, e: Enemy): void {
  const o = w.overworld, c = o.cast, key = e.who!;
  if (!c) return;
  const saw = witnessesOf(w, e), law = lawHere(w), seen = saw.length > 0;
  if (seen) raiseAlarm(w, e.x, e.y, key); // (a second deed while the alarm rings rouses again whoever sees it, and the watch makes for the new place)
  for (const x of saw) rouse(w, x, key);
  let name = '';
  if (key[0] === 'p') {
    const p = personOf(c, Number(key.slice(1)));
    if (!p) return;
    name = fullName(p);
    die(o, c, p, seen ? { k: 'slain', by: PARTY_ID } : { k: 'slain' });
  } else if (key[0] === 'h') {
    name = seenOf(o, key)?.name ?? 'Your hand';
    handSlain(o, Number(key.slice(1)));
    if (seen) spreadWord(o, c, law?.node ?? o.home, 'threat', PEOPLE.word.kill);
  } else {
    const [sid, i] = key.slice(1).split(':').map(Number), s = settlementOf(o, sid), row = s ? c.folk[s.id]?.[i] : undefined;
    if (!s || !row || row[0] !== SEED.get(e)) return;
    name = slay(o, c, s, i, seen) ?? '';
    rowGone(w, sid, i);
  }
  delete e.who;
  if (!seen) { w.events.push({ type: 'notice', text: `${name} is dead. Nobody saw whose hand it was.`, color: 0xc0a0ff }); return; }
  seenBy(w, saw, PRESENCE.sawBlood, 'blood');
  if (law) {
    const by = lawOf(o, law.s), price = setPrice(o, by, PRESENCE.blood);
    w.events.push({ type: 'notice', text: `Seen killing ${name}: ${price} gems on your head (${lawName(o, by)}).`, color: 0xff6a5a });
  } else w.events.push({ type: 'notice', text: `Seen killing ${name}. It will be told.`, color: 0xff6a5a });
}
/** A resident's row has left his place's list (he fell, was named, or was hired): the rows after his have moved up one, and their bodies are theirs still. */
export function rowGone(w: World, sid: number, i: number): void {
  for (const x of w.enemies) if (x.who?.startsWith(`f${sid}:`)) { const j = Number(x.who.split(':')[1]); if (j > i) x.who = `f${sid}:${j - 1}`; }
  for (const p of w.players) if (p.menu?.kind === 'talk' && p.menu.who?.startsWith(`f${sid}:`)) { const j = Number(p.menu.who.split(':')[1]); if (j > i) p.menu.who = `f${sid}:${j - 1}`; }
}
MET.hit = struckWho;
MET.slain = fellWho;

// ------------------------------------------------------------------ a word
/** Who E would speak to: the nearest of the place's people at peace within reach. */
export function speakTarget(w: World, x: number, y: number, reach: number): { e: Enemy; d: number; seen: Seen } | null {
  let best: { e: Enemy; d: number; seen: Seen } | null = null;
  for (const e of w.enemies) {
    if (e.who === undefined || e.dead || !e.peace) continue;
    const d = dist(x, y, e.x, e.y) - 20;
    if (d > reach || (best && d >= best.d)) continue;
    const seen = seenOf(w.overworld, e.who);
    if (seen) best = { e, d, seen };
  }
  return best;
}
/** The party speaks to one of them: a named person remembers the day he first met it. */
export function meetWho(w: World, key: string): void {
  const c = w.overworld.cast, p = c && key[0] === 'p' ? personOf(c, Number(key.slice(1))) : undefined;
  if (c && p && p.mind?.met === undefined) { sway(w.overworld, c, p, {}, { k: 'met' }, true); mark(w, 'per', PILLARS.met); }
}
