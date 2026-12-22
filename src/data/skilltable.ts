// THE ONE TABLE OF SKILLS, AND STRAIN (the owner's brief of 2026-12-22, step 1, archive N67 to N77).
//
//   "I think it's fine to have skills be just kinda, everything that happens, it makes the most sense to
//    keep it simple."
//
// Every thing a cultivator can DO is one row here: a basic attack with each kind of weapon, each kind's
// skill, each robe art, and the body's own moves (fists, kick, dash, parry). Gear gives "abilities",
// the body has "skills"; "functionally they are the same with difference being in the calculation".
// What a row does when used still lives where it always did (the weapon in src/data/weapons.ts, the
// weapon skill in src/data/mastery.ts, the art in src/data/armor.ts): this table says what it is, which
// key it is on, how long it rests and, new, WHAT IT COSTS IN STRAIN.
//
//   "A sword with a lot of skills puts a lot of strain to swing."
//
// Every number is a first guess. The rules are in src/sim/strain.ts.

import { ARTS } from './armor';
import { DASH, PARRY, UNARMED } from './balance';
import { SKILLS } from './mastery';
import { WEAPON_BASES } from './weapons';

export const STRAIN = {
  // --- how much you can bear
  tolerance: 100, // at cultivation level 1
  tolerancePerLevel: 3, // more for each level above 1 (a true form multiplies the whole: TRUE_FORM.boonPerLevel)
  recover: 16, // strain falls by this much a second, all the time
  bondLess: 0.04, // each level of bond with a weapon above the first takes this share off that weapon's strain

  // --- what things cost
  basicPerSecond: 12, // a basic attack costs this much for every second of attacking (so: this / attacks a second)
  basic: { daggers: 6 } as Record<string, number>, // kinds whose basic attack has a cost of its own (the daggers' old stamina bar is this now: N72)
  skillBase: 12, skillPerRest: 2, // a weapon skill: this much, and this much more for every second it rests
  skill: {} as Record<string, number>, // weapon skills with a cost of their own
  art: { frost: 34, fire: 28, summon: 40 } as Record<string, number>, // robe arts
  fists: 2.2, kick: 9, dash: 12, parry: 9,

  // --- past your tolerance (owner, 2026-12-21, N68 and N69): "you can PUSH BEYOND by passing a quick QTE,
  // this happens twice then you faint ... and then if you keep going it takes half your remaining health
  // and stuns you for 2 seconds again"; "at 1 hp the next one kills you"; "If you miss the QTE you get the
  // stun but still have 2 QTEs to use. They recharge when your strain has fully recovered."
  pushes: 2,
  pushTime: 0.6, // a ring closes on you for this long, and meets its mark
  pushWindow: 0.14, // a press this close to that moment, before or after, passes
  pushDeaf: 0.15, // presses this soon after the ring appears are not heard (the tail of the press that started it)
  stun: 2, // a missed press, and every push paid for in health
  faint: 2, // the first push with none left
  healthShare: 0.5, // of the health you have left
  priceDelay: 0.3, // the action goes first; what it costs your body lands this long after
};

export interface SkillRow {
  id: string;
  name: string;
  /** an ABILITY is given by a piece of gear and draws mainly from it; a SKILL is the body's own */
  of: 'ability' | 'skill';
  from: 'weapon' | 'robe' | 'body';
  kind: 'basic' | 'active';
  /** which press uses it */
  key: 'fire' | 'kick' | 'dash' | 'parry' | 'skill' | 'art';
  strain: number; // what one use costs
  rest: number; // seconds before it can be used again (0: as fast as the weapon goes)
  /** "a SUPER powerful attack": pushed past max it needs both timed presses, and stuns you even so (a reading of N69, not confirmed; no row carries it yet) */
  super?: boolean;
}

const round = (n: number): number => Math.round(n * 10) / 10;
const rows: SkillRow[] = [
  { id: 'fists', name: 'Fists', of: 'skill', from: 'body', kind: 'basic', key: 'fire', strain: STRAIN.fists, rest: 0 },
  { id: 'kick', name: 'Kick', of: 'skill', from: 'body', kind: 'active', key: 'kick', strain: STRAIN.kick, rest: UNARMED.kick.cooldown },
  { id: 'dash', name: 'Dash', of: 'skill', from: 'body', kind: 'active', key: 'dash', strain: STRAIN.dash, rest: DASH.cooldown },
  { id: 'parry', name: 'Parry', of: 'skill', from: 'body', kind: 'active', key: 'parry', strain: STRAIN.parry, rest: PARRY.window + PARRY.cooldown },
];
for (const b of Object.values(WEAPON_BASES)) {
  rows.push({ id: `basic:${b.id}`, name: b.name, of: 'ability', from: 'weapon', kind: 'basic', key: 'fire', strain: STRAIN.basic[b.id] ?? round(STRAIN.basicPerSecond / b.fireRate), rest: 0 });
  const s = SKILLS[b.id];
  if (s) rows.push({ id: `skill:${b.id}`, name: s.name, of: 'ability', from: 'weapon', kind: 'active', key: 'skill', strain: STRAIN.skill[b.id] ?? round(STRAIN.skillBase + STRAIN.skillPerRest * s.cooldown), rest: s.cooldown });
}
for (const a of Object.values(ARTS)) {
  if (a.slot === 'robe') rows.push({ id: `art:${a.id}`, name: a.name, of: 'ability', from: 'robe', kind: 'active', key: 'art', strain: STRAIN.art[a.id] ?? 30, rest: a.cooldown ?? 0 });
}

/** Every row, by id: `fists`, `kick`, `dash`, `parry`, `basic:<weapon kind>`, `skill:<weapon kind>`, `art:<art>`. */
export const SKILL_TABLE: Record<string, SkillRow> = Object.fromEntries(rows.map((r) => [r.id, r]));
