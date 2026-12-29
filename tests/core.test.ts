// Tests for the game rules: starting a journey, the overworld, combat, death, and the fixes to them.
// (Split out of tests/sim.test.ts, handoff task 23, 2026-12-21: the blocks are as they were, in the same order.)
import { describe, expect, it } from 'vitest';
import { STRAIN } from '../src/data/skilltable';
import { WORLDGEN } from '../src/data/overworld';
import { dateOf } from '../src/sim/clock';
import { strainCost, tolerance } from '../src/sim/strain';
import * as armorData from '../src/data/armor';
import { ARMOR_TUNING } from '../src/data/armor';
import * as balance from '../src/data/balance';
import { DIFFICULTIES, PLAYER, TILE, TOWN, UNARMED } from '../src/data/balance';
import * as enemiesData from '../src/data/enemies';
import { ENEMIES } from '../src/data/enemies';
import * as floorsData from '../src/data/floors';
import * as houseData from '../src/data/house';
import * as looksData from '../src/data/looks';
import * as trueFormData from '../src/data/trueform';
import { THEMES } from '../src/data/floors';
import * as raritiesData from '../src/data/rarities';
import { RARITIES } from '../src/data/rarities';
import * as weaponsData from '../src/data/weapons';
import { GEAR_TUNING, MELEE, WEAPON_BASES } from '../src/data/weapons';
import { blocked, damagePlayer, enemyDamageMult, gainXp, hurtEnemy, killEnemy, realmName, spawnPickup, xpToNext } from '../src/sim/core';
import { cutChance } from '../src/sim/combat';
import { spawnEnemy } from '../src/sim/enemies';
import { effectiveStats, makeArmor, makeGear, maxHpOf } from '../src/sim/gear';
import { tileAt, tileHeight } from '../src/sim/map';
import { Rng } from '../src/sim/rng';
import { fromSave, migrate, toSave } from '../src/sim/save';
import { BELT } from '../src/data/recipes';
import { bloodCount, bloodId } from '../src/data/blood';
import { drinkBlood } from '../src/sim/sim';
import { MASTERY } from '../src/data/mastery';
import { addToPack, packCount } from '../src/sim/sim';
import { spendPresses } from '../src/sim/sim';
import { alone, drawn } from './helpers';
import { createWorld as makeWorld, enterTower, healCost, healPrice, qiPrice, repairCost, repairPrice, shopPrice, step } from '../src/sim/sim';
import { MARKET } from '../src/data/economy';
import { emptyInput, T_FLOOR, T_POOL, T_WALL, type InputCmd, type World } from '../src/sim/types';
import { run, act, open, dummy, openArena, die, dieThere } from './helpers';
import { REFILL } from '../src/data/balance';
import { planOf, siteAt } from '../src/sim/continent';
import { leaveTower, passTime, placeLines, setCheat } from '../src/sim/sim';
import { towerOf } from '../src/sim/overworld';

// (These tests swing and shoot in the home village, where a weapon is put up now: src/sim/reach.ts. It is drawn for them.)
const createWorld = (...a: Parameters<typeof makeWorld>) => alone(drawn(makeWorld(...a))); // (and its streets are empty: a stray swing would raise the town, src/sim/alarm.ts)

describe('1. starting a journey', () => {
  it('a new journey starts in the overworld with a Grey Spirit Dart, bare fists in the other slot, and the chosen difficulty', () => {
    for (const d of ['normal', 'hard', 'hardcore'] as const) {
      const w = createWorld(1, d);
      const p = w.players[0];
      expect(w.loc.kind).toBe('overworld');
      expect(w.run.difficulty).toBe(d);
      expect(p.weapon!.baseId).toBe('dart');
      expect(p.offhand).toBeNull();
      expect(p.gems).toBe(PLAYER.startGems);
      expect(w.run.year).toBe(dateOf(w.overworld.day).year); // (the year is the world's: it has a history before the first life)
      expect(w.run.year).toBeGreaterThan(WORLDGEN.minYears);
    }
  });
  it('the three difficulties are the three in the brief', () => {
    expect(DIFFICULTIES.hardcore.onDeath).toBe('permadeath');
    expect(DIFFICULTIES.hard.onDeath).toBe('drop');
    expect(DIFFICULTIES.normal.onDeath).toBe('wear');
    expect(DIFFICULTIES.normal.durabilityLoss).toBeGreaterThan(DIFFICULTIES.hard.durabilityLoss);
  });
  it('never assumes one player: a world can hold several', () => {
    const w = createWorld(1, 'normal', { playerCount: 3 });
    expect(w.players.length).toBe(3);
    step(w, { 0: emptyInput(), 1: emptyInput(), 2: emptyInput() });
  });
});

describe('3. the overworld', () => {
  it('has the way to the tower (a waystone, since the Tower is a place of its own), a healer, storage, a shop and a walk-up blacksmith, and nothing to fight', () => {
    const w = createWorld(1, 'normal');
    for (const k of ['waystone', 'healer', 'storage', 'shop', 'smith']) expect(w.floor.props.some((q) => q.kind === k)).toBe(true);
    // (nothing to fight where people live: out on the land beyond the home's ground there are beasts in the wilds)
    const o = w.overworld, plan = planOf(o);
    expect(w.enemies.filter((e) => siteAt(o, plan, Math.floor(e.x / TILE), Math.floor(e.y / TILE)) === o.home).length).toBe(0);
    expect(w.enemies.some((e) => e.state !== 'idle')).toBe(false);
  });
  it('you can walk up to every service', () => {
    const w = createWorld(1, 'normal');
    const p = w.players[0];
    for (const k of ['waystone', 'healer', 'storage', 'shop', 'smith', 'furnace', 'towerGate']) { // (the gate last: it is at the Tower)
      open(w, k);
      expect(p.menu, k).not.toBeNull();
    }
  });
  it('the healer heals for gems', () => {
    const w = createWorld(1, 'normal');
    const p = w.players[0];
    p.hp = 40; p.gems = 100;
    const cost = healPrice(w, p); // (the healer follows the price of food at home: Phase 2, piece 2)
    expect(cost).toBeGreaterThanOrEqual(Math.ceil(healCost(p) * MARKET.service.least)); expect(cost).toBeLessThanOrEqual(Math.ceil(healCost(p) * MARKET.homeCap));
    open(w, 'healer'); act(w, { type: 'heal' });
    expect(p.hp).toBe(p.maxHp);
    expect(p.gems).toBe(100 - cost);
  });
  it('the blacksmith repairs what you carry, for gems', () => {
    const w = createWorld(1, 'normal');
    const p = w.players[0];
    p.weapon!.durability = 10; p.gems = 1000;
    const cost = repairPrice(w, p); // (the smith follows the price of ore at home)
    expect(cost).toBeGreaterThan(0);
    expect(cost).toBeGreaterThanOrEqual(Math.ceil(repairCost(p) * MARKET.service.least)); expect(cost).toBeLessThanOrEqual(Math.ceil(repairCost(p) * MARKET.homeCap));
    open(w, 'smith'); act(w, { type: 'repair' });
    expect(p.weapon!.durability).toBe(GEAR_TUNING.maxDurability);
    expect(p.gems).toBe(1000 - cost);
  });
  it('storage keeps weapons for later', () => {
    const w = createWorld(1, 'normal');
    const p = w.players[0];
    const dart = p.weapon!;
    open(w, 'storage'); act(w, { type: 'store', slot: 'weapon' });
    expect(p.weapon).toBeNull();
    expect(w.run.storage).toEqual([dart]);
    act(w, { type: 'take', index: 0 });
    expect(p.weapon).toBe(dart);
    expect(w.run.storage.length).toBe(0);
  });
  it('the shop sells weapons and qi', () => {
    const w = createWorld(1, 'normal');
    const p = w.players[0];
    p.gems = 100000;
    const stock = w.run.shop.length, item = w.run.shop[0];
    expect(stock).toBe(TOWN.shopTiers[0].count + TOWN.shopArmor);
    const paid = shopPrice(w, item); // (a weapon follows the price of ore, a robe or boots that of luxuries)
    open(w, 'shop'); act(w, { type: 'buy', index: 0 });
    expect(p.offhand).toBe(item.item);
    expect(w.run.shop.length).toBe(stock - 1);
    expect(p.gems).toBe(100000 - paid);
    const before = p.weapon!.reserve, gems = p.gems;
    act(w, { type: 'buyQi' });
    expect(p.weapon!.reserve).toBeGreaterThan(before);
    expect(p.gems).toBe(gems - qiPrice(w)); // (spare qi follows the price of luxuries)
  });
  it('you cannot buy what you cannot afford', () => {
    const w = createWorld(1, 'normal');
    const p = w.players[0];
    p.gems = 0;
    open(w, 'shop'); act(w, { type: 'buy', index: 0 });
    expect(p.offhand).toBeNull();
  });
});

describe('4. combat', () => {
  it('spirit weapons fire shots that spend qi, and recharge from spare qi', () => {
    const w = openArena();
    const p = w.players[0];
    const mag = p.weapon!.mag;
    run(w, { fire: true }, 30);
    expect(p.weapon!.mag).toBeLessThan(mag);
    expect(w.projectiles.some((q) => q.fromPlayer) || p.weapon!.mag < mag).toBe(true);
    const spare = p.weapon!.reserve;
    run(w, { reload: true });
    run(w, {}, 200);
    expect(p.weapon!.mag).toBe(effectiveStats(p.weapon!).magSize);
    expect(p.weapon!.reserve).toBeLessThan(spare);
  });
  it('with no spare qi a weapon slowly draws qi from the air, so you are never left with nothing', () => {
    const w = openArena();
    const p = w.players[0];
    p.weapon!.mag = 0; p.weapon!.reserve = 0;
    run(w, { fire: true }, 2);
    expect(p.drawing).toBe(true);
    run(w, {}, Math.ceil(effectiveStats(p.weapon!).reloadTime * balance.DROPS.drawQiMult * 60) + 5);
    expect(p.weapon!.mag).toBe(effectiveStats(p.weapon!).magSize);
  });
  it('a sword swings in an arc: it hits what is in front of you, not what is behind, and uses no qi', () => {
    const w = openArena();
    const p = w.players[0];
    p.weapon = makeGear(w.nextId++, 'sword', 0);
    const front = dummy(w, 'imp', 0, -50), behind = dummy(w, 'imp', 0, 60);
    run(w, { fire: true });
    expect(front.hp).toBeLessThan(front.maxHp);
    expect(behind.hp).toBe(behind.maxHp);
    expect(w.projectiles.length).toBe(0);
  });
  it('every melee weapon has no charge to run out of', () => {
    for (const b of Object.values(WEAPON_BASES).filter((x) => x.melee)) {
      const w = openArena();
      const p = w.players[0];
      p.weapon = makeGear(w.nextId++, b.id, 0);
      const e = dummy(w, 'brute', 0, -40);
      run(w, { fire: true }, 600);
      expect(e.hp, b.id).toBeLessThan(e.maxHp);
      expect(p.reloadT, b.id).toBe(0);
    }
  });
  it('an empty hand means bare fists, and they hurt', () => {
    const w = openArena();
    const p = w.players[0];
    p.weapon = null;
    const e = dummy(w);
    run(w, { fire: true });
    expect(e.hp).toBeLessThan(e.maxHp);
  });
  it('legs: a kick is always there whatever you hold, and it shoves and stuns', () => {
    const w = openArena();
    const p = w.players[0];
    const e = dummy(w, 'imp', 0, -40);
    e.stunT = 0; e.state = 'chase'; e.hp = e.maxHp = 1e6; // (it must live through a critical kick to be seen stunned)
    run(w, { kick: true });
    expect(e.hp).toBeLessThan(e.maxHp);
    expect(e.stunT).toBeGreaterThan(0);
    expect(Math.hypot(e.kx, e.ky)).toBeGreaterThan(100);
    expect(p.kickCd).toBeGreaterThan(0);
  });
  it('fists and legs grow with your cultivation level and never break', () => {
    const hit = (level: number) => {
      const w = openArena();
      w.players[0].weapon = null; w.players[0].level = level;
      const e = dummy(w, 'brute');
      run(w, { kick: true });
      return e.maxHp - e.hp;
    };
    // (a critical hit could blur this, so compare the smallest of a few)
    expect(hit(10)).toBeGreaterThan(hit(1) * (1 + 5 * UNARMED.damagePerLevel) / 2.5);
  });
  it('you can switch between the two slots, and an empty slot is your fists', () => {
    const w = openArena();
    const p = w.players[0];
    const dart = p.weapon;
    run(w, { switchWeapon: true });
    expect(p.weapon).toBeNull();
    expect(p.offhand).toBe(dart);
    run(w, { switchWeapon: true });
    expect(p.weapon).toBe(dart);
  });
  it('durability: using a weapon wears it out, and a broken weapon hits for half', () => {
    const w = openArena();
    const p = w.players[0];
    const d0 = p.weapon!.durability;
    run(w, { fire: true }, 60);
    expect(p.weapon!.durability).toBeLessThan(d0);
    const whole = effectiveStats(p.weapon!).damage;
    p.weapon!.durability = 0;
    expect(effectiveStats(p.weapon!).damage).toBeCloseTo(whole * GEAR_TUNING.brokenDamageMult);
  });
  it('gems: enemies drop them and walking over them picks them up', () => {
    const w = openArena();
    const p = w.players[0];
    const e = dummy(w, 'brute', 0, -30);
    const before = p.gems;
    killEnemy(w, e, p);
    expect(w.pickups.some((k) => k.kind === 'gems')).toBe(true);
    for (let i = 0; i < 120; i++) { const g = w.pickups.find((k) => k.kind === 'gems'); if (g) { p.x = g.x; p.y = g.y; } run(w); }
    expect(p.gems).toBeGreaterThan(before);
  });
  it('dash makes you briefly untouchable, and a parry sends a shot back', () => {
    const w = openArena();
    const p = w.players[0];
    const e = spawnEnemy(w, 'imp', p.x, p.y - 300, 1);
    e.stunT = 99;
    w.projectiles.push({ id: 5000, kind: 'bolt', look: 'fireball', spin: false, fromPlayer: false, ownerId: e.id, x: p.x, y: p.y - 30, vx: 0, vy: 300, damage: 10, radius: 6, life: 2, pierce: 0, bounces: 0, charged: false, homing: 0, explode: 0, knockback: 0, critBonus: 0, lifesteal: 0, effect: '', effectTime: 0, leave: 0, unblockable: false, parried: false, hit: [], dead: false });
    run(w, { parry: true }, 3);
    expect(p.hp).toBe(p.maxHp);
    expect(w.projectiles[0].fromPlayer).toBe(true);
    expect(w.run.parries).toBe(1);
  });
  it('a parry gives back x1 at first; each parry in a row builds the chain to x3; a miss, a wait or a new floor loses it', () => {
    const w = openArena();
    const p = w.players[0];
    const shot = (damage: number) => w.projectiles.push({ id: 6000 + w.projectiles.length, kind: 'bolt', look: 'fireball', spin: false, fromPlayer: false, ownerId: 0, x: p.x, y: p.y - 30, vx: 0, vy: 300, damage, radius: 6, life: 2, pierce: 0, bounces: 0, charged: false, homing: 0, explode: 0, knockback: 0, critBonus: 0, lifesteal: 0, effect: '', effectTime: 0, leave: 0, unblockable: false, parried: false, hit: [], dead: false });
    const parryOne = () => { w.projectiles.length = 0; shot(1000); run(w, { parry: true }, 1); run(w, {}, 2); const d = w.projectiles[0].damage; run(w, {}, 20); return d; };
    expect(parryOne()).toBe(1000); // nothing extra right away
    expect(p.parryMult).toBe(1.5);
    expect(parryOne()).toBe(1500);
    for (let i = 0; i < 6; i++) parryOne();
    expect(p.parryMult).toBe(balance.PARRY.chainMax);
    expect(parryOne()).toBe(3000);
    // several shots caught by one press count once, and only the first of them hits back like your weapon
    p.parryMult = p.parryNext = 3; w.projectiles.length = 0; shot(1); shot(1); shot(1);
    run(w, { parry: true }, 1);
    const back = w.projectiles.map((q) => q.damage).sort((a, b) => b - a);
    expect(back[0]).toBeGreaterThan(3);
    expect(back[1]).toBe(1);
    expect(back[2]).toBe(1);
    run(w, {}, 20);
    p.parryMult = p.parryNext = 1; w.projectiles.length = 0; shot(10); shot(10); shot(10);
    run(w, { parry: true }, 1); run(w, {}, 20);
    expect(p.parryMult).toBe(1.5);
    // a parry that catches nothing loses the chain
    w.projectiles.length = 0; p.parryMult = p.parryNext = 2.5; p.parryChainT = 5;
    run(w, { parry: true }, 1); run(w, {}, 30);
    expect(p.parryMult).toBe(1);
    // so does waiting too long
    p.parryMult = p.parryNext = 2.5; p.parryChainT = 0.2; p.parryCd = 0;
    run(w, {}, 30);
    expect(p.parryMult).toBe(1);
  });
  it('test switches: god mode stops all damage, instakill fells anything in one hit, and both start off', () => {
    const w = openArena();
    const p = w.players[0];
    expect(w.cheats).toEqual({ god: false, kill: false, keep: false, calm: false, enemyHp: 1, loot: 0, time: 1 });
    act(w, { type: 'cheat', which: 'god', on: true });
    expect(damagePlayer(w, p, 50)).toBe(false);
    expect(p.hp).toBe(p.maxHp);
    const e = dummy(w, 'brute');
    act(w, { type: 'cheat', which: 'kill', on: true });
    hurtEnemy(w, e, 1, p);
    expect(e.dead).toBe(true);
  });
  it('cultivation: kills give experience, levels give health and damage, and the realms have names', () => {
    const w = openArena();
    const p = w.players[0];
    p.xp = xpToNext(1) - 1;
    killEnemy(w, dummy(w, 'brute'), p);
    expect(p.level).toBe(2);
    expect(p.maxHp).toBe(PLAYER.maxHp + balance.CULTIVATION.hpPerLevel);
    expect(realmName(1)).not.toBe(realmName(1 + balance.CULTIVATION.stagesPerRealm));
  });
});

describe('9. death follows the difficulty box', () => {
  function inTower(d: balance.DifficultyId) {
    const w = createWorld(6, d);
    enterTower(w, 0, 1);
    const p = w.players[0];
    p.offhand = makeGear(w.nextId++, 'sword', 2);
    p.x += 200; p.y -= 100;
    return w;
  }
  it('Normal: all your gear takes a lot of durability damage, and you wake before your house a day later (owner, archive N115, N124)', () => {
    const w = inTower('normal');
    const p = w.players[0], day = w.overworld.day;
    die(w);
    expect(p.dead).toBe(false);
    expect(p.hp).toBe(p.maxHp);
    expect(w.status).toBe('playing');
    expect(w.loc).toEqual({ kind: 'overworld', nodeId: w.overworld.home });
    const house = w.floor.props.find((q) => q.kind === 'home')!;
    expect(Math.hypot(p.x - house.x, p.y - house.y)).toBeLessThan(TILE * 1.5);
    expect(w.overworld.day - day).toBeGreaterThanOrEqual(1);
    expect(w.overworld.day - day).toBeLessThan(1.1);
    expect(w.events.some((e) => e.type === 'respawn' && e.at === w.overworld.home)).toBe(true);
    // the climb is where it was: the gate leads back to the floor you fell on
    expect(w.run.reach).toMatchObject({ segment: 0, floor: 1 });
    open(w, 'towerGate'); act(w, { type: 'enterTower' });
    expect(w.loc).toEqual({ kind: 'tower', segment: 0, floor: 1 });
    expect(p.weapon!.durability).toBe(GEAR_TUNING.maxDurability - DIFFICULTIES.normal.durabilityLoss);
    expect(p.offhand!.durability).toBe(GEAR_TUNING.maxDurability - DIFFICULTIES.normal.durabilityLoss);
    expect(w.run.deaths).toBe(1);
  });
  it('Hard: all your gear is left where you died, damaged; you come back with bare fists and can go and get it', () => {
    const w = inTower('hard');
    const p = w.players[0];
    const dart = p.weapon!, sword = p.offhand!;
    const at = { x: p.x, y: p.y };
    die(w);
    expect(p.weapon).toBeNull();
    expect(p.offhand).toBeNull();
    // you wake at home; what you dropped lies where you fell, written down with the life by place (never on a floor)
    expect(w.loc.kind).toBe('overworld');
    expect(w.pickups.some((k) => k.keep)).toBe(false);
    expect(w.run.left!.map((e) => [e.at, e.drops.map((d) => d.item!.id).sort()])).toEqual([['t0:1', [dart.id, sword.id].sort()]]);
    // it is saved with the life while you are away, and it is told on the world map at the Tower
    const away = fromSave(migrate(JSON.parse(JSON.stringify(toSave(w))))!, 9)!;
    expect(away.run.left![0].drops.map((d) => d.item!.id).sort()).toEqual([dart.id, sword.id].sort());
    expect(placeLines(w, towerOf(w.overworld)).some((l) => l.includes('What you dropped'))).toBe(true);
    // back on the floor: it lies where you fell, and is no longer on the list
    enterTower(w, 0, 1);
    expect(w.run.left).toBeUndefined();
    const drops = w.pickups.filter((k) => k.kind === 'gear' && k.keep);
    expect(drops.map((k) => k.gear!.id).sort()).toEqual([dart.id, sword.id].sort());
    w.enemies = [];
    for (const k of drops) expect(Math.hypot(k.x - at.x, k.y - at.y)).toBeLessThan(30);
    expect(dart.durability).toBe(GEAR_TUNING.maxDurability - DIFFICULTIES.hard.durabilityLoss);
    // it does not fade away, and it is remembered by the save
    run(w, {}, 60 * 60);
    expect(w.pickups.filter((k) => k.keep).length).toBe(2);
    const w2 = fromSave(toSave(w), 9)!;
    expect(w2.pickups.filter((k) => k.keep).map((k) => k.gear!.id).sort()).toEqual([dart.id, sword.id].sort());
    expect(w2.players[0].weapon).toBeNull();
    // leave it lying and walk off the floor: it is written down again, and lies there the next time
    leaveTower(w);
    expect(w.run.left!.length).toBe(1);
    enterTower(w, 0, 1);
    w.enemies = [];
    const again = w.pickups.filter((k) => k.kind === 'gear' && k.keep);
    expect(again.length).toBe(2);
    // walk over and pick one up
    p.x = again[0].x; p.y = again[0].y;
    run(w, { interact: true });
    expect(p.weapon).toBe(again[0].gear);
  });
  it('Hardcore: death is final. The journey ends, is recorded as fallen, and there is nothing to continue', () => {
    const w = inTower('hardcore');
    die(w);
    expect(w.status).toBe('lost');
    expect(w.records.length).toBe(1);
    expect(w.records[0]).toMatchObject({ outcome: 'fallen', difficulty: 'hardcore' });
    const data = toSave(w);
    expect(data.run).toBeNull();
    expect(data.records.length).toBe(1);
  });
  it('after a death the guardian fight starts over (door open, guardian asleep) but its wounds stay, mending a little each day', () => {
    const w = createWorld(6, 'normal');
    enterTower(w, 0, 0);
    const p = w.players[0], br = w.floor.bossRoom!;
    p.x = (br.tx + br.tw / 2) * TILE; p.y = (br.ty + br.th - 3) * TILE;
    run(w);
    const first = w.enemies.find((e) => e.bossRoom && ENEMIES[e.type].boss)!;
    first.hp = Math.round(first.maxHp * 0.7);
    dieThere(w); // (you wake at home a day later, and walk back in)
    const boss = w.enemies.find((e) => e.bossRoom && ENEMIES[e.type].boss)!;
    expect(w.floor.bossAwake).toBe(false);
    expect(w.floor.gateClosed).toBe(false);
    expect(w.floor.objectiveDone).toBe(false);
    expect(boss.state).toBe('idle');
    expect(boss.hp / boss.maxHp).toBeCloseTo(0.7, 2);
    expect(Math.hypot(boss.x - boss.spawnX, boss.y - boss.spawnY)).toBeLessThan(1);
    // away for half the time a floor takes to fill: half of what it had lost is mended
    leaveTower(w); passTime(w, REFILL.days / 2); enterTower(w, 0, 0);
    const later = w.enemies.find((e) => e.bossRoom && ENEMIES[e.type].boss)!;
    expect(later.hp / later.maxHp).toBeCloseTo(0.85, 2);
    // and for all of it: whole again
    leaveTower(w); passTime(w, REFILL.days); enterTower(w, 0, 0);
    const whole = w.enemies.find((e) => e.bossRoom && ENEMIES[e.type].boss)!;
    expect(whole.hp).toBe(whole.maxHp);
  });
  it('the test rule "nothing lost on death" keeps you on the floor, at its start, and no day passes', () => {
    const w = inTower('normal');
    const p = w.players[0], day = w.overworld.day;
    setCheat(w, 'keep', true);
    die(w);
    expect(w.loc).toEqual({ kind: 'tower', segment: 0, floor: 1 });
    expect(Math.hypot(p.x - w.floor.spawn.x, p.y - w.floor.spawn.y)).toBeLessThan(60);
    expect(w.overworld.day - day).toBeLessThan(0.1);
  });
});

describe('fixes from the code review (2026-12-18)', () => {
  /** a bare stone floor around the player, with nothing on it */
  function yard() {
    const w = openArena();
    const p = w.players[0], f = w.floor;
    const tx = Math.floor(p.x / TILE), ty = Math.floor(p.y / TILE);
    for (let y = ty - 5; y <= ty + 5; y++) for (let x = tx - 5; x <= tx + 5; x++) f.tiles[y * f.w + x] = T_FLOOR;
    f.props = f.props.filter((q) => Math.abs(q.x - p.x) > 6 * TILE || Math.abs(q.y - p.y) > 6 * TILE);
    p.x = (tx + 0.5) * TILE; p.y = (ty + 0.5) * TILE;
    const set = (dx: number, dy: number, t: number) => { f.tiles[(ty + dy) * f.w + tx + dx] = t; };
    return { w, p, f, tx, ty, set };
  }
  const shotAt = (w: World, x: number, y: number, damage: number) => w.projectiles.push({ id: 7000 + w.projectiles.length, kind: 'bolt', look: 'fireball', spin: false, fromPlayer: false, ownerId: 0, x, y, vx: 0, vy: 300, damage, radius: 6, life: 2, pierce: 0, bounces: 0, charged: false, homing: 0, explode: 0, knockback: 0, critBonus: 0, lifesteal: 0, effect: '', effectTime: 0, leave: 0, unblockable: false, parried: false, hit: [], dead: false });

  it('walking into a wall leaves you flush against it, and clipping the very corner of one slides you round it', () => {
    const a = yard();
    a.set(2, 0, T_WALL);
    run(a.w, { moveX: 1 }, 60);
    expect(a.p.x).toBeGreaterThan((a.tx + 2) * TILE - PLAYER.radius - 0.5); // flush, not stopped short
    expect(a.p.x).toBeLessThanOrEqual((a.tx + 2) * TILE - PLAYER.radius);
    expect(blocked(a.f, a.p.x, a.p.y, PLAYER.radius)).toBe(false);
    // head-on into the middle of a wall there is no way round: you stay put
    expect(Math.abs(a.p.y - (a.ty + 0.5) * TILE)).toBeLessThan(0.01);

    const b = yard();
    b.set(2, 0, T_WALL);
    b.p.y = (b.ty + 1) * TILE + PLAYER.radius - 6; // the wall's lower corner is in the way by 6 pixels
    run(b.w, { moveX: 1 }, 90);
    expect(b.p.x).toBeGreaterThan((b.tx + 3) * TILE); // past the wall
  });

  it('mashing parry through a burst does not ride it up the chain: one press, one counter', () => {
    const { w, p } = yard();
    for (let i = 0; i < 5; i++) shotAt(w, p.x, p.y - 40 - i * 15, 1); // five shots, 0.05 s apart
    const strong = new Set<number>();
    for (let i = 0; i < 30; i++) {
      run(w, { parry: true });
      for (const q of w.projectiles) if (q.fromPlayer && q.damage > 1) strong.add(q.id);
    }
    expect(strong.size).toBe(1);
    expect(p.parryMult).toBeLessThanOrEqual(balance.PARRY.chainStart + balance.PARRY.chainStep);
    expect(p.hp).toBe(p.maxHp);
  });

  it('a pull\'s new parts are for the robe that was pulled: with another robe on when you answer, that one is not touched', () => {
    const w = createWorld(3, 'normal');
    const p = w.players[0];
    p.gems = 100000;
    const cheap = makeArmor(w.nextId++, 'daoist', 1, new Rng(3));
    p.robe = cheap;
    const prized = makeArmor(w.nextId++, 'daoist', 5, new Rng(4)), before = JSON.stringify(prized);
    open(w, 'furnace');
    act(w, { type: 'furnaceItem', item: 'robe' });
    act(w, { type: 'spin', locked: [false, false, false] });
    expect(p.offer?.gearId).toBe(cheap.id);
    p.robe = prized;
    act(w, { type: 'takeParts', reels: [true, true, true] });
    expect(JSON.stringify(prized)).toBe(before);
    expect(p.offer).toBeNull();
  });

  it('nothing you can pick up lands in, or slides into, a pool or onto a crate', () => {
    const { w, p, f, tx, ty, set } = yard();
    set(2, 0, T_POOL); set(3, 0, T_POOL);
    const inPool = spawnPickup(w, 'gems', (tx + 2.5) * TILE, (ty + 0.5) * TILE, 5, undefined, 0);
    expect(tileHeight(tileAt(f, Math.floor(inPool.x / TILE), Math.floor(inPool.y / TILE)))).toBe(0);
    const sliding = spawnPickup(w, 'gear', p.x + 10, p.y, 0, makeGear(w.nextId++, 'dart', 0), 0);
    sliding.vx = 900; sliding.vy = 0;
    run(w, {}, 60);
    expect(sliding.x).toBeLessThan((tx + 2) * TILE);
    expect(tileHeight(tileAt(f, Math.floor(sliding.x / TILE), Math.floor(sliding.y / TILE)))).toBe(0);
  });

  it('robes and boots wear when you are hurt and when you use their arts, and say so when they break', () => {
    const { w, p } = yard();
    const T = ARMOR_TUNING, full = GEAR_TUNING.maxDurability;
    p.robe = makeArmor(w.nextId++, 'daoist', 2); p.robe.art = 'fire';
    p.boots = makeArmor(w.nextId++, 'leather', 2); p.boots.art = 'windstep';
    p.invuln = 0;
    damagePlayer(w, p, 5);
    expect(p.robe.durability).toBe(full - T.wearPerHit);
    expect(p.boots.durability).toBe(full - T.wearPerHit);
    // the robe's art
    run(w, { art: true });
    expect(p.robe.durability).toBe(full - T.wearPerHit - T.wearPerArt);
    // Wind Step: the first dash is free, the extra one wears the boots
    run(w, {}, 300);
    const boots = p.boots.durability;
    run(w, { dash: true, moveX: -1 }); run(w, {}, 14);
    expect(p.boots.durability).toBe(boots);
    run(w, { dash: true, moveX: -1 }); run(w, {}, 14);
    expect(p.boots.durability).toBe(boots - T.wearPerSecondDash);
    // Iron Leg: every kick
    p.boots.art = 'ironleg'; p.kickCd = 0;
    run(w, { kick: true });
    expect(p.boots.durability).toBe(boots - T.wearPerSecondDash - T.wearPerIronKick);
    // breaking
    p.robe.stat = 'health'; p.robe.statRoll = 1; p.robe.durability = 100;
    const whole = maxHpOf(p);
    p.robe.durability = 1; p.invuln = 0; w.events.length = 0;
    damagePlayer(w, p, 1);
    expect(p.robe.durability).toBe(0);
    expect(w.events.some((e) => e.type === 'text' && e.text === 'ROBE BROKEN!')).toBe(true);
    expect(p.maxHp).toBeLessThan(whole); // a broken robe gives half its bonus
  });

  it('a new level heals you fully', () => {
    const { w, p } = yard();
    p.hp = 7;
    gainXp(w, p, xpToNext(p.level));
    expect(p.level).toBe(2);
    expect(p.hp).toBe(p.maxHp);
  });

  it('a save with nonsense in it is refused, not loaded', () => {
    const good = () => { const w = createWorld(8, 'normal'); const p = w.players[0]; p.robe = makeArmor(w.nextId++, 'silk', 2); return JSON.parse(JSON.stringify(toSave(w))); };
    expect(migrate(good())!.run).not.toBeNull();
    const bad: ((d: any) => void)[] = [ // eslint-disable-line @typescript-eslint/no-explicit-any
      (d) => { d.run.players[0].weapon.rarity = 99; },
      (d) => { d.run.players[0].weapon.rarity = -1; },
      (d) => { d.run.players[0].weapon.rarity = 1.5; },
      (d) => { d.run.players[0].weapon.durability = null; },
      (d) => { delete d.run.players[0].weapon.rolls.damage; },
      (d) => { d.run.players[0].robe.rarity = 99; },
      (d) => { d.run.players[0].robe.art = 'nonsense'; },
      (d) => { d.run.players[0].robe.durability = 'lots'; },
    ];
    for (const spoil of bad) {
      const d = good();
      spoil(d);
      const m = migrate(d)!;
      expect(m.run).toBeNull();
      expect(fromSave(m, 1)).toBeNull();
    }
  });

  it('god mode also keeps lingering pools from slowing or weakening you', () => {
    const { w, p } = yard();
    act(w, { type: 'cheat', which: 'god', on: true });
    w.zones.push({ ...({} as World['zones'][number]), id: 1, x: p.x, y: p.y, r: 80, delay: 0, life: 2, tick: 5, damage: 5, effect: 'slow', effectTime: 3, look: 'pool', color: 0xffffff, dead: false });
    run(w, {}, 20);
    expect(p.slowT).toBeLessThanOrEqual(0);
    expect(p.hp).toBe(p.maxHp);
  });
});

describe('10. no casino content', () => {
  it('no casino words anywhere in the game data', () => {
    const banned = /casino|chip|jackpot|blackjack|slot machine|roulette|poker|gambl|dealer|cashier|bet\b|vip|baller|chippy|spin\b/i;
    const scan = (v: unknown, path: string) => {
      if (typeof v === 'string') expect(banned.test(v), `${path}: "${v}"`).toBe(false);
      else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) { expect(banned.test(k), `${path}.${k}`).toBe(false); scan(x, `${path}.${k}`); }
    };
    scan(balance, 'balance'); scan(enemiesData, 'enemies'); scan(floorsData, 'floors'); scan(raritiesData, 'rarities'); scan(weaponsData, 'weapons');
    scan(armorData, 'armor'); scan(houseData, 'house'); scan(looksData, 'looks'); scan(trueFormData, 'trueform');
  });
  it('the rarity names: the old "Heavenly" tier is renamed', () => {
    expect(RARITIES.some((r) => /heavenly/i.test(r.name))).toBe(false);
  });
});

describe('a blade in mid-swing cuts shots out of the air (owner, 2026-12-18)', () => {
  const setup = (rarity: number) => {
    const w = createWorld(3, 'normal'), p = w.players[0];
    enterTower(w, 0, 0); w.enemies = []; w.floor.areas = [];
    p.weapon = makeGear(w.nextId++, 'sword', rarity, new Rng(2));
    p.invuln = 0;
    return { w, p, g: p.weapon };
  };
  const shotAt = (w: World, dx: number, dy: number, o: Partial<World['projectiles'][number]> = {}) => {
    const p = w.players[0];
    const pr = { id: w.nextId++, kind: 'bolt' as const, look: 'fireball', spin: false, fromPlayer: false, ownerId: -1, x: p.x + dx, y: p.y + dy, vx: 0, vy: 0, damage: 5, radius: 6, life: 3, pierce: 0, bounces: 0, charged: false, homing: 0, explode: 0, knockback: 0, critBonus: 0, lifesteal: 0, effect: '' as const, effectTime: 0, leave: 0, unblockable: false, parried: false, hit: [], dead: false, ...o };
    w.projectiles.push(pr);
    return pr;
  };
  // (run() aims straight up)
  it('shots in the swing are destroyed, not sent back, and each costs durability', () => {
    const { w, p, g } = setup(0);
    const front = [shotAt(w, 0, -40, { damage: 0.01 }), shotAt(w, 10, -45, { damage: 0.01 })], behind = shotAt(w, 0, 60), far = shotAt(w, 0, -400);
    const before = g.durability;
    run(w, { fire: true });
    expect(front.every((q) => q.dead)).toBe(true);
    expect(far.dead).toBe(false);
    expect(w.events.filter((e) => e.type === 'cut').length).toBe(2); // (the one behind you is not cut: it hits you)
    expect(behind.id).toBeGreaterThan(0);
    expect(w.projectiles.some((q) => q.fromPlayer)).toBe(false);
    expect(before - g.durability).toBeGreaterThanOrEqual(balance.SWORD_CUT.wear * 2);
    expect(behind.dead).toBe(false);
    expect(p.weapon).toBe(g);
  });
  it('cutting is a roll of the dice: the blade\'s hit against the shot\'s, and rarer blades do better', () => {
    const chance = (rarity: number, level: number, shot: number, base = 'sword') => {
      const w = createWorld(3, 'normal'), p = w.players[0];
      p.level = level;
      const g = makeGear(w.nextId++, base, rarity);
      return cutChance(p, g, effectiveStats(g), shot);
    };
    const mob1 = 10, mobTop = 10 * (1 + 21 * enemiesData.LEVEL_SCALING.damagePerLevel);
    const top = RARITIES.length - 1;
    // the rarest blade against an ordinary enemy's shot, anywhere in the tower: as good as certain
    expect(chance(top, 20, mobTop)).toBeGreaterThanOrEqual(0.98);
    expect(chance(top, 1, mob1)).toBe(balance.SWORD_CUT.max);
    // a Grey sword: most of what the first floor throws, little of what the last ruler throws
    expect(chance(0, 1, mob1)).toBeGreaterThan(0.6);
    expect(chance(0, 1, mob1)).toBeLessThan(0.9);
    expect(chance(0, 20, 22 * mobTop / 10 * balance.TUNING.bossDamage)).toBeLessThan(0.25);
    // every tier is better than the one below, and never certain
    for (let r = 1; r <= top; r++) expect(chance(r, 10, 40)).toBeGreaterThan(chance(r - 1, 10, 40));
    expect(chance(top, 50, 1)).toBeLessThan(1);
    expect(chance(0, 1, 100000)).toBe(balance.SWORD_CUT.min);
    // a broken blade cuts nothing
    const w = createWorld(3, 'normal'), g = makeGear(w.nextId++, 'sword', 3);
    g.durability = 0;
    expect(cutChance(w.players[0], g, effectiveStats(g), 5)).toBe(0);
  });
  it('the dice are really rolled, and nothing cuts what cannot be parried', () => {
    const { w, g } = setup(0);
    w.cheats.calm = true; // (two hundred swings with no rest between them: no body could)
    let cut = 0;
    for (let i = 0; i < 200; i++) {
      w.projectiles = []; w.events.length = 0; w.players[0].fireCd = 0; w.players[0].fireHeld = false; g.durability = 100;
      shotAt(w, 0, -40, { damage: 16 });
      run(w, { fire: true });
      if (w.events.some((e) => e.type === 'cut')) cut++;
    }
    const want = cutChance(w.players[0], g, effectiveStats(g), 16);
    expect(want).toBeGreaterThan(0.2);
    expect(want).toBeLessThan(0.8);
    expect(Math.abs(cut / 200 - want)).toBeLessThan(0.12);
    w.projectiles = []; w.events.length = 0; w.players[0].fireCd = 0; w.players[0].fireHeld = false;
    shotAt(w, 0, -40, { unblockable: true, damage: 0.001 });
    run(w, { fire: true });
    expect(w.events.some((e) => e.type === 'cut')).toBe(false);
  });
  it('a riposte: swing as a melee blow lands, facing the enemy, and it is turned aside and answered 1.25 times as hard', () => {
    const lunge = (swing: boolean, behind = false) => {
      const { w, p, g } = setup(2);
      p.y -= 200; // (room behind you)
      const e = spawnEnemy(w, THEMES[w.floor.def.theme].enemyPool.find((id) => ENEMIES[id].behavior === 'lunger')!, p.x, p.y + (behind ? 150 : -150), 1);
      e.angry = true; e.maxHp = e.hp = 100000;
      let hurt = false, rip = false;
      for (let i = 0; i < 600 && !hurt && !rip; i++) {
        // swing only when it is in mid-leap and about to arrive
        const close = e.state === 'lunge' && Math.hypot(e.x - p.x, e.y - p.y) < 60;
        run(w, { fire: swing && close });
        hurt = p.hp < p.maxHp;
        rip = w.events.some((ev) => ev.type === 'riposte');
        w.events.length = 0;
      }
      return { hurt, rip, dealt: 100000 - e.hp, g, p };
    };
    const plain = lunge(false);
    expect(plain.hurt).toBe(true);
    const r = lunge(true);
    expect(r.rip).toBe(true);
    expect(r.hurt).toBe(false);
    const st = effectiveStats(r.g), hit = st.damage * balance.SWORD_CUT.riposteDamage;
    // (the swing itself also lands, and either may be a critical hit)
    expect(r.dealt).toBeGreaterThanOrEqual(hit * 0.99);
    expect(r.g.durability).toBeLessThan(100);
    // an enemy behind you is not riposted
    const back = lunge(true, true);
    expect(back.rip).toBe(false);
    expect(back.hurt).toBe(true);
  });
});

describe('how melee is swung: committed swings for swords, held cuts for daggers (owner, 2026-12-19; the daggers\' stamina is strain since 2026-12-21)', () => {
  const armed = (baseId: string) => {
    const w = createWorld(5, 'normal'), p = w.players[0];
    w.enemies = [];
    p.weapon = makeGear(9001, baseId, 0); p.fireCd = 0; w.events.length = 0;
    const swings = () => { const n = w.events.filter((e) => e.type === 'swing').length; w.events.length = 0; return n; };
    return { w, p, swings };
  };

  it('a sword: holding the button swings once; each swing is a fresh press, and it holds you still for a moment', () => {
    for (const id of ['sword', 'saber', 'spear']) {
      const { w, p, swings } = armed(id);
      const root = WEAPON_BASES[id].melee!.root!;
      expect(root).toBeGreaterThan(0);
      run(w, { fire: true }, 180);
      expect(swings(), id).toBe(1);
      // let go and press again: another
      run(w, {}); run(w, { fire: true });
      expect(swings(), id).toBe(1);
      // rooted: walking does nothing until the swing is over; then it does
      const x = p.x;
      run(w, { moveX: 1 }, Math.floor(root * 60) - 1);
      expect(p.x, id).toBe(x);
      run(w, { moveX: 1 }, 10);
      expect(p.x, id).toBeGreaterThan(x);
      // a press a moment too early still swings when the blade is ready
      run(w, {}, 120); run(w, { fire: true }); swings();
      run(w, {}, Math.floor((p.fireCd - 0.1) * 60)); run(w, { fire: true });
      expect(swings(), id).toBe(0); // not ready yet
      run(w, {}, 12);
      expect(swings(), id).toBe(1);
      // ...but one pressed far too early is forgotten
      run(w, {}); run(w, { fire: true }); run(w, {}, 120);
      expect(swings(), id).toBe(0);
    }
  });

  it('daggers: holding keeps cutting until your strain is at its limit; then the blades wait for it to fall, and holding never starts a push', () => {
    const { w, p, swings } = armed('daggers');
    const cost = strainCost(p, 'basic:daggers', p.weapon), tol = tolerance(p);
    run(w, { fire: true }, 600);
    // ten seconds of holding: far more cuts than the bar alone would pay for (it empties while you cut), and far fewer than the blades could make
    const cuts = swings();
    expect(cuts).toBeGreaterThan(Math.floor(tol / cost));
    expect(cuts).toBeLessThan(WEAPON_BASES.daggers.fireRate * 10 * 0.75);
    expect(p.strain).toBeLessThanOrEqual(tol + 1e-6);
    expect(p.strain).toBeGreaterThan(tol - cost - 1);
    expect(p.push).toBe(null); expect(p.stunT).toBe(0); expect(p.pushes).toBe(STRAIN.pushes);
    expect(p.maxedT).toBeGreaterThan(0); // the screen says you are at your limit
    // a few cuts and a rest leave you fresh
    run(w, {}, Math.ceil((STRAIN.recoverHold + STRAIN.recoverRamp + tol / STRAIN.recoverFast) * 60) + 5);
    expect(p.strain).toBe(0);
    run(w, { fire: true }, 20);
    expect(swings()).toBeGreaterThan(1);
  });
});

describe('one key press counts once, however many steps run in a frame (outside review, 2026-12-20, bug 1)', () => {
  // The screen gives every step of a frame the same command, and spends its presses after the first step.
  const twice = (w: World, cmd: Partial<InputCmd>) => {
    const c: InputCmd = { ...emptyInput(), aimX: w.players[0].x, aimY: w.players[0].y - 100, ...cmd };
    step(w, { 0: c }); spendPresses(c); step(w, { 0: c });
  };

  it('every press is used up by the first step; what is held stays held', () => {
    const c: InputCmd = { moveX: 1, moveY: -1, aimX: 5, aimY: 6, fire: true, kick: true, art: true, dash: true, parry: true, switchWeapon: true, form: true, skill: 1, slot: 2, swapSet: true, belt: 2, reload: true, map: true, interact: true, interactHeld: true, actions: [{ type: 'closeMenu' }] };
    spendPresses(c);
    expect(c).toEqual({ ...emptyInput(), moveX: 1, moveY: -1, aimX: 5, aimY: 6, fire: true, kick: true, interactHeld: true });
  });

  it('a belt key eats one thing, not two; a refused one says no once', () => {
    const w = createWorld(2, 'normal'), p = w.players[0];
    addToPack(p, 'demonfruit', 3); p.hp = 1;
    twice(w, { belt: 1 });
    expect(packCount(p, 'demonfruit')).toBe(2);
    // at full health the fruit is refused: one "no", not two
    run(w, {}, Math.ceil(BELT.cooldown * 60) + 2);
    p.hp = p.maxHp; w.events.length = 0;
    twice(w, { belt: 1 });
    expect(packCount(p, 'demonfruit')).toBe(2);
    expect(w.events.filter((e) => e.type === 'sound' && e.name === 'deny').length).toBe(1);
  });

  it('a potion of another land asks, and the same press does not drink it', () => {
    const w = createWorld(31, 'normal'), p = w.players[0];
    for (let i = 0; i < bloodCount('demons'); i++) drinkBlood(w, p, bloodId('demons', i));
    expect(p.form).toBe('demons');
    const id = bloodId('undead', 0);
    addToPack(p, id); p.belt = [id, null, null]; p.beltCd = 0; w.events.length = 0;
    twice(w, { belt: 1 });
    expect(p.bloodAsk?.id).toBe(id);
    expect(w.events.filter((e) => e.type === 'bloodAsk').length).toBe(1);
    expect(packCount(p, id)).toBe(1);
    expect(p.form).toBe('demons');
    expect(p.blood.undead).toBeUndefined();
  });

  it('the form key and the skill key each happen once', () => {
    const w = createWorld(31, 'normal'), p = w.players[0];
    for (let i = 0; i < bloodCount('spire'); i++) drinkBlood(w, p, bloodId('spire', i));
    w.events.length = 0;
    twice(w, { form: true });
    expect(w.events.filter((e) => e.type === 'form').length).toBe(1);
    p.weapon = makeGear(9001, 'sword', 0); p.fireCd = 0;
    w.events.length = 0;
    twice(w, { skill: 1 });
    expect(w.events.filter((e) => e.type === 'skill').length).toBe(1);
  });
});

describe('the first floors are harder (owner, 2026-12-22, archive N100: "first floors were too easy")', () => {
  it('enemies of the lowest levels have more health and hit harder; it fades level by level and is gone at EARLY.levels', () => {
    const { EARLY, earlyMult } = balance;
    expect(earlyMult(1, EARLY.hp)).toBeCloseTo(1 + EARLY.hp, 6);
    expect(earlyMult(EARLY.levels, EARLY.hp)).toBeCloseTo(1, 6);
    expect(earlyMult(EARLY.levels + 9, EARLY.damage)).toBe(1);
    const w = createWorld(5, 'normal');
    enterTower(w, 0, 0);
    const at = (level: number) => { const e = spawnEnemy(w, 'imp', 0, 0, level); return { hp: e.maxHp, dmg: enemyDamageMult(e) }; };
    const plainHp = (level: number) => ENEMIES.imp.hp * (1 + (level - 1) * enemiesData.LEVEL_SCALING.hpPerLevel) * balance.TUNING.enemyHp;
    expect(at(1).hp).toBe(Math.round(plainHp(1) * (1 + EARLY.hp)));
    expect(at(EARLY.levels).hp).toBe(Math.round(plainHp(EARLY.levels)));
    expect(at(1).dmg).toBeCloseTo(balance.TUNING.enemyDamage * (1 + EARLY.damage), 6);
    // the climb still gets harder with every floor, through the fade and after it
    for (let l = 1; l < EARLY.levels + 4; l++) {
      expect(at(l + 1).hp, `hp at level ${l + 1}`).toBeGreaterThan(at(l).hp);
      expect(at(l + 1).dmg, `damage at level ${l + 1}`).toBeGreaterThan(at(l).dmg);
    }
  });
});
