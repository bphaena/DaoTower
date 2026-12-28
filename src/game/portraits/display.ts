// WHAT A PORTRAIT IS MADE OF BEFORE IT IS A PICTURE: a short list of flat shapes (a path, a fill, a line), in groups
// that can be cut to an outline, moved, turned or faded. The builders (the files in layers/) only write such lists;
// two painters turn a list into a picture, and they draw the same thing:
//
//   - `nodesToSvg`: the words of an SVG picture. Needs nothing but strings, so it runs anywhere (the tests read it).
//   - `paintNodes`: straight onto a canvas, through Path2D. Fast, and what the game's screens use.
//
// The drawing is always made in a square of 320 by 320 units (`VIEW`); the painter scales it to the size asked for.

export const VIEW = 320;

export type Pt = [number, number];
/** A move, turn and stretch: [a, b, c, d, e, f] as a canvas takes them. */
export type Mat = [number, number, number, number, number, number];
export interface LinearPaint { lin: [number, number, number, number]; stops: [number, string][] }
export interface RadialPaint { rad: [number, number, number]; stops: [number, string][] }
export type Paint = string | LinearPaint | RadialPaint;
/** One flat shape. `d` is an SVG path. Lines have round ends and corners unless `butt`. */
export interface Shape { d: string; fill?: Paint; stroke?: string; sw?: number; op?: number; butt?: true; evenodd?: true }
/** Shapes together: cut to `clip` (an SVG path), faded by `op` (each shape of it, not the group as one), moved by `tf`. */
export interface Group { kids: Node[]; clip?: string; op?: number; tf?: Mat }
export type Node = Shape | Group;

// ------------------------------------------------------------------ writing paths
/** A number as a path holds it: one decimal. */
export const n1 = (x: number): string => { const v = Math.round(x * 10) / 10; return Object.is(v, -0) ? '0' : String(v); };
const p = (q: Pt) => `${n1(q[0])} ${n1(q[1])}`;

/** A path written a step at a time. */
export class PathPen {
  private out: string[] = [];
  M(x: number, y: number): this { this.out.push(`M${n1(x)} ${n1(y)}`); return this; }
  L(x: number, y: number): this { this.out.push(`L${n1(x)} ${n1(y)}`); return this; }
  Q(cx: number, cy: number, x: number, y: number): this { this.out.push(`Q${n1(cx)} ${n1(cy)} ${n1(x)} ${n1(y)}`); return this; }
  C(ax: number, ay: number, bx: number, by: number, x: number, y: number): this { this.out.push(`C${n1(ax)} ${n1(ay)} ${n1(bx)} ${n1(by)} ${n1(x)} ${n1(y)}`); return this; }
  Z(): this { this.out.push('Z'); return this; }
  add(d: string): this { this.out.push(d); return this; }
  get d(): string { return this.out.join(''); }
}
export const pen = (): PathPen => new PathPen();

/** Straight lines through the points. */
export function poly(points: Pt[], closed = false): string {
  return points.map((q, i) => `${i ? 'L' : 'M'}${p(q)}`).join('') + (closed ? 'Z' : '');
}
/** A smooth curve through the points (Catmull-Rom, written as cubic curves). `k`: 0 straight lines, 1 loose. */
export function spline(points: Pt[], closed = false, k = 1): string {
  const m = points.length;
  if (m < 2) return '';
  if (m === 2) return poly(points, closed);
  const at = (i: number): Pt => closed ? points[((i % m) + m) % m] : points[Math.max(0, Math.min(m - 1, i))];
  let d = `M${p(points[0])}`;
  const last = closed ? m : m - 1;
  for (let i = 0; i < last; i++) {
    const a = at(i - 1), b = at(i), c = at(i + 1), e = at(i + 2), t = k / 6;
    d += `C${n1(b[0] + (c[0] - a[0]) * t)} ${n1(b[1] + (c[1] - a[1]) * t)} ${n1(c[0] - (e[0] - b[0]) * t)} ${n1(c[1] - (e[1] - b[1]) * t)} ${p(c)}`;
  }
  return d + (closed ? 'Z' : '');
}
export function ellipse(cx: number, cy: number, rx: number, ry = rx): string {
  return `M${n1(cx - rx)} ${n1(cy)}A${n1(rx)} ${n1(ry)} 0 1 0 ${n1(cx + rx)} ${n1(cy)}A${n1(rx)} ${n1(ry)} 0 1 0 ${n1(cx - rx)} ${n1(cy)}Z`;
}
export function rect(x: number, y: number, w: number, h: number): string {
  return `M${n1(x)} ${n1(y)}L${n1(x + w)} ${n1(y)}L${n1(x + w)} ${n1(y + h)}L${n1(x)} ${n1(y + h)}Z`;
}
/**
 * A line that swells and thins: the outline of a stroke along `points` that is `width(t)` wide at each point
 * (t from 0 at the first to 1 at the last). What lashes, brows, scars, locks of hair and brush marks are made of.
 */
export function taper(points: Pt[], width: (t: number) => number, k = 1): string {
  const m = points.length;
  if (m < 2) return '';
  const left: Pt[] = [], right: Pt[] = [];
  for (let i = 0; i < m; i++) {
    const a = points[Math.max(0, i - 1)], b = points[Math.min(m - 1, i + 1)];
    let nx = -(b[1] - a[1]), ny = b[0] - a[0];
    const len = Math.hypot(nx, ny) || 1;
    nx /= len; ny /= len;
    const w = Math.max(0, width(m === 1 ? 0 : i / (m - 1))) / 2;
    left.push([points[i][0] + nx * w, points[i][1] + ny * w]);
    right.push([points[i][0] - nx * w, points[i][1] - ny * w]);
  }
  return spline([...left, ...right.reverse()], true, k);
}
/** Points along a curve from `a` to `b` that bows out by `bend` (so many units to the left of the way there). */
export function arc(a: Pt, b: Pt, bend: number, steps = 6): Pt[] {
  const out: Pt[] = [], dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1, nx = dy / len, ny = -dx / len;
  for (let i = 0; i <= steps; i++) { const t = i / steps, k = 4 * t * (1 - t) * bend; out.push([a[0] + dx * t + nx * k, a[1] + dy * t + ny * k]); }
  return out;
}

// ------------------------------------------------------------------ moving and turning
export const move = (dx: number, dy: number): Mat => [1, 0, 0, 1, dx, dy];
/** Turned by so many degrees (clockwise on the screen) about a point, then, if `sx` or `sy` is given, stretched about it. */
export function turn(deg: number, x: number, y: number, sx = 1, sy = sx): Mat {
  const r = (deg * Math.PI) / 180, c = Math.cos(r), s = Math.sin(r);
  const a = c * sx, b = s * sx, cc = -s * sy, d = c * sy;
  return [a, b, cc, d, x - a * x - cc * y, y - b * x - d * y];
}
export function mul(m: Mat, q: Mat): Mat {
  return [m[0] * q[0] + m[2] * q[1], m[1] * q[0] + m[3] * q[1], m[0] * q[2] + m[2] * q[3], m[1] * q[2] + m[3] * q[3], m[0] * q[4] + m[2] * q[5] + m[4], m[1] * q[4] + m[3] * q[5] + m[5]];
}
export const applyMat = (m: Mat, q: Pt): Pt => [m[0] * q[0] + m[2] * q[1] + m[4], m[1] * q[0] + m[3] * q[1] + m[5]];

// ------------------------------------------------------------------ short ways to write shapes
export const fill = (d: string, f: Paint, op?: number): Shape => (op === undefined ? { d, fill: f } : { d, fill: f, op });
export const line = (d: string, stroke: string, sw: number, op?: number): Shape => (op === undefined ? { d, stroke, sw } : { d, stroke, sw, op });
/** Filled and outlined. */
export const inked = (d: string, f: Paint, stroke: string, sw = 2): Shape => ({ d, fill: f, stroke, sw });
export const group = (kids: Node[], more: Omit<Group, 'kids'> = {}): Group => ({ kids, ...more });
export const clipTo = (clip: string, kids: Node[], op?: number): Group => (op === undefined ? { kids, clip } : { kids, clip, op });
/** A soft round patch of colour that fades to nothing at its edge (a blush, a bruise, a glow). */
export function glow(cx: number, cy: number, rx: number, ry: number, color: string, strength: number): Group {
  // (drawn as a circle and squashed, so both painters shade it the same)
  const [r, g, b] = [parseInt(color.slice(1, 3), 16), parseInt(color.slice(3, 5), 16), parseInt(color.slice(5, 7), 16)];
  const c = (a: number) => `rgba(${r},${g},${b},${Math.round(a * 1000) / 1000})`;
  return { tf: [1, 0, 0, ry / rx, cx, cy], kids: [{ d: ellipse(0, 0, rx), fill: { rad: [0, 0, rx], stops: [[0, c(strength)], [0.55, c(strength * 0.55)], [1, c(0)]] } }] };
}

export const isGroup = (x: Node): x is Group => (x as Group).kids !== undefined;

/** How many shapes a list holds, groups opened. */
export function countShapes(nodes: Node[]): number {
  let c = 0;
  for (const x of nodes) c += isGroup(x) ? countShapes(x.kids) : 1;
  return c;
}

// ------------------------------------------------------------------ painter 1: SVG
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
/** The defs (gradients, outlines to cut to) one SVG picture shares, each written once. */
export class SvgDefs {
  private seen = new Map<string, string>();
  readonly out: string[] = [];
  constructor(private prefix: string) {}
  private idOf(key: string, make: (id: string) => string): string {
    let id = this.seen.get(key);
    if (!id) { id = `${this.prefix}${this.seen.size}`; this.seen.set(key, id); this.out.push(make(id)); }
    return id;
  }
  paint(x: Paint): string {
    if (typeof x === 'string') return x;
    const stops = x.stops.map(([o, c]) => `<stop offset="${n1(o * 100)}%" stop-color="${esc(c)}"/>`).join('');
    if ('lin' in x) return `url(#${this.idOf('l' + JSON.stringify(x), (id) => `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${n1(x.lin[0])}" y1="${n1(x.lin[1])}" x2="${n1(x.lin[2])}" y2="${n1(x.lin[3])}">${stops}</linearGradient>`)})`;
    return `url(#${this.idOf('r' + JSON.stringify(x), (id) => `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${n1(x.rad[0])}" cy="${n1(x.rad[1])}" r="${n1(x.rad[2])}">${stops}</radialGradient>`)})`;
  }
  clip(d: string): string { return this.idOf('c' + d, (id) => `<clipPath id="${id}"><path d="${d}"/></clipPath>`); }
}
const num = (x: number) => String(Math.round(x * 1000) / 1000);
/** The list as SVG elements (no `<svg>` around them: compose.ts adds that). */
export function nodesToSvg(nodes: Node[], defs: SvgDefs, alpha = 1): string {
  let s = '';
  for (const x of nodes) {
    if (isGroup(x)) {
      const inner = nodesToSvg(x.kids, defs, alpha * (x.op ?? 1));
      if (!inner) continue;
      const tf = x.tf ? ` transform="matrix(${x.tf.map(num).join(' ')})"` : '';
      // (the outline to cut to is given in the group's own, moved, space: so it sits on an inner group)
      s += x.clip ? `<g${tf}><g clip-path="url(#${defs.clip(x.clip)})">${inner}</g></g>` : `<g${tf}>${inner}</g>`;
    } else {
      const a = alpha * (x.op ?? 1);
      if (a <= 0 || (!x.fill && !x.stroke)) continue;
      s += `<path d="${x.d}" fill="${x.fill ? defs.paint(x.fill) : 'none'}"`;
      if (x.evenodd) s += ' fill-rule="evenodd"';
      if (x.stroke) s += ` stroke="${x.stroke}" stroke-width="${num(x.sw ?? 1)}" stroke-linejoin="round" stroke-linecap="${x.butt ? 'butt' : 'round'}"`;
      if (a < 1) s += ` opacity="${num(a)}"`;
      s += '/>';
    }
  }
  return s;
}

// ------------------------------------------------------------------ painter 2: a canvas
/** The few things of a canvas the painter needs (so a test can hand it a stand-in). */
export interface Ctx2D {
  save(): void; restore(): void;
  transform(a: number, b: number, c: number, d: number, e: number, f: number): void;
  clip(path: Path2D, rule?: CanvasFillRule): void;
  fill(path: Path2D, rule?: CanvasFillRule): void;
  stroke(path: Path2D): void;
  createLinearGradient(x0: number, y0: number, x1: number, y1: number): CanvasGradient;
  createRadialGradient(x0: number, y0: number, r0: number, x1: number, y1: number, r1: number): CanvasGradient;
  globalAlpha: number; lineWidth: number; lineJoin: CanvasLineJoin; lineCap: CanvasLineCap;
  fillStyle: string | CanvasGradient | CanvasPattern; strokeStyle: string | CanvasGradient | CanvasPattern;
}
function canvasPaint(ctx: Ctx2D, x: Paint): string | CanvasGradient {
  if (typeof x === 'string') return x;
  const g = 'lin' in x ? ctx.createLinearGradient(x.lin[0], x.lin[1], x.lin[2], x.lin[3]) : ctx.createRadialGradient(x.rad[0], x.rad[1], 0, x.rad[0], x.rad[1], x.rad[2]);
  for (const [o, c] of x.stops) g.addColorStop(o, c);
  return g;
}
/** The list painted onto a canvas, in the canvas's current scale. */
export function paintNodes(ctx: Ctx2D, nodes: Node[], alpha = 1): void {
  for (const x of nodes) {
    if (isGroup(x)) {
      ctx.save();
      if (x.tf) ctx.transform(x.tf[0], x.tf[1], x.tf[2], x.tf[3], x.tf[4], x.tf[5]);
      if (x.clip) ctx.clip(new Path2D(x.clip));
      paintNodes(ctx, x.kids, alpha * (x.op ?? 1));
      ctx.restore();
    } else {
      const a = alpha * (x.op ?? 1);
      if (a <= 0 || (!x.fill && !x.stroke)) continue;
      const path = new Path2D(x.d);
      ctx.globalAlpha = a;
      if (x.fill) { ctx.fillStyle = canvasPaint(ctx, x.fill); ctx.fill(path, x.evenodd ? 'evenodd' : 'nonzero'); }
      if (x.stroke) { ctx.strokeStyle = x.stroke; ctx.lineWidth = x.sw ?? 1; ctx.lineJoin = 'round'; ctx.lineCap = x.butt ? 'butt' : 'round'; ctx.stroke(path); }
      ctx.globalAlpha = 1;
    }
  }
}
