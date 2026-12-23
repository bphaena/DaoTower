// The way back, at the pad you arrive on (owner, 2026-12-22, archive N100: "at the entry to any floor you can go to
// the floor below or the overworld"): down a floor, or out of the tower. The rules: 'leave' in src/sim/interact.ts.

import { THEMES } from '../../data/floors';
import { canGoDown, segmentAt } from '../../sim/sim';
import type { MenuHost } from './host';
import { menuPanel } from './panel';

export function drawWayMenu(m: MenuHost) {
  const u = m.hud, w = m.world;
  if (w.loc.kind !== 'tower') return;
  const seg = segmentAt(w.run, w.loc.segment), down = canGoDown(w), col = THEMES[seg.theme].color;
  const { X, Y } = menuPanel(m, 'THE WAY BACK', 0xc8b8e0, 640, 300, `${seg.name}, floor ${w.loc.floor + 1} of ${seg.floors.length}`);
  if (u.button(X + 60, Y + 84, 520, 46, down ? `[1] DOWN a floor: ${seg.floors[w.loc.floor - 1].title}` : '[1] This is the first floor: nothing lies below', down, col)) m.actions.push({ type: 'leave', to: 'down' });
  if (u.button(X + 60, Y + 140, 520, 46, '[2] OUT to the overworld', true, 0x35d455)) m.actions.push({ type: 'leave', to: 'town' });
  u.text(640, Y + 222, 'Going out costs no time: the world\'s clock runs by itself, at half speed in here.\nThe tower gate brings you back to the highest floor you reached, at its start.', 13, '#c8b8e0', 0.5, 0.5);
}
