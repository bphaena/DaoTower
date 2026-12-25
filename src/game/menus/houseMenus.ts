// Menus of your house: the mirror. (Choosing furniture, and what each piece does: householdMenus.ts.)

import { heroLook } from '../../assets/hero';
import { heroTextures } from '../../assets/loader';
import { BAND_COLORS, HAIR_COLORS, HAIR_STYLES, OUTFIT_COLORS, SKIN_TONES } from '../../data/looks';
import { type PlayerLook } from '../../sim/types';
import { type MenuHost } from './host';
import { menuPanel } from './panel';

/** How you look. Changes nothing about how you fight. */
export function drawMirrorMenu(m: MenuHost) {
  const u = m.hud, p = m.me, CX = 420;
  const { X, Y } = menuPanel(m, 'MIRROR', 0xa8d8f0, 600, 400, 'Change how you look. It costs nothing, and you can come back any time.', CX);
  const rows: [keyof PlayerLook, string, string][] = [
    ['hair', 'Hair', HAIR_STYLES[p.look.hair]], ['hairColor', 'Hair colour', HAIR_COLORS[p.look.hairColor].name], ['band', 'Headband', BAND_COLORS[p.look.band].name],
    ['skin', 'Skin', SKIN_TONES[p.look.skin].name], ['robe', 'Clothes', OUTFIT_COLORS[p.look.robe].name],
  ];
  rows.forEach(([part, label, value], i) => {
    const y = Y + 90 + i * 50;
    u.text(X + 40, y + 20, `[${i + 1}] ${label}`, 15, '#c8b8e0', 0, 0.5);
    if (u.button(X + 230, y, 44, 40, '◄', true, 0xa8d8f0)) m.actions.push(m.lookStep(part, -1));
    u.text(X + 400, y + 20, value, 16, '#ffffff', 0.5, 0.5);
    if (u.button(X + 526, y, 44, 40, '►', true, 0xa8d8f0)) m.actions.push(m.lookStep(part, 1));
  });
  if (p.robe) u.text(CX, Y + 350, 'The robe you are wearing covers your clothes.', 12, '#c8b8e0', 0.5, 0.5);
  u.panel(840, 200, 300, 320, 0xa8d8f0);
  u.image(990, 360, `${heroTextures(m, heroLook(p))}_0`, 6);
}
