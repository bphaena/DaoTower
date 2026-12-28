// WHO A PERSON IS (his DNA), WHAT THE YEARS DO TO HIM, AND THE MARKS HE CARRIES. All of it is worked out from
// numbers handed in (a seed, a sex, an age): nothing is remembered between two calls and no dice are thrown twice.

import { clamp, lerp, smoothstep } from './color';
import { diceOf, hash32 } from './rand';
import { BATTLE_MARKS, type BangsId, type BeardId, type BrowId, type EyeId, type FaceId, type FullPortraitState, type HairBackId, type HairFrontId, type MarkKind, type NoseId, OVERLAYS, type PortraitDNA, type PortraitMark, type PortraitState, type Sex } from './types';

// ------------------------------------------------------------------ the palettes
/** Skin, from porcelain to deep brown: [colour, how often]. */
export const SKINS: readonly (readonly [string, number])[] = [
  ['#fdebdc', 10], ['#fbdfca', 16], ['#f6d2b6', 18], ['#efc4a0', 16], ['#e3b088', 12], ['#d39a6c', 8], ['#b97c54', 5], ['#96603f', 3],
];
/** Hair as it is in youth: mostly the blacks and browns of the setting, with the odd colour a cultivator's tale allows. */
export const HAIRS: readonly (readonly [string, number])[] = [
  ['#23202b', 20], ['#1f2742', 12], ['#3b2a26', 14], ['#5a3a2a', 10], ['#7a4630', 6], ['#8f3d2e', 4], ['#4b3a55', 4], ['#2e3a6e', 4],
  ['#3a2f4f', 3], ['#a8552e', 2], ['#7c2634', 2], ['#1f4a4a', 2], ['#b58a4c', 2],
];
/** The iris. */
export const IRISES: readonly (readonly [string, number])[] = [
  ['#7a4a28', 16], ['#4f3428', 12], ['#b9772a', 9], ['#d1a019', 6], ['#6f8196', 7], ['#3d76c4', 8], ['#2a968c', 6], ['#3f9650', 6],
  ['#7a55c2', 5], ['#b63c3c', 4], ['#c75d8c', 2],
];

// ------------------------------------------------------------------ the DNA
const w = <T>(rows: Record<string, number>): (readonly [T, number])[] => Object.entries(rows).map(([k, v]) => [k as unknown as T, v] as const);

/**
 * A PERSON'S DNA, from his seed and his sex and nothing else. Every trait has dice of its own (rand.ts), so a face
 * never changes because another trait was added to the list later.
 */
export function dnaFromSeed(seed: number, sex: Sex): PortraitDNA {
  const d = (what: string) => diceOf(seed, what);
  const man = sex === 0;
  const face = d('face').weighted<FaceId>(w(man ? { oval: 24, heart: 8, round: 10, square: 22, long: 20, diamond: 16 } : { oval: 28, heart: 26, round: 18, square: 5, long: 9, diamond: 14 }));
  const eyes = d('eyes').weighted<EyeId>(w(man ? { almond: 22, round: 8, sharp: 28, droopy: 10, narrow: 22, wide: 10 } : { almond: 26, round: 22, sharp: 14, droopy: 16, narrow: 4, wide: 18 }));
  const brows = d('brows').weighted<BrowId>(w(man ? { straight: 20, arched: 10, sword: 30, soft: 4, thick: 26, thin: 10 } : { straight: 12, arched: 26, sword: 8, soft: 30, thick: 4, thin: 20 }));
  const nose = d('nose').weighted<NoseId>(w(man ? { dot: 8, line: 26, button: 8, strong: 34, aquiline: 24 } : { dot: 34, line: 30, button: 26, strong: 4, aquiline: 6 }));
  const hairBack = d('hairBack').weighted<HairBackId>(w(man
    ? { short: 28, bob: 0, long_straight: 9, long_wavy: 2, ponytail: 10, topknot: 22, half_up: 12, twin_buns: 0, low_tail: 8, wild: 9 }
    : { short: 4, bob: 13, long_straight: 24, long_wavy: 14, ponytail: 13, topknot: 4, half_up: 14, twin_buns: 8, low_tail: 9, wild: 1 }));
  const bangs = d('bangs').weighted<BangsId>(w(man
    ? { full_fringe: 2, parted_center: 20, side_swept: 22, slicked_back: 24, spiky: 22, wispy: 8, cropped: hairBack === 'short' ? 10 : 0 }
    : { full_fringe: 26, parted_center: 26, side_swept: 24, slicked_back: 6, spiky: 4, wispy: 14, cropped: 0 }));
  const hairFront = d('hairFront').weighted<HairFrontId>(w(man ? { bare: 34, short: 44, jaw: 14, framing: 8 } : { bare: 6, short: 18, jaw: 34, framing: 42 }));
  const beard = man ? d('beard').weighted<BeardId>(w({ none: 46, stubble: 16, moustache: 14, goatee: 14, full: 10 })) : 'none';
  const elderDice = d('elder');
  return {
    face, jaw: d('jaw').lean(), chin: d('chin').lean(), cheek: d('cheek').lean(),
    skin: d('skin').weighted(SKINS),
    eyes, eyeSize: d('eyeSize').lean(), eyeTilt: d('eyeTilt').lean(), eyeGap: d('eyeGap').lean(), iris: d('iris').weighted(IRISES),
    brows, browWeight: d('browWeight').lean(),
    nose, mouth: d('mouth').lean(), lips: d('lips').lean(),
    hairBack, hairFront: bangs === 'cropped' ? 'bare' : hairFront, bangs, hairColor: d('hair').weighted(HAIRS),
    hairVolume: d('hairVolume').lean(), part: d('part').range(-1, 1),
    build: d('build').weighted(w(man ? { slight: 20, average: 46, broad: 34 } : { slight: 46, average: 46, broad: 8 })), neck: d('neck').lean(), shoulders: d('shoulders').lean(),
    beard,
    elder: man ? (elderDice.chance(0.5) ? 'beard' : 'none') : elderDice.chance(0.4) ? 'braid' : 'none',
    greyAt: d('grey').lean(),
    recede: man ? Math.max(0, d('recede').range(-0.5, 1)) : Math.max(0, d('recede').range(-1.2, 0.5)),
    blush: clamp(d('blush').range(0, 1) * (man ? 0.6 : 1)),
    freckles: d('freckles').chance(0.08),
  };
}

// ------------------------------------------------------------------ the years
/** The youngest and oldest a face is drawn for (an age outside is held to these). */
export const AGE_MIN = 10, AGE_MAX = 100;
/**
 * WHAT AN AGE DOES TO A FACE, each from 0 (not at all) to 1 (in full). They move smoothly with the years: nobody
 * wakes up old. `greyAt` (the DNA's, -1 to 1) moves the greying eight years earlier or later.
 */
export interface AgeProfile {
  age: number;
  /** Not yet grown: rounder, softer, bigger eyes. 1 at 15 and under, gone by 29. */
  youth: number;
  /** The grown, set face: a sharper jaw, a firmer brow. Rises through the thirties and stays. */
  mature: number;
  /** Old age. Begins in the late fifties, full in the mid seventies. */
  elder: number;
  /** How far the whole head of hair has gone silver, and how far the temples have (they go first). */
  grey: number; temples: number;
  /** How far past silver to white. */
  white: number;
  /** The lines: beside the mouth, between the brows, at the corners of the eyes, across the forehead, under the eyes. */
  laugh: number; frown: number; crow: number; forehead: number; bags: number;
  /** The hollow under the cheekbone, and the skin's sag at the jaw. */
  hollow: number; sag: number;
}
export function ageProfile(age: number, greyAt = 0): AgeProfile {
  const a = clamp(age, AGE_MIN, AGE_MAX), g = a - greyAt * 8;
  return {
    age: a,
    youth: 1 - smoothstep(15, 29, a),
    mature: smoothstep(26, 42, a),
    elder: smoothstep(57, 76, a),
    grey: smoothstep(52, 71, g), temples: smoothstep(44, 60, g), white: smoothstep(68, 88, g),
    laugh: smoothstep(33, 60, a), frown: smoothstep(44, 68, a), crow: smoothstep(46, 70, a), forehead: smoothstep(54, 78, a), bags: smoothstep(35, 68, a),
    hollow: smoothstep(28, 50, a) * 0.7 + smoothstep(60, 80, a) * 0.3, sag: smoothstep(58, 82, a),
  };
}

// ------------------------------------------------------------------ the marks
/**
 * EXACTLY HOW ONE MARK SITS ON ONE FACE, worked out from the mark's own seed. `side`: which half of the face (-1 the
 * picture's left, 1 its right; a "left" or "right" mark says so itself). `dx`, `dy`: how far from the usual place,
 * in the drawing's units. `rot`: its turn, in degrees. `len`, `wide`: its length and width, as a share of the usual.
 * `bend`: how it bows (-1 to 1). `count`: how many strokes (a claw leaves three). `variant` and `tone` choose among
 * a kind's shapes and colours; `detail` its small things (stitches, a clouded eye).
 */
export interface MarkGeometry { kind: MarkKind; side: -1 | 1; dx: number; dy: number; rot: number; len: number; wide: number; bend: number; count: number; variant: number; tone: number; detail: number }
export function markGeometry(mark: PortraitMark): MarkGeometry {
  const d = diceOf(mark.seed, `mark:${mark.kind}`);
  const k = mark.kind;
  const side: -1 | 1 = k.endsWith('_left') ? -1 : k.endsWith('_right') ? 1 : d.chance(0.5) ? -1 : 1;
  const wild = k === 'scar_cheek_left' || k === 'scar_cheek_right' || k === 'scar_chin';
  return {
    kind: k, side,
    dx: d.range(-5, 5), dy: d.range(-5, 5),
    rot: wild ? d.range(-55, 55) : d.range(-16, 16),
    len: d.range(0.72, 1.34), wide: d.range(0.8, 1.3), bend: d.range(-1, 1),
    count: d.weighted([[1, 62], [2, 22], [3, 16]] as const),
    variant: d.int(0, 5), tone: d.int(0, 3), detail: d.int(0, 5),
  };
}
/** A mark put on a person by something that happened to him: `what` tells two of the same kind apart (the day, the battle). */
export function grantMark(personSeed: number, kind: MarkKind, what: number | string = 0): PortraitMark {
  return { kind, seed: hash32(personSeed, kind, what) };
}
/**
 * THE MARKS A PERSON IS BORN TO OR HAS EARNED, from his seed. `battle`: how hard his life has been, from 0 (a
 * clerk) to 1 (a war hero, who always carries at least one scar). Everyone has a small chance of a beauty mark; a
 * few bear a mark on the forehead; the very hard-bitten may wear paint.
 */
export function rollMarks(seed: number, sex: Sex, battle = 0): PortraitMark[] {
  const d = diceOf(seed, 'marks'), out: PortraitMark[] = [], b = clamp(battle);
  const has = (k: MarkKind) => out.some((m) => m.kind === k);
  const add = (k: MarkKind) => { if (!has(k)) out.push(grantMark(seed, k, 'born')); };
  if (b > 0) {
    // (how many: a hero has one to three; someone who has seen a little fighting, most often none)
    const many = b >= 0.95 ? d.weighted([[1, 50], [2, 36], [3, 14]] as const) : d.chance(b * 0.7) ? (d.chance(b * 0.4) ? 2 : 1) : 0;
    const pool = BATTLE_MARKS.map((k) => [k, k.startsWith('eyepatch') ? 3 : k === 'burn_jaw' ? 5 : k === 'scar_eye_vertical' ? 8 : 12] as const);
    for (let i = 0, tries = 0; i < many && tries < 12; tries++) {
      const k = d.weighted(pool);
      // (one eye patch at most, and never a scar through an eye under a patch)
      if (has(k) || (k.startsWith('eyepatch') && (has('eyepatch_left') || has('eyepatch_right')))) continue;
      add(k); i++;
    }
    if (d.chance(b * 0.12)) add('warpaint_stripe');
  }
  if (d.chance(sex ? 0.16 : 0.07)) add('beauty_mark');
  if (d.chance(0.035)) add('forehead_talisman');
  return out;
}

// ------------------------------------------------------------------ a whole state
/** A state with everything filled in, its age held to half years and its overlays put in the list's own order (so two states that draw the same picture are the same words). */
export function fullState(s: PortraitState): FullPortraitState {
  const age = Math.round(clamp(Number.isFinite(s.age) ? s.age : 30, AGE_MIN, AGE_MAX) * 2) / 2;
  const sex: Sex = s.sex ? 1 : 0, seed = Math.floor(Number.isFinite(s.seed) ? s.seed : 0);
  const over = new Set(s.overlays ?? []);
  const colors = { ...(s.colors?.primary ? { primary: s.colors.primary } : {}), ...(s.colors?.trim ? { trim: s.colors.trim } : {}), ...(s.colors?.faction ? { faction: s.colors.faction } : {}) };
  const own = Object.fromEntries(Object.entries(s.dna ?? {}).filter(([, v]) => v !== undefined));
  return {
    seed, sex, age, dna: { ...dnaFromSeed(seed, sex), ...own } as PortraitDNA,
    marks: (s.marks ?? []).map((m) => ({ kind: m.kind, seed: m.seed })),
    outfitId: s.outfitId ?? 'peasant_tunic', colors, armorId: s.armorId ?? 'none', headgearId: s.headgearId ?? 'none', jewelryId: s.jewelryId ?? 'none',
    mood: s.mood ?? 'calm', overlays: OVERLAYS.filter((o) => over.has(o)),
  };
}

export { lerp };
