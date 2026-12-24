// The pause screen's WIKI tab (owner, archive N84, N101, N105): what you have found, where you have been and what
// you have fought, section by section. It only draws: what is known and what a page says come from the rules
// (src/sim/wiki.ts), so this screen holds no facts of its own.

import { playSound } from '../../assets/loader';
import { WIKI_SECTIONS, type WikiSection } from '../../data/wiki';
import { sectionOf, setCheat, wikiCount, wikiEntries, wikiRead, type WikiEntry } from '../../sim/sim';
import { css, wrapText, type ListState } from '../ui';
import type { MenuHost } from './host';

// what this screen remembers: the section that is up, the page picked in each, how far its list is scrolled
let section: WikiSection = 'enemies';
const picked: Partial<Record<WikiSection, string>> = {};
const rows: ListState = { scroll: 0 };
/** For the browser check: the section that is up and the page open in it. */
export const wikiState = () => ({ section, open: shownKey });
let shownKey = '';
/** Forget what was open (a new game or a new sitting starts at the first section). */
export function resetWiki(): void { section = 'enemies'; rows.scroll = 0; for (const k of Object.keys(picked)) delete picked[k as WikiSection]; }

const TOP = 104, HIGH = 440;
const LX = 30, LW = 214; // the sections
const MX = 254, MW = 330; // the pages of a section
const RX = 594, RW = 656; // the page that is open
const ROW = 30;

/** Small squares: how far a page has filled in. */
function pips(m: MenuHost, x: number, y: number, e: WikiEntry) {
  if (e.stages < 2) return;
  for (let i = 0; i < e.stages; i++) {
    const on = i < e.stage, px = x + i * 11;
    m.hud.rect(px, y, 8, 8, on ? e.color : 0x2b2433); m.hud.frame(px, y, 8, 8, on ? e.color : 0x4a4a5a, 1);
  }
}

export function drawWiki(m: MenuHost) {
  const u = m.hud, w = m.world, p = m.me;
  // ---- the sections
  u.panel(LX, TOP, LW, HIGH, 0x5af0ff);
  u.text(LX + 14, TOP + 10, 'THE WIKI', 12, '#c8b8e0');
  WIKI_SECTIONS.forEach((s, i) => {
    const y = TOP + 32 + i * 34, n = wikiCount(w, p, s.id), on = s.id === section; // (eight sections: a button of 30 every 34)
    m.spots.push({ x: LX + LW / 2, y: y + 15, what: `wiki:sec:${s.id}` });
    if (u.button(LX + 10, y, LW - 20, 30, `${s.name}  ${n.known}/${n.of}`, !on, 0x5af0ff)) { section = s.id; rows.scroll = 0; playSound(m, 'menu'); }
    if (on) u.frame(LX + 10, y, LW - 20, 30, 0xffd23e, 2);
    if (n.fresh) u.rect(LX + LW - 22, y + 5, 7, 7, 0xffd23e); // something in it is new
  });
  u.wrapped(LX + 14, TOP + 314, LW - 28, 'It fills in as you find things, go places and fight. What it knows is yours: it is kept when you die, and in your next life.', 11, '#9a8ab0');
  // the test switch: every page as it reads when filled in (never saved, and nothing is written into what you know)
  const all = !!w.cheats.lore;
  m.spots.push({ x: LX + LW / 2, y: TOP + HIGH - 22, what: 'wiki:all' });
  if (u.button(LX + 10, TOP + HIGH - 36, LW - 20, 26, `TESTING: KNOW ALL ${all ? 'ON' : 'off'}`, true, all ? 0xff5ad8 : 0x6a5a8a)) setCheat(w, 'lore', !all);

  // ---- the pages of the section that is up
  const def = WIKI_SECTIONS.find((s) => s.id === section)!, list = wikiEntries(w, p, section);
  u.panel(MX, TOP, MW, HIGH, 0x5af0ff);
  u.fit(MX + 14, TOP + 10, def.long, 12, '#c8b8e0', MW - 28);
  let open = list.find((e) => e.key === picked[section]) ?? list.find((e) => e.known) ?? list[0];
  const hit = u.list(MX + 10, TOP + 34, MW - 20, HIGH - 44, ROW, list.length, rows, (i, x, y, rw, over) => {
    const e = list[i], sel = e === open;
    u.rect(x, y, rw, ROW - 2, sel ? 0x4a2f66 : over ? 0x2b1d3a : 0x1c1420);
    m.spots.push({ x: x + rw / 2, y: y + ROW / 2, what: `wiki:row:${e.key}` });
    if (e.known) {
      const right = (e.stages > 1 ? e.stages * 11 + 6 : 0) + (e.fresh ? 30 : 0);
      u.rect(x + 8, y + 10, 8, 8, e.color); u.fit(x + 24, y + 7, e.name, 13, '#ffffff', rw - 34 - right); pips(m, x + rw - e.stages * 11 - 4, y + 10, e);
      if (e.fresh) u.text(x + rw - right - 2, y + 9, 'NEW', 10, '#ffd23e');
    }
    else u.text(x + 24, y + 7, '? ? ?', 13, '#6a5a80');
  });
  if (hit >= 0) { open = list[hit]; picked[section] = open.key; playSound(m, 'menu'); }

  shownKey = open?.key ?? '';
  if (open?.fresh) wikiRead(w, p, open.key); // the page on the screen has been read
  // ---- the page that is open
  u.panel(RX, TOP, RW, HIGH, open?.known ? open.color : 0x4a4a5a);
  if (!open) return;
  if (!open.known) {
    u.text(RX + RW / 2, TOP + 120, '? ? ?', 40, '#6a5a80', 0.5, 0.5);
    u.text(RX + RW / 2, TOP + 170, open.sub, 14, '#c8b8e0', 0.5, 0.5);
    u.wrapped(RX + 60, TOP + 220, RW - 120, def.blurb, 13, '#9a8ab0');
    return;
  }
  const pic = open.icon && m.textures.exists(open.icon) ? open.icon : null, tx = RX + (pic ? 104 : 22);
  if (pic) { u.rect(RX + 16, TOP + 14, 76, 76, 0x120a1c); u.frame(RX + 16, TOP + 14, 76, 76, open.color, 1); const im = u.image(RX + 54, TOP + 52, pic, 3); const big = Math.max(im.width, im.height) * 3; if (big > 68) im.setScale((3 * 68) / big); }
  u.fit(tx, TOP + 16, open.name, 24, css(open.color === 0x1a1022 ? 0x8a4dff : open.color), RX + RW - 22 - tx);
  u.fit(tx, TOP + 50, open.sub, 12, '#c8b8e0', RX + RW - 22 - tx - (open.stages > 1 ? open.stages * 11 + 10 : 0));
  pips(m, RX + RW - 22 - open.stages * 11, TOP + 53, open);
  let y = TOP + (pic ? 104 : 82);
  const bottom = TOP + HIGH - (open.next ? 44 : 14), wide = RW - 44;
  // a long page is written smaller so that all of it fits (a land with five floors); only past that is it cut short
  const shown = open.lines.map((line) => (line.to ? `${line.text}  ►` : line.text));
  const tallAt = (size: number, text: string) => Math.ceil(wrapText(text, wide / (size * 0.6)).length * size * 1.25);
  const size = [13, 12, 11].find((sz) => y + shown.reduce((sum, t) => sum + tallAt(sz, t) + 8, 0) <= bottom + 8) ?? 11;
  for (const [i, line] of open.lines.entries()) {
    const text = shown[i], tall = tallAt(size, text);
    if (y + tall > bottom) { u.text(RX + 22, y, '…', size, '#9a8ab0'); break; }
    const over = !!line.to && u.mx >= RX + 14 && u.mx <= RX + RW - 14 && u.my >= y - 3 && u.my < y + tall + 3;
    if (over) u.rect(RX + 14, y - 3, RW - 28, tall + 6, 0x2b1d3a);
    u.wrapped(RX + 22, y, wide, text, size, line.to ? '#5af0ff' : '#ffffff');
    if (line.to) {
      m.spots.push({ x: RX + 60, y: y + 8, what: `wiki:link:${line.to}` });
      // a line that leads to another page: a click opens it, in whichever section it lives
      if (over && u.click) {
        const to = sectionOf(line.to);
        if (to) { section = to; picked[to] = line.to; const at = wikiEntries(w, p, to).findIndex((e) => e.key === line.to); rows.scroll = Math.max(0, at - 4); playSound(m, 'menu'); }
      }
    }
    y += tall + 8;
  }
  if (open.next) { u.rect(RX + 14, TOP + HIGH - 38, RW - 28, 1, 0x4a4a5a); u.fit(RX + 22, TOP + HIGH - 30, `Still to learn  ·  ${open.next}`, 12, '#ffd23e', RW - 44); }
}
