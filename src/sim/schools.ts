// SCHOOLS (Phase 4 of the overworld, piece 5: docs/OVERWORLD_PHASE4.md). One `School` (src/sim/cast.ts; its kinds are
// rows of SCHOOL_KINDS: sect, branch hall, dojo, ascetic's cave, knight order), and what piece 5 adds to it:
//
// - A STANDING TOWARD EACH KINGDOM WITHIN FOUR ROADS (`standingOf`: allied, neutral, hostile), WORKED OUT from the
//   world's seed and never stored (a world must be the same made again from its seed and date), and A PATRON
//   (`patronOf`): the nearest kingdom it is allied to; its master serves that kingdom's ruler (`patronLink`, both
//   ways). The link and the master are what Phase 5's `CallPatron` will pull on.
// - THE PARTY'S RANK IN ONE SCHOOL AT A TIME (`Cast.member`): outsider, student, disciple (RANKS), given by THE TRIAL:
//   a bout in the school's own court with its own fighter, to so many touches (TRIAL). It is SOFT (the owner's
//   answer 6): it gives a rank and closes nothing. No technique is taught in Phase 4 (the owner, archive N149).
// - THE BOUT (`w.spar`, never saved): nobody is hurt. A blow that lands is a touch; the first to his count has it.
//   The fighter is the person himself, his own body on the mats; when it is over he is at peace again.
//
// The party's rank changes only by src/sim/acts.ts (`setRank`).
// THE LAYER (rule A5): people. It reads the graph and the kingdoms below it; nothing below calls up, except through
// the hook it fills (`SPAR`, src/sim/core.ts).

import { PLAYER } from '../data/balance';
import { RANKS, SCHOOL_KINDS, STANDING, TRIAL } from '../data/schools';
import { setRank, sway } from './acts';
import { type Cast, type Person, type School, fullName, holderOf, schoolOf } from './cast';
import { SPAR, dist } from './core';
import { type Overworld, enemies, kingdomsOf, roadsFrom, settlementOf } from './overworld';
import { mark } from './pillars';
import { partyRung, rungOf } from './spine';
import type { Enemy, Player, World } from './types';

const mix = (a: number, b: number): number => { let x = (Math.imul(a ^ 0x9e3779b1, 0x85ebca6b) ^ Math.imul(b + 0x7f4a7c15, 0xc2b2ae35)) >>> 0; x ^= x >>> 15; x = Math.imul(x, 0x2c1b3c6d) >>> 0; return (x ^ (x >>> 13)) >>> 0; };

// ------------------------------------------------------------------ standings
/** The kingdoms within STANDING.roads of a school, the nearest first: [kingdom, roads]. */
export function kingdomsNear(o: Overworld, sc: School): [number, number][] {
  const hops = roadsFrom(o, sc.node), out: [number, number][] = [];
  for (const f of kingdomsOf(o)) {
    const cap = settlementOf(o, o.factions[f].capital ?? -1), n = cap ? hops[cap.node] ?? Infinity : Infinity;
    if (n <= STANDING.roads || sc.f === f) out.push([f, Number.isFinite(n) ? n : STANDING.roads]);
  }
  return out.sort((a, b) => a[1] - b[1] || a[0] - b[0]);
}
/**
 * A SCHOOL'S STANDING TOWARD A KINGDOM: 1 allied, -1 hostile, 0 neutral (or too far to care). IT IS WORKED OUT, NEVER
 * STORED: a knight order by its oath (allied to its own kingdom, hostile to whoever that kingdom is at war with); any
 * other school by the world's seed, the school and the kingdom, so it is the same every day and in a world made again
 * from its seed and date alone.
 */
export function standingOf(o: Overworld, sc: School, f: number): number {
  if (o.factions[f]?.kind !== 'kingdom') return 0;
  if (sc.f !== undefined) return sc.f === f ? 1 : enemies(o, sc.f, f) ? -1 : 0;
  if (!kingdomsNear(o, sc).some(([k]) => k === f)) return 0;
  const roll = mix(mix(o.seed ^ 0x5c401, sc.id), f) % 100;
  return roll < STANDING.allied ? 1 : roll < STANDING.allied + STANDING.hostile ? -1 : 0;
}
/** The kingdom a school serves: the nearest it is allied to, if any. Its master serves that kingdom's ruler (what Phase 5's CallPatron will pull on). */
export const patronOf = (o: Overworld, sc: School): number | undefined => kingdomsNear(o, sc).find(([f]) => standingOf(o, sc, f) === 1)?.[0];
/** The patron of a school's master, and the masters a ruler is patron to: the link, both ways, by the people. */
export function patronLink(o: Overworld, p: Person): string {
  const c = o.cast;
  if (!c || !p.post) return '';
  if (p.post.k === 'master' && p.post.sc !== undefined) {
    const sc = schoolOf(c, p.post.sc), pat = sc ? patronOf(o, sc) : undefined, ruler = pat !== undefined ? holderOf(c, 'ruler', { f: pat }) : undefined;
    return ruler ? `${p.sex ? 'Her' : 'His'} school serves ${fullName(ruler)} of ${o.factions[pat!].name}.` : '';
  }
  if (p.post.k === 'ruler' && p.post.f !== undefined) {
    const mine = c.schools.filter((sc) => patronOf(o, sc) === p.post!.f).map((sc) => sc.name);
    return mine.length ? `Patron of ${mine.slice(0, 3).join(', ')}${mine.length > 3 ? ` and ${mine.length - 3} more` : ''}.` : '';
  }
  return '';
}
/** A school's standings, in a sentence ('' when it cares for no kingdom). */
export function standingWords(o: Overworld, sc: School): string {
  const parts = kingdomsNear(o, sc).filter(([f]) => standingOf(o, sc, f) !== 0).map(([f]) => `${STANDING.words[String(standingOf(o, sc, f))]} ${o.factions[f].name}${patronOf(o, sc) === f ? ' (its patron)' : ''}`);
  return parts.length ? `It is ${parts.join(', ')}.` : 'It keeps apart from the kingdoms.';
}

// ------------------------------------------------------------------ the party's rank
/** The school this person belongs to by his post (its master or first disciple), if any. */
export const schoolOfPerson = (c: Cast, p: Person | undefined): School | undefined => (p?.post?.sc !== undefined ? schoolOf(c, p.post.sc) : undefined);
/** The party's rank in a school: 0 outsider, 1 student, 2 disciple. */
export const rankIn = (o: Overworld, sc: School | undefined): number => (sc && o.cast?.member?.sc === sc.id ? o.cast.member.r : 0);
/** The school the party belongs to, and its rank there. */
export function memberOf(o: Overworld): { sc: School; r: number; rank: string; days: number } | null {
  const c = o.cast, m = c?.member, sc = m ? schoolOf(c!, m.sc) : undefined;
  return m && sc ? { sc, r: m.r, rank: RANKS[m.r]?.name ?? 'student', days: Math.floor(o.day - m.day) } : null;
}
/** A school's own kind, in a word. */
const kindOf = (sc: School): string => SCHOOL_KINDS[sc.k]?.name ?? 'school';

export interface TrialView { sc: School; rank: number; name: string; opens: string; you: number; him: number; block: string; leaves: string; below: boolean }
/** THE TRIAL UNDER THE SPINE: the touches a bout asks, for a party on this rung against him. `below`: he stands above it (and turns no shot aside). */
export function boutNeed(row: { you: number; him: number }, mine: number | undefined, p: Person | undefined): { you: number; him: number; below: boolean } {
  const below = mine !== undefined && !!p && mine < rungOf(p.might), n = TRIAL.need.below;
  return below ? { you: Math.max(row.you, n.you), him: Math.min(row.him, n.him), below } : { you: row.you, him: row.him, below };
}
/**
 * WHAT THIS PERSON OF A SCHOOL WOULD TRY THE PARTY FOR: the next rank, if he is the one who gives its trial (its
 * first disciple for a student's, its master for a disciple's), with why it cannot be today (`block`: a term the rule
 * weighed), and the school that would be left for it (`leaves`). Null: he gives no trial. `mine`: the rung the party
 * stands on (the touches asked follow it: `boutNeed`).
 */
export function trialWith(o: Overworld, p: Person | undefined, mine?: number): TrialView | null {
  const c = o.cast, sc = c ? schoolOfPerson(c, p) : undefined;
  if (!c || !sc || !p?.post) return null;
  const now = rankIn(o, sc), next = now + 1, t = TRIAL.ranks[next];
  if (!t) return null;
  const m = c.member, other = m && m.sc !== sc.id ? schoolOf(c, m.sc) : undefined;
  let block = '';
  if (p.post.k !== t.with) block = `the trial for a ${RANKS[next].name} is the ${t.with === 'master' ? 'master' : 'first disciple'}'s to give`;
  else if (m && m.sc === sc.id && o.day - m.day < t.days) block = `a ${RANKS[now].name} for ${Math.floor(o.day - m.day)} days: ${t.days} are asked`;
  else if (m && m.sc === sc.id && m.tried !== undefined && Math.floor(m.tried) === Math.floor(o.day)) block = 'one trial a day';
  else if (c.tried?.[sc.id] !== undefined && Math.floor(c.tried[sc.id]) === Math.floor(o.day)) block = 'one trial a day';
  return { sc, rank: next, name: RANKS[next].name, opens: RANKS[next].opens, ...boutNeed(t, mine, p), block, leaves: other ? other.name : '' };
}
/** Would he spar for practice: one of the school the party is a student of (or more). */
export const practiceWith = (o: Overworld, p: Person | undefined): boolean => !!o.cast && rankIn(o, schoolOfPerson(o.cast, p)) >= 1;

/** What rank does to how a person hears the party (added to his trust, in the sum of src/sim/dialogue.ts): the school's own by its rank; and, a disciple's, the people of the school's patron and of the kingdoms it is hostile to. */
export function rankTrust(o: Overworld, p: Person | undefined, faction: number | undefined): number {
  const m = memberOf(o);
  if (!m) return 0;
  if (p?.post?.sc === m.sc.id) return m.r * TRIAL.trust;
  if (m.r < 2 || faction === undefined) return 0;
  return patronOf(o, m.sc) === faction ? TRIAL.patron : standingOf(o, m.sc, faction) === -1 ? TRIAL.hostile : 0;
}
/** The party's school, in the lines a page shows ('' lines never). */
export function memberLines(o: Overworld): string[] {
  const m = memberOf(o);
  if (!m) return ['You belong to no school. Ask the first disciple of one for its trial (SPAR).'];
  const next = TRIAL.ranks[m.r + 1];
  return [
    `You are a ${m.rank} of ${m.sc.name}, ${m.days} ${m.days === 1 ? 'day' : 'days'} now.`,
    `It opens: ${RANKS[m.r].opens}.`,
    standingWords(o, m.sc),
    next ? `Next: the trial for a ${RANKS[m.r + 1].name} (${next.you} touches to ${next.him}), given by its ${next.with === 'master' ? 'master' : 'first disciple'}${next.days ? `, after ${next.days} days as a ${m.rank}` : ''}.` : 'There is no rank above yours.',
  ];
}

// ------------------------------------------------------------------ the bout
/** A bout on the mats (never saved): who is faced (his body and his key), the touches, the time left, and what it is for (a rank of a school, or nothing: practice). */
export interface Spar { foe: number; who: string; name: string; you: number; him: number; needYou: number; needHim: number; t: number; gap: number; sc?: number; rank?: number; drill: number; over?: number; won?: boolean; guard?: true; turned?: number } // guard: he is your match or less, and turns a shot aside while he is not winding up

const foeOf = (w: World): Enemy | undefined => (w.spar ? w.enemies.find((e) => e.id === w.spar!.foe && !e.dead && e.spar) : undefined);
/**
 * A BOUT BEGINS with the person the party is speaking with (`key`: his body must be here). For a rank (`trial`), or
 * for practice. '' or why not.
 */
export function startSpar(w: World, p: Player, key: string, trial: boolean): string {
  const o = w.overworld, c = o.cast;
  if (!c || w.spar) return 'a bout is on already';
  const e = w.enemies.find((x) => x.who === key && !x.dead && x.peace), who = key[0] === 'p' ? c.people.find((x) => x.id === Number(key.slice(1))) : undefined;
  if (!e || !who) return 'nobody here to face';
  if (w.enemies.some((x) => !x.dead && !x.peace && x.who !== undefined)) return 'steel is drawn here';
  const mine = partyRung(w), plain = boutNeed(TRIAL.practice, mine, who);
  let needYou = plain.you, needHim = plain.him, sc: number | undefined, rank: number | undefined;
  if (trial) {
    const t = trialWith(o, who, mine);
    if (!t) return 'no trial is his to give';
    if (t.block) return t.block;
    needYou = t.you; needHim = t.him; sc = t.sc.id; rank = t.rank;
    (c.tried ??= {})[t.sc.id] = o.day;
  } else if (!practiceWith(o, who)) return 'the court is for its own';
  delete e.peace; delete e.walk;
  e.angry = true; e.spar = true;
  w.spar = { foe: e.id, who: key, name: fullName(who), you: 0, him: 0, needYou, needHim, t: TRIAL.time, gap: 0, drill: TRIAL.drill, ...(sc !== undefined ? { sc, rank } : {}), ...(plain.below ? {} : { guard: true as const }) };
  e.stunT = Math.max(e.stunT, TRIAL.drill); // (the drill: he shows the form, and does not strike)
  p.menu = null;
  w.events.push({ type: 'sound', name: 'menu' });
  return '';
}
/** The bout ends: he is at peace again, whole, at his place; a trial won gives its rank. */
function endSpar(w: World, won: boolean, why: string): void {
  const s = w.spar, o = w.overworld, c = o.cast;
  if (!s || s.over !== undefined) return;
  s.over = 2.5; s.won = won;
  const e = w.enemies.find((x) => x.id === s.foe);
  // (he is at REST again too: a bout ended in the middle of his wind-up left the wind-up playing. The owner, archive N153)
  if (e) { e.peace = true; e.angry = false; e.hp = e.maxHp; e.stunT = 0; e.x = e.homeX; e.y = e.homeY; e.state = 'idle'; e.stateT = 0; e.n = 0; }
  // (and he knows who he faced: the first glance says so, src/sim/glance.ts)
  const him = c && s.who[0] === 'p' ? c.people.find((x) => x.id === Number(s.who.slice(1))) : undefined;
  if (c && him) { c.bout = { who: him.id, day: o.day, won }; if (him.mind?.met === undefined) sway(o, c, him, {}, { k: 'met' }, true); }
  w.projectiles = w.projectiles.filter((q) => q.fromPlayer);
  const sc = c && s.sc !== undefined ? schoolOf(c, s.sc) : undefined;
  if (won && c && sc && s.rank !== undefined) {
    const left = c.member && c.member.sc !== sc.id ? schoolOf(c, c.member.sc) : undefined;
    setRank(o, c, sc, s.rank, { k: 'trial', name: s.name });
    mark(w, 'pre', TRIAL.marks);
    w.events.push({ type: 'notice', text: `${s.name} bows. You are a ${RANKS[s.rank].name} of ${sc.name}.${left ? ` You are of ${left.name} no longer.` : ''}`, color: 0x8affc8 }, { type: 'save' });
  } else if (won) w.events.push({ type: 'notice', text: `${s.name} bows: the bout is yours, ${s.you} touches to ${s.him}.`, color: 0x8affc8 });
  else w.events.push({ type: 'notice', text: `${why} ${sc ? `The trial is ${s.name}'s. Come again tomorrow.` : `The bout is ${s.name}'s.`}`, color: 0xffd23e });
}
/** Once a step while a bout is on: the clock, and whether he or the party has left the mats. */
export function stepSpar(w: World, dt: number): void {
  const s = w.spar;
  if (!s) return;
  if (s.over !== undefined) { s.over -= dt; if (s.over <= 0) { for (const e of w.enemies) if (e.spar) delete e.spar; delete w.spar; } return; }
  const e = foeOf(w), p = w.players.find((q) => !q.dead);
  if (!e || !p) { for (const x of w.enemies) if (x.spar) delete x.spar; delete w.spar; return; }
  s.gap = Math.max(0, s.gap - dt); s.drill = Math.max(0, s.drill - dt); s.t -= dt;
  if (s.turned) s.turned = Math.max(0, s.turned - dt);
  if (dist(p.x, p.y, e.x, e.y) > 620) return endSpar(w, false, 'You left the mats.');
  if (s.t <= 0) return endSpar(w, false, 'Time is called.');
}
SPAR.on = (w) => !!w.spar; // (and for the moments after it is called: a blow already in the air is no blow)
SPAR.touched = (w, e) => {
  const s = w.spar;
  if (!s || s.over !== undefined || e.id !== s.foe || s.gap > 0) return;
  s.you++; s.gap = PLAYER.hurtInvuln;
  w.events.push({ type: 'damage', x: e.x, y: e.y, amount: 0, crit: true, toPlayer: false }, { type: 'sound', name: 'hit' });
  e.hurtT = 0.2;
  if (s.you >= s.needYou) endSpar(w, true, '');
};
/** HE TURNS A SHOT ASIDE: your match or less, standing ready (not winding up, not striking, not shown the form). A blade touches him all the same. */
SPAR.turns = (w, e) => {
  const s = w.spar;
  if (!s?.guard || s.over !== undefined || e.id !== s.foe || s.drill > 0 || e.stunT > 0 || (e.state !== 'idle' && e.state !== 'chase')) return false;
  if ((s.turned ?? 0) <= 0) { s.turned = 1.2; w.events.push({ type: 'text', x: e.x, y: e.y - 46, text: 'TURNED ASIDE', color: 0xffd24a }, { type: 'sound', name: 'parry' }); }
  return true;
};
SPAR.you = (w, p) => {
  const s = w.spar;
  if (!s || s.over !== undefined || s.drill > 0) return;
  s.him++;
  w.events.push({ type: 'damage', x: p.x, y: p.y, amount: 0, crit: false, toPlayer: true });
  if (s.him >= s.needHim) endSpar(w, false, `${s.him} touches to ${s.you}.`);
};
/** The bout, in the line across the top of the screen. */
export function sparLine(w: World): { text: string; color: number } | null {
  const s = w.spar;
  if (!s) return null;
  if (s.over !== undefined) return { text: s.won ? `THE BOUT IS YOURS: ${s.you} TO ${s.him}` : `THE BOUT IS ${s.name.toUpperCase()}'S: ${s.him} TO ${s.you}`, color: s.won ? 0x8affc8 : 0xffd23e };
  return { text: `${s.sc !== undefined ? 'THE TRIAL' : 'A BOUT'} WITH ${s.name.toUpperCase()}: you ${s.you} of ${s.needYou}, ${s.name.split(' ')[0]} ${s.him} of ${s.needHim}. ${s.drill > 0 ? 'He shows the form.' : `${Math.max(0, Math.ceil(s.t))} seconds.`} ${s.guard ? 'He turns a shot aside unless he is striking.' : 'Nobody is hurt.'}`, color: 0xffd23e };
}

/** A loaded world's rank is made sound: it is of a school that is. */
export function cleanSchools(o: Overworld): void {
  const c = o.cast;
  if (!c) return;
  const m = c.member;
  if (m !== undefined && !(m && typeof m === 'object' && schoolOf(c, m.sc) && (m.r === 1 || m.r === 2) && Number.isFinite(m.day))) delete c.member;
  if (c.member?.tried !== undefined && !Number.isFinite(c.member.tried)) delete c.member.tried;
  delete c.tried; delete c.bout; // (the day's trials are not worth keeping: a reload gives the day's trial back)
}
