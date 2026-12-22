// ELEMENTS: the rules (the tables and every number: src/data/elements.ts).
//
// - A PART of a weapon carries one element, or none (Part.el). A weapon's hit is shared out between the elements of
//   its parts, each part counting the same (Fable's first guess for a weapon of mixed parts: weaponElements is the
//   one place that decides it).
// - An ENEMY is of one element, or two, by its kind.
// - elementMult: what a matchup does to a hit. hurtEnemy (core.ts) asks it for every hit that carries an element.
// - elementEffects: after the hit has landed, an element whose damage in that hit was more than the target's
//   resistance to it takes hold: burn, chill, root, sunder or stagger.
// Nothing here is saved: enemies never are, and a part's element is saved with the part.

import { EFFECTS, ELEMENTS, ELEMENT_IDS, ELEMENT_TUNING, ENEMY_ELEMENTS, LAND_ELEMENTS, type EffectId, type Element } from '../data/elements';
import { ENEMIES } from '../data/enemies';
import type { Enemy, Gear, Player, World } from './types';

/** How a hit is shared out between the elements: fire 1 is all fire; fire 2/3 and water 1/3 is a mixed weapon. What is left of 1 has no element. */
export type ElemShares = Partial<Record<Element, number>>;

export const isElement = (v: unknown): v is Element => typeof v === 'string' && v in ELEMENTS;

/**
 * The element a thing made in this land carries. In a land of two, `pick` chooses which (a found weapon uses its own
 * id, so all its parts match and the two come up equally often). A land with no element (the overworld): none.
 */
export function landElement(land: string | null | undefined, pick = 0): Element | null {
  const els = land ? LAND_ELEMENTS[land] : undefined;
  return els?.length ? els[Math.abs(Math.trunc(pick)) % els.length] : null;
}

/** How a weapon's hit is shared out between elements: each part counts the same, and a part with no element adds none. */
export function weaponElements(g: Gear | null | undefined): ElemShares {
  const out: ElemShares = {};
  const parts = g?.parts ?? [];
  for (const q of parts) if (q.el && isElement(q.el)) out[q.el] = (out[q.el] ?? 0) + 1 / parts.length;
  return out;
}

/** The elements in these shares, largest first. */
export const elementsIn = (s: ElemShares): Element[] => ELEMENT_IDS.filter((el) => (s[el] ?? 0) > 0.001).sort((a, b) => (s[b] ?? 0) - (s[a] ?? 0));
/** The element a hit is mostly made of, if any. */
export const mainElement = (s: ElemShares | undefined): Element | undefined => (s ? elementsIn(s)[0] : undefined);

/** What kind of enemy this is: its element or elements. */
export const enemyElements = (type: string): Element[] => ENEMY_ELEMENTS[type] ?? [];

/** One element against a target: + when it overcomes one of the target's, - when one of the target's overcomes it. */
export function matchup(el: Element, target: Element[]): number {
  let m = 0;
  for (const t of target) {
    if (ELEMENTS[el].beats === t) m += ELEMENT_TUNING.strong;
    if (ELEMENTS[t].beats === el) m -= ELEMENT_TUNING.weak;
  }
  return m;
}

/** What the matchup does to a whole hit shared out like this. 1 = nothing. */
export function elementMult(shares: ElemShares, target: Element[]): number {
  let m = 1;
  for (const el of elementsIn(shares)) m += (shares[el] ?? 0) * matchup(el, target);
  return Math.max(0.1, m);
}

/** How much elemental damage one hit must be MORE than for that element's effect to take hold of this enemy. */
export function resistOf(e: Enemy, el: Element): number {
  const t = ELEMENT_TUNING;
  let r = e.maxHp * (ENEMIES[e.type]?.boss ? t.resistBoss : t.resist);
  for (const own of enemyElements(e.type)) {
    if (ELEMENTS[own].beats === el) r *= t.resistStrong; // its own element overcomes this one: it shrugs it off
    if (ELEMENTS[el].beats === own) r *= t.resistWeak; // this one overcomes its own: it takes hold easily
  }
  return r;
}

const held = (e: Enemy, id: EffectId) => (e.elCd?.[id] ?? 0) > 0;

/**
 * A hit of `dealt` damage (after the matchup) has landed and the enemy lives. Every element in it whose share of the
 * damage is more than the enemy's resistance takes hold, unless that effect took hold of it a moment ago.
 */
export function elementEffects(w: World, e: Enemy, by: Player | null, dealt: number, shares: ElemShares): void {
  if (e.dead) return;
  const t = ELEMENT_TUNING, target = enemyElements(e.type), whole = elementMult(shares, target);
  const boss = !!ENEMIES[e.type]?.boss;
  for (const el of elementsIn(shares)) {
    // this element's part of the hit: its share, with its own matchup
    const part = (dealt / whole) * (shares[el] ?? 0) * Math.max(0, 1 + matchup(el, target));
    const id = ELEMENTS[el].effect, fx = EFFECTS[id];
    if (part <= resistOf(e, el) || held(e, id)) continue;
    (e.elCd ??= {})[id] = t.again;
    if (id === 'burn') {
      e.burnT = Math.max(e.burnT ?? 0, fx.time);
      e.burnDps = Math.max(e.burnDps ?? 0, (part * t.burnShare) / fx.time);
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

/** Everything an element has done to it is gone (the floor starts over). */
export function clearElements(e: Enemy): void {
  e.chillT = 0; e.rootT = 0; e.sunderT = 0; e.dazeT = 0; e.elCd = {};
}

// ------------------------------------------------------------------ in words, for the cards

/** "FIRE", or "FIRE 2/3 + WATER 1/3" for a weapon of mixed parts. Empty: no element. */
export function elementWords(s: ElemShares): string {
  const els = elementsIn(s);
  if (!els.length) return '';
  const whole = els.length === 1 && (s[els[0]] ?? 0) > 0.99;
  const frac = (v: number) => { const n = Math.round(v * 3); return Math.abs(v * 3 - n) < 0.02 ? `${n}/3` : `${Math.round(v * 100)}%`; };
  return whole ? ELEMENTS[els[0]].name : els.map((el) => `${ELEMENTS[el].name} ${frac(s[el] ?? 0)}`).join(' + ');
}

/** What one element is good and bad against, in a line: "melts METAL, quenched by WATER". */
export function elementLine(el: Element): string {
  const d = ELEMENTS[el], over = ELEMENT_IDS.find((o) => ELEMENTS[o].beats === el)!;
  return `${d.how} ${ELEMENTS[d.beats].name}, weak against ${ELEMENTS[over].name}`;
}

/** What the people of a land are, and what to bring against them: "The foes here are EARTH (weak to WOOD) and METAL (weak to FIRE)". Empty: a land with no element. */
export function landElementLine(land: string): string {
  const els = LAND_ELEMENTS[land] ?? [];
  if (!els.length) return '';
  const over = (el: Element) => ELEMENTS[ELEMENT_IDS.find((o) => ELEMENTS[o].beats === el)!].name;
  return `The foes here are ${els.map((el) => `${ELEMENTS[el].name} (weak to ${over(el)})`).join(' and ')}`;
}

/** An enemy's element or elements, in words. */
export const enemyElementWords = (type: string): string => enemyElements(type).map((el) => ELEMENTS[el].name).join(' + ');
