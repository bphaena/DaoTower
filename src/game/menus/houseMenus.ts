// Menus of your house: the mirror, and choosing and removing furniture.

import { heroLook } from '../../assets/hero';
import { heroTextures } from '../../assets/loader';
import { FURNITURE, FURNITURE_IDS, HOUSE } from '../../data/house';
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

/** D10 — choose a piece of furniture for the spot in front of you. */
export function drawDecorateMenu(m: MenuHost) {
  const u = m.hud, p = m.me, n = FURNITURE_IDS.length;
  const full = m.world.run.house.length >= HOUSE.maxPieces;
  const { X, Y } = menuPanel(m, 'FURNISH YOUR HOUSE', 0x7fe0a0, 560, 150 + n * 40, full ? 'Your house is full. Take something away first.' : `You have ${p.gems} gems. Taking a piece away later gives back half.`);
  FURNITURE_IDS.forEach((id, i) => {
    const def = FURNITURE[id], y = Y + 80 + i * 40;
    if (u.button(X + 40, y, 480, 34, `[${(i + 1) % 10}] ${def.name}${def.rest ? ' (sleep in it to heal)' : ''}  —  ${def.price} gems`, !full && p.gems >= def.price, 0x7fe0a0)) m.actions.push({ type: 'place', id });
    u.image(X + 64, y + 17, `furn_${id}`, 1.1);
  });
}

export function drawFurnitureMenu(m: MenuHost) {
  const u = m.hud, p = m.me;
  const prop = m.world.floor.props.find((q) => q.id === p.menu!.propId);
  const def = FURNITURE[prop?.look ?? ''];
  if (!def) return;
  const { X, Y } = menuPanel(m, def.name.toUpperCase(), 0x7fe0a0, 520, def.rest ? 250 : 190);
  if (u.button(X + 40, Y + 70, 440, 46, `[1] Take it away (+${Math.floor(def.price * HOUSE.refund)} gems)`, true, 0xe8c890)) m.actions.push({ type: 'removeFurniture' });
  if (def.rest && u.button(X + 40, Y + 130, 440, 46, p.hp < p.maxHp ? '[2] Sleep: wake fully healed' : '[2] Sleep (you are in perfect health)', true, 0x7fe0a0)) m.actions.push({ type: 'rest' });
}
