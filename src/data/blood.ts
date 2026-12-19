// MONSTER BLOOD (V3 stage 2; the owner's idea, 2026-12-18). All data.
//
// - Every guardian of a land, its ruler too, leaves that floor's BLOOD potion. Drinking it is for good:
//   a little damage against everything, and a big bonus against that land's own kind. A land's first
//   potion gives far less than its last (the shares below grow with the square of the floor).
// - Drink every potion of one land, in any order, and you become its TRUE MONSTER: better stats that are
//   always on, a drawback, a smaller bonus against that kind, and a quick TRANSFORMATION on a key.
//   One true form a life, for now (the first you complete).
// - Tier 2 is not built: the owner will gate it behind an easter egg and/or crafting.

import { SEGMENTS } from './floors';
import type { ResourceDef } from './resources';

export const BLOOD = {
  all: 0.08, // all of one land's potions together: this much more damage against everything
  kind: 0.4, // ... and this much more against that land's own kind
  trueKind: 0.1, // once you are its true monster, the bonus against its kind is only this
  formTime: 10, formCooldown: 60, // the transformation, in seconds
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
  swamp: { theme: 'swamp', blood: 'Blood of the Orc', kind: 'orcs and goblins', name: 'True Orc', form: 'ORC FORM', color: 0xa8c83a, melee: 0.15, qi: -0.15, stats: '+15% melee and kick damage', drawback: 'ranged weapons waste 15% of their qi', power: 'you grow, and your blows and kicks hit twice as hard and throw enemies back' },
  spiders: { theme: 'spiders', blood: 'Blood of the Spider', kind: 'spiders', name: 'True Spider', form: 'SPIDER FORM', color: 0xc84dff, speed: 0.1, health: -0.1, stats: '+10% speed', drawback: '10% less health', power: 'you move much faster and leave webs that slow enemies' },
  spire: { theme: 'spire', blood: 'Blood of the Arcane', kind: 'the Spire\'s creatures', name: 'True Arcane', form: 'MAGICAL FORM', color: 0x5ac8ff, qi: 0.2, taken: 0.1, stats: '+20% qi', drawback: 'you take 10% more damage', power: 'ranged weapons use no qi and their shots pierce' },
};

// What the transformation does, while it lasts.
export const FORM_POWER = {
  burnFraction: 0.6, burnTime: 3, burnTick: 0.5, // demon: this much of each hit again, as fire, over this long
  stealOfMax: 0.02, // undead: each hit heals this much of your full health
  melee: 2, knockback: 1.6, scale: 1.3, // orc
  speed: 0.5, webEvery: 0.25, webRadius: 44, webLife: 3, webSlow: 0.45, // spider: enemies in a web move at this much of their speed
  pierce: 2, // magical: this many more enemies a shot goes through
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

export function bloodText(id: string): string {
  const b = BLOODS[id];
  if (!b) return '';
  const share = bloodShare(b.theme, b.index), pct = (v: number) => `${Math.max(1, Math.round(v * 100))}%`;
  return `for good: +${pct(BLOOD.all * share)} damage, +${pct(BLOOD.kind * share)} against ${FORMS[b.theme].kind}`;
}
