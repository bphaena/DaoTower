// LAYER 3: THE NECK, THE SHOULDERS AND WHAT IS WORN. Every outfit is the same crossed collar of the setting (the
// wearer's left lapel over the right, a "y" as you look at it) cut, coloured and trimmed eleven ways, so a new outfit
// is a row in OUTFIT and a short block of its own details. `colors` tints any of them: the cloth, the trim, and a
// faction's colour worn as a sash, an under-collar or an emblem.

import { inkOf, light, mix, rgba, shade } from '../color';
import { clipTo, ellipse, fill, glow, group, inked, line, n1, pen, poly, spline, taper, type Node, type Pt } from '../display';
import { mirrored, type Rig } from '../rig';
import type { OutfitId } from '../types';

/** An outfit's own colours, the width of its collar band, how deep its neck opens, and its cut. */
interface OutfitDef { primary: string; trim: string; inner: string | null; faction: string; bw: number; v: number; cut?: 'round' }
export const OUTFIT: Record<OutfitId, OutfitDef> = {
  peasant_tunic: { primary: '#8c7a5a', trim: '#5f5038', inner: null, faction: '#8a4a34', bw: 8, v: 30 },
  traveller_cloak: { primary: '#4f6257', trim: '#2f3d36', inner: '#cdbf9f', faction: '#a5793a', bw: 8, v: 27 },
  merchant_silk: { primary: '#8a2f3d', trim: '#d6a94a', inner: '#f3ead8', faction: '#2f7d6d', bw: 13, v: 34 },
  innkeeper_apron: { primary: '#a8794c', trim: '#6e4a2c', inner: null, faction: '#3f6a8c', bw: 8, v: 28 },
  scholar_robe: { primary: '#d5dfe3', trim: '#2f4660', inner: '#f8f6f0', faction: '#2f4660', bw: 12, v: 36 },
  daoist_sect_robe: { primary: '#f0f2f4', trim: '#2f4f86', inner: '#f8f6f0', faction: '#3f78c0', bw: 14, v: 38 },
  noble_brocade: { primary: '#43306e', trim: '#d9b050', inner: '#f4efe2', faction: '#b8323a', bw: 13, v: 32 },
  royal_court_silk: { primary: '#b4281f', trim: '#e6bb45', inner: '#fbf3dc', faction: '#2a2f52', bw: 14, v: 30 },
  bandit_rags: { primary: '#4d4239', trim: '#2e2722', inner: null, faction: '#8c2a2a', bw: 7, v: 46 },
  commoner_disguise: { primary: '#7f856f', trim: '#5c6150', inner: null, faction: '#b9ab8f', bw: 8, v: 28 },
  prisoner_shift: { primary: '#cdc5b3', trim: '#a39a86', inner: null, faction: '#5a4a3a', bw: 5, v: 22, cut: 'round' },
};

const seg = (a: Pt, b: Pt): [Pt, Pt, Pt] => [[a[0] + (b[0] - a[0]) / 3, a[1] + (b[1] - a[1]) / 3], [a[0] + ((b[0] - a[0]) * 2) / 3, a[1] + ((b[1] - a[1]) * 2) / 3], b];
const add = (a: Pt, b: Pt, k = 1): Pt => [a[0] + b[0] * k, a[1] + b[1] * k];
/** Where the line through `a` along `u` meets the line through `b` along `v`. */
function meet(a: Pt, u: Pt, b: Pt, v: Pt): Pt {
  const det = u[0] * v[1] - u[1] * v[0] || 1e-6, t = ((b[0] - a[0]) * v[1] - (b[1] - a[1]) * v[0]) / det;
  return add(a, u, t);
}

/** What the outfit layer hands on: the outline of the clothed shoulders, for armour and stains to be cut to, and the colours as worn. */
export interface Body { nodes: Node[]; torso: string; primary: string; trim: string; faction: string; ink: string }

/** The bare shoulders' outline (also the neck). */
export function barePath(r: Rig): string {
  const { cx, neckW: nw, neckY: nb, shW, shY, chinY } = r;
  return mirrored(cx, [cx, chinY - 28], [
    seg([cx, chinY - 28], [cx + nw, chinY - 28]),
    [[cx + nw, chinY - 4], [cx + nw + 1, nb - 14], [cx + nw + 2, nb - 6]],
    [[cx + nw + 4, nb + 3], [cx + shW - 34, shY - 6], [cx + shW - 4, shY + 1]],
    [[cx + shW + 4, shY + 5], [cx + shW + 7, shY + 24], [cx + shW + 9, 334]],
  ]);
}
/** The clothed shoulders' outline: a little higher and wider than the bare ones. */
export function torsoPath(r: Rig, bw: number): string {
  const { cx, neckW: nw, neckY: nb, shW, shY } = r;
  return mirrored(cx, [cx, nb - 13], [
    seg([cx, nb - 13], [cx + nw + 2 + bw * 0.8, nb - 14]),
    [[cx + nw + 12 + bw, nb - 7], [cx + shW - 30, shY - 10], [cx + shW + 1, shY - 3]],
    [[cx + shW + 10, shY + 2], [cx + shW + 13, shY + 24], [cx + shW + 15, 334]],
  ]);
}

/** The clothed shoulders' outline as a line: the two shoulders, and nothing across the throat. */
function shoulderLines(r: Rig, bw: number): string {
  const { cx, neckW: nw, neckY: nb, shW, shY } = r, d = pen();
  for (const s of [-1, 1] as const) d.M(cx + s * (nw + 2 + bw * 0.8), nb - 14).C(cx + s * (nw + 12 + bw), nb - 7, cx + s * (shW - 30), shY - 10, cx + s * (shW + 1), shY - 3).C(cx + s * (shW + 10), shY + 2, cx + s * (shW + 13), shY + 24, cx + s * (shW + 15), 334);
  return d.d;
}

export function buildBody(r: Rig): Body {
  const { cx, neckW: nw, neckY: nb, shW, shY, chinY, hw } = r, id = r.s.outfitId, O = OUTFIT[id] ?? OUTFIT.peasant_tunic;
  const primary = r.s.colors.primary ?? O.primary, trim = r.s.colors.trim ?? O.trim, faction = r.s.colors.faction ?? O.faction;
  const ink = inkOf(primary), tink = inkOf(trim), bw = O.bw, out: Node[] = [];
  const d = r.dice(`outfit:${id}`);
  // ---- the collar's geometry: the two points at the neck, the point of the V, and where the upper band runs off the picture
  const Pr: Pt = [cx + nw + 1.5, nb - 11], Pl: Pt = [cx - nw - 1.5, nb - 11], V: Pt = [cx - 3, nb + O.v - (r.man ? 0 : 4)];
  const unit = (a: Pt, b: Pt): Pt => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
  const u = unit(Pr, V), n: Pt = [u[1], -u[0]], E = add(V, u, (336 - V[1]) / u[1]);
  const u2 = unit(Pl, V), n2: Pt = [-u2[1], u2[0]];
  const bands = (w: number, v: Pt): { top: Pt[]; under: Pt[] } => {
    const uu = unit(Pr, v), nn: Pt = [uu[1], -uu[0]], ee = add(v, uu, (336 - v[1]) / uu[1]), u3 = unit(Pl, v), n3: Pt = [-u3[1], u3[0]];
    return { top: [add(Pr, uu, -7), v, ee, add(ee, nn, w), add(add(Pr, nn, w), uu, -7)], under: [add(Pl, u3, -7), v, meet(add(Pl, n3, w), u3, v, uu), add(add(Pl, n3, w), u3, -7)] };
  };
  const torso = torsoPath(r, bw), bare = barePath(r);
  const round = O.cut === 'round';

  // ---- behind the neck: the back of the collar
  if (id === 'traveller_cloak') {
    // (the hood, thrown back: it lies in a roll behind the neck)
    const hc = shade(primary, 0.06);
    out.push(inked(spline([[cx - nw - 24, nb + 6], [cx - nw - 22, nb - 18], [cx - nw - 6, nb - 31], [cx + nw + 6, nb - 31], [cx + nw + 22, nb - 18], [cx + nw + 24, nb + 6]], true, 0.8), hc, inkOf(primary), 1.8));
  } else if (!round) out.push(inked(poly([[cx - nw - 3 - bw, nb - 10], [cx - nw - 2, nb - 19], [cx + nw + 2, nb - 19], [cx + nw + 3 + bw, nb - 10], [cx + nw + 1, nb - 2], [cx - nw - 1, nb - 2]], true), shade(trim, 0.1), tink, 1.6));
  // ---- the neck and the bare shoulders
  out.push(fill(bare, r.skin));
  const bareShade: Node[] = [
    fill(spline([[cx - nw - 8, chinY - 32], [cx + nw + 8, chinY - 32], [cx + nw + 8, chinY + 9], [cx + 7, chinY + 19], [cx - 9, chinY + 16], [cx - nw - 8, chinY + 3]], true, 0.9), r.skinShade),
    fill(poly([[cx + nw * 0.5, chinY - 30], [cx + nw + 8, chinY - 30], [cx + shW + 20, 340], [cx + shW * 0.5, 340], [cx + nw * 0.62, nb + 6]], true), r.skinShade, 0.85),
  ];
  out.push(clipTo(bare, bareShade));
  out.push(line(bare, r.skinLine, 2));

  // ---- the cloth
  const cloth: Node[] = [];
  const shape = torso;
  cloth.push(fill(shape, primary));
  const folds: Node[] = [
    // (the far side in shade, and the shade the head throws on the collar)
    fill(poly([[cx + shW * 0.42, nb - 30], [cx + shW * 0.56, shY + 10], [cx + shW * 0.46, 340], [cx + shW + 40, 340], [cx + shW + 40, nb - 30]], true), shade(primary, 0.1)),
    fill(ellipse(cx + 8, nb + 2, hw + 4, 17), shade(primary, 0.1), 0.85),
    fill(poly([[cx - shW - 20, shY - 14], [cx - shW + 22, shY - 14], [cx - shW + 8, shY + 12], [cx - shW - 20, shY + 30]], true), light(primary, 0.07), 0.8),
  ];
  for (const s of [-1, 1] as const) folds.push(line(pen().M(cx + s * (shW - 20), 336).Q(cx + s * (shW - 27), shY + 34, cx + s * (shW - 16), shY + 15).d, ink, 1.4, 0.6));
  folds.push(line(pen().M(cx - shW * 0.52, shY + 6).Q(cx - shW * 0.44, shY + 30, cx - shW * 0.5, 336).d, ink, 1.1, 0.35), line(pen().M(cx + shW * 0.6, shY + 10).Q(cx + shW * 0.5, shY + 34, cx + shW * 0.56, 336).d, ink, 1.1, 0.35));

  // ---- each outfit's own cloth-deep details (under the collar bands)
  const under: Node[] = [];
  if (id === 'merchant_silk') {
    // (roundels woven in rows, each row set between those of the last)
    for (let row = 0; row < 4; row++) for (let i = -5; i <= 5; i++) { const x = cx + i * 30 + (row % 2 ? 15 : 0), y = shY + 16 + row * 24; under.push(line(ellipse(x, y, 6.5), trim, 1.2, 0.42), fill(ellipse(x, y, 2), trim, 0.42)); }
  }
  if (id === 'noble_brocade') {
    const c = mix(trim, primary, 0.25);
    for (let i = -10; i <= 10; i++) under.push(line(pen().M(cx + i * 22 - 60, 230).L(cx + i * 22 + 60, 340).d, c, 1, 0.42), line(pen().M(cx + i * 22 + 60, 230).L(cx + i * 22 - 60, 340).d, c, 1, 0.42));
    for (const s of [-1, 1] as const) { const x = cx + s * (shW - 26), y = shY + 22; under.push(inked(ellipse(x, y, 11), mix(primary, trim, 0.2), trim, 1.6), fill(ellipse(x, y, 4), trim)); for (let k = 0; k < 6; k++) under.push(fill(ellipse(x + Math.cos(k * 1.047) * 7, y + Math.sin(k * 1.047) * 7, 2.1), trim, 0.9)); }
  }
  if (id === 'royal_court_silk') {
    for (let i = 0; i < 7; i++) { const x = cx + d.range(-shW, shW), y = d.range(shY + 22, 332); under.push(line(pen().M(x - 7, y).Q(x - 4, y - 6, x, y - 2).Q(x + 4, y - 7, x + 8, y - 1).d, trim, 1.4, 0.6)); }
  }
  if (id === 'scholar_robe') for (const x of [-0.7, -0.34, 0.3, 0.72]) under.push(line(pen().M(cx + x * shW, shY + 4).L(cx + x * shW * 1.04, 336).d, ink, 1, 0.22));
  if (id === 'peasant_tunic' || id === 'commoner_disguise' || id === 'prisoner_shift') {
    // (coarse cloth: short strokes of the weave)
    for (let i = 0; i < 22; i++) { const x = cx + d.range(-shW, shW), y = d.range(shY, 332); under.push(line(pen().M(x, y).L(x + 4.5, y + 1.2).d, ink, 0.9, 0.2)); }
  }
  if (id === 'peasant_tunic' || id === 'bandit_rags') {
    const px = cx + (id === 'bandit_rags' ? 1 : -1) * (shW - 44), py = shY + 20, pc = id === 'bandit_rags' ? '#6a5a48' : shade(primary, 0.08);
    under.push(inked(poly([[px - 10, py - 8], [px + 9, py - 10], [px + 11, py + 8], [px - 9, py + 10]], true), pc, ink, 1));
    for (const [a, b] of [[-10, -8], [9, -10], [11, 8], [-9, 10]] as const) under.push(line(pen().M(px + a - 2, py + b).L(px + a + 2, py + b).d, '#e6dcc4', 1.1, 0.8));
  }
  if (id === 'prisoner_shift') {
    under.push(glow(cx - 34, shY + 34, 22, 14, '#6b5a3c', 0.4), glow(cx + 48, shY + 50, 26, 12, '#6b5a3c', 0.32));
    // (the round neck, hemmed and frayed)
    for (let i = -2; i <= 2; i++) under.push(line(pen().M(cx + i * 7, nb + O.v + 3 - Math.abs(i) * 3).L(cx + i * 7.6, nb + O.v + 8 - Math.abs(i) * 3).d, ink, 1, 0.4));
    // (the convict's badge: a pale round with the mark of the gaol brushed on it)
    const bx = cx + shW * 0.4, by = shY + 36;
    under.push(inked(ellipse(bx, by, 14), '#ece4d0', '#3a3028', 1.6), line(pen().M(bx - 7, by - 8).L(bx + 7, by - 8).L(bx + 7, by + 8).L(bx - 7, by + 8).Z().d, '#2a221c', 2.2), line(pen().M(bx, by - 5).L(bx, by - 1).M(bx, by - 2).Q(bx - 1.5, by + 3, bx - 4.6, by + 5.4).M(bx, by - 2).Q(bx + 1.5, by + 3, bx + 4.6, by + 5.4).d, '#2a221c', 1.9));
  }
  cloth.push(clipTo(shape, [...under, ...folds]));

  // ---- the opening at the neck, and the collar
  if (round) {
    // (cut close round the neck and scooped a little below it: the neck goes on down into it, shaded as it is above)
    const o = spline([[cx - nw - 1, nb - 18], [cx + nw + 1, nb - 18], [cx + nw + 2, nb - 1], [cx + nw * 0.6, nb + O.v - 5], [cx, nb + O.v], [cx - nw * 0.6, nb + O.v - 5], [cx - nw - 2, nb - 1]], true, 0.9);
    cloth.push(clipTo(torso, [fill(o, r.skin), clipTo(o, bareShade), line(o, ink, 1.8)]));
    // (a slit down the front)
    cloth.push(line(pen().M(cx, nb + O.v).L(cx - 1, nb + O.v + 16).d, ink, 1.5));
  } else {
    const open = poly([[cx - nw - 3, nb - 17], [cx + nw + 3, nb - 17], Pr, V, Pl], true);
    cloth.push(fill(open, r.skin), clipTo(open, [fill(ellipse(cx + 6, nb - 2, nw + 14, 21), r.skinShade)]));
    // (the sides of the neck, down to the collar)
    for (const s of [-1, 1] as const) cloth.push(line(pen().M(cx + s * (nw + 0.8), nb - 26).L(cx + s * (nw + 1.8), nb - 10).d, r.skinLine, 2));
    if (id === 'bandit_rags') {
      // (the chest bound in strips of cloth)
      const wraps: Node[] = [fill(poly([[cx - 60, nb + 17], [cx + 60, nb + 13], [cx + 60, 340], [cx - 60, 340]], true), '#d9cfb8'), fill(poly([[cx + 6, nb + 10], [cx + 60, nb + 10], [cx + 60, 340], [cx + 10, 340]], true), '#bfb49a', 0.8)];
      for (let i = 0; i < 4; i++) wraps.push(line(pen().M(cx - 60, nb + 17 + i * 9).L(cx + 60, nb + 13 + i * 9 + (i % 2 ? 3 : -1)).d, '#7a6e58', 1.2, 0.8));
      cloth.push(clipTo(open, wraps));
    }
    if (O.inner) {
      // (the under-robe: a second, higher V inside the first)
      const innerC = O.inner, Vi: Pt = [cx - 2.5, nb + O.v * 0.5 + 1], b = bands(5.5, Vi);
      cloth.push(fill(poly([Pr, V, Pl, Vi], true), innerC), clipTo(open, [fill(ellipse(cx + 8, nb, nw + 14, 16), shade(innerC, 0.07), 0.7), inked(poly(b.under, true), shade(innerC, 0.04), inkOf(innerC), 1.2), inked(poly(b.top, true), innerC, inkOf(innerC), 1.2)]));
      if (id === 'noble_brocade' || id === 'royal_court_silk') { const Vk: Pt = [cx - 2, nb + O.v * 0.24], bk = bands(4.5, Vk); cloth.push(clipTo(open, [fill(poly([Pr, Vi, Pl, Vk], true), id === 'royal_court_silk' ? '#22202c' : faction), inked(poly(bk.top, true), id === 'royal_court_silk' ? '#34303f' : light(faction, 0.08), '#141218', 1.1)])); }
    }
    const b = bands(bw, V);
    const band = (pts: Pt[], c: string): Node[] => {
      const p = poly(pts, true), kids: Node[] = [fill(p, c)];
      const inner: Node[] = [];
      if (id === 'merchant_silk') for (let i = 0; i < 9; i++) { const q = add(add(pts[0], unit(pts[0], pts[1]), 8 + i * 13), pts === b.top ? n : n2, bw * 0.5); inner.push(line(ellipse(q[0], q[1], 3.1), shade(trim, 0.16), 1.2), fill(ellipse(q[0], q[1], 1), shade(trim, 0.16))); }
      if (id === 'scholar_robe' || id === 'daoist_sect_robe' || id === 'noble_brocade' || id === 'royal_court_silk') {
        const off = pts === b.top ? n : n2, e1 = id === 'daoist_sect_robe' ? '#dfe7f2' : light(trim, 0.16);
        inner.push(line(poly([add(pts[0], off, bw * 0.24), add(pts[1], off, bw * 0.24), ...(pts === b.top ? [add(pts[2], off, bw * 0.24)] : [])]), e1, 1.2, 0.85));
        if (id === 'royal_court_silk' || id === 'noble_brocade') inner.push(line(poly([add(pts[0], off, bw * 0.76), add(pts[1], off, bw * 0.76), ...(pts === b.top ? [add(pts[2], off, bw * 0.76)] : [])]), shade(trim, 0.16), 1.1, 0.8));
      }
      if (id === 'peasant_tunic' || id === 'innkeeper_apron' || id === 'commoner_disguise') for (let i = 0; i < 10; i++) { const q = add(add(pts[0], unit(pts[0], pts[1]), 6 + i * 9), pts === b.top ? n : n2, bw * 0.5); inner.push(line(pen().M(q[0] - 1.6, q[1] - 1).L(q[0] + 1.6, q[1] + 1).d, light(trim, 0.2), 1, 0.6)); }
      kids.push(clipTo(p, [...inner, fill(ellipse(cx + 8, nb, hw, 15), shade(c, 0.1), 0.7)]), line(p, tink, 1.7));
      return kids;
    };
    cloth.push(...band(b.under, shade(trim, 0.05)), ...band(b.top, trim));
  }
  cloth.push(line(shoulderLines(r, bw), ink, 2));
  out.push(...cloth);

  // ---- what lies over the cloth
  const overC: Node[] = [];
  if (id === 'traveller_cloak' || id === 'commoner_disguise') {
    // (a cloak, or a plain shawl, hung from the shoulders, open down the front; a thick roll of it round the neck)
    const c = id === 'traveller_cloak' ? primary : faction, ci = inkOf(c), gap = id === 'traveller_cloak' ? 26 : 34;
    for (const s of [-1, 1] as const) {
      const p = spline([[cx + s * (nw + 3), nb - 6], [cx + s * (shW - 26), shY - 13], [cx + s * (shW + 6), shY - 2], [cx + s * (shW + 20), 338], [cx + s * gap + (s < 0 ? -8 : 4), 338], [cx + s * (gap - 6), shY + 40], [cx + s * (nw + 8), nb + 16]], true, 0.6);
      overC.push(fill(p, s > 0 ? shade(c, 0.07) : c), clipTo(p, [fill(ellipse(cx + 8, nb + 2, hw + 6, 20), shade(c, 0.13), 0.8), line(pen().M(cx + s * (shW - 34), shY + 2).Q(cx + s * (shW - 46), shY + 40, cx + s * (shW - 40), 338).d, ci, 1.2, 0.4), line(pen().M(cx + s * (shW - 8), shY + 14).Q(cx + s * (shW - 16), shY + 44, cx + s * (shW - 6), 338).d, ci, 1.2, 0.4)]), line(p, ci, 2));
    }
    const roll = spline([[cx - nw - 15, nb - 12], [cx - nw - 4, nb - 17], [cx - nw + 3, nb - 2], [cx - 4, nb + 12], [cx + nw - 2, nb - 1], [cx + nw + 5, nb - 17], [cx + nw + 16, nb - 11], [cx + nw + 13, nb + 10], [cx + 3, nb + 29], [cx - nw - 12, nb + 11]], true, 0.85);
    const rc = id === 'traveller_cloak' ? light(c, 0.06) : c;
    if (id === 'commoner_disguise') { const fx = cx + nw + 6, fy = nb + 2; overC.push(inked(poly([[fx - 7, fy - 4], [fx + 9, fy - 6], [fx + 13, fy + 50], [fx - 3, fy + 53]], true), shade(c, 0.05), ci, 1.6), line(pen().M(fx + 1, fy + 8).L(fx + 5, fy + 50).d, ci, 1, 0.4)); for (let i = 0; i < 4; i++) overC.push(line(pen().M(fx - 2 + i * 3.8, fy + 52).L(fx - 2.8 + i * 3.8, fy + 60).d, ci, 1.2)); }
    overC.push(fill(roll, rc), clipTo(roll, [fill(poly([[cx + 6, nb - 20], [cx + nw + 30, nb - 20], [cx + nw + 30, nb + 40], [cx - 2, nb + 40]], true), shade(rc, 0.09)), line(pen().M(cx - nw - 6, nb - 6).Q(cx - 8, nb + 22, cx + nw + 6, nb - 4).d, ci, 1.1, 0.5), line(pen().M(cx - nw - 10, nb + 4).Q(cx - 2, nb + 28, cx + nw + 10, nb + 4).d, ci, 1, 0.35)]), line(roll, ci, 1.9));
    if (id === 'traveller_cloak') overC.push(inked(ellipse(cx - 2, nb + 22, 6.4), faction, inkOf(faction), 1.5), fill(ellipse(cx - 3.8, nb + 20.2, 2, 1.4), '#ffffff', 0.6), clipTo(torso, [line(pen().M(cx + shW * 0.62, shY - 30).L(cx - shW * 0.2, 338).d, '#5a4630', 6.5), line(pen().M(cx + shW * 0.62 - 3.4, shY - 30).L(cx - shW * 0.2 - 3.4, 338).d, '#2e2418', 1.2, 0.7), line(pen().M(cx + shW * 0.62 + 3.4, shY - 30).L(cx - shW * 0.2 + 3.4, 338).d, '#2e2418', 1.2, 0.7)]));
  }
  if (id === 'innkeeper_apron') {
    const top = nb + 40, ac = '#ece3cf', ai = '#6a5c44';
    for (const s of [-1, 1] as const) overC.push(inked(poly([[cx + s * 24, top + 2], [cx + s * 31, top + 2], [cx + s * (nw + 12), nb - 9], [cx + s * (nw + 6), nb - 8]], true), shade(ac, 0.05), ai, 1.4));
    const bib = poly([[cx - 33, top], [cx + 33, top], [cx + 42, 338], [cx - 42, 338]], true);
    overC.push(fill(bib, ac), clipTo(bib, [fill(poly([[cx + 12, top], [cx + 50, top], [cx + 50, 338], [cx + 18, 338]], true), shade(ac, 0.07)), glow(cx - 12, top + 26, 13, 8, '#9a6a3a', 0.4), glow(cx + 16, top + 38, 9, 6, '#7a4a30', 0.32)]), line(bib, ai, 1.8), line(pen().M(cx - 31, top + 5).L(cx + 31, top + 5).d, ai, 1, 0.5));
  }
  if (id === 'daoist_sect_robe') {
    // (the school's colour down each shoulder seam, and the sign of the Way over the heart)
    const seams: Node[] = [];
    for (const s of [-1, 1] as const) seams.push(line(pen().M(cx + s * (shW - 36), shY - 20).Q(cx + s * (shW - 47), shY + 30, cx + s * (shW - 42), 338).d, faction, 3.4, 0.9));
    overC.push(clipTo(torso, seams));
    const ex = cx - shW * 0.44, ey = shY + 40, R = 10.5, h = R / 2;
    overC.push(inked(ellipse(ex, ey, R), '#f6f6f2', inkOf(faction), 1.6));
    overC.push(fill(`M${n1(ex)} ${n1(ey - R)}A${R} ${R} 0 0 1 ${n1(ex)} ${n1(ey + R)}A${h} ${h} 0 0 1 ${n1(ex)} ${n1(ey)}A${h} ${h} 0 0 0 ${n1(ex)} ${n1(ey - R)}Z`, faction));
    overC.push(fill(ellipse(ex, ey + h, 1.8), '#f6f6f2'), fill(ellipse(ex, ey - h, 1.8), faction));
  }
  if (id === 'royal_court_silk') {
    // (the cloud collar of the court: two lobes over each shoulder, edged in gold, a cloud worked on each)
    const cc = mix(primary, '#2a0a14', 0.42);
    const lobes: Pt[] = [[-nw - 5, nb - 10], [-nw - 26, nb - 3], [-shW + 24, shY + 3], [-shW + 17, shY + 23], [-shW + 35, shY + 35], [-shW * 0.5, shY + 23], [-shW * 0.42, shY + 44], [-37, shY + 57], [-24, shY + 40], [-17, nb + 27]];
    for (const s of [-1, 1] as const) {
      const pts = lobes.map((q): Pt => [cx - s * q[0], q[1]]), p = spline(pts, true, 0.62);
      overC.push(fill(p, cc), clipTo(p, [fill(ellipse(cx + 8, nb + 2, hw + 6, 20), shade(cc, 0.1), 0.8), ...(s > 0 ? [fill(poly([[cx + 40, nb - 20], [cx + shW + 30, nb - 20], [cx + shW + 30, 340], [cx + 60, 340]], true), shade(cc, 0.08))] : [])]), line(p, trim, 3), line(p, tink, 0.9, 0.6));
      for (const [qx, qy] of [[shW - 44, shY + 17], [shW * 0.3 + 12, shY + 36]] as const) { const x = cx + s * qx, y = qy; overC.push(line(pen().M(x - s * 9, y + 3).Q(x - s * 9, y - 6, x - s * 1, y - 5).Q(x + s * 7, y - 4, x + s * 6, y + 2).Q(x + s * 4, y + 6, x, y + 3).Q(x - s * 2, y, x + s * 1, y - 1).d, trim, 1.7, 0.95)); }
    }
  }
  if (id === 'bandit_rags') {
    // (the sleeves torn off at the shoulder: frayed ends of thread)
    for (const s of [-1, 1] as const) for (let i = 0; i < 5; i++) { const x = cx + s * (shW - 6 - i * 5), y = shY + 2 + i * 9 + d.range(-2, 2); overC.push(line(pen().M(x, y).L(x + s * d.range(5, 10), y + d.range(2, 7)).d, ink, 1.3, 0.8)); }
    // (a strap across the chest, studded)
    const sa: Pt = [cx + shW * 0.6, shY - 30], sb: Pt = [cx - shW * 0.34, 338], strap: Node[] = [line(pen().M(sa[0], sa[1]).L(sb[0], sb[1]).d, '#5c4630', 8), line(pen().M(sa[0] - 4.4, sa[1]).L(sb[0] - 4.4, sb[1]).d, '#2a1f14', 1.2, 0.8), line(pen().M(sa[0] + 4.4, sa[1]).L(sb[0] + 4.4, sb[1]).d, '#2a1f14', 1.2, 0.8)];
    for (let i = 2; i < 9; i++) { const t = i / 9; strap.push(fill(ellipse(sa[0] + (sb[0] - sa[0]) * t, sa[1] + (sb[1] - sa[1]) * t, 1.7), '#c9b27a')); }
    overC.push(clipTo(torso, strap));
    // (a wolf's pelt round the shoulders: a rough band of fur, thick at the back of the neck)
    for (const s of [-1, 1] as const) {
      const run: Pt[] = [[cx + s * (nw + 2), nb - 13], [cx + s * (nw + 26), nb - 9], [cx + s * shW * 0.56, shY - 12], [cx + s * (shW - 20), shY - 6], [cx + s * (shW + 2), shY + 6]], upper: Pt[] = [], lower: Pt[] = [];
      const N = 11;
      for (let i = 0; i <= N; i++) {
        const t = i / N, k = t * (run.length - 1), j = Math.min(run.length - 2, Math.floor(k)), f = k - j, x = run[j][0] + (run[j + 1][0] - run[j][0]) * f, y = run[j][1] + (run[j + 1][1] - run[j][1]) * f, wdt = 10.5 - t * 3;
        upper.push([x, y - wdt * 0.55 - (i % 2 ? 2.6 : 0) + d.range(-0.8, 0.8)]);
        lower.push([x - s * 2, y + wdt * 0.9 + (i % 2 ? 0 : 3.6) + d.range(-0.8, 0.8)]);
      }
      const fp = spline([...upper, ...lower.reverse()], true, 0.5), fc = '#8a7860';
      overC.push(fill(fp, fc), clipTo(fp, [fill(spline(lower.map((q): Pt => [q[0], q[1] - 3.5]).concat([[cx + s * (shW + 10), shY + 30], [cx + s * nw, nb + 20]]), true, 0.5), shade(fc, 0.1)), ...upper.slice(1, -1).map((q) => line(pen().M(q[0], q[1] + 3).L(q[0] - s * 2.5, q[1] + 10).d, '#4a3e30', 1, 0.6))]), line(fp, '#3a3026', 1.7));
    }
    // (the gang's colour knotted at the throat)
    const kx = cx + nw * 0.5, ky = nb + 3;
    overC.push(inked(poly([[cx - nw - 2, nb - 12], [cx + nw + 2, nb - 12], [cx + nw + 3, nb - 3], [cx + 1, nb + 17], [cx - nw - 3, nb - 3]], true), faction, inkOf(faction), 1.6), fill(poly([[cx + 3, nb - 12], [cx + nw + 2, nb - 12], [cx + nw + 3, nb - 3], [cx + 2, nb + 15]], true), shade(faction, 0.1), 0.8));
    overC.push(inked(poly([[kx + 2, ky], [kx + 15, ky + 11], [kx + 9, ky + 17]], true), shade(faction, 0.06), inkOf(faction), 1.3), inked(ellipse(kx + 1, ky, 3.6), faction, inkOf(faction), 1.3));
  }
  if (id === 'merchant_silk' || id === 'noble_brocade') {
    // (the faction's colour as a cord and knot at the breast)
    const kx = cx - 20, ky = nb + O.v + 22;
    overC.push(line(pen().M(kx, ky - 12).L(kx, ky).d, faction, 2.2), inked(ellipse(kx, ky + 3, 4.4), faction, inkOf(faction), 1.2), line(pen().M(kx - 2, ky + 7).L(kx - 3, ky + 20).M(kx + 2, ky + 7).L(kx + 3, ky + 20).d, faction, 1.8));
  }
  if (overC.length) out.push(group(overC));
  return { nodes: out, torso, primary, trim, faction, ink };
}
