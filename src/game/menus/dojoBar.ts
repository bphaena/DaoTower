// THE DOJO'S BAR AND ITS WEAPON RACK (Shot 1 of the `rune-tower` branch; the owner, archive N156). The bar stands at
// the top of the screen all the while: one click sets who stands across the mats, opens the workbench, the rack or the
// tuner, and goes through the Tower's door (or comes back from it). The rack is the six weapons and the rune roller.

import { RUNES, RUNE_WEAPONS, SPAR_MODES } from '../../data/runes';
import { unarmedMult } from '../../sim/core';
import { compileM1, inDojo, runeBody, weaponName, weaponSkill, type RuneWeapon } from '../../sim/sim';
import { button, el, showScreen } from '../dom';
import { RV, letGo } from '../runeState';
import type { MenuHost } from './host';
import { glyph } from './workbenchBox';

export function drawDojoBar(m: MenuHost): void {
  const w = m.world, d = w.rune?.dojo;
  if (!d) return;
  const home = inDojo(w);
  showScreen(m.game, 'dojoBar', { cls: 'rn' }, JSON.stringify([home, d.mode, RV.tuner, RV.bench, RV.rack]), (root) => {
    const bar = el('div', 'dp-panel rn-bar');
    bar.dataset.id = 'dojoBar';
    const go = (label: string, id: string, fn: () => void, on = false): HTMLButtonElement => { const b = button(label, () => { fn(); letGo(); }, { id }); b.tabIndex = -1; if (on) b.classList.add('dp-on'); return b; };
    if (home) {
      const r1 = el('div', 'rn-brow', el('span', 'rn-blabel', 'SPAR WITH'));
      for (const s of SPAR_MODES) { const b = go(s.name, `spar:${s.id}`, () => { m.actions.push({ type: 'rune', op: 'spar', id: s.id }); }, d.mode === s.id); b.title = s.about; r1.append(b); }
      bar.append(r1);
    }
    const r2 = el('div', 'rn-brow');
    r2.append(go('[B] Workbench', 'bar:bench', () => { RV.bench = true; }), go('Weapons', 'bar:rack', () => { RV.rack = true; }), go('[T] Tuner', 'bar:tuner', () => { RV.tuner = !RV.tuner; }, RV.tuner));
    r2.append(el('span', 'dp-grow'));
    if (home) r2.append(el('span', 'rn-blabel', 'TOWER'), go('Floor 1', 'bar:floor:1', () => { m.actions.push({ type: 'rune', op: 'door', n: 1 }); }), go('Floor 2', 'bar:floor:2', () => { m.actions.push({ type: 'rune', op: 'door', n: 2 }); }));
    else r2.append(go('[G] Back to the Dojo', 'bar:home', () => { m.actions.push({ type: 'rune', op: 'home' }); }));
    bar.append(r2);
    root.append(bar);
  });
}

/** What a weapon's runes make of it, in a line. */
function weaponWords(m: MenuHost, g: RuneWeapon): string {
  const mult = unarmedMult(m.me, false), m1 = compileM1(g, false), sk = weaponSkill(g);
  const strike = `LMB: ${Math.round(m1.damage * mult)} a strike`;
  if (!g.runes.length) return `${strike}. No runes on it.`;
  if (g.runes.length === 1) return `${strike}. One rune: every plain strike carries ${RUNES[g.runes[0]].name.replace(/ \(.*\)/, '')}.`;
  return `${strike}. WEAPON SKILL on [R]: ${Math.round((sk?.damage ?? 0) * mult)} damage, ${sk?.hitCount ?? 0} hit${sk?.hitCount === 1 ? '' : 's'}, strain ${sk?.strain ?? 0}, rest ${(sk?.cooldown ?? 0).toFixed(1)}s.`;
}

export function drawRack(m: MenuHost): void {
  const w = m.world;
  if (!w.rune) return;
  const b = runeBody(w, m.me.id);
  showScreen(m.game, 'rack', { modal: true, cls: 'rn', onClose: () => { RV.rack = false; } }, JSON.stringify([b.weapon, b.alt]), (root) => {
    const box = el('div', 'dp-panel rn-rack');
    box.dataset.id = 'rack';
    box.append(el('div', 'rn-top', el('h2', 'dp-title', 'WEAPON RACK'), el('div', 'dp-grow'), button('[Esc] Close', () => { RV.rack = false; }, { id: 'rack:close' })));
    box.append(el('div', 'dp-sub', 'Take one in your hand. A rolled weapon carries one to three runes: one makes every plain strike carry it, two or three are a Weapon Skill of their own.'));
    const list = el('div', 'rn-wlist');
    for (const d of RUNE_WEAPONS) {
      const row = el('div', `dp-row${b.weapon.base === d.id ? ' dp-on' : ''}`, el('b', 'rn-wname', d.name), el('span', 'dp-grow', d.about), el('span', 'dp-dim rn-wform', `${RUNES[d.form].name.replace(/ \(.*\)/, '')}  ·  ${d.rate.toFixed(1)} a second`));
      row.dataset.id = `rack:${d.id}`; row.tabIndex = 0;
      row.addEventListener('click', () => { m.actions.push({ type: 'rune', op: 'weapon', id: d.id }); });
      list.append(row);
    }
    box.append(list);
    box.append(el('div', 'dp-rule'));
    const hand = (label: string, g: RuneWeapon, id: string): HTMLDivElement => { const h = el('div', 'rn-hand', el('div', 'dp-head', label), el('div', 'rn-hname', el('b', '', weaponName(g)), el('span', 'rn-mini', ...g.runes.map((r) => glyph(r)))), el('div', 'rn-sum', weaponWords(m, g))); h.dataset.id = id; return h; };
    box.append(el('div', 'rn-hands', hand('IN YOUR HAND', b.weapon, 'rack:hand'), hand('OTHER HAND  ·  Q swaps', b.alt, 'rack:alt')));
    box.append(el('div', 'dp-btns rn-rbtns',
      button('Roll Random Rune Weapon', () => { m.actions.push({ type: 'rune', op: 'roll' }); }, { id: 'rack:roll', first: true }),
      button('Roll runes onto this one', () => { m.actions.push({ type: 'rune', op: 'roll', id: b.weapon.base }); }, { id: 'rack:reroll', quiet: true }),
      button('Swap hands', () => { m.actions.push({ type: 'rune', op: 'swap' }); }, { id: 'rack:swap', quiet: true })));
    root.append(box);
  });
}
