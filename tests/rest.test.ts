// Death, beds and the tower's floors (Phase 1 of the overworld, piece 4, steps 5 and 6): a death anywhere wakes
// you in the last bed you slept in, a day later (src/sim/rest.ts); on Hard what you dropped stays where you fell, kept
// with the life by place (src/sim/left.ts); a floor of the tower remembers who was beaten on it and fills again over
// REFILL.days (src/sim/refill.ts).
import { describe, expect, it } from 'vitest';
import { REFILL, TILE } from '../src/data/balance';
import { ENEMIES } from '../src/data/enemies';
import { BROKEN } from '../src/data/defeat';
import { PLACES, REST } from '../src/data/overworld';
import { towerOf } from '../src/sim/overworld';
import { fromSave, migrate, toSave } from '../src/sim/save';
import { killEnemy } from '../src/sim/core';
import { bedOf, createWorld, emptied, enterPlace, enterTower, leaveTower, passTime, placeLines, sleep } from '../src/sim/sim';
import type { World } from '../src/sim/types';
import { act, clearFloor, die, open, run, usePortal } from './helpers';

const town = (w: World) => w.overworld.settlements.find((s) => !s.home && s.tier >= PLACES.townTier)!;
const near = (w: World, kind: string) => { const p = w.players[0], q = w.floor.props.find((x) => x.kind === kind)!; return Math.hypot(p.x - q.x, p.y - q.y) < TILE * 1.5; };

describe('a death anywhere: "you wake at your spawn bed and the clock moves on 1 day" (the plan of piece 4, step 5; owner, archive N115, N124)', () => {
  it('in the Tower: you wake before your house a day later, and the world has lived that day', () => {
    const w = createWorld(11), o = w.overworld, t = town(w);
    enterPlace(w, t.node);
    enterTower(w, 0, 0);
    const day = o.day;
    die(w);
    expect(w.loc).toEqual({ kind: 'overworld', nodeId: o.home });
    expect(near(w, 'home')).toBe(true);
    expect(o.day - day).toBeGreaterThanOrEqual(REST.deathDays);
    expect(o.day - day).toBeLessThan(REST.deathDays + 0.1);
    expect(w.players[0].hp).toBe(w.players[0].maxHp);
    expect(w.run.deaths).toBe(1);
    expect(w.run.broken).toBeUndefined(); // (a fall inside the Tower stays as it was: the day and the bed)
  });

  it('ON THE LAND it is not the bed (Reset Pass 1, piece 1B): six hours where you fell, you come to in that place, and you are Broken', () => {
    const w = createWorld(11), o = w.overworld, t = town(w);
    enterPlace(w, t.node);
    const day = o.day;
    die(w);
    expect(w.loc).toEqual({ kind: 'overworld', nodeId: t.node });
    expect(o.day - day).toBeGreaterThanOrEqual(BROKEN.lie);
    expect(o.day - day).toBeLessThan(BROKEN.lie + 0.1);
    expect(w.run.broken!.until).toBeCloseTo(o.day + BROKEN.days, 1);
    expect(w.players[0].dead).toBe(false);
    expect(w.players[0].hp).toBe(w.players[0].maxHp);
    expect(w.run.deaths).toBe(1);
  });

  it('the spawn point is the last bed slept in: after a night at an inn you wake before that inn, from the tower too', () => {
    const w = createWorld(2024), o = w.overworld, t = town(w);
    enterPlace(w, t.node);
    open(w, 'inn'); act(w, { type: 'sleep' });
    expect(bedOf(w)).toBe(t.node);
    enterTower(w, 0, 0);
    die(w);
    expect(w.loc).toEqual({ kind: 'overworld', nodeId: t.node });
    expect(near(w, 'inn')).toBe(true);
    expect(w.events.some((e) => e.type === 'respawn' && e.at === t.node)).toBe(true);
    // a night in your own bed, and home is where you wake again
    enterPlace(w, o.home); open(w, 'home');
    expect(w.loc.kind).toBe('house');
    expect(sleep(w)).toBe(true);
    enterTower(w, 0, 0);
    die(w);
    expect(w.loc).toEqual({ kind: 'overworld', nodeId: o.home });
  });

  it('THE OWNER\'S GUARD (archive N126): an inn whose town was abandoned, overrun or shrank below a town falls back to the home bed, safely', () => {
    for (const lose of ['shrinks', 'gone'] as const) {
      const w = createWorld(77123), o = w.overworld, t = town(w);
      enterPlace(w, t.node);
      open(w, 'inn'); act(w, { type: 'sleep' });
      enterTower(w, 0, 0);
      if (lose === 'shrinks') t.tier = 2; else o.settlements = o.settlements.filter((s) => s !== t);
      die(w);
      expect(w.status, lose).toBe('playing');
      expect(w.loc, lose).toEqual({ kind: 'overworld', nodeId: o.home });
      expect(near(w, 'home'), lose).toBe(true);
      expect(w.players[0].dead).toBe(false);
      // the lost inn is forgotten: the next death wakes at home as well, even if the town grows back
      expect(w.run.bed).toBeUndefined();
      if (lose === 'shrinks') t.tier = 3;
      expect(bedOf(w)).toBe(o.home);
      // and the save loads
      expect(fromSave(migrate(JSON.parse(JSON.stringify(toSave(w))))!, 3)!.loc).toEqual({ kind: 'overworld', nodeId: o.home });
    }
  });

  it('Hard, in the overworld: what you dropped stays in the place where you died, kept with the life, and lies there when you come back', () => {
    const w = createWorld(500600, 'hard'), o = w.overworld, p = w.players[0], t = town(w);
    enterPlace(w, t.node);
    const dart = p.weapon!, at = { x: p.x, y: p.y };
    die(w);
    // (a fall on the land: you come to in the place you fell in, and what you dropped lies there beside you)
    expect(w.loc).toEqual({ kind: 'overworld', nodeId: t.node });
    expect(p.weapon).toBeNull();
    expect(w.pickups.filter((k) => k.keep && k.gear).map((k) => k.gear!.id)).toEqual([dart.id]);
    // you walk away, and it stays in that place, kept with the life
    enterPlace(w, o.home);
    expect(w.run.left!.map((e) => e.at)).toEqual([`o${t.node}`]);
    expect(placeLines(w, t.node, true).some((l) => l.includes('What you dropped'))).toBe(true);
    expect(placeLines(w, o.home, true).some((l) => l.includes('What you dropped'))).toBe(false);
    // saved, loaded, and still there
    const back = fromSave(migrate(JSON.parse(JSON.stringify(toSave(w))))!, 3)!;
    enterPlace(back, t.node);
    expect(back.pickups.filter((k) => k.keep && k.gear).map((k) => k.gear!.id)).toEqual([dart.id]);
    enterPlace(w, t.node);
    const lying = w.pickups.find((k) => k.keep && k.gear)!;
    expect(Math.hypot(lying.x - at.x, lying.y - at.y)).toBeLessThan(40);
    expect(w.run.left).toBeUndefined();
    p.x = lying.x; p.y = lying.y;
    run(w, { interact: true });
    expect(p.weapon).toBe(lying.gear);
  });

  it('a life remembers dropped gear in only so many places, and a damaged list is dropped, not the save', () => {
    const w = createWorld(9, 'hard');
    w.run.left = Array.from({ length: REST.leftMax + 3 }, (_, i) => ({ at: `t0:${i}`, drops: [{ x: 100, y: 100, pack: { emberroot: 1 } }] }));
    const raw = JSON.parse(JSON.stringify(toSave(w)));
    raw.run.run.left.push({ at: 5, drops: 'x' }, { at: 'o1', drops: [{ x: 'a', y: 2 }] });
    const back = fromSave(migrate(raw)!, 3)!;
    expect(back.run.left!.length).toBe(REST.leftMax + 3);
    // the next death adds its place and the oldest are forgotten
    enterTower(w, 0, 0);
    die(w);
    expect(w.run.left!.length).toBe(REST.leftMax);
    expect(w.run.left!.at(-1)!.at).toBe('t0:0');
  });
});

describe('floors that refill: "the tower enemies should regenerate over time, take months, and they\'re back to full" (owner, archive N124; the plan of piece 4, step 6)', () => {
  /** a floor with its wanderers and its key areas, the party out of harm's way */
  const floor = (seed = 4) => { const w = createWorld(seed), p = w.players[0]; enterTower(w, 0, 1); p.invuln = 1e9; return { w, p }; };
  const out = (w: World) => w.enemies.filter((e) => !e.bossRoom && !e.dead);
  const shape = (w: World) => w.enemies.map((e) => `${e.slot}:${e.type}:${Math.round(e.spawnX)},${Math.round(e.spawnY)}`).join(' ');

  it('a floor is the same on every visit: each enemy has its number, in the same spot', () => {
    const { w } = floor();
    const first = shape(w), n = w.enemies.length;
    expect(n).toBeGreaterThan(8);
    expect(w.enemies.map((e) => e.slot)).toEqual(Array.from({ length: n }, (_, i) => i));
    leaveTower(w); enterTower(w, 0, 1);
    expect(shape(w)).toBe(first);
    expect(w.run.reach!.floors).toBeUndefined(); // (nothing beaten: nothing written)
  });

  it('who you beat does not come back at once: they return one by one, the floor full again after REFILL.days', () => {
    const { w, p } = floor();
    const full = w.enemies.length, beaten = out(w).slice(0, 10);
    expect(beaten.length).toBe(10);
    const gone = beaten.map((e) => e.slot!);
    for (const e of beaten) killEnemy(w, e, p);
    run(w);
    leaveTower(w);
    expect(Object.keys(w.run.reach!.floors![1].away).map(Number).sort((a, b) => a - b)).toEqual([...gone].sort((a, b) => a - b));
    expect(emptied(w, 1, full)).toBeCloseTo(10 / full, 6);
    // straight back in: they are still gone
    enterTower(w, 0, 1);
    expect(w.enemies.length).toBe(full - 10);
    expect(w.enemies.some((e) => gone.includes(e.slot!))).toBe(false);
    // half the time: half of them are back
    leaveTower(w); passTime(w, REFILL.days / 2); enterTower(w, 0, 1);
    expect(w.enemies.length).toBe(full - 5);
    // beating two more now does not send the others' days back to the start
    const more = out(w).filter((e) => !gone.includes(e.slot!)).slice(0, 2);
    for (const e of more) killEnemy(w, e, p);
    run(w);
    leaveTower(w); passTime(w, REFILL.days / 2 + 0.01); enterTower(w, 0, 1);
    expect(w.enemies.some((e) => gone.includes(e.slot!))).toBe(true);
    expect(gone.every((s) => w.enemies.some((e) => e.slot === s))).toBe(true); // (the first ten: all back, 30 days after they fell)
    expect(w.enemies.length).toBe(full - 1); // (of the two beaten later, one is back after half the time)
    leaveTower(w); passTime(w, REFILL.days); enterTower(w, 0, 1);
    expect(w.enemies.length).toBe(full);
    leaveTower(w);
    expect(w.run.reach!.floors).toBeUndefined(); // (full again: nothing left to remember)
  });

  it('a guardian that fell stays fallen for the same time: the way up stands open; then it is back, and so is its room', () => {
    const { w } = floor(6);
    clearFloor(w);
    expect(w.floor.objectiveDone).toBe(true);
    leaveTower(w); enterTower(w, 0, 1);
    expect(w.enemies.some((e) => e.bossRoom)).toBe(false);
    expect(w.floor.objectiveDone).toBe(true);
    expect(w.floor.props.find((q) => q.kind === 'portal')!.open).toBe(true);
    usePortal(w);
    expect(w.loc).toEqual({ kind: 'tower', segment: 0, floor: 2 });
    // down again a month later (the floor below the highest reached): its guardian is back
    leaveTower(w); passTime(w, REFILL.days + 0.01); enterTower(w, 0, 1);
    expect(w.floor.again).toBe(true);
    expect(w.enemies.some((e) => e.bossRoom && ENEMIES[e.type].boss)).toBe(true);
    expect(w.floor.objectiveDone).toBe(false);
  });

  it('a key area you cleared stands cleared while its time runs: walking out and in pays nothing twice', () => {
    for (const seed of [4, 6, 11, 21]) {
      const w = createWorld(seed), p = w.players[0];
      enterTower(w, 0, 1); p.invuln = 1e9;
      const a = w.floor.areas.find((x) => (x.activity === 'clear' || x.activity === 'seal' || x.activity === 'elite') && w.enemies.some((e) => e.area === x.id));
      if (!a) continue;
      for (const e of w.enemies.filter((q) => q.area === a.id)) killEnemy(w, e, p);
      run(w, {}, 3);
      expect(a.state).toBe('cleared');
      const cleared = w.run.areas, xp = p.xp, level = p.level;
      leaveTower(w); enterTower(w, 0, 1); p.invuln = 1e9;
      run(w, {}, 3);
      const again = w.floor.areas.find((x) => x.id === a.id)!;
      expect(again.state).toBe('cleared');
      expect(w.run.areas).toBe(cleared);
      expect([p.level, p.xp]).toEqual([level, xp]);
      // a month later it is to be cleared again
      leaveTower(w); passTime(w, REFILL.days + 0.01); enterTower(w, 0, 1);
      expect(w.floor.areas.find((x) => x.id === a.id)!.state).not.toBe('cleared');
      return;
    }
    throw new Error('no floor with a key area to clear among the seeds');
  });

  it('what the climb remembers is saved with the life, made safe on loading, and forgotten with the land', () => {
    const { w, p } = floor();
    for (const e of out(w).slice(0, 4)) killEnemy(w, e, p);
    run(w);
    const full = w.floor.slots!.length;
    leaveTower(w);
    const back = fromSave(migrate(JSON.parse(JSON.stringify(toSave(w))))!, 3)!;
    expect(back.run.reach!.floors).toEqual(w.run.reach!.floors);
    enterTower(back, 0, 1);
    expect(back.enemies.length).toBe(full - 4);
    // a save made on the floor itself restarts the floor as you found it on arriving (as it always has)
    enterTower(w, 0, 1);
    const mid = fromSave(migrate(JSON.parse(JSON.stringify(toSave(w))))!, 3)!;
    expect(mid.enemies.length).toBe(full - 4);
    // nonsense is forgotten, and the floor is simply full
    const raw = JSON.parse(JSON.stringify(toSave(w)));
    raw.run.run.reach.floors = { 1: { day: 'x', away: 4 }, a: 3 };
    const safe = fromSave(migrate(raw)!, 3)!;
    expect(safe.run.reach!.floors).toBeUndefined();
    expect(safe.enemies.length).toBe(full);
    // another land: the climb, and what it remembered, begin anew
    enterTower(w, 1, 0);
    expect(w.run.reach).toEqual({ segment: 1, floor: 0 });
  });

  it('the Tower stands in the middle of the world whatever happens inside it: none of this touches the world', () => {
    const { w, p } = floor();
    const before = JSON.stringify(w.overworld.nodes[towerOf(w.overworld)]);
    for (const e of out(w).slice(0, 3)) killEnemy(w, e, p);
    run(w); leaveTower(w);
    expect(JSON.stringify(w.overworld.nodes[towerOf(w.overworld)])).toBe(before);
  });
});
