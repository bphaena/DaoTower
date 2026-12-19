// MONSTER BLOOD (V3 stage 2; the owner's idea, 2026-12-18). All data.
//
// - Every guardian of a land, its ruler too, leaves that floor's BLOOD potion. Drinking it is for good:
//   a little damage against everything, and a big bonus against that land's own kind. A land's first
//   potion gives far less than its last (the shares below grow with the square of the floor).
// - Drink every potion of one land, in any order, and you become its TRUE MONSTER: better stats that are
//   always on, a drawback, a smaller bonus against that kind, and a quick TRANSFORMATION on a key.
//   One true form a life, for now (the first you complete).
// - TIER 2 (owner, 2026-12-19: crafting). Once you are a land's true monster, its guardians leave their blood
//   again. At the workbench, one potion and a few of the thing found only on that guardian's floor make that
//   floor's ELDER blood. Each one drunk makes the true monster stronger; the numbers are BLOOD2 below.

import { SEGMENTS } from './floors';
import type { ResourceDef } from './resources';

export const BLOOD = {
  all: 0.08, // all of one land's potions together: this much more damage against everything
  kind: 0.4, // ... and this much more against that land's own kind
  trueKind: 0.1, // once you are its true monster, the bonus against its kind is only this
  formTime: 10, formCooldown: 60, // the transformation, in seconds
  askTime: 6, // a potion of another kind asks first: press again within this many seconds to drink it
};

// Tier 2: what a land's whole set of elder blood adds to its true monster (each potion gives its share, like tier 1).
export const BLOOD2 = {
  need: 3, // how many of the floor's own find one potion takes (a ruler's floor has none: its land's fruit instead)
  stats: 1, // the true monster's always-on bonus grows by this much of itself (1 = doubled). Its drawback does not grow
  kind: 0.3, // the bonus against its own kind grows by this
  formTime: 10, // the transformation lasts this many seconds longer...
  formCooldown: 20, // ...and is ready this many seconds sooner
};

export interface FormDef {
  theme: string;
  blood: string; // the potion's name
  kind: string; // what its enemies are called
  name: string; // "True Demon"
  form: string; // "DEMON FORM"
  color: number;
  // always on, once you are the true monster (fractions; a missing one is 0)
  damage?: number; health?: number; melee?: number; speed?: number; qi?: number; // qi: + = shots are sometimes free, - = sometimes cost double
  healing?: number; taken?: number; // drawbacks: healing received, damage taken
  stats: string; drawback: string; power: string; // told to the player
}

export const FORMS: Record<string, FormDef> = {
  demons: { theme: 'demons', blood: 'Blood of the Demon', kind: 'demons', name: 'True Demon', form: 'DEMON FORM', color: 0xff3b1e, damage: 0.15, healing: -0.25, stats: '+15% damage', drawback: 'healing works 25% less on you', power: 'your hits set enemies on fire' },
  undead: { theme: 'undead', blood: 'Blood of the Dead', kind: 'the dead', name: 'True Undead', form: 'UNDEAD FORM', color: 0x3aff7a, health: 0.15, speed: -0.1, stats: '+15% health', drawback: 'you move 10% slower', power: 'your hits heal you, and you cannot drop below 1 health' },
  swamp: { theme: 'swamp', blood: 'Blood of the Orc', kind: 'orcs and goblins', name: 'True Orc', form: 'ORC FORM', color: 0xa8c83a, melee: 0.15, qi: -0.15, stats: '+15% melee and kick damage', drawback: 'ranged weapons waste 15% of their qi', power: 'you grow, and your blows and kicks hit far harder and throw enemies back' },
  spiders: { theme: 'spiders', blood: 'Blood of the Spider', kind: 'spiders', name: 'True Spider', form: 'SPIDER FORM', color: 0xc84dff, speed: 0.1, health: -0.1, stats: '+10% speed', drawback: '10% less health', power: 'you move much faster and leave webs that slow enemies' },
  spire: { theme: 'spire', blood: 'Blood of the Arcane', kind: 'the Spire\'s creatures', name: 'True Arcane', form: 'MAGICAL FORM', color: 0x5ac8ff, qi: 0.2, taken: 0.1, stats: '+20% qi', drawback: 'you take 10% more damage', power: 'ranged weapons use no qi and their shots pierce' },
};

// What the transformation does, while it lasts. (Owner, 2026-12-19, after playing the orc: "didn't really notice what
// it did"; "not everything needs to be a big transformation but it should be obvious". All made stronger that day.)
export const FORM_POWER = {
  burnFraction: 1, burnTime: 3, burnTick: 0.5, // demon: this much of each hit again, as fire, over this long
  stealOfMax: 0.04, // undead: each hit heals this much of your full health
  melee: 2.5, knockback: 2, scale: 1.5, // orc
  speed: 0.7, webEvery: 0.2, webRadius: 60, webLife: 4, webSlow: 0.3, // spider: enemies in a web move at this much of their speed
  pierce: 4, // magical: this many more enemies a shot goes through
};

// The owner: "we will need to buff the enemies to compensate" and "C": a little everywhere (TUNING in
// balance.ts), and much more on a floor you have walked back down to.
export const AWAKENED = { hp: 1.6, damage: 1.3, capBonus: 1, luck: 2 }; // its guardian's loot may be one tier better, and is luckier

/** How many potions a land has: one for each of its floors. */
export const bloodCount = (theme: string): number => SEGMENTS.find((s) => s.theme === theme)?.floors.length ?? 0;
export const bloodId = (theme: string, index: number): string => `blood_${theme}_${index}`;
/** The share of a land's whole bonus that potion `index` gives: the first far less than the last. */
export function bloodShare(theme: string, index: number): number {
  const n = bloodCount(theme);
  let sum = 0;
  for (let i = 1; i <= n; i++) sum += i * i;
  return n ? ((index + 1) * (index + 1)) / sum : 0;
}
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI'];

/** Every potion, as a thing a pack can hold. */
export const BLOODS: Record<string, ResourceDef & { theme: string; index: number }> = Object.fromEntries(
  SEGMENTS.flatMap((s) => s.floors.map((f, i) => {
    const d = FORMS[s.theme];
    return [bloodId(s.theme, i), { id: bloodId(s.theme, i), name: `${d.blood} ${ROMAN[i]}`, kind: 'blood' as const, color: d.color, land: s.theme, from: `left by the guardian of ${f.title}`, theme: s.theme, index: i }];
  })),
);

export const blood2Id = (theme: string, index: number): string => `blood2_${theme}_${index}`;
/** Every tier 2 potion. `theme` and `index` say whose blood it was. */
export const BLOODS2: Record<string, ResourceDef & { theme: string; index: number }> = Object.fromEntries(
  SEGMENTS.flatMap((s) => s.floors.map((_, i) => {
    const d = FORMS[s.theme];
    return [blood2Id(s.theme, i), { id: blood2Id(s.theme, i), name: `Elder ${d.blood} ${ROMAN[i]}`, kind: 'blood' as const, color: d.color, land: s.theme, from: `made at the workbench in town, by a ${d.name}`, theme: s.theme, index: i }];
  })),
);

export function blood2Text(id: string): string {
  const b = BLOODS2[id];
  if (!b) return '';
  const share = bloodShare(b.theme, b.index), pct = (v: number) => `${Math.max(1, Math.round(v * 100))}%`, d = FORMS[b.theme];
  return `${d.name} only: bonus +${pct(BLOOD2.stats * share)} stronger, +${pct(BLOOD2.kind * share)} vs its kind, form +${(BLOOD2.formTime * share).toFixed(1)}s`;
}

export function bloodText(id: string): string {
  const b = BLOODS[id];
  if (!b) return '';
  const share = bloodShare(b.theme, b.index), pct = (v: number) => `${Math.max(1, Math.round(v * 100))}%`;
  return `for good: +${pct(BLOOD.all * share)} damage, +${pct(BLOOD.kind * share)} against ${FORMS[b.theme].kind}`;
}
