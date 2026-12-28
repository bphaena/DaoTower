// LAYER 8: WHAT THE MOMENT HAS PUT ON A PERSON. Blood, mud, a bruise, sweat, the flush of drink. Each is scattered by
// the person's own dice, so the same person bloodied twice is bloodied the same way, and two people are not.
// (`formalMakeup` is layers/marks.ts; `bareFace` only takes paint away.)

import { mix, rgba } from '../color';
import { clipTo, ellipse, fill, glow, line, pen, rect, spline, taper, type Node, type Pt } from '../display';
import type { Rig } from '../rig';
import type { PortraitOverlay } from '../types';
import { blot, drop, glint } from './bits';
import type { Body } from './body';

const lerpN = (a: number, b: number, t: number) => a + (b - a) * t;

export function buildOverlay(r: Rig, b: Body, o: PortraitOverlay): Node[] {
  const { cx, top, hw, eyeY, eyeDX, noseY, mouthY, chinY, neckY: nb, shW, shY } = r, out: Node[] = [];
  const d = r.dice(`overlay:${o}`), next = () => d.next();

  if (o === 'blood') {
    const red = '#a8141f', dark = '#6a0a12', wet = '#e0505a', side = d.chance(0.5) ? -1 : 1, face: Node[] = [];
    // (a cut at the hairline: it runs down past the eye and along the cheek, and gathers in a drop)
    const x0 = cx + side * d.range(24, 36), y0 = top + d.range(9, 15), y2 = eyeY + d.range(30, 46), xe = cx + side * (eyeDX + r.eyeW + d.range(4, 8));
    // (from under the hair it runs almost straight down the temple, outside the eye, and gathers in a drop on the cheek)
    const run: Pt[] = [[x0, y0], [lerpN(x0, xe, 0.45), y0 + 24], [xe, eyeY - 10], [xe + side * 1.5, eyeY + 12], [xe - side * 1.5, y2]];
    face.push(fill(taper(run, (t) => 3.1 + Math.sin(t * 9) * 0.7 + t * 1.4), red), fill(ellipse(xe - side * 1.5, y2 + 2, 3.8, 5), red), fill(ellipse(xe - side * 2.3, y2 + 0.6, 0.9, 1.5), wet, 0.9));
    face.push(line(spline(run.map((q): Pt => [q[0] - 0.8, q[1]])), wet, 0.8, 0.6));
    // (a second thread of it, shorter)
    face.push(fill(taper([[x0 - side * 5, y0 + 3], [x0 - side * 7, y0 + 16], [x0 - side * 5, y0 + 27 + d.range(0, 10)]], (t) => 2.3 + t * 1), red));
    // (from the corner of the mouth)
    const mx = cx - side * (r.mouthW * 0.5 - 1), my = mouthY + 1;
    face.push(fill(taper([[mx, my], [mx - side * 1.5, my + 9], [mx - side * 0.5, my + 17 + d.range(0, 6)]], (t) => 2.3 + t * 1.2), red), fill(ellipse(mx - side * 0.5, my + 19 + 3, 2.7, 3.4), red));
    // (spatter across the other cheek)
    for (let i = 0; i < 9; i++) { const x = cx - side * d.range(4, hw - 8), y = eyeY + d.range(6, 44), s = d.range(0.7, 2.6); face.push(fill(spline(blot(x, y, s, s * d.range(0.7, 1.5), 0.3, next, 6), true), i % 3 ? red : dark, 0.95)); }
    out.push(clipTo(r.headPath, face));
    // (and on the clothes)
    const cloth: Node[] = [];
    for (let i = 0; i < 3; i++) { const x = cx + d.range(-shW * 0.7, shW * 0.7), y = shY + d.range(14, 60), s = d.range(5, 10); cloth.push(fill(spline(blot(x, y, s, s * 0.8, 0.45, next, 9), true), dark, 0.82)); for (let k = 0; k < 4; k++) cloth.push(fill(ellipse(x + d.range(-s * 2.2, s * 2.2), y + d.range(-s * 1.6, s * 2), d.range(0.8, 2)), dark, 0.9)); }
    out.push(clipTo(b.torso, cloth));
  }

  if (o === 'mud') {
    const mud = '#6b5236', dark = '#463522', dry = '#9a8260', face: Node[] = [], side = d.chance(0.5) ? -1 : 1;
    const sx = cx + side * (eyeDX + d.range(0, 8)), sy = eyeY + d.range(26, 36);
    /** A splash of mud: a soft dirty smudge, and the spatter thrown on with it, a couple of clots among fine flecks. No two lie alike. */
    const splat = (x: number, y: number, s: number, to: Node[]) => {
      to.push(glow(x, y, s * 1.55, s * 1.1, mud, 0.6));
      for (let i = 0; i < 10; i++) {
        const a = d.range(0, Math.PI * 2), rr = s * (i < 2 ? d.range(0, 0.35) : d.range(0.25, 1.3)), px = x + Math.cos(a) * rr * 1.15, py = y + Math.sin(a) * rr * 0.8;
        if (i < 2) { const e = s * d.range(0.2, 0.3); to.push(fill(spline(blot(px, py, e * 1.2, e, 0.3, next, 8), true), i ? mud : dark, 0.9)); }
        else { const e = d.range(0.7, 2.1); to.push(fill(ellipse(px, py, e, e * d.range(0.75, 1.1)), i % 3 ? mud : dark, 0.9)); }
      }
    };
    // (thrown up from the road: one splash on a cheek, a smaller one on the brow on the other side)
    splat(sx + side * 2, sy - 3, 9.5, face);
    splat(cx - side * d.range(12, 24), top + d.range(36, 46), 6, face);
    out.push(clipTo(r.headPath, face));
    const cloth: Node[] = [];
    for (let i = 0; i < 3; i++) splat(cx + d.range(-shW * 0.75, shW * 0.75), shY + d.range(18, 60), d.range(8, 12), cloth);
    out.push(clipTo(b.torso + `M${cx - r.neckW} ${nb - 30}L${cx + r.neckW} ${nb - 30}L${cx + r.neckW} ${nb}L${cx - r.neckW} ${nb}Z`, cloth));
  }

  if (o === 'bruised') {
    // (a black eye: purple round the swollen eye, yellowing at its edge; a mark on the cheekbone; a split lip)
    const s = r.bruise || 1, ex = cx + s * eyeDX, face: Node[] = [];
    // (a black eye: a dark crescent under the swollen eye, a paler one round it; the eye itself is left as it is)
    const under = (drop: number, wide: number) => pen().M(ex - r.eyeW * wide, eyeY + 1).Q(ex + s * 1, eyeY + r.eyeH + drop * 1.9, ex + r.eyeW * wide, eyeY + 1).Q(ex, eyeY + r.eyeH * 0.9, ex - r.eyeW * wide, eyeY + 1).Z().d;
    face.push(clipTo(rect(0, 0, 320, 340) + ellipse(ex, eyeY - r.eyeH * 0.1, r.eyeW + 1, r.eyeH * 1.15), [glow(ex + s * 1, eyeY + 3, r.eyeW + 9, r.eyeH + 12, '#6a2f7a', 0.3), fill(under(7, 1.12), '#7a4a8c', 0.5), fill(under(4.2, 0.94), '#4a2462', 0.6)]));
    const kx = cx - s * (eyeDX + d.range(4, 10)), ky = eyeY + d.range(24, 32);
    face.push(glow(kx, ky, 13, 9, '#6a2f7a', 0.36), glow(kx + 1, ky + 1, 6, 4, '#4a2462', 0.3));
    // (the lip, split at one side)
    const lx = cx + s * r.mouthW * 0.24, ly = mouthY + 2.5;
    face.push(fill(ellipse(lx, ly + 1, 3.4, 3), '#8a2434', 0.75), line(pen().M(lx - 0.5, ly - 2.5).L(lx + 0.6, ly + 4).d, '#5e0a12', 1.5));
    // (a scrape on the brow)
    const bx = cx - s * d.range(14, 28), by = top + d.range(38, 48);
    for (let i = 0; i < 3; i++) face.push(line(pen().M(bx - 6 + i * 1.5, by + i * 3).L(bx + 7 + i * 1.5, by - 2 + i * 3).d, '#a8404c', 1.2, 0.7));
    out.push(clipTo(r.headPath, face));
  }

  if (o === 'sweat') {
    // (beads of it on the brow and temple, one running down the cheek, and the shine of a damp face)
    const hid = r.s.headgearId === 'hood_up' || r.s.headgearId === 'guard_helm';
    // (under a hood or a helm the beads keep to the middle of the face, clear of its rim)
    const spots: [number, number, number][] = hid
      ? [[cx + eyeDX + d.range(-2, 3), eyeY + d.range(22, 28), 3.2], [cx - eyeDX - d.range(-3, 3), eyeY + d.range(26, 34), 3.6]]
      : [[cx + eyeDX + r.eyeW + d.range(3, 7), eyeY + d.range(13, 19), 3.2], [cx - eyeDX - d.range(6, 12), eyeY + d.range(24, 32), 3.6], [cx - d.range(2, 10), r.browY - d.range(9, 13), 2.8]];
    out.push(clipTo(r.headPath, spots.flatMap(([x, y, s]) => drop(x, y, s))));
    if (!hid) out.push(...drop(cx - hw - 15, eyeY - 4, 3.6));
  }

  if (o === 'drunkenFlush') {
    // (red across the nose and both cheeks in one band, scored with the short lines an anime face blushes in; red ears)
    const face: Node[] = [glow(cx, eyeY + 20, hw * 0.8, 12, '#e8404a', 0.5), glow(cx, noseY - 3, 8, 7, '#e0303a', 0.42)];
    for (const s of [-1, 1] as const) for (let i = 0; i < 4; i++) { const x = cx + s * (eyeDX - 9 + i * 6.5); face.push(line(pen().M(x + 2.2, eyeY + 15).L(x - 2.2, eyeY + 24).d, '#c8303c', 1.3, 0.75)); }
    out.push(clipTo(r.headPath, face));
  }
  return out;
}
