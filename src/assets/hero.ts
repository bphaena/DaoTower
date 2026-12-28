// The player's cultivator, painted at one and a half times the detail of everything else
// (36 x 45 art pixels, shown at 2 screen pixels each, so the same size on screen as before).
// Every part of the look can be changed (src/data/looks.ts), and the robe and boots you wear show.

import { ARMOR_BASES } from '../data/armor';
import { BAND_COLORS, HAIR_COLORS, OUTFIT_COLORS, SKIN_TONES } from '../data/looks';
import { RARITIES } from '../data/rarities';
import { hex, outlined, r, shade, type Ctx } from './draw';

export const HERO_W = 36, HERO_H = 45, HERO_SCALE = 2;

/** a colour mixed towards white by t (0..1) */
function lift(n: number, t: number): string {
  const f = (v: number) => Math.round(v + (255 - v) * t);
  return hex((f((n >> 16) & 255) << 16) | (f((n >> 8) & 255) << 8) | f(n & 255));
}

export interface HeroLook {
  skin: number; hair: number; hairStyle: number; band: number | null;
  cloth: number; trim: number; boots: number;
  kind: 'plain' | 'daoist' | 'silk' | 'battle';
}

interface Wearer { look: { hair: number; hairColor: number; band: number; skin: number; robe: number }; robe: { baseId: string; rarity: number } | null; boots: { baseId: string; rarity: number } | null }

/** What to paint for this player: their chosen look, with the robe and boots they have on. */
export function heroLook(p: Wearer): HeroLook {
  const outfit = OUTFIT_COLORS[p.look.robe] ?? OUTFIT_COLORS[0];
  const robe = p.robe ? ARMOR_BASES[p.robe.baseId] : null;
  return {
    skin: (SKIN_TONES[p.look.skin] ?? SKIN_TONES[0]).color,
    hair: (HAIR_COLORS[p.look.hairColor] ?? HAIR_COLORS[0]).color,
    hairStyle: p.look.hair,
    band: (BAND_COLORS[p.look.band] ?? BAND_COLORS[0]).color,
    cloth: robe ? robe.color : outfit.color,
    trim: p.robe ? RARITIES[p.robe.rarity].color : outfit.trim,
    boots: p.boots ? ARMOR_BASES[p.boots.baseId].color : 0x2a2230,
    kind: robe ? (robe.id as HeroLook['kind']) : 'plain',
  };
}
export const heroKey = (l: HeroLook): string => `hero_${l.skin.toString(16)}_${l.hair.toString(16)}_${l.hairStyle}_${l.band === null ? 'x' : l.band.toString(16)}_${l.cloth.toString(16)}_${l.trim.toString(16)}_${l.boots.toString(16)}_${l.kind}`;

/** frame 0 = standing, 1 and 2 = the two steps of a walk */
export function hero(l: HeroLook, frame: number): (c: Ctx) => void {
  return outlined(HERO_W, HERO_H, (c) => {
    const bob = frame === 0 ? 0 : -1;
    const sway = frame === 1 ? -1 : frame === 2 ? 1 : 0;
    const sk = hex(l.skin), skD = shade(l.skin, 0.82), skL = lift(l.skin, 0.25);
    const cl = hex(l.cloth), clD = shade(l.cloth, 0.78), clDD = shade(l.cloth, 0.6), clL = lift(l.cloth, 0.3);
    const tr = hex(l.trim), trD = shade(l.trim, 0.7), trL = lift(l.trim, 0.4);
    const hr = hex(l.hair), hrD = shade(l.hair, 0.7), hrL = lift(l.hair, 0.25);
    const bt = hex(l.boots), btD = shade(l.boots, 0.65), btL = lift(l.boots, 0.3);
    const gold = '#ffd23e', ink = '#1a1020';
    const hy = 6 + bob; // top of the face

    // ---- behind everything: long hair down the back, the ponytail, the headband's tails
    if (l.hairStyle === 1) { r(c, 10, hy + 2, 16, 14, hrD); r(c, 9, hy + 8, 2, 8, hrD); r(c, 25, hy + 8, 2, 8, hrD); r(c, 11 + sway, hy + 16, 14, 2, hrD); }
    if (l.hairStyle === 2) {
      r(c, 23, hy - 2, 4, 3, hr); r(c, 26, hy - 1, 3, 5, hr); r(c, 27 + sway, hy + 4, 3, 7, hr); r(c, 28 + sway * 2, hy + 11, 2, 4, hrD);
      r(c, 27, hy, 1, 3, hrL); r(c, 24, hy - 2, 1, 3, gold);
    }
    if (l.band !== null) {
      const b = hex(l.band), bD = shade(l.band, 0.7);
      r(c, 8, hy + 3, 4, 1, b); r(c, 6 - sway, hy + 4, 3, 1, b); r(c, 4 - sway, hy + 5, 3, 2, b); r(c, 3 - sway * 2, hy + 7, 2, 3, b);
      r(c, 8, hy + 5, 2, 1, bD); r(c, 7 - sway, hy + 6, 2, 3, bD); r(c, 6 - sway, hy + 9, 1, 3, bD);
    }

    // ---- feet: boots, one lifted on each step
    const lf = frame === 1 ? 1 : 0, rf = frame === 2 ? 1 : 0;
    r(c, 12 - lf, 38 - lf, 5, 5, bt); r(c, 11 - lf, 42 - lf, 6, 1, btD); r(c, 12 - lf, 38 - lf, 5, 1, btL); r(c, 12 - lf, 40 - lf, 1, 2, btL);
    r(c, 19 + rf, 38 - rf, 5, 5, bt); r(c, 19 + rf, 42 - rf, 6, 1, btD); r(c, 19 + rf, 38 - rf, 5, 1, btL); r(c, 23 + rf, 39 - rf, 1, 3, btD);

    // ---- the robe's skirt: flares toward the hem, and swings as you walk
    for (let y = 28; y <= 38; y++) {
      const hw = 7 + Math.floor((y - 28) / 3), dx = y >= 35 ? sway : 0;
      r(c, 18 - hw + dx, y + (bob && y < 31 ? bob : 0), hw * 2, 1, cl);
      r(c, 18 + hw - 3 + dx, y, 3, 1, clD);
      r(c, 18 - hw + dx, y, 1, 1, clL);
    }
    r(c, 14, 32, 1, 6, clD); r(c, 21 + sway, 31, 1, 7, clDD); r(c, 17, 30, 1, 8, clD);
    r(c, 8 + sway, 38, 20, 1, tr); r(c, 22 + sway, 38, 6, 1, trD);

    // ---- body
    r(c, 11, 18 + bob, 14, 11 - bob, cl); r(c, 22, 18 + bob, 3, 11 - bob, clD); r(c, 11, 18 + bob, 1, 10, clL);
    // neck and the crossed collar
    r(c, 16, 17 + bob, 4, 1, skD); r(c, 16, 18 + bob, 4, 1, sk); r(c, 17, 19 + bob, 2, 1, sk);
    for (let i = 0; i < 5; i++) { r(c, 14 + i, 18 + bob + i, 2, 1, tr); r(c, 21 - i, 18 + bob + i, 2, 1, i > 2 ? trD : tr); }
    r(c, 18, 23 + bob, 1, 4, trD);
    if (l.kind === 'daoist') { r(c, 13, 23 + bob, 3, 3, trL); r(c, 14, 24 + bob, 1, 1, ink); }
    if (l.kind === 'silk') { r(c, 13, 22 + bob, 1, 1, '#ffffff'); r(c, 21, 25 + bob, 1, 1, '#ffffff'); r(c, 12, 33, 1, 1, '#ffffff'); r(c, 23, 35, 1, 1, '#ffffff'); r(c, 16, 36, 1, 1, '#ffffff'); r(c, 20, 21 + bob, 1, 1, clL); }
    if (l.kind === 'battle') {
      // lacquered plates over the chest and the skirt
      r(c, 12, 22 + bob, 12, 1, clDD); r(c, 12, 25 + bob, 12, 1, clDD);
      for (let x = 12; x < 24; x += 3) r(c, x, 23 + bob, 1, 2, clDD);
      for (let x = 11; x < 26; x += 4) r(c, x, 31, 3, 4, clD);
      for (let x = 11; x < 26; x += 4) r(c, x, 34, 3, 1, tr);
    }
    // sash, knot and its tails
    r(c, 11, 27 + bob, 14, 2, tr); r(c, 11, 28 + bob, 14, 1, trD); r(c, 22, 27 + bob, 3, 1, trD);
    r(c, 16, 26 + bob, 3, 3, trL); r(c, 16, 29 + bob, 1, 4, tr); r(c, 18 + sway, 29 + bob, 1, 5, trD);

    // ---- arms: wide sleeves that swing opposite the feet
    const la = frame === 1 ? -1 : frame === 2 ? 1 : 0, ra = -la;
    r(c, 8, 18 + bob, 3, 3, cl); r(c, 8, 20 + bob + la, 3, 6, cl); r(c, 7, 24 + bob + la, 4, 4, cl); r(c, 7, 24 + bob + la, 1, 4, clL);
    r(c, 7, 27 + bob + la, 4, 1, tr); r(c, 8, 28 + bob + la, 3, 2, sk); r(c, 8, 28 + bob + la, 1, 1, skL);
    r(c, 25, 18 + bob, 3, 3, clD); r(c, 25, 20 + bob + ra, 3, 6, clD); r(c, 25, 24 + bob + ra, 4, 4, clD); r(c, 28, 24 + bob + ra, 1, 4, clDD);
    r(c, 25, 27 + bob + ra, 4, 1, trD); r(c, 25, 28 + bob + ra, 3, 2, skD);
    if (l.kind === 'battle') {
      r(c, 6, 17 + bob, 6, 3, '#9aa0b0'); r(c, 6, 17 + bob, 6, 1, '#d8dce8'); r(c, 7, 20 + bob, 4, 1, '#5a6070');
      r(c, 24, 17 + bob, 6, 3, '#7a8090'); r(c, 24, 17 + bob, 6, 1, '#b8bcc8'); r(c, 25, 20 + bob, 4, 1, '#4a5060');
    }

    // ---- head
    r(c, 13, hy, 10, 11, sk); r(c, 12, hy + 1, 12, 8, sk); r(c, 22, hy + 2, 2, 7, skD); r(c, 14, hy + 10, 8, 1, skD);
    r(c, 11, hy + 4, 1, 3, sk); r(c, 24, hy + 4, 1, 3, skD);
    r(c, 13, hy + 2, 2, 2, skL);
    // eyes (with a glint), brows, nose, mouth
    r(c, 14, hy + 5, 2, 2, ink); r(c, 20, hy + 5, 2, 2, ink); r(c, 14, hy + 5, 1, 1, '#ffffff'); r(c, 20, hy + 5, 1, 1, '#ffffff');
    r(c, 13, hy + 4, 3, 1, hrD); r(c, 20, hy + 4, 3, 1, hrD);
    r(c, 18, hy + 7, 1, 1, skD); r(c, 17, hy + 9, 2, 1, '#a8584a');

    // ---- hair
    if (l.hairStyle === 4) {
      // shaved: only a shadow of stubble
      r(c, 13, hy - 1, 10, 1, sk); r(c, 13, hy - 1, 10, 2, 'rgba(20,16,28,0.28)'); r(c, 12, hy + 1, 12, 1, 'rgba(20,16,28,0.2)');
    } else {
      r(c, 13, hy - 3, 10, 1, hr); r(c, 12, hy - 2, 12, 3, hr); r(c, 11, hy - 1, 1, 5, hr); r(c, 24, hy - 1, 1, 5, hrD);
      r(c, 12, hy + 1, 3, 1, hr); r(c, 19, hy + 1, 5, 1, hr); r(c, 12, hy + 2, 1, 2, hr); r(c, 23, hy + 2, 1, 2, hrD);
      r(c, 14, hy - 2, 5, 1, hrL); r(c, 21, hy - 2, 3, 3, hrD);
      if (l.hairStyle === 0) { r(c, 16, hy - 6, 4, 3, hr); r(c, 15, hy - 5, 6, 1, hr); r(c, 16, hy - 6, 2, 1, hrL); r(c, 16, hy - 3, 4, 1, gold); r(c, 20, hy - 5, 1, 2, hrD); }
      if (l.hairStyle === 1) { r(c, 10, hy + 1, 2, 13, hr); r(c, 24, hy + 1, 2, 13, hrD); r(c, 10, hy + 1, 1, 8, hrL); }
      if (l.hairStyle === 3) { r(c, 13, hy - 5, 2, 2, hr); r(c, 17, hy - 6, 2, 3, hr); r(c, 21, hy - 5, 2, 2, hr); r(c, 15, hy - 4, 2, 1, hr); r(c, 19, hy - 4, 2, 1, hr); r(c, 17, hy - 6, 1, 1, hrL); }
    }
    // ---- headband, with a stud in the middle
    if (l.band !== null) {
      const b = hex(l.band), bD = shade(l.band, 0.7);
      r(c, 12, hy + 2, 12, 2, b); r(c, 11, hy + 2, 1, 2, b); r(c, 22, hy + 2, 3, 2, bD); r(c, 12, hy + 3, 12, 1, bD);
      r(c, 17, hy + 2, 2, 2, lift(l.band, 0.55));
    }
  }, '#0c0810', true);
}
