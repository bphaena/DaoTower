// LAYER 4b: JEWELRY. A pendant, a collar or beads over whatever is worn; earrings at the ears.

import { shade } from '../color';
import { ellipse, fill, inked, line, pen, taper, arc, type Node, type Pt } from '../display';
import type { Rig } from '../rig';

export function buildJewelry(r: Rig): Node[] {
  const { cx, neckW: nw, neckY: nb, hw, eyeY } = r, out: Node[] = [];
  switch (r.s.jewelryId) {
    case 'jade_pendant': {
      // (a ring of jade on a red cord, a tassel under it)
      const px = cx - 2, py = nb + 50, jade = '#63c394', jink = '#1f5a3e', cord = '#8a2430';
      out.push(line(pen().M(cx - nw - 1, nb - 12).Q(cx - nw * 0.6, nb + 26, px, py - 11).Q(cx + nw * 0.6, nb + 26, cx + nw + 1, nb - 12).d, cord, 1.7));
      out.push(inked(ellipse(px, py - 12, 2.4), cord, '#3a0c12', 0.9));
      out.push({ d: ellipse(px, py, 9.5) + ellipse(px, py, 3.4), fill: jade, evenodd: true }, { d: ellipse(px + 3, py + 3, 9.5) + ellipse(px, py, 9.6), fill: shade(jade, 0.14), evenodd: true, op: 0 });
      out.push(line(ellipse(px, py, 9.5), jink, 1.5), line(ellipse(px, py, 3.4), jink, 1.2), fill(ellipse(px - 4, py - 5, 3, 1.6), '#ffffff', 0.75));
      out.push(inked(taper([[px, py + 10], [px, py + 19], [px + 0.5, py + 30]], (t) => 3 + t * 4), cord, '#3a0c12', 1));
      break;
    }
    case 'gold_collar': {
      // (a ring of gold round the neck, a lock of long life hung from it)
      const gold = '#e2b743', gink = '#5e430e', ring = arc([cx - nw - 7, nb - 9], [cx + nw + 7, nb - 9], -(22 + nw * 0.3), 8);
      out.push(inked(taper(ring, () => 6.6), gold, gink, 1.4), line(pen().M(cx - nw - 3, nb - 4).Q(cx - 4, nb + 20 + nw * 0.3, cx + nw - 6, nb + 6).d, '#fff3c4', 1.3, 0.8));
      const lx = cx, ly = nb + 23 + nw * 0.3;
      out.push(inked(pen().M(lx - 11, ly - 2).Q(lx, ly - 8, lx + 11, ly - 2).Q(lx + 12, ly + 9, lx, ly + 13).Q(lx - 12, ly + 9, lx - 11, ly - 2).Z().d, gold, gink, 1.5), line(pen().M(lx - 6, ly + 2).Q(lx, ly - 2, lx + 6, ly + 2).M(lx - 5, ly + 6).L(lx + 5, ly + 6).d, gink, 1.1, 0.8), fill(ellipse(lx - 5, ly - 1, 3, 1.5), '#ffffff', 0.7));
      for (const dx of [-7, 0, 7]) out.push(line(pen().M(lx + dx, ly + 12).L(lx + dx, ly + 17).d, gink, 1), inked(ellipse(lx + dx, ly + 19, 2.2), gold, gink, 0.9));
      break;
    }
    case 'prayer_beads': {
      // (a loop of dark wooden beads down the chest; the great bead at the bottom, and its tassel)
      const wood = '#7a4a2a', wink = '#2e1a0c', N = 22, pts: Pt[] = [];
      for (let i = 0; i <= N; i++) { const t = i / N, a = (t - 0.5) * Math.PI; pts.push([cx - 1 + Math.sin(a) * (nw + 15), nb - 11 + Math.pow(Math.cos(a), 0.75) * 70]); }
      out.push(line(pen().M(pts[0][0], pts[0][1]).L(pts[0][0], pts[0][1]).d, wink, 1));
      const mid = pts[N / 2];
      out.push(inked(taper([[mid[0], mid[1] + 6], [mid[0], mid[1] + 16], [mid[0] + 0.6, mid[1] + 29]], (t) => 3 + t * 5), '#b3202e', '#4a0c12', 1));
      pts.forEach((q, i) => { if (i === N / 2) return; out.push(inked(ellipse(q[0], q[1], 4.6), i % 2 ? wood : shade(wood, 0.05), wink, 1.1), fill(ellipse(q[0] - 1.5, q[1] - 1.6, 1.3, 0.9), '#e8c9a0', 0.75)); });
      out.push(inked(ellipse(mid[0], mid[1] + 1, 6.6), '#d9a030', '#5e3a0a', 1.3), fill(ellipse(mid[0] - 2.2, mid[1] - 1.4, 2, 1.3), '#ffffff', 0.75));
      break;
    }
    case 'silver_earrings': {
      // (a silver drop under each ear)
      const silver = '#e6ecf2', sink = '#56606e', y1 = eyeY + 24 + r.age.elder * 3;
      for (const s of [-1, 1] as const) {
        const x = cx + s * (hw + 3.5);
        out.push(line(ellipse(x, y1 - 2.5, 2.3), sink, 1.3));
        out.push(inked(pen().M(x, y1 - 0.5).C(x + 4.6, y1 + 6, x + 3.8, y1 + 12, x, y1 + 12).C(x - 3.8, y1 + 12, x - 4.6, y1 + 6, x, y1 - 0.5).Z().d, s > 0 ? shade(silver, 0.08) : silver, sink, 1.2), fill(ellipse(x - 1.2, y1 + 7, 1, 2), '#ffffff', 0.9));
      }
      break;
    }
    default:
  }
  return out;
}
