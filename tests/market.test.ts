// THE MARKET'S COUNTER (Phase 2 of the overworld, piece 2: "The market: buying, selling, shortages you can cause";
// the owner's go, archive N134). Buying and selling the four goods across a settlement's counter, what stops free
// money, services that follow prices, shortages you can see and cause, what you buy shaping what gets built, and
// THE SOFT FLOOR: a fighter who trades nothing is never locked out (the owner's brief, archive N129).

import { describe, expect, it } from 'vitest';
import { TOWN } from '../src/data/balance';
import { ECON, GOODS_OF, GOOD_THING, MARKET, SERVICE_GOOD, type Service } from '../src/data/economy';
import { GOODS, PLACES, YEAR_DAYS, type Good } from '../src/data/overworld';
import { floorPurse } from '../src/sim/ceiling';
import { seasonCount } from '../src/sim/clock';
import { multOf, priceOf, priceParts, useOf, wantAll } from '../src/sim/economy';
import { isArmor } from '../src/sim/gear';
import { headlineOf } from '../src/sim/headline';
import { deedPrice } from '../src/sim/buildings';
import { makeGear } from '../src/sim/gear';
import { roadsFrom, settlementAt, type Overworld, type Settlement } from '../src/sim/overworld';
import { boardWhy, priceWords } from '../src/sim/pricewords';
import { fromSave, migrate, toSave } from '../src/sim/save';
import { nextBuilding } from '../src/sim/settlements';
import {
  addToPack, askedFor, bedPrice, boardOf, buyDeal, buyGood, capOf, counterAt, counterOf, createWorld, enterPlace, enterTower, hasCounter, hasMarket, healCost, healPrice, interactTarget,
  barterLoot, buyWare, lootOf, placeLines, sellLoot, waresOf,
  midPrice, packCount, packRoom, passTime, purseLeft, purseOf, qiPrice, repairCost, repairPrice, sellDeal, sellGood, serviceAt, serviceMult, shelfLeft, shelfOpen, shopPrice, shopStock,
} from '../src/sim/sim';
import type { World } from '../src/sim/types';
import { advanceWorld, makeWorld } from '../src/sim/worldgen';
import { act, open } from './helpers';
import { hereFloor } from '../src/sim/here';

const SEEDS = [7919, 23757, 63352, 15838, 31676];
const BLANK = /undefined|NaN|null|\[object|Infinity/;
const things = Object.keys(GOODS_OF);
const MAKES: Record<Good, string> = { food: 'farm', ore: 'mine', wood: 'sawmill', lux: 'workshop' }; // (the building that makes each good)
/** A world with the party standing in a town (not the home) that has a shelf of every good, or the first town. */
function inTown(seed: number, pick: (o: Overworld, s: Settlement) => boolean = () => true): { w: World; o: Overworld; s: Settlement } {
  const w = createWorld(seed), o = w.overworld;
  const s = o.settlements.find((x) => !x.home && x.tier >= PLACES.townTier && pick(o, x)) ?? o.settlements.find((x) => !x.home && x.tier >= PLACES.townTier)!;
  enterPlace(w, s.node);
  w.players[0].gems = 1_000_000;
  return { w, o, s };
}
const gemsOf = (w: World): number => w.players[0].gems;

describe('where a board stands: on the square of every settlement (the owner, archive N138); a market at your home, in every town and city, in a village that has built one', () => {
  it('a board stands on the square of each settlement and of no other place; E opens it, and the prompt says what is dear and cheap there', () => {
    let boards = 0, bare = 0, notes = 0, plain = 0;
    for (const seed of SEEDS.slice(0, 3)) {
      const w = createWorld(seed), o = w.overworld, p = w.players[0], before = boards;
      for (const n of o.nodes) {
        const s = settlementAt(o, n.id);
        enterPlace(w, n.id);
        const has = hereFloor(w).props.filter((q) => q.kind === 'board').length;
        expect(has, `seed ${seed}: ${n.name}`).toBe(hasCounter(s) ? 1 : 0);
        expect(!!counterAt(w)).toBe(hasCounter(s));
        if (!has) { bare++; continue; }
        boards++;
        expect(hasCounter(s)).toBe(!!s);
        expect(hasMarket(s)).toBe(!!s && (!!s.home || s.tier >= PLACES.townTier || s.buildings.includes('market')));
        if (!hasMarket(s)) plain++;
        const board = open(w, 'board');
        expect(p.menu?.kind, `seed ${seed}: ${n.name}`).toBe('market');
        p.menu = null;
        const t = interactTarget(w, p)!;
        expect(t.prop).toBe(board); expect(t.label).toMatch(hasMarket(s) ? /MARKET/ : /TRADE BOARD/);
        // the place says which it is as you walk in (but for your home and a town, which say what else they have), and on the map
        if (!hasMarket(s)) expect(hereFloor(w).def.objective).toMatch(/TRADE BOARD/);
        expect(placeLines(w, n.id, true).some((l) => (hasMarket(s) ? /^A market: / : /^A trade board: /).test(l)), `seed ${seed}: ${n.name}`).toBe(true);
        if (t.note) { notes++; expect(t.note).toMatch(/^(High|Cheap) here: /); expect(t.note).not.toMatch(BLANK); }
      }
      expect(hasMarket(o.settlements.find((x) => x.home)!)).toBe(true);
      expect(boards - before).toBe(o.nodes.filter((n) => settlementAt(o, n.id)).length);
    }
    expect(boards).toBeGreaterThan(40); expect(bare).toBeGreaterThan(20); expect(notes).toBeGreaterThan(5); expect(plain).toBeGreaterThan(10);
  });

  it('a plain village\'s trade board buys and sells the four goods out of its own purse and shelf, and nothing else: no wares, no materials, no gear, no trade of gear for goods', () => {
    let tried = 0;
    for (const seed of SEEDS) {
      const w = createWorld(seed), o = w.overworld, p = w.players[0];
      for (const s of o.settlements.filter((x) => !hasMarket(x)).slice(0, 4)) {
        tried++;
        enterPlace(w, s.node);
        expect(counterAt(w)).toBe(s);
        open(w, 'board');
        expect(p.menu?.kind).toBe('market');
        // the four goods, both ways, inside the purse
        p.pack = {}; p.gems = 1_000_000;
        const purse = purseLeft(o, s);
        expect(purse).toBeGreaterThan(0); expect(purse).toBe(purseOf(o, s));
        for (const g of GOODS) {
          const had = p.gems, n = buyGood(w, p, g, 2);
          expect(n, `seed ${seed}: ${s.name}: ${g}`).toBe(2); expect(p.gems).toBeLessThan(had);
          const mid = p.gems, sold = sellGood(w, p, GOOD_THING[g], 2);
          expect(sold).toBeGreaterThan(0); expect(p.gems).toBeGreaterThan(mid); expect(p.gems).toBeLessThan(had); // (there and back always loses)
        }
        p.gems = 0;
        addToPack(p, GOOD_THING.wood, 99);
        sellGood(w, p, GOOD_THING.wood, 99);
        expect(p.gems).toBeLessThanOrEqual(purseOf(o, s) + 1_000_000); expect(purseLeft(o, s)).toBeGreaterThanOrEqual(0);
        // nothing else crosses it
        p.gems = 1_000_000; p.pack = {};
        for (const row of waresOf(o, s, w.run.order)) expect(buyWare(w, p, row.id, 1)).toBe(0);
        expect(buyWare(w, p, 'hempcloth', 1)).toBe(0);
        act(w, { type: 'buyWare', id: 'hempcloth', n: 1 });
        expect(packCount(p, 'hempcloth')).toBe(0);
        for (const id of ['ironingot', 'pineresin', 'hempcloth']) { addToPack(p, id, 3); expect(sellGood(w, p, id, 3), id).toBe(0); expect(packCount(p, id)).toBe(3); }
        p.spares = [makeGear(w.nextId++, 'dart', 1)];
        const ref = lootOf(p)[0].ref, gems = p.gems;
        expect(sellLoot(w, p, ref)).toBe(0); expect(barterLoot(w, p, ref, 'food')).toBe(0);
        act(w, { type: 'sellLoot', ref });
        expect(p.spares.length).toBe(1); expect(p.gems).toBe(gems);
        expect(JSON.stringify(s.stores)).not.toMatch(BLANK);
        p.menu = null;
      }
    }
    expect(tried).toBeGreaterThan(10);
  });

  it('a village that builds a market has a market: its board then sells wares and buys gear', () => {
    const w = createWorld(SEEDS[0]), o = w.overworld, p = w.players[0];
    const s = o.settlements.find((x) => !hasMarket(x))!;
    s.buildings.push('market');
    expect(hasMarket(s)).toBe(true);
    enterPlace(w, s.node);
    open(w, 'board');
    p.gems = 1_000_000; p.pack = {};
    expect(buyWare(w, p, 'hempcloth', 1) + (waresOf(o, s, w.run.order).some((r) => r.id === 'hempcloth') ? 0 : 1)).toBe(1); // (cloth is on the board unless luxuries run short there)
    p.spares = [makeGear(w.nextId++, 'dart', 0)];
    p.gems = 0;
    expect(sellLoot(w, p, lootOf(p)[0].ref)).toBeGreaterThan(0);
    expect(p.spares.length).toBe(0);
  });
});

describe('the counter: a price that starts at the place\'s own and moves by the unit', () => {
  it('with nothing bought or sold the counter stands at the place\'s price (never over what a good comes in for from afar); you pay over it and are paid under it, less so where a market is built', () => {
    for (const seed of SEEDS) {
      const o = makeWorld(seed);
      for (const s of o.settlements.filter(hasCounter)) {
        const want = wantAll(o, s), sp = s.buildings.includes('market') ? MARKET.spreadMarket : MARKET.spread;
        for (const row of boardOf(o, s)) {
          const g = row.g, base = ECON.base[g];
          expect(row.price).toBeCloseTo(priceOf(o, s, g), 9);
          expect(midPrice(o, s, g, 0, want[g])).toBeCloseTo(Math.max(MARKET.glutMult * base, Math.min(capOf(s) * base, row.price)), 9);
          for (const n of [row.buy, row.sell, row.price]) expect(Number.isFinite(n) && n > 0, `seed ${seed}: ${s.name}, ${g}`).toBe(true);
          expect(row.buy).toBeGreaterThan(row.sell);
          expect(row.buy).toBeLessThanOrEqual(sp.buy * capOf(s) * base + 1e-9); // (the soft floor: never over twice the usual and the spread)
          expect(row.sell).toBeGreaterThanOrEqual(sp.sell * MARKET.glutMult * base - 1e-9);
          expect(row.shelf).toBe(shelfOpen(o, s, g)); expect(row.far).toBe(row.shelf < 1);
        }
        expect(capOf(s)).toBe(s.home ? MARKET.homeCap : MARKET.importMult);
        expect(sp.buy).toBeGreaterThan(1); expect(sp.sell).toBeLessThan(1);
      }
    }
    expect(MARKET.spreadMarket.buy).toBeLessThan(MARKET.spread.buy); expect(MARKET.spreadMarket.sell).toBeGreaterThan(MARKET.spread.sell);
  });

  it('every one you buy costs as much as the last or more, and every one you sell pays as much or less', () => {
    for (const seed of SEEDS) {
      const o = makeWorld(seed);
      for (const s of o.settlements.filter(hasCounter)) for (const g of GOODS) {
        let lastBuy = 0, lastSell = Infinity;
        for (let n = 1; n <= 40; n++) {
          const b = buyDeal(o, s, g, n).gems - buyDeal(o, s, g, n - 1).gems, d = sellDeal(o, s, GOOD_THING[g], n), was = sellDeal(o, s, GOOD_THING[g], n - 1);
          expect(b + 1, `seed ${seed}: ${s.name}, ${g}, the ${n}th bought`).toBeGreaterThanOrEqual(lastBuy); // (whole gems: within one of the last)
          lastBuy = Math.max(lastBuy, b);
          if (d.n < n) break; // (the purse is spent)
          const pay = d.gems - was.gems;
          expect(pay - 1).toBeLessThanOrEqual(lastSell);
          lastSell = Math.min(lastSell, pay);
        }
      }
    }
  });

  it('what you buy comes off the shelf and out of the place\'s stores; past the shelf it comes from further off at twice the usual, and the stores are not touched', () => {
    let far = 0, shelved = 0;
    for (const seed of SEEDS) {
      const { w, o, s } = inTown(seed, (o2, x) => GOODS.every((g) => shelfOpen(o2, x, g) >= 3));
      const p = w.players[0];
      for (const g of GOODS) {
        const open0 = shelfOpen(o, s, g), store = s.stores[g], thing = GOOD_THING[g], had = packCount(p, thing), gems = p.gems;
        if (open0 < 3) continue;
        shelved++;
        const deal = buyDeal(o, s, g, 2, p.gems, packRoom(p, g));
        expect(buyGood(w, p, g, 2)).toBe(2);
        expect(packCount(p, thing)).toBe(had + 2); expect(p.gems).toBe(gems - deal.gems);
        expect(s.stores[g]).toBeCloseTo(store - 2, 9); expect(shelfLeft(o, s, g)).toBe(open0 - 2); expect(shelfOpen(o, s, g)).toBe(open0); // (the shelf it opened with is remembered)
        expect(counterOf(o, s).net[g]).toBe(-2); expect(s.demand?.[g]).toBe(2);
        // buy the rest of the shelf, and more: the rest comes from afar
        let guard = 0;
        while (shelfLeft(o, s, g) > 0 && guard++ < 200) { p.pack = {}; const n = Math.min(MARKET.stack, shelfLeft(o, s, g)), rest = buyDeal(o, s, g, n, p.gems, packRoom(p, g)); expect(buyGood(w, p, g, n)).toBe(rest.n); expect(rest.shelf).toBe(n); }
        {
          far++;
          expect(shelfLeft(o, s, g)).toBe(0); expect(s.stores[g]).toBeCloseTo(store - open0, 9);
          // one more: at the price of what comes from afar, and the store stands
          const one = buyDeal(o, s, g, 1), before = s.stores[g];
          expect(one.shelf).toBe(0); expect(one.gems).toBe(Math.ceil(MARKET.spread.buy * MARKET.importMult * ECON.base[g] * (s.buildings.includes('market') ? MARKET.spreadMarket.buy / MARKET.spread.buy : 1) - 1e-9));
          p.pack = {};
          expect(buyGood(w, p, g, 1)).toBe(1); expect(s.stores[g]).toBe(before);
          expect(boardOf(o, s).find((r) => r.g === g)!.far).toBe(true);
        }
        expect(s.stores[g]).toBeGreaterThanOrEqual(0);
      }
    }
    expect(shelved).toBeGreaterThan(8); expect(far).toBeGreaterThan(4);
  });

  it('what you sell goes into the place\'s stores, for gems out of its purse: when the purse is spent it buys nothing more that season', () => {
    for (const seed of SEEDS) {
      const { w, o, s } = inTown(seed);
      const p = w.players[0], purse = purseOf(o, s);
      expect(purse).toBe(Math.floor(s.people * MARKET.purseHead)); expect(purseLeft(o, s)).toBe(purse);
      p.gems = 0;
      for (const g of GOODS) {
        const thing = GOOD_THING[g], store = s.stores[g];
        addToPack(p, thing, 5);
        const deal = sellDeal(o, s, thing, 5), gems = p.gems;
        expect(sellGood(w, p, thing, 5)).toBe(deal.n);
        expect(p.gems).toBe(gems + deal.gems); expect(packCount(p, thing)).toBe(5 - deal.n);
        expect(s.stores[g]).toBeCloseTo(store + deal.n, 9); expect(counterOf(o, s).net[g]).toBe(deal.n);
      }
      // sell until it pays no more: never more than the purse in all
      p.pack = {}; addToPack(p, GOOD_THING.lux, 100_000);
      let guard = 0;
      while (sellGood(w, p, GOOD_THING.lux, 500) > 0 && guard++ < 1000);
      expect(p.gems).toBeLessThanOrEqual(purse); expect(p.gems).toBeGreaterThan(purse - ECON.base.lux * 3); // (all of it but the last coins)
      expect(purseLeft(o, s)).toBe(purse - p.gems);
      expect(sellDeal(o, s, GOOD_THING.lux, 1).gems).toBeLessThanOrEqual(purseLeft(o, s));
      // what you pay the place it can pay back
      p.gems = 5000; p.pack = {};
      const left = purseLeft(o, s), paid = buyDeal(o, s, 'wood', 20, p.gems, packRoom(p, 'wood')).gems;
      buyGood(w, p, 'wood', 20);
      expect(purseLeft(o, s)).toBe(left + paid);
      // nothing that is not a good is taken, and nothing you do not have
      expect(sellGood(w, p, 'emberroot', 1)).toBe(0); expect(sellGood(w, p, GOOD_THING.ore, 1)).toBe(0);
    }
  });

  it('a stack in your pack holds so many when bought, and you buy no more than you can pay for', () => {
    const { w, o, s } = inTown(SEEDS[0]);
    const p = w.players[0];
    p.pack = {}; addToPack(p, GOOD_THING.food, MARKET.stack - 3);
    expect(packRoom(p, 'food')).toBe(3);
    expect(buyGood(w, p, 'food', 50)).toBe(3); expect(buyGood(w, p, 'food', 1)).toBe(0);
    p.pack = {}; p.gems = buyDeal(o, s, 'ore', 4).gems; // (enough for four)
    expect(buyGood(w, p, 'ore', 10)).toBe(4); expect(p.gems).toBeLessThan(buyDeal(o, s, 'ore', 1).gems);
    p.gems = 0;
    expect(buyGood(w, p, 'ore', 1)).toBe(0);
  });

  it('by the board\'s actions: bought and sold only with the board open, standing at it', () => {
    const { w } = inTown(SEEDS[1]);
    const p = w.players[0];
    p.pack = {};
    act(w, { type: 'buyGood', g: 'ore', n: 3 });
    expect(packCount(p, GOOD_THING.ore)).toBe(0); // (no menu: nothing)
    open(w, 'board');
    act(w, { type: 'buyGood', g: 'ore', n: 3 });
    expect(packCount(p, GOOD_THING.ore)).toBe(3);
    const gems = p.gems;
    act(w, { type: 'sellGood', id: GOOD_THING.ore, n: 2 });
    expect(packCount(p, GOOD_THING.ore)).toBe(1); expect(p.gems).toBeGreaterThan(gems);
    // in the wilds and in the tower there is no counter
    enterTower(w, 0, 0);
    expect(counterAt(w)).toBeNull(); expect(buyGood(w, p, 'ore', 1)).toBe(0); expect(sellGood(w, p, GOOD_THING.ore, 1)).toBe(0);
  });
});

describe('what stops free money (the plan: the spread, the price by the unit, the shelf, the purse, the room in your pack)', () => {
  it('a trader who buys and sells at one counter always ends poorer, whatever the good, the amount and the order', () => {
    let rounds = 0;
    for (const seed of SEEDS) {
      const w = createWorld(seed), o = w.overworld, p = w.players[0];
      for (const s of o.settlements.filter(hasCounter).slice(0, 8)) {
        enterPlace(w, s.node);
        for (const g of GOODS) for (const n of [1, 7, 40, MARKET.stack]) {
          const thing = GOOD_THING[g];
          // buy, then sell it all back
          p.pack = {}; p.gems = 100_000;
          const got = buyGood(w, p, g, n);
          expect(got).toBe(n);
          let guard = 0;
          while (packCount(p, thing) > 0 && sellGood(w, p, thing, packCount(p, thing)) > 0 && guard++ < 50);
          expect(p.gems, `seed ${seed}: ${s.name}, ${n} ${g} bought and sold back`).toBeLessThan(100_000);
          // sell, then buy it all back
          p.pack = {}; addToPack(p, thing, n); p.gems = 100_000;
          const sold = sellGood(w, p, thing, n);
          if (sold > 0) { buyGood(w, p, g, sold); expect(p.gems, `seed ${seed}: ${s.name}, ${sold} ${g} sold and bought back`).toBeLessThan(100_000); }
          rounds++;
        }
      }
    }
    expect(rounds).toBeGreaterThan(300);
  });

  it('the best run between two markets: each trip in a season earns less than the last, and a season of it earns no more than the purse of the place sold in', () => {
    let runs = 0, gained = 0;
    for (const seed of SEEDS) {
      const w = createWorld(seed), o = w.overworld, p = w.players[0];
      // the dearest gap in this world: buy a good where one of it is cheapest, sell where it pays most
      const counters = o.settlements.filter(hasCounter);
      let best: { a: Settlement; b: Settlement; g: Good; gap: number } | null = null;
      for (const g of GOODS) for (const a of counters) for (const b of counters) {
        if (a === b) continue;
        const gap = sellDeal(o, b, GOOD_THING[g], 1).gems - buyDeal(o, a, g, 1).gems;
        if (!best || gap > best.gap) best = { a, b, g, gap };
      }
      if (!best || best.gap <= 0) continue;
      runs++;
      const { a, b, g } = best, thing = GOOD_THING[g], purse = purseOf(o, b);
      p.gems = 1_000_000; p.pack = {};
      const start = p.gems, trips: number[] = [];
      for (let trip = 0; trip < 6; trip++) {
        const before = p.gems;
        // (as many as are worth the road: while the next one costs less there than it pays here)
        let n = 0;
        while (n < MARKET.stack && buyDeal(o, a, g, n + 1).gems - buyDeal(o, a, g, n).gems < sellDeal(o, b, thing, n + 1).gems - sellDeal(o, b, thing, n).gems && sellDeal(o, b, thing, n + 1).n === n + 1) n++;
        enterPlace(w, a.node); if (n) buyGood(w, p, g, n);
        enterPlace(w, b.node);
        let guard = 0;
        while (packCount(p, thing) > 0 && sellGood(w, p, thing, packCount(p, thing)) > 0 && guard++ < 50);
        // (what the purse did not take is carried back and sold where it was bought: a loss)
        if (packCount(p, thing) > 0) { enterPlace(w, a.node); guard = 0; while (packCount(p, thing) > 0 && sellGood(w, p, thing, packCount(p, thing)) > 0 && guard++ < 50); p.pack = {}; }
        trips.push(p.gems - before);
      }
      for (let i = 1; i < trips.length; i++) expect(trips[i], `seed ${seed}: trip ${i + 1} of ${g} from ${a.name} to ${b.name}: ${trips.join(', ')}`).toBeLessThanOrEqual(trips[i - 1]);
      expect(trips[0]).toBeGreaterThan(0); expect(Math.min(...trips)).toBeGreaterThanOrEqual(0); // (a trader who counts never loses on a trip: he stays home)
      expect(p.gems - start, `seed ${seed}: ${trips.join(', ')}`).toBeLessThanOrEqual(purse);
      gained += Math.max(0, p.gems - start);
    }
    expect(runs).toBeGreaterThan(2); expect(gained).toBeGreaterThan(0); // (it is worth doing: and bounded)
  });

  it('a trader who walks every market of a world in a season, buying wherever cheap and selling wherever dear, takes out no more than the purses hold', () => {
    for (const seed of SEEDS.slice(0, 3)) {
      const w = createWorld(seed), o = w.overworld, p = w.players[0];
      const counters = o.settlements.filter(hasCounter), purses = counters.reduce((n, s) => n + purseOf(o, s), 0);
      p.gems = 1_000_000; p.pack = {};
      for (let round = 0; round < 3; round++) for (const s of counters) {
        enterPlace(w, s.node);
        for (const g of GOODS) { const thing = GOOD_THING[g]; if (packCount(p, thing) > 0) sellGood(w, p, thing, packCount(p, thing)); }
        for (const row of boardOf(o, s)) if (row.mult <= 0.9) buyGood(w, p, row.g, MARKET.stack);
      }
      expect(p.gems - 1_000_000).toBeLessThanOrEqual(purses);
      for (const s of counters) { expect(counterOf(o, s).out).toBeLessThanOrEqual(purseOf(o, s)); for (const g of GOODS) expect(s.stores[g]).toBeGreaterThanOrEqual(0); }
    }
  });
});

describe('the season\'s dealings are kept with the world, and gone when the season has turned', () => {
  it('the shelf and the purse are new each season; what you did is in the place\'s stores, and named among the reasons for its price this season and the next', () => {
    const { w, o, s } = inTown(SEEDS[2], (o2, x) => shelfOpen(o2, x, 'ore') >= 10);
    const p = w.players[0];
    p.pack = {};
    const open0 = shelfOpen(o, s, 'ore'), store = s.stores.ore, before = priceOf(o, s, 'ore');
    const bought = buyGood(w, p, 'ore', Math.min(MARKET.stack, open0));
    expect(bought).toBeGreaterThanOrEqual(10);
    expect(priceOf(o, s, 'ore')).toBeGreaterThanOrEqual(before); // (its own price moves, a little: the storehouse is large)
    expect(s.stores.ore).toBeCloseTo(store - bought, 9);
    const named = priceParts(o, s, 'ore').causes.find((c) => c.k === 'party');
    // (the rule's own line: so much of what the place uses in a season)
    if (bought >= ECON.soldNamed * useOf(o, s, 'ore')) { expect(named?.n).toBe(bought); expect(named?.at).toBe(0); expect(priceWords(o, s, 'ore')).not.toMatch(BLANK); }
    // it survives a save
    const w2 = fromSave(migrate(JSON.parse(JSON.stringify(toSave(w))))!, 5)!, s2 = w2.overworld.settlements.find((x) => x.id === s.id)!;
    expect(s2.counter).toEqual(s.counter); expect(s2.demand).toEqual(s.demand);
    // the season turns: a new shelf, a whole purse, last season's units kept one season more for the reasons
    const season = seasonCount(o.day);
    const left = purseLeft(o, s);
    p.gems = 0; addToPack(p, GOOD_THING.lux, 30); sellGood(w, p, GOOD_THING.lux, 30);
    expect(purseLeft(o, s)).toBe(left - p.gems); expect(p.gems).toBeGreaterThan(0);
    passTime(w, YEAR_DAYS / 4);
    expect(seasonCount(o.day)).toBe(season + 1);
    const s3 = o.settlements.find((x) => x.id === s.id);
    if (!s3 || !hasCounter(s3)) return; // (the world lived a season: the town may have fallen)
    expect(counterOf(o, s3).net.ore).toBe(0); expect(purseLeft(o, s3)).toBe(purseOf(o, s3)); expect(shelfLeft(o, s3, 'ore')).toBe(shelfOpen(o, s3, 'ore'));
    const later = priceParts(o, s3, 'ore').causes.find((c) => c.k === 'party');
    if (later) { expect(later.at).toBe(1); expect(later.n).toBe(bought); expect(priceWords(o, s3, 'ore')).toMatch(/a wandering cultivator bought \d+ here last season/); }
    // and gone a season after that
    passTime(w, YEAR_DAYS / 2);
    const s4 = o.settlements.find((x) => x.id === s.id);
    if (s4) { expect(s4.counter).toBeUndefined(); expect(priceParts(o, s4, 'ore').causes.some((c) => c.k === 'party')).toBe(false); }
  });

  it('the board\'s one line for a good is made of the price\'s own terms, and reads', () => {
    let lines = 0;
    for (const seed of SEEDS) {
      const o = makeWorld(seed);
      for (const s of o.settlements.filter(hasCounter)) for (const g of GOODS) {
        const line = boardWhy(o, s, g), m = multOf(s.stores[g], wantAll(o, s)[g]);
        expect(line).not.toMatch(BLANK);
        expect(line).toMatch(m >= ECON.dear ? /^High here: / : m <= ECON.cheap ? /^Cheap here: / : /^(A little high|A little cheap|About the usual price) here: /);
        expect(line.endsWith('.')).toBe(true);
        lines++;
      }
    }
    expect(lines).toBeGreaterThan(200);
  });
});

describe('services follow the buckets: each between half and twice what it cost before, and never over one and a half times at your home', () => {
  it('the healer and a bed follow food, the smith and a shop\'s weapons ore, robes, boots and spare qi luxuries', () => {
    expect(SERVICE_GOOD).toEqual({ heal: 'food', bed: 'food', smith: 'ore', weapon: 'ore', worn: 'lux', qi: 'lux' });
    let dear = 0, cheap = 0;
    for (const seed of SEEDS) {
      const o = makeWorld(seed);
      for (const s of o.settlements) for (const what of Object.keys(SERVICE_GOOD) as Service[]) {
        const m = serviceAt(o, s, what), own = multOf(s.stores[SERVICE_GOOD[what]], wantAll(o, s)[SERVICE_GOOD[what]]);
        expect(m).toBeGreaterThanOrEqual(MARKET.service.least); expect(m).toBeLessThanOrEqual(s.home ? MARKET.homeCap : MARKET.service.most);
        expect(m).toBeCloseTo(Math.max(MARKET.service.least, Math.min(s.home ? MARKET.homeCap : MARKET.service.most, own)), 9);
        if (m > 1.2) dear++; if (m < 0.8) cheap++;
      }
    }
    expect(dear).toBeGreaterThan(10); expect(cheap).toBeGreaterThan(10);
  });

  it('at the healer, the smith, the shop and the inn the price asked is the price paid; in the tower and in your house nothing follows a market', () => {
    const { w, o, s } = inTown(SEEDS[3]);
    const p = w.players[0];
    // the smith
    p.weapon!.durability = 20;
    expect(repairPrice(w, p)).toBe(Math.ceil(repairCost(p) * serviceAt(o, s, 'smith')));
    p.gems = 5000; open(w, 'smith'); const cost = repairPrice(w, p); act(w, { type: 'repair' });
    expect(p.gems).toBe(5000 - cost);
    // the shop: a weapon by ore, a robe by luxuries; and spare qi
    const stock = shopStock(w);
    expect(stock.length).toBeGreaterThan(0);
    for (const e of stock) expect(shopPrice(w, e)).toBe(Math.max(1, Math.round(e.price * serviceAt(o, s, isArmor(e.item) ? 'worn' : 'weapon'))));
    expect(qiPrice(w)).toBe(Math.max(1, Math.round(TOWN.qiPrice * serviceAt(o, s, 'qi'))));
    p.gems = 100_000; open(w, 'shop'); const first = shopPrice(w, stock[0]); act(w, { type: 'buy', index: 0 });
    expect(p.gems).toBe(100_000 - first);
    // the inn: a bed for gems, refused without them
    expect(bedPrice(w)).toBe(Math.max(1, Math.round(MARKET.innBed * serviceAt(o, s, 'bed'))));
    const bed = bedPrice(w), day = o.day;
    p.gems = bed - 1; open(w, 'inn'); act(w, { type: 'sleep' });
    expect(o.day - day).toBeLessThan(0.01); expect(p.gems).toBe(bed - 1); // (no night went by)
    p.gems = bed + 3; open(w, 'inn'); act(w, { type: 'sleep' });
    expect(o.day - day).toBeGreaterThan(0.2); expect(p.gems).toBe(3);
    // the healer stands at home: by the price of food there, never over one and a half times
    const h = createWorld(SEEDS[3]), hp = h.players[0], home = h.overworld.settlements.find((x) => x.home)!;
    hp.hp = 10;
    expect(healPrice(h, hp)).toBe(Math.ceil((hp.maxHp - 10) * TOWN.healPricePerHp * serviceAt(h.overworld, home, 'heal')));
    expect(healPrice(h, hp)).toBeLessThanOrEqual(Math.ceil(healCost(hp) * MARKET.homeCap));
    // in the tower: as it always was
    enterTower(h, 0, 0);
    for (const what of Object.keys(SERVICE_GOOD) as Service[]) expect(serviceMult(h, what)).toBe(1);
    expect(healPrice(h, hp)).toBe(healCost(hp));
  });

  it('a shortage you can see: where ore is dear a town\'s shop has fewer weapons that season, where luxuries are dear fewer robes and boots; never none', () => {
    let thin = 0, full = 0;
    for (const seed of SEEDS) {
      const w = createWorld(seed), o = w.overworld;
      for (const s of o.settlements.filter((x) => !x.home && x.tier >= PLACES.townTier)) {
        enterPlace(w, s.node);
        const stock = shopStock(w), weapons = stock.filter((e) => !isArmor(e.item)).length, worn = stock.length - weapons;
        const most = TOWN.shopTiers[0].count;
        expect(weapons, `seed ${seed}: ${s.name}`).toBeGreaterThanOrEqual(1); expect(worn).toBeGreaterThanOrEqual(1);
        expect(weapons).toBeLessThanOrEqual(most); expect(worn).toBeLessThanOrEqual(TOWN.shopArmor);
        if (serviceAt(o, s, 'weapon') < ECON.dear) { expect(weapons).toBe(most); full++; } else if (weapons < most) thin++;
        if (serviceAt(o, s, 'worn') < ECON.dear) expect(worn).toBe(TOWN.shopArmor);
      }
    }
    expect(full).toBeGreaterThan(5); expect(thin).toBeGreaterThan(0);
  });

  it('a shortage you can cause: buy out a town\'s shelf of ore and its smith asks more at once; and a place told short says so as you walk in', () => {
    let raised = 0;
    for (const seed of SEEDS) {
      const { w, o, s } = inTown(seed, (o2, x) => shelfOpen(o2, x, 'ore') >= 20 && serviceAt(o2, x, 'smith') < MARKET.service.most);
      const p = w.players[0];
      p.weapon!.durability = 5; p.pack = {};
      const before = serviceAt(o, s, 'smith'), price = repairPrice(w, p);
      buyGood(w, p, 'ore', MARKET.stack);
      expect(serviceAt(o, s, 'smith')).toBeGreaterThanOrEqual(before);
      expect(repairPrice(w, p)).toBeGreaterThanOrEqual(price);
      if (serviceAt(o, s, 'smith') > before) raised++;
      s.short = ['ore']; o.chronicle = [];
      expect(headlineOf(w, s.node)).toBe('Ore runs short here.');
    }
    expect(raised).toBeGreaterThan(2);
  });
});

describe('what you buy shapes what gets built (the plan; the owner, archive N104: what the player buys is part of what the economy sees)', () => {
  it('a place remembers what the party bought there, fading over a year; while it remembers enough of a good its ground can give, it builds for that good next', () => {
    let swayed = 0;
    for (const seed of SEEDS) {
      const w = createWorld(seed), o = w.overworld, p = w.players[0];
      for (const s of o.settlements.filter(hasCounter)) {
        const was = nextBuilding(o, s);
        if (was === null || was === 'wall' || was === 'barracks' || was === 'farm') continue; // (no free slot, or danger and hunger come first)
        const g = (['ore', 'wood', 'lux'] as Good[]).find((x) => o.nodes[s.node].rich[x] > 0 && MAKES[x] !== was && s.buildings.filter((b) => b === MAKES[x]).length === 0);
        if (!g) continue;
        expect(askedFor(o, s)).toBeNull();
        enterPlace(w, s.node); p.gems = 1_000_000; p.pack = {};
        for (let i = 0; i < 6 && askedFor(o, s) !== g; i++) { buyGood(w, p, g, MARKET.stack); p.pack = {}; }
        if (askedFor(o, s) !== g) continue; // (a large place: a pack does not sway it)
        expect(nextBuilding(o, s)).toBe(MAKES[g]);
        swayed++;
        // it fades: after a year the place has forgotten
        const node = s.node;
        passTime(w, YEAR_DAYS);
        const now = settlementAt(o, node);
        if (now) expect(now.demand?.[g] ?? 0).toBeLessThan((MARKET.stack * 6) * Math.pow(MARKET.demandFade, 3));
        break;
      }
    }
    expect(swayed).toBeGreaterThan(1);
  });

  it('with nobody buying, no place remembers anything and nothing changes in what it builds', () => {
    const o = makeWorld(SEEDS[0]);
    advanceWorld(o, o.day + 5 * YEAR_DAYS);
    for (const s of o.settlements) { expect(s.demand).toBeUndefined(); expect(s.counter).toBeUndefined(); expect(askedFor(o, s)).toBeNull(); }
  });
});

describe('THE SOFT FLOOR: a fighter who trades nothing is never locked out (the owner\'s brief, archive N129: "non-crafter never soft-locked")', () => {
  it('in twenty worlds, season after season: at your home and at the nearest town a heal, a repair, spare qi and a weapon can be bought, none for more than twice what it cost before prices (one and a half times at home)', () => {
    let looked = 0;
    for (let i = 1; i <= 20; i++) {
      const w = createWorld(i * 7919), o = w.overworld, p = w.players[0];
      for (let season = 0; season < 4; season++) {
        if (season) passTime(w, YEAR_DAYS / 4);
        if (w.status !== 'playing') break;
        const home = o.settlements.find((x) => x.home);
        if (!home) break;
        const from = roadsFrom(o, home.node);
        const town = o.settlements.filter((x) => !x.home && x.tier >= PLACES.townTier).sort((a, b) => from[a.node] - from[b.node] || a.id - b.id)[0];
        for (const s of [home, town]) {
          if (!s) continue;
          enterPlace(w, s.node);
          const most = s.home ? MARKET.homeCap : MARKET.service.most, tag = `seed ${i * 7919}, season ${season}: ${s.name}`;
          p.hp = 1; p.weapon!.durability = 0;
          if (s.home) expect(healPrice(w, p), tag).toBeLessThanOrEqual(Math.ceil(healCost(p) * most));
          expect(repairPrice(w, p), tag).toBeLessThanOrEqual(Math.ceil(repairCost(p) * most));
          expect(qiPrice(w), tag).toBeLessThanOrEqual(Math.round(TOWN.qiPrice * most));
          const weapons = shopStock(w).filter((e) => !isArmor(e.item));
          if (!s.home || season === 0) expect(weapons.length, tag).toBeGreaterThanOrEqual(1); // (the home's shelf is only filled again by the climb: a fighter may have bought it out)
          for (const e of weapons) expect(shopPrice(w, e), tag).toBeLessThanOrEqual(Math.round(e.price * most));
          for (const row of boardOf(o, s)) expect(row.buy, tag).toBeLessThanOrEqual(MARKET.spread.buy * most * ECON.base[row.g] + 1e-9);
          if (!s.home) expect(bedPrice(w), tag).toBeLessThanOrEqual(Math.round(MARKET.innBed * most));
          p.hp = p.maxHp;
          looked++;
        }
      }
    }
    expect(looked).toBeGreaterThan(120);
  }, 240_000);

  it('what the first floor of the Tower holds in gems pays for a full heal and a full repair of what you carry at the worst price', () => {
    for (const seed of SEEDS) {
      const w = createWorld(seed), p = w.players[0];
      p.hp = 1; p.weapon!.durability = 0;
      const worst = Math.ceil(healCost(p) * MARKET.service.most) + Math.ceil(repairCost(p) * MARKET.service.most);
      enterTower(w, 0, 0);
      expect(floorPurse(w), `seed ${seed}: the first floor holds ${Math.round(floorPurse(w))} gems; a full heal and repair at twice the price is ${worst}`).toBeGreaterThanOrEqual(worst);
    }
  });
});

describe('every thing a market trades is a thing of the world, tied to one bucket', () => {
  it('each good has a thing a counter hands over, and each thing its good and its units', () => {
    for (const g of GOODS) { expect(GOODS_OF[GOOD_THING[g]]?.g).toBe(g); expect(GOODS_OF[GOOD_THING[g]].units).toBeGreaterThanOrEqual(1); }
    expect(things.length).toBeGreaterThanOrEqual(GOODS.length);
  });
});

describe('the audit of Phase 2 (docs/REVIEW_LOG.md): a damaged save, and an action that names no good', () => {
  const zero = { food: 0, ore: 0, wood: 0, lux: 0 };
  /* eslint-disable @typescript-eslint/no-explicit-any */
  const spoils: [string, (o: any, s: any) => void][] = [
    ['a counter with no units', (o, s) => { s.counter = { season: seasonCount(o.day) }; }],
    ['a counter whose gems are a word', (o, s) => { s.counter = { season: seasonCount(o.day), net: { ...zero }, out: 'x' }; }],
    ['a counter owed a fortune', (o, s) => { s.counter = { season: seasonCount(o.day), net: { ...zero }, out: -1e12 }; }],
    ['a counter of nonsense', (o, s) => { s.counter = 'yes'; }],
    ['a demand that is a number', (o, s) => { s.demand = 5; }],
    ['a shortage that is a number', (o, s) => { s.short = 7; }],
    ['notes that are no list', (o) => { o.notes = { a: 1 }; }],
    ['notes of nonsense', (o) => { o.notes = [null, 5, { day: 'x' }]; }],
    ['flows that are a number', (o) => { o.flows = 7; }],
    ['flows of nonsense', (o) => { o.flows = [null, 5, { from: 1, to: 2, g: 'gold', n: 3 }, { from: -4, to: 99999, g: 'ore', n: 3 }]; }],
  ];
  it('whatever a save holds in a market\'s fields, the world loads as it was, the board opens, a ledger is priced, a sale is paid out of a purse with a bottom, and a season turns', () => {
    for (const [what, spoil] of spoils) {
      const { w, s } = inTown(SEEDS[0], (o2, x) => x.buildings.includes('market'));
      const data = JSON.parse(JSON.stringify(toSave(w)));
      const saved = data.worlds.find((x: any) => x.seed === w.overworld.seed);
      expect(saved?.settlements, what).toBeTruthy();
      spoil(saved, saved.settlements.find((x: any) => x.id === s.id));
      const back = fromSave(migrate(data)!, 3)!, o = back.overworld, t = o.settlements.find((x) => x.id === s.id)!, p = back.players[0];
      expect(o.settlements.length, what).toBe(w.overworld.settlements.length); // (cleaned, not made again)
      expect(t.name).toBe(s.name);
      enterPlace(back, t.node);
      open(back, 'board');
      expect(Number.isFinite(purseLeft(o, t)), what).toBe(true);
      expect(purseLeft(o, t), what).toBeLessThanOrEqual(purseOf(o, t) + 1e6);
      for (const row of boardOf(o, t)) expect(JSON.stringify(row), what).not.toMatch(/NaN/);
      expect(Number.isFinite(deedPrice(o, t, 'market')), what).toBe(true);
      addToPack(p, 'ironstone', 5);
      const gems = p.gems;
      sellGood(back, p, 'ironstone', 5);
      expect(Number.isFinite(p.gems) && p.gems >= gems, what).toBe(true);
      buyGood(back, p, 'food', 3);
      passTime(back, YEAR_DAYS / 2);
      expect(JSON.stringify(toSave(back)), what).not.toMatch(/NaN/);
    }
  });
  /* eslint-enable @typescript-eslint/no-explicit-any */
  it('a good that is none, asked for at a counter, does nothing', () => {
    const { w } = inTown(SEEDS[0]), p = w.players[0];
    open(w, 'board');
    p.spares = [makeGear(1, 'dart', 2)];
    const gems = p.gems, pack = JSON.stringify(p.pack);
    act(w, { type: 'buyGood', g: 'gold' as Good, n: 1 }, { type: 'sellLoot', ref: { kind: 'spare', i: 0 }, for: 'gold' as Good });
    expect(p.gems).toBe(gems);
    expect(JSON.stringify(p.pack)).toBe(pack);
    expect(p.spares.length).toBe(1);
  });
});
