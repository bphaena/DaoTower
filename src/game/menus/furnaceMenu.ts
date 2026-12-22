// The Refining Furnace.

import { playSound } from '../../assets/loader';
import { ARMOR_BASES, ARMOR_TUNING, ARTS, ROBE_STATS } from '../../data/armor';
import { RARITIES } from '../../data/rarities';
import { GEAR_TUNING, STAT_LINES, TRAITS, WEAPON_BASES } from '../../data/weapons';
import { ARMOR_LINES, armorLines, armorName, armorSeals, armorStats, breakthroughChance, breakthroughChanceOf, effectiveStats, gearName, refineCost, refineCostOf, sealCount, traitPool } from '../../sim/gear';
import type { Armor, FurnaceItem, Prop } from '../../sim/types';
import { css } from '../ui';
import { rarCol, type MenuHost } from './host';
import { drawMachine } from './machineMenu';

/** Q4 — the refining furnace: pay gems to re-roll the weapon in your hands. */
export function drawFurnaceMenu(m: MenuHost, time: number, dt: number) {
  const u = m.hud, p = m.me;
  const prop = m.world.floor.props.find((q) => q.id === p.menu!.propId)!;
  const X = 320, Y = 84, PW = 640, PH = 540;
  const which: FurnaceItem = p.menu!.item ?? 'weapon';
  const busy0 = (prop.refineT ?? 0) > 0;
  // what lies in the furnace: the weapon in your hands, your robe or your boots
  const tabs = () => {
    const names: [FurnaceItem, string, boolean][] = [['weapon', 'WEAPON', !!p.weapon], ['robe', 'ROBE', !!p.robe], ['boots', 'BOOTS', !!p.boots]];
    names.forEach(([id, name, has], i) => {
      const tx = X + 24 + i * 132, ty = Y - 34, on = id === which;
      const hot = u.mx >= tx && u.mx <= tx + 124 && u.my >= ty && u.my <= ty + 30;
      u.rect(tx, ty, 124, 30, on ? 0x4a2f10 : hot ? 0x4a2f66 : 0x1c1420);
      u.frame(tx, ty, 124, 30, on ? 0xffb42e : 0x6a5a80, 2);
      u.text(tx + 62, ty + 15, name, 13, on ? '#ffb42e' : has ? '#ffffff' : '#7a6a90', 0.5, 0.5);
      if (hot && u.click && !on && !busy0) m.actions.push({ type: 'furnaceItem', item: id });
    });
  };
  // a weapon in the furnace: the slot machine, the whole screen (robes and boots keep the furnace as it was)
  if (which === 'weapon' && p.weapon) { if (!drawMachine(m, p.weapon, time, dt)) tabs(); return; } // (no tabs while the True Fire's own screen is up)
  tabs();
  if (which !== 'weapon') { drawArmorFurnace(m, prop, which === 'robe' ? p.robe : p.boots, which, time, dt); return; }
  const g = p.weapon;
  if (!g) {
    u.panel(X, Y + 150, PW, 200, 0xffb42e);
    u.text(640, Y + 190, '♨  REFINING FURNACE  ♨', 26, '#ffb42e', 0.5, 0.5);
    u.text(640, Y + 250, 'Your hands are empty.\nFists cannot be refined: they grow with your cultivation.', 16, '#ffffff', 0.5, 0.5);
    u.text(640, Y + 322, '[Q] switch weapon     [T] robe or boots     [E] close', 12, '#c8b8e0', 0.5, 0.5);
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
  u.text(640, Y + 436, hint ? hint : seals ? `${seals} sealed: price x${Math.pow(GEAR_TUNING.sealCostMult, seals).toFixed(2)}.  Sealed inscriptions and lines stay as they are.` : `Nothing sealed: refining also REPAIRS it to 100%. Click an inscription or a line to SEAL it (price x${GEAR_TUNING.sealCostMult} each, no repair).`, 12, seals ? '#5ab4ff' : '#c8b8e0', 0.5, 0.5);
  if (u.button(X + 170, Y + 452, 300, 46, busy ? 'REFINING...' : `[F] REFINE — ${cost} gems`, !busy && p.gems >= cost, 0xffb42e)) m.actions.push({ type: 'refine' });
  u.text(640, Y + 516, !busy && prop.lastBreakthrough ? '★ BREAKTHROUGH! +1 slot, better lines, higher rarity ★' : `You have ${p.gems} gems.   BREAKTHROUGH chance ${(breakthroughChance(g) * 100).toFixed(1)}%: +1 slot, +lines, +rarity.   [T] next item   [E] close`, 12, !busy && prop.lastBreakthrough ? '#2ee6d6' : '#c8b8e0', 0.5, 0.5);

  if (busy) { m.tickT -= dt; if (m.tickT <= 0) { m.tickT = 0.07; playSound(m, 'refineTick'); } }
}

/** A robe or a pair of boots in the furnace: three things to re-roll (boots have no stat). */
function drawArmorFurnace(m: MenuHost, prop: Prop, a: Armor | null, which: 'robe' | 'boots', time: number, dt: number) {
  const u = m.hud, p = m.me;
  const X = 320, Y = 84, PW = 640, PH = 540;
  if (!a) {
    u.panel(X, Y + 150, PW, 200, 0xffb42e);
    u.text(640, Y + 190, '♨  REFINING FURNACE  ♨', 26, '#ffb42e', 0.5, 0.5);
    u.text(640, Y + 250, which === 'robe' ? 'You are not wearing a robe.' : 'You are not wearing boots.', 16, '#ffffff', 0.5, 0.5);
    u.text(640, Y + 322, '[T] next     [E] close', 12, '#c8b8e0', 0.5, 0.5);
    return;
  }
  const busy = (prop.refineT ?? 0) > 0, col = rarCol(a.rarity), st = armorStats(a), base = ARMOR_BASES[a.baseId], t = ARMOR_TUNING;
  const locks = a.locks ?? [];
  u.panel(X, Y, PW, PH, busy ? [0xff7a2e, 0xffd23e, 0x2ee6d6][Math.floor(time / 90) % 3] : 0xffb42e);
  u.text(640, Y + 26, '♨  REFINING FURNACE  ♨', 26, '#ffb42e', 0.5, 0.5);
  u.rect(X + 24, Y + 52, 150, 84, 0x05030a);
  u.frame(X + 24, Y + 52, 150, 84, col, 2);
  u.image(X + 99, Y + 94, `arm_${a.baseId}`, 5, col);
  u.text(X + 190, Y + 54, armorName(a), 24, css(col));
  u.text(X + 190, Y + 86, `Worth ${RARITIES[a.rarity].gemValue} gems    Breakthroughs: ${a.breakthroughs ?? 0}`, 14, '#c8b8e0');
  u.text(X + 190, Y + 108, `Durability ${Math.round(a.durability)}%${st.broken ? '   BROKEN: half as good' : ''}`, 14, a.durability < 25 ? '#ff5a5a' : '#c8b8e0');
  u.text(X + 24, Y + 160, base.blurb, 12, '#ffffff');

  u.text(X + 24, Y + 200, 'WHAT A REFINING RE-ROLLS', 14, '#ffffff');
  const frac = (v: number) => (v - t.rollMin) / (t.rollMax - t.rollMin);
  const art = a.art ? ARTS[a.art] : null;
  const rows: Record<string, { label: string; value: string; frac: number | null; color?: string }> = {
    armor: { label: 'ARMOUR', value: `hits hurt ${Math.round(st.armor)}% less`, frac: frac(a.roll) },
    stat: { label: a.stat ? ROBE_STATS[a.stat].name.toUpperCase() : 'STAT', value: st.stat ? ROBE_STATS[st.stat.id].desc(st.stat.value) : 'none', frac: frac(a.statRoll) },
    art: { label: 'ART', value: art ? art.name : 'none', frac: null, color: art ? css(art.color) : '#7a6a90' },
  };
  armorLines(a).forEach((id, i) => {
    const r = rows[id], ly = Y + 236 + i * 46, idx = ARMOR_LINES.indexOf(id as (typeof ARMOR_LINES)[number]);
    const sealed = locks.includes(id), live = busy && !sealed;
    u.text(X + 24, ly, r.label, 14, sealed ? '#5ab4ff' : '#c8b8e0');
    if (r.frac !== null) {
      const f = live ? (Math.sin(time / 40 + i * 2) + 1) / 2 : r.frac;
      u.bar(X + 150, ly + 4, 160, 10, f, sealed ? 0x2e8ae6 : live ? 0xff7a2e : f > 0.66 ? 0x35d455 : f > 0.33 ? 0xffd23e : 0xff5a5a);
    }
    u.text(r.frac !== null ? X + 326 : X + 150, ly, live ? '? ? ?' : r.value, 14, r.color ?? '#ffffff');
    if (id === 'art' && art && !live) u.text(X + 150, ly + 20, art.desc.charAt(0).toUpperCase() + art.desc.slice(1) + '.', 11, '#c8b8e0');
    const key = ['7', '8', '9'][idx], hot = u.mx >= X + 500 && u.mx <= X + 620 && u.my >= ly - 4 && u.my <= ly + 20;
    u.rect(X + 500, ly - 3, 116, 22, sealed ? 0x16364f : hot ? 0x4a2f66 : 0x2b1d3a);
    u.frame(X + 500, ly - 3, 116, 22, sealed ? 0x2e8ae6 : 0x6a5a80, 2);
    u.text(X + 558, ly + 8, sealed ? `[${key}] SEALED` : `[${key}] seal`, 12, sealed ? '#5ab4ff' : '#ffffff', 0.5, 0.5);
    if (hot && u.click && !busy) m.actions.push({ type: 'seal', what: 'line', index: idx });
  });

  const cost = refineCostOf(a), seals = armorSeals(a);
  u.text(640, Y + 436, seals ? `${seals} sealed: price x${Math.pow(GEAR_TUNING.sealCostMult, seals).toFixed(2)}.  What is sealed stays as it is. No repair.` : `Nothing sealed: refining also REPAIRS it to 100%. Seal what you want to keep (price x${GEAR_TUNING.sealCostMult} each, no repair).`, 12, seals ? '#5ab4ff' : '#c8b8e0', 0.5, 0.5);
  if (u.button(X + 170, Y + 452, 300, 46, busy ? 'REFINING...' : `[F] REFINE — ${cost} gems`, !busy && p.gems >= cost, 0xffb42e)) m.actions.push({ type: 'refine' });
  u.text(640, Y + 516, !busy && prop.lastBreakthrough ? '★ BREAKTHROUGH! Higher rarity, nothing made worse ★' : `You have ${p.gems} gems.   BREAKTHROUGH chance ${(breakthroughChanceOf(a) * 100).toFixed(1)}%: +rarity.   [T] next item   [E] close`, 12, !busy && prop.lastBreakthrough ? '#2ee6d6' : '#c8b8e0', 0.5, 0.5);
  if (busy) { m.tickT -= dt; if (m.tickT <= 0) { m.tickT = 0.07; playSound(m, 'refineTick'); } }
}
