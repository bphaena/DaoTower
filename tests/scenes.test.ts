// THE TEST ROOM'S FOUR SCENES OF PEOPLE (Phase 4 of the overworld, piece 7; src/data/testroom.ts, src/sim/testroom.ts).
// What is held here: each scene begins where its name says, among people who are really there by the rules of a
// life; the cell is a real captivity that ends as one does; a fall restarts the scene; the other scenes of the
// test room have no people in them, as before.

import { describe, expect, it } from 'vitest';
import { SCENARIOS } from '../src/data/testroom';
import { heldOf } from '../src/sim/defeat';
import { bodies, seenOf } from '../src/sim/presence';
import { mustersOf } from '../src/sim/roads';
import { createTestWorld } from '../src/sim/testroom';
import type { World } from '../src/sim/types';
import { act, die, run } from './helpers';

const me = (w: World) => w.players[0];
/** What each of the place's people here is. */
const whats = (w: World): string[] => bodies(w).map((b) => seenOf(w.overworld, b.who!)?.what ?? '');
const SEEDS = [11, 4242, 7919, 90210];

describe('the test room: four scenes of people', () => {
  it('the four are on the list, by the plan\'s names, and every line fits the screen', () => {
    const names = SCENARIOS.map((s) => s.name);
    for (const n of ['THE INN: A STRANGER', 'THE SCHOOL: A TRIAL', 'THE ROAD: A PARLEY', 'THE HALL: A CELL']) expect(names).toContain(n);
    for (const s of SCENARIOS) { expect(s.lines.length, s.id).toBeLessThanOrEqual(6); for (const l of s.lines) expect(l.length, `${s.id}: ${l}`).toBeLessThanOrEqual(46); }
  });

  it('THE INN: A STRANGER: you stand in an inn of the test world among its people, with gems to hire with', () => {
    for (const seed of SEEDS) {
      const w = createTestWorld(seed, 'stranger');
      run(w, {}, 5);
      expect(w.loc, `seed ${seed}`).toMatchObject({ kind: 'room', room: 'inn' });
      expect(bodies(w).length, `seed ${seed}`).toBeGreaterThanOrEqual(1);
      expect(whats(w).some((x) => /innkeeper|server/i.test(x)), whats(w).join()).toBe(true);
      expect(me(w).gems).toBe(600);
      expect(me(w).menu).toBeNull();
    }
  });

  it('THE SCHOOL: A TRIAL: you stand in a school\'s court, and its first disciple is there to be asked', () => {
    for (const seed of SEEDS) {
      const w = createTestWorld(seed, 'trial');
      run(w, {}, 5);
      expect(w.loc, `seed ${seed}`).toMatchObject({ kind: 'room', room: 'school' });
      expect(whats(w).some((x) => /first disciple/.test(x)), `seed ${seed}: ${whats(w).join()}`).toBe(true);
    }
  });

  it('THE ROAD: A PARLEY: a band lies on the road ahead', () => {
    for (const seed of SEEDS) {
      const w = createTestWorld(seed, 'parley');
      run(w, {}, 10);
      expect(w.loc.kind, `seed ${seed}`).toBe('land');
      expect(mustersOf(w).length, `seed ${seed}`).toBe(1);
      expect(mustersOf(w)[0].stood).toBeGreaterThanOrEqual(2);
    }
  });

  it('THE HALL: A CELL: a real captivity; served, you walk out with your purse; a fall in the breakout restarts the scene', () => {
    for (const seed of SEEDS) {
      const w = createTestWorld(seed, 'cell'), o = w.overworld, p = me(w);
      run(w, {}, 3);
      expect(w.loc, `seed ${seed}`).toMatchObject({ kind: 'room', room: 'hall' });
      expect(heldOf(o), `seed ${seed}`).toMatchObject({ k: 'cell' });
      expect(p.menu).toMatchObject({ kind: 'held' });
      expect(p.gems).toBe(0);
      // the days pass by themselves here too
      const day = o.day;
      run(w, {}, 120);
      expect(o.day).toBeGreaterThan(day);
      act(w, { type: 'held', what: 'serve' });
      expect(heldOf(o)).toBeUndefined();
      expect(p.gems).toBe(300);
      expect(w.loc.kind).toBe('overworld');
    }
    const w = createTestWorld(11, 'cell'), p = me(w);
    run(w, {}, 3);
    act(w, { type: 'held', what: 'break' });
    expect(p.menu).toBeNull();
    expect(w.enemies.filter((e) => !e.dead && e.angry && !e.peace).length).toBeGreaterThanOrEqual(2);
    die(w);
    run(w, {}, 3);
    expect(p.dead).toBe(false);
    expect(heldOf(w.overworld)).toMatchObject({ k: 'cell' });
    expect(heldOf(w.overworld)!.out).toBeUndefined();
    expect(p.menu).toMatchObject({ kind: 'held' });
  });

  it('the other scenes have nobody of a place in them, and their clock stands still, as before', () => {
    const w = createTestWorld(11, 'strain'), day = w.overworld.day;
    run(w, {}, 30);
    expect(bodies(w)).toHaveLength(0);
    expect(w.overworld.day).toBe(day);
    expect(w.testPeople).toBeUndefined();
  });
});
