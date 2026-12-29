// THE WORDS OVER A BODY: its warning, its name, its bar (moved out of GameScene.ts as they were), and THE NAME-TAGS
// OF A CROWD (Reset Pass 1, piece 1A; the owner, archive N153: "crowded name-tags piling up").
//
// A street's people each carried a name over the head, and where five stood together the names lay on each other.
// Now a name-tag is not drawn where it stands: it is handed to `Tags`, and once every body has been seen the tags
// are laid out together, the nearest to you first:
//   - a tag that would lie on one already placed is lifted a row, up to TAGS.rows rows; past that it is left out;
//   - at most TAGS.most tags are shown at a time;
//   - the one E or a click would use is always shown, first, and lit.
// No rule lives here: what somebody is seen to be is `seenOf`, what a party is, `partyWords`.

import type Phaser from 'phaser';
import { ELEMENTS } from '../data/elements';
import { ENEMIES, NO_PARRY } from '../data/enemies';
import { realmName } from '../sim/core';
import { aboveBy, enemyElements, partyOf, partyWords, readsFrom, seenOf } from '../sim/sim';
import type { Enemy, Player, World } from '../sim/types';
import type { Ui } from './ui';

/** Name-tags: how many rows one may be lifted, how many are shown at once, a row's height, and how near somebody at peace must be to be named (pixels). */
export const TAGS = { rows: 3, most: 6, row: 14, near: 150 };

export interface Tag { x: number; y: number; s: string; color: string; size: number; d: number; lit?: boolean }
type Box = { x0: number; y0: number; x1: number; y1: number };

/** Where a line of this size stands, written from the middle of its foot (the font is fixed-width: a letter is 0.6 of its size wide). */
export const tagBox = (x: number, y: number, s: string, size: number): Box => ({ x0: x - s.length * size * 0.3 - 2, y0: y - size - 3, x1: x + s.length * size * 0.3 + 2, y1: y });
const meet = (a: Box, b: Box): boolean => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;

/**
 * Lay a frame's name-tags out: which are shown, and where. `kept`: the boxes of words already written there (a
 * warning over a head), which no tag may lie on. (No Phaser: the tests ask it.)
 */
export function layTags(tags: readonly Tag[], kept: readonly Box[] = []): Tag[] {
  const order = tags.slice().sort((a, b) => Number(!!b.lit) - Number(!!a.lit) || a.d - b.d), placed: Box[] = kept.slice(), out: Tag[] = [];
  for (const t of order) {
    if (!t.lit && out.length >= TAGS.most) continue;
    for (let r = 0; r < TAGS.rows; r++) {
      const y = t.y - r * TAGS.row, box = tagBox(t.x, y, t.s, t.size);
      if (placed.some((q) => meet(q, box)) && !(t.lit && r === TAGS.rows - 1)) continue;
      placed.push(box);
      out.push({ ...t, y });
      break;
    }
  }
  return out;
}

/** What the words over a body need from the scene, made once a frame. */
export interface TagFrame {
  u: Ui; w: World; me: Player; time: number;
  /** the edges of what the camera shows, in the world's pixels */
  view: { x0: number; y0: number; x1: number; y1: number };
  /** the body that can be spoken to in this fight (-1: none) */
  speakId: number;
  /** the one of the place's people E or a click would use (undefined: none) */
  litWho?: string;
  /** the first body of each party of the roads at peace (a column is named once) */
  heads: Map<number, number>;
  tags: Tag[];
  kept: Box[];
}

/** The colour of a drawn body's level: one who stands above you, and one who does not. */
const ABOVE_RED = '#ff3b3b', LEVEL_AMBER = '#ffcf9a', NO_PARRY_CSS = '#' + NO_PARRY.rim.toString(16).padStart(6, '0');
/** A line over a body that is written where it stands, and that no name-tag may lie on. */
function fixed(f: TagFrame, x: number, y: number, s: string, size: number, color: string): void {
  f.u.text(x, y, s, size, color, 0.5, 1);
  f.kept.push(tagBox(x, y, s, size));
}

/** The words over one body. `top`: the top of its picture. */
export function bodyWords(f: TagFrame, e: Enemy, spr: Phaser.GameObjects.Image, top: number, s: { counter: boolean; frozen: boolean; cantParry: boolean; winding: boolean }): void {
  const u = f.u, def = ENEMIES[e.type];
  if (e.x < f.view.x0 - 80 || e.x > f.view.x1 + 80 || e.y < f.view.y0 - 80 || e.y > f.view.y1 + 160) return; // (only for bodies on, or just off, the screen)
  if (s.counter) {
    u.g.lineStyle(5, 0xffd23e, 0.9).strokeCircle(e.x, e.y - 40, 62 + Math.sin(f.time / 50) * 5);
    fixed(f, e.x, top - 8, 'COUNTER STANCE — DO NOT HIT', 16, '#ffd23e');
  } else if (s.frozen) fixed(f, e.x, top + 2, `❄ FROZEN ${e.frozenT.toFixed(1)} ❄`, 14, '#8ad8ff');
  else if (e.stunT > 0) fixed(f, e.x, top + 2, '★ STUNNED ★', 14, '#8ad8ff');
  else if (s.cantParry) fixed(f, e.x, top + 4, NO_PARRY.words, 16, NO_PARRY_CSS);
  else if (s.winding && !e.fighter) fixed(f, e.x, top + 4, '!', 30, '#ff3b3b'); // (a sparring partner's blow is shown on the mats: src/game/runeView.ts)
  else if (e.state === 'dazed') fixed(f, e.x, top + 2, '@_@', 14, '#9a9aff');
  const d = Math.hypot(e.x - f.me.x, e.y - f.me.y);
  if (e.cart) {
    // a cart of the roads: its lock, or that it stands open (src/sim/carts.ts)
    const open = e.hp <= 0;
    if (open) spr.setTint(0xb0b0b8); else if (e.hurtT <= 0) spr.clearTint();
    u.text(e.x, top - 2, open ? 'OPEN' : 'LOCKED', 11, open ? '#a8a0b8' : '#ffd23e', 0.5, 1);
    if (!open) u.bar(e.x - 24, e.y + 14, 48, 5, e.hp / e.maxHp, 0xffd23e);
  } else if (e.who !== undefined) {
    // one of the place's own people: what he is seen to be (his name is his to give: E)
    const seen = seenOf(f.w.overworld, e.who), lit = f.litWho === e.who;
    // (at peace he is named as you come near, and the tags of a crowd are laid out together: `layTags`)
    if (seen && (!e.peace || lit || d < TAGS.near)) {
      const what = seen.what.replace(/^(a|the) /, '').toUpperCase();
      // (steel drawn: his level and realm, IN RED WHEN HE STANDS ABOVE YOU. The spine: src/sim/spine.ts)
      const up = aboveBy(f.w, e) > 0, s = e.peace ? what : `${up ? '▲ ' : ''}${what} Lv${e.level} · ${realmName(e.level).toUpperCase()}`;
      f.tags.push({ x: e.x, y: top - 2, s: lit ? `► ${s} ◄` : s, color: lit ? '#ffffff' : e.peace ? '#e8dcc0' : up ? ABOVE_RED : LEVEL_AMBER, size: lit ? 13 : up ? 12 : 11, d, lit });
    }
    if (e.id === f.speakId) fixed(f, e.x, top - 18, '[L-ALT] SPEAK', 15, '#ffe890');
    if (!e.peace && e.hp < e.maxHp) u.bar(e.x - 20, e.y + 8, 40, 4, e.hp / e.maxHp, 0xff5a5a);
  } else if (e.party !== undefined && e.peace) {
    const o = f.w.overworld, p = f.heads.get(e.party) === e.id ? partyOf(o, e.party) : undefined;
    // (PERCEPTION: what a party is, is read from so far off: src/sim/pillars.ts)
    if (p && d <= readsFrom(f.w)) { const words = partyWords(o, p); f.tags.push({ x: e.x, y: top - 2, s: words[0].toUpperCase() + words.slice(1), color: '#e8d09a', size: 11, d }); }
  } else if (!def.boss && !e.fighter) {
    // (one of the roads' people stands on a rung too: his realm is said, in red when it is above yours)
    const up = aboveBy(f.w, e) > 0, ranked = e.rung !== undefined && f.w.loc.kind !== 'tower';
    const label = e.champion ? `★ CHAMPION ${def.name} Lv${e.level} ★` : ranked ? `${up ? '▲ ' : ''}${def.name} Lv${e.level} · ${realmName(e.level).toUpperCase()}` : `${def.name} Lv${e.level}`, size = e.champion ? 13 : 11, ly = top - (s.winding || e.stunT > 0 || s.frozen ? 24 : 2);
    u.text(e.x, ly, label, size, e.champion ? '#ffd23e' : up ? ABOVE_RED : '#d8c8f0', 0.5, 1);
    // (the one who can be spoken to in this fight: the mark sits on top of his own name, never under another's)
    if (e.id === f.speakId) u.text(e.x, ly - size - 5, '[L-ALT] SPEAK', 15, '#ffe890', 0.5, 1);
    // what it is made of: a square for the element it leans to, and a smaller one for its other, just left of its name
    if (!u.hidden(e.x, ly)) enemyElements(e.type).forEach((el, i) => {
      const sq = i ? 6 : 9, dx = e.x - label.length * size * 0.3 - 16 - i * 12, dy = ly - size - 1 + (9 - sq);
      u.rect(dx - 2, dy - 2, sq + 4, sq + 4, 0x0b0710); u.rect(dx, dy, sq, sq, ELEMENTS[el].color);
    });
    if (e.champion) u.bar(e.x - 36, e.y + 14, 72, 6, e.hp / e.maxHp, 0xffd23e);
    else if (e.hp < e.maxHp) u.bar(e.x - 20, e.y + 14, 40, 4, e.hp / e.maxHp, 0xff3b3b);
  }
}

/** Once every body has been seen: write the frame's name-tags, laid out. (The one E or a click would use is white, between two marks.) */
export function drawTags(f: TagFrame): void {
  for (const t of layTags(f.tags, f.kept)) f.u.text(t.x, t.y, t.s, t.size, t.color, 0.5, 1);
}
