// LAYER 7: MAKEUP AND MARKS. What a life has left on a face (a scar, a burn, a patch over a lost eye) and what a hand
// has put there (paint, a talisman, the powder of the court). Every mark is drawn from its own geometry (dna.ts
// `markGeometry`): where exactly, at what angle, how long, how many lines. Two people with "a scar on the cheek" never
// have the same one, and one person's never changes.

import type { MarkGeometry } from '../dna';
import { mix, rgba, shade } from '../color';
import { clipTo, ellipse, fill, glow, inked, line, move, mul, pen, poly, rect, spline, taper, turn, type Mat, type Node, type Pt } from '../display';
import { beardOf } from './face';
import type { Rig } from '../rig';
import { blot } from './bits';

/** A mark, drawn. `over`: the part of it that shows over hair that falls across the face (a patch's strap, a scar through a brow). `tf`: how a picture of the mark is moved and turned for this person. */
export interface MarkDrawing { nodes: Node[]; over: Node[]; tf: Mat }

const rad = (deg: number) => (deg * Math.PI) / 180;
/** Three points of a cut through (x, y) at an angle, `half` long each way, bowed by `bend`. */
function cut(x: number, y: number, deg: number, half: number, bend: number): Pt[] {
  const c = Math.cos(rad(deg)), s = Math.sin(rad(deg));
  return [[x - c * half, y - s * half], [x - s * bend, y + c * bend], [x + c * half, y + s * half]];
}

export function buildMark(r: Rig, m: MarkGeometry): MarkDrawing {
  const { cx, eyeY, eyeDX, browY, noseY, mouthY, chinY, hw } = r, nodes: Node[] = [], over: Node[] = [];
  /** The colours of healed flesh on this skin. */
  const flesh = mix(mix(r.skin, '#a23c3a', 0.62), r.skinLine, 0.22), pale = mix(r.skin, '#ffe9e2', 0.6);
  /** One healed cut: a dark line that thins to both ends, a pale edge beside it. */
  const scar = (pts: Pt[], w: number, to: Node[] = nodes) => {
    to.push(fill(taper(pts.map((q): Pt => [q[0] + 1, q[1] + 1.1]), (t) => (w + 0.8) * Math.sin(Math.PI * t) + 0.3), pale, 0.8));
    to.push(fill(taper(pts, (t) => w * Math.pow(Math.sin(Math.PI * t), 0.7) + 0.5), flesh));
  };
  /** Stitch marks across a cut. */
  const stitches = (pts: Pt[], n: number, len: number, to: Node[] = nodes) => {
    const a = pts[0], b = pts[pts.length - 1], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L, mid = pts[1];
    for (let i = 1; i <= n; i++) {
      const t = i / (n + 1), k = 4 * t * (1 - t), x = a[0] + dx * t + (mid[0] - (a[0] + b[0]) / 2) * k, y = a[1] + dy * t + (mid[1] - (a[1] + b[1]) / 2) * k;
      to.push(line(pen().M(x - nx * len, y - ny * len).L(x + nx * len, y + ny * len).d, flesh, 1.1, 0.85));
    }
  };
  let ax = cx, ay = eyeY, rot = m.rot;

  switch (m.kind) {
    case 'scar_brow': {
      // (a slash down through one brow: no hair grows on it, so the brow is broken there)
      ax = cx + m.side * (eyeDX + 2 + (m.detail - 2.5) * 2.2) + m.dx * 1.2; ay = browY + 1 + m.dy * 0.5; rot = 90 - m.side * 14 + m.rot * 1.6;
      const pts = cut(ax, ay, rot, (9 + (m.variant % 3) * 2.6) * m.len, m.bend * 1.6), gap = line(spline(cut(ax, ay, rot, 6, m.bend * 0.8)), r.skin, 4.2 * m.wide);
      for (const to of [nodes, over]) { to.push(gap); scar(pts, 2 * m.wide, to); if (m.variant >= 4) stitches(pts, 2, 2.6, to); }
      break;
    }
    case 'scar_cheek_left': case 'scar_cheek_right': {
      // (a cut across the cheek: one line, or the two or three of a claw)
      ax = cx + m.side * (eyeDX + 4) + m.dx; ay = eyeY + 31 + m.dy; rot = (m.side > 0 ? 180 - m.rot : m.rot) + m.side * -8;
      const half = 13 * m.len, c = Math.cos(rad(rot + 90)), s = Math.sin(rad(rot + 90));
      for (let i = 0; i < m.count; i++) {
        const off = (i - (m.count - 1) / 2) * 6.2, k = m.count > 1 ? 0.82 - Math.abs(off) * 0.02 : 1;
        const pts = cut(ax + c * off, ay + s * off, rot + i * 3, half * k, m.bend * 2.2);
        scar(pts, 2.1 * m.wide * (m.count > 1 ? 0.85 : 1));
        if (m.count === 1 && m.variant >= 3) stitches(pts, 2 + (m.detail % 3), 2.8);
      }
      if (m.count === 1 && m.variant === 2) { const e = cut(ax, ay, rot, half, m.bend * 2.2)[2]; scar(cut(e[0] - Math.cos(rad(rot - 38)) * 5, e[1] - Math.sin(rad(rot - 38)) * 5, rot - 38, 5.5, 0), 1.5 * m.wide); }
      break;
    }
    case 'scar_nose_bridge': {
      // (a cut across the bridge of the nose: short and level, long and run out onto one cheek, crossed by a second, or stitched)
      ax = cx + m.dx * 1.3; ay = eyeY + 9 + m.dy; rot = m.rot * 1.5;
      const long = m.variant === 1 || m.variant === 2, half = (9 + m.detail * 1.5) * m.len * (long ? 1.5 : 1);
      if (long) { ax += m.side * 9; rot += m.side * 9; }
      if (m.variant >= 4) { ax += m.side * (2 + m.detail); rot = m.rot * 2.4 + m.side * (m.variant === 5 ? 14 : -6); }
      const pts = cut(ax, ay, rot, half, -1.5 + m.bend * 1.5);
      scar(pts, 2 * m.wide);
      if (m.variant === 3) scar(cut(ax + m.side * 2, ay, rot + 62 + m.detail * 5, 8 * m.len, m.bend), 1.7 * m.wide);
      if (m.variant >= 4) stitches(pts, 2 + (m.detail % 3), 2.2 + (m.detail % 2) * 0.8);
      break;
    }
    case 'scar_chin': {
      // (a nick on the chin, to one side of the mouth)
      // (where a beard grows, the nick lies beside it, on the jaw)
      const bd = beardOf(r), bearded = bd.long > 0.03 || bd.id === 'goatee' || bd.id === 'full';
      ax = cx + m.side * ((bearded ? 17 : 6) + Math.abs(m.dx) * 1.4); ay = (mouthY + chinY) / 2 + (bearded ? -3 : 3) + m.dy * 0.5; rot = 90 + m.rot * 0.75 + (bearded ? m.side * 18 : 0);
      scar(cut(ax, ay, rot, 7.5 * m.len, m.bend * 1.2), 1.9 * m.wide);
      if (m.count > 1) scar(cut(ax + m.side * 5.5, ay + 1.5, rot + 9, 5 * m.len, m.bend), 1.5 * m.wide);
      break;
    }
    case 'scar_eye_vertical': {
      // (a blade drawn down through the eye, from above the brow to the cheek: it shows on the skin, never on the eye itself)
      ax = cx + m.side * eyeDX + m.dx * 2; ay = eyeY + 2 + m.dy * 0.9; rot = 90 + m.rot * 1.9 - m.side * 11;
      const ex = cx + m.side * eyeDX, pts = cut(ax, ay, rot, (21 + m.detail * 2.2) * m.len, (m.bend >= 0 ? 1 : -1) * (3.2 + Math.abs(m.bend) * 3));
      const skinOnly = rect(0, 0, 320, 340) + ellipse(ex, eyeY - r.eyeH * 0.1, r.eyeW + 2, r.eyeH * 1.2);
      const gap = line(spline(cut(ax + (pts[0][0] - ax) * 0.6, browY, rot, 4.5, 0)), r.skin, 3.6 * m.wide);
      const kids: Node[] = [gap]; scar(pts, 2.3 * m.wide, kids);
      if (m.variant >= 3) stitches(pts, 3, 2.6, kids);
      if (m.variant === 2) scar(cut(pts[2][0] + m.side * 3, pts[2][1] - 5, rot + m.side * 40, 5.5, 0), 1.5 * m.wide, kids);
      nodes.push(clipTo(skinOnly, kids));
      // (over the hair: only the part above the eye)
      over.push(clipTo(`M0 0L320 0L320 ${eyeY - r.eyeH - 2}L0 ${eyeY - r.eyeH - 2}Z`, kids));
      break;
    }
    case 'burn_jaw': {
      // (old fire along the jaw and the lower cheek)
      const big = m.count > 1 ? 1.2 : 1;
      ax = cx + m.side * (r.jawW - 1 + m.dx * 0.4); ay = r.jawY - 10 + m.dy * 0.8;
      const d = r.dice(`burn:${m.variant}:${m.detail}`), next = () => d.next(), red = mix(r.skin, '#b03a2e', 0.5), deep = mix(r.skin, '#6a2420', 0.6);
      const rx = 11.5 * m.len * big, ry = Math.min(16 * m.wide * big, ay - eyeY - 15);
      // (old fire: mottled skin, several patches run together, darker where they lie over one another; no single edge to it)
      const kids: Node[] = [glow(ax, ay, rx * 1.5, ry * 1.35, red, 0.85)];
      for (let i = 0; i < 4; i++) kids.push(glow(ax + d.range(-rx * 0.45, rx * 0.45), ay + d.range(-ry * 0.6, ry * 0.6), rx * d.range(0.5, 0.8), ry * d.range(0.3, 0.5), red, 0.55));
      for (let i = 0; i < 3; i++) kids.push(fill(spline(blot(ax + d.range(-rx * 0.4, rx * 0.4), ay + d.range(-ry * 0.55, ry * 0.55), d.range(2.2, 4), d.range(2, 3.4), 0.35, next, 7), true), deep, 0.45));
      for (let i = 0; i < 2 + (m.detail % 2); i++) { const y = ay - ry * 0.45 + i * ry * 0.42; kids.push(line(pen().M(ax - rx * 0.5, y + d.range(-2, 2)).Q(ax + d.range(-2, 2), y - 3.5, ax + rx * 0.5, y + d.range(-2, 2)).d, deep, 1, 0.5)); }
      nodes.push(clipTo(r.headPath, kids), clipTo(ellipse(ax, ay, rx * 1.4, ry * 1.3), [line(r.headPath, r.skinLine, 2.1)]));
      rot = 0;
      break;
    }
    case 'eyepatch_left': case 'eyepatch_right': {
      // (a patch over a lost eye, on a cord round the head. Worn over the hair, so all of it is drawn over.)
      ax = cx + m.side * eyeDX; ay = eyeY + 1; rot = 0;
      const c = ['#1c1a22', '#2a1f18', '#1f2530', '#33161a'][m.tone], ink = '#08070c', w = r.eyeW + 4.5, h = r.eyeH + 8.5;
      const far: Pt = [cx - m.side * (hw + 5), eyeY - 40 - m.dy], near: Pt = [cx + m.side * (hw + 6), eyeY - 7 + m.dy * 0.4];
      over.push(line(pen().M(far[0], far[1]).Q(cx - m.side * 4, far[1] + 13, ax - m.side * (w - 3), ay - h * 0.5).M(ax + m.side * (w - 3), ay - 3).L(near[0], near[1]).d, ink, 3.6));
      const shape = m.variant < 2 ? spline([[ax - w, ay - h * 0.62], [ax + w, ay - h * 0.62], [ax + w * 0.92, ay + h * 0.3], [ax, ay + h], [ax - w * 0.92, ay + h * 0.3]], true, 0.75)
        : m.variant < 4 ? spline(blot(ax, ay, w, h * 0.86, 0, () => 0.5, 10), true)
        : poly([[ax - w, ay - h * 0.7], [ax + w, ay - h * 0.7], [ax + w * 0.82, ay + h * 0.76], [ax - w * 0.82, ay + h * 0.76]], true);
      over.push(inked(shape, c, ink, 1.8), clipTo(shape, [fill(ellipse(ax - 4, ay - h * 0.4, w * 0.7, h * 0.3), '#ffffff', 0.1), ...(m.detail >= 3 ? [line(spline(blot(ax, ay, w - 3, h * 0.72, 0, () => 0.5, 10), true), mix(c, '#b8a070', 0.6), 1, 0.8)] : [])]));
      if (m.detail === 5) over.push(inked(ellipse(ax, ay, 2.4), '#c9a25a', ink, 0.9));
      break;
    }
    case 'beauty_mark': {
      // (a small dark mole: under an eye, or beside the mouth)
      if (m.variant < 3) { ax = cx + m.side * (eyeDX + 6 + m.dx * 0.6); ay = eyeY + r.eyeH + 8.5 + m.dy * 0.3; } else { ax = cx + m.side * (r.mouthW * 0.5 + 6 + m.dx * 0.3); ay = mouthY + 6 + m.dy * 0.5; }
      nodes.push(fill(ellipse(ax, ay, 2.3 * m.wide, 2.1 * m.wide), mix(r.skinLine, '#1a0e0a', 0.65)));
      rot = 0;
      break;
    }
    case 'forehead_talisman': {
      // (a sign painted between the brows in cinnabar: the mark of a vow, a sect or a seal)
      ax = cx + m.dx * 0.2; ay = browY - 8.5 + m.dy * 0.35; rot = 0;
      const c = ['#c9202e', '#d94a1e', '#b01848', '#d8a21e'][m.tone], k = 1.12 + m.len * 0.3, sign: Node[] = [];
      const P = (x: number, y: number): Pt => [ax + x * k, ay + y * k];
      switch (m.variant) {
        case 0: sign.push(fill(spline([P(0, -7.5), P(2.6, 0), P(0, 7.5), P(-2.6, 0)], true, 0.7), c)); break; // a flame's tongue
        case 1: sign.push(fill(ellipse(ax, ay, 3.4 * k), c)); break; // a dot of cinnabar
        case 2: sign.push(fill(poly([P(0, -7), P(4, 0), P(0, 7), P(-4, 0)], true), c), fill(ellipse(ax, ay, 1.3), r.skin)); break; // a lozenge
        case 3: for (const dx of [-4.2, 0, 4.2]) sign.push(fill(spline([P(dx, dx ? -4.5 : -7.5), P(dx + 1.5, 0), P(dx, dx ? 4 : 6), P(dx - 1.5, 0)], true, 0.7), c)); break; // three strokes
        case 4: sign.push(fill(taper([P(-5.5, -2.5), P(0, -7.5), P(5.5, -2.5)], (t) => 3.2 * Math.sin(Math.PI * t) + 0.4), c), fill(ellipse(ax, ay + 2.5 * k, 2.6 * k), c)); break; // a crescent over a dot
        default: sign.push(fill(spline([P(0, -8.5), P(2.8, -1), P(0, 4.5), P(-2.8, -1)], true, 0.7), c), ...([-1, 1] as const).map((s) => fill(spline([P(s * 6.8, -4.5), P(s * 2.4, 0.4), P(s * 1.5, 5), P(s * 5.6, 1.2)], true, 0.7), c))); // a lotus: three petals
      }
      nodes.push(...sign);
      over.push({ kids: sign, op: 0.88 });
      break;
    }
    case 'warpaint_stripe': {
      // (paint for war or for the gang, worn the wearer's own way)
      ax = cx; ay = eyeY + 10; rot = 0;
      const c = ['#b3202e', '#1f4a7a', '#d9a21e', '#3c2a5c'][m.tone], kids: Node[] = [], k = m.wide;
      switch (m.variant) {
        case 0: kids.push(fill(taper([[cx - eyeDX - 19, eyeY + 18 + m.dy * 0.6], [cx, eyeY + 15 + m.dy * 0.6], [cx + eyeDX + 19, eyeY + 18 + m.dy * 0.6]], (t) => 7.6 * k * Math.pow(Math.sin(Math.PI * t), 0.45) + 0.3), c, 0.9)); break; // one stroke of a finger over the nose, from cheek to cheek
        case 1: for (const s of [-1, 1] as const) for (let i = 0; i < 2; i++) kids.push(fill(taper([[cx + s * (eyeDX - 9 + i * 2), eyeY + 22 + i * 8 + m.dy * 0.5], [cx + s * (eyeDX + 6), eyeY + 26 + i * 8 + m.dy * 0.5], [cx + s * (eyeDX + 22), eyeY + 25 + i * 7 + m.dy * 0.5]], (t) => (3.4 - t * 1.6) * k), c, 0.92)); break; // two bars on each cheek
        case 2: for (let i = 0; i < 3; i++) { const x = cx + m.side * (eyeDX - 9 + i * 9 + m.dx * 0.4); kids.push(fill(taper([[x, eyeY + 15], [x + m.side * 1.5, eyeY + 30], [x + m.side * 4, eyeY + 44 + m.len * 5 - i * 3]], (t) => (2.9 - t * 1.8) * k), c, 0.92)); } break; // three fingers dragged down one cheek
        case 3: for (const s of [-1, 1] as const) kids.push(fill(taper([[cx + s * (eyeDX + m.dx * 0.4), eyeY + r.eyeH + 3], [cx + s * (eyeDX + 1 + m.dx * 0.4), eyeY + 28], [cx + s * (eyeDX - 1 + m.dx * 0.4), eyeY + 40 + m.len * 12]], (t) => (3.6 - t * 2.4) * k), c, 0.92)); break; // a line down from each eye
        case 4: for (const s of [-1, 1] as const) kids.push(fill(poly([[cx + s * (eyeDX - 8 + m.dx * 0.3), eyeY + 20], [cx + s * (eyeDX + 9 + m.dx * 0.3), eyeY + 20], [cx + s * (eyeDX + 1 + m.dx * 0.3), eyeY + 37 + m.len * 8]], true), c, 0.92)); break; // a fang under each eye
        default: for (const s of [-1, 1] as const) kids.push(fill(taper([[cx + s * (eyeDX - 7), eyeY + 25 + m.dy * 0.4], [cx + s * (eyeDX + 12), eyeY + 21 + m.dy * 0.4], [cx + s * (hw - 5), eyeY + 6 + m.dy * 0.4]], (t) => 5.2 * k * Math.pow(Math.sin(Math.PI * t), 0.7) + 0.3), c, 0.9)); // a wing along each cheekbone, swept up to the temple
      }
      nodes.push(clipTo(r.headPath, kids));
      break;
    }
    default:
  }
  // (a scar is on the skin: none of it is drawn past the edge of the face)
  if (m.kind.startsWith('scar')) {
    const eyes = rect(0, 0, 320, 340) + ellipse(cx - eyeDX, eyeY - r.eyeH * 0.1, r.eyeW + 4, r.eyeH * 1.4) + ellipse(cx + eyeDX, eyeY - r.eyeH * 0.1, r.eyeW + 4, r.eyeH * 1.4);
    const a = nodes.splice(0), b = over.splice(0);
    if (a.length) nodes.push(clipTo(r.headPath, [clipTo(eyes, a)]));
    if (b.length) over.push(clipTo(r.headPath, [clipTo(eyes, b)], 0.8));
  }
  // (a picture of the mark, drawn centred on the face, is carried to this person's own place and angle)
  const home: Record<string, Pt> = { scar_brow: [cx + m.side * 29, 122], scar_cheek_left: [cx - 31, 173], scar_cheek_right: [cx + 31, 173], scar_nose_bridge: [cx, 151], scar_chin: [cx + m.side * 8, 200], scar_eye_vertical: [cx + m.side * 27, 144], burn_jaw: [cx + m.side * 36, 190], eyepatch_left: [cx - 27, 143], eyepatch_right: [cx + 27, 143], beauty_mark: [cx + m.side * 33, 160], forehead_talisman: [cx, 110], warpaint_stripe: [cx, 152] };
  const h = home[m.kind] ?? [cx, eyeY];
  const tf = mul(move(ax - h[0], ay - h[1]), turn(m.kind.startsWith('scar') ? m.rot : 0, h[0], h[1], m.kind.startsWith('scar') ? m.len : 1));
  return { nodes, over, tf };
}

/** The powder and paint of the court (`formalMakeup`): colour winged out from the eyes, rouge, a flower on a lady's brow. The lips are painted where the mouth is drawn. */
export function buildMakeup(r: Rig): Node[] {
  const { cx, eyeY, eyeDX, eyeW, eyeH, browY, man } = r, out: Node[] = [], red = '#c9303e';
  for (const s of [-1, 1] as const) {
    const X = (x: number) => cx + s * x;
    // (colour on the outer corner of the lid, drawn out in a wing: it sits on the lash line, a part of the eye)
    const wing = pen().M(X(eyeDX + eyeW * 0.2), eyeY - eyeH - 0.6).Q(X(eyeDX + eyeW * 0.8), eyeY - eyeH - 1.6, X(eyeDX + eyeW + (man ? 5 : 9)), eyeY - eyeH * 0.5 - (man ? 3.5 : 6)).Q(X(eyeDX + eyeW + 2), eyeY - eyeH * 0.2, X(eyeDX + eyeW * 0.86), eyeY - eyeH * 0.1).Q(X(eyeDX + eyeW * 0.7), eyeY - eyeH * 0.75, X(eyeDX + eyeW * 0.2), eyeY - eyeH - 0.6).Z().d;
    out.push(fill(wing, red, man ? 0.5 : 0.78));
    // (rouge high on the cheek)
    out.push(glow(X(eyeDX + 7), eyeY + 21, 15, 9, '#f0506a', man ? 0.18 : 0.42));
  }
  if (!man) {
    // (the mark of the court, low between a lady's brows where no fringe hides it: one petal, a dot to either side)
    const fx = cx, fy = browY - 3;
    out.push(fill(spline([[fx, fy - 6.5], [fx + 2.7, fy - 1], [fx, fy + 4.2], [fx - 2.7, fy - 1]], true, 0.7), red), fill(ellipse(fx - 5.4, fy + 0.6, 1.3, 1.3), red), fill(ellipse(fx + 5.4, fy + 0.6, 1.3, 1.3), red));
  }
  return out;
}

