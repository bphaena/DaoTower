// LAYER 10: HEADGEAR. What is worn on the head, in two parts: `back` lies behind the shoulders and the head (a hat's
// far brim, a helm's neck guard, a hood, the tails of a cloth), `front` over the hair. `coverOf` tells the hair what
// the thing hides, so a knot never pokes through a helm.

import { lerp, light, mix, rgba, shade } from '../color';
import { clipTo, ellipse, fill, inked, line, pen, poly, rect, spline, taper, type Node, type Pt } from '../display';
import type { Rig } from '../rig';
import type { HeadgearId } from '../types';
import type { Body } from './body';
import { crownOf, type HairCover } from './hair';

/** What each thing does to the hair under it. */
export function coverOf(id: HeadgearId): HairCover {
  switch (id) {
    case 'straw_hat': return { top: true, flat: true };
    case 'hair_knot': return { top: true };
    case 'scholar_cap': return { top: true, flat: true };
    case 'guard_helm': return { all: true, flat: true };
    case 'royal_crown': return { top: true };
    case 'hood_up': return { all: true, flat: true };
    case 'bandit_bandana': return { top: true, flat: true };
    default: return {};
  }
}

export function buildHeadgear(r: Rig, b: Body): { back: Node[]; front: Node[] } {
  const { cx, top, hw, eyeY, chinY, jawY, jawW, neckW: nw, neckY: nb } = r, id = r.s.headgearId;
  const back: Node[] = [], front: Node[] = [];
  const cover = coverOf(id), [ax, capTop] = crownOf(r, cover);
  const X = (s: number, x: number) => cx + s * x;

  if (id === 'straw_hat') {
    // (a wide cone of woven bamboo)
    const straw = '#dcc07a', dark = '#a8873f', ink = '#5a4420', yb = top + 36, half = 116, ay = capTop - 24;
    back.push(inked(ellipse(cx, yb + 2, half, 17), shade(dark, 0.1), ink, 1.6));
    const cone = pen().M(cx - half, yb).Q(cx - 58, ay + 28, cx - 7, ay + 2).Q(cx, ay - 3, cx + 7, ay + 2).Q(cx + 58, ay + 28, cx + half, yb).Q(cx, yb + 26, cx - half, yb).Z().d;
    const weave: Node[] = [fill(poly([[cx + 10, ay - 6], [cx + half + 6, yb - 4], [cx + half + 6, yb + 30], [cx + 44, yb + 30]], true), dark, 0.55)];
    for (let i = -6; i <= 6; i++) weave.push(line(pen().M(cx + i * 0.8, ay + 2).Q(cx + i * 10, ay + 34, cx + i * 19.5, yb + 22 - Math.abs(i) * 2.4).d, ink, 0.9, 0.38));
    for (let k = 1; k <= 3; k++) { const t = k / 4, w = half * t, y = ay + (yb - ay) * t; weave.push(line(pen().M(cx - w, y).Q(cx, y + 26 * t, cx + w, y).d, ink, 0.9, 0.34)); }
    weave.push(fill(poly([[cx - half, yb - 8], [cx - 50, ay + 26], [cx - 34, ay + 26], [cx - 80, yb + 4]], true), light(straw, 0.1), 0.6));
    // (the shade the brim throws on the face)
    front.push(clipTo(r.headPath, [fill(pen().M(cx - half, yb).Q(cx, yb + 26, cx + half, yb).L(cx + half, yb + 14).Q(cx, yb + 44, cx - half, yb + 14).Z().d, rgba('#3a2410', 0.22))]));
    front.push(fill(cone, straw), clipTo(cone, weave), line(cone, ink, 2), inked(ellipse(cx, ay + 1, 4.4, 3), dark, ink, 1.3));
  }

  if (id === 'hair_knot') {
    // (the hair bound up on the crown in a cloth of the house's colour, a pin through it)
    const kx = ax, ky = capTop - 8, c = b.faction, ci = shade(c, 0.32);
    front.push(line(pen().M(kx - 25, ky + 3).L(kx + 25, ky - 5).d, '#3a2a1a', 3.6), line(pen().M(kx - 25, ky + 3).L(kx + 25, ky - 5).d, '#c9a25a', 1.8), inked(ellipse(kx - 26, ky + 3.2, 3), '#c9a25a', '#3a2a1a', 1));
    const bun = spline([[kx - 17, ky + 10], [kx - 19, ky - 1], [kx - 9, ky - 11], [kx + 9, ky - 11], [kx + 19, ky - 1], [kx + 17, ky + 10]], true, 0.9);
    front.push(inked(bun, r.hair, r.hairLine, 1.9), clipTo(bun, [fill(ellipse(kx + 12, ky + 2, 11, 14), r.hairShade, 0.9), line(pen().M(kx - 12, ky - 3).Q(kx - 4, ky - 9, kx + 6, ky - 7).d, r.hairLight, 2, 0.85), line(pen().M(kx - 14, ky + 4).Q(kx, ky - 3, kx + 15, ky + 2).d, r.hairLine, 1, 0.5)]));
    front.push(inked(taper([[kx - 18, ky + 9], [kx, ky + 13], [kx + 18, ky + 9]], () => 6.4), c, ci, 1.4), line(pen().M(kx - 11, ky + 7.5).Q(kx, ky + 10.5, kx + 6, ky + 9).d, light(c, 0.2), 1.1, 0.8));
    // (the cloth's two ends)
    back.push(inked(taper([[kx + 10, ky + 8], [kx + 26, ky + 14], [kx + 34, ky + 30]], (t) => 5 + t * 3), c, ci, 1.3), inked(taper([[kx + 8, ky + 9], [kx + 19, ky + 22], [kx + 20, ky + 38]], (t) => 5 + t * 2), shade(c, 0.08), ci, 1.3));
  }

  if (id === 'jade_hairpin') {
    // (a pin of jade set in the hair above the temple, a blossom at its head, a tassel of beads swinging from it)
    const jade = '#63c394', jink = '#1f5a3e', gold = '#e2b743', gink = '#5e430e', h: Pt = [cx - hw * 0.74, capTop + 25], a: Pt = [h[0] + 6, h[1] - 3];
    front.push(line(pen().M(a[0] + 22, a[1] + 9).L(h[0], h[1]).d, gink, 3.4), line(pen().M(a[0] + 22, a[1] + 9).L(h[0], h[1]).d, gold, 1.8));
    for (let k = 0; k < 5; k++) { const an = -1.57 + k * 1.2566, px = h[0] + Math.cos(an) * 6.2, py = h[1] + Math.sin(an) * 6.2; front.push(inked(ellipse(px, py, 4.5), k % 2 ? jade : light(jade, 0.1), jink, 1.1)); }
    front.push(inked(ellipse(h[0], h[1], 3), gold, gink, 1), fill(ellipse(h[0] - 1, h[1] - 1, 1, 0.8), '#ffffff', 0.9));
    for (const [dx, n] of [[-3, 3], [3, 2]] as const) {
      front.push(line(pen().M(h[0] + dx, h[1] + 8).L(h[0] + dx - 1, h[1] + 12 + n * 6.6).d, gink, 0.9));
      for (let i = 0; i < n; i++) front.push(inked(ellipse(h[0] + dx - i * 0.25, h[1] + 13 + i * 6.6, 2.1), i === n - 1 ? jade : '#f4ecd8', i === n - 1 ? jink : gink, 0.8));
    }
  }

  if (id === 'scholar_cap') {
    // (the black gauze cap of a man of letters: a fitted band, a low step behind it, and two short ribbons)
    const c = '#262531', ink = '#0e0d14', hi = '#4a4960', yb = top + 27, w = hw + 4, t0 = capTop - 3;
    for (const s of [-1, 1] as const) back.push(inked(taper([[X(s, hw - 10), yb + 6], [X(s, hw + 10), yb + 12], [X(s, hw + 27), yb + 24]], (t) => 7 + t * 4), s > 0 ? shade(c, 0.04) : c, ink, 1.5));
    const crown = spline([[cx - w + 16, yb - 6], [cx - w + 17, t0 - 4], [cx - 20, t0 - 13], [cx + 20, t0 - 13], [cx + w - 17, t0 - 4], [cx + w - 16, yb - 6]], true, 0.8);
    front.push(inked(crown, shade(c, 0.03), ink, 1.9), clipTo(crown, [line(pen().M(cx - 24, t0 - 7).Q(cx - 6, t0 - 12, cx + 8, t0 - 10).d, hi, 2, 0.8), line(pen().M(cx, t0 - 14).L(cx, yb).d, ink, 1.1, 0.6)]));
    const band = pen().M(cx - w, yb + 18).C(cx - w - 2, yb - 14, cx - 34, t0 - 2, cx, t0 - 2).C(cx + 34, t0 - 2, cx + w + 2, yb - 14, cx + w, yb + 18).Q(cx, yb - 12, cx - w, yb + 18).Z().d;
    front.push(inked(band, c, ink, 1.9), clipTo(band, [fill(poly([[cx + 16, t0 - 8], [cx + w + 8, t0 - 8], [cx + w + 8, yb + 24], [cx + 34, yb + 24]], true), shade(c, 0.06)), line(pen().M(cx - w + 6, yb + 4).Q(cx - 30, t0 + 8, cx - 4, t0 + 5).d, hi, 2.2, 0.75), line(pen().M(cx - w, yb + 12).Q(cx, yb - 18, cx + w, yb + 12).d, hi, 1.1, 0.5)]));
    front.push(inked(poly([[cx - 6, yb - 9], [cx + 6, yb - 9], [cx + 6, yb + 2], [cx - 6, yb + 2]], true), '#63c394', '#1f5a3e', 1.3), fill(ellipse(cx - 2, yb - 6, 2, 1.3), '#ffffff', 0.75));
  }

  if (id === 'guard_helm') {
    // (an iron pot helm: a band across the brow, guards down the cheeks, laced plates over the neck, a tuft of the lord's colour)
    const c = '#8c96a4', ink = '#262c36', dk = '#59626f', hi = '#dfe6ee', yb = top + 37, w = hw + 9, t0 = capTop - 9;
    // (the neck guard, behind)
    const guard = spline([[cx - w + 3, yb - 4], [cx - w - 2, eyeY + 12], [cx - w - 9, jawY + 6], [cx - w - 14, nb - 8], [cx - w - 12, nb + 12], [cx + w + 12, nb + 12], [cx + w + 14, nb - 8], [cx + w + 9, jawY + 6], [cx + w + 2, eyeY + 12], [cx + w - 3, yb - 4]], true, 0.6), rows: Node[] = [fill(guard, dk)];
    // (a curtain of plates from the helm's rim down to the shoulders: the neck stands in it)
    for (let y = eyeY + 8; y < nb + 8; y += 14) rows.push(line(pen().M(cx - w - 16, y + 5).Q(cx, y - 3, cx + w + 16, y + 5).d, ink, 1.3, 0.7), line(pen().M(cx - w - 16, y + 7).Q(cx, y - 1, cx + w + 16, y + 7).d, hi, 1, 0.3));
    rows.push(fill(poly([[cx, yb - 10], [cx + w + 20, yb - 10], [cx + w + 20, nb + 20], [cx, nb + 20]], true), ink, 0.25));
    back.push(clipTo(guard, rows), line(guard, ink, 1.9));
    // (the plume)
    // (a spike on the crown, and the tassel of dyed horsehair that hangs round it)
    const tipY = Math.max(5, t0 - 27), ty0 = tipY + 5, ty1 = t0 - 1;
    const tassel = spline([[cx, ty0 - 2], [cx + 4.5, ty0 + 2], [cx + 8.5, lerp(ty0, ty1, 0.6)], [cx + 11, ty1], [cx + 5, ty1 - 2.5], [cx, ty1 + 1], [cx - 5, ty1 - 2.5], [cx - 11, ty1], [cx - 8.5, lerp(ty0, ty1, 0.6)], [cx - 4.5, ty0 + 2]], true, 0.75);
    front.push(line(pen().M(cx, t0).L(cx, tipY).d, ink, 4), line(pen().M(cx, t0).L(cx, tipY + 1).d, hi, 1.8), inked(tassel, b.faction, shade(b.faction, 0.32), 1.6));
    front.push(clipTo(tassel, [fill(poly([[cx + 2, ty0 - 4], [cx + 14, ty0 - 4], [cx + 14, ty1 + 4], [cx + 4, ty1 + 4]], true), shade(b.faction, 0.14), 0.8), ...[-6, -2, 3, 7].map((x) => line(pen().M(cx + x * 0.4, ty0 + 3).Q(cx + x * 0.9, lerp(ty0, ty1, 0.5), cx + x * 1.2, ty1 - 2).d, x < 0 ? light(b.faction, 0.25) : shade(b.faction, 0.34), 1, 0.7))]));
    // (the cheek guards)
    for (const s of [-1, 1] as const) {
      const g = spline([[X(s, hw + 9), yb - 2], [X(s, hw + 11), eyeY + 10], [X(s, hw + 5), jawY - 2], [X(s, hw - 8), jawY + 3], [X(s, hw - 12), eyeY + 22], [X(s, hw - 5), eyeY - 4], [X(s, hw - 8), yb + 2]], true, 0.7);
      front.push(inked(g, s > 0 ? dk : c, ink, 1.8), line(pen().M(X(s, hw - 1), eyeY + 2).Q(X(s, hw - 6), eyeY + 22, X(s, hw - 3), jawY - 6).d, s > 0 ? ink : hi, 1.2, 0.5), inked(ellipse(X(s, hw + 2), eyeY + 4, 2), hi, ink, 0.8), inked(ellipse(X(s, hw - 1), jawY - 9, 2), hi, ink, 0.8));
    }
    const dome = pen().M(cx - w, yb + 10).C(cx - w - 4, yb - 34, cx - 34, t0, cx, t0).C(cx + 34, t0, cx + w + 4, yb - 34, cx + w, yb + 10).Q(cx, yb - 10, cx - w, yb + 10).Z().d;
    front.push(fill(dome, c), clipTo(dome, [
      fill(poly([[cx + 18, t0 - 6], [cx + w + 10, t0 - 6], [cx + w + 10, yb + 20], [cx + 36, yb + 20]], true), dk, 0.85),
      fill(spline([[cx - w + 9, yb - 12], [cx - w + 15, yb - 36], [cx - 26, t0 + 8], [cx - 15, t0 + 12], [cx - w + 24, yb - 26], [cx - w + 17, yb - 8]], true), hi, 0.8),
      line(pen().M(cx, t0).L(cx, yb).d, ink, 1.5, 0.6),
      // (the band across the brow)
      line(pen().M(cx - w, yb + 4).Q(cx, yb - 16, cx + w, yb + 4).d, dk, 13), line(pen().M(cx - w, yb - 3).Q(cx, yb - 23, cx + w, yb - 3).d, ink, 1.2, 0.8),
      ...[-0.8, -0.4, 0.4, 0.8].map((t) => inked(ellipse(cx + t * w, yb + 1 - (1 - t * t) * 9.5, 2.1), hi, ink, 0.8)),
    ]), line(dome, ink, 2.1));
    front.push(inked(poly([[cx - 8, yb - 13], [cx, yb - 22], [cx + 8, yb - 13], [cx, yb - 1]], true), b.trim, inkOfTrim(b.trim), 1.3), inked(ellipse(cx, t0 - 2, 5, 4), dk, ink, 1.4));
  }

  if (id === 'royal_crown') {
    // (a crown of gold on the brow of the hair: five flames, a red stone, and strings of pearls beside the temples)
    const gold = '#e6bb45', gink = '#5e430e', hi = '#fff3c4', yb = capTop + 15, w = 38;
    const spikes: [number, number, number][] = [[-30, 17, 7], [-15, 25, 8], [0, 36, 10], [15, 25, 8], [30, 17, 7]];
    for (const [dx, hgt, wd] of spikes) {
      const x = cx + dx, y = yb - 6 + Math.abs(dx) * 0.16;
      front.push(inked(pen().M(x - wd, y).Q(x - wd * 0.9, y - hgt * 0.5, x, y - hgt).Q(x + wd * 0.9, y - hgt * 0.5, x + wd, y).Z().d, dx > 0 ? shade(gold, 0.06) : gold, gink, 1.5), line(pen().M(x - wd * 0.35, y - 3).Q(x - wd * 0.3, y - hgt * 0.5, x, y - hgt + 5).d, hi, 1.1, 0.8));
      front.push(inked(ellipse(x, y - hgt - 2.5, 2.6), dx === 0 ? '#d8303e' : '#f4ecd8', gink, 0.9));
    }
    // (the arms that carry the pearls)
    for (const s of [-1, 1] as const) {
      // (they end over the hair at the temple, and a short string of pearls hangs there)
      const ex = X(s, hw - 3), ey = yb + 13;
      front.push(inked(taper([[X(s, w - 4), yb], [X(s, w + 7), yb + 3], [ex, ey]], (t) => 5 - t * 2), gold, gink, 1.3), inked(ellipse(ex, ey + 1, 3.2), gold, gink, 1));
      front.push(line(pen().M(ex, ey + 4).L(ex + s * 1, ey + 31).d, gink, 0.9));
      for (let i = 0; i < 4; i++) front.push(inked(ellipse(ex + s * i * 0.3, ey + 8 + i * 7, 2.5), i === 3 ? '#d8303e' : i % 2 ? '#f4ecd8' : gold, gink, 0.8));
    }
    const band = taper([[cx - w, yb + 5], [cx, yb - 4], [cx + w, yb + 5]], () => 12);
    front.push(inked(band, gold, gink, 1.6), clipTo(band, [line(pen().M(cx - w, yb + 1).Q(cx, yb - 8, cx + w, yb + 1).d, hi, 1.4, 0.85), fill(poly([[cx + 18, yb - 14], [cx + w + 4, yb - 14], [cx + w + 4, yb + 14], [cx + 24, yb + 14]], true), shade(gold, 0.1), 0.7)]));
    front.push(inked(poly([[cx - 6.5, yb - 4], [cx, yb - 10.5], [cx + 6.5, yb - 4], [cx, yb + 2.5]], true), '#d8303e', '#5e0a12', 1.2), fill(ellipse(cx - 1.6, yb - 5.6, 1.6, 1.1), '#ffffff', 0.85));
    for (const s of [-1, 1] as const) front.push(inked(ellipse(X(s, 20), yb - 1.4, 3), '#63c394', '#1f5a3e', 1));
  }

  if (id === 'hood_up') {
    // (a hooded cloak: the hood drawn up over the head, the cloak falling open from it over the shoulders, so what is worn shows down the front)
    const c = shade(b.primary, 0.02), ink = shade(b.primary, 0.42), dk = shade(b.primary, 0.14), t0 = capTop - 13;
    const outer: Pt[] = [[cx - nw - 36, nb + 14], [cx - hw - 13, jawY + 26], [cx - hw - 18, eyeY + 14], [cx - hw - 14, eyeY - 26], [cx - hw * 0.72, t0 + 12], [cx - hw * 0.3, t0 - 4], [cx + 6, t0 - 9], [cx + hw * 0.42, t0 - 2], [cx + hw * 0.8, t0 + 14], [cx + hw + 14, eyeY - 26], [cx + hw + 18, eyeY + 14], [cx + hw + 13, jawY + 26], [cx + nw + 36, nb + 14], [cx, nb + 34]];
    // (the opening: round the face, down beside the throat and on down the chest, out of the picture)
    const open: Pt[] = [[cx + nw + 24, 346], [cx + nw + 14, nb + 14], [cx + nw + 9, chinY + 18], [cx + jawW + 7, jawY + 6], [cx + hw - 3, eyeY + 18], [cx + hw - 5, eyeY - 24], [cx + hw * 0.6, capTop + 10], [cx + 2, capTop + 4], [cx - hw * 0.6, capTop + 10], [cx - hw + 5, eyeY - 24], [cx - hw + 3, eyeY + 18], [cx - jawW - 7, jawY + 6], [cx - nw - 9, chinY + 18], [cx - nw - 14, nb + 14], [cx - nw - 24, 346]];
    const outerD = spline(outer, true, 1), openD = spline(open, true, 0.9), far = poly([[cx + 24, t0 - 12], [cx + 170, t0 - 12], [cx + 170, 344], [cx + 34, 344], [cx + hw + 6, eyeY]], true);
    // (behind the head: its far side, in shade)
    back.push(fill(outerD, dk));
    // (hood and cloak are one cloth: their outlines first, then their colour, so no line parts them)
    front.push(clipTo(rect(0, 0, 320, 340) + openD, [
      line(outerD, ink, 3.2), line(b.torso, ink, 9.2), fill(outerD, c), fill(b.torso, c), line(b.torso, c, 6),
      clipTo(outerD, [fill(far, dk)]), clipTo(b.torso, [fill(far, dk)]),
      line(openD, dk, 7, 0.55), line(openD, ink, 2.6),
      line(pen().M(cx - hw - 12, eyeY - 24).Q(cx - hw - 16, eyeY + 14, cx - hw - 9, eyeY + 42).d, light(c, 0.12), 2.6, 0.55),
      line(pen().M(cx - 14, t0 + 2).Q(cx - 34, t0 + 12, cx - hw * 0.8, capTop + 16).d, ink, 1, 0.35),
      // (the folds: where the hood gathers at the shoulder, and the fall of the cloak)
      ...([-1, 1] as const).flatMap((s) => [
        line(pen().M(X(s, hw + 9), jawY + 14).Q(X(s, hw + 2), nb - 2, X(s, nw + 22), nb + 16).d, ink, 1.1, 0.4),
        line(pen().M(X(s, nw + 34), nb + 26).Q(X(s, nw + 40), 290, X(s, nw + 36), 344).d, ink, 1.1, 0.35),
        line(pen().M(X(s, nw + 62), nb + 40).Q(X(s, nw + 66), 296, X(s, nw + 60), 344).d, ink, 1, 0.25),
      ]),
    ]));
    // (the shade it throws on the brow)
    front.push(clipTo(r.headPath, [fill(pen().M(cx - hw, capTop + 6).Q(cx, capTop - 4, cx + hw, capTop + 6).L(cx + hw, capTop + 30).Q(cx, capTop + 16, cx - hw, capTop + 30).Z().d, rgba('#1a1420', 0.16))]));
  }

  if (id === 'bandit_bandana') {
    // (a cloth bound over the crown and knotted at one side)
    const c = b.faction, ink = shade(c, 0.4), dk = shade(c, 0.14), yb = top + 35, w = hw + 8, t0 = capTop - 3, kx = cx + w - 1, ky = yb + 6;
    back.push(inked(taper([[kx - 2, ky], [kx + 20, ky + 10], [kx + 31, ky + 34]], (t) => 7 + Math.sin(t * 3.1) * 4), dk, ink, 1.5), inked(taper([[kx - 2, ky + 2], [kx + 10, ky + 22], [kx + 9, ky + 46]], (t) => 7 + Math.sin(t * 3.1) * 3), c, ink, 1.5));
    const cloth = pen().M(cx - w, yb + 12).C(cx - w - 3, yb - 26, cx - 32, t0, cx, t0).C(cx + 32, t0, cx + w + 3, yb - 26, cx + w, yb + 8).Q(cx + 2, yb - 13, cx - w, yb + 12).Z().d;
    front.push(fill(cloth, c), clipTo(cloth, [
      fill(poly([[cx + 20, t0 - 6], [cx + w + 10, t0 - 6], [cx + w + 10, yb + 20], [cx + 38, yb + 20]], true), dk, 0.9),
      // (rolled over at the brow)
      line(pen().M(cx - w, yb + 6).Q(cx + 2, yb - 18, cx + w, yb + 2).d, dk, 9), line(pen().M(cx - w, yb + 0.5).Q(cx + 2, yb - 23.5, cx + w, yb - 3.5).d, ink, 1.2, 0.7),
      ...[-0.7, -0.45, 0.2, 0.55].map((t) => line(pen().M(cx + t * w, yb - 8 - (1 - t * t) * 12).Q(cx + t * w * 0.9 + 3, yb - 22 - (1 - t * t) * 8, cx + t * w * 0.7, t0 + 10).d, ink, 1, 0.35)),
      line(pen().M(cx - w + 10, yb - 14).Q(cx - 34, t0 + 9, cx - 8, t0 + 6).d, light(c, 0.2), 2.2, 0.7),
      line(pen().M(cx + 12, t0 + 4).Q(cx + 30, yb - 24, cx + w - 4, yb - 6).d, ink, 1, 0.45),
      ...[-34, -12, 12, 34].map((dx, i) => fill(ellipse(cx + dx, yb - 30 + Math.abs(dx) * 0.3 + (i % 2 ? 5 : 0), 2.3), light(c, 0.3), 0.55)),
    ]), line(cloth, ink, 2));
    front.push(inked(spline([[kx - 7, ky - 9], [kx + 6, ky - 10], [kx + 10, ky + 1], [kx + 3, ky + 10], [kx - 7, ky + 8]], true), c, ink, 1.6), line(pen().M(kx - 3, ky - 5).Q(kx + 3, ky, kx - 2, ky + 5).d, ink, 1, 0.5));
  }
  return { back, front };
}

/** A dark outline for a trim of any colour. */
const inkOfTrim = (c: string): string => mix(c, '#000000', 0.6);
