// THE FATE PRELUDE's screen (Phase 4 of the overworld, piece 7; the rules: src/sim/prelude.ts): a web-page box
// (rule B6: text-heavy screens are HTML), one card at a time. Two answers, each saying what it gives; SKIP THIS
// CARD; SKIP THEM ALL. Nothing here decides anything.

import { preludeView } from '../../sim/sim';
import { button, el, showScreen } from '../dom';
import type { MenuHost } from './host';

export function drawPreludeMenu(m: MenuHost): void {
  const v = preludeView(m.world);
  if (!v) return;
  const say = (pick: number) => () => { m.actions.push({ type: 'prelude', pick }); };
  const hint = (t: string): HTMLElement => { const s = el('span', 'dp-dim', t); s.style.marginLeft = '12px'; return s; };
  showScreen(m.game, 'prelude', { modal: true, cls: 'tk' }, JSON.stringify(v), (root) => {
    const box = el('div', 'dp-panel tk-box');
    box.dataset.id = 'prelude';
    box.append(el('div', 'tk-head', el('div', 'dp-grow', el('h2', 'dp-title tk-title', `BEFORE THE ROAD  ${v.n} OF ${v.of}: ${v.title}`))));
    const body = el('div', 'tk-body');
    if (v.told) body.append(el('p', 'tk-line dp-dim', v.told));
    body.append(el('p', 'tk-line', v.text));
    if (v.n === 1 && !v.told) body.append(el('p', 'tk-line dp-dim', 'Three moments of the life you led before this one begins. Each is about someone real, who lives near your home and will remember it. Skip any, or all: a skipped card gives nothing and costs nothing.'));
    box.append(body);
    v.rows.forEach((r, i) => box.append(el('div', 'tk-opts', button(`[${i + 1}] ${r.label}`, say(i), { key: String(i + 1), id: `prelude:${i}`, first: i === 0 }), hint(r.hint))));
    box.append(el('div', 'tk-opts', button('[3] SKIP THIS CARD', say(-1), { key: '3', id: 'prelude:skip', quiet: true }), button('[4] SKIP THEM ALL', say(-2), { key: '4', id: 'prelude:skipall', quiet: true }), hint('The even start, and no ties.')));
    root.append(box);
  });
}
