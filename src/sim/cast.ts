// THE CAST OF A WORLD: ITS SHAPES AND ITS LOOKUPS (Phase 4 of the overworld, piece 1). The bottom of the people's
// layer (the owner's standing rule A5: graph and clock, then settlements and economy, then events and traces, then
// PEOPLE). Everything here only reads. What changes a person or the world goes through the six changes of
// src/sim/acts.ts; who is whose kin and who is tied to whom is src/sim/kin.ts; making a cast and living a season is
// src/sim/people.ts.
//
// THE CAST IS THE WORLD'S (`Overworld.cast`): plain JSON, saved with it, and the same for the same seed and date
// when nobody has acted (so a world remembered by its seed and its date is made again with the same people).
//
// THREE TIERS (the owner, archive N141, N143):
//  - A NAMED PERSON (`Person`): a continent mover (`mover`) or a local notable. A name, a post, wants, sliders, tags,
//    kin, ties, a mind toward the party.
//  - A RESIDENT OR GRUNT (`Folk`): seven numbers. His name and sex are worked out from his seed, never stored.
//  - Everyone else is a number (`Settlement.people`).
// THE DEAD: a named person who died is kept whole while anyone living holds a grudge over him (`Cast.dead`), then he
// is a gravestone (`Stone`, about 60 bytes).

import { JOB_IDS, JOBS } from '../data/jobs';
import { type KinRole, PERSON_NAMES, POSTS, SPARKS, TAGS, type Tag, type TieKind, type Want, HEAD_CAPITAL, HEAD_NAMES, PEOPLE } from '../data/people';
import { SCHOOL_KINDS } from '../data/schools';
import { YEAR_DAYS } from '../data/overworld';
import { type FactKind, type Overworld, type Settlement, nameOf, settlementAt, settlementOf } from './overworld';
import { Rng } from './rng';

/** What the other is to this person. */
export interface Kin { id: number; r: KinRole }
/** A tie that is not kin: to whom, its kind (a row of TIES), how strong (1 to 100), the day it was made or last kept up; `over`: a grudge is held over this dead person. */
export interface Tie { id: number; k: TieKind; v: number; day: number; over?: number }
/** A post: its kind (a row of POSTS) and what it belongs to: a settlement (`s`, its id), a kingdom (`f`), a school (`sc`, its id) or a stronghold (`n`, its place). */
export interface Post { k: string; s?: number; f?: number; sc?: number; n?: number }
/** What a person makes of the party (-100 to 100 each): the day they first met, and the lies he has caught. Absent until something touches it. */
export interface Mind { trust: number; fear: number; aff: number; met?: number; lies?: number; self?: 1; told?: 1 } // self, told: he has told the party of himself, and of his kin and ties (piece 3)
export interface Person {
  id: number; // never used twice in one world; the party is 0
  name: string; // the given name
  clan: string; // the family's name, said first ("Lin Shu")
  sex: 0 | 1; // 0 a man, 1 a woman
  born: number; // the day
  node: number; // the place he lives in
  mover?: 1; // a continent mover
  post?: Post;
  want: Want[]; // one or two
  sl: number[]; // the four sliders (SLIDERS), -100 to 100
  tags: Tag[]; // two
  kin: Kin[];
  ties: Tie[];
  might: number; // hundredths of the Tower's peak
  gems: number;
  mind?: Mind;
  since?: number; // the day he took his post, or lost his last one
  risen?: 1; // he was a resident once (the owner's three triggers)
  died?: number; why?: DeathWhy; // (only in `Cast.dead`)
}
/** Why a person died: `k` is the reason the rule weighed (old age, or what befell his place: a fact of the chronicle; or a hand), with what its sentence needs. */
export interface DeathWhy { k: 'age' | 'fall' | 'slain' | 'lair'; fact?: FactKind; by?: number; s?: number; name?: string }
/** A gravestone: who, born and died (years), the post he held, where he lies, how he died; `f`: the kingdom he ruled; `deed`: what he is remembered for (a fact of the chronicle: what, the settlement, the year); `k`: a ruler or a master, kept longest. */
export interface Stone { id: number; n: string; b: number; d: number; p?: string; at: number; w: string; f?: number; deed?: [FactKind, number, number]; k?: 1; sc?: number; pa?: number; x?: 1 } // x: a woman; pa: his father's or mother's stone (the lineage pass)
/** A resident or grunt: [seed, job (its place in JOB_IDS), wage, loyalty, strength, traits (a bit for each of TAGS), the day he was born]. */
export type Folk = number[];
/** A school: its kind (a row of SCHOOL_KINDS), its name, the place it stands on, the kingdom it serves (a knight order), the day it opened. */
export interface School { id: number; k: string; name: string; node: number; f?: number; since: number }
/** The six changes (the owner, archive N135, N141). */
export type Act = 'position' | 'ownership' | 'body' | 'minds' | 'membership' | 'structure';
/**
 * A FACT OF PEOPLE'S LIVES: the day, which of the six changes it was and what kind of it (`k`), who did it and to
 * whom (ids; 0 is the party), where (a place), and WHY: the term the rule weighed, with what its sentence needs.
 * The sentence is made in src/sim/peoplewords.ts.
 */
export interface Annal { day: number; a: Act; k: string; who: number; whom?: number; at?: number; n?: number; why?: AnnalWhy }
export interface AnnalWhy { k: string; fact?: FactKind; s?: number; id?: number; post?: string; name?: string; n?: number }
/**
 * A HAND OF THE PARTY'S HOUSEHOLD (piece 4; src/sim/hire.ts): what he was hired as (a row of HIRES), the settlement
 * he works in, and who he is: a resident (`f`: his own row, taken out of his place's list while he serves, and put
 * back when he goes) or a named person (`pid`: a steward). `loy`: his loyalty, 0 to 100. `owed`: the seasons he has
 * gone unpaid, in a row. What the household keeps in a place (a farmhand's barn, a steward's strongroom) is `Kept`: the four
 * goods, gems, and things by their id (`Cast.stores`, by settlement). `with`: a fighter who walks with the party. `hurt`: the day he is fit again.
 * `word`: a steward's standing word on a kingdom's claim. `told`: a steward's line of the last season.
 */
export interface Hand { id: number; job: string; s: number; f?: Folk; pid?: number; wage: number; loy: number; since: number; owed?: number; with?: 1; hurt?: number; word?: 'yield' | 'refuse'; told?: string }
export interface Kept { g?: number[]; gems?: number; pack?: Record<string, number> }
export interface Cast {
  day: number; // the day its people last lived a season
  seq: number; // the next person's id
  people: Person[]; // the living, named
  dead: Person[]; // the dead who are still mourned
  stones: Stone[]; // gravestones, oldest first
  folk: Record<number, Folk[]>; // residents and grunts, by settlement id
  schools: School[];
  schoolSeq: number;
  annals: Annal[]; // oldest first
  bonds?: Record<number, number>; // the party's bond with a resident, by his seed (at PEOPLE.bond he is named)
  shut?: Record<string, number>; // doors shut because the party killed who kept them: "settlement id:post" to the day it opens
  you?: { fame: number; threat: number; day: number; n: number };
  /** the party's rank in one school (piece 5: src/sim/schools.ts): which, 1 student or 2 disciple, since what day */
  member?: { sc: number; r: number; day: number; tried?: number };
  /** the day a trial was last tried at a school (dropped when a save is loaded, and when a new life begins) */
  tried?: Record<number, number>;
  /** the last bout on a school's mats: with whom, the day, and whether the party had the better of it (a day's memory: dropped when a save is loaded) */
  bout?: { who: number; day: number; won: boolean };
  /** LOSING TO PEOPLE (piece 6: src/sim/defeat.ts): a captivity, the lives the party owes, a school's mark on it, and the day it was last taken */
  held?: import('./defeat').Held; owed?: import('./defeat').Owed[]; mark?: { sc: number; until: number }; taken?: number;
  /** THE FATE PRELUDE (piece 7: src/sim/prelude.ts): dealt once in a world, and what was answered */
  fate?: import('./prelude').Fate;
  hands?: Hand[]; // THE PARTY'S HOUSEHOLD (piece 4; src/sim/hire.ts)
  handSeq?: number; // the next hand's id
  stores?: Record<number, Kept>; // THE HOUSEHOLD'S STOREROOM in each settlement it has hands in: a farmhand's harvest, and what a steward gathers // WORD OF THE PARTY: what its deeds add up to, and how far through the chronicle they have been told
}

export const PARTY_ID = 0;
/** Who did a thing nobody did (a school opened by the world's own rules). */
export const NOBODY = -1;
/** The world's cast, or an empty one if it has none yet (a world in its pre-run has no people). */
export const castOf = (o: Overworld): Cast | undefined => o.cast;

// ------------------------------------------------------------------ lookups (each O(the cast) at most; none weighs a person against another)
export const personOf = (c: Cast, id: number): Person | undefined => c.people.find((p) => p.id === id);
/** A person, living or mourned. */
export const anyOf = (c: Cast, id: number): Person | undefined => personOf(c, id) ?? c.dead.find((p) => p.id === id);
export const stoneOf = (c: Cast, id: number): Stone | undefined => c.stones.find((s) => s.id === id);
export const fullName = (p: Person): string => `${p.clan} ${p.name}`;
/** Anyone's name: the living, the mourned, the stones, the party; and for one nobody remembers, words that say so. */
export function nameById(c: Cast, id: number): string {
  if (id === PARTY_ID) return 'you';
  if (id === NOBODY) return 'nobody';
  const p = anyOf(c, id);
  return p ? fullName(p) : stoneOf(c, id)?.n ?? 'someone nobody remembers';
}
export const yearsOld = (p: Person, day: number): number => Math.floor(((p.died ?? day) - p.born) / YEAR_DAYS);
export const schoolOf = (c: Cast, id: number | undefined): School | undefined => (id === undefined ? undefined : c.schools.find((s) => s.id === id));
/** Who holds a post of a settlement, a kingdom, a school or a stronghold (the living only). */
export const holderOf = (c: Cast, k: string, seat: Omit<Post, 'k'>): Person | undefined =>
  c.people.find((p) => p.post?.k === k && p.post.s === seat.s && p.post.f === seat.f && p.post.sc === seat.sc && p.post.n === seat.n);
/** The named people who live in a place. */
export const livingAt = (c: Cast, node: number): Person[] => c.people.filter((p) => p.node === node);
/** Every living named person by the place he lives in (built once by whoever walks the whole cast). */
export function byPlace(c: Cast): Map<number, Person[]> {
  const m = new Map<number, Person[]>();
  for (const p of c.people) { const l = m.get(p.node); if (l) l.push(p); else m.set(p.node, [p]); }
  return m;
}

// ------------------------------------------------------------------ what a post is called
/** What a person's post is called: a place's head by the size of his place; a school's master by his school. */
export function postName(o: Overworld, c: Cast, post: Post | undefined): string {
  if (!post) return 'of no post';
  const def = POSTS[post.k];
  if (!def) return 'of no post';
  if (post.k === 'head' && post.s !== undefined) {
    const s = settlementOf(o, post.s);
    if (s) return o.factions[s.faction]?.capital === s.id ? HEAD_CAPITAL : HEAD_NAMES[Math.min(s.tier, HEAD_NAMES.length - 1)];
  }
  if (post.k === 'ruler' && post.f !== undefined) return /League|Marches/.test(o.factions[post.f]?.name ?? '') ? 'first lord' : 'ruler';
  return def.name;
}
/** Where a post is held: "of Crane Ford", "of the Jade Kingdom", "of the Azure Sword Sect". */
export function seatName(o: Overworld, c: Cast, post: Post | undefined): string {
  if (!post) return '';
  if (post.s !== undefined) return nameOf(o, post.s);
  if (post.f !== undefined) return o.factions[post.f]?.name ?? 'a fallen kingdom';
  if (post.sc !== undefined) return schoolOf(c, post.sc)?.name ?? 'a closed school';
  if (post.n !== undefined) return o.nodes[post.n]?.camp?.name ?? 'a broken stronghold';
  return '';
}
/** "ruler of the Jade Kingdom", "innkeeper of Crane Ford", "prodigy". */
export function postWords(o: Overworld, c: Cast, post: Post | undefined): string {
  const seat = seatName(o, c, post);
  return seat ? `${postName(o, c, post)} of ${seat}` : postName(o, c, post);
}
/** Where a place is, in words: its settlement's name, a school's or a stronghold's, or the ground's own. */
export function placeName(o: Overworld, c: Cast | undefined, node: number): string {
  const s = settlementAt(o, node);
  if (s) return s.name;
  const sc = c?.schools.find((x) => x.node === node);
  return sc ? sc.name : o.nodes[node]?.camp?.name ?? o.nodes[node]?.name ?? 'nowhere';
}

// ------------------------------------------------------------------ residents and grunts
const pickName = (rng: Rng, sex: 0 | 1): string => {
  const N = PERSON_NAMES, a = rng.pick(N.first[sex]);
  return rng.chance(N.two) ? a + rng.pick(N.second[sex]) : a;
};
/** A given name and a family's name, from dice. */
export const diceName = (rng: Rng, sex: 0 | 1): { name: string; clan: string } => ({ clan: rng.pick(PERSON_NAMES.clans), name: pickName(rng, sex) });
/** What a resident's six numbers say, with what his seed gives: his name, sex and the day he was born. */
export interface FolkView { seed: number; name: string; clan: string; sex: 0 | 1; born: number; job: string; jobName: string; wage: number; loyalty: number; strength: number; tags: Tag[]; fights: boolean }
export function folkView(f: Folk): FolkView {
  const rng = new Rng((f[0] >>> 0) || 1), sex: 0 | 1 = rng.chance(0.5) ? 1 : 0, n = diceName(rng, sex), job = JOB_IDS[f[1]] ?? JOB_IDS[0];
  return { seed: f[0], ...n, sex, born: f[6] ?? 0, job, jobName: JOBS[job].name, wage: f[2], loyalty: f[3], strength: f[4], tags: TAGS.filter((_, i) => (f[5] >> i) & 1), fights: !!JOBS[job].fights };
}
/** Has this resident one of the owner's three sparks? */
export const hasSpark = (f: Folk): boolean => SPARKS.some((t) => (f[5] >> TAGS.indexOf(t)) & 1);
/** The residents of a settlement. */
export const folkOf = (c: Cast, s: Settlement): Folk[] => c.folk[s.id] ?? [];

// ------------------------------------------------------------------ counts
/** How many named people and residents a place of this size has (PEOPLE). */
export const notablesOf = (o: Overworld, s: Settlement): number => (o.factions[s.faction]?.capital === s.id ? PEOPLE.capital : PEOPLE.notables[Math.min(s.tier, PEOPLE.notables.length - 1)]);
export const residentsOf = (o: Overworld, s: Settlement): number => (o.factions[s.faction]?.capital === s.id ? PEOPLE.residentsCapital : PEOPLE.residents[Math.min(s.tier, PEOPLE.residents.length - 1)]);
/** A school's kind, in words. */
export const schoolKind = (s: School): string => SCHOOL_KINDS[s.k]?.name ?? 'school';
