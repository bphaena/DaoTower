// The workbench in town (V3 stage 2): every recipe in a scrolling list. Click one you have the makings of.

import { RECIPES, THINGS, useText } from '../../data/recipes';
import { canCraft, needCount, needName, packCount, wantsBlood } from '../../sim/sim';
import { needIcon } from './householdMenus';
import { css, type ListState } from '../ui';
import type { MenuHost } from './host';
import { menuPanel } from './panel';

const rows: ListState = { scroll: 0 };

export function drawCraftMenu(m: MenuHost) {
  const u = m.hud, p = m.me;
  const { X, Y } = menuPanel(m, 'WORKBENCH', 0xe8c890, 980, 560, p.form ? 'Food and qi fruits are eaten from your belt. As a true monster you can also make ELDER BLOOD: a guardian\'s blood and what grows on its floor.' : 'Food heals. Qi fruits make you stronger for a while. Both are eaten from your belt: keys 1, 2 and 3.');
  // what you can make now comes first
  // (elder blood is only shown to the true monster who can make it, and not once it is drunk)
  // (a dish is cooked at a stove, not made here)
  const list = RECIPES.filter((r) => !r.at).filter((r) => !r.form || (r.form === p.form && (wantsBlood(p, r.id) || packCount(p, r.id) > 0))).sort((a, b) => Number(canCraft(p, b)) - Number(canCraft(p, a)));
  const hit = u.list(X + 20, Y + 84, 940, 430, 54, list.length, rows, (i, x, y, w, over) => {
    const r = list[i], d = THINGS[r.id], ok = canCraft(p, r);
    u.rect(x, y, w, 50, over && ok ? 0x3a2a4a : 0x1c1420);
    u.image(x + 24, y + 25, `res_${r.id}`, 2.5).setAlpha(ok ? 1 : 0.45);
    u.text(x + 52, y + 15, d.name, 14, ok ? css(d.color) : '#7a6a90', 0, 0.5);
    u.text(x + 52, y + 36, useText(r.id), 11, ok ? '#c8b8e0' : '#6a5a80', 0, 0.5);
    let nx = x + 470;
    for (const [id, n] of Object.entries(r.needs)) {
      const have = needCount(p, id), d = THINGS[id];
      u.image(nx + 10, y + 16, needIcon(id), 1.5);
      u.text(nx + 26, y + 16, `${needName(id)}  ${have}/${n}`, 12, have >= n ? '#7fe0a0' : '#ff7a7a', 0, 0.5);
      u.fit(nx + 26, y + 36, !d ? 'any of its kind' : d.kind === 'fruit' ? 'kick tall scenery there' : d.kind === 'blood' ? 'beat its guardian again' : d.from, 10, '#7a6a90', 208, 0, 0.5);
      nx += 240;
    }
    const own = packCount(p, r.id);
    if (own) u.text(x + w - 8, y + 12, `you have ${own}`, 11, '#ffffff', 1, 0.5);
  });
  if (hit >= 0) m.actions.push({ type: 'craft', id: list[hit].id });
}
