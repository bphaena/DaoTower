// Tests for the game rules: saving and loading, old saves, test rules and seeds.
// (Split out of tests/sim.test.ts, handoff task 23, 2026-12-21: the blocks are as they were, in the same order.)
import { describe, expect, it } from 'vitest';
import * as balance from '../src/data/balance';
import { TILE } from '../src/data/balance';
import { spawnEnemy } from '../src/sim/enemies';
import { makeGear, rarityCap } from '../src/sim/gear';
import { Rng } from '../src/sim/rng';
import { emptySave, fromSave, migrate, toSave } from '../src/sim/save';
import { cheatsOn, giveGems, setCheat, turnDial } from '../src/sim/sim';
import { trialOf } from '../src/sim/sim';
import { addToPack, packCount } from '../src/sim/sim';
import { allSegmentsCleared, createWorld, enterTower, hideoutOf, segmentAt } from '../src/sim/sim';
import { type World } from '../src/sim/types';
import { run, die } from './helpers';

describe('2. saving', () => {
  it('a journey survives being saved and loaded: who you are, what you carry, storage, shop, where you are', () => {
    const w = createWorld(11, 'hard');
    const p = w.players[0];
    p.gems = 777; p.level = 4; p.xp = 12; p.maxHp = 118; p.hp = 90;
    p.offhand = makeGear(w.nextId++, 'sword', 3, new Rng(4));
    w.run.storage.push(makeGear(w.nextId++, 'bow', 2, new Rng(5)));
    enterTower(w, 0, 2);
    const data = JSON.parse(JSON.stringify(toSave(w)));
    const w2 = fromSave(migrate(data)!, 123)!;
    const q = w2.players[0];
    expect(w2.loc).toEqual({ kind: 'tower', segment: 0, floor: 2 });
    expect(w2.run.difficulty).toBe('hard');
    expect([q.gems, q.level, q.xp, q.maxHp, q.hp]).toEqual([777, 4, 12, 118, 90]);
    expect(q.offhand).toEqual(p.offhand);
    expect(w2.run.storage).toEqual(w.run.storage);
    expect(w2.run.shop).toEqual(w.run.shop);
    // the same world: the floor is laid out the same way
    expect(Array.from(w2.floor.tiles)).toEqual(Array.from(w.floor.tiles));
    // and new things made after loading never reuse an id
    expect(w2.nextId).toBeGreaterThanOrEqual(data.run.nextId);
  });
  it('the game says when to save: arriving somewhere, buying, coming back from a death', () => {
    const w = createWorld(1, 'normal');
    w.events.length = 0;
    enterTower(w, 0, 0);
    expect(w.events.some((e) => e.type === 'save')).toBe(true);
    w.events.length = 0;
    die(w);
    expect(w.events.some((e) => e.type === 'save')).toBe(true);
  });
  it('junk or a save from a newer version is refused rather than loaded', () => {
    expect(migrate(null)).toBeNull();
    expect(migrate('hello')).toBeNull();
    expect(migrate({ version: 999, records: [], run: null })).toBeNull();
    expect(migrate({ version: 1, records: [], run: { nonsense: true } })!.run).toBeNull();
    expect(fromSave(emptySave(), 1)).toBeNull();
  });
});

describe('V2: old saves', () => {
  it('a V1 save still loads: the two old lands first, then the three new ones', () => {
    const w = createWorld(12, 'hard');
    const p = w.players[0];
    p.level = 9; p.gems = 777;
    const data = JSON.parse(JSON.stringify(toSave(w)));
    // make it look like version 1
    data.version = 1; delete data.vault;
    const r = data.run.run;
    delete r.order; delete r.incarnation; delete r.boon; delete r.imprinted; delete r.house; delete r.champions; delete r.chests;
    r.segmentsCleared = 1;
    r.shop = r.shop.filter((e: { item: object }) => !('slot' in e.item)).map((e: { item: object; price: number }) => ({ gear: e.item, price: e.price }));
    for (const q of data.run.players) { delete q.robe; delete q.boots; delete q.look; delete q.boon; }
    data.run.loc = { kind: 'tower', segment: 1, floor: 2 };
    data.records = [{ outcome: 'ascended', difficulty: 'normal', seed: 3, level: 14, kills: 300, deaths: 2, seconds: 2000, segmentsCleared: 2, year: 3, weapon: 'Prismatic Spirit Bow', where: 'The Heavenly Realm', at: 5 }];
    const m = migrate(data)!;
    expect(m.version).toBe(balance.SAVE.version);
    expect(m.vault).toEqual([]);
    expect(m.records[0].value).toBeGreaterThan(0);
    expect(m.run!.run.order.slice(0, 2)).toEqual([0, 1]);
    expect([...m.run!.run.order].sort()).toEqual([0, 1, 2, 3, 4]);
    const w2 = fromSave(m, 4)!;
    expect(w2.loc).toEqual({ kind: 'tower', segment: 1, floor: 2 });
    expect(w2.floor.def.theme).toBe('undead');
    expect(w2.players[0]).toMatchObject({ level: 9, gems: 777, robe: null, boots: null });
    expect(w2.run.shop.length).toBeGreaterThan(0);
    expect(allSegmentsCleared(w2)).toBe(false);
    // an old save that had already ascended keeps its two-land world
    data.run.loc = { kind: 'heaven' }; r.ascended = true; r.segmentsCleared = 2;
    const w3 = fromSave(migrate(data)!, 4)!;
    expect(w3.run.order).toEqual([0, 1]);
    expect(allSegmentsCleared(w3)).toBe(true);
  });
});

describe('test rules and seeds (owner, 2026-12-18: "keep inventory, enemy health, loot rarities", "Seed picker")', () => {
  it('nothing lost on death: no wear, nothing dropped, and even a Hardcore life goes on', () => {
    for (const d of ['normal', 'hard', 'hardcore'] as const) {
      const w = createWorld(6, d), p = w.players[0];
      enterTower(w, 0, 1);
      p.offhand = makeGear(w.nextId++, 'sword', 2);
      addToPack(p, 'emberroot', 2);
      setCheat(w, 'keep', true);
      const weapon = p.weapon!, wear = weapon.durability;
      w.events.length = 0;
      die(w);
      expect(w.status, d).toBe('playing');
      expect(p.dead, d).toBe(false);
      expect(p.weapon, d).toBe(weapon);
      expect(weapon.durability, d).toBe(wear);
      expect(p.offhand, d).toBeTruthy();
      expect(packCount(p, 'emberroot'), d).toBe(2);
      expect(w.pickups.some((k) => k.keep), d).toBe(false);
      expect(w.events.some((e) => e.type === 'respawn' && e.mode === 'kept'), d).toBe(true);
      expect(w.records.length, d).toBe(0);
      expect(cheatsOn(w)).toEqual(['nothing lost on death']);
    }
  });

  it('the enemy health dial changes everything alive and everything that comes after, and turns back to normal', () => {
    const w = createWorld(6, 'normal');
    enterTower(w, 0, 1);
    const e = w.enemies.find((q) => !q.bossRoom)!, full = e.maxHp;
    e.hp = Math.round(full / 2);
    const plain = spawnEnemy(w, e.type, 100, 100, e.level).maxHp; // (the one on the floor may be tougher for where it lives)
    w.enemies.pop();
    const seen: number[] = [];
    for (let i = 0; i < balance.TEST_RULES.enemyHp.length; i++) {
      turnDial(w, 'enemyHp');
      seen.push(w.cheats.enemyHp);
      expect(e.maxHp).toBeCloseTo(full * w.cheats.enemyHp, -1);
      expect(e.hp / e.maxHp).toBeCloseTo(0.5, 1);
      const fresh = spawnEnemy(w, e.type, 100, 100, e.level);
      expect(fresh.maxHp).toBeCloseTo(plain * w.cheats.enemyHp, -1);
      w.enemies = w.enemies.filter((q) => q !== fresh);
    }
    expect(seen).toEqual([0.5, 2, 4, 1]);
    expect(e.maxHp).toBe(full);
    expect(cheatsOn(w)).toEqual([]);
  });

  it('the gems button gives its gems to that player alone, they are saved, and no life earned them', () => {
    const w = createWorld(6, 'normal'), p = w.players[0];
    const had = p.gems, earned = w.run.gemsEarned;
    giveGems(p);
    giveGems(p);
    expect(p.gems).toBe(had + 2 * balance.TEST_RULES.gems);
    expect(w.run.gemsEarned).toBe(earned);
    expect(cheatsOn(w)).toEqual([]);
    const back = fromSave(migrate(JSON.parse(JSON.stringify(toSave(w))))!, 6)!;
    expect(back.players[0].gems).toBe(p.gems);
    // never past the most a purse is given, and never a broken number
    for (let i = 0; i < 5; i++) giveGems(p, balance.TEST_RULES.gemsMost);
    expect(p.gems).toBe(balance.TEST_RULES.gemsMost);
    giveGems(p, 0.5);
    expect(Number.isInteger(p.gems)).toBe(true);
  });

  it('the loot dial lets chests hold tiers the floor cannot drop', () => {
    const best = (turns: number) => {
      const w = createWorld(6, 'normal'), p = w.players[0];
      enterTower(w, 0, 0);
      w.enemies = [];
      for (let i = 0; i < turns; i++) turnDial(w, 'loot');
      const chest = w.floor.props.find((q) => q.kind === 'chest' && !q.locked)!;
      let top = 0;
      for (let k = 0; k < 300; k++) {
        chest.open = false; w.pickups = [];
        p.x = chest.x; p.y = chest.y + TILE; run(w, { interact: true });
        for (const q of w.pickups) if (q.gear || q.armor) top = Math.max(top, (q.gear ?? q.armor)!.rarity);
      }
      return { top, cap: rarityCap(w.floor.def.level ?? 1), on: cheatsOn(w) };
    };
    const plain = best(0), up = best(2);
    expect(plain.top).toBeLessThanOrEqual(plain.cap);
    expect(up.top).toBe(up.cap + 2);
    expect(up.on).toEqual(['loot +2 tiers']);
    expect(best(3).on).toEqual([]); // round again to normal
  });

  it('test rules are never saved, and the same seed is the same world', () => {
    const w = createWorld(4242, 'normal');
    setCheat(w, 'keep', true); turnDial(w, 'enemyHp'); turnDial(w, 'loot');
    const back = fromSave(migrate(JSON.parse(JSON.stringify(toSave(w))))!, 1)!;
    expect(back.cheats).toEqual({ god: false, kill: false, keep: false, calm: false, enemyHp: 1, loot: 0, time: 1 });
    expect(back.run.seed).toBe(4242);
    const a = createWorld(4242, 'normal'), b = createWorld(4242, 'hard'), c = createWorld(4243, 'normal');
    expect(a.run.order).toEqual(b.run.order);
    enterTower(a, 0, 1); enterTower(b, 0, 1); enterTower(c, 0, 1);
    expect(Array.from(a.floor.tiles)).toEqual(Array.from(b.floor.tiles));
    expect(a.floor.props.map((q) => [q.kind, q.x, q.y])).toEqual(b.floor.props.map((q) => [q.kind, q.x, q.y]));
    expect(Array.from(a.floor.tiles)).not.toEqual(Array.from(c.floor.tiles));
  });

  it('a typed seed gives the same world: land order, and three floors with the same tiles, market and puzzle (handoff task 6, 2026-12-20)', () => {
    /** what a floor is made of that a seed decides */
    const look = (w: World) => {
      const f = w.floor, m = hideoutOf(f), t = trialOf(f);
      return {
        tiles: Array.from(f.tiles).join(''),
        props: f.props.map((q) => `${q.kind}@${q.x},${q.y}`).join(' '),
        market: m ? `${m.tx},${m.ty}` : 'none',
        puzzle: t ? `${t.trial!.kind}@${t.tx},${t.ty}` : 'none',
      };
    };
    /** three floors of world `a` worth comparing: one with a hidden market, one with a puzzle room, and the very first */
    const pick = (w: World): [number, number][] => {
      const all: [number, number][] = [];
      for (let s = 0; s < w.run.order.length; s++) for (let fl = 0; fl < segmentAt(w.run, s).floors.length - 1; fl++) all.push([s, fl]);
      const has = (ok: (f: World['floor']) => boolean) => all.find(([s, fl]) => { enterTower(w, s, fl); return ok(w.floor); });
      const market = has((f) => !!hideoutOf(f)), puzzle = has((f) => !!trialOf(f) && !hideoutOf(f));
      expect(market, 'a world with no hidden market').toBeTruthy();
      expect(puzzle, 'a world with no puzzle room').toBeTruthy();
      return [market!, puzzle!, [0, 0]];
    };
    const seed = 777, a = createWorld(seed, 'normal'), b = createWorld(seed, 'normal');
    expect(b.run.order).toEqual(a.run.order);
    const three = pick(a);
    expect(new Set(three.map(String)).size).toBe(3);
    // world b visits them in the opposite order: a floor must not depend on where you have been before
    const seenA = three.map(([s, fl]) => { enterTower(a, s, fl); return look(a); });
    const seenB = [...three].reverse().map(([s, fl]) => { enterTower(b, s, fl); return look(b); }).reverse();
    expect(seenB).toEqual(seenA);
    expect(seenA[0].market).not.toBe('none');
    expect(seenA[1].puzzle).not.toBe('none');
    // a different seed: every one of those floors differs, and over a few seeds the land order is not always the same
    const c = createWorld(seed + 1, 'normal');
    three.forEach(([s, fl], i) => { enterTower(c, s, fl); expect(look(c).tiles, `floor ${s}/${fl}`).not.toBe(seenA[i].tiles); });
    expect([seed + 1, seed + 2, seed + 3, seed + 4].some((n) => createWorld(n, 'normal').run.order.join() !== a.run.order.join())).toBe(true);
  });
});

describe('a save with a trait the game does not know (outside review, 2026-12-20, bug 10)', () => {
  it('loads: the weapon is kept, that slot is empty, its other traits stay; the same in storage and the true form', () => {
    const w = createWorld(4, 'normal'), p = w.players[0];
    p.weapon = makeGear(w.nextId++, 'sword', 4);
    p.weapon.parts![0].traits = [{ id: 'might', tier: 3 }];
    p.weapon.parts![1].traits = [{ id: 'splitShotOfOldTimes', tier: 2 }];
    p.weapon.parts![2].traits = [{ id: 'reach', tier: 7 }]; // (a tier its part cannot hold)
    const stored = makeGear(w.nextId++, 'bow', 3); stored.parts![0].traits = [{ id: 'nonsense', tier: 1 }]; stored.parts![1].traits = [{ id: 'insight', tier: 1 }];
    w.run.storage.push(stored);
    const held = makeGear(w.nextId++, 'dart', 2); held.parts![0].traits = [{ id: 'toString', tier: 0 }];
    w.vault.push(held);
    const data = migrate(JSON.parse(JSON.stringify(toSave(w))))!;
    expect(data.run).not.toBe(null);
    const q = fromSave(data, 1)!;
    expect(q).toBeTruthy();
    const g = q.players[0].weapon!;
    expect(g.baseId).toBe('sword');
    expect(g.parts!.map((x) => x.traits)).toEqual([[{ id: 'might', tier: 3 }], [null], [{ id: 'reach', tier: 4 }]]); // (the slot itself is kept; no trait is above its part)
    expect((q.run.storage[0] as typeof stored).parts!.map((x) => x.traits)).toEqual([[null], [{ id: 'insight', tier: 1 }], [null]]);
    expect((q.vault[0] as typeof held).parts!.map((x) => x.traits)).toEqual([[null], [null], [null]]);
  });

  it('a save from before traits had tiers: the weapon\'s old list of traits moves onto its parts, each at its part\'s own tier', () => {
    const w = createWorld(4, 'normal'), p = w.players[0];
    p.weapon = makeGear(w.nextId++, 'sword', 4);
    p.weapon.parts![1].rarity = 2; // gold blade, orange hilt, gold handle
    const older = makeGear(w.nextId++, 'bow', 3); // (and one from before there were parts at all)
    w.run.storage.push(older);
    const raw = JSON.parse(JSON.stringify(toSave(w)));
    const sw = raw.run.players[0].weapon;
    for (const x of sw.parts) delete x.traits;
    sw.slots = ['might', 'splitShotOfOldTimes', 'reach', 'insight', 'swift']; sw.lockSlots = [false, true, false, false, false]; sw.lockLines = ['damage'];
    const bw = raw.run.run.storage[0];
    delete bw.parts; bw.slots = ['nonsense', 'insight']; bw.lockSlots = [false, false]; bw.lockLines = [];
    const q = fromSave(migrate(raw)!, 1)!;
    const g = q.players[0].weapon! as typeof p.weapon & { slots?: unknown; lockSlots?: unknown; lockLines?: unknown };
    // might to the blade, reach to the handle, insight (the fourth) round to the hilt at ITS tier; swift finds no room
    expect(g.parts!.map((x) => x.traits)).toEqual([[{ id: 'might', tier: 4 }], [{ id: 'insight', tier: 2 }], [{ id: 'reach', tier: 4 }]]);
    expect(g.slots).toBeUndefined(); expect(g.lockSlots).toBeUndefined(); expect(g.lockLines).toBeUndefined();
    const b = q.run.storage[0] as typeof older;
    expect(b.parts!.map((x) => x.rarity)).toEqual([3, 3, 3]); // (it has parts now, to hold its trait)
    expect(b.parts!.map((x) => x.traits)).toEqual([[null], [{ id: 'insight', tier: 3 }], [null]]);
    // and saved again it stays as it is
    const again = fromSave(migrate(JSON.parse(JSON.stringify(toSave(q))))!, 1)!;
    expect(again.players[0].weapon!.parts).toEqual(g.parts);
  });
});
