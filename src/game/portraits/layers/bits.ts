// Small things more than one layer draws: a drop of sweat or a tear, a four-pointed glint, a point on a curve.

import { ellipse, fill, inked, pen, type Node, type Pt } from '../display';

/** A drop (sweat, a tear, rain) hanging at (x, y): `size` is half its width. */
export function drop(x: number, y: number, size: number, lean = 0): Node[] {
  const s = size, d = pen().M(x + lean * s, y - s * 1.7).C(x + s * 1.05, y - s * 0.2, x + s * 0.85, y + s, x, y + s).C(x - s * 0.85, y + s, x - s * 1.05, y - s * 0.2, x + lean * s, y - s * 1.7).Z().d;
  return [inked(d, '#d6eeff', '#5a8ec4', 1), fill(ellipse(x - s * 0.3, y + s * 0.1, s * 0.22, s * 0.36), '#ffffff', 0.95)];
}
/** A small four-pointed glint. */
export function glint(x: number, y: number, size: number, color = '#ffffff'): Node {
  const s = size, k = s * 0.22;
  return fill(pen().M(x, y - s).Q(x + k, y - k, x + s, y).Q(x + k, y + k, x, y + s).Q(x - k, y + k, x - s, y).Q(x - k, y - k, x, y - s).Z().d, color);
}
/** The point at `t` (0 to 1) along a cubic curve. */
export function bez(a: Pt, b: Pt, c: Pt, d: Pt, t: number): Pt {
  const u = 1 - t, k0 = u * u * u, k1 = 3 * u * u * t, k2 = 3 * u * t * t, k3 = t * t * t;
  return [a[0] * k0 + b[0] * k1 + c[0] * k2 + d[0] * k3, a[1] * k0 + b[1] * k1 + c[1] * k2 + d[1] * k3];
}
/** A ragged round blot (a splash of blood, a clot of mud): `rough` 0 a circle, 1 very ragged. `next` gives numbers from 0 to 1. */
export function blot(x: number, y: number, rx: number, ry: number, rough: number, next: () => number, points = 9): Pt[] {
  const out: Pt[] = [];
  for (let i = 0; i < points; i++) {
    const a = (i / points) * Math.PI * 2, k = 1 + (next() - 0.5) * 2 * rough;
    out.push([x + Math.cos(a) * rx * k, y + Math.sin(a) * ry * k]);
  }
  return out;
}
