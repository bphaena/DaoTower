// A MARKET'S BOARD AND COUNTER (Phase 2 of the overworld, piece 2; the rules are src/sim/market.ts). The board on a
// settlement's square: the four goods, what each costs here today and why, what is on the shelf, what the market can
// still pay this season, and the counter to buy and sell at. It only draws and asks: every number comes from the
// rules. This is where prices are read (the owner's rule C: in the world, not on the HUD).

import { ECON, GOOD_THING, MARKET } from '../../data/economy';
import { GOODS, GOOD_NAMES, type Good } from '../../data/overworld';
import { THINGS } from '../../data/recipes';
import { boardOf, boardWhy, buyDeal, counterAt, packCount, packRoom, purseLeft, purseOf, sellDeal, serviceAt } from '../../sim/sim';
import type { Action } from '../../sim/types';
import { css } from '../ui';
import { type MenuHost } from './host';
import { menuPanel } from './panel';

const COLORS: Record<Good, number> = { food: 0xe8d06a, ore: 0xd88a6a, wood: 0xc8945a, lux: 0x5ad8a0 };
/** A sum of gems as the board shows it: whole from ten up, to one place below. */
const gems = (n: number): string => (n >= 10 ? String(Math.round(n)) : (Math.round(n * 10) / 10).toFixed(1));
const times = (m: number): string => `x${m.toFixed(2)}`;

/** The number keys at a board: 1 to 4 buy one of each good, 5 to 8 sell one. */
export function marketKey(_m: MenuHost, n: number): Action | null {
  if (n >= 1 && n <= 4) return { type: 'buyGood', g: GOODS[n - 1], n: 1 };
  if (n >= 5 && n <= 8) return { type: 'sellGood', id: GOOD_THING[GOODS[n - 5]], n: 1 };
  return null;
}

export function drawMarketMenu(m: MenuHost) {
  const u = m.hud, w = m.world, o = w.overworld, p = m.me, s = counterAt(w);
  if (!s) return;
  const PW = 1080, ROW = 96, PH = 196 + GOODS.length * ROW, gold = 0xffd27a;
  const { X, Y } = menuPanel(m, `THE MARKET OF ${s.name.toUpperCase()}`, gold, PW, PH);
  const purse = purseLeft(o, s), rows = boardOf(o, s);
  u.fit(X + 40, Y + 58, `You have ${p.gems} gems`, 13, '#ffd23e', 300, 0, 0.5);
  u.fit(X + PW - 40, Y + 58, purse <= 0 ? 'This market has paid out all it can this season: it buys nothing more' : purse > purseOf(o, s) ? `This market can pay you ${purse} gems this season: its ${purseOf(o, s)}, and what you spent here` : `This market can still pay you ${purse} gems this season (of ${purseOf(o, s)})`, 13, purse > 0 ? '#c8b8e0' : '#ff8a7a', PW - 420, 1, 0.5);

  rows.forEach((r, i) => {
    const y = Y + 80 + i * ROW, col = COLORS[r.g], thing = THINGS[r.thing]?.name ?? r.thing, have = packCount(p, r.thing), room = packRoom(p, r.g);
    u.rect(X + 30, y, PW - 60, ROW - 8, 0x1c1426); u.frame(X + 30, y, PW - 60, ROW - 8, col, 2, 0.6);
    // the good, and what you carry of it
    u.image(X + 58, y + 26, `res_${r.thing}`, 3);
    u.text(X + 84, y + 16, GOOD_NAMES[r.g].toUpperCase(), 16, css(col), 0, 0.5);
    u.fit(X + 84, y + 36, `${thing} · you carry ${have}`, 11, '#c8b8e0', 196, 0, 0.5, 8);
    // what it costs here today, against the usual
    const mark = r.mult >= ECON.dear ? 'DEAR' : r.mult <= ECON.cheap ? 'CHEAP' : '';
    u.text(X + 290, y + 16, `${gems(r.price)} gems a unit`, 15, mark === 'DEAR' ? '#ff8a7a' : mark === 'CHEAP' ? '#7fe0a0' : '#ffffff', 0, 0.5);
    u.fit(X + 290, y + 36, `${mark ? `${mark}: ` : ''}${r.mult.toFixed(1)} times the usual ${gems(ECON.base[r.g])}`, 11, '#c8b8e0', 200, 0, 0.5);
    u.fit(X + 510, y + 16, r.far ? 'The shelf is empty' : `On the shelf: ${r.shelf}${r.open > r.shelf ? ` of ${r.open}` : ''}`, 12, r.far ? '#ff8a7a' : '#e8e0f0', 180, 0, 0.5);
    u.fit(X + 510, y + 36, r.far ? 'more comes from afar, dearer' : 'every one you buy costs more', 11, '#a8a0b8', 180, 0, 0.5);
    // why (one line, from the place's own books)
    u.fit(X + 46, y + 68, boardWhy(o, s, r.g), 11, '#c8b8e0', PW - 92, 0, 0.5, 8);
    // the counter: buy one or ten, sell one or all
    const bx = X + PW - 376, bw = 84;
    const b1 = buyDeal(o, s, r.g, 1, p.gems, room), b10 = buyDeal(o, s, r.g, 10, p.gems, room);
    const s1 = sellDeal(o, s, r.thing, Math.min(1, have)), sAll = sellDeal(o, s, r.thing, have);
    const one = buyDeal(o, s, r.g, 1); // (what one costs, whether or not you can pay for it)
    if (u.button(bx, y + 6, bw, 46, '', b1.n > 0, col)) m.actions.push({ type: 'buyGood', g: r.g, n: 1 });
    u.text(bx + bw / 2, y + 20, `[${i + 1}] BUY 1`, 11, b1.n > 0 ? '#ffffff' : '#777788', 0.5, 0.5);
    u.text(bx + bw / 2, y + 38, room < 1 ? 'pack full' : `${one.gems} gems`, 11, b1.n > 0 ? '#ffd23e' : '#8a6a6a', 0.5, 0.5);
    if (u.button(bx + 88, y + 6, bw, 46, '', b10.n > 1, col)) m.actions.push({ type: 'buyGood', g: r.g, n: 10 });
    u.text(bx + 88 + bw / 2, y + 20, `BUY ${b10.n > 1 ? b10.n : 10}`, 11, b10.n > 1 ? '#ffffff' : '#777788', 0.5, 0.5);
    u.text(bx + 88 + bw / 2, y + 38, b10.n > 1 ? `${b10.gems} gems` : '-', 11, b10.n > 1 ? '#ffd23e' : '#8a6a6a', 0.5, 0.5);
    if (u.button(bx + 176, y + 6, bw, 46, '', s1.n > 0, col)) m.actions.push({ type: 'sellGood', id: r.thing, n: 1 });
    u.text(bx + 176 + bw / 2, y + 20, `[${i + 5}] SELL 1`, 11, s1.n > 0 ? '#ffffff' : '#777788', 0.5, 0.5);
    u.text(bx + 176 + bw / 2, y + 38, have < 1 ? 'none' : s1.n > 0 ? `${s1.gems} gems` : 'no purse', 11, s1.n > 0 ? '#7fe0a0' : '#8a6a6a', 0.5, 0.5);
    if (u.button(bx + 264, y + 6, bw, 46, '', sAll.n > 1, col)) m.actions.push({ type: 'sellGood', id: r.thing, n: have });
    u.text(bx + 264 + bw / 2, y + 20, sAll.n > 1 ? `SELL ${sAll.n}` : 'SELL ALL', 11, sAll.n > 1 ? '#ffffff' : '#777788', 0.5, 0.5);
    u.text(bx + 264 + bw / 2, y + 38, sAll.n > 1 ? `${sAll.gems} gems` : '-', 11, sAll.n > 1 ? '#7fe0a0' : '#8a6a6a', 0.5, 0.5);
  });

  // what else follows these prices in this place
  const y = Y + 84 + GOODS.length * ROW;
  u.fit(640, y + 6, `What else costs here today: the healer and a bed ${times(serviceAt(o, s, 'heal'))} (food) · the blacksmith and a shop's weapons ${times(serviceAt(o, s, 'smith'))} (ore) · robes, boots and spare qi ${times(serviceAt(o, s, 'worn'))} (luxuries)`, 12, '#e8e0f0', PW - 80, 0.5, 0.5, 9);
  u.fit(640, y + 30, `Every one you buy costs more than the last, and every one you sell pays less. A stack in your pack holds ${MARKET.stack}.`, 12, '#a8a0b8', PW - 80, 0.5, 0.5, 9);
  u.fit(640, y + 50, 'What you buy leaves this place and what you sell stays in it: its prices follow when the season turns.', 12, '#a8a0b8', PW - 80, 0.5, 0.5, 9);
}
