// THE LIVE "A TO Z" TUNING DRAWER (Shot 1 of the `rune-tower` branch; the owner, archive N156). A drawer at the right
// edge, open while you fight: two whole sets of feel (A and B) to flip between, a slider for every number of feel
// (src/data/runes.ts, FEEL_LIST), and one button that copies what you have tuned as JSON, to hand back.

import { FEEL_LIST } from '../../data/runes';
import { button, el, showScreen } from '../dom';
import { RV, letGo } from '../runeState';
import type { MenuHost } from './host';

const show = (v: number, step: number): string => (step < 0.1 ? v.toFixed(2) : step < 1 ? v.toFixed(1) : String(v));

/** The tuned numbers, as they are copied. */
export function tunedJson(m: MenuHost): string {
  const f = m.world.rune!.feel;
  return JSON.stringify({ feel: f.set.toUpperCase(), A: f.a, B: f.b }, null, 2);
}

export function drawTuner(m: MenuHost): void {
  const r = m.world.rune;
  if (!r) return;
  const f = r.feel;
  // (the sliders are laid again only when the set changes: one being dragged is never taken from under the hand)
  const sig = JSON.stringify([f.set, RV.fresh, RV.copied !== '']);
  showScreen(m.game, 'tuner', { cls: 'rn' }, sig, (root) => {
    const box = el('div', 'dp-panel rn-tuner');
    box.dataset.id = 'tuner';
    box.append(el('div', 'rn-top', el('h2', 'dp-title rn-ttl', 'LIVE TUNING'), el('div', 'dp-grow'), button('[T] ×', () => { RV.tuner = false; letGo(); }, { id: 'tuner:close', quiet: true })));
    const ab = el('div', 'dp-btns rn-ab');
    for (const s of ['a', 'b'] as const) {
      const bt = button(`FEEL ${s.toUpperCase()}`, () => { m.actions.push({ type: 'rune', op: 'feelSet', id: s }); letGo(); }, { id: `tuner:set:${s}` });
      if (f.set === s) bt.classList.add('dp-on');
      ab.append(bt);
    }
    ab.append(el('span', 'dp-note dp-grow', 'two whole sets: flip mid-fight'));
    box.append(ab);
    const list = el('div', 'dp-scroll rn-sliders');
    list.dataset.scroll = 'tuner';
    for (const d of FEEL_LIST) {
      const val = el('span', 'rn-val', show(f[f.set][d.id] ?? d.a, d.step));
      const inp = el('input', 'rn-range');
      inp.type = 'range'; inp.min = String(d.min); inp.max = String(d.max); inp.step = String(d.step); inp.value = String(f[f.set][d.id] ?? d.a);
      inp.dataset.id = `tuner:${d.id}`; inp.tabIndex = -1;
      inp.addEventListener('input', () => { const v = Number(inp.value); val.textContent = show(v, d.step); m.actions.push({ type: 'rune', op: 'feel', id: d.id, value: v }); });
      inp.addEventListener('change', letGo); inp.addEventListener('pointerup', letGo);
      const row = el('div', 'rn-slider', el('div', 'rn-srow', el('span', 'rn-sname', d.name), val), inp);
      row.title = d.about;
      list.append(row);
    }
    box.append(list);
    box.append(el('div', 'dp-btns rn-tbtns',
      button('Copy Tuned Numbers', () => {
        RV.copied = tunedJson(m);
        void navigator.clipboard?.writeText(RV.copied).catch(() => { /* (no clipboard here: the numbers stand in the box below, to be copied by hand) */ });
        letGo();
      }, { id: 'tuner:copy' }),
      button('Reset', () => { m.actions.push({ type: 'rune', op: 'feelReset' }); RV.fresh++; RV.copied = ''; letGo(); }, { id: 'tuner:reset', quiet: true })));
    if (RV.copied) {
      const out = el('textarea', 'dp-field rn-json');
      out.readOnly = true; out.value = RV.copied; out.dataset.id = 'tuner:json'; out.tabIndex = -1;
      box.append(el('div', 'dp-note dp-good', 'Copied. Paste it to Claude to make it the game\'s own.'), out);
    }
    root.append(box);
  });
}
