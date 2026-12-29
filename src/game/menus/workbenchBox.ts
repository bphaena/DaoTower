// THE TECHNIQUE WORKBENCH (Shot 1 of the `rune-tower` branch; the owner, archive N156): forty runes in four tabs, five
// slots to a technique, four techniques on keys 1 to 4. Click a rune (or drag it) into a slot; click a slot to empty
// it; drag a slot onto another to change their order. What the row would do is told beside it as it stands: damage,
// hits, strain, rest, and what it counters. The rules that read a row: `compile`, src/sim/runes.ts.

import { DEFAULT_FORM, FORM_COUNTERS, RUNES, RUNE_SLOTS, RUNE_TABS, SKILL_SLOTS, WUXING, type RuneDef } from '../../data/runes';
import { unarmedMult } from '../../sim/core';
import { compile, compileM1, runeBody, tolerance, weaponDef, weaponName, weaponSkill, type Tech } from '../../sim/sim';
import { button, el, hoverCard, showScreen } from '../dom';
import { RV, skillName } from '../runeState';
import { css } from '../ui';
import type { MenuHost } from './host';

const plain = (name: string): string => name.replace(/ \(.*\)/, '');
const beats = (id: string): string[] => [...(FORM_COUNTERS[id] ?? []), ...(WUXING[id] ?? [])];
/** A small plate with a rune's mark. */
export function glyph(id: string, cls = 'rn-g'): HTMLSpanElement {
  const d = RUNES[id], g = el('span', cls, d?.glyph ?? '?');
  g.style.color = css(d?.color ?? 0xffffff);
  return g;
}
const stat = (k: string, v: string): HTMLDivElement => el('div', 'rn-stat', el('span', '', k), el('span', '', v));

/** The strain of a row, written out as it is added up (so that nothing about it is hidden). */
function strainSum(runes: readonly string[]): string {
  if (!runes.length) return '';
  return runes.map((id, i) => { const r = RUNES[id]; return `${i ? (r.strain ? ` + ${r.strain}` : '') : r.strain}${r.strainMult ? ` × ${r.strainMult}` : ''}`; }).join('') || '0';
}
function statsOf(m: MenuHost, t: Tech, runes: readonly string[], note: string): HTMLElement[] {
  const p = m.me, mult = unarmedMult(p, false), out: HTMLElement[] = [];
  out.push(stat('DAMAGE', String(Math.round(t.damage * mult))), stat('HIT COUNT', String(t.hitCount)), stat('STRAIN', `${t.strain} of ${tolerance(p)}`), stat('REST', `${t.cooldown.toFixed(2)}s`));
  out.push(el('div', 'dp-head rn-h2', 'COUNTER TAGS'));
  out.push(t.tags.length ? el('div', 'rn-tags', ...t.tags.map((x) => el('div', '', `⚔ ${x}`))) : el('div', 'rn-sum', 'None. A rune that beats one of his, loosed while he shows his, is a COUNTER.'));
  out.push(el('div', 'dp-head rn-h2', 'HOW IT IS ADDED UP'));
  if (runes.length) out.push(el('div', 'rn-sum', `Strain, left to right: ${strainSum(runes)} = ${t.strain}`));
  t.stages.forEach((s, i) => {
    const extra = [s.hits > 1 ? `${s.hits} hits` : '', s.echoes ? `+${s.echoes} echo` : '', s.fan ? `+${s.fan} fanned` : '', s.linger > 0 ? `lingers ${s.linger.toFixed(1)}s` : '', s.delay > 0 ? `waits ${s.delay.toFixed(1)}s` : ''].filter(Boolean).join(', ');
    out.push(el('div', 'rn-sum', `Stage ${i + 1}, ${plain(RUNES[s.form].name)}: ${Math.round(s.damage * mult)} a hit${extra ? `, ${extra}` : ''}; reach ${Math.round(s.reach)}, wind ${s.wind.toFixed(2)}s, throws ${Math.round(s.knock)}, shakes footing ${Math.round(s.poise)}`));
  });
  if (note) out.push(el('div', 'rn-sum rn-note', note));
  return out;
}

export function drawWorkbench(m: MenuHost): void {
  const w = m.world;
  if (!w.rune) return;
  const b = runeBody(w, m.me.id), slot = Math.max(0, Math.min(SKILL_SLOTS, RV.slot)), own = slot === SKILL_SLOTS;
  const wskill = weaponSkill(b.weapon);
  const runes = own ? b.weapon.runes : b.skills[slot] ?? [];
  const set = (next: string[]): void => { if (!own) m.actions.push({ type: 'rune', op: 'set', n: slot, runes: next.slice(0, RUNE_SLOTS) }); };
  const onKey = (ev: KeyboardEvent): boolean => {
    if (ev.key.toLowerCase() === 'b') { RV.bench = false; return true; }
    if (ev.key >= '1' && ev.key <= '4') { RV.slot = Number(ev.key) - 1; return true; }
    return false;
  };
  const sig = JSON.stringify([slot, RV.tab, b.skills, b.weapon, m.me.level]);
  showScreen(m.game, 'workbench', { modal: true, cls: 'rn', onKey, onClose: () => { RV.bench = false; } }, sig, (root) => {
    const box = el('div', 'dp-panel rn-box');
    box.dataset.id = 'workbench';
    box.append(el('div', 'rn-top', el('h2', 'dp-title', 'TECHNIQUE WORKBENCH'), el('div', 'dp-sub dp-grow', 'One to five runes make a technique. A Form opens a stage; every rune after it bends that stage. Read left to right.'), button('[B] Close', () => { RV.bench = false; }, { id: 'bench:close' })));
    const cols = el('div', 'rn-cols');

    // ---- the four techniques, and the weapon's own
    const left = el('div', 'rn-left');
    left.append(el('div', 'dp-head', 'YOUR TECHNIQUES'));
    for (let i = 0; i < SKILL_SLOTS; i++) {
      const rs = b.skills[i] ?? [], row = el('div', `rn-skill${i === slot ? ' dp-on' : ''}`, el('div', '', el('b', '', `[${i + 1}] `), skillName(rs)), el('div', 'rn-mini', ...rs.map((r) => glyph(r))));
      row.dataset.id = `bench:skill:${i}`; row.tabIndex = 0;
      row.addEventListener('click', () => { RV.slot = i; });
      left.append(row);
    }
    const wrow = el('div', `rn-skill${own ? ' dp-on' : ''}`, el('div', '', el('b', '', wskill ? '[R] ' : '[LMB] '), weaponName(b.weapon)), el('div', 'rn-mini', ...b.weapon.runes.map((r) => glyph(r))));
    wrow.dataset.id = 'bench:skill:weapon'; wrow.tabIndex = 0;
    wrow.addEventListener('click', () => { RV.slot = SKILL_SLOTS; });
    left.append(el('div', 'dp-head rn-h2', 'YOUR WEAPON'), wrow);
    left.append(el('div', 'dp-grow'));
    left.append(button('Load Starter Presets', () => { m.actions.push({ type: 'rune', op: 'presets' }); }, { id: 'bench:presets' }));
    left.append(button('Empty this technique', () => set([]), { id: 'bench:clear', off: own || !runes.length, quiet: true }));
    cols.append(left);

    // ---- the five slots, and the forty runes
    const mid = el('div', 'rn-mid');
    const slots = el('div', 'rn-slots');
    for (let i = 0; i < RUNE_SLOTS; i++) {
      const id = runes[i], d = id ? RUNES[id] : null;
      const s = el('div', `rn-slot${d ? ' rn-full' : ''}`, el('span', 'rn-n', String(i + 1)), d ? el('span', 'rn-big', d.glyph) : el('span', 'rn-empty', own ? '' : '+'), el('span', 'rn-name', d ? plain(d.name) : own ? '' : 'empty'));
      s.dataset.id = `bench:slot:${i}`;
      if (d) { s.style.color = css(d.color); s.title = own ? d.about : 'Click to take it out. Drag it to another slot to move it.'; }
      if (!own) {
        if (d) { s.draggable = true; s.addEventListener('dragstart', (ev) => { ev.dataTransfer?.setData('text/plain', `slot:${i}`); }); s.addEventListener('click', () => set(runes.filter((_, j) => j !== i))); }
        s.addEventListener('dragover', (ev) => { ev.preventDefault(); s.classList.add('rn-over'); });
        s.addEventListener('dragleave', () => s.classList.remove('rn-over'));
        s.addEventListener('drop', (ev) => {
          ev.preventDefault();
          const what = ev.dataTransfer?.getData('text/plain') ?? '', next = [...runes];
          if (what.startsWith('rune:')) { const r = what.slice(5); if (i < next.length) next[i] = r; else next.push(r); }
          else if (what.startsWith('slot:')) { const from = Number(what.slice(5)); if (from === i || !next[from]) return; const [x] = next.splice(from, 1); next.splice(Math.min(i, next.length), 0, x); }
          else return;
          set(next);
        });
      }
      slots.append(s);
      if (i < RUNE_SLOTS - 1) slots.append(el('span', 'rn-arrow', '›'));
    }
    mid.append(slots);
    if (own) mid.append(el('div', 'rn-sum rn-note', b.weapon.runes.length === 0 ? 'A plain weapon. Roll runes onto one at the Weapon Rack.' : b.weapon.runes.length === 1 ? `One rune: every plain strike (LMB) carries ${plain(RUNES[b.weapon.runes[0]].name)}.` : 'Two or three runes: they are a Weapon Skill of their own, on [R]. It is changed at the Weapon Rack, not here.'));
    const tabs = el('div', 'rn-tabs');
    for (const t of RUNE_TABS) { const tb = button(t.name, () => { RV.tab = t.id; }, { id: `bench:tab:${t.id}` }); tb.classList.add('rn-tab'); if (t.id === RV.tab) tb.classList.add('dp-on'); tabs.append(tb); }
    tabs.append(el('span', 'rn-tabnote dp-grow', RUNE_TABS.find((t) => t.id === RV.tab)?.about ?? ''));
    mid.append(tabs);
    const grid = el('div', 'rn-grid');
    for (const d of Object.values(RUNES).filter((r: RuneDef) => r.tab === RV.tab)) {
      const bt = beats(d.id);
      const tile = el('div', 'rn-tile', el('div', 'rn-h', el('span', 'rn-big', d.glyph), el('span', 'rn-name', plain(d.name))), el('div', 'rn-about', d.about), el('div', 'rn-beats', bt.length ? `⚔ beats ${bt.map((x) => RUNES[x].short).join(' / ')}` : ''));
      tile.dataset.id = `bench:rune:${d.id}`; tile.tabIndex = 0; tile.style.color = css(d.color);
      if (!own) {
        tile.draggable = true;
        tile.addEventListener('dragstart', (ev) => { ev.dataTransfer?.setData('text/plain', `rune:${d.id}`); });
        tile.addEventListener('click', () => { if (runes.length < RUNE_SLOTS) set([...runes, d.id]); });
      }
      hoverCard(tile, () => [el('div', '', el('b', '', `${d.glyph}  ${d.name}`)), el('div', '', d.about), el('div', 'dp-dim', `Strain +${d.strain}${d.strainMult ? `, then × ${d.strainMult}` : ''}  ·  Rest +${d.cool}s${d.coolMult ? `, then × ${d.coolMult}` : ''}`), bt.length ? el('div', 'dp-gold', `⚔ COUNTERS: ${bt.map((x) => plain(RUNES[x].name)).join(', ')}`) : null]);
      grid.append(tile);
    }
    mid.append(grid);
    cols.append(mid);

    // ---- what the row does
    const right = el('div', 'rn-right dp-scroll');
    right.dataset.scroll = 'bench:stats';
    if (own) {
      right.append(el('div', 'dp-head', 'PLAIN STRIKE  ·  LMB'), ...statsOf(m, compileM1(b.weapon, false), [], `${weaponDef(b.weapon).about} The third of a string lands harder.`));
      if (wskill) right.append(el('div', 'dp-rule'), el('div', 'dp-head', 'WEAPON SKILL  ·  R'), ...statsOf(m, wskill, b.weapon.runes, ''));
    } else {
      const t = compile(runes, weaponDef(b.weapon).form);
      right.append(el('div', 'rn-title', runes.length ? skillName(runes) : 'An empty technique'));
      right.append(...statsOf(m, t, runes, !runes.length ? 'Pick a Form first: a Slash, a Beam, a Nova...' : !runes.some((r) => RUNES[r].tab === 'form') ? `No Form in it: it goes out in the shape of the weapon in your hand (${plain(RUNES[weaponDef(b.weapon).form]?.name ?? RUNES[DEFAULT_FORM].name)}).` : ''));
    }
    cols.append(right);
    box.append(cols);
    root.append(box);
  });
}
