// A LANDMARK'S PAGE (Reset Pass 1, piece 1A; the owner, archive N153: "Hermit Crag ... can't tell what it is", and
// N154: at a sacred peak you may SIT AND MEDITATE). What the place is, what it gives, and at a peak the one thing
// to do there. The rules: src/sim/peak.ts.

import { markView } from '../../sim/sim';
import { css } from '../ui';
import type { MenuHost } from './host';
import { menuPanel } from './panel';

export function drawMarkMenu(m: MenuHost) {
  const u = m.hud, v = markView(m.world, m.me);
  if (!v) return;
  const PW = 720, PH = v.sit ? 380 : 300;
  const { X, Y } = menuPanel(m, v.name.toUpperCase(), v.color, PW, PH, v.kind);
  let y = Y + 84;
  y += u.wrapped(X + 40, y, PW - 80, v.what, 14, '#e8e0f0') + 14;
  y += u.wrapped(X + 40, y, PW - 80, v.gives, 13, css(v.color)) + 18;
  if (!v.sit) return;
  if (v.sit.broken) y += u.wrapped(X + 40, y, PW - 80, `You are BROKEN: whole again in ${v.sit.broken}.`, 13, '#ff8a7a') + 10;
  if (u.button(X + 100, Y + PH - 96, PW - 200, 46, v.sit.block ? '[1] SIT AND MEDITATE (not today)' : '[1] SIT AND MEDITATE', !v.sit.block, 0x9be28a)) m.actions.push({ type: 'meditate' });
  if (v.sit.block) u.text(640, Y + PH - 40, v.sit.block, 12, '#c8b8e0', 0.5, 0.5);
}
