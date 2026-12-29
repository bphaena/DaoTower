// READING RUNES: COUNTER, COUNTER-COUNTER, COUNTER-COUNTER-COUNTER (Shot 1 of the `rune-tower` branch; N156).
//
// A fighter SHOWS a technique before he looses it: its runes stand over his head (a telegraph). Loose a technique
// of your own that holds a rune which beats one of his (`counterMatch`, src/sim/runes.ts) while they stand there:
//   COUNTER. His technique is broken, and yours carries a share of the power of his (FEEL.counterStack) with it.
// A master can ANSWER: he shows the rune that beats YOURS, and for a moment the world slows (the clash window).
//   Beat that one too: the THREE-STACK. Everything that was thrown (his blow, yours, his answer, your second) lands
//   on him as one, worth about a third of his health.
//   Fail to: his answer lands, carrying a share of what you threw at him.
// And a master REMEMBERS. A technique of his that was countered is ADAPTED: he never shows it again. When they are
// all read he builds new ones, away from what your counters beat, and he feints.

import { FIGHTERS, FORM_COUNTERS, MIXUP, PATTERNS, RUNES, RUNE_FEEL, WUXING } from '../data/runes';
import { dist, killEnemy, rngOf } from './core';
import { breakPoise } from './poise';
import { cancelBy, castTech, techSpan } from './runeExec';
import { answersTo, bodyOf, compile, counterMatch, techLabel, tuned, weaponSkill, type Tech } from './runes';
import { runeRate, slowFor } from './shield';
import type { Enemy, Player, World } from './types';

/** A technique being shown. `fake`: this is a feint, and what he will really loose is in `real`. */
export interface Tele { pattern: string; name: string; runes: string[]; t: number; dur: number; power: number; fake?: boolean; real?: { pattern: string; name: string; runes: string[] } }
/** The window after a master's answer. Times in real seconds. */
export interface Clash { foe: number; by: number; t: number; dur: number; powers: number[]; runes: string[]; name: string }
/** What a master has learned of you. */
export interface Memory { adapted: string[]; used: Record<string, number>; mixups: number; said: string }
export const freshMemory = (): Memory => ({ adapted: [], used: {}, mixups: 0, said: '' });

type Pattern = { pattern: string; name: string; runes: string[] };
const say = (w: World, what: string, x: number, y: number, more: { a?: number; b?: number; text?: string; runes?: string[]; color?: number; id?: number } = {}): void => { w.events.push({ type: 'rune', what, x, y, ...more }); };

/** He begins to show a technique: its runes stand over him for `dur` seconds, and the world slows a moment so they can be read. */
export function openTele(w: World, e: Enemy, pat: Pattern, dur: number, fake?: Pattern): void {
  const m = e.fighter!;
  const shown = fake ?? pat;
  m.tele = { pattern: shown.pattern, name: shown.name, runes: shown.runes, t: 0, dur, power: compile(shown.runes).power, ...(fake ? { fake: true, real: pat } : {}) };
  slowFor(w, tuned(w, 'teleSlow'));
  say(w, 'tele', e.x, e.y, { runes: shown.runes, text: techLabel(shown.runes), id: e.id });
}
/** A feint turns into what it hid: the real runes stand there now, for what is left of the time. */
export function unmask(w: World, e: Enemy): void {
  const t = e.fighter?.tele;
  if (!t?.fake || !t.real) return;
  const left = Math.max(0.3, (t.dur - t.t) * 1.1);
  e.fighter!.tele = { pattern: t.real.pattern, name: t.real.name, runes: t.real.runes, t: 0, dur: left, power: compile(t.real.runes).power };
  say(w, 'feint', e.x, e.y, { runes: t.real.runes, text: techLabel(t.real.runes), id: e.id });
}

/** The fighter whose shown technique this cultivator could counter now: the nearest one showing, within reach of a clash. */
export function showing(w: World, p: Player): Enemy | null {
  let best: Enemy | null = null, bd = RUNE_FEEL.clashRange;
  for (const e of w.enemies) {
    if (e.dead || e.stunT > 0 || !e.fighter?.tele) continue;
    const d = dist(p.x, p.y, e.x, e.y);
    if (d <= bd) { bd = d; best = e; }
  }
  return best;
}
/** The runes this cultivator has to beat right now (a clash window's, else a technique being shown), or none. */
export function runesToBeat(w: World, p: Player): string[] | null {
  const k = w.rune?.clash;
  if (k && k.by === p.id) return k.runes;
  return showing(w, p)?.fighter?.tele?.runes ?? null;
}
/** For each of the four skills (and the weapon's, fifth): would it counter what is in front of you now? */
export function matchesNow(w: World, p: Player): boolean[] {
  const theirs = runesToBeat(w, p), b = bodyOf(w, p.id);
  return [0, 1, 2, 3, 4].map((i) => !!theirs && !!counterMatch(i < 4 ? b.skills[i] : weaponSkill(b.weapon)?.runes ?? [], theirs));
}

/**
 * WHATEVER IS SHOWN CAN BE ANSWERED. A row that no rune beats (a Thrust of Water: nothing in the tables beats either)
 * trades its element, or else its Form, for one that something beats. `keep` is the rune he needs in it; `forms` and
 * `els` are what he would rather choose from.
 */
export function answerable(runes: string[], pick: <T>(xs: readonly T[]) => T, keep: string | null, forms: readonly string[] = MIXUP.forms, els: readonly string[] = MIXUP.elements): string[] {
  if (answersTo(runes).length) return runes;
  const open = (xs: readonly string[]): string[] => xs.filter((x) => answersTo([x]).length > 0);
  const i = runes.findIndex((r) => r !== keep && MIXUP.elements.includes(r)), j = runes.findIndex((r) => r !== keep && MIXUP.forms.includes(r));
  const swap = (at: number, xs: string[]): string[] => runes.map((r, n) => (n === at ? pick(xs) : r));
  if (i >= 0 && open(els).length) return swap(i, open(els));
  if (j >= 0 && open(forms).length) return swap(j, open(forms));
  if (i >= 0) return swap(i, open(MIXUP.elements));
  if (j >= 0) return swap(j, open(MIXUP.forms));
  return runes;
}

/** The technique a master answers a counter with: one that holds a rune which beats what was thrown at him. */
export function buildAnswer(w: World, thrown: readonly string[]): Pattern {
  const rng = rngOf(w), pick = <T>(xs: readonly T[]): T => xs[rng.int(0, xs.length - 1)];
  const answers = answersTo(thrown);
  const a = answers.length ? pick(answers) : null;
  const form = a && RUNES[a].tab === 'form' ? a : pick(MIXUP.forms), element = a && WUXING[a] ? a : pick(MIXUP.elements);
  const runes = answerable(a && RUNES[a].tab !== 'form' && !WUXING[a] ? [a, form, element] : [form, element, pick(MIXUP.twists)], pick, a);
  const f = runes.find((r) => RUNES[r].tab === 'form') ?? form, el = runes.find((r) => MIXUP.elements.includes(r)) ?? element;
  return { pattern: `answer:${runes.join('+')}`, name: `${RUNES[el].name} ${RUNES[f].name}`, runes };
}

/**
 * READPATTERNS: what he shows next. A fighter picks among his own. A master picks among his own that have not been
 * read; when all have, he builds one away from everything your counters have beaten, and may hide it behind a feint.
 */
export function readPatterns(w: World, e: Enemy): { real: Pattern; fake?: Pattern } {
  const m = e.fighter!, def = FIGHTERS[m.kind], mem = m.memory, rng = rngOf(w);
  const pick = <T>(xs: readonly T[]): T => xs[rng.int(0, xs.length - 1)];
  const open = def.patterns.filter((id) => !mem?.adapted.includes(id));
  if (open.length) {
    const fresh = open.filter((id) => id !== m.last);
    const id = pick(fresh.length ? fresh : open);
    return { real: { pattern: id, name: PATTERNS[id].name, runes: [...PATTERNS[id].runes] } };
  }
  // --- everything he knew has been read: a mixup
  const beaten = new Set<string>();
  for (const r of Object.keys(mem?.used ?? {})) for (const b of [...(FORM_COUNTERS[r] ?? []), ...(WUXING[r] ?? [])]) beaten.add(b);
  const build = (avoid: boolean): Pattern => {
    const forms = MIXUP.forms.filter((f) => !avoid || !beaten.has(f)), els = MIXUP.elements.filter((x) => !avoid || !beaten.has(x));
    const fs = forms.length ? forms : MIXUP.forms, es = els.length ? els : MIXUP.elements;
    const runes = answerable([pick(fs), pick(es), pick(MIXUP.twists)], pick, null, fs, es);
    return { pattern: `mix:${runes.join('+')}`, name: `${RUNES[runes[1]].name} ${RUNES[runes[0]].name}`, runes };
  };
  let real = build(true);
  for (let i = 0; i < 4 && real.pattern === m.last; i++) real = build(true);
  if (mem) mem.mixups++;
  if (rng.chance(0.4)) { let fake = build(false); for (let i = 0; i < 4 && fake.runes[0] === real.runes[0]; i++) fake = build(false); return { real, fake }; }
  return { real };
}

/** A master has had a technique read: it is ADAPTED, and he says so. */
function adapt(w: World, e: Enemy, t: Tele, by: string): void {
  const mem = e.fighter?.memory;
  if (!mem) return;
  mem.used[by] = (mem.used[by] ?? 0) + 1;
  if (mem.adapted.includes(t.pattern)) return;
  mem.adapted.push(t.pattern);
  mem.said = `HE READ MY ${t.name.toUpperCase()} — SWITCHING FORMS!`;
  say(w, 'adapted', e.x, e.y, { text: mem.said, id: e.id });
}

/**
 * A CULTIVATOR LOOSES A TECHNIQUE: does it counter anything? Called as the technique is cast (src/sim/runePlay.ts).
 * `bonus`: the damage his own technique's power adds to it. `stack`: 1 a counter, 3 the three-stack.
 */
export function counterTry(w: World, p: Player, tech: Tech): { bonus: number; stack: number } | null {
  const r = w.rune;
  if (!r) return null;
  const k = r.clash;
  // --- a master's answer stands in front of you: the second counter
  if (k && k.by === p.id) {
    const e = w.enemies.find((x) => x.id === k.foe && !x.dead);
    if (!e) { r.clash = null; return null; }
    const hit = counterMatch(tech.runes, k.runes);
    if (!hit) { say(w, 'noMatch', p.x, p.y - 50, { text: 'NO ANSWER IN IT' }); return null; }
    const total = k.powers.reduce((a, b) => a + b, 0) + tech.power;
    const amount = Math.round(Math.max(e.maxHp * RUNE_FEEL.burstFloor, Math.min(e.maxHp * RUNE_FEEL.burstCap, total)));
    r.clash = null;
    cancelBy(w, 'foe', e.id);
    if (e.fighter) { e.fighter.tele = null; if (e.fighter.memory) e.fighter.memory.used[hit.rune] = (e.fighter.memory.used[hit.rune] ?? 0) + 1; }
    e.hp -= amount; e.hurtT = 0.25;
    w.events.push({ type: 'damage', x: e.x, y: e.y - 30, amount, crit: true, toPlayer: false });
    say(w, 'stack3', e.x, e.y, { text: 'COUNTER-COUNTER-COUNTER!', a: amount, runes: [hit.rune, hit.beats], id: e.id });
    if (e.hp <= 0) killEnemy(w, e, p); else { e.state = 'reel'; breakPoise(w, e, tuned(w, 'staggerTime') * 2.4); }
    slowFor(w, 0.35);
    refundClash(w, p, tech);
    return { bonus: 0, stack: 3 };
  }
  // --- a technique being shown
  const e = showing(w, p), m = e?.fighter, t = m?.tele;
  if (!e || !m || !t) return null;
  const hit = counterMatch(tech.runes, t.runes);
  if (!hit) return null;
  if (t.fake) { say(w, 'feinted', e.x, e.y, { text: 'FEINT!', id: e.id }); unmask(w, e); return null; }
  const bonus = tuned(w, 'counterStack') * t.power;
  say(w, 'counter', e.x, e.y, { text: 'COUNTER!', a: bonus, runes: [hit.rune, hit.beats], id: e.id });
  adapt(w, e, t, hit.rune);
  cancelBy(w, 'foe', e.id);
  m.tele = null; m.last = t.pattern;
  refundClash(w, p, tech);
  if (FIGHTERS[m.kind].counters > 0) {
    // (a master answers: the rune that beats yours, and a moment to beat it in)
    const ans = buildAnswer(w, tech.runes), dur = tuned(w, 'clashSlow');
    r.clash = { foe: e.id, by: p.id, t: dur, dur, powers: [t.power, tech.power, compile(ans.runes).power], runes: ans.runes, name: ans.name };
    e.state = 'clash'; e.stateT = 0;
    slowFor(w, dur);
    say(w, 'clashOpen', e.x, e.y, { runes: ans.runes, text: techLabel(ans.runes), id: e.id });
  } else { e.state = 'reel'; breakPoise(w, e, tuned(w, 'staggerTime') * 1.3); }
  return { bonus, stack: 1 };
}
/** Qi-Refund: a clash won gives back its share of what the technique cost. */
function refundClash(w: World, p: Player, tech: Tech): void {
  const share = Math.max(0, ...tech.stages.map((s) => s.refund));
  if (share <= 0) return;
  p.strain = Math.max(0, p.strain - tech.strain * share); p.linger = Math.min(p.linger, p.strain);
  say(w, 'refund', p.x, p.y, { a: tech.strain * share });
}

/** One step of the clash window, and of slowed time (both are counted in real seconds). */
export function stepClash(w: World, dt: number): void {
  const r = w.rune;
  if (!r) return;
  const real = dt / runeRate(w);
  if (r.slowT > 0) r.slowT = Math.max(0, r.slowT - real);
  const k = r.clash;
  if (!k) return;
  const e = w.enemies.find((x) => x.id === k.foe && !x.dead), p = w.players.find((x) => x.id === k.by && !x.dead);
  if (!e || !p || e.stunT > 0) { r.clash = null; return; }
  k.t -= real;
  if (k.t > 0) { slowFor(w, 0.05); return; }
  // --- unanswered: his answer lands, and it carries a share of what was thrown at him
  r.clash = null;
  const tech = compile(k.runes), m = e.fighter!;
  m.aim = Math.atan2(p.y - e.y, p.x - e.x);
  castTech(w, 'foe', e.id, tech, { bonus: tuned(w, 'counterStack') * k.powers[1], aim: m.aim });
  e.state = 'cast'; e.stateT = 0; m.busy = techSpan(tech) + 0.4;
  say(w, 'clashLost', e.x, e.y, { text: `${k.name.toUpperCase()}!`, id: e.id });
}
