// THE RUNE TABLE (Shot 1 of the `rune-tower` branch; the owner, archive N156).
//
// Forty runes in four tabs of ten. A technique is one to five of them in a row, and ONE executor reads the row from
// left to right (src/sim/runes.ts builds it, src/sim/runeExec.ts plays it): there is no list of special combinations
// anywhere. Every number a rune uses is here; every number of feel is in FEEL at the foot, where the live tuner
// reaches it.
//
// HOW A ROW IS READ. A FORM rune opens a new STAGE (a slash, a beam, a slam...). Every other rune changes the stage
// open at that moment (runes written before the first Form wait for it). So order matters: a rune that multiplies
// (Scale Up, Overcharge) multiplies what stands to its left. The same rune twice simply does its work twice.

import type { FloorDef } from './floors';

export type RuneTab = 'form' | 'element' | 'twist' | 'martial';
export const RUNE_TABS: { id: RuneTab; name: string; about: string }[] = [
  { id: 'form', name: 'FORMS', about: 'How the technique is delivered. Each Form opens a new stage.' },
  { id: 'element', name: 'ELEMENTS', about: 'What it carries. The five phases overcome one another.' },
  { id: 'twist', name: 'TWISTS', about: 'How it is bent: bigger, faster, more of it.' },
  { id: 'martial', name: 'MARTIAL', about: 'The hand behind it: breaks, feints and footwork.' },
];

export interface RuneDef {
  id: string;
  name: string;
  tab: RuneTab;
  glyph: string; // the sigil drawn for it
  short: string; // the word shown over a caster's head
  color: number;
  about: string;
  strain: number; // added to the technique's strain
  strainMult?: number; // ...then the strain so far is multiplied by this (the heavy twists)
  cool: number; // seconds added to its rest
  coolMult?: number;
  n: Record<string, number>; // the numbers its rule uses (src/sim/runes.ts)
}

const rune = (id: string, name: string, tab: RuneTab, glyph: string, short: string, color: number, strain: number, cool: number, about: string, n: Record<string, number> = {}, more: Partial<RuneDef> = {}): RuneDef =>
  ({ id, name, tab, glyph, short, color, about, strain, cool, n, ...more });

/**
 * A FORM's own numbers. damage: one hit. reach: how far it goes (pixels). width: an arc's angle (radians), or the
 * half-width of a beam, or the radius of a shot, a wave, a ring or a slam. wind: seconds before it lands.
 * `hits`, `gap`: a beam burns several times. `speed`: a shot's, a wave's or a dash's.
 */
const form = (id: string, name: string, glyph: string, color: number, strain: number, cool: number, about: string, n: Record<string, number>): RuneDef =>
  rune(id, name, 'form', glyph, name.toUpperCase().replace('-STRIKE', '').replace('GROUND ', '').replace(' STRIKE', '').replace('SPIN ', ''), color, strain, cool, about, n);

const list: RuneDef[] = [
  // ------------------------------------------------------------------ FORMS / DELIVERIES
  form('slash', 'Slash', '斬', 0xe8f4ff, 9, 1.2, 'A wide cut in front of you. Hits everyone in the arc.', { damage: 22, reach: 82, width: 2.2, wind: 0.07, knock: 120, poise: 16 }),
  form('thrust', 'Thrust', '刺', 0xcfe8ff, 9, 1.4, 'A long narrow thrust. It runs through a line of bodies, and it stops a Beam or a Dash-Strike cold.', { damage: 26, reach: 128, width: 0.5, wind: 0.09, knock: 170, poise: 20 }),
  form('palm', 'Palm Strike', '掌', 0xffe2b0, 10, 1.6, 'Short, and heavy on the body. Throws a man back and shakes his footing.', { damage: 20, reach: 60, width: 1.4, wind: 0.08, knock: 330, poise: 32 }),
  form('kick', 'Spin Kick', '踢', 0xffb42e, 9, 1.5, 'A turning kick that hits all the way round you.', { damage: 18, reach: 70, width: 6.283, wind: 0.1, knock: 260, poise: 24 }),
  form('beam', 'Beam', '光', 0xfff2a0, 16, 3.4, 'A line of qi that burns four times. You stand still while it burns.', { damage: 9, reach: 430, width: 14, wind: 0.26, knock: 20, poise: 5, hits: 4, gap: 0.11 }),
  form('wave', 'Wave', '波', 0x9ad8ff, 12, 2.2, 'A wide crescent that rolls across the floor through everything.', { damage: 20, reach: 380, width: 34, wind: 0.12, knock: 140, poise: 14, speed: 400 }),
  form('nova', 'Nova', '爆', 0xffd27a, 14, 3, 'A ring that bursts out from you on every side.', { damage: 22, reach: 132, width: 132, wind: 0.2, knock: 230, poise: 22 }),
  form('bolt', 'Bolt', '彈', 0xc0b4ff, 7, 0.9, 'A fast shot. Cheap, and quick to come back.', { damage: 18, reach: 540, width: 9, wind: 0.05, knock: 60, poise: 8, speed: 640 }),
  form('dash', 'Dash-Strike', '衝', 0x7af0ff, 12, 2.4, 'You go through them. Nothing can hurt you on the way.', { damage: 24, reach: 190, width: 30, wind: 0.06, knock: 120, poise: 20, speed: 900 }),
  form('slam', 'Ground Slam', '震', 0xd8a060, 15, 3.2, 'A slow, heavy blow on the ground in front of you. Breaks footing.', { damage: 34, reach: 62, width: 112, wind: 0.36, knock: 210, poise: 40 }),

  // ------------------------------------------------------------------ ELEMENTS AND INTENTS
  rune('force', 'Force', 'element', '力', 'FORCE', 0xffffff, 4, 0.15, 'Raw impact: more damage, far more knockback, and it shakes footing.', { damage: 6, knock: 95, poise: 10 }),
  rune('fire', 'Fire', 'element', '火', 'FIRE', 0xff6a2e, 4, 0.15, 'Sets them alight: they burn for a while after. Fire overcomes Ice and Metal.', { damage: 3, dps: 4, time: 3 }),
  rune('water', 'Water', 'element', '水', 'WATER', 0x4aa8ff, 3, 0.1, 'Pushes hard and puts out every flame it touches. Water overcomes Fire.', { damage: 2, knock: 130 }),
  rune('ice', 'Ice', 'element', '冰', 'ICE', 0x9ae8ff, 4, 0.15, 'Chills: they move slower for a while. Ice on ice freezes deeper.', { damage: 3, slow: 0.35, time: 2.6 }),
  rune('lightning', 'Lightning', 'element', '雷', 'LIGHTNING', 0xfff06a, 5, 0.2, 'Jumps to two more bodies nearby, and jolts the unsteady.', { damage: 4, chain: 2, share: 0.5, range: 170, jolt: 0.18 }),
  rune('wood', 'Wood', 'element', '木', 'WOOD', 0x7ae86a, 4, 0.15, 'Venom that eats at them, and roots that hold their feet. Wood overcomes Earth.', { damage: 2, dps: 3, time: 4, root: 0.55 }),
  rune('earth', 'Earth', 'element', '土', 'EARTH', 0xc8a060, 5, 0.2, 'Weight: it crushes footing and drags at their step. Earth overcomes Lightning.', { damage: 5, poise: 14, slow: 0.22, time: 2 }),
  rune('metal', 'Metal', 'element', '金', 'METAL', 0xd8d8e8, 4, 0.15, 'An edge: they bleed, and a raised guard stops only half of it. Metal overcomes Wood.', { damage: 4, dps: 2, time: 5, pierceGuard: 0.5 }),
  rune('ward', 'Ward', 'element', '護', 'WARD', 0x7affc8, 5, 0.3, 'A barrier round you that drinks the next blows. It stands against a Nova and a Ground Slam.', { absorb: 14, time: 4 }),
  rune('vortex', 'Vortex', 'element', '渦', 'VORTEX', 0xb48cff, 5, 0.2, 'Drags them in toward where it lands instead of throwing them back.', { damage: 2, pull: 170 }),

  // ------------------------------------------------------------------ MODIFIERS / TWISTS
  rune('scale', 'Scale Up', 'twist', '大', 'GREAT', 0xffd23e, 3, 0.5, 'Everything to its left grows: a third more damage, and much bigger.', { damage: 1.3, size: 1.35 }, { strainMult: 1.3 }),
  rune('swift', 'Swift', 'twist', '迅', 'SWIFT', 0x7af0ff, 3, 0, 'Lands sooner, flies faster, rests shorter. A little lighter for it.', { wind: 0.6, speed: 1.4, damage: 0.9 }, { coolMult: 0.8 }),
  rune('echo', 'Multi-Hit (Echo)', 'twist', '連', 'ECHO', 0xffa0e0, 3, 0.3, 'It lands again: one more hit, each echo a little lighter.', { hits: 1, share: 0.6, gap: 0.16 }, { strainMult: 1.25 }),
  rune('linger', 'Linger (Zone)', 'twist', '留', 'LINGER', 0x9aff6a, 2, 0.3, 'Leaves burning ground where it lands.', { time: 2.5, share: 0.3 }, { strainMult: 1.2 }),
  rune('pierce', 'Pierce', 'twist', '穿', 'PIERCE', 0xffffff, 3, 0.1, 'Goes on through two more bodies, reaches further, and a raised guard stops less of it.', { pierce: 2, reach: 1.12, pierceGuard: 0.4 }),
  rune('homing', 'Homing', 'twist', '追', 'HOMING', 0x5ad4ff, 4, 0.2, 'Shots turn after their mark; a blow in the hand finds a wider arc.', { turn: 3.4, width: 1.3 }),
  rune('delay', 'Delayed Detonate', 'twist', '待', 'DELAY', 0xff8a5a, 4, 0.2, 'It waits where it lands, then goes off much harder.', { delay: 0.9, damage: 1.6 }),
  rune('overcharge', 'Overcharge', 'twist', '滿', 'OVERCHARGE', 0xff5a5a, 2, 0.4, 'Half again the damage and a harder throw. Slower to loose, and it costs you dearly.', { damage: 1.5, knock: 1.3, wind: 0.14 }, { strainMult: 1.5, coolMult: 1.3 }),
  rune('leech', 'Life-Leech', 'twist', '吸', 'LEECH', 0xd4305a, 5, 0.3, 'A share of the harm it does comes back to you as health.', { share: 0.12 }),
  rune('split', 'Split (Fan)', 'twist', '分', 'SPLIT', 0x5ad4ff, 2, 0.2, 'Two more of it, fanned out. Each one lighter.', { fan: 2, share: 0.62, spread: 0.36 }, { strainMult: 1.2 }),

  // ------------------------------------------------------------------ MARTIAL / CLASH AND FLOW
  rune('counterBreak', 'Counter-Break', 'martial', '破', 'BREAK', 0xffe14a, 4, 0.2, 'Strikes into a gathering technique and breaks it. Interrupts a Beam or a Dash-Strike.', { poise: 10, bonus: 0.5, stun: 0.55 }),
  rune('deflect', 'Deflect', 'martial', '返', 'DEFLECT', 0x5af0ff, 4, 0.2, 'As you loose it, every shot near you is turned back on its sender. Reverses a Bolt or a Wave.', { radius: 96, time: 0.4 }),
  rune('feint', 'Feint', 'martial', '虛', 'FEINT', 0xe0a0ff, 3, 0.1, 'It goes round a raised guard as if it were not there.', {}),
  rune('crack', 'Armor-Crack', 'martial', '裂', 'CRACK', 0xc8c8d8, 5, 0.3, 'Tears footing apart: far more poise damage, and their footing does not come back for a while.', { poise: 12, mult: 1.8, time: 4 }),
  rune('stagger', 'Stagger', 'martial', '崩', 'STAGGER', 0xffb060, 4, 0.2, 'A jolt through the body: more poise damage, and the unsteady are stunned.', { poise: 18, stun: 0.5 }),
  rune('launch', 'Air-Launch', 'martial', '昇', 'LAUNCH', 0xa8d8ff, 5, 0.3, 'Sends a broken man into the air, helpless, where everything hurts him more.', { poise: 8, time: 0.75 }),
  rune('backstep', 'Backstep', 'martial', '退', 'BACKSTEP', 0x9be28a, 2, 0, 'You spring back out of reach as it lands. It punishes a Ground Slam and a Slash.', { hop: 120, safe: 0.22 }),
  rune('blink', 'Blink-Behind', 'martial', '瞬', 'BLINK', 0xb48cff, 6, 0.4, 'You are behind them before it lands. It punishes a Ground Slam and a Slash.', { range: 300, behind: 46, safe: 0.2 }),
  rune('refund', 'Qi-Refund', 'martial', '還', 'REFUND', 0x9a7aff, 2, 0, 'A hit, or a clash won, gives back a share of what the technique cost you.', { share: 0.3 }),
  rune('focus', 'Focus', 'martial', '心', 'FOCUS', 0xff3b3b, 3, 0.1, 'A quiet mind: a far better chance of a critical hit.', { crit: 0.25 }),
];

export const RUNES: Record<string, RuneDef> = Object.fromEntries(list.map((r) => [r.id, r]));
export const RUNE_IDS: string[] = list.map((r) => r.id);
export const RUNE_SLOTS = 5; // the most runes in one technique
export const SKILL_SLOTS = 4; // keys 1 to 4
/** A technique with no Form rune takes this one's shape when no weapon says otherwise. */
export const DEFAULT_FORM = 'palm';

/** WHAT BEATS WHAT. A rune of yours on the left beats an enemy technique that holds any rune on the right. */
export const FORM_COUNTERS: Record<string, string[]> = {
  ward: ['nova', 'slam'],
  counterBreak: ['beam', 'dash'], thrust: ['beam', 'dash'],
  blink: ['slam', 'slash'], backstep: ['slam', 'slash'],
  deflect: ['bolt', 'wave'],
};
/** The five phases: each overcomes these. */
export const WUXING: Record<string, string[]> = { water: ['fire'], fire: ['ice', 'metal'], earth: ['lightning'], metal: ['wood'], wood: ['earth'] };

/** The four techniques a cultivator walks into the dojo with. */
export const STARTER_SKILLS: { name: string; runes: string[] }[] = [
  { name: 'Flame Cut', runes: ['slash', 'fire', 'counterBreak'] },
  { name: 'Mountain Palm', runes: ['palm', 'force', 'force', 'stagger'] },
  { name: 'Tide Wall', runes: ['ward', 'wave', 'water', 'deflect'] },
  { name: 'Shadow Step', runes: ['blink', 'thrust', 'metal', 'crack'] },
];

/**
 * THE WEAPON RACK. A weapon's own strike is its Form, played by the same executor; `rate` is strikes a second,
 * `mult` what one of its plain strikes is worth beside the Form's full blow, and every third strike of a string is
 * the finisher.
 */
export interface RuneWeaponDef { id: string; name: string; form: string; look: string; rate: number; mult: number; reach: number; about: string }
export const RUNE_WEAPONS: RuneWeaponDef[] = [
  { id: 'fists', name: 'Fists', form: 'palm', look: 'fists', rate: 3.4, mult: 0.5, reach: 0.9, about: 'Fast hands. Short, quick, and they shake footing.' },
  { id: 'sword', name: 'Iron Sword', form: 'slash', look: 'sword', rate: 2.3, mult: 0.62, reach: 1, about: 'A clean wide cut.' },
  { id: 'spear', name: 'Spear', form: 'thrust', look: 'spear', rate: 1.9, mult: 0.62, reach: 1, about: 'A long thrust through a line of them.' },
  { id: 'saber', name: 'Heavy Saber', form: 'slash', look: 'saber', rate: 1.35, mult: 1.05, reach: 1.15, about: 'Slow, and it throws them.' },
  { id: 'staff', name: 'Staff', form: 'kick', look: 'staff', rate: 1.8, mult: 0.7, reach: 1.2, about: 'A sweep all the way round you.' },
  { id: 'bow', name: 'Bow', form: 'bolt', look: 'bow', rate: 1.9, mult: 0.7, reach: 1, about: 'Arrows of qi from a distance.' },
];
/** A plain strike is the Form at `mult`; the third of a string is this much heavier, and shakes footing this much more. */
/** `poise`: a plain strike shakes footing only this share as much as its Form (plain strikes chip; they do not break a peer). The kick likewise. */
export const M1 = { finisher: 1.6, finisherPoise: 2.2, finisherKnock: 2.4, string: 3, stringTime: 0.75, strain: 2.2, finisherStrain: 4, poise: 0.2, kick: { runes: ['kick'], cooldown: 0.75, strain: 9, mult: 1.1, poise: 0.5 } };
/** A rolled weapon carries one to three runes, never a Form (its strike is its Form). The chances of one, two and three. */
export const WEAPON_ROLL = { chance: [0.34, 0.38, 0.28], weaponSkillRest: 2 };

// ------------------------------------------------------------------ WHO STANDS ACROSS THE MATS

export interface FighterDef {
  id: string; name: string; look: string;
  hp: number; poise: number; speed: number;
  combo: number[]; // the damage of each blow of his string
  comboWind: number; comboGap: number; rest: number; // seconds: before each blow, between blows, open after the string
  reach: number; arc: number;
  lungeRange: number; lungeWind: number; lungeSpeed: number; lungeTime: number; lungeDamage: number; lungeEvery: number;
  guardChance: number; guardTime: number; // after a string he may raise his guard
  castEvery: number; castWind: number; // a rune technique every so many seconds, told for this long
  patterns: string[]; // PATTERNS ids
  counters: number; // how many times in one clash he can answer a counter with a counter of his own
}
export const FIGHTERS: Record<string, FighterDef> = {
  dummy: { id: 'dummy', name: 'Training Dummy', look: 'dojo_dummy', hp: 99999, poise: 0, speed: 0, combo: [], comboWind: 0, comboGap: 0, rest: 0, reach: 0, arc: 0, lungeRange: 0, lungeWind: 0, lungeSpeed: 0, lungeTime: 0, lungeDamage: 0, lungeEvery: 0, guardChance: 0, guardTime: 0, castEvery: 0, castWind: 0, patterns: [], counters: 0 },
  passive: { id: 'passive', name: 'Sparring Partner', look: 'dojo_fighter', hp: 320, poise: 70, speed: 0, combo: [], comboWind: 0, comboGap: 0, rest: 0, reach: 0, arc: 0, lungeRange: 0, lungeWind: 0, lungeSpeed: 0, lungeTime: 0, lungeDamage: 0, lungeEvery: 0, guardChance: 0, guardTime: 0, castEvery: 0, castWind: 0, patterns: [], counters: 0 },
  fighter: {
    id: 'fighter', name: 'Martial Fighter', look: 'dojo_fighter', hp: 320, poise: 70, speed: 168,
    combo: [8, 8, 13], comboWind: 0.26, comboGap: 0.13, rest: 0.8, reach: 64, arc: 1.7,
    lungeRange: 250, lungeWind: 0.34, lungeSpeed: 560, lungeTime: 0.34, lungeDamage: 12, lungeEvery: 3.2,
    guardChance: 0.4, guardTime: 0.95, castEvery: 6.5, castWind: 0.95,
    patterns: ['emberBolt', 'stoneSlam', 'sparkDash', 'frostWave', 'ironSlash', 'thornNova'], counters: 0,
  },
  master: {
    id: 'master', name: 'Adaptive Master', look: 'dojo_master', hp: 900, poise: 110, speed: 182,
    combo: [9, 9, 11, 16], comboWind: 0.22, comboGap: 0.11, rest: 0.7, reach: 68, arc: 1.8,
    lungeRange: 290, lungeWind: 0.3, lungeSpeed: 620, lungeTime: 0.34, lungeDamage: 14, lungeEvery: 2.8,
    guardChance: 0.5, guardTime: 1, castEvery: 5.2, castWind: 1.05,
    patterns: ['flameBeam', 'thunderSlam', 'frostWave3', 'ironDash', 'venomNova', 'stoneBolt'], counters: 1,
  },
  guard: {
    id: 'guard', name: 'Hall Guard', look: 'dojo_guard', hp: 150, poise: 40, speed: 150,
    combo: [7, 8], comboWind: 0.3, comboGap: 0.16, rest: 1.1, reach: 60, arc: 1.6,
    lungeRange: 0, lungeWind: 0, lungeSpeed: 0, lungeTime: 0, lungeDamage: 0, lungeEvery: 0,
    guardChance: 0.25, guardTime: 0.8, castEvery: 0, castWind: 0, patterns: [], counters: 0,
  },
};

/** A fighter's technique: runes he shows over his head before he looses them. */
export const PATTERNS: Record<string, { name: string; runes: string[] }> = {
  emberBolt: { name: 'Ember Bolt', runes: ['bolt', 'fire'] },
  stoneSlam: { name: 'Stone Slam', runes: ['slam', 'earth'] },
  sparkDash: { name: 'Spark Dash', runes: ['dash', 'lightning'] },
  frostWave: { name: 'Frost Wave', runes: ['wave', 'ice'] },
  ironSlash: { name: 'Iron Slash', runes: ['slash', 'metal'] },
  thornNova: { name: 'Thorn Nova', runes: ['nova', 'wood'] },
  flameBeam: { name: 'Flame Beam', runes: ['beam', 'fire', 'overcharge'] },
  thunderSlam: { name: 'Thunder Slam', runes: ['slam', 'lightning', 'scale'] },
  frostWave3: { name: 'Frost Wave', runes: ['wave', 'ice', 'split'] },
  ironDash: { name: 'Iron Dash', runes: ['dash', 'metal', 'crack'] },
  venomNova: { name: 'Venom Nova', runes: ['nova', 'wood', 'linger'] },
  stoneBolt: { name: 'Stone Bolt', runes: ['bolt', 'earth', 'echo'] },
};
/** What a master builds his mixups from once his own techniques have been read. */
export const MIXUP = { forms: ['slash', 'thrust', 'beam', 'wave', 'nova', 'bolt', 'dash', 'slam'], elements: ['fire', 'water', 'ice', 'lightning', 'wood', 'earth', 'metal'], twists: ['overcharge', 'scale', 'echo', 'split', 'swift'], feintAt: 0.55 };
export const SPAR_MODES: { id: string; name: string; about: string }[] = [
  { id: 'passive', name: 'Passive', about: 'He stands and takes it. Picks him up again, whole.' },
  { id: 'fighter', name: 'Martial Fighter', about: 'Closes the gap, strings two or three blows, holds his footing, and looses two-rune techniques you can counter.' },
  { id: 'master', name: 'Adaptive Master', about: 'Three-rune techniques. Counters your counter. Remembers what you beat him with.' },
  { id: 'squad', name: '3-Guard Squad', about: 'Three bodies that come round you on every side.' },
];

/** The dojo: one big bare hall. In tiles. */
export const DOJO_FLOOR: FloorDef = {
  dojo: true, kind: 'test', theme: 'overworld', tileset: 'house', title: 'The Rune Dojo',
  objective: 'B: the workbench  ·  T: the tuner  ·  the north door: the Tower  ·  nothing here is saved', width: 34, height: 22,
};
export const DOJO = {
  width: 34, height: 22,
  dummy: { tx: 8, ty: 9 }, bench: { tx: 4, ty: 16 }, rack: { tx: 29, ty: 16 }, gong: { tx: 29, ty: 5 }, door: { tx: 17, ty: 0 }, spar: { tx: 22, ty: 9 },
  dummyWindow: 3, // the dummy's numbers start over after this many seconds unhit
  reviveT: 1.2, // a partner that falls stands up again after this long
  floors: 2, // the door leads to the Tower's first floor; from there the way up is the Tower's own
};

// ------------------------------------------------------------------ FEEL: every number the live tuner reaches
//
// `a` is the game's own value; `b` is the second set the tuner's A / B switch flips to (a sharper, faster fight).
// A slider moves the number of the set that is up. COPY TUNED NUMBERS writes both sets out.

export interface FeelDef { id: string; name: string; a: number; b: number; min: number; max: number; step: number; about: string }
const feel = (id: string, name: string, a: number, b: number, min: number, max: number, step: number, about: string): FeelDef => ({ id, name, a, b, min, max, step, about });
export const FEEL_LIST: FeelDef[] = [
  feel('enemySpeed', 'Enemy Move Speed', 1, 1.15, 0.4, 1.8, 0.05, 'How fast a sparring partner walks and lunges.'),
  feel('comboTempo', 'Combo Tempo', 1, 1.25, 0.5, 2, 0.05, 'How fast his blows follow one another. Higher is faster.'),
  feel('poise', 'Poise', 1, 0.85, 0.2, 3, 0.05, 'How much footing an even-footing foe has. Higher takes more to break.'),
  feel('bodyPush', 'Solid-Collision Push', 1, 1, 0, 2, 0.05, 'How hard two bodies push each other apart. 0: they pass through.'),
  feel('perfectWindow', 'Qi Shield Perfect Window', 0.18, 0.14, 0.04, 0.5, 0.01, 'Seconds after raising the shield in which a blow is turned perfectly.'),
  feel('blockMult', 'Strain Block Mult', 0.8, 1, 0.1, 3, 0.05, 'Strain taken for each point of damage a held shield absorbs.'),
  feel('clashSlow', 'Clash Slow-Mo Duration', 0.8, 0.6, 0.2, 2, 0.05, 'Seconds the clash window stays open when a master counters your counter.'),
  feel('counterStack', 'Counter Stack Bonus', 0.6, 0.6, 0, 1.5, 0.05, 'The share of the enemy technique\'s power a counter adds to yours.'),
  feel('teleWind', 'Telegraph Windup', 1, 0.85, 0.4, 2, 0.05, 'How long a fighter shows his runes before he looses them.'),
  feel('teleSlow', 'Telegraph Slow-Mo', 0.3, 0.2, 0, 1, 0.05, 'Seconds the world slows when a technique is first shown.'),
  feel('staggerTime', 'Stagger Time', 0.9, 0.75, 0.2, 2.5, 0.05, 'How long broken footing leaves a body open.'),
  feel('hurtFlinch', 'Your Flinch', 0.2, 0.16, 0, 0.6, 0.02, 'Seconds a blow that lands on you stops your own hands.'),
  feel('m1Tempo', 'Your Strike Tempo', 1, 1.1, 0.5, 2, 0.05, 'How fast your own plain strikes come.'),
];
export const FEEL: Record<string, FeelDef> = Object.fromEntries(FEEL_LIST.map((f) => [f.id, f]));

/** The numbers of feel that have no slider yet. */
export const RUNE_FEEL = {
  slowScale: 0.3, // how slow the world goes in a slow moment (1: not at all)
  clashRange: 520, // a technique counters one being gathered within this many pixels
  clashHitstop: 0.22, // the screen holds this long on a counter
  perfectRefund: 6, // strain given back by a perfect shield
  perfectRegrip: 0.42, // seconds after raising the shield before raising it again can be perfect (so mashing is only a block)
  shieldRadius: 34,
  blockInvuln: 0.12, // after a blocked blow, this long before the next can land
  hitInvuln: 0.16, // after a fighter's blow lands, this long before his next can (a string must be able to land)
  guardBreakStun: 1.2, guardBreakThrow: 150,
  ringBuffer: 0.25, // each ring passed in a guard break takes this share of your full health off what gets through
  overflowFloor: 0.1, // ...and never less than this share of the blow gets through
  poiseHold: 1.5, poiseRegen: 40, // footing comes back by this much a second, once left alone this long
  poiseTrickle: 12, // ...and by this much a second all the while (so light blows alone never add up to a break)
  pressGuard: 3, squadRing: 0.9, pressFade: 1.5, // a fighter struck this many times in a row while he is not striking raises his guard (the count fades by this much a second)
  poiseHeldKnock: 0.25, // a body whose footing holds is thrown only this share as far
  guardTaken: 0.25, guardPoise: 0.3, // what a fighter's raised guard lets through
  staggerTaken: 1.5,
  launchTaken: 1.25,
  bodyStep: 5, // the most two bodies are pushed apart in one step, in pixels (so nobody pops)
  bodyBraced: 4, // a body that is winding up or guarding weighs this many times as much
  burstFloor: 0.3, burstCap: 0.4, // a three-stack takes between these shares of a master's full health
  adaptNote: 2.4,
};
