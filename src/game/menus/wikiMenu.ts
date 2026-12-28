// The pause screen's WIKI tab (owner, archive N84, N101, N105): what you have found, where you have been and what
// you have fought, section by section. It only shows: what is known and what a page says come from the rules
// (src/sim/wiki.ts), so this screen holds no facts of its own.
//
// SINCE PHASE 4 IT IS A SCREEN OF THE WEB-PAGE LAYER (src/game/dom.ts; the owner's rule B6, Hybrid): its lists scroll
// as a page scrolls, a long page is read whole instead of being written smaller and cut short, and a line that leads
// to another page is a link. It is not modal: the pause screen's own keys (C, Tab, Esc) work as before, and the
// arrows walk it: up and down through the pages, left and right through the sections.

import { playSound } from '../../assets/loader';
import { WIKI_SECTIONS, type WikiSection } from '../../data/wiki';
import { sectionOf, setCheat, wikiCount, wikiEntries, wikiRead, type WikiEntry } from '../../sim/sim';
import { button, el, hoverCard, panel, pip, picOf, row, scroller, showScreen, spotOf } from '../dom';
import { css } from '../ui';
import type { MenuHost } from './host';

// what this screen remembers: the section that is up, the page picked in each, how far its list is scrolled
let section: WikiSection = 'enemies';
const picked: Partial<Record<WikiSection, string>> = {};
/** A page to bring into its list's sight at the next drawing. */
let jump = '';
/** For the browser check: the section that is up and the page open in it. */
export const wikiState = () => ({ section, open: shownKey });
let shownKey = '';
/** Forget what was open (a new game or a new sitting starts at the first section). */
export function resetWiki(): void { section = 'enemies'; jump = ''; for (const k of Object.keys(picked)) delete picked[k as WikiSection]; }

const TOP = 104, HIGH = 440;
const LX = 30, LW = 214; // the sections
const MX = 254, MW = 330; // the pages of a section
const RX = 594, RW = 656; // the page that is open

/** Small squares: how far a page has filled in. */
function pips(e: WikiEntry): HTMLElement | null {
  if (e.stages < 2) return null;
  const box = el('span', 'wk-pips');
  for (let i = 0; i < e.stages; i++) { const p = pip(i < e.stage ? css(e.color) : '#2b2433'); p.style.outline = `1px solid ${i < e.stage ? css(e.color) : '#4a4a5a'}`; box.append(p); }
  return box;
}
/** The colour a page's name is written in (a land of the dark is not written in the dark). */
const nameColor = (e: WikiEntry): string => css(e.color === 0x1a1022 ? 0x8a4dff : e.color);

export function drawWiki(m: MenuHost) {
  const w = m.world, p = m.me;
  const all = !!w.cheats.lore;
  const def = WIKI_SECTIONS.find((s) => s.id === section)!, list = wikiEntries(w, p, section);
  const open = list.find((e) => e.key === picked[section]) ?? list.find((e) => e.known) ?? list[0];
  shownKey = open?.key ?? '';
  const counts = WIKI_SECTIONS.map((s) => wikiCount(w, p, s.id));
  const go = (to: WikiSection, key?: string): void => { section = to; if (key) picked[to] = key; jump = key ?? ''; playSound(m, 'menu'); };
  const step = (by: number): void => { const i = list.indexOf(open), to = list[Math.max(0, Math.min(list.length - 1, i + by))]; if (to && to !== open) { picked[section] = to.key; jump = to.key; playSound(m, 'menu'); } };
  const turn = (by: number): void => { const i = WIKI_SECTIONS.findIndex((s) => s.id === section); go(WIKI_SECTIONS[(i + by + WIKI_SECTIONS.length) % WIKI_SECTIONS.length].id); };
  const onKey = (ev: KeyboardEvent): boolean => {
    if (ev.key === 'ArrowDown') step(1); else if (ev.key === 'ArrowUp') step(-1); else if (ev.key === 'ArrowRight') turn(1); else if (ev.key === 'ArrowLeft') turn(-1); else return false;
    return true;
  };
  // (what the screen shows, in one line: it is built again only when this changes)
  const sig = [section, shownKey, all, counts.map((n) => `${n.known}/${n.of}${n.fresh ? '*' : ''}`).join(','), list.map((e) => `${e.known ? e.stage : '?'}${e.fresh ? '*' : ''}`).join(''), open ? open.lines.length : 0].join('|');
  const root = showScreen(m.game, 'wiki', { cls: 'wk', onKey }, sig, (r) => {
    // ---- the sections
    const secs = panel(LX, TOP, LW, HIGH, el('div', 'dp-head', 'THE WIKI'));
    WIKI_SECTIONS.forEach((s, i) => {
      const n = counts[i], on = s.id === section;
      const line = row(`wiki:sec:${s.id}`, on, () => go(s.id), el('span', 'dp-grow', s.name), el('span', 'dp-dim', `${n.known}/${n.of}`), n.fresh ? pip('#ffd23e') : null);
      line.dataset.spot = `wiki:sec:${s.id}`;
      secs.append(line);
    });
    secs.append(el('p', 'dp-note wk-about', 'It fills in as you find things, go places and fight. What it knows is yours: it is kept when you die, and in your next life.'));
    // the test switch: every page as it reads when filled in (never saved, and nothing is written into what you know)
    const know = button(`TESTING: KNOW ALL ${all ? 'ON' : 'off'}`, () => setCheat(w, 'lore', !all), { quiet: !all, id: 'wiki:all' });
    know.classList.add('wk-all'); know.dataset.spot = 'wiki:all';
    secs.append(know);
    // ---- the pages of the section that is up
    const rows = scroller('pages', HIGH - 56);
    for (const e of list) {
      const line = row(`wiki:row:${e.key}`, e === open, () => { picked[section] = e.key; playSound(m, 'menu'); },
        e.known ? pip(css(e.color)) : el('span', 'dp-pip'),
        el('span', `dp-grow${e.known ? '' : ' wk-unknown'}`, e.known ? e.name : '? ? ?'),
        e.known && e.fresh ? el('span', 'dp-tag', 'NEW') : null, e.known ? pips(e) : null);
      line.dataset.spot = `wiki:row:${e.key}`;
      rows.append(line);
    }
    // ---- the page that is open
    const page = panel(RX, TOP, RW, HIGH);
    page.style.borderColor = open?.known ? nameColor(open) : '#5a4a3a';
    if (open && !open.known) {
      page.append(el('div', 'wk-none', el('div', 'wk-q', '? ? ?'), el('div', 'dp-dim', open.sub), el('p', 'dp-note', def.blurb)));
    } else if (open) {
      const url = open.icon ? picOf(m.game, open.icon) : '';
      const name = el('h2', 'dp-title', open.name);
      name.style.color = nameColor(open);
      const img = url ? el('img', 'wk-pic') : null;
      if (img) { img.src = url; img.alt = ''; img.style.borderColor = nameColor(open); }
      const text = scroller('page', 0);
      text.classList.add('wk-text');
      for (const line of open.lines) {
        if (!line.to) { text.append(el('p', 'dp-p', line.text)); continue; }
        const to = line.to, link = el('p', 'dp-p dp-link', `${line.text}  ►`);
        link.dataset.spot = `wiki:link:${to}`; link.dataset.id = `wiki:link:${to}`;
        // a line that leads to another page: a click opens it, in whichever section it lives
        link.addEventListener('click', () => { const sec = sectionOf(to); if (sec) go(sec, to); });
        // (pointed at: the page it leads to, as far as you know it)
        hoverCard(link, () => { const sec = sectionOf(to), e = sec ? wikiEntries(w, p, sec).find((x) => x.key === to) : undefined; return e ? [el('b', '', e.known ? e.name : '? ? ?'), el('div', 'dp-dim', e.sub)] : []; });
        text.append(link);
      }
      page.append(el('div', 'wk-top', img, el('div', 'dp-grow', name, el('div', 'wk-sub', el('span', 'dp-grow dp-dim', open.sub), pips(open)))),
        text);
      if (open.next) page.append(el('div', 'wk-next', `Still to learn  ·  ${open.next}`));
    }
    r.append(secs, panel(MX, TOP, MW, HIGH, el('div', 'dp-head', def.long), rows), page);
  });
  // (a page opened from somewhere else, by a link or the keys, is brought into its list's sight)
  if (jump) { root.querySelector<HTMLElement>(`[data-spot="wiki:row:${CSS.escape(jump)}"]`)?.scrollIntoView({ block: 'nearest' }); if (jump === shownKey || !jump.includes(':')) jump = ''; }
  if (open?.fresh) wikiRead(w, p, open.key); // the page on the screen has been read
  // where each thing a click works was drawn (for the automated check): only what is in sight
  for (const e of root.querySelectorAll<HTMLElement>('[data-spot]')) { const s = spotOf(e); if (s.seen) m.spots.push({ x: s.x, y: s.y, what: e.dataset.spot! }); }
}
