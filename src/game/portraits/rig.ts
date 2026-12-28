// THE RIG: one person's measurements. Where his eyes sit, how wide his jaw is, how broad his shoulders are, the
// colours of his skin and hair at his age, and the few facts about him that more than one layer needs to know
// (an eye under a patch, court paint on the lips, a drunkard's heavy lids). Every layer is drawn from the same rig,
// which is why a hat fits the head it is put on and a scar stays on the cheek when the mood changes.
//
// The drawing square is 320 by 320 (display.ts: VIEW). The light always comes from the upper left.

import { clamp, inkOf, lerp, light, luma, mix, shade, shift, skinLine, skinShade } from './color';
import { ageProfile, markGeometry, type AgeProfile, type MarkGeometry } from './dna';
import { pen, type Pt } from './display';
import { diceOf, type Dice } from './rand';
import type { EyeId, FaceId, FullPortraitState, PortraitDNA, PortraitOverlay } from './types';

/** The six faces: half the width at the cheekbone; the cheek as a share of it; `p`: how long the cheek stays wide on the way down (little is a V, much is square); `q`: how round the chin is (little is pointed); `flat`: half the width of the chin's level part; how far above the chin the jaw turns; how much longer than usual. */
const FACE: Record<FaceId, { hw: number; cheek: number; p: number; q: number; flat: number; drop: number; len: number }> = {
  oval: { hw: 55, cheek: 0.95, p: 1.75, q: 1.7, flat: 3, drop: 19, len: 0 },
  heart: { hw: 57, cheek: 0.95, p: 1.6, q: 1.58, flat: 1, drop: 20, len: -1 },
  round: { hw: 59, cheek: 1, p: 1.9, q: 1.9, flat: 3.5, drop: 17, len: -4 },
  square: { hw: 57, cheek: 0.97, p: 1.82, q: 1.78, flat: 5.5, drop: 20, len: 1 },
  long: { hw: 51, cheek: 0.94, p: 1.8, q: 1.7, flat: 3, drop: 23, len: 11 },
  diamond: { hw: 53, cheek: 1, p: 1.55, q: 1.62, flat: 2, drop: 24, len: 3 },
};
/** The six eyes: half the width, half the opening, and how far the outer corner is raised (degrees). */
const EYE: Record<EyeId, { w: number; h: number; tilt: number }> = {
  almond: { w: 16, h: 8.4, tilt: 4 },
  round: { w: 15, h: 10, tilt: 1 },
  sharp: { w: 17, h: 7.3, tilt: 9 },
  droopy: { w: 16, h: 8.8, tilt: -5 },
  narrow: { w: 17, h: 6.3, tilt: 3.5 },
  wide: { w: 17, h: 9.4, tilt: 2 },
};

export interface Rig {
  s: FullPortraitState; dna: PortraitDNA; age: AgeProfile; man: boolean;
  // the head
  cx: number; top: number; eyeY: number; chinY: number; hw: number; templeY: number;
  cheekW: number; cheekY: number; jawW: number; jawY: number; chinW: number;
  headPath: string;
  /** Half the face's width at a height (level with the cheekbone above it, nothing below the chin). */
  widthAt: (y: number) => number;
  // the features
  eyeDX: number; eyeW: number; eyeH: number; eyeTilt: number; browY: number; noseY: number; mouthY: number; mouthW: number;
  // the body
  neckW: number; neckY: number; shW: number; shY: number;
  // the colours, at this age
  skin: string; skinShade: string; skinLine: string; skinLight: string; lip: string;
  hair: string; hairShade: string; hairLight: string; hairLine: string; brow: string;
  /** The hair as it was in youth, and the silver it is turning to. */
  hairYoung: string; silver: string;
  iris: string;
  // what more than one layer needs to know
  makeup: boolean; drunk: boolean;
  /** Which side a bruise is on (0: none), which eye is under a patch, which eye a scar has clouded. */
  bruise: -1 | 0 | 1; patch: -1 | 0 | 1; blind: -1 | 0 | 1;
  marks: MarkGeometry[];
  has(o: PortraitOverlay): boolean;
  /** The dice of one decision about this person (never the same dice for two things). */
  dice(what: string): Dice;
}

/** A closed outline, mirrored left to right about `cx`, from the curves of its right half (each a cubic: two handles and an end), top to bottom. */
export function mirrored(cx: number, start: Pt, right: [Pt, Pt, Pt][]): string {
  const d = pen().M(start[0], start[1]);
  for (const [a, b, c] of right) d.C(a[0], a[1], b[0], b[1], c[0], c[1]);
  const m = (q: Pt): Pt => [2 * cx - q[0], q[1]];
  // (a half that does not end on the middle line is joined to its mirror by a straight line)
  const end = right[right.length - 1][2];
  if (Math.abs(end[0] - cx) > 0.01) d.L(m(end)[0], m(end)[1]);
  for (let i = right.length - 1; i >= 0; i--) {
    const from = i === 0 ? start : right[i - 1][2];
    const [a, b] = right[i];
    const A = m(b), B = m(a), C = m(from);
    d.C(A[0], A[1], B[0], B[1], C[0], C[1]);
  }
  return d.Z().d;
}

export function buildRig(s: FullPortraitState): Rig {
  const dna = s.dna, age = ageProfile(s.age, dna.greyAt), man = s.sex === 0;
  const F = FACE[dna.face] ?? FACE.oval, E = EYE[dna.eyes] ?? EYE.almond;
  const cx = 160, top = 50;
  // ---- the head
  const hw = F.hw + dna.cheek * 1.4 + (man ? 1.5 : -1.5) - age.elder * 1.2;
  const len = F.len + (man ? 5 : -2) - age.youth * 6.5 + age.mature * 2.5;
  const chinY = 204 + len;
  const eyeY = 142 + age.youth * 4.5;
  const templeY = eyeY - 16, cheekY = eyeY + 20;
  const cheekW = hw * (F.cheek + age.youth * 0.03 - age.hollow * 0.03);
  // (from the cheekbone to the chin the face is ONE curve that only ever bends inwards: it leaves the cheek straight down
  // and comes in level under the chin, so there is no corner and no hollow in it whatever the numbers. The young are
  // rounder, a grown face is cut finer, a man's chin is broader and squarer than a woman's.)
  const P = clamp(F.p + (man ? -0.08 : -0.05) + dna.jaw * 0.28 + age.youth * 0.22 + age.sag * 0.3, 1.3, 2.5);
  const Q = clamp(F.q + (man ? 0.03 : -0.04) + dna.chin * 0.14 + age.youth * 0.28 - age.mature * (man ? 0.14 : 0.08), 1.3, 2.25);
  const flat = clamp((F.flat + (man ? 1.5 : -1.5) + dna.chin * 1.5 + age.mature * (man ? 1.5 : 0)) * (1 - age.youth * 0.4), 0, 12);
  const drop = chinY - cheekY;
  /** Half the face's width at a height between the cheekbone and the chin. */
  const widthAt = (y: number) => { const t = clamp((y - cheekY) / drop, 0, 1); return flat + (cheekW - flat) * Math.pow(Math.max(0, 1 - Math.pow(t, P)), 1 / Q); };
  const jawY = chinY - F.drop + age.youth * 2 + age.sag * 2.5, jawW = widthAt(jawY), chinW = widthAt(chinY - 5);
  const lower: Pt[] = [];
  // (more points where it turns under the chin)
  for (let i = 1; i <= 30; i++) { const y = cheekY + drop * (1 - Math.pow(1 - i / 30, 1.9)); lower.push([widthAt(y), y]); }
  const hd = pen().M(cx, top).C(cx + hw * 0.6, top, cx + hw, top + (templeY - top) * 0.4, cx + hw, templeY).C(cx + hw, templeY + 13, cx + cheekW + 0.6, cheekY - 10, cx + cheekW, cheekY);
  for (const q of lower) hd.L(cx + q[0], q[1]);
  for (let i = lower.length - 1; i >= 0; i--) hd.L(cx - lower[i][0], lower[i][1]);
  hd.L(cx - cheekW, cheekY).C(cx - cheekW - 0.6, cheekY - 10, cx - hw, templeY + 13, cx - hw, templeY).C(cx - hw, top + (templeY - top) * 0.4, cx - hw * 0.6, top, cx, top).Z();
  const headPath = hd.d;
  // ---- the features
  const eyeDX = 27 + dna.eyeGap * 1.5;
  const eyeW = (E.w + (man ? -0.4 : 0.9)) * (1 - age.elder * 0.07);
  const eyeH = E.h * (man ? 0.8 : 1.2) * (1 + dna.eyeSize * 0.08) * (1 + age.youth * 0.4) * (1 - age.mature * 0.14) * (1 - age.elder * 0.3);
  const eyeTilt = E.tilt + dna.eyeTilt * 2.5 - age.elder * 3.5;
  const browY = eyeY - eyeH * 1.15 - (man ? 6.5 : 9.5);
  // (the nose and the mouth keep their places between the eyes and the chin, however short the face: a chin under every mouth)
  const noseY = eyeY + (chinY - eyeY) * 0.47;
  const mouthY = Math.min(eyeY + (chinY - eyeY) * 0.745, chinY - 12.5);
  const mouthW = 9.5 + dna.mouth * 1.8 + (man ? 1.2 : 0);
  // ---- the body
  const broad = dna.build === 'broad' ? 1 : dna.build === 'slight' ? -1 : 0;
  const neckW = (man ? 27 : 17.5) + dna.neck * 1.6 + broad * 2.4 - age.youth * (man ? 4 : 1.5) - age.elder * 3;
  const neckY = 236;
  const shW = (man ? 116 : 90) + dna.shoulders * 5 + broad * 8 - age.youth * (man ? 12 : 5) - age.elder * 10;
  const shY = 254 + (man ? -1 : 6) + age.elder * 7 + age.youth * 2;
  // ---- the colours
  const skin = mix(dna.skin, '#d9c3a8', age.elder * 0.2);
  const silver = mix('#c4cad3', '#f1f2f5', age.white);
  const hair = mix(dna.hairColor, silver, age.grey);
  const dark = luma(hair) < 0.3;
  const hairLight = dark ? mix(hair, '#a9b6dc', 0.4) : light(hair, 0.2);
  const hairLine = mix(inkOf(hair), hair, luma(hair) * 0.3);
  const brow = shade(mix(dna.hairColor, silver, age.grey * 0.85), luma(hair) > 0.5 ? 0.14 : 0.02);
  const lipTone = man ? 0.2 : 0.34 + dna.lips * 0.06;
  const lip = mix(shift(skin, -0.1, 0.06, -6), '#c2545f', lipTone * (1 - age.elder * 0.4));
  // ---- the facts more than one layer needs
  const over = new Set(s.overlays);
  const marks = s.marks.map(markGeometry);
  let patch: -1 | 0 | 1 = 0, blind: -1 | 0 | 1 = 0;
  for (const m of marks) {
    if (m.kind === 'eyepatch_left' || m.kind === 'eyepatch_right') patch = m.side;
    if (m.kind === 'scar_eye_vertical' && m.detail < 2) blind = m.side;
  }
  const dice = (what: string) => diceOf(s.seed, what);
  return {
    s, dna, age, man, cx, top, eyeY, chinY, hw, templeY, cheekW, cheekY, jawW, jawY, chinW, headPath, widthAt,
    eyeDX, eyeW, eyeH, eyeTilt, browY, noseY, mouthY, mouthW, neckW, neckY, shW, shY,
    skin, skinShade: skinShade(skin), skinLine: skinLine(skin), skinLight: mix(skin, '#ffffff', 0.45), lip,
    hair, hairShade: shade(hair, 0.09 + luma(hair) * 0.07), hairLight, hairLine, brow, hairYoung: dna.hairColor, silver,
    iris: dna.iris,
    makeup: over.has('formalMakeup') && !over.has('bareFace'), drunk: over.has('drunkenFlush'),
    bruise: over.has('bruised') ? (dice('bruise').chance(0.5) ? -1 : 1) : 0, patch, blind, marks,
    has: (o) => over.has(o), dice,
  };
}

export { lerp };
