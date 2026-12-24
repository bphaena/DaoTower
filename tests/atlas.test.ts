// The overworld, Phase 1, piece 3 (docs/OVERWORLD_PHASE1.md): the world map and the World Sim Inspector. What a
// life knows of the map, the map as data for the screen, the key that opens it, and the inspector's step.
// (The world's clock and its home: tests/overworld.test.ts. What a world is made of: tests/worldgen.test.ts.)
import { describe, expect, it } from 'vitest';
import { CLOCK, YEAR_DAYS } from '../src/data/overworld';
import { atlasOf, inspectCard, knownPlaces, mapOpens, partyNode, placeLines, tickerRows } from '../src/sim/atlas';
import { stepWorld } from '../src/sim/calendar';
import { clockRuns, dateOf } from '../src/sim/clock';
import { damagePlayer } from '../src/sim/core';
import { isBig, roadsOf, settlementAt, towerOf, wayBetween } from '../src/sim/overworld';
import { createTestWorld, createWorld, enterTower, setCheat } from '../src/sim/sim';
import { STEP } from '../src/sim/world';
import { act, open, run } from './helpers';

const SEEDS = [5, 7919, 23757, 63352];

describe('the world map: "the places you know", and you (Phase 1, piece 3)', () => {
  it('a new life knows its home, the places at the end of its roads, the Tower and the way to it: no more', () => {
    for (const seed of SEEDS) {
      const w = createWorld(seed, 'normal'), o = w.overworld, known = knownPlaces(w), tower = towerOf(o);
      const want = new Set<number>([o.home, ...roadsOf(o, o.home).map((r) => r.to), ...wayBetween(o, o.home, tower)]);
      expect([...known].sort((a, b) => a - b)).toEqual([...want].sort((a, b) => a - b));
      expect(known.has(tower)).toBe(true);
      expect(known.size).toBeLessThan(o.nodes.length / 2);
    }
  });
  it('the map shows those places and nothing of the others but that a road leads on', () => {
    for (const seed of SEEDS) {
      const w = createWorld(seed, 'normal'), o = w.overworld, a = atlasOf(w), known = knownPlaces(w);
      expect(a.whole).toBe(false);
      expect(a.places.map((p) => p.id).sort((x, y) => x - y)).toEqual([...known].sort((x, y) => x - y));
      expect(a.here).toBe(o.home);
      expect(a.places.filter((p) => p.here).map((p) => p.id)).toEqual([o.home]);
      expect(a.places.filter((p) => p.home).map((p) => p.id)).toEqual([o.home]);
      expect(a.places.filter((p) => p.kind === 'tower').map((p) => p.id)).toEqual([towerOf(o)]);
      // every road shown touches a known place; one that leads off the known map is marked so, and its far end is a bare spot
      for (const r of a.roads) {
        expect(known.has(r.a) || known.has(r.b)).toBe(true);
        expect(r.open).toBe(!(known.has(r.a) && known.has(r.b)));
        if (r.open) expect(a.spots.some((s) => s.id === (known.has(r.a) ? r.b : r.a))).toBe(true);
      }
      for (const s of a.spots) expect(known.has(s.id)).toBe(false);
      // a place answers to one that is on the map, or the line is not drawn
      for (const p of a.places) if (p.liege !== null) expect(known.has(p.liege)).toBe(true);
      // nothing is told of a place that is not known
      const off = a.spots[0];
      if (off) expect(placeLines(w, off.id)).toEqual(['An unknown place', 'A road leads there. Nothing more is known of it.']);
      expect(a.headline[0]).toMatch(/^Day \d+ of \w+, Year \d+$/);
      expect(a.headline[1]).toBe(`You are in ${settlementAt(o, o.home)!.name}.`);
    }
  });
  it('the test switch shows the whole map, and is off in a new session', () => {
    const w = createWorld(7919, 'normal'), o = w.overworld;
    expect(w.cheats.map).toBeFalsy();
    setCheat(w, 'map', true);
    const a = atlasOf(w);
    expect(a.whole).toBe(true);
    expect(a.places.length).toBe(o.nodes.length);
    expect(a.roads.length).toBe(o.edges.length);
    expect(a.roads.some((r) => r.open)).toBe(false);
    expect(a.spots).toEqual([]);
    expect(a.places.filter((p) => p.capital).length).toBe(2);
    // the picture keeps its frame whether the map is whole or not
    setCheat(w, 'map', false);
    expect(atlasOf(w).bounds).toEqual(a.bounds);
    // (and the inspector asks for the whole map without touching the switch)
    expect(atlasOf(w, true).places.length).toBe(o.nodes.length);
    expect(w.cheats.map).toBe(false);
  });
  it('a place is told in a traveller\'s words: what it is, whose, how far; and the Tower with the way to it', () => {
    const w = createWorld(63352, 'normal'), o = w.overworld, home = settlementAt(o, o.home)!;
    const mine = placeLines(w, o.home);
    expect(mine[0]).toBe(home.name);
    expect(mine.join('\n')).toMatch(/Your home\./);
    expect(mine[mine.length - 1]).toBe('You are here.');
    expect(mine.join('\n')).toMatch(/Roads: .+, \d+(\.\d)? days?/);
    const t = placeLines(w, towerOf(o));
    expect(t[0]).toBe('The Tower');
    expect(t.join('\n')).toMatch(/It is \d+ roads and [\d.]+ days from here, by way of /);
    // nothing a traveller could not know: no stores, no loyalty, no head count to the last soul
    for (const p of atlasOf(w).places) expect(placeLines(w, p.id).join('\n')).not.toMatch(/Stores|Loyalty|Founded/);
    for (const line of [...mine, ...t]) expect(line).not.toMatch(/undefined|NaN|null/);
    setCheat(w, 'map', true);
    for (const n of o.nodes) for (const line of placeLines(w, n.id)) { expect(line).not.toMatch(/undefined|NaN|null/); expect(line.length).toBeGreaterThan(0); }
  });
  it('inside the tower you are at the Tower', () => {
    const w = createWorld(5, 'normal');
    expect(partyNode(w)).toBe(w.overworld.home);
    enterTower(w, 0, 0);
    expect(partyNode(w)).toBe(towerOf(w.overworld));
    expect(atlasOf(w).headline[1]).toBe('You are in the Tower.');
    expect(placeLines(w, towerOf(w.overworld)).pop()).toBe('You are here.');
  });
});

describe('the map key', () => {
  it('opens the world map and closes it; E and Esc close it too; you stand still while you read it', () => {
    const w = createWorld(5, 'normal'), p = w.players[0];
    run(w, { map: true });
    expect(p.menu?.kind).toBe('worldMap');
    expect(w.events.some((e) => e.type === 'sound')).toBe(true);
    const x = p.x;
    run(w, { moveX: 1 }, 90); // (it hides the whole screen: the keys that walk do nothing, and it stays open)
    expect(p.menu?.kind).toBe('worldMap');
    expect(p.x).toBe(x);
    run(w, { map: true });
    expect(p.menu).toBe(null);
    run(w, { map: true }); run(w, { interact: true });
    expect(p.menu).toBe(null);
    run(w, { map: true }); act(w, { type: 'closeMenu' });
    expect(p.menu).toBe(null);
  });
  it('the clock stands still while the map is open ("Pause the clock whenever ANY menu is open")', () => {
    const w = createWorld(5, 'normal');
    run(w, { map: true });
    const day = w.overworld.day;
    expect(clockRuns(w)).toBe(false);
    run(w, {}, 600);
    expect(w.overworld.day).toBe(day);
    run(w, { map: true }); run(w, {}, 60);
    expect(w.overworld.day).toBeGreaterThan(day);
  });
  it('does not open over another menu, when you are dead, in the test room or in the Heavenly Realm', () => {
    const w = createWorld(5, 'normal'), p = w.players[0];
    open(w, 'shop');
    run(w, { map: true });
    expect(p.menu?.kind).toBe('shop');
    act(w, { type: 'closeMenu' });
    w.loc = { kind: 'heaven' };
    expect(mapOpens(w)).toBe(false);
    run(w, { map: true });
    expect(p.menu).toBe(null);
    const t = createTestWorld(5, 'strain');
    expect(mapOpens(t)).toBe(false);
    run(t, { map: true });
    expect(t.players[0].menu).toBe(null);
  });
  it('a hit takes the map out of your hands (it hides the whole screen)', () => {
    const w = createWorld(5, 'normal'), p = w.players[0];
    enterTower(w, 0, 0);
    run(w, { map: true });
    expect(p.menu?.kind).toBe('worldMap');
    p.invuln = 0;
    expect(damagePlayer(w, p, 5)).toBe(true);
    expect(p.menu).toBe(null);
  });
  it('one press is one press: a screen that runs two steps in a frame does not open and close it', async () => {
    const { spendPresses } = await import('../src/sim/input');
    const { step } = await import('../src/sim/sim');
    const { emptyInput } = await import('../src/sim/types');
    const w = createWorld(5, 'normal'), cmd = { ...emptyInput(), map: true };
    step(w, { 0: cmd }); spendPresses(cmd); step(w, { 0: cmd });
    expect(w.players[0].menu?.kind).toBe('worldMap');
  });
});

describe('the World Sim Inspector (the owner\'s standing rule B2: "step 1 year or 10, a plain-English ticker, one click to any settlement")', () => {
  it('stepping a year in the inspector gives the same world as living a year', () => {
    const a = createWorld(7919, 'normal'), b = createWorld(7919, 'normal');
    const year = dateOf(a.overworld.day).year;
    stepWorld(a, YEAR_DAYS);
    expect(dateOf(a.overworld.day)).toEqual({ year: year + 1, season: 0, day: 1 });
    // lived: the clock runs by itself, as fast as the test dial lets it, until the next year has begun
    b.cheats.time = 120;
    const steps = Math.ceil((YEAR_DAYS * CLOCK.daySeconds.overworld) / 120 / STEP) + 2;
    run(b, {}, steps);
    expect(dateOf(b.overworld.day).year).toBe(year + 1);
    expect(b.overworld.day - a.overworld.day).toBeLessThan(0.1);
    expect(JSON.stringify({ ...b.overworld, day: 0 })).toBe(JSON.stringify({ ...a.overworld, day: 0 }));
    expect(b.run.year).toBe(a.run.year);
    expect(JSON.stringify(b.run.shop)).toBe(JSON.stringify(a.run.shop));
  });
  it('ten years at once are ten years of seasons, one after the other; only the last is told, and the world is saved', () => {
    const a = createWorld(23757, 'normal'), b = createWorld(23757, 'normal');
    a.events.length = 0;
    stepWorld(a, YEAR_DAYS * 10);
    expect(a.events.filter((e) => e.type === 'calendar').length).toBe(1);
    expect(a.events.some((e) => e.type === 'save')).toBe(true);
    for (let i = 0; i < 40; i++) stepWorld(b, CLOCK.seasonDays);
    expect(JSON.stringify(b.overworld)).toBe(JSON.stringify(a.overworld));
    expect(a.overworld.chronicle.length).toBeGreaterThan(0);
  });
  it('does nothing in the test room, and nothing for no days', () => {
    const t = createTestWorld(5, 'strain'), day = t.overworld.day;
    stepWorld(t, YEAR_DAYS);
    expect(t.overworld.day).toBe(day);
    const w = createWorld(5, 'normal'), d = w.overworld.day;
    stepWorld(w, 0); stepWorld(w, -5); stepWorld(w, NaN);
    expect(w.overworld.day).toBe(d);
  });
  it('the ticker is the chronicle in plain words, the newest first; the big things are a part of it', () => {
    const w = createWorld(63352, 'normal'), o = w.overworld;
    const all = tickerRows(w, false, 1e6), big = tickerRows(w, true, 1e6);
    expect(all.length).toBe(o.chronicle.length);
    expect(big.length).toBe(o.chronicle.filter(isBig).length);
    expect(big.length).toBeGreaterThan(0);
    expect(big.length).toBeLessThan(all.length);
    for (let i = 1; i < all.length; i++) expect(all[i].day).toBeLessThanOrEqual(all[i - 1].day);
    for (const t of all) { expect(t.when).toMatch(/^\w+, Year \d+$/); expect(t.what.length).toBeGreaterThan(10); expect(t.what).not.toMatch(/undefined|NaN/); }
    expect(tickerRows(w, false, 25).length).toBe(25);
    expect(tickerRows(w, false, 25)).toEqual(all.slice(0, 25));
    // what a step brought is on top
    const before = o.day;
    stepWorld(w, YEAR_DAYS * 10);
    const fresh = tickerRows(w, false, 1e6).filter((t) => t.day > before);
    expect(fresh.length).toBeGreaterThan(0);
    expect(tickerRows(w, false, fresh.length)).toEqual(fresh);
  });
  it('one click to any place: a settlement\'s whole card under its name, any other place as the map tells it, and the world when nothing is picked', () => {
    const w = createWorld(63352, 'normal'), o = w.overworld;
    const world = inspectCard(w, -1);
    expect(world[0]).toBe('The world today');
    expect(world.join('\n')).toMatch(/The Tower stands on the /);
    for (const n of o.nodes) {
      const card = inspectCard(w, n.id), s = settlementAt(o, n.id);
      expect(card.length).toBeGreaterThan(1);
      for (const line of card) expect(line).not.toMatch(/undefined|NaN/);
      if (s) {
        expect(card[0].startsWith(s.name)).toBe(true);
        expect(card[0]).not.toMatch(/: /);
        expect(card[1]).toMatch(/^An? \w+ of /);
        expect(card.join('\n')).toMatch(/Stores: /);
      } else expect(card).toEqual(placeLines(w, n.id, true));
    }
    expect(w.cheats.map).toBeFalsy(); // (the inspector sees everything without the player's map being switched)
  });
});
