// A MARKET'S BOARD AND COUNTER (Phase 2 of the overworld, pieces 2 and 3; the rules are src/sim/market.ts). The board
// on a settlement's square, in three tabs:
//   GOODS       the four goods, what each costs here today and why, what is on the shelf, the counter to buy and sell;
//   WARES       what else the market sells (hemp cloth; what has come down from the Tower: src/sim/climb.ts), and
//               what else in your pack it buys (materials by their purity, fruit, things made of goods);
//   SELL GEAR   spare weapons, what you wear and loose parts: for gems out of the purse, or traded straight for a good.
// It only draws and asks: every number comes from the rules. This is where prices are read (the owner's rule C: in
// the world, not on the HUD).

import { ECON, GOOD_THING, MARKET } from '../../data/economy';
import { GOODS, GOOD_NAMES, type Good } from '../../data/overworld';
import { PARTIES } from '../../data/parties';
import { RARITIES } from '../../data/rarities';
import { THINGS } from '../../data/recipes';
import { itemName } from '../../sim/gear';
import { partTitle } from '../../sim/partnames';
import { barterDeal, boardOf, boardWhy, buyDeal, canSellLoot, counterAt, hasMarket, heardRows, isMaterial, landsHeard, lootAt, lootOf, materialWords, newsDue, packCount, packRoom, packWares, purityCap, purityOf, purseLeft, purseOf, roomFor, sellDeal, serviceAt, wareDeal, wareOf, waresOf, type LootRef } from '../../sim/sim';
import type { Action, Item, LoosePart } from '../../sim/types';
import { css, type ListState } from '../ui';
import { rarCol, type MenuHost } from './host';
import { menuPanel } from './panel';

const COLORS: Record<Good, number> = { food: 0xe8d06a, ore: 0xd88a6a, wood: 0xc8945a, lux: 0x5ad8a0 };
/** A sum of gems as the board shows it: whole from ten up, to one place below. */
const gems = (n: number): string => (n >= 10 ? String(Math.round(n)) : (Math.round(n * 10) / 10).toFixed(1));
const times = (m: number): string => `x${m.toFixed(2)}`;
const pct = (x: number): string => `${Math.round(x * 100)}%`;

const TABS = ['GOODS', 'WARES', 'SELL GEAR', 'WORD OF THE ROADS'];
const WORD = 3; // (the one tab a plain trade board has beside its goods)
// what the screen remembers between frames (the rules know nothing of it). A new journey empties it: resetMarket
let tab = 0;
let sure = ''; // what you wear, clicked once: it is sold on the second click
const sellsRows: ListState = { scroll: 0 }, packRows: ListState = { scroll: 0 }, gearRows: ListState = { scroll: 0 }, wordRows: ListState = { scroll: 0 };
export function resetMarket() { tab = 0; sure = ''; sellsRows.scroll = 0; packRows.scroll = 0; gearRows.scroll = 0; wordRows.scroll = 0; }
/** For the automated check: which tab is up; and a way to turn to one. */
export const marketState = () => ({ tab, sure });
export function setMarketTab(i: number) { if (i >= 0 && i < TABS.length) { tab = i; sure = ''; } } // (at a plain trade board the screen turns back to GOODS by itself)

/** The number keys at a board, on its first tab: 1 to 4 buy one of each good, 5 to 8 sell one. (No key sells gear: that is a click.) */
export function marketKey(_m: MenuHost, n: number): Action | null {
  if (tab !== 0) return null;
  if (n >= 1 && n <= 4) return { type: 'buyGood', g: GOODS[n - 1], n: 1 };
  if (n >= 5 && n <= 8) return { type: 'sellGood', id: GOOD_THING[GOODS[n - 5]], n: 1 };
  return null;
}

const isLoose = (x: Item | LoosePart): x is LoosePart => !('durability' in x);
const refKey = (r: LootRef): string => (r.kind === 'worn' ? `worn:${r.slot}` : `${r.kind}:${r.i}`);

export function drawMarketMenu(m: MenuHost) {
  const u = m.hud, w = m.world, o = w.overworld, p = m.me, s = counterAt(w);
  if (!s) return;
  const PW = 1080, ROW = 96, PH = 236 + GOODS.length * ROW, gold = 0xffd27a, TOP = 124;
  // a plain village's board trades the four goods only: wares of the Tower and gear are a market's (the owner, archive N138)
  const full = hasMarket(s);
  if (!full && tab !== WORD) { tab = 0; sure = ''; }
  const { X, Y } = menuPanel(m, `THE ${full ? 'MARKET' : 'TRADE BOARD'} OF ${s.name.toUpperCase()}`, gold, PW, PH);
  const purse = purseLeft(o, s);
  u.fit(X + 40, Y + 58, `You have ${p.gems} gems`, 13, '#ffd23e', 300, 0, 0.5);
  const it = full ? 'This market' : 'This board';
  u.fit(X + PW - 40, Y + 58, purse <= 0 ? `${it} has paid out all it can this season: it buys nothing more` : purse > purseOf(o, s) ? `${it} can pay you ${purse} gems this season: its ${purseOf(o, s)}, and what you spent here` : `${it} can still pay you ${purse} gems this season (of ${purseOf(o, s)})`, 13, purse > 0 ? '#c8b8e0' : '#ff8a7a', PW - 420, 1, 0.5);
  const shown = full ? [0, 1, 2, WORD] : [0, WORD];
  const hit = u.tabs(X + 30, Y + 78, shown.map((i) => TABS[i]), shown.indexOf(tab), gold, full ? 140 : 190, 32, full ? 12 : 14);
  if (hit >= 0) { tab = shown[hit]; sure = ''; }
  if (!full) u.fit(X + 426, Y + 94, 'Wares and gear: at a MARKET.', 12, '#a8a0b8', 200, 0, 0.5, 9);
  // what this place has heard of the climb (it decides what has come down from the Tower, and how deep the purse is)
  const heard = landsHeard(o, s), due = newsDue(o, s);
  u.fit(X + PW - 40, Y + 94, `${heard === 0 ? 'No land of the Tower has been cleared that this place has heard of' : `This place has heard of ${heard} cleared land${heard > 1 ? 's' : ''} of the Tower`}${due !== null ? ` · news of another is on the road: ${Math.max(1, Math.ceil(due - o.day))} day${Math.ceil(due - o.day) > 1 ? 's' : ''}` : ''}`, 12, heard > 0 || due !== null ? '#9af0a0' : '#a8a0b8', PW - 680, 1, 0.5, 9);
  const FY = Y + TOP + 4 + GOODS.length * ROW; // the foot: three lines of words

  if (tab === 0) {
    boardOf(o, s).forEach((r, i) => {
      const y = Y + TOP + i * ROW, col = COLORS[r.g], thing = THINGS[r.thing]?.name ?? r.thing, have = packCount(p, r.thing), room = packRoom(p, r.g);
      u.rect(X + 30, y, PW - 60, ROW - 8, 0x1c1426); u.frame(X + 30, y, PW - 60, ROW - 8, col, 2, 0.6);
      // the good, and what you carry of it
      u.image(X + 58, y + 26, `res_${r.thing}`, 3);
      u.text(X + 84, y + 16, GOOD_NAMES[r.g].toUpperCase(), 16, css(col), 0, 0.5);
      u.fit(X + 84, y + 36, `${thing} · you carry ${have}`, 11, '#c8b8e0', 196, 0, 0.5, 8);
      // what it costs here today, against the usual
      const mark = r.mult >= ECON.dear ? 'HIGH' : r.mult <= ECON.cheap ? 'CHEAP' : ''; // ('HIGH', not 'DEAR': the owner, archive N136)
      u.text(X + 290, y + 16, `${gems(r.price)} gems a unit`, 15, mark === 'HIGH' ? '#ff8a7a' : mark === 'CHEAP' ? '#7fe0a0' : '#ffffff', 0, 0.5);
      u.fit(X + 290, y + 36, `${mark ? `${mark}: ` : ''}${r.mult.toFixed(1)} times the usual ${gems(ECON.base[r.g])}`, 11, '#c8b8e0', 200, 0, 0.5);
      u.fit(X + 510, y + 16, r.far ? 'The shelf is empty' : `On the shelf: ${r.shelf}${r.open > r.shelf ? ` of ${r.open}` : ''}`, 12, r.far ? '#ff8a7a' : '#e8e0f0', 180, 0, 0.5);
      u.fit(X + 510, y + 36, r.far ? 'more comes from afar, for more' : 'every one you buy costs more', 11, '#a8a0b8', 180, 0, 0.5);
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
    u.fit(640, FY + 6, `What else costs here today: the healer and a bed ${times(serviceAt(o, s, 'heal'))} (food) · the blacksmith and a shop's weapons ${times(serviceAt(o, s, 'smith'))} (ore) · robes, boots and spare qi ${times(serviceAt(o, s, 'worn'))} (luxuries)`, 12, '#e8e0f0', PW - 80, 0.5, 0.5, 9);
    u.fit(640, FY + 30, `Every one you buy costs more than the last, and every one you sell pays less. A stack in your pack holds ${MARKET.stack}.`, 12, '#a8a0b8', PW - 80, 0.5, 0.5, 9);
    u.fit(640, FY + 50, 'What you buy leaves this place and what you sell stays in it: its prices follow when the season turns.', 12, '#a8a0b8', PW - 80, 0.5, 0.5, 9);
    return;
  }

  const LH = GOODS.length * ROW - 40, LY = Y + TOP + 26; // the lists of the other tabs

  if (tab === WORD) {
    // WORD OF THE ROADS (Phase 3, piece 2): what this place has heard of prices elsewhere, and how old the word is.
    // It is what its own traders load their carts by (src/sim/parties.ts)
    const rows = heardRows(o, s), LX = X + 30, LW = PW - 60;
    u.text(LX, Y + TOP + 8, 'WHAT THIS PLACE HAS HEARD OF PRICES ELSEWHERE, IN GEMS A UNIT', 13, css(gold), 0, 0.5);
    if (!rows.length) u.fit(640, LY + LH / 2, 'No word of prices elsewhere has come to this place yet.', 15, '#c8c0d8', LW - 40, 0.5, 0.5);
    u.list(LX, LY, LW, LH, 44, rows.length, wordRows, (i, x, y, w2) => {
      const r = rows[i], old = r.days > PARTIES.caravan.fresh;
      u.rect(x, y, w2, 40, 0x1c1426); u.frame(x, y, w2, 40, 0x8a7aa0, 1, 0.5);
      u.fit(x + 12, y + 20, r.name, 14, '#ffffff', 216, 0, 0.5);
      GOODS.forEach((g, k) => {
        const mark = r.mult[k] >= ECON.dear ? 'HIGH' : r.mult[k] <= ECON.cheap ? 'CHEAP' : '';
        u.fit(x + 240 + k * 150, y + 20, `${GOOD_NAMES[g]} ${gems(ECON.base[g] * r.mult[k])}${mark ? ` ${mark}` : ''}`, 12, mark === 'HIGH' ? '#ff8a7a' : mark === 'CHEAP' ? '#7fe0a0' : '#e8e0f0', 142, 0, 0.5, 9);
      });
      u.fit(x + w2 - 12, y + 20, r.days < 1 ? 'word of today' : `${r.days} day${r.days === 1 ? '' : 's'} old`, 12, old ? '#8a8298' : '#c8b8e0', 150, 1, 0.5, 9);
    });
    u.fit(640, FY + 6, 'Whoever travels the roads brings word of the prices where they have been.', 12, '#e8e0f0', PW - 80, 0.5, 0.5, 9);
    u.fit(640, FY + 30, `Word older than ${PARTIES.caravan.fresh} days is trusted less with every day: prices move when the season turns.`, 12, '#a8a0b8', PW - 80, 0.5, 0.5, 9);
    u.fit(640, FY + 50, 'This place loads its own carts by this word.', 12, '#a8a0b8', PW - 80, 0.5, 0.5, 9);
    return;
  }
  /** What a thing is, in a few words: a material by its purity, a fruit, a thing made of goods. */
  const about = (id: string, purity: number): string => {
    const words = materialWords(id);
    if (words) return `${words} · ${pct(purity)} pure: forges up to ${RARITIES[purityCap(purity)].name}`;
    const ware = wareOf(id);
    return ware ? `${GOOD_NAMES[ware.g].toLowerCase()}${ware.units > 1 ? `, worth ${ware.units} units` : ''}` : '';
  };

  if (tab === 1) {
    const CW = (PW - 80) / 2, LX = X + 30, RX = X + 50 + CW;
    // ---- left: what else the market sells
    const sells = waresOf(o, s, w.run.order);
    u.text(LX, Y + TOP + 8, 'THIS MARKET ALSO SELLS', 13, css(gold), 0, 0.5);
    u.list(LX, LY, CW, LH, 48, sells.length, sellsRows, (i, x, y, w2) => {
      const r = sells[i], def = THINGS[r.id], ware = wareOf(r.id, r.purity), room = roomFor(p, r.id), col = ware ? COLORS[ware.g] : gold;
      const one = wareDeal(o, s, r, 1), b1 = wareDeal(o, s, r, 1, p.gems, room), b5 = wareDeal(o, s, r, 5, p.gems, room);
      u.rect(x, y, w2, 44, 0x1c1426); u.frame(x, y, w2, 44, col, 1, 0.5);
      u.image(x + 20, y + 22, `res_${r.id}`, 2);
      u.fit(x + 42, y + 13, `${def?.name ?? r.id}  ·  ${r.tower ? `${r.left} left this season` : `off the shelf of ${GOOD_NAMES[ware?.g ?? 'lux'].toLowerCase()}`}`, 13, r.tower && r.left < 1 ? '#8a7aa0' : '#ffffff', w2 - 42 - 176, 0, 0.5);
      u.fit(x + 42, y + 31, `${about(r.id, r.purity)}${r.tower && !isMaterial(r.id) ? ' · a fruit of the Tower' : ''}`, 10, '#c8b8e0', w2 - 42 - 176, 0, 0.5, 8);
      const bx = x + w2 - 170;
      if (u.button(bx, y + 4, 82, 36, '', b1.n > 0, col)) m.actions.push({ type: 'buyWare', id: r.id, n: 1 });
      u.text(bx + 41, y + 14, 'BUY 1', 11, b1.n > 0 ? '#ffffff' : '#777788', 0.5, 0.5);
      u.fit(bx + 41, y + 29, room < 1 ? 'pack full' : one.n > 0 ? `${one.gems} gems` : 'none left', 10, b1.n > 0 ? '#ffd23e' : '#8a6a6a', 76, 0.5, 0.5, 8);
      if (u.button(bx + 86, y + 4, 82, 36, '', b5.n > 1, col)) m.actions.push({ type: 'buyWare', id: r.id, n: 5 });
      u.text(bx + 127, y + 14, `BUY ${b5.n > 1 ? b5.n : 5}`, 11, b5.n > 1 ? '#ffffff' : '#777788', 0.5, 0.5);
      u.fit(bx + 127, y + 29, b5.n > 1 ? `${b5.gems} gems` : '-', 10, b5.n > 1 ? '#ffd23e' : '#8a6a6a', 76, 0.5, 0.5, 8);
    });
    // ---- right: what else in your pack it buys
    const mine = packWares(p);
    u.text(RX, Y + TOP + 8, 'FROM YOUR PACK IT BUYS', 13, css(gold), 0, 0.5);
    if (!mine.length) u.wrapped(RX + 10, LY + 20, CW - 20, 'Nothing else you carry is of use to a market. It buys the materials of the Tower (the purer, the higher the price), a land\'s fruit, iron ingots, pine resin and hemp cloth.', 12, '#a8a0b8');
    u.list(RX, LY, CW, LH, 48, mine.length, packRows, (i, x, y, w2) => {
      const { id, n } = mine[i], def = THINGS[id], purity = purityOf(p, id), ware = wareOf(id, purity), col = ware ? COLORS[ware.g] : gold;
      const s1 = sellDeal(o, s, id, 1, purity), sAll = sellDeal(o, s, id, n, purity);
      u.rect(x, y, w2, 44, 0x1c1426); u.frame(x, y, w2, 44, col, 1, 0.5);
      u.image(x + 20, y + 22, `res_${id}`, 2);
      u.fit(x + 42, y + 13, `${def?.name ?? id}  x${n}`, 13, '#ffffff', w2 - 42 - 176, 0, 0.5);
      u.fit(x + 42, y + 31, about(id, purity), 10, '#c8b8e0', w2 - 42 - 176, 0, 0.5, 8);
      const bx = x + w2 - 170;
      if (u.button(bx, y + 4, 82, 36, '', s1.n > 0, col)) m.actions.push({ type: 'sellGood', id, n: 1 });
      u.text(bx + 41, y + 14, 'SELL 1', 11, s1.n > 0 ? '#ffffff' : '#777788', 0.5, 0.5);
      u.fit(bx + 41, y + 29, s1.n > 0 ? `${s1.gems} gems` : 'no purse', 10, s1.n > 0 ? '#7fe0a0' : '#8a6a6a', 76, 0.5, 0.5, 8);
      if (u.button(bx + 86, y + 4, 82, 36, '', sAll.n > 1, col)) m.actions.push({ type: 'sellGood', id, n });
      u.text(bx + 127, y + 14, sAll.n > 1 ? `SELL ${sAll.n}` : 'SELL ALL', 11, sAll.n > 1 ? '#ffffff' : '#777788', 0.5, 0.5);
      u.fit(bx + 127, y + 29, sAll.n > 1 ? `${sAll.gems} gems` : '-', 10, sAll.n > 1 ? '#7fe0a0' : '#8a6a6a', 76, 0.5, 0.5, 8);
    });
    u.fit(640, FY + 6, 'When a land of the Tower is cleared, its materials and its fruit come down to the markets: a capital hears of it at once, a city a season later, a town two, a village three.', 12, '#e8e0f0', PW - 80, 0.5, 0.5, 9);
    u.fit(640, FY + 30, 'A market pays for a material of the Tower by the best tier a blacksmith can forge of it. What it sells from the Tower is as pure as that land\'s first floor gives it.', 12, '#a8a0b8', PW - 80, 0.5, 0.5, 9);
    u.fit(640, FY + 50, 'Ironstone is smelted into ingots at any blacksmith; pinewood is boiled down to resin at your workbench. A world remembers its climb in every life lived there.', 12, '#a8a0b8', PW - 80, 0.5, 0.5, 9);
    return;
  }

  // ---- SELL GEAR
  const loot = lootOf(p), LX = X + 30, LW = PW - 60;
  u.text(LX, Y + TOP + 8, 'WHAT YOU COULD SELL HERE', 13, css(gold), 0, 0.5);
  u.fit(X + PW - 30, Y + TOP + 8, 'for gems, out of the purse  ·  or TRADE it for a good off the shelf, outside the purse', 12, '#c8b8e0', 640, 1, 0.5);
  if (!loot.length) u.text(640, LY + 120, 'You carry no spare weapon, you wear nothing, and your bag of parts is empty.', 14, '#a8a0b8', 0.5, 0.5);
  u.list(LX, LY, LW, LH, 43, loot.length, gearRows, (i, x, y, w2) => {
    const { ref, worth } = loot[i], it = lootAt(p, ref);
    if (!it) return;
    const loose = isLoose(it), key = refKey(ref), worn = ref.kind === 'worn', rar = loose ? it.part.rarity : it.rarity;
    u.rect(x, y, w2, 39, 0x1c1426); u.frame(x, y, w2, 39, rarCol(rar), 1, 0.5);
    u.text(x + 10, y + 12, ref.kind === 'spare' ? 'SPARE' : worn ? 'WORN' : 'LOOSE PART', 10, worn ? '#ffb86a' : '#a8a0b8', 0, 0.5);
    u.text(x + 10, y + 27, `worth ${worth}`, 11, '#ffd23e', 0, 0.5);
    u.fit(x + 96, y + 19, loose ? partTitle(it.part, it.baseId) : itemName(it), 13, css(rarCol(rar)), 250, 0, 0.5, 9);
    // for gems, out of the purse (what you wear: a second click)
    const can = canSellLoot(o, s, worth), armed = sure === key;
    if (u.button(x + 356, y + 4, 136, 31, '', can, armed ? 0xff5a5a : gold)) { if (worn && !armed) sure = key; else { m.actions.push({ type: 'sellLoot', ref }); sure = ''; } }
    u.fit(x + 424, y + 19, !can ? 'purse too small' : armed ? 'SURE? TAKE IT OFF' : `SELL · ${worth} gems`, 11, can ? '#ffffff' : '#777788', 128, 0.5, 0.5, 8);
    // or straight for a good
    GOODS.forEach((g, k) => {
      const b = barterDeal(o, s, worth, g, packRoom(p, g)), bx = x + 500 + k * 126, ok = b.n >= 1, arm = sure === `${key}:${g}`;
      if (u.button(bx, y + 4, 122, 31, '', ok, arm ? 0xff5a5a : COLORS[g])) { if (worn && !arm) sure = `${key}:${g}`; else { m.actions.push({ type: 'sellLoot', ref, for: g }); sure = ''; } }
      u.fit(bx + 61, y + 13, arm ? 'SURE?' : `${GOOD_NAMES[g].toUpperCase()} x${b.n}`, 11, ok ? '#ffffff' : '#777788', 114, 0.5, 0.5, 8);
      u.fit(bx + 61, y + 27, !ok ? (packRoom(p, g) < 1 ? 'pack full' : 'shelf too thin') : b.change > 0 ? `+ ${b.change} gems${b.lost > 0 ? `, ${b.lost} lost` : ''}` : b.lost > 0 ? `${b.lost} gems' worth lost` : 'even', 9, ok ? (b.lost > 0 ? '#ffb86a' : '#7fe0a0') : '#8a6a6a', 114, 0.5, 0.5, 8);
    });
  });
  u.fit(640, FY + 6, 'A market gives a third of what a shop would ask, and never a part of a price: a thing worth more than its purse has left is not bought for gems.', 12, '#e8e0f0', PW - 80, 0.5, 0.5, 9);
  u.fit(640, FY + 30, 'A trade for a good is outside the purse: the gear\'s worth in the good, off the shelf at the counter\'s prices, and the change in gems as far as the purse goes.', 12, '#a8a0b8', PW - 80, 0.5, 0.5, 9);
  u.fit(640, FY + 50, 'The weapons in your hands are not listed: move one TO PACK on the pause screen first. A purse grows with every land of the Tower this place hears was cleared.', 12, '#a8a0b8', PW - 80, 0.5, 0.5, 9);
}
