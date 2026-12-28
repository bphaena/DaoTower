// A TOWN HALL'S LEDGER (Phase 2 of the overworld, piece 5; the rules are src/sim/buildings.ts). E at a settlement's
// Town Hall, in three tabs:
//   LEDGER      what stands in each building slot: yours (and what waits in it), for sale (and what it would bring),
//               or the place's own; the ruins of what fell with a tier; the free slots;
//   BUILD       raise one of the five buildings you can own in a free slot, out of your pack and your purse;
//   YOUR STALL  at a market stall of your own: leave goods to be sold while you are away, take the gems.
// And a fourth tab where there is something for it (Phase 2, piece 6; src/sim/founding.ts):
//   STEWARD     in the settlement you founded: a claim to answer, what it builds next, goods to give, your share, a bed, swearing;
//   CHARTER     in a town or city of a kingdom: buy the charter to found a settlement near it.
// A fallen Town Hall shows one thing only: what raising it again takes. It only shows and asks: every number comes
// from the rules.
//
// SINCE PHASE 4 IT IS A SCREEN OF THE WEB-PAGE LAYER (src/game/dom.ts; the owner's rule B6, Hybrid, and the owner's
// list for piece 0, archive N149: "Wiki/Feedback/Ledger"): its lists scroll as a page scrolls and a long line wraps
// instead of being written smaller. The keys alone work it: the numbers as before (`hallKey`), left and right turn
// its tabs, the arrows (or W and S) walk its rows and buttons, Enter presses, and E or Esc closes.

import { DEEDS, DEED_PERKS } from '../../data/buildings';
import { FOUNDING } from '../../data/founding';
import { WANTED } from '../../data/roads';
import { GOODS_OF, MARKET } from '../../data/economy';
import { BUILDINGS, GOODS, GOOD_NAMES, RULES, TIERS, TIER_MAX, type BuildingId, type Good } from '../../data/overworld';
import { THINGS } from '../../data/recipes';
import { handView, handsOf, keptWords, storeOf, hostAlert, ledgerShut, wantedLine, awakeLeft, bringsOf, buildBlock, buildCost, canLeave, charterBlock, charterOf, claimAlert, dateWords, deedPrice, dueOf, foodNeed, freeSlots, grantsCharter, hallAt, hallCost, holdings, nextBuilding, orderBlock, ownedSlot, packCount, purseLeft, saleOf, settlementOf, stallStock, stewardOf, swearChoices, unitsCarried, waiting, worthHere } from '../../sim/sim';
import type { Overworld, Settlement } from '../../sim/sim';
import type { Action } from '../../sim/types';
import { button, closeScreen, el, picOf, scroller, showScreen } from '../dom';
import { css } from '../ui';
import type { MenuHost } from './host';

const COLORS: Record<Good, number> = { food: 0xe8d06a, ore: 0xd88a6a, wood: 0xc8945a, lux: 0x5ad8a0 };
const GOLD = 0xe8c070, MINE = 0x7fe0a0;
const TABS = ['LEDGER', 'BUILD', 'YOUR STALL'];
/** The tabs of this Town Hall: the three every hall has, and a fourth where there is something for it. */
const tabsOf = (o: Overworld, s: Settlement): string[] => (s.steward ? [...TABS, 'STEWARD'] : grantsCharter(o, s) && !stewardOf(o) ? [...TABS, 'CHARTER'] : TABS);
// what the screen remembers between frames (the rules know nothing of it). A new journey empties it: resetHall
let tab = 0;
export function resetHall() { tab = 0; }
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

// ------------------------------------------------------------------ what the screen is made of
type Kid = Node | string | null | undefined | false;
/** A line of words, in a colour of its own. */
function line(cls: string, text: string, color = ''): HTMLDivElement { const e = el('div', cls, text); if (color) e.style.color = color; return e; }
/** A button of this screen, in the colour of what it does. */
function act(label: string, on: boolean, color: number, id: string, fn: () => void, cls = ''): HTMLButtonElement {
  const b = button(label, fn, { off: !on, id });
  if (cls) b.classList.add(...cls.split(' '));
  if (on) b.style.borderColor = css(color);
  return b;
}
/** A row of the ledger: what it is on the left, what is said of it in the middle, what can be done on the right. */
function card(color: number, strong: boolean, left: Kid[], mid: Kid[], right: Kid = null): HTMLDivElement {
  const c = el('div', `hl-card${strong ? ' hl-strong' : ''}`, el('div', 'hl-left', ...left), el('div', 'hl-mid', ...mid), right);
  c.style.borderColor = css(color);
  return c;
}

export function drawHallMenu(m: MenuHost) {
  const w = m.world, o = w.overworld, p = m.me, s = hallAt(w);
  if (!s) return;
  const price = s.hall ? ledgerShut(w) : 0, tabs = tabsOf(o, s);
  if (tab >= tabs.length) tab = 0;
  // a claim that waits is said on every tab, in red (the owner, archive N130: "so I never miss the 1-season window")
  const alert = s.steward ? claimAlert(o) : null;
  // (and a host on its way here, the same way: Phase 3)
  const coming = !alert && (s.steward || s.home) ? hostAlert(o) : null;
  const here = coming && coming.s === s ? coming : null;
  const push = (a: Action): void => { m.actions.push(a); };
  const onKey = (ev: KeyboardEvent): boolean => {
    const k = ev.key;
    if (k === 'e' || k === 'E') { closeScreen('hall'); return true; }
    if (/^[1-9]$/.test(k)) { const a = hallKey(m, Number(k)); if (a) push(a); return true; }
    if ((k === 'ArrowRight' || k === 'ArrowLeft') && s.hall && !price) { tab = (tab + (k === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length; return true; }
    return false;
  };
  // (what the screen shows, in one line: it is built again only when this changes)
  const carried = Object.keys(GOODS_OF).filter((id) => canLeave(id) && packCount(p, id) > 0);
  const sig = JSON.stringify([s.id, tab, tabs.length, p.gems, s.hall, price, s.tier, Math.round(s.people), s.buildings, s.ruined, s.deeds, s.order, GOODS.map((g) => Math.floor(s.stores[g])), s.due, s.came, s.liege, s.faction, s.hungry > 0,
    handsOf(o).filter((h) => h.s === s.id).map((h) => [h.id, h.job, h.loy, h.owed]), o.cast?.stores?.[s.id],
    alert ? [alert.by.name, Math.ceil(alert.days)] : 0, here ? [here.by, Math.ceil(here.days), here.out] : 0, Math.floor(o.day), GOODS.map((g) => unitsCarried(p, g)), carried.map((id) => packCount(p, id)), carried,
    charterOf(o)?.id, awakeLeft(w) <= 0, holdings(o).length, s.hall && !price && tab === 2 ? [stallStock(s), purseLeft(o, s)] : 0]);

  showScreen(m.game, 'hall', { modal: true, cls: 'hl', onKey, onClose: () => { if (m.me.menu?.kind === 'hall') push({ type: 'closeMenu' }); } }, sig, (root) => {
    const staff = handsOf(o).filter((h) => h.s === s.id).map((h) => handView(w, h)), kept = keptWords(storeOf(o, s.id));
    const mine = Object.values(s.deeds ?? {}), waits = mine.some((d) => waiting(d).any) || !!kept, all = holdings(o);
    const box = el('div', 'dp-panel hl-box');
    const foot = (...lines: string[]): HTMLDivElement => el('div', 'hl-foot', ...lines.map((t, i) => line(i ? 'dp-note' : 'hl-note', t)));
    box.append(
      el('h2', 'dp-title hl-title', `THE TOWN HALL OF ${s.name.toUpperCase()}`),
      el('div', 'hl-top', line('dp-gold', `You have ${p.gems} gems`),
        line('dp-grow hl-right dp-dim', `${cap(TIERS[s.tier].name)} of about ${Math.round(s.people)} people  ·  ${TIERS[s.tier].slots} building slots, ${freeSlots(s)} free  ·  yours in this world: ${all.length} building${all.length === 1 ? '' : 's'}`)));
    const close = line('hl-close dp-dim', '[E] close');

    // ---- a fallen Town Hall: what raising it takes, and nothing else
    if (!s.hall) {
      const cost = hallCost(s), wood = unitsCarried(p, 'wood'), ore = unitsCarried(p, 'ore'), ready = s.stores.wood >= cost.wood && s.stores.ore >= cost.ore;
      box.append(el('div', 'hl-body hl-mid-page',
        line('hl-big', 'ITS TOWN HALL LIES IN RUINS', '#ff9a7a'),
        line('dp-p', 'Until it stands again its ledger is closed: nothing is bought or built here.'),
        line('hl-say', `Raising it takes ${cost.wood} wood and ${cost.ore} ore, out of the stores of ${s.name}.`),
        line('hl-say', `It holds ${Math.floor(s.stores.wood)} wood and ${Math.floor(s.stores.ore)} ore${ready ? ': enough.' : `: it lacks ${Math.max(0, Math.ceil(cost.wood - s.stores.wood))} wood and ${Math.max(0, Math.ceil(cost.ore - s.stores.ore))} ore.`}`, ready ? '#7fe0a0' : '#ffb86a'),
        el('div', 'dp-btns hl-two',
          act(`[1] GIVE YOUR WOOD  (you carry ${wood})`, wood > 0, COLORS.wood, 'hall:give:wood', () => push({ type: 'give', g: 'wood' }), 'hl-wide'),
          act(`[2] GIVE YOUR ORE  (you carry ${ore})`, ore > 0, COLORS.ore, 'hall:give:ore', () => push({ type: 'give', g: 'ore' }), 'hl-wide')),
        act('[3] RAISE THE TOWN HALL AGAIN', ready, MINE, 'hall:raise', () => push({ type: 'raise' }), 'hl-main'),
        line('dp-note', 'What you give is a gift to the place. Wood is Seasoned Pinewood (a jar of Pine Resin counts for 4); ore is Ironstone (an Iron Ingot counts for 3).'),
        line('dp-note', 'Left to itself the place raises its hall after a year, once it has the wood and the ore, or when its liege pays.'),
        line('dp-note', 'The world\'s history tells who raised it.'),
        act(waits ? '[4] COLLECT WHAT WAITS FOR YOU HERE' : '[4] nothing waits for you here', waits, MINE, 'hall:collect', () => push({ type: 'collect' }), 'hl-main')), close);
      root.append(box);
      return;
    }

    // ---- a price on your head with the law this place keeps: its ledger is shut until it is paid (src/sim/wanted.ts)
    if (price > 0) {
      const can = p.gems >= price;
      box.append(el('div', 'hl-body hl-mid-page',
        line('hl-big', 'ITS LEDGER IS SHUT TO YOU', '#ff6a5a'),
        line('hl-say', wantedLine(o, s, true) ?? ''),
        line('dp-p', 'Until it is paid nothing is bought or chartered here, no carriage of theirs carries you, and their patrols stop you on the road.'),
        line('dp-p', 'Shops, boards, healers, inns and your home are never shut to you.'),
        act(`[1] PAY THE PRICE: ${price.toLocaleString('en-US')} gems`, can, 0xff9a7a, 'hall:pay', () => push({ type: 'payPrice' }), 'hl-main'),
        can ? null : line('dp-note dp-bad', `You carry ${p.gems.toLocaleString('en-US')} gems.`),
        line('dp-note', `It is paid at any Town Hall of that law, or to a patrol of it on the road. Unpaid, it is forgotten ${WANTED.years} years after it was last raised.`),
        act(waits ? '[2] COLLECT WHAT WAITS FOR YOU HERE' : '[2] nothing waits for you here', waits, MINE, 'hall:collect', () => push({ type: 'collect' }), 'hl-main')), close);
      root.append(box);
      return;
    }

    // ---- the tabs, and what must not be missed beside them
    const warn = tab === 3 ? '' : alert ? `A CLAIM WAITS: ${Math.ceil(alert.days)} day${Math.ceil(alert.days) === 1 ? '' : 's'} left`
      : here ? `A HOST OF ${here.by.toUpperCase()}: ${Math.max(1, Math.ceil(here.days))} day${Math.ceil(here.days) <= 1 ? '' : 's'} away` : '';
    box.append(el('div', 'hl-tabs',
      ...tabs.map((t, i) => { const b = button(t, () => { tab = i; }, { id: `hall:tab:${i}`, quiet: i !== tab }); b.classList.add('hl-tab'); if (i === tab) b.classList.add('hl-on'); return b; }),
      line('dp-grow hl-right hl-warn', warn)));
    const body = el('div', 'hl-body');
    box.append(body);

    if (tab === 0) {
      const ruins = s.ruined ?? [], free = freeSlots(s);
      const list = scroller('slots', 0);
      if (staff.length || kept) list.append(card(MINE, true, [line('hl-tiny', 'YOUR'), line('hl-name', 'Household', css(MINE))],
        [line('', staff.length ? staff.map((h) => `${h.name}, ${h.jobName} (${h.wage} gems, ${h.owed ? 'UNPAID' : h.loyalty})`).join('  ·  ') : 'Nobody of yours works here now.'),
          line('dp-note', kept ? `Your strongroom holds: ${kept}` : 'Your strongroom here is empty.', kept ? '#7fe0a0' : '')],
        act(kept ? 'TAKE' : 'nothing kept', !!kept, MINE, 'hall:kept', () => push({ type: 'collect', slot: -2 }), 'hl-do')));
      s.buildings.forEach((b, i) => {
        const state = saleOf(o, s, i), deed = s.deeds?.[i], brings = bringsOf(o, s, b), perk = DEED_PERKS[b];
        const col = state === 'yours' ? MINE : state === 'sale' ? GOLD : 0x6a5a80;
        const left = [line('hl-tiny', `SLOT ${i + 1}`), line('hl-name', cap(BUILDINGS[b].name), css(col === 0x6a5a80 ? 0xc8b8e0 : col))];
        const about = `about ${goodsWords(brings) || 'nothing'} a season${worthHere(o, s, brings) >= 1 ? ` (${Math.round(worthHere(o, s, brings))} gems here today)` : ''}`;
        if (state === 'yours' && deed) {
          const wt = waiting(deed), words = [goodsWords(wt.goods, true), wt.gems > 0 ? `${wt.gems} gems` : ''].filter(Boolean).join(', ');
          list.append(card(col, true, left, [line('', `YOURS  ·  it brings ${about}`),
            line('dp-note', `${words ? `Waiting for you: ${words}` : 'Nothing waits yet'}  ·  ${deed.built ? 'built by you' : 'yours since'} ${dateWords(deed.since)}`, words ? '#7fe0a0' : '')],
            act(wt.any ? 'COLLECT' : 'nothing waits', wt.any, MINE, `hall:slot:${i}`, () => push({ type: 'collect', slot: i }), 'hl-do')));
        } else if (state === 'sale') {
          const cost = deedPrice(o, s, b);
          list.append(card(col, false, left, [line('', `FOR SALE  ·  it would bring you ${about}`), line('dp-note', perk ? `And ${perk}.` : 'Its share waits here for you, season by season.')],
            act(`BUY · ${cost} gems`, p.gems >= cost, GOLD, `hall:slot:${i}`, () => push({ type: 'deed', slot: i }), 'hl-do')));
        } else {
          list.append(card(col, false, left, [line('dp-note', state === 'poor' ? 'It brings too little here to be worth a deed.' : b === 'wall' ? 'The place\'s own: its wall stands round it.' : 'The place\'s own: it is not for sale.')]));
        }
      });
      for (const ruin of ruins) {
        list.append(card(0x8a7aa0, false, [line('hl-tiny', 'RUIN', '#c89a8a'), line('hl-name', cap(BUILDINGS[ruin].name), '#c89a8a')],
          [line('dp-note', DEEDS.forSale.includes(ruin) ? 'It fell when the place shrank. Raise it again on the BUILD tab, for half the wood and ore, once a slot is free.' : 'It fell when the place shrank. It is the place\'s own to raise again.')]));
      }
      if (free > 0) list.append(card(0x8a7aa0, false, [line('hl-name', `${free} FREE SLOT${free > 1 ? 'S' : ''}`, '#7fe0a0')], [line('dp-note', 'Build in one on the BUILD tab: what you build is yours.')]));
      body.append(
        el('div', 'hl-row',
          act(waits ? '[1] COLLECT ALL THAT WAITS FOR YOU HERE' : '[1] nothing waits for you here', waits, MINE, 'hall:collect', () => push({ type: 'collect' })),
          line('dp-grow hl-right dp-note', 'A share comes with each season, and waits here: two seasons of it at most.')),
        list,
        foot(`An owner's share is a fifth of what the building adds to what ${s.name} makes each season, less a tenth kept back for its upkeep, in the good it makes.`,
          'A deed costs six seasons of that share at today\'s prices. It belongs to your house: the next life born into this world owns it too.',
          'A building that falls when its place loses a tier, or with a place abandoned, is lost with its deed. A hungry place keeps all its food.'));
    } else if (tab === 1) {
      const free = freeSlots(s), wood = unitsCarried(p, 'wood'), ore = unitsCarried(p, 'ore');
      const list = scroller('build', 0);
      DEEDS.forSale.forEach((b: BuildingId) => {
        const why = buildBlock(o, s, p, b), c = buildCost(o, s, b), brings = bringsOf(o, s, b), perk = DEED_PERKS[b], g = BUILDINGS[b].good;
        const col = g ? COLORS[g] : GOLD;
        list.append(card(col, false,
          [line('hl-name', cap(BUILDINGS[b].name), css(col)), line('hl-tiny', c.ruin ? 'its ruin stands here' : g ? `makes ${GOOD_NAMES[g].toLowerCase()}` : 'trade', c.ruin ? '#c89a8a' : '')],
          [line('', `Takes ${c.wood} wood${c.ore ? ` and ${c.ore} ore` : ''} from your pack${c.ruin ? ' (half: its ruin is raised again)' : ''}, and ${c.gems} gems.`),
            line('dp-note', b === 'market' ? `It would bring you about ${goodsWords(brings) || 'nothing yet'} a season: a share of what comes in by road.` : `It would bring you about ${goodsWords(brings) || 'nothing'} a season (${Math.round(worthHere(o, s, brings))} gems here today).`),
            line('dp-note', perk ? `And ${perk}.` : 'Its share waits at this Town Hall, season by season.')],
          act(why ? cap(why) : 'BUILD IT', !why, col, `hall:build:${b}`, () => push({ type: 'build', b }), 'hl-do hl-do-wide')));
      });
      body.append(
        el('div', 'hl-row', line('hl-name', free > 0 ? `${free} FREE SLOT${free > 1 ? 'S' : ''} HERE` : 'NO FREE SLOT HERE', free > 0 ? '#7fe0a0' : '#ff9a7a'),
          line('dp-grow hl-right', `You carry ${wood} wood and ${ore} ore, and ${p.gems} gems.`)),
        list,
        foot('What you build is yours from the first day. It takes its wood and ore out of your pack, and in gems the rest of what its deed would cost here.',
          'Wood is Seasoned Pinewood (a jar of Pine Resin counts for 4); ore is Ironstone (an Iron Ingot counts for 3). A market sells both at its board.',
          `A place holds at most ${RULES.mostAlike} of a kind (${RULES.mostAlikeCity} in a ${TIERS[TIER_MAX].name}) and one market. A village with a market has a market's board.`));
    } else if (tab === 3 && !s.steward) {
      // ---- CHARTER: a town or city of a kingdom grants the right to found a settlement near it
      const why = charterBlock(o, s, p), held = charterOf(o), F = FOUNDING.charter, realm = o.factions[s.faction]?.name ?? 'its kingdom';
      body.append(el('div', 'hl-mid-page',
        line('hl-big', `A CHARTER OF ${realm.toUpperCase()}`, css(GOLD)),
        line('dp-p dp-book', `With a charter of ${s.name} you may found a settlement of your own under ${realm}, on wild ground within ${F.roads} roads of here that can be settled. ${s.name} sends ${F.settlers} settlers and is its liege: a tenth of what your settlement can spare goes to it each season, it sends help when yours is stormed, and its kingdom's wars are yours. No other kingdom can lay claim to it.`),
        line('dp-p dp-book dp-dim', `To found it, stand at the stake on that ground with ${FOUNDING.hall.wood} wood, ${FOUNDING.hall.ore} ore and ${F.food} food in your pack. Without a charter you can still found a settlement on your own: it answers to nobody, and nobody stands behind it.`),
        held ? line('hl-say', held.id === s.id ? 'You hold this charter. It is kept until you use it.' : `You hold the charter of ${held.name}. A new one takes its place.`, '#7fe0a0') : null,
        act(why ? cap(why) : `[1] BUY THE CHARTER  ·  ${F.gems} gems`, !why, GOLD, 'hall:charter', () => push({ type: 'charter' }), 'hl-main')),
        foot('One settlement of your own in a world. A charter of a town that falls, or that leaves its kingdom for no kingdom, is void.'));
    } else if (tab === 3) {
      // ---- STEWARD: the settlement you founded
      const liege = settlementOf(o, s.liege), free = !liege, due = dueOf(s), dueAny = Object.keys(due).length > 0;
      const page = scroller('steward', 0);
      if (alert) {
        // the claim: who, how strong, how long, and what your steward would do if you say nothing
        const days = Math.ceil(alert.days), would = alert.by.people >= s.people * FOUNDING.claim.yield ? 'yield' : 'refuse';
        page.append(el('div', 'hl-alarm',
          el('div', 'dp-grow', line('hl-name', `${alert.by.name} LAYS CLAIM TO ${s.name.toUpperCase()} FOR ${alert.kingdom.toUpperCase()}`, '#ff8a7a'),
            line('', `It has ${alert.times >= 10 ? Math.round(alert.times) : Math.round(alert.times * 10) / 10} times your people. ${days} day${days === 1 ? '' : 's'} left to answer; if you say nothing, your steward will ${would}.`),
            line('dp-note', 'Yield: their vassal, with no battle. Refuse: their host marches here: fight it at your gate, or dice decide.')),
          act('YIELD', true, GOLD, 'hall:yield', () => push({ type: 'claim', yield: true }), 'hl-do'),
          act('REFUSE', true, 0xff6a5a, 'hall:refuse', () => push({ type: 'claim', yield: false }), 'hl-do')));
      } else if (here) {
        // a host on its way here (a claim refused, a war's army, a camp's raiders): who, and when
        const days = Math.max(1, Math.ceil(here.days));
        page.append(el('div', 'hl-alarm', el('div', 'dp-grow',
          line('hl-name', `THE HOST OF ${here.by.toUpperCase()} ${here.out ? 'MARCHES ON' : 'MUSTERS AGAINST'} ${s.name.toUpperCase()}: AT THE GATE IN ${days} DAY${days === 1 ? '' : 'S'}`, '#ff8a7a'),
          line('', 'Be here on its day, and the battle is yours to fight: no rest sleeps past it. If you are away, the dice of war decide (walls help).'))));
      }
      const came = s.came ? `  ·  ${s.came.n} people came last season${settlementOf(o, s.came.from) ? `, most from ${settlementOf(o, s.came.from)!.name}` : ''}` : '';
      page.append(
        line('hl-say', `${cap(TIERS[s.tier].name)} of about ${Math.round(s.people)} people, ${free ? 'answering to nobody' : `a vassal of ${liege!.name} (${o.factions[s.faction]?.name ?? 'a kingdom'})`}.`),
        line('dp-note hl-gap', `In its stores: ${GOODS.map((g) => `${Math.floor(s.stores[g])} ${GOOD_NAMES[g].toLowerCase()}`).join(', ')}. Its people eat ${Math.round(foodNeed(s))} food a season${s.hungry > 0 ? ', and it is HUNGRY' : ''}.${came}`, s.hungry > 0 ? '#ff9a7a' : ''));
      // what it builds next
      const self = nextBuilding(o, s), full = freeSlots(s) < 1;
      page.append(el('div', 'hl-row', line('hl-head', 'WHAT IT BUILDS NEXT'),
        line('dp-grow dp-note', full ? 'Every slot is built on: it builds again when it grows.' : s.order ? `Your order: a ${BUILDINGS[s.order].name} (${BUILDINGS[s.order].wood} wood${BUILDINGS[s.order].ore ? `, ${BUILDINGS[s.order].ore} ore` : ''}, out of its stores).` : `No order: left to itself it would build ${self ? `a ${BUILDINGS[self].name}` : 'nothing'}.`)));
      const orders = el('div', 'hl-grid hl-gap');
      FOUNDING.orders.forEach((b: BuildingId) => {
        const why = orderBlock(s, b), on = s.order === b;
        const bt = act(cap(BUILDINGS[b].name), !why && !full, on ? MINE : GOLD, `hall:order:${b}`, () => push({ type: 'order', b }), 'hl-cell');
        if (on) bt.classList.add('hl-on');
        orders.append(bt);
      });
      orders.append(act('Its choice', !!s.order, 0xa8a0b8, 'hall:order:none', () => push({ type: 'order', b: null }), 'hl-cell'));
      page.append(orders);
      // goods to give
      page.append(line('hl-head', 'GIVE IT WHAT YOU CARRY'));
      const gifts = el('div', 'hl-grid hl-gap');
      GOODS.forEach((g: Good) => { const n = unitsCarried(p, g); gifts.append(act(`${GOOD_NAMES[g].toUpperCase()}  (you carry ${n})`, n > 0, COLORS[g], `hall:gift:${g}`, () => push({ type: 'give', g }), 'hl-cell')); });
      page.append(gifts);
      // your share, your bed
      const tired = awakeLeft(w) <= 0;
      page.append(el('div', 'hl-grid hl-gap',
        act(dueAny ? `[1] TAKE YOUR SHARE: ${goodsWords(due, true)}` : '[1] no share waits for you yet', dueAny, MINE, 'hall:share', () => push({ type: 'collect', slot: -1 }), 'hl-cell'),
        act(tired ? '[2] SLEEP HERE  (your bed: free)' : '[2] you are not tired yet', tired, 0xb890e0, 'hall:bed', () => push({ type: 'rest' }), 'hl-cell')));
      // swearing it to a kingdom (a free settlement, with no claim waiting)
      const lords = swearChoices(o, s);
      if (free && !alert) {
        if (!lords.length) page.append(line('dp-note', `No town of a kingdom lies within ${RULES.swear.roads} roads: there is nobody to swear it to.`));
        else page.append(el('div', 'hl-grid', ...lords.slice(0, 3).map((t) => act(`SWEAR IT TO ${(o.factions[t.faction]?.name ?? 'a kingdom').toUpperCase()}`, true, 0xa8a0b8, `hall:swear:${t.id}`, () => push({ type: 'swear', town: t.id }), 'hl-cell'))));
      }
      body.append(page, foot(`Your share is a tenth of what it holds past its own needs, each season; ${FOUNDING.keep} seasons of it wait at most. What you give is a gift to its stores.`,
        'It builds when it has a free slot and the wood and ore. Your order is built first; with none, the place chooses for itself. A wall is built round it.',
        free ? 'Sworn to a kingdom it is that kingdom\'s vassal for good: no kingdom can then claim it, but its enemies can take it in a war.' : 'As a vassal it sends a tenth of its spare to its liege, is helped when stormed, and can be taken by its kingdom\'s enemies.'));
    } else {
      // ---- YOUR STALL
      const slot = ownedSlot(s, 'market');
      if (slot < 0) {
        const stands = s.buildings.indexOf('market');
        body.append(el('div', 'hl-mid-page',
          line('hl-big', 'YOU HAVE NO MARKET STALL HERE', '#c8b8e0'),
          line('dp-p dp-book', 'At a market stall of your own you sell at the full price, with nothing taken at the counter. You can leave goods there to be sold while you are away: as each season opens they are sold as far as the market\'s purse goes, and the gems wait for you. And a share of what comes in by road each season is laid aside for you.'),
          line('hl-say', stands >= 0 ? (saleOf(o, s, stands) === 'sale' ? `The market of ${s.name} is for sale on the LEDGER tab: ${deedPrice(o, s, 'market')} gems.` : `The market of ${s.name} is not for sale now.`) : `No market stands in ${s.name}. With a free slot you can build one on the BUILD tab.`, '#ffd27a')));
      } else {
        const deed = s.deeds![slot], stock = stallStock(s), gems = Math.floor(deed.gems ?? 0), left = Object.keys(stock).sort();
        const goods = (id: string, n: number, out: boolean): HTMLDivElement => {
          const url = picOf(m.game, `res_${id}`), img = url ? el('img', 'hl-pic') : null;
          if (img) { img.src = url; img.alt = ''; }
          const r = el('div', 'dp-row', img, el('span', 'dp-grow', `${THINGS[id]?.name ?? id}  x${n}`), el('span', 'dp-note', `${GOOD_NAMES[GOODS_OF[id].g].toLowerCase()}${GOODS_OF[id].units > 1 ? `, ${GOODS_OF[id].units} units each` : ''}`));
          r.dataset.id = `hall:${out ? 'take' : 'leave'}:${id}`; r.tabIndex = 0; r.style.borderColor = css(COLORS[GOODS_OF[id].g]);
          r.addEventListener('click', () => push({ type: 'stall', id, out }));
          return r;
        };
        const mineList = scroller('pack', 0, ...carried.map((id) => goods(id, packCount(p, id), false))), theirs = scroller('stall', 0, ...left.map((id) => goods(id, stock[id], true)));
        if (!carried.length) mineList.append(line('dp-note', 'You carry no goods a stall can sell. It sells what a market\'s counter buys by the unit: grain, meat, ironstone, ingots, pinewood, resin, jade, cloth, tea.'));
        if (!left.length) theirs.append(line('dp-note', 'Nothing lies at your stall.'));
        body.append(
          el('div', 'hl-row',
            act(gems > 0 ? `COLLECT ${gems} GEMS YOUR STALL HAS TAKEN` : 'your stall has taken no gems yet', gems > 0, MINE, 'hall:stall:gems', () => push({ type: 'collect', slot })),
            line('dp-grow hl-right dp-note', `This season the market of ${s.name} can still pay ${purseLeft(o, s)} gems.`)),
          el('div', 'hl-cols',
            el('div', 'hl-col', line('hl-head', 'IN YOUR PACK: click to leave it all here'), mineList),
            el('div', 'hl-col', line('hl-head', 'AT YOUR STALL: click to take it all back'), theirs)),
          foot('What lies at your stall is sold as each season opens, at the full price, as far as the market\'s purse for the new season goes. The gems wait here.',
            `A stall holds ${MARKET.stack} of each thing. What it does not sell stays for the season after. What it sells is spent from the same purse you sell from in person.`,
            'At the board of this market you now sell at the full price yourself: nothing is taken at the counter.'));
      }
    }
    box.append(close);
    root.append(box);
  });
}
