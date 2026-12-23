// The frames of the slot machine's part cards. A reel shows whole parts, and a part is framed by what it is made of
// (owner, 2026-12-22, archive N89: "the icons on the reels should be themed to the land, like demons have a red fire
// border, undead have a bone border, spiders have a web background, etc"). Runes for Arcane and vines for Mire are
// Fable's. The middle of a card is left clear: the screen writes the part's tier, passives and ability there.
// Which material has which frame is MATERIALS in src/data/materials.ts.

import type { MaterialDef } from '../data/materials';
import { r, type Ctx } from './draw';

export const CARD_W = 125, CARD_H = 108; // drawn at twice this size
const W = CARD_W, H = CARD_H;
type Painter = (c: Ctx) => void;

/** a number that looks random and is always the same for the same n */
const rnd = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const a = (c: Ctx, alpha: number, paint: () => void) => { c.globalAlpha = alpha; paint(); c.globalAlpha = 1; };
/** a line of whole pixels */
function line(c: Ctx, x0: number, y0: number, x1: number, y1: number, color: string) {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
  for (let i = 0; i <= n; i++) r(c, Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n), 1, 1, color);
}
function border(c: Ctx, inset: number, thick: number, color: string) {
  r(c, inset, inset, W - inset * 2, thick, color); r(c, inset, H - inset - thick, W - inset * 2, thick, color);
  r(c, inset, inset, thick, H - inset * 2, color); r(c, W - inset - thick, inset, thick, H - inset * 2, color);
}

/** plain, of no land: an iron band with rivets */
const plain: Painter = (c) => {
  border(c, 0, 2, '#5a5a68'); border(c, 2, 1, '#2a2a34');
  for (const [x, y] of [[4, 4], [W - 6, 4], [4, H - 6], [W - 6, H - 6], [W / 2 - 1, 4], [W / 2 - 1, H - 6], [4, H / 2 - 1], [W - 6, H / 2 - 1]]) { r(c, Math.round(x), Math.round(y), 2, 2, '#b8b8c8'); r(c, Math.round(x) + 1, Math.round(y) + 1, 1, 1, '#6a6a78'); }
};

/** a tongue of flame rising from (x, y): red at the root, yellow at the tip */
function flame(c: Ctx, x: number, y: number, w: number, h: number, seed: number) {
  for (let j = 0; j < h; j++) {
    const k = j / h, ww = Math.max(1, Math.round(w * (1 - k))), sway = Math.round(Math.sin(j * 0.9 + seed * 6) * (k > 0.4 ? 1 : 0));
    r(c, x + Math.round((w - ww) / 2) + sway, y - j, ww, 1, k < 0.35 ? '#c8201a' : k < 0.7 ? '#ff7a2e' : '#ffd23e');
  }
}
/** the Demon Lands: a border of red fire */
const fire: Painter = (c) => {
  border(c, 0, 2, '#7a1410'); border(c, 2, 1, '#3a0a08');
  a(c, 0.35, () => { for (let y = 0; y < 16; y++) { c.globalAlpha = 0.3 * (1 - y / 16); r(c, 3, H - 4 - y, W - 6, 1, '#ff3b1a'); } });
  // along the bottom: tall tongues, the tallest at the corners
  for (let x = 2, i = 0; x < W - 6; x += 3 + Math.floor(rnd(i) * 3), i++) {
    const edge = Math.min(x, W - x) / (W / 2), h = 3 + Math.floor(rnd(i + 40) * 4) + Math.round((1 - edge) * (1 - edge) * 11);
    flame(c, x, H - 3, 3 + Math.floor(rnd(i + 80) * 3), h, i);
  }
  // up both sides: smaller ones, thinning toward the top
  for (let y = H - 12, i = 0; y > 12; y -= 7 + Math.floor(rnd(i + 7) * 4), i++) {
    const h = Math.max(3, Math.round(4 + rnd(i + 120) * 5 * (y / H) + (y / H) * 3));
    flame(c, 2, y, 4, h, i + 3); flame(c, W - 6, y - 3, 4, h, i + 9);
  }
  // embers along the top
  for (let i = 0; i < 16; i++) r(c, 4 + Math.floor(rnd(i + 200) * (W - 8)), 3 + Math.floor(rnd(i + 230) * 7), 1, 1, rnd(i + 260) < 0.5 ? '#ff7a2e' : '#ffd23e');
};

function boneH(c: Ctx, x: number, y: number, len: number) { r(c, x + 1, y + 1, len - 2, 2, '#e8e8d0'); r(c, x + 1, y + 2, len - 2, 1, '#a8a890'); for (const bx of [x, x + len - 2]) { r(c, bx, y, 2, 2, '#f4f4e4'); r(c, bx, y + 2, 2, 2, '#d0d0b8'); } }
function boneV(c: Ctx, x: number, y: number, len: number) { r(c, x + 1, y + 1, 2, len - 2, '#e8e8d0'); r(c, x + 2, y + 1, 1, len - 2, '#a8a890'); for (const by of [y, y + len - 2]) { r(c, x, by, 2, 2, '#f4f4e4'); r(c, x + 2, by, 2, 2, '#d0d0b8'); } }
function skull(c: Ctx, x: number, y: number) {
  r(c, x + 1, y, 7, 6, '#e8e8d0'); r(c, x, y + 1, 9, 4, '#e8e8d0'); r(c, x + 2, y + 6, 5, 2, '#d0d0b8');
  r(c, x + 2, y + 2, 2, 2, '#12161c'); r(c, x + 5, y + 2, 2, 2, '#12161c'); r(c, x + 4, y + 4, 1, 1, '#12161c');
  r(c, x + 3, y + 7, 1, 1, '#12161c'); r(c, x + 5, y + 7, 1, 1, '#12161c');
}
/** the Land of the Dead: a border of bones, a skull in each corner */
const bone: Painter = (c) => {
  border(c, 0, 1, '#22342e'); border(c, 5, 1, '#22342e');
  for (let x = 13; x + 14 <= W - 12; x += 17) { boneH(c, x, 1, 14); boneH(c, x, H - 5, 14); }
  for (let y = 12; y + 14 <= H - 11; y += 17) { boneV(c, 1, y, 14); boneV(c, W - 5, y, 14); }
  skull(c, 1, 1); skull(c, W - 10, 1); skull(c, 1, H - 9); skull(c, W - 10, H - 9);
  a(c, 0.5, () => { for (let i = 0; i < 10; i++) r(c, 8 + Math.floor(rnd(i + 5) * (W - 16)), H - 8 - Math.floor(rnd(i + 50) * 5), 1, 1, '#3aff7a'); });
};

/** the Silk Deeps: a web across the whole card, thick in two corners */
const web: Painter = (c) => {
  const silk = '#e8e4f4';
  const fan = (cx: number, cy: number, alpha: number, reach: number, rings: number) => a(c, alpha, () => {
    const dirs: [number, number][] = [];
    for (let i = 0; i < 16; i++) { const t = (i / 16) * Math.PI * 2 + 0.2; dirs.push([Math.cos(t), Math.sin(t)]); }
    for (const [dx, dy] of dirs) line(c, cx, cy, cx + dx * reach, cy + dy * reach, silk);
    // rings that sag between the threads
    for (let k = 1; k <= rings; k++) {
      const d = (reach / rings) * k * 0.92;
      for (let i = 0; i < dirs.length; i++) {
        const [ax, ay] = dirs[i], [bx, by] = dirs[(i + 1) % dirs.length];
        const mx = ((ax + bx) / 2) * d * 0.86, my = ((ay + by) / 2) * d * 0.86;
        line(c, cx + ax * d, cy + ay * d, cx + mx, cy + my, silk); line(c, cx + mx, cy + my, cx + bx * d, cy + by * d, silk);
      }
    }
  });
  c.save(); c.beginPath(); c.rect(1, 1, W - 2, H - 2); c.clip();
  fan(W / 2, H / 2 + 6, 0.13, 90, 6);
  fan(0, 0, 0.5, 34, 5); fan(W, H, 0.5, 30, 4);
  c.restore();
  border(c, 0, 2, '#6a4a9a'); border(c, 2, 1, '#2a2244');
  // a spider on a thread
  a(c, 0.9, () => { line(c, W - 16, 2, W - 16, 15, silk); r(c, W - 18, 15, 5, 4, '#1a1026'); r(c, W - 17, 19, 3, 2, '#1a1026'); r(c, W - 17, 16, 1, 1, '#c84dff'); r(c, W - 15, 16, 1, 1, '#c84dff');
    for (const s of [-1, 1]) for (let k = 0; k < 3; k++) r(c, W - 16 + s * (3 + (k % 2)), 15 + k * 2, 2, 1, '#1a1026'); });
};

const GLYPHS = ['1011101', '1110101', '0111010', '1010111', '1101011', '0101110'];
/** the Black Spire: a band of cold light and runes, a star in each corner */
const rune: Painter = (c) => {
  border(c, 0, 2, '#2a3a8a'); border(c, 2, 1, '#5ac8ff'); border(c, 3, 4, '#101428'); border(c, 7, 1, '#2a3a8a');
  const glyph = (x: number, y: number, i: number, tall: boolean) => { const gph = GLYPHS[i % GLYPHS.length]; for (let k = 0; k < 6; k++) if (gph[k] === '1') r(c, x + (tall ? k % 2 : Math.floor(k / 2)), y + (tall ? Math.floor(k / 2) : k % 2), 1, 1, '#8ad8ff'); };
  for (let x = 14, i = 0; x < W - 14; x += 6, i++) { glyph(x, 4, i, false); glyph(x, H - 6, i + 3, false); }
  for (let y = 14, i = 0; y < H - 14; y += 6, i++) { glyph(4, y, i + 1, true); glyph(W - 6, y, i + 4, true); }
  const star = (x: number, y: number, s: number, color: string) => { r(c, x, y - s, 1, s * 2 + 1, color); r(c, x - s, y, s * 2 + 1, 1, color); r(c, x, y, 1, 1, '#ffffff'); };
  for (const [x, y] of [[6, 6], [W - 7, 6], [6, H - 7], [W - 7, H - 7]]) { r(c, x - 4, y - 4, 9, 9, '#101428'); star(x, y, 3, '#e8f4ff'); }
  a(c, 0.3, () => { for (let i = 0; i < 14; i++) star(12 + Math.floor(rnd(i + 3) * (W - 24)), 12 + Math.floor(rnd(i + 33) * (H - 24)), rnd(i + 63) < 0.25 ? 1 : 0, '#8ad8ff'); });
};

/** the Sunken Mire: a vine around the edge, drips from the top, dark water below */
const vine: Painter = (c) => {
  border(c, 0, 2, '#2a4a1a'); border(c, 2, 1, '#14240c');
  // water at the bottom
  a(c, 0.4, () => { for (let y = 0; y < 12; y++) { c.globalAlpha = 0.34 * (1 - y / 12); r(c, 3, H - 4 - y, W - 6, 1, '#2a7a9a'); } });
  a(c, 0.7, () => { for (let i = 0; i < 7; i++) { const x = 8 + Math.floor(rnd(i + 11) * (W - 30)); r(c, x, H - 6 - Math.floor(rnd(i + 21) * 5), 6 + Math.floor(rnd(i + 31) * 8), 1, '#5ac8d8'); } });
  // the vine, with a leaf at every turn
  const leaf = (x: number, y: number) => { r(c, x, y, 2, 2, '#7ab83a'); r(c, x + 1, y + 1, 1, 1, '#3a6a1a'); };
  for (let x = 3; x < W - 3; x++) { const top = 3 + Math.round(Math.sin(x * 0.45) * 1.4), bot = H - 5 + Math.round(Math.sin(x * 0.4 + 2) * 1.2); r(c, x, top, 1, 2, '#4a8a2a'); r(c, x, bot, 1, 2, '#4a8a2a'); if (x % 9 === 4) { leaf(x, top + 2); leaf(x - 2, bot - 2); } }
  for (let y = 3; y < H - 3; y++) { const lx = 3 + Math.round(Math.sin(y * 0.45 + 1) * 1.4), rx = W - 5 + Math.round(Math.sin(y * 0.4) * 1.2); r(c, lx, y, 2, 1, '#4a8a2a'); r(c, rx, y, 2, 1, '#4a8a2a'); if (y % 9 === 4) { leaf(lx + 2, y); leaf(rx - 2, y - 2); } }
  // drips
  for (let i = 0; i < 9; i++) { const x = 9 + Math.floor(rnd(i + 70) * (W - 18)), len = 2 + Math.floor(rnd(i + 90) * 6); r(c, x, 6, 1, len, '#3a9ad8'); r(c, x, 6 + len, 1, 1, '#9ae0ff'); }
};

const FRAMES: Record<MaterialDef['frame'], Painter> = { fire, bone, web, rune, vine };
/** The frame of a part card: by its material's frame, or the plain one. */
export const partCard = (frame?: MaterialDef['frame']): Painter => (frame ? FRAMES[frame] : plain);
