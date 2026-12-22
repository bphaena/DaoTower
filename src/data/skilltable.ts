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
  // TWO KINDS OF STRAIN ON THE ONE BAR (owner, 2026-12-22, N84 and N85): "not everything that hits the strain bar
  // should be the same, some should build slowly and dissipate slowly, some should almost fill it in one swing, and
  // drain pretty quick once you've recovered from that one swing. (assuming you're not doing other straining stuff
  // in the meantime)".
  // WEARINESS, the slow kind: of every use, up to lightUse is weariness. It leaves a little all the time.
  lightUse: 10,
  lingerFall: 12, // weariness leaves by this much a second, also while you fight (what a weapon that suits you costs: basicPerSecond)
  lingerRest: 16, // ...and by this much once you have left your strain alone (past the hold and the ramp below)
  // SUDDEN strain, the other kind: whatever one use costs above lightUse. Nothing of it leaves until you have
  // recovered from the blow; then it drains fast. Every use of anything starts the recovery again; a dash only holds it
  recoverHold: 1, // seconds to recover: nothing of the sudden kind leaves
  recoverRamp: 1.5, // then over this long it comes to drain by
  recoverFast: 50, // ...this much a second, for as long as you leave it alone
  bondLess: 0.04, // each level of bond with a weapon above the first takes this share off that weapon's strain

  // --- what things cost
  basicPerSecond: 12, // a basic attack costs this much for every second of attacking (so: this / attacks a second)
  basic: { daggers: 6 } as Record<string, number>, // kinds whose basic attack has a cost of its own (the daggers' old stamina bar is this now: N72)
  skillBase: 12, skillPerRest: 2, // a weapon skill: this much, and this much more for every second it rests
  skill: {} as Record<string, number>, // weapon skills with a cost of their own
  art: { frost: 42, fire: 28, summon: 48 } as Record<string, number>, // robe arts (frost and summon cost more since 2026-12-22: at practice 10 only strain holds them back)
  fists: 2.2, kick: 9, dash: 12, parry: 9,
  // a dash "should pause strain at first BEFORE causing it to go back up at all" (N84): your first dash costs nothing
  // and only holds your strain still while it lasts; a dash within this many seconds of your last one costs its strain
  dashChain: 2.5,
  // a weapon is heavy or light for the body that holds it (src/sim/heft.ts; N84: "an all gold weapon at level 1 should
  // put a lot of strain on each use"; N85: low tier almost none, mid tier a little, the best of the floor draining)
  suitBelow: 2, // the tier that suits you is this many under the best that turns up at your level (Grey at level 1)
  heavyPerTier: 1.25, // each tier a weapon's parts average above the one that suits you multiplies everything it costs by this, up to the best your level turns up
  heavyAbove: 2, // ...and each tier above THAT, by this: a weapon better than anything its floor should hold is for a boss or a moment
  lightest: 0.5, // each tier below the one that suits you divides it by heavyPerTier, down to this

  // --- past your tolerance (owner, 2026-12-21, N68 and N69): "you can PUSH BEYOND by passing a quick QTE,
  // this happens twice then you faint ... and then if you keep going it takes half your remaining health
  // and stuns you for 2 seconds again"; "at 1 hp the next one kills you"; "If you miss the QTE you get the
  // stun but still have 2 QTEs to use. They recharge when your strain has fully recovered."
  pushes: 2,
  pushTo: 0.5, // a press that was passed leaves your strain at this share of your tolerance (N84: "straight down to 50% so you can push a little more after it works")
  pushTime: 0.6, // a ring closes on you for this long, and meets its mark
  pushWindow: 0.14, // a press this close to that moment, before or after, passes
  pushDeaf: 0.15, // presses this soon after the ring appears are not heard (the tail of the press that started it)
  stun: 2, // a missed press, and every push paid for in health
  faint: 2, // the first push with none left
  healthShare: 0.5, // of the health you have left
  priceDelay: 0.3, // the action goes first; what it costs your body lands this long after

  // --- passives (PASSIVES below)
  passiveTier: [0.6, 0.7, 0.8, 0.9, 1, 1.15, 1.3, 1.5], // a passive of each tier costs this much of what it costs at Gold: a stronger one strains more
  baseCap: 0.8, // passives never hold you at more than this share of your tolerance
  spikeCap: 1.25, // a trigger never lifts your strain past this share of your tolerance
};

/**
 * THE TWO SUMS (the owner's brief of 2026-12-22): gear gives ABILITIES, the body has SKILLS; "functionally they are
 * the same with difference being in the calculation." An ability draws mainly from the item's numbers, a skill
 * mainly from the body's. "Either can pull a limited share from other sources: a body should always have a slight
 * impact on how a sword is swung, and the weapon acting as the focus, or the body wearing a robe, should contribute
 * to those skills, even if they aren't the base of those skills."
 * Until stats are built, the body's numbers are its cultivation level (UNARMED.damagePerLevel for each level above 1),
 * and an item's are its own damage and its rarity. The rules are src/sim/sums.ts.
 */
export const SUMS = {
  abilityFromBody: 0.4, // an ability takes this share of what the body has grown by (so +4% a level: what a weapon always took)
  skillFromItem: 0.25, // a skill takes this share of what the weapon in your hands is worth above a Grey one, as its focus
  skillFromItemMost: 0.5, // ...and never more than this
};

/**
 * PASSIVES: a weapon's traits and the arts of boots. Three kinds (the owner's brief): "Some can be toggled, others
 * just lower your strain tolerance by raising your base line current strain, some are conditional and only spike
 * your strain when they are triggered." No passive is free of strain. Numbers are at Gold (STRAIN.passiveTier).
 */
export interface PassiveDef {
  kind: 'base' | 'trigger' | 'toggle';
  base?: number; // holds your strain at least this high while the weapon is in your hands (or the boots are worn)
  spike?: number; // strain each time it triggers
  when?: string; // ...and what a trigger is, in one word: "strain a <when>"
  more?: number; // a toggle on a weapon: every basic attack costs this share more while it is on
  kick?: number; // a toggle on boots: every kick costs this much more while it is on
}
export const PASSIVES: Record<string, PassiveDef> = {
  // always there: they raise your base line
  might: { kind: 'base', base: 4 },
  swift: { kind: 'base', base: 4 },
  deepwell: { kind: 'base', base: 3 },
  flow: { kind: 'base', base: 3 },
  tempered: { kind: 'base', base: 2 },
  reach: { kind: 'base', base: 3 },
  force: { kind: 'base', base: 3 },
  // conditional: a spike when they trigger
  insight: { kind: 'trigger', spike: 3, when: 'crit' },
  lifesteal: { kind: 'trigger', spike: 0.8, when: 'heal' },
  piercing: { kind: 'trigger', spike: 1.5, when: 'pierce' },
  rebound: { kind: 'trigger', spike: 1.5, when: 'bounce' },
  fortune: { kind: 'trigger', spike: 2, when: 'kill' },
  // toggled: switched on and off (the pause screen), and paid for on every attack while on
  split: { kind: 'toggle', more: 0.4 },
  double: { kind: 'toggle', more: 0.5 },
  beam: { kind: 'toggle', more: 0.6 },
  // boots
  windstep: { kind: 'toggle', base: 6 },
  ironleg: { kind: 'toggle', kick: 5 },
};

// PRACTICE (owner, 2026-12-21, archive N69: "Rest times go down faster with skill proficiency until it becomes
// spammable with your strain bar as the limit"; N70: each skill gets its own practice level now, for its rest time
// only; N71: dash and kick too, "with the ability to level them"). Every row with a rest time has a practice level
// of its own, for this life. Each use is practice; a level takes a share off the rest time, down to none. A move
// still takes its own time (`floor`), so "none" is never every tick. First guesses (Fable).
export const PRACTICE = {
  levels: [0, 8, 20, 40, 70, 110, 165, 240, 340, 480], // the practice needed to BE each level (level 1 is where you start)
  perUse: 1, perRest: 0.25, // one use is worth this, and this more for each second of the skill's own rest (a slow art is used less often)
  rest: [1, 0.9, 0.8, 0.7, 0.6, 0.5, 0.4, 0.3, 0.15, 0], // the share of its rest time left at each level
  floor: { fire: 0, kick: 0.2, dash: 0, parry: PARRY.window, skill: 0.3, art: 0.6 } as Record<string, number>, // by key: the least time between two uses, whatever the level
};

// BIND SLOTS (the owner's brief of 2026-12-22: "Controls stay small in this push: a few bind slots, two bind sets to
// swap between (a high strain set and a low strain set), and toggles for passives"). How many slots and on which
// keys was not chosen by the owner (archive N75): this is Fable's first guess. Four slots, each holding one of the
// weapon's skills, the robe's art or the transformation; two sets, swapped with T; a set also remembers which
// toggled passives are on in it. The rules are src/sim/binds.ts.
export const BINDS = {
  keys: ['X', 'C', 'V', 'G'], // the four slots, in order (slot 1 is X)
  defaults: ['skill2', 'skill1', 'form', 'art'], // what each holds until you say otherwise: where those things were before there were slots
  swapKey: 'T',
  sets: ['SET 1', 'SET 2'],
  fresh: [true, false], // a toggled passive a set has never seen: on in the first set, off in the second (the low strain set)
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
  /** all of its strain is the sudden kind, none of it weariness (the daggers: their old stamina bar, which filled fast and came back fast) */
  sudden?: boolean;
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
  rows.push({ id: `basic:${b.id}`, name: b.name, of: 'ability', from: 'weapon', kind: 'basic', key: 'fire', strain: STRAIN.basic[b.id] ?? round(STRAIN.basicPerSecond / b.fireRate), rest: 0, ...(STRAIN.basic[b.id] ? { sudden: true } : {}) });
  const s = SKILLS[b.id];
  if (s) rows.push({ id: `skill:${b.id}`, name: s.name, of: 'ability', from: 'weapon', kind: 'active', key: 'skill', strain: STRAIN.skill[b.id] ?? round(STRAIN.skillBase + STRAIN.skillPerRest * s.cooldown), rest: s.cooldown });
}
for (const a of Object.values(ARTS)) {
  if (a.slot === 'robe') rows.push({ id: `art:${a.id}`, name: a.name, of: 'ability', from: 'robe', kind: 'active', key: 'art', strain: STRAIN.art[a.id] ?? 30, rest: a.cooldown ?? 0 });
}

/** Every row, by id: `fists`, `kick`, `dash`, `parry`, `basic:<weapon kind>`, `skill:<weapon kind>`, `art:<art>`. */
export const SKILL_TABLE: Record<string, SkillRow> = Object.fromEntries(rows.map((r) => [r.id, r]));
