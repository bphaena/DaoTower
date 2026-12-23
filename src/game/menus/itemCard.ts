// The cards that describe a weapon, a robe, boots or bare fists in full.

import { ARMOR_BASES, ARTS, ROBE_STATS } from '../../data/armor';
import { UNARMED } from '../../data/balance';
import { WEAPON_BASES } from '../../data/weapons';
import { MASTERY, SKILLS } from '../../data/mastery';
import { heldFor, heldRows, skillCharges } from '../../sim/abilities';
import { unarmedMult } from '../../sim/core';
import { affinityLevel } from '../../sim/mastery';
import { armorParts, armorName, armorStats, effectiveStats, gearName, gearTraitSlots, gearTraits, isArmor, partsOf, traitLabel, traitName, traitText } from '../../sim/gear';
import { type Armor, type Gear, type Item, type Trait } from '../../sim/types';
import { css, wrapText } from '../ui';
import { rarCol, type MenuHost } from './host';
import { playSound } from '../../assets/loader';
import { bootsArtText, canToggle, gearBase, passiveText, toggleBootsArt, toggleTrait } from '../../sim/passives';
import { strainCost } from '../../sim/strain';
import { ELEMENTS } from '../../data/elements';
import { bestAgainst, elementsIn, washedOut, weaponElements } from '../../sim/elements';
import { madeOf, materialName, materialOf } from '../../sim/partnames';
import { armorAffinity, matchupWords } from '../../sim/worn';
import { heft } from '../../sim/heft';

/** A card listing everything about one weapon: how it plays, its numbers and its inscriptions. */
/** A weapon's parts as small bars of each part's rarity colour, in the order blade, hilt, handle (or core, channel, grip). */
export function partPips(m: MenuHost, x: number, y: number, g: Gear, w = 14, h = 6): void {
  partsOf(g).forEach((q, i) => { m.hud.rect(x + i * (w + 4) - 1, y - 1, w + 2, h + 2, 0x0b0710); m.hud.rect(x + i * (w + 4), y, w, h, rarCol(q.rarity)); });
}

/** A trait's line on a card, and how many rows it takes at this width (a long one wraps). */
const traitLine = (g: Gear, t: Trait): string => `${traitLabel(t)}: ${traitText(t, g.baseId)}`;
const traitRows = (g: Gear, wd: number): number => gearTraits(g).reduce((s, t) => s + wrapText(traitLine(g, t), (wd - 28) / 6.6).length, 0);
// How a weapon's card is laid out, so that it stays inside a height whatever the weapon carries (owner, 2026-12-22,
// archive N90: "The menu has gotten too busy, text sometimes overlap making them unreadable"): at most SKILL_ROWS
// rows of skills (the rest are counted in the last), more than TRAITS_WIDE traits stand two to a row by name alone,
// and the rows stand closer together when the card would otherwise be taller than it may be.
const SKILL_ROWS = 3, TRAITS_WIDE = 4;
const PITCHES: [number, number][] = [[17, 15], [16, 14], [15, 13]]; // a row of numbers, a row of traits
const skillRowsOf = (g: Gear): number => Math.min(SKILL_ROWS, Math.max(1, heldRows(g)));
const traitRowsOf = (g: Gear, bond: boolean, wd: number): number => { const n = gearTraits(g).length; return n > TRAITS_WIDE ? Math.ceil(n / 2) : bond ? n : traitRows(g, wd); };
const cardRowsOf = (g: Gear, bond: boolean): number => 8 + (elementsIn(weaponElements(g)).length ? 1 : 0) + (elementsIn(washedOut(g)).length ? 1 : 0) + (g.breakthroughs > 0 ? 1 : 0) + skillRowsOf(g) + (bond ? 1 : 0);
const heightAt = (g: Gear, bond: boolean, wd: number, rp: number, tp: number): number => { const n = gearTraits(g).length; return 117 + cardRowsOf(g, bond) * rp + traitRowsOf(g, bond, wd) * tp + (n ? 6 : 0) + (n < gearTraitSlots(g) ? 18 : 0); };
/** The row pitches a weapon's card is drawn with: the roomiest that keeps it within `maxH`. */
const pitchOf = (g: Gear, bond: boolean, wd: number, maxH: number): [number, number] => PITCHES.find(([rp, tp]) => heightAt(g, bond, wd, rp, tp) <= maxH) ?? PITCHES[PITCHES.length - 1];
/** How tall a weapon's card is: its numbers, its traits, and one line for all the empty slots. */
const gearCardHeight = (g: Gear, bond = false, wd = 320, maxH = 9999): number => { const [rp, tp] = pitchOf(g, bond, wd, maxH); return heightAt(g, bond, wd, rp, tp); };
/** (`own`, the pause screen, where the two stand one above the other: no line about its kind, so both fit with the new line) */
const armorCardHeight = (a: Armor, own = false): number => (a.art ? 218 : 166) + (own ? 0 : 34);
/** How tall itemCard will draw this (so it can be stood on a line). */
export const cardHeight = (it: Item, wd = 320): number => (isArmor(it) ? armorCardHeight(it) : gearCardHeight(it, false, wd));

/** Returns how tall it was drawn. With bond (the pause screen: the weapon is yours), it also shows the holder's bond with
 *  this weapon and what it costs in strain, and its passives that can be switched are switched by a click. It is never
 *  drawn taller than `maxH`. */
export function gearCard(m: MenuHost, x: number, y: number, wd: number, g: Gear, title: string, bond = false, maxH = 9999): number {
  const u = m.hud, st = effectiveStats(g), base = WEAPON_BASES[g.baseId];
  const col = rarCol(g.rarity);
  const traits = gearTraits(g);
  const empty = gearTraitSlots(g) - traits.length;
  const [rp, tp] = pitchOf(g, bond, wd, maxH), h = heightAt(g, bond, wd, rp, tp);
  u.panel(x, y, wd, h, col);
  u.text(x + 14, y + 10, title, 12, '#c8b8e0');
  partPips(m, x + wd - 14 - partsOf(g).length * 18, y + 7, g); // top right corner, above the picture
  const look = m.gearLook(g);
  u.image(x + wd - 50, y + 34, look.key, 4, look.tint);
  u.fit(x + 14, y + 28, gearName(g), 18, css(col), wd - 14 - 84, 0, 0, 12); // (the picture stands to its right)
  const rows: [string, string][] = st.melee ? [
    ['Damage', st.damage.toFixed(1)],
    ['Speed', `${st.fireRate.toFixed(1)} swings / s`],
    ['Reach', `${Math.round(st.reach)}`],
    ['Force', `${Math.round(st.knockback)}`],
    ['Qi', 'none needed'],
    ['Durability', `${Math.round(g.durability)}%`],
  ] : [
    ['Damage', `${st.damage.toFixed(1)}${st.pellets > 1 ? ' x' + st.pellets : ''}${base.burst ? ' x' + base.burst.count + ' volley' : ''}`],
    ['Speed', `${st.fireRate.toFixed(1)} / s`],
    ['Qi charge', `${st.magSize}   (spare ${g.reserve})`],
    ['Recharge', `${st.reloadTime.toFixed(2)} s`],
    ['Range', `${Math.round(st.bulletSpeed * st.range)}`],
    ['Durability', `${Math.round(g.durability)}%`],
  ];
  if (g.breakthroughs > 0) rows.push(['Breakthroughs', `${g.breakthroughs}`]); // (only a weapon from before the slot machine has any)
  // its elemental numbers, from its parts' rolls (src/sim/elements.ts): one row for each, largest first, with what it is best against
  const elem = weaponElements(g), tints: Record<number, string> = {};
  // what its parts are made of (src/sim/partnames.ts): the material carries the element
  rows.push(['Made of', madeOf(g)]);
  // (one row for them all: one element says what it is best on, two are named side by side)
  const els = elementsIn(elem), elName = (el: (typeof els)[number]) => ELEMENTS[el].name[0] + ELEMENTS[el].name.slice(1).toLowerCase();
  if (els.length) { tints[rows.length] = css(ELEMENTS[els[0]].color); rows.push(els.length === 1 ? [elName(els[0]), `${elem[els[0]]}  (best on ${bestAgainst(els[0])})`] : ['Elements', els.map((el) => `${elName(el)} ${elem[el]}`).join('  ·  ')]); }
  // (parts of materials whose elements conflict wash each other out: owner, 2026-12-22, N83 and N87)
  const lost = washedOut(g);
  if (elementsIn(lost).length) { tints[rows.length] = '#ff9a6a'; rows.push(['Mixed', elementsIn(lost).map((el) => `-${lost[el]} ${ELEMENTS[el].name.toLowerCase()}`).join(', ') + '  (they clash)']); }
  // what it costs to use, and what its passives hold your strain at (src/sim/passives.ts)
  const hold = gearBase(g), cost = strainCost(m.me, `basic:${g.baseId}`, g);
  // (a weapon is heavy or light for your level: everything it costs is multiplied, src/sim/heft.ts)
  const heavy = heft(m.me, g);
  if (heavy > 1.05) tints[rows.length] = heavy >= 3 ? '#ff7a5a' : '#ffb060';
  else if (heavy < 0.95) tints[rows.length] = '#7fe0a0';
  rows.push(['Strain', `${cost.toFixed(1)} a ${st.melee ? 'swing' : 'shot'}${hold > 0 ? `  ·  ${(hold * heavy).toFixed(1)} held` : ''}${heavy > 1.05 ? `  ·  HEAVY x${heavy.toFixed(1)}` : heavy < 0.95 ? `  ·  LIGHT x${heavy.toFixed(1)}` : ''}`]);
  // its skills in your hands: yours by practice, an ability of the weapon,
  // one you do not know the weapon well enough for yet (src/sim/abilities.ts)
  // (at most SKILL_ROWS rows: what you can use comes first, and the last row counts whatever is left)
  const ready = (s: { state: string }) => s.state === 'whole' || s.state === 'tree';
  const all = heldFor(m.me, g), sorted = [...all.filter(ready), ...all.filter((s) => !ready(s))];
  const held = sorted.length > SKILL_ROWS ? sorted.slice(0, SKILL_ROWS - 1) : sorted, more = sorted.length - held.length;
  held.forEach((s, i) => {
    const d = SKILLS[s.id], name = d.name.length > 16 ? d.short ?? d.name : d.name;
    tints[rows.length] = s.state === 'whole' || s.state === 'tree' ? '#ffd23e' : s.state === 'locked' ? '#ff9a6a' : '#8a7aa0';
    if (s.state === 'later') { rows.push([i ? '' : held.length > 1 ? 'Skills' : 'Skill', `${d.short ?? name}: at prof ${s.prof}`]); return; }
    // (one you have twice over, yours and on the weapon, or on two of its parts, has that many charges)
    const n = skillCharges(m.me, g, s.id), times = n > 1 ? `  x${n}` : '';
    rows.push([i ? '' : held.length > 1 ? 'Skills' : 'Skill', s.state === 'whole' ? `${name}${times}` : s.state === 'tree' ? `${n > 1 ? d.short ?? name : name}  (yours)${times}` : `${d.short ?? name}: bond ${s.bond}, prof ${s.prof}`]);
  });
  if (more) { tints[rows.length] = '#8a7aa0'; rows.push(['', `+${more} more, not ready yet`]); }
  if (!held.length) { tints[rows.length] = '#8a7aa0'; rows.push(['Skill', 'none']); }
  if (bond) { const b = affinityLevel(m.me, g); rows.push(['Bond', `${b} of ${MASTERY.affLevels.length}  (+${Math.round((b - 1) * MASTERY.affDamage * 100)}% damage)`]); }
  let ry = y + 106;
  // yours (the pause screen): each trait is one short row, and the one you point at is told in full where the blurb stands
  const wide = traits.length > TRAITS_WIDE; // two to a row, by name alone
  const top = ry + rows.length * rp + 4, over = bond && u.mx >= x + 8 && u.mx <= x + wd - 8 && u.my >= top - 1;
  const at = !over ? -1 : wide ? Math.floor((u.my - top + 1) / tp) * 2 + (u.mx >= x + wd / 2 ? 1 : 0) : Math.floor((u.my - top + 1) / tp);
  const hot = traits[at] ?? null;
  // (three lines of it at most: the numbers start under them)
  if (hot) { const told = wrapText(`${traitLine(g, hot)}. ${passiveText(hot, st.melee)}.${canToggle(hot) ? ` Click to switch it ${hot.off ? 'on' : 'off'}.` : ''}`, (wd - 28) / 6.6); u.text(x + 14, y + 54, (told.length > 3 ? [told[0], told[1], told[2].slice(0, -1) + '…'] : told).join('\n'), 11, css(rarCol(hot.tier))); }
  else {
    // the blurb, wrapped by hand
    const words = base.blurb.split(' '); let line = '', ty = y + 56;
    for (const wd2 of words) { if ((line + ' ' + wd2).length > Math.floor((wd - 28) / 7.3)) { if (ty < y + 86) u.text(x + 14, ty, line, 12, '#ffffff'); ty += 15; line = wd2; } else line = line ? line + ' ' + wd2 : wd2; }
    if (ty < y + 86) u.text(x + 14, ty, line, 12, '#ffffff'); // (three lines of it at most)
  }
  rows.forEach(([k, val], i) => { if (k) u.text(x + 14, ry, k, 13, '#c8b8e0'); u.fit(x + 136, ry, val, tints[i] ? 12 : 13, tints[i] ?? '#ffffff', wd - 136 - 12); ry += rp; });
  ry += 4;
  // each trait in the colour of its own tier
  if (wide) {
    // many traits: two to a row, each by its name (yours: point at one for all of it, click one that can be switched)
    const cw = (wd - 28) / 2;
    traits.forEach((t, i) => {
      const tx = x + 14 + (i % 2) * cw, ty = ry + Math.floor(i / 2) * tp;
      if (t === hot) u.rect(tx - 4, ty - 2, cw, tp, 0x2b1d3a);
      if (bond && canToggle(t)) {
        m.spots.push({ x: tx + cw / 2, y: ty + 6, what: `${g.id}:${t.id}` });
        if (t === hot && u.click) { toggleTrait(t); playSound(m, 'menu'); }
      }
      u.fit(tx, ty, `${bond && canToggle(t) ? (t.off ? '[OFF] ' : '[ON] ') : ''}${traitLabel(t)}`, 11, t.off ? '#7a6a90' : css(rarCol(t.tier)), cw - 8);
    });
    ry += Math.ceil(traits.length / 2) * tp;
  } else for (const t of traits) {
    if (!bond) { const line = traitLine(g, t); u.wrapped(x + 14, ry, wd - 28, line, 11, css(rarCol(t.tier))); ry += wrapText(line, (wd - 28) / 6.6).length * tp; continue; }
    // its name and what it does on the left (cut short if it must be: point at it for all of it), what it costs in strain on the right
    const price = passiveText(t, st.melee), room = Math.floor((wd - 40 - price.length * 6.6) / 6.6);
    const words = `${canToggle(t) ? (t.off ? '[OFF] ' : '[ON] ') : ''}${traitName(t)}: ${traitText(t, g.baseId)}`;
    if (t === hot) u.rect(x + 8, ry - 2, wd - 16, tp, 0x2b1d3a);
    if (canToggle(t)) {
      m.spots.push({ x: x + wd / 2, y: ry + 6, what: `${g.id}:${t.id}` });
      if (t === hot && u.click) { toggleTrait(t); playSound(m, 'menu'); }
    }
    u.text(x + 14, ry, words.length > room ? words.slice(0, room - 1) + '…' : words, 11, t.off ? '#7a6a90' : css(rarCol(t.tier)));
    u.text(x + wd - 14, ry, price, 11, t.off ? '#5a4a70' : '#c8b8e0', 1);
    ry += tp;
  }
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
export function armorCard(m: MenuHost, x: number, y: number, wd: number, a: Armor, title: string, own = false) {
  const u = m.hud, st = armorStats(a), base = ARMOR_BASES[a.baseId], col = rarCol(a.rarity);
  const art = a.art ? ARTS[a.art] : null;
  u.panel(x, y, wd, armorCardHeight(a, own), col);
  u.text(x + 14, y + 10, title, 12, '#c8b8e0');
  u.image(x + wd - 36, y + 34, `arm_${a.baseId}`, 3, col);
  u.text(x + 14, y + 28, armorName(a), 18, css(col));
  // a pip for each of its three parts, in the part's tier's colour (top right, above the picture)
  armorParts(a).forEach((q, i) => { u.rect(x + wd - 69 + i * 18, y + 6, 16, 8, 0x0b0710); u.rect(x + wd - 68 + i * 18, y + 7, 14, 6, rarCol(q.rarity)); });
  let ry = own ? y + 56 : wrap(m, x + 14, y + 56, wd - 80, base.blurb) + 6;
  const rows: [string, string][] = [['Armour', `${st.armor.toFixed(1)}  (hits hurt ${Math.round(st.armor)}% less)`]];
  if (st.speed > 0) rows.push(['Speed', `+${(st.speed * 100).toFixed(1)}%`]);
  if (st.stat) rows.push([ROBE_STATS[st.stat.id].name, ROBE_STATS[st.stat.id].desc(st.stat.value)]);
  rows.push(['Durability', `${Math.round(a.durability)}%${st.broken ? '  BROKEN: half as good' : ''}`]);
  for (const [k, val] of rows) { u.text(x + 14, ry, k, 13, '#c8b8e0'); u.text(x + 110, ry, val, 13, st.broken && k === 'Durability' ? '#ff5a5a' : '#ffffff'); ry += 17; }
  // what it is made of, and so which elements' hits it takes less or more of (src/sim/worn.ts)
  const mats = [...new Set(armorParts(a).map((q) => materialName(materialOf(q))))].join(', '), moved = matchupWords(armorAffinity(a));
  u.text(x + 14, ry, 'Made of', 13, '#c8b8e0');
  u.fit(x + 110, ry, mats, 13, '#ffffff', wd - 124, 0, 0, 9);
  u.fit(x + 14, ry + 17, moved ? `Hits on you:  ${moved}` : 'No element: it changes no hit on you', 12, moved ? '#ffffff' : '#9a8ab0', wd - 28, 0, 0, 9);
  ry += 34;
  if (art) {
    ry += 4;
    // (the art of boots is a passive: it costs strain, and on the pause screen a click on its line switches it)
    const line = `ART: ${art.name}${a.slot === 'robe' ? `  ·  [G], every ${art.cooldown} s` : `  ·  ${a.artOff ? '[OFF]' : '[ON]'}  ·  ${bootsArtText(art.id)}`}`;
    if (own && a.slot === 'boots') {
      const over = u.mx >= x + 8 && u.mx <= x + wd - 8 && u.my >= ry - 2 && u.my < ry + 16;
      if (over) u.rect(x + 8, ry - 2, wd - 16, 18, 0x2b1d3a);
      m.spots.push({ x: x + wd / 2, y: ry + 7, what: `boots:${art.id}` });
      if (over && u.click) { toggleBootsArt(a); playSound(m, 'menu'); }
    }
    u.text(x + 14, ry, line, 13, a.artOff ? '#7a6a90' : css(art.color));
    wrap(m, x + 14, ry + 18, wd - 28, art.desc.charAt(0).toUpperCase() + art.desc.slice(1) + '.' + (own && a.slot === 'boots' ? ` Click its name to switch it ${a.artOff ? 'on' : 'off'}.` : ''), st.broken || a.artOff ? '#7a6a90' : '#ffffff');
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
  const u = m.hud, p = m.me, mult = unarmedMult(p, false), kick = unarmedMult(p); // (a kick takes a share of the weapon in your other hand: src/sim/sums.ts)
  u.panel(x, y, wd, 150, 0xf0c8a0);
  u.text(x + 14, y + 10, title, 12, '#c8b8e0');
  u.text(x + 14, y + 28, 'Fists', 18, '#f0c8a0');
  u.text(x + 14, y + 56, 'Your own two hands. Fast, short, and they\nnever break. Stronger with every level.', 12, '#ffffff');
  u.text(x + 14, y + 96, `Punch ${Math.round(UNARMED.fists.damage * mult)}  ·  ${UNARMED.fists.rate} a second`, 13, '#ffffff');
  u.text(x + 14, y + 116, `Kick ${Math.round(UNARMED.kick.damage * kick)}  ·  shoves and stuns`, 13, '#ffb42e');
}
