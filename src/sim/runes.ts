// RUNE TECHNIQUES: what a row of runes IS (Shot 1 of the `rune-tower` branch; the owner, archive N156).
//
// `compile` reads a row of one to five runes from left to right and answers the technique: its stages, what it costs
// in strain, how long it rests, what it counters. It is the only reader of a row there is: a player's four skills,
// a weapon's own strike, a weapon's skill and a sparring partner's technique all pass through it, and
// src/sim/runeExec.ts plays what it answers. Nothing here is saved: a rune world is a world of its own, like the
// test room.

import { DEFAULT_FORM, FEEL, FEEL_LIST, FORM_COUNTERS, M1, RUNES, RUNE_IDS, RUNE_SLOTS, RUNE_WEAPONS, SKILL_SLOTS, STARTER_SKILLS, WEAPON_ROLL, WUXING, type RuneWeaponDef } from '../data/runes';
import type { Rng } from './rng';
import type { World } from './types';

// ------------------------------------------------------------------ what a row compiles to

/** One delivery of a technique. Lengths in pixels, times in seconds. */
export interface Stage {
  form: string;
  damage: number; // one hit
  hits: number; gap: number; // a form that lands several times of itself (a beam)
  echoes: number; echoShare: number; echoGap: number; // ...and the lighter hits an Echo adds
  reach: number; width: number; speed: number; wind: number;
  knock: number; poise: number;
  pierce: number; pierceGuard: number; homing: number;
  fan: number; fanShare: number; fanSpread: number;
  linger: number; lingerShare: number; delay: number;
  leech: number; crit: number; refund: number; pull: number;
  n: Record<string, number>; // how many of each rune this stage carries (what lands asks it: fire, crack, feint...)
}
export interface Tech {
  runes: string[];
  stages: Stage[];
  strain: number;
  cooldown: number;
  damage: number; // everything it can land on one body, added up
  hitCount: number;
  power: number; // what a clash weighs it at (its damage)
  tags: string[]; // what it counters, in words
}

/** The turn from angle `b` to angle `a`, the short way round, signed. */
export function turnTo(a: number, b: number): number { let d = a - b; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; }
/** The forms that are a blow in the hand: their `width` is an angle, not a length. */
export const ARC_FORMS: readonly string[] = ['slash', 'thrust', 'palm', 'kick'];

function newStage(form: string): Stage {
  const n = RUNES[form].n;
  return {
    form, damage: n.damage, hits: n.hits ?? 1, gap: n.gap ?? 0, echoes: 0, echoShare: 1, echoGap: 0.16,
    reach: n.reach, width: n.width, speed: n.speed ?? 0, wind: n.wind, knock: n.knock, poise: n.poise,
    pierce: 0, pierceGuard: 0, homing: 0, fan: 0, fanShare: 1, fanSpread: 0, linger: 0, lingerShare: 0, delay: 0,
    leech: 0, crit: 0, refund: 0, pull: 0, n: {},
  };
}

/** WHAT EACH RUNE DOES TO THE STAGE OPEN AT THAT MOMENT. One row each; a rune written twice runs its row twice. */
const OPS: Record<string, (s: Stage, n: Record<string, number>) => void> = {
  force: (s, n) => { s.damage += n.damage; s.knock += n.knock; s.poise += n.poise; },
  fire: (s, n) => { s.damage += n.damage; },
  water: (s, n) => { s.damage += n.damage; s.knock += n.knock; },
  ice: (s, n) => { s.damage += n.damage; },
  lightning: (s, n) => { s.damage += n.damage; },
  wood: (s, n) => { s.damage += n.damage; },
  earth: (s, n) => { s.damage += n.damage; s.poise += n.poise; },
  metal: (s, n) => { s.damage += n.damage; s.pierceGuard = Math.min(1, s.pierceGuard + n.pierceGuard); },
  ward: () => { /* the barrier is the caster's: src/sim/runeExec.ts raises it as the stage is loosed */ },
  vortex: (s, n) => { s.damage += n.damage; s.pull += n.pull; },
  scale: (s, n) => { s.damage *= n.damage; s.reach *= ARC_FORMS.includes(s.form) ? 1 + (n.size - 1) * 0.6 : n.size; if (!ARC_FORMS.includes(s.form)) s.width *= n.size; },
  swift: (s, n) => { s.wind *= n.wind; s.speed *= n.speed; s.damage *= n.damage; s.gap *= n.wind; s.echoGap *= n.wind; },
  echo: (s, n) => { s.echoes += n.hits; s.echoShare = n.share; s.echoGap = Math.min(s.echoGap, n.gap); },
  linger: (s, n) => { s.linger += n.time; s.lingerShare = n.share; },
  pierce: (s, n) => { s.pierce += n.pierce; s.reach *= n.reach; s.pierceGuard = Math.min(1, s.pierceGuard + n.pierceGuard); },
  homing: (s, n) => { s.homing += n.turn; if (ARC_FORMS.includes(s.form)) s.width = Math.min(Math.PI * 2, s.width * n.width); },
  delay: (s, n) => { s.delay += n.delay; s.damage *= n.damage; },
  overcharge: (s, n) => { s.damage *= n.damage; s.knock *= n.knock; s.wind += n.wind; },
  leech: (s, n) => { s.leech += n.share; },
  split: (s, n) => { s.fan += n.fan; s.fanShare = n.share; s.fanSpread = n.spread; },
  counterBreak: (s, n) => { s.poise += n.poise; },
  deflect: () => { /* the caster's: shots near him turn as the stage is loosed */ },
  feint: () => { /* asked when it lands on a raised guard */ },
  crack: (s, n) => { s.poise = s.poise * n.mult + n.poise; },
  stagger: (s, n) => { s.poise += n.poise; },
  launch: (s, n) => { s.poise += n.poise; },
  backstep: () => { /* the caster's feet */ },
  blink: () => { /* the caster's feet */ },
  refund: (s, n) => { s.refund = Math.min(0.8, s.refund + n.share); },
  focus: (s, n) => { s.crit += n.crit; },
};

/** Only the runes there are, and no more than a technique holds. */
export const cleanRunes = (runes: readonly unknown[], most = RUNE_SLOTS): string[] => runes.filter((r): r is string => typeof r === 'string' && !!RUNES[r]).slice(0, most);

/** Everything one stage can land on one body. */
export const stageDamage = (s: Stage): number => s.damage * (s.hits + s.echoes * s.echoShare) * (1 + s.fan * s.fanShare) * (1 + s.linger * s.lingerShare);

/**
 * THE ONE READER OF A ROW. `form`: the shape a row with no Form rune takes (the weapon in the hand gives it).
 */
export function compile(row: readonly string[], form: string = DEFAULT_FORM): Tech {
  const runes = cleanRunes(row);
  const stages: Stage[] = [], waiting: string[] = [];
  let strain = 0, cool = 0, coolMult = 1;
  const put = (s: Stage, id: string): void => { s.n[id] = (s.n[id] ?? 0) + 1; OPS[id](s, RUNES[id].n); };
  for (const id of runes) {
    const r = RUNES[id];
    strain = (strain + r.strain) * (r.strainMult ?? 1);
    cool += r.cool; coolMult *= r.coolMult ?? 1;
    if (r.tab === 'form') { const s = newStage(id); stages.push(s); for (const q of waiting.splice(0)) put(s, q); }
    else if (stages.length) put(stages[stages.length - 1], id);
    else waiting.push(id);
  }
  if (!stages.length && runes.length) {
    // (no Form in the row: it takes the shape it was given, and that shape's rest; its runes are all upon it)
    const s = newStage(RUNES[form]?.tab === 'form' ? form : DEFAULT_FORM);
    stages.push(s); cool += RUNES[s.form].cool;
    for (const q of waiting.splice(0)) put(s, q);
  }
  const damage = stages.reduce((n, s) => n + stageDamage(s), 0);
  return {
    runes, stages, strain: Math.round(strain * 10) / 10, cooldown: Math.max(0.35, Math.round(cool * coolMult * 100) / 100),
    damage: Math.round(damage * 10) / 10, hitCount: stages.reduce((n, s) => n + (s.hits + s.echoes) * (1 + s.fan), 0), power: damage, tags: counterTags(runes),
  };
}

/**
 * COUNTERMATCH: does a row of mine beat a row of theirs? The first rune of mine (from the left) that beats any rune
 * of theirs: a Form answer first (Ward stands against a Nova...), then the five phases (Water overcomes Fire...).
 */
export function counterMatch(mine: readonly string[], theirs: readonly string[]): { rune: string; beats: string } | null {
  for (const table of [FORM_COUNTERS, WUXING]) for (const m of mine) for (const t of table[m] ?? []) if (theirs.includes(t)) return { rune: m, beats: t };
  return null;
}
/** What a row counters, in words (the workbench shows it). */
export function counterTags(runes: readonly string[]): string[] {
  const out: string[] = [];
  for (const table of [FORM_COUNTERS, WUXING]) for (const m of runes) { const b = table[m]; if (b) { const t = `${RUNES[m].short} beats ${b.map((x) => RUNES[x].short).join(' / ')}`; if (!out.includes(t)) out.push(t); } }
  return out;
}
/** The runes that would beat this row, most telling first (a master picks his answer from it; the workbench hints with it). */
export function answersTo(theirs: readonly string[]): string[] {
  const out: string[] = [];
  for (const table of [FORM_COUNTERS, WUXING]) for (const [m, beats] of Object.entries(table)) if (beats.some((b) => theirs.includes(b)) && !out.includes(m)) out.push(m);
  return out;
}
/** The words over a caster's head: its elements, then its forms ("FIRE · BEAM"). */
export function techLabel(runes: readonly string[]): string {
  const el = runes.filter((r) => RUNES[r]?.tab === 'element'), fm = runes.filter((r) => RUNES[r]?.tab === 'form');
  return [...new Set([...el, ...fm])].map((r) => RUNES[r].short).join(' · ') || runes.map((r) => RUNES[r]?.short ?? '').join(' · ');
}

// ------------------------------------------------------------------ weapons

export interface RuneWeapon { base: string; runes: string[] }
export const weaponDef = (g: RuneWeapon): RuneWeaponDef => RUNE_WEAPONS.find((d) => d.id === g.base) ?? RUNE_WEAPONS[0];
export function weaponName(g: RuneWeapon): string {
  const d = weaponDef(g);
  return g.runes.length ? `${g.runes.map((r) => RUNES[r].name.replace(/ \(.*\)/, '')).join(' ')} ${d.name}` : d.name;
}
/** A weapon of one rune puts it into every plain strike; a weapon of two or three has a skill made of exactly those. */
export const weaponSkill = (g: RuneWeapon): Tech | null => (g.runes.length >= 2 ? compile(g.runes, weaponDef(g).form) : null);
/** One plain strike of this weapon (`finisher`: the last of a string). */
export function compileM1(g: RuneWeapon, finisher = false): Tech {
  const d = weaponDef(g), t = compile([d.form, ...(g.runes.length === 1 ? g.runes : [])]);
  const s = t.stages[0];
  s.damage *= d.mult * (finisher ? M1.finisher : 1);
  s.reach *= d.reach;
  s.poise *= d.mult * M1.poise * (finisher ? M1.finisherPoise : 1);
  s.knock *= 0.3 * (finisher ? M1.finisherKnock : 1);
  s.wind = Math.min(s.wind, 0.05);
  t.strain = (finisher ? M1.finisherStrain : M1.strain) + (g.runes.length === 1 ? RUNES[g.runes[0]].strain * 0.25 : 0);
  t.cooldown = 1 / d.rate;
  t.damage = Math.round(stageDamage(s) * 10) / 10; t.power = stageDamage(s);
  return t;
}
/** A weapon from the roller: any of the rack's, with one to three runes that are not Forms. */
export function rollWeapon(rng: Rng, base?: string): RuneWeapon {
  const d = RUNE_WEAPONS.find((x) => x.id === base) ?? RUNE_WEAPONS[rng.int(0, RUNE_WEAPONS.length - 1)];
  const u = rng.next(), c = WEAPON_ROLL.chance, count = u < c[0] ? 1 : u < c[0] + c[1] ? 2 : 3;
  const pool = RUNE_IDS.filter((r) => RUNES[r].tab !== 'form'), runes: string[] = [];
  for (let i = 0; i < count; i++) runes.push(pool[rng.int(0, pool.length - 1)]);
  return { base: d.id, runes };
}

// ------------------------------------------------------------------ the state of a rune world (never saved)

/** What one cultivator carries in a rune world. */
export interface RuneBody {
  skills: string[][]; // keys 1 to 4
  cd: number[]; cdMax: number[]; // their rests, then the weapon skill's (4) and the kick's (5)
  weapon: RuneWeapon; alt: RuneWeapon; // in the hand, and the one Q swaps to
  m1T: number; string: number; stringT: number; // the plain strike: its rest, the place in the string, how long the string stays open
  flinchT: number; // a blow has just landed: the hands are stopped
  busyT: number; // a technique is leaving the hands
  hand: number; // which hand struck last (0 or 1: the screen alternates them)
  last: { runes: string[]; strain: number } | null; // the last thing loosed (the dummy tells of it)
  kx: number; ky: number; // thrown by a blow
  slowT: number; burnT: number; burnDps: number; // what an enemy's elements left on you
  throughT: number; // going through bodies (a Dash-Strike)
  guardWas: boolean; // the shield's key was down last step
  rootT: number; // loosing a beam: the feet are still
  guard: boolean; guardT: number; regripT: number; goldT: number; // the Qi Shield: up, for how long, when it can be perfect again, the gold flash
  perfectT: number; // the perfect moment still open
  caughtAt: number; // (the world's time of the last perfect catch: one catch refunds once)
  ward: number; wardT: number; // a Ward's barrier, and how long it stands
  deflectT: number; deflectR: number; // turning shots
  brk: { t: number; ring: number; rings: number; passed: number; over: number; from: number } | null; // a broken guard: the rings to meet
  ring: { slot: number; t: number } | null; // a technique past the limit: the one ring to meet
  maxedT: number;
}
export interface Feel { set: 'a' | 'b'; a: Record<string, number>; b: Record<string, number> }
export interface RuneState {
  of: Record<number, RuneBody>;
  acts: import('./runeExec').RuneAct[];
  queue: import('./runeExec').Queued[];
  feel: Feel;
  slowT: number; // real seconds of slowed time left (src/sim/clash.ts)
  clash: import('./clash').Clash | null;
  dojo?: import('./dojo').DojoState;
  still?: boolean; // the workbench is open: the world stands still
}

export const freshFeel = (): Feel => ({ set: 'a', a: Object.fromEntries(FEEL_LIST.map((f) => [f.id, f.a])), b: Object.fromEntries(FEEL_LIST.map((f) => [f.id, f.b])) });
/** A number of feel, as the tuner has it now (in a world with no runes: the game's own). */
export const tuned = (w: World, id: string): number => w.rune?.feel[w.rune.feel.set][id] ?? FEEL[id].a;
export function setFeel(w: World, id: string, value: number): void {
  const f = FEEL[id];
  if (!w.rune || !f || !Number.isFinite(value)) return;
  w.rune.feel[w.rune.feel.set][id] = Math.max(f.min, Math.min(f.max, value));
}

export const freshBody = (): RuneBody => ({
  skills: STARTER_SKILLS.map((s) => [...s.runes]), cd: [0, 0, 0, 0, 0, 0], cdMax: [1, 1, 1, 1, 1, 1],
  weapon: { base: 'fists', runes: [] }, alt: { base: 'sword', runes: ['force'] },
  m1T: 0, string: 0, stringT: 0, flinchT: 0, busyT: 0, hand: 0, last: null, kx: 0, ky: 0, slowT: 0, burnT: 0, burnDps: 0, throughT: 0, guardWas: false, rootT: 0, guard: false, guardT: 0, regripT: 0, goldT: 0, perfectT: 0, caughtAt: -1,
  ward: 0, wardT: 0, deflectT: 0, deflectR: 0, brk: null, ring: null, maxedT: 0,
});
export const freshRunes = (): RuneState => ({ of: {}, acts: [], queue: [], feel: freshFeel(), slowT: 0, clash: null });
/** This cultivator's runes (made the first time they are asked for). */
export function bodyOf(w: World, id: number): RuneBody {
  const r = w.rune!;
  return (r.of[id] ??= freshBody());
}
/** The technique on key 1 to 4 (0-based `slot`), as it stands with the weapon in the hand. */
export const skillTech = (b: RuneBody, slot: number): Tech => compile(b.skills[slot] ?? [], weaponDef(b.weapon).form);
export function setSkill(b: RuneBody, slot: number, runes: readonly unknown[]): void {
  if (slot >= 0 && slot < SKILL_SLOTS) b.skills[slot] = cleanRunes(runes);
}
export function loadPresets(b: RuneBody): void { b.skills = STARTER_SKILLS.map((s) => [...s.runes]); }
