// The Refining Furnace.

import { playSound } from '../../assets/loader';
import { ARMOR_BASES, ARMOR_TUNING, ARTS, ROBE_STATS } from '../../data/armor';
import { RARITIES } from '../../data/rarities';
import { GEAR_TUNING } from '../../data/weapons';
import { ARMOR_LINES, armorLines, armorName, armorSeals, armorStats, breakthroughChanceOf, refineCostOf } from '../../sim/gear';
import type { Armor, FurnaceItem, Prop } from '../../sim/types';
import { css } from '../ui';
import { rarCol, type MenuHost } from './host';
import { drawMachine } from './machineMenu';

/** Q4 — the refining furnace. A weapon in it is at the slot machine (machineMenu.ts); a robe or boots is refined here: pay gems to re-roll it. */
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
  // a weapon, and your hands are empty
  u.panel(X, Y + 150, PW, 200, 0xffb42e);
  u.text(640, Y + 190, '♨  REFINING FURNACE  ♨', 26, '#ffb42e', 0.5, 0.5);
  u.text(640, Y + 250, 'Your hands are empty.\nFists cannot be refined: they grow with your cultivation.', 16, '#ffffff', 0.5, 0.5);
  u.text(640, Y + 322, '[Q] switch weapon     [T] robe or boots     [E] close', 12, '#c8b8e0', 0.5, 0.5);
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
    u.fit(r.frac !== null ? X + 326 : X + 150, ly, live ? '? ? ?' : r.value, 14, r.color ?? '#ffffff', X + 492 - (r.frac !== null ? X + 326 : X + 150)); // (it ends before the seal's box)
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
