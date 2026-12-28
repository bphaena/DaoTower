// THE PEOPLE, in the World Sim Inspector (Phase 4 of the overworld, piece 1; the owner's standing rule B2): everyone a
// world holds, place by place and tier by tier, and the card of whoever is picked, with every number the rules hold of
// him. A testing screen of the web-page layer (src/game/dom.ts): a box that stands until it is closed. It only shows:
// the list and the cards are the rules' (src/sim/peoplewords.ts).

import type Phaser from 'phaser';
import { castLines, peopleByPlace, peopleCard, type PeopleRow } from '../../sim/sim';
import type { World } from '../../sim/types';
import { button, closeScreen, el, openScreen, pip, row, scroller } from '../dom';
import { css } from '../ui';

const TIERS = ['EVERYONE', 'MOVERS', 'NOTABLES', 'RESIDENTS'] as const;
const TIER_WORDS = ['mover', 'notable', 'resident'];
const TIER_COLORS = ['#ffd23e', '#e8e0f0', '#9a8ab0'];
// what the box remembers while the game is open: the tier shown, and who is picked
let tier = 0, pickedKey = '';
/** For the browser check: is the box up, what it lists and whose card is open. */
export const peopleBoxState = () => ({ tier: TIERS[tier], rows: shown, picked: pickedKey, card: cardLines });
let shown = 0, cardLines = 0;

/** Open the box. `at`: the name of a place to begin at (the one picked on the inspector's map), or nothing. */
export function openPeople(game: Phaser.Game, w: World, at = ''): void {
  let jump = at;
  openScreen(game, 'people', { cls: 'pb' }, (root, again) => {
    const o = w.overworld, places = peopleByPlace(o);
    const want = (r: PeopleRow): boolean => tier === 0 || r.tier === tier - 1;
    const all = places.flatMap((p) => p.rows.filter(want));
    if (!all.some((r) => r.key === pickedKey)) pickedKey = (jump ? places.find((p) => p.name === jump)?.rows.find(want)?.key : undefined) ?? all[0]?.key ?? '';
    shown = all.length;
    const list = scroller('people', 0);
    list.style.height = '';
    let toSee: HTMLElement | null = null;
    for (const p of places) {
      const rows = p.rows.filter(want);
      if (!rows.length) continue;
      const head = el('div', 'pb-place', pip(css(p.color)), el('span', 'dp-grow', p.name), el('span', 'dp-dim', p.sub));
      if (jump && p.name === jump) toSee = head;
      list.append(head);
      for (const r of rows) {
        const line = row(`people:${r.key}`, r.key === pickedKey, () => { pickedKey = r.key; again(); },
          el('span', 'dp-grow', r.name), el('span', 'dp-dim', r.what), el('span', 'pb-tier', TIER_WORDS[r.tier]));
        (line.lastChild as HTMLElement).style.color = TIER_COLORS[r.tier];
        line.dataset.spot = `people:${r.key}`;
        list.append(line);
      }
    }
    const lines = pickedKey ? peopleCard(o, pickedKey) : [];
    cardLines = lines.length;
    const card = el('div', 'pb-card dp-scroll');
    card.dataset.scroll = 'card';
    if (lines.length) { card.append(el('h2', 'dp-title', lines[0])); for (const l of lines.slice(1)) card.append(el('p', 'dp-p', l)); }
    else card.append(el('p', 'dp-note', 'Nobody is picked.'));
    const tabs = el('div', 'dp-btns', ...TIERS.map((t, i) => button(`[${i + 1}] ${t}`, () => { tier = i; again(); }, { key: String(i + 1), quiet: tier !== i, id: `people:tier:${i}`, first: i === 0 })),
      el('span', 'dp-grow'), button('[ESC] CLOSE', () => closeScreen('people'), { quiet: true, id: 'people:close' }));
    root.append(el('div', 'dp-panel pb-box',
      el('h2', 'dp-title', 'THE PEOPLE'),
      el('p', 'dp-sub', castLines(o).join(' ')),
      tabs,
      el('div', 'pb-body', list, card)));
    if (toSee) { const t = toSee; requestAnimationFrame(() => { list.scrollTop = t.offsetTop - list.offsetTop; }); }
    jump = '';
  });
}
