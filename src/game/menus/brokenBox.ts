// THE DARK SCREEN OF A FALL ON THE LAND (Reset Pass 1, piece 1B; the owner, archive N153: "Losing all HP should
// leave you Broken"). The six hours lying where you fell, what was done with you, and what being Broken weighs: told
// once, the world standing still, until a key gets you up. The rules: src/sim/fall.ts, src/sim/broken.ts.

import { button, el, showScreen } from '../dom';
import type { MenuHost } from './host';

export function drawFallen(m: MenuHost): void {
  const f = m.world.fallen;
  if (!f) return;
  showScreen(m.game, 'fallen', { modal: true, cls: 'tk fl' }, JSON.stringify([f.title, f.lines]), (root) => {
    const box = el('div', 'dp-panel tk-box fl-box');
    box.dataset.id = 'fallen';
    box.append(el('div', 'tk-head', el('div', 'dp-grow', el('h2', 'dp-title tk-title fl-title', f.title))));
    box.append(el('div', 'tk-body', ...f.lines.map((t) => el('p', `tk-line${t.startsWith('YOU ARE BROKEN') ? ' fl-broken' : ''}`, t))));
    box.append(el('div', 'tk-opts', button('[1] Get up', () => { m.actions.push({ type: 'rise' }); }, { key: '1', id: 'fallen:rise', first: true })));
    root.append(box);
  });
}
