// PEOPLE (Phase 4 of the overworld, piece 3): everyone you have met, in words (src/sim/met.ts), opened from the
// pause screen. A web-page screen (the owner's rule B6): a list to the left, the picked person's page to the right.
// Numbers are the inspector's (peopleBox.ts); here a person is "warm toward you", never "affection 46".

import type Phaser from 'phaser';
import { button, closeScreen, el, openScreen, row, scroller } from '../dom';
import { memberLines, metCard, metRows, pillarsLine } from '../../sim/sim';
import type { Player, World } from '../../sim/types';

let pickedKey = '';
/** (for the automated check) */
export const metBoxState = () => ({ picked: pickedKey });

export function openMet(game: Phaser.Game, w: World, me: Player): void {
  openScreen(game, 'met', { cls: 'pb' }, (root, again) => {
    const rows = metRows(w.overworld);
    if (!rows.some((r) => r.key === pickedKey)) pickedKey = rows[0]?.key ?? '';
    const list = scroller('met', 0);
    list.style.height = '';
    for (const r of rows) {
      const line = row(`met:${r.key}`, r.key === pickedKey, () => { pickedKey = r.key; again(); }, el('div', 'dp-grow mt-cell', el('div', 'mt-top', el('span', 'mt-name', r.name), el('span', 'mt-mood', r.mood)), el('div', 'dp-dim mt-what', r.what.includes(r.where) ? r.what : `${r.what}, ${r.where}`)));
      (line.querySelector('.mt-mood') as HTMLElement).style.color = r.dead ? '#8a8078' : r.mood.startsWith('hates') ? '#ff8a7a' : r.mood.startsWith('warm') ? '#9be28a' : r.mood.startsWith('afraid') || r.mood.startsWith('wary') ? '#ffd23e' : '#c8bca8';
      list.append(line);
    }
    if (!rows.length) list.append(el('p', 'dp-note', 'Nobody yet. Walk up to someone in a town and press E.'));
    const lines = pickedKey ? metCard(w, pickedKey) : [];
    const card = el('div', 'pb-card dp-scroll');
    card.dataset.scroll = 'card';
    if (lines.length) { card.append(el('h2', 'dp-title', lines[0])); for (const l of lines.slice(1)) card.append(el('p', 'dp-p', l)); }
    else card.append(el('p', 'dp-note', 'Nobody is picked.'));
    root.append(el('div', 'dp-panel pb-box',
      el('h2', 'dp-title', 'PEOPLE'),
      el('p', 'dp-sub', `Everyone you have met, and what you have learned of them. ${pillarsLine(w, me)}. ${memberLines(w.overworld)[0]}`),
      el('div', 'dp-btns', el('span', 'dp-grow'), button('[ESC] CLOSE', () => closeScreen('met'), { quiet: true, id: 'met:close', first: true })),
      el('div', 'pb-body', list, card)));
  });
}
