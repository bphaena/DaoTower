// BROKEN, AND THE FALL THAT LEAVES YOU SO (Reset Pass 1, pieces 1A and 1B: docs/ACT1_RESET_PLAN.md, 5.3; line 7 of
// section 7; the owner, archive N153 and N154). The rules: src/sim/broken.ts (what it weighs, what shortens it),
// src/sim/fall.ts (the hours lying there, the dark screen, the healer's mend). A fall on the land itself:
// tests/rest.test.ts; what a victor does with the fallen: tests/defeat.test.ts; the peak: tests/reach.test.ts.

import { describe, expect, it } from 'vitest';
import { BROKEN } from '../src/data/defeat';
import { PLACES } from '../src/data/overworld';
import { hurtEnemy } from '../src/sim/core';
import { spawnEnemy } from '../src/sim/enemies';
import { FALLEN_READ, mendCost } from '../src/sim/fall';
import { fromSave, migrate, toSave } from '../src/sim/save';
import { breakParty, brokenLeft, brokenWords, createWorld, easeBroken, enterPlace, enterTower, isBroken, mendBroken, mendPrice, passTime } from '../src/sim/sim';
import type { World } from '../src/sim/types';
import { act, alone, die, open, run } from './helpers';

const town = (w: World) => w.overworld.settlements.find((s) => !s.home && s.tier >= PLACES.townTier)!;
/** How far the first player walks in a second. */
function walked(w: World): number {
  const p = w.players[0], x = p.x;
  run(w, { moveX: 1 }, 30);
  const far = Math.abs(p.x - x);
  run(w, { moveX: -1 }, 30);
  return far;
}
/** What one blow of ten takes off a beast that stands still. */
function blow(w: World): number {
  const p = w.players[0], e = spawnEnemy(w, 'imp', p.x + 400, p.y, 1);
  e.maxHp = e.hp = 1000;
  hurtEnemy(w, e, 10, p);
  const took = 1000 - e.hp;
  w.enemies = w.enemies.filter((x) => x !== e);
  return took;
}

describe('Broken: what it weighs, and for how long', () => {
  it('lighter blows, less health, slower legs, for two days; then whole again, by itself', () => {
    const w = alone(createWorld(11)), p = w.players[0];
    w.cheats.roads = true;
    run(w);
    const hp = p.maxHp, far = walked(w), hit = blow(w);
    breakParty(w);
    run(w);
    expect(isBroken(w)).toBe(true);
    expect(brokenLeft(w)).toBeCloseTo(BROKEN.days, 1);
    expect(p.frail).toBe(true);
    expect(p.maxHp).toBe(Math.round(hp * BROKEN.health));
    expect(p.hp).toBeLessThanOrEqual(p.maxHp);
    expect(blow(w) / hit).toBeCloseTo(BROKEN.damage, 2);
    expect(walked(w) / far).toBeCloseTo(BROKEN.speed, 1);
    expect(brokenWords(w)).toBe('2 days');
    // a second fall starts the count again: it never adds up
    passTime(w, 1);
    breakParty(w);
    expect(brokenLeft(w)).toBeCloseTo(BROKEN.days, 1);
    // its days run out
    passTime(w, BROKEN.days + 0.05);
    run(w);
    expect(isBroken(w)).toBe(false);
    expect(w.run.broken).toBeUndefined();
    expect(p.frail).toBeFalsy();
    expect(p.maxHp).toBe(hp);
    expect(blow(w)).toBe(hit);
  });

  it('inside the Tower it weighs the same: a Broken life climbs frail', () => {
    const w = createWorld(11), p = w.players[0];
    run(w);
    const hp = p.maxHp;
    breakParty(w);
    enterTower(w, 0, 0);
    run(w);
    expect(p.frail).toBe(true);
    expect(p.maxHp).toBe(Math.round(hp * BROKEN.health));
  });

  it('a night in a bed halves what is left, once a day; a healer mends all of it, for gems by the day left', () => {
    const w = alone(createWorld(2024)), o = w.overworld, p = w.players[0], t = town(w);
    enterPlace(w, o.home); // (the healer of the party's own village)
    breakParty(w);
    // the healer first: his price is by the days left, and follows the price of his healing
    expect(mendPrice(w)).toBe(BROKEN.days * BROKEN.healer);
    const ask = mendCost(w);
    expect(ask).toBeGreaterThan(0);
    p.gems = ask - 1;
    open(w, 'healer');
    act(w, { type: 'mend' });
    expect(isBroken(w)).toBe(true); // (a gem short: nothing happens)
    expect(p.gems).toBe(ask - 1);
    p.gems = ask + 5;
    act(w, { type: 'mend' });
    expect(isBroken(w)).toBe(false);
    expect(p.gems).toBe(5);
    expect(mendCost(w)).toBe(0);
    expect(mendBroken(w, p)).toBe(false); // (whole: nothing to mend, nothing taken)
    expect(p.gems).toBe(5);
    // the bed
    p.menu = null;
    enterPlace(w, t.node);
    breakParty(w);
    const left = brokenLeft(w);
    p.gems = 500;
    open(w, 'inn'); act(w, { type: 'sleep' });
    const after = brokenLeft(w);
    expect(after).toBeLessThan(left / 2 + 0.05);
    expect(after).toBeGreaterThan(0);
    // (a second easing the same day does nothing: a bed and a peak share the one)
    const day = Math.floor(o.day);
    if (w.run.broken!.eased === day) expect(easeBroken(w)).toBe(false);
    // half a day left costs a whole day's mending: never less
    w.run.broken = { until: o.day + 0.25 };
    expect(mendPrice(w)).toBe(BROKEN.healer);
  });

  it('it comes whole out of a save; a broken record of it is dropped', () => {
    const w = createWorld(11);
    breakParty(w);
    const back = fromSave(migrate(JSON.parse(JSON.stringify(toSave(w))))!, 3)!;
    expect(brokenLeft(back)).toBeCloseTo(BROKEN.days, 1);
    const bad = JSON.parse(JSON.stringify(toSave(w)));
    bad.run.run.broken = { until: 'soon' };
    expect(fromSave(migrate(bad)!, 3)!.run.broken).toBeUndefined();
  });
});

describe('the fall, told (the dark screen)', () => {
  /** Fallen in a town, the screen still up. */
  function fallen(seed = 11): World {
    const w = createWorld(seed), p = w.players[0];
    enterPlace(w, town(w).node);
    p.invuln = 0; p.hp = 1;
    const e = spawnEnemy(w, 'imp', p.x + 300, p.y, 1);
    w.projectiles.push({ id: 99999, kind: 'bolt', look: 'fireball', spin: false, fromPlayer: false, ownerId: e.id, x: p.x, y: p.y, vx: 0, vy: 0, damage: 50, radius: 6, life: 1, pierce: 0, bounces: 0, charged: false, homing: 0, explode: 0, knockback: 0, critBonus: 0, lifesteal: 0, effect: '', effectTime: 0, leave: 0, unblockable: false, parried: false, hit: [], dead: false } as unknown as World['projectiles'][number]);
    run(w, {}, 200);
    return w;
  }

  it('it says what happened and what being Broken weighs; the world stands still until a key, and the party gets up unhurt', () => {
    const w = fallen(), o = w.overworld, p = w.players[0];
    expect(w.fallen).toBeDefined();
    const said = w.fallen!.lines.join(' ');
    expect(w.fallen!.title).toBe('YOU HAVE FALLEN');
    expect(said).toMatch(/You lie where you fell\. 6 hours pass\./);
    expect(said).toMatch(/You come to in /);
    expect(said).toMatch(/YOU ARE BROKEN for 2 days: your blows are 40 in 100 lighter, your health 30 in 100 less, your legs 15 in 100 slower\./);
    expect(said).toMatch(/A healer mends all of it for 40 gems a day left\./);
    expect(isBroken(w)).toBe(true);
    // the world stands still while it is read
    const day = o.day, x = p.x;
    run(w, { moveX: 1 }, 120);
    expect(o.day).toBe(day);
    expect(p.x).toBe(x);
    expect(w.fallen).toBeDefined();
    act(w, { type: 'rise' });
    expect(w.fallen).toBeUndefined();
    expect(p.dead).toBe(false);
    expect(p.invuln).toBeGreaterThan(0);
    run(w, { moveX: 1 }, 30);
    expect(p.x).not.toBe(x);
  });

  it('left alone it closes by itself', () => {
    const w = fallen();
    expect(w.fallen).toBeDefined();
    run(w, {}, Math.ceil(FALLEN_READ * 60) + 5);
    expect(w.fallen).toBeUndefined();
    expect(w.status).toBe('playing');
  });

  it('a fall under the test rule "nothing lost", and a fall inside the Tower, show no such screen', () => {
    const w = createWorld(11);
    enterTower(w, 0, 0);
    die(w);
    expect(w.fallen).toBeUndefined();
    expect(w.run.broken).toBeUndefined();
  });
});
