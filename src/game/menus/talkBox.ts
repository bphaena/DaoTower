// SPEAKING WITH ONE OF A PLACE'S PEOPLE (Phase 4 of the overworld, piece 2): a web-page panel (the owner's rule B6,
// Hybrid) with what the party sees of him at a first glance (src/sim/glance.ts). The words to say come with piece 3.

import { closeScreen, el, showScreen } from '../dom';
import { glanceOf } from '../../sim/sim';
import type { MenuHost } from './host';

export function drawTalkMenu(m: MenuHost): void {
  const who = m.me.menu?.who, g = who ? glanceOf(m.world, who) : null;
  if (!who || !g) { m.actions.push({ type: 'closeMenu' }); return; }
  const onKey = (ev: KeyboardEvent): boolean => { if (ev.key === 'e' || ev.key === 'E') { closeScreen('talk'); return true; } return false; };
  showScreen(m.game, 'talk', { modal: true, cls: 'tk', onKey, onClose: () => { if (m.me.menu?.kind === 'talk') m.actions.push({ type: 'closeMenu' }); } }, JSON.stringify([who, g]), (root) => {
    const box = el('div', 'dp-panel tk-box');
    box.dataset.id = 'talk';
    box.append(el('h2', 'dp-title tk-title', g.title), el('div', 'tk-sub', g.sub), ...g.lines.map((t) => el('p', 'tk-line', t)), el('div', 'tk-close dp-dim', '[E] or [Esc]  step back'));
    root.append(box);
  });
}
