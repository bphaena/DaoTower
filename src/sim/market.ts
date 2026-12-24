// THE MARKET'S COUNTER (Phase 2 of the overworld, piece 2: "The market: buying, selling, shortages you can cause";
// the owner's go, archive N134; the plan is docs/OVERWORLD_PHASE2.md). The numbers: MARKET in src/data/economy.ts.
//
// A settlement with a counter (your home, every town and city, a village with a `market`) sells and buys the four
// goods across it, as things in your pack (GOODS_OF). What you buy leaves the place's storehouse and what you sell
// goes into it: so what the party does is in the world's numbers when the season turns.
//
// THE SHELF AND THE STOREHOUSE ARE TWO NUMBERS (the plan's hole 6). The place's own price follows its whole
// storehouse, which a pack cannot move. The counter's price starts at the place's price and moves as if each unit
// that crosses it were five in the storehouse (one over MARKET.shelf): every unit you buy costs more than the last
// and every unit you sell pays less. So a shelf can be bought out, and seen to be.
//
// WHAT STOPS FREE MONEY: the spread (you pay over the price and are paid under it); the price moving by the unit;
// the shelf (past it a good comes from further off at twice the usual, the most it ever costs: never a closed door);
// the purse (a place pays the party no more in a season than half a gem a head beyond what the party paid it);
// and the room in your pack (MARKET.stack). Gems are counted whole, always against the party: a sum paid is rounded
// up and a sum received down.
//
// WHAT IS KEPT (with the world, rule A2; never on a Floor): `Settlement.counter`, the season's dealings with the
// party (how many units of each good it has put in or taken out, and the gems the place has paid it beyond what it
// paid the place), gone a season after; and `Settlement.demand`, what the party bought there, fading over a year,
// which the place weighs when it next builds (`nextBuilding`). A price is never kept: it is worked out each time.
//
// SERVICES FOLLOW THE BUCKETS (`serviceMult`): the healer and a bed follow food; the smith and a shop's weapons
// follow ore; robes, boots and spare qi follow luxuries; each between half and twice what it cost before. Inside the
// tower nothing follows a market.

import { ECON, GOODS_OF, GOOD_THING, MARKET, SERVICE_GOOD, type Service } from '../data/economy';
import { GOODS, PLACES, type Good } from '../data/overworld';
import { seasonCount } from './clock';
import { crownOf, multOf, useOf, wantAll } from './economy';
import { addToPack, packCount, takeFromPack } from './inventory';
import { settlementAt, type Counter, type Overworld, type Settlement } from './overworld';
import type { Player, World } from './types';

const none = (): Record<Good, number> => ({ food: 0, ore: 0, wood: 0, lux: 0 });

/** Does this settlement keep a counter: your home, a town or a city, a village that has built a market. */
export const hasCounter = (s: Settlement | null | undefined): s is Settlement => !!s && (!!s.home || s.tier >= PLACES.townTier || s.buildings.includes('market'));

/** The settlement whose counter the party stands at (a place with a market's board in it), or null. */
export function counterAt(w: World): Settlement | null {
  if (w.loc.kind !== 'overworld' || !w.floor.props.some((q) => q.kind === 'board')) return null;
  const s = settlementAt(w.overworld, w.loc.nodeId);
  return hasCounter(s) ? s : null;
}

/** This season's dealings between a place and the party, to read (nothing is written: a season with none reads as nothing). */
export function counterOf(o: Overworld, s: Settlement): Counter {
  const season = seasonCount(o.day);
  return s.counter && s.counter.season === season ? s.counter : { season, net: none(), out: 0 };
}
/** The same to write to: begun afresh when the season has turned (last season's units are kept one season more, for the reasons of a price). */
function openCounter(o: Overworld, s: Settlement): Counter {
  const season = seasonCount(o.day), was = s.counter;
  if (was && was.season === season) return was;
  const last = was && was.season === season - 1 && GOODS.some((g) => was.net[g] !== 0) ? { ...was.net } : undefined;
  return (s.counter = { season, net: none(), out: 0, ...(last ? { last } : {}) });
}

/** What a place needs of a good for one season: what its people (and its court, and its host) use. */
const needOf = (o: Overworld, s: Settlement, g: Good): number => useOf(o, s, g) + (g === 'food' ? crownOf(o, s, g) : 0);
/** Has a `market` been built here (a smaller spread). */
const spreadOf = (s: Settlement) => (s.buildings.includes('market') ? MARKET.spreadMarket : MARKET.spread);
/** The most a unit of anything costs at this counter, as a share of the usual: what it comes in for from further off; less at your home (the owner, archive N130). */
export const capOf = (s: Settlement): number => (s.home ? Math.min(MARKET.homeCap, MARKET.importMult) : MARKET.importMult);

/** A market's purse for the season, in gems: what it can pay the party beyond what the party has paid it. */
export const purseOf = (_o: Overworld, s: Settlement): number => Math.floor(s.people * MARKET.purseHead);
/** What is left of it. */
export const purseLeft = (o: Overworld, s: Settlement): number => Math.max(0, purseOf(o, s) - counterOf(o, s).out);

/** What a place held of a good as the season opened for the party: its stores without what the party has since put in or taken out. */
const openStore = (o: Overworld, s: Settlement, g: Good): number => s.stores[g] - counterOf(o, s).net[g];
/** The shelf as the season opened: a share of what the place held above one season of its own need, in whole units. */
export const shelfOpen = (o: Overworld, s: Settlement, g: Good): number => Math.floor(MARKET.shelf * Math.max(0, openStore(o, s, g) - needOf(o, s, g)));
/** What is on the shelf now: what it opened with, less what the party bought, and what the party sold on top. */
export const shelfLeft = (o: Overworld, s: Settlement, g: Good): number => Math.max(0, shelfOpen(o, s, g) + counterOf(o, s).net[g]);

/**
 * The counter's price for a unit of a good, in gems, before the spread, when the party has put `net` units in (taken
 * out: below zero) this season: the place's own price where nothing has crossed the counter, and from there as if
 * each unit were five in the storehouse. Never over what the good comes in for from further off, never under the
 * least a full shelf pays.
 */
export function midPrice(o: Overworld, s: Settlement, g: Good, net: number, want: number = wantAll(o, s)[g]): number {
  const mult = multOf(openStore(o, s, g) + net / MARKET.shelf, want);
  return ECON.base[g] * Math.max(MARKET.glutMult, Math.min(capOf(s), mult));
}

export interface Deal { n: number; gems: number; shelf: number } // so many things; so many gems for them all; of them, so many units off the shelf (the rest from further off)

/**
 * What buying `n` things of a good would cost here: unit by unit, each dearer than the last; past the shelf at the
 * price of what comes from further off. No more than the buyer can pay for, and no more than fit in the pack
 * (`room`). Gems are rounded up.
 */
export function buyDeal(o: Overworld, s: Settlement, g: Good, n: number, gems = Infinity, room = Infinity): Deal {
  const want = wantAll(o, s)[g], sp = spreadOf(s).buy, units = GOODS_OF[GOOD_THING[g]].units, far = ECON.base[g] * capOf(s);
  let net = counterOf(o, s).net[g], left = shelfLeft(o, s, g), sum = 0;
  const deal: Deal = { n: 0, gems: 0, shelf: 0 };
  for (let i = 0; i < Math.min(n, room); i++) {
    let cost = 0, off = 0;
    for (let u = 0; u < units; u++) {
      if (left - off >= 1) { off++; cost += sp * midPrice(o, s, g, net - off, want); } else cost += sp * far;
    }
    if (Math.ceil(sum + cost - 1e-9) > gems) break;
    sum += cost; net -= off; left -= off;
    deal.n++; deal.shelf += off; deal.gems = Math.ceil(sum - 1e-9);
  }
  return deal;
}
/**
 * What selling `n` of a thing would bring here: unit by unit, each for less than the last, and no more in all than
 * the market's purse still holds. Gems are rounded down.
 */
export function sellDeal(o: Overworld, s: Settlement, id: string, n: number): Deal {
  const def = GOODS_OF[id], deal: Deal = { n: 0, gems: 0, shelf: 0 };
  if (!def) return deal;
  const want = wantAll(o, s)[def.g], sp = spreadOf(s).sell, purse = purseLeft(o, s);
  let net = counterOf(o, s).net[def.g], sum = 0;
  for (let i = 0; i < n; i++) {
    let pay = 0;
    for (let u = 1; u <= def.units; u++) pay += sp * midPrice(o, s, def.g, net + u, want);
    if (Math.floor(sum + pay + 1e-9) > purse) break;
    sum += pay; net += def.units;
    deal.n++; deal.shelf += def.units; deal.gems = Math.floor(sum + 1e-9);
  }
  return deal;
}

/** The room a pack has for more of the thing a counter hands over for this good. */
export const packRoom = (p: Player, g: Good): number => Math.max(0, MARKET.stack - packCount(p, GOOD_THING[g]));

/**
 * Buy up to `n` of a good at the counter the party stands at: as many as the buyer can pay for and carry. They come
 * out of the place's stores as far as its shelf goes. Returns how many were bought.
 */
export function buyGood(w: World, p: Player, g: Good, n: number): number {
  const s = counterAt(w), o = w.overworld;
  if (!s || !(n >= 1)) return 0;
  const deal = buyDeal(o, s, g, Math.floor(n), p.gems, packRoom(p, g));
  if (deal.n < 1) return 0;
  const c = openCounter(o, s), units = deal.n * GOODS_OF[GOOD_THING[g]].units;
  s.stores[g] = Math.max(0, s.stores[g] - deal.shelf);
  c.net[g] -= deal.shelf; c.out -= deal.gems;
  p.gems -= deal.gems;
  addToPack(p, GOOD_THING[g], deal.n);
  (s.demand ??= {})[g] = (s.demand[g] ?? 0) + units; // (what the party asks for is remembered: `nextBuilding`)
  return deal.n;
}
/**
 * Sell up to `n` of a thing from the pack at the counter the party stands at: as many as the purse still pays for.
 * They go into the place's stores. Returns how many were sold.
 */
export function sellGood(w: World, p: Player, id: string, n: number): number {
  const s = counterAt(w), o = w.overworld, def = GOODS_OF[id];
  if (!s || !def || !(n >= 1)) return 0;
  const deal = sellDeal(o, s, id, Math.min(Math.floor(n), packCount(p, id)));
  if (deal.n < 1 || !takeFromPack(p, id, deal.n)) return 0;
  const c = openCounter(o, s);
  s.stores[def.g] += deal.shelf;
  c.net[def.g] += deal.shelf; c.out += deal.gems;
  p.gems += deal.gems;
  return deal.n;
}

/** One line of a market's board: a good, what it costs here today and at the counter, and what the party could do. */
export interface BoardRow {
  g: Good; thing: string;
  price: number; mult: number; // the place's own price today, and as a share of the usual
  buy: number; sell: number; // the next one at the counter: to buy, to sell (gems, not rounded)
  shelf: number; open: number; // on the shelf now, and as the season opened
  far: boolean; // the shelf is empty: what you buy comes from further off
}
/** The board of the settlement's market: the four goods. */
export function boardOf(o: Overworld, s: Settlement): BoardRow[] {
  const want = wantAll(o, s), c = counterOf(o, s), sp = spreadOf(s);
  return GOODS.map((g) => {
    const mult = multOf(s.stores[g], want[g]), shelf = shelfLeft(o, s, g), units = GOODS_OF[GOOD_THING[g]].units;
    let buy = 0, sell = 0;
    for (let u = 1; u <= units; u++) {
      buy += sp.buy * (shelf >= u ? midPrice(o, s, g, c.net[g] - u, want[g]) : ECON.base[g] * capOf(s));
      sell += sp.sell * midPrice(o, s, g, c.net[g] + u, want[g]);
    }
    return { g, thing: GOOD_THING[g], price: ECON.base[g] * mult, mult, buy, sell, shelf, open: shelfOpen(o, s, g), far: shelf < 1 };
  });
}

/**
 * SERVICES FOLLOW THE BUCKETS: what a service costs where the party stands, as a share of what it cost before
 * prices. By the place's own price of the good it follows, never under half and never over twice; at your home
 * never over one and a half times (the owner, archive N130). Inside the tower, in your house and in the wilds: 1.
 */
export function serviceMult(w: World, what: Service): number {
  if (w.loc.kind !== 'overworld' || w.floor.def.kind !== 'place') return 1;
  const s = settlementAt(w.overworld, w.loc.nodeId);
  return s ? serviceAt(w.overworld, s, what) : 1;
}
/** The same for any settlement (the tests and the board read it). */
export function serviceAt(o: Overworld, s: Settlement, what: Service): number {
  const g = SERVICE_GOOD[what], m = multOf(s.stores[g], wantAll(o, s)[g]);
  return Math.max(MARKET.service.least, Math.min(s.home ? MARKET.homeCap : MARKET.service.most, m));
}
/** An inn's bed for the night, in gems, where the party stands. */
export const bedPrice = (w: World): number => Math.max(1, Math.round(MARKET.innBed * serviceMult(w, 'bed')));

/**
 * When a season turns: what the party bought in each place fades (and is forgotten under one unit), and dealings
 * older than last season's are forgotten. Called from `tickSeason`.
 */
export function marketSeason(o: Overworld): void {
  const season = seasonCount(o.day);
  for (const s of o.settlements) {
    if (s.counter && s.counter.season < season - 1) delete s.counter;
    if (!s.demand) continue;
    let any = false;
    for (const g of GOODS) {
      const n = (s.demand[g] ?? 0) * MARKET.demandFade;
      if (n >= 1) { s.demand[g] = n; any = true; } else delete s.demand[g];
    }
    if (!any) delete s.demand;
  }
}

/** The good the party has asked a place for most, measured against what the place itself uses of it in a season, if that is enough to build for (MARKET.demandBuilds); else null. */
export function askedFor(o: Overworld, s: Settlement): Good | null {
  if (!s.demand) return null;
  let best: Good | null = null, top = MARKET.demandBuilds;
  for (const g of GOODS) {
    const share = (s.demand[g] ?? 0) / Math.max(1, needOf(o, s, g));
    if (share >= top) { top = share; best = g; }
  }
  return best;
}
