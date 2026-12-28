// Tests for the game rules: V3 stage 2: gathering, the pack, the belt, crafting, the way back down, monster blood, puzzle rooms.
// (Split out of tests/sim.test.ts, handoff task 23, 2026-12-21: the blocks are as they were, in the same order.)
import { describe, expect, it } from 'vitest';
import { materialNote } from '../src/sim/materials';
import { missingAssets } from '../src/assets/manifest';
import { LAND_AREAS } from '../src/data/areas';
import * as balance from '../src/data/balance';
import { TILE } from '../src/data/balance';
import { CHAMPION, ENEMIES } from '../src/data/enemies';
import { SEGMENTS } from '../src/data/floors';
import { FLOOR_RESOURCE, GATHER, LAND_FRUIT, RESOURCES } from '../src/data/resources';
import { RARITIES } from '../src/data/rarities';
import { damagePlayer, enemyDamageMult, healPlayer, hurtEnemy, killEnemy, spawnPickup } from '../src/sim/core';
import { spawnEnemy } from '../src/sim/enemies';
import { effectiveStats, makeArmor, makeGear, maxHpOf, rarityCap, wornStats } from '../src/sim/gear';
import { tileAt, tileHeight } from '../src/sim/map';
import { clampScroll, wrapText } from '../src/game/wrap';
import { Rng } from '../src/sim/rng';
import { fromSave, migrate, toSave } from '../src/sim/save';
import { BELT, BUFFS, GROUPS, MADE, RECIPES, THINGS, USES, useText } from '../src/data/recipes';
import { GOODS_OF } from '../src/data/economy';
import { AWAKENED, BLOOD, BLOODS, FORMS, FORM_POWER, bloodCount, bloodId, bloodShare } from '../src/data/blood';
import { bloodDamage, drinkBlood, formNow, goDown, hasAllBlood, inForm } from '../src/sim/sim';
import { TRIAL } from '../src/data/trials';
import { BLOOD2, blood2Id } from '../src/data/blood';
import { bloodHealing, bloodTaken, formCooldownOf, formTimeOf, tier2 } from '../src/sim/blood';
import { useBelt, wantsBlood } from '../src/sim/sim';
import { braziersLit, trialOf } from '../src/sim/sim';
import { isMaterial } from '../src/sim/materials';
import { addToPack, canCraft, canGoDown, floorResource, packCount, packList, setBelt, takeFromPack } from '../src/sim/sim';
import { drawn } from './helpers';
import { areaHint, createWorld as makeWorld, enterTower, interactTarget, questAreas, segmentAt } from '../src/sim/sim';
import { T_FLOOR, T_SOLID, type World } from '../src/sim/types';
import { FLOOR_TEST_TIME, run, act, open, clearFloor, clearSegment, openArena, die, dieThere } from './helpers';
import { gateFloor, leaveTower, passTime } from '../src/sim/sim';
import { REFILL } from '../src/data/balance';

// (These tests swing and shoot in the home village, where a weapon is put up now: src/sim/reach.ts. It is drawn for them.)
const createWorld = (...a: Parameters<typeof makeWorld>) => drawn(makeWorld(...a));

describe('V3 stage 2: the menu toolkit (wrapped text and scrolling lists)', () => {
  it('text wraps at spaces, keeps its own line breaks, and cuts a word too long for a line', () => {
    expect(wrapText('the quick brown fox', 10)).toEqual(['the quick', 'brown fox']);
    expect(wrapText('one\ntwo three', 20)).toEqual(['one', 'two three']);
    expect(wrapText('abcdefghij', 4)).toEqual(['abcd', 'efgh', 'ij']);
    expect(wrapText('', 10)).toEqual(['']);
    for (const line of wrapText('PARRY sends shots back much harder and stuns anyone who swings at you.', 30)) expect(line.length).toBeLessThanOrEqual(30);
  });
  it('a list cannot be scrolled past its ends, and a short list does not scroll at all', () => {
    const st = { scroll: -3 };
    expect(clampScroll(st, 20, 8)).toBe(0);
    st.scroll = 99; expect(clampScroll(st, 20, 8)).toBe(12);
    st.scroll = 5; expect(clampScroll(st, 20, 8)).toBe(5);
    st.scroll = 4; expect(clampScroll(st, 6, 8)).toBe(0);
    st.scroll = NaN; expect(clampScroll(st, 20, 8)).toBe(0);
  });
});

describe('V3 stage 2: things to gather, and the pack', () => {
  const onFloor = (seed = 3, s = 0, fl = 0) => { const w = createWorld(seed, 'normal'); enterTower(w, s, fl); w.enemies = w.enemies.filter((e) => e.bossRoom); w.floor.areas = []; return w; };

  it('every floor but a throne room has one thing found only there; every land has a fruit; each has a picture', () => {
    const seen = new Set<string>();
    for (const sg of SEGMENTS) for (const f of sg.floors) {
      const id = FLOOR_RESOURCE[f.tileset];
      if (f.final) continue;
      expect(RESOURCES[id], f.title).toBeTruthy();
      expect(RESOURCES[id].land, f.title).toBe(f.theme);
      expect(RESOURCES[id].from, f.title).toBe(f.title);
      expect(seen.has(id), f.title).toBe(false); // found on this floor and no other
      seen.add(id);
      expect(RESOURCES[LAND_FRUIT[f.theme]]?.kind, f.theme).toBe('fruit');
    }
    expect(seen.size).toBe(17);
    expect(missingAssets()).toEqual([]);
  });

  it('every area of a floor has spots to gather at; E at one fills your pack, once; coming back to the floor refills it', () => {
    const w = createWorld(3, 'normal');
    enterTower(w, 0, 1);
    const f = w.floor, id = floorResource(w)!, p = w.players[0];
    const nodes = f.props.filter((q) => q.kind === 'node');
    expect(nodes.length).toBeGreaterThan(8);
    for (const a of f.areas) if (!a.hidden) expect(nodes.some((q) => q.area === a.id), a.kind).toBe(true);
    for (const q of nodes) { expect(q.look).toBe(id); expect(tileHeight(tileAt(f, Math.floor(q.x / TILE), Math.floor(q.y / TILE))), 'a spot you can stand at').toBe(0); }
    w.enemies = []; f.areas = [];
    const node = nodes[0];
    p.x = node.x; p.y = node.y + 20;
    expect(interactTarget(w, p)!.label).toContain(RESOURCES[id].name.toUpperCase());
    w.events.length = 0;
    run(w, { interact: true });
    const got = packCount(p, id);
    expect(got).toBeGreaterThanOrEqual(GATHER.nodeMin);
    expect(got).toBeLessThanOrEqual(GATHER.nodeMax);
    expect(node.open).toBe(true);
    expect(w.run.gathered).toBe(got);
    expect(w.events.some((e) => e.type === 'gather' && e.id === id && e.n === got)).toBe(true);
    // a bare spot gives nothing more
    run(w, { interact: true });
    expect(packCount(p, id)).toBe(got);
    // the floor is built again when you come back: its spots are full again
    enterTower(w, 0, 1);
    expect(w.floor.props.filter((q) => q.kind === 'node').every((q) => !q.open)).toBe(true);
    expect(packCount(p, id)).toBe(got);
    // a throne room has nothing to gather
    enterTower(w, 0, segmentAt(w.run, 0).floors.length - 1);
    expect(w.floor.props.some((q) => q.kind === 'node')).toBe(false);
  });

  it('some tall scenery holds fruit and shows it; a kick always knocks it down, and only once (owner, 2026-12-20)', () => {
    const w = onFloor(), p = w.players[0], fruit = LAND_FRUIT[w.floor.def.theme];
    const trees = w.floor.props.filter((q) => q.kind === 'decor');
    expect(trees.length).toBeGreaterThan(20);
    // not every tree: about GATHER.treeChance of them
    const laden = trees.filter((q) => q.fruit);
    expect(laden.length).toBeGreaterThan(trees.length * GATHER.treeChance * 0.5);
    expect(laden.length).toBeLessThan(trees.length * Math.min(1, GATHER.treeChance * 1.6));
    // the same trees every time you come to this floor of this world, and a different world has its own
    const marks = (q: World) => q.floor.props.filter((x) => x.kind === 'decor').map((x) => !!x.fruit).join();
    expect(marks(onFloor())).toBe(marks(w));
    expect(marks(onFloor(4))).not.toBe(marks(w));
    let shaken = 0, hadFruit = 0;
    w.cheats.calm = true; // (forty kicks with no rest between them)
    const fruits = () => w.pickups.filter((k) => k.kind === 'res' && k.res === fruit).length + packCount(p, fruit);
    for (const t of trees.slice(0, 40)) {
      if (t.open) continue; // (shaken already by a kick at its neighbour)
      const state = new Map(trees.map((q) => [q.id, { open: !!q.open, fruit: !!q.fruit }])), before = fruits();
      p.x = t.x; p.y = t.y + 44; p.kickCd = 0;
      run(w, { kick: true, aimX: t.x, aimY: t.y });
      // one kick can reach two trees standing side by side: every tree it shook drops its fruit, if it had some, and
      // is bare afterwards; a bare tree drops nothing
      const hit = trees.filter((q) => q.open && !state.get(q.id)!.open);
      if (!hit.length) continue;
      shaken += hit.length;
      const laden2 = hit.filter((q) => state.get(q.id)!.fruit).length;
      expect(fruits() - before, `kick at tree ${t.id}`).toBe(laden2);
      for (const q of hit) expect(q.fruit).toBeFalsy();
      hadFruit += laden2;
    }
    expect(shaken).toBeGreaterThanOrEqual(30);
    expect(hadFruit).toBeGreaterThan(0);
    // walking over a fruit puts it in your pack
    const k = spawnPickup(w, 'res', p.x, p.y, 1); k.res = fruit; k.vx = 0; k.vy = 0;
    const had = packCount(p, fruit);
    run(w, {}, 40);
    expect(packCount(p, fruit)).toBeGreaterThan(had);
    // a tree already shaken gives nothing more
    const t = trees.find((q) => q.open)!, n = w.pickups.length;
    for (let i = 0; i < 6; i++) { p.x = t.x; p.y = t.y + 44; p.kickCd = 0; run(w, { kick: true, aimX: t.x, aimY: t.y }); }
    expect(w.pickups.filter((q) => !q.dead).length).toBeLessThanOrEqual(n);
    // walk back down to the floor and its fruit is back
    enterTower(w, 0, 1); enterTower(w, 0, 0);
    expect(marks(w)).toBe(marks(onFloor()));
  });

  it('the pack counts stacks, never goes below nothing, and only holds real things', () => {
    const w = createWorld(1, 'normal'), p = w.players[0];
    addToPack(p, 'emberroot', 3); addToPack(p, 'demonfruit'); addToPack(p, 'no-such-thing', 5);
    expect(p.pack).toEqual({ emberroot: 3, demonfruit: 1 });
    expect(takeFromPack(p, 'emberroot', 4)).toBe(false);
    expect(takeFromPack(p, 'emberroot', 2)).toBe(true);
    expect(takeFromPack(p, 'demonfruit', 1)).toBe(true);
    expect(p.pack).toEqual({ emberroot: 1 });
    expect(packList(p.pack).map((q) => [q.def.name, q.n])).toEqual([['Ember Root', 1]]);
  });

  it('the pack is saved with you, and a save from before stage 2 gains an empty one', () => {
    const w = createWorld(4, 'normal'), p = w.players[0];
    addToPack(p, 'gravemoss', 7); w.run.gathered = 7;
    const data = JSON.parse(JSON.stringify(toSave(w)));
    const w2 = fromSave(migrate(data)!, 1)!;
    expect(w2.players[0].pack).toEqual({ gravemoss: 7 });
    expect(w2.run.gathered).toBe(7);
    // a pack that has been tampered with is cleaned, not trusted
    data.run.players[0].pack = { gravemoss: 2.9, nonsense: 4, soulwax: -1 };
    expect(fromSave(migrate(data)!, 1)!.players[0].pack).toEqual({ gravemoss: 2 });
    // version 3 (V3 stage 1) had no pack
    data.version = 3; delete data.run.players[0].pack; delete data.run.run.gathered;
    const m = migrate(data)!;
    expect(m.version).toBe(balance.SAVE.version);
    const w3 = fromSave(m, 1)!;
    expect(w3.players[0].pack).toEqual({});
    expect(w3.run.gathered).toBe(0);
    // and so does every older version, walking up through each step
    data.version = 2; delete data.run.run.areas;
    expect(fromSave(migrate(data)!, 1)!.players[0].pack).toEqual({});
  });

  it('death and the pack: Normal keeps it; Hard leaves it where you fell and the save remembers it; a new life starts empty', () => {
    const n = createWorld(5, 'normal');
    enterTower(n, 0, 0);
    addToPack(n.players[0], 'emberroot', 4);
    die(n);
    expect(n.players[0].pack).toEqual({ emberroot: 4 });

    const h = createWorld(5, 'hard'), p = h.players[0];
    enterTower(h, 0, 0);
    h.enemies = h.enemies.filter((e) => e.bossRoom); h.floor.areas = [];
    addToPack(p, 'emberroot', 4); addToPack(p, 'demonfruit', 2);
    p.y -= 200;
    const at = { x: p.x, y: p.y };
    dieThere(h); // (you wake at home, and walk back onto the floor: it lies where you fell)
    h.enemies = h.enemies.filter((e) => e.bossRoom); h.floor.areas = [];
    expect(p.pack).toEqual({});
    const bag = h.pickups.find((k) => k.kind === 'pack')!;
    expect(bag.keep).toBe(true);
    expect(bag.pack).toEqual({ emberroot: 4, demonfruit: 2 });
    expect(Math.hypot(bag.x - at.x, bag.y - at.y)).toBeLessThan(80);
    // close the browser and come back: it is still lying there
    const h2 = fromSave(migrate(JSON.parse(JSON.stringify(toSave(h))))!, 2)!;
    const bag2 = h2.pickups.find((k) => k.kind === 'pack')!;
    expect(bag2.pack).toEqual({ emberroot: 4, demonfruit: 2 });
    // it does not fade however long you take, and walking over it gives everything back
    bag.age = 9999;
    run(h, {}, 5);
    expect(bag.dead).toBe(false);
    p.x = bag.x; p.y = bag.y;
    run(h, {}, 40);
    expect(p.pack).toEqual({ emberroot: 4, demonfruit: 2 });
    expect(h.pickups.some((k) => k.kind === 'pack' && !k.dead)).toBe(false);
  });
});

describe('V3 stage 2: food, qi fruits, the belt and the workbench', () => {
  it('every recipe is made of real things, every gathered thing has a use, and everything made can be eaten', () => {
    const used = new Set<string>();
    for (const r of RECIPES.filter((q) => !q.form && !isMaterial(q.id))) { // (elder blood has its own tests; and so has a material made at the workbench, pine resin: tests/market.test.ts)
      expect(MADE[r.id], r.id).toBeTruthy();
      expect(USES[r.id], r.id).toBeTruthy();
      // (a need is a thing, or a group of things that answer it: "grain" is wheat or wild millet. A dish may take a dish: a sandwich takes bread)
      for (const [need, n] of Object.entries(r.needs)) for (const id of GROUPS[need]?.of ?? [need]) { expect(THINGS[id], `${r.id} needs ${id}`).toBeTruthy(); expect(n).toBeGreaterThan(0); expect(THINGS[id].land).toBe(MADE[r.id].land); used.add(id); }
    }
    // (since Phase 2, piece 4: a thing with no recipe is eaten as it is, or is a good a market trades: tea, river jade)
    for (const id of Object.keys(RESOURCES)) expect(used.has(id) || isMaterial(id) || !!USES[id] || !!GOODS_OF[id], `${id} is used in a recipe, is a material, is eaten or is traded`).toBe(true);
    for (const id of Object.keys(MADE)) expect(RECIPES.some((r) => r.id === id), id).toBe(true);
    for (const id of Object.values(LAND_FRUIT)) expect(USES[id].heal, 'fruit can be eaten raw').toBeGreaterThan(0);
    for (const id of Object.keys(USES)) { expect(THINGS[id], id).toBeTruthy(); expect(useText(id).length).toBeGreaterThan(5); }
    expect(missingAssets()).toEqual([]);
  });

  it('what you can eat goes onto your belt by itself; key 1 eats one; food is not wasted at full health', () => {
    const w = createWorld(2, 'normal'), p = w.players[0];
    addToPack(p, 'emberroot', 2); // not something to eat
    expect(p.belt).toEqual([null, null, null]);
    addToPack(p, 'demonfruit', 2); addToPack(p, 'emberstew', 1); addToPack(p, 'demonfruit', 1);
    expect(p.belt).toEqual(['demonfruit', 'emberstew', null]);
    // full health: nothing is eaten
    run(w, { belt: 1 });
    expect(packCount(p, 'demonfruit')).toBe(3);
    p.hp = 1;
    w.events.length = 0;
    run(w, { belt: 1 });
    expect(packCount(p, 'demonfruit')).toBe(2);
    expect(p.hp).toBeCloseTo(1 + p.maxHp * USES.demonfruit.heal!, 0);
    expect(w.events.some((e) => e.type === 'eat' && e.id === 'demonfruit')).toBe(true);
    // one bite at a time
    run(w, { belt: 2 });
    expect(packCount(p, 'emberstew')).toBe(1);
    run(w, {}, Math.ceil(BELT.cooldown * 60) + 2);
    const before = p.hp;
    run(w, { belt: 2 });
    expect(packCount(p, 'emberstew')).toBe(0);
    expect(p.hp).toBeGreaterThan(before + p.maxHp * 0.4);
    // an empty place, or a place with none left, does nothing
    run(w, {}, 100);
    run(w, { belt: 2 }); run(w, { belt: 3 });
    expect(p.belt[1]).toBe('emberstew');
    // moving things about: never in two places at once, and only things you can eat
    setBelt(p, 2, 'demonfruit');
    expect(p.belt).toEqual([null, 'emberstew', 'demonfruit']);
    setBelt(p, 0, 'emberroot');
    expect(p.belt[0]).toBe(null);
    // no eating with a menu open
    open(w, 'shop'); p.hp = 1;
    run(w, { belt: 3 });
    expect(packCount(p, 'demonfruit')).toBe(2);
  });

  it('qi fruits: one refills your qi and hits harder, one is fast, one is tough, each for a while', () => {
    const w = createWorld(2, 'normal'), p = w.players[0];
    enterTower(w, 0, 0);
    w.enemies = []; w.floor.areas = [];
    p.weapon = makeGear(w.nextId++, 'bow', 2, new Rng(5));
    const size = effectiveStats(p.weapon).magSize;
    p.weapon.mag = 0; p.weapon.reserve = 0;
    addToPack(p, 'brimfruit'); addToPack(p, 'hornfruit'); addToPack(p, 'ashfruit');
    expect(p.belt).toEqual(['brimfruit', 'hornfruit', 'ashfruit']);
    const dummy = () => { const e = spawnEnemy(w, 'brute', p.x + 60, p.y, 1); e.hp = e.maxHp = 1e6; return e; };
    const hit = () => { const e = dummy(); let min = 1e9; for (let i = 0; i < 40; i++) min = Math.min(min, hurtEnemy(w, e, 100, p)); e.dead = true; return min; };
    const plain = hit();
    run(w, { belt: 1 });
    expect(p.weapon.mag).toBe(size);
    expect(p.weapon.reserve).toBe(size);
    expect(p.buffs.might).toBeGreaterThan(44);
    expect(hit()).toBe(Math.round(plain * (1 + BUFFS.might.amount)));
    // iron skin
    run(w, {}, 90); run(w, { belt: 3 });
    expect(p.buffs.guard).toBeGreaterThan(44);
    p.invuln = 0; const hp = p.hp;
    damagePlayer(w, p, 100);
    expect(hp - p.hp).toBe(Math.round(100 * (1 - wornStats(p).armor / 100) * (1 - BUFFS.guard.amount)));
    // swiftness
    const walk = () => { const x = p.x; run(w, { moveX: 1 }, 20); return p.x - x; };
    p.x = w.floor.spawn.x; p.y = w.floor.spawn.y;
    const slow = walk();
    p.x = w.floor.spawn.x; p.y = w.floor.spawn.y;
    run(w, {}, 90); run(w, { belt: 2 });
    expect(p.buffs.swift).toBeGreaterThan(44);
    p.x = w.floor.spawn.x;
    expect(walk()).toBeGreaterThan(slow * 1.1);
    // and they wear off
    run(w, {}, 46 * 60);
    expect(p.buffs).toEqual({ might: 0, swift: 0, guard: 0 });
    expect(hit()).toBe(plain);
  });

  it('the workbench stands in the town and turns what you gathered into food and qi fruits', () => {
    const w = createWorld(6, 'normal'), p = w.players[0];
    open(w, 'workbench');
    expect(p.menu?.kind).toBe('craft');
    // nothing to make it with
    act(w, { type: 'craft', id: 'emberstew' });
    expect(packCount(p, 'emberstew')).toBe(0);
    addToPack(p, 'demonfruit', 3); addToPack(p, 'emberroot', 1); addToPack(p, 'brimstone', 2);
    expect(canCraft(p, RECIPES.find((r) => r.id === 'emberstew')!)).toBe(true);
    act(w, { type: 'craft', id: 'emberstew' });
    expect(p.pack).toEqual({ demonfruit: 1, brimstone: 2, emberstew: 1 });
    act(w, { type: 'craft', id: 'emberstew' }); // the root is used up
    expect(packCount(p, 'emberstew')).toBe(1);
    act(w, { type: 'craft', id: 'brimfruit' });
    expect(p.pack).toEqual({ emberstew: 1, brimfruit: 1 });
    expect(p.belt).toEqual(['demonfruit', 'emberstew', 'brimfruit']);
    act(w, { type: 'craft', id: 'not-a-recipe' });
    // only at the workbench
    act(w, { type: 'closeMenu' });
    addToPack(p, 'gravepear', 2); addToPack(p, 'gravemoss', 1);
    open(w, 'shop');
    act(w, { type: 'craft', id: 'mosspie' });
    expect(packCount(p, 'mosspie')).toBe(0);
  });

  it('the belt is saved with you, made things too, and a tampered belt is cleaned', () => {
    const w = createWorld(4, 'normal'), p = w.players[0];
    addToPack(p, 'mooncake', 2); addToPack(p, 'starplum', 1);
    const data = JSON.parse(JSON.stringify(toSave(w)));
    const w2 = fromSave(migrate(data)!, 1)!;
    expect(w2.players[0].pack).toEqual({ mooncake: 2, starplum: 1 });
    expect(w2.players[0].belt).toEqual(['mooncake', 'starplum', null]);
    data.run.players[0].belt = ['emberroot', 'mooncake', 'mooncake', 'starplum'];
    expect(fromSave(migrate(data)!, 1)!.players[0].belt).toEqual([null, 'mooncake', null]);
    delete data.run.players[0].belt;
    expect(fromSave(migrate(data)!, 1)!.players[0].belt).toEqual([null, null, null]);
  });
});

describe('V3 stage 2: the way back down', () => {
  it('the arrival pad leads to the floor below: its guardian and gathering are back, its chests are not', () => {
    const w = createWorld(3, 'normal'), p = w.players[0];
    enterTower(w, 0, 0);
    expect(w.run.reach).toMatchObject({ segment: 0, floor: 0 });
    expect(canGoDown(w)).toBe(false);
    const pad0 = w.floor.props.find((q) => q.kind === 'arrival')!;
    p.x = pad0.x; p.y = pad0.y - 20;
    expect(interactTarget(w, p)?.prop?.kind).not.toBe('arrival'); // (not until you have stepped away from it)
    const chests0 = w.floor.props.filter((q) => q.kind === 'chest').length;
    expect(chests0).toBeGreaterThan(0);
    expect(w.floor.props.filter((q) => q.kind === 'chest').every((q) => !q.open)).toBe(true);
    enterTower(w, 0, 1);
    expect(w.run.reach).toMatchObject({ segment: 0, floor: 1 });
    expect(w.floor.again).toBeFalsy();
    // the pad you arrive on does nothing until you have stepped away from it (so E at a portal cannot bounce you back)
    const pad = w.floor.props.find((q) => q.kind === 'arrival')!;
    run(w, { interact: true }, 3);
    expect(w.loc).toEqual({ kind: 'tower', segment: 0, floor: 1 });
    w.enemies = []; w.floor.areas = [];
    const back = { x: p.x, y: p.y };
    p.y -= 200; run(w, {}, 2); p.x = back.x; p.y = back.y;
    expect(pad.open).toBe(true);
    // then it offers the way down by name
    const t = interactTarget(w, p)!;
    expect(t.prop).toBe(pad);
    expect(t.label).toContain(segmentAt(w.run, 0).floors[0].title);
    addToPack(p, 'emberroot', 2);
    // E opens the way back: down a floor, or out to the overworld
    run(w, { interact: true });
    expect(w.loc).toEqual({ kind: 'tower', segment: 0, floor: 1 });
    expect(p.menu?.kind).toBe('way');
    act(w, { type: 'leave', to: 'down' });
    expect(p.menu).toBe(null);
    expect(w.loc).toEqual({ kind: 'tower', segment: 0, floor: 0 });
    expect(w.run.reach).toMatchObject({ segment: 0, floor: 1 });
    expect(w.floor.again).toBe(true);
    expect(Math.hypot(p.x - w.floor.spawn.x, p.y - w.floor.spawn.y)).toBeLessThan(30);
    expect(w.enemies.some((e) => e.bossRoom && ENEMIES[e.type].boss)).toBe(true);
    expect(w.floor.props.filter((q) => q.kind === 'node').length).toBeGreaterThan(8);
    expect(w.floor.props.filter((q) => q.kind === 'node').every((q) => !q.open)).toBe(true);
    const chests = w.floor.props.filter((q) => q.kind === 'chest');
    expect(chests.length).toBe(chests0);
    expect(chests.every((q) => q.open && !q.locked)).toBe(true);
    const c = chests[0], n = w.pickups.length;
    p.x = c.x; p.y = c.y + 30;
    run(w, { interact: true });
    expect(w.pickups.length).toBe(n);
    expect(p.pack).toEqual({ emberroot: 2 });
    // saved and loaded part way: still a floor you have cleared before
    const w2 = fromSave(migrate(JSON.parse(JSON.stringify(toSave(w))))!, 2)!;
    expect(w2.floor.again).toBe(true);
    expect(w2.run.reach).toMatchObject({ segment: 0, floor: 1 });
    // climbing back up: the next floor is the one you had reached, so it is as it was (chests and all)
    enterTower(w, 0, 1);
    expect(w.floor.again).toBeFalsy();
    expect(w.floor.props.filter((q) => q.kind === 'chest').some((q) => !q.open)).toBe(true);
    // home again, and the next climb starts fresh
    act(w, { type: 'closeMenu' });
    enterTower(w, 0, 2); enterTower(w, 1, 0);
    expect(w.run.reach).toMatchObject({ segment: 1, floor: 0 });
    expect(w.floor.again).toBeFalsy();
  });

  it('"at the entry to any floor you can go to the floor below or the overworld": out of a land part way, no time passes, and the tower gate leads back to the floor you reached (owner, 2026-12-22, archive N100)', () => {
    const w = createWorld(3, 'normal'), p = w.players[0];
    const year = w.run.year;
    const atPad = () => { const pad = w.floor.props.find((q) => q.kind === 'arrival')!; w.enemies = []; w.floor.areas = []; p.y -= 200; run(w, {}, 2); p.x = pad.x; p.y = pad.y - 20; return pad; };
    // the first floor of a land: nothing lies below, but the way out is there
    enterTower(w, 0, 0);
    const pad0 = atPad();
    expect(pad0.open).toBe(true);
    expect(interactTarget(w, p)?.prop).toBe(pad0);
    expect(interactTarget(w, p)?.label).toContain('OVERWORLD');
    expect(interactTarget(w, p)?.label).not.toContain('DOWN');
    run(w, { interact: true });
    expect(p.menu?.kind).toBe('way');
    act(w, { type: 'leave', to: 'down' }); // (refused: still here)
    expect(w.loc).toEqual({ kind: 'tower', segment: 0, floor: 0 });
    act(w, { type: 'leave', to: 'town' });
    expect(w.loc.kind).toBe('overworld');
    expect(w.run.year).toBe(year);
    expect(w.run.segmentsCleared).toBe(0);
    expect(gateFloor(w.run, 0)).toBe(0);
    // two floors up, then out: how far you got is kept, in the overworld and through a save
    enterTower(w, 0, 1); enterTower(w, 0, 2);
    const pad = atPad();
    expect(interactTarget(w, p)?.label).toContain('DOWN');
    expect(interactTarget(w, p)?.label).toContain('OVERWORLD');
    run(w, { interact: true });
    act(w, { type: 'leave', to: 'town' });
    expect(pad.open).toBe(true);
    expect(w.loc.kind).toBe('overworld');
    expect(w.run.reach).toMatchObject({ segment: 0, floor: 2 });
    expect(w.run.year).toBe(year);
    expect(p.hp).toBeGreaterThan(0);
    const w2 = fromSave(migrate(JSON.parse(JSON.stringify(toSave(w))))!, 2)!;
    expect(w2.loc.kind).toBe('overworld');
    expect(w2.run.reach).toMatchObject({ segment: 0, floor: 2 });
    // the gate says where it leads, and takes you there: the floor you reached, as a floor you arrive on (not one walked back down to)
    expect(gateFloor(w.run, 0)).toBe(2);
    expect(gateFloor(w.run, 1)).toBe(0);
    const gate = open(w, 'towerGate');
    expect(p.menu?.kind).toBe('tower');
    p.menu = null; p.x = gate.x; p.y = gate.y + TILE;
    expect(interactTarget(w, p)?.label).toContain('return to the TOWER');
    open(w, 'towerGate');
    act(w, { type: 'enterTower' });
    expect(w.loc).toEqual({ kind: 'tower', segment: 0, floor: 2 });
    expect(w.floor.again).toBeFalsy();
    expect(w.run.reach).toMatchObject({ segment: 0, floor: 2 });
    // the action is only for the pad's menu, and only inside the tower
    p.menu = null;
    act(w, { type: 'leave', to: 'town' });
    expect(w.loc.kind).toBe('tower');
  });

  it('leaving a floor and coming back does not fill its chests again: what you opened stays open, out and back or down and back up', () => {
    const w = createWorld(3, 'normal'), p = w.players[0];
    enterTower(w, 0, 0); enterTower(w, 0, 1);
    const chests = () => w.floor.props.filter((q) => q.kind === 'chest');
    expect(chests().length).toBeGreaterThan(1);
    // open one for real, then walk out by the pad
    const c = chests()[0], spot = { x: c.x, y: c.y };
    c.locked = false; w.enemies = []; w.floor.areas = [];
    p.x = c.x; p.y = c.y + 30;
    run(w, { interact: true });
    expect(c.open).toBe(true);
    const pad = w.floor.props.find((q) => q.kind === 'arrival')!;
    p.x = pad.x; p.y = pad.y - 20; run(w, {}, 2);
    expect(pad.open).toBe(true);
    run(w, { interact: true });
    act(w, { type: 'leave', to: 'town' });
    expect(w.run.reach?.taken?.chests.length).toBe(1);
    // through a save, and back by the gate
    const w2 = fromSave(migrate(JSON.parse(JSON.stringify(toSave(w))))!, 2)!;
    expect(w2.run.reach?.taken?.chests.length).toBe(1);
    open(w, 'towerGate');
    act(w, { type: 'enterTower' });
    expect(w.loc).toEqual({ kind: 'tower', segment: 0, floor: 1 });
    const same = (q: { x: number; y: number }) => Math.abs(q.x - spot.x) < 1 && Math.abs(q.y - spot.y) < 1;
    expect(chests().filter((q) => q.open).length).toBe(1);
    expect(chests().find(same)!.open).toBe(true);
    // its monsters are not back yet: the ones beaten come back over REFILL.days (src/sim/refill.ts)
    expect(w.floor.again).toBeFalsy();
    expect(w.enemies.length).toBe(0);
    // down a floor and up again by its portal: the same
    goDown(w);
    expect(w.floor.again).toBe(true);
    enterTower(w, 0, 1);
    expect(chests().filter((q) => q.open).length).toBe(1);
    expect(chests().find(same)!.open).toBe(true);
    // a higher floor is a new floor: nothing of it is taken yet
    enterTower(w, 0, 2);
    expect(w.run.reach).toMatchObject({ segment: 0, floor: 2 });
    expect(chests().every((q) => !q.open)).toBe(true);
    // a broken note in a save is dropped
    const data = JSON.parse(JSON.stringify(toSave(w)));
    data.run.run.reach.taken = { chests: 'all', rooms: 7 };
    expect(fromSave(migrate(data)!, 1)!.run.reach).toMatchObject({ segment: 0, floor: 2 });
  });

  it('a land that is finished forgets the climb: the next land starts at its first floor (and no year passes for it: owner, archive N114)', () => {
    const w = createWorld(3, 'normal');
    const year = w.run.year;
    clearSegment(w, 0);
    expect(w.loc.kind).toBe('overworld');
    expect(w.run.segmentsCleared).toBe(1);
    expect(w.run.reach).toBe(null);
    expect(w.run.year).toBe(year);
    expect(gateFloor(w.run, 1)).toBe(0);
    open(w, 'towerGate');
    act(w, { type: 'enterTower' });
    expect(w.loc).toEqual({ kind: 'tower', segment: 1, floor: 0 });
  });

  it('a save from before the way down loads, and a broken note of how far you got is forgotten', () => {
    const w = createWorld(3, 'normal');
    enterTower(w, 0, 2);
    const data = JSON.parse(JSON.stringify(toSave(w)));
    delete data.run.run.reach;
    const w2 = fromSave(migrate(data)!, 1)!;
    expect(w2.run.reach).toMatchObject({ segment: 0, floor: 2 });
    expect(w2.floor.again).toBeFalsy();
    data.run.run.reach = { segment: 'x', floor: 99 };
    expect(fromSave(migrate(data)!, 1)!.run.reach).toMatchObject({ segment: 0, floor: 2 });
  });
});

describe('V3 stage 2: monster blood and the true monster', () => {
  const lone = (seed = 3) => { const w = createWorld(seed, 'normal'); return { w, p: w.players[0] }; };
  /** drink a land's potions straight from the pack */
  const drinkAll = (w: World, p: World['players'][0], theme: string, upTo = bloodCount(theme)) => { for (let i = 0; i < upTo; i++) drinkBlood(w, p, bloodId(theme, i)); };

  it('every guardian has a potion; a land\'s first gives far less than its last; the shares add up to the whole', () => {
    for (const sg of SEGMENTS) {
      expect(FORMS[sg.theme], sg.theme).toBeTruthy();
      expect(bloodCount(sg.theme)).toBe(sg.floors.length);
      let sum = 0;
      sg.floors.forEach((_f, i) => { expect(BLOODS[bloodId(sg.theme, i)]).toBeTruthy(); expect(THINGS[bloodId(sg.theme, i)].kind).toBe('blood'); expect(useText(bloodId(sg.theme, i))).toContain('for good'); sum += bloodShare(sg.theme, i); });
      expect(sum).toBeCloseTo(1, 6);
      expect(bloodShare(sg.theme, sg.floors.length - 1)).toBeGreaterThan(bloodShare(sg.theme, 0) * 10);
    }
    expect(missingAssets()).toEqual([]);
  });

  it('a guardian leaves its floor\'s blood; drinking it is for good, once, and makes you hit that kind harder', () => {
    const { w, p } = lone();
    enterTower(w, 0, 1);
    const theme = w.floor.def.theme, id = bloodId(theme, 1);
    clearFloor(w);
    const pk = w.pickups.find((k) => k.res === id)!;
    expect(pk.keep).toBe(true);
    pk.age = 9999; run(w, {}, 3);
    expect(pk.dead).toBe(false); // it waits for you
    p.x = pk.x; p.y = pk.y; run(w, {}, 30);
    expect(packCount(p, id)).toBe(1);
    expect(p.belt).toContain(id);
    const before = bloodDamage(p, theme);
    expect(before).toBe(1);
    run(w, { belt: p.belt.indexOf(id) + 1 });
    expect(p.blood[theme]).toEqual([1]);
    expect(packCount(p, id)).toBe(0);
    expect(p.belt).not.toContain(id);
    expect(p.form).toBe(null);
    const share = bloodShare(theme, 1);
    expect(bloodDamage(p, theme)).toBeCloseTo(1 + BLOOD.all * share + BLOOD.kind * share, 6);
    expect(bloodDamage(p, 'overworld')).toBeCloseTo(1 + BLOOD.all * share, 6);
    // a second one cannot be drunk, and the guardian does not leave another
    addToPack(p, id); setBelt(p, 0, id);
    run(w, {}, 120); run(w, { belt: 1 });
    expect(packCount(p, id)).toBe(1);
    takeFromPack(p, id);
    leaveTower(w); passTime(w, REFILL.days); // (a guardian that fell is back a month after you left: src/sim/refill.ts)
    enterTower(w, 0, 1); clearFloor(w);
    expect(w.pickups.some((k) => k.res === id)).toBe(false);
    // the real thing: a hit on this land's kind is that much bigger
    const e = spawnEnemy(w, 'brute', p.x + 60, p.y, 1); e.hp = e.maxHp = 1e6;
    let min = 1e9; for (let i = 0; i < 40; i++) min = Math.min(min, hurtEnemy(w, e, 1000, p));
    expect(min).toBe(Math.round(1000 * bloodDamage(p, theme)));
  });

  it('the whole of a land\'s blood, in any order, makes you its true monster: one at a time', () => {
    const { w, p } = lone();
    const n = bloodCount('demons');
    for (const i of [n - 1, 0, 2]) drinkBlood(w, p, bloodId('demons', i));
    expect(p.form).toBe(null);
    w.events.length = 0;
    for (let i = 0; i < n; i++) drinkBlood(w, p, bloodId('demons', i));
    expect(hasAllBlood(p, 'demons')).toBe(true);
    expect(p.form).toBe('demons');
    expect(w.events.some((e) => e.type === 'trueMonster' && e.theme === 'demons')).toBe(true);
    // better stats, always on; a smaller bonus against its own kind; nothing more against the rest
    expect(bloodDamage(p, 'undead')).toBeCloseTo(1 + FORMS.demons.damage!, 6);
    expect(bloodDamage(p, 'demons')).toBeCloseTo(1 + FORMS.demons.damage! + BLOOD.trueKind, 6);
    // the drawback: healing works less
    p.hp = 1; healPlayer(p, 40);
    expect(p.hp).toBeCloseTo(1 + 40 * 0.75, 6);
    // a second land's blood ends the first (owner, 2026-12-19): you become what you drank
    drinkAll(w, p, 'undead');
    expect(p.form).toBe('undead');
    expect(p.blood).toEqual({ undead: [0, 1, 2, 3].slice(0, bloodCount('undead')) });
    // health forms change your health at once
    const b = lone(), hp = b.p.maxHp;
    drinkAll(b.w, b.p, 'spiders');
    expect(b.p.maxHp).toBe(Math.round(hp * 0.9));
    const c = lone();
    drinkAll(c.w, c.p, 'undead');
    expect(c.p.maxHp).toBe(Math.round(hp * 1.15));
  });

  it('V transforms you for a few seconds, then it must rest', () => {
    const { w, p } = lone();
    run(w, { form: true });
    expect(p.formT).toBe(0); // not a true monster: nothing happens
    drinkAll(w, p, 'spire');
    w.events.length = 0;
    run(w, { form: true });
    expect(inForm(p, 'spire')).toBe(true);
    expect(w.events.some((e) => e.type === 'form')).toBe(true);
    run(w, {}, Math.round((BLOOD.formTime - 1) * 60));
    expect(inForm(p)).toBe(true);
    run(w, {}, 90);
    expect(inForm(p)).toBe(false);
    run(w, { form: true });
    expect(inForm(p)).toBe(false); // resting
    run(w, {}, Math.round(BLOOD.formCooldown * 60));
    run(w, { form: true });
    expect(inForm(p)).toBe(true);
  });

  it('each form does what it says', () => {
    const on = (theme: string) => { const { w, p } = lone(); enterTower(w, 0, 0); w.enemies = []; w.floor.areas = []; drinkAll(w, p, theme); run(w, { form: true }); expect(inForm(p, theme)).toBe(true); return { w, p }; };
    const dummy = (w: World, x: number, y: number) => { const e = spawnEnemy(w, 'brute', x, y, 1); e.hp = e.maxHp = 1e6; e.state = 'idle'; return e; };
    { // demon: hits set enemies alight, and the fire keeps hurting
      const { w, p } = on('demons'), e = dummy(w, p.x + 300, p.y);
      hurtEnemy(w, e, 1000, p);
      expect(e.burnT).toBeGreaterThan(0);
      const hp = e.hp;
      run(w, {}, Math.round(FORM_POWER.burnTime * 60) + 40);
      expect(hp - e.hp).toBeGreaterThan(1000 * FORM_POWER.burnFraction * 0.8);
      expect(e.burnT).toBeLessThanOrEqual(0);
    }
    { // undead: hits heal, and nothing can bring you below 1
      const { w, p } = on('undead'), e = dummy(w, p.x + 300, p.y);
      p.hp = 10; hurtEnemy(w, e, 100, p);
      expect(p.hp).toBeCloseTo(10 + p.maxHp * FORM_POWER.stealOfMax, 6);
      p.invuln = 0; damagePlayer(w, p, 99999);
      expect(p.hp).toBe(1);
      expect(p.dead).toBe(false);
    }
    { // orc: blows and kicks land twice as hard (and 15% more at all times)
      const a = lone(); enterTower(a.w, 0, 0); a.w.enemies = []; a.w.floor.areas = [];
      const kick = (w: World, p: World['players'][0]) => { const e = dummy(w, p.x, p.y - 30); let min = 1e9; for (let i = 0; i < 30; i++) { e.hp = 1e6; e.x = p.x; e.y = p.y - 30; e.stunT = 0; p.kickCd = 0; run(w, { kick: true }); if (e.hp < 1e6) min = Math.min(min, 1e6 - e.hp); } e.dead = true; return min; };
      const plain = kick(a.w, a.p);
      const { w, p } = on('swamp');
      expect(kick(w, p) / plain).toBeCloseTo(1.15 * FORM_POWER.melee, 0);
    }
    { // spider: faster, and the webs it leaves slow enemies
      const { w, p } = on('spiders');
      const x0 = p.x; run(w, { moveX: 1 }, 20);
      expect(w.floor.webs.length).toBeGreaterThan(0);
      const fast = p.x - x0;
      const b = lone(); enterTower(b.w, 0, 0); b.w.enemies = []; b.w.floor.areas = [];
      const y0 = b.p.x; run(b.w, { moveX: 1 }, 20);
      expect(fast).toBeGreaterThan((b.p.x - y0) * 1.5);
      const e = dummy(w, w.floor.webs[0].x, w.floor.webs[0].y);
      run(w);
      expect(e.webbed).toBe(true);
      run(w, {}, Math.round((BLOOD.formTime + FORM_POWER.webLife) * 60) + 30);
      expect(e.webbed).toBe(false);
      expect(w.floor.webs.length).toBe(0);
    }
    { // magical: shots cost no qi and go through more enemies
      const { w, p } = on('spire');
      p.weapon = makeGear(w.nextId++, 'bow', 2, new Rng(5));
      const mag = p.weapon.mag;
      w.projectiles = [];
      run(w, { fire: true, aimX: p.x, aimY: p.y - 200 }, 3);
      expect(w.projectiles.length).toBeGreaterThan(0);
      expect(p.weapon.mag).toBe(mag);
      expect(w.projectiles[0].pierce).toBe(effectiveStats(p.weapon).pierce + FORM_POWER.pierce);
    }
  });

  it('a floor you walk back down to is stronger, and its guardian\'s loot may be a tier better', () => {
    const { w } = lone();
    enterTower(w, 0, 0);
    const boss = w.enemies.find((e) => e.bossRoom && ENEMIES[e.type].boss)!;
    const hp = boss.maxHp, dmg = enemyDamageMult(boss);
    enterTower(w, 0, 1);
    goDown(w);
    const again = w.enemies.find((e) => e.bossRoom && ENEMIES[e.type].boss)!;
    expect(w.floor.again).toBe(true);
    expect(again.maxHp).toBe(Math.round(hp * AWAKENED.hp));
    expect(enemyDamageMult(again)).toBeCloseTo(dmg * AWAKENED.damage, 6);
    for (const e of w.enemies.slice(0, 20)) expect(e.mods.damage).toBe(AWAKENED.damage);
  });

  it('blood and the true monster are saved with you; nonsense in a save is dropped', () => {
    const { w, p } = lone();
    drinkAll(w, p, 'swamp');
    addToPack(p, bloodId('undead', 0));
    const data = JSON.parse(JSON.stringify(toSave(w)));
    const q = fromSave(migrate(data)!, 1)!.players[0];
    expect(q.form).toBe('swamp');
    expect(q.blood).toEqual({ swamp: [0, 1, 2, 3] });
    expect(packCount(q, bloodId('undead', 0))).toBe(1);
    data.run.players[0].blood = { swamp: [0, 0, 9, 'x'], nowhere: [1] };
    const r = fromSave(migrate(data)!, 1)!.players[0];
    expect(r.blood).toEqual({ swamp: [0] });
    expect(r.form).toBe(null); // not the whole set: not a true monster
    delete data.run.players[0].blood; delete data.run.players[0].form;
    const s = fromSave(migrate(data)!, 1)!.players[0];
    expect(s.blood).toEqual({});
    expect(s.form).toBe(null);
  });
});

describe('one kind of blood at a time: a new kind ends the old, and asks first (owner, 2026-12-19)', () => {
  const lone = () => { const w = createWorld(31, 'normal'); return { w, p: w.players[0] }; };

  it('a potion of another land asks first, and the same key again drinks it', () => {
    const { w, p } = lone();
    for (let i = 0; i < bloodCount('demons'); i++) drinkBlood(w, p, bloodId('demons', i));
    drinkBlood(w, p, blood2Id('demons', 0));
    expect(p.form).toBe('demons');
    const id = bloodId('undead', 0);
    addToPack(p, id); p.belt = [id, null, null]; p.beltCd = 0; w.events.length = 0;
    useBelt(w, p, 0);
    // asked, nothing drunk, nothing lost
    expect(w.events.some((e) => e.type === 'bloodAsk' && e.id === id && e.lost.join() === 'demons')).toBe(true);
    expect(packCount(p, id)).toBe(1);
    expect(p.form).toBe('demons');
    expect(p.blood.undead).toBeUndefined();
    p.beltCd = 0; useBelt(w, p, 0);
    expect(packCount(p, id)).toBe(0);
    expect(p.blood).toEqual({ undead: [0] });
    expect(p.blood2).toEqual({});
    expect(p.form).toBe(null);
    expect(bloodDamage(p, 'demons')).toBeCloseTo(bloodDamage(p, 'spire'), 6); // nothing of the demon is left
    // more of the new kind does not ask again
    const next = bloodId('undead', 1);
    addToPack(p, next); p.belt = [next, null, null]; p.beltCd = 0; w.events.length = 0;
    useBelt(w, p, 0);
    expect(w.events.some((e) => e.type === 'bloodAsk')).toBe(false);
    expect(p.blood).toEqual({ undead: [0, 1] });
  });

  it('the question lapses: wait too long and it asks again', () => {
    const { w, p } = lone();
    drinkBlood(w, p, bloodId('demons', 0));
    const id = bloodId('swamp', 0);
    addToPack(p, id); p.belt = [id, null, null]; p.beltCd = 0;
    useBelt(w, p, 0);
    run(w, {}, (BLOOD.askTime + 1) * 60);
    w.events.length = 0; p.beltCd = 0;
    useBelt(w, p, 0);
    expect(w.events.some((e) => e.type === 'bloodAsk')).toBe(true);
    expect(p.blood).toEqual({ demons: [0] });
  });

  it('the blood you gave up can be drunk again from the start', () => {
    const { w, p } = lone();
    drinkBlood(w, p, bloodId('demons', 0)); drinkBlood(w, p, bloodId('demons', 1));
    drinkBlood(w, p, bloodId('swamp', 0));
    expect(p.blood).toEqual({ swamp: [0] });
    expect(wantsBlood(p, bloodId('demons', 0))).toBe(true);
  });
});

describe('puzzle rooms: a puzzle, a warden and a better chest on some tower floors (owner, 2026-12-19)', () => {
  /** a world standing on a floor whose puzzle room has this puzzle */
  const sealed = (kind: string, from = 1): World => {
    for (let seed = from; seed < from + 60; seed++) {
      const w = createWorld(seed, 'normal');
      for (let s = 0; s < w.run.order.length; s++) for (let fl = 0; fl < segmentAt(w.run, s).floors.length; fl++) {
        enterTower(w, s, fl);
        if (trialOf(w.floor)?.trial?.kind === kind) { w.enemies = w.enemies.filter((e) => e.bossRoom); return w; }
      }
    }
    throw new Error(`no ${kind} chamber found`);
  };
  const reach = (w: World) => {
    const f = w.floor, seen = new Uint8Array(f.w * f.h);
    let q = [Math.floor(f.spawn.x / TILE) + Math.floor(f.spawn.y / TILE) * f.w];
    seen[q[0]] = 1;
    while (q.length) {
      const next: number[] = [];
      for (const i of q) for (const d of [1, -1, f.w, -f.w]) { const n = i + d; if (!seen[n] && tileHeight(tileAt(f, n % f.w, Math.floor(n / f.w))) === 0) { seen[n] = 1; next.push(n); } }
      q = next;
    }
    return (x: number, y: number) => seen[Math.floor(x / TILE) + Math.floor(y / TILE) * f.w] === 1;
  };
  const prop = (w: World, id: number) => w.floor.props.find((q) => q.id === id)!;
  /** stand just below a prop and press E */
  const use = (w: World, id: number) => { const p = w.players[0], q = prop(w, id); p.x = q.x; p.y = q.y + TILE; run(w, { interact: true }); };

  it('about one floor in three hides one, with all four puzzles turning up; it is shut, off the roads, and its pieces can be walked to', { timeout: FLOOR_TEST_TIME }, () => {
    let floors = 0, found = 0;
    const kinds = new Set<string>(), styles = new Set<string>(), lands = new Set<string>();
    for (let seed = 1; seed <= 14; seed++) {
      const w = createWorld(seed, 'normal');
      for (let s = 0; s < w.run.order.length; s++) for (let fl = 0; fl < segmentAt(w.run, s).floors.length; fl++) {
        enterTower(w, s, fl);
        const f = w.floor, a = trialOf(f), tag = `seed ${seed} ${s}/${fl} ${f.def.title}`;
        if (f.def.final) { expect(a, tag).toBeUndefined(); expect(f.def.trial, tag).toBe(0); continue; }
        floors++;
        if (!f.def.trial) { expect(a, tag).toBeUndefined(); continue; }
        // a floor that is meant to have one always finds somewhere to put it
        expect(a, tag).toBeTruthy();
        found++;
        const t = a!.trial!;
        kinds.add(t.kind); styles.add(f.def.shape === 'rooms' ? 'rooms' : 'natural'); lands.add(f.def.theme);
        expect(a!.hidden, tag).toBe(true);
        expect(t.solved, tag).toBe(false);
        expect(questAreas(f), tag).not.toContain(a);
        for (const b of f.areas) if (b !== a) expect(a!.tx + a!.w <= b.tx || b.tx + b.w <= a!.tx || a!.ty + a!.h <= b.ty || b.ty + b.h <= a!.ty, tag).toBe(true);
        // the door is shut, nobody is inside yet, and its chest is sealed
        expect(a!.door.length, tag).toBe(3);
        for (const i of a!.door) expect(f.tiles[i], tag).toBe(T_SOLID);
        expect(w.enemies.some((e) => e.area === a!.id), tag).toBe(false);
        const chest = prop(w, a!.chests[0]);
        expect(chest.locked && chest.grand, tag).toBe(true);
        const at = reach(w);
        expect(at(chest.x, chest.y + TILE), `${tag} the chest is behind the door`).toBe(false);
        // you can walk up to the door, and to every piece of the puzzle
        const d = a!.door[1];
        expect(at(((d % f.w) + 0.5) * TILE, (Math.floor(d / f.w) + 1.5) * TILE), `${tag} door`).toBe(true);
        const beside = (q: { x: number; y: number }) => [[TILE, 0], [-TILE, 0], [0, TILE], [0, -TILE]].some(([dx, dy]) => at(q.x + dx, q.y + dy));
        if (t.kind === 'braziers') {
          expect(t.pieces.length, tag).toBe(TRIAL.braziers);
          for (const id of t.pieces) { const q = prop(w, id); expect(q.kind, tag).toBe('brazier'); expect(q.open, tag).toBe(false); expect(beside(q), `${tag} brazier`).toBe(true); expect(tileAt(f, Math.floor(q.x / TILE), Math.floor(q.y / TILE)), tag).toBe(T_SOLID); }
        } else if (t.kind === 'chimes') {
          expect(t.pieces.length, tag).toBe(4);
          expect(t.seq.length, tag).toBe(TRIAL.chimeNotes);
          for (let i = 1; i < t.seq.length; i++) expect(t.seq[i], tag).not.toBe(t.seq[i - 1]);
          for (const id of t.pieces) expect(beside(prop(w, id)), `${tag} chime`).toBe(true);
        } else if (t.kind === 'runes') {
          expect(t.pieces.length, tag).toBe(9);
          expect(t.pieces.every((id) => prop(w, id).open), `${tag} runes start scrambled`).toBe(false);
          for (const id of t.pieces) expect(at(prop(w, id).x, prop(w, id).y), `${tag} rune`).toBe(true);
        } else {
          expect(prop(w, t.stone).kind, tag).toBe('stone');
          expect(prop(w, t.plate).kind, tag).toBe('plate');
          expect(t.ice.length, tag).toBe(43); // 45 polished tiles less the two pillars
          for (const i of t.ice) if (i !== t.stoneAt) expect(at(((i % f.w) + 0.5) * TILE, (Math.floor(i / f.w) + 0.5) * TILE), `${tag} polished floor`).toBe(true);
        }
      }
    }
    expect(found / floors).toBeGreaterThan(0.2);
    expect(found / floors).toBeLessThan(0.47);
    expect([...kinds].sort()).toEqual(['braziers', 'chimes', 'runes', 'stone']);
    expect([...styles].sort()).toEqual(['natural', 'rooms']);
    expect(lands.size).toBe(5);
    for (const land of lands) expect(LAND_AREAS[land].trial.name, land).toBeTruthy();
  });

  it('braziers: light them all and the seal breaks; the warden wakes, and when it falls the chest opens with something the floor cannot drop', () => {
    const w = sealed('braziers'), p = w.players[0], f = w.floor, a = trialOf(f)!, t = a.trial!;
    expect(areaHint(w, a)).toContain('braziers');
    const q0 = prop(w, t.pieces[0]);
    p.x = q0.x; p.y = q0.y + TILE;
    expect(interactTarget(w, p)?.label).toBe('light the BRAZIER');
    w.events.length = 0;
    for (const id of t.pieces.slice(0, -1)) use(w, id);
    expect(braziersLit(f)).toEqual({ lit: TRIAL.braziers - 1, of: TRIAL.braziers });
    expect(t.solved).toBe(false);
    expect(a.state).toBe('untouched'); // (nobody has found the room yet)
    expect(w.events.filter((e) => e.type === 'puzzle' && e.what === 'brazier').length).toBe(TRIAL.braziers - 1);
    // a lit brazier offers nothing more
    p.x = q0.x; p.y = q0.y + TILE;
    expect(interactTarget(w, p)?.prop).not.toBe(q0);
    use(w, t.pieces[t.pieces.length - 1]);
    expect(t.solved).toBe(true);
    expect(w.events.some((e) => e.type === 'puzzle' && e.what === 'solved')).toBe(true);
    expect(a.state).toBe('entered'); // it goes on the map
    run(w, {}, 2);
    // the door stands open and the warden is there: one champion, far stronger than the floor's own
    expect(a.doorOpen).toBe(true);
    for (const i of a.door) expect(f.tiles[i]).toBe(T_FLOOR);
    const wardens = w.enemies.filter((e) => e.area === a.id);
    expect(wardens.length).toBe(1);
    const warden = wardens[0], level = f.def.level ?? 1;
    expect(warden.champion).toBe(true);
    expect(warden.level).toBe(level + TRIAL.warden.levels + CHAMPION.levels);
    const plain = spawnEnemy(w, warden.type, 100, 100, level);
    w.enemies = w.enemies.filter((e) => e !== plain);
    expect(warden.maxHp).toBeGreaterThan(plain.maxHp * TRIAL.warden.hp * CHAMPION.hp);
    expect(warden.mods.damage).toBeCloseTo(TRIAL.warden.damage);
    expect(areaHint(w, a)).toContain('warden');
    // the chest stays sealed until the warden falls
    const chest = prop(w, a.chests[0]);
    expect(chest.locked).toBe(true);
    const before = w.run.areas;
    killEnemy(w, warden, p);
    run(w, {}, 2);
    expect(a.state).toBe('cleared');
    expect(w.run.areas).toBe(before + 1);
    expect(chest.locked).toBe(false);
    // and what is inside may be a tier above anything this floor drops; never below a plain chest's luck
    let best = 0;
    for (let k = 0; k < 200; k++) {
      chest.open = false; w.pickups = [];
      p.x = chest.x; p.y = chest.y + TILE; run(w, { interact: true });
      const got = w.pickups.filter((q) => q.kind === 'gear' || q.kind === 'armor');
      expect(got.length).toBe(1);
      const r = (got[0].gear ?? got[0].armor)!.rarity;
      expect(r).toBeLessThanOrEqual(rarityCap(level) + TRIAL.chestCap);
      best = Math.max(best, r);
    }
    expect(best).toBe(Math.min(RARITIES.length - 1, rarityCap(level) + TRIAL.chestCap));
  });

  it('chimes: the tune plays when you come near; strike them in its order. A wrong note starts you again', () => {
    const w = sealed('chimes'), p = w.players[0], f = w.floor, a = trialOf(f)!, t = a.trial!;
    const first = prop(w, t.pieces[0]), last = prop(w, t.pieces[3]);
    // far away: silence
    p.x = f.spawn.x; p.y = f.spawn.y;
    w.events.length = 0;
    run(w, {}, 200);
    expect(w.events.some((e) => e.type === 'puzzle')).toBe(false);
    // walk up: it plays, note by note
    p.x = (first.x + last.x) / 2; p.y = first.y + TILE;
    run(w, {}, Math.ceil(TRIAL.chimeBeat * 60 * (TRIAL.chimeNotes + 2)));
    const played = w.events.filter((e) => e.type === 'puzzle' && e.what === 'chime').map((e) => (e as { n?: number }).n);
    expect(played).toEqual(t.seq);
    expect(t.showI).toBe(-1);
    p.x = first.x; p.y = first.y + TILE;
    expect(interactTarget(w, p)?.label).toBe('strike the CHIME');
    // two right, then a wrong one: back to the start, and the tune plays again
    use(w, t.pieces[t.seq[0]]); use(w, t.pieces[t.seq[1]]);
    expect(t.at).toBe(2);
    const wrong = [0, 1, 2, 3].find((i) => i !== t.seq[2])!;
    w.events.length = 0;
    use(w, t.pieces[wrong]);
    expect(t.at).toBe(0);
    expect(w.events.some((e) => e.type === 'puzzle' && e.what === 'wrong')).toBe(true);
    expect(t.showI).toBe(0);
    // the whole tune, right: the seal breaks
    for (const n of t.seq) { expect(t.solved).toBe(false); use(w, t.pieces[n]); }
    expect(t.solved).toBe(true);
    run(w, {}, 2);
    expect(a.doorOpen).toBe(true);
    expect(w.enemies.filter((e) => e.area === a.id).length).toBe(1);
    // nothing more to strike
    p.x = first.x; p.y = first.y + TILE;
    expect(interactTarget(w, p)?.prop).not.toBe(first);
  });

  it('runes: stepping on one flips it and its neighbours, once a step; light all nine and the seal breaks', () => {
    const w = sealed('runes'), p = w.players[0], f = w.floor, a = trialOf(f)!, t = a.trial!;
    const lit = () => t.pieces.map((id) => (prop(w, id).open ? 1 : 0));
    const off = { x: prop(w, t.pieces[7]).x, y: prop(w, t.pieces[7]).y + TILE * 1.5 }; // the open ground just south of the square
    const stepOn = (i: number) => { const q = prop(w, t.pieces[i]); p.x = q.x; p.y = q.y; run(w, {}, 3); p.x = off.x; p.y = off.y; run(w); };
    p.x = off.x; p.y = off.y; run(w);
    // the corner flips itself and its two neighbours, and standing on it longer changes nothing more
    const before = lit();
    stepOn(0);
    const after = lit();
    expect(after.map((v, i) => v !== before[i])).toEqual([true, true, false, true, false, false, false, false, false]);
    stepOn(0);
    expect(lit()).toEqual(before);
    // the middle flips five
    stepOn(4);
    expect(lit().filter((v, i) => v !== before[i]).length).toBe(5);
    stepOn(4);
    // an enemy walking over them does nothing
    const e = spawnEnemy(w, 'imp', prop(w, t.pieces[2]).x, prop(w, t.pieces[2]).y, 1);
    e.state = 'idle';
    run(w, {}, 3);
    expect(lit()).toEqual(before);
    w.enemies = w.enemies.filter((x) => x !== e);
    // find which tiles to press (there is always a way) and press them
    const mask = (i: number) => { const r = Math.floor(i / 3), c = i % 3; let m = 1 << i; if (r > 0) m |= 1 << (i - 3); if (r < 2) m |= 1 << (i + 3); if (c > 0) m |= 1 << (i - 1); if (c < 2) m |= 1 << (i + 1); return m; };
    const start = before.reduce<number>((m, v, i) => m | (v << i), 0);
    let presses = -1;
    for (let set = 0; set < 512 && presses < 0; set++) { let s = start; for (let i = 0; i < 9; i++) if (set & (1 << i)) s ^= mask(i); if (s === 511) presses = set; }
    expect(presses).toBeGreaterThanOrEqual(0);
    for (let i = 0; i < 9; i++) if (presses & (1 << i)) { expect(t.solved).toBe(false); stepOn(i); }
    expect(lit()).toEqual([1, 1, 1, 1, 1, 1, 1, 1, 1]);
    expect(t.solved).toBe(true);
    // once solved they stay lit, whoever walks on them
    stepOn(4);
    expect(lit()).toEqual([1, 1, 1, 1, 1, 1, 1, 1, 1]);
    expect(a.doorOpen).toBe(true);
  });

  it('stone: a kick or a push sends it sliding until something stops it; resting on the mark breaks the seal', () => {
    const w = sealed('stone'), p = w.players[0], f = w.floor, a = trialOf(f)!, t = a.trial!;
    const stone = prop(w, t.stone), plate = prop(w, t.plate);
    const tile = () => ({ x: Math.floor(stone.x / TILE) - (a.tx + 4), y: Math.floor(stone.y / TILE) - (a.ty + 11) }); // its place on the polished floor
    const settle = () => run(w, {}, 60);
    /** stand on the far side of the stone and send it the other way */
    const send = (dx: number, dy: number, kick: boolean) => {
      p.x = stone.x - dx * TILE; p.y = stone.y - dy * TILE; p.kickCd = 0;
      run(w, kick ? { kick: true, aimX: stone.x, aimY: stone.y } : { interact: true });
      settle();
    };
    expect(tile()).toEqual({ x: 2, y: 4 });
    expect(tileAt(f, Math.floor(stone.x / TILE), Math.floor(stone.y / TILE))).toBe(T_SOLID);
    p.x = stone.x; p.y = stone.y + TILE;
    expect(interactTarget(w, p)?.label).toContain('STONE');
    // a kick from the side it cannot move away from does nothing (the polished floor ends there)
    send(0, 1, true);
    expect(tile()).toEqual({ x: 2, y: 4 });
    // up: all the way to the far edge. The ground it left is open again, and where it stops is solid
    const from = { x: Math.floor(stone.x / TILE), y: Math.floor(stone.y / TILE) };
    w.events.length = 0;
    send(0, -1, true);
    expect(tile()).toEqual({ x: 2, y: 0 });
    expect(tileAt(f, from.x, from.y)).toBe(T_FLOOR);
    expect(tileAt(f, Math.floor(stone.x / TILE), Math.floor(stone.y / TILE))).toBe(T_SOLID);
    expect(w.events.some((e) => e.type === 'puzzle' && e.what === 'stone')).toBe(true);
    expect(w.events.some((e) => e.type === 'puzzle' && e.what === 'thud')).toBe(true);
    // left (a push with E this time), down until the pillar stops it, then right until the other pillar does: on the mark
    send(-1, 0, false);
    expect(tile()).toEqual({ x: 0, y: 0 });
    send(0, 1, true);
    expect(tile()).toEqual({ x: 0, y: 2 });
    expect(t.solved).toBe(false);
    send(1, 0, false);
    expect(tile()).toEqual({ x: 5, y: 2 });
    expect(plate.open).toBe(true);
    expect(t.solved).toBe(true);
    expect(a.doorOpen).toBe(true);
    // it does not move again
    send(1, 0, true);
    expect(tile()).toEqual({ x: 5, y: 2 });
  });

  it("stone: Iron Leg's longer kick moves it from further away (Fable's review of task 21, 2026-12-21)", () => {
    // a kick reaches a stone from its range + 30: 90 with plain boots, 108 with Iron Leg. So from 99 away:
    const from99 = (iron: boolean) => {
      const w = sealed('stone'), p = w.players[0], t = trialOf(w.floor)!.trial!, stone = prop(w, t.stone);
      const y0 = stone.y;
      p.boots = makeArmor(w.nextId++, 'leather', 2); p.boots.art = iron ? 'ironleg' : null;
      p.x = stone.x; p.y = stone.y + 99; p.kickCd = 0;
      run(w, { kick: true, aimX: stone.x, aimY: stone.y });
      run(w, {}, 60);
      return y0 - stone.y; // how far up it went
    };
    expect(from99(false)).toBe(0);
    expect(from99(true)).toBeGreaterThan(TILE);
  });

  it('on a floor you walk back down to, the chamber stands open and empty: no warden, no second chest', () => {
    let w: World | null = null;
    for (let seed = 1; seed < 40 && !w; seed++) {
      const x = createWorld(seed, 'normal');
      for (let fl = 0; fl < segmentAt(x.run, 0).floors.length - 1 && !w; fl++) { enterTower(x, 0, fl); if (trialOf(x.floor)) { enterTower(x, 0, fl + 1); goDown(x); w = x; } }
    }
    expect(w).toBeTruthy();
    const f = w!.floor, a = trialOf(f)!;
    expect(f.again).toBe(true);
    expect(a.trial!.solved).toBe(true);
    expect(a.state).toBe('cleared');
    expect(a.doorOpen).toBe(true);
    for (const i of a.door) expect(f.tiles[i]).toBe(T_FLOOR);
    expect(f.props.find((q) => q.id === a.chests[0])!.open).toBe(true);
    const before = w!.run.areas;
    run(w!, {}, 5);
    expect(w!.enemies.some((e) => e.area === a.id)).toBe(false);
    expect(w!.run.areas).toBe(before);
  });
});

describe('V3 stage 2: tier 2 (elder) blood, made at the workbench by a true monster (owner, 2026-12-19)', () => {
  const lone = (seed = 3) => { const w = createWorld(seed, 'normal'); return { w, p: w.players[0] }; };
  const become = (w: World, p: World['players'][0], theme: string) => { for (let i = 0; i < bloodCount(theme); i++) drinkBlood(w, p, bloodId(theme, i)); };

  it('every guardian\'s potion has an elder recipe: the potion and three of what is found only on its floor (the land\'s fruit for a ruler)', () => {
    for (const sg of SEGMENTS) sg.floors.forEach((f, i) => {
      const id = blood2Id(sg.theme, i), r = RECIPES.find((q) => q.id === id)!;
      expect(r, id).toBeTruthy();
      expect(r.form).toBe(sg.theme);
      expect(THINGS[id].kind).toBe('blood');
      expect(USES[id].blood).toBe(true);
      expect(useText(id)).toContain(FORMS[sg.theme].name);
      const other = f.final ? LAND_FRUIT[sg.theme] : FLOOR_RESOURCE[f.tileset];
      expect(RESOURCES[other], id).toBeTruthy();
      expect(r.needs).toEqual({ [bloodId(sg.theme, i)]: 1, [other]: BLOOD2.need });
    });
    expect(RECIPES.filter((r) => r.form).length).toBe(22);
    expect(missingAssets()).toEqual([]);
  });

  it('only that land\'s true monster can make it or drink it', () => {
    const { w, p } = lone();
    const id1 = bloodId('demons', 0), id2 = blood2Id('demons', 0), r = RECIPES.find((q) => q.id === id2)!;
    const other = Object.keys(r.needs).find((k) => k !== id1)!;
    addToPack(p, id1); addToPack(p, other, BLOOD2.need);
    expect(canCraft(p, r)).toBe(false); // not a true monster
    become(w, p, 'undead');
    expect(p.form).toBe('undead');
    expect(canCraft(p, r)).toBe(false); // the wrong one
    addToPack(p, id2);
    expect(wantsBlood(p, id2)).toBe(false);
    drinkBlood(w, p, id2);
    expect(p.blood2).toEqual({});
    const q = lone(), d = q.p;
    become(q.w, d, 'demons');
    addToPack(d, id1); addToPack(d, other, BLOOD2.need - 1);
    expect(canCraft(d, r)).toBe(false); // one short
    addToPack(d, other, 1);
    expect(canCraft(d, r)).toBe(true);
    // a potion already drunk is kept for the workbench: it does not take a place on the belt
    expect(d.belt).not.toContain(id1);
  });

  it('a true monster\'s guardians leave their blood again, until its elder blood is made and drunk', () => {
    const { w, p } = lone();
    enterTower(w, 0, 1);
    const theme = w.floor.def.theme, id1 = bloodId(theme, 1), id2 = blood2Id(theme, 1);
    become(w, p, theme);
    clearFloor(w);
    expect(w.pickups.filter((k) => k.res === id1).length).toBe(1);
    // carrying it (or the elder blood made from it): no second one
    addToPack(p, id1);
    leaveTower(w); passTime(w, REFILL.days); // (a guardian that fell is back a month after you left: src/sim/refill.ts)
    enterTower(w, 0, 1); clearFloor(w);
    expect(w.pickups.some((k) => k.res === id1)).toBe(false);
    // at the workbench in town
    const r = RECIPES.find((q) => q.id === id2)!;
    for (const [k, n] of Object.entries(r.needs)) if (k !== id1) addToPack(p, k, n);
    const town = createWorld(3, 'normal'); // (a world still in its town: the same player is carried there to use the workbench)
    town.players[0] = p; open(town, 'workbench'); act(town, { type: 'craft', id: id2 });
    p.menu = null;
    expect(packCount(p, id2)).toBe(1);
    expect(packCount(p, id1)).toBe(0);
    expect(p.belt).toContain(id2); // this one is to drink
    leaveTower(w); passTime(w, REFILL.days); enterTower(w, 0, 1); clearFloor(w);
    expect(w.pickups.some((k) => k.res === id1)).toBe(false);
    // drunk from the belt, once and for good
    p.beltCd = 0;
    run(w, { belt: p.belt.indexOf(id2) + 1 });
    expect(p.blood2[theme]).toEqual([1]);
    expect(packCount(p, id2)).toBe(0);
    leaveTower(w); passTime(w, REFILL.days); enterTower(w, 0, 1); clearFloor(w);
    expect(w.pickups.some((k) => k.res === id1)).toBe(false);
    // the floor below still has its own to give
    enterTower(w, 0, 0); clearFloor(w);
    expect(w.pickups.some((k) => k.res === bloodId(theme, 0))).toBe(true);
  });

  it('each one drunk makes the true monster stronger; the whole set doubles its bonus, lengthens the form and shortens the wait. The drawback stays', () => {
    for (const theme of Object.keys(FORMS)) {
      const { w, p } = lone();
      become(w, p, theme);
      const f = FORMS[theme], n = bloodCount(theme);
      const base = { dmg: bloodDamage(p, theme), hp: maxHpOf(p), heal: bloodHealing(p), taken: bloodTaken(p) };
      expect(tier2(p)).toBe(0);
      expect(formTimeOf(p)).toBe(BLOOD.formTime);
      // the first potion is a small step
      drinkBlood(w, p, blood2Id(theme, 0));
      expect(tier2(p)).toBeCloseTo(bloodShare(theme, 0), 6);
      expect(bloodDamage(p, theme)).toBeGreaterThan(base.dmg);
      expect(formTimeOf(p)).toBeGreaterThan(BLOOD.formTime);
      // drinking it again does nothing
      drinkBlood(w, p, blood2Id(theme, 0));
      expect(p.blood2[theme]).toEqual([0]);
      w.events.length = 0;
      for (let i = 1; i < n; i++) drinkBlood(w, p, blood2Id(theme, i));
      expect(w.events.some((e) => e.type === 'trueMonster' && e.tier === 2), theme).toBe(true);
      expect(tier2(p)).toBeCloseTo(1, 6);
      expect(bloodDamage(p, theme)).toBeCloseTo(1 + (f.damage ?? 0) * (1 + BLOOD2.stats) + BLOOD.trueKind + BLOOD2.kind, 6);
      expect(bloodDamage(p, 'overworld')).toBeCloseTo(1 + (f.damage ?? 0) * (1 + BLOOD2.stats), 6);
      if ((f.health ?? 0) > 0) expect(maxHpOf(p)).toBeGreaterThan(base.hp);
      if ((f.health ?? 0) < 0) expect(maxHpOf(p)).toBe(base.hp);
      expect(bloodHealing(p)).toBe(base.heal);
      expect(bloodTaken(p)).toBe(base.taken);
      expect(formTimeOf(p)).toBeCloseTo(BLOOD.formTime + BLOOD2.formTime, 6);
      expect(formCooldownOf(p)).toBeCloseTo(BLOOD.formCooldown - BLOOD2.formCooldown, 6);
      run(w, { form: true });
      expect(p.formT).toBeGreaterThan(BLOOD.formTime);
      expect(p.formCd).toBeLessThan(BLOOD.formCooldown);
    }
  });

  it('it is saved, and a save from before it loads with none drunk', () => {
    const { w, p } = lone();
    become(w, p, 'spiders');
    drinkBlood(w, p, blood2Id('spiders', 2));
    const data = JSON.parse(JSON.stringify(toSave(w)));
    expect(data.version).toBe(balance.SAVE.version);
    expect(fromSave(migrate(data)!, 1)!.players[0].blood2).toEqual({ spiders: [2] });
    // nonsense is dropped, and so is elder blood of a form you do not hold
    data.run.players[0].blood2 = { spiders: [2, 2, 99, -1], demons: [0], junk: [1] };
    expect(fromSave(migrate(data)!, 1)!.players[0].blood2).toEqual({ spiders: [2] });
    data.version = 4; delete data.run.players[0].blood2;
    const m = migrate(data)!;
    expect(m.version).toBe(balance.SAVE.version);
    expect(fromSave(m, 1)!.players[0].blood2).toEqual({});
  });

  it('the numbers shown for a true monster grow with its elder blood; a drawback does not (handoff task 3, 2026-12-20)', () => {
    const { w, p } = lone();
    expect(formNow(p)).toBeUndefined(); // not a monster: nothing to show
    become(w, p, 'demons');
    const d = FORMS.demons, before = formNow(p)!;
    expect(before.damage).toBeCloseTo(d.damage!); // no elder blood: what the words in FORMS say
    expect(before.kind).toBeCloseTo(BLOOD.trueKind);
    expect(before.time).toBe(BLOOD.formTime);
    expect(before.health).toBe(0);
    for (let i = 0; i < bloodCount('demons'); i++) { addToPack(p, blood2Id('demons', i)); drinkBlood(w, p, blood2Id('demons', i)); }
    const after = formNow(p)!;
    expect(after.damage).toBeCloseTo(d.damage! * (1 + BLOOD2.stats)); // all of it: the bonus has grown by BLOOD2.stats of itself
    expect(after.kind).toBeCloseTo(BLOOD.trueKind + BLOOD2.kind);
    expect(after.time).toBe(BLOOD.formTime + BLOOD2.formTime);
    expect(after.cooldown).toBe(BLOOD.formCooldown - BLOOD2.formCooldown);
    // the undead's drawback (slower) is not shown as a number and never grows; its health bonus does
    const q = lone(); become(q.w, q.p, 'undead');
    expect(formNow(q.p)!.speed).toBe(0);
    expect(formNow(q.p)!.health).toBeCloseTo(FORMS.undead.health!);
  });
});

describe("Demon Form's fire counts as yours (outside review, 2026-12-20, bug 6)", () => {
  const burning = () => {
    const w = openArena(5), p = w.players[0];
    for (let i = 0; i < bloodCount('demons'); i++) drinkBlood(w, p, bloodId('demons', i));
    run(w, { form: true });
    expect(inForm(p, 'demons')).toBe(true);
    const e = spawnEnemy(w, 'brute', p.x, p.y - 220, 1); e.hp = e.maxHp = 1e6; e.stunT = 99;
    hurtEnemy(w, e, 100, p);
    expect(e.burnT ?? 0).toBeGreaterThan(0);
    return { w, p, e };
  };

  it('an enemy finished by the burn is your kill', () => {
    const { w, p, e } = burning();
    e.hp = 1;
    const kills = p.kills;
    run(w, {}, Math.ceil(FORM_POWER.burnTick * 60) + 2);
    expect(e.dead).toBe(true);
    expect(p.kills).toBe(kills + 1);
  });

  it('the burn still ends on time while you stay transformed (its ticks do not light it again)', () => {
    const { w, p, e } = burning();
    run(w, {}, Math.ceil((FORM_POWER.burnTime + 0.5) * 60));
    expect(inForm(p, 'demons')).toBe(true);
    expect(e.burnT ?? 0).toBeLessThanOrEqual(0);
    expect(e.burnDps ?? 0).toBe(0);
  });
});

describe('prompts that say what things are for (owner, 2026-12-21: "They don\'t seem to do anything I need right now")', () => {
  it('a gathering spot says what the workbench makes of it, and what that does', () => {
    for (let s = 0; s < 5; s++) {
      const w = createWorld(5, 'normal'), p = w.players[0];
      enterTower(w, s, 0);
      const n = w.floor.props.find((q) => q.kind === 'node')!;
      w.enemies = []; p.x = n.x; p.y = n.y + 20;
      const made = RECIPES.find((r) => !r.form && r.needs[n.look!])!;
      expect(made).toBeTruthy();
      const t = interactTarget(w, p)!;
      expect(t.label).toBe(`gather ${THINGS[n.look!].name.toUpperCase()}`);
      // ...and under it, since step 2's materials, what it is as a material ("Death clump: feed a furnace for Death parts")
      expect(t.note).toBe(`Makes ${THINGS[made.id].name}: ${useText(made.id)}`);
      expect(t.note2).toBe(materialNote(n.look!));
      expect(t.note2).toContain('feed a furnace');
    }
  });

  it('the workbench says when you have the makings of something, and how many', () => {
    const w = createWorld(5, 'normal'), p = w.players[0];
    const bench = w.floor.props.find((q) => q.kind === 'workbench')!;
    p.x = bench.x; p.y = bench.y + TILE;
    expect(interactTarget(w, p)!.note).toBeUndefined();
    p.pack = { demonfruit: 1, brimstone: 2 };
    expect(interactTarget(w, p)!.note).toBe('You can make 1 thing right now');
    p.pack = { demonfruit: 3, emberroot: 1, brimstone: 2 };
    expect(interactTarget(w, p)!.label).toBe('use the WORKBENCH');
    expect(interactTarget(w, p)!.note).toBe('You can make 2 things right now');
  });
});
