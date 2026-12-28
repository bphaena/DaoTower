// LAYERS 2 AND 9: THE HAIR. Behind the head: the mass of it (long, bobbed, tied up, wild). In front: the cap over the
// skull, the fringe cut into locks, the locks beside the ears, and the band of light across the crown that every
// anime head of hair has. Age greys it from the temples in, thins it and draws the hairline back; none of that
// changes how the person wears it.

import { clamp, lerp, mix, shade } from '../color';
import { clipTo, ellipse, fill, glow, inked, line, pen, poly, spline, taper, type Node, type Pt } from '../display';
import { bez } from './bits';
import type { Rig } from '../rig';
import type { HairBackId } from '../types';

export interface Hair {
  /** Behind the head and shoulders. */
  back: Node[];
  /** Over the face's edge: the cap, the fringe, the side locks, and anything that falls over a shoulder. */
  front: Node[];
  /** The outline of what hangs over the forehead (for the shadow it throws on the face), or ''. */
  fringe: string;
}
/** What a hat or a hood does to the hair under it: `top` hides a knot or buns on the crown; `all` hides everything but the fringe and side locks; `flat` presses the crown down. */
export interface HairCover { top?: boolean; all?: boolean; flat?: boolean }

interface Tuft { tip?: Pt; end: Pt }

/** The fringe as a run of locks from the right temple to the left: each ends at a notch, most have a tip that hangs below it. */
function fringeTufts(r: Rig, half: number, hairTop: number, yr: number): Tuft[] {
  const { cx, eyeY, browY, dna, age } = r, d = r.dice('fringe'), X = (u: number) => cx + u * half;
  const yH = (u: number) => hairTop + (yr - hairTop) * u * u;
  const thin = clamp(dna.recede * age.elder * 0.75);
  /** A tip, drawn back toward the hairline as the hair thins. */
  const T = (u: number, y: number): Pt => [X(u), lerp(y, yH(clamp(u, -1, 1)) + 3, thin)];
  const N = (u: number, y: number): Pt => [X(u), lerp(y, yH(clamp(u, -1, 1)), thin)];
  const out: Tuft[] = [];
  const side = dna.part >= 0 ? 1 : -1;
  /** A list made for a parting on the right, turned to one on the left. */
  const flip = (list: Tuft[]): Tuft[] => {
    const m = (q: Pt): Pt => [2 * cx - q[0], q[1]];
    const starts: Pt[] = [[X(1), yr], ...list.map((t) => t.end)];
    return list.map((_, i) => { const t = list[list.length - 1 - i]; return { ...(t.tip ? { tip: m(t.tip) } : {}), end: m(starts[list.length - 1 - i]) }; });
  };
  switch (dna.bangs) {
    case 'full_fringe': {
      const n = 7 + d.int(0, 2), low = browY + 1.5;
      for (let i = 0; i < n; i++) {
        const u0 = 1 - (2 * i) / n, u1 = 1 - (2 * (i + 1)) / n, um = (u0 + u1) / 2, edge = Math.pow(Math.abs(um), 3) * 7;
        const tipY = low + d.range(-2.2, 2.2) + edge;
        out.push({ tip: T(um * 0.96 + d.range(-0.03, 0.03), tipY), end: i === n - 1 ? [X(-1), yr] : N(u1, tipY - d.range(4.5, 8.5)) });
      }
      break;
    }
    case 'parted_center': {
      const u0 = dna.part * 0.2;
      const rows: [number, number][] = [[1.0, eyeY - 9], [0.76, eyeY - 19 + d.range(-2, 2)], [0.46, eyeY - 31 + d.range(-2, 2)]];
      rows.forEach(([u, y], i) => { const nu = i < 2 ? (u + rows[i + 1][0]) / 2 + 0.05 : u0; out.push({ tip: T(u, y), end: i < 2 ? N(nu, Math.min(y, rows[i + 1][1]) - 9) : [X(u0), hairTop] }); });
      [...rows].reverse().forEach(([u, y], i) => { const k = 2 - i, last = k === 0; out.push({ tip: T(-u, y + d.range(-1.5, 1.5)), end: last ? [X(-1), yr] : N(-(u + rows[k - 1][0]) / 2 - 0.05, Math.min(y, rows[k - 1][1]) - 9) }); });
      break;
    }
    case 'side_swept': {
      // (made for a parting on the right of the picture; turned over for one on the left)
      const part = 0.58 + d.range(-0.08, 0.08), list: Tuft[] = [];
      list.push({ tip: T(0.97, eyeY - 13), end: [X(part), hairTop + 4] });
      const tips: [number, number][] = [[0.14, browY - 11], [-0.3, browY - 4], [-0.66, browY + 3], [-0.99, eyeY - 9]];
      tips.forEach(([u, y], i) => { const tipY = y + d.range(-2, 2); list.push({ tip: T(u - 0.05, tipY), end: i === tips.length - 1 ? [X(-1), yr] : N(u - 0.17, tipY - d.range(6, 10)) }); });
      out.push(...(side > 0 ? list : flip(list)));
      break;
    }
    case 'spiky': {
      const n = 6 + d.int(0, 1);
      let u = 1;
      for (let i = 0; i < n; i++) {
        const wdt = (2 / n) * d.range(0.75, 1.25), u1 = i === n - 1 ? -1 : Math.max(-0.95, u - wdt), um = (u + u1) / 2;
        out.push({ tip: T(um + d.range(-0.12, 0.12), d.range(browY - 13, eyeY - 9) + Math.pow(Math.abs(um), 2) * 4), end: i === n - 1 ? [X(-1), yr] : N(u1, yH(u1) + d.range(5, 13)) });
        u = u1;
      }
      break;
    }
    case 'wispy': {
      const us = [0.94, 0.5 + d.range(-0.08, 0.08), 0.06 + d.range(-0.1, 0.1), -0.42 + d.range(-0.08, 0.08), -0.94];
      us.forEach((um, i) => {
        const a = Math.min(1, um + 0.11), b = Math.max(-1, um - 0.11), last = i === us.length - 1;
        if (i > 0) out.push({ end: [X(a), yH(a) + 2] });
        out.push({ tip: T(um + d.range(-0.05, 0.05), i === 0 || last ? eyeY - 11 : d.range(browY - 7, browY + 3)), end: last ? [X(-1), yr] : [X(b), yH(b) + 2] });
      });
      break;
    }
    default: {
      // slicked back, cropped: no fringe, only the hairline, with a point at its middle
      const peak = dna.bangs === 'cropped' ? 2 : 5 + dna.part * 1.5;
      for (const [u, dy] of [[0.66, 2], [0.3, -1.5], [0, peak], [-0.3, -1.5], [-0.66, 2], [-1, 0]] as const) out.push({ end: u === -1 ? [X(-1), yr] : [X(u), yH(u) * 0.35 + hairTop * 0.65 + dy] });
    }
  }
  return out;
}

/** How high the hair stands over the skull. */
function volumeOf(r: Rig, cover: HairCover): number {
  return r.dna.bangs === 'cropped' ? 4.5 : Math.max(5, 11.5 + r.dna.hairVolume * 3 - r.dna.recede * r.age.elder * 4 - r.age.elder * 2.5 - (cover.flat ? 4 : 0));
}
/** The highest point of the hair (where a knot, a pin or a crown sits). */
export function crownOf(r: Rig, cover: HairCover = {}): Pt {
  return [r.cx + r.dna.part * 5, r.top - volumeOf(r, cover)];
}

/** The hair of a person, as his age leaves it. */
export function buildHair(r: Rig, cover: HairCover = {}): Hair {
  const { cx, top, hw, eyeY, chinY, jawY, dna, age, man } = r;
  const cropped = dna.bangs === 'cropped';
  const vol = volumeOf(r, cover);
  /** The crown's highest point: a little to the side the hair is parted on. */
  const ax = cx + dna.part * 5;
  const side = cropped ? 2.5 : 6 + dna.hairVolume * 1.6 - age.elder * 1;
  const ink = r.hairLine, half = hw - 8, yr = eyeY - 26;
  const hairTop = top + 20 - (man ? 1 : 0) + dna.recede * age.elder * 11 - age.youth * 1;
  const X = (s: number, x: number) => cx + s * x;

  // ---------------------------------------------------------------- in front
  const tufts = fringeTufts(r, half, hairTop, yr);
  const lockStyle = cover.all && dna.hairFront === 'bare' ? 'bare' : dna.hairFront;
  const lockD = r.dice('locks');
  const tipOf = (s: number): Pt => lockStyle === 'bare' ? [X(s, hw - 1), eyeY - 9] : lockStyle === 'short' ? [X(s, hw - 7), eyeY + 21 + lockD.range(-2, 2)]
    : lockStyle === 'jaw' ? [X(s, hw - 5), jawY + 5 + lockD.range(-3, 3)] : [X(s, hw - 2), chinY + 18 + lockD.range(-5, 5)];
  const tipR = tipOf(1), tipL = tipOf(-1);
  const d = pen();
  // (up the left side, over the crown, down the right)
  const outer = (s: 1 | -1, tip: Pt, down: boolean) => {
    const A1: Pt = [X(s, hw + side), eyeY - 24];
    const c: [Pt, Pt] = lockStyle === 'bare' ? [[X(s, hw + side), eyeY - 15], [X(s, hw + side - 1), eyeY - 11]]
      : lockStyle === 'short' ? [[X(s, hw + side), eyeY - 10], [X(s, hw + side - 3), eyeY + 10]]
      : lockStyle === 'jaw' ? [[X(s, hw + side + 2), eyeY], [X(s, hw + side + 2), eyeY + 27]]
      : [[X(s, hw + side + 3), eyeY + 12], [X(s, hw + side + 5), chinY - 8]];
    if (down) d.C(c[0][0], c[0][1], c[1][0], c[1][1], tip[0], tip[1]);
    else d.C(c[1][0], c[1][1], c[0][0], c[0][1], A1[0], A1[1]);
  };
  const inner = (s: 1 | -1, tip: Pt, up: boolean) => {
    const Ht: Pt = [X(s, half), yr];
    const c: [Pt, Pt] = lockStyle === 'bare' ? [[X(s, hw - 4), eyeY - 14], [X(s, hw - 7), eyeY - 20]]
      : lockStyle === 'short' ? [[X(s, hw - 10), eyeY + 6], [X(s, hw - 11), eyeY - 10]]
      : lockStyle === 'jaw' ? [[X(s, hw - 13), eyeY + 22], [X(s, hw - 14), eyeY - 4]]
      : [[X(s, hw - 12), chinY - 6], [X(s, hw - 14), eyeY + 8]];
    if (up) d.C(c[0][0], c[0][1], c[1][0], c[1][1], Ht[0], Ht[1]);
    else d.C(c[1][0], c[1][1], c[0][0], c[0][1], tip[0], tip[1]);
  };
  d.M(tipL[0], tipL[1]);
  outer(-1, tipL, false);
  d.C(X(-1, hw + side), top + 6, X(-1, (hw + side) * 0.62), top - vol, ax, top - vol).C(X(1, (hw + side) * 0.62), top - vol, X(1, hw + side), top + 6, X(1, hw + side), eyeY - 24);
  outer(1, tipR, true);
  inner(1, tipR, true);
  // (the fringe, lock by lock, right to left)
  const fr = pen().M(X(1, half), yr);
  let at: Pt = [X(1, half), yr];
  const notches: Pt[] = [];
  for (const t of tufts) {
    for (const q of [d, fr]) {
      if (t.tip) q.Q(at[0] + (t.tip[0] - at[0]) * 0.12, at[1] + (t.tip[1] - at[1]) * 0.82, t.tip[0], t.tip[1]).Q(t.end[0] + (t.tip[0] - t.end[0]) * 0.28, t.end[1] + (t.tip[1] - t.end[1]) * 0.62, t.end[0], t.end[1]);
      else q.Q((at[0] + t.end[0]) / 2, (at[1] + t.end[1]) / 2 - 1.5, t.end[0], t.end[1]);
    }
    if (t.tip) notches.push(t.end);
    at = t.end;
  }
  inner(-1, tipL, false);
  const cap = d.Z().d;
  const fringe = tufts.some((t) => t.tip) || !cropped ? fr.L(X(-1, half + 6), top - 30).L(X(1, half + 6), top - 30).Z().d : '';

  const inside: Node[] = [];
  // (the far side in shade)
  inside.push(fill(poly([[cx + hw * 0.4, top - vol - 6], [cx + hw * 0.62, top + 20], [cx + hw * 0.76, eyeY - 30], [cx + hw - 17, eyeY - 2], [cx + hw - 19, 330], [cx + hw + 60, 330], [cx + hw + 60, top - vol - 6]], true), r.hairShade));
  // (the near lock's inner edge, in shade too)
  if (lockStyle !== 'bare' && lockStyle !== 'short') inside.push(fill(poly([[cx - hw + 15, eyeY - 14], [cx - hw + 5, eyeY + 12], [cx - hw + 7, 330], [cx - hw + 20, 330]], true), r.hairShade, 0.75));
  // (the temples go grey first: a wedge of silver from the ear up into the hair)
  const streak = age.temples * (1 - age.grey);
  if (streak > 0.05 && !cropped) for (const s of [-1, 1] as const) {
    // (strand by strand, each thin at both ends, lying the way the hair lies)
    const op = clamp(streak * 1.6) * 0.9;
    // (one soft patch of greyed hair at the temple, wide at the ear and thinning up into the hair: a change of tone, not a line)
    inside.push(glow(X(s, hw + 3), eyeY - 6, 16, 54, mix(r.hair, r.silver, 0.85), op * 0.62));
    for (let i = 0; i < 4; i++) inside.push(line(pen().M(X(s, hw - 8 + i * 4), eyeY + 14 - i * 3).Q(X(s, hw - 6 + i * 4), eyeY - 14, X(s, hw - 11 + i * 4.5), eyeY - 38 + i * 3 + (i % 2) * 7).d, mix(r.hair, r.silver, 0.6), 1, op * 0.4));
  }
  // (the band of light across the crown: jagged, broken once; no two heads carry it quite alike)
  if (!cropped) {
    const hd = r.dice('shine'), upper: Pt[] = [], lower: Pt[] = [];
    const yc = top + (eyeY - top) * (0.2 + hd.range(-0.03, 0.05)) + (cover.flat ? 3 : 0);
    const from = -0.86 + hd.range(0, 0.12), to = 0.5 + hd.range(-0.1, 0.14), n = 11 + hd.int(0, 4), gap = 3 + hd.int(0, n - 6), amp = hd.range(0.8, 1.25);
    const bands: Pt[][] = [];
    for (let i = 0; i <= n; i++) {
      const u = lerp(from, to, i / n), x = cx + u * hw, y = yc + u * u * 17, taperK = Math.min(1, (i + 0.6) / 2.2, (n - i + 0.6) / 2.2) * amp;
      if (i === gap) { if (upper.length > 1) bands.push([...upper, ...lower.reverse()]); upper.length = 0; lower.length = 0; continue; }
      upper.push([x, y - (i % 2 ? 4.6 : 2) * taperK]);
      lower.push([x, y + (i % 2 ? 1.6 : 5.4) * taperK]);
    }
    if (upper.length > 1) bands.push([...upper, ...lower.reverse()]);
    for (const b of bands) inside.push(fill(poly(b, true), r.hairLight, 0.78));
  }
  // (where one lock leaves another)
  const crown: Pt = [cx + dna.part * half * 0.3, top - vol + 6];
  for (const q of notches) {
    const k = 0.42 + ((q[0] * 7) % 5) * 0.03;
    inside.push(line(pen().M(q[0], q[1]).Q(q[0] + (crown[0] - q[0]) * 0.2, q[1] + (crown[1] - q[1]) * 0.55, q[0] + (crown[0] - q[0]) * k, q[1] + (crown[1] - q[1]) * (k + 0.3)).d, ink, 1.1, 0.55));
  }
  if (dna.bangs === 'slicked_back' || cropped) for (const u of [-0.6, -0.25, 0.12, 0.48]) inside.push(line(pen().M(cx + u * half, hairTop + 3).Q(cx + u * half * 0.9, top + 4, cx + u * half * 0.6, top - vol + 5).d, ink, 1, 0.4));
  const front: Node[] = [fill(cap, r.hair), clipTo(cap, inside), line(cap, ink, 2)];

  // ---------------------------------------------------------------- behind
  const back: Node[] = [];
  // (an old woman gathers long hair into one plait over the shoulder)
  const braid = dna.elder === 'braid' && age.elder > 0.35 && (dna.hairBack === 'long_straight' || dna.hairBack === 'long_wavy' || dna.hairBack === 'low_tail' || dna.hairBack === 'ponytail');
  let style: HairBackId = dna.hairBack;
  if (braid) style = 'low_tail';
  if (cropped) style = 'short';
  const massFill = mix(r.hair, r.hairShade, 0.6), deep = mix(r.hair, r.hairShade, 1.12);
  /** A mass of hair behind the head: darker where it lies under the jaw and behind the neck. */
  const mass = (path: string, strands: Node[] = []) => {
    back.push(fill(path, massFill), clipTo(path, [
      fill(spline([[cx - r.jawW - 10, jawY - 14], [cx + r.jawW + 10, jawY - 14], [cx + r.neckW + 20, 332], [cx - r.neckW - 20, 332]], true, 0.5), deep, 0.7),
      // (a few strands where it lies behind the neck, so it reads as hair and not as a hole)
      ...([-1, 1] as const).flatMap((s) => [0, 1].map((k) => line(pen().M(cx + s * (r.neckW + 5 + k * 8), jawY + 4).Q(cx + s * (r.neckW + 9 + k * 9), chinY + 30, cx + s * (r.neckW + 6 + k * 11), 332).d, k ? ink : r.hairLight, 1.1, k ? 0.4 : 0.3))),
      ...strands]), line(path, ink, 2));
  };
  /** The same outline on both sides: `half` is the left side, as distances left of the middle, top to bottom. */
  const both = (half0: Pt[], k = 0.8): string => { const half: Pt[] = [[hw - 14, eyeY - 52], ...half0]; return spline([...half.map((q): Pt => [cx - q[0], q[1]]), ...half.map((q): Pt => [cx + q[0], q[1]]).reverse()], true, k); };
  if (!cover.all) {
    const long = style === 'long_straight' || style === 'long_wavy' || style === 'half_up';
    if (long) {
      const wavy = style === 'long_wavy', flare = 8 + dna.hairVolume * 3, L: Pt[] = [], R: Pt[] = [];
      L.push([cx - hw + 14, eyeY - 54]); R.push([cx + hw - 14, eyeY - 54]);
      for (let i = 0; i <= 9; i++) {
        const t = i / 9, y = lerp(eyeY - 34, 332, t), wv = wavy ? Math.sin(t * 6.5 + dna.part * 3) * 4.5 * Math.min(1, t * 3) : 0;
        const x = hw + side - 2.5 + Math.sin(Math.min(1, t * 1.5) * Math.PI * 0.5) * (12.5 + flare * t);
        L.push([cx - x - wv, y]); R.push([cx + x + wv * 0.8, y]);
      }
      const strands: Node[] = [];
      for (const s of [-1, 1] as const) for (const k of [0.3, 0.62]) strands.push(line(spline((s < 0 ? L : R).slice(4).map((q): Pt => [q[0] - s * (5 + k * 15), q[1]])), ink, 1, 0.45));
      for (const s of [-1, 1] as const) strands.push(line(spline((s < 0 ? L : R).slice(3, 9).map((q): Pt => [q[0] - s * 3.5, q[1]])), r.hairLight, 1.4, 0.35));
      mass(spline([...L, ...R.reverse()], true, 0.9), strands);
    } else if (style === 'bob') {
      const b = chinY + 12 + dna.hairVolume * 4;
      const path = both([[hw + side - 2, eyeY - 30], [hw + side + 7, eyeY + 12], [hw + 10, b - 14], [hw + 3, b - 1], [hw - 12, b + 2], [hw - 30, b - 3]], 0.8);
      mass(path, ([-1, 1] as const).map((s) => line(pen().M(cx + s * (hw + 1), eyeY + 6).Q(cx + s * (hw + 3), b - 22, cx + s * (hw - 7), b - 6).d, ink, 1, 0.45)));
    } else if (style === 'wild') {
      // (a mane: locks thrown out and down on both sides, no two alike)
      const wd = r.dice('wild');
      // (three heavy locks a side, each swept out and down to a soft point)
      const sideOf = (s: 1 | -1): Pt[] => {
        const pts: Pt[] = [[cx + s * (hw - 14), eyeY - 54], [cx + s * (hw + side - 2), eyeY - 34]];
        [eyeY - 4, eyeY + 28, chinY + 6].forEach((y, i) => {
          const reach = [7, 9, 5][i] + wd.range(-1.5, 2.5), yy = y + wd.range(-3, 3);
          pts.push([cx + s * (hw + side + reach * 0.7), yy - 12], [cx + s * (hw + side + reach), yy + 4], [cx + s * (hw + side + 1 - i * 5), yy + 13]);
        });
        return pts;
      };
      const Lp = sideOf(-1), Rp = sideOf(1);
      mass(spline([...Lp, [cx - hw + 24, chinY + 22], [cx + hw - 24, chinY + 22], ...Rp.reverse()], true, 0.72));
    } else if (style === 'short') {
      // (cut short: tufts at the nape, seen under the ears)
      // (short at the back: nothing of it shows below the ears)
      mass(both([[hw + side - 2, eyeY - 28], [hw - 1, eyeY + 2], [hw - 6, eyeY + 17], [hw - 20, eyeY + 26]]));
    } else if (style === 'low_tail') {
      mass(both([[hw + side - 2, eyeY - 28], [hw - 1, eyeY + 2], [hw - 6, eyeY + 17], [hw - 20, eyeY + 26]]));
    } else {
      // (tied up: only a little shows behind the ears)
      mass(both([[hw + side - 2, eyeY - 28], [hw - 1, eyeY + 2], [hw - 6, eyeY + 17], [hw - 20, eyeY + 26]]));
    }
    if (style === 'ponytail') {
      // (a high tail, swung to one side and falling behind the shoulder)
      const s = dna.part >= 0 ? 1 : -1, sw = dna.hairVolume * 2;
      const pts: Pt[] = [[cx + s * hw * 0.3, top + 4], [cx + s * (hw + 10), top + 8], [cx + s * (hw + 18 + sw), eyeY - 14], [cx + s * (hw + 23 + sw), eyeY + 30], [cx + s * (hw + 17 + sw), chinY + 26], [cx + s * (hw + 6), chinY + 58]];
      const tail = taper(pts, (t) => (t < 0.3 ? 14 + t * 50 : 29 * (1 - Math.pow((t - 0.3) / 0.7, 1.7))));
      back.push(fill(tail, r.hair), clipTo(tail, [fill(taper(pts.map((q): Pt => [q[0] + 6, q[1] + 4]), () => 13), r.hairShade), line(spline(pts.slice(1).map((q): Pt => [q[0] - s * 4, q[1]])), ink, 1, 0.45), line(spline(pts.slice(2).map((q): Pt => [q[0] + s * 5, q[1] + 2])), ink, 1, 0.35)]), line(tail, ink, 2));
      back.push(inked(ellipse(cx + s * (hw + 13), top + 9, 4, 9.5), '#c8323c', '#5e1218', 1.3));
    }
  }

  // ---------------------------------------------------------------- knots, worn on the crown (over the cap, so they sit on the head)
  const knot = (x: number, y: number, rx: number, ry: number) => {
    // (a round bun of wound hair: the strands run round it from its top, its under side is in shade, a red cord ties it at the foot)
    const p = ellipse(x, y, rx, ry);
    front.push(fill(p, r.hairShade), clipTo(p, [fill(ellipse(x - rx * 0.16, y - ry * 0.2, rx * 0.98, ry * 0.94), r.hair),
      line(pen().M(x - rx * 0.1, y - ry).Q(x - rx * 0.85, y - ry * 0.2, x - rx * 0.5, y + ry * 0.8).d, ink, 1, 0.45), line(pen().M(x + rx * 0.05, y - ry).Q(x + rx * 0.75, y - ry * 0.1, x + rx * 0.35, y + ry * 0.9).d, ink, 1, 0.45),
      line(pen().M(x - rx * 0.45, y - ry * 0.62).Q(x - rx * 0.72, y - ry * 0.1, x - rx * 0.62, y + ry * 0.3).d, r.hairLight, 2.2, 0.75)]), line(p, ink, 1.9));
    front.push(line(pen().M(x - rx * 0.62, y + ry * 0.86).Q(x, y + ry * 1.12, x + rx * 0.62, y + ry * 0.86).d, '#5e1218', 4.6), line(pen().M(x - rx * 0.6, y + ry * 0.86).Q(x, y + ry * 1.12, x + rx * 0.6, y + ry * 0.86).d, '#c8323c', 2.6));
  };
  if (!cover.top && !cover.all) {
    if (style === 'topknot' || style === 'half_up') {
      const ky = top - vol - 3;
      // (a wooden pin through the knot, behind it; the hair of the crown drawn up to its foot)
      front.push(line(pen().M(ax - 25, ky + 4).L(ax + 25, ky - 5).d, '#3a2412', 4.4), line(pen().M(ax - 24, ky + 3.8).L(ax + 24, ky - 4.8).d, '#a8743c', 2.4), inked(ellipse(ax - 25, ky + 4, 3.2), '#a8743c', '#3a2412', 1.2));
      knot(ax, ky, 15.5, 14);
      for (const x of [-0.55, -0.25, 0.25, 0.55]) front.push(line(pen().M(ax + x * hw, top - vol + 17 + Math.abs(x) * 10).Q(ax + x * hw * 0.5, top - vol + 12, ax + x * 14, ky + 14).d, ink, 1, 0.4));
    }
    if (style === 'twin_buns') for (const s of [-1, 1] as const) knot(cx + s * hw * 0.72, top - vol * 0.3 + 8, 13.5, 12.5);
  }

  // ---------------------------------------------------------------- over a shoulder
  if (!cover.all && (braid || style === 'low_tail')) {
    // (it comes from behind the ear: whatever of it would lie over the face is not drawn)
    const s = dna.part >= 0 ? -1 : 1, outside = 'M0 0L0 340L320 340L320 0Z' + r.headPath;
    const pts: Pt[] = [[cx + s * (hw - 6), eyeY + 22], [cx + s * (r.jawW + 9), jawY - 2], [cx + s * (r.neckW + 17), chinY + 20], [cx + s * (r.neckW + 22), chinY + 52], [cx + s * (r.neckW + 20), chinY + 86], [cx + s * (r.neckW + 15), chinY + 112]];
    const kids: Node[] = [];
    if (braid) {
      // (an old woman's plait: one rope of hair, crossed by the turns of the braid)
      const W = (t: number) => 18 - t * 7, d = taper(pts, W), turns: Node[] = [fill(taper(pts.map((q): Pt => [q[0] + 5, q[1] + 2]), () => 8), r.hairShade)];
      for (let i = 2; i < 10; i++) {
        const t = i / 10, [p, tan] = along(pts, t), nrm: Pt = [-tan[1], tan[0]], w2 = W(t) / 2 + 1;
        // (each turn of the plait: two soft strokes meeting in the middle, lower there than at the edges)
        turns.push(line(pen().M(p[0] + nrm[0] * w2 - tan[0] * 5, p[1] + nrm[1] * w2 - tan[1] * 5).Q(p[0] + nrm[0] * w2 * 0.3 - tan[0] * 3, p[1] + nrm[1] * w2 * 0.3 - tan[1] * 3, p[0] + tan[0] * 4, p[1] + tan[1] * 4).Q(p[0] - nrm[0] * w2 * 0.3 - tan[0] * 3, p[1] - nrm[1] * w2 * 0.3 - tan[1] * 3, p[0] - nrm[0] * w2 - tan[0] * 5, p[1] - nrm[1] * w2 - tan[1] * 5).d, ink, 1.1, 0.6));
      }
      kids.push(fill(d, r.hair), clipTo(d, turns), line(d, ink, 1.8));
    } else {
      const tail = taper(pts, (t) => (t < 0.25 ? 10 + t * 28 : 17 * (1 - Math.pow((t - 0.25) / 0.75, 1.6) * 0.9)));
      kids.push(fill(tail, r.hair), clipTo(tail, [fill(taper(pts.map((q): Pt => [q[0] + 4, q[1] + 2]), () => 7), r.hairShade), line(spline(pts.slice(1)), ink, 1, 0.45)]), line(tail, ink, 1.8));
      kids.push(inked(ellipse(cx + s * (r.neckW + 17), chinY + 24, 9, 3.4), '#c8323c', '#5e1218', 1.2));
    }
    front.push(clipTo(outside, kids));
  }
  return { back, front, fringe };
}

/** The point at `t` (0 to 1) along a run of points, and the way the run is heading there. */
function along(pts: Pt[], t: number): [Pt, Pt] {
  const lens: number[] = [];
  let total = 0;
  for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); lens.push(l); total += l; }
  let want = t * total;
  for (let i = 0; i < lens.length; i++) {
    if (want <= lens[i] || i === lens.length - 1) {
      const k = lens[i] ? want / lens[i] : 0, a = pts[i], b = pts[i + 1];
      return [[a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k], [(b[0] - a[0]) / (lens[i] || 1), (b[1] - a[1]) / (lens[i] || 1)]];
    }
    want -= lens[i];
  }
  return [pts[0], [0, 1]];
}
