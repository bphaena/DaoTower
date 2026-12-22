// ELEMENTS: the rules (the tables and every number: src/data/elements.ts).
//
// An element is a stat (owner, 2026-12-22, archive N81 and N82).
// - A PART of a weapon holds a roll for each element it is made of (Part.els). weaponElements turns a weapon's
//   parts into its numbers: "FIRE 35", or "WOOD 20 · FIRE 35".
// - An ENEMY is made of one element, or two with a lean, by its kind. From that and its level it has a RESISTANCE
//   to each of the five (resistOf). Its lean and its resistances are rolled once, from the enemy's own seed.
// - elementHit: what of a weapon's numbers gets past an enemy's resistances. hurtEnemy (core.ts) asks it for every
//   hit that carries elements, and adds what got through ON TOP of the hit.
// - elementEffects: after the hit has landed, every element that got through takes hold: burn, chill, root, sunder
//   or stagger.
// Enemies are never saved. A part's rolls are saved with the part.

import { EFFECTS, ELEMENTS, ELEMENT_IDS, ELEMENT_TUNING, ENEMY_ELEMENTS, LAND_ELEMENTS, type EffectId, type Element } from '../data/elements';
import { ENEMIES } from '../data/enemies';
import { RARITIES } from '../data/rarities';
import { Rng } from './rng';
import type { Enemy, Gear, Player, World } from './types';

/** A number for each element: a weapon's elemental stats, a part's rolls, an enemy's resistances, or what got through. */
export type ElemStats = Partial<Record<Element, number>>;

export const isElement = (v: unknown): v is Element => typeof v === 'string' && v in ELEMENTS;

/** The elements with a number above nothing, largest first. */
export const elementsIn = (s: ElemStats): Element[] => ELEMENT_IDS.filter((el) => (s[el] ?? 0) > 0.001).sort((a, b) => (s[b] ?? 0) - (s[a] ?? 0));
/** The largest of them, if any. */
export const mainElement = (s: ElemStats | undefined): Element | undefined => (s ? elementsIn(s)[0] : undefined);

// ------------------------------------------------------------------ weapons

/**
 * Dice of a weapon's own for its elements, made from what the weapon already is. So giving a found weapon its
 * elements throws none of the world's dice (every floor and every drop stays what it was), and the same weapon
 * always gets the same rolls.
 */
export function elementDice(g: Gear): Rng {
  const r = g.rolls;
  return new Rng((Math.imul(g.id + 1, 0x9e3779b1) ^ Math.round((r.damage + r.fireRate * 3 + r.magSize * 7 + r.reloadTime * 13) * 100000) ^ 0x51ed270b) >>> 0);
}

/**
 * Give every part of a weapon its elemental rolls, as a thing made in `land`. A land of one element: each part rolls
 * that one. A land of two: each part rolls both at about half potency, and the weapon as a whole leans toward one
 * of the two, so its two numbers differ. A land with no element (the overworld): nothing.
 */
export function rollElements(g: Gear, land: string | null | undefined, rng: Rng = elementDice(g)): void {
  const els = land ? LAND_ELEMENTS[land] : undefined;
  if (!els?.length || !g.parts) return;
  const t = ELEMENT_TUNING, roll = () => rng.range(t.rollMin, t.rollMax), r2 = (v: number) => Math.round(v * 100) / 100;
  const lean = els.length > 1 ? rng.range(-t.twoSplit, t.twoSplit) : 0;
  for (const q of g.parts) {
    q.els = els.length === 1 ? { [els[0]]: r2(roll()) } : { [els[0]]: r2((t.twoShare + lean) * roll()), [els[1]]: r2((t.twoShare - lean) * roll()) };
  }
}

/** The rolls of ONE new part made of this land's material (the slot machine's reels): as rollElements gives each part of a found weapon, with a lean of its own in a land of two. Nothing for a plain part. */
export function rollPartElements(land: string | null | undefined, rng: Rng): ElemStats | undefined {
  const els = land ? LAND_ELEMENTS[land] : undefined;
  if (!els?.length) return undefined;
  const t = ELEMENT_TUNING, roll = () => rng.range(t.rollMin, t.rollMax), r2 = (v: number) => Math.round(v * 100) / 100;
  if (els.length === 1) return { [els[0]]: r2(roll()) };
  const lean = rng.range(-t.twoSplit, t.twoSplit);
  return { [els[0]]: r2((t.twoShare + lean) * roll()), [els[1]]: r2((t.twoShare - lean) * roll()) };
}

/** Do two elements conflict? They do when one overcomes the other (owner, 2026-12-22, archive N87: "A is good"). */
export const conflicts = (a: Element, b: Element): boolean => ELEMENTS[a].beats === b || ELEMENTS[b].beats === a;
/**
 * Elements that conflict on one weapon wash out (owner, 2026-12-22, archive N83: "Rolling an element at +30 and then
 * rolling it's opposite at +25 results in the first one being a +5 effectively"): of each pair in conflict the
 * smaller is taken off both, the hardest clash first. A weapon all of one material loses nothing: no land is made of
 * two elements that conflict.
 */
export function washOut(stats: ElemStats): ElemStats {
  const out: ElemStats = { ...stats };
  for (;;) {
    let best: [Element, Element] | null = null, most = 0;
    for (const a of ELEMENT_IDS) for (const b of ELEMENT_IDS) {
      if (ELEMENTS[a].beats !== b) continue;
      const lost = Math.min(out[a] ?? 0, out[b] ?? 0);
      if (lost > most) { most = lost; best = [a, b]; }
    }
    if (!best) break;
    for (const el of best) { out[el] = out[el]! - most; if (out[el]! <= 1e-9) delete out[el]; }
  }
  return out;
}
/** A weapon's numbers before anything washes out: for each element, the average over its parts of the part's roll times the part's rarity. */
export function rawElements(g: Gear | null | undefined): ElemStats {
  const out: ElemStats = {};
  const parts = g?.parts ?? [];
  for (const q of parts) for (const el of ELEMENT_IDS) {
    const v = q.els?.[el];
    if (v && v > 0) out[el] = (out[el] ?? 0) + (v * (RARITIES[q.rarity]?.statMult ?? 1) * ELEMENT_TUNING.weaponBase) / parts.length;
  }
  return out;
}
/** What washing out costs this weapon, for each element that lost anything (whole numbers): for its card. */
export function washedOut(g: Gear | null | undefined): ElemStats {
  const raw = rawElements(g), kept = washOut(raw), out: ElemStats = {};
  for (const el of ELEMENT_IDS) { const lost = Math.round(raw[el] ?? 0) - Math.round(kept[el] ?? 0); if (lost > 0) out[el] = lost; }
  return out;
}

/** A weapon's elemental numbers: for each element, the average over its parts of the part's roll times the part's rarity, less what conflicting elements wash out. Whole numbers. */
export function weaponElements(g: Gear | null | undefined): ElemStats {
  const out = washOut(rawElements(g));
  for (const el of ELEMENT_IDS) { if (out[el] === undefined) continue; out[el] = Math.round(out[el]!); if (!out[el]) delete out[el]; }
  return out;
}

/** A part's rolls as they were saved, made safe: real elements with sensible numbers, or nothing. */
export function cleanPartElements(v: unknown): ElemStats | undefined {
  if (!v || typeof v !== 'object') return undefined;
  const out: ElemStats = {};
  for (const el of ELEMENT_IDS) { const n = (v as Record<string, unknown>)[el]; if (typeof n === 'number' && Number.isFinite(n) && n > 0) out[el] = Math.min(3, n); }
  return Object.keys(out).length ? out : undefined;
}

// ------------------------------------------------------------------ enemies

/** What this kind of enemy is made of: one element, or two with the one it leans to first. */
export const enemyElements = (type: string): Element[] => ENEMY_ELEMENTS[type] ?? [];

const diceOf = (e: Enemy, salt: number) => new Rng((Math.floor(e.seed * 4294967296) ^ salt) >>> 0);

/** How much of this one enemy is each of its elements (they add up to 1). Rolled once, from its own seed. */
export function enemyAffinity(e: Enemy): ElemStats {
  if (e.aff) return e.aff;
  const els = enemyElements(e.type), t = ELEMENT_TUNING;
  if (els.length < 2) return (e.aff = els.length ? { [els[0]]: 1 } : {});
  const [a, b] = ENEMIES[e.type]?.ruler ? t.rulerLean : t.lean;
  const lean = diceOf(e, 0x1ea4).range(a, b);
  return (e.aff = { [els[0]]: lean, [els[1]]: 1 - lean });
}

/** What being made of these elements does to the resistance against `el`: 1 = nothing. */
export function resistFactor(aff: ElemStats, el: Element): number {
  const t = ELEMENT_TUNING;
  let f = 1;
  for (const own of elementsIn(aff)) {
    const m = ELEMENTS[own].beats === el ? t.resStrong : ELEMENTS[el].beats === own ? t.resWeak : own === el ? t.resOwn : 1;
    f += (aff[own] ?? 0) * (m - 1);
  }
  return f;
}

/** Its resistance to an element that has nothing to do with its own: by its level, and more for a guardian or a champion. */
export function plainResist(e: Enemy): number {
  const t = ELEMENT_TUNING;
  if (e.resRoll === undefined) e.resRoll = 1 + diceOf(e, 0x7e515).range(-t.resRoll, t.resRoll);
  return t.resBase * (1 + (e.level - 1) * t.resPerLevel) * (ENEMIES[e.type]?.boss ? t.resBoss : 1) * (e.champion ? t.resChampion : 1) * e.resRoll;
}

/** This enemy's resistance to an element: how much of a weapon's number it stops. A whole number. */
export const resistOf = (e: Enemy, el: Element): number => Math.round(plainResist(e) * resistFactor(enemyAffinity(e), el));

/** All five, for the screen. */
export const resistances = (e: Enemy): Record<Element, number> => Object.fromEntries(ELEMENT_IDS.map((el) => [el, resistOf(e, el)])) as Record<Element, number>;

// ------------------------------------------------------------------ a hit

export interface ElementHit {
  add: number; // what got through, as a share of the hit, to be added on top of it
  through: ElemStats; // how many points of each element got past the resistance
  el?: Element; // the element to show the hit as: the one most of which got through, or if none did, the weapon's largest
  match: number; // 1: the enemy is weak to that element; -1: it resists it, or stopped all of it; 0: neither
}

/** What of these elemental numbers gets past this enemy's resistances. */
export function elementHit(e: Enemy, stats: ElemStats): ElementHit {
  const through: ElemStats = {};
  let add = 0;
  for (const el of elementsIn(stats)) {
    const left = (stats[el] ?? 0) - resistOf(e, el);
    if (left > 0) { through[el] = left; add += left * ELEMENT_TUNING.perPoint; }
  }
  const el = mainElement(through) ?? mainElement(stats);
  const f = el ? resistFactor(enemyAffinity(e), el) : 1;
  return { add, through, el, match: !el ? 0 : !through[el] ? -1 : f < 0.8 ? 1 : f > 1.3 ? -1 : 0 };
}

const held = (e: Enemy, id: EffectId) => (e.elCd?.[id] ?? 0) > 0;

/**
 * A hit of `dealt` damage has landed and the enemy lives. Every element that got through takes hold, unless that
 * effect took hold of it a moment ago.
 */
export function elementEffects(w: World, e: Enemy, by: Player | null, dealt: number, through: ElemStats): void {
  if (e.dead) return;
  const t = ELEMENT_TUNING, boss = !!ENEMIES[e.type]?.boss;
  for (const el of elementsIn(through)) {
    const id = ELEMENTS[el].effect, fx = EFFECTS[id];
    if (held(e, id)) continue;
    (e.elCd ??= {})[id] = t.again;
    if (id === 'burn') {
      e.burnT = Math.max(e.burnT ?? 0, fx.time);
      e.burnDps = Math.max(e.burnDps ?? 0, (dealt * (through[el] ?? 0) * t.burnPerPoint) / fx.time);
      e.burnTick = e.burnTick ?? 0;
      if (by) e.burnBy = by.id;
    } else if (id === 'chill') e.chillT = fx.time;
    else if (id === 'root') e.rootT = fx.time * (boss ? t.bossTime : 1);
    else if (id === 'sunder') e.sunderT = fx.time;
    else if (id === 'stagger') e.dazeT = fx.time * (boss ? t.bossTime : 1);
    w.events.push({ type: 'element', effect: id, el, x: e.x, y: e.y });
  }
}

/** How fast it can move just now: rooted, not at all; chilled, slowly. */
export const elementSpeed = (e: Enemy): number => ((e.rootT ?? 0) > 0 ? 0 : (e.chillT ?? 0) > 0 ? ELEMENT_TUNING.chillSpeed : 1);
/** How much more a sundered enemy takes. */
export const elementTaken = (e: Enemy): number => ((e.sunderT ?? 0) > 0 ? 1 + ELEMENT_TUNING.sunderTaken : 1);

/** Time passes for everything an element has done to an enemy. (A burn is stepped with the demon form's fire: forms.ts.) */
export function stepElements(w: World, dt: number): void {
  for (const e of w.enemies) {
    if (e.dead) continue;
    if (e.chillT) e.chillT = Math.max(0, e.chillT - dt);
    if (e.rootT) e.rootT = Math.max(0, e.rootT - dt);
    if (e.sunderT) e.sunderT = Math.max(0, e.sunderT - dt);
    if (e.elCd) for (const k of Object.keys(e.elCd) as EffectId[]) e.elCd[k] = Math.max(0, (e.elCd[k] ?? 0) - dt);
  }
}

/** Everything an element has done to it is gone (the floor starts over). What it is made of stays. */
export function clearElements(e: Enemy): void {
  e.chillT = 0; e.rootT = 0; e.sunderT = 0; e.dazeT = 0; e.elCd = {};
}

// ------------------------------------------------------------------ in words, for the cards

/** "FIRE 35", or "FIRE 35 · WOOD 20". Empty: no element. */
export const elementWords = (s: ElemStats): string => elementsIn(s).map((el) => `${ELEMENTS[el].name} ${Math.round(s[el] ?? 0)}`).join(' · ');

/** What a thing of this element resists least: the element its own overcomes is what it is best against. */
export const bestAgainst = (el: Element): string => ELEMENTS[ELEMENTS[el].beats].name;

/** What the people of a land are, and what to bring against them: "The foes here are EARTH (weak to WOOD) and METAL (weak to FIRE)". Empty: a land with no element. */
export function landElementLine(land: string): string {
  const els = LAND_ELEMENTS[land] ?? [];
  if (!els.length) return '';
  const over = (el: Element) => ELEMENTS[ELEMENT_IDS.find((o) => ELEMENTS[o].beats === el)!].name;
  return `The foes here are ${els.map((el) => `${ELEMENTS[el].name} (weak to ${over(el)})`).join(' and ')}`;
}

/** What a kind of enemy is made of, in words, the one it leans to first. */
export const enemyElementWords = (type: string): string => enemyElements(type).map((el) => ELEMENTS[el].name).join(' + ');
