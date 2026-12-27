// A TOWN HALL'S LEDGER (Phase 2 of the overworld, piece 5; the rules are src/sim/buildings.ts). E at a settlement's
// Town Hall, in three tabs:
//   LEDGER      what stands in each building slot: yours (and what waits in it), for sale (and what it would bring),
//               or the place's own; the ruins of what fell with a tier; the free slots;
//   BUILD       raise one of the five buildings you can own in a free slot, out of your pack and your purse;
//   YOUR STALL  at a market stall of your own: leave goods to be sold while you are away, take the gems.
// And a fourth tab where there is something for it (Phase 2, piece 6; src/sim/founding.ts):
//   STEWARD     in the settlement you founded: a claim to answer, what it builds next, goods to give, your share, a bed, swearing;
//   CHARTER     in a town or city of a kingdom: buy the charter to found a settlement near it.
// A fallen Town Hall shows one thing only: what raising it again takes. It only draws and asks: every number comes
// from the rules.

import { DEEDS, DEED_PERKS } from '../../data/buildings';
import { FOUNDING } from '../../data/founding';
import { WANTED } from '../../data/roads';
import { GOODS_OF, MARKET } from '../../data/economy';
import { BUILDINGS, GOODS, GOOD_NAMES, RULES, TIERS, TIER_MAX, type BuildingId, type Good } from '../../data/overworld';
import { THINGS } from '../../data/recipes';
import { hostAlert, ledgerShut, wantedLine, awakeLeft, bringsOf, buildBlock, buildCost, canLeave, charterBlock, charterOf, claimAlert, dateWords, deedPrice, dueOf, foodNeed, freeSlots, grantsCharter, hallAt, hallCost, holdings, nextBuilding, orderBlock, ownedSlot, packCount, purseLeft, saleOf, settlementOf, stallStock, stewardOf, swearChoices, unitsCarried, waiting, worthHere } from '../../sim/sim';
import type { Overworld, Settlement } from '../../sim/sim';
import type { Action } from '../../sim/types';
import { css, type ListState } from '../ui';
import type { MenuHost } from './host';
import { menuPanel } from './panel';

const COLORS: Record<Good, number> = { food: 0xe8d06a, ore: 0xd88a6a, wood: 0xc8945a, lux: 0x5ad8a0 };
const GOLD = 0xe8c070, MINE = 0x7fe0a0;
const TABS = ['LEDGER', 'BUILD', 'YOUR STALL'];
/** The tabs of this Town Hall: the three every hall has, and a fourth where there is something for it. */
const tabsOf = (o: Overworld, s: Settlement): string[] => (s.steward ? [...TABS, 'STEWARD'] : grantsCharter(o, s) && !stewardOf(o) ? [...TABS, 'CHARTER'] : TABS);
// what the screen remembers between frames (the rules know nothing of it). A new journey empties it: resetHall
let tab = 0;
const slotRows: ListState = { scroll: 0 }, packRows: ListState = { scroll: 0 }, stockRows: ListState = { scroll: 0 };
export function resetHall() { tab = 0; slotRows.scroll = 0; packRows.scroll = 0; stockRows.scroll = 0; }
/** For the automated check: which tab is up; and a way to turn to one. */
export const hallState = () => ({ tab });
export function setHallTab(i: number) { if (i >= 0 && i <= TABS.length) tab = i; }

const amt = (n: number): string => (n >= 10 ? String(Math.round(n)) : (Math.round(n * 10) / 10).toFixed(1));
const cap = (s: string): string => (s ? s[0].toUpperCase() + s.slice(1) : s);
/** So much of each good, in words: "12 ore, 3 wood". */
const goodsWords = (goods: Partial<Record<Good, number>>, round = false): string => GOODS.filter((g) => (goods[g] ?? 0) > 0).map((g) => `${round ? Math.floor(goods[g]!) : amt(goods[g]!)} ${GOOD_NAMES[g].toLowerCase()}`).join(', ');

/** The number keys at a Town Hall. Fallen: 1 and 2 give wood and ore, 3 raises it, 4 collects. Standing, on the ledger: 1 collects all that waits. */
export function hallKey(m: MenuHost, n: number): Action | null {
  const s = hallAt(m.world);
  if (!s) return null;
  if (s.hall && ledgerShut(m.world)) return n === 1 ? { type: 'payPrice' } : n === 2 ? { type: 'collect' } : null;
  if (!s.hall) return n === 1 ? { type: 'give', g: 'wood' } : n === 2 ? { type: 'give', g: 'ore' } : n === 3 ? { type: 'raise' } : n === 4 ? { type: 'collect' } : null;
  if (tab === 3 && s.steward) return n === 1 ? { type: 'collect', slot: -1 } : n === 2 ? { type: 'rest' } : null; // (your share; your bed)
  if (tab === 3) return n === 1 ? { type: 'charter' } : null;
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

  // ---- a price on your head with the law this place keeps: its ledger is shut until it is paid (src/sim/wanted.ts)
  const price = ledgerShut(w);
  if (price > 0) {
    const can = p.gems >= price;
    u.text(640, Y + 110, 'ITS LEDGER IS SHUT TO YOU', 18, '#ff6a5a', 0.5, 0.5);
    u.fit(640, Y + 146, wantedLine(o, s, true) ?? '', 15, '#ffffff', PW - 80, 0.5, 0.5);
    u.fit(640, Y + 180, 'Until it is paid nothing is bought or chartered here, no carriage of theirs carries you, and their patrols stop you on the road.', 13, '#e8e0f0', PW - 80, 0.5, 0.5, 9);
    u.fit(640, Y + 204, 'Shops, boards, healers, inns and your home are never shut to you.', 13, '#e8e0f0', PW - 80, 0.5, 0.5, 9);
    if (u.button(X + 290, Y + 240, 500, 46, `[1] PAY THE PRICE: ${price.toLocaleString('en-US')} gems`, can, 0xff9a7a)) m.actions.push({ type: 'payPrice' });
    if (!can) u.fit(640, Y + 304, `You carry ${p.gems.toLocaleString('en-US')} gems.`, 12, '#ff9a7a', PW - 80, 0.5, 0.5);
    u.fit(640, Y + 336, `It is paid at any Town Hall of that law, or to a patrol of it on the road. Unpaid, it is forgotten ${WANTED.years} years after it was last raised.`, 12, '#a8a0b8', PW - 80, 0.5, 0.5, 9);
    if (u.button(X + 340, Y + 470, 400, 40, waits ? '[2] COLLECT WHAT WAITS FOR YOU HERE' : '[2] nothing waits for you here', waits, MINE)) m.actions.push({ type: 'collect' });
    return;
  }

  const tabs = tabsOf(o, s);
  if (tab >= tabs.length) tab = 0;
  const hit = u.tabs(X + 30, Y + 78, tabs, tab, GOLD, 190, 32, 14);
  if (hit >= 0) tab = hit;
  // a claim that waits is said on every tab, in red (the owner, archive N130: "so I never miss the 1-season window")
  const alert = s.steward ? claimAlert(o) : null;
  if (alert && tab !== 3) u.fit(X + PW - 30, Y + 94, `A CLAIM WAITS: ${Math.ceil(alert.days)} day${Math.ceil(alert.days) === 1 ? '' : 's'} left`, 13, '#ff6a5a', PW - 60 - tabs.length * 194, 1, 0.5, 9);
  // (and a host on its way here, the same way: Phase 3)
  const coming = !alert && (s.steward || s.home) ? hostAlert(o) : null;
  if (coming && coming.s === s && tab !== 3) u.fit(X + PW - 30, Y + 94, `A HOST OF ${coming.by.toUpperCase()}: ${Math.max(1, Math.ceil(coming.days))} day${Math.ceil(coming.days) <= 1 ? '' : 's'} away`, 13, '#ff6a5a', PW - 60 - tabs.length * 194, 1, 0.5, 9);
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

  if (tab === 3 && !s.steward) {
    // ---- CHARTER: a town or city of a kingdom grants the right to found a settlement near it
    const why = charterBlock(o, s, p), held = charterOf(o), F = FOUNDING.charter, realm = o.factions[s.faction]?.name ?? 'its kingdom';
    u.text(640, Y + TOP + 40, `A CHARTER OF ${realm.toUpperCase()}`, 18, css(GOLD), 0.5, 0.5);
    u.wrapped(X + 170, Y + TOP + 76, PW - 340, `With a charter of ${s.name} you may found a settlement of your own under ${realm}, on wild ground within ${F.roads} roads of here that can be settled. ${s.name} sends ${F.settlers} settlers and is its liege: a tenth of what your settlement can spare goes to it each season, it sends help when yours is stormed, and its kingdom's wars are yours. No other kingdom can lay claim to it.`, 13, '#e8e0f0');
    u.wrapped(X + 170, Y + TOP + 176, PW - 340, `To found it, stand at the stake on that ground with ${FOUNDING.hall.wood} wood, ${FOUNDING.hall.ore} ore and ${F.food} food in your pack. Without a charter you can still found a settlement on your own: it answers to nobody, and nobody stands behind it.`, 13, '#c8b8e0');
    if (held) u.fit(640, Y + TOP + 262, held.id === s.id ? 'You hold this charter. It is kept until you use it.' : `You hold the charter of ${held.name}. A new one takes its place.`, 14, '#7fe0a0', PW - 80, 0.5, 0.5);
    if (u.button(X + 290, Y + TOP + 286, 500, 52, why ? cap(why) : `[1] BUY THE CHARTER  ·  ${F.gems} gems`, !why, GOLD)) m.actions.push({ type: 'charter' });
    u.fit(640, FY + 30, 'One settlement of your own in a world. A charter of a town that falls, or that leaves its kingdom for no kingdom, is void.', 12, '#a8a0b8', PW - 80, 0.5, 0.5, 9);
    return;
  }
  if (tab === 3) {
    // ---- STEWARD: the settlement you founded
    const liege = settlementOf(o, s.liege), free = !liege, due = dueOf(s), dueAny = Object.keys(due).length > 0;
    let y = Y + TOP;
    if (alert) {
      // the claim: who, how strong, how long, and what your steward would do if you say nothing
      const days = Math.ceil(alert.days), would = alert.by.people >= s.people * FOUNDING.claim.yield ? 'yield' : 'refuse';
      u.rect(LX, y, LW, 74, 0x3a1418); u.frame(LX, y, LW, 74, 0xff6a5a, 2);
      u.fit(LX + 16, y + 18, `${alert.by.name} LAYS CLAIM TO ${s.name.toUpperCase()} FOR ${alert.kingdom.toUpperCase()}`, 15, '#ff8a7a', LW - 420, 0, 0.5);
      u.fit(LX + 16, y + 40, `It has ${alert.times >= 10 ? Math.round(alert.times) : Math.round(alert.times * 10) / 10} times your people. ${days} day${days === 1 ? '' : 's'} left to answer; if you say nothing, your steward will ${would}.`, 12, '#ffffff', LW - 420, 0, 0.5, 9);
      u.fit(LX + 16, y + 58, 'Yield: their vassal, with no battle. Refuse: their host marches here: fight it at your gate, or dice decide.', 11, '#e8c0b8', LW - 420, 0, 0.5, 9);
      if (u.button(LX + LW - 396, y + 16, 186, 42, 'YIELD', true, GOLD)) m.actions.push({ type: 'claim', yield: true });
      if (u.button(LX + LW - 200, y + 16, 186, 42, 'REFUSE', true, 0xff6a5a)) m.actions.push({ type: 'claim', yield: false });
      y += 84;
    } else if (coming && coming.s === s) {
      // a host on its way here (a claim refused, a war's army, a camp's raiders): who, and when
      const days = Math.max(1, Math.ceil(coming.days));
      u.rect(LX, y, LW, 56, 0x3a1418); u.frame(LX, y, LW, 56, 0xff6a5a, 2);
      u.fit(LX + 16, y + 18, `THE HOST OF ${coming.by.toUpperCase()} ${coming.out ? 'MARCHES ON' : 'MUSTERS AGAINST'} ${s.name.toUpperCase()}: AT THE GATE IN ${days} DAY${days === 1 ? '' : 'S'}`, 15, '#ff8a7a', LW - 32, 0, 0.5);
      u.fit(LX + 16, y + 40, 'Be here on its day, and the battle is yours to fight: no rest sleeps past it. If you are away, the dice of war decide (walls help).', 12, '#ffffff', LW - 32, 0, 0.5, 9);
      y += 66;
    }
    u.fit(LX, y + 10, `${cap(TIERS[s.tier].name)} of about ${Math.round(s.people)} people, ${free ? 'answering to nobody' : `a vassal of ${liege!.name} (${o.factions[s.faction]?.name ?? 'a kingdom'})`}.`, 14, '#ffffff', LW, 0, 0.5);
    const came = s.came ? `  ·  ${s.came.n} people came last season${settlementOf(o, s.came.from) ? `, most from ${settlementOf(o, s.came.from)!.name}` : ''}` : '';
    u.fit(LX, y + 30, `In its stores: ${GOODS.map((g) => `${Math.floor(s.stores[g])} ${GOOD_NAMES[g].toLowerCase()}`).join(', ')}. Its people eat ${Math.round(foodNeed(s))} food a season${s.hungry > 0 ? ', and it is HUNGRY' : ''}.${came}`, 12, s.hungry > 0 ? '#ff9a7a' : '#c8b8e0', LW, 0, 0.5, 9);
    y += 52;
    // what it builds next
    const self = nextBuilding(o, s), full = freeSlots(s) < 1;
    u.text(LX, y + 8, 'WHAT IT BUILDS NEXT', 13, css(GOLD), 0, 0.5);
    u.fit(LX + 200, y + 8, full ? 'Every slot is built on: it builds again when it grows.' : s.order ? `Your order: a ${BUILDINGS[s.order].name} (${BUILDINGS[s.order].wood} wood${BUILDINGS[s.order].ore ? `, ${BUILDINGS[s.order].ore} ore` : ''}, out of its stores).` : `No order: left to itself it would build ${self ? `a ${BUILDINGS[self].name}` : 'nothing'}.`, 12, '#e8e0f0', LW - 200, 0, 0.5, 9);
    const obw = (LW - 8 * 8) / 9;
    FOUNDING.orders.forEach((b: BuildingId, i) => {
      const why = orderBlock(s, b), on = s.order === b;
      if (u.button(LX + i * (obw + 8), y + 24, obw, 36, cap(BUILDINGS[b].name), !why && !full, on ? MINE : GOLD)) m.actions.push({ type: 'order', b });
      if (on) u.frame(LX + i * (obw + 8) - 2, y + 22, obw + 4, 40, MINE, 2);
    });
    if (u.button(LX + 8 * (obw + 8), y + 24, obw, 36, 'Its choice', !!s.order, 0xa8a0b8)) m.actions.push({ type: 'order', b: null });
    y += 76;
    // goods to give
    u.text(LX, y + 8, 'GIVE IT WHAT YOU CARRY', 13, css(GOLD), 0, 0.5);
    const gbw = (LW - 3 * 10) / 4;
    GOODS.forEach((g: Good, i) => {
      const n = unitsCarried(p, g);
      if (u.button(LX + i * (gbw + 10), y + 24, gbw, 36, `${GOOD_NAMES[g].toUpperCase()}  (you carry ${n})`, n > 0, COLORS[g])) m.actions.push({ type: 'give', g });
    });
    y += 76;
    // your share, your bed
    const tired = awakeLeft(w) <= 0;
    if (u.button(LX, y, LW / 2 - 6, 40, dueAny ? `[1] TAKE YOUR SHARE: ${goodsWords(due, true)}` : '[1] no share waits for you yet', dueAny, MINE)) m.actions.push({ type: 'collect', slot: -1 });
    if (u.button(LX + LW / 2 + 6, y, LW / 2 - 6, 40, tired ? '[2] SLEEP HERE  (your bed: free)' : '[2] you are not tired yet', tired, 0xb890e0)) m.actions.push({ type: 'rest' });
    y += 50;
    // swearing it to a kingdom (a free settlement, with no claim waiting)
    const lords = swearChoices(o, s);
    if (free && !alert) {
      if (!lords.length) u.fit(LX, y + 16, `No town of a kingdom lies within ${RULES.swear.roads} roads: there is nobody to swear it to.`, 12, '#a8a0b8', LW, 0, 0.5, 9);
      lords.slice(0, 3).forEach((t, i) => {
        const bw = (LW - 2 * 10) / 3;
        if (u.button(LX + i * (bw + 10), y, bw, 34, `SWEAR IT TO ${(o.factions[t.faction]?.name ?? 'a kingdom').toUpperCase()}`, true, 0xa8a0b8)) m.actions.push({ type: 'swear', town: t.id });
      });
    }
    u.fit(640, FY + 6, `Your share is a tenth of what it holds past its own needs, each season; ${FOUNDING.keep} seasons of it wait at most. What you give is a gift to its stores.`, 12, '#e8e0f0', PW - 80, 0.5, 0.5, 9);
    u.fit(640, FY + 30, 'It builds when it has a free slot and the wood and ore. Your order is built first; with none, the place chooses for itself. A wall is built round it.', 12, '#a8a0b8', PW - 80, 0.5, 0.5, 9);
    u.fit(640, FY + 50, free ? 'Sworn to a kingdom it is that kingdom\'s vassal for good: no kingdom can then claim it, but its enemies can take it in a war.' : 'As a vassal it sends a tenth of its spare to its liege, is helped when stormed, and can be taken by its kingdom\'s enemies.', 12, '#a8a0b8', PW - 80, 0.5, 0.5, 9);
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
