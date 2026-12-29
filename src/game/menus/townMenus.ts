// Menus of the overworld: healer, blacksmith, shop, storage, and the tower gate.
// The shop's is also used by the merchant hidden inside the tower. (The blacksmith's is in smithMenu.ts.)

import { ARTS, ROBE_STATS } from '../../data/armor';
import { TOWN } from '../../data/balance';
import { THEMES } from '../../data/floors';
import { GEAR_TUNING } from '../../data/weapons';
import { armorStats, effectiveStats, gearTraitSlots, gearTraits, isArmor, itemName } from '../../sim/gear';
import { brokenWords, mendCost, towerBars, towerLawWords, storageCap, gateFloor, healPrice, healRate, keeperName, qiPrice, segmentAt, serviceMult, shopPrice, shopStock } from '../../sim/sim';
import { type Item } from '../../sim/types';
import { css } from '../ui';
import { W, rarCol, type MenuHost } from './host';
import { itemCard, itemIcon } from './itemCard';
import { menuPanel } from './panel';

export function drawHealerMenu(m: MenuHost) {
  const u = m.hud, p = m.me;
  const broken = brokenWords(m.world), mend = mendCost(m.world), B = broken ? 62 : 0; // (BROKEN: the healer mends it too, for gems a day left. src/sim/fall.ts)
  const { X, Y } = menuPanel(m, 'HEALER', 0x7fe0a0, 520, 250 + B, `You have ${p.gems} gems`);
  const missing = p.maxHp - p.hp, cost = healPrice(m.world, p), by = serviceMult(m.world, 'heal'); // (the healer follows the price of food here)
  u.text(640, Y + 92, `HP ${Math.ceil(p.hp)} / ${p.maxHp}`, 20, '#ffffff', 0.5, 0.5);
  const label = missing <= 0 ? 'You are in perfect health' : p.gems >= cost ? `[1] Heal fully — ${cost} gems` : `[1] Heal what you can afford — ${p.gems} gems`;
  if (u.button(X + 40, Y + 120, 440, 48, label, missing > 0 && p.gems >= healRate(m.world), 0x7fe0a0)) m.actions.push({ type: 'heal' });
  if (broken) {
    if (u.button(X + 40, Y + 176, 440, 48, `[2] Mend what is broken — ${mend} gems`, p.gems >= mend, 0xff8a7a)) m.actions.push({ type: 'mend' });
    u.text(640, Y + 236, `You are BROKEN: whole again by yourself in ${broken}.`, 11, '#ff8a7a', 0.5, 0.5);
  }
  u.text(640, Y + 186 + B, by > 1.1 ? '"Food costs a lot here. So does my broth."' : by < 0.9 ? '"The harvest was kind. Sit, it costs little."' : '"Sit. Breathe. The tower will still be there."', 13, '#c8b8e0', 0.5, 0.5);
  if (Math.abs(by - 1) >= 0.05) u.text(640, Y + 208 + B, `Healing costs ${by.toFixed(2)} times the usual here today: it follows the price of food.`, 11, '#a8a0b8', 0.5, 0.5);
}

export function drawShopMenu(m: MenuHost) {
  const u = m.hud, p = m.me, w = m.world;
  const hidden = p.menu?.kind === 'merchant'; // the merchant hidden inside the tower, with a stock of their own
  const stock = hidden ? w.floor.stock : shopStock(w); // (your home's shop, or the one of the town you stand in)
  const rows = stock.length, CX = 420, PW = 760;
  // (a town's shop follows its market: said in a line of its own when it is more than a twentieth off)
  const byOre = hidden ? 1 : serviceMult(w, 'weapon'), byLux = hidden ? 1 : serviceMult(w, 'worn'), off = Math.abs(byOre - 1) >= 0.05 || Math.abs(byLux - 1) >= 0.05;
  const { X, Y } = menuPanel(m, hidden ? keeperName(w, 'merchant').toUpperCase() : 'SHOP', hidden ? THEMES[w.floor.def.theme].color : 0xffb48a, PW, 230 + (off ? 22 : 0) + Math.max(1, rows) * 50, hidden ? `You have ${p.gems} gems. "Better than anything they sell down in the town."` : `You have ${p.gems} gems`, CX);
  let hover: Item | null = null;
  if (!rows) u.text(CX, Y + 100, hidden ? 'Sold out. "Look for me on another floor."' : 'Sold out. New stock arrives when the season turns.', 14, '#c8b8e0', 0.5, 0.5);
  stock.forEach((entry, i) => {
    const y = Y + 80 + i * 50, g = entry.item;
    const cost = hidden ? entry.price : shopPrice(w, entry); // (a town's shop follows the price of ore, or of luxuries)
    if (u.button(X + 30, y, 300, 42, '', p.gems >= cost, rarCol(g.rarity))) m.actions.push({ type: 'buy', index: i });
    itemIcon(m, X + 62, y + 21, g, 2);
    u.text(X + 96, y + 21, `[${i + 1}] ${itemName(g)}`, 13, css(rarCol(g.rarity)), 0, 0.5);
    let about: string;
    if (isArmor(g)) {
      const st = armorStats(g);
      about = `${Math.round(st.armor)} armour` + (st.stat ? ` · ${ROBE_STATS[st.stat.id].desc(st.stat.value)}` : st.speed ? ` · +${Math.round(st.speed * 100)}% speed` : '') + (g.art ? ` · ${ARTS[g.art].name}` : '');
    } else {
      const st = effectiveStats(g);
      about = `${st.melee ? 'melee ' : 'ranged'}  ${st.damage.toFixed(0)} dmg${st.pellets > 1 ? ' x' + st.pellets : ''}  ·  ${gearTraits(g).length}/${gearTraitSlots(g)} traits`;
    }
    // (what it is keeps clear of its price, however much there is to say: a robe with a stat and an art ran under it. Found by the browser check, 2026-12-22)
    const price = `${cost} gems`;
    u.fit(X + 346, y + 21, about, 12, '#c8b8e0', PW - 388 - price.length * 9, 0, 0.5, 9);
    u.text(X + PW - 30, y + 21, price, 15, p.gems >= cost ? '#ffd23e' : '#ff5a5a', 1, 0.5);
    if (u.mx >= X + 30 && u.mx <= X + PW - 30 && u.my >= y && u.my <= y + 42) hover = g;
  });
  const qy = Y + 92 + Math.max(1, rows) * 50;
  const ranged = [p.weapon, p.offhand].some((g) => g && !effectiveStats(g).melee);
  const qi = qiPrice(w);
  if (u.button(X + 30, qy, 300, 42, `[F] Spare qi — ${qi} gems`, ranged && p.gems >= qi, 0x4ad8ff)) m.actions.push({ type: 'buyQi' });
  u.text(X + 346, qy + 21, `${TOWN.qiCharges} full charges for each ranged weapon you carry`, 12, '#c8b8e0', 0, 0.5);
  u.text(CX, qy + 68, hidden ? 'What you buy goes straight into your hands, or onto you. What it replaces is left at your feet:\npress E on it to swap back. Point at anything to see all about it.' : 'A weapon goes into a free slot, or to storage if both are full. A robe or boots are put on,\nand what you were wearing goes to storage. Point at anything to see all about it.', 12, '#c8b8e0', 0.5, 0.5);
  if (off) u.fit(CX, qy + 108, `Here today weapons cost x${byOre.toFixed(2)} (the price of ore) and robes, boots and qi x${byLux.toFixed(2)} (luxuries): read the MARKET board.`, 12, '#ffd27a', PW - 60, 0.5, 0.5, 9);
  if (hover) itemCard(m, W - 360, 130, 340, hover, 'FOR SALE');
}

export function drawStorageMenu(m: MenuHost) {
  const u = m.hud, p = m.me, run = m.world.run;
  const CX = 420;
  // (a weapon rack in your house adds two places: src/sim/farming.ts)
  const cap = storageCap(run), shown = Math.max(cap, run.storage.length), more = Math.max(0, Math.ceil(shown / 2) - 6) * 46;
  const { X, Y } = menuPanel(m, 'STORAGE', 0xe8c890, 760, 530 + more, `${run.storage.length} / ${cap} stored. Things kept here are safe whatever happens in the tower.`, CX);
  const full = run.storage.length >= cap;
  const slots: ['weapon' | 'offhand' | 'robe' | 'boots', string][] = [['weapon', 'hands: fists'], ['offhand', 'second slot: empty'], ['robe', 'robe: none'], ['boots', 'boots: none']];
  slots.forEach(([slot, none], i) => {
    const it = p[slot];
    if (u.button(X + 40 + (i % 2) * 350, Y + 78 + Math.floor(i / 2) * 44, 330, 38, it ? `[${i + 1}] Store ${itemName(it)}` : `[${i + 1}] ${none}`, !!it && !full, 0xe8c890)) m.actions.push({ type: 'store', slot });
  });
  let hover: Item | null = null;
  for (let i = 0; i < shown; i++) {
    const x = X + 40 + (i % 2) * 350, y = Y + 184 + Math.floor(i / 2) * 46, g = run.storage[i];
    if (!g) { u.frame(x, y, 330, 38, 0x3a2a4a, 2); u.text(x + 165, y + 19, 'empty', 12, '#5a4a6a', 0.5, 0.5); continue; }
    if (u.button(x, y, 330, 38, `     ${itemName(g)}  (${Math.round(g.durability)}%)`, true, rarCol(g.rarity))) m.actions.push({ type: 'take', index: i });
    itemIcon(m, x + 30, y + 19, g, 2);
    if (u.mx >= x && u.mx <= x + 330 && u.my >= y && u.my <= y + 38) hover = g;
  }
  u.text(CX, Y + 476 + more, 'Click a stored thing to take it. A weapon swaps with the one in your hands if both slots are full;\na robe or boots swap with what you are wearing.', 12, '#c8b8e0', 0.5, 0.5);
  if (hover) itemCard(m, W - 360, 130, 340, hover, 'IN STORAGE');
}

export function drawTowerMenu(m: MenuHost) {
  const u = m.hud, w = m.world, run = w.run, n = run.order.length;
  // the Tower's law (three cultivators at a time): said at the gate, and in red to a party it bars
  const bars = towerBars(w);
  if (run.ascended) {
    // D48: a world you have ascended from. Climb any of its lands again, or go back up.
    const { X, Y } = menuPanel(m, 'THE TOWER', 0xc0b4ff, 640, 214 + n * 50, 'You have conquered this world. Its lands can be climbed again.');
    for (let i = 0; i < n; i++) {
      const seg = segmentAt(run, i);
      const at = gateFloor(run, i); // (a land you walked out of part way: back to the floor you had reached)
      if (u.button(X + 60, Y + 80 + i * 50, 520, 42, `[${i + 1}] ${seg.name}${at > 0 ? `  ·  back to floor ${at + 1}` : ''}`, true, THEMES[seg.theme].color)) m.actions.push({ type: 'enterTower', segment: i });
    }
    if (u.button(X + 60, Y + 88 + n * 50, 520, 42, '[F] Return to the Heavenly Realm', true, 0xffe89a)) m.actions.push({ type: 'toHeaven' });
    u.text(640, Y + 148 + n * 50, 'Dying here only wears your gear. Nothing more is written on the stele.', 12, '#c8b8e0', 0.5, 0.5);
    u.fit(640, Y + 172 + n * 50, bars ?? towerLawWords(), 12, bars ? '#ff9a7a' : '#9a8ab0', 600, 0.5, 0.5);
    return;
  }
  const seg = segmentAt(run, run.segmentsCleared);
  const col = THEMES[seg.theme].color;
  const { X, Y } = menuPanel(m, 'THE TOWER', 0xc0b4ff, 760, 366, `Lands conquered: ${run.segmentsCleared} of ${n}`);
  // the climb so far: the lands behind you, the one ahead, and the unknown beyond
  for (let i = 0; i < n; i++) {
    const s2 = segmentAt(run, i), done = i < run.segmentsCleared, next = i === run.segmentsCleared;
    const bw = 136, bx = 640 - (n * (bw + 6) - 6) / 2 + i * (bw + 6);
    u.rect(bx, Y + 76, bw, 26, done ? 0x16301c : next ? 0x2b1d3a : 0x1c1420);
    u.frame(bx, Y + 76, bw, 26, done ? 0x35d455 : next ? THEMES[s2.theme].color : 0x4a4a5a, 2);
    u.text(bx + bw / 2, Y + 89, done ? `✓ ${s2.name}` : next ? s2.name : '? ? ?', 10, done ? '#35d455' : next ? '#ffffff' : '#6a6a7a', 0.5, 0.5);
  }
  u.text(640, Y + 136, seg.name.toUpperCase(), 28, css(col), 0.5, 0.5);
  u.text(640, Y + 168, seg.blurb, 14, '#ffffff', 0.5, 0.5);
  const at = gateFloor(run, run.segmentsCleared);
  if (u.button(X + 120, Y + 196, 520, 50, at > 0 ? `[1] RETURN TO FLOOR ${at + 1}: ${seg.floors[at].title}` : '[1] ENTER THE TOWER', !bars, col)) m.actions.push({ type: 'enterTower' });
  u.fit(640, Y + 316, bars ?? towerLawWords(), 13, bars ? '#ff9a7a' : '#9a8ab0', 700, 0.5, 0.5);
  u.text(640, Y + 272, 'You can walk back out from the pad you arrive on, on any floor,\nand come back to the floor you reached. Time runs at half speed in the tower.', 13, '#c8b8e0', 0.5, 0.5);
}
