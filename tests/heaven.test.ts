// Tests for the game rules: ascension, the Heavenly Realm, the true form, your house and how you look.
// (Split out of tests/sim.test.ts, handoff task 23, 2026-12-21: the blocks are as they were, in the same order.)
import { describe, expect, it } from 'vitest';
import { ARMOR_TUNING } from '../src/data/armor';
import * as balance from '../src/data/balance';
import { PLAYER, TILE } from '../src/data/balance';
import { FURNITURE, HOUSE } from '../src/data/house';
import { TRUE_FORM } from '../src/data/trueform';
import { STRAIN } from '../src/data/skilltable';
import { dateOf } from '../src/sim/clock';
import { levelDamageMult, unarmedMult } from '../src/sim/core';
import { tolerance } from '../src/sim/strain';
import { makeArmor, makeGear } from '../src/sim/gear';
import { tileAt, tileHeight } from '../src/sim/map';
import { fromSave, toSave } from '../src/sim/save';
import { allSegmentsCleared, createWorld, enterTower, interactTarget, segmentAt } from '../src/sim/sim';
import { lifeValue, trueForm } from '../src/sim/trueform';
import { T_FLOOR, type RunRecord, type World } from '../src/sim/types';
import { run, act, open, clearFloor, usePortal, clearSegment, die, dieThere } from './helpers';

describe('8. ascension and the Heavenly Realm', () => {
  let firstYear = 0; // the year the life began in
  function toHeaven(d: balance.DifficultyId = 'normal') {
    const w = createWorld(4, d);
    firstYear = w.run.year;
    for (let s = 0; s < w.run.order.length; s++) {
      if (s) expect(w.loc.kind).toBe('overworld');
      clearSegment(w, s);
    }
    return w;
  }
  it('beating the last ruler opens ascension: ascend at once, or go home first and ascend at the tower gate', () => {
    const w = toHeaven();
    const p = w.players[0];
    expect(allSegmentsCleared(w)).toBe(true);
    expect(p.menu?.kind).toBe('ascend');
    act(w, { type: 'returnTown' });
    expect(w.loc.kind).toBe('overworld');
    expect(w.run.year).toBe(firstYear); // (five rulers fell, and no year passed for them: the clock alone moves time)
    open(w, 'towerGate'); act(w, { type: 'closeMenu' }); // (the gate is at the Tower: the waystone's way)
    { const gate = w.floor.props.find((q) => q.kind === 'towerGate')!; expect(interactTarget(w, Object.assign(p, { x: gate.x, y: gate.y + TILE }))!.label).toMatch(/ASCEND/); }
    open(w, 'towerGate');
    expect(p.menu?.kind).toBe('ascend');
    act(w, { type: 'ascend' });
    expect(w.loc.kind).toBe('heaven');
  });
  it('you cannot ascend before every land is cleared', () => {
    const w = createWorld(4, 'normal');
    const p = w.players[0];
    open(w, 'towerGate');
    expect(p.menu?.kind).toBe('tower');
    act(w, { type: 'ascend' });
    expect(w.loc.kind).toBe('overworld');
  });
  it('the Heavenly Realm is one room with nothing to fight; the finished life is recorded with its difficulty', () => {
    for (const d of ['normal', 'hard', 'hardcore'] as const) {
      const w = toHeaven(d);
      act(w, { type: 'ascend' });
      expect(w.loc.kind).toBe('heaven');
      expect(w.enemies.length).toBe(0);
      expect(w.records.length).toBe(1);
      expect(w.records[0]).toMatchObject({ outcome: 'ascended', difficulty: d, segmentsCleared: 5 });
      expect(w.records[0].value).toBeGreaterThan(0);
      // and it is in the save
      const data = toSave(w);
      expect(data.records[0].difficulty).toBe(d);
      expect(fromSave(data, 1)!.loc.kind).toBe('heaven');
    }
  });
  it('D48: from heaven you can go back to the world you left, climb any land again, and return', () => {
    const w = toHeaven('hard');
    act(w, { type: 'ascend' });
    const p = w.players[0], seed = w.run.seed;
    open(w, 'worldGate');
    expect(p.menu?.kind).toBe('rebirth');
    act(w, { type: 'revisit' });
    expect(w.loc.kind).toBe('overworld');
    expect(w.run).toMatchObject({ seed, ascended: true, segmentsCleared: 5 });
    open(w, 'towerGate');
    expect(p.menu?.kind).toBe('tower');
    act(w, { type: 'enterTower', segment: 3 });
    expect(w.loc).toEqual({ kind: 'tower', segment: 3, floor: 0 });
    // dying there only wears your gear, even though this life was lived on Hard
    dieThere(w);
    expect(w.status).toBe('playing');
    expect(p.weapon).not.toBeNull();
    // nothing more is written on the stele, and the way back up is at the tower gate
    expect(w.records.length).toBe(1);
    clearFloor(w);
    expect(w.records.length).toBe(1);
    enterTower(w, 3, segmentAt(w.run, 3).floors.length - 1); clearFloor(w); usePortal(w);
    expect(w.loc.kind).toBe('overworld');
    open(w, 'towerGate'); act(w, { type: 'toHeaven' });
    expect(w.loc.kind).toBe('heaven');
    expect(w.records.length).toBe(1);
  });
  it('D48, D50: or be born into a new world: the same lands in a new order, level 1 again, but stronger than your first time', () => {
    const first = createWorld(4, 'normal').players[0].maxHp;
    const w = toHeaven('normal');
    act(w, { type: 'ascend' });
    const oldSeed = w.run.seed, oldOrder = w.run.order.join('');
    w.run.storage.push(makeGear(w.nextId++, 'sword', 3));
    open(w, 'worldGate');
    act(w, { type: 'rebirth', difficulty: 'hard', echo: -1 });
    const p = w.players[0];
    expect(w.loc.kind).toBe('overworld');
    expect(w.run.seed).not.toBe(oldSeed);
    expect(w.run).toMatchObject({ difficulty: 'hard', segmentsCleared: 0, year: dateOf(w.overworld.day).year, ascended: false, incarnation: 2 });
    expect(w.overworld.seed).toBe(w.run.seed); // (the new life's world is a world of its own, with its own history)
    expect([...w.run.order].sort()).toEqual([0, 1, 2, 3, 4]);
    expect(w.run.storage.length).toBe(0);
    expect(p.level).toBe(1);
    expect(p.offhand).toBeNull();
    expect(w.records.length).toBe(1);
    // the true form's boon: a body that bears more strain than a first life's (no more health or damage: owner, 2026-12-21, N76)
    expect(w.run.boon).toBeGreaterThan(0);
    expect(p.maxHp).toBe(first);
    expect(tolerance(p)).toBe(Math.round(STRAIN.tolerance * (1 + w.run.boon)));
    expect(p.hp).toBe(p.maxHp);
    // and it must be earned again
    expect(allSegmentsCleared(w)).toBe(false);
    expect(oldOrder.length).toBe(5);
    // it all survives a save
    const w2 = fromSave(toSave(w), 3)!;
    expect(w2.run.boon).toBe(w.run.boon);
    expect(w2.players[0].maxHp).toBe(p.maxHp);
    expect(w2.run.order).toEqual(w.run.order);
  });
  it('D51: each ascended life may copy one thing to the true form, and a new life may carry a weaker echo of it', () => {
    const w = toHeaven('normal');
    const p = w.players[0];
    p.offhand = makeGear(w.nextId++, 'bow', 5);
    p.robe = makeArmor(w.nextId++, 'battle', 4);
    // not before ascending
    act(w, { type: 'ascend' });
    open(w, 'altar');
    expect(p.menu?.kind).toBe('altar');
    act(w, { type: 'imprint', from: 'offhand', index: 0 });
    expect(w.vault.length).toBe(1);
    expect(w.vault[0]).toMatchObject({ baseId: 'bow', rarity: 5 });
    expect(p.offhand).not.toBeNull(); // you keep the thing itself
    expect(w.records[0].imprint).toMatch(/Bow/);
    // only one per life
    act(w, { type: 'imprint', from: 'robe', index: 0 });
    expect(w.vault.length).toBe(1);
    // the vault is saved beside the records
    expect(toSave(w).vault.length).toBe(1);
    expect(fromSave(toSave(w), 1)!.vault[0].baseId).toBe('bow');
    open(w, 'worldGate');
    act(w, { type: 'rebirth', difficulty: 'normal', echo: 0 });
    const q = w.players[0];
    expect(q.offhand).toMatchObject({ baseId: 'bow', rarity: 5 - ARMOR_TUNING.echoTiers });
    expect(w.vault.length).toBe(1); // the true form still holds the real one
    expect(w.run.imprinted).toBe(false);
  });
});

describe('V2: the true form (D46, D52 to D56, D42)', () => {
  const life = (o: Partial<RunRecord>): RunRecord => ({
    outcome: 'ascended', difficulty: 'normal', seed: 1, level: 20, kills: 500, deaths: 0, seconds: 3600, segmentsCleared: 5, year: 6, weapon: 'x', where: 'x', at: null,
    value: 0, champions: 10, chests: 20, areas: 0, breakthroughs: 2, lands: [], imprint: null, ...o,
  });
  const valued = (o: Partial<RunRecord>) => { const r = life(o); r.value = lifeValue(r); return r; };
  it('D52: a life is worth what was done in it, never how long it took', () => {
    expect(lifeValue(life({ seconds: 60 }))).toBe(lifeValue(life({ seconds: 600000 })));
    expect(lifeValue(life({ kills: 1 }))).toBe(lifeValue(life({ kills: 99999 })));
    expect(lifeValue(life({ champions: 20 }))).toBeGreaterThan(lifeValue(life({ champions: 5 })));
    expect(lifeValue(life({ level: 30 }))).toBeGreaterThan(lifeValue(life({ level: 10 })));
    expect(lifeValue(life({ deaths: 10 }))).toBeLessThan(lifeValue(life({ deaths: 0 })));
    expect(lifeValue(life({ outcome: 'fallen' }))).toBe(0);
  });
  it('D42: harder difficulties make a life worth more', () => {
    const n = lifeValue(life({})), h = lifeValue(life({ difficulty: 'hard' })), hc = lifeValue(life({ difficulty: 'hardcore' }));
    expect(h).toBeGreaterThan(n);
    expect(hc).toBeGreaterThan(h);
  });
  it('D53, D54: quality beats count: one great life outweighs many poor ones', () => {
    const great = trueForm([valued({ difficulty: 'hardcore', level: 40, champions: 17 })]);
    const poor = valued({ level: 5, champions: 0, chests: 0, breakthroughs: 0, deaths: 30 });
    const many = trueForm(Array.from({ length: 12 }, () => ({ ...poor })));
    expect(great.power).toBeGreaterThan(many.power);
  });
  it('D55: the best life counts in full, each one after it less; the base story always counts', () => {
    const base = valued({ level: 8, champions: 2, chests: 3, breakthroughs: 0 });
    const records = [base, valued({ difficulty: 'hard' }), valued({ difficulty: 'hardcore' }), valued({})];
    const tf = trueForm(records);
    expect(tf.ranked.map((x) => x.value)).toEqual([...tf.ranked.map((x) => x.value)].sort((a, b) => b - a));
    expect(tf.ranked[0].weight).toBe(1);
    expect(tf.ranked[1].weight).toBeCloseTo(TRUE_FORM.rankDecay);
    expect(tf.ranked[2].weight).toBeCloseTo(TRUE_FORM.rankDecay ** 2);
    // the first life is the worst here, but it never counts for less than the floor
    const b = tf.ranked.find((x) => x.base)!;
    expect(b.index).toBe(0);
    expect(tf.ranked.indexOf(b)).toBe(3);
    expect(b.weight).toBe(TRUE_FORM.baseFloor);
    // more lives always help a little, never hurt
    expect(tf.power).toBeGreaterThan(trueForm(records.slice(0, 3)).power);
    // fallen lives are remembered but add nothing
    expect(trueForm([...records, life({ outcome: 'fallen' })]).power).toBe(tf.power);
  });
  it('the true form makes the next life stronger, within a cap', () => {
    expect(trueForm([]).boon).toBe(0);
    const one = trueForm([valued({})]);
    expect(one.level).toBeGreaterThan(1);
    expect(one.boon).toBeGreaterThan(0);
    const huge = trueForm(Array.from({ length: 50 }, () => valued({ difficulty: 'hardcore', level: 90, champions: 17, chests: 51 })));
    expect(huge.boon).toBeLessThanOrEqual(TRUE_FORM.boonCap);
    const w = createWorld(9, 'normal', { records: [valued({})] });
    expect(w.run.boon).toBe(one.boon);
    expect(w.run.incarnation).toBe(2);
    expect(w.players[0].maxHp).toBe(PLAYER.maxHp);
    expect(tolerance(w.players[0])).toBe(Math.round(STRAIN.tolerance * (1 + one.boon)));
    expect(levelDamageMult(w.players[0])).toBe(1);
    expect(unarmedMult(w.players[0])).toBe(1);
    expect(w.players[0].gems).toBe(PLAYER.startGems + one.startGems);
  });
});

describe('V2: your house (D10) and how you look', () => {
  function inHouse() {
    const w = createWorld(8, 'normal');
    const p = w.players[0];
    p.gems = 1000;
    open(w, 'home');
    expect(w.loc.kind).toBe('house');
    return { w, p };
  }
  /** face an empty floor tile and open the furniture list for it */
  function faceEmpty(w: World, skip = 0) {
    const p = w.players[0], f = w.floor;
    for (let ty = 4; ty < f.h - 3; ty++) for (let tx = 2; tx < f.w - 2; tx++) {
      if (tileAt(f, tx, ty) !== T_FLOOR || tileAt(f, tx - 1, ty) !== T_FLOOR) continue;
      if (f.props.some((q) => Math.abs(q.x - (tx + 0.5) * TILE) < TILE * 1.2 && Math.abs(q.y - (ty + 0.5) * TILE) < TILE * 1.2)) continue;
      if (skip-- > 0) continue;
      p.menu = null;
      p.x = (tx - 0.5) * TILE; p.y = (ty + 0.5) * TILE;
      run(w, { interact: true, aimX: p.x + 100, aimY: p.y });
      return { tx, ty };
    }
    throw new Error('no empty spot');
  }
  it('you can go in, put furniture where you like, and it is still there when you come back', () => {
    const { w, p } = inHouse();
    const spot = faceEmpty(w);
    expect(p.menu?.kind).toBe('decorate');
    act(w, { type: 'place', id: 'table' });
    expect(p.gems).toBe(1000 - FURNITURE.table.price);
    expect(w.run.house).toEqual([{ id: 'table', tx: spot.tx, ty: spot.ty, solid: true }]);
    expect(w.floor.props.some((q) => q.kind === 'furniture' && q.look === 'table')).toBe(true);
    expect(tileHeight(tileAt(w.floor, spot.tx, spot.ty))).toBeGreaterThan(0); // you walk around a table
    // out through the door, and back in
    const door = w.floor.props.find((q) => q.kind === 'door')!;
    p.menu = null; p.x = door.x; p.y = door.y - TILE;
    run(w, { interact: true });
    expect(w.loc.kind).toBe('overworld');
    const home = w.floor.props.find((q) => q.kind === 'home')!;
    expect(Math.hypot(p.x - home.x, p.y - home.y)).toBeLessThan(TILE * 2);
    run(w, { interact: true });
    expect(w.loc.kind).toBe('house');
    expect(w.floor.props.filter((q) => q.kind === 'furniture').length).toBe(1);
    // and it is in the save
    const w2 = fromSave(toSave(w), 5)!;
    expect(w2.loc.kind).toBe('house');
    expect(w2.floor.props.some((q) => q.kind === 'furniture' && q.look === 'table')).toBe(true);
  });
  it('furniture can be taken away again for half its price; a bed heals you', () => {
    const { w, p } = inHouse();
    faceEmpty(w);
    act(w, { type: 'place', id: 'bed' });
    const after = p.gems;
    p.hp = 10;
    run(w, { interact: true, aimX: p.x + 100, aimY: p.y });
    expect(p.menu?.kind).toBe('furniture');
    act(w, { type: 'rest' });
    expect(p.hp).toBe(p.maxHp);
    run(w, { interact: true, aimX: p.x + 100, aimY: p.y });
    act(w, { type: 'removeFurniture' });
    expect(w.run.house.length).toBe(0);
    expect(p.gems).toBe(after + Math.floor(FURNITURE.bed.price * HOUSE.refund));
    // not without the gems
    p.gems = 0;
    faceEmpty(w);
    act(w, { type: 'place', id: 'screen' });
    expect(w.run.house.length).toBe(0);
  });
  it('a rug can be walked over', () => {
    const { w } = inHouse();
    const spot = faceEmpty(w);
    act(w, { type: 'place', id: 'rug' });
    expect(tileHeight(tileAt(w.floor, spot.tx, spot.ty))).toBe(0);
  });
  it('your look is chosen at the start, changed at the mirror, and saved', () => {
    const w = createWorld(8, 'normal', { look: { hair: 2, hairColor: 4, band: 1, skin: 3, robe: 5 } });
    const p = w.players[0];
    expect(p.look).toEqual({ hair: 2, hairColor: 4, band: 1, skin: 3, robe: 5 });
    open(w, 'home');
    open(w, 'mirror');
    expect(p.menu?.kind).toBe('mirror');
    act(w, { type: 'setLook', look: { hair: 1, hairColor: 0, band: 7, skin: 0, robe: 2 } });
    expect(p.look).toEqual({ hair: 1, hairColor: 0, band: 7, skin: 0, robe: 2 });
    // nonsense is ignored, part by part
    act(w, { type: 'setLook', look: { hair: 99, hairColor: -1, band: 2, skin: 1.5, robe: 2 } });
    expect(p.look).toEqual({ hair: 0, hairColor: 0, band: 2, skin: 1, robe: 2 });
    expect(fromSave(toSave(w), 1)!.players[0].look).toEqual(p.look);
    // it changes nothing about how you fight
    expect(p.maxHp).toBe(PLAYER.maxHp);
  });
});
