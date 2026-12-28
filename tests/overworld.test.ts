// The overworld, Phase 1 (docs/OVERWORLD_PHASE1.md). Piece 1: the world's clock, and a home for a world's lasting
// state that outlives a life. (What a world is made of, and its health over twenty seeds: tests/worldgen.test.ts.)
import { HEALTH } from '../src/data/overworld';
import { describe, expect, it } from 'vitest';
import { SAVE, TEST_RULES } from '../src/data/balance';
import { CLOCK, WORLDGEN, WORLDS, YEAR_DAYS } from '../src/data/overworld';
import { clockRuns, dateOf, dateWords, dayOfYear, daySeconds, seasonCount } from '../src/sim/clock';
import type { Overworld } from '../src/sim/overworld';
import { isWhole } from '../src/sim/worlds';
import { makeWorld, worldAt } from '../src/sim/worldgen';
import { passTime } from '../src/sim/calendar';
import { restRoads } from '../src/sim/parties';
import { fromSave, migrate, toSave } from '../src/sim/save';
import { createTestWorld, createWorld, enterTower, rebirth, setCheat, step, turnDial } from '../src/sim/sim';
import { emptyInput } from '../src/sim/types';
import { STEP } from '../src/sim/world';
import { act, clearSegment, open, run } from './helpers';

const DAY = CLOCK.daySeconds.overworld; // real seconds in a day of the overworld
const stepsOf = (seconds: number) => Math.round(seconds / STEP);

describe('the world\'s clock: "1–2 minutes per day in the overworld, half speed in the tower" (owner, archive N104, N114)', () => {
  it('counts days, seasons and years from the first day of year 1', () => {
    expect(dateOf(0)).toEqual({ year: 1, season: 0, day: 1 });
    expect(dateOf(CLOCK.seasonDays - 0.01)).toEqual({ year: 1, season: 0, day: CLOCK.seasonDays });
    expect(dateOf(CLOCK.seasonDays)).toEqual({ year: 1, season: 1, day: 1 });
    expect(dateOf(YEAR_DAYS)).toEqual({ year: 2, season: 0, day: 1 });
    expect(dateOf(dayOfYear(212) + CLOCK.seasonDays * 3 + 3.5)).toEqual({ year: 212, season: 3, day: 4 });
    expect(dateWords(dayOfYear(212) + 3)).toBe('Day 4 of Spring, Year 212');
    expect(YEAR_DAYS).toBe(CLOCK.seasonDays * 4);
    expect(seasonCount(YEAR_DAYS)).toBe(4);
  });
  it('a day of the overworld lasts between one and two minutes, and twice as long in the tower', () => {
    expect(DAY).toBeGreaterThanOrEqual(60);
    expect(DAY).toBeLessThanOrEqual(120);
    expect(CLOCK.daySeconds.tower).toBe(DAY * 2);
    const w = createWorld(5, 'normal');
    expect(daySeconds(w)).toBe(DAY);
    const first = w.overworld.day;
    run(w, {}, stepsOf(DAY / 2));
    expect(w.overworld.day - first).toBeCloseTo(0.5, 2);
    enterTower(w, 0, 0);
    expect(daySeconds(w)).toBe(DAY * 2);
    const before = w.overworld.day;
    run(w, {}, stepsOf(DAY / 2));
    expect(w.overworld.day - before).toBeCloseTo(0.25, 2);
  });
  it('stands still whenever a menu is open ("Pause the clock whenever ANY menu is open")', () => {
    const w = createWorld(5, 'normal');
    run(w, {}, 60);
    open(w, 'shop');
    expect(w.players[0].menu).not.toBe(null);
    expect(clockRuns(w)).toBe(false);
    const day = w.overworld.day;
    run(w, {}, stepsOf(30));
    expect(w.overworld.day).toBe(day);
    act(w, { type: 'closeMenu' });
    expect(clockRuns(w)).toBe(true);
    run(w, {}, 60);
    expect(w.overworld.day).toBeGreaterThan(day);
  });
  it('with two players it stands still only while both have a menu open (Fable\'s pick)', () => {
    const w = createWorld(5, 'normal', { playerCount: 2 });
    w.players[0].menu = { kind: 'shop', propId: 0 } as never;
    expect(clockRuns(w)).toBe(true);
    w.players[1].menu = { kind: 'shop', propId: 0 } as never;
    expect(clockRuns(w)).toBe(false);
  });
  it('does not run in the test room, in the Heavenly Realm, or once the journey is lost', () => {
    const t = createTestWorld(5, 'strain');
    const day = t.overworld.day;
    run(t, {}, 120);
    expect(t.overworld.day).toBe(day);
    const w = createWorld(5, 'normal');
    w.loc = { kind: 'heaven' };
    expect(clockRuns(w)).toBe(false);
    w.loc = { kind: 'overworld', nodeId: w.overworld.home }; w.status = 'lost';
    expect(clockRuns(w)).toBe(false);
  });
  it('the test dial makes it run faster ("I\'ll tune it with the speed slider")', () => {
    const w = createWorld(5, 'normal');
    expect(w.cheats.time).toBe(1);
    turnDial(w, 'time');
    const speed = w.cheats.time;
    expect(speed).toBeGreaterThan(1);
    const first = w.overworld.day;
    run(w, {}, stepsOf(DAY / speed));
    expect(w.overworld.day - first).toBeCloseTo(1, 1);
    for (let i = 0; i < 20 && w.cheats.time !== 1; i++) turnDial(w, 'time');
    expect(w.cheats.time).toBe(1); // (the dial comes round to where it began)
  });
});

describe('what a season brings', () => {
  it('every season that turns is told, in order, however far the clock jumps; and the life\'s year follows the clock', () => {
    const w = createWorld(6, 'normal');
    const y = w.run.year; // (a life begins on the first day of a year)
    w.events.length = 0;
    passTime(w, YEAR_DAYS * 2 + CLOCK.seasonDays + 1);
    const turns = w.events.filter((e) => e.type === 'calendar') as { year: number; season: number; newYear: boolean }[];
    expect(turns.length).toBe(9);
    expect(turns.map((t) => t.season)).toEqual([1, 2, 3, 0, 1, 2, 3, 0, 1]);
    expect(turns.filter((t) => t.newYear).map((t) => t.year)).toEqual([y + 1, y + 2]);
    expect(w.run.year).toBe(y + 2);
    expect(dateOf(w.overworld.day)).toEqual({ year: y + 2, season: 1, day: 2 });
  });
  it('no season is skipped when the clock is lived in small steps, at any speed of the dial (a day a hair under a season\'s edge is still the old season)', () => {
    for (const speed of TEST_RULES.time) {
      const w = createWorld(5, 'normal');
      w.cheats.time = speed;
      w.events.length = 0;
      const first = seasonCount(w.overworld.day), dt = speed >= 10 ? STEP : 0.5; // (at the slow speeds: half a second a step, or the test takes minutes)
      let turned = 0;
      for (let i = 0; i < 400_000 && w.overworld.day < (first + 3) * CLOCK.seasonDays + 0.5; i++) {
        step(w, { 0: emptyInput() }, dt);
        turned += w.events.filter((e) => e.type === 'calendar').length;
        w.events.length = 0;
      }
      expect(seasonCount(w.overworld.day)).toBe(first + 3);
      expect(turned).toBe(3);
    }
    // and a clock standing a hair under the edge turns the season it is about to enter
    const w = createWorld(5, 'normal'), edge = (seasonCount(w.overworld.day) + 1) * CLOCK.seasonDays;
    w.overworld.day = edge - 4e-12;
    w.events.length = 0;
    passTime(w, 0.02);
    expect(w.events.filter((e) => e.type === 'calendar').length).toBe(1);
  });
  it('the shop has new stock each season, and the same world has the same stock in the same season', () => {
    const stockAfter = (days: number) => { const w = createWorld(6, 'normal'); passTime(w, days); return w.run.shop.map((s) => `${'baseId' in s.item ? s.item.baseId : ''}:${s.item.rarity}:${s.price}`); };
    const first = stockAfter(1), second = stockAfter(CLOCK.seasonDays + 1);
    expect(stockAfter(CLOCK.seasonDays - 1)).toEqual(first);
    expect(second).not.toEqual(first);
    expect(stockAfter(CLOCK.seasonDays + 2)).toEqual(second);
  });
  it('a season that turns in the middle of a fight does not touch the fight\'s dice', () => {
    const a = createWorld(7, 'normal'), b = createWorld(7, 'normal');
    enterTower(a, 0, 0); enterTower(b, 0, 0);
    passTime(a, CLOCK.seasonDays * 3);
    run(a, {}, 240); run(b, {}, 240);
    expect(a.enemies.map((e) => [Math.round(e.x), Math.round(e.y)])).toEqual(b.enemies.map((e) => [Math.round(e.x), Math.round(e.y)]));
  });
  it('felling a land\'s ruler moves no year ("let the clock alone move time"), and the shop still has better stock for it', () => {
    const w = createWorld(3, 'normal');
    const shop = w.run.shop.map((s) => s.item.id), y = w.run.year;
    clearSegment(w, 0);
    expect(w.loc.kind).toBe('overworld');
    expect(w.run.year).toBe(y);
    expect(dateOf(w.overworld.day).year).toBe(y);
    expect(w.run.shop.map((s) => s.item.id)).not.toEqual(shop);
  });
});

describe('a world keeps its history across lives (owner, archive N104): its lasting state has a home of its own', () => {
  it('a world has a history before the first life: a new life begins on the first day of a year, long after year 1', () => {
    const w = createWorld(8, 'normal');
    const d = dateOf(w.overworld.day);
    expect(d.year).toBeGreaterThan(WORLDGEN.minYears);
    expect(d.year).toBeLessThanOrEqual(WORLDGEN.maxYears + 1);
    expect([d.season, d.day]).toEqual([0, 1]);
    expect(w.run.year).toBe(d.year);
    expect(w.overworld).toEqual(makeWorld(8));
  });
  it('the world is saved and loaded whole with its clock, and nothing of it lives on a floor', () => {
    const w = createWorld(8, 'normal');
    const first = w.overworld.day;
    passTime(w, 100.25);
    const data = JSON.parse(JSON.stringify(toSave(w)));
    expect(data.version).toBe(SAVE.version);
    expect(data.worlds[0].seed).toBe(8);
    expect(data.worlds[0].day).toBe(first + 100.25);
    expect(isWhole(data.worlds[0])).toBe(true);
    const back = fromSave(migrate(data)!, 999)!;
    expect(back.overworld).toEqual(w.overworld);
    expect(back.run.year).toBe(dateOf(first + 100.25).year);
    for (const key of ['settlements', 'chronicle', 'factions', 'nodes']) expect(JSON.stringify(back.floor)).not.toContain(`"${key}"`);
  });
  it('a new life in the same world finds it as the last life left it; another world has its own history', () => {
    const w = createWorld(8, 'normal');
    const y = w.run.year;
    passTime(w, YEAR_DAYS * 3 + 5);
    const data = toSave(w);
    // the same seed typed on the title screen: the same world, three years on
    const again = createWorld(8, 'normal', { worlds: migrate(data)!.worlds });
    expect(dateOf(again.overworld.day)).toEqual({ year: y + 3, season: 0, day: 6 });
    expect(again.run.year).toBe(y + 3);
    expect(again.overworld).toEqual(w.overworld);
    // another seed: a world nobody has lived in, and the first one waits on the shelf
    const other = createWorld(9, 'normal', { worlds: migrate(data)!.worlds });
    expect(other.overworld).toEqual(makeWorld(9));
    expect(other.shelf.map((o) => o.seed)).toEqual([8]);
    expect(toSave(other).worlds!.map((o) => o.seed)).toEqual([9, 8]);
  });
  it('being born into a new world puts the old one on the shelf, and it is still there when the life is over', () => {
    const w = createWorld(8, 'normal');
    const first = w.overworld.day;
    passTime(w, 40);
    w.run.ascended = true; w.loc = { kind: 'heaven' };
    rebirth(w, 'normal');
    expect(w.overworld.seed).toBe(w.run.seed);
    expect(w.overworld.seed).not.toBe(8);
    expect(w.overworld).toEqual(makeWorld(w.run.seed));
    expect(w.run.year).toBe(dateOf(w.overworld.day).year);
    expect(w.shelf.map((o) => [o.seed, o.day])).toEqual([[8, first + 40]]);
    w.status = 'lost';
    const data = toSave(w);
    expect(data.run).toBe(null);
    expect(data.worlds!.map((o) => o.seed)).toEqual([w.run.seed, 8]);
  });
  it('a world nobody has acted in is its seed and its date: remembered by those alone, it is made again exactly', () => {
    const w = createWorld(8, 'normal');
    passTime(w, YEAR_DAYS * 12 + 7.5);
    expect(worldAt(8, w.overworld.day)).toEqual(w.overworld);
    // (and so an old world, kept in the save by its seed and date alone, comes back as it was left)
    const again = createWorld(8, 'normal', { worlds: [{ seed: 8, day: w.overworld.day }] });
    expect(again.overworld).toEqual(w.overworld);
  });
  it('a save from before (version 12, or 13 with a clock alone) loads: its world is made from its seed, with its history', () => {
    const w = createWorld(11, 'normal');
    const old = JSON.parse(JSON.stringify(toSave(w)));
    old.version = 12; delete old.worlds; old.run.run.year = 4;
    const up = migrate(old)!;
    expect(up.version).toBe(SAVE.version);
    expect(up.worlds).toEqual([]);
    const back = fromSave(up, 5)!;
    expect(back.overworld).toEqual(makeWorld(11));
    expect(back.run.year).toBe(dateOf(back.overworld.day).year);
    const mid = JSON.parse(JSON.stringify(toSave(w)));
    mid.version = 13; mid.worlds = [{ seed: 11, day: 100 }];
    expect(migrate(mid)!.worlds).toEqual([{ seed: 11, day: 100 }]);
    expect(fromSave(migrate(mid)!, 5)!.overworld).toEqual(makeWorld(11)); // (never earlier than the world's first day)
  });
  it('nonsense in a save\'s worlds is dropped, a world is kept once, and a world that is not whole and sound is made again', () => {
    const w = createWorld(12, 'normal');
    const data = JSON.parse(JSON.stringify(toSave(w)));
    const good = JSON.stringify(data.worlds[0]);
    data.worlds = [null, 7, { seed: 'x' }, { seed: 12, day: -5 }, { seed: 12, day: 9 }, { seed: 13, day: 'soon' }, { seed: 14, day: 2.5 }];
    expect(migrate(data)!.worlds).toEqual([{ seed: 12, day: 0 }, { seed: 13, day: 0 }, { seed: 14, day: 2.5 }]);
    data.worlds = 'none';
    expect(migrate(data)!.worlds).toEqual([]);
    // a sound world is kept as it is
    data.worlds = [JSON.parse(good)];
    expect(migrate(data)!.worlds).toEqual([JSON.parse(good)]);
    // one with a piece missing or spoiled is remembered by its seed and date, and made again from them
    const spoil: ((o: Overworld) => void)[] = [
      (o) => { o.nodes.pop(); },
      (o) => { (o.settlements[0] as { people: unknown }).people = 'many'; },
      (o) => { o.settlements[1].node = o.settlements[0].node; },
      (o) => { o.settlements.forEach((s) => delete s.home); },
      (o) => { (o as { chronicle: unknown }).chronicle = null; },
      (o) => { o.made = -1; },
      (o) => { (o.settlements[0].buildings as string[]).push('casino'); },
    ];
    for (const f of spoil) {
      const bad = JSON.parse(good) as Overworld;
      f(bad);
      data.worlds = [bad];
      expect(migrate(data)!.worlds).toEqual([{ seed: 12, day: bad.day }]);
      expect(fromSave(migrate(data)!, 5)!.overworld).toEqual(JSON.parse(good));
    }
    // a date out of all reason is cut short
    data.worlds = [{ seed: 15, day: 1e12 }];
    expect(migrate(data)!.worlds![0].day).toBe(WORLDS.farthest * YEAR_DAYS);
  });
  it('a save holds a bounded number of worlds, the newest whole (the owner\'s rule B5: prune from day one), and stays under the save\'s line', () => {
    const w = createWorld(1, 'normal');
    passTime(w, YEAR_DAYS * 100);
    // (a world goes onto the shelf at rest, its roads empty: `openOverworld`)
    for (let s = 2; s < WORLDS.kept + 3; s++) { const o = worldAt(s, dayOfYear(400)); restRoads(o); w.shelf.push(o); }
    for (let s = 100; s < 100 + WORLDS.remembered + 30; s++) w.shelf.push({ seed: s, day: 5 });
    const data = toSave(w);
    expect(data.worlds!.length).toBe(WORLDS.kept + WORLDS.remembered);
    expect(data.worlds![0].seed).toBe(1);
    expect(data.worlds!.map(isWhole)).toEqual(data.worlds!.map((_, i) => i < WORLDS.kept));
    // (500 KB until Phase 4. A world now holds its people, about 130 KB of it: the plan's line for a whole save is 2 MB,
    // and without their people the same worlds are held to the old line)
    expect(JSON.stringify(data).length).toBeLessThan(HEALTH.saveBytes);
    expect(JSON.stringify(data, (k, v) => (k === 'cast' ? undefined : v)).length).toBeLessThan(500_000);
    console.log(`a save with ${WORLDS.kept} whole worlds, each lived in for a century or more, and ${WORLDS.remembered} remembered: ${Math.round(JSON.stringify(data).length / 1024)} KB`);
  });
  it('the test room is outside every world: its clock never runs and it is never anyone\'s world', () => {
    const t = createTestWorld(5, 'strain');
    const day = t.overworld.day;
    setCheat(t, 'god', true);
    run(t, {}, 600);
    expect(t.overworld.day).toBe(day);
    expect(t.shelf).toEqual([]);
  });
});
