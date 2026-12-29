// THE PEOPLE OF A WORLD: MAKING THEM, AND A SEASON OF THEIR LIVES (Phase 4 of the overworld, piece 1).
//
// PEOPLE ARE MADE ON THE DAY A WORLD'S HISTORY ENDS (`makeCast`), from the world as it stands: who rules what, which
// places are big, which sects and strongholds there are. A world made before Phase 4 gets its people the first time
// it is loaded (src/sim/worlds.ts).
//
// A SEASON'S LIFE (`lifeRoll`, called by `tickSeason`, src/sim/seasons.ts): a person may die (by what befell his
// place, or of age), wed, take an empty post, or move. In Phase 4 this is the one rule for near and far alike (the
// split comes with Phase 5's cards).
//
// THREE LAWS OF THIS FILE:
//  1. PEOPLE READ THE WORLD'S RULES AND NEVER WRITE TO THEM. A king is whoever leads the kingdom the rules say
//     stands; when a town is sacked its people die or flee. Nothing here changes a settlement, a faction or a road,
//     so a world nobody acts in has the same history with people in it (the soak prints the same).
//  2. EVERY CHANGE GOES THROUGH THE SIX (src/sim/acts.ts), with its reason.
//  3. NEVER EVERY PAIR (the owner, archive N149): a person is weighed only against the few of his own place, or
//     along his own links. A season walks the cast a fixed number of times.
//
// All dice are the world's: its seed and the number of the season (`castDice`), so the same seed and date give the
// same people on every machine.

import { hallMight } from './spine';
import { FIRST_JOBS, JOB_IDS, JOBS } from '../data/jobs';
import { CLOCK, YEAR_DAYS } from '../data/overworld';
import { WORDS } from '../data/parties';
import { PEOPLE, POSTS, TAGS } from '../data/people';
import { SCHOOL_KINDS, SCHOOLS } from '../data/schools';
import { CHANGES, die, fade, fillPost, losePost, move, nameSomeone, nearestSettlement, openSchool, closeSchool, raise, seatNode, seatSchool, spreadWord, stoneFor, takePost, tie, wed } from './acts';
import { type Cast, type Folk, PARTY_ID, type Person, type Post, type School, type Stone, diceName, folkView, notablesOf, residentsOf, yearsOld } from './cast';
import { dateOf, seasonCount } from './clock';
import { WEIGHED, kinAgree, fadeTies, isKin, makeForebear, makeKin, makeTie, mourned, soundLinks, sweepLinks, wedTo } from './kin';
import { type Fact, type FactKind, type Overworld, type Settlement, isKingdom, kingdomsOf, nameOf, settlementAt, settlementOf } from './overworld';
import { heardOf } from './parties';
import { Rng } from './rng';
import { fitPerson, fitTraits, tagFits, wantFits } from './fit';

const today = (o: Overworld): number => Math.floor(o.day);
/** The dice of one season of one world's people. */
export const castDice = (o: Overworld): Rng => new Rng(((Math.imul(o.seed ^ 0x9e0b1e, 0x9e3779b1) + Math.imul(seasonCount(o.day), 0xc2b2ae35)) >>> 0) || 1);
const postKey = (p: Post): string => `${p.k}|${p.s ?? ''}|${p.f ?? ''}|${p.sc ?? ''}|${p.n ?? ''}`;

/** What a walk of the cast knows: who holds each post, who lives where, and the newest of the mourned to have held each post. Built again after each step that moves people. */
interface Idx { post: Map<string, Person>; here: Map<number, Person[]>; late: Map<string, Person> }
let memo: { c: Cast; n: number; x: Idx } | null = null;
function index(c: Cast): Idx {
  // (the list made last is still true if nothing has changed since: most seasons change little)
  if (memo && memo.c === c && memo.n === CHANGES.n) return memo.x;
  const x = indexNow(c);
  memo = { c, n: CHANGES.n, x };
  return x;
}
function indexNow(c: Cast): Idx {
  const post = new Map<string, Person>(), here = new Map<number, Person[]>(), late = new Map<string, Person>();
  for (const p of c.people) {
    if (p.post) post.set(postKey(p.post), p);
    const l = here.get(p.node);
    if (l) l.push(p); else here.set(p.node, [p]);
  }
  for (const d of c.dead) if (d.post) { const k = postKey(d.post), had = late.get(k); if (!had || (had.died ?? 0) <= (d.died ?? 0)) late.set(k, d); }
  return { post, here, late };
}
const hereOf = (x: Idx, node: number): Person[] => { let l = x.here.get(node); if (!l) { l = []; x.here.set(node, l); } return l; };

// ------------------------------------------------------------------ 1. what befell a place befalls its people
/** How heavily each kind of fact falls on a place: the heaviest since the people last lived a season is the one they answer to. */
const WEIGHT: Partial<Record<FactKind, number>> = { overrun: 6, abandoned: 5, sacked: 4, took: 3, struck: 2, famine: 1 };
/** What befell each settlement since the people last lived a season, read from the chronicle (the rules' own facts); and the strongholds that were cleared, by place. */
function befallen(o: Overworld, c: Cast): { fell: Map<number, Fact>; cleared: Map<number, Fact> } {
  const fell = new Map<number, Fact>(), cleared = new Map<number, Fact>();
  for (let i = o.chronicle.length - 1; i >= 0; i--) {
    const f = o.chronicle[i];
    if (f.day <= c.day) break;
    if (f.what === 'cleared' || f.what === 'withered') { if (f.where !== null && !cleared.has(f.where)) cleared.set(f.where, f); continue; }
    const w = WEIGHT[f.what];
    if (!w) continue;
    const id = f.what === 'abandoned' || f.what === 'famine' ? f.who?.id : f.whom?.id, had = id === undefined ? undefined : fell.get(id);
    if (id !== undefined && (!had || (WEIGHT[had.what] ?? 0) < w)) fell.set(id, f);
  }
  return { fell, cleared };
}
function befall(o: Overworld, c: Cast, rng: Rng, fell: Map<number, Fact>): void {
  for (const p of [...c.people]) {
    const home = settlementAt(o, p.node), seat = p.post ? POSTS[p.post.k]?.seat : undefined;
    // (his place is gone: the settlement of his post, or the settlement he simply lived in)
    const gone = p.post?.s !== undefined ? !settlementOf(o, p.post.s) : !home && (!p.post || seat === 'none' || seat === 'kingdom');
    if (gone) {
      // (he dies with it only by what the chronicle says befell it; with no such fact to hand he gets away)
      const id = p.post?.s, f = id !== undefined ? fell.get(id) : undefined, said = f && id !== undefined ? { fact: f.what, s: id, name: nameOf(o, id) } : {};
      const to = nearestSettlement(o, p.node);
      if (f && id !== undefined && (!to || rng.chance(PEOPLE.fall[f.what] ?? 0))) { die(o, c, p, { k: 'fall', fact: f.what, s: id, name: nameOf(o, id) }); continue; }
      if (!to) continue;
      if (p.post && seat !== 'kingdom') losePost(o, c, p, { k: 'gone', ...said });
      move(o, c, p, to.node, { k: 'fled', ...said });
      continue;
    }
    const f = home ? fell.get(home.id) : undefined;
    if (!home || !f) continue;
    const onWall = p.post?.k === 'captain' && (f.what === 'sacked' || f.what === 'took' || f.what === 'struck');
    if (rng.chance((PEOPLE.fall[f.what] ?? 0) + (onWall ? PEOPLE.fallCaptain : 0))) { die(o, c, p, { k: 'fall', fact: f.what, s: home.id, name: home.name }); continue; }
    if (f.what === 'took' && p.post?.k === 'head' && p.post.s === home.id && rng.chance(PEOPLE.ousted)) {
      // (the new masters put a man of their own in his place at once)
      losePost(o, c, p, { k: 'ousted', fact: 'took', s: f.who?.id });
      takePost(o, c, nameSomeone(o, c, rng, 'head', home.node), { k: 'head', s: home.id }, { k: 'placed', s: f.who?.id });
    }
  }
}

// ------------------------------------------------------------------ 2. crowns
/** Has this kingdom's crown been proclaimed since this person took his post under it (its place in the list was another's then)? */
const stale = (o: Overworld, p: Person): boolean => { const f = p.post?.f !== undefined ? o.factions[p.post.f] : undefined; return !f || !isKingdom(o, f.id) || f.capital === null || (f.since ?? 0) > (p.since ?? 0); };
/** Each kingdom that stands has a ruler, an heir and a marshal, who live in its capital; those of a kingdom that fell hold nothing. `first`: the world is being made. */
function keepCrowns(o: Overworld, c: Cast, rng: Rng, first = false): void {
  for (const p of [...c.people]) if (p.post?.f !== undefined && stale(o, p)) losePost(o, c, p, { k: 'fell', name: o.factions[p.post.f]?.name });
  let x = index(c);
  for (const f of kingdomsOf(o)) {
    const cap = settlementOf(o, o.factions[f].capital);
    if (!cap) continue;
    const key = (k: string): string => postKey({ k, f });
    let ruler = x.post.get(key('ruler'));
    if (!ruler) {
      const late = x.late.get(key('ruler')), heir = x.post.get(key('heir')), marshal = x.post.get(key('marshal')), head = x.post.get(postKey({ k: 'head', s: cap.id }));
      const isNew = (o.factions[f].since ?? 0) > c.day - YEAR_DAYS && !late;
      if (first) { ruler = nameSomeone(o, c, rng, 'ruler', cap.node); takePost(o, c, ruler, { k: 'ruler', f }, { k: 'came' }); ruler.since = today(o) - rng.int(2, Math.max(2, Math.min(20, yearsOld(ruler, today(o)) - 24))) * YEAR_DAYS; }
      else if (heir) { ruler = heir; takePost(o, c, heir, { k: 'ruler', f }, { k: 'heir', ...(late ? { id: late.id } : {}) }); }
      else if (isNew && head) { ruler = head; takePost(o, c, head, { k: 'ruler', f }, { k: 'proclaimed', s: cap.id }); }
      else if (marshal) { ruler = marshal; takePost(o, c, marshal, { k: 'ruler', f }, { k: 'marshal', ...(late ? { id: late.id } : {}) }); }
      else if (head) { ruler = head; takePost(o, c, head, { k: 'ruler', f }, { k: 'vacant', s: cap.id }); }
      else { ruler = nameSomeone(o, c, rng, 'ruler', cap.node); takePost(o, c, ruler, { k: 'ruler', f }, { k: 'acclaimed', s: cap.id }); }
      x = index(c);
    }
    if (!x.post.get(key('heir'))) {
      const age = yearsOld(ruler, today(o));
      // (a grown child of the ruler who is named and holds no crown's post; else a child comes of age; else a kinsman of the same name)
      let heir = c.people.find((p) => p.kin.some((k) => k.id === ruler!.id && k.r === 'parent') && POSTS[p.post?.k ?? '']?.seat !== 'kingdom' && POSTS[p.post?.k ?? '']?.seat !== 'school' && yearsOld(p, today(o)) >= PEOPLE.grown);
      let why = 'born';
      if (!heir) {
        heir = nameSomeone(o, c, rng, 'heir', cap.node, { clan: ruler.clan, age: age >= PEOPLE.grown + 18 ? [PEOPLE.grown, Math.min(POSTS.heir.age[1], age - 18)] : [PEOPLE.grown, Math.max(PEOPLE.grown, age - 2)] });
        if (age >= PEOPLE.grown + 18) { makeKin(c, heir, ruler, 'parent'); const mate = wedTo(ruler), m = mate !== undefined ? c.people.find((p) => p.id === mate) : undefined; if (m) makeKin(c, heir, m, 'parent'); }
        else why = 'kinsman';
      }
      takePost(o, c, heir, { k: 'heir', f }, { k: why, id: ruler.id });
    }
    if (!x.post.get(key('marshal'))) {
      // (the strongest captain of the kingdom's own places is raised; one walk of the cast)
      let best: Person | undefined;
      if (!first) for (const p of c.people) if (p.post?.k === 'captain' && p.post.s !== undefined && settlementOf(o, p.post.s)?.faction === f && (!best || p.might > best.might)) best = p;
      if (best) { best.might = Math.max(best.might, POSTS.marshal.might[0]); takePost(o, c, best, { k: 'marshal', f }, { k: 'risen' }); }
      else takePost(o, c, nameSomeone(o, c, rng, 'marshal', cap.node), { k: 'marshal', f }, { k: 'came' });
    }
    x = index(c);
    // (the court follows the crown: when the capital is another place, its three go there)
    for (const k of ['ruler', 'heir', 'marshal']) { const p = x.post.get(key(k)); if (p && p.node !== cap.node) move(o, c, p, cap.node, { k: 'court', s: cap.id }); }
  }
}

// ------------------------------------------------------------------ 3. schools
function schoolName(o: Overworld, c: Cast, rng: Rng, k: string, node: number, f?: number): string {
  const def = SCHOOL_KINDS[k];
  if (def.seat === 'mark') return o.nodes[node].mark?.name ?? 'a nameless sect';
  const place = settlementAt(o, node)?.name ?? o.nodes[node].name, realm = (f !== undefined ? o.factions[f]?.name ?? '' : '').replace(/^the /, '').split(' ')[0];
  const words = def.words ?? [''], start = rng.int(0, words.length - 1);
  for (let i = 0; i < words.length; i++) {
    const name = def.title.replace('{word}', words[(start + i) % words.length]).replace('{place}', place).replace('{realm}', realm);
    if (!c.schools.some((s) => s.name === name)) return name;
  }
  return def.title.replace('{word}', words[start]).replace('{place}', place).replace('{realm}', realm);
}
/** The place an ascetic's cave is in: wild, with no settlement, landmark or camp, on the best ground there is; the lowest-numbered of them by the dice. */
function cavePlace(o: Overworld, rng: Rng): number {
  for (const g of SCHOOLS.caveGrounds) {
    const free = o.nodes.filter((n) => n.ground === g && !n.mark && !n.camp && !settlementAt(o, n.id));
    if (free.length) return rng.pick(free).id;
  }
  const any = o.nodes.filter((n) => !n.mark && !settlementAt(o, n.id));
  return any.length ? rng.pick(any).id : -1;
}
/** Every school that should stand does, each with a master and a first disciple; one whose seat or kingdom is gone is closed. */
function keepSchools(o: Overworld, c: Cast, rng: Rng, first = false): void {
  const day = today(o), raised = (since: number | undefined): boolean => first || day - (since ?? 0) >= SCHOOLS.raiseYears * YEAR_DAYS;
  for (const sc of [...c.schools]) {
    const def = SCHOOL_KINDS[sc.k];
    if (!def) { closeSchool(o, c, sc, { k: 'gone' }); continue; }
    if (def.seat === 'kingdom') {
      const f = sc.f !== undefined ? o.factions[sc.f] : undefined, cap = f && isKingdom(o, f.id) && (f.since ?? 0) <= sc.since ? settlementOf(o, f.capital) : undefined;
      if (!cap) closeSchool(o, c, sc, { k: 'fell', name: f?.name });
      else if (cap.node !== sc.node) seatSchool(o, c, sc, cap.node, { k: 'court', s: cap.id });
    } else if (def.seat === 'capital') {
      // (a dojo lives on a court's patronage: it closes when its place is gone, or is no capital any more)
      const s = settlementAt(o, sc.node);
      if (!s) closeSchool(o, c, sc, { k: 'gone' }); else if (o.factions[s.faction]?.capital !== s.id) closeSchool(o, c, sc, { k: 'court', s: s.id });
    }
    else if (def.seat === 'home' && sc.node !== o.home) seatSchool(o, c, sc, o.home, { k: 'home' });
  }
  const has = (k: string, test: (s: School) => boolean): boolean => c.schools.some((s) => s.k === k && test(s));
  for (const [k, def] of Object.entries(SCHOOL_KINDS)) {
    if (def.seat === 'mark') { for (const n of o.nodes) if (n.mark?.kind === 'sect' && !has(k, (s) => s.node === n.id)) openSchool(o, c, k, schoolName(o, c, rng, k, n.id), n.id, { k: 'old' }); }
    else if (def.seat === 'home') { if (!has(k, () => true) && settlementAt(o, o.home)) openSchool(o, c, k, schoolName(o, c, rng, k, o.home), o.home, { k: 'home' }); }
    else if (def.seat === 'wild') { if (!has(k, () => true)) { const at = cavePlace(o, rng); if (at >= 0) openSchool(o, c, k, schoolName(o, c, rng, k, at), at, { k: 'hermit' }); } }
    else for (const f of kingdomsOf(o)) {
      const cap = settlementOf(o, o.factions[f].capital);
      if (!cap || !raised(o.factions[f].since)) continue;
      if (def.seat === 'capital' && !has(k, (s) => s.node === cap.node)) openSchool(o, c, k, schoolName(o, c, rng, k, cap.node, f), cap.node, { k: 'capital', s: cap.id });
      if (def.seat === 'kingdom' && !has(k, (s) => s.f === f)) openSchool(o, c, k, schoolName(o, c, rng, k, cap.node, f), cap.node, { k: 'crown', name: o.factions[f].name }, f);
    }
  }
  let x = index(c);
  for (const sc of c.schools) {
    const def = SCHOOL_KINDS[sc.k], mk = postKey({ k: 'master', sc: sc.id }), dk = postKey({ k: 'disciple', sc: sc.id });
    let master = x.post.get(mk), disciple = x.post.get(dk);
    // (a hall in a village or smaller is a VILLAGE HALL: its master and first disciple are worth what a village's are. src/sim/spine.ts)
    const hall = (who: 'master' | 'disciple'): [number, number] | null => (sc.k === 'hall' ? hallMight(o, sc.node, who) : null);
    if (!master) {
      const late = x.late.get(mk);
      if (disciple) { master = disciple; disciple = undefined; master.might = Math.max(master.might, (hall('master') ?? def.might)[0]); takePost(o, c, master, { k: 'master', sc: sc.id }, { k: 'heir', ...(late ? { id: late.id } : {}) }); }
      else { master = nameSomeone(o, c, rng, 'master', sc.node, { might: hall('master') ?? def.might }); takePost(o, c, master, { k: 'master', sc: sc.id }, { k: 'came' }); }
    }
    if (!disciple) {
      disciple = nameSomeone(o, c, rng, 'disciple', sc.node, { might: hall('disciple') ?? [Math.round(master.might * SCHOOLS.disciple[0]), Math.round(master.might * SCHOOLS.disciple[1])] });
      takePost(o, c, disciple, { k: 'disciple', sc: sc.id }, { k: 'chosen', id: master.id });
      makeTie(c, disciple, master.id, 'master', 80, day, master);
    }
    for (const p of [master, disciple]) if (p.node !== sc.node) move(o, c, p, sc.node, { k: 'court' });
  }
  x = index(c);
}

// ------------------------------------------------------------------ 4. strongholds, 5. the rich and the gifted
/** Each named stronghold has a chief; the chief of one that was cleared died with it, and of one that withered holds nothing. */
function keepLairs(o: Overworld, c: Cast, rng: Rng, cleared: Map<number, Fact>): void {
  const x = index(c);
  for (const p of [...c.people]) {
    if (p.post?.k !== 'chief' || p.post.n === undefined || o.nodes[p.post.n]?.camp?.name) continue;
    const f = cleared.get(p.post.n);
    if (f?.what === 'cleared') die(o, c, p, { k: 'lair', fact: 'cleared', ...(f.who?.kind === 'settlement' ? { s: f.who.id } : f.who?.kind === 'party' ? { by: PARTY_ID } : {}), ...(f.why?.name ? { name: f.why.name } : {}) });
    else { losePost(o, c, p, { k: 'withered', ...(f?.why?.name ? { name: f.why.name } : {}) }); const to = nearestSettlement(o, p.node); if (to) move(o, c, p, to.node, { k: 'drifted' }); }
  }
  for (const n of o.nodes) if (n.camp?.name && !n.camp.own && !x.post.get(postKey({ k: 'chief', n: n.id }))) takePost(o, c, nameSomeone(o, c, rng, 'chief', n.id), { k: 'chief', n: n.id }, { k: 'rose', name: n.camp.name });
}
/** A world has its few merchant princes and its rival prodigies. A prince who dies is followed by the richest trader there is; a prodigy by a youth nobody had heard of. */
function keepGreat(o: Overworld, c: Cast, rng: Rng, first = false): void {
  if (!o.settlements.length) return;
  let princes = 0; const gifted: Person[] = [];
  for (const p of c.people) { if (p.post?.k === 'magnate') princes++; else if (p.post?.k === 'prodigy') gifted.push(p); }
  const big = [...o.settlements].sort((a, b) => b.people - a.people || a.id - b.id);
  for (let i = 0; princes < PEOPLE.magnates && i < 8; i++, princes++) {
    let best: Person | undefined;
    if (!first) for (const p of c.people) if (p.post?.k === 'trader' && (!best || p.gems > best.gems)) best = p;
    if (best) { best.gems = Math.max(best.gems, POSTS.magnate.gems[0]); takePost(o, c, best, { k: 'magnate' }, { k: 'rich' }); }
    else takePost(o, c, nameSomeone(o, c, rng, 'magnate', big[i % big.length].node), { k: 'magnate' }, { k: 'came' });
  }
  while (gifted.length < PEOPLE.prodigies) {
    const p = nameSomeone(o, c, rng, 'prodigy', rng.pick(o.settlements).node);
    takePost(o, c, p, { k: 'prodigy' }, { k: 'came' });
    for (const q of gifted) tie(o, c, p, q, 'rival', 60);
    gifted.push(p);
  }
}

// ------------------------------------------------------------------ 6. the posts of each place
/** Each settlement has the posts of its size, each held; a place that shrank lets its last posts go. A door the party's killing shut stays empty until it opens. */
function keepPlaces(o: Overworld, c: Cast, rng: Rng, first = false): void {
  const x = indexNow(c), day = today(o);
  for (const s of o.settlements) {
    const n = notablesOf(o, s), kinds = PEOPLE.placePosts, here = hereOf(x, s.node);
    for (let i = 0; i < kinds.length; i++) {
      const k = kinds[i], key = postKey({ k, s: s.id }), held = x.post.get(key);
      if (i >= n) { if (held) losePost(o, c, held, { k: 'shrank', s: s.id }); continue; }
      if (held) continue;
      const shut = c.shut?.[`${s.id}:${k}`];
      if (shut !== undefined && shut > day) continue;
      if (first) { const p = nameSomeone(o, c, rng, k, s.node); takePost(o, c, p, { k, s: s.id }, { k: 'came' }); p.since = day - rng.int(0, Math.max(0, Math.min(15, yearsOld(p, day) - 20))) * YEAR_DAYS; here.push(p); continue; }
      const p = fillPost(o, c, rng, s, k, here, x.late.get(key));
      if (!here.includes(p)) here.push(p);
    }
  }
}

// ------------------------------------------------------------------ 7. each life
const POWERFUL = new Set(['ruler', 'heir', 'magnate']);
/** Does this post bind its holder to where he is (so the other must come to him when they wed)? */
const bound = (p: Person): number => (!p.post ? 0 : POSTS[p.post.k]?.seat === 'kingdom' ? 3 : p.post.k === 'magnate' || POSTS[p.post.k]?.seat === 'school' || POSTS[p.post.k]?.seat === 'lair' ? 2 : 1);
function lives(o: Overworld, c: Cast, rng: Rng): void {
  const day = today(o), x = indexNow(c), newYear = dateOf(o.day).season === 0, living = new Set<number>();
  for (const p of c.people) living.add(p.id);
  const [wedFrom, wedTill] = PEOPLE.wed;
  for (const p of [...c.people]) {
    if (!living.has(p.id)) continue;
    const age = yearsOld(p, day), old = PEOPLE.old + p.might / PEOPLE.mightYears;
    if (age >= PEOPLE.most || (age > old && rng.chance((age - old) * PEOPLE.agePerYear))) { die(o, c, p, { k: 'age' }); living.delete(p.id); continue; }
    if (newYear) fadeTies(p);
    const here = hereOf(x, p.node);
    // (a wedding: he looks once, at a few of his own place; a ruler, an heir or a merchant prince may look in one more place of his kingdom)
    if (wedTo(p) === undefined && age >= wedFrom && age <= wedTill && rng.chance(PEOPLE.wedChance)) {
      const free = (q: Person): boolean => { WEIGHED.n++; const a = yearsOld(q, day); return q !== p && living.has(q.id) && q.sex !== p.sex && wedTo(q) === undefined && a >= wedFrom && a <= wedTill + 6 && !isKin(p, q.id) && q.clan !== p.clan; };
      const look = (list: Person[]): Person | undefined => { const from = list.length ? rng.int(0, list.length - 1) : 0; for (let i = 0; i < list.length && i < PEOPLE.wedLooks; i++) { const q = list[(from + i) % list.length]; if (free(q)) return q; } return undefined; };
      let q = look(here), near = true;
      if (!q && p.post && POWERFUL.has(p.post.k) && rng.chance(PEOPLE.wedAfar)) {
        const mine = settlementAt(o, p.node)?.faction, other = mine === undefined ? [] : o.settlements.filter((s) => s.faction === mine && s.node !== p.node);
        if (other.length) { q = look(hereOf(x, rng.pick(other).node)); near = false; }
      }
      if (q) {
        const mover = p.node === q.node ? null : bound(p) >= bound(q) ? q : p, from = mover?.node;
        if (wed(o, c, p, q, { k: near ? 'near' : 'match' }, false, mover) && mover && from !== undefined) { const l = hereOf(x, from), at = l.indexOf(mover); if (at >= 0) l.splice(at, 1); hereOf(x, mover.node).push(mover); }
      }
    } else if (p.post && (p.post.k === 'ruler' || p.post.k === 'magnate') && wedTo(p) !== undefined && p.want.includes('status') && p.kin.filter((k) => k.r === 'concubine').length < PEOPLE.concubines && rng.chance(PEOPLE.concubineChance)) {
      // (a concubine is taken from the residents of his own place: the owner's trigger (b), kin)
      const s = settlementAt(o, p.node), folk = s ? c.folk[s.id] ?? [] : [], at = folk.findIndex((f) => { const v = folkView(f), a = Math.floor((day - v.born) / YEAR_DAYS); return v.sex !== p.sex && a >= wedFrom && a <= 34; });
      const b = s && at >= 0 ? raise(o, c, s, at, 'kin') : null;
      if (b) { wed(o, c, p, b, { k: 'status' }, true); here.push(b); living.add(b.id); }
    }
    // (a friend or a rival: one look at one other of his place)
    if (here.length > 1 && rng.chance(PEOPLE.tieChance)) {
      const q = here[rng.int(0, here.length - 1)];
      WEIGHED.n++;
      if (q !== p && living.has(q.id) && !isKin(p, q.id)) {
        const climb = (z: Person): boolean => z.want.includes('status') || z.want.includes('power');
        if (climb(p) && climb(q) && Math.abs(p.might - q.might) <= 15) tie(o, c, p, q, 'rival', 40);
        else if (p.sl[0] * q.sl[0] > 0) tie(o, c, p, q, 'friend', 40);
      }
    }
    // (someone with no post, no kin among the named, no grudge and no dealings with the party is one of the residents again)
    if (!p.post && !p.mover && !p.mind && day - (p.since ?? p.born) > PEOPLE.fadeYears * YEAR_DAYS && !p.kin.some((k) => living.has(k.id)) && !p.ties.some((t) => t.k === 'grudge' || t.id === PARTY_ID)) { fade(o, c, p); living.delete(p.id); }
  }
}

// ------------------------------------------------------------------ 8. residents and grunts
/** A resident, from dice: the first of a place take the first jobs in turn, the rest by how common each job is. */
/** A new resident. `watch`: the place's watch is short, and he is a guard. Else he has the first job the place still lacks (FIRST_JOBS), or one by the jobs' shares: never a guard's (the watch is counted). */
function newFolk(o: Overworld, rng: Rng, list: readonly Folk[], watch: boolean): Folk {
  const lack = FIRST_JOBS.find((j) => j !== 'guard' && !list.some((f) => JOB_IDS[f[1]] === j));
  const job = watch ? 'guard' : lack ?? rng.weighted(JOB_IDS, (j) => (j === 'guard' ? 0 : JOBS[j].share)), def = JOBS[job];
  const wage = Math.max(1, Math.round(def.wage * (1 + rng.range(-PEOPLE.wageSpread, PEOPLE.wageSpread))));
  let traits = 1 << rng.int(0, TAGS.length - 1);
  if (rng.chance(0.5)) traits |= 1 << rng.int(0, TAGS.length - 1);
  traits = fitTraits(traits); // (two tags that cannot meet: src/sim/fit.ts)
  return [rng.int(1, 0x7ffffffe), JOB_IDS.indexOf(job), wage, rng.int(PEOPLE.loyalty[0], PEOPLE.loyalty[1]), rng.int(PEOPLE.strength[0], PEOPLE.strength[1]) + (def.fights ? 8 : 0), traits, today(o) - rng.int(PEOPLE.grown, 50) * YEAR_DAYS - rng.int(0, YEAR_DAYS - 1)];
}
function keepFolk(o: Overworld, c: Cast, rng: Rng): void {
  const alive = new Set<number>();
  for (const s of o.settlements) {
    alive.add(s.id);
    const list = (c.folk[s.id] ??= []), want = residentsOf(o, s);
    if (list.length > want) list.length = want;
    // (now and then one moves on and another comes; and one grown too old for his work makes way)
    if (list.length && rng.chance(list.length / PEOPLE.churn)) list.splice(rng.int(0, list.length - 1), 1);
    for (let i = list.length - 1; i >= 0; i--) if (today(o) - (list[i][6] ?? 0) > 66 * YEAR_DAYS) list.splice(i, 1);
    // THE WATCH, COUNTED (PEOPLE.watch): the guards a place of this size keeps, besides its captain. One too many puts up his spear and takes other work
    const need = Math.min(want, o.factions[s.faction]?.capital === s.id ? PEOPLE.watchCapital : PEOPLE.watch[Math.min(s.tier, PEOPLE.watch.length - 1)]), G = JOB_IDS.indexOf('guard');
    const guards = (): number => list.reduce((n, f) => n + (f[1] === G ? 1 : 0), 0);
    for (let i = list.length - 1; i >= 0 && guards() > need; i--) if (list[i][1] === G) list.splice(i, 1);
    for (let i = list.length - 1; i >= 0 && list.length > want - (need - guards()); i--) if (list[i][1] !== G) list.splice(i, 1); // (a full place short of guards: the last to come make way)
    while (list.length < want) list.push(newFolk(o, rng, list, guards() < need));
  }
  for (const id of Object.keys(c.folk)) if (!alive.has(Number(id))) delete c.folk[Number(id)];
  if (c.bonds) { const seeds = new Set<number>(); for (const l of Object.values(c.folk)) for (const f of l) seeds.add(f[0]); for (const k of Object.keys(c.bonds)) if (!seeds.has(Number(k))) delete c.bonds[Number(k)]; if (!Object.keys(c.bonds).length) delete c.bonds; }
}

// ------------------------------------------------------------------ 9. the dead
/** The mourned become gravestones: after a season at least, once nobody living holds a grudge over them, or PEOPLE.mournYears on. The stones are held to their caps, and links to the forgotten are swept. */
function bury(o: Overworld, c: Cast): void {
  const day = today(o);
  if (c.dead.length) {
    const held = mourned(c), keep: Person[] = [];
    for (const d of c.dead) {
      const since = day - (d.died ?? day);
      if (since < CLOCK.seasonDays || (held.has(d.id) && since < PEOPLE.mournYears * YEAR_DAYS)) keep.push(d); else c.stones.push(stoneFor(o, d));
    }
    c.dead = keep;
  }
  let plain = 0, crowned = 0;
  for (const s of c.stones) if (s.k) crowned++; else plain++;
  if (plain + crowned > PEOPLE.stones || crowned > PEOPLE.crowned) {
    // (the oldest go first: of the rulers and masters only past their own number; of the rest, whatever is over the whole)
    let dropCrowned = Math.max(0, crowned - PEOPLE.crowned), dropPlain = Math.max(0, plain + crowned - dropCrowned - PEOPLE.stones);
    c.stones = c.stones.filter((s: Stone) => { if (s.k) { if (dropCrowned > 0) { dropCrowned--; return false; } } else if (dropPlain > 0) { dropPlain--; return false; } return true; });
    const known = new Set<number>([PARTY_ID]);
    for (const p of c.people) known.add(p.id);
    for (const p of c.dead) known.add(p.id);
    for (const s of c.stones) known.add(s.id);
    sweepLinks(c, (id) => known.has(id));
  }
  if (c.shut) { for (const k of Object.keys(c.shut)) if (c.shut[k] <= day) delete c.shut[k]; if (!Object.keys(c.shut).length) delete c.shut; }
}

// ------------------------------------------------------------------ a season
/**
 * ONE SEASON OF EVERYONE'S LIVES. Called by `tickSeason` after the season's rules, with the clock on the first
 * moment of the new season. A world with no cast (in its pre-run) is left alone.
 */
export function lifeRoll(o: Overworld): void {
  const c = o.cast;
  if (!c) return;
  memo = null;
  const rng = castDice(o), { fell, cleared } = befallen(o, c);
  // (first what befell them and their own lives; then every post left empty is filled, in the same season: a crown and a school are never without a head)
  befall(o, c, rng, fell);
  lives(o, c, rng);
  keepCrowns(o, c, rng);
  keepSchools(o, c, rng);
  keepLairs(o, c, rng, cleared);
  keepGreat(o, c, rng);
  keepPlaces(o, c, rng);
  keepFolk(o, c, rng);
  bury(o, c);
  c.day = today(o);
}

// ------------------------------------------------------------------ is a cast sound?
/**
 * WHAT IS WRONG WITH A WORLD'S PEOPLE, in words (nothing, if they are sound): the health tests hold every world to an
 * empty list, year after year (the plan's piece 1: "every kingdom has a ruler and every school a master; nobody is in
 * two places or holds a job while dead; kin links agree from both ends"). Each person's own links only: never a pair.
 */
export function castFaults(o: Overworld): string[] {
  const c = o.cast;
  if (!c) return ['the world has no people'];
  const out: string[] = [], ids = new Map<number, Person>(), gone = new Map<number, Person>(), stones = new Set<number>(), posts = new Set<string>(), day = today(o);
  for (const s of c.stones) stones.add(s.id);
  for (const p of c.people) { if (ids.has(p.id)) out.push(`${p.id} is in the cast twice`); ids.set(p.id, p); }
  for (const d of c.dead) { if (ids.has(d.id)) out.push(`${d.id} is dead and alive`); if (d.died === undefined) out.push(`${d.id} is among the dead with no day`); gone.set(d.id, d); }
  for (const p of c.people) {
    const who = `${p.clan} ${p.name} (${p.id})`, age = yearsOld(p, day);
    if (p.died !== undefined) out.push(`${who} lives with a day of death`);
    // (wants that fit: src/sim/fit.ts. The owner, archive N153: "Wants to be rich" with greed -62)
    for (const k of p.want) if (!wantFits(k, p.sl, p.tags)) out.push(`${who} wants ${k}, against what ${p.sex ? 'she' : 'he'} is (sliders ${p.sl.join(' ')}; ${p.tags.join(', ')})`);
    if (p.tags.some((t, i) => !tagFits(p.tags.filter((_, j) => j !== i), t))) out.push(`${who} has two tags that cannot meet (${p.tags.join(', ')})`);
    if (!o.nodes[p.node]) out.push(`${who} lives nowhere`);
    if (!(age >= PEOPLE.grown - 1 && age <= PEOPLE.most + 1)) out.push(`${who} is ${age}`);
    if (!soundLinks(p)) out.push(`${who} has unsound links (${p.kin.length} kin, ${p.ties.length} ties)`);
    if (p.want.length < 1 || p.want.length > 2 || p.tags.length > 2 || p.sl.length !== 4 || p.sl.some((v) => !(v >= -100 && v <= 100)) || !Number.isFinite(p.might) || !Number.isFinite(p.gems) || p.gems < 0) out.push(`${who} has unsound numbers`);
    if (p.post) {
      const key = postKey(p.post), def = POSTS[p.post.k], seat = seatNode(o, c, p.post);
      // (a post with no seat is a standing, not a chair: a world has its few merchant princes)
      if (posts.has(key) && def?.seat !== 'none') out.push(`two hold the post of ${who}`);
      posts.add(key);
      if (!def) out.push(`${who} holds a post that is no row`);
      else if (def.seat !== 'none' && seat !== p.node) out.push(`${who} holds a post in a place he does not live in (${p.post.k})`);
      if (!!def?.mover !== !!p.mover) out.push(`${who}: mover or not?`);
    } else if (p.mover) out.push(`${who} is a mover with no post`);
    for (const k of p.kin) {
      const q = ids.get(k.id) ?? gone.get(k.id);
      if (q) { const back = q.kin.find((x) => x.id === p.id); if (!back || !kinAgree(k.r, back.r)) out.push(`${who} and ${q.id} do not agree what they are to each other`); }
      else if (!stones.has(k.id)) out.push(`${who} has kin nobody remembers`);
    }
  }
  for (const f of kingdomsOf(o)) for (const k of ['ruler', 'heir', 'marshal']) if (!posts.has(postKey({ k, f }))) out.push(`${o.factions[f].name} has no ${k}`);
  for (const sc of c.schools) for (const k of ['master', 'disciple']) if (!posts.has(postKey({ k, sc: sc.id }))) out.push(`${sc.name} has no ${k}`);
  for (const s of o.settlements) if ((c.folk[s.id]?.length ?? 0) !== residentsOf(o, s)) out.push(`${s.name} has ${c.folk[s.id]?.length ?? 0} residents, not ${residentsOf(o, s)}`);
  if (c.stones.length > PEOPLE.stones) out.push(`${c.stones.length} gravestones`);
  if (c.annals.length > PEOPLE.annals) out.push(`${c.annals.length} annals`);
  return out;
}

// ------------------------------------------------------------------ making a cast
/** THE LINEAGE PASS (the plan's answer 3): each kingdom's dead rulers are named back a few reigns, each remembered for a thing the chronicle says his kingdom did in his years. A living king has a named father. */
function lineage(o: Overworld, c: Cast, rng: Rng): void {
  const RANK: Partial<Record<FactKind, number>> = { proclaimed: 6, took: 5, sacked: 4, war: 3, founded: 2, truce: 1 };
  for (const f of kingdomsOf(o)) {
    const ruler = c.people.find((p) => p.post?.k === 'ruler' && p.post.f === f), cap = settlementOf(o, o.factions[f].capital);
    if (!ruler || !cap) continue;
    const dawn = o.factions[f].since ?? 0;
    let end = ruler.since ?? today(o), child = ruler.id, childBorn = Math.floor(ruler.born / YEAR_DAYS);
    for (let i = 0; i < PEOPLE.reigns && end > dawn; i++) {
      const start = Math.max(dawn, end - rng.int(PEOPLE.reignYears[0], PEOPLE.reignYears[1]) * YEAR_DAYS);
      // (what his kingdom did in his years, by the chronicle: a war or a truce it was a side of; what its capital took, sacked or sent settlers to found; its own proclaiming)
      let deed: Fact | undefined;
      for (const x of o.chronicle) {
        if (x.day < start || x.day >= end || !RANK[x.what]) continue;
        const ours = x.what === 'war' || x.what === 'truce' ? (x.who?.kind === 'faction' && x.who.id === f) || (x.whom?.kind === 'faction' && x.whom.id === f)
          : x.what === 'proclaimed' ? x.whom?.kind === 'faction' && x.whom.id === f
            : x.what === 'founded' ? x.whom?.kind === 'settlement' && x.whom.id === cap.id : x.who?.kind === 'settlement' && x.who.id === cap.id;
        if (ours && (!deed || RANK[x.what]! > RANK[deed.what]!)) deed = x;
      }
      const sex: 0 | 1 = rng.chance(0.75) ? 0 : 1, born = Math.min(childBorn - 18, Math.floor(start / YEAR_DAYS) - rng.int(20, 34));
      const st: Stone = { id: c.seq++, n: `${ruler.clan} ${diceName(rng, sex).name}`, b: born + 1, d: Math.floor(end / YEAR_DAYS) + 1, p: 'ruler', at: cap.node, w: 'age', f, k: 1, ...(sex ? { x: 1 as const } : {}) };
      if (deed) {
        const other = deed.what === 'war' || deed.what === 'truce' ? (deed.who?.id === f ? deed.whom?.id : deed.who?.id) : deed.what === 'founded' ? deed.who?.id : deed.what === 'proclaimed' ? cap.id : deed.whom?.id;
        if (other !== undefined) st.deed = [deed.what, other, Math.floor(deed.day / YEAR_DAYS) + 1];
      }
      c.stones.push(st);
      // (the newer of the two is the older one's child: the living ruler's link is kin; between two stones it is the older one's `pa`)
      const kid = c.people.find((p) => p.id === child);
      if (kid) makeForebear(kid, st.id); else { const ks = c.stones.find((s) => s.id === child); if (ks) ks.pa = st.id; }
      child = st.id; childBorn = born; end = start;
    }
  }
  c.stones.sort((a, b) => a.d - b.d || a.id - b.id);
}
/** The families a world begins with: in each place some of its named people are wed, and some of the young are children of the old. Each place's own few only. */
function families(o: Overworld, c: Cast, rng: Rng): void {
  const day = today(o);
  for (const list of index(c).here.values()) {
    for (const p of list) {
      const age = yearsOld(p, day);
      if (wedTo(p) !== undefined || age < PEOPLE.wed[0] + 2 || !rng.chance(0.55)) continue;
      const q = list.find((z) => z !== p && z.sex !== p.sex && wedTo(z) === undefined && !isKin(p, z.id) && Math.abs(yearsOld(z, day) - age) <= 14 && yearsOld(z, day) >= PEOPLE.wed[0]);
      WEIGHED.n += list.length;
      if (q) makeKin(c, p, q, 'spouse');
    }
    for (const p of list) {
      if (p.kin.some((k) => k.r === 'parent') || !rng.chance(0.3)) continue;
      const age = yearsOld(p, day), pa = list.find((z) => z !== p && yearsOld(z, day) - age >= 18 && yearsOld(z, day) - age <= 40 && !isKin(p, z.id) && z.kin.filter((k) => k.r === 'child').length < 2);
      WEIGHED.n += list.length;
      if (!pa || age > 34) continue;
      if (makeKin(c, p, pa, 'parent')) { p.clan = pa.clan; const mate = wedTo(pa), m = mate !== undefined ? list.find((z) => z.id === mate) : undefined; if (m && m !== p && yearsOld(m, day) - age >= 18 && !isKin(p, m.id)) makeKin(c, p, m, 'parent'); }
    }
  }
}
/** A WORLD'S PEOPLE, made from the world as it stands today, with dice of their own. Nothing of the making is news: the annals begin empty. */
export function makeCast(o: Overworld): Cast {
  const c: Cast = { day: today(o), seq: 1, people: [], dead: [], stones: [], folk: {}, schools: [], schoolSeq: 1, annals: [] };
  o.cast = c;
  const rng = new Rng(((Math.imul(o.seed ^ 0x0ca57, 0x9e3779b1) + Math.imul(today(o), 0x85ebca6b)) >>> 0) || 1);
  keepPlaces(o, c, rng, true);
  keepCrowns(o, c, rng, true);
  keepSchools(o, c, rng, true);
  keepLairs(o, c, rng, new Map());
  keepGreat(o, c, rng, true);
  families(o, c, rng);
  lineage(o, c, rng);
  keepFolk(o, c, rng);
  c.annals = [];
  for (const p of c.people) if (p.since === undefined || p.since > today(o)) p.since = today(o);
  return c;
}

// ------------------------------------------------------------------ word of the party
/** What a deed of the party adds to its fame or threat (PEOPLE.word), told to the settlement nearest it. Called where the deed is done. */
export function deedWord(o: Overworld, k: keyof typeof PEOPLE.word, node: number, times = 1): void {
  const c = o.cast;
  if (!c || !(times > 0)) return;
  spreadWord(o, c, node, k === 'price' || k === 'kill' || k === 'ruin' ? 'threat' : 'fame', PEOPLE.word[k] * times);
}
/** WHAT A PERSON BELIEVES OF THE PARTY'S POWER: what the settlement he lives in (or the one nearest) has heard of its fame and its threat, less the older the word. */
export function wordOfYou(o: Overworld, p: Person): { fame: number; threat: number } {
  const s = nearestSettlement(o, p.node), of = { kind: 'party' as const, id: PARTY_ID };
  const read = (k: 'fame' | 'threat'): number => {
    const w = s ? heardOf(s, k, of) : undefined, keep = WORDS[k]?.keep ?? 0;
    if (!w || !keep) return 0;
    const age = o.day - w.day, trust = age <= PEOPLE.wordFresh ? 1 : Math.max(0, 1 - (age - PEOPLE.wordFresh) / Math.max(1, keep - PEOPLE.wordFresh));
    return Math.round((w.v[0] ?? 0) * trust * 10) / 10;
  };
  return { fame: read('fame'), threat: read('threat') };
}

// ------------------------------------------------------------------ a cast out of a save
const num = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);
/**
 * A world out of a save: a cast that is whole is kept; one that is not, or a world that never had one (made before
 * Phase 4), gets its people now, from the world as it stands today (the plan's hole 10: said, not hidden).
 */
export function cleanCast(o: Overworld): void {
  const c = o.cast as Cast | undefined;
  let ok = false;
  try {
    ok = !!c && typeof c === 'object' && num(c.day) && Number.isInteger(c.seq) && c.seq >= 1 && Array.isArray(c.people) && Array.isArray(c.dead) && Array.isArray(c.stones) && Array.isArray(c.schools) && Array.isArray(c.annals) && !!c.folk && typeof c.folk === 'object' && Number.isInteger(c.schoolSeq)
      && [...c.people, ...c.dead].every((p) => p && Number.isInteger(p.id) && p.id >= 1 && p.id < c.seq && typeof p.name === 'string' && typeof p.clan === 'string' && num(p.born) && Number.isInteger(p.node) && p.node >= 0 && p.node < o.nodes.length && Array.isArray(p.want) && Array.isArray(p.sl) && p.sl.length === 4 && p.sl.every(num) && Array.isArray(p.tags) && Array.isArray(p.kin) && Array.isArray(p.ties) && p.kin.every((k) => k && num(k.id)) && p.ties.every((t) => t && num(t.id) && num(t.v) && num(t.day)) && p.kin.length + p.ties.length <= PEOPLE.ties && num(p.might) && num(p.gems) && (!p.post || typeof p.post.k === 'string'))
      && c.stones.every((s) => s && num(s.id) && typeof s.n === 'string' && num(s.b) && num(s.d))
      && c.schools.every((s) => s && num(s.id) && typeof s.name === 'string' && Number.isInteger(s.node) && s.node >= 0 && s.node < o.nodes.length && s.k in SCHOOL_KINDS)
      && c.annals.every((a) => a && num(a.day) && typeof a.k === 'string' && num(a.who))
      && Object.values(c.folk).every((l) => Array.isArray(l) && l.every((f) => Array.isArray(f) && f.length >= 7 && f.every(num)));
  } catch { ok = false; }
  if (!ok || !c) { makeCast(o); return; }
  for (const p of c.people) { delete p.died; delete p.why; if (p.post && !POSTS[p.post.k]) delete p.post; p.tags = p.tags.filter((t) => TAGS.includes(t)); }
  // (a world from before wants that fit: each person is made to fit once, with no dice, and each resident's tags. src/sim/fit.ts)
  for (const p of c.people) fitPerson(p, POSTS[p.post?.k ?? '']?.wants);
  for (const l of Object.values(c.folk)) for (const f of l) f[5] = fitTraits(f[5]);
  c.dead = c.dead.filter((p) => num(p.died));
  if (c.you && !(num(c.you.fame) && num(c.you.threat))) delete c.you;
  if (c.shut && typeof c.shut !== 'object') delete c.shut;
  if (c.bonds && typeof c.bonds !== 'object') delete c.bonds;
}
