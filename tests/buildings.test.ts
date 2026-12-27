// BUILDINGS YOU OWN, AND REBUILDING (Phase 2 of the overworld, piece 5; docs/OVERWORLD_PHASE2.md). A Town Hall's
// ledger: buying a deed, the share that waits each season and where it comes from, the payback the owner set (a year
// or two, in villages and in towns alike: archive N130, fix 1), a farm's field, a workshop's bench, a market stall,
// what a deed outlives and what it does not, raising a fallen Town Hall, building in a free slot.

import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { TILE } from '../src/data/balance';
import { DEEDS } from '../src/data/buildings';
import { ECON, GOODS_OF, GOOD_THING, MARKET } from '../src/data/economy';
import { FARM } from '../src/data/farming';
import { BUILDINGS, CLOCK, GOODS, HEADLINE, PLACES, RULES, TIERS, YEAR_DAYS, type BuildingId, type Good } from '../src/data/overworld';
import { placeLines } from '../src/sim/atlas';
import { cleanDeeds, fallTo, ownerShare, raisedAgain } from '../src/sim/buildings';
import { nextSeason } from '../src/sim/clock';
import { priceOf } from '../src/sim/economy';
import { headlineOf } from '../src/sim/headline';
import { factWords } from '../src/sim/inspect';
import { isBig, settlementAt, type Overworld, type Settlement } from '../src/sim/overworld';
import { groundPurity, purityOf } from '../src/sim/purity';
import { fromSave, migrate, toSave } from '../src/sim/save';
import { MAKER } from '../src/sim/settlements';
import {
  addToPack, bringsOf, buildBlock, buildCost, buyDeal, buyGood, collect, createWorld, deedPrice, enterPlace, freeSlots, hallCost, holdings, interactTarget, ownedSlot, ownsStall, packCount,
  passTime, plant, plotView, purseLeft, purseOf, saleOf, sellDeal, sellGood, stallStock, unitsCarried, waiting, worthHere,
} from '../src/sim/sim';
import type { Prop, World } from '../src/sim/types';
import { advanceWorld, makeWorld } from '../src/sim/worldgen';
import { act, open, run } from './helpers';
import { hereFloor } from '../src/sim/here';

const SEEDS = [7919, 23757, 63352, 15838, 31676];
const BLANK = /undefined|NaN|null|\[object|Infinity/;
const count = (s: Settlement, b: BuildingId): number => s.buildings.filter((x) => x === b).length;
const hallProp = (w: World): Prop => hereFloor(w).props.find((q) => q.kind === 'building' && (q.look === 'hall' || q.look === 'hallRuin'))!;
/** Stand before the Town Hall of the place the party is in and press E. */
function atHall(w: World): Prop {
  const p = w.players[0], prop = hallProp(w);
  p.menu = null; p.x = prop.x; p.y = prop.y + TILE;
  run(w, { interact: true });
  return prop;
}
/** A world with the party in a settlement that fits (never the home unless asked), rich in gems, with its Town Hall's ledger open. */
/**
 * A place with no great news of its own these last years (taken, sacked, grown): there what the party does is the
 * headline. (Where an army took the place last summer, that stays its news for as long as the rule says: HEADLINE.)
 */
const quiet = (o: Overworld, x: Settlement): boolean => !o.chronicle.some((f) => isBig(f) && o.day - f.day < HEADLINE.big * YEAR_DAYS
  && ((f.who?.kind === 'settlement' && f.who.id === x.id) || (f.whom?.kind === 'settlement' && f.whom.id === x.id) || !!f.why?.hit?.includes(x.id)));
function inPlace(seed: number, pick: (o: Overworld, s: Settlement) => boolean): { w: World; o: Overworld; s: Settlement } {
  const w = createWorld(seed), o = w.overworld;
  const s = o.settlements.find((x) => !x.home && x.hall && pick(o, x));
  if (!s) throw new Error(`world ${seed}: no settlement fits`);
  enterPlace(w, s.node);
  w.players[0].gems = 1_000_000;
  atHall(w);
  return { w, o, s };
}
/** The first slot here whose building is for sale. */
const forSale = (o: Overworld, s: Settlement, kind?: BuildingId): number => s.buildings.findIndex((b, i) => (!kind || b === kind) && saleOf(o, s, i) === 'sale');
const hasSale = (kind?: BuildingId) => (o: Overworld, s: Settlement) => forSale(o, s, kind) >= 0;
const season = (w: World, n = 1) => { for (let i = 0; i < n; i++) passTime(w, nextSeason(w.overworld.day) - w.overworld.day); };

describe('a Town Hall\'s ledger: "the Town Hall opens (E): its ledger lists the place\'s buildings, which are for sale, what each would bring" (the plan of Phase 2, piece 5)', () => {
  it('E at a Town Hall opens its ledger, in every settlement of a world; nothing else in a lot opens anything', () => {
    const w = createWorld(SEEDS[0]), o = w.overworld;
    for (const s of o.settlements.slice(0, 12)) {
      enterPlace(w, s.node);
      const prop = hallProp(w), p = w.players[0];
      expect(prop, s.name).toBeTruthy();
      p.x = prop.x; p.y = prop.y + TILE;
      expect(interactTarget(w, p)?.label).toMatch(/TOWN HALL/);
      run(w, { interact: true });
      expect(p.menu?.kind).toBe('hall');
      p.menu = null;
      // a farm, a mine: pictures still
      const other = hereFloor(w).props.find((q) => q.kind === 'building' && q.look !== 'hall' && q.look !== 'hallRuin');
      if (other) { p.x = other.x; p.y = other.y + TILE; expect(interactTarget(w, p)?.prop === other).toBe(false); }
    }
  });

  it('a deed costs six seasons of what the building would bring you there at the day\'s prices, and a building that brings little costs little', () => {
    for (const seed of SEEDS) {
      const o = makeWorld(seed);
      for (const s of o.settlements) s.buildings.forEach((b, i) => {
        if (!DEEDS.forSale.includes(b) || b === 'market') return;
        const g = BUILDINGS[b].good!, each = s.people * o.nodes[s.node].rich[g] * RULES.make[g] * RULES.perBuilding * (g === 'food' ? RULES.seasonFood.reduce((a, x) => a + x, 0) / 4 : 1);
        const brings = bringsOf(o, s, b);
        expect(brings[g]).toBeCloseTo(each * DEEDS.share * (1 - DEEDS.upkeep), 6);
        expect(deedPrice(o, s, b)).toBe(Math.ceil(DEEDS.priceSeasons * brings[g]! * priceOf(o, s, g) - 1e-9));
        expect(saleOf(o, s, i)).toBe(!s.hall ? 'closed' : deedPrice(o, s, b) < DEEDS.priceLeast ? 'poor' : 'sale');
      });
      // a granary, a wall and a barracks are the place's own
      for (const s of o.settlements) s.buildings.forEach((b, i) => { if (b === 'granary' || b === 'wall' || b === 'barracks') expect(saleOf(o, s, i)).toBe('own'); });
    }
  });

  it('buying takes the gems and writes the deed with the settlement; not twice, not without the gems, never a granary', () => {
    const { w, o, s } = inPlace(SEEDS[0], hasSale()), p = w.players[0], slot = forSale(o, s), price = deedPrice(o, s, s.buildings[slot]);
    p.gems = price - 1;
    act(w, { type: 'deed', slot });
    expect(s.deeds).toBeUndefined();
    p.gems = price + 5;
    act(w, { type: 'deed', slot });
    expect(p.gems).toBe(5);
    expect(s.deeds?.[slot]?.since).toBe(Math.floor(o.day));
    expect(saleOf(o, s, slot)).toBe('yours');
    p.gems = 1_000_000;
    act(w, { type: 'deed', slot });
    expect(p.gems).toBe(1_000_000);
    const own = s.buildings.findIndex((b) => !DEEDS.forSale.includes(b));
    if (own >= 0) { act(w, { type: 'deed', slot: own }); expect(s.deeds?.[own]).toBeUndefined(); }
    expect(holdings(o).map((h) => [h.s.id, h.slot])).toEqual([[s.id, slot]]);
    // the ledger is asked at the Town Hall only
    p.menu = null;
    const other = forSale(o, s);
    if (other >= 0) { act(w, { type: 'deed', slot: other }); expect(s.deeds?.[other]).toBeUndefined(); }
  });
});

describe('what owning gives: "a fifth of what the building adds each season, as goods waiting in it for you to collect (two seasons\' worth at most)"; upkeep "a tenth of the share, kept back in the building\'s own good"', () => {
  it('the share is a fifth of what one building adds, less a tenth; it comes out of what the place made; a hungry place keeps its food', () => {
    for (const g of GOODS) {
      const o = makeWorld(SEEDS[1]), kind = MAKER[g], s = o.settlements.find((x) => count(x, kind) >= 1)!;
      const slot = s.buildings.indexOf(kind), n = count(s, kind), made = 400;
      s.deeds = { [slot]: { since: 0 } }; s.hungry = 0;
      const each = ((made * RULES.perBuilding) / (1 + RULES.perBuilding * n)) * DEEDS.share * (1 - DEEDS.upkeep);
      expect(ownerShare(s, g, made)).toBeCloseTo(each, 9);
      expect(s.deeds[slot].wait?.[g]).toBeCloseTo(each, 9);
      // never past two seasons of it
      for (let i = 0; i < 5; i++) ownerShare(s, g, made);
      expect(s.deeds[slot].wait?.[g]).toBeCloseTo(DEEDS.keep * each, 9);
      expect(ownerShare(s, g, made)).toBe(0); // (full: the place stores it all)
      // a building of another kind owned here takes none of this good
      s.deeds = { [slot]: { since: 0 } };
      const other = GOODS.find((x) => x !== g)!;
      expect(ownerShare(s, other, made)).toBe(count(s, MAKER[other]) && s.buildings[slot] === MAKER[other] ? expect.anything() : 0);
      if (g === 'food') { s.deeds = { [slot]: { since: 0 } }; s.hungry = 1; expect(ownerShare(s, g, made)).toBe(0); }
    }
  });

  it('lived: a season after buying, the share waits; the place made that much less; collecting puts the goods in your pack as pure as the ground gives them', () => {
    const { w, o, s } = inPlace(SEEDS[0], hasSale('mine')), p = w.players[0], slot = forSale(o, s, 'mine');
    // the same world with nobody owning anything, to compare with
    const twin = createWorld(SEEDS[0]), ts = settlementAt(twin.overworld, s.node)!;
    act(w, { type: 'deed', slot });
    expect(waiting(s.deeds![slot]).any).toBe(false);
    season(w); season(twin);
    const wait = s.deeds![slot].wait?.ore ?? 0;
    expect(wait).toBeGreaterThan(0);
    // what waits is no more than a building's share of what a place this size makes, and the place holds that much less (trade aside: within a fifth of it)
    const each = s.people * o.nodes[s.node].rich.ore * RULES.make.ore * RULES.perBuilding * DEEDS.share * (1 - DEEDS.upkeep);
    expect(wait).toBeGreaterThan(each * 0.8);
    expect(wait).toBeLessThan(each * 1.2);
    expect(ts.stores.ore - s.stores.ore).toBeGreaterThan(wait * 0.5);
    expect(ts.stores.ore - s.stores.ore).toBeLessThan(wait * 1.5);
    // never more than two seasons of it
    season(w, 5);
    expect(s.deeds![slot].wait!.ore!).toBeLessThan(each * DEEDS.keep * 1.5);
    // collect: whole things into the pack, of the ground's purity
    atHall(w);
    const had = packCount(p, 'ironstone'), whole = Math.floor(s.deeds![slot].wait!.ore! + 1e-9);
    expect(whole).toBeGreaterThan(0);
    act(w, { type: 'collect', slot });
    expect(packCount(p, 'ironstone')).toBe(had + whole);
    expect(purityOf(p, 'ironstone')).toBeCloseTo(groundPurity(o, s.node, 'ore'), 6);
    expect(s.deeds![slot].wait?.ore ?? 0).toBeLessThan(1);
    // a full pack leaves the rest waiting
    season(w, 2); atHall(w);
    addToPack(p, 'ironstone', MARKET.stack - 1 - packCount(p, 'ironstone')); // (room for one more)
    const before = s.deeds![slot].wait!.ore!;
    expect(before).toBeGreaterThan(2);
    act(w, { type: 'collect' });
    expect(s.deeds![slot].wait!.ore!).toBeCloseTo(before - 1, 6);
    expect(packCount(p, 'ironstone')).toBe(MARKET.stack);
  });

  it('THE PAYBACK (the owner, archive N130, fix 1: "about 1 to 2 years in villages and in towns alike"): every building for sale in the villages and towns of twenty worlds, lived for three years', () => {
    const back: number[] = [], never: string[] = [];
    let bought = 0;
    for (let k = 0; k < 20; k++) {
      const o = makeWorld(1000 + k * 7919);
      const mine: { s: Settlement; slot: number; price: number; got: number; at: number; tier: number }[] = [];
      for (const s of o.settlements) if (s.tier === 2 || s.tier === 3) s.buildings.forEach((b, slot) => {
        if (b === 'market' || saleOf(o, s, slot) !== 'sale') return;
        mine.push({ s, slot, price: deedPrice(o, s, b), got: 0, at: 0, tier: s.tier });
        (s.deeds ??= {})[slot] = { since: o.day };
      });
      bought += mine.length;
      for (let t = 1; t <= 12; t++) {
        advanceWorld(o, nextSeason(o.day));
        for (const m of mine) {
          const d = o.settlements.includes(m.s) ? m.s.deeds?.[m.slot] : undefined;
          if (!d || m.at) continue;
          // the owner collects each season and sells at that season's price there
          m.got += worthHere(o, m.s, d.wait ?? {}); delete d.wait;
          if (m.got >= m.price) m.at = t;
        }
      }
      for (const m of mine) { if (m.at) back.push(m.at); else never.push(`${o.seed}:${m.s.name}`); }
    }
    back.sort((a, b) => a - b);
    const median = back[Math.floor(back.length / 2)], share = back.length / bought, within = back.filter((t) => t >= 4 && t <= 8).length / back.length;
    console.log(`payback: ${bought} buildings bought; ${back.length} paid for themselves within three years (${Math.round(share * 100)}%); median ${median} seasons; ${Math.round(within * 100)}% of those between 4 and 8 seasons; fastest ${back[0]}, slowest ${back[back.length - 1]}; never: ${never.length}`);
    expect(bought).toBeGreaterThan(100);
    expect(median).toBeGreaterThanOrEqual(4); // a year
    expect(median).toBeLessThanOrEqual(8); // two years
    expect(within).toBeGreaterThan(0.7);
    expect(back[0]).toBeGreaterThanOrEqual(3); // (none pays for itself in half a year)
    expect(share).toBeGreaterThan(0.75); // (the rest stand in places that war or hunger struck in those years)
  });
});

describe('what else a deed gives: "a farm also gives you a field of 12 plots; a workshop is a workbench of your own there; a market stall lets you sell there without the spread and leave goods to be sold while you are away, within the place\'s purse"', () => {
  it('a farm you own has a field behind it, numbered after a yard\'s plots; you plant and harvest there; nobody else\'s farm has one', () => {
    for (const seed of SEEDS.slice(0, 3)) {
      const { w, o, s } = inPlace(seed, hasSale('farm')), p = w.players[0], slot = forSale(o, s, 'farm');
      const plots = () => hereFloor(w).props.filter((q) => q.kind === 'plot');
      expect(plots().length).toBe(0);
      act(w, { type: 'deed', slot });
      expect(p.menu?.kind).toBe('hall'); // (the place was drawn again, and the ledger is still open)
      const field = plots();
      expect(field.length).toBeGreaterThanOrEqual(6);
      expect(field.length).toBeLessThanOrEqual(FARM.farm);
      expect(new Set(field.map((q) => q.plot)).size).toBe(field.length);
      expect(Math.min(...field.map((q) => q.plot!))).toBe(FARM.yard);
      // each plot is on open earth a walker can stand on, and none under a building
      for (const q of field) expect(hereFloor(w).tiles[Math.floor(q.y / TILE) * hereFloor(w).w + Math.floor(q.x / TILE)]).not.toBe(5);
      // plant and look
      addToPack(p, 'greens', 3);
      const i = field[0].plot!;
      if (plant(w, p, s.node, i, 'greens')) {
        expect(plotView(o, s.node, i).state).toBe('growing');
        // walking out and in again draws the same field
        enterPlace(w, o.home); enterPlace(w, s.node);
        expect(plots().map((q) => q.plot).sort()).toEqual(field.map((q) => q.plot).sort());
      }
    }
  });

  it('at home a farm of your own adds its field to the yard\'s six plots, and no number is given twice', () => {
    const w = createWorld(SEEDS[2]), o = w.overworld, s = settlementAt(o, o.home)!;
    if (!s.buildings.includes('farm')) s.buildings[0] = 'farm';
    s.deeds = { [s.buildings.indexOf('farm')]: { since: 0 } };
    enterPlace(w, o.home);
    const nums = hereFloor(w).props.filter((q) => q.kind === 'plot').map((q) => q.plot!);
    expect(nums.filter((n) => n < FARM.yard).length).toBe(FARM.yard);
    expect(nums.filter((n) => n >= FARM.yard).length).toBeGreaterThanOrEqual(4);
    expect(new Set(nums).size).toBe(nums.length);
  });

  it('a workshop you own has a workbench beside it', () => {
    const { w, o, s } = inPlace(SEEDS[0], hasSale('workshop')), slot = forSale(o, s, 'workshop');
    expect(hereFloor(w).props.some((q) => q.kind === 'workbench')).toBe(false);
    act(w, { type: 'deed', slot });
    expect(hereFloor(w).props.filter((q) => q.kind === 'workbench').length).toBe(1);
    open(w, 'workbench');
    expect(w.players[0].menu?.kind).toBe('craft');
  });

  it('at a market stall of your own you sell at the full price, and buying and selling back there still never makes a gem', () => {
    const { w, o, s } = inPlace(SEEDS[0], (o2, x) => x.buildings.includes('market') && x.tier >= PLACES.townTier), p = w.players[0];
    const slot = s.buildings.indexOf('market');
    expect(saleOf(o, s, slot)).toBe('sale');
    expect(deedPrice(o, s, 'market')).toBeGreaterThanOrEqual(DEEDS.stall.least);
    const before = GOODS.map((g) => sellDeal(o, s, GOOD_THING[g], 5).gems);
    act(w, { type: 'deed', slot });
    expect(ownsStall(s)).toBe(true);
    const after = GOODS.map((g) => sellDeal(o, s, GOOD_THING[g], 5).gems);
    after.forEach((g, i) => expect(g).toBeGreaterThanOrEqual(before[i]));
    expect(after.some((g, i) => g > before[i])).toBe(true);
    // round trips: buy some, sell them back, again and again
    open(w, 'board');
    for (const g of GOODS) {
      const gems = p.gems;
      for (let i = 0; i < 6; i++) { const n = buyGood(w, p, g, 5); sellGood(w, p, GOOD_THING[g], n); }
      expect(p.gems).toBeLessThanOrEqual(gems);
    }
  });

  it('goods left at your stall are sold as the season opens, at the full price, out of the same purse; the gems wait; what the purse cannot pay for stays', () => {
    const { w, o, s } = inPlace(SEEDS[0], (o2, x) => x.buildings.includes('market') && x.tier >= PLACES.townTier), p = w.players[0];
    const slot = s.buildings.indexOf('market');
    act(w, { type: 'deed', slot });
    addToPack(p, 'ironstone', 30); addToPack(p, 'tea', 99); addToPack(p, 'bread', 3);
    act(w, { type: 'stall', id: 'ironstone', out: false }, { type: 'stall', id: 'tea', out: false }, { type: 'stall', id: 'bread', out: false });
    expect(stallStock(s)).toEqual({ ironstone: 30, tea: 99 }); // (a dish is never sold)
    expect(packCount(p, 'ironstone')).toBe(0);
    expect(packCount(p, 'bread')).toBe(3);
    // some back out again
    act(w, { type: 'stall', id: 'ironstone', out: true });
    expect(packCount(p, 'ironstone')).toBe(30);
    act(w, { type: 'stall', id: 'ironstone', out: false });
    const gems = p.gems;
    season(w);
    const d = s.deeds![slot], took = d.gems ?? 0;
    expect(took).toBeGreaterThan(0);
    expect(p.gems).toBe(gems); // (nothing reaches you until you collect)
    expect(took).toBeLessThanOrEqual(purseOf(o, s));
    expect(purseLeft(o, s)).toBeLessThanOrEqual(purseOf(o, s) - took); // (the stall spent the purse you would sell from)
    const leftover = Object.values(stallStock(s)).reduce((a, n) => a + n, 0);
    expect(leftover).toBeLessThan(129);
    atHall(w);
    act(w, { type: 'collect', slot });
    expect(p.gems).toBeGreaterThanOrEqual(gems + took);
    expect(d.gems).toBeUndefined();
  });

  it('a stall\'s share is of what came in by road, out of the place\'s stores', () => {
    const { w, o, s } = inPlace(SEEDS[0], (o2, x) => x.buildings.includes('market') && x.tier >= PLACES.townTier), slot = s.buildings.indexOf('market');
    act(w, { type: 'deed', slot });
    season(w, 3);
    const came = GOODS.reduce((n, g) => n + (o.flows ?? []).filter((f) => f.to === s.id && f.g === g).reduce((a, f) => a + f.n, 0), 0);
    const wait = GOODS.reduce((n, g) => n + (s.deeds![slot].wait?.[g] ?? 0), 0);
    if (came > 0) expect(wait).toBeGreaterThan(0);
    expect(wait).toBeLessThanOrEqual(came * DEEDS.stall.trade * DEEDS.share * DEEDS.keep * 3 + 1);
    for (const g of GOODS) expect(s.stores[g]).toBeGreaterThanOrEqual(0);
  });
});

describe('what a deed outlives: "what you own is your house\'s, not one life\'s" (the owner, archive N130, answer 4); "a building that falls with its tier, or with a place abandoned, is gone with its deed; a place taken by another kingdom keeps your deed"', () => {
  it('a deed is kept through a save, is the next life\'s in that world, and is on no Floor', () => {
    const { w, o, s } = inPlace(SEEDS[0], hasSale('mine')), slot = forSale(o, s, 'mine');
    act(w, { type: 'deed', slot });
    season(w);
    const deeds = JSON.parse(JSON.stringify(s.deeds));
    expect(JSON.stringify(hereFloor(w))).not.toContain('"deeds"');
    const back = fromSave(migrate(JSON.parse(JSON.stringify(toSave(w))))!, 3)!;
    expect(settlementAt(back.overworld, s.node)!.deeds).toEqual(deeds);
    const next = createWorld(w.run.seed, 'normal', { worlds: migrate(toSave(w))!.worlds });
    expect(settlementAt(next.overworld, s.node)!.deeds).toEqual(deeds);
    expect(holdings(next.overworld).length).toBe(1);
    // the world map says so, wherever you stand
    w.cheats.map = true;
    expect(placeLines(w, s.node).join(' ')).toMatch(/Yours here: a mine/);
    expect(placeLines(w, s.node).join(' ')).not.toMatch(BLANK);
  });

  it('a save cleans a deed: only on a building that stands and can be owned, with sensible numbers', () => {
    const o = makeWorld(SEEDS[0]), s = o.settlements.find((x) => x.buildings.includes('mine') && x.buildings.some((b) => !DEEDS.forSale.includes(b)))!;
    const mine = s.buildings.indexOf('mine'), own = s.buildings.findIndex((b) => !DEEDS.forSale.includes(b));
    s.deeds = { [mine]: { since: 5, wait: { ore: 4.5, wood: NaN, food: -3 }, gems: 99, stock: { tea: 5 } }, [own]: { since: 1 }, 99: { since: 1 } } as Settlement['deeds'];
    s.ruined = ['mine', 'palace' as BuildingId];
    cleanDeeds(s);
    expect(s.deeds).toEqual({ [mine]: { since: 5, wait: { ore: 4.5 }, gems: 99 } }); // (a mine holds no stock: only a stall does)
    expect(s.ruined).toEqual(['mine']);
    s.deeds = 'nonsense' as unknown as Settlement['deeds'];
    cleanDeeds(s);
    expect(s.deeds).toBeUndefined();
  });

  it('a place that loses a tier leaves what stood past its new slots as ruins, and the deeds on them are gone; the rest are kept', () => {
    const o = makeWorld(SEEDS[1]), s = o.settlements.find((x) => x.tier === 3 && x.buildings.length > TIERS[2].slots && !x.home)!;
    const last = s.buildings.length - 1, was = [...s.buildings];
    s.deeds = { 0: { since: 1 }, [last]: { since: 1, wait: { ore: 3 } } };
    fallTo(s, TIERS[2].slots);
    expect(s.buildings).toEqual(was.slice(0, TIERS[2].slots));
    expect(s.deeds).toEqual({ 0: { since: 1 } });
    expect(s.ruined).toEqual(was.slice(TIERS[2].slots).filter((b) => b !== 'wall').slice(-DEEDS.ruinsKept));
    // the place builds one of them again: it is no ruin any more
    const b = s.ruined![0], n = s.ruined!.length;
    raisedAgain(s, b);
    expect((s.ruined ?? []).length).toBe(n - 1);
    // lived: a town emptied of its people shrinks at the season's turn, and the world's own rule does the same
    const o2 = makeWorld(SEEDS[1]), t = o2.settlements.find((x) => x.id === s.id)!;
    t.deeds = { [t.buildings.length - 1]: { since: 1 } };
    t.people = TIERS[3].needs.people * RULES.shrinkBelow - 20;
    advanceWorld(o2, nextSeason(o2.day));
    if (t.tier === 2) { expect(t.buildings.length).toBeLessThanOrEqual(TIERS[2].slots); expect(t.deeds).toBeUndefined(); expect((t.ruined ?? []).length).toBeGreaterThan(0); }
  });

  it('only the ruins rule ever cuts a settlement\'s list of buildings (deeds are kept by slot: a rule that shortened the list itself would leave a deed pointing at nothing)', () => {
    for (const file of readdirSync('src/sim').filter((f: string) => f.endsWith('.ts') && f !== 'buildings.ts')) {
      const text = readFileSync('src/sim/' + file, 'utf8');
      expect(text, file).not.toMatch(/buildings\.(length\s*=|splice|pop|shift)\b/);
      expect(text, file).not.toMatch(/\.buildings\s*=\s*(?!\[\])/);
    }
  });

  it('a place in danger never pulls down a building somebody owns for its wall', () => {
    const setup = (owned: boolean) => {
      const o = makeWorld(SEEDS[2]), s = o.settlements.find((x) => x.tier === 2 && !x.home && x.hall)!;
      s.buildings = ['mine', 'mine', 'farm', 'farm', 'sawmill'];
      s.storms = 1; s.stores.wood = 500; s.stores.ore = 500; s.stores.food = 1e5; s.hungry = 0;
      o.nodes[s.node].rich.food = 2;
      if (owned) s.deeds = { 0: { since: 1 }, 1: { since: 1 }, 2: { since: 1 }, 3: { since: 1 } };
      advanceWorld(o, nextSeason(o.day));
      return s;
    };
    const free = setup(false), held = setup(true);
    if (free.tier === 2 && free.buildings.includes('wall')) {
      expect(held.buildings.slice(0, 4)).toEqual(['mine', 'mine', 'farm', 'farm']);
      expect(Object.keys(held.deeds ?? {}).length).toBe(4);
    }
    expect(held.buildings.filter((b) => b === 'mine').length).toBe(2);
  });
});

describe('rebuilding: "raise a fallen Town Hall at once by bringing its wood and ore; build in an empty slot the building you choose, which is then yours. The chronicle and the headline tell it"', () => {
  it('a fallen Town Hall: its ledger is closed; you give wood and ore, raise it, and the world tells who did', () => {
    const w = createWorld(SEEDS[0]), o = w.overworld, p = w.players[0];
    const s = o.settlements.find((x) => !x.home && x.tier === 2 && quiet(o, x))!;
    s.hall = false; s.stores.wood = 10; s.stores.ore = 5;
    enterPlace(w, s.node);
    expect(hallProp(w).look).toBe('hallRuin');
    p.x = hallProp(w).x; p.y = hallProp(w).y + TILE;
    expect(interactTarget(w, p)?.label).toMatch(/in ruins/);
    atHall(w);
    expect(p.menu?.kind).toBe('hall');
    // nothing is sold while it lies fallen
    s.buildings.forEach((b, i) => { if (DEEDS.forSale.includes(b)) expect(saleOf(o, s, i)).toBe('closed'); });
    p.gems = 1e6;
    act(w, { type: 'deed', slot: 0 });
    expect(s.deeds).toBeUndefined();
    // not yet: the place has not the wood
    const cost = hallCost(s);
    expect(cost).toEqual({ wood: RULES.repair.wood * 2, ore: RULES.repair.ore * 2 });
    act(w, { type: 'raise' });
    expect(s.hall).toBe(false);
    // bring it: pinewood, a jar of resin for four, ironstone, an ingot for three
    addToPack(p, 'pinewood', 99); addToPack(p, 'pineresin', 4); addToPack(p, 'ironstone', 20); addToPack(p, 'ironingot', 6);
    expect(unitsCarried(p, 'wood')).toBe(99 + 16);
    expect(unitsCarried(p, 'ore')).toBe(20 + 18);
    act(w, { type: 'give', g: 'wood' }, { type: 'give', g: 'ore' });
    expect(s.stores.wood).toBeCloseTo(10 + 115, 6);
    expect(s.stores.ore).toBeCloseTo(5 + 38, 6);
    expect(unitsCarried(p, 'wood') + unitsCarried(p, 'ore')).toBe(0);
    act(w, { type: 'give', g: 'food' }); // (only wood and ore, toward the hall)
    act(w, { type: 'raise' });
    expect(s.hall).toBe(true);
    expect(s.stores.wood).toBeCloseTo(125 - cost.wood, 6);
    expect(s.stores.ore).toBeCloseTo(43 - cost.ore, 6);
    expect(hallProp(w).look).toBe('hall');
    expect(p.menu?.kind).toBe('hall');
    const fact = o.chronicle[o.chronicle.length - 1];
    expect(fact.what).toBe('rebuilt');
    expect(fact.whom?.kind).toBe('party');
    expect(factWords(o, fact)).toMatch(/wandering cultivator raises the fallen Town Hall/i);
    expect(headlineOf(w, s.node)).toMatch(/wandering cultivator raised its Town Hall again/i);
    expect(factWords(o, fact) + headlineOf(w, s.node)).not.toMatch(BLANK);
    // and now a gift is refused: the hall stands
    addToPack(p, 'pinewood', 5);
    act(w, { type: 'give', g: 'wood' });
    expect(packCount(p, 'pinewood')).toBe(5);
  });

  it('building in a free slot: its wood and ore from your pack, the rest of its deed\'s price in gems; it is yours, it stands on the map, the world tells it', () => {
    // (in a world a hundred and sixty years old every slot is built on: a slot is free where a place has just grown, or in a settlement of your own. Here one is cleared)
    const { w, o, s } = inPlace(SEEDS[0], (o2, x) => x.tier === 2 && quiet(o2, x) && count(x, 'sawmill') < RULES.mostAlike && x.buildings[x.buildings.length - 1] !== 'sawmill' && o2.nodes[x.node].rich.wood > 0.3), p = w.players[0];
    s.buildings.pop(); enterPlace(w, s.node); atHall(w);
    const c = buildCost(o, s, 'sawmill'), n = s.buildings.length;
    expect(c.wood).toBe(BUILDINGS.sawmill.wood);
    expect(c.gems).toBe(Math.max(0, deedPrice(o, s, 'sawmill') - Math.round(c.wood * ECON.base.wood + c.ore * ECON.base.ore)));
    expect(buildBlock(o, s, p, 'sawmill')).toBe('not enough wood');
    act(w, { type: 'build', b: 'sawmill' });
    expect(s.buildings.length).toBe(n);
    addToPack(p, 'pinewood', 40); addToPack(p, 'ironstone', 40);
    const gems = p.gems;
    act(w, { type: 'build', b: 'sawmill' });
    expect(s.buildings).toHaveLength(n + 1);
    expect(s.buildings[n]).toBe('sawmill');
    expect(s.deeds?.[n]).toEqual({ since: Math.floor(o.day), built: true });
    expect(packCount(p, 'pinewood')).toBe(40 - c.wood);
    expect(packCount(p, 'ironstone')).toBe(40 - c.ore);
    expect(p.gems).toBe(gems - c.gems);
    expect(hereFloor(w).props.filter((q) => q.kind === 'building' && q.look === 'sawmill').length).toBe(count(s, 'sawmill'));
    expect(p.menu?.kind).toBe('hall');
    const fact = o.chronicle[o.chronicle.length - 1];
    expect(fact.what).toBe('built');
    expect(factWords(o, fact)).toMatch(/builds a sawmill/);
    expect(headlineOf(w, s.node)).toMatch(/built a sawmill here/);
    expect(factWords(o, fact) + headlineOf(w, s.node)).not.toMatch(BLANK);
    // a season on, its share waits like any other's
    season(w);
    expect(s.deeds?.[n]?.wait?.wood ?? 0).toBeGreaterThan(0);
  });

  it('never more of a kind than the world allows, never without a free slot, never a granary; a ruin is raised for half the wood and ore', () => {
    const { w, o, s } = inPlace(SEEDS[1], (o2, x) => x.tier === 3), p = w.players[0];
    s.buildings.length = 4; enterPlace(w, s.node); atHall(w); // (five free slots)
    expect(freeSlots(s)).toBe(TIERS[3].slots - 4);
    addToPack(p, 'pinewood', 99); addToPack(p, 'ironstone', 99);
    expect(buildBlock(o, s, p, 'granary')).toBe('not a building you can own');
    // a ruin: half
    const kind = DEEDS.forSale.find((b) => b !== 'market' && !buildBlock(o, s, p, b))!;
    const full = buildCost(o, s, kind);
    s.ruined = [kind];
    const half = buildCost(o, s, kind);
    expect(half.ruin).toBe(true);
    expect(half.wood).toBe(Math.ceil(BUILDINGS[kind].wood * DEEDS.ruin));
    expect(half.ore).toBe(Math.ceil(BUILDINGS[kind].ore * DEEDS.ruin));
    expect(half.wood + half.ore).toBeLessThanOrEqual(full.wood + full.ore);
    act(w, { type: 'build', b: kind });
    expect(s.ruined).toBeUndefined();
    // fill it up
    while (freeSlots(s) > 0) { const b = DEEDS.forSale.find((x) => !buildBlock(o, s, p, x)); if (!b) break; addToPack(p, 'pinewood', 99 - packCount(p, 'pinewood')); addToPack(p, 'ironstone', 99 - packCount(p, 'ironstone')); act(w, { type: 'build', b }); }
    for (const b of DEEDS.forSale) expect(count(s, b)).toBeLessThanOrEqual(b === 'market' ? 1 : s.tier >= 4 ? RULES.mostAlikeCity : RULES.mostAlike);
    expect(s.buildings.length).toBeLessThanOrEqual(TIERS[s.tier].slots);
    if (freeSlots(s) === 0) expect(buildBlock(o, s, p, 'farm')).toBe('no free slot');
    // a village with a market you built has a counter
    expect(ownedSlot(s, 'market') >= 0 ? hereFloor(w).props.some((q) => q.kind === 'board') : true).toBe(true);
  });

  it('a mine bought, its ore collected and sold where it was made never beats the purse, and a deed is never free', () => {
    const { w, o, s } = inPlace(SEEDS[0], hasSale('mine')), p = w.players[0], slot = forSale(o, s, 'mine');
    expect(deedPrice(o, s, 'mine')).toBeGreaterThanOrEqual(DEEDS.priceLeast);
    act(w, { type: 'deed', slot });
    const gems = p.gems;
    for (let i = 0; i < 4; i++) {
      season(w); atHall(w); act(w, { type: 'collect' });
      if (hereFloor(w).props.some((q) => q.kind === 'board')) { open(w, 'board'); const had = p.gems; sellGood(w, p, 'ironstone', packCount(p, 'ironstone')); expect(p.gems - had).toBeLessThanOrEqual(purseOf(o, s)); }
    }
    expect(Number.isFinite(p.gems)).toBe(true);
    expect(p.gems).toBeGreaterThanOrEqual(gems);
    expect(Object.keys(GOODS_OF).length).toBeGreaterThan(0);
    expect(buyDeal(o, s, 'ore' as Good, 1).gems).toBeGreaterThan(0);
    expect(CLOCK.seasonDays).toBeGreaterThan(0);
  });
});

describe('the audit of Phase 2 (docs/REVIEW_LOG.md): purity and a stall', () => {
  it('a thing left at your stall comes back as pure as it was left: a poor stack is not made pure by one fine stone; an emptied stack forgets its purity', () => {
    const { w, s } = inPlace(SEEDS[0], (o2, x) => x.buildings.includes('market') && x.tier >= PLACES.townTier), p = w.players[0];
    const slot = s.buildings.indexOf('market');
    act(w, { type: 'deed', slot });
    p.pack = {}; p.purity = {};
    addToPack(p, 'ironstone', 98, 0.04);
    act(w, { type: 'stall', id: 'ironstone', out: false });
    expect(packCount(p, 'ironstone')).toBe(0);
    expect(p.purity.ironstone).toBeUndefined();
    expect(s.deeds![slot].pure).toEqual({ ironstone: 0.04 });
    addToPack(p, 'ironstone', 1, 0.25);
    expect(p.purity.ironstone).toBe(0.25);
    act(w, { type: 'stall', id: 'ironstone', out: true });
    expect(packCount(p, 'ironstone')).toBe(99);
    expect(p.purity.ironstone).toBeCloseTo((98 * 0.04 + 0.25) / 99, 3);
    expect(s.deeds![slot].pure).toBeUndefined();
    expect(s.deeds![slot].stock).toBeUndefined();
    // and through a save
    act(w, { type: 'stall', id: 'ironstone', out: false });
    const was = JSON.parse(JSON.stringify(s.deeds![slot]));
    (s.deeds![slot] as unknown as { pure: unknown }).pure = { ironstone: 7, tea: 0.5, bread: 'x' };
    cleanDeeds(s);
    expect(s.deeds![slot].pure).toEqual({ ironstone: 1 });
    s.deeds![slot] = was;
    cleanDeeds(s);
    expect(s.deeds![slot]).toEqual(was);
  });
});
