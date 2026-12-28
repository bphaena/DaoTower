// WORDS IN A FIGHT, AND A CAPTIVITY'S SCREEN (Phase 4 of the overworld, piece 6). No rule lives here.
//
// - THE STRIP (src/sim/parley.ts): the same dark panel a band's toll and a patrol's demand are asked on, low on the
//   screen so the fight is seen behind it: who speaks, what was said first, and each thing you can say with how it
//   stands. A press is the action `parley`. The world stands still while it is up.
// - HELD (src/sim/defeat.ts): a web-page panel (the owner's rule B6: text-heavy), the cell or the camp seen behind
//   it: how long yet, and what can be done. A press is the action `held`. It cannot be closed: it is left by a choice,
//   or by the days running out.

import { button, el, showScreen } from '../dom';
import { heldView, parleyView } from '../../sim/sim';
import type { Action } from '../../sim/types';
import type { MenuHost } from './host';

export function drawParleyMenu(m: MenuHost): void {
  const u = m.hud, v = parleyView(m.world, m.me);
  if (!v) return;
  const PW = 860, ROW = 46, PH = 112 + Math.max(1, v.rows.length) * ROW, X = 640 - PW / 2, Y = 720 - PH - 14;
  u.panel(X, Y, PW, PH, 0xffb070);
  u.text(640, Y + 22, v.title, 20, '#ffb070', 0.5, 0.5);
  u.fit(640, Y + 48, v.name, 14, '#ffffff', PW - 60, 0.5, 0.5);
  u.fit(640, Y + 72, v.opener, 14, '#e8e0f0', PW - 60, 0.5, 0.5);
  if (v.said) { u.fit(640, Y + 96 + ROW / 2, v.said.text, 16, v.said.ok ? '#8affc8' : '#ff9a7a', PW - 60, 0.5, 0.5, 9); return; }
  v.rows.forEach((r, i) => {
    const y = Y + 92 + i * ROW;
    if (u.button(X + 30, y, 250, ROW - 8, '', !r.off, 0xffb070)) m.actions.push({ type: 'parley', id: r.id });
    u.fit(X + 42, y + (ROW - 8) / 2, `[${r.n}] ${r.label}`, 13, r.off ? '#777788' : '#ffffff', 228, 0, 0.5);
    u.fit(X + 296, y + (ROW - 8) / 2, r.hint, 13, '#d8d0e8', PW - 296 - 24, 0, 0.5, 11);
  });
}
/** The number keys of the strip. */
export function parleyKey(m: Pick<MenuHost, 'world' | 'me'>, n: number): Action | null {
  const r = parleyView(m.world, m.me)?.rows.find((x) => x.n === n && !x.off);
  return r ? { type: 'parley', id: r.id } : null;
}

export function drawHeldMenu(m: MenuHost): void {
  const v = heldView(m.world);
  if (!v) return;
  showScreen(m.game, 'held', { modal: true, cls: 'tk' }, JSON.stringify(v), (root) => {
    const box = el('div', 'dp-panel tk-box');
    box.dataset.id = 'held';
    box.append(el('div', 'tk-head', el('div', 'dp-grow', el('h2', 'dp-title tk-title', v.title))));
    box.append(el('div', 'tk-body', ...v.lines.map((t) => el('p', 'tk-line', t))));
    v.rows.forEach((r, i) => box.append(el('div', 'tk-opts', button(`[${i + 1}] ${r.label}`, () => { m.actions.push({ type: 'held', what: r.id }); }, { key: String(i + 1), id: `held:${r.id}`, first: i === 0, off: !!r.off }), (() => { const s = el('span', 'dp-dim', r.hint); s.style.marginLeft = '12px'; return s; })())));
    root.append(box);
  });
}
