// LAYER 4a: ARMOUR, worn over the outfit. It covers the chest and shoulders below a neckline that leaves the
// outfit's collar showing, so a general is still seen to wear his house's silk under the plate.

import { light, mix, shade } from '../color';
import { clipTo, ellipse, fill, inked, line, pen, poly, spline, taper, type Node, type Pt } from '../display';
import type { Rig } from '../rig';
import type { Body } from './body';

/** Everything of the picture below a neckline that runs from shoulder to shoulder and dips to `dip` under the throat. */
function chestPath(r: Rig, wide: number, dip: number): string {
  const { cx, neckW: nw, neckY: nb, shW } = r, ax = nw + wide;
  return pen().M(cx - ax, nb - 10).C(cx - ax + 8, nb + dip * 0.5, cx - 20, nb + dip, cx - 3, nb + dip).C(cx + 14, nb + dip, cx + ax - 8, nb + dip * 0.5, cx + ax, nb - 10)
    .L(cx + shW + 60, nb - 40).L(cx + shW + 60, 344).L(cx - shW - 60, 344).L(cx - shW - 60, nb - 40).Z().d;
}
/** The neckline alone, as a line. */
function neckline(r: Rig, wide: number, dip: number): string {
  const { cx, neckW: nw, neckY: nb } = r, ax = nw + wide;
  return pen().M(cx - ax, nb - 10).C(cx - ax + 8, nb + dip * 0.5, cx - 20, nb + dip, cx - 3, nb + dip).C(cx + 14, nb + dip, cx + ax - 8, nb + dip * 0.5, cx + ax, nb - 10).d;
}

export function buildArmor(r: Rig, b: Body): Node[] {
  const { cx, neckW: nw, neckY: nb, shW, shY } = r, id = r.s.armorId, out: Node[] = [];
  if (id === 'none') return out;
  /** The far side of the chest in shade, and the shade the head throws. */
  const shadows = (c: string): Node[] => [
    fill(poly([[cx + shW * 0.4, nb - 30], [cx + shW * 0.52, shY + 10], [cx + shW * 0.42, 344], [cx + shW + 60, 344], [cx + shW + 60, nb - 30]], true), shade(c, 0.1), 0.9),
    fill(ellipse(cx + 8, nb + 6, r.hw + 6, 20), shade(c, 0.1), 0.6),
  ];
  /** A guard over each shoulder: `lames` curved plates, one under the next. */
  const pauldrons = (c: string, ink: string, rim: string | null, lames: number, studs: boolean) => {
    for (const s of [-1, 1] as const) {
      // (a small cap on the point of the shoulder, flared at its lower edge: well inside the shoulder's own width)
      const X = (x: number) => cx + s * x, px = shW - 25, py = shY + 2, rx = Math.min(25, shW * 0.24), kids: Node[] = [];
      const shape = spline([[X(px - rx), py - 1], [X(px - rx * 0.35), py - 13], [X(px + rx * 0.5), py - 12], [X(px + rx + 3), py], [X(px + rx + 8), py + 18], [X(px + rx + 9), py + 33], [X(px + rx * 0.2), py + 30], [X(px - rx - 3), py + 34], [X(px - rx - 3), py + 14]], true, 0.7);
      kids.push(fill(shape, s > 0 ? shade(c, 0.06) : c));
      const inside: Node[] = [fill(poly([[X(px - rx - 6), py - 22], [X(px + rx * 0.2), py - 22], [X(px - rx * 0.2), py - 6], [X(px - rx - 6), py]], true), light(c, 0.12), s < 0 ? 0.8 : 0.35)];
      for (let i = 1; i <= lames; i++) { const y = py - 10 + (i * 44) / (lames + 1); inside.push(line(pen().M(X(px - rx - 6), y + 4).Q(X(px), y - 9, X(px + rx + 10), y + 9).d, ink, 1.4, 0.75)); if (rim) inside.push(line(pen().M(X(px - rx - 6), y + 6).Q(X(px), y - 7, X(px + rx + 10), y + 11).d, rim, 1.2, 0.8)); }
      kids.push(clipTo(shape, inside), line(shape, ink, 2));
      if (rim) kids.push(line(shape, rim, 1, 0.9));
      if (studs) for (const [dx, dy] of [[-rx * 0.55, 2], [0, -6], [rx * 0.6, 4]] as const) kids.push(inked(ellipse(X(px + dx), py + dy, 2.1), rim ?? light(c, 0.2), ink, 0.8));
      out.push(...kids);
    }
  };

  if (id === 'leather_vest') {
    const c = '#7d5633', ink = '#2e1c10', chest = chestPath(r, 24, 54), inside: Node[] = [fill(chest, c), ...shadows(c)];
    // (laced down the front, stitched along every edge)
    inside.push(line(pen().M(cx - 3, nb + 54).L(cx - 5, 344).d, ink, 1.6));
    for (let i = 0; i < 4; i++) { const y = nb + 62 + i * 11; inside.push(line(pen().M(cx - 11, y).L(cx + 3, y + 5).M(cx + 3, y).L(cx - 11, y + 5).d, '#d9c7a0', 1.4, 0.9)); }
    for (const s of [-1, 1] as const) inside.push(line(pen().M(cx + s * (shW - 30), shY - 20).Q(cx + s * (shW - 40), shY + 30, cx + s * (shW - 36), 344).d, ink, 1.3, 0.6));
    inside.push(fill(poly([[cx - shW - 10, shY - 20], [cx - shW + 30, shY - 20], [cx - shW + 14, shY + 14], [cx - shW - 10, shY + 30]], true), light(c, 0.1), 0.7));
    out.push(clipTo(b.torso, [clipTo(chest, inside), line(neckline(r, 24, 54), ink, 2), { d: neckline(r, 20, 60), stroke: '#d9c7a0', sw: 1.1, op: 0.75 }]));
    pauldrons('#6a4729', ink, null, 1, true);
  }
  if (id === 'lamellar_guard') {
    const c = '#5d6775', ink = '#1c2028', lace = b.faction, chest = chestPath(r, 22, 40), inside: Node[] = [fill(chest, '#39404c')];
    // (small plates with rounded ends, each row lying over the one below it, each plate tied on by a knot of the house's colour)
    for (let row = 9; row >= 0; row--) {
      const y = nb - 16 + row * 11.5, off = row % 2 ? 7.5 : 0;
      for (let i = -11; i <= 11; i++) {
        const x = cx + i * 15 + off, tone = (i * 7 + row * 3) % 4 === 0 ? light(c, 0.08) : (i + row) % 3 === 0 ? shade(c, 0.05) : c;
        inside.push(inked(pen().M(x - 7.2, y).L(x + 7.2, y).L(x + 7.2, y + 9).Q(x + 6.8, y + 17.5, x, y + 18).Q(x - 6.8, y + 17.5, x - 7.2, y + 9).Z().d, tone, ink, 1.1));
        inside.push(line(pen().M(x - 4.6, y + 3).L(x - 4.6, y + 11).d, '#ffffff', 1.3, 0.2), fill(ellipse(x, y + 13.4, 1.5), lace, 0.95));
      }
    }
    inside.push(...shadows(c).map((n) => ({ ...n, op: 0.55 })));
    out.push(clipTo(b.torso, [clipTo(chest, inside), line(neckline(r, 22, 40), ink, 8), line(neckline(r, 22, 40), lace, 5.4)]));
    pauldrons(c, ink, lace, 3, false);
  }
  if (id === 'iron_plate') {
    const c = '#a7b1be', ink = '#2a303a', chest = chestPath(r, 20, 34), inside: Node[] = [fill(chest, c), ...shadows(c)];
    // (one bright breastplate with a ridge down it, and a raised rim at the throat)
    inside.push(fill(poly([[cx - shW * 0.62, shY - 6], [cx - shW * 0.4, shY - 6], [cx - shW * 0.52, 344], [cx - shW * 0.7, 344]], true), '#eef3f8', 0.3), fill(poly([[cx - shW * 0.34, shY], [cx - shW * 0.28, shY], [cx - shW * 0.42, 344], [cx - shW * 0.47, 344]], true), '#eef3f8', 0.22));
    inside.push(line(pen().M(cx - 3, nb + 34).Q(cx + 1, nb + 70, cx - 2, 344).d, ink, 1.4, 0.7), line(pen().M(cx - shW, shY + 44).Q(cx, shY + 30, cx + shW, shY + 44).d, ink, 1.2, 0.45));
    out.push(clipTo(b.torso, [clipTo(chest, inside), line(neckline(r, 20, 34), '#7d8896', 6), line(neckline(r, 20, 34), ink, 1.2, 0.8), { d: neckline(r, 24, 30), stroke: '#eef3f8', sw: 1.2, op: 0.7 }]));
    for (const s of [-1, 1] as const) out.push(inked(ellipse(cx + s * (nw + 26), nb + 22, 2.4), '#dfe6ee', ink, 0.9));
    pauldrons(c, ink, null, 2, true);
  }
  if (id === 'general_gilded_armor') {
    const c = '#4a2428', gold = '#dcae3e', ink = '#1c0e10', gink = '#5e430e', chest = chestPath(r, 20, 34), inside: Node[] = [fill(chest, c)];
    // (lacquered scales edged in gold, and the bright mirror that guards the heart)
    for (let row = 0; row < 8; row++) {
      const y = nb + 2 + row * 13, off = row % 2 ? 9 : 0;
      for (let i = -8; i <= 8; i++) { const x = cx + i * 18 + off; inside.push(line(pen().M(x - 9, y).Q(x - 9, y + 12, x, y + 14).Q(x + 9, y + 12, x + 9, y).d, gold, 1.3, 0.8)); }
    }
    inside.push(...shadows(c));
    const mx = cx - 3, my = Math.min(300, nb + 74);
    inside.push(inked(ellipse(mx, my, 21), gold, gink, 2), inked(ellipse(mx, my, 15), mix(gold, '#ffffff', 0.45), gink, 1.2), fill(ellipse(mx - 5, my - 6, 6, 3.4), '#ffffff', 0.85), fill(ellipse(mx + 6, my + 6, 8, 5), shade(gold, 0.12), 0.6));
    for (let k = 0; k < 8; k++) inside.push(fill(ellipse(mx + Math.cos(k * 0.785) * 18, my + Math.sin(k * 0.785) * 18, 1.5), gink, 0.8));
    out.push(clipTo(b.torso, [clipTo(chest, inside), line(neckline(r, 14, 42), b.faction, 4.5), line(neckline(r, 20, 34), gold, 7), line(neckline(r, 20, 34), gink, 1.2, 0.8), { d: neckline(r, 24, 29), stroke: '#fff3c4', sw: 1.2, op: 0.8 }]));
    pauldrons('#5a2a2e', ink, gold, 3, true);
    // (a tassel under each shoulder guard)
    for (const s of [-1, 1] as const) { const x = cx + s * (shW - 20), y = shY + 37; out.push(inked(taper([[x, y - 2], [x + s * 1, y + 9], [x + s * 0.5, y + 18]], (t) => 5 + t * 3), b.faction, shade(b.faction, 0.3), 1.1), inked(ellipse(x, y - 2, 2.6), gold, gink, 0.9)); }
  }
  return out;
}
