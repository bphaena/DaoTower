// LAYER 5: THE HEAD. Ears, the outline of the face and jaw, and the flat shadows that make it a cel-shaded face: the
// shade down the far side, the shade the hair throws on the forehead, the hollow under a grown man's cheekbone, the
// sag of old age at the jaw. No feature is drawn here (layers/face.ts).

import { rgba } from '../color';
import { clipTo, ellipse, fill, glow, group, inked, line, move, pen, spline, type Node, type Pt } from '../display';
import type { Rig } from '../rig';

/** The head. `fringe`: the outline of the hair that hangs over the forehead (layers/hair.ts), to throw its shadow. */
export function buildHead(r: Rig, fringe: string): Node[] {
  const { cx, hw, eyeY, chinY, age, man } = r, out: Node[] = [];
  // ---- the ears (behind the face's outline, so only their outer half shows)
  // (hair that hangs beside the face hides them whole: no sliver of an ear beside a lock)
  if (r.dna.hairFront === 'bare' || r.dna.hairFront === 'short') for (const s of [-1, 1] as const) {
    const X = (x: number) => cx + s * x, y0 = eyeY - 5, y1 = eyeY + 24 + age.elder * 3;
    const ear = pen().M(X(hw - 5), y0).C(X(hw + 6), y0 - 8, X(hw + 10), y0 + 13, X(hw + 4.5), y1 - 3).C(X(hw + 2), y1 + 1, X(hw - 2), y1, X(hw - 6), y1 - 6).Z().d;
    out.push(inked(ear, s > 0 ? r.skinShade : r.skin, r.skinLine, 1.8));
    out.push(line(pen().M(X(hw + 1.5), y0 + 4).C(X(hw + 6), y0 + 4, X(hw + 6), y0 + 15, X(hw + 2), y1 - 8).d, r.skinLine, 1.1, 0.6));
  }
  // ---- the face
  out.push(fill(r.headPath, r.skin));
  const shades: Node[] = [];
  // (the far side of the face: narrow on the young and on women, broad and cut under the cheekbone on a grown man)
  const k = 0.07 * (1 - age.youth) + (man ? 0.05 : 0) + age.hollow * 0.05;
  const far: Pt[] = [
    [cx + hw * (0.86 - k), eyeY - 46], [cx + hw * (0.9 - k), eyeY - 12], [cx + hw * (0.8 - k * 1.5), eyeY + 16],
    [cx + hw * (0.56 - k * 1.2), eyeY + 40], [cx + r.chinW + 5, chinY - 5], [cx + 4, chinY + 4],
    [cx + hw + 14, chinY + 12], [cx + hw + 14, eyeY - 50],
  ];
  shades.push(fill(spline(far, true, 0.9), r.skinShade));
  // (what the hair throws on the forehead)
  if (fringe) shades.push(group([fill(fringe, r.skinShade)], { tf: move(1.5, 5) }));
  // (the hollow of the cheek, both sides, as a face sets)
  if (age.hollow > 0.25) for (const s of [-1, 1] as const) {
    const X = (x: number) => cx + s * x, y = eyeY + 27;
    shades.push(fill(spline([[X(r.cheekW + 2), y - 3], [X(r.cheekW - 12), y + 3], [X(r.jawW - 7), r.jawY - 6], [X(r.jawW + 6), r.jawY - 2], [X(r.cheekW + 4), y + 10]], true), r.skinShade, (age.hollow - 0.25) * (man ? 0.75 : 0.4)));
  }
  out.push(clipTo(r.headPath, shades));
  // ---- the cheeks' colour
  const rosy = r.dna.blush * (0.2 + age.youth * 0.14) * (1 - age.elder * 0.6);
  if (rosy > 0.02) for (const s of [-1, 1] as const) out.push(glow(cx + s * (r.eyeDX + 5), eyeY + 26, 15, 9, '#f0706a', rosy));
  if (r.dna.freckles) {
    const d = r.dice('freckles'), dots: Node[] = [];
    for (let i = 0; i < 16; i++) { const s = i % 2 ? 1 : -1; dots.push(fill(ellipse(cx + s * d.range(8, 40), eyeY + d.range(16, 30), 0.9), r.skinLine, 0.3)); }
    out.push(clipTo(r.headPath, dots));
  }
  // (the spots of great age)
  if (age.age > 70) {
    const d = r.dice('spots'), spots: Node[] = [];
    for (let i = 0; i < 4; i++) spots.push(glow(cx + d.range(-hw + 8, hw - 8), d.chance(0.5) ? eyeY - d.range(26, 44) : eyeY + d.range(20, 40), d.range(2, 3.5), d.range(1.6, 2.8), '#8a5a3c', 0.3 * age.elder));
    out.push(clipTo(r.headPath, spots));
  }
  // ---- the outline, and what age does to the jaw
  out.push(line(r.headPath, r.skinLine, 2.1));
  if (age.sag > 0.15) for (const s of [-1, 1] as const) {
    const X = (x: number) => cx + s * x;
    out.push(line(pen().M(X(r.jawW + 4), r.jawY - 12).Q(X(r.jawW - 3), r.jawY - 2, X(r.jawW - 11), r.jawY + 3).d, r.skinLine, 1.2, age.sag * 0.6));
  }
  // (a thin light along the near cheek, the rim a cel-shaded face has on its lit side)
  out.push(clipTo(r.headPath, [line(pen().M(cx - r.cheekW + 2.5, eyeY - 6).Q(cx - r.cheekW + 1, eyeY + 16, cx - r.jawW + 1, r.jawY - 3).d, rgba('#ffffff', 0.5), 2.2, 0.5)]));
  return out;
}
