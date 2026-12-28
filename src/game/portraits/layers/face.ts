// LAYER 6: THE FEATURES. Eyes (with the iris lights that make an anime eye), brows, nose, mouth, the lines the years
// draw, a man's beard, and the small signs a mood adds (a vein of anger, the blue of dread, tears). The mood moves
// the brows, the lids, the pupils and the mouth; it never moves where they sit or what shape they are, which is why
// an angry face is still the same person.

import { clamp, lerp, luma, mix, rgba, shade, shift, smoothstep } from '../color';
import { arc, clipTo, ellipse, fill, glow, group, inked, line, mul, move, pen, poly, rect, spline, taper, turn, type Node, type Pt } from '../display';
import type { Rig } from '../rig';
import type { BrowId, Mood } from '../types';
import { bez, drop, glint } from './bits';

type MouthId = 'neutral' | 'smile' | 'smirk' | 'snarl' | 'gasp' | 'grit' | 'frown' | 'wavy';
/**
 * WHAT A MOOD DOES TO A FACE. `lid`: how far the upper lid is lowered (below 0: opened wide). `slant`: how much more
 * at the inner corner (a glare). `lift`: how far the lower lid is pushed up (a smile). `iris`, `pupil`: their size.
 * `gx`, `gy`: where the eyes look. `browIn`, `browOut`: how far the inner and outer ends of the brows drop (rise,
 * below 0); `browUp`: how far the whole brow rises.
 */
interface Look { lid: number; slant: number; lift: number; iris: number; pupil: number; gx: number; gy: number; browIn: number; browOut: number; browUp: number; mouth: MouthId }
const LOOKS: Record<Mood, Look> = {
  calm: { lid: 0.06, slant: 0, lift: 0, iris: 1, pupil: 1, gx: 0, gy: 0, browIn: 0, browOut: 0, browUp: 0, mouth: 'neutral' },
  pleased: { lid: 0.1, slant: 0, lift: 0.6, iris: 1, pupil: 1.05, gx: 0, gy: 0, browIn: -1, browOut: 0, browUp: 2.2, mouth: 'smile' },
  smug: { lid: 0.46, slant: 0.1, lift: 0.3, iris: 1, pupil: 0.95, gx: 2.6, gy: 0.4, browIn: 2, browOut: -1.5, browUp: 0, mouth: 'smirk' },
  angry: { lid: 0.16, slant: 0.75, lift: 0.14, iris: 0.86, pupil: 0.7, gx: 0, gy: 0, browIn: 9.5, browOut: -4.5, browUp: -3, mouth: 'snarl' },
  afraid: { lid: -0.05, slant: 0, lift: -0.16, iris: 0.68, pupil: 0.4, gx: 0, gy: 0, browIn: -7.5, browOut: 3, browUp: 3, mouth: 'gasp' },
  hurt: { lid: 0.36, slant: 0.3, lift: 0.32, iris: 0.95, pupil: 0.9, gx: 0, gy: 1, browIn: 5.5, browOut: 2.5, browUp: -2.5, mouth: 'grit' },
  grieving: { lid: 0.46, slant: -0.2, lift: 0.1, iris: 1, pupil: 1, gx: 0, gy: 2.4, browIn: -8.5, browOut: 4, browUp: 0.5, mouth: 'frown' },
  flustered: { lid: -0.06, slant: 0, lift: 0.12, iris: 0.92, pupil: 0.88, gx: -1.6, gy: 0.9, browIn: -3.8, browOut: 1, browUp: 1.6, mouth: 'wavy' },
};
/** The six brows: how far the middle arches, how far the outer end drops (rises, below 0), and how thick. */
const BROW: Record<BrowId, { arch: number; slope: number; th: number }> = {
  straight: { arch: 0.6, slope: -1, th: 3.7 },
  arched: { arch: 3.4, slope: 0.4, th: 3.1 },
  sword: { arch: 1, slope: -5.2, th: 4.3 },
  soft: { arch: 2.3, slope: 1.2, th: 2.4 },
  thick: { arch: 1.3, slope: -1.8, th: 5.6 },
  thin: { arch: 2.7, slope: -0.8, th: 1.9 },
};

// ------------------------------------------------------------------ an eye
function eye(r: Rig, side: -1 | 1, look: Look, shut: '' | 'wince' | 'swollen'): Node[] {
  const w = r.eyeW, h = r.eyeH, ex = r.cx + side * r.eyeDX, ey = r.eyeY;
  const X = (x: number) => side * x;
  const ink = mix(r.hairLine, '#1a1418', 0.55), tf = mul(move(ex, ey), turn(-side * r.eyeTilt, 0, 0));
  const woman = !r.man, lashT = (woman ? 4.2 : 3.1) * (1 - r.age.elder * 0.25), wing = woman ? 4.6 : 2.4;
  const inY = 2 + h * 0.1, outY = -0.6;
  if (shut === 'wince') {
    // (screwed shut: one heavy line, bowed down, and a single crease at its outer end)
    return [group([
      line(pen().M(X(-w * 0.88), -0.6).Q(X(w * 0.05), 3.6, X(w * 0.98), -1.8).d, ink, lashT),
      line(pen().M(X(w + 2.2), -2.4).L(X(w + 6), -4.4).d, r.skinLine, 1.2, 0.75),
    ], { tf })];
  }
  let lid = look.lid + (r.drunk ? 0.26 : 0) + r.age.elder * 0.08;
  if (shut === 'swollen') lid = Math.max(lid, 0.3) + 0.36;
  lid = clamp(lid, -0.3, 0.9);
  const u1: Pt = [X(-w * 0.5), lerp(-h * 1.5, h * 0.55, clamp(lid + look.slant * 0.5, -0.3, 0.95))], u2: Pt = [X(w * 0.42), lerp(-h * 1.6, h * 0.5, lid)];
  const lift = clamp(look.lift + (shut === 'swollen' ? 0.3 : 0) + (r.drunk ? 0.1 : 0), -0.2, 0.9);
  const l1: Pt = [X(w * 0.55), lerp(h * 1.2, -h * 0.4, lift)], l2: Pt = [X(-w * 0.45), lerp(h * 1.25, -h * 0.35, lift)];
  const pIn: Pt = [X(-w), inY], pOut: Pt = [X(w), outY];
  const sclera = pen().M(pIn[0], pIn[1]).C(u1[0], u1[1], u2[0], u2[1], pOut[0], pOut[1]).C(l1[0], l1[1], l2[0], l2[1], pIn[0], pIn[1]).Z().d;
  const lash = pen().M(X(-w - 0.6), inY + 0.4).C(u1[0], u1[1], u2[0], u2[1], pOut[0], pOut[1]).L(X(w + wing), outY - wing * 0.62)
    .C(X(w * 0.5), u2[1] - lashT * 1.55, X(-w * 0.45), u1[1] - lashT * 1.1, X(-w - 0.6), inY + 0.4).Z().d;
  // ---- the iris: tall, dark at the top, lit from below, with two lights
  const blind = r.blind === side, iris = blind ? '#b9c2cc' : r.iris;
  const ry = h * 1.1 * look.iris, rx = ry * 0.83, ix = look.gx - side * 0.9, iy = -h * 0.08 + 0.6 + look.gy;
  const deep = shade(shift(iris, -0.2, 0.05), 0.12), bright = shift(iris, 0.2, 0.08, 12);
  const inside: Node[] = [
    group([fill(lash, rgba('#5a6488', 0.3))], { tf: move(0, 2.8) }),
    inked(ellipse(ix, iy, rx, ry), { lin: [ix, iy - ry, ix, iy + ry], stops: [[0, deep], [0.45, iris], [1, bright]] }, shift(iris, -0.3, 0), 1.3),
  ];
  if (!blind) {
    inside.push(
      fill(ellipse(ix, iy + ry * 0.52, rx * 0.62, ry * 0.34), shift(iris, 0.3, 0.1, 18), 0.55),
      fill(ellipse(ix, iy - ry * 0.04, rx * 0.44 * look.pupil, ry * 0.46 * look.pupil), mix(deep, '#0c0a14', 0.7)),
      clipTo(ellipse(ix, iy, rx, ry), [fill(ellipse(ix, iy - ry * 0.95, rx * 1.3, ry * 0.72), rgba('#0c0a1e', 0.42))]),
      // (the two lights: the big one toward the lamp, the small one opposite; the same side in both eyes)
      fill(ellipse(ix - rx * 0.36, iy - ry * 0.4, rx * 0.34, ry * 0.27), '#ffffff'),
      fill(ellipse(ix + rx * 0.42, iy + ry * 0.42, rx * 0.15, ry * 0.13), '#ffffff', 0.92),
    );
  } else inside.push(fill(ellipse(ix, iy, rx * 0.5, ry * 0.5), '#dfe5ea', 0.8));
  const kids: Node[] = [fill(sclera, '#fbfbff'), clipTo(sclera, inside)];
  // (the lower lid: a short line under the outer half; a woman's has a lash or two)
  const low: Pt[] = [];
  for (let i = 0; i <= 5; i++) low.push(bez(pOut, l1, l2, pIn, 0.04 + i * 0.1));
  kids.push(line(spline(low), ink, woman ? 1.5 : 1.2, 0.85));
  if (woman && r.age.elder < 0.6) { const q = bez(pOut, l1, l2, pIn, 0.14); kids.push(line(pen().M(q[0], q[1]).L(q[0] + X(2.4), q[1] + 2.6).d, ink, 1.1, 0.8)); }
  kids.push(fill(lash, ink));
  if (woman && r.age.elder < 0.7) kids.push(line(pen().M(X(w * 0.72), u2[1] * 0.42 - lashT * 0.5).L(X(w + wing * 0.55), u2[1] * 0.42 - lashT - 2.2).d, ink, 1.3));
  // (the fold of the lid above the lash; heavier with age)
  const cy = (u1[1] + u2[1]) / 2 - lashT - 3.2 - r.age.elder * 1.2;
  kids.push(line(pen().M(X(-w * 0.62), cy + 3.4).Q(X(w * 0.1), cy - 1.2, X(w * 0.86), cy + 2.4).d, r.skinLine, 1.1, 0.42 + r.age.elder * 0.3));
  if (shut === 'swollen') kids.push(glow(X(0), -h * 0.9, w * 1.1, h * 1.1, '#7a3f8c', 0.4));
  return [group(kids, { tf })];
}

// ------------------------------------------------------------------ a brow
function brow(r: Rig, side: -1 | 1, look: Look, raised: number): string {
  const B = BROW[r.dna.brows] ?? BROW.straight, w = r.eyeW, ex = r.cx + side * r.eyeDX;
  const x0 = -w * 1.02, L = w * 2.22;
  const th = B.th * (1 + r.dna.browWeight * 0.14) * (r.man ? 1.24 : 0.86) * (r.makeup ? 0.78 : 1) * (1 + (r.man ? r.age.elder * 0.25 : -r.age.elder * 0.15));
  const base = r.browY - look.browUp - raised;
  const points: Pt[] = [];
  for (let i = 0; i <= 7; i++) {
    const t = i / 7;
    const y = base + look.browIn * Math.pow(1 - t, 1.6) + (look.browOut + B.slope) * Math.pow(t, 1.4) - B.arch * Math.sin(Math.PI * Math.pow(t, 0.85));
    points.push([ex + side * (x0 + L * t), y]);
  }
  // (thick at the inner third, drawn out to a point at the temple; an old man's runs long)
  return taper(points, (t) => th * (t < 0.18 ? 0.55 + t * 2.5 : 1 - Math.pow((t - 0.18) / 0.82, 1.5) * 0.86));
}

// ------------------------------------------------------------------ the nose
function nose(r: Rig): Node[] {
  const { cx, noseY: ny } = r, ink = r.skinLine, out: Node[] = [];
  const strong = clamp(0.55 + r.age.mature * 0.25 + r.age.elder * 0.2);
  const wedge = (a: Pt, b: Pt, c: Pt) => fill(spline([a, b, c], true, 0.6), r.skinShade, 0.9);
  switch (r.dna.nose) {
    case 'dot':
      out.push(wedge([cx + 1, ny - 5], [cx + 5.5, ny - 0.5], [cx + 1.5, ny + 1.8]));
      out.push(line(pen().M(cx - 1.6, ny + 1.2).Q(cx + 0.6, ny + 2.8, cx + 2.8, ny + 0.8).d, ink, 1.4));
      break;
    case 'button':
      out.push(wedge([cx + 1, ny - 7], [cx + 6.5, ny - 0.5], [cx + 1, ny + 2.6]));
      out.push(line(pen().M(cx - 3.6, ny + 0.6).Q(cx, ny + 3.4, cx + 3.9, ny + 0.2).d, ink, 1.5));
      out.push(line(pen().M(cx + 3.6, ny - 5.5).Q(cx + 5.8, ny - 2.6, cx + 3.9, ny + 0.2).d, ink, 1.2, 0.7));
      break;
    case 'strong':
      out.push(wedge([cx + 2.4, ny - 19], [cx + 9, ny - 2], [cx + 1.5, ny + 3]));
      out.push(line(pen().M(cx + 3.4, ny - 20).C(cx + 3, ny - 13, cx + 7.4, ny - 7, cx + 5.6, ny - 0.8).d, ink, 1.4, 0.6));
      out.push(line(pen().M(cx - 2.4, ny + 2).Q(cx + 0.4, ny + 3.6, cx + 3.4, ny + 1.8).d, ink, 1.5));
      out.push(line(pen().M(cx - 5.6, ny + 0.6).Q(cx - 3.6, ny + 2.8, cx - 1, ny + 2).d, ink, 1.3, 0.8));
      out.push(line(pen().M(cx + 6.6, ny - 3.4).Q(cx + 9, ny - 0.6, cx + 6.6, ny + 1.4).d, ink, 1.2, 0.7));
      break;
    case 'aquiline':
      out.push(wedge([cx + 2.4, ny - 20], [cx + 9.5, ny - 3], [cx + 2, ny + 3]));
      out.push(line(pen().M(cx + 3, ny - 21).C(cx + 6.6, ny - 17, cx + 5.4, ny - 11, cx + 7.2, ny - 5).Q(cx + 7.6, ny - 1.4, cx + 5.4, ny + 0.2).d, ink, 1.4, 0.6));
      out.push(line(pen().M(cx - 2.2, ny + 2).Q(cx + 0.6, ny + 3.6, cx + 3.6, ny + 1.6).d, ink, 1.5));
      out.push(line(pen().M(cx - 5, ny + 0.8).Q(cx - 3, ny + 2.6, cx - 0.6, ny + 2).d, ink, 1.3, 0.8));
      break;
    default: // 'line'
      out.push(wedge([cx + 1.5, ny - 11], [cx + 7, ny - 1], [cx + 1.5, ny + 2.6]));
      out.push(line(pen().M(cx + 3, ny - 10).Q(cx + 5.6, ny - 4, cx + 3.6, ny + 0.2).d, ink, 1.3, 0.7));
      out.push(line(pen().M(cx - 2.2, ny + 1.8).Q(cx + 0.4, ny + 3.3, cx + 3, ny + 1.4).d, ink, 1.4));
  }
  return [group(out, { op: strong + 0.2 > 1 ? 1 : strong + 0.2 })];
}

// ------------------------------------------------------------------ the mouth
function mouth(r: Rig, id: MouthId): Node[] {
  const { cx, mouthY: my, mouthW: m } = r, out: Node[] = [];
  const ink = mix(r.skinLine, '#4a1418', 0.5), P = (x: number, y: number): Pt => [cx + x, my + y];
  const woman = !r.man, painted = r.makeup && woman, full = 0.82 + r.dna.lips * 0.22 + (painted ? 0.18 : 0);
  const paint = painted ? '#b3202e' : r.lip, paintOp = painted ? 1 : woman ? 0.72 : 0;
  const closed: Partial<Record<MouthId, Pt[]>> = {
    neutral: [P(-m, 0), P(-m * 0.45, 0.9), P(0, 0.8), P(m * 0.45, 0.9), P(m, 0)],
    smile: [P(-m - 1.2, -2.2), P(-m * 0.5, 2.1), P(0, 3.1), P(m * 0.5, 2.1), P(m + 1.2, -2.2)],
    smirk: [P(-m, 1.6), P(-m * 0.3, 2.6), P(m * 0.5, 0.6), P(m + 3.4, -5)],
    frown: [P(-m, 2.6), P(-m * 0.45, -0.5), P(0, -1.1), P(m * 0.45, -0.5), P(m, 2.6)],
    wavy: [P(-m, 0), P(-m * 0.6, -1.9), P(-m * 0.2, 1.4), P(m * 0.2, -1.5), P(m * 0.6, 1.6), P(m, -0.4)],
  };
  const curve = closed[id];
  if (curve) {
    const mid = curve[Math.floor(curve.length / 2)][1] - my;
    if (paintOp > 0) {
      // (the lips: a bow above, a fuller one below; court paint makes them a flat red with a light on it)
      if (id === 'neutral' || id === 'frown') out.push(fill(spline([P(-m * 0.86, 0.3), P(-m * 0.3, -2.5 * full + mid * 0.4), P(0, -1.5 * full + mid * 0.6), P(m * 0.3, -2.5 * full + mid * 0.4), P(m * 0.86, 0.3), P(0, mid + 0.8)], true, 0.8), paint, paintOp));
      out.push(fill(spline([P(-m * 0.72, mid * 0.5 + 0.6), P(0, mid + 0.8), P(m * 0.72, mid * 0.5 + 0.6), P(m * 0.36, mid + 4.5 * full), P(0, mid + 5.2 * full), P(-m * 0.36, mid + 4.5 * full)], true, 0.9), paint, paintOp));
      if (painted) out.push(fill(ellipse(cx - 2, my + mid + 2.9 * full, 1.9, 0.9), '#ffffff', 0.55));
    }
    out.push(line(spline(curve), ink, 1.9));
    if (id === 'smile') { out.push(line(pen().M(cx - m - 2.6, my - 3.6).Q(cx - m - 0.4, my - 2.6, cx - m - 0.8, my - 0.8).d, ink, 1.2, 0.7), line(pen().M(cx + m + 2.6, my - 3.6).Q(cx + m + 0.4, my - 2.6, cx + m + 0.8, my - 0.8).d, ink, 1.2, 0.7)); }
    if (id === 'smirk') out.push(line(pen().M(cx + m + 5.6, my - 7.4).Q(cx + m + 6.2, my - 4, cx + m + 3.6, my - 2.4).d, ink, 1.3, 0.8));
    if (paintOp === 0 || !painted) out.push(line(pen().M(cx - m * 0.36, my + mid + 5.4).Q(cx, my + mid + 6.5, cx + m * 0.36, my + mid + 5.4).d, r.skinLine, 1.2, woman ? 0.25 : 0.42));
    return out;
  }
  // ---- the open mouths
  const lipLine = painted ? '#b3202e' : ink, lipW = painted ? 2.6 : 1.8;
  if (id === 'gasp') {
    // (a mouth fallen open, its lower lip trembling)
    const o = spline([P(-m * 0.72, 0.2), P(-m * 0.3, -2), P(m * 0.3, -2), P(m * 0.72, 0.2), P(m * 0.6, 5), P(m * 0.3, 7.6), P(0, 6.2), P(-m * 0.3, 7.8), P(-m * 0.6, 5)], true, 0.8);
    out.push(fill(o, '#6a1f2c'), clipTo(o, [fill(ellipse(cx, my + 8, m * 0.5, 2.8), '#d96a78'), fill(ellipse(cx, my - 2.6, m * 0.56, 2), '#fff8f2')]), line(o, lipLine, lipW));
  } else {
    // (teeth set hard: a snarl, or the grit of someone hurt, which pulls down at one corner)
    // (the corners are dragged DOWN, so it can never be taken for a grin)
    const skew = id === 'grit' ? 0.14 : 0, k = id === 'grit' ? 0.84 : 1, S = (x: number, y: number): Pt => P(x * k, y + x * skew);
    const o = spline([S(-m - 2, 3.4), S(-m * 0.5, -1.9), S(0, -2.9), S(m * 0.5, -1.9), S(m + 2, 3.4), S(m * 0.62, 5), S(0, 4), S(-m * 0.62, 5)], true, 0.62);
    const teeth: Node[] = [line(spline([S(-m - 1, 2.6), S(0, 0.5), S(m + 1, 2.6)]), ink, 1.1, 0.8)];
    for (const x of [-m * 0.55, 0, m * 0.55]) teeth.push(line(pen().M(S(x, -3)[0], S(x, -3)[1]).L(S(x, 6)[0], S(x, 6)[1]).d, ink, 0.9, 0.45));
    out.push(fill(o, '#fff8f2'), clipTo(o, teeth), line(o, lipLine, lipW));
    out.push(line(pen().M(cx - (m + 2.4) * k, my + 2.6 - (m + 2) * skew * k).L(cx - (m + 4.6) * k, my + 6.4 - (m + 4) * skew * k).d, ink, 1.3, 0.8), line(pen().M(cx + (m + 2.4) * k, my + 2.6 + (m + 2) * skew * k).L(cx + (m + 4.6) * k, my + 6.4 + (m + 4) * skew * k).d, ink, 1.3, 0.8));
  }
  out.push(line(pen().M(cx - m * 0.36, my + 9.2).Q(cx, my + 10.2, cx + m * 0.36, my + 9.2).d, r.skinLine, 1.2, 0.4));
  return out;
}

// ------------------------------------------------------------------ the years
function ageLines(r: Rig): Node[] {
  const { cx, age, noseY: ny, mouthY: my, eyeY: ey, eyeH: h, eyeW: w } = r, ink = r.skinLine, out: Node[] = [];
  if (age.laugh > 0.04) for (const s of [-1, 1] as const)
    out.push(line(pen().M(cx + s * 8.8, ny - 1.8).Q(cx + s * 15.2, ny + 7, cx + s * (r.mouthW + 7.4), my + 2.8 + age.sag * 3).d, ink, 1.15 + age.elder * 0.3, age.laugh * 0.72));
  for (const s of [-1, 1] as const) {
    const ex = cx + s * r.eyeDX;
    if (age.bags > 0.04) out.push(line(pen().M(ex - s * 9.5, ey + h + 5.2).Q(ex, ey + h + 8.6, ex + s * 10.5, ey + h + 4.4).d, ink, 1.05, age.bags * 0.5));
    if (age.elder > 0.3) out.push(line(pen().M(ex - s * 7, ey + h + 9.6).Q(ex + s * 1, ey + h + 12.4, ex + s * 9, ey + h + 9).d, ink, 0.95, (age.elder - 0.3) * 0.55));
    if (age.crow > 0.04) for (const [dy, len] of [[-3.5, 4.5], [0.6, 5.5], [4.4, 4]] as const)
      out.push(line(pen().M(ex + s * (w + 3.4), ey + dy * 0.5 - 1).L(ex + s * (w + 3.4 + len), ey + dy * 1.25 - 1.4).d, r.skinLine, 0.85, age.crow * 0.55));
  }
  if (age.frown > 0.04) for (const s of [-1, 1] as const)
    out.push(line(pen().M(cx + s * 3.6, r.browY - 3.4).Q(cx + s * 2.2, r.browY + 1.4, cx + s * 3.9, r.browY + 5.4).d, ink, 1.05, age.frown * 0.6));
  if (age.forehead > 0.04) {
    const rows: Node[] = [];
    [0, 1, 2].forEach((i) => { const y = r.browY - 13 - i * 7.5, half = 23 - i * 3.5; rows.push(line(pen().M(cx - half, y + 0.8).Q(cx - half * 0.2, y - 2.4, cx + half, y + 0.4).d, ink, 1, age.forehead * (0.5 - i * 0.08))); });
    out.push(clipTo(r.headPath, rows));
  }
  return out;
}

// ------------------------------------------------------------------ a man's beard
/** The beard a man wears at this age: a boy has none; a man who will wear an elder's long beard keeps a tuft on his chin from his middle years. */
export function beardOf(r: Rig): { id: string; long: number } {
  if (!r.man || r.age.age < 20) return { id: 'none', long: 0 };
  const long = r.dna.elder === 'beard' ? smoothstep(52, 80, r.age.age) : 0;
  return { id: r.dna.beard === 'none' && r.dna.elder === 'beard' && r.age.age >= 38 ? 'goatee' : r.dna.beard, long };
}
/**
 * Where a full beard grows on this face: from the hair at each temple down before the ear, broad over the lower cheek,
 * sweeping in at the mouth to meet the moustache under the nose. The lips keep a slim slit of skin. (A clip: the beard
 * is the face's own shape inside it.)
 */
function beardZone(r: Rig): { zone: string; edge: string } {
  const { cx, mouthY: my, mouthW: m, cheekW: cw, eyeY } = r;
  const P0: Pt = [cw - 9, eyeY + 3], C: Pt = [cw - 20, my - 4], P2: Pt = [m + 9, my - 6.5], side: Pt[] = [[cw + 9, eyeY - 8]], N = 6;
  for (let i = 0; i <= N; i++) { const t = i / N, u = 1 - t; side.push([u * u * P0[0] + 2 * u * t * C[0] + t * t * P2[0], u * u * P0[1] + 2 * u * t * C[1] + t * t * P2[1]]); }
  side.push([m + 3, my - 9.6], [3, my - 10.8]);
  const pts: Pt[] = [...side.map((q): Pt => [cx - q[0], q[1]]), [cx, my - 10], ...side.slice().reverse().map((q): Pt => [cx + q[0], q[1]])];
  const edge = spline(pts, false, 0.8), lips = ellipse(cx, my + 1, m * 0.9, 2.1);
  return { zone: `${edge}L${cx + cw + 30} ${eyeY - 8}L${cx + cw + 30} 344L${cx - cw - 30} 344L${cx - cw - 30} ${eyeY - 8}Z${lips}`, edge };
}

/** A shaved jaw's shadow: fine flecks scattered over the lip, the chin and the jaw, each a short stroke (drawn under the mouth). */
function stubble(r: Rig): Node[] {
  const b = beardOf(r);
  if (b.id !== 'stubble' || b.long > 0.03) return [];
  const { cx, mouthY: my, mouthW: m, chinY, jawW } = r, d = r.dice('stubble'), c = mix(r.hair, r.skinLine, 0.35), k: Node[] = [];
  for (let i = 0; i < 46; i++) {
    const lip = i < 8, x = lip ? d.range(-m - 3, m + 3) : d.range(-jawW - 2, jawW + 2), y = lip ? d.range(my - 9.5, my - 5.5) : d.range(my - 6 + (1 - Math.abs(x) / (jawW + 2)) * 13, chinY - 1.5);
    const l = d.range(1.3, 2.1), a = d.range(-0.5, 0.5);
    k.push(line(pen().M(cx + x, y).L(cx + x + Math.sin(a) * l, y + Math.cos(a) * l).d, c, 0.95, 0.5));
  }
  return [clipTo(r.headPath, k)];
}
function beard(r: Rig): Node[] {
  const { id, long } = beardOf(r);
  if (id === 'none' || id === 'stubble') { if (long <= 0.03) return []; }
  const { cx, mouthY: my, mouthW: m, chinY, jawW, jawY, cheekW: cw } = r, out: Node[] = [];
  // (a beard is a shade darker than the hair of the head)
  const tone = mix(r.hair, r.hairLine, 0.25), dark = mix(r.hairShade, r.hairLine, 0.25), ink = r.hairLine, d = r.dice('beard');
  const top = my + 8.5;
  /** The moustache: two wings close under the nose, clear of the lips, thick at the middle and drawn out to a point. */
  const tash = (droop: number, len: number, th: number, col = tone): Node[] => ([-1, 1] as const).map((s) =>
    inked(taper(arc([cx + s * 1.1, my - 9.6], [cx + s * (m * 0.9 + len + 2), my - 6.6 + droop], s * (1.3 + droop * 0.25), 7), (t) => th * (1 - Math.pow(t, 1.5)) * (0.85 + 0.3 * Math.sin(t * Math.PI * 0.7)) + 0.3), col, ink, 0.8));
  /** What is drawn inside any beard: its far side in shade, and a few strands. */
  const inside = (): Node[] => {
    const k: Node[] = [fill(poly([[cx + 5, my - 16], [cx + cw + 14, my - 34], [cx + cw + 14, chinY + 16], [cx + 8, chinY + 16]], true), dark, 0.9)];
    for (const x of [-0.74, -0.5, -0.26, 0.24, 0.5, 0.76]) k.push(line(pen().M(cx + x * jawW, jawY - 9 + Math.abs(x) * 3).Q(cx + x * jawW * 0.96, chinY - 7, cx + x * jawW * 0.82, chinY + 2).d, x < 0 ? r.hairLight : ink, 1, x < 0 ? 0.4 : 0.45));
    return k;
  };
  /**
   * Hair that grows from the face itself: the head's own outline, grown `thick` outwards, wherever it lies inside
   * `zone`, with its upper edge inked along `edge`. So it follows this jaw exactly and is one shape with one outline.
   */
  const grown = (zone: string, thick: number, edge: string): Node[] => [
    clipTo(zone, [line(r.headPath, ink, thick * 2 + 2.8), fill(r.headPath, tone), line(r.headPath, tone, thick * 2), clipTo(r.headPath, inside())]),
    clipTo(r.headPath, [line(edge, ink, 1.2, 0.85)]),
  ];
  /** Tufts at the chin, drawn before the beard so they are its lower edge. */
  const tufts = (xs: number[], deep: number): Node[] => xs.map((x) => inked(poly([[cx + x - 4.2, chinY - 1], [cx + x + d.range(-1.2, 1.2), chinY + deep - Math.abs(x) * 0.22], [cx + x + 4.2, chinY - 1]], true), x > 2 ? dark : tone, ink, 1.4));
  /** Tufts standing out from the jaw all the way down it: a beard's edge is hair, never a smooth line. */
  const jawTufts = (): Node[] => {
    const W = r.widthAt, k: Node[] = [];
    for (const s of [-1, 1] as const) for (const t of [0.6, 0.8]) {
      const y = r.cheekY + (chinY - r.cheekY) * t, dw = W(y + 3) - W(y - 3), n = Math.hypot(6, dw), nx = 6 / n, ny = -dw / n;
      k.push(inked(poly([[cx + s * (W(y - 4.5) - 1.5), y - 4.5], [cx + s * (W(y) + nx * 5.2), y + ny * 5.2 + 1.5], [cx + s * (W(y + 4.5) - 1.5), y + 4.5]], true), s > 0 ? dark : tone, ink, 1.4));
    }
    return k;
  };
  if (long > 0.03) {
    // (the long beard of an elder: full along the jaw, and from the chin it grows down over the collar, a little longer every year)
    const drop = lerp(12, 72, long), sway = d.range(-2.5, 2.5), w0 = jawW * 0.84, yt = chinY + drop, z = beardZone(r);
    const fall = spline([[cx - w0, jawY], [cx + w0, jawY], [cx + w0 * 0.92, chinY + drop * 0.3], [cx + w0 * 0.5 + sway, chinY + drop * 0.72], [cx + 3.5 + sway * 1.3, yt - 3], [cx + sway * 1.5, yt + 2], [cx - 3.5 + sway * 1.3, yt - 3], [cx - w0 * 0.5 + sway, chinY + drop * 0.72], [cx - w0 * 0.92, chinY + drop * 0.3]], true, 0.7);
    const locks: Node[] = [fill(poly([[cx + 4, jawY], [cx + w0 + 8, jawY], [cx + w0 + 8, yt + 6], [cx + 5 + sway, yt + 6]], true), dark, 0.9)];
    for (const x of [-0.5, -0.18, 0.2, 0.52]) locks.push(line(pen().M(cx + x * w0, chinY - 2).Q(cx + x * w0 * 0.9 + sway * 0.5, chinY + drop * 0.5, cx + x * w0 * 0.3 + sway * 1.2, yt - 7).d, x < 0 ? r.hairLight : ink, 1, x < 0 ? 0.4 : 0.5));
    // (the fall's outline first, then the jaw's beard, then the fall's own colour over the join: the two are one beard)
    out.push(clipTo(z.zone, [line(fall, ink, 3.2)]), ...jawTufts(), ...grown(z.zone, 3, z.edge), clipTo(z.zone, [fill(fall, tone), clipTo(fall, locks)]));
    out.push(...tash(lerp(3, 12, long), lerp(3, 6, long), 2.9));
    return out;
  }
  if (id === 'moustache' || id === 'goatee') out.push(...tash(0.5, 0, 2.9));
  if (id === 'goatee') {
    // (a pointed beard on the chin: broad under the lip, drawn in to a point just past the chin's end)
    const w = Math.min(9, r.chinW * 0.7 + 3), u = m * 0.55 + 2, ty = my + 6.8, tip = chinY + 4.5;
    const g = pen().M(cx - u, ty).Q(cx, ty - 1.6, cx + u, ty).C(cx + w + 1, ty + 5, cx + w, chinY - 3, cx + w * 0.5, chinY + 1).L(cx, tip).L(cx - w * 0.5, chinY + 1).C(cx - w, chinY - 3, cx - w - 1, ty + 5, cx - u, ty).Z().d;
    out.push(inked(g, tone, ink, 0.9), clipTo(g, [line(pen().M(cx - w * 0.45, ty + 3).Q(cx - w * 0.5, chinY - 4, cx - 1.5, tip - 3).d, r.hairLight, 1, 0.4)]));
  }
  if (id === 'full') { const z = beardZone(r); 
    // (it grows past the chin: one full rounded shape under the jaw, its far side in shade)
    const under = spline([[cx - jawW * 0.92, jawY + 1], [cx - r.chinW - 5, chinY + 3.5], [cx + d.range(-1.5, 1.5), chinY + 7.5], [cx + r.chinW + 5, chinY + 3.5], [cx + jawW * 0.92, jawY + 1], [cx, jawY - 6]], true, 1);
    out.push(inked(under, tone, ink, 1.5), clipTo(under, [fill(rect(cx + 4, 0, 200, 400), dark, 0.9)]), ...grown(z.zone, 2.6, z.edge), ...tash(3.2, 6, 3.3, mix(tone, r.hairLight, 0.3))); }
  return out;
}

// ------------------------------------------------------------------ the signs of a mood
function cues(r: Rig, mood: Mood): Node[] {
  const { cx, eyeY: ey } = r, out: Node[] = [];
  const cheeks = (strength: number) => { for (const s of [-1, 1] as const) out.push(glow(cx + s * (r.eyeDX + 5), ey + 25, 17, 9.5, '#f0606a', strength)); };
  const hatch = () => {
    for (const s of [-1, 1] as const) for (let i = -1; i <= 1; i++) { const x = cx + s * (r.eyeDX + 5) + i * 5; out.push(line(pen().M(x + 2, ey + 21).L(x - 2, ey + 28).d, '#d9505c', 1.25, 0.75)); }
  };
  if (mood === 'pleased') cheeks(0.3);
  if (mood === 'flustered') { cheeks(0.55); hatch(); }
  if (mood === 'grieving') {
    for (const s of [-1, 1] as const) {
      // (a tear welling at the lid, and the track of those before it down the cheek)
      const x = cx + s * (r.eyeDX + 2), y = ey + r.eyeH * 0.95;
      const track: Pt[] = [[x, y], [x + s * 2.6, y + 10], [x + s * 6, y + 22], [x + s * 6.4, y + 33], [x + s * 4.4, y + 42]];
      out.push(line(spline(track), '#eaf6ff', 2.6, 0.9), line(spline(track.map((q): Pt => [q[0] + s * 1.5, q[1]])), '#6a9ad0', 0.8, 0.7), ...drop(x + s * 4.2, y + 45, 2.5));
      out.push(fill(ellipse(x - s * 5, y - 0.6, 5.6, 1.8), '#eaf6ff', 0.85), line(pen().M(x - s * 11, y + 0.6).Q(x - s * 4, y + 2.4, x + s * 2, y + 0.4).d, '#6a9ad0', 0.8, 0.7));
    }
    cheeks(0.2);
  }
  if (mood === 'hurt') cheeks(0.14);
  return out;
}
/** The signs of a mood that float beside the head, as an anime face lets them: the vein of anger, a bead of cold sweat, a smug glint. */
function floating(r: Rig, mood: Mood): Node[] {
  const { cx, eyeY: ey, hw } = r, out: Node[] = [];
  // (a hood or a helm is wider than the head: the signs stand clear of it)
  const wide = r.s.headgearId === 'hood_up' ? 17 : r.s.headgearId === 'guard_helm' ? 11 : 0;
  if (mood === 'flustered') out.push(...drop(cx + hw + wide + 18, ey - 18, 4.6, 0.2));
  if (mood === 'angry') {
    const x = cx + hw + wide + 21, y = ey - 26, c = '#d0222e';
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) out.push(line(pen().M(x + sx * 2.4, y + sy * 8.4).Q(x + sx * 2.6, y + sy * 2.6, x + sx * 8.4, y + sy * 2.4).d, c, 2.7));
  }
  if (mood === 'afraid') out.push(...drop(cx - hw - wide - 18, ey - 14, 4.6), ...drop(cx - hw - wide - 26, ey + 3, 3));
  if (mood === 'hurt') out.push(...drop(cx - hw - wide - 18, ey - 12, 4, -0.2));
  if (mood === 'smug') out.push(glint(cx + hw + wide + 21, ey - 24, 7.5, '#fff6c8'), glint(cx + hw + wide + 31, ey - 10, 3.4, '#fff6c8'));
  return out;
}

const browLift = (mood: Mood, s: -1 | 1): number => (mood === 'smug' ? (s === 1 ? 6 : -1) : 0);
/** The features, in the mood the state gives. */
export function buildFace(r: Rig): Node[] {
  const mood = r.s.mood, look = LOOKS[mood] ?? LOOKS.calm, out: Node[] = [];
  out.push(...stubble(r), ...ageLines(r), ...nose(r), ...beard(r), ...mouth(r, look.mouth));
  // (someone hurt screws both eyes shut)
  for (const s of [-1, 1] as const) out.push(...eye(r, s, look, mood === 'hurt' ? 'wince' : r.bruise === s ? 'swollen' : ''));
  for (const s of [-1, 1] as const) out.push(inked(brow(r, s, look, browLift(mood, s)), r.brow, mix(r.hairLine, r.brow, 0.4), 0.7));
  out.push(...cues(r, mood));
  return out;
}
/** What shows through, or floats over, hair that falls across the face: the brows (as an anime face draws them) and the floating signs of the mood. `brows`: false when no hair covers them. */
export function buildOverHair(r: Rig, brows = true): Node[] {
  const mood = r.s.mood, look = LOOKS[mood] ?? LOOKS.calm, out: Node[] = [];
  if (brows) for (const s of [-1, 1] as const) out.push(clipTo(rect(r.cx - r.eyeDX - r.eyeW * 0.8, 0, (r.eyeDX + r.eyeW * 0.8) * 2, 340), [...(luma(r.hair) < 0.3 ? [line(brow(r, s, look, browLift(mood, s)), r.hairLight, 1.5, 0.5)] : []), fill(brow(r, s, look, browLift(mood, s)), r.brow, luma(r.hair) > 0.55 ? 0.45 : 0.9)]));
  out.push(...floating(r, mood));
  return out;
}
