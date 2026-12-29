// Pixel art drawn in code. Every function here paints one small picture.
// Nothing outside src/assets should care HOW a picture is made — see manifest.ts.

import type { TilesetDef } from '../data/floors';

export type Ctx = CanvasRenderingContext2D;
type Painter = (c: Ctx) => void;

export const hex = (n: number) => '#' + n.toString(16).padStart(6, '0');
export function r(c: Ctx, x: number, y: number, w: number, h: number, color: string | number) {
  c.fillStyle = typeof color === 'number' ? hex(color) : color;
  c.fillRect(x, y, w, h);
}
/** a number colour made lighter (k > 1) or darker (k < 1) */
export function shade(n: number, k: number): string {
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(v * k)));
  return hex((f((n >> 16) & 255) << 16) | (f((n >> 8) & 255) << 8) | f(n & 255));
}

/** any colour this file is handed, as a number ('#abc' and '#aabbcc'; anything else is a mid grey) */
export function num(col: string | number): number {
  if (typeof col === 'number') return col;
  if (/^#[0-9a-f]{6}$/i.test(col)) return parseInt(col.slice(1), 16);
  if (/^#[0-9a-f]{3}$/i.test(col)) return parseInt(col[1] + col[1] + col[2] + col[2] + col[3] + col[3], 16);
  return 0x808080;
}
/** two colours mixed: t = 0 is all `a`, t = 1 is all `b` */
export function mix(a: string | number, b: string | number, t: number): string {
  const x = num(a), y = num(b), f = (sh: number) => Math.round(((x >> sh) & 255) * (1 - t) + ((y >> sh) & 255) * t);
  return hex((f(16) << 16) | (f(8) << 8) | f(0));
}
/** a colour lifted towards white by t (a highlight) */
export const lite = (col: string | number, t: number): string => mix(col, 0xffffff, t);
/** a colour sunk towards a cool dark by t (a shadow: never plain black, so shade keeps its hue) */
export const dim = (col: string | number, t: number): string => mix(col, 0x140c22, t);

const lumOf = (n: number): number => ((n >> 16) & 255) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11;
/** Is this ground a loud red (a demon land's)? */
const isRed = (n: number): boolean => { const R = (n >> 16) & 255, G = (n >> 8) & 255, B = n & 255; return R >= 20 && R > G * 1.9 && R > B * 1.9; };
/**
 * Red is the colour of what hurts (a blow to come, a pool of fire, a demon's shot), so no ground is ever red: a red
 * ground is painted as basalt, a cool charcoal as light as the red was, and keeps its fire in a few thin veins.
 */
function basalt(n: number): number {
  if (!isRed(n)) return n;
  const v = Math.round(25 + ((n >> 16) & 255) * 0.2);
  return ((v + 2) << 16) | ((v - 1) << 8) | (v + 6);
}
/** A grey stone, cooled and sunk a little (a crag, a boulder): the ground it stands on is warm. A stone of any other colour is left as it is. */
function coolStone(n: number, t = 0.3): number {
  const R = (n >> 16) & 255, G = (n >> 8) & 255, B = n & 255;
  return Math.max(R, G, B) - Math.min(R, G, B) < 30 ? num(mix(n, 0x364260, t)) : n;
}
/** A block of a tile that runs off one edge and comes back on the other (x and y from 0 to 15), so the tile has no seam. */
function wrap(c: Ctx, x: number, y: number, w: number, h: number, color: string | number): void {
  for (const ox of [0, -16]) for (const oy of [0, -16]) r(c, x + ox, y + oy, w, h, color);
}
/** A small steady scatter: the same picture every time, with no dice (0..1 for a pixel and a salt). */
export function grit(x: number, y: number, salt = 0): number {
  let n = (x * 374761393 + y * 668265263 + salt * 2147483647) | 0;
  n = (n ^ (n >>> 13)) * 1274126177; n = n ^ (n >>> 16);
  return ((n >>> 0) % 1000) / 1000;
}
/** Break up a flat surface with a faint scatter of darker and lighter pixels (wood grain, plaster, stone, thatch). */
export function texture(c: Ctx, x: number, y: number, w: number, h: number, salt = 0, strength = 0.1, amount = 0.16): void {
  const was = c.globalCompositeOperation; c.globalCompositeOperation = 'source-atop'; // (never on bare canvas)
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const g = grit(x + i, y + j, salt);
    if (g < amount) r(c, x + i, y + j, 1, 1, `rgba(20,12,34,${strength})`);
    else if (g > 1 - amount * 0.6) r(c, x + i, y + j, 1, 1, `rgba(255,255,255,${strength * 0.8})`);
  }
  c.globalCompositeOperation = was;
}
/** A filled disc of crisp pixels, centred on the pixel (x, y). */
export function disc(c: Ctx, x: number, y: number, rad: number, color: string | number): void {
  for (let dy = -rad; dy <= rad; dy++) { const half = Math.floor(Math.sqrt(rad * rad - dy * dy) + 0.35); r(c, x - half, y + dy, half * 2 + 1, 1, color); }
}
/** Light spilling from a point: crisp rings laid one in another, added to what is under them (never blurred). */
export function halo(c: Ctx, x: number, y: number, rad: number, color: string | number, strength = 0.15): void {
  c.save(); c.globalCompositeOperation = 'lighter';
  const step = Math.max(1, Math.round(rad / 3));
  for (let i = rad; i > 0; i -= step) { c.globalAlpha = strength; disc(c, x, y, i, color); }
  c.restore();
}
export type Glow = [x: number, y: number, rad: number, color: string | number, strength?: number];
/** A picture, then the light of its lanterns, windows and fires laid over it and round it. */
export function lit(paint: Painter, glows: Glow[]): Painter {
  return (c) => { paint(c); for (const [x, y, rad, color, strength] of glows) halo(c, x, y, rad, color, strength); };
}
/** A paper lantern (4 x 6, hung by its top-left corner): red silk, a warm heart. Give it a `Glow` at (x + 1, y + 3). */
export function lantern(c: Ctx, x: number, y: number): void {
  r(c, x + 1, y - 1, 2, 1, '#3a2412'); r(c, x, y, 4, 5, '#e0502a'); r(c, x, y, 4, 1, '#c9a23a'); r(c, x, y + 4, 4, 1, '#8a2a1c');
  r(c, x + 1, y + 1, 2, 3, '#ffb648'); r(c, x + 1, y + 2, 1, 1, '#fff0b0'); r(c, x + 1, y + 5, 2, 1, '#ffd23e');
}
/** A window with a lamp behind it: a dark frame, warm paper panes, a brighter heart. */
export function windowLit(c: Ctx, x: number, y: number, w: number, h: number, frame = '#4a2e18'): void {
  r(c, x, y, w, h, frame); r(c, x + 1, y + 1, w - 2, h - 2, '#ffd27a'); r(c, x + 1, y + 1, w - 2, Math.max(1, (h - 2) >> 1), '#ffe8a0');
  r(c, x + (w >> 1) - 1, y + 2, 2, Math.max(1, h - 5), '#fff6d0');
  r(c, x + (w >> 1), y + 1, 1, h - 2, frame); r(c, x + 1, y + (h >> 1), w - 2, 1, frame); r(c, x, y + h - 1, w, 1, dim(frame, 0.4));
}
/** A tiled roof in three steps (its eaves at row y + 17): courses of tile, a pale ridge, a shadow under the eaves. */
export function tiledRoof(c: Ctx, x: number, y: number, w: number, color: string): void {
  const steps: [number, number, number, number][] = [[x, y + 10, w, 8], [x + 5, y + 4, w - 10, 7], [x + 12, y, w - 24, 5]];
  for (const [sx, sy, sw, sh] of steps) r(c, sx, sy, sw, sh, color);
  for (const [sx, sy, sw, sh] of steps) {
    r(c, sx, sy, sw, 1, lite(color, 0.28)); // the lip of each step catches the light
    for (let j = sy + 2; j < sy + sh; j += 2) for (let i = sx + ((j >> 1) % 2 ? 0 : 2); i < sx + sw - 1; i += 4) { r(c, i, j, 3, 1, dim(color, 0.22)); r(c, i + 3, j - 1, 1, 2, dim(color, 0.4)); }
    r(c, sx + sw - 3, sy, 3, sh, 'rgba(20,12,34,0.22)'); r(c, sx, sy, 2, sh, 'rgba(255,255,255,0.10)');
  }
  r(c, x + 12, y, w - 24, 1, lite(color, 0.5)); r(c, x + 14, y - 1, w - 28, 1, dim(color, 0.3)); // the ridge
  r(c, x, y + 17, w, 2, dim(color, 0.6)); r(c, x + 1, y + 19, w - 2, 1, 'rgba(20,12,34,0.35)');
}

/** Light from the upper left: the top and left edges of a shape are lifted, the bottom and right are sunk. */
function sculpt(c: Ctx, w: number, h: number): void {
  const img = c.getImageData(0, 0, w, h), d = img.data, src = new Uint8ClampedArray(d);
  const open = (x: number, y: number) => x < 0 || y < 0 || x >= w || y >= h || src[(y * w + x) * 4 + 3] < 60;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4;
    if (src[i + 3] < 200) continue;
    const up = open(x, y - 1), down = open(x, y + 1), left = open(x - 1, y), right = open(x + 1, y);
    let k = 0;
    if (up && !down) k = 0.24; else if (down && !up) k = -0.3;
    else if (left && !right) k = 0.12; else if (right && !left) k = -0.2;
    if (k === 0) continue;
    if (k < 0 && Math.min(src[i], src[i + 1], src[i + 2]) > 215) continue; // (a flame's white heart stays white)
    for (let j = 0; j < 3; j++) d[i + j] = k > 0 ? src[i + j] + (255 - src[i + j]) * k : src[i + j] * (1 + k) + [20, 12, 34][j] * -k;
  }
  c.putImageData(img, 0, 0);
}

/**
 * Paint something, give it a lit edge and a shaded one, then wrap it in a 1-pixel dark outline so it reads at a
 * glance against any ground. `flat`: no edge light (for a picture that is shaded by hand already).
 */
export function outlined(w: number, h: number, paint: Painter, outline = '#0c0810', flat = false): Painter {
  return (c) => {
    const a = document.createElement('canvas'); a.width = w; a.height = h;
    const ac = a.getContext('2d', { willReadFrequently: true })!;
    paint(ac);
    if (!flat) sculpt(ac, w, h);
    const b = document.createElement('canvas'); b.width = w; b.height = h;
    const bc = b.getContext('2d')!;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) bc.drawImage(a, dx, dy);
    bc.globalCompositeOperation = 'source-in';
    bc.fillStyle = outline; bc.fillRect(0, 0, w, h);
    c.drawImage(b, 0, 0);
    c.drawImage(a, 0, 0);
  };
}

// ------------------------------------------------------------------ people

export type Head = 'short' | 'bald' | 'topknot' | 'long' | 'messy' | 'hood' | 'horns' | 'bighorns' | 'crown' | 'helm' | 'skull' | 'hat';
export type Extra = 'robe' | 'sash' | 'beard' | 'cape' | 'staff' | 'bow' | 'blade' | 'wings' | 'ribs' | 'pauldrons' | 'tusks' | 'apron' | 'tatters' | 'ghost' | 'ears' | 'spider' | 'plate' | 'flask' | 'club' | 'eyes';
export interface Look {
  skin: string; hair: string; top: string; top2?: string; pants: string; shoes: string;
  head: Head;
  eye?: string; // eye colour (glowing eyes for monsters)
  extra?: Extra[];
  wide?: boolean;
  hunch?: boolean;
}

export const PERSON_W = 24, PERSON_H = 30;

/** frame 0 = standing, 1 and 2 = the two steps of a walk */
export function person(look: Look, frame: number): Painter {
  const ex = look.extra ?? [];
  const ox = 4, oy = 6 + (look.hunch ? 1 : 0);
  const bw = look.wide ? 10 : 8, bx = ox + (look.wide ? 3 : 4);
  const bob = frame === 0 ? 0 : -1;
  // what shines on this one: bright eyes, the head of a staff, a flask
  const glows: Glow[] = [];
  const en = num(look.eye ?? '#1a1020');
  const sum = (col: string) => { const n = num(col); return ((n >> 16) & 255) + ((n >> 8) & 255) + (n & 255); };
  const brightEye = sum(look.eye ?? '#1a1020') > 330, paleSkin = sum(look.skin) > 380;
  if (brightEye && !paleSkin) glows.push([ox + 8, oy + 5 + bob, 2, en, 0.11]);
  if (ex.includes('staff')) glows.push([bx + bw + 1, oy + bob, 2, look.eye ?? '#ffd23e', 0.16]);
  if (ex.includes('flask')) glows.push([bx + bw + 2, oy + 12 + bob, 2, look.top2 ?? '#44ffcc', 0.2]);
  return lit(outlined(PERSON_W, PERSON_H, (c) => {
    const robe = ex.includes('robe'), ghost = ex.includes('ghost');
    const murk = sum(look.top) < 190; // (a robe near black is given more light, or it is a blot)
    const T = murk ? lite(look.top, 0.1) : look.top, TD = dim(T, murk ? 0.2 : 0.34), TL = lite(T, murk ? 0.34 : 0.2), trim = look.top2;
    const S = look.skin, SD = dim(S, 0.26), SL = lite(S, 0.3);
    const H = look.hair, HD = dim(H, 0.32), HL = lite(H, 0.32);
    const P = look.pants, PD = dim(P, 0.34);
    const GOLD = '#ffd23e', STEEL = '#eef4fa', STEEL_D = '#93a2b4', WOODC = '#6a4a2a', WOODL = '#9a744a';
    // behind the body
    if (ex.includes('spider')) {
      // the half-spider folk: a dark abdomen and six legs arching out behind
      const d = '#140e20', dl = '#3a2c54';
      r(c, bx - 1, oy + 13, bw + 2, 6, d); r(c, bx, oy + 13, bw - 2, 1, dl); r(c, ox + 7, oy + 15, 2, 2, look.eye ?? dl);
      for (let i = 0; i < 3; i++) {
        const y = oy + 8 + i * 3 + bob, wig = (i + frame) % 2;
        r(c, bx - 3, y, 3, 1, d); r(c, bx - 4, y + 1, 1, 3 + wig, d); r(c, bx - 3, y, 1, 1, dl);
        r(c, bx + bw, y, 3, 1, d); r(c, bx + bw + 3, y + 1, 1, 4 - wig, d); r(c, bx + bw + 2, y, 1, 1, dl);
      }
    }
    if (ex.includes('wings')) {
      const wc = trim ?? T, wd = dim(wc, 0.35), wl = lite(wc, 0.25);
      r(c, bx - 4, oy + 6 + bob, 4, 7, wc); r(c, bx + bw, oy + 6 + bob, 4, 7, wc); r(c, bx - 5, oy + 5 + bob, 2, 4, wc); r(c, bx + bw + 3, oy + 5 + bob, 2, 4, wc);
      r(c, bx - 4, oy + 11 + bob, 4, 2, wd); r(c, bx + bw, oy + 11 + bob, 4, 2, wd);
      r(c, bx - 5, oy + 5 + bob, 1, 4, wl); r(c, bx - 3, oy + 6 + bob, 1, 5, wl); r(c, bx + bw + 4, oy + 5 + bob, 1, 4, wl); r(c, bx + bw + 2, oy + 6 + bob, 1, 5, wl);
    }
    if (ex.includes('cape')) {
      const cc = trim ?? '#440000', cd = dim(cc, 0.4);
      r(c, bx - 1, oy + 8 + bob, bw + 2, 11 - bob, cc);
      for (let i = 1; i < bw + 2; i += 3) r(c, bx - 1 + i, oy + 14, 1, 5, cd);
      r(c, bx - 1, oy + 18, bw + 2, 1, cd);
    }
    // legs
    const l1 = frame === 1 ? 4 : 5, l2 = frame === 2 ? 4 : 5;
    if (ghost) {
      // no legs: a ragged trailing hem
      for (let i = 0; i < bw; i += 2) { r(c, bx + i, oy + 15, 1, 3 + ((i + frame) % 3), T); r(c, bx + i + 1, oy + 15, 1, 1 + ((i + frame) % 2), TD); }
    } else if (robe) {
      r(c, bx, oy + 15, bw, 5, T); r(c, bx - 1, oy + 18, bw + 2, 2, T);
      r(c, bx + bw - 2, oy + 15, 2, 5, TD); r(c, bx + bw, oy + 18, 1, 2, TD); r(c, bx, oy + 15, 1, 3, TL);
      r(c, ox + 8, oy + 16, 1, 4, TD); r(c, bx + 2, oy + 17, 1, 3, TD);
      r(c, bx - 1, oy + 19, bw + 2, 1, trim ? dim(trim, 0.15) : TD);
      r(c, ox + 5 + (frame === 1 ? -1 : 0), oy + 20, 3, 1, look.shoes); r(c, ox + 9 + (frame === 2 ? 1 : 0), oy + 20, 3, 1, look.shoes);
    } else {
      r(c, ox + 5, oy + 15, 3, l1, P); r(c, ox + 7, oy + 16, 1, l1 - 1, PD); r(c, ox + 5, oy + 14 + l1, 3, 1, look.shoes); r(c, ox + 4, oy + 15 + l1, 4, 1, look.shoes);
      r(c, ox + 8, oy + 15, 3, l2, P); r(c, ox + 10, oy + 15, 1, l2, PD); r(c, ox + 8, oy + 14 + l2, 3, 1, look.shoes); r(c, ox + 8, oy + 15 + l2, 4, 1, look.shoes);
      r(c, ox + 5, oy + 15, 6, 1, PD);
      r(c, ox + 4, oy + 15 + l1, 1, 1, lite(look.shoes, 0.3)); r(c, ox + 8, oy + 15 + l2, 1, 1, lite(look.shoes, 0.3));
    }
    // body + arms
    r(c, bx, oy + 8 + bob, bw, 7 - bob, T); r(c, bx + bw - 2, oy + 9 + bob, 2, 6 - bob, TD); r(c, bx, oy + 8 + bob, 1, 6, TL); r(c, bx + 1, oy + 8 + bob, bw - 3, 1, TL);
    r(c, bx - 1, oy + 9 + bob, 1, 4, T); r(c, bx + bw, oy + 9 + bob, 1, 4, TD);
    r(c, bx - 1, oy + 13 + bob, 1, 1, S); r(c, bx + bw, oy + 13 + bob, 1, 1, SD);
    r(c, ox + 6, oy + 8 + bob, 4, 1, trim && !ex.includes('wings') ? trim : TD); // the collar, in the head's shade
    if (trim && !ex.includes('cape') && !ex.includes('wings')) { r(c, ox + 7, oy + 8 + bob, 2, 6, trim); r(c, ox + 8, oy + 10 + bob, 1, 4, dim(trim, 0.3)); }
    if (!robe && !ghost && !ex.includes('sash') && !ex.includes('ribs') && !ex.includes('apron')) { r(c, bx, oy + 14, bw, 1, dim(T, 0.55)); r(c, ox + 7, oy + 14, 2, 1, '#c9a23a'); }
    if (ex.includes('sash')) { const sc = trim ?? '#cc2222'; r(c, bx, oy + 13 + bob, bw, 1, sc); r(c, bx + bw - 2, oy + 13 + bob, 2, 1, dim(sc, 0.3)); r(c, ox + 6, oy + 14 + bob, 1, 2, sc); r(c, ox + 6, oy + 13 + bob, 1, 1, lite(sc, 0.35)); }
    if (ex.includes('apron')) { const ac = trim ?? '#555533'; r(c, bx + 1, oy + 10 + bob, bw - 2, 6, ac); r(c, bx + 1, oy + 10 + bob, bw - 2, 1, lite(ac, 0.3)); r(c, bx + bw - 2, oy + 11 + bob, 1, 5, dim(ac, 0.3)); r(c, bx + 2, oy + 13 + bob, 2, 1, dim(ac, 0.35)); }
    if (ex.includes('ribs')) for (let i = 0; i < 3; i++) r(c, bx + 1, oy + 9 + bob + i * 2, bw - 2, 1, trim ?? '#111111');
    if (ex.includes('plate')) { const pc = trim ?? '#888888'; r(c, bx + 1, oy + 11 + bob, bw - 2, 1, pc); r(c, bx + 1, oy + 9 + bob, 1, 1, pc); r(c, bx + bw - 2, oy + 9 + bob, 1, 1, pc); r(c, ox + 7, oy + 12 + bob, 2, 2, 'rgba(0,0,0,0.35)'); r(c, bx + 1, oy + 9 + bob, bw - 4, 1, 'rgba(255,255,255,0.22)'); }
    if (ex.includes('tatters')) { r(c, bx + 1, oy + 14, 1, 2, T); r(c, bx + bw - 2, oy + 14, 1, 3, TD); r(c, bx + 3, oy + 14, 1, 1, TD); }
    if (ex.includes('pauldrons')) {
      const pc = trim ?? '#888888';
      for (const x of [bx - 2, bx + bw - 1]) { r(c, x, oy + 7 + bob, 3, 3, pc); r(c, x, oy + 7 + bob, 3, 1, lite(pc, 0.45)); r(c, x, oy + 9 + bob, 3, 1, dim(pc, 0.4)); }
    }
    // head
    const hy = oy + 2 + bob;
    const eye = look.eye ?? '#1a1020';
    r(c, ox + 5, hy, 6, 5, S); r(c, ox + 6, hy + 5, 4, 1, SD); r(c, ox + 10, hy + 1, 1, 4, SD); r(c, ox + 5, hy + 1, 1, 2, SL);
    r(c, ox + 6, hy + 3, 1, 1, eye); r(c, ox + 9, hy + 3, 1, 1, eye);
    if (brightEye && paleSkin) { r(c, ox + 6, hy + 2, 1, 1, dim(S, 0.5)); r(c, ox + 9, hy + 2, 1, 1, dim(S, 0.5)); r(c, ox + 7, hy + 3, 2, 1, dim(S, 0.3)); r(c, ox + 6, hy + 4, 1, 1, dim(S, 0.3)); r(c, ox + 9, hy + 4, 1, 1, dim(S, 0.3)); }
    if (ex.includes('beard')) { r(c, ox + 6, hy + 5, 4, 2, H); r(c, ox + 7, hy + 7, 2, 2, H); r(c, ox + 9, hy + 5, 1, 2, HD); r(c, ox + 6, hy + 5, 1, 1, HL); }
    if (ex.includes('ears')) { r(c, ox + 3, hy + 1, 2, 2, S); r(c, ox + 11, hy + 1, 2, 2, SD); r(c, ox + 2, hy, 1, 2, S); r(c, ox + 13, hy, 1, 2, SD); r(c, ox + 4, hy + 2, 1, 1, SD); }
    if (ex.includes('eyes')) { r(c, ox + 6, hy + 1, 1, 1, eye); r(c, ox + 9, hy + 1, 1, 1, eye); r(c, ox + 5, hy + 2, 1, 1, eye); r(c, ox + 10, hy + 2, 1, 1, eye); }
    if (ex.includes('tusks')) { r(c, ox + 5, hy + 4, 1, 2, '#f2f2e0'); r(c, ox + 10, hy + 4, 1, 2, '#f2f2e0'); }
    switch (look.head) {
      case 'short': r(c, ox + 5, hy - 1, 6, 2, H); r(c, ox + 6, hy - 1, 2, 1, HL); r(c, ox + 10, hy, 1, 2, HD); break;
      case 'messy': r(c, ox + 4, hy - 1, 8, 2, H); r(c, ox + 6, hy - 2, 1, 1, H); r(c, ox + 9, hy - 2, 2, 1, H); r(c, ox + 4, hy + 1, 1, 2, H); r(c, ox + 5, hy - 1, 2, 1, HL); r(c, ox + 10, hy, 2, 1, HD); break;
      case 'topknot': r(c, ox + 5, hy - 1, 6, 2, H); r(c, ox + 4, hy, 1, 3, H); r(c, ox + 11, hy, 1, 3, HD); r(c, ox + 7, hy - 4, 2, 3, H); r(c, ox + 7, hy - 4, 1, 2, HL); r(c, ox + 6, hy - 2, 4, 1, GOLD); r(c, ox + 5, hy - 1, 2, 1, HL); break;
      case 'long': r(c, ox + 5, hy - 1, 6, 2, H); r(c, ox + 4, hy, 1, 8, H); r(c, ox + 11, hy, 1, 8, HD); r(c, ox + 5, hy - 1, 3, 1, HL); r(c, ox + 4, hy + 1, 1, 3, HL); break;
      case 'hood': r(c, ox + 4, hy - 1, 8, 3, H); r(c, ox + 4, hy + 2, 1, 5, H); r(c, ox + 11, hy + 2, 1, 5, HD); r(c, ox + 6, hy - 2, 4, 1, H); r(c, ox + 5, hy + 1, 6, 1, 'rgba(0,0,0,0.45)'); r(c, ox + 5, hy - 1, 3, 1, HL); r(c, ox + 10, hy - 1, 2, 3, HD); break;
      case 'horns': r(c, ox + 5, hy - 1, 6, 1, H); r(c, ox + 4, hy - 2, 1, 3, '#e8dcc0'); r(c, ox + 11, hy - 2, 1, 3, '#c8b898'); r(c, ox + 3, hy - 3, 1, 2, '#f8f0dc'); r(c, ox + 12, hy - 3, 1, 2, '#e8dcc0'); break;
      case 'bighorns': r(c, ox + 5, hy - 1, 6, 1, H); r(c, ox + 3, hy - 1, 2, 2, '#2a1a1a'); r(c, ox + 11, hy - 1, 2, 2, '#2a1a1a'); r(c, ox + 2, hy - 4, 2, 4, '#2a1a1a'); r(c, ox + 12, hy - 4, 2, 4, '#2a1a1a'); r(c, ox + 2, hy - 4, 1, 3, '#4a3434'); r(c, ox + 12, hy - 4, 1, 3, '#4a3434'); r(c, ox + 2, hy - 5, 1, 1, '#e8dcc0'); r(c, ox + 13, hy - 5, 1, 1, '#e8dcc0'); break;
      case 'crown': r(c, ox + 5, hy - 1, 6, 1, H); r(c, ox + 4, hy - 2, 8, 2, GOLD); r(c, ox + 4, hy - 4, 1, 2, GOLD); r(c, ox + 7, hy - 5, 2, 3, GOLD); r(c, ox + 11, hy - 4, 1, 2, '#c9a23a'); r(c, ox + 9, hy - 1, 3, 1, '#c9a23a'); r(c, ox + 4, hy - 2, 3, 1, '#fff4c2'); r(c, ox + 7, hy - 3, 2, 1, look.eye ?? '#cc2222'); break;
      case 'helm': r(c, ox + 4, hy - 1, 8, 3, H); r(c, ox + 4, hy + 2, 1, 3, H); r(c, ox + 11, hy + 2, 1, 3, HD); r(c, ox + 7, hy - 3, 2, 2, trim ?? H); r(c, ox + 7, hy + 2, 2, 3, H); r(c, ox + 5, hy - 1, 3, 1, lite(H, 0.55)); r(c, ox + 10, hy, 2, 2, HD); r(c, ox + 4, hy + 1, 8, 1, HD); r(c, ox + 7, hy - 3, 1, 1, lite(trim ?? H, 0.4)); break;
      case 'skull': r(c, ox + 6, hy + 2, 2, 2, '#0a0a10'); r(c, ox + 9, hy + 2, 2, 2, '#0a0a10'); r(c, ox + 6, hy + 3, 1, 1, eye); r(c, ox + 9, hy + 3, 1, 1, eye); r(c, ox + 6, hy + 5, 1, 1, '#0a0a10'); r(c, ox + 8, hy + 5, 1, 1, '#0a0a10'); r(c, ox + 6, hy, 3, 1, SL); break;
      case 'hat': r(c, ox + 3, hy - 1, 10, 1, H); r(c, ox + 5, hy - 2, 6, 1, H); r(c, ox + 7, hy - 3, 2, 1, H); r(c, ox + 3, hy - 1, 4, 1, HL); r(c, ox + 6, hy - 2, 2, 1, HL); r(c, ox + 10, hy - 1, 3, 1, HD); r(c, ox + 5, hy, 6, 1, 'rgba(20,12,34,0.3)'); break;
      case 'bald': r(c, ox + 6, hy, 2, 1, SL); break;
    }
    // things carried
    const hx = bx + bw; // (the hand that carries)
    if (ex.includes('staff')) { r(c, hx + 1, oy + 1 + bob, 1, 19, WOODC); r(c, hx + 1, oy + 4 + bob, 1, 5, WOODL); r(c, hx, oy + 2 + bob, 3, 1, '#c9a23a'); r(c, hx, oy - 1 + bob, 3, 3, look.eye ?? GOLD); r(c, hx + 1, oy + bob, 1, 1, '#ffffff'); }
    if (ex.includes('bow')) { r(c, hx + 3, oy + 6 + bob, 1, 10, '#a8744a'); r(c, hx + 2, oy + 5 + bob, 1, 2, '#c89a64'); r(c, hx + 2, oy + 15 + bob, 1, 2, '#8a5a34'); r(c, hx + 1, oy + 6 + bob, 1, 10, '#e8e8dc'); r(c, hx + 3, oy + 10 + bob, 1, 2, '#5a3a20'); }
    if (ex.includes('flask')) { const fc = trim ?? '#44ffcc'; r(c, hx + 1, oy + 10 + bob, 3, 4, fc); r(c, hx + 2, oy + 8 + bob, 1, 2, '#e8e8f0'); r(c, hx + 1, oy + 10 + bob, 1, 2, '#ffffff'); r(c, hx + 3, oy + 12 + bob, 1, 2, dim(fc, 0.3)); r(c, hx + 2, oy + 7 + bob, 1, 1, '#8a6238'); }
    if (ex.includes('club')) { r(c, hx + 1, oy + 6 + bob, 2, 10, WOODC); r(c, hx + 1, oy + 6 + bob, 1, 10, WOODL); r(c, hx, oy + 2 + bob, 4, 5, '#4a321a'); r(c, hx, oy + 2 + bob, 2, 2, '#6a4a2a'); r(c, hx + 1, oy + 3 + bob, 1, 1, '#e0e0e8'); r(c, hx + 3, oy + 5 + bob, 1, 1, '#e0e0e8'); r(c, hx, oy + 5 + bob, 1, 1, '#c8c8c8'); }
    if (ex.includes('blade')) { r(c, hx + 1, oy + 2 + bob, 1, 10, STEEL); r(c, hx + 2, oy + 4 + bob, 1, 8, STEEL_D); r(c, hx + 1, oy + 1 + bob, 1, 1, '#ffffff'); r(c, hx, oy + 12 + bob, 4, 1, '#c9a23a'); r(c, hx + 1, oy + 13 + bob, 1, 2, '#5a3a20'); }
  }), glows);
}

/** A four-legged beast, seen from the side (it faces right). */
export const BEAST_W = 26, BEAST_H = 18;
export function beast(look: { body: string; dark: string; eye: string; bone?: boolean; spider?: boolean }, frame: number): Painter {
  if (look.spider) return spider(look, frame);
  const bob = frame === 0 ? 0 : -1;
  return lit(outlined(BEAST_W, BEAST_H, (c) => {
    const a = frame === 1 ? 1 : 0, b = frame === 2 ? 1 : 0;
    const B = look.body, BL = lite(B, 0.25), BD = dim(B, 0.3), K = look.dark, KD = dim(K, 0.35);
    // legs: the far pair darker, each with a paw
    r(c, 9 + b, 11, 2, 5 - b, KD); r(c, 15 - b, 11, 2, 5 - b, KD);
    r(c, 5 - a, 11, 2, 5 - a, K); r(c, 18 + a, 11, 2, 5 - a, K);
    r(c, 5 - a, 15 - a, 3, 1, K); r(c, 18 + a, 15 - a, 3, 1, K);
    // tail, body (a lit back, a shaded belly, a haunch), head
    r(c, 2, 5 + bob, 3, 2, K); r(c, 1, 3 + bob, 2, 3, K); r(c, 1, 3 + bob, 1, 1, lite(K, 0.3));
    r(c, 4, 6 + bob, 16, 6, B); r(c, 5, 6 + bob, 13, 1, BL); r(c, 5, 11 + bob, 12, 1, BD); r(c, 4, 7 + bob, 3, 4, BD); r(c, 5, 7 + bob, 2, 2, B);
    r(c, 18, 4 + bob, 6, 6, B); r(c, 22, 7 + bob, 3, 3, B); r(c, 18, 4 + bob, 5, 1, BL); r(c, 18, 9 + bob, 5, 1, BD); r(c, 17, 6 + bob, 1, 5, BD);
    r(c, 18, 2 + bob, 2, 3, K); r(c, 21, 2 + bob, 2, 3, K); r(c, 21, 3 + bob, 1, 1, lite(K, 0.35));
    r(c, 21, 6 + bob, 2, 1, look.eye); r(c, 24, 7 + bob, 1, 1, KD);
    r(c, 23, 10 + bob, 1, 1, '#f2f2e0'); r(c, 21, 10 + bob, 1, 1, '#f2f2e0');
    if (look.bone) { for (let x = 6; x < 17; x += 3) r(c, x, 7 + bob, 1, 4, K); r(c, 4, 6 + bob, 16, 1, K); }
    else { r(c, 7, 7 + bob, 2, 1, K); r(c, 11, 7 + bob, 3, 1, K); r(c, 15, 8 + bob, 2, 1, K); r(c, 9, 9 + bob, 2, 1, BD); }
  }), [[22, 6 + bob, 2, look.eye, 0.14]]);
}

/** An eight-legged one: fat abdomen, small head, legs that ripple as it walks. */
function spider(look: { body: string; dark: string; eye: string }, frame: number): Painter {
  const bob = frame === 0 ? 0 : -1;
  return lit(outlined(BEAST_W, BEAST_H, (c) => {
    const B = look.body, BL = lite(B, 0.28), BD = dim(B, 0.35), far = look.dark, K = lite(mix(look.dark, look.body, 0.5), 0.12), KL = lite(K, 0.4);
    // far legs (arching over the back), then near legs (down to the ground)
    for (let i = 0; i < 4; i++) {
      const x = 9 + i * 3, wig = (i + frame) % 2, lean = i < 2 ? -1 : 1;
      r(c, x, 3 + bob - wig, 1, 4, far); r(c, x + lean, 2 + bob - wig, 1, 2, far); r(c, x + lean * 2, 3 + bob - wig, 1, 3, far); r(c, x + lean, 2 + bob - wig, 1, 1, K);
      r(c, x, 11, 1, 2, K); r(c, x + lean, 12, 1, 2, K); r(c, x + lean * 2, 13, 1, 4 - wig, K); r(c, x + lean, 12, 1, 1, KL);
    }
    // abdomen (a sheen on its back, its mark), thorax, head
    r(c, 2, 6 + bob, 10, 7, B); r(c, 3, 5 + bob, 8, 9, B); r(c, 4, 4 + bob, 6, 1, B);
    r(c, 4, 5 + bob, 4, 1, BL); r(c, 3, 6 + bob, 2, 2, BL); r(c, 9, 9 + bob, 3, 4, BD); r(c, 3, 12 + bob, 8, 1, far); r(c, 4, 13 + bob, 6, 1, BD);
    r(c, 6, 7 + bob, 3, 1, look.eye); r(c, 7, 6 + bob, 1, 4, look.eye);
    r(c, 12, 7 + bob, 5, 5, B); r(c, 16, 6 + bob, 5, 6, B); r(c, 12, 7 + bob, 4, 1, BL); r(c, 16, 6 + bob, 4, 1, BL); r(c, 12, 11 + bob, 9, 1, BD);
    r(c, 19, 7 + bob, 1, 1, look.eye); r(c, 19, 9 + bob, 1, 1, look.eye); r(c, 17, 7 + bob, 1, 1, look.eye); r(c, 17, 9 + bob, 1, 1, look.eye);
    r(c, 21, 8 + bob, 2, 1, '#f2f2e0'); r(c, 21, 10 + bob, 2, 1, '#f2f2e0'); r(c, 22, 9 + bob, 1, 1, '#f2f2e0');
  }), [[18, 8 + bob, 2, look.eye, 0.13], [7, 7 + bob, 2, look.eye, 0.1]]);
}

// ------------------------------------------------------------------ tiles (16x16), painted from a tile set's colours

export function tileFloor(t: TilesetDef['floor']): Painter {
  return (c) => {
    // Ground is to be walked on, not looked at: its marks are drawn close to its own colour, over a faint grain,
    // so that walls, cover, water and people stand out from it at once. Nothing on it is a line as long as the tile,
    // and its patches run over the tile's edges (`wrap`), so that a field of it does not show its squares.
    const hot = isRed(t.base);
    let B = basalt(t.base), A = basalt(t.alt);
    // bare rock to walk on is warm and pale (the crags over it are cold and dark); a forest's floor is moss and
    // earth, lighter than its pines; a marsh's mud is brown, so that its dark water has a shore
    if (t.pattern === 'rock') { const k = (B & 255) > ((B >> 16) & 255) ? 0.56 : 0.42; B = num(lite(mix(B, 0xb89c74, k), 0.07)); A = num(lite(mix(A, 0xc8ac84, k), 0.07)); }
    if (t.pattern === 'litter') { B = num(mix(B, 0x8c8c58, 0.48)); A = num(mix(A, 0x98985e, 0.48)); }
    if (t.pattern === 'mud') { B = num(lite(mix(B, 0x806c46, 0.42), 0.06)); A = num(lite(mix(A, 0x8a784e, 0.42), 0.06)); }
    const fire = lumOf(t.speck) > 90 ? t.speck : 0xff5a1e; // (the fire in a basalt ground)
    const base = hex(B), alt = mix(A, B, 0.6), speck = mix(t.speck, B, hot ? 0.72 : 0.55), patch = mix(A, B, 0.8), low = shade(B, 0.9);
    // (the fire in basalt: hairline cracks a shade darker than the stone, a few dull grains of ember in them. One
    // tile is the whole floor, so nothing in it is a shape the eye can count: no glyph, no bright dot.)
    const dull = mix(fire, B, 0.8), warm = mix(fire, B, 0.62), crack = shade(B, 0.78);
    const embers = () => {
      for (const [x, y, w, h] of [[2, 3, 3, 1], [4, 4, 1, 2], [11, 1, 1, 3], [12, 3, 2, 1], [8, 8, 3, 1], [7, 9, 1, 2], [14, 11, 1, 3], [1, 12, 2, 1], [2, 13, 1, 2], [10, 14, 3, 1]] as [number, number, number, number][]) wrap(c, x, y, w, h, crack);
      for (const [x, y] of [[4, 5], [12, 2], [8, 9], [14, 13], [2, 14]] as [number, number][]) r(c, x, y, 1, 1, dull);
      r(c, 3, 3, 1, 1, warm); r(c, 10, 8, 1, 1, warm); r(c, 11, 14, 1, 1, warm);
    };
    r(c, 0, 0, 16, 16, base);
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const g = grit(x, y, t.base & 255); if (g < 0.1) r(c, x, y, 1, 1, 'rgba(20,12,34,0.10)'); else if (g > 0.93) r(c, x, y, 1, 1, 'rgba(255,255,255,0.05)'); }
    switch (t.pattern) {
      case 'soil':
        r(c, 2, 3, 3, 1, alt); r(c, 9, 1, 4, 1, alt); r(c, 6, 8, 5, 1, alt); r(c, 1, 12, 3, 1, alt); r(c, 11, 13, 4, 1, alt);
        if (hot) embers(); else { r(c, 13, 6, 1, 1, speck); r(c, 4, 10, 1, 1, speck); }
        break;
      case 'grass': r(c, 2, 2, 1, 2, alt); r(c, 6, 5, 1, 2, alt); r(c, 11, 3, 1, 2, alt); r(c, 13, 10, 1, 2, alt); r(c, 4, 12, 1, 2, alt); r(c, 9, 9, 1, 2, alt); r(c, 14, 1, 1, 1, speck); r(c, 7, 13, 1, 1, speck); break;
      case 'cracks': {
        const d = shade(B, 0.74);
        wrap(c, 12, 13, 7, 5, patch); wrap(c, 4, 5, 6, 4, patch); // (worn patches over the edges: no chequer)
        if (hot) embers(); else { r(c, 3, 4, 4, 1, d); r(c, 6, 5, 1, 3, d); r(c, 10, 11, 3, 1, d); r(c, 12, 12, 1, 2, d); r(c, 12, 12, 1, 1, speck); }
        break;
      }
      case 'flagstones': {
        const seam = mix(A, B, 0.68), lip = 'rgba(255,255,255,0.045)';
        r(c, 0, 0, 16, 1, seam); r(c, 0, 8, 16, 1, seam); r(c, 5, 0, 1, 8, seam); r(c, 12, 8, 1, 8, seam);
        r(c, 0, 1, 5, 1, lip); r(c, 6, 1, 10, 1, lip); r(c, 0, 9, 12, 1, lip); r(c, 13, 9, 3, 1, lip); r(c, 9, 4, 1, 1, speck); break;
      }
      case 'brick': {
        const seam = hot ? shade(B, 0.84) : mix(A, B, 0.64);
        for (let y = 0; y < 16; y += 4) { r(c, 0, y + 3, 16, 1, seam); r(c, (y * 2 + 3) % 16, y, 1, 3, seam); r(c, (y * 2 + 11) % 16, y, 1, 3, seam); }
        if (hot) { for (const [x, y] of [[4, 3], [13, 7], [7, 11], [1, 15], [10, 15]] as [number, number][]) r(c, x, y, 1, 1, dull); r(c, 5, 3, 1, 1, warm); r(c, 8, 11, 1, 1, warm); } // (a few grains of fire in the mortar)
        else r(c, 6, 6, 2, 1, speck);
        break;
      }
      case 'carpet': {
        if (hot) { // polished obsidian: a hairline seam, a faint sheen, one dull stud
          const edge = shade(B, 0.9), stud = mix(t.speck, B, 0.86);
          r(c, 0, 0, 16, 1, edge); r(c, 0, 0, 1, 16, edge); r(c, 2, 2, 6, 1, 'rgba(255,255,255,0.03)'); r(c, 2, 3, 1, 4, 'rgba(255,255,255,0.03)');
          r(c, 11, 5, 1, 1, stud); r(c, 9, 12, 3, 1, crack); r(c, 4, 9, 1, 2, crack);
          break;
        }
        const edge = mix(A, B, 0.7);
        r(c, 0, 0, 16, 1, edge); r(c, 0, 0, 1, 16, edge); r(c, 1, 1, 15, 1, 'rgba(255,255,255,0.04)');
        r(c, 7, 7, 2, 2, mix(t.speck, B, 0.62)); r(c, 3, 12, 1, 1, edge); r(c, 12, 3, 1, 1, edge);
        break;
      }
      case 'cloud': r(c, 1, 2, 6, 2, alt); r(c, 3, 1, 3, 1, alt); r(c, 9, 9, 6, 2, alt); r(c, 10, 8, 3, 1, alt); r(c, 12, 3, 1, 1, speck); r(c, 4, 12, 1, 1, speck); break;
      // the overworld's grounds (owner, archive N128)
      case 'furrows': for (let y = 0; y < 16; y += 4) { r(c, 0, y + 2, 16, 1, alt); r(c, (y * 3 + 2) % 14, y, 2, 1, speck); r(c, (y * 5 + 9) % 14, y + 1, 1, 1, speck); } break;
      case 'flowers': r(c, 2, 2, 1, 2, shade(t.base, 1.15)); r(c, 11, 3, 1, 2, shade(t.base, 1.15)); r(c, 6, 9, 1, 2, shade(t.base, 1.15)); r(c, 4, 5, 2, 2, alt); r(c, 12, 9, 2, 2, alt); r(c, 8, 13, 2, 2, alt); r(c, 9, 2, 2, 2, speck); r(c, 1, 11, 2, 2, speck); r(c, 14, 14, 1, 1, lite(t.speck, 0.5)); r(c, 6, 1, 1, 1, lite(t.alt, 0.5)); break;
      case 'rock': {
        // flat stones bedded in the ground, each with a pale lip and a thin shade under it; pebbles; one hairline
        const lip = mix(A, B, 0.35), peb = mix(t.speck, B, 0.5);
        for (const [x, y, w, h] of [[14, 2, 5, 3], [4, 3, 4, 2], [9, 7, 5, 3], [1, 10, 4, 3], [12, 13, 6, 3], [6, 13, 3, 2]] as [number, number, number, number][]) {
          wrap(c, x + 1, y + h, w - 1, 1, low); wrap(c, x, y, w, h, patch); wrap(c, x, y, w - 1, 1, lip);
        }
        for (const [x, y] of [[8, 1], [2, 7], [11, 11], [15, 6], [7, 10]] as [number, number][]) { r(c, x, y, 1, 1, peb); wrap(c, x, (y + 15) % 16, 1, 1, lip); }
        r(c, 6, 5, 1, 1, low); r(c, 7, 6, 2, 1, low); r(c, 9, 5, 1, 1, low);
        break;
      }
      case 'litter':
        // moss in soft drifts over the tile's edges, a few fallen needles: nothing much darker than the ground itself
        wrap(c, 13, 1, 6, 3, patch); wrap(c, 3, 4, 5, 2, patch); wrap(c, 8, 9, 6, 3, patch); wrap(c, 0, 12, 4, 2, patch);
        r(c, 7, 2, 2, 1, speck); r(c, 11, 6, 1, 2, speck); r(c, 2, 9, 2, 1, speck); r(c, 13, 13, 1, 2, speck); r(c, 5, 14, 2, 1, speck);
        r(c, 10, 3, 1, 1, low); r(c, 4, 8, 1, 1, low); r(c, 14, 10, 1, 1, low); r(c, 8, 13, 1, 1, low);
        break;
      case 'mud':
        // wet earth: long soft smears a shade darker and a shade paler, a dull sheen, three tufts
        wrap(c, 10, 3, 5, 2, low); wrap(c, 3, 7, 4, 2, low); wrap(c, 13, 12, 5, 1, low);
        r(c, 2, 3, 6, 1, alt); r(c, 9, 9, 5, 1, alt); r(c, 1, 12, 4, 1, alt); r(c, 11, 3, 2, 1, 'rgba(255,255,255,0.07)');
        r(c, 6, 13, 1, 2, speck); r(c, 13, 14, 1, 2, speck); r(c, 1, 6, 1, 2, speck);
        break;
    }
  };
}
/** A crag (the edge of hills and passes): cold dark stone in broken facets, each with a pale lip; its front a sheer face under a bright rim. */
function cliff(c: Ctx, t: TilesetDef['wall'], face: boolean): void {
  // (the ground beside it is warm and pale: a crag is cold, dark, and lit hard along its upper edges. Its facets run
  // over the tile's edges, so a mass of crag shows no squares.)
  const B = coolStone(t.base, 0.36), L = coolStone(t.light, 0.22), D = coolStone(t.dark, 0.42);
  const top = mix(B, D, 0.42), facet = mix(B, L, 0.18), lip = lite(L, 0.2), under = mix(B, D, 0.75), crev = dim(D, 0.4);
  r(c, 0, 0, 16, 16, mix(under, crev, 0.3));
  // a few great boulders of unequal size, each lit along its upper and left edge, dark on its right and underneath;
  // the black between them is the crevice. (They run over the tile's edges: a mass of crag shows no squares.)
  const rock = (x: number, y: number, rows: [number, number][]) => rows.forEach(([dx, w], i) => {
    const X = (x + dx) % 16, Y = (y + i) % 16, last = i === rows.length - 1;
    wrap(c, X, Y, w, 1, last ? under : top);
    if (last) return;
    if (i === 0) { wrap(c, X, Y, Math.max(1, w - 1), 1, lip); return; }
    wrap(c, X, Y, 1, 1, i < 3 ? lip : facet); if (w > 4) wrap(c, (X + 1) % 16, Y, i < 3 ? w - 3 : 2, 1, facet); wrap(c, (X + w - 1) % 16, Y, i > 3 ? 2 : 1, 1, under);
  });
  rock(0, 1, [[6, 3], [4, 6], [3, 8], [1, 10], [0, 10], [1, 8], [3, 7], [6, 3]]); // (a long shard, leaning)
  rock(9, 8, [[4, 2], [2, 5], [1, 7], [0, 8], [0, 6], [1, 6], [3, 3]]);
  rock(12, 1, [[0, 2], [0, 4], [1, 4], [2, 2]]);
  rock(2, 10, [[2, 2], [1, 5], [0, 6], [0, 4], [1, 2]]);
  r(c, 4, 4, 3, 1, facet); r(c, 6, 6, 1, 2, under); r(c, 12, 12, 2, 1, under); wrap(c, 9, 15, 2, 1, top); r(c, 0, 8, 1, 1, top);
  if (!face) return;
  const wall = mix(B, D, 0.7), streak = mix(B, D, 0.36), drop = [0, 0, 0, 1, 1, 2, 2, 1, 0, 0, 0, 0, 1, 1, 0, 0], brow = lite(L, 0.1);
  for (let x = 0; x < 16; x++) { const y = drop[x]; r(c, x, y + 1, 1, 15 - y, wall); r(c, x, y, 1, 1, brow); r(c, x, y + 1, 1, 1, under); }
  for (const [x, y, h] of [[2, 2, 11], [6, 4, 8], [10, 2, 11], [13, 3, 8]] as [number, number, number][]) { r(c, x, y, 1, h, hex(D)); r(c, x + 1, y, 1, h - 3, streak); }
  r(c, 4, 9, 2, 1, hex(D)); r(c, 11, 10, 2, 1, hex(D)); r(c, 8, 4, 1, 2, streak);
  r(c, 0, 8, 16, 8, 'rgba(10,6,18,0.2)'); r(c, 0, 12, 16, 4, 'rgba(6,4,14,0.45)'); r(c, 0, 14, 16, 2, 'rgba(4,2,10,0.6)');
}
/** A treeline (the edge of a forest): the crowns of dark pines seen from above, each with a sunlit upper edge; its front their trunks, standing in their own shade. */
function canopy(c: Ctx, t: TilesetDef['wall'], face: boolean): void {
  const base = hex(t.base), body = mix(t.base, t.light, 0.5), dark = hex(t.dark), deep = dim(t.dark, 0.5), rim = mix(t.light, 0xb4d070, 0.4), rim2 = mix(t.light, 0xb4d070, 0.16);
  r(c, 0, 0, 16, 16, mix(dark, deep, 0.5));
  // one great crown, one middling, two small: round, lit along the upper left, dark on the lower right, each over its own shade
  const crown = (x: number, y: number, w: number, h: number) => {
    wrap(c, x + 1, (y + h) % 16, w - 1, 1, deep);
    wrap(c, x + 1, y, w - 2, h, body); wrap(c, x, y + 1, w, h - 2, body);
    wrap(c, x + w - 2, y + 2, 2, h - 3, base); wrap(c, x + 2, y + h - 2, w - 3, 2, base); wrap(c, x + w - 3, y + h - 3, 1, 1, base);
    wrap(c, x + 1, y, Math.ceil(w / 2) - 1, 1, rim); wrap(c, x, y + 1, 1, Math.max(1, (h >> 1) - 1), rim); wrap(c, x + 1, y + 1, 2, 1, rim2);
    if (w > 6) { wrap(c, x + 3, y + 3, 2, 1, base); wrap(c, x + 5, y + 2, 1, 1, rim2); wrap(c, x + 2, y + 5, 1, 1, dark); }
  };
  crown(12, 13, 6, 6); crown(12, 3, 4, 3); crown(2, 11, 5, 4); crown(9, 9, 7, 5); crown(1, 1, 10, 8);
  if (!face) return;
  r(c, 0, 5, 16, 11, dark); r(c, 0, 8, 16, 8, deep);
  r(c, 0, 5, 3, 1, body); r(c, 5, 6, 4, 1, body); r(c, 11, 5, 4, 1, body); r(c, 3, 6, 2, 1, base); r(c, 9, 7, 3, 1, base); r(c, 14, 6, 2, 1, base); // (the hem of the leaves)
  r(c, 0, 13, 16, 3, 'rgba(2,6,4,0.5)'); // (the shade the trunks stand in)
  r(c, 8, 10, 1, 5, '#1a100a'); r(c, 14, 9, 1, 4, '#1a100a'); // (trunks further in, lost in the dark)
  r(c, 3, 7, 3, 9, '#3c2412'); r(c, 3, 9, 1, 6, '#624424'); r(c, 5, 8, 1, 8, '#20120a'); r(c, 3, 7, 3, 2, '#20120a'); r(c, 2, 15, 5, 1, '#0c0806'); r(c, 6, 14, 1, 1, '#3c2412');
  r(c, 10, 10, 2, 6, '#2e1c0e'); r(c, 10, 12, 1, 3, '#48301a'); r(c, 10, 10, 2, 1, '#1a100a'); // (a thinner trunk further in, half in shade)
}
/** The edge of a place of the overworld with no wall built round it (16 x 16): a hedge, a treeline, a cliff, reeds. `face`: its front, seen from inside the place. */
export function tileEdge(kind: 'hedge' | 'canopy' | 'cliff' | 'reeds', t: TilesetDef['wall'], face: boolean): Painter {
  return (c) => {
    if (kind === 'cliff') return cliff(c, t, face);
    if (kind === 'canopy') return canopy(c, t, face);
    const base = hex(t.base), light = lite(t.light, 0.1), dark = hex(t.dark), deep = dim(t.dark, 0.45), shine = lite(t.light, 0.34);
    r(c, 0, 0, 16, 16, base);
    switch (kind) {
      case 'hedge':
        // clumps of leaf, each lit from the upper left with a dark underside
        for (const [x, y, w, h] of [[1, 1, 5, 4], [8, 2, 6, 4], [4, 7, 6, 4], [11, 9, 5, 4], [0, 11, 5, 4]] as [number, number, number, number][]) {
          r(c, x, y + h - 1, w, 2, dark); r(c, x, y, w, h, light); r(c, x + w - 1, y + 1, 1, h - 1, base); r(c, x, y, w - 2, 1, shine); r(c, x, y + 1, 1, 1, shine); r(c, x + 2, y + 2, 1, 1, base);
        }
        r(c, 6, 5, 2, 1, deep); r(c, 14, 7, 2, 1, deep); r(c, 2, 9, 1, 1, deep); r(c, 9, 14, 3, 1, deep); r(c, 0, 6, 2, 1, deep);
        if (face) {
          // its front: a wall of shade under the leaves, as tall as the tile
          r(c, 0, 5, 16, 11, dark); r(c, 0, 9, 16, 7, deep); r(c, 0, 5, 3, 1, light); r(c, 5, 6, 4, 1, light); r(c, 11, 5, 4, 1, light); r(c, 3, 6, 2, 1, base); r(c, 9, 7, 3, 1, base); r(c, 14, 7, 2, 1, base);
          r(c, 2, 9, 3, 2, dark); r(c, 9, 10, 4, 2, dark); r(c, 6, 12, 2, 1, dark); r(c, 13, 11, 2, 2, dark); r(c, 2, 9, 2, 1, base); r(c, 9, 10, 2, 1, base);
          r(c, 0, 15, 16, 1, 'rgba(0,0,0,0.45)');
        }
        break;
      case 'reeds':
        // a bank of reeds: soft, of mixed heights, each with a brown head; dark water between their feet
        r(c, 0, 0, 16, 16, mix(t.base, t.dark, 0.6));
        for (const [x, y, h] of [[1, 5, 7], [3, 1, 9], [4, 10, 5], [6, 3, 6], [8, 8, 8], [9, 0, 5], [11, 4, 8], [13, 9, 6], [14, 1, 6], [6, 12, 5], [12, 14, 4]] as [number, number, number][]) { wrap(c, x, y, 1, h, x % 3 ? mix(t.light, t.base, 0.35) : base); wrap(c, x, y, 1, 1, mix(t.light, t.base, 0.1)); }
        for (const [x, y] of [[3, 2], [8, 4], [13, 5]] as [number, number][]) { r(c, x + 1, y + 5, 1, 3, light); r(c, x - 1, y + 8, 1, 2, light); }
        r(c, 6, 2, 1, 3, '#6a5030'); r(c, 6, 2, 1, 1, '#86683e');
        if (face) { r(c, 0, 12, 16, 4, 'rgba(8,10,14,0.35)'); r(c, 0, 14, 16, 2, deep); r(c, 0, 15, 16, 1, 'rgba(0,0,0,0.45)'); }
        break;
    }
  };
}
/** A stone rampart round a settlement that built a wall (16 x 16). `level` 2 is the heavier one. `face`: its front, seen from inside. */
export function tileRampart(level: number, face: boolean): Painter {
  return (c) => {
    const s = level > 1 ? '#74747f' : '#8a8a96', d = level > 1 ? '#4e4e5a' : '#5e5e6c', l = level > 1 ? '#9494a0' : '#a8a8b4';
    r(c, 0, 0, 16, 16, s);
    if (face) {
      // the battlements, then courses of stone with an arrow slit
      r(c, 0, 0, 16, 4, d); r(c, 0, 0, 3, 4, l); r(c, 6, 0, 4, 4, l); r(c, 13, 0, 3, 4, l); r(c, 0, 4, 16, 1, l);
      r(c, 0, 8, 16, 1, d); r(c, 0, 12, 16, 1, d); r(c, 5, 5, 1, 3, d); r(c, 12, 5, 1, 3, d); r(c, 2, 9, 1, 3, d); r(c, 9, 9, 1, 3, d); r(c, 6, 13, 1, 3, d); r(c, 13, 13, 1, 3, d);
      r(c, 7, 6, 2, 5, '#1c1420');
      r(c, 0, 0, 3, 1, '#c4c4d0'); r(c, 6, 0, 4, 1, '#c4c4d0'); r(c, 13, 0, 3, 1, '#c4c4d0'); r(c, 0, 9, 16, 1, 'rgba(255,255,255,0.08)'); r(c, 0, 13, 16, 1, 'rgba(255,255,255,0.06)');
      r(c, 6, 5, 4, 7, d); r(c, 7, 6, 2, 5, '#1c1420'); r(c, 0, 13, 16, 3, 'rgba(10,6,18,0.22)'); r(c, 0, 15, 16, 1, 'rgba(10,6,18,0.4)');
      if (level > 1) { r(c, 0, 5, 16, 1, '#8a2a24'); r(c, 0, 15, 16, 1, '#3a3a44'); }
    } else {
      // seen from above: the walk along the top, between two parapets
      r(c, 0, 0, 16, 1, l); r(c, 0, 0, 1, 16, l); r(c, 15, 0, 1, 16, d); r(c, 0, 15, 16, 1, d);
      r(c, 3, 3, 10, 10, shade(level > 1 ? 0x74747f : 0x8a8a96, 0.86)); r(c, 3, 7, 10, 1, d); r(c, 7, 3, 1, 4, d); r(c, 10, 8, 1, 5, d);
      r(c, 1, 1, 3, 3, l); r(c, 12, 1, 3, 3, l); r(c, 1, 12, 3, 3, l); r(c, 12, 12, 3, 3, l);
      if (level > 1) { r(c, 6, 1, 4, 2, l); r(c, 6, 13, 4, 2, l); r(c, 1, 6, 2, 4, l); r(c, 13, 6, 2, 4, l); }
    }
  };
}
/** A road where it crosses water: the planks of a bridge (16 x 16). */
export const tileBridge: Painter = (c) => {
  r(c, 0, 0, 16, 16, '#9a6e3c'); for (let y = 3; y < 16; y += 4) r(c, 0, y, 16, 1, '#5a3a20');
  for (let y = 0; y < 16; y += 4) r(c, 2, y, 12, 1, '#ac7e48');
  r(c, 0, 0, 2, 16, '#c89a58'); r(c, 0, 0, 1, 16, '#e0b878'); r(c, 14, 0, 2, 16, '#6a4a26'); r(c, 15, 0, 1, 16, '#3a2412'); r(c, 5, 1, 1, 1, '#c89a58'); r(c, 10, 9, 1, 1, '#c89a58'); r(c, 7, 13, 2, 1, '#6a4a26'); r(c, 4, 6, 1, 1, '#5a3a20'); r(c, 11, 2, 1, 1, '#5a3a20'); r(c, 12, 14, 1, 1, '#5a3a20');
};
/** A tower floor's road: the land's own ground, worn pale and set with flat stones (quiet, like all ground). */
export function tileRoad(t: TilesetDef['floor']): Painter {
  return (c) => {
    // (a dark land's road is lifted, a pale land's is sunk: it is always a step from the ground, never a glare)
    const B = basalt(t.base), lum = lumOf(B), k = lum < 80 ? 1.42 : lum < 130 ? 1.16 : 0.84;
    const n = (m: number) => parseInt(shade(B, m).slice(1), 16);
    const base = mix(n(k), 0x8a8a94, 0.1), stone = mix(n(k * 1.16), 0x9a9aa4, 0.16), top = mix(n(k * 1.3), 0xb0b0b8, 0.16), dark = mix(n(k * 0.82), 0x505058, 0.06);
    r(c, 0, 0, 16, 16, base);
    for (const [x, y, w, h] of [[1, 2, 5, 4], [9, 1, 5, 3], [6, 8, 6, 4], [0, 11, 4, 3], [13, 10, 3, 4]] as [number, number, number, number][]) { r(c, x, y, w, h, stone); r(c, x, y, w - 1, 1, top); r(c, x, y + h - 1, w, 1, dark); }
    r(c, 7, 5, 1, 1, mix(t.speck, B, isRed(t.base) ? 0.72 : 0.5)); r(c, 3, 9, 1, 1, dark); r(c, 12, 6, 1, 1, dark); r(c, 14, 7, 1, 1, dark); r(c, 5, 14, 2, 1, dark);
  };
}
/** The roads of the overworld and the streets of a town: packed pale earth, a few worn patches and pebbles. */
export const tilePath: Painter = (c) => {
  r(c, 0, 0, 16, 16, '#a48a62'); r(c, 2, 3, 4, 3, '#9b825c'); r(c, 9, 2, 5, 3, '#ab9168'); r(c, 6, 9, 5, 4, '#9b825c'); r(c, 1, 11, 3, 3, '#ab9168'); r(c, 12, 10, 3, 4, '#9b825c');
  for (const [x, y] of [[4, 1], [13, 7], [8, 6], [2, 8], [10, 14], [15, 3]] as [number, number][]) { r(c, x, y, 1, 1, '#b8a078'); r(c, x, y + 1, 1, 1, '#8c744e'); }
  r(c, 5, 7, 3, 1, '#927a54'); r(c, 11, 12, 3, 1, '#927a54');
};
/** The top of a wall: a block of the land's stone, bevelled, so a wall is one solid raised mass beside the flat ground. */
export function tileWall(t: TilesetDef['wall']): Painter {
  return (c) => {
    // (lit from above: its top is lifted well clear of the ground beside it, its seams cut dark)
    const base = lite(mix(t.base, t.light, 0.7), 0.1), light = lite(t.light, 0.3), dark = hex(t.dark), mid = lite(t.light, 0.16), shine = lite(t.light, 0.42);
    r(c, 0, 0, 16, 16, base);
    // two courses of fitted blocks, each with a lit lip and a dark seam
    for (const [x, y, w, h] of [[0, 0, 9, 8], [9, 0, 7, 8], [0, 8, 5, 8], [5, 8, 11, 8]] as [number, number, number, number][]) {
      r(c, x, y, w, 1, light); r(c, x, y, 1, h, mid); r(c, x + w - 1, y, 1, h, dark); r(c, x, y + h - 1, w, 1, dark); r(c, x + 1, y + 1, w - 3, 1, mid);
    }
    r(c, 0, 0, 16, 1, shine); r(c, 3, 4, 3, 1, mid); r(c, 11, 3, 2, 1, dark); r(c, 8, 12, 3, 1, mid); r(c, 2, 11, 1, 2, dark); r(c, 12, 12, 2, 1, dark);
  };
}
/** The front of a wall, seen from below: a bright coping, courses of brick sinking into shadow, lit slits. */
export function tileFace(t: TilesetDef['face']): Painter {
  return (c) => {
    const base = hex(t.base), detail = hex(t.detail), deep = dim(t.detail, 0.5);
    r(c, 0, 0, 16, 16, base);
    r(c, 0, 0, 16, 2, t.trim); r(c, 0, 0, 16, 1, lite(t.trim, 0.3)); r(c, 0, 2, 16, 1, deep); r(c, 0, 3, 16, 1, detail);
    // brick courses, with an upper lip that catches the light
    for (let y = 4; y < 14; y += 3) { r(c, 0, y + 2, 16, 1, detail); for (let x = (y % 2 ? 3 : 7); x < 16; x += 8) r(c, x, y, 1, 2, detail); r(c, 0, y, 16, 1, 'rgba(255,255,255,0.05)'); }
    for (let x = 1; x < 16; x += 5) { r(c, x, 5, 3, 8, detail); r(c, x, 5, 1, 8, mix(t.base, t.detail, 0.4)); r(c, x, 5, 3, 1, mix(t.base, t.trim, 0.35)); }
    if (t.glow !== undefined) {
      for (const x of [2, 12]) { r(c, x - 1, 6, 3, 5, mix(t.detail, t.glow, 0.3)); r(c, x, 7, 1, 3, t.glow); r(c, x, 8, 1, 1, lite(t.glow, 0.6)); }
    }
    r(c, 0, 10, 16, 6, 'rgba(10,6,18,0.18)'); r(c, 0, 13, 16, 3, 'rgba(10,6,18,0.25)'); r(c, 0, 14, 16, 2, deep); r(c, 0, 15, 16, 1, dim(t.detail, 0.8));
  };
}
/** The floor of a guardian's chamber: great dark slabs, barely two tones, a thin seam, one faint rune. Everything that moves in the room is brighter than it. */
export function tileBoss(t: TilesetDef['bossFloor']): Painter {
  return (c) => {
    const B = basalt(t.base), A = basalt(t.alt);
    const alt = mix(A, B, 0.72), line = mix(t.line, B, 0.8), rune = mix(t.rune, B, 0.8);
    r(c, 0, 0, 16, 16, B); r(c, 0, 0, 8, 8, alt); r(c, 8, 8, 8, 8, alt);
    r(c, 0, 0, 16, 1, line); r(c, 0, 0, 1, 16, line);
    r(c, 3, 3, 2, 1, rune); r(c, 4, 4, 1, 1, rune);
  };
}
/** A low obstacle, drawn over the floor tile. Shots fly over it: it sits squat on its own shadow, under a hard outline. */
export function tileLow(t: TilesetDef['low']): Painter {
  if (t.kind === 'rock') t = { ...t, a: coolStone(t.a, 0.26), b: coolStone(t.b, 0.2) };
  const a = hex(t.a), b = hex(t.b), k = hex(t.c);
  const body: Painter = (c) => {
    switch (t.kind) {
      case 'rock': r(c, 2, 6, 12, 8, a); r(c, 4, 4, 8, 3, a); r(c, 4, 5, 6, 3, b); r(c, 3, 8, 4, 2, b); r(c, 9, 10, 3, 1, k); r(c, 4, 4, 7, 1, lite(t.b, 0.34)); r(c, 2, 6, 2, 1, lite(t.b, 0.34)); r(c, 5, 5, 3, 1, lite(t.b, 0.2)); r(c, 10, 6, 3, 7, dim(t.a, 0.3)); r(c, 7, 9, 1, 4, dim(t.a, 0.4)); r(c, 3, 12, 10, 2, dim(t.a, 0.35)); break;
      case 'bush': r(c, 2, 5, 12, 9, a); r(c, 4, 3, 8, 3, a); r(c, 4, 5, 3, 3, b); r(c, 9, 7, 4, 3, b); r(c, 6, 10, 2, 2, b); r(c, 4, 5, 2, 1, lite(t.b, 0.3)); r(c, 9, 7, 2, 1, lite(t.b, 0.3)); r(c, 5, 6, 1, 1, k); r(c, 11, 8, 1, 1, k); r(c, 7, 4, 1, 1, k); r(c, 3, 11, 2, 1, k); r(c, 3, 12, 10, 2, dim(t.a, 0.4)); r(c, 11, 4, 2, 4, dim(t.a, 0.25)); break;
      case 'tomb': r(c, 4, 2, 8, 12, a); r(c, 5, 1, 6, 1, a); r(c, 5, 3, 6, 1, b); r(c, 4, 2, 1, 11, b); r(c, 10, 3, 2, 11, dim(t.a, 0.3)); r(c, 7, 5, 2, 6, mix(t.c, t.a, 0.62)); r(c, 6, 6, 4, 1, mix(t.c, t.a, 0.62)); r(c, 6, 9, 4, 1, mix(t.c, t.a, 0.74)); r(c, 2, 13, 12, 2, shade(t.a, 0.6)); r(c, 2, 13, 12, 1, shade(t.a, 0.8)); break;
      case 'brazier': r(c, 4, 8, 8, 3, a); r(c, 5, 11, 6, 1, a); r(c, 7, 12, 2, 3, a); r(c, 5, 14, 6, 1, a); r(c, 4, 8, 8, 1, lite(t.a, 0.3)); r(c, 5, 4, 6, 4, b); r(c, 6, 2, 3, 3, b); r(c, 9, 3, 1, 2, b); r(c, 7, 4, 2, 3, k); r(c, 6, 6, 4, 2, k); r(c, 7, 6, 2, 1, '#ffffff'); r(c, 7, 1, 1, 1, k); break;
      case 'bones': r(c, 2, 9, 12, 5, b); r(c, 4, 7, 8, 3, b); r(c, 3, 9, 4, 1, a); r(c, 8, 10, 5, 1, a); r(c, 5, 12, 6, 1, a); r(c, 6, 4, 4, 4, a); r(c, 6, 4, 3, 1, lite(t.a, 0.4)); r(c, 7, 6, 1, 1, k); r(c, 9, 6, 1, 1, k); r(c, 2, 13, 12, 1, dim(t.b, 0.4)); r(c, 12, 9, 1, 1, lite(t.a, 0.3)); break;
      case 'crate': r(c, 2, 3, 12, 11, a); r(c, 2, 3, 12, 1, b); r(c, 2, 13, 12, 1, k); r(c, 2, 3, 1, 11, k); r(c, 13, 3, 1, 11, k); r(c, 3, 4, 10, 1, b); for (let i = 0; i < 9; i++) r(c, 3 + i, 5 + i, 2, 1, k); r(c, 3, 5, 1, 8, lite(t.b, 0.2)); r(c, 3, 3, 9, 1, lite(t.b, 0.35)); r(c, 3, 12, 10, 1, dim(t.a, 0.3)); r(c, 12, 4, 1, 1, '#c8c8d0'); r(c, 12, 12, 1, 1, '#c8c8d0'); break;
      case 'cloud': r(c, 2, 7, 12, 6, b); r(c, 4, 5, 8, 3, a); r(c, 3, 8, 10, 3, a); r(c, 5, 5, 4, 1, '#ffffff'); r(c, 3, 13, 10, 1, k); break;
      case 'hay': r(c, 2, 6, 12, 8, a); r(c, 4, 3, 8, 4, a); r(c, 5, 4, 6, 2, b); r(c, 3, 8, 10, 1, b); r(c, 5, 3, 5, 1, lite(t.b, 0.35)); r(c, 3, 11, 10, 1, k); r(c, 6, 6, 1, 7, k); r(c, 10, 6, 1, 7, k); r(c, 12, 7, 2, 7, dim(t.a, 0.25)); r(c, 3, 13, 10, 1, dim(t.a, 0.35)); break;
      case 'reeds': for (const [x, y] of [[3, 4], [6, 2], [9, 5], [12, 3]] as [number, number][]) { r(c, x, y, 1, 14 - y, x % 2 ? a : b); r(c, x + 1, y + 3, 1, 11 - y, a); r(c, x, y - 1, 1, 3, k); r(c, x, y - 1, 1, 1, lite(t.c, 0.35)); } break;
      case 'stump': r(c, 4, 7, 8, 7, a); r(c, 4, 6, 8, 2, b); r(c, 6, 6, 4, 1, k); r(c, 7, 7, 2, 1, a); r(c, 5, 6, 2, 1, lite(t.b, 0.35)); r(c, 2, 12, 2, 2, a); r(c, 12, 12, 2, 2, a); r(c, 5, 9, 1, 4, k); r(c, 9, 10, 1, 3, k); r(c, 10, 8, 2, 6, dim(t.a, 0.3)); break;
      case 'books':
        r(c, 2, 11, 12, 3, a); r(c, 2, 11, 12, 1, shade(t.a, 1.3)); r(c, 11, 12, 2, 1, k);
        r(c, 3, 8, 10, 3, b); r(c, 3, 8, 10, 1, shade(t.b, 1.3)); r(c, 4, 9, 2, 1, k);
        r(c, 4, 5, 9, 3, shade(t.a, 0.75)); r(c, 4, 5, 9, 1, a); r(c, 10, 6, 2, 1, k); r(c, 12, 6, 1, 2, '#f0e8d0'); r(c, 12, 9, 1, 2, '#f0e8d0'); break;
    }
  };
  if (t.kind === 'pool') return (c) => {
    // a puddle in the floor: a dark bank, the liquid, its bright ripples
    r(c, 2, 4, 12, 9, dim(t.a, 0.55)); r(c, 4, 3, 8, 11, dim(t.a, 0.55));
    r(c, 3, 5, 10, 7, a); r(c, 5, 4, 6, 9, a); r(c, 4, 5, 8, 1, dim(t.a, 0.25));
    r(c, 4, 7, 5, 1, b); r(c, 8, 10, 4, 1, b); r(c, 5, 7, 2, 1, k); r(c, 9, 10, 1, 1, k); r(c, 6, 5, 1, 1, k); r(c, 10, 8, 1, 1, lite(t.c, 0.5));
  };
  if (t.kind === 'web') return (c) => {
    // a thick knot of spider silk, lying over the ground
    r(c, 3, 13, 10, 2, 'rgba(0,0,0,0.25)');
    c.globalAlpha = 0.42; for (let i = 0; i < 14; i++) { r(c, 1 + i, 1 + i, 1, 1, b); r(c, 14 - i, 1 + i, 1, 1, b); }
    r(c, 7, 1, 1, 14, b); r(c, 1, 7, 14, 1, b); c.globalAlpha = 1;
    r(c, 4, 4, 8, 1, a); r(c, 4, 11, 8, 1, a); r(c, 4, 4, 1, 8, a); r(c, 11, 4, 1, 8, a);
    r(c, 6, 6, 4, 4, a); r(c, 6, 6, 3, 1, lite(t.a, 0.4)); r(c, 7, 7, 2, 2, k); r(c, 7, 7, 1, 1, lite(t.c, 0.5));
    r(c, 2, 2, 1, 1, '#ffffff'); r(c, 13, 2, 1, 1, '#ffffff'); r(c, 9, 9, 1, 1, dim(t.b, 0.3));
  };
  // (its upper half is lifted a little, so it never sinks into ground of its own colour)
  const cut = outlined(16, 16, (c) => { body(c); c.globalCompositeOperation = 'source-atop'; r(c, 0, 0, 16, 8, 'rgba(255,255,255,0.13)'); r(c, 0, 0, 16, 5, 'rgba(255,255,255,0.08)'); c.globalCompositeOperation = 'source-over'; });
  const glows: Glow[] = t.kind === 'brazier' ? [[7, 5, 5, t.b, 0.13], [7, 5, 2, t.c, 0.2]] : t.kind === 'tomb' ? [[7, 7, 3, t.c, 0.1]] : [];
  return (c) => { r(c, 2, 13, 13, 2, 'rgba(0,0,0,0.30)'); r(c, 4, 15, 10, 1, 'rgba(0,0,0,0.22)'); cut(c); for (const [x, y, rad, col, st] of glows) halo(c, x, y, rad, col, st); };
}
/** Water, lava or bog (a full tile). You cannot walk in it; shots fly over it. Deep at the edges of each swell, bright along its crests. */
export function tilePool(t: { a: number; b: number; c: number }): Painter {
  return (c) => {
    // still, deep water: slow dark swells and a few long soft crests that run over the tile's edges. No glitter:
    // one small glint. (A field of it must not flicker beside the things that matter.)
    const R = (t.a >> 16) & 255, G = (t.a >> 8) & 255, Bl = t.a & 255, murky = G > R * 1.4 && Bl < G;
    const deep = shade(t.a, 0.8), glowc = mix(t.a, t.b, murky ? 0.55 : 0.6), soft = mix(t.a, t.b, murky ? 0.2 : 0.3);
    r(c, 0, 0, 16, 16, t.a);
    wrap(c, 9, 1, 5, 1, deep); wrap(c, 2, 6, 6, 1, deep); wrap(c, 12, 11, 6, 1, deep); wrap(c, 1, 10, 3, 1, deep);
    for (const [x, y, w] of [[1, 3, 7], [10, 8, 4], [5, 13, 6]] as [number, number, number][]) {
      wrap(c, x - 1, y, w + 2, 1, soft); wrap(c, x, y - 1, w, 3, soft); wrap(c, x + 1, y, w - 2, 1, glowc); if (!murky) wrap(c, x + 2, y, w - 5, 1, mix(t.b, t.a, 0.2));
    }
    if (!murky) r(c, 4, 3, 2, 1, mix(t.c, t.b, 0.3)); // (a marsh's water has no shine at all)
  };
}
/** Tall scenery that blocks everything (18 x 34, standing on the bottom edge). */
export function decor(t: TilesetDef['decor']): Painter {
  const glows: Glow[] = t.kind === 'lantern' ? [[8, 7, 8, t.c, 0.1], [8, 7, 4, t.c, 0.14]] : t.kind === 'mushroom' ? [[8, 8, 6, t.c, 0.06]] : t.kind === 'spike' ? [[7, 15, 2, t.c, 0.12], [9, 23, 2, t.c, 0.12]] : t.kind === 'statue' ? [[8, 8, 3, t.c, 0.12]] : [];
  if (t.kind === 'boulder') t = { ...t, a: coolStone(t.a, 0.3), b: coolStone(t.b, 0.22) };
  const stands = lit(outlined(18, 34, (c) => {
    const a = hex(t.a), b = hex(t.b), k = hex(t.c);
    const aL = lite(t.a, 0.26), aD = dim(t.a, 0.35), bL = lite(t.b, 0.3), bD = dim(t.b, 0.45);
    switch (t.kind) {
      case 'tree':
        r(c, 8, 16, 3, 17, a); r(c, 6, 31, 7, 2, a); r(c, 5, 18, 3, 1, a); r(c, 11, 14, 3, 1, a);
        r(c, 3, 4, 12, 11, b); r(c, 1, 7, 16, 6, b); r(c, 5, 2, 8, 3, b);
        r(c, 5, 2, 6, 2, bL); r(c, 3, 4, 5, 3, bL); r(c, 1, 7, 4, 2, bL); r(c, 9, 6, 3, 2, bL);
        r(c, 3, 13, 12, 2, bD); r(c, 12, 9, 5, 4, bD); r(c, 7, 9, 3, 2, bD); r(c, 14, 6, 1, 3, bD);
        r(c, 8, 16, 1, 17, aL); r(c, 10, 17, 1, 16, aD); r(c, 8, 15, 3, 2, aD);
        r(c, 6, 2, 4, 1, lite(t.b, 0.45)); r(c, 3, 4, 3, 1, lite(t.b, 0.45)); r(c, 1, 7, 2, 1, lite(t.b, 0.45));
        r(c, 4, 6, 2, 2, k); r(c, 10, 4, 2, 2, k); r(c, 13, 9, 2, 2, k); r(c, 6, 11, 2, 2, k); r(c, 2, 9, 1, 1, k); r(c, 4, 6, 1, 1, lite(t.c, 0.4)); r(c, 10, 4, 1, 1, lite(t.c, 0.4)); break;
      case 'pillar':
        r(c, 4, 1, 10, 3, b); r(c, 5, 4, 8, 26, a); r(c, 6, 4, 2, 26, b); r(c, 3, 30, 12, 3, b); r(c, 4, 4, 10, 1, k); r(c, 4, 29, 10, 1, k);
        r(c, 6, 5, 1, 24, bL); r(c, 11, 5, 2, 24, aD); r(c, 9, 5, 1, 24, aD); r(c, 4, 1, 10, 1, bL); r(c, 3, 30, 12, 1, bL); r(c, 3, 32, 12, 1, bD); r(c, 4, 3, 10, 1, bD); break;
      case 'statue':
        r(c, 3, 26, 12, 7, a); r(c, 3, 26, 12, 1, b); r(c, 6, 12, 6, 14, b); r(c, 4, 14, 2, 8, b); r(c, 12, 14, 2, 8, b); r(c, 6, 5, 6, 6, b); r(c, 5, 3, 1, 3, b); r(c, 12, 3, 1, 3, b);
        r(c, 6, 5, 2, 2, bL); r(c, 6, 12, 1, 12, bL); r(c, 10, 13, 2, 13, bD); r(c, 10, 6, 2, 5, bD); r(c, 6, 11, 6, 1, bD); r(c, 3, 28, 12, 5, aD); r(c, 4, 27, 10, 1, aL);
        r(c, 7, 8, 1, 1, k); r(c, 10, 8, 1, 1, k); r(c, 8, 16, 2, 3, k); r(c, 8, 16, 1, 1, lite(t.c, 0.5)); break;
      case 'spike':
        r(c, 7, 2, 2, 30, a); r(c, 6, 10, 4, 22, a); r(c, 5, 20, 6, 12, a); r(c, 4, 28, 8, 5, a);
        r(c, 8, 4, 1, 26, b); r(c, 7, 2, 1, 30, aL); r(c, 9, 10, 1, 22, aD); r(c, 10, 20, 1, 12, aD); r(c, 11, 28, 1, 5, aD); r(c, 7, 14, 1, 2, k); r(c, 9, 22, 1, 2, k); r(c, 6, 27, 1, 2, k); r(c, 7, 14, 1, 1, lite(t.c, 0.5)); break;
      case 'shelf':
        r(c, 1, 2, 16, 31, a); r(c, 1, 2, 16, 1, b); r(c, 1, 2, 1, 31, b); r(c, 16, 2, 1, 31, shade(t.a, 0.6));
        for (let y = 4; y < 30; y += 7) {
          r(c, 2, y + 6, 14, 1, b);
          const cols = ['#8a2a2a', '#2a4a8a', '#2f6a34', '#c9a23a', '#6a3a9a', '#8a2a2a', '#e8d8a8'];
          for (let i = 0; i < 7; i++) r(c, 2 + i * 2, y + (i % 3 === 1 ? 1 : 0), 2, 6 - (i % 3 === 1 ? 1 : 0), cols[(i + y) % cols.length]);
        }
        r(c, 8, 12, 2, 2, k); r(c, 4, 26, 2, 2, k); break;
      case 'mushroom':
        r(c, 7, 14, 4, 18, a); r(c, 6, 28, 6, 4, a); r(c, 8, 16, 1, 14, shade(t.a, 0.7));
        r(c, 2, 6, 14, 8, b); r(c, 4, 3, 10, 4, b); r(c, 1, 9, 16, 4, b); r(c, 3, 13, 12, 1, shade(t.b, 0.6));
        r(c, 5, 5, 2, 2, k); r(c, 11, 7, 2, 2, k); r(c, 8, 9, 2, 2, k); r(c, 3, 10, 1, 1, k); r(c, 14, 10, 1, 1, k);
        r(c, 4, 3, 8, 2, bL); r(c, 2, 6, 4, 3, bL); r(c, 12, 8, 4, 5, bD); r(c, 7, 14, 1, 16, aL); r(c, 7, 14, 4, 2, aD);
        r(c, 2, 24, 3, 6, a); r(c, 1, 21, 5, 4, b); r(c, 2, 22, 1, 1, k); r(c, 1, 21, 3, 1, bL); break;
      case 'pine': {
        // a dark pine: four skirts of needles, each with a sunlit upper edge and a deep underside; a pale trunk
        const sun = mix(t.c, 0xdcf07c, 0.66), trunk = lite(t.a, 0.14), b = mix(t.b, 0x0c3432, 0.42), bD = dim(b, 0.5), bL = mix(b, t.c, 0.6);
        r(c, 8, 25, 3, 8, trunk); r(c, 6, 31, 7, 2, trunk);
        r(c, 7, 2, 4, 4, b); r(c, 5, 6, 8, 5, b); r(c, 3, 11, 12, 6, b); r(c, 1, 17, 16, 7, b); r(c, 3, 24, 12, 2, b);
        for (const [x, y, w, h] of [[7, 2, 4, 4], [5, 6, 8, 5], [3, 11, 12, 6], [1, 17, 16, 7]] as [number, number, number, number][]) {
          r(c, x, y + h - 2, w, 2, bD); r(c, x + w - 2, y + 1, 2, h - 1, bD); r(c, x, y + 1, Math.ceil(w / 2), 1, bL); r(c, x, y, Math.ceil(w / 2) + 1, 1, sun); r(c, x, y + 1, 1, 2, sun);
        }
        r(c, 8, 1, 2, 1, sun); r(c, 3, 24, 12, 2, bD); r(c, 8, 25, 1, 8, lite(trunk, 0.25)); r(c, 10, 25, 1, 8, aD); r(c, 8, 25, 3, 1, aD);
        r(c, 8, 4, 2, 1, k); r(c, 7, 9, 2, 1, k); r(c, 6, 14, 3, 1, k); r(c, 5, 20, 3, 1, k); r(c, 11, 20, 2, 1, k); r(c, 10, 13, 2, 1, k); break;
      }
      case 'boulder':
        r(c, 2, 14, 14, 18, a); r(c, 4, 9, 10, 6, a); r(c, 6, 6, 6, 4, a);
        r(c, 5, 10, 5, 8, b); r(c, 7, 7, 3, 3, b); r(c, 3, 16, 4, 6, b); r(c, 6, 11, 2, 2, k); r(c, 11, 18, 2, 1, k); r(c, 4, 24, 3, 1, k);
        r(c, 10, 14, 1, 9, shade(t.a, 0.7)); r(c, 6, 22, 5, 1, shade(t.a, 0.7)); r(c, 2, 31, 14, 2, shade(t.a, 0.6));
        r(c, 7, 7, 3, 1, bL); r(c, 5, 10, 3, 2, bL); r(c, 3, 16, 2, 2, bL); r(c, 12, 15, 4, 16, aD); r(c, 11, 10, 3, 5, aD); r(c, 3, 27, 10, 4, 'rgba(20,12,34,0.2)'); break;
      case 'deadtree':
        r(c, 8, 10, 3, 23, a); r(c, 6, 31, 7, 2, a); r(c, 4, 12, 4, 1, a); r(c, 3, 8, 1, 5, a); r(c, 11, 15, 5, 1, a); r(c, 15, 10, 1, 6, a); r(c, 9, 4, 1, 7, a); r(c, 6, 6, 3, 1, a); r(c, 6, 3, 1, 4, a);
        r(c, 9, 12, 1, 18, b); r(c, 8, 10, 1, 22, aL); r(c, 10, 13, 1, 20, aD); r(c, 4, 13, 2, 2, k); r(c, 12, 16, 2, 2, k); r(c, 8, 24, 2, 1, k); r(c, 2, 7, 2, 1, k); break;
      case 'lantern':
        r(c, 8, 12, 2, 20, a); r(c, 5, 31, 8, 2, a); r(c, 4, 2, 10, 10, b); r(c, 3, 1, 12, 2, a); r(c, 6, 4, 6, 6, k); r(c, 7, 5, 4, 4, lite(t.c, 0.45)); r(c, 8, 5, 2, 4, '#ffffff'); r(c, 4, 2, 1, 10, bL); r(c, 13, 3, 1, 9, bD); r(c, 3, 1, 12, 1, aL); r(c, 8, 12, 1, 20, aL); r(c, 4, 11, 10, 1, bD); break;
    }
  }), glows);
  // (it stands on its own shadow: a tree or a stone is rooted in the ground, not laid on it)
  if (t.kind === 'shelf') return stands;
  return (c) => { r(c, 5, 29, 12, 1, 'rgba(6,4,14,0.18)'); r(c, 3, 30, 15, 1, 'rgba(6,4,14,0.3)'); r(c, 1, 31, 17, 2, 'rgba(6,4,14,0.44)'); r(c, 3, 33, 14, 1, 'rgba(6,4,14,0.32)'); stands(c); };
}

/** Fruit hanging on a piece of tall scenery (18 x 34, laid over it): a few round fruits in the land's fruit colour,
 *  each with a stalk and a shine, outlined so they read against dark leaves. Where they hang depends on the scenery. */
const FRUIT_SPOTS: Record<TilesetDef['decor']['kind'], [number, number][]> = {
  tree: [[3, 7], [11, 4], [13, 10], [6, 11]],
  mushroom: [[3, 14], [12, 14], [7, 5]],
  pillar: [[2, 9], [13, 15], [2, 21]],
  statue: [[3, 20], [13, 20], [8, 3]],
  spike: [[3, 14], [11, 19], [3, 25]],
  lantern: [[2, 13], [13, 13]],
  shelf: [[4, 8], [12, 15], [6, 22]],
  pine: [[4, 12], [11, 17], [6, 21]],
  boulder: [[3, 12], [12, 16]],
  deadtree: [[3, 9], [13, 12]],
};
export function fruitOn(kind: TilesetDef['decor']['kind'], color: number): Painter {
  return outlined(18, 34, (c) => {
    for (const [x, y] of FRUIT_SPOTS[kind]) {
      r(c, x + 1, y - 1, 1, 1, '#3a5a1c'); // stalk
      r(c, x, y, 4, 4, color);
      r(c, x, y + 3, 4, 1, shade(color, 0.6)); r(c, x + 3, y, 1, 4, shade(color, 0.7));
      r(c, x + 1, y + 1, 1, 1, shade(color, 1.8));
    }
  });
}

// ------------------------------------------------------------------ props

/** D40/Q4 — the refining furnace: a bronze cauldron on three legs with spirit fire inside. */
export const furnace: Painter = lit(outlined(22, 34, (c) => {
  r(c, 3, 29, 3, 4, '#5a3a1c'); r(c, 16, 29, 3, 4, '#5a3a1c'); r(c, 9, 30, 4, 3, '#5a3a1c');
  r(c, 2, 13, 18, 15, '#8a5a24'); r(c, 1, 16, 20, 9, '#8a5a24'); r(c, 3, 27, 16, 2, '#6a4218');
  r(c, 2, 13, 18, 2, '#c9a23a'); r(c, 1, 19, 20, 1, '#c9a23a'); r(c, 0, 15, 2, 4, '#c9a23a'); r(c, 20, 15, 2, 4, '#c9a23a');
  r(c, 7, 20, 8, 6, '#1c0c06'); r(c, 8, 22, 6, 4, '#ff5a1e'); r(c, 9, 23, 4, 3, '#ffd23e'); r(c, 10, 24, 2, 2, '#fff');
  r(c, 4, 9, 14, 4, '#6a4218'); r(c, 6, 7, 10, 2, '#8a5a24'); r(c, 9, 4, 4, 3, '#c9a23a');
  r(c, 3, 15, 2, 11, '#a87234'); r(c, 16, 15, 3, 12, '#6a4218'); r(c, 4, 21, 2, 1, '#c9a23a'); r(c, 16, 21, 2, 1, '#c9a23a'); r(c, 2, 13, 18, 1, '#e8c860'); r(c, 6, 7, 10, 1, '#a87234');
  r(c, 8, 21, 6, 1, '#ff8a2e'); r(c, 10, 22, 2, 1, '#fff4c2');
  r(c, 10, 1, 1, 2, 'rgba(255,255,255,0.5)'); r(c, 12, 0, 1, 2, 'rgba(255,255,255,0.35)');
}), [[10, 23, 6, '#ff6a1e', 0.1], [10, 23, 3, '#ffd23e', 0.14]]);
/** The way up: a stone arch. Closed = dark and sealed; open = full of light. */
export const portal = (open: boolean, glow: number): Painter => lit(outlined(20, 30, (c) => {
  r(c, 1, 5, 18, 24, '#3a3440'); r(c, 3, 2, 14, 4, '#3a3440'); r(c, 5, 1, 10, 2, '#4a4452');
  r(c, 1, 5, 2, 24, '#55505e'); r(c, 17, 5, 2, 24, '#2a2430'); r(c, 3, 2, 14, 1, '#5e586c');
  for (let y = 9; y < 29; y += 5) { r(c, 1, y, 3, 1, '#241e2c'); r(c, 16, y + 2, 3, 1, '#1c1824'); } // the arch's stones
  r(c, 8, 1, 4, 4, '#2a2430'); r(c, 9, 2, 2, 2, glow); r(c, 9, 2, 1, 1, lite(glow, 0.6));
  if (open) { r(c, 4, 7, 12, 22, shade(glow, 0.7)); r(c, 5, 8, 10, 21, glow); r(c, 6, 9, 8, 20, lite(glow, 0.35)); r(c, 7, 11, 6, 18, lite(glow, 0.65)); r(c, 8, 13, 4, 16, '#ffffff'); r(c, 5, 10, 1, 2, '#ffffff'); r(c, 14, 16, 1, 2, '#ffffff'); r(c, 6, 22, 1, 1, '#ffffff'); }
  else { r(c, 4, 7, 12, 22, '#0c0a10'); r(c, 9, 7, 2, 22, '#1e1a26'); r(c, 4, 7, 1, 22, '#16121c'); r(c, 6, 15, 8, 2, shade(glow, 0.5)); r(c, 9, 13, 2, 6, shade(glow, 0.5)); r(c, 9, 15, 2, 2, shade(glow, 0.8)); }
}), open ? [[10, 18, 11, glow, 0.07], [10, 18, 7, glow, 0.1], [10, 3, 2, glow, 0.2]] : [[10, 16, 4, glow, 0.07], [10, 3, 2, glow, 0.14]]);
export const arrivalPad: Painter = (c) => {
  r(c, 2, 2, 12, 12, 'rgba(255,255,255,0.10)'); r(c, 3, 3, 10, 1, '#c9a23a'); r(c, 3, 12, 10, 1, '#c9a23a'); r(c, 3, 3, 1, 10, '#c9a23a'); r(c, 12, 3, 1, 10, '#c9a23a');
  r(c, 7, 5, 2, 6, '#c9a23a'); r(c, 5, 7, 6, 2, '#c9a23a');
};
export const sealSign = (glow: number): Painter => lit(outlined(14, 16, (c) => {
  r(c, 2, 1, 10, 14, '#e8d8a8'); r(c, 10, 3, 2, 12, '#c8b888'); r(c, 2, 1, 10, 2, '#b8302a'); r(c, 2, 14, 10, 1, '#b8302a'); r(c, 6, 4, 2, 9, glow); r(c, 4, 6, 6, 1, glow); r(c, 4, 10, 6, 1, glow); r(c, 5, 8, 4, 1, shade(glow, 0.6)); r(c, 6, 5, 1, 3, lite(glow, 0.5));
}), [[6, 8, 4, glow, 0.09]]);
/** The tower, seen from the overworld: a tall gate in the north wall. */
export const towerGate: Painter = lit(outlined(56, 62, (c) => {
  // the tower rising behind
  r(c, 12, 0, 32, 30, '#4a4458'); r(c, 12, 0, 3, 30, '#5e586c'); r(c, 41, 0, 3, 30, '#322c3c');
  for (let y = 3; y < 28; y += 7) { r(c, 8, y, 40, 3, '#8a2a24'); r(c, 6, y + 2, 44, 1, '#c9a23a'); r(c, 20, y + 4, 4, 3, '#ffd23e'); r(c, 32, y + 4, 4, 3, '#ffd23e'); }
  // the gate
  r(c, 4, 30, 48, 31, '#5a2a24'); r(c, 2, 28, 52, 4, '#8a2a24'); r(c, 0, 27, 56, 2, '#c9a23a');
  r(c, 6, 34, 4, 27, '#8a2a24'); r(c, 46, 34, 4, 27, '#8a2a24');
  r(c, 16, 36, 24, 25, '#0c0810'); r(c, 18, 38, 20, 23, '#241a3a'); r(c, 22, 42, 12, 19, '#3a2a5c'); r(c, 26, 46, 4, 15, '#7d6cff');
  r(c, 20, 31, 16, 4, '#1c1420'); r(c, 23, 32, 2, 2, '#ffd23e'); r(c, 27, 32, 2, 2, '#ffd23e'); r(c, 31, 32, 2, 2, '#ffd23e');
  // the stone of the tower, the tiles of each eave, the grain of the gate
  texture(c, 15, 0, 26, 30, 3, 0.12); for (let y = 3; y < 28; y += 7) { r(c, 8, y, 40, 1, '#b8463a'); r(c, 8, y + 2, 40, 1, '#5a1814'); r(c, 6, y + 3, 44, 1, 'rgba(10,6,18,0.4)'); r(c, 21, y + 5, 2, 1, '#fff4c2'); r(c, 33, y + 5, 2, 1, '#fff4c2'); }
  r(c, 2, 28, 52, 1, '#b8463a'); r(c, 0, 27, 56, 1, '#f0d070'); r(c, 2, 32, 52, 1, 'rgba(10,6,18,0.45)'); texture(c, 4, 33, 48, 28, 5, 0.1);
  r(c, 6, 34, 1, 27, '#b8463a'); r(c, 46, 34, 1, 27, '#b8463a'); r(c, 9, 34, 1, 27, '#5a1814'); r(c, 49, 34, 1, 27, '#5a1814'); r(c, 6, 34, 4, 1, '#c9a23a'); r(c, 46, 34, 4, 1, '#c9a23a');
  r(c, 14, 34, 28, 2, '#3a1c18'); r(c, 16, 36, 1, 25, '#2a1820'); r(c, 27, 48, 2, 13, '#b8acff'); r(c, 24, 44, 8, 1, '#5a48a0');
  lantern(c, 11, 38); lantern(c, 41, 38);
}), [[28, 52, 12, '#7d6cff', 0.07], [28, 54, 6, '#a89cff', 0.1], [12, 41, 5, '#ff9a3a', 0.12], [42, 41, 5, '#ff9a3a', 0.12]]);
/** A market stall or workshop (66 x 40): awning colour, and what is on the counter. */
export function stall(kind: 'healer' | 'shop' | 'smith' | 'storage'): Painter {
  const awning = { healer: '#3fa86a', shop: '#c8402e', smith: '#4a4a5a', storage: '#8a6a3c' }[kind];
  const light = { healer: '#7fe0a0', shop: '#ffb48a', smith: '#8a8a9c', storage: '#c8a070' }[kind];
  return lit(outlined(66, 44, (c) => {
    // posts, counter
    r(c, 2, 8, 3, 34, '#5a3a20'); r(c, 61, 8, 3, 34, '#5a3a20');
    r(c, 1, 24, 64, 18, '#7a5230'); r(c, 1, 24, 64, 3, '#b8905a'); r(c, 3, 30, 60, 10, '#5a3a20');
    // awning
    r(c, 2, 8, 1, 34, '#7a5230'); r(c, 61, 8, 1, 34, '#7a5230'); r(c, 1, 24, 64, 1, '#d8b078'); texture(c, 1, 27, 64, 15, 2, 0.12); r(c, 3, 30, 60, 1, '#3a2412'); r(c, 22, 30, 1, 10, '#3a2412'); r(c, 43, 30, 1, 10, '#3a2412'); r(c, 1, 41, 64, 1, '#3a2412');
    r(c, 0, 1, 66, 9, awning); for (let x = 0; x < 66; x += 12) r(c, x, 1, 6, 9, light); r(c, 0, 1, 66, 1, lite(light, 0.4)); r(c, 0, 7, 66, 3, 'rgba(20,12,34,0.14)'); r(c, 0, 10, 66, 2, shade(parseInt(awning.slice(1), 16), 0.6));
    for (let x = 0; x < 66; x += 6) r(c, x + 1, 12, 4, 1, (x / 6) % 2 ? light : awning); // the awning's cut edge
    r(c, 5, 13, 56, 2, 'rgba(20,12,34,0.25)');
    // the keeper
    const skin = '#f0c8a0';
    r(c, 29, 13, 8, 7, skin); r(c, 35, 14, 2, 6, dim(skin, 0.2)); r(c, 31, 16, 1, 1, '#1a1020'); r(c, 34, 16, 1, 1, '#1a1020'); r(c, 32, 18, 2, 1, '#b8685a'); r(c, 26, 20, 14, 5, kind === 'smith' ? '#3a3a44' : kind === 'healer' ? '#f2f2f2' : kind === 'shop' ? '#2a4a8a' : '#6a4a2a');
    if (kind === 'healer') { r(c, 29, 11, 8, 3, '#f2f2f2'); r(c, 32, 21, 2, 3, '#e0453a'); r(c, 31, 22, 4, 1, '#e0453a'); r(c, 8, 18, 5, 6, '#3fa86a'); r(c, 9, 16, 3, 2, '#c8a070'); r(c, 16, 19, 4, 5, '#e0453a'); r(c, 17, 17, 2, 2, '#c8a070'); r(c, 48, 20, 8, 4, '#c8a070'); r(c, 50, 18, 2, 2, '#3fa86a'); r(c, 53, 18, 2, 2, '#3fa86a'); }
    if (kind === 'shop') { r(c, 28, 11, 10, 2, '#16161c'); r(c, 30, 10, 6, 1, '#16161c'); r(c, 6, 21, 12, 1, '#dfe8f0'); r(c, 16, 20, 2, 3, '#8a6a1c'); r(c, 8, 17, 1, 4, '#c8c8b0'); r(c, 9, 16, 1, 1, '#c8c8b0'); r(c, 46, 18, 5, 6, '#e8d8a8'); r(c, 47, 20, 3, 1, '#b8302a'); r(c, 54, 17, 5, 7, '#4a8cff'); r(c, 55, 15, 3, 2, '#c8a070'); }
    if (kind === 'smith') { r(c, 29, 12, 8, 2, '#2a1a0a'); r(c, 30, 20, 6, 4, '#7a5230'); r(c, 6, 18, 14, 3, '#55555f'); r(c, 9, 21, 8, 3, '#3a3a44'); r(c, 4, 17, 4, 2, '#55555f'); r(c, 46, 14, 2, 10, '#6a4a2a'); r(c, 44, 12, 6, 4, '#8a8a9c'); r(c, 54, 19, 6, 5, '#1c0c06'); r(c, 55, 20, 4, 3, '#ff5a1e'); r(c, 56, 21, 2, 2, '#ffd23e'); }
    if (kind === 'storage') { r(c, 29, 11, 8, 2, '#5a3516'); r(c, 5, 15, 16, 9, '#8a5a24'); r(c, 5, 15, 16, 3, '#a87234'); r(c, 5, 18, 16, 1, '#c9a23a'); r(c, 12, 18, 2, 3, '#ffd23e'); r(c, 45, 17, 15, 7, '#8a5a24'); r(c, 45, 17, 15, 2, '#a87234'); r(c, 51, 19, 3, 2, '#ffd23e'); }
    r(c, 26, 20, 14, 1, 'rgba(255,255,255,0.18)'); r(c, 37, 21, 3, 4, 'rgba(20,12,34,0.25)');
  }), kind === 'smith' ? [[57, 21, 6, '#ff6a1e', 0.11], [57, 21, 3, '#ffd23e', 0.14]] : kind === 'healer' ? [[10, 20, 4, '#7fe0a0', 0.07]] : kind === 'shop' ? [[56, 20, 4, '#4a8cff', 0.08]] : [[13, 19, 3, '#ffd23e', 0.1]]);
}
/** A village house seen from the front (98 x 62). */
export const house = (roof: string, door = false): Painter => lit(outlined(98, 62, (c) => {
  r(c, 4, 22, 90, 38, '#e8dcc0'); texture(c, 4, 24, 90, 32, 1, 0.07); r(c, 4, 22, 90, 3, '#b8a888'); r(c, 4, 44, 90, 12, 'rgba(120,100,70,0.10)');
  // a foot of fitted stone under the plaster
  r(c, 4, 55, 90, 5, '#8a7a5c'); r(c, 4, 55, 90, 1, '#a89878'); for (let x = 9; x < 94; x += 9) r(c, x, 56, 1, 4, '#6a5c44'); r(c, 4, 59, 90, 1, '#5a4e3a');
  tiledRoof(c, 1, 3, 96, roof);
  r(c, 0, 12, 4, 3, '#c9a23a'); r(c, 94, 12, 4, 3, '#c9a23a'); r(c, 0, 11, 2, 1, '#f0d070'); r(c, 96, 11, 2, 1, '#f0d070');
  windowLit(c, 12, 30, 16, 14, '#5a3a20'); windowLit(c, 70, 30, 16, 14, '#5a3a20'); r(c, 11, 44, 18, 2, '#7a5230'); r(c, 69, 44, 18, 2, '#7a5230');
  // red posts and a beam under the eaves
  r(c, 8, 23, 3, 37, '#8a2a24'); r(c, 87, 23, 3, 37, '#8a2a24'); r(c, 8, 23, 1, 37, '#b8463a'); r(c, 87, 23, 1, 37, '#b8463a'); r(c, 10, 23, 1, 37, '#5a1814'); r(c, 89, 23, 1, 37, '#5a1814'); r(c, 4, 25, 90, 1, '#6a4a2a');
  if (door) {
    // your own front door, with a lantern either side
    r(c, 39, 32, 20, 28, '#3a2412'); r(c, 41, 34, 16, 26, '#7a4a22'); r(c, 41, 34, 16, 1, '#9a6a3c'); r(c, 48, 34, 2, 26, '#3a2412'); r(c, 42, 37, 5, 8, '#8a5a2c'); r(c, 51, 37, 5, 8, '#8a5a2c'); r(c, 42, 48, 5, 10, '#8a5a2c'); r(c, 51, 48, 5, 10, '#8a5a2c');
    r(c, 45, 46, 2, 2, '#ffd23e'); r(c, 51, 46, 2, 2, '#ffd23e');
    r(c, 37, 29, 24, 3, '#c9a23a'); r(c, 37, 29, 24, 1, '#f0d070'); r(c, 44, 24, 10, 5, '#1c1420'); r(c, 46, 25, 6, 3, '#ffd23e');
    lantern(c, 33, 36); lantern(c, 61, 36);
  } else { r(c, 44, 34, 10, 16, '#d8ccb0'); r(c, 44, 34, 10, 1, '#b8a888'); r(c, 46, 37, 6, 1, '#8a2a24'); r(c, 48, 39, 2, 8, '#8a2a24'); r(c, 46, 43, 6, 1, '#8a2a24'); } // (a hanging scroll on the blank wall)
}), [[20, 37, 9, '#ffb648', 0.06], [78, 37, 9, '#ffb648', 0.06], [20, 37, 4, '#ffe8a0', 0.08], [78, 37, 4, '#ffe8a0', 0.08], ...(door ? [[34, 39, 5, '#ff9a3a', 0.12], [62, 39, 5, '#ff9a3a', 0.12]] as Glow[] : [])]);
export const stele: Painter = lit(outlined(20, 34, (c) => {
  r(c, 2, 28, 16, 5, '#8a94a8'); r(c, 2, 28, 16, 1, '#b0bace'); r(c, 2, 31, 16, 2, '#6a7488'); r(c, 4, 3, 12, 26, '#c8d4e8'); r(c, 6, 1, 8, 2, '#c8d4e8'); r(c, 4, 3, 2, 26, '#e8f0fa'); r(c, 14, 3, 2, 26, '#a0acc4'); texture(c, 6, 3, 8, 25, 4, 0.08);
  for (let y = 6; y < 26; y += 4) { r(c, 7, y, 6, 1, '#ffd23e'); r(c, 8, y + 2, 4, 1, '#c9a23a'); r(c, 7, y, 2, 1, '#fff4c2'); }
}), [[10, 15, 7, '#ffd23e', 0.05]]);
export const worldGate: Painter = lit(outlined(56, 50, (c) => {
  r(c, 2, 8, 8, 41, '#f0e2b0'); r(c, 46, 8, 8, 41, '#f0e2b0'); r(c, 0, 2, 56, 8, '#ffd23e'); r(c, 4, 0, 48, 3, '#fff4c2'); r(c, 2, 8, 2, 41, '#fff4c2');
  r(c, 10, 10, 36, 39, '#2a4a9a'); r(c, 13, 13, 30, 36, '#3f7a3a'); r(c, 13, 13, 30, 12, '#6ab0ff'); r(c, 22, 20, 12, 10, '#5a6a7a'); r(c, 26, 16, 4, 5, '#5a6a7a'); r(c, 16, 38, 8, 4, '#2f6a34'); r(c, 32, 34, 9, 5, '#2f6a34');
  r(c, 24, 4, 8, 3, '#b8302a'); r(c, 8, 8, 2, 41, '#c8b880'); r(c, 52, 8, 2, 41, '#c8b880'); r(c, 0, 8, 56, 2, '#c9a23a'); r(c, 10, 10, 36, 1, '#16285a'); r(c, 13, 13, 30, 3, '#a8d4ff'); r(c, 36, 15, 5, 2, '#ffffff'); r(c, 15, 17, 4, 1, '#ffffff'); r(c, 22, 20, 3, 10, '#7a8a9a');
}), [[28, 28, 12, '#8ac8ff', 0.06], [28, 4, 4, '#ffd23e', 0.1]]);

// ------------------------------------------------------------------ small things

export const gem = (color: number): Painter => outlined(9, 10, (c) => {
  r(c, 4, 0, 1, 1, lite(color, 0.7));
  r(c, 3, 1, 3, 1, color); r(c, 2, 2, 5, 2, color); r(c, 1, 4, 7, 2, color); r(c, 2, 6, 5, 1, color); r(c, 3, 7, 3, 1, color); r(c, 4, 8, 1, 1, color);
  r(c, 1, 4, 7, 1, lite(color, 0.25)); r(c, 3, 2, 2, 2, 'rgba(255,255,255,0.7)'); r(c, 5, 5, 2, 2, 'rgba(0,0,0,0.25)'); r(c, 4, 4, 1, 4, 'rgba(0,0,0,0.12)'); r(c, 6, 3, 1, 1, '#ffffff');
}, '#0a0610');
export const qiOrb: Painter = lit(outlined(12, 12, (c) => { r(c, 4, 1, 4, 10, '#2aa8e8'); r(c, 1, 4, 10, 4, '#2aa8e8'); r(c, 2, 2, 8, 8, '#2aa8e8'); r(c, 3, 2, 6, 7, '#4ad8ff'); r(c, 2, 3, 7, 5, '#4ad8ff'); r(c, 4, 3, 4, 4, '#c8f4ff'); r(c, 4, 4, 2, 2, '#ffffff'); r(c, 7, 8, 1, 1, '#c8f4ff'); }, '#0a1830', true), [[5, 5, 5, '#4ad8ff', 0.1]]);
export const heart: Painter = outlined(11, 10, (c) => { r(c, 1, 2, 4, 3, '#ff4a6a'); r(c, 6, 2, 4, 3, '#ff4a6a'); r(c, 2, 1, 2, 1, '#ff4a6a'); r(c, 7, 1, 2, 1, '#ff4a6a'); r(c, 2, 5, 7, 1, '#ff4a6a'); r(c, 3, 6, 5, 1, '#ff4a6a'); r(c, 4, 7, 3, 1, '#ff4a6a'); r(c, 5, 8, 1, 1, '#ff4a6a'); r(c, 6, 4, 4, 2, '#d82a52'); r(c, 6, 6, 3, 1, '#d82a52'); r(c, 5, 7, 2, 1, '#b81c44'); r(c, 2, 2, 2, 1, '#ffd0d8'); r(c, 2, 3, 1, 1, '#ff9ab0'); });

/** Shots. Ones that do not spin are drawn pointing right. */
const orb = (size: number, outer: string, inner: string): Painter => (c) => {
  // a ball of light in layers: a faint ring of its own colour, the body, a paler band, a hot heart
  const layer = (inset: number, color: string, alpha = 1) => {
    const n = size - inset * 2, q = Math.max(1, Math.round(n * 0.3));
    c.globalAlpha = alpha; r(c, inset + q, inset, n - q * 2, n, color); r(c, inset, inset + q, n, n - q * 2, color); if (n > 2) r(c, inset + 1, inset + 1, n - 2, n - 2, color); c.globalAlpha = 1;
  };
  layer(0, outer, 0.45); layer(1, outer);
  if (size >= 8) { layer(2, mix(outer, inner, 0.55)); layer(3, inner); } else layer(2, inner);
  const h = Math.floor((size - 1) / 2); r(c, h, h, 1, 1, '#ffffff'); r(c, h - 1, h - 1, 1, 1, lite(inner, 0.5));
};
export const SHOTS: Record<string, { w: number; h: number; draw: Painter }> = {
  dart: { w: 8, h: 3, draw: (c) => { r(c, 0, 1, 2, 1, 'rgba(127,232,255,0.45)'); r(c, 2, 1, 4, 1, '#7fe8ff'); r(c, 3, 0, 3, 3, 'rgba(127,232,255,0.6)'); r(c, 4, 0, 2, 3, '#c8f4ff'); r(c, 4, 1, 4, 1, '#ffffff'); } },
  thunder: { w: 12, h: 5, draw: (c) => { r(c, 0, 2, 4, 1, '#ffe14a'); r(c, 3, 1, 3, 1, '#ffe14a'); r(c, 5, 2, 3, 2, '#fff4a0'); r(c, 7, 1, 3, 2, '#ffe14a'); r(c, 9, 2, 3, 1, '#fff'); r(c, 5, 2, 3, 1, '#ffffff'); r(c, 0, 1, 12, 3, 'rgba(255,225,74,0.22)'); } },
  needle: { w: 7, h: 1, draw: (c) => { r(c, 0, 0, 5, 1, '#c8d4e8'); r(c, 5, 0, 2, 1, '#fff'); } },
  ember: { w: 6, h: 6, draw: orb(6, '#ff7a2e', '#ffe14a') },
  arrow: { w: 12, h: 3, draw: (c) => { r(c, 0, 1, 10, 1, '#e8d8a8'); r(c, 2, 1, 7, 1, '#b89a68'); r(c, 9, 0, 2, 3, '#dfe8f0'); r(c, 10, 1, 2, 1, '#fff'); r(c, 0, 0, 2, 3, '#4ad8ff'); r(c, 0, 1, 1, 1, '#c8f4ff'); } },
  lotus: { w: 11, h: 11, draw: outlined(11, 11, (c) => { r(c, 4, 1, 3, 9, '#ff8ac8'); r(c, 1, 4, 9, 3, '#ff8ac8'); r(c, 2, 2, 7, 7, '#ffb4dc'); r(c, 4, 4, 3, 3, '#ffe14a'); }) },
  talisman: { w: 8, h: 6, draw: outlined(8, 6, (c) => { r(c, 1, 1, 6, 4, '#ffe89a'); r(c, 2, 2, 1, 2, '#b8302a'); r(c, 4, 2, 2, 1, '#b8302a'); r(c, 4, 3, 1, 1, '#b8302a'); }) },
  intent: { w: 18, h: 5, draw: (c) => { r(c, 0, 1, 4, 3, 'rgba(168,200,255,0.4)'); r(c, 4, 1, 14, 3, '#a8c8ff'); r(c, 2, 0, 14, 5, 'rgba(168,200,255,0.5)'); r(c, 8, 1, 9, 3, '#d4e4ff'); r(c, 4, 2, 14, 1, '#ffffff'); r(c, 15, 1, 3, 3, '#ffffff'); } },
  // enemy shots
  // (WHAT CANNOT BE PARRIED, whoever throws it: a crimson core in a gold rim with a dark outline, two pixels larger than a shot. NO_PARRY in src/data/enemies.ts)
  noparry: { w: 13, h: 13, draw: outlined(13, 13, (c) => { r(c, 4, 1, 5, 11, '#ffd24a'); r(c, 1, 4, 11, 5, '#ffd24a'); r(c, 2, 2, 9, 9, '#ffd24a'); r(c, 4, 3, 5, 7, '#ff2a3c'); r(c, 3, 4, 7, 5, '#ff2a3c'); r(c, 5, 5, 3, 3, '#ff8a94'); r(c, 6, 6, 1, 1, '#ffffff'); }) },
  fireball: { w: 9, h: 9, draw: orb(9, '#ff3b1e', '#ffd23e') },
  bloodblade: { w: 10, h: 10, draw: (c) => { r(c, 2, 2, 6, 6, 'rgba(255,42,58,0.35)'); r(c, 1, 4, 8, 2, '#ff2a3a'); r(c, 4, 1, 2, 8, '#ff2a3a'); r(c, 3, 3, 4, 4, '#ffa0a8'); r(c, 4, 4, 2, 2, '#ffffff'); r(c, 0, 4, 1, 1, '#fff'); r(c, 9, 5, 1, 1, '#fff'); r(c, 4, 0, 1, 1, '#fff'); r(c, 5, 9, 1, 1, '#fff'); } },
  hexfire: { w: 9, h: 9, draw: orb(9, '#d43aff', '#ffc8ff') },
  bone: { w: 9, h: 9, draw: outlined(9, 9, (c) => { r(c, 2, 4, 5, 1, '#e8e8d0'); r(c, 1, 3, 2, 3, '#e8e8d0'); r(c, 6, 3, 2, 3, '#e8e8d0'); }) },
  soulfire: { w: 9, h: 9, draw: orb(9, '#2ee66a', '#d8ffe0') },
  ghostblade: { w: 10, h: 10, draw: (c) => { r(c, 2, 2, 6, 6, 'rgba(90,255,192,0.3)'); r(c, 1, 4, 8, 2, '#5affc0'); r(c, 4, 1, 2, 8, '#5affc0'); r(c, 3, 3, 4, 4, '#e0fff0'); r(c, 4, 4, 2, 2, '#ffffff'); r(c, 0, 5, 1, 1, '#e0fff0'); r(c, 9, 4, 1, 1, '#e0fff0'); } },
  skull: { w: 10, h: 10, draw: outlined(10, 10, (c) => { r(c, 2, 1, 6, 6, '#e8e8d0'); r(c, 3, 7, 4, 2, '#e8e8d0'); r(c, 3, 3, 1, 2, '#2ee66a'); r(c, 6, 3, 1, 2, '#2ee66a'); r(c, 4, 8, 1, 1, '#111'); }) },
  curse: { w: 11, h: 11, draw: (c) => { r(c, 3, 0, 5, 11, '#b04dff'); r(c, 0, 3, 11, 5, '#b04dff'); r(c, 1, 1, 9, 9, 'rgba(176,77,255,0.35)'); r(c, 2, 2, 7, 7, '#8a2be0'); r(c, 3, 3, 5, 5, '#b86aff'); r(c, 4, 4, 3, 3, '#f0d0ff'); r(c, 5, 5, 1, 1, '#ffffff'); } },
  reflect: { w: 10, h: 10, draw: orb(10, '#ffd23e', '#ffffff') },
  stone: { w: 8, h: 8, draw: outlined(8, 8, (c) => { r(c, 2, 1, 4, 6, '#8a8a80'); r(c, 1, 2, 6, 4, '#8a8a80'); r(c, 2, 2, 2, 2, '#c8c8b8'); r(c, 4, 5, 2, 1, '#55554c'); }) },
  bogfire: { w: 9, h: 9, draw: orb(9, '#7ab82a', '#f0ffb0') },
  venom: { w: 9, h: 9, draw: orb(9, '#8a2be0', '#a0ff4a') },
  silk: { w: 9, h: 9, draw: outlined(9, 9, (c) => { r(c, 3, 1, 3, 7, '#e8e4f4'); r(c, 1, 3, 7, 3, '#e8e4f4'); r(c, 2, 2, 5, 5, '#ffffff'); r(c, 4, 4, 1, 1, '#c84dff'); }) },
  frostbolt: { w: 9, h: 9, draw: orb(9, '#3a9aff', '#ffffff') },
  arcane: { w: 9, h: 9, draw: orb(9, '#7a5aff', '#e0d8ff') },
};

/** Weapons are drawn in light grey so the game can tint them with the rarity colour. They point right. */
export const weapon = (base: string): Painter => outlined(20, 11, (c) => {
  const body = '#e8e8e8', dark = '#a8a8a8', deep = '#6e6e6e', white = '#ffffff';
  switch (base) {
    case 'dart': r(c, 3, 5, 9, 1, dark); r(c, 10, 3, 5, 5, body); r(c, 15, 4, 2, 3, body); r(c, 17, 5, 1, 1, body); r(c, 2, 3, 2, 5, dark); break;
    case 'seal': r(c, 4, 2, 11, 7, body); r(c, 6, 3, 1, 5, dark); r(c, 8, 4, 4, 1, dark); r(c, 8, 6, 5, 1, dark); r(c, 15, 4, 2, 3, dark); break;
    case 'needles': r(c, 2, 2, 14, 1, body); r(c, 2, 5, 16, 1, body); r(c, 2, 8, 14, 1, body); r(c, 1, 1, 2, 9, dark); break;
    case 'breath': r(c, 3, 3, 7, 6, body); r(c, 2, 4, 9, 4, body); r(c, 10, 4, 4, 4, dark); r(c, 14, 3, 3, 6, body); r(c, 5, 1, 2, 2, dark); break;
    case 'bow': r(c, 12, 2, 1, 7, deep); r(c, 13, 1, 1, 9, dark); r(c, 11, 0, 2, 2, body); r(c, 11, 9, 2, 2, body); r(c, 9, 2, 2, 2, body); r(c, 9, 7, 2, 2, body); r(c, 8, 4, 1, 3, body); r(c, 4, 5, 13, 1, body); break;
    case 'lotus': r(c, 6, 4, 7, 5, body); r(c, 4, 2, 3, 4, dark); r(c, 12, 2, 3, 4, dark); r(c, 8, 1, 3, 4, body); r(c, 8, 9, 3, 1, dark); break;
    case 'talisman': r(c, 3, 2, 8, 7, body); r(c, 5, 1, 8, 7, dark); r(c, 7, 3, 8, 7, body); r(c, 9, 5, 1, 3, dark); r(c, 11, 5, 3, 1, dark); break;
    case 'intent': r(c, 2, 5, 16, 1, body); r(c, 4, 4, 12, 3, body); r(c, 6, 3, 2, 5, dark); r(c, 16, 4, 2, 3, dark); r(c, 1, 3, 1, 5, dark); break;
    case 'sword': r(c, 6, 5, 13, 1, body); r(c, 6, 4, 11, 3, body); r(c, 6, 4, 11, 1, white); r(c, 6, 6, 11, 1, dark); r(c, 5, 2, 1, 7, dark); r(c, 4, 3, 1, 5, deep); r(c, 1, 5, 4, 1, dark); r(c, 0, 4, 1, 3, deep); r(c, 2, 5, 1, 1, deep); break;
    case 'saber': r(c, 6, 4, 10, 4, body); r(c, 15, 2, 3, 4, body); r(c, 17, 1, 2, 2, body); r(c, 6, 4, 9, 1, white); r(c, 15, 2, 2, 1, white); r(c, 6, 7, 10, 1, dark); r(c, 8, 6, 6, 1, dark); r(c, 5, 3, 1, 6, dark); r(c, 4, 4, 1, 4, deep); r(c, 1, 5, 4, 2, dark); r(c, 1, 6, 3, 1, deep); break;
    case 'spear': r(c, 0, 5, 14, 1, dark); r(c, 2, 5, 1, 1, deep); r(c, 6, 5, 1, 1, deep); r(c, 13, 3, 4, 5, body); r(c, 17, 4, 2, 3, body); r(c, 19, 5, 1, 1, body); r(c, 13, 3, 4, 1, white); r(c, 17, 4, 2, 1, white); r(c, 13, 7, 4, 1, dark); r(c, 11, 4, 2, 3, deep); r(c, 10, 3, 1, 5, dark); break;
    case 'daggers': r(c, 5, 4, 8, 1, deep); r(c, 7, 9, 8, 1, deep); r(c, 5, 2, 8, 2, body); r(c, 13, 3, 2, 1, body); r(c, 1, 2, 3, 2, dark); r(c, 4, 1, 1, 4, dark); r(c, 7, 7, 8, 2, body); r(c, 15, 8, 2, 1, body); r(c, 3, 7, 3, 2, dark); r(c, 6, 6, 1, 4, dark); break;
    default: r(c, 6, 3, 6, 5, body); r(c, 11, 4, 3, 4, body); r(c, 7, 4, 1, 3, dark); r(c, 9, 4, 1, 3, dark); r(c, 3, 4, 3, 3, dark); // fists
  }
});

export const shadow: Painter = (c) => { c.fillStyle = 'rgba(0,0,0,0.38)'; c.beginPath(); c.ellipse(8, 4, 8, 4, 0, 0, Math.PI * 2); c.fill(); };
export const glow: Painter = (c) => {
  const g = c.createRadialGradient(32, 32, 2, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,0.9)'); g.addColorStop(0.4, 'rgba(255,255,255,0.35)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g; c.fillRect(0, 0, 64, 64);
};
export const pixel: Painter = (c) => r(c, 0, 0, 2, 2, '#fff');
