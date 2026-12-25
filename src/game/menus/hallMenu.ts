// A TOWN HALL'S LEDGER (Phase 2 of the overworld, piece 5; the rules are src/sim/buildings.ts). E at a settlement's
// Town Hall, in three tabs:
//   LEDGER      what stands in each building slot: yours (and what waits in it), for sale (and what it would bring),
//               or the place's own; the ruins of what fell with a tier; the free slots;
//   BUILD       raise one of the five buildings you can own in a free slot, out of your pack and your purse;
//   YOUR STALL  at a market stall of your own: leave goods to be sold while you are away, take the gems.
// A fallen Town Hall shows one thing only: what raising it again takes. It only draws and asks: every number comes
// from the rules.

import { DEEDS, DEED_PERKS } from '../../data/buildings';
import { GOODS_OF, MARKET } from '../../data/economy';
import { BUILDINGS, GOODS, GOOD_NAMES, RULES, TIERS, TIER_MAX, type BuildingId, type Good } from '../../data/overworld';
import { THINGS } from '../../data/recipes';
import { bringsOf, buildBlock, buildCost, canLeave, dateWords, deedPrice, freeSlots, hallAt, hallCost, holdings, ownedSlot, packCount, purseLeft, saleOf, stallStock, unitsCarried, waiting, worthHere } from '../../sim/sim';
import type { Action } from '../../sim/types';
import { css, type ListState } from '../ui';
import type { MenuHost } from './host';
import { menuPanel } from './panel';

const COLORS: Record<Good, number> = { food: 0xe8d06a, ore: 0xd88a6a, wood: 0xc8945a, lux: 0x5ad8a0 };
const GOLD = 0xe8c070, MINE = 0x7fe0a0;
const TABS = ['LEDGER', 'BUILD', 'YOUR STALL'];
// what the screen remembers between frames (the rules know nothing of it). A new journey empties it: resetHall
let tab = 0;
const slotRows: ListState = { scroll: 0 }, packRows: ListState = { scroll: 0 }, stockRows: ListState = { scroll: 0 };
export function resetHall() { tab = 0; slotRows.scroll = 0; packRows.scroll = 0; stockRows.scroll = 0; }
/** For the automated check: which tab is up; and a way to turn to one. */
export const hallState = () => ({ tab });
export function setHallTab(i: number) { if (i >= 0 && i < TABS.length) tab = i; }

const amt = (n: number): string => (n >= 10 ? String(Math.round(n)) : (Math.round(n * 10) / 10).toFixed(1));
const cap = (s: string): string => (s ? s[0].toUpperCase() + s.slice(1) : s);
/** So much of each good, in words: "12 ore, 3 wood". */
const goodsWords = (goods: Partial<Record<Good, number>>, round = false): string => GOODS.filter((g) => (goods[g] ?? 0) > 0).map((g) => `${round ? Math.floor(goods[g]!) : amt(goods[g]!)} ${GOOD_NAMES[g].toLowerCase()}`).join(', ');

/** The number keys at a Town Hall. Fallen: 1 and 2 give wood and ore, 3 raises it, 4 collects. Standing, on the ledger: 1 collects all that waits. */
export function hallKey(m: MenuHost, n: number): Action | null {
  const s = hallAt(m.world);
  if (!s) return null;
  if (!s.hall) return n === 1 ? { type: 'give', g: 'wood' } : n === 2 ? { type: 'give', g: 'ore' } : n === 3 ? { type: 'raise' } : n === 4 ? { type: 'collect' } : null;
  return tab === 0 && n === 1 ? { type: 'collect' } : null;
}

export function drawHallMenu(m: MenuHost) {
  const u = m.hud, w = m.world, o = w.overworld, p = m.me, s = hallAt(w);
  if (!s) return;
  const PW = 1080, PH = 620, TOP = 124;
  const { X, Y } = menuPanel(m, `THE TOWN HALL OF ${s.name.toUpperCase()}`, GOLD, PW, PH);
  const FY = Y + 512, mine = Object.values(s.deeds ?? {}), waits = mine.some((d) => waiting(d).any), all = holdings(o);
  u.fit(X + 40, Y + 58, `You have ${p.gems} gems`, 13, '#ffd23e', 300, 0, 0.5);
  u.fit(X + PW - 40, Y + 58, `${cap(TIERS[s.tier].name)} of about ${Math.round(s.people)} people  ·  ${TIERS[s.tier].slots} building slots, ${freeSlots(s)} free  ·  yours in this world: ${all.length} building${all.length === 1 ? '' : 's'}`, 13, '#c8b8e0', PW - 420, 1, 0.5);

  // ---- a fallen Town Hall: what raising it takes, and nothing else
  if (!s.hall) {
    const cost = hallCost(s), wood = unitsCarried(p, 'wood'), ore = unitsCarried(p, 'ore'), ready = s.stores.wood >= cost.wood && s.stores.ore >= cost.ore;
    u.text(640, Y + 110, 'ITS TOWN HALL LIES IN RUINS', 18, '#ff9a7a', 0.5, 0.5);
    u.fit(640, Y + 142, 'Until it stands again its ledger is closed: nothing is bought or built here.', 13, '#e8e0f0', PW - 80, 0.5, 0.5);
    u.fit(640, Y + 186, `Raising it takes ${cost.wood} wood and ${cost.ore} ore, out of the stores of ${s.name}.`, 15, '#ffffff', PW - 80, 0.5, 0.5);
    u.fit(640, Y + 212, `It holds ${Math.floor(s.stores.wood)} wood and ${Math.floor(s.stores.ore)} ore${ready ? ': enough.' : `: it lacks ${Math.max(0, Math.ceil(cost.wood - s.stores.wood))} wood and ${Math.max(0, Math.ceil(cost.ore - s.stores.ore))} ore.`}`, 14, ready ? '#7fe0a0' : '#ffb86a', PW - 80, 0.5, 0.5);
    if (u.button(X + 140, Y + 250, 390, 44, `[1] GIVE YOUR WOOD  (you carry ${wood})`, wood > 0, COLORS.wood)) m.actions.push({ type: 'give', g: 'wood' });
    if (u.button(X + 550, Y + 250, 390, 44, `[2] GIVE YOUR ORE  (you carry ${ore})`, ore > 0, COLORS.ore)) m.actions.push({ type: 'give', g: 'ore' });
    if (u.button(X + 240, Y + 312, 600, 52, '[3] RAISE THE TOWN HALL AGAIN', ready, MINE)) m.actions.push({ type: 'raise' });
    u.fit(640, Y + 392, 'What you give is a gift to the place. Wood is Seasoned Pinewood (a jar of Pine Resin counts for 4); ore is Ironstone (an Iron Ingot counts for 3).', 12, '#c8b8e0', PW - 80, 0.5, 0.5, 9);
    u.fit(640, Y + 414, 'Left to itself the place raises its hall after a year, once it has the wood and the ore, or when its liege pays.', 12, '#a8a0b8', PW - 80, 0.5, 0.5, 9);
    u.fit(640, Y + 436, 'The world\'s history tells who raised it.', 12, '#a8a0b8', PW - 80, 0.5, 0.5, 9);
    if (u.button(X + 340, Y + 470, 400, 40, waits ? '[4] COLLECT WHAT WAITS FOR YOU HERE' : '[4] nothing waits for you here', waits, MINE)) m.actions.push({ type: 'collect' });
    return;
  }

  const hit = u.tabs(X + 30, Y + 78, TABS, tab, GOLD, 190, 32, 14);
  if (hit >= 0) tab = hit;
  const LY = Y + TOP + 44, LH = FY - LY - 8, LW = PW - 60, LX = X + 30;

  if (tab === 0) {
    if (u.button(LX, Y + TOP, 420, 34, waits ? '[1] COLLECT ALL THAT WAITS FOR YOU HERE' : '[1] nothing waits for you here', waits, MINE)) m.actions.push({ type: 'collect' });
    u.fit(X + PW - 30, Y + TOP + 17, 'A share comes with each season, and waits here: two seasons of it at most.', 12, '#a8a0b8', LW - 440, 1, 0.5, 9);
    const ruins = s.ruined ?? [], free = freeSlots(s), rows = s.buildings.length + ruins.length + (free > 0 ? 1 : 0);
    u.list(LX, LY, LW, LH, 48, rows, slotRows, (i, x, y, w2) => {
      const bw = 190, tw = w2 - 190 - bw - 16;
      if (i >= s.buildings.length) {
        // a ruin, or the free slots
        const ruin = ruins[i - s.buildings.length];
        u.rect(x, y, w2, 44, 0x1c1426); u.frame(x, y, w2, 44, 0x8a7aa0, 1, 0.5);
        if (ruin) {
          u.text(x + 12, y + 13, 'RUIN', 10, '#c89a8a', 0, 0.5);
          u.fit(x + 12, y + 30, cap(BUILDINGS[ruin].name), 14, '#c89a8a', 170, 0, 0.5);
          u.fit(x + 190, y + 22, DEEDS.forSale.includes(ruin) ? 'It fell when the place shrank. Raise it again on the BUILD tab, for half the wood and ore, once a slot is free.' : 'It fell when the place shrank. It is the place\'s own to raise again.', 11, '#c8b8e0', w2 - 200, 0, 0.5, 9);
        } else {
          u.text(x + 12, y + 22, `${free} FREE SLOT${free > 1 ? 'S' : ''}`, 14, '#7fe0a0', 0, 0.5);
          u.fit(x + 190, y + 22, 'Build in one on the BUILD tab: what you build is yours.', 12, '#c8b8e0', w2 - 200, 0, 0.5, 9);
        }
        return;
      }
      const b = s.buildings[i], state = saleOf(o, s, i), deed = s.deeds?.[i], brings = bringsOf(o, s, b), perk = DEED_PERKS[b];
      const col = state === 'yours' ? MINE : state === 'sale' ? GOLD : 0x6a5a80;
      u.rect(x, y, w2, 44, 0x1c1426); u.frame(x, y, w2, 44, col, state === 'yours' ? 2 : 1, state === 'yours' ? 0.9 : 0.5);
      u.text(x + 12, y + 13, `SLOT ${i + 1}`, 10, '#a8a0b8', 0, 0.5);
      u.fit(x + 12, y + 30, cap(BUILDINGS[b].name), 14, css(col === 0x6a5a80 ? 0xc8b8e0 : col), 170, 0, 0.5);
      const about = `about ${goodsWords(brings) || 'nothing'} a season${worthHere(o, s, brings) >= 1 ? ` (${Math.round(worthHere(o, s, brings))} gems here today)` : ''}`;
      if (state === 'yours' && deed) {
        const wt = waiting(deed), words = [goodsWords(wt.goods, true), wt.gems > 0 ? `${wt.gems} gems` : ''].filter(Boolean).join(', ');
        u.fit(x + 190, y + 13, `YOURS  ·  it brings ${about}`, 12, '#ffffff', tw, 0, 0.5, 9);
        u.fit(x + 190, y + 31, `${words ? `Waiting for you: ${words}` : 'Nothing waits yet'}  ·  ${deed.built ? 'built by you' : 'yours since'} ${dateWords(deed.since)}`, 11, words ? '#7fe0a0' : '#c8b8e0', tw, 0, 0.5, 9);
        if (u.button(x + w2 - bw - 6, y + 5, bw, 34, wt.any ? 'COLLECT' : 'nothing waits', wt.any, MINE)) m.actions.push({ type: 'collect', slot: i });
      } else if (state === 'sale') {
        const price = deedPrice(o, s, b);
        u.fit(x + 190, y + 13, `FOR SALE  ·  it would bring you ${about}`, 12, '#ffffff', tw, 0, 0.5, 9);
        u.fit(x + 190, y + 31, perk ? `And ${perk}.` : 'Its share waits here for you, season by season.', 11, '#c8b8e0', tw, 0, 0.5, 9);
        if (u.button(x + w2 - bw - 6, y + 5, bw, 34, `BUY · ${price} gems`, p.gems >= price, GOLD)) m.actions.push({ type: 'deed', slot: i });
      } else {
        u.fit(x + 190, y + 22, state === 'poor' ? 'It brings too little here to be worth a deed.' : b === 'wall' ? 'The place\'s own: its wall stands round it.' : 'The place\'s own: it is not for sale.', 12, '#a8a0b8', w2 - 200, 0, 0.5, 9);
      }
    });
    u.fit(640, FY + 6, `An owner's share is a fifth of what the building adds to what ${s.name} makes each season, less a tenth kept back for its upkeep, in the good it makes.`, 12, '#e8e0f0', PW - 80, 0.5, 0.5, 9);
    u.fit(640, FY + 30, 'A deed costs six seasons of that share at today\'s prices. It belongs to your house: the next life born into this world owns it too.', 12, '#a8a0b8', PW - 80, 0.5, 0.5, 9);
    u.fit(640, FY + 50, 'A building that falls when its place loses a tier, or with a place abandoned, is lost with its deed. A hungry place keeps all its food.', 12, '#a8a0b8', PW - 80, 0.5, 0.5, 9);
    return;
  }

  if (tab === 1) {
    const free = freeSlots(s), wood = unitsCarried(p, 'wood'), ore = unitsCarried(p, 'ore');
    u.text(LX, Y + TOP + 17, free > 0 ? `${free} FREE SLOT${free > 1 ? 'S' : ''} HERE` : 'NO FREE SLOT HERE', 14, free > 0 ? '#7fe0a0' : '#ff9a7a', 0, 0.5);
    u.fit(X + PW - 30, Y + TOP + 17, `You carry ${wood} wood and ${ore} ore, and ${p.gems} gems.`, 13, '#e8e0f0', 520, 1, 0.5);
    DEEDS.forSale.forEach((b: BuildingId, i) => {
      const y = LY + i * 66, why = buildBlock(o, s, p, b), c = buildCost(o, s, b), brings = bringsOf(o, s, b), perk = DEED_PERKS[b], g = BUILDINGS[b].good;
      const col = g ? COLORS[g] : GOLD, bw = 230, tw = LW - 200 - bw - 16;
      u.rect(LX, y, LW, 60, 0x1c1426); u.frame(LX, y, LW, 60, col, 1, 0.6);
      u.fit(LX + 14, y + 20, cap(BUILDINGS[b].name), 16, css(col), 180, 0, 0.5);
      u.fit(LX + 14, y + 42, c.ruin ? 'its ruin stands here' : g ? `makes ${GOOD_NAMES[g].toLowerCase()}` : 'trade', 11, c.ruin ? '#c89a8a' : '#a8a0b8', 180, 0, 0.5);
      u.fit(LX + 200, y + 14, `Takes ${c.wood} wood${c.ore ? ` and ${c.ore} ore` : ''} from your pack${c.ruin ? ' (half: its ruin is raised again)' : ''}, and ${c.gems} gems.`, 12, '#ffffff', tw, 0, 0.5, 9);
      u.fit(LX + 200, y + 31, b === 'market' ? `It would bring you about ${goodsWords(brings) || 'nothing yet'} a season: a share of what comes in by road.` : `It would bring you about ${goodsWords(brings) || 'nothing'} a season (${Math.round(worthHere(o, s, brings))} gems here today).`, 11, '#c8b8e0', tw, 0, 0.5, 9);
      u.fit(LX + 200, y + 47, perk ? `And ${perk}.` : 'Its share waits at this Town Hall, season by season.', 11, '#a8a0b8', tw, 0, 0.5, 9);
      if (u.button(LX + LW - bw - 8, y + 10, bw, 40, why ? cap(why) : 'BUILD IT', !why, col)) m.actions.push({ type: 'build', b });
    });
    u.fit(640, FY + 6, 'What you build is yours from the first day. It takes its wood and ore out of your pack, and in gems the rest of what its deed would cost here.', 12, '#e8e0f0', PW - 80, 0.5, 0.5, 9);
    u.fit(640, FY + 30, 'Wood is Seasoned Pinewood (a jar of Pine Resin counts for 4); ore is Ironstone (an Iron Ingot counts for 3). A market sells both at its board.', 12, '#a8a0b8', PW - 80, 0.5, 0.5, 9);
    u.fit(640, FY + 50, `A place holds at most ${RULES.mostAlike} of a kind (${RULES.mostAlikeCity} in a ${TIERS[TIER_MAX].name}) and one market. A village with a market has a market's board.`, 12, '#a8a0b8', PW - 80, 0.5, 0.5, 9);
    return;
  }

  // ---- YOUR STALL
  const slot = ownedSlot(s, 'market');
  if (slot < 0) {
    const stands = s.buildings.indexOf('market');
    u.text(640, Y + TOP + 60, 'YOU HAVE NO MARKET STALL HERE', 16, '#c8b8e0', 0.5, 0.5);
    u.wrapped(X + 190, Y + TOP + 100, PW - 380, 'At a market stall of your own you sell at the full price, with nothing taken at the counter. You can leave goods there to be sold while you are away: as each season opens they are sold as far as the market\'s purse goes, and the gems wait for you. And a share of what comes in by road each season is laid aside for you.', 13, '#e8e0f0');
    u.fit(640, Y + TOP + 220, stands >= 0 ? (saleOf(o, s, stands) === 'sale' ? `The market of ${s.name} is for sale on the LEDGER tab: ${deedPrice(o, s, 'market')} gems.` : `The market of ${s.name} is not for sale now.`) : `No market stands in ${s.name}. With a free slot you can build one on the BUILD tab.`, 14, '#ffd27a', PW - 80, 0.5, 0.5);
    return;
  }
  const deed = s.deeds![slot], stock = stallStock(s), gems = Math.floor(deed.gems ?? 0), CW = (LW - 20) / 2, RX = LX + CW + 20;
  const carried = Object.keys(GOODS_OF).filter((id) => canLeave(id) && packCount(p, id) > 0), left = Object.keys(stock).sort();
  if (u.button(LX, Y + TOP, 420, 34, gems > 0 ? `COLLECT ${gems} GEMS YOUR STALL HAS TAKEN` : 'your stall has taken no gems yet', gems > 0, MINE)) m.actions.push({ type: 'collect', slot });
  u.fit(X + PW - 30, Y + TOP + 17, `This season the market of ${s.name} can still pay ${purseLeft(o, s)} gems.`, 12, '#c8b8e0', LW - 440, 1, 0.5, 9);
  u.text(LX, LY + 8, 'IN YOUR PACK: click to leave it all here', 13, css(GOLD), 0, 0.5);
  u.text(RX, LY + 8, 'AT YOUR STALL: click to take it all back', 13, css(GOLD), 0, 0.5);
  if (!carried.length) u.wrapped(LX + 10, LY + 44, CW - 20, 'You carry no goods a stall can sell. It sells what a market\'s counter buys by the unit: grain, meat, ironstone, ingots, pinewood, resin, jade, cloth, tea.', 12, '#a8a0b8');
  if (!left.length) u.wrapped(RX + 10, LY + 44, CW - 20, 'Nothing lies at your stall.', 12, '#a8a0b8');
  const row = (id: string, n: number, x: number, y: number, w2: number, out: boolean) => {
    const col = COLORS[GOODS_OF[id].g];
    if (u.button(x, y, w2, 34, '', true, col)) m.actions.push({ type: 'stall', id, out });
    u.image(x + 20, y + 17, `res_${id}`, 2);
    u.fit(x + 42, y + 17, `${THINGS[id]?.name ?? id}  x${n}`, 13, '#ffffff', w2 - 190, 0, 0.5);
    u.fit(x + w2 - 10, y + 17, `${GOOD_NAMES[GOODS_OF[id].g].toLowerCase()}${GOODS_OF[id].units > 1 ? `, ${GOODS_OF[id].units} units each` : ''}`, 11, '#c8b8e0', 140, 1, 0.5, 9);
  };
  u.list(LX, LY + 22, CW, LH - 22, 38, carried.length, packRows, (i, x, y, w2) => row(carried[i], packCount(p, carried[i]), x, y, w2, false));
  u.list(RX, LY + 22, CW, LH - 22, 38, left.length, stockRows, (i, x, y, w2) => row(left[i], stock[left[i]], x, y, w2, true));
  u.fit(640, FY + 6, 'What lies at your stall is sold as each season opens, at the full price, as far as the market\'s purse for the new season goes. The gems wait here.', 12, '#e8e0f0', PW - 80, 0.5, 0.5, 9);
  u.fit(640, FY + 30, `A stall holds ${MARKET.stack} of each thing. What it does not sell stays for the season after. What it sells is spent from the same purse you sell from in person.`, 12, '#a8a0b8', PW - 80, 0.5, 0.5, 9);
  u.fit(640, FY + 50, 'At the board of this market you now sell at the full price yourself: nothing is taken at the counter.', 12, '#a8a0b8', PW - 80, 0.5, 0.5, 9);
}
