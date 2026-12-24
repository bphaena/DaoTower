// The menus of travel (Phase 1 of the overworld, piece 4). The rules: src/sim/travel.ts.

import { placeDef, waystoneTo } from '../../sim/sim';
import type { MenuHost } from './host';
import { menuPanel } from './panel';

/** The waystone: one step to the Tower, or back home. */
export function drawWaystoneMenu(m: MenuHost) {
  const u = m.hud, w = m.world, to = waystoneTo(w);
  if (to === null) return;
  const home = to === w.overworld.home;
  const { X, Y } = menuPanel(m, 'THE WAYSTONE', 0x7ad8ff, 640, 250, home ? 'It hums with the road home' : 'It hums with the Tower');
  if (u.button(X + 60, Y + 84, 520, 46, home ? `[1] Step through to your home, ${placeDef(w.overworld, to).title}` : '[1] Step through to the TOWER', true, 0x7ad8ff)) m.actions.push({ type: 'waystone' });
  u.text(640, Y + 176, 'No time passes. This stone is here for testing:\nthe Tower can also be reached by road.', 13, '#a8c8e0', 0.5, 0.5);
}
