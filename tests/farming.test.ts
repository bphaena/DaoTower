// FARMING, COOKING AND A HOUSE THAT DOES SOMETHING (Phase 2 of the overworld, piece 4; docs/OVERWORLD_PHASE2.md:
// "a crop ripens by the days, the weather and the ground count, nothing grows on a `Floor`, the chain can be made
// from nothing but a yard and a hunt, a bed cannot be used to harvest faster than the clock allows").

import { describe, expect, it } from 'vitest';
import { TILE, TOWN } from '../src/data/balance';
import { GOODS_OF } from '../src/data/economy';
import { CROPS, CROP_IDS, FARM, KITCHEN } from '../src/data/farming';
import { FURNITURE } from '../src/data/house';
import { CLOCK, PLACES, RULES, WILDS, YEAR_DAYS } from '../src/data/overworld';
import { RECIPES, THINGS, USES } from '../src/data/recipes';
import { dateOf } from '../src/sim/clock';
import { killEnemy } from '../src/sim/core';
import { craftable, goesInto } from '../src/sim/crafting';
import { multOf, wantAll } from '../src/sim/economy';
import { spawnEnemy } from '../src/sim/enemies';
import { cleanPack } from '../src/sim/inventory';
import { fromSave, migrate, toSave } from '../src/sim/save';
import { droughtYear } from '../src/sim/settlements';
import { tolerance } from '../src/sim/strain';
import {
  DISHES, addToPack, awakeLeft, buyDish, buyWare, cookFee, createWorld, dishPrice, dishesLeft, enterHome, enterPlace, interactTarget, isFood, isWild, larderMove, larderOf, packCount,
  passTime, plant, plantBlock, plotLook, plotOf, plotView, sellGood, sleep, storageCap, useBelt, wareOf, waresOf, wikiEntries, winterAfter, yieldOf, yieldParts,
} from '../src/sim/sim';
import { T_ALT, T_BOSS, T_FLOOR, T_PATH, type MenuKind, type Prop, type World } from '../src/sim/types';
import { enterHouse } from '../src/sim/world';
import { act, run } from './helpers';
import { hereFloor } from '../src/sim/here';

const BLANK = /undefined|NaN|null|\[object|Infinity/;
/** Let the days go by until the given day of the given season (0 spring ... 3 winter). */
function toSeason(w: World, season: number, dayIn = 0): void {
  const o = w.overworld, at = ((o.day % YEAR_DAYS) + YEAR_DAYS) % YEAR_DAYS, want = season * CLOCK.seasonDays + dayIn;
  passTime(w, (want - at + YEAR_DAYS) % YEAR_DAYS || (Number.isInteger(o.day) ? 0 : YEAR_DAYS));
}
const plots = (w: World): Prop[] => hereFloor(w).props.filter((q) => q.kind === 'plot').sort((a, b) => a.plot! - b.plot!);
/** Stand at a plot of the yard and press E. */
function at(w: World, i: number): Prop {
  const p = w.players[0], prop = plots(w)[i];
  p.menu = null; p.x = prop.x; p.y = prop.y;
  run(w, { interact: true });
  return prop;
}
/** A world at home on the first day of spring, with a full bag of seed. */
function spring(seed = 7919): World {
  const w = createWorld(seed);
  toSeason(w, 0);
  enterHome(w);
  for (const id of CROP_IDS) addToPack(w.players[0], id, 20);
  return w;
}
/** Stand before a thing with its screen open (a screen closes when you walk away from its thing). */
function stand(w: World, prop: Prop, kind: MenuKind): Prop {
  const p = w.players[0];
  p.x = prop.x; p.y = prop.y + TILE;
  p.menu = { kind, propId: prop.id };
  return prop;
}
/** The piece of furniture of this kind in the house the party stands in: stand before it with its screen open. */
const useIt = (w: World, id: string): Prop => stand(w, hereFloor(w).props.find((q) => q.kind === 'furniture' && q.look === id)!, 'furniture');
/** Put a piece of furniture into the house, go in, and open its screen. */
function piece(w: World, id: string, tx = 5, ty = 5): Prop {
  w.run.house.push({ id, tx, ty, solid: FURNITURE[id].solid });
  enterHouse(w);
  return useIt(w, id);
}

describe('the yard of your house: "Plots in the yard of your house, on the home\'s own map"', () => {
  it('every home has its six plots, on open ground a walker can reach, and the same ones each time you come back', () => {
    for (const seed of [7919, 23757, 63352, 15838, 31676, 11, 4242, 99991]) {
      const w = createWorld(seed), f = hereFloor(w);
      const mine = plots(w);
      expect(mine.length, `world ${seed}`).toBe(FARM.yard);
      expect(mine.map((q) => q.plot)).toEqual([0, 1, 2, 3, 4, 5]);
      // each can be walked to from the square: a flood over what can be walked on, from where you arrive
      // (counted in the home's own tiles, from its own corner)
      const seen = new Set<number>(), start = { tx: Math.floor(f.spawn.x / TILE) - f.ox, ty: Math.floor(f.spawn.y / TILE) - f.oy }, queue = [start];
      const walk = (tx: number, ty: number) => !seen.has(ty * f.w + tx) && [T_FLOOR, T_PATH, T_ALT, T_BOSS].includes(f.tiles[ty * f.w + tx]);
      seen.add(start.ty * f.w + start.tx);
      while (queue.length) { const c = queue.pop()!; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const tx = c.tx + dx, ty = c.ty + dy; if (tx < 0 || ty < 0 || tx >= f.w || ty >= f.h || !walk(tx, ty)) continue; seen.add(ty * f.w + tx); queue.push({ tx, ty }); } }
      for (const q of mine) expect(seen.has((Math.floor(q.y / TILE) - f.oy) * f.w + Math.floor(q.x / TILE) - f.ox), `world ${seed}: plot ${q.plot} can be reached`).toBe(true);
      const where = mine.map((q) => `${q.x},${q.y}`);
      enterPlace(w, w.overworld.nodes.find((n) => isWild(w.overworld, n.id))!.id);
      enterHome(w);
      expect(plots(w).map((q) => `${q.x},${q.y}`)).toEqual(where);
    }
  });

  it('no other place has plots: a yard is your home\'s', () => {
    const w = createWorld(7919), o = w.overworld;
    for (const s of o.settlements.filter((x) => !x.home).slice(0, 6)) { enterPlace(w, s.node); expect(plots(w).length).toBe(0); }
  });
});

describe('a crop ripens by the days', () => {
  it('a handful goes in, the days go by, and it is ripe on the day the table says: nothing ticks, it is worked out when you look', () => {
    const w = spring(), o = w.overworld, p = w.players[0], home = o.home;
    expect(interactTarget(w, (p.x = plots(w)[0].x, p.y = plots(w)[0].y, p))?.label).toBe('an empty PLOT: plant it');
    at(w, 0);
    expect(p.menu?.kind).toBe('plot');
    act(w, { type: 'plant', crop: 'wheat' });
    expect(p.menu).toBeNull();
    expect(packCount(p, 'wheat')).toBe(19);
    expect(plotOf(o, home, 0)).toEqual({ crop: 'wheat', day: o.day });
    const sown = o.day;
    expect(plotView(o, home, 0).state).toBe('growing');
    expect(plotLook(o, home, 0)).toBe('sown');
    passTime(w, CROPS.wheat.days / 2 + 0.01);
    expect(plotLook(o, home, 0)).toBe('grow');
    passTime(w, CROPS.wheat.days / 2 - 0.5);
    expect(plotView(o, home, 0).state).toBe('growing');
    passTime(w, 0.5);
    expect(o.day).toBeGreaterThanOrEqual(sown + CROPS.wheat.days);
    expect(plotView(o, home, 0)).toMatchObject({ state: 'ripe', crop: 'wheat', ripe: sown + CROPS.wheat.days });
    // the picture on the map follows by itself
    run(w);
    expect(plots(w)[0].look).toBe('ripe_wheat');
    // one press of E cuts it: what it gives is what the prompt said
    p.x = plots(w)[0].x; p.y = plots(w)[0].y;
    const gives = yieldOf(o, home, 0);
    expect(interactTarget(w, p)).toMatchObject({ label: 'harvest the WHEAT', note: `It gives ${gives}` });
    at(w, 0);
    expect(packCount(p, 'wheat')).toBe(19 + gives);
    expect(plotOf(o, home, 0)).toBeUndefined();
    expect(o.fields).toBeUndefined();
    run(w);
    expect(plots(w)[0].look).toBe('empty');
  });

  it('each crop has its seasons outdoors; what still stands when winter comes is lost; a growing plot cannot be planted over', () => {
    const w = spring(), o = w.overworld, p = w.players[0], home = o.home;
    for (const id of CROP_IDS) expect(plantBlock(o, p, home, 0, id), id).toBe('');
    expect(plant(w, p, home, 0, 'tea')).toBe(true);
    expect(plantBlock(o, p, home, 0, 'wheat')).toBe('something grows here');
    toSeason(w, 2); // autumn: only greens go in
    expect(plantBlock(o, p, home, 1, 'wheat')).toBe('the wrong season');
    expect(plantBlock(o, p, home, 1, 'tea')).toBe('the wrong season');
    expect(plantBlock(o, p, home, 1, 'greens')).toBe('');
    // greens planted on the last days of autumn are not ripe before winter: lost
    toSeason(w, 2, CLOCK.seasonDays - 2);
    expect(plant(w, p, home, 1, 'greens')).toBe(true);
    expect(plotView(o, home, 1).lost).toBe(winterAfter(o.day));
    toSeason(w, 3);
    expect(plotView(o, home, 1).state).toBe('lost');
    // ...and so is the tea of spring, ripe long ago and never cut
    expect(plotView(o, home, 0).state).toBe('lost');
    const had = packCount(p, 'greens');
    at(w, 1); // E clears it away, and gives nothing
    expect(packCount(p, 'greens')).toBe(had);
    expect(plotOf(o, home, 1)).toBeUndefined();
    // nothing is planted outdoors in winter
    for (const id of CROP_IDS) expect(plantBlock(o, p, home, 1, id), id).toBe('the wrong season');
    expect(plantBlock(o, { ...p, pack: {} }, home, 2, 'wheat')).toBe('the wrong season');
    toSeason(w, 0);
    expect(plantBlock(o, { ...p, pack: {} }, home, 2, 'wheat')).toBe('none to plant');
  });

  it('a planter in the house is one more plot, in any season, and winter never takes it', () => {
    const w = spring(), o = w.overworld, p = w.players[0];
    toSeason(w, 3);
    piece(w, 'planter');
    act(w, { type: 'plant', crop: 'wheat' });
    expect(plotOf(o, o.home, 'in')).toEqual({ crop: 'wheat', day: o.day });
    passTime(w, CROPS.wheat.days);
    expect(plotView(o, o.home, 'in')).toMatchObject({ state: 'ripe', lost: Infinity });
    const gives = yieldOf(o, o.home, 'in'), had = packCount(p, 'wheat');
    useIt(w, 'planter');
    act(w, { type: 'harvest' });
    expect(packCount(p, 'wheat')).toBe(had + gives);
    // taken away with a crop in it, the crop is lost with it
    useIt(w, 'planter');
    act(w, { type: 'plant', crop: 'tea' });
    expect(plotOf(o, o.home, 'in')).toBeDefined();
    useIt(w, 'planter');
    act(w, { type: 'removeFurniture' });
    expect(plotOf(o, o.home, 'in')).toBeUndefined();
  });
});

describe('the world\'s weather is your weather: "the weather and the ground count"', () => {
  it('a harvest is within what the table and its multipliers allow, never nothing, and the same whoever looks', () => {
    for (const seed of [7919, 23757, 63352]) {
      const w = spring(seed), o = w.overworld, p = w.players[0];
      for (let i = 0; i < FARM.yard; i++) expect(plant(w, p, o.home, i, CROP_IDS[i % 3])).toBe(true);
      passTime(w, 15);
      for (let i = 0; i < FARM.yard; i++) {
        const def = CROPS[CROP_IDS[i % 3]], n = yieldOf(o, o.home, i), parts = yieldParts(o, o.home, i);
        const mult = parts.reduce((m, x) => m * x.mult, 1);
        expect(Number.isInteger(n) && n >= 1).toBe(true);
        expect(n).toBeGreaterThanOrEqual(Math.max(1, Math.floor(def.yield[0] * mult)));
        expect(n).toBeLessThanOrEqual(Math.ceil(def.yield[1] * mult));
        expect(yieldOf(o, o.home, i)).toBe(n);
        expect(parts.map((x) => x.k)).toContain('ground');
      }
    }
  });

  it('richer ground gives more; a year of drought and a blight on the fields give less, as they do for the settlements', () => {
    const w = spring(), o = w.overworld, p = w.players[0], node = o.nodes[o.home];
    for (let i = 0; i < FARM.yard; i++) plant(w, p, o.home, i, 'wheat');
    const total = () => Array.from({ length: FARM.yard }, (_, i) => yieldOf(o, o.home, i)).reduce((a, b) => a + b, 0);
    const ground = (rich: number) => { node.rich.food = rich; return yieldParts(o, o.home, 0).find((x) => x.k === 'ground')!.mult; };
    expect(ground(0)).toBeCloseTo(FARM.rich[0]);
    expect(ground(1)).toBeCloseTo(FARM.rich[1]);
    node.rich.food = 0; const poor = total();
    node.rich.food = 1; const rich = total();
    expect(rich).toBeGreaterThan(poor);
    // a blight on the fields here
    const before = total();
    o.blight = { at: o.home, until: o.day + 600 };
    expect(yieldParts(o, o.home, 0).find((x) => x.k === 'blight')?.mult).toBe(RULES.omens.blight.food);
    expect(total()).toBeLessThan(before);
    delete o.blight;
    // a year of drought: the plot knows the year it was planted in
    const year = dateOf(plotOf(o, o.home, 0)!.day).year;
    expect(yieldParts(o, o.home, 0).some((x) => x.k === 'drought')).toBe(droughtYear(o, year));
    let dry = year;
    while (!droughtYear(o, dry)) dry++;
    o.fields![`${o.home}:0`].day = (dry - 1) * YEAR_DAYS + 3;
    expect(yieldParts(o, o.home, 0).find((x) => x.k === 'drought')?.mult).toBe(RULES.drought.food);
    // indoors there is no ground and no weather
    o.fields![`${o.home}:in`] = { crop: 'wheat', day: (dry - 1) * YEAR_DAYS + 3 };
    expect(yieldParts(o, o.home, 'in').map((x) => x.k)).toEqual(['luck']);
  });
});

describe('nothing grows on a `Floor` (standing rule A2)', () => {
  it('what is planted is the world\'s: the map holds a picture, and leaving, coming back, saving and loading all keep the crop', () => {
    const w = spring(), o = w.overworld, p = w.players[0];
    plant(w, p, o.home, 2, 'wheat'); plant(w, p, o.home, 4, 'tea');
    const planted = JSON.parse(JSON.stringify(o.fields));
    run(w);
    expect(JSON.stringify(hereFloor(w))).not.toMatch(/"crop"|"day"/);
    expect(plots(w).map((q) => q.look)).toEqual(['empty', 'empty', 'sown', 'empty', 'sown', 'empty']);
    // away for a while, with nothing ticking: the plot is as far along as the days say
    enterPlace(w, o.nodes.find((n) => isWild(o, n.id))!.id);
    passTime(w, CROPS.wheat.days);
    enterHome(w);
    expect(plots(w).map((q) => q.look)).toEqual(['empty', 'empty', 'ripe_wheat', 'empty', 'grow', 'empty']);
    // a save and a load
    const back = fromSave(migrate(JSON.parse(JSON.stringify(toSave(w))))!, 77)!;
    expect(back.overworld.fields).toEqual(planted);
    expect(plotView(back.overworld, o.home, 2).state).toBe('ripe');
    // the next life born into this world finds it standing
    const next = createWorld(w.run.seed, 'normal', { worlds: migrate(toSave(w))!.worlds });
    expect(next.overworld.fields).toEqual(planted);
  });

  it('a save cleans a field: only real crops, in real plots of real places, planted no later than today', () => {
    const w = spring(), o = w.overworld;
    o.fields = { [`${o.home}:1`]: { crop: 'wheat', day: o.day }, [`${o.home}:in`]: { crop: 'tea', day: o.day - 1 }, '999:0': { crop: 'wheat', day: 1 }, [`${o.home}:77`]: { crop: 'wheat', day: 1 },
      [`${o.home}:2`]: { crop: 'dragonfruit', day: 1 }, [`${o.home}:3`]: { crop: 'wheat', day: o.day + 50 }, [`${o.home}:4`]: { crop: 'wheat', day: NaN } };
    const back = fromSave(migrate(JSON.parse(JSON.stringify(toSave(w))))!, 5)!;
    expect(Object.keys(back.overworld.fields!).sort()).toEqual([`${o.home}:1`, `${o.home}:in`].sort());
  });
});

describe('meat: "boars, wolves and the other beasts of the wilds sometimes drop Raw Meat; markets sell it where food is plentiful"', () => {
  it('a beast leaves meat about as often as the table says; a bandit never does; nothing drops it in the Tower', () => {
    const w = createWorld(7919), o = w.overworld, p = w.players[0];
    const wild = o.nodes.find((n) => isWild(o, n.id) && !n.camp)!;
    enterPlace(w, wild.id);
    const beast = Object.values(WILDS.beasts).flat()[0];
    let meat = 0;
    const kills = 400;
    for (let i = 0; i < kills; i++) { const e = spawnEnemy(w, beast, p.x + 60, p.y, 1); killEnemy(w, e, p); }
    meat = w.pickups.filter((k) => k.res === 'rawmeat').length;
    expect(meat / kills).toBeGreaterThan(FARM.meat - 0.1);
    expect(meat / kills).toBeLessThan(FARM.meat + 0.1);
    w.pickups.length = 0;
    for (let i = 0; i < 100; i++) killEnemy(w, spawnEnemy(w, 'bandit', p.x + 60, p.y, 1), p);
    expect(w.pickups.some((k) => k.res === 'rawmeat')).toBe(false);
  });

  it('a board sells meat only where food costs the usual or less', () => {
    let sold = 0, not = 0;
    for (const seed of [7919, 23757, 63352]) {
      const w = createWorld(seed), o = w.overworld;
      for (const s of o.settlements.filter((x) => x.tier >= PLACES.townTier)) {
        const has = waresOf(o, s, w.run.order).some((r) => r.id === 'rawmeat'), plenty = multOf(s.stores.food, wantAll(o, s).food) <= 1;
        expect(has).toBe(plenty);
        if (has) sold++; else not++;
      }
    }
    expect(sold).toBeGreaterThan(0);
    expect(not).toBeGreaterThan(0);
  });
});

describe('cooking: "wheat → bread → + meat → a sandwich", the owner\'s chain', () => {
  it('the chain can be made from nothing but a yard and a hunt (and a log for the fire)', () => {
    const w = createWorld(7919), o = w.overworld, p = w.players[0];
    toSeason(w, 0);
    enterHome(w);
    // one handful of wheat, bought at the board of your own village
    p.gems = 500;
    stand(w, hereFloor(w).props.find((q) => q.kind === 'board')!, 'market');
    expect(buyWare(w, p, 'wheat', 1)).toBe(1);
    p.menu = null;
    // sown, grown, cut; sown again until there is grain for a loaf
    for (let round = 0; round < 4 && packCount(p, 'wheat') < 3; round++) {
      for (let i = 0; i < FARM.yard && packCount(p, 'wheat') > 0; i++) if (!plotOf(o, o.home, i)) plant(w, p, o.home, i, 'wheat');
      passTime(w, CROPS.wheat.days);
      for (let i = 0; i < FARM.yard; i++) if (plotView(o, o.home, i).state === 'ripe') at(w, i);
    }
    expect(packCount(p, 'wheat')).toBeGreaterThanOrEqual(2);
    // a hunt: meat from a beast of the wilds, and a log of pinewood from the same woods
    enterPlace(w, o.nodes.find((n) => isWild(o, n.id) && !n.camp)!.id);
    const beast = Object.values(WILDS.beasts).flat()[0];
    for (let i = 0; i < 200 && !w.pickups.some((k) => k.res === 'rawmeat'); i++) killEnemy(w, spawnEnemy(w, beast, p.x + 60, p.y, 1), p);
    expect(w.pickups.some((k) => k.res === 'rawmeat')).toBe(true);
    addToPack(p, 'rawmeat', 1); addToPack(p, 'pinewood', 1);
    // the workbench does not cook, and does not offer to
    expect(craftable(p).some((r) => r.at)).toBe(false);
    enterHome(w);
    stand(w, hereFloor(w).props.find((q) => q.kind === 'workbench')!, 'craft');
    act(w, { type: 'craft', id: 'bread' });
    expect(packCount(p, 'bread')).toBe(0);
    // the stove in your house does
    const grain = packCount(p, 'wheat');
    piece(w, 'stove');
    act(w, { type: 'craft', id: 'bread' });
    expect(packCount(p, 'bread')).toBe(1);
    expect(packCount(p, 'wheat')).toBe(grain - 2);
    expect(packCount(p, 'pinewood')).toBe(0);
    act(w, { type: 'craft', id: 'sandwich' });
    expect(packCount(p, 'sandwich')).toBe(1);
    expect(packCount(p, 'bread')).toBe(0);
    expect(packCount(p, 'rawmeat')).toBe(0);
    // eaten: it heals a lot and leaves you well fed (one of the buffs the game already has)
    expect(USES.sandwich.heal).toBeGreaterThan(USES.bread.heal! * 2);
    expect(USES.sandwich.buff).toBe('guard');
    p.hp = 1; p.beltCd = 0;
    p.belt = ['sandwich', null, null];
    useBelt(w, p, 0);
    expect(packCount(p, 'sandwich')).toBe(0);
    expect(p.hp).toBeGreaterThan(p.maxHp * 0.5);
    expect(p.buffs.guard).toBeGreaterThan(0);
  });

  it('grain is wheat or wild millet: either bakes, wheat is taken first, and both say so where they are found', () => {
    const w = createWorld(7919), p = w.players[0];
    const bread = RECIPES.find((r) => r.id === 'bread')!;
    expect(DISHES.map((r) => r.id)).toEqual(['bread', 'sandwich']);
    expect(bread.needs).toEqual({ grain: 2, pinewood: 1 });
    addToPack(p, 'wheat', 1); addToPack(p, 'wildmillet', 3); addToPack(p, 'pinewood', 2);
    piece(w, 'stove');
    act(w, { type: 'craft', id: 'bread' });
    expect([packCount(p, 'wheat'), packCount(p, 'wildmillet'), packCount(p, 'bread')]).toEqual([0, 2, 1]);
    act(w, { type: 'craft', id: 'bread' });
    expect([packCount(p, 'wildmillet'), packCount(p, 'bread')]).toEqual([0, 2]);
    act(w, { type: 'craft', id: 'bread' }); // nothing left to bake with
    expect(packCount(p, 'bread')).toBe(2);
    for (const id of ['wheat', 'wildmillet']) expect(goesInto(id)).toMatch(/^Bread \(at a stove\)/);
    expect(goesInto('rawmeat')).toMatch(/^Sandwich/);
    // a pack from before this piece: the placeholder bread is bread
    expect(cleanPack({ travelbread: 2, bread: 1, ironfruit: 3 })).toEqual({ bread: 3 });
  });

  it('a dish is eaten, never sold: no kitchen is a mint; a crop sold where it was bought is always a loss', () => {
    for (const id of ['bread', 'sandwich']) expect(wareOf(id, 0)).toBeNull();
    for (const id of [...CROP_IDS, 'rawmeat']) expect(GOODS_OF[id]).toBeDefined();
    const w = createWorld(23757), o = w.overworld, p = w.players[0];
    const town = o.settlements.find((s) => !s.home && s.tier >= PLACES.townTier)!;
    enterPlace(w, town.node);
    const board = hereFloor(w).props.find((q) => q.kind === 'board')!;
    for (const id of waresOf(o, town, w.run.order).filter((r) => !r.tower && r.id !== 'hempcloth').map((r) => r.id)) {
      p.gems = 100_000;
      stand(w, board, 'market');
      const got = buyWare(w, p, id, 10);
      expect(got, id).toBeGreaterThan(0);
      expect(p.gems).toBeLessThan(100_000);
      expect(sellGood(w, p, id, got)).toBe(got);
      expect(p.gems, `${id}: bought and sold back at one counter`).toBeLessThan(100_000);
    }
  });
});

describe('an inn\'s kitchen: "an inn sells bread and sandwiches out of the place\'s Food, at its price"', () => {
  const inTown = (seed = 7919) => {
    const w = createWorld(seed), s = w.overworld.settlements.find((x) => !x.home && x.tier >= PLACES.townTier)!;
    enterPlace(w, s.node);
    const p = w.players[0];
    stand(w, hereFloor(w).props.find((q) => q.kind === 'inn')!, 'inn');
    p.gems = 10_000;
    return { w, s, p };
  };
  it('a dish costs gems by the price of food there, is made of the place\'s own food, and a kitchen has only so many a day', () => {
    const { w, s, p } = inTown();
    for (const id of Object.keys(KITCHEN.dish)) { expect(dishPrice(w, id)).toBeGreaterThanOrEqual(Math.floor(KITCHEN.dish[id].gems * 0.5)); expect(dishPrice(w, id)).toBeLessThanOrEqual(Math.ceil(KITCHEN.dish[id].gems * 2)); }
    s.stores.food = 1000;
    const food = s.stores.food, price = dishPrice(w, 'sandwich');
    expect(dishesLeft(w)).toBe(KITCHEN.day);
    act(w, { type: 'buyDish', id: 'sandwich' });
    expect(packCount(p, 'sandwich')).toBe(1);
    expect(p.gems).toBe(10_000 - price);
    expect(s.stores.food).toBe(food - KITCHEN.dish.sandwich.food);
    for (let i = 0; i < 10; i++) act(w, { type: 'buyDish', id: 'bread' });
    expect(packCount(p, 'bread')).toBe(KITCHEN.day - 1);
    expect(dishesLeft(w)).toBe(0);
    expect(buyDish(w, p, 'bread')).toBe('the kitchen has no more today');
    // the next day it has baked again
    passTime(w, 1);
    expect(dishesLeft(w)).toBe(KITCHEN.day);
    // a starving town has a bare kitchen; and nobody is sold a dish they cannot pay for
    s.stores.food = 1;
    expect(buyDish(w, p, 'bread')).toBe('the kitchen is bare');
    s.stores.food = 1000; p.gems = 0;
    expect(buyDish(w, p, 'bread')).toBe('not enough gems');
  });

  it('or it cooks what you bring, for a fee', () => {
    const { w, p } = inTown();
    const fee = cookFee(w);
    expect(fee).toBeGreaterThanOrEqual(1);
    addToPack(p, 'wheat', 2); addToPack(p, 'pinewood', 1);
    act(w, { type: 'craft', id: 'bread' });
    expect(packCount(p, 'bread')).toBe(1);
    expect(p.gems).toBe(10_000 - fee);
    // without the makings, or without the fee, nothing is cooked and nothing is taken
    act(w, { type: 'craft', id: 'bread' });
    expect(p.gems).toBe(10_000 - fee);
    addToPack(p, 'wheat', 2); addToPack(p, 'pinewood', 1); p.gems = 0;
    act(w, { type: 'craft', id: 'bread' });
    expect([packCount(p, 'bread'), packCount(p, 'wheat')]).toEqual([1, 2]);
    // and a kitchen makes nothing a workbench makes
    p.gems = 500; addToPack(p, 'pinewood', 4);
    act(w, { type: 'craft', id: 'pineresin' });
    expect(packCount(p, 'pineresin')).toBe(0);
  });
});

describe('the bed: "a bed cannot be used to harvest faster than the clock allows" (the plan\'s hole 4; the owner, archive N130, answer 7)', () => {
  it('you lie down again only after half a day awake, at home and at an inn alike', () => {
    const w = spring(), o = w.overworld, p = w.players[0];
    piece(w, 'bed');
    expect(awakeLeft(w)).toBe(0);
    act(w, { type: 'rest' });
    const woke = o.day;
    expect(w.run.woke).toBe(woke);
    expect(Number.isInteger(woke)).toBe(true); // (a day begins in the morning)
    expect(awakeLeft(w)).toBeCloseTo(FARM.awake);
    // at once again: refused, and the clock has not moved
    useIt(w, 'bed');
    act(w, { type: 'rest' });
    expect(o.day).toBe(woke);
    expect(sleep(w)).toBe(false);
    passTime(w, FARM.awake - 0.1);
    expect(sleep(w)).toBe(false);
    passTime(w, 0.1);
    expect(sleep(w)).toBe(true);
    expect(o.day).toBe(woke + 1);
    // an inn's bed keeps the same rule
    const town = o.settlements.find((s) => !s.home && s.tier >= PLACES.townTier)!;
    enterPlace(w, town.node);
    p.gems = 1000;
    stand(w, hereFloor(w).props.find((q) => q.kind === 'inn')!, 'inn');
    const day = o.day, gems = p.gems;
    act(w, { type: 'sleep' });
    expect([o.day, p.gems]).toEqual([day, gems]);
  });

  it('so sleeping the days away takes as long awake as the rule says: wheat is ripe no sooner than its days, and each night is one day at most', () => {
    const w = spring(), o = w.overworld, p = w.players[0];
    plant(w, p, o.home, 0, 'wheat');
    const sown = o.day;
    piece(w, 'bed');
    let nights = 0, awake = 0;
    while (plotView(o, o.home, 0).state !== 'ripe') {
      const before = o.day;
      if (sleep(w)) { nights++; expect(o.day - before).toBeLessThanOrEqual(1 + 1e-9); } else { passTime(w, 0.25); awake += 0.25; }
      expect(nights + awake).toBeLessThan(100);
    }
    expect(o.day - sown).toBeGreaterThanOrEqual(CROPS.wheat.days);
    expect(awake).toBeGreaterThanOrEqual((nights - 1) * FARM.awake - 1e-9);
  });

  it('a night in your own bed leaves you rested: a little more strain tolerance for a day, two with incense burning; an inn\'s bed does not', () => {
    const w = spring(), o = w.overworld, p = w.players[0];
    const plain = tolerance(p);
    piece(w, 'bed');
    act(w, { type: 'rest' });
    run(w);
    expect(w.run.rested).toBeCloseTo(o.day + FARM.restedDays, 2); // (the clock has moved a step since)
    expect(tolerance(p)).toBe(Math.round(plain * (1 + FARM.rested)));
    passTime(w, FARM.restedDays - 0.1); run(w);
    expect(tolerance(p)).toBeGreaterThan(plain);
    passTime(w, 0.2); run(w);
    expect(tolerance(p)).toBe(plain);
    expect(w.run.rested).toBeUndefined();
    // with an incense burner in the house
    w.run.house.push({ id: 'incense', tx: 8, ty: 5, solid: true });
    passTime(w, 1);
    expect(sleep(w)).toBe(true);
    expect(w.run.rested).toBe(o.day + FARM.restedDays * FARM.incense);
    // an inn
    passTime(w, 3); run(w);
    const town = o.settlements.find((s) => !s.home && s.tier >= PLACES.townTier)!;
    enterPlace(w, town.node);
    expect(sleep(w)).toBe(true);
    run(w);
    expect(w.run.rested).toBeUndefined();
    expect(tolerance(p)).toBe(plain);
  });
});

describe('furniture with a use (the owner: it "feels useless")', () => {
  it('the pieces that do something say what, and the rest are decoration', () => {
    const useful = Object.values(FURNITURE).filter((f) => f.use || f.rest);
    expect(useful.map((f) => f.id).sort()).toEqual(['bed', 'incense', 'larder', 'planter', 'rack', 'stove']);
    for (const f of useful) expect(f.about!.length).toBeGreaterThan(8);
    const w = createWorld(7919), p = w.players[0];
    piece(w, 'stove');
    const stove = hereFloor(w).props.find((q) => q.look === 'stove')!;
    p.menu = null; p.x = stove.x; p.y = stove.y; // (the piece you stand on or face)
    expect(interactTarget(w, p)).toMatchObject({ prop: stove, label: 'Stove: use or take away', note: 'Bake bread, make sandwiches' });
  });

  it('the larder holds food outside your pack, and gives it back when it is taken away', () => {
    const w = createWorld(7919), p = w.players[0];
    addToPack(p, 'wheat', 7); addToPack(p, 'bread', 2); addToPack(p, 'ironstone', 4);
    expect(isFood('wheat') && isFood('bread') && isFood('rawmeat') && isFood('wildmillet') && isFood('greens')).toBe(true);
    expect(isFood('ironstone') || isFood('pinewood') || isFood('riverjade')).toBe(false);
    expect(larderMove(w, p, 'wheat', false)).toBe(false); // (no larder, and not in the house)
    piece(w, 'larder');
    act(w, { type: 'larder', id: 'wheat', out: false }, { type: 'larder', id: 'bread', out: false }, { type: 'larder', id: 'ironstone', out: false });
    expect(larderOf(w.run)).toEqual({ wheat: 7, bread: 2 });
    expect([packCount(p, 'wheat'), packCount(p, 'bread'), packCount(p, 'ironstone')]).toEqual([0, 0, 4]);
    useIt(w, 'larder');
    act(w, { type: 'larder', id: 'wheat', out: true });
    expect(packCount(p, 'wheat')).toBe(7);
    expect(larderOf(w.run)).toEqual({ bread: 2 });
    // saved with the life
    const back = fromSave(migrate(JSON.parse(JSON.stringify(toSave(w))))!, 3)!;
    expect(back.run.larder).toEqual({ bread: 2 });
    useIt(w, 'larder');
    act(w, { type: 'removeFurniture' });
    expect(packCount(p, 'bread')).toBe(2);
    expect(w.run.larder).toBeUndefined();
  });

  it('a weapon rack in your house gives your Storage two more places', () => {
    const w = createWorld(7919);
    expect(storageCap(w.run)).toBe(TOWN.storageSlots);
    w.run.house.push({ id: 'rack', tx: 5, ty: 5, solid: true });
    expect(storageCap(w.run)).toBe(TOWN.storageSlots + FARM.rack);
    w.run.house.push({ id: 'rack', tx: 7, ty: 5, solid: true }); // (a second adds nothing)
    expect(storageCap(w.run)).toBe(TOWN.storageSlots + FARM.rack);
  });

  it('the household is saved with the life: when it woke, until when it is rested, what a kitchen has sold', () => {
    const w = spring();
    piece(w, 'bed');
    act(w, { type: 'rest' });
    w.run.kitchen = { [w.overworld.home]: { day: Math.floor(w.overworld.day), n: 2 }, 999: { day: 1, n: 1 } };
    const back = fromSave(migrate(JSON.parse(JSON.stringify(toSave(w))))!, 3)!;
    expect(back.run.woke).toBe(w.run.woke);
    expect(back.run.rested).toBe(w.run.rested);
    expect(back.run.kitchen).toEqual({ [w.overworld.home]: { day: Math.floor(w.overworld.day), n: 2 } });
  });
});

describe('the wiki: "pages for the crops and the dishes with no new code"', () => {
  it('each crop, the meat and each dish has a page once it has been carried, with no blank in it', () => {
    const w = createWorld(7919), p = w.players[0];
    for (const id of [...CROP_IDS, 'rawmeat', 'bread', 'sandwich']) addToPack(p, id, 1);
    run(w, {}, 80); // (what is carried is looked over once a second)
    const pages = (['materials', 'gear', 'skills', 'places', 'overworld'] as const).flatMap((s) => { try { return wikiEntries(w, p, s as never); } catch { return []; } });
    for (const id of [...CROP_IDS, 'rawmeat']) {
      const page = pages.find((e) => e.key === `materials:${id}`);
      expect(page?.known, id).toBe(true);
      expect(page!.name).toBe(THINGS[id].name);
      for (const line of page!.lines) expect(line.text).not.toMatch(BLANK);
    }
    expect(pages.find((e) => e.key === 'materials:wheat')!.lines.map((l) => l.text).join(' ')).toMatch(/Bread \(at a stove\).*A crop/);
  });
});
