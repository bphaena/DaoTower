// The cards that describe a weapon, a robe, boots or bare fists in full.

import { ARMOR_BASES, ARTS, ROBE_STATS } from '../../data/armor';
import { UNARMED } from '../../data/balance';
import { WEAPON_BASES } from '../../data/weapons';
import { MASTERY } from '../../data/mastery';
import { unarmedMult } from '../../sim/core';
import { affinityLevel } from '../../sim/mastery';
import { armorName, armorStats, effectiveStats, gearName, gearTraitSlots, gearTraits, isArmor, partsOf, traitLabel, traitText } from '../../sim/gear';
import { type Armor, type Gear, type Item, type Trait } from '../../sim/types';
import { css, wrapText } from '../ui';
import { rarCol, type MenuHost } from './host';

/** A card listing everything about one weapon: how it plays, its numbers and its inscriptions. */
/** A weapon's parts as small bars of each part's rarity colour, in the order blade, hilt, handle (or core, channel, grip). */
export function partPips(m: MenuHost, x: number, y: number, g: Gear, w = 14, h = 6): void {
  partsOf(g).forEach((q, i) => { m.hud.rect(x + i * (w + 4) - 1, y - 1, w + 2, h + 2, 0x0b0710); m.hud.rect(x + i * (w + 4), y, w, h, rarCol(q.rarity)); });
}

/** A trait's line on a card, and how many rows it takes at this width (a long one wraps). */
const traitLine = (g: Gear, t: Trait): string => `${traitLabel(t)}: ${traitText(t, g.baseId)}`;
const traitRows = (g: Gear, wd: number): number => gearTraits(g).reduce((s, t) => s + wrapText(traitLine(g, t), (wd - 28) / 6.6).length, 0);
/** How tall a weapon's card is: its numbers, its traits, and one line for all the empty slots. */
const gearCardHeight = (g: Gear, bond = false, wd = 320): number => { const n = gearTraits(g).length; return 236 + (bond ? 17 : 0) + traitRows(g, wd) * 15 + (n ? 6 : 0) + (n < gearTraitSlots(g) ? 18 : 0); };
const armorCardHeight = (a: Armor): number => (a.art ? 218 : 166);
/** How tall itemCard will draw this (so it can be stood on a line). */
export const cardHeight = (it: Item, wd = 320): number => (isArmor(it) ? armorCardHeight(it) : gearCardHeight(it, false, wd));

/** Returns how tall it was drawn. With bond, it also shows the holder's bond with this weapon (the pause screen). */
export function gearCard(m: MenuHost, x: number, y: number, wd: number, g: Gear, title: string, bond = false): number {
  const u = m.hud, st = effectiveStats(g), base = WEAPON_BASES[g.baseId];
  const col = rarCol(g.rarity);
  const traits = gearTraits(g);
  const empty = gearTraitSlots(g) - traits.length;
  const h = gearCardHeight(g, bond, wd);
  u.panel(x, y, wd, h, col);
  u.text(x + 14, y + 10, title, 12, '#c8b8e0');
  partPips(m, x + wd - 14 - partsOf(g).length * 18, y + 7, g); // top right corner, above the picture
  const look = m.gearLook(g);
  u.image(x + wd - 50, y + 34, look.key, 4, look.tint);
  u.text(x + 14, y + 28, gearName(g), 18, css(col));
  // the blurb, wrapped by hand
  const words = base.blurb.split(' '); let line = '', ty = y + 56;
  for (const wd2 of words) { if ((line + ' ' + wd2).length > Math.floor((wd - 28) / 7.3)) { u.text(x + 14, ty, line, 12, '#ffffff'); ty += 15; line = wd2; } else line = line ? line + ' ' + wd2 : wd2; }
  u.text(x + 14, ty, line, 12, '#ffffff');
  const rows: [string, string][] = st.melee ? [
    ['Damage', st.damage.toFixed(1)],
    ['Speed', `${st.fireRate.toFixed(1)} swings / s`],
    ['Reach', `${Math.round(st.reach)}`],
    ['Force', `${Math.round(st.knockback)}`],
    ['Qi', 'none needed'],
    ['Durability', `${Math.round(g.durability)}%`],
    ['Breakthroughs', `${g.breakthroughs}`],
  ] : [
    ['Damage', `${st.damage.toFixed(1)}${st.pellets > 1 ? ' x' + st.pellets : ''}${base.burst ? ' x' + base.burst.count + ' volley' : ''}`],
    ['Speed', `${st.fireRate.toFixed(1)} / s`],
    ['Qi charge', `${st.magSize}   (spare ${g.reserve})`],
    ['Recharge', `${st.reloadTime.toFixed(2)} s`],
    ['Range', `${Math.round(st.bulletSpeed * st.range)}`],
    ['Durability', `${Math.round(g.durability)}%`],
    ['Breakthroughs', `${g.breakthroughs}`],
  ];
  if (bond) { const b = affinityLevel(m.me, g); rows.push(['Bond', `${b} of ${MASTERY.affLevels.length}  (+${Math.round((b - 1) * MASTERY.affDamage * 100)}% damage)`]); }
  let ry = y + 106;
  for (const [k, val] of rows) { u.text(x + 14, ry, k, 13, '#c8b8e0'); u.text(x + 136, ry, val, 13, '#ffffff'); ry += 17; }
  ry += 4;
  // each trait in the colour of its own tier
  for (const t of traits) { const line = traitLine(g, t); u.wrapped(x + 14, ry, wd - 28, line, 11, css(rarCol(t.tier))); ry += wrapText(line, (wd - 28) / 6.6).length * 15; }
  if (traits.length) ry += 6;
  if (empty) u.text(x + 14, ry, `${empty} empty trait slot${empty > 1 ? 's' : ''}`, 12, '#7a6a90');
  return h;
}

/** Words wrapped to a width. Returns the y under the last line. */
export function wrap(m: MenuHost, x: number, y: number, wd: number, text: string, color = '#ffffff', size = 12): number {
  const max = Math.floor(wd / (size * 0.61));
  let line = '';
  for (const word of text.split(' ')) {
    if ((line + ' ' + word).length > max && line) { m.hud.text(x, y, line, size, color); y += size + 3; line = word; } else line = line ? line + ' ' + word : word;
  }
  if (line) { m.hud.text(x, y, line, size, color); y += size + 3; }
  return y;
}

/** A card for a robe or a pair of boots. */
export function armorCard(m: MenuHost, x: number, y: number, wd: number, a: Armor, title: string) {
  const u = m.hud, st = armorStats(a), base = ARMOR_BASES[a.baseId], col = rarCol(a.rarity);
  const art = a.art ? ARTS[a.art] : null;
  u.panel(x, y, wd, armorCardHeight(a), col);
  u.text(x + 14, y + 10, title, 12, '#c8b8e0');
  u.image(x + wd - 36, y + 34, `arm_${a.baseId}`, 3, col);
  u.text(x + 14, y + 28, armorName(a), 18, css(col));
  let ry = wrap(m, x + 14, y + 56, wd - 80, base.blurb) + 6;
  const rows: [string, string][] = [['Armour', `${st.armor.toFixed(1)}  (hits hurt ${Math.round(st.armor)}% less)`]];
  if (st.speed > 0) rows.push(['Speed', `+${(st.speed * 100).toFixed(1)}%`]);
  if (st.stat) rows.push([ROBE_STATS[st.stat.id].name, ROBE_STATS[st.stat.id].desc(st.stat.value)]);
  rows.push(['Durability', `${Math.round(a.durability)}%${st.broken ? '  BROKEN: half as good' : ''}`]);
  for (const [k, val] of rows) { u.text(x + 14, ry, k, 13, '#c8b8e0'); u.text(x + 110, ry, val, 13, st.broken && k === 'Durability' ? '#ff5a5a' : '#ffffff'); ry += 17; }
  if (art) {
    ry += 4;
    u.text(x + 14, ry, `ART: ${art.name}${a.slot === 'robe' ? `  ·  [G], every ${art.cooldown} s` : '  ·  always on'}`, 13, css(art.color));
    wrap(m, x + 14, ry + 18, wd - 28, art.desc.charAt(0).toUpperCase() + art.desc.slice(1) + '.', st.broken ? '#7a6a90' : '#ffffff');
  }
}

export function itemCard(m: MenuHost, x: number, y: number, wd: number, it: Item, title: string) {
  if (isArmor(it)) armorCard(m, x, y, wd, it, title); else gearCard(m, x, y, wd, it, title);
}

export function itemIcon(m: MenuHost, x: number, y: number, it: Item, scale: number) {
  if (isArmor(it)) m.hud.image(x, y, `arm_${it.baseId}`, scale * 0.9, rarCol(it.rarity));
  else { const look = m.gearLook(it); m.hud.image(x, y, look.key, scale, look.tint); }
}

export function fistsCard(m: MenuHost, x: number, y: number, wd: number, title: string) {
  const u = m.hud, p = m.me, mult = unarmedMult(p);
  u.panel(x, y, wd, 150, 0xf0c8a0);
  u.text(x + 14, y + 10, title, 12, '#c8b8e0');
  u.text(x + 14, y + 28, 'Fists', 18, '#f0c8a0');
  u.text(x + 14, y + 56, 'Your own two hands. Fast, short, and they\nnever break. Stronger with every level.', 12, '#ffffff');
  u.text(x + 14, y + 96, `Punch ${Math.round(UNARMED.fists.damage * mult)}  ·  ${UNARMED.fists.rate} a second`, 13, '#ffffff');
  u.text(x + 14, y + 116, `Kick ${Math.round(UNARMED.kick.damage * mult)}  ·  shoves and stuns`, 13, '#ffb42e');
}
