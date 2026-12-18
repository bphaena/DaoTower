// The Refining Furnace.

import { playSound } from '../../assets/loader';
import { RARITIES } from '../../data/rarities';
import { GEAR_TUNING, STAT_LINES, TRAITS, WEAPON_BASES } from '../../data/weapons';
import { breakthroughChance, effectiveStats, gearName, refineCost, sealCount, traitPool } from '../../sim/gear';
import { css } from '../ui';
import { rarCol, type MenuHost } from './host';

/** Q4 — the refining furnace: pay gems to re-roll the weapon in your hands. */
export function drawFurnaceMenu(m: MenuHost, time: number, dt: number) {
  const u = m.hud, p = m.me;
  const prop = m.world.floor.props.find((q) => q.id === p.menu!.propId)!;
  const X = 320, Y = 84, PW = 640, PH = 540;
  const g = p.weapon;
  if (!g) {
    u.panel(X, Y + 150, PW, 200, 0xffb42e);
    u.text(640, Y + 190, '♨  REFINING FURNACE  ♨', 26, '#ffb42e', 0.5, 0.5);
    u.text(640, Y + 250, 'The furnace refines the weapon in your hands.\nFists cannot be refined: they grow with your cultivation.', 16, '#ffffff', 0.5, 0.5);
    u.text(640, Y + 322, '[Q] switch weapon     [E] close', 12, '#c8b8e0', 0.5, 0.5);
    return;
  }
  const rar = RARITIES[g.rarity], st = effectiveStats(g), base = WEAPON_BASES[g.baseId];
  const col = rarCol(g.rarity);
  const busy = (prop.refineT ?? 0) > 0;
  const elapsed = GEAR_TUNING.refineTime - (prop.refineT ?? 0);
  const toggle = (what: 'slot' | 'line', index: number) => { if (!busy) m.actions.push({ type: 'seal', what, index }); };
  const over = (x: number, y: number, w2: number, h2: number) => u.mx >= x && u.mx <= x + w2 && u.my >= y && u.my <= y + h2;
  u.panel(X, Y, PW, PH, busy ? [0xff7a2e, 0xffd23e, 0x2ee6d6][Math.floor(time / 90) % 3] : 0xffb42e);
  u.text(640, Y + 26, '♨  REFINING FURNACE  ♨', 26, '#ffb42e', 0.5, 0.5);

  const look = m.gearLook(g);
  u.rect(X + 24, Y + 52, 150, 84, 0x05030a);
  u.frame(X + 24, Y + 52, 150, 84, col, 2);
  u.image(X + 99, Y + 94, look.key, 6, look.tint);
  u.text(X + 190, Y + 54, gearName(g), 24, css(col));
  u.text(X + 190, Y + 86, `Worth ${rar.gemValue} gems    Breakthroughs: ${g.breakthroughs}`, 14, '#c8b8e0');
  u.text(X + 190, Y + 108, `Durability ${Math.round(g.durability)}%`, 14, g.durability < 25 ? '#ff5a5a' : '#c8b8e0');

  // inscriptions: one tablet per slot
  u.text(X + 24, Y + 150, 'INSCRIPTIONS', 14, '#ffffff');
  const pool = traitPool(g.baseId);
  let hint = '';
  const n = g.slots.length, rw = 92, gap = 8, x0 = 640 - (n * rw + (n - 1) * gap) / 2;
  for (let i = 0; i < n; i++) {
    const rx = x0 + i * (rw + gap), ry = Y + 174;
    const settled = !busy || !!g.lockSlots[i] || elapsed > GEAR_TUNING.refineTime * (0.35 + (0.55 * (i + 1)) / n);
    const id = !settled ? pool[Math.floor(time / 55 + i * 7) % pool.length] : busy && prop.pending ? prop.pending.slots[i] : g.slots[i];
    const sealed = !!g.lockSlots[i], hot = over(rx, ry, rw, 110);
    u.rect(rx, ry, rw, 86, sealed ? 0xd8e8f0 : 0xe8d8a8);
    u.frame(rx, ry, rw, 86, sealed ? 0x2e8ae6 : settled ? 0xb8302a : 0x8a6a1c, sealed ? 5 : 3);
    u.text(rx + rw / 2, ry + 98, sealed ? `[${i + 1}] SEALED` : `[${i + 1}] seal`, 12, sealed ? '#5ab4ff' : hot ? '#ffffff' : '#9a8aa8', 0.5, 0.5);
    if (hot && u.click) toggle('slot', i);
    if (id) {
      const t = TRAITS[id];
      u.text(rx + rw / 2, ry + 30 + (settled ? 0 : ((time / 3) % 30) - 15), t.symbol, 28, css(t.color === 0xffffff ? 0x444455 : t.color), 0.5, 0.5);
      if (settled) { u.rect(rx + 3, ry + 58, rw - 6, 22, 0x1a1024); u.text(rx + rw / 2, ry + 69, t.name, t.name.length > 9 ? 10 : 13, '#ffffff', 0.5, 0.5); }
      if (settled && hot) hint = `${t.name}: ${t.desc}`;
    } else u.text(rx + rw / 2, ry + 43, 'blank', 14, '#7a6a58', 0.5, 0.5);
  }

  // lines: one per stat
  u.text(X + 24, Y + 292, 'LINES', 14, '#ffffff');
  const labels = st.melee ? { damage: 'DAMAGE', fireRate: 'SPEED', magSize: 'REACH', reloadTime: 'FORCE' } : { damage: 'DAMAGE', fireRate: 'SPEED', magSize: 'QI CHARGE', reloadTime: 'RECHARGE' };
  const values = st.melee
    ? { damage: st.damage.toFixed(1), fireRate: `${st.fireRate.toFixed(1)}/s`, magSize: `${Math.round(st.reach)}`, reloadTime: `${Math.round(st.knockback)}` }
    : { damage: `${st.damage.toFixed(1)}${base.pellets > 1 ? ' x' + base.pellets : ''}`, fireRate: `${st.fireRate.toFixed(1)}/s`, magSize: `${st.magSize}`, reloadTime: `${st.reloadTime.toFixed(2)}s` };
  STAT_LINES.forEach((s, i) => {
    const ly = Y + 316 + i * 28;
    const sealed = g.lockLines.includes(s), live = busy && !sealed;
    const frac = live ? (Math.sin(time / 40 + i * 2) + 1) / 2 : (g.rolls[s] - GEAR_TUNING.rollMin) / (GEAR_TUNING.rollMax - GEAR_TUNING.rollMin);
    u.text(X + 24, ly, labels[s], 14, sealed ? '#5ab4ff' : '#c8b8e0');
    u.bar(X + 150, ly + 4, 250, 10, frac, sealed ? 0x2e8ae6 : live ? 0xff7a2e : frac > 0.66 ? 0x35d455 : frac > 0.33 ? 0xffd23e : 0xff5a5a);
    u.text(X + 416, ly, live ? '? ? ?' : values[s], 14, '#ffffff');
    const key = ['7', '8', '9', '0'][i], hot = over(X + 500, ly - 4, 120, 24);
    u.rect(X + 500, ly - 3, 116, 22, sealed ? 0x16364f : hot ? 0x4a2f66 : 0x2b1d3a);
    u.frame(X + 500, ly - 3, 116, 22, sealed ? 0x2e8ae6 : 0x6a5a80, 2);
    u.text(X + 558, ly + 8, sealed ? `[${key}] SEALED` : `[${key}] seal`, 12, sealed ? '#5ab4ff' : '#ffffff', 0.5, 0.5);
    if (hot && u.click) toggle('line', i);
  });

  const cost = refineCost(g), seals = sealCount(g);
  u.text(640, Y + 436, hint ? hint : seals ? `${seals} sealed: price x${Math.pow(GEAR_TUNING.sealCostMult, seals).toFixed(2)}.  Sealed inscriptions and lines stay as they are.` : `Click an inscription or a line (or press its number) to SEAL it. Each seal makes refining cost x${GEAR_TUNING.sealCostMult}.`, 12, seals ? '#5ab4ff' : '#c8b8e0', 0.5, 0.5);
  if (u.button(X + 170, Y + 452, 300, 46, busy ? 'REFINING...' : `[F] REFINE — ${cost} gems`, !busy && p.gems >= cost, 0xffb42e)) m.actions.push({ type: 'refine' });
  u.text(640, Y + 516, !busy && prop.lastBreakthrough ? '★ BREAKTHROUGH! +1 slot, better lines, higher rarity ★' : `You have ${p.gems} gems.   BREAKTHROUGH chance ${(breakthroughChance(g) * 100).toFixed(1)}%: +1 slot, +lines, +rarity.   [E] close`, 12, !busy && prop.lastBreakthrough ? '#2ee6d6' : '#c8b8e0', 0.5, 0.5);

  if (busy) { m.tickT -= dt; if (m.tickT <= 0) { m.tickT = 0.07; playSound(m, 'refineTick'); } }
}
