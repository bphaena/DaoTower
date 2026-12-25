// THE TOWER FEEDS THE MARKETS; SELLING LOOT; PURITY FROM THE GROUND (Phase 2 of the overworld, piece 3; the owner's
// decision 2, archive N129, and answers of N130). The world remembers the climb in every life, the news of it
// travels, shops, smiths, purses and boards follow it; gear and materials are sold or traded; and nothing of it is a
// way to free money.

import { describe, expect, it } from 'vitest';
import { TOWN } from '../src/data/balance';
import { CLIMB, ECON, FORM_GOOD, GOOD_THING, MARKET } from '../src/data/economy';
import { SEGMENTS } from '../src/data/floors';
import { CLOCK, GOODS, PLACES, WORLDS, YEAR_DAYS } from '../src/data/overworld';
import { RARITIES, RARITY_MAX } from '../src/data/rarities';
import { RECIPES, THINGS } from '../src/data/recipes';
import { LAND_FRUIT, RESOURCES } from '../src/data/resources';
import { SMITHING } from '../src/data/smithing';
import { armorParts, makeArmor, makeGear, wear } from '../src/sim/gear';
import { settlementAt, type Overworld, type Settlement } from '../src/sim/overworld';
import { isWhole } from '../src/sim/worlds';
import { Rng } from '../src/sim/rng';
import { fromSave, migrate, toSave } from '../src/sim/save';
import { forgePart, smithXpFor } from '../src/sim/smithing';
import { PLAIN_PART } from '../src/sim/market';
import {
  addToPack, barterDeal, boardOf, buyGood, canCraft, climbOf, counterAt, counterOf, craft, createWorld, enterHome, enterPlace, enterTower, floorPurity, formsOf, groundPurity, hasCounter,
  isMaterial, isPlainMaterial, keeperLevel, landsCleared, landsHeard, lootOf, lootWorth, materialLand, materialWorth, newsDue, noteClimb, packCount, packWares, passTime, purityAt, purityCap,
  purityOf, purseLeft, purseOf, reachOf, sellDeal, sellGood, shelfLeft, shopCapOf, shopStock, smeltFee, smeltMost, smithLevel, townSmithLevel, towerWares, vesselCap, wareDeal, wareOf, waresOf,
} from '../src/sim/sim';
import type { LoosePart, World } from '../src/sim/types';
import { act, clearFloor, open, usePortal } from './helpers';

const SEEDS = [7919, 23757, 63352];
const BLANK = /undefined|NaN|null|\[object|Infinity/;
const SEASON = CLOCK.seasonDays;
const capitalOf = (o: Overworld): Settlement => o.settlements.find((s) => reachOf(o, s) === 'capital')!;
const homeOf = (o: Overworld): Settlement => o.settlements.find((s) => s.home)!;
const ofReach = (o: Overworld, r: string): Settlement | undefined => o.settlements.find((s) => !s.home && reachOf(o, s) === r);
/** A world in which the first `n` lands were cleared long ago, the party rich and standing in a capital. */
function climbed(seed: number, n: number): { w: World; o: Overworld; s: Settlement } {
  const w = createWorld(seed), o = w.overworld;
  for (let i = 0; i < n; i++) noteClimb(o, i);
  passTime(w, SEASON * 4);
  const s = capitalOf(o);
  enterPlace(w, s.node);
  w.players[0].gems = 10_000_000;
  return { w, o, s };
}

describe('the world remembers the climb (the owner, archive N129: "persisting on World.overworld across lives")', () => {
  it('a land\'s ruler falls: the world writes down the day, once; a new life in that world finds it, and so does a save', () => {
    const w = createWorld(11, 'normal'), o = w.overworld;
    expect(climbOf(o)).toEqual([]); expect(landsCleared(o)).toBe(0);
    const last = SEGMENTS[w.run.order[0]].floors.length - 1;
    enterTower(w, 0, last);
    const day = o.day;
    clearFloor(w);
    expect(w.run.segmentsCleared).toBe(1);
    expect(landsCleared(o)).toBe(1);
    expect(climbOf(o)[0]).toBeGreaterThanOrEqual(day); expect(climbOf(o)[0]).toBeLessThanOrEqual(o.day);
    const first = climbOf(o)[0];
    usePortal(w);
    passTime(w, 20);
    expect(noteClimb(o, 0)).toBe(false); // (told twice: the first day stands)
    expect(climbOf(o)[0]).toBe(first);
    // a save and back
    const back = fromSave(migrate(JSON.parse(JSON.stringify(toSave(w))))!, 77)!;
    expect(climbOf(back.overworld)).toEqual([first]);
    // a new life in the same world: nothing of its own climb, and the world's markets as the last life left them
    const again = createWorld(11, 'normal', { worlds: migrate(toSave(w))!.worlds });
    expect(again.run.segmentsCleared).toBe(0);
    expect(climbOf(again.overworld)).toEqual([first]);
    // and a world nobody climbed has none
    expect(climbOf(createWorld(12).overworld)).toEqual([]);
  });
  it('a land above an uncleared one counts the ones below it; a step that is no land is not written', () => {
    const o = createWorld(5).overworld;
    expect(noteClimb(o, 2)).toBe(true);
    expect(climbOf(o)).toEqual([o.day, o.day, o.day]);
    for (const bad of [-1, 1.5, SEGMENTS.length, NaN]) expect(noteClimb(o, bad)).toBe(false);
    expect(landsCleared(o)).toBe(3);
  });
  it('a world kept only by its seed and its date keeps its climb (the plan\'s hole 3), and nonsense in a save is dropped', () => {
    const w = createWorld(1, 'normal');
    noteClimb(w.overworld, 1);
    const marked = createWorld(900).overworld; noteClimb(marked, 0); const day = marked.climb![0];
    for (let s = 2; s < WORLDS.kept + 1; s++) w.shelf.push(createWorld(s).overworld);
    w.shelf.push(marked); // (past the worlds kept whole: it is written by its seed and its date)
    const data = toSave(w);
    const stub = data.worlds!.find((x) => x.seed === 900)!;
    expect(isWhole(stub)).toBe(false);
    expect(stub.climb).toEqual([day]);
    const worlds = migrate(JSON.parse(JSON.stringify(data)))!.worlds!;
    expect(worlds.find((x) => x.seed === 900)!.climb).toEqual([day]);
    const again = createWorld(900, 'normal', { worlds });
    expect(climbOf(again.overworld)).toEqual([day]);
    expect(landsHeard(again.overworld, capitalOf(again.overworld))).toBe(1);
    // nonsense
    const raw = JSON.parse(JSON.stringify(data));
    raw.worlds[0].climb = [3, 'x', 9]; raw.worlds.find((x: { seed: number }) => x.seed === 900).climb = { a: 1 };
    const clean = migrate(raw)!.worlds!;
    expect(clean[0].climb).toEqual([3]);
    expect(clean.find((x) => x.seed === 900)!.climb).toBeUndefined();
    raw.worlds[0].climb = [1e12, -4];
    expect(migrate(raw)!.worlds![0].climb).toEqual([w.overworld.day]); // (never after today; nothing after a gap)
  });
});

describe('the news travels: a capital hears at once, a city a season later, a town two, anywhere else three', () => {
  it('each place counts a land from the day its news arrived, and says when the next is due', () => {
    for (const seed of SEEDS) {
      const w = createWorld(seed), o = w.overworld;
      for (const s of o.settlements) { expect(landsHeard(o, s)).toBe(0); expect(newsDue(o, s)).toBeNull(); }
      expect(landsHeard(o, null)).toBe(0);
      noteClimb(o, 0);
      const day0 = o.day;
      for (let k = 0; k <= 4; k++) {
        for (const s of o.settlements) {
          const wait = CLIMB.seasons[reachOf(o, s)];
          expect(landsHeard(o, s), `seed ${seed}: ${s.name} after ${k} seasons`).toBe(k >= wait ? 1 : 0);
          expect(newsDue(o, s)).toBe(k >= wait ? null : day0 + wait * SEASON);
        }
        passTime(w, SEASON);
      }
      // the four kinds of place are told apart as the plan says
      expect(reachOf(o, homeOf(o))).toBe(homeOf(o).tier >= 3 ? reachOf(o, homeOf(o)) : 'other');
      for (const s of o.settlements) {
        const r = reachOf(o, s), cap = o.factions[s.faction]?.kind === 'kingdom' && o.factions[s.faction].capital === s.id;
        expect(r).toBe(cap ? 'capital' : s.tier >= 4 ? 'city' : s.tier >= 3 ? 'town' : 'other');
      }
    }
  });
});

describe('floor 1 is the ceiling at first (the owner, archive N129): shops, smiths and purses follow what a place has heard', () => {
  it('where no land has been heard of, no shop sells above what the Tower\'s first floor drops, and a blacksmith forges no better', () => {
    for (const seed of SEEDS) {
      const w = createWorld(seed), o = w.overworld;
      expect(w.run.shop.length).toBe(TOWN.shopTiers[0].count + TOWN.shopArmor);
      for (const s of o.settlements.filter((x) => x.home || x.tier >= PLACES.townTier)) {
        enterPlace(w, s.node);
        expect(shopCapOf(o, s)).toBe(CLIMB.shopCap);
        for (const it of shopStock(w)) expect(it.item.rarity, `seed ${seed}: ${s.name}`).toBeLessThanOrEqual(CLIMB.shopCap);
        expect(keeperLevel(w)).toBe(SMITHING.townLevel);
      }
      expect(Math.floor(SMITHING.townLevel / SMITHING.perTier)).toBe(CLIMB.shopCap); // (he forges what the first floor drops)
    }
  });
  it('each land heard of is a tier more in the shop, twelve levels on the smith and a purse again as deep; the life that walks in changes nothing', () => {
    const w = createWorld(7919), o = w.overworld, cap = capitalOf(o), home = homeOf(o);
    const purse0 = purseOf(o, cap), homePurse0 = purseOf(o, home);
    w.run.segmentsCleared = 4; // (a life that climbed elsewhere: it is the WORLD that counts)
    passTime(w, SEASON);
    enterPlace(w, cap.node);
    expect(Math.max(...shopStock(w).map((x) => x.item.rarity))).toBeLessThanOrEqual(CLIMB.shopCap);
    w.run.segmentsCleared = 0;
    noteClimb(o, 1); // two lands cleared today
    expect(landsHeard(o, cap)).toBe(2); expect(landsHeard(o, home)).toBe(0);
    expect(purseOf(o, cap)).toBe(Math.floor(cap.people * MARKET.purseHead * 3)); expect(purseOf(o, cap)).toBeGreaterThan(purse0 * 2.9);
    expect(purseOf(o, home)).toBe(homePurse0);
    enterPlace(w, cap.node);
    expect(keeperLevel(w)).toBe(SMITHING.townLevel + 2 * SMITHING.townPerLand); expect(keeperLevel(w)).toBe(townSmithLevel(2));
    enterHome(w);
    expect(keeperLevel(w)).toBe(SMITHING.townLevel);
    // the shelves are new with the season: over the seasons after, the capital's shop reaches the new tier and never passes it
    let best = 0, homeBest = 0;
    for (let k = 0; k < 2; k++) {
      passTime(w, SEASON);
      enterPlace(w, cap.node);
      expect(shopStock(w).length).toBeGreaterThanOrEqual(TOWN.shopTiers[2].count - 2);
      for (const it of shopStock(w)) { expect(it.item.rarity).toBeLessThanOrEqual(CLIMB.shopCap + 2); best = Math.max(best, it.item.rarity); }
      enterHome(w);
      for (const it of shopStock(w)) homeBest = Math.max(homeBest, it.item.rarity);
    }
    expect(homeBest).toBeLessThanOrEqual(CLIMB.shopCap); // (the home has not heard yet)
    passTime(w, SEASON * 2);
    expect(landsHeard(o, home)).toBe(2);
    enterHome(w);
    expect(keeperLevel(w)).toBe(townSmithLevel(2));
    expect(purseOf(o, home)).toBe(Math.floor(home.people * MARKET.purseHead * 3));
    void best;
  });
  it('with every land cleared a shop sells no better than there is, a smith is no better than the best, and inside the tower nothing follows the news', () => {
    const { w, o, s } = climbed(23757, SEGMENTS.length);
    expect(shopCapOf(o, s)).toBe(Math.min(RARITY_MAX, CLIMB.shopCap + SEGMENTS.length));
    expect(keeperLevel(w)).toBeLessThanOrEqual(SMITHING.top);
    expect(townSmithLevel(99)).toBe(SMITHING.top);
    for (const it of shopStock(w)) expect(it.item.rarity).toBeLessThanOrEqual(RARITY_MAX);
    const fresh = createWorld(23757);
    enterTower(w, 0, 1); enterTower(fresh, 0, 1);
    expect(keeperLevel(w)).toBe(keeperLevel(fresh));
    expect(floorPurity(w)).toBe(floorPurity(fresh));
  });
  it('the hook for the forging-strain dial: a body can use all of its Blacksmithing today', () => {
    const w = createWorld(3), p = w.players[0];
    expect(vesselCap(w, p)).toBe(SMITHING.top);
    w.kept.smith = w.players.map(() => 1e9);
    expect(smithLevel(w, p)).toBeLessThanOrEqual(SMITHING.top);
  });
});

describe('ingredients follow: a cleared land\'s materials and its fruit come onto the boards, a few a season', () => {
  it('nothing of the Tower is on any board at a world\'s start; hemp cloth and the three crops are on every one', () => {
    const w = createWorld(7919), o = w.overworld;
    for (const s of o.settlements.filter(hasCounter)) {
      expect(towerWares(o, s, w.run.order)).toEqual([]);
      const rows = waresOf(o, s, w.run.order);
      expect(rows.some((r) => r.tower)).toBe(false);
      expect(rows.map((r) => r.id).filter((id) => id !== 'rawmeat')).toEqual(['hempcloth', 'wheat', 'greens', 'tea']); // (meat only where food is plentiful: tests/farming.test.ts)
    }
  });
  it('each land heard of brings its materials and its fruit, more to a capital than to a village, as pure as that land\'s first floor', () => {
    const { w, o, s } = climbed(7919, 2);
    const rows = towerWares(o, s, w.run.order);
    for (let step = 0; step < 2; step++) {
      const seg = SEGMENTS[w.run.order[step]], mine = rows.filter((r) => r.step === step);
      expect(mine.some((r) => r.fruit && r.id === LAND_FRUIT[seg.theme])).toBe(true);
      const mats = mine.filter((r) => !r.fruit);
      expect(mats.length).toBeGreaterThanOrEqual(2);
      for (const m of mats) { expect(isMaterial(m.id)).toBe(true); expect(RESOURCES[m.id].land).toBe(seg.theme); expect(m.stock).toBe(CLIMB.stock.capital); }
    }
    expect(rows.some((r) => r.step >= 2)).toBe(false);
    expect(new Set(rows.map((r) => r.id)).size).toBe(rows.length);
    for (const r of waresOf(o, s, w.run.order).filter((x) => x.tower && isMaterial(x.id))) expect(r.purity).toBe(purityAt(w.run.order, r.step, 0));
    const village = o.settlements.find((x) => hasCounter(x) && reachOf(o, x) === 'other')!;
    expect(towerWares(o, village, w.run.order).every((r) => r.stock === CLIMB.stock.other)).toBe(true);
    expect(CLIMB.stock.capital).toBeGreaterThan(CLIMB.stock.city); expect(CLIMB.stock.city).toBeGreaterThan(CLIMB.stock.town); expect(CLIMB.stock.town).toBeGreaterThan(CLIMB.stock.other);
  });
  it('one is bought at the board: a few a season and no more, pure as it says, the place\'s stores untouched; next season there are more', () => {
    const { w, o, s } = climbed(7919, 1);
    const p = w.players[0];
    open(w, 'board');
    const row = waresOf(o, s, w.run.order).find((r) => r.tower && isMaterial(r.id))!, stores = { ...s.stores };
    const one = wareDeal(o, s, row, 1);
    expect(one.n).toBe(1); expect(one.gems).toBeGreaterThan(0); expect(one.shelf).toBe(0);
    const gems = p.gems;
    act(w, { type: 'buyWare', id: row.id, n: 1 });
    expect(packCount(p, row.id)).toBe(1); expect(p.gems).toBe(gems - one.gems);
    expect(purityOf(p, row.id)).toBeCloseTo(row.purity, 2);
    expect(s.stores).toEqual(stores);
    act(w, { type: 'buyWare', id: row.id, n: 99 });
    expect(packCount(p, row.id)).toBe(CLIMB.stock.capital);
    expect(waresOf(o, s, w.run.order).find((r) => r.id === row.id)!.left).toBe(0);
    const before = p.gems;
    act(w, { type: 'buyWare', id: row.id, n: 1 });
    expect(p.gems).toBe(before); expect(packCount(p, row.id)).toBe(CLIMB.stock.capital);
    // what the party paid is in the purse (it can be earned back there by selling)
    expect(purseLeft(o, s)).toBe(purseOf(o, s) + (gems - p.gems));
    // not with the board shut
    p.menu = null;
    act(w, { type: 'buyWare', id: 'hempcloth', n: 1 });
    expect(packCount(p, 'hempcloth')).toBe(0);
    // a season on
    passTime(w, SEASON);
    expect(waresOf(o, s, w.run.order).find((r) => r.id === row.id)!.left).toBe(CLIMB.stock.capital);
  });
  it('a thing\'s price is set by its form and its purity, never by the land it is from (the plan\'s hole 10); and a market pays by the tier a material opens', () => {
    const { o, s } = climbed(63352, SEGMENTS.length);
    const ids = Object.keys(RESOURCES).filter((id) => isMaterial(id) && !isPlainMaterial(id));
    expect(ids.length).toBeGreaterThan(10);
    for (const purity of [0.05, 0.3, 0.6, 1]) {
      const byForm = new Map<string, number>();
      for (const id of ids) {
        const form = formsOf(id)[0], pay = sellDeal(o, s, id, 1, purity).gems;
        if (byForm.has(form)) expect(pay, `${id} at ${purity}`).toBe(byForm.get(form)); else byForm.set(form, pay);
        const ware = wareOf(id, purity)!;
        expect(ware.g).toBe(FORM_GOOD[form].g); expect(ware.units).toBe(FORM_GOOD[form].units);
        expect(ware.fine * ware.units * ECON.base[ware.g]).toBeGreaterThanOrEqual(materialWorth(purity) - 1e-9);
      }
    }
    for (let t = 1; t <= RARITY_MAX; t++) expect(materialWorth(t / RARITY_MAX)).toBeGreaterThan(materialWorth((t - 1) / RARITY_MAX));
    expect(materialWorth(1)).toBeCloseTo(MARKET.materialShare * RARITIES[RARITY_MAX].gemValue, 6);
    for (const fruit of Object.values(LAND_FRUIT)) expect(wareOf(fruit)!.g).toBe('food');
    expect(wareOf('nothing')).toBeNull(); expect(wareOf('travelbread')).toBeNull();
  });
});

describe('selling loot (the owner, archive N130: "at ~1/3 shop value inside the purse"; "gear can be traded straight for goods")', () => {
  /** The party in a capital with a spare weapon of each of three tiers, a robe worn, and a loose part. */
  function laden(seed = 7919) {
    const { w, o, s } = climbed(seed, 0);
    const p = w.players[0];
    p.gems = 0;
    p.spares = [makeGear(1, 'dart', 0), makeGear(2, 'dart', 1), makeGear(3, 'dart', 2)];
    wear(p, makeArmor(4, 'daoist', 1));
    p.parts = [{ part: makeGear(5, 'dart', 2).parts![0], rolls: {}, baseId: 'dart' } as LoosePart];
    open(w, 'board');
    return { w, o, s, p };
  }
  it('a weapon, a robe or boots is worth a third of what a shop asks, a loose part a third of that; the weapons in your hands are not for sale', () => {
    const { p } = laden();
    p.weapon = makeGear(9, 'dart', 3);
    const loot = lootOf(p);
    expect(loot.map((l) => l.ref.kind)).toEqual(['spare', 'spare', 'spare', 'worn', 'part']);
    for (let t = 0; t <= RARITY_MAX; t++) {
      expect(lootWorth(makeGear(1, 'dart', t))).toBe(Math.round((RARITIES[t].gemValue * TOWN.shopPriceMult) / 3));
      expect(lootWorth(makeArmor(1, 'daoist', t))).toBe(Math.round((RARITIES[t].gemValue * 0.7 * TOWN.shopPriceMult) / 3));
    }
    expect(loot[4].worth).toBe(Math.round((RARITIES[2].gemValue * TOWN.shopPriceMult) / 9));
    for (const l of loot) { expect(Number.isInteger(l.worth)).toBe(true); expect(l.worth).toBeGreaterThan(0); }
  });
  it('sold for gems out of the purse; a thing worth more than the purse has left is not bought, and a market never pays a part of a price', () => {
    const { w, o, s, p } = laden();
    const purse = purseLeft(o, s), worth = lootWorth(p.spares[2]);
    act(w, { type: 'sellLoot', ref: { kind: 'spare', i: 2 } });
    expect(p.spares.length).toBe(2); expect(p.gems).toBe(worth); expect(purseLeft(o, s)).toBe(purse - worth);
    // the robe you wear: it comes off
    const hp = p.maxHp, robe = lootWorth(p.robe!);
    act(w, { type: 'sellLoot', ref: { kind: 'worn', slot: 'robe' } });
    expect(p.robe).toBeNull(); expect(p.gems).toBe(worth + robe); expect(p.maxHp).toBeLessThanOrEqual(hp);
    act(w, { type: 'sellLoot', ref: { kind: 'part', i: 0 } });
    expect(p.parts.length).toBe(0);
    // a purse too small: nothing happens
    counterOf(o, s); const left = purseLeft(o, s);
    const dear = makeGear(7, 'dart', RARITY_MAX); p.spares.push(dear);
    expect(lootWorth(dear)).toBeGreaterThan(left);
    const gems = p.gems, n = p.spares.length;
    act(w, { type: 'sellLoot', ref: { kind: 'spare', i: n - 1 } });
    expect(p.gems).toBe(gems); expect(p.spares.length).toBe(n); expect(purseLeft(o, s)).toBe(left);
    // nothing at a place that is not there, and not with the board shut
    act(w, { type: 'sellLoot', ref: { kind: 'spare', i: 44 } });
    p.menu = null;
    act(w, { type: 'sellLoot', ref: { kind: 'spare', i: 0 } });
    expect(p.gems).toBe(gems); expect(p.spares.length).toBe(n);
  });
  it('traded straight for a good: its worth in the good off the shelf at the counter\'s prices, outside the purse; the change in gems as far as the purse goes', () => {
    for (const g of GOODS) {
      const { w, o, s, p } = laden(23757);
      const worth = lootWorth(p.spares[2]), b = barterDeal(o, s, worth, g, 1e9), purse = purseLeft(o, s), shelf = shelfLeft(o, s, g), stores = s.stores[g];
      if (b.n < 1) continue;
      expect(b.cost).toBeLessThanOrEqual(worth); expect(b.cost + b.change + b.lost).toBe(worth);
      expect(b.n).toBeLessThanOrEqual(shelf);
      act(w, { type: 'sellLoot', ref: { kind: 'spare', i: 2 }, for: g });
      expect(p.spares.length).toBe(2);
      expect(packCount(p, GOOD_THING[g])).toBe(b.n);
      expect(p.gems).toBe(b.change);
      expect(purseLeft(o, s)).toBe(purse - b.change); // (only the change is drawn from the purse)
      expect(s.stores[g]).toBeCloseTo(stores - b.n, 6);
      expect(shelfLeft(o, s, g)).toBe(shelf - b.n);
    }
  });
  it('a trade never takes more than the shelf holds, and where the shelf is bare there is no trade', () => {
    const { w, o, s, p } = laden(63352);
    const big = makeGear(8, 'dart', RARITY_MAX); p.spares = [big];
    for (const g of GOODS) {
      const b = barterDeal(o, s, lootWorth(big), g, 1e9);
      expect(b.n).toBeLessThanOrEqual(shelfLeft(o, s, g));
      expect(b.change).toBeLessThanOrEqual(purseLeft(o, s));
      expect(b.cost + b.change + b.lost).toBe(lootWorth(big));
    }
    const g = GOODS.find((x) => shelfLeft(o, s, x) >= 1)!;
    buyGoodAll(w, g);
    expect(shelfLeft(o, s, g)).toBe(0);
    expect(barterDeal(o, s, lootWorth(big), g, 1e9).n).toBe(0);
    act(w, { type: 'sellLoot', ref: { kind: 'spare', i: 0 }, for: g });
    expect(p.spares.length).toBe(1);
  });
  function buyGoodAll(w: World, g: (typeof GOODS)[number]) {
    const p = w.players[0], gems = p.gems;
    p.gems = 1e9;
    const s = counterAt(w)!;
    for (let i = 0; i < 400 && shelfLeft(w.overworld, s, g) >= 1; i++) { if (buyGood(w, p, g, Math.max(1, Math.min(50, shelfLeft(w.overworld, s, g)))) < 1) break; p.pack = {}; }
    p.gems = gems; p.pack = {};
  }
  it('materials and fruit are sold from the pack, a material of the Tower for more the purer it is; the sold units go into the place\'s stores', () => {
    const { w, o, s } = climbed(7919, 0);
    const p = w.players[0];
    p.gems = 0;
    const id = Object.keys(RESOURCES).find((x) => isMaterial(x) && !isPlainMaterial(x) && formsOf(x)[0] === 'ingot')!;
    const low = sellDeal(o, s, id, 1, 0.2).gems, high = sellDeal(o, s, id, 1, 0.7).gems;
    expect(high).toBeGreaterThan(low * 3);
    addToPack(p, id, 3, 0.7); addToPack(p, 'ironstone', 2, 0.1); addToPack(p, 'travelbread', 1);
    expect(packWares(p).map((x) => x.id)).toEqual([id]); // (ironstone is one of the four goods' own things: it is on the first tab; bread is nobody's ware)
    open(w, 'board');
    const ore = s.stores.ore;
    act(w, { type: 'sellGood', id, n: 1 });
    expect(p.gems).toBe(high); expect(packCount(p, id)).toBe(2);
    expect(s.stores.ore).toBeCloseTo(ore + FORM_GOOD.ingot.units, 6);
    const gems = p.gems;
    act(w, { type: 'sellGood', id: 'travelbread', n: 1 });
    expect(p.gems).toBe(gems);
  });
});

describe('what stops free money here (the owner\'s self-audit rule, archive N135: "exploits (infinite money...)")', () => {
  it('a thing of the Tower bought at a board can never be sold back there for as much, whatever the party did to the counter first', () => {
    for (const seed of SEEDS) {
      const { w, o, s } = climbed(seed, SEGMENTS.length);
      const p = w.players[0];
      open(w, 'board');
      for (const prep of [() => {}, () => { for (const g of GOODS) buyGood(w, p, g, 30); }, () => { for (const g of GOODS) sellGood(w, p, GOOD_THING[g], 60); }]) {
        prep();
        for (const row of waresOf(o, s, w.run.order)) {
          const buy = wareDeal(o, s, row, 1);
          if (buy.n < 1) continue;
          expect(sellDeal(o, s, row.id, 1, row.purity).gems, `seed ${seed}: ${row.id}`).toBeLessThan(buy.gems);
          // and three of them, or nine: still under
          expect(sellDeal(o, s, row.id, 3, row.purity).gems).toBeLessThan(wareDeal(o, s, row, 3).gems || Infinity);
        }
      }
    }
  });
  it('a season of buying everything the Tower sent down and selling it back at the same board ends poorer', () => {
    const { w, o, s } = climbed(7919, 3);
    const p = w.players[0], start = p.gems;
    open(w, 'board');
    for (const row of waresOf(o, s, w.run.order).filter((r) => r.tower)) act(w, { type: 'buyWare', id: row.id, n: 99 });
    expect(p.gems).toBeLessThan(start);
    for (const { id, n } of packWares(p)) act(w, { type: 'sellGood', id, n });
    expect(p.gems).toBeLessThan(start);
  });
  it('forging bought materials to sell what they make never pays: nine of the dearest tier cost more than the weapon they could become sells for, in every market', () => {
    for (const seed of SEEDS) {
      const { w, o } = climbed(seed, SEGMENTS.length);
      for (const s of o.settlements.filter(hasCounter)) {
        for (const row of waresOf(o, s, w.run.order).filter((r) => r.tower && isMaterial(r.id))) {
          const each = wareDeal(o, s, row, 1).gems, tier = purityCap(row.purity);
          expect(each * 9, `seed ${seed}: ${s.name}: ${row.id}`).toBeGreaterThan(lootWorth(makeGear(1, 'dart', tier)));
          expect(each * 3).toBeGreaterThan(Math.round((RARITIES[tier].gemValue * TOWN.shopPriceMult) / 9));
        }
      }
    }
  });
  it('smelting bought ironstone and selling the ingots at the same counter loses; so does boiling bought pinewood down to resin; and hemp cloth sold back', () => {
    for (const seed of SEEDS) {
      const { w, o, s } = climbed(seed, 0);
      const p = w.players[0];
      enterPlace(w, s.node);
      open(w, 'board');
      const start = p.gems;
      act(w, { type: 'buyGood', g: 'ore', n: 9 }); act(w, { type: 'buyGood', g: 'wood', n: 8 }); act(w, { type: 'buyWare', id: 'hempcloth', n: 3 });
      const stone = packCount(p, 'ironstone');
      p.menu = null;
      open(w, 'smith');
      act(w, { type: 'smelt', n: 99 });
      expect(packCount(p, 'ironingot')).toBe(Math.floor(stone / SMITHING.smelt));
      const resin = RECIPES.find((r) => r.id === 'pineresin')!;
      while (canCraft(p, resin)) craft(p, 'pineresin');
      p.menu = null;
      open(w, 'board');
      for (const id of ['ironingot', 'pineresin', 'hempcloth', 'ironstone', 'pinewood']) act(w, { type: 'sellGood', id, n: 99 });
      expect(p.gems, `seed ${seed}`).toBeLessThan(start);
      void o;
    }
  });
  it('gear bought in a shop and sold or traded at the board loses, at the best prices a place can have', () => {
    for (let t = 0; t <= RARITY_MAX; t++) {
      const shop = RARITIES[t].gemValue * TOWN.shopPriceMult * 0.5; // (a shop's price is never under half the usual: tests/market.test.ts)
      expect(lootWorth(makeGear(1, 'dart', t))).toBeLessThan(shop);
    }
    // traded for a good and the good sold back at once: less than its worth
    const { w, o, s } = climbed(7919, 0);
    const p = w.players[0];
    open(w, 'board');
    for (const g of GOODS) {
      p.gems = 0; p.pack = {}; p.spares = [makeGear(1, 'dart', 3)];
      const worth = lootWorth(p.spares[0]);
      act(w, { type: 'sellLoot', ref: { kind: 'spare', i: 0 }, for: g });
      if (p.spares.length) continue; // (no shelf of it here)
      act(w, { type: 'sellGood', id: GOOD_THING[g], n: 500 });
      expect(p.gems, g).toBeLessThanOrEqual(worth);
      void o; void s;
    }
  });
});

describe('purity from the ground (the owner, archive N96, N97), and the overworld\'s own materials', () => {
  it('what a place gives is as pure as its ground is rich in that good: between the least and the richest, a spirit vein above both, never past the Tower\'s first floor', () => {
    let veins = 0;
    for (const seed of SEEDS) {
      const w = createWorld(seed), o = w.overworld;
      for (const n of o.nodes) for (const g of GOODS) {
        const pure = groundPurity(o, n.id, g);
        if (n.mark?.kind === 'vein') { veins++; expect(pure).toBe(SMITHING.purityVein); continue; }
        expect(pure).toBeGreaterThanOrEqual(SMITHING.purityLeast); expect(pure).toBeLessThanOrEqual(SMITHING.purityRich);
        expect(pure).toBeCloseTo(SMITHING.purityLeast + (SMITHING.purityRich - SMITHING.purityLeast) * Math.max(0, Math.min(1, n.rich[g])), 3);
      }
      const rich = [...o.nodes].sort((a, b) => b.rich.ore - a.rich.ore), poor = rich[rich.length - 1];
      if (rich[0].rich.ore > poor.rich.ore && !rich[0].mark && !poor.mark) expect(groundPurity(o, rich[0].id)).toBeGreaterThan(groundPurity(o, poor.id));
      expect(groundPurity(o, 9999)).toBe(SMITHING.purityLeast);
      expect(groundPurity(o, 0, 'ore', 50)).toBe(groundPurity(o, 0, 'ore')); // (the hook for mining levels: nothing reads it yet)
      expect(purityCap(SMITHING.purityVein)).toBeLessThanOrEqual(purityCap(purityAt(w.run.order, 0, 0)));
    }
    expect(veins).toBeGreaterThan(0);
    expect(purityCap(SMITHING.purityRich)).toBe(1); expect(purityCap(SMITHING.purityVein)).toBe(2); // (Blue on rich ground, Orange at a vein)
  });
  it('what you buy at a board is as pure as that place\'s ground gives it', () => {
    const { w, o, s } = climbed(7919, 0);
    const p = w.players[0];
    open(w, 'board');
    act(w, { type: 'buyGood', g: 'ore', n: 3 });
    expect(purityOf(p, 'ironstone')).toBeCloseTo(groundPurity(o, s.node, 'ore'), 6);
    act(w, { type: 'buyWare', id: 'hempcloth', n: 2 });
    expect(packCount(p, 'hempcloth')).toBe(2);
    expect(purityOf(p, 'hempcloth')).toBeCloseTo(groundPurity(o, s.node, 'lux'), 6);
  });
  it('every form has a material of the overworld, each of no land: so every kind of part can be forged plain', () => {
    const plain = Object.keys(RESOURCES).filter(isPlainMaterial);
    expect(plain.sort()).toEqual(['hempcloth', 'ironingot', 'ironstone', 'pineresin', 'pinewood']);
    expect(new Set(plain.flatMap((id) => formsOf(id)))).toEqual(new Set(['ingot', 'clump', 'logs', 'sheet', 'bucket']));
    for (const id of plain) { expect(materialLand(id)).toBeNull(); expect(THINGS[id].name).not.toMatch(BLANK); expect(wareOf(id)).not.toBeNull(); }
    // forged at the smith's: a plain part, of no land and with no element, of a tier the purity allows
    const w = createWorld(5), p = w.players[0];
    p.weapon = makeGear(1, 'dart', 0); p.gems = 100_000;
    addToPack(p, 'ironingot', 3, SMITHING.purityVein);
    const part = forgePart(w, p, new Rng(4), 'dart', p.weapon.parts![0].slot, 'ironingot', true)!;
    expect(part).not.toBeNull();
    expect(part.part.land ?? null).toBeNull();
    expect(Object.keys(part.part.els ?? {})).toEqual([]);
    expect(part.part.rarity).toBeLessThanOrEqual(purityCap(SMITHING.purityVein));
    expect(packCount(p, 'ironingot')).toBe(0);
  });
  it('ironstone is smelted at a blacksmith of the overworld: three for an ingot and a small fee, as pure as the stone; not inside the tower, and not without the smith', () => {
    const w = createWorld(7919), p = w.players[0];
    p.gems = 1000;
    addToPack(p, 'ironstone', 8, 0.12);
    expect(smeltMost(w, p)).toBe(2);
    act(w, { type: 'smelt', n: 1 }); // (no smith open)
    expect(packCount(p, 'ironingot')).toBe(0);
    open(w, 'smith');
    const fee = smeltFee(w);
    expect(fee).toBeGreaterThanOrEqual(1);
    act(w, { type: 'smelt', n: 1 });
    expect(packCount(p, 'ironingot')).toBe(1); expect(packCount(p, 'ironstone')).toBe(5); expect(p.gems).toBe(1000 - fee);
    expect(purityOf(p, 'ironingot')).toBeCloseTo(0.12, 6);
    act(w, { type: 'smelt', n: 99 });
    expect(packCount(p, 'ironingot')).toBe(2); expect(packCount(p, 'ironstone')).toBe(2);
    act(w, { type: 'smelt', n: 1 });
    expect(packCount(p, 'ironingot')).toBe(2);
    p.gems = 0; addToPack(p, 'ironstone', 3, 0.12);
    expect(smeltMost(w, p)).toBe(0);
    p.gems = 1000; p.menu = null;
    enterTower(w, 0, 0);
    expect(smeltMost(w, p)).toBe(0);
  });
  it('pinewood is boiled down to resin at the workbench, as pure as the wood was', () => {
    const w = createWorld(3), p = w.players[0];
    addToPack(p, 'pinewood', 4, 0.14);
    expect(craft(p, 'pineresin')).toBe(true);
    expect(packCount(p, 'pineresin')).toBe(1); expect(packCount(p, 'pinewood')).toBe(0);
    expect(purityOf(p, 'pineresin')).toBeCloseTo(0.14, 6);
    expect(formsOf('pineresin')).toEqual(['bucket']);
  });
  it('a year of a climbed world: every board reads, with no blank and no nonsense in a number', () => {
    const { w, o } = climbed(23757, 3);
    for (let k = 0; k < 4; k++) {
      passTime(w, YEAR_DAYS / 4);
      for (const s of o.settlements.filter(hasCounter)) {
        expect(Number.isFinite(purseOf(o, s))).toBe(true);
        for (const r of boardOf(o, s)) expect(Number.isFinite(r.price)).toBe(true);
        for (const row of waresOf(o, s, w.run.order)) {
          const d = wareDeal(o, s, row, 1);
          expect(Number.isFinite(d.gems), `${s.name}: ${row.id}`).toBe(true); expect(d.gems).toBeGreaterThanOrEqual(0);
          expect(THINGS[row.id]?.name ?? '').not.toMatch(BLANK); expect(THINGS[row.id]).toBeDefined();
        }
      }
    }
    void settlementAt; void ofReach;
  });
});

describe('the audit of Phase 2 (docs/REVIEW_LOG.md): no free money where the spread is small, and none from the forge', () => {
  it('buying wood, boiling it down and selling the resin back never gains, loop after loop: where a market stands, and at a stall of your own; nor does smelting bought ironstone there', () => {
    let tried = 0;
    for (const seed of SEEDS) for (const stall of [false, true]) {
      const { w, o } = climbed(seed, 0), p = w.players[0];
      const s = o.settlements.find((x) => !x.home && x.tier >= PLACES.townTier && x.buildings.includes('market') && hasCounter(x));
      if (!s) continue;
      tried++;
      if (stall) s.deeds = { [s.buildings.indexOf('market')]: { since: 0 } };
      enterPlace(w, s.node);
      open(w, 'board');
      const resin = RECIPES.find((r) => r.id === 'pineresin')!, start = p.gems;
      for (let i = 0; i < 40; i++) {
        const before = p.gems;
        buyGood(w, p, 'wood', 96);
        while (canCraft(p, resin)) craft(p, 'pineresin');
        sellGood(w, p, 'pineresin', 99); sellGood(w, p, 'pinewood', 99);
        expect(p.gems, `seed ${seed}, stall ${stall}, loop ${i}`).toBeLessThanOrEqual(before);
      }
      expect(p.gems).toBeLessThan(start);
      // and ingots, with the smith's fee
      for (let i = 0; i < 4; i++) {
        const before = p.gems;
        buyGood(w, p, 'ore', 30);
        p.menu = null; open(w, 'smith'); act(w, { type: 'smelt', n: 99 });
        p.menu = null; open(w, 'board');
        sellGood(w, p, 'ironingot', 99); sellGood(w, p, 'ironstone', 99);
        expect(p.gems, `seed ${seed}, stall ${stall}: ingots`).toBeLessThan(before);
      }
    }
    expect(tried).toBeGreaterThanOrEqual(2);
  });
  it('a made thing still sells for more than what went into it, where the spread leaves the room', () => {
    const { o } = climbed(7919, 0);
    for (const s of o.settlements.filter((x) => hasCounter(x))) {
      expect(sellDeal(o, s, 'pineresin', 1).gems).toBeGreaterThanOrEqual(sellDeal(o, s, 'pinewood', 4).gems);
      expect(sellDeal(o, s, 'ironingot', 1).gems).toBeGreaterThanOrEqual(sellDeal(o, s, 'ironstone', 3).gems);
    }
  });
  it('a loose part of plain material sells for scrap whatever its tier: less than its wood costs at the cheapest counter there can be; a part of a land\'s material sells by its tier as before', () => {
    for (let t = 0; t <= RARITY_MAX; t++) {
      const plain: LoosePart = { part: { slot: 'hilt', rarity: t, land: null, plain: true }, rolls: {}, baseId: 'sword' };
      expect(lootWorth(plain)).toBe(PLAIN_PART);
      for (const land of [materialLand('brimstone'), null]) { // (a part off a shop's weapon has no land either, and is no scrap)
        const real: LoosePart = { part: { slot: 'hilt', rarity: t, land }, rolls: {}, baseId: 'sword' };
        expect(lootWorth(real)).toBe(Math.max(1, Math.round((RARITIES[t].gemValue * TOWN.shopPriceMult) / 9)));
      }
      // fitted, it is scrap still: a weapon of plain parts is worth its parts, and one plain part never raises a weapon's worth
      const g = makeGear(1, 'dart', t), n = g.parts!.length;
      const was = lootWorth(g);
      g.parts![0].plain = true;
      expect(lootWorth(g)).toBeLessThanOrEqual(was);
      for (const q of g.parts!) q.plain = true;
      expect(lootWorth(g)).toBe(Math.min(was, n * PLAIN_PART));
      const robe = makeArmor(2, 'daoist', t);
      robe.parts = armorParts(robe).map((q) => ({ ...q, plain: true as const }));
      expect(lootWorth(robe)).toBe(Math.min(lootWorth(makeArmor(2, 'daoist', t)), robe.parts.length * PLAIN_PART));
    }
    expect(Math.ceil(SMITHING.cost * ECON.base.wood * MARKET.glutMult * MARKET.spreadMarket.buy)).toBeGreaterThan(PLAIN_PART);
    // bought, forged for nothing and sold at the same board: a loss, at any level
    for (const level of [1, 12, 24, 60]) {
      const { w, o, s } = climbed(7919, 0), p = w.players[0], rng = new Rng(5);
      w.kept.smith[p.id] = smithXpFor(level);
      open(w, 'board');
      const start = p.gems;
      for (let i = 0; i < 6; i++) {
        p.parts = [];
        buyGood(w, p, 'wood', SMITHING.cost * SMITHING.bag);
        while (packCount(p, 'pinewood') >= SMITHING.cost && forgePart(w, p, rng, 'sword', 'hilt', 'pinewood', false)) { /* forge on */ }
        while (p.parts.length) act(w, { type: 'sellLoot', ref: { kind: 'part', i: 0 } });
      }
      expect(p.gems, `level ${level}`).toBeLessThan(start);
      void o; void s;
    }
  });
  it('plain stuff beneath you teaches nothing: gems alone do not buy Blacksmithing past what the overworld\'s own stuff can become; a land\'s material teaches as before', () => {
    const { w } = climbed(7919, 0), p = w.players[0], rng = new Rng(9);
    const forge = (level: number, id: string, purity: number): number => {
      p.parts = []; p.pack = {}; p.purity = {};
      w.kept.smith[p.id] = smithXpFor(level);
      addToPack(p, id, SMITHING.cost, purity);
      const x0 = w.kept.smith[p.id];
      expect(forgePart(w, p, rng, 'sword', 'hilt', id, false)).not.toBeNull();
      return w.kept.smith[p.id] - x0;
    };
    expect(forge(1, 'pinewood', SMITHING.purityLeast)).toBeGreaterThan(0); // a beginner learns from anything
    for (let i = 0; i < 40; i++) expect(forge(SMITHING.perTier * 3, 'pinewood', SMITHING.purityVein)).toBe(0); // the purest plain wood there is, at a level that forges Red as a rule
    for (let i = 0; i < 40; i++) expect(forge(SMITHING.top, 'pinewood', SMITHING.purityRich)).toBe(0);
    expect(forge(SMITHING.perTier * 3, 'brimstone', 0.9)).toBeGreaterThan(0);
    expect(forge(60, 'brimstone', 0.1)).toBeGreaterThan(0);
    // and the mark: what is forged of plain stuff says so, through a save too; what is forged of a land's material does not
    forge(1, 'pinewood', SMITHING.purityRich);
    expect(p.parts[0].part.plain).toBe(true);
    const back = fromSave(migrate(JSON.parse(JSON.stringify(toSave(w))))!, 3)!;
    expect(back.players[0].parts[0]?.part.plain).toBe(true);
    forge(1, 'brimstone', 0.5);
    expect(p.parts[0].part.plain).toBeUndefined();
  });
});
