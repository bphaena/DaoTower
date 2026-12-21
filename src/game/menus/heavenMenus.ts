// Menus of ascension and the Heavenly Realm: the choice to ascend, the stele, the world gate, the altar.

import { playSound } from '../../assets/loader';
import { ARMOR_TUNING } from '../../data/armor';
import { DIFFICULTIES } from '../../data/balance';
import { TRUE_FORM } from '../../data/trueform';
import { realmName } from '../../sim/core';
import { echoOf, itemName } from '../../sim/gear';
import { trueForm } from '../../sim/trueform';
import { type Item } from '../../sim/types';
import { css } from '../ui';
import { W, rarCol, type MenuHost } from './host';
import { itemCard, itemIcon } from './itemCard';
import { menuPanel } from './panel';

export function drawAscendMenu(m: MenuHost) {
  const u = m.hud, w = m.world;
  const inTower = w.loc.kind === 'tower';
  const { X, Y } = menuPanel(m, '✦ ASCENSION ✦', 0xffe89a, 640, inTower ? 320 : 260, 'Every land in the tower has fallen. The heavens are open to you.');
  if (u.button(X + 60, Y + 88, 520, 54, '[1] ASCEND to the Heavenly Realm', true, 0xffe89a)) m.actions.push({ type: 'ascend' });
  u.text(640, Y + 164, 'This life is written on the Stele of Incarnations and added to your true form.\nFrom the Heavenly Realm you can return to this world, or be born into a new one.', 13, '#c8b8e0', 0.5, 0.5);
  if (inTower && u.button(X + 60, Y + 204, 520, 46, '[2] Not yet — return to the overworld first', true, 0x35d455)) m.actions.push({ type: 'returnTown' });
}

/** D47, D52-D56 — the record of every finished life on this save, and the true form they add up to. */
export function drawSteleMenu(m: MenuHost) {
  const u = m.hud, recs = m.world.records, tf = trueForm(recs);
  const shown = recs.slice(-10).reverse();
  const { X, Y } = menuPanel(m, 'STELE OF INCARNATIONS', 0xffd23e, 1040, 260 + Math.max(1, shown.length) * 28, `${recs.filter((r) => r.outcome === 'ascended').length} ascended  ·  ${recs.filter((r) => r.outcome === 'fallen').length} fallen`);
  u.text(640, Y + 86, tf.lives ? `YOUR TRUE FORM   level ${tf.level}   ·   power ${tf.power}` : 'YOUR TRUE FORM has not yet taken shape', 18, '#ffe89a', 0.5, 0.5);
  u.text(640, Y + 110, tf.lives ? `Your next life begins with +${Math.round(tf.boon * 100)}% health and damage${tf.startGems ? ` and ${tf.startGems} extra gems` : ''}.` : 'Ascend once and it begins.', 13, '#ffffff', 0.5, 0.5);
  u.text(X + 30, Y + 140, '#    Fate       Difficulty  Cultivation               Kills  Deaths  Time    Worth  Counts  Weapon', 12, '#c8b8e0');
  shown.forEach((r, i) => {
    const y = Y + 162 + i * 28, idx = recs.length - 1 - i;
    const mins = Math.floor(r.seconds / 60), secs = String(r.seconds % 60).padStart(2, '0');
    const rank = tf.ranked.find((x) => x.index === idx);
    const counts = rank ? `${Math.round(rank.weight * 100)}%` : '-';
    const line = `${String(idx + 1).padEnd(4)} ${(r.outcome === 'ascended' ? 'ASCENDED' : 'fell').padEnd(10)} ${DIFFICULTIES[r.difficulty].name.padEnd(11)} ${(realmName(r.level) + ' (lv ' + r.level + ')').padEnd(25)} ${String(r.kills).padEnd(6)} ${String(r.deaths).padEnd(7)} ${(mins + ':' + secs).padEnd(7)} ${String(r.value || '-').padEnd(6)} ${counts.padEnd(7)} ${r.weapon}`;
    u.text(X + 30, y, line, 12, r.outcome === 'ascended' ? '#ffe89a' : '#ff8a8a');
  });
  if (!shown.length) u.text(640, Y + 166, 'Nothing is written here yet.', 14, '#c8b8e0', 0.5, 0.5);
  const by = Y + 176 + Math.max(1, shown.length) * 28;
  u.text(640, by, `A life is worth what you DID in it, not how long it took: ascending, your level, champions slain, chests opened, breakthroughs.\nHard is worth x${TRUE_FORM.difficulty.hard}, Hardcore x${TRUE_FORM.difficulty.hardcore}. Deaths make it worth less. Only lives that ascended count.\nYour best life counts in full; each one after it counts ${Math.round(TRUE_FORM.rankDecay * 100)}% of the one before. Your first ascension never counts less than ${Math.round(TRUE_FORM.baseFloor * 100)}%.`, 12, '#c8b8e0', 0.5, 0);
}

/** D48, D50 — the World Gate: go back to the world you left, or be born into a new one. */
export function drawRebirthMenu(m: MenuHost) {
  const u = m.hud, w = m.world, tf = trueForm(w.records), vault = w.vault;
  if (m.echoPick >= vault.length) m.echoPick = -1;
  const { X, Y } = menuPanel(m, 'THE WORLD GATE', 0x6ab0ff, 860, 520, 'There is no hurry. You may stay here as long as you like.');
  if (u.button(X + 40, Y + 78, 780, 46, '[4] RETURN to the world you left', true, 0x35d455)) m.actions.push({ type: 'revisit' });
  u.text(640, Y + 140, 'Everything is as you left it: your house, your storage, the tower (climb any land again).', 12, '#c8b8e0', 0.5, 0.5);
  u.rect(X + 40, Y + 162, 780, 2, 0x6ab0ff, 0.5);
  u.text(640, Y + 184, 'OR BE BORN INTO A NEW WORLD', 20, '#6ab0ff', 0.5, 0.5);
  u.text(640, Y + 222, `The same five lands, in a new order. You begin again as a mortal: level 1, a Grey Spirit Dart, nothing else.\nBut your true form (level ${tf.level}) goes with you: +${Math.round(tf.boon * 100)}% health and damage${tf.startGems ? `, ${tf.startGems} extra gems` : ''}. You must ascend again.`, 13, '#ffffff', 0.5, 0.5);
  // the echo
  u.text(X + 40, Y + 262, vault.length ? `Bring an ECHO of one thing your true form holds (${ARMOR_TUNING.echoTiers} rarity tiers weaker; a weapon: each part).  [5] next` : 'Your true form holds nothing yet. Kneel at the altar here to give it one thing from the life you just lived.', 12, '#ffe89a');
  if (vault.length) {
    const pickBtn = (i: number, label: string, col: number, bx: number, by: number) => {
      const on = m.echoPick === i;
      if (u.button(bx, by, 250, 32, (on ? '► ' : '') + label, true, on ? 0xffffff : col)) { m.echoPick = i; playSound(m, 'switch'); }
    };
    pickBtn(-1, 'nothing', 0x6a6a7a, X + 40, Y + 284);
    vault.slice(0, 5).forEach((it, i) => pickBtn(i, itemName(echoOf(it, 0)), rarCol(echoOf(it, 0).rarity), X + 40 + ((i + 1) % 3) * 265, Y + 284 + Math.floor((i + 1) / 3) * 38));
  }
  (['normal', 'hard', 'hardcore'] as const).forEach((id, i) => {
    const d = DIFFICULTIES[id];
    if (u.button(X + 40 + i * 265, Y + 372, 250, 60, `[${i + 1}] ${d.name}`, true, d.color)) m.actions.push({ type: 'rebirth', difficulty: id, echo: m.echoPick });
    u.text(X + 165 + i * 265, Y + 446, `${d.blurb}`, 11, css(d.color), 0.5, 0.5);
    u.text(X + 165 + i * 265, Y + 464, `a life worth x${TRUE_FORM.difficulty[id]}`, 11, '#ffe89a', 0.5, 0.5);
  });
}

/** D51 — the altar: give one thing from this life to your true form. */
export function drawAltarMenu(m: MenuHost) {
  const u = m.hud, w = m.world, p = m.me, run = w.run;
  const CX = 420;
  const { X, Y } = menuPanel(m, 'ALTAR OF THE TRUE FORM', 0xffe89a, 760, 540, 'Each life that ascends may leave ONE thing with your true form, forever.', CX);
  let hover: Item | null = null;
  if (run.imprinted) {
    const rec = [...w.records].reverse().find((r) => r.seed === run.seed && r.outcome === 'ascended');
    u.text(CX, Y + 110, 'This life has given its gift:', 14, '#c8b8e0', 0.5, 0.5);
    u.text(CX, Y + 140, rec?.imprint ?? 'a treasure', 22, '#ffe89a', 0.5, 0.5);
  } else {
    u.text(CX, Y + 86, 'Choose carefully: it cannot be undone. You keep the thing itself; the true form keeps a perfect copy.', 12, '#ffffff', 0.5, 0.5);
    const slots: ['weapon' | 'offhand' | 'robe' | 'boots', string][] = [['weapon', 'hands'], ['offhand', 'second slot'], ['robe', 'robe'], ['boots', 'boots']];
    slots.forEach(([slot, label], i) => {
      const it = p[slot], x = X + 40 + (i % 2) * 350, y = Y + 106 + Math.floor(i / 2) * 44;
      if (u.button(x, y, 330, 38, it ? `[${i + 1}] ${itemName(it)}` : `[${i + 1}] ${label}: nothing`, !!it, it ? rarCol(it.rarity) : 0x4a4a5a)) m.actions.push({ type: 'imprint', from: slot, index: 0 });
      if (it && u.mx >= x && u.mx <= x + 330 && u.my >= y && u.my <= y + 38) hover = it;
    });
    u.text(X + 40, Y + 200, 'From your storage:', 12, '#c8b8e0');
    run.storage.slice(0, 8).forEach((it, i) => {
      const x = X + 40 + (i % 2) * 350, y = Y + 220 + Math.floor(i / 2) * 42;
      if (u.button(x, y, 330, 36, `     ${itemName(it)}`, true, rarCol(it.rarity))) m.actions.push({ type: 'imprint', from: 'storage', index: i });
      itemIcon(m, x + 30, y + 18, it, 2);
      if (u.mx >= x && u.mx <= x + 330 && u.my >= y && u.my <= y + 36) hover = it;
    });
    if (!run.storage.length) u.text(X + 60, Y + 226, '(empty)', 12, '#5a4a6a');
  }
  u.text(X + 40, Y + 400, `HELD BY YOUR TRUE FORM (${w.vault.length}):`, 12, '#ffe89a');
  if (!w.vault.length) u.text(X + 40, Y + 420, 'Nothing yet.', 12, '#7a6a90');
  w.vault.slice(-8).forEach((it, i) => {
    const x = X + 40 + (i % 2) * 350, y = Y + 420 + Math.floor(i / 2) * 18;
    u.text(x, y, itemName(it), 12, css(rarCol(it.rarity)));
    if (u.mx >= x && u.mx <= x + 330 && u.my >= y && u.my <= y + 18) hover = it;
  });
  u.text(CX, Y + 500, 'A new life may carry an echo of one of these (weaker, but yours from the first step).', 12, '#c8b8e0', 0.5, 0.5);
  if (hover) itemCard(m, W - 360, 130, 340, hover, 'A TREASURE');
}
