// Colours, for the portrait builder: '#rrggbb' in, '#rrggbb' or 'rgba(...)' out. Cel shading is done by choosing a
// second, flat colour for the shadow (a little darker, a little richer, turned toward red or blue), never by a blur.

export type Rgb = [number, number, number];
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));

export function toRgb(hex: string): Rgb {
  const h = hex.replace('#', '');
  const s = h.length === 3 ? h.split('').map((c) => c + c).join('') : h.padEnd(6, '0').slice(0, 6);
  const n = parseInt(s, 16) || 0;
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export function toHex(c: Rgb): string {
  return '#' + c.map((v) => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('');
}
/** `a` with so much of `b` mixed in (0 all `a`, 1 all `b`). */
export function mix(a: string, b: string, t: number): string {
  const x = toRgb(a), y = toRgb(b), k = clamp(t);
  return toHex([x[0] + (y[0] - x[0]) * k, x[1] + (y[1] - x[1]) * k, x[2] + (y[2] - x[2]) * k]);
}
/** A colour seen through: 'rgba(r,g,b,a)'. */
export function rgba(hex: string, a: number): string {
  const c = toRgb(hex);
  return `rgba(${c[0]},${c[1]},${c[2]},${Math.round(clamp(a) * 1000) / 1000})`;
}

/** Hue (0 to 360), saturation and lightness (0 to 1). */
export function toHsl(hex: string): [number, number, number] {
  const [r, g, b] = toRgb(hex).map((v) => v / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min;
  if (d === 0) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1));
  let h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h *= 60;
  if (h < 0) h += 360;
  return [h, s, l];
}
export function fromHsl(h: number, s: number, l: number): string {
  const hh = ((h % 360) + 360) % 360, ss = clamp(s), ll = clamp(l);
  const c = (1 - Math.abs(2 * ll - 1)) * ss, x = c * (1 - Math.abs(((hh / 60) % 2) - 1)), m = ll - c / 2;
  const [r, g, b] = hh < 60 ? [c, x, 0] : hh < 120 ? [x, c, 0] : hh < 180 ? [0, c, x] : hh < 240 ? [0, x, c] : hh < 300 ? [x, 0, c] : [c, 0, x];
  return toHex([(r + m) * 255, (g + m) * 255, (b + m) * 255]);
}
/** The colour turned: lighter or darker by `dl`, richer or duller by `ds`, its hue moved by `dh` degrees. */
export function shift(hex: string, dl: number, ds = 0, dh = 0): string {
  const [h, s, l] = toHsl(hex);
  return fromHsl(h + dh, s + ds, l + dl);
}
/** How light a colour looks (0 black, 1 white). */
export function luma(hex: string): number {
  const [r, g, b] = toRgb(hex);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}

/** The flat shadow of a skin tone: darker, richer, a touch redder (what gives a cel-shaded face its warmth). */
export function skinShade(skin: string): string {
  const l = luma(skin);
  return shift(skin, -0.08 - 0.03 * l, 0.03, -5);
}
/** The line a skin tone is drawn with: a dark red-brown, never black. */
export function skinLine(skin: string): string {
  return mix(shift(skin, -0.38, 0.05, -8), '#3a1a18', 0.45);
}
/** The flat shadow of cloth, metal or hair: darker and a little bluer. */
export function shade(hex: string, by = 0.12): string {
  const [h, s, l] = toHsl(hex);
  // (toward blue-violet by the shorter way round)
  const to = 250, d = ((to - h + 540) % 360) - 180;
  return fromHsl(h + d * 0.12, Math.min(1, s * 1.05 + 0.02), l - by);
}
/** The light of the same: lighter and a little warmer. */
export function light(hex: string, by = 0.14): string {
  const [h, s, l] = toHsl(hex);
  return fromHsl(h, s * 0.85, l + by * (1 - l * 0.4));
}
/** The line cloth, metal or hair is drawn with: its own colour, very dark. */
export function inkOf(hex: string): string {
  const [h, s] = toHsl(hex);
  return fromHsl(h, Math.min(0.5, s * 0.8 + 0.1), 0.12);
}

export const smoothstep = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export { clamp };
