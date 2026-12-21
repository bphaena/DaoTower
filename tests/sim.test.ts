// Tests for the game rules. One block per V1 item from the brief, then the V2 items.
import { describe, expect, it } from 'vitest';

/** Tests that build every floor of many worlds take about 2.5 s here and twice that on GitHub's machine, which is
 *  past vitest's 5 s limit (the publish of 2026-12-20, commit 197b03d, failed so): they get longer. */
const FLOOR_TEST_TIME = 30_000;
import { missingAssets } from '../src/assets/manifest';
import { AREAS, AREA_TEMPLATES, GROVE, HIDEOUT, LAND_AREAS } from '../src/data/areas';
import * as armorData from '../src/data/armor';
import { ARMOR_TUNING, ARTS } from '../src/data/armor';
import * as balance from '../src/data/balance';
import { DIFFICULTIES, PLAYER, TILE, TOWN, UNARMED } from '../src/data/balance';
import * as enemiesData from '../src/data/enemies';
import { CHAMPION, ENEMIES } from '../src/data/enemies';
import * as floorsData from '../src/data/floors';
import * as houseData from '../src/data/house';
import { FURNITURE, HOUSE } from '../src/data/house';
import * as looksData from '../src/data/looks';
import * as trueFormData from '../src/data/trueform';
import { TRUE_FORM } from '../src/data/trueform';
import { SEGMENTS, THEMES, TILESETS } from '../src/data/floors';
import { FLOOR_RESOURCE, GATHER, LAND_FRUIT, RESOURCES } from '../src/data/resources';
import * as raritiesData from '../src/data/rarities';
import { RARITIES } from '../src/data/rarities';
import * as weaponsData from '../src/data/weapons';
import { GEAR_TUNING, MELEE, PART_SLOTS, STAT_LINES, TRAITS, WEAPON_BASES } from '../src/data/weapons';
import { echoOf, overallRarity, partsOf, rollGear } from '../src/sim/gear';
import { spawnProjectile } from '../src/sim/core';
import { blocked, damagePlayer, enemyDamageMult, gainXp, healPlayer, hurtEnemy, killEnemy, realmName, spawnPickup, xpToNext } from '../src/sim/core';
import { cutChance, endProjectile } from '../src/sim/combat';
import { spawnEnemy } from '../src/sim/enemies';
import { applyArmorRefine, applyRefine, armorSeals, armorStats, effectiveStats, isArmor, makeArmor, makeGear, maxHpOf, rarityCap, refineCost, refineCostOf, rollArmorRefine, rollItem, rollRefine, toggleSeal, traitPool, wornStats } from '../src/sim/gear';
import { inBossRoom, portalOf, tileAt, tileHeight } from '../src/sim/map';
import { clampScroll, wrapText } from '../src/game/wrap';
import { Rng } from '../src/sim/rng';
import { emptySave, fromSave, migrate, toSave } from '../src/sim/save';
import { BELT, BUFFS, MADE, RECIPES, THINGS, USES, useText } from '../src/data/recipes';
import { AWAKENED, BLOOD, BLOODS, FORMS, FORM_POWER, bloodCount, bloodId, bloodShare } from '../src/data/blood';
import { bloodDamage, drinkBlood, formNow, goDown, hasAllBlood, inForm } from '../src/sim/sim';
import { TRIAL } from '../src/data/trials';
import { cheatsOn, setCheat, turnDial } from '../src/sim/sim';
import { BLOOD2, blood2Id } from '../src/data/blood';
import { bloodHealing, bloodTaken, formCooldownOf, formTimeOf, tier2 } from '../src/sim/blood';
import { useBelt, wantsBlood } from '../src/sim/sim';
import { affinityLevel, masteryDamage, ownAffinity, practise, profLevel, skillCooldown, skillOf } from '../src/sim/sim';
import { MASTERY, SKILLS } from '../src/data/mastery';
import { MACHINE } from '../src/data/machine';
import { applySpin, downChance, rollSpin, spinCost, upChance } from '../src/sim/sim';
import { braziersLit, trialOf } from '../src/sim/sim';
import { addToPack, canCraft, canGoDown, floorResource, packCount, packList, setBelt, takeFromPack } from '../src/sim/sim';
import { groveOf } from '../src/sim/sim';
import { spendPresses } from '../src/sim/sim';
import { allSegmentsCleared, areaHint, createWorld, enterTower, floorLevel, healCost, hideoutOf, interactTarget, keeperName, landOrder, questAreas, repairCost, repairPrice, segmentAt, step, totalFloors } from '../src/sim/sim';
import { lifeValue, trueForm } from '../src/sim/trueform';
import { emptyInput, T_FLOOR, T_PATH, T_POOL, T_SOLID, T_WALL, type Action, type InputCmd, type Projectile, type RunRecord, type World } from '../src/sim/types';

const run = (w: World, cmd: Partial<InputCmd> = {}, steps = 1) => {
  for (let i = 0; i < steps; i++) step(w, { 0: { ...emptyInput(), aimX: w.players[0].x, aimY: w.players[0].y - 100, ...cmd } });
};
const act = (w: World, ...actions: Action[]) => run(w, { actions });
/** stand next to a prop of the overworld / heaven and open it */
function open(w: World, kind: string) {
  const p = w.players[0], prop = w.floor.props.find((q) => q.kind === kind)!;
  p.menu = null;
  p.x = prop.x; p.y = prop.y + TILE;
  run(w, { interact: true });
  return prop;
}
/** beat the guardian room of the current floor outright */
function clearFloor(w: World) {
  const p = w.players[0], br = w.floor.bossRoom!;
  p.x = (br.tx + br.tw / 2) * TILE; p.y = (br.ty + br.th - 3) * TILE;
  run(w);
  expect(w.floor.bossAwake).toBe(true);
  for (const e of w.enemies.filter((q) => q.bossRoom)) killEnemy(w, e, p);
  run(w);
}
function usePortal(w: World) {
  const p = w.players[0], portal = portalOf(w.floor)!;
  p.x = portal.x; p.y = portal.y + TILE;
  run(w, { interact: true });
}
function clearSegment(w: World, segment: number) {
  enterTower(w, segment, 0);
  for (let f = 0, n = segmentAt(w.run, segment).floors.length; f < n; f++) { clearFloor(w); usePortal(w); }
}
/** an enemy right in front of the player, awake and unable to dodge */
function dummy(w: World, type = 'imp', dx = 0, dy = -40) {
  const p = w.players[0];
  const e = spawnEnemy(w, type, p.x + dx, p.y + dy, 1);
  e.stunT = 99;
  return e;
}
function openArena(seed = 5) {
  const w = createWorld(seed, 'normal');
  enterTower(w, 0, 0);
  w.enemies = [];
  w.floor.areas = []; // (an emptied area would count as cleared, and pay out)
  return w;
}
/** kill the player and let the death play out */
function die(w: World) {
  const p = w.players[0];
  p.invuln = 0; p.hp = 1;
  const e = spawnEnemy(w, 'imp', p.x + 300, p.y, 1);
  w.projectiles.push({ id: 99999, kind: 'bolt', look: 'fireball', spin: false, fromPlayer: false, ownerId: e.id, x: p.x, y: p.y, vx: 0, vy: 0, damage: 50, radius: 6, life: 1, pierce: 0, bounces: 0, charged: false, homing: 0, explode: 0, knockback: 0, critBonus: 0, lifesteal: 0, effect: '', effectTime: 0, leave: 0, unblockable: true, parried: false, hit: [], dead: false });
  run(w);
  expect(p.dead).toBe(true);
  run(w, {}, Math.ceil(balance.DEATH.delay * 60) + 2);
}

describe('1. starting a journey', () => {
  it('a new journey starts in the overworld with a Grey Spirit Dart, bare fists in the other slot, and the chosen difficulty', () => {
    for (const d of ['normal', 'hard', 'hardcore'] as const) {
      const w = createWorld(1, d);
      const p = w.players[0];
      expect(w.loc.kind).toBe('town');
      expect(w.run.difficulty).toBe(d);
      expect(p.weapon!.baseId).toBe('dart');
      expect(p.offhand).toBeNull();
      expect(p.gems).toBe(PLAYER.startGems);
      expect(w.run.year).toBe(1);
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

describe('3. the overworld', () => {
  it('has the tower entrance, a healer, storage, a shop and a walk-up blacksmith, and nothing to fight', () => {
    const w = createWorld(1, 'normal');
    for (const k of ['towerGate', 'healer', 'storage', 'shop', 'smith']) expect(w.floor.props.some((q) => q.kind === k)).toBe(true);
    expect(w.enemies.length).toBe(0);
  });
  it('you can walk up to every service', () => {
    const w = createWorld(1, 'normal');
    const p = w.players[0];
    for (const k of ['towerGate', 'healer', 'storage', 'shop', 'smith', 'furnace']) {
      open(w, k);
      expect(p.menu, k).not.toBeNull();
    }
  });
  it('the healer heals for gems', () => {
    const w = createWorld(1, 'normal');
    const p = w.players[0];
    p.hp = 40; p.gems = 100;
    const cost = healCost(p);
    open(w, 'healer'); act(w, { type: 'heal' });
    expect(p.hp).toBe(p.maxHp);
    expect(p.gems).toBe(100 - cost);
  });
  it('the blacksmith repairs what you carry, for gems', () => {
    const w = createWorld(1, 'normal');
    const p = w.players[0];
    p.weapon!.durability = 10; p.gems = 1000;
    const cost = repairCost(p);
    expect(cost).toBeGreaterThan(0);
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
    open(w, 'shop'); act(w, { type: 'buy', index: 0 });
    expect(p.offhand).toBe(item.item);
    expect(w.run.shop.length).toBe(stock - 1);
    expect(p.gems).toBe(100000 - item.price);
    const before = p.weapon!.reserve;
    act(w, { type: 'buyQi' });
    expect(p.weapon!.reserve).toBeGreaterThan(before);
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
    e.stunT = 0; e.state = 'chase';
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
    expect(w.cheats).toEqual({ god: false, kill: false, keep: false, enemyHp: 1, loot: 0 });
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

describe('4b. gear and the refining furnace', () => {
  it('rarer weapons are stronger, and melee weapons only get inscriptions that make sense for them', () => {
    expect(effectiveStats(makeGear(1, 'dart', 4)).damage).toBeGreaterThan(effectiveStats(makeGear(1, 'dart', 0)).damage);
    for (const id of traitPool('sword')) expect(TRAITS[id].only).not.toBe('ranged');
    for (const id of traitPool('dart')) expect(TRAITS[id].only).not.toBe('melee');
  });
  it('refining costs gems and re-rolls the weapon; seals keep what you sealed and cost more', () => {
    const w = createWorld(3, 'normal');
    const p = w.players[0];
    p.weapon = makeGear(w.nextId++, 'bow', 3, new Rng(9));
    p.gems = 100000;
    const g = p.weapon;
    const plain = refineCost(g);
    open(w, 'furnace');
    act(w, { type: 'seal', what: 'line', index: 0 });
    expect(refineCost(g)).toBeGreaterThan(plain);
    const kept = g.rolls.damage, cost = refineCost(g);
    act(w, { type: 'refine' });
    expect(p.gems).toBe(100000 - cost);
    run(w, {}, Math.ceil(GEAR_TUNING.refineTime * 60) + 2);
    expect(g.rolls.damage).toBe(kept);
    expect(w.run.refines).toBe(1);
  });
  it('a breakthrough raises the rarity, never makes a line worse, and restores the weapon', () => {
    const g = makeGear(1, 'sword', 1, new Rng(2));
    g.durability = 5;
    const before = { ...g.rolls };
    applyRefine(g, rollRefine(g, new Rng(3), true));
    expect(g.rarity).toBe(2);
    expect(g.breakthroughs).toBe(1);
    expect(g.durability).toBe(GEAR_TUNING.maxDurability);
    for (const k of weaponsData.STAT_LINES) expect(g.rolls[k]).toBeGreaterThanOrEqual(before[k]);
    toggleSeal(g, 'slot', 0);
    expect(g.lockSlots[0]).toBe(true);
  });
});

describe('5–7. the tower', () => {
  it('five lands, each ending with its ruler; Demons has five floors and Undead four, as in V1', () => {
    expect(SEGMENTS.map((s) => s.id)).toEqual(['demons', 'undead', 'swamp', 'spiders', 'spire']);
    expect(SEGMENTS.map((s) => s.floors.length)).toEqual([5, 4, 4, 4, 5]);
    for (const s of SEGMENTS) {
      const last = s.floors[s.floors.length - 1];
      expect(last.final).toBe(true);
      expect(ENEMIES[last.boss!].ruler).toBe(true);
      expect(s.floors.slice(0, -1).every((f) => !f.final)).toBe(true);
    }
  });
  it('Q1: every world climbs the lands in its own order, and the same world always has the same order', () => {
    const orders = new Set<string>();
    for (let seed = 1; seed <= 30; seed++) {
      const o = landOrder(seed);
      expect([...o].sort()).toEqual([0, 1, 2, 3, 4]);
      expect(landOrder(seed)).toEqual(o);
      expect(createWorld(seed, 'normal').run.order).toEqual(o);
      orders.add(o.join(''));
    }
    expect(orders.size).toBeGreaterThan(10);
  });
  it('enemies get stronger with every floor climbed, whichever land comes first', () => {
    for (const seed of [1, 2, 3]) {
      const w = createWorld(seed, 'normal');
      let level = 0;
      for (let s = 0; s < w.run.order.length; s++) for (let fl = 0; fl < segmentAt(w.run, s).floors.length; fl++) {
        enterTower(w, s, fl);
        level++;
        expect(w.floor.def.level).toBe(level);
        expect(floorLevel(w.run, s, fl)).toBe(level);
        expect(Math.min(...w.enemies.map((e) => e.level))).toBe(level);
      }
      expect(level).toBe(totalFloors(w.run));
      expect(level).toBe(22);
    }
  });
  it('every floor of every world can be finished: the guardian room and the way up can be walked to', { timeout: FLOOR_TEST_TIME }, () => {
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const w = createWorld(seed, 'normal');
      for (let s = 0; s < w.run.order.length; s++) for (let fl = 0; fl < segmentAt(w.run, s).floors.length; fl++) {
        enterTower(w, s, fl);
        const f = w.floor, br = f.bossRoom!;
        // (a vault is shut until its key comes: open it, so what is inside counts as somewhere you can get to)
        for (const a of f.areas) for (const i of a.door) f.tiles[i] = T_FLOOR;
        const seen = new Uint8Array(f.w * f.h);
        let q = [Math.floor(f.spawn.x / TILE) + Math.floor(f.spawn.y / TILE) * f.w];
        seen[q[0]] = 1;
        while (q.length) {
          const next: number[] = [];
          for (const i of q) for (const d of [1, -1, f.w, -f.w]) {
            const n = i + d;
            if (seen[n] || tileHeight(tileAt(f, n % f.w, Math.floor(n / f.w))) > 0) continue;
            seen[n] = 1; next.push(n);
          }
          q = next;
        }
        const portal = portalOf(f)!;
        const at = (x: number, y: number) => seen[Math.floor(x / TILE) + Math.floor(y / TILE) * f.w];
        expect(at((br.tx + br.tw / 2) * TILE, (br.ty + br.th / 2) * TILE), `seed ${seed} ${s}/${fl} room`).toBe(1);
        expect(at(portal.x, portal.y + TILE), `seed ${seed} ${s}/${fl} portal`).toBe(1);
        expect(inBossRoom(f, portal.x, portal.y + TILE)).toBe(true);
        // every enemy stands somewhere you can get to
        for (const e of w.enemies) expect(at(e.x, e.y), `seed ${seed} ${s}/${fl} ${e.type}`).toBe(1);
        // and so does every chest and furnace
        for (const q of f.props) if (q.kind === 'chest' || q.kind === 'furnace') expect(at(q.x, q.y + TILE) || at(q.x, q.y - TILE) || at(q.x + TILE, q.y) || at(q.x - TILE, q.y), `seed ${seed} ${s}/${fl} ${q.kind}`).toBe(1);
      }
    }
  });
  it('the way up is shut until the guardian room is cleared; the room seals while the fight is on', () => {
    const w = createWorld(2, 'normal');
    enterTower(w, 0, 0);
    const p = w.players[0];
    expect(portalOf(w.floor)!.open).toBe(false);
    usePortal(w);
    expect(w.loc).toEqual({ kind: 'tower', segment: 0, floor: 0 });
    const br = w.floor.bossRoom!;
    p.x = (br.tx + br.tw / 2) * TILE; p.y = (br.ty + br.th - 3) * TILE;
    run(w);
    expect(w.floor.gateClosed).toBe(true);
    for (const e of w.enemies.filter((q) => q.bossRoom)) killEnemy(w, e, p);
    expect(w.floor.gateClosed).toBe(false);
    usePortal(w);
    expect(w.loc).toEqual({ kind: 'tower', segment: 0, floor: 1 });
  });
  it('there is no way back to the overworld until the ruler of the land is beaten; then you go home and a year has passed', () => {
    const w = createWorld(2, 'normal');
    enterTower(w, 0, 0);
    const floors = segmentAt(w.run, 0).floors.length;
    for (let f = 0; f < floors - 1; f++) {
      expect(w.floor.props.some((q) => q.kind === 'towerGate')).toBe(false);
      clearFloor(w); usePortal(w);
      expect(w.loc.kind).toBe('tower');
    }
    expect(w.floor.def.final).toBe(true);
    expect(w.run.segmentsCleared).toBe(0);
    const shopBefore = w.run.shop.map((s) => s.item.id);
    clearFloor(w);
    expect(w.run.segmentsCleared).toBe(1);
    usePortal(w);
    expect(w.loc.kind).toBe('town');
    expect(w.run.year).toBe(2);
    // Q11: the shop has new, better stock
    expect(w.run.shop.map((s) => s.item.id)).not.toEqual(shopBefore);
    expect(w.run.shop.length).toBe(TOWN.shopTiers[1].count + TOWN.shopArmor);
    // and the tower gate now leads to the next land of this world
    open(w, 'towerGate'); act(w, { type: 'enterTower' });
    expect(w.loc).toEqual({ kind: 'tower', segment: 1, floor: 0 });
    expect(w.floor.def.theme).toBe(segmentAt(w.run, 1).theme);
    expect(w.floor.def.theme).not.toBe(segmentAt(w.run, 0).theme);
  });
  it('the lands look and fight differently: each has its own enemies, guardians and tile sets', () => {
    const ids = (s: number) => new Set(SEGMENTS[s].floors.flatMap((f) => [f.boss!, ...(f.enemyPool ?? THEMES[f.theme].enemyPool), THEMES[f.theme].swarmer]));
    const tiles = (s: number) => new Set(SEGMENTS[s].floors.map((f) => f.tileset));
    for (let a = 0; a < SEGMENTS.length; a++) for (let b = a + 1; b < SEGMENTS.length; b++) {
      for (const id of ids(a)) expect(ids(b).has(id), `${id} in ${a} and ${b}`).toBe(false);
      for (const t of tiles(a)) { expect(tiles(b).has(t), t).toBe(false); expect(TILESETS[t]).toBeTruthy(); }
    }
    expect(new Set(SEGMENTS.map((s) => THEMES[s.theme].color)).size).toBe(SEGMENTS.length);
  });
  it('floors are not all boxes: there are caves, pools and halls of rooms', () => {
    const shapes = new Set(SEGMENTS.flatMap((s) => s.floors.map((f) => f.shape)));
    for (const sh of ['open', 'cave', 'pools', 'rooms']) expect(shapes.has(sh as never), sh).toBe(true);
  });
  it('every enemy and every shot has a picture', () => {
    expect(missingAssets()).toEqual([]);
  });
  it('every enemy named by a floor exists', () => {
    for (const s of SEGMENTS) for (const f of s.floors) {
      expect(ENEMIES[f.boss!], f.boss).toBeTruthy();
      for (const id of f.enemyPool ?? THEMES[f.theme].enemyPool) expect(ENEMIES[id], id).toBeTruthy();
    }
  });
});

describe('8. ascension and the Heavenly Realm', () => {
  function toHeaven(d: balance.DifficultyId = 'normal') {
    const w = createWorld(4, d);
    for (let s = 0; s < w.run.order.length; s++) {
      if (s) expect(w.loc.kind).toBe('town');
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
    expect(w.loc.kind).toBe('town');
    expect(w.run.year).toBe(6);
    expect(interactTarget(w, Object.assign(p, { x: w.floor.props.find((q) => q.kind === 'towerGate')!.x, y: TILE * 1.5 }))!.label).toMatch(/ASCEND/);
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
    expect(w.loc.kind).toBe('town');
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
    expect(w.loc.kind).toBe('town');
    expect(w.run).toMatchObject({ seed, ascended: true, segmentsCleared: 5 });
    open(w, 'towerGate');
    expect(p.menu?.kind).toBe('tower');
    act(w, { type: 'enterTower', segment: 3 });
    expect(w.loc).toEqual({ kind: 'tower', segment: 3, floor: 0 });
    // dying there only wears your gear, even though this life was lived on Hard
    die(w);
    expect(w.status).toBe('playing');
    expect(p.weapon).not.toBeNull();
    // nothing more is written on the stele, and the way back up is at the tower gate
    expect(w.records.length).toBe(1);
    clearFloor(w);
    expect(w.records.length).toBe(1);
    enterTower(w, 3, segmentAt(w.run, 3).floors.length - 1); clearFloor(w); usePortal(w);
    expect(w.loc.kind).toBe('town');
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
    expect(w.loc.kind).toBe('town');
    expect(w.run.seed).not.toBe(oldSeed);
    expect(w.run).toMatchObject({ difficulty: 'hard', segmentsCleared: 0, year: 1, ascended: false, incarnation: 2 });
    expect([...w.run.order].sort()).toEqual([0, 1, 2, 3, 4]);
    expect(w.run.storage.length).toBe(0);
    expect(p.level).toBe(1);
    expect(p.offhand).toBeNull();
    expect(w.records.length).toBe(1);
    // the true form's boon: more health and harder hits than a first life
    expect(w.run.boon).toBeGreaterThan(0);
    expect(p.maxHp).toBeGreaterThan(first);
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
    expect(w.players[0].maxHp).toBe(Math.round(PLAYER.maxHp * (1 + one.boon)));
    expect(w.players[0].gems).toBe(PLAYER.startGems + one.startGems);
  });
});

describe('V2: robes, boots and their arts', () => {
  const arena = () => { const w = openArena(); const p = w.players[0]; p.invuln = 0; return { w, p }; };
  const hitFor = (w: World, dmg: number) => {
    const p = w.players[0], before = p.hp;
    p.invuln = 0;
    w.projectiles.push({ id: w.nextId++, kind: 'bolt', look: 'fireball', spin: false, fromPlayer: false, ownerId: -1, x: p.x, y: p.y, vx: 0, vy: 0, damage: dmg, radius: 6, life: 1, pierce: 0, bounces: 0, charged: false, homing: 0, explode: 0, knockback: 0, critBonus: 0, lifesteal: 0, effect: '', effectTime: 0, leave: 0, unblockable: true, parried: false, hit: [], dead: false });
    run(w);
    return before - p.hp;
  };
  it('armour takes a share off every hit; rarer is better; broken is half as good', () => {
    const { w, p } = arena();
    const bare = hitFor(w, 40);
    p.robe = makeArmor(w.nextId++, 'battle', 0);
    const grey = hitFor(w, 40);
    expect(grey).toBeLessThan(bare);
    p.hp = p.maxHp;
    p.robe = makeArmor(w.nextId++, 'battle', 5);
    const rare = hitFor(w, 40);
    expect(rare).toBeLessThan(grey);
    expect(armorStats(p.robe).armor).toBeGreaterThan(armorStats(makeArmor(1, 'battle', 0)).armor);
    const whole = armorStats(p.robe).armor;
    p.robe.durability = 0;
    expect(armorStats(p.robe).armor).toBeCloseTo(whole * ARMOR_TUNING.brokenMult);
    // never more than the cap
    p.robe = makeArmor(w.nextId++, 'battle', RARITIES.length - 1); p.robe.roll = 50;
    expect(wornStats(p).armor).toBe(ARMOR_TUNING.cap);
  });
  it('a robe carries one extra stat; boots carry speed', () => {
    const { w, p } = arena();
    const baseHp = p.maxHp;
    const robe = makeArmor(w.nextId++, 'daoist', 3); robe.stat = 'health';
    p.x = w.floor.spawn.x; p.y = w.floor.spawn.y;
    w.pickups.push({ id: w.nextId++, kind: 'armor', x: p.x, y: p.y, vx: 0, vy: 0, value: 0, armor: robe, age: 0, dead: false });
    run(w, { interact: true });
    expect(p.robe).toBe(robe);
    expect(p.maxHp).toBeGreaterThan(baseHp);
    for (const stat of ['speed', 'damage', 'crit', 'regen'] as const) { robe.stat = stat; expect(wornStats(p)[stat]).toBeGreaterThan(0); }
    // boots: walk further in the same time
    const walk = () => { const x0 = p.x; run(w, { moveX: 1 }, 30); const d = p.x - x0; p.x = x0; return d; };
    robe.stat = 'health';
    const slow = walk();
    p.boots = makeArmor(w.nextId++, 'sandals', 4);
    expect(walk()).toBeGreaterThan(slow * 1.05);
    // picking up another robe drops the one you had on
    const other = makeArmor(w.nextId++, 'silk', 1);
    w.pickups.push({ id: w.nextId++, kind: 'armor', x: p.x, y: p.y, vx: 0, vy: 0, value: 0, armor: other, age: 0, dead: false });
    run(w, { interact: true });
    expect(p.robe).toBe(other);
    expect(w.pickups.some((k) => k.armor === robe && !k.dead)).toBe(true);
  });
  it('Frost Seal freezes everything near you for 2.5 seconds, but not guardians', () => {
    const { w, p } = arena();
    p.robe = makeArmor(w.nextId++, 'daoist', 2); p.robe.art = 'frost';
    const near = spawnEnemy(w, 'imp', p.x + 100, p.y, 1), far = spawnEnemy(w, 'imp', p.x + 900, p.y, 1);
    const boss = spawnEnemy(w, 'chieftain', p.x - 120, p.y, 1);
    run(w, { art: true });
    expect(ARTS.frost.time).toBe(2.5);
    expect(near.frozenT).toBeGreaterThan(2.4);
    expect(far.frozenT).toBe(0);
    expect(boss.frozenT).toBe(0);
    const at = { x: near.x, y: near.y };
    run(w, {}, 120);
    expect(near.x).toBe(at.x); expect(near.y).toBe(at.y);
    run(w, {}, 40);
    expect(near.frozenT).toBeLessThanOrEqual(0);
    // it needs time to gather again
    expect(p.artCd).toBeGreaterThan(0);
    near.frozenT = 0;
    run(w, { art: true });
    expect(near.frozenT).toBeLessThanOrEqual(0);
  });
  it('Fire Blast burns everything near you', () => {
    const { w, p } = arena();
    p.robe = makeArmor(w.nextId++, 'daoist', 2); p.robe.art = 'fire';
    const near = dummy(w, 'brute', 100, 0), far = dummy(w, 'brute', 900, 0);
    run(w, { art: true });
    expect(near.hp).toBeLessThan(near.maxHp);
    expect(far.hp).toBe(far.maxHp);
  });
  it('Bone Call raises friendly skeletons that fight for you, grow with your level, and fade', () => {
    const { w, p } = arena();
    p.robe = makeArmor(w.nextId++, 'daoist', 2); p.robe.art = 'summon';
    const foe = dummy(w, 'brute', 120, 0);
    run(w, { art: true });
    expect(w.allies.length).toBe(ARTS.summon.count);
    const weak = w.allies[0].damage;
    run(w, {}, 60 * 4);
    expect(foe.hp).toBeLessThan(foe.maxHp);
    expect(p.hp).toBe(p.maxHp); // they never hurt you
    run(w, {}, 60 * (ARTS.summon.time! + 1));
    expect(w.allies.length).toBe(0);
    p.level = 20; p.artCd = 0;
    run(w, { art: true });
    expect(w.allies[0].damage).toBeGreaterThan(weak * 2);
  });
  it('boots: Wind Step gives a second dash, Iron Leg a much harder kick', () => {
    const { w, p } = arena();
    const dashes = () => { let n = 0; for (let i = 0; i < 3; i++) { const t = p.dashT; run(w, { dash: true, moveX: 1 }); if (p.dashT > t) n++; run(w, {}, 14); } return n; };
    expect(dashes()).toBe(1);
    run(w, {}, 300);
    p.boots = makeArmor(w.nextId++, 'leather', 2); p.boots.art = 'windstep';
    run(w, {}, 300);
    expect(dashes()).toBe(2);
    const kick = (iron: boolean) => {
      p.boots = makeArmor(w.nextId++, 'leather', 2); p.boots.art = iron ? 'ironleg' : null;
      p.kickCd = 0; w.enemies = [];
      const e = dummy(w, 'brute', 0, -40);
      run(w, { kick: true });
      return e.maxHp - e.hp;
    };
    const plain = kick(false);
    expect(plain).toBeGreaterThan(0);
    expect(kick(true)).toBeGreaterThanOrEqual(plain * 1.9);
  });
  it('the smith mends robes and boots, storage holds them, and Hard leaves them where you fell', () => {
    const w = createWorld(6, 'hard');
    const p = w.players[0];
    p.robe = makeArmor(w.nextId++, 'silk', 2); p.boots = makeArmor(w.nextId++, 'iron', 2);
    const robe = p.robe, boots = p.boots;
    open(w, 'storage'); act(w, { type: 'store', slot: 'robe' });
    expect(p.robe).toBeNull();
    expect(w.run.storage).toContain(robe);
    act(w, { type: 'take', index: 0 });
    expect(p.robe).toBe(robe);
    enterTower(w, 0, 1); p.x += 200; p.y -= 100;
    die(w);
    expect(p.robe).toBeNull(); expect(p.boots).toBeNull();
    expect(w.pickups.filter((k) => k.keep && k.armor).map((k) => k.armor)).toEqual(expect.arrayContaining([robe, boots]));
    expect(robe.durability).toBe(GEAR_TUNING.maxDurability - DIFFICULTIES.hard.durabilityLoss);
    const w2 = fromSave(toSave(w), 2)!;
    expect(w2.pickups.filter((k) => k.keep && k.armor).length).toBe(2);
    // back in town with them on: the smith charges for them too
    p.robe = robe;
    w.loc = { kind: 'town' }; enterTower(w, 0, 0);
    expect(repairCost(p)).toBeGreaterThan(0);
  });
  it('the shop sells a robe and boots; buying one puts it on', () => {
    const w = createWorld(1, 'normal');
    const p = w.players[0];
    p.gems = 100000;
    const i = w.run.shop.findIndex((e) => isArmor(e.item) && e.item.slot === 'robe');
    expect(i).toBeGreaterThanOrEqual(0);
    expect(w.run.shop.some((e) => isArmor(e.item) && e.item.slot === 'boots')).toBe(true);
    const robe = w.run.shop[i].item;
    open(w, 'shop'); act(w, { type: 'buy', index: i });
    expect(p.robe).toBe(robe);
  });
  it('arts are occasional, and more likely on rarer pieces', () => {
    const rng = new Rng(5);
    const share = (rarity: number) => { let n = 0; for (let i = 0; i < 2000; i++) if (makeArmor(i, i % 2 ? 'daoist' : 'leather', rarity, rng).art) n++; return n / 2000; };
    const low = share(0), high = share(6);
    expect(low).toBeGreaterThan(0.05); expect(low).toBeLessThan(0.25);
    expect(high).toBeGreaterThan(low * 2);
    for (let i = 0; i < 200; i++) {
      const robe = makeArmor(i, 'silk', 5, rng), boots = makeArmor(i, 'iron', 5, rng);
      if (robe.art) expect(ARTS[robe.art].slot).toBe('robe');
      if (boots.art) expect(ARTS[boots.art].slot).toBe('boots');
      expect(robe.stat).not.toBeNull();
    }
  });
});

describe('V2: chests, champions and what drops', () => {
  it('every floor but a throne room hides chests and has a champion; a chest opens once', () => {
    const w = createWorld(3, 'normal');
    enterTower(w, 0, 0);
    const p = w.players[0];
    // loose chests off the roads; the rest belong to the key areas (see the stage 1 tests below)
    const chests = w.floor.props.filter((q) => q.kind === 'chest' && q.area === undefined);
    expect(chests.length).toBe(w.floor.def.chests);
    expect(chests.length).toBeGreaterThan(0);
    w.enemies = [];
    const c = chests[0], gems = p.gems;
    const spot = [[0, 1], [0, -1], [1, 0], [-1, 0]].map(([dx, dy]) => ({ x: c.x + dx * TILE, y: c.y + dy * TILE })).find((q) => tileHeight(tileAt(w.floor, Math.floor(q.x / TILE), Math.floor(q.y / TILE))) === 0)!;
    p.x = spot.x; p.y = spot.y;
    expect(interactTarget(w, p)!.label).toMatch(/CHEST/);
    run(w, { interact: true });
    expect(c.open).toBe(true);
    expect(w.run.chests).toBe(1);
    run(w, {}, 240);
    expect(p.gems).toBeGreaterThan(gems);
    const got = p.gems;
    run(w, { interact: true }); run(w, {}, 120);
    expect(w.run.chests).toBe(1);
    expect(p.gems).toBe(got);
  });
  it('a champion is much tougher than its kind and always leaves gear behind', () => {
    const w = createWorld(3, 'normal');
    enterTower(w, 0, 0);
    const champs = w.enemies.filter((e) => e.champion);
    expect(champs.length).toBeGreaterThan(0);
    const c = champs[0], plain = spawnEnemy(w, c.type, c.x, c.y, c.level - CHAMPION.levels);
    expect(c.bossRoom).toBe(false);
    expect(c.maxHp).toBeGreaterThan(plain.maxHp * 3);
    w.pickups = [];
    killEnemy(w, c, w.players[0]);
    expect(w.pickups.some((k) => k.kind === 'gear' || k.kind === 'armor')).toBe(true);
    expect(w.run.champions).toBe(1);
    // throne rooms have neither
    enterTower(w, 0, segmentAt(w.run, 0).floors.length - 1);
    expect(w.enemies.some((e) => e.champion)).toBe(false);
    expect(w.floor.props.some((q) => q.kind === 'chest')).toBe(false);
  });
  it('the rarest things wait higher in the climb', () => {
    expect(rarityCap(1)).toBeLessThan(rarityCap(22));
    expect(rarityCap(22)).toBe(RARITIES.length - 1);
    const rng = new Rng(3);
    for (let i = 0; i < 3000; i++) expect(rollItem(i, rng, 50, rarityCap(1)).rarity).toBeLessThanOrEqual(rarityCap(1));
    let armor = 0;
    for (let i = 0; i < 2000; i++) if (isArmor(rollItem(i, rng))) armor++;
    expect(armor).toBeGreaterThan(400); expect(armor).toBeLessThan(1100);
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
    expect(w.loc.kind).toBe('town');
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

describe('9. death follows the difficulty box', () => {
  function inTower(d: balance.DifficultyId) {
    const w = createWorld(6, d);
    enterTower(w, 0, 1);
    const p = w.players[0];
    p.offhand = makeGear(w.nextId++, 'sword', 2);
    p.x += 200; p.y -= 100;
    return w;
  }
  it('Normal: all your gear takes a lot of durability damage and you come back at the start of the floor', () => {
    const w = inTower('normal');
    const p = w.players[0];
    die(w);
    expect(p.dead).toBe(false);
    expect(p.hp).toBe(p.maxHp);
    expect(w.status).toBe('playing');
    expect(w.loc).toEqual({ kind: 'tower', segment: 0, floor: 1 });
    expect(Math.hypot(p.x - w.floor.spawn.x, p.y - w.floor.spawn.y)).toBeLessThan(60);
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
    const drops = w.pickups.filter((k) => k.kind === 'gear' && k.keep);
    expect(drops.map((k) => k.gear).sort((a, b) => a!.id - b!.id)).toEqual([dart, sword].sort((a, b) => a.id - b.id));
    for (const k of drops) expect(Math.hypot(k.x - at.x, k.y - at.y)).toBeLessThan(30);
    expect(dart.durability).toBe(GEAR_TUNING.maxDurability - DIFFICULTIES.hard.durabilityLoss);
    // it does not fade away, and it is remembered by the save
    run(w, {}, 60 * 60);
    expect(w.pickups.filter((k) => k.keep).length).toBe(2);
    const w2 = fromSave(toSave(w), 9)!;
    expect(w2.pickups.filter((k) => k.keep).map((k) => k.gear!.id).sort()).toEqual([dart.id, sword.id].sort());
    expect(w2.players[0].weapon).toBeNull();
    // walk over and pick one up
    p.x = drops[0].x; p.y = drops[0].y;
    run(w, { interact: true });
    expect(p.weapon).toBe(drops[0].gear);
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
  it('after a death the guardian fight starts over (door open, guardian asleep) but its wounds stay', () => {
    const w = createWorld(6, 'normal');
    enterTower(w, 0, 0);
    const p = w.players[0], br = w.floor.bossRoom!;
    p.x = (br.tx + br.tw / 2) * TILE; p.y = (br.ty + br.th - 3) * TILE;
    run(w);
    const boss = w.enemies.find((e) => e.bossRoom && ENEMIES[e.type].boss)!;
    boss.hp = Math.round(boss.maxHp * 0.7);
    die(w);
    expect(w.floor.bossAwake).toBe(false);
    expect(w.floor.gateClosed).toBe(false);
    expect(boss.state).toBe('idle');
    expect(boss.hp).toBe(Math.round(boss.maxHp * 0.7));
    expect(Math.hypot(boss.x - boss.spawnX, boss.y - boss.spawnY)).toBeLessThan(1);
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

  it('the furnace gives its result to the weapon that went in, even if you switch weapons while it burns', () => {
    const w = createWorld(3, 'normal');
    const p = w.players[0];
    p.gems = 100000;
    const cheap = p.weapon!;
    p.offhand = makeGear(w.nextId++, 'bow', 5, new Rng(4));
    const prized = p.offhand, before = JSON.stringify(prized), cheapBefore = JSON.stringify(cheap.rolls);
    open(w, 'furnace');
    act(w, { type: 'refine' });
    run(w, { switchWeapon: true });
    expect(p.weapon).toBe(prized);
    run(w, {}, Math.ceil(GEAR_TUNING.refineTime * 60) + 30);
    expect(JSON.stringify(prized)).toBe(before);
    expect(JSON.stringify(cheap.rolls)).not.toBe(cheapBefore);
    // and if the weapon is gone when the fire dies down, nothing else is touched
    p.weapon = cheap; p.offhand = prized;
    open(w, 'furnace');
    act(w, { type: 'refine' });
    p.weapon = null;
    run(w, {}, Math.ceil(GEAR_TUNING.refineTime * 60) + 30);
    expect(JSON.stringify(prized)).toBe(before);
    expect(w.floor.props.find((q) => q.kind === 'furnace')!.refineT).toBe(0);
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

// ---------------------------------------------------------------------------------------------
// V3 stage 1: the floor overhaul (key areas, roads, two floor styles, lands that fight differently)
// ---------------------------------------------------------------------------------------------
describe('V3 stage 1: key areas and roads', () => {
  /** every fight floor (not throne rooms) of a world */
  const floors = (seed: number, each: (w: World, s: number, fl: number) => void) => {
    const w = createWorld(seed, 'normal');
    for (let s = 0; s < w.run.order.length; s++) for (let fl = 0; fl < segmentAt(w.run, s).floors.length - 1; fl++) { enterTower(w, s, fl); each(w, s, fl); }
  };
  /** a world standing on the first floor that passes the test */
  const find = (ok: (w: World) => boolean, seed = 1): World => {
    const w = createWorld(seed, 'normal');
    for (let s = 0; s < w.run.order.length; s++) for (let fl = 0; fl < segmentAt(w.run, s).floors.length - 1; fl++) { enterTower(w, s, fl); if (ok(w)) return w; }
    throw new Error('no such floor');
  };
  const area = (w: World, activity: string) => w.floor.areas.find((a) => a.activity === activity)!;
  const inside = (w: World, id: number) => w.enemies.filter((e) => e.area === id && !e.dead);
  const killAll = (w: World, id: number) => { for (const e of inside(w, id)) killEnemy(w, e, w.players[0]); w.enemies = w.enemies.filter((e) => !e.dead); };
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

  it('the area templates are well formed, and every land has its own version of each', () => {
    for (const [kind, t] of Object.entries(AREA_TEMPLATES)) {
      for (const row of t.rows) expect(row.length, kind).toBe(t.rows[0].length);
      expect(t.gates.length, kind).toBeGreaterThan(0);
      expect(t.rows.join('')).toMatch(kind === 'vault' ? /D/ : kind === 'hideout' ? /B.*M/ : /[eL]/);
    }
    for (const theme of Object.keys(THEMES)) {
      if (!SEGMENTS.some((sg) => sg.floors.some((f) => f.theme === theme && f.kind === 'fight'))) continue;
      for (const kind of Object.keys(AREA_TEMPLATES)) {
        const spec = LAND_AREAS[theme]?.[kind as keyof typeof AREA_TEMPLATES];
        expect(spec, `${theme} ${kind}`).toBeTruthy();
        for (const id of [...spec!.enemies, ...(spec!.leader ? [spec!.leader] : [])]) expect(ENEMIES[id], `${theme} ${kind} ${id}`).toBeTruthy();
      }
    }
  });

  it('every floor gets every one of its areas, joined by roads, in every world; every land has both floor styles', { timeout: FLOOR_TEST_TIME }, () => {
    const styles: Record<string, Set<string>> = {};
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]) floors(seed, (w, s, fl) => {
      const f = w.floor, tag = `seed ${seed} ${s}/${fl} ${f.def.title}`;
      // (a floor may also hide a market, and may have rich ground: neither is one of its listed areas, and each has its own tests)
      expect(f.areas.filter((a) => !a.hidden && a.kind !== 'grove').map((a) => a.kind), tag).toEqual(f.def.areas);
      (styles[f.def.theme] ??= new Set()).add(f.def.shape === 'rooms' ? 'rooms' : 'natural');
      let roads = 0;
      for (const t of f.tiles) if (t === T_PATH) roads++;
      expect(roads, tag).toBeGreaterThan(150);
      // areas keep clear of each other, of where you arrive and of the guardian room
      for (const a of f.areas) {
        for (const b of f.areas) if (a.id < b.id) expect(a.tx + a.w <= b.tx || b.tx + b.w <= a.tx || a.ty + a.h <= b.ty || b.ty + b.h <= a.ty, tag).toBe(true);
        expect(inBossRoom(f, a.x, a.y), tag).toBe(false);
      }
      // you can walk to the middle of every area but a shut vault, and to every enemy
      const at = reach(w);
      for (const a of f.areas) if (a.activity !== 'vault') expect(f.props.some((q) => q.area === a.id) || a.spots.length > 0, tag).toBe(true);
      for (const a of f.areas) if (a.activity !== 'trial') for (const sp of a.spots) expect(at(sp.x, sp.y), `${tag} ${a.kind} spot`).toBe(true); // (a puzzle room's warden waits behind its door)
      for (const e of w.enemies) expect(at(e.x, e.y), `${tag} ${e.type}`).toBe(true);
      // a vault is shut tight until its key comes
      for (const a of f.areas) if (a.activity === 'vault') {
        expect(a.doorOpen, tag).toBe(false);
        expect(a.door.length, tag).toBeGreaterThan(0);
        for (const i of a.door) expect(f.tiles[i], tag).toBe(T_SOLID);
        for (const id of a.chests) { const c = f.props.find((q) => q.id === id)!; expect(at(c.x, c.y + TILE) || at(c.x, c.y - TILE) || at(c.x + TILE, c.y) || at(c.x - TILE, c.y), `${tag} vault chest`).toBe(false); }
      }
    });
    for (const [theme, set] of Object.entries(styles)) expect([...set].sort(), theme).toEqual(['natural', 'rooms']);
  });

  it('the land between areas is quiet: most of a floor\'s enemies live in its areas', () => {
    floors(3, (w) => {
      const out = w.enemies.filter((e) => !e.bossRoom);
      const inAreas = out.filter((e) => e.area >= 0).length;
      expect(inAreas).toBeGreaterThan(out.length * 0.6);
      expect(out.length).toBeGreaterThan(12);
    });
  });

  it('clearing a camp opens its chest and counts; an emptied area cannot be cleared twice', () => {
    const w = find((q) => !!area(q, 'clear'));
    const p = w.players[0], a = area(w, 'clear'), chest = w.floor.props.find((q) => q.id === a.chests[0])!;
    expect(chest.locked).toBe(true);
    expect(inside(w, a.id).length).toBeGreaterThan(2);
    // sealed: E does nothing but say why
    p.x = chest.x; p.y = chest.y + TILE; p.invuln = 99;
    expect(interactTarget(w, p)!.label).toMatch(/sealed chest/);
    run(w, { interact: true });
    expect(chest.open).toBeFalsy();
    expect(a.state).toBe('entered');
    const xp = p.xp + p.level * 1e6;
    killAll(w, a.id);
    run(w);
    expect(a.state).toBe('cleared');
    expect(chest.locked).toBe(false);
    expect(w.run.areas).toBe(1);
    expect(p.xp + p.level * 1e6).toBeGreaterThan(xp);
    expect(w.events.some((e) => e.type === 'area' && e.what === 'cleared')).toBe(true);
    w.pickups = []; // (what they dropped would be picked up first)
    run(w, { interact: true });
    expect(chest.open).toBe(true);
    run(w, {}, 30);
    expect(w.run.areas).toBe(1);
  });

  it('an ambush is empty until you walk in, then comes in waves; the chest opens after the last', () => {
    const w = find((q) => !!area(q, 'ambush'));
    const p = w.players[0], a = area(w, 'ambush');
    expect(inside(w, a.id).length).toBe(0);
    run(w, {}, 30);
    expect(a.state).toBe('untouched');
    p.x = a.x; p.y = a.y + 60; p.invuln = 9999;
    w.cheats.god = true;
    run(w);
    expect(a.wave).toBe(1);
    const first = inside(w, a.id).length;
    expect(first).toBeGreaterThan(0);
    expect(inside(w, a.id).every((e) => e.angry)).toBe(true);
    for (let wave = 1; wave <= AREAS.ambushWaves.length; wave++) {
      expect(a.wave).toBe(wave);
      expect(a.state).not.toBe('cleared');
      killAll(w, a.id);
      run(w, {}, Math.ceil(AREAS.ambushGap * 60) + 3);
    }
    expect(a.state).toBe('cleared');
    expect(w.floor.props.find((q) => q.id === a.chests[0])!.locked).toBe(false);
  });

  it('a shrine heals when its keepers fall', () => {
    const w = find((q) => !!area(q, 'seal'));
    const a = area(w, 'seal'), shrine = w.floor.props.find((q) => q.id === a.shrine)!;
    expect(shrine.kind).toBe('shrine');
    w.pickups = [];
    killAll(w, a.id);
    w.pickups = [];
    run(w);
    expect(shrine.open).toBe(true);
    expect(w.pickups.filter((k) => k.kind === 'health').length).toBeGreaterThan(0);
  });

  it('the arena\'s champion holds the vault key; the vault opens when the key comes, and its chests are better', () => {
    const w = find((q) => !!area(q, 'elite') && !!area(q, 'vault'));
    const p = w.players[0], f = w.floor, arena = area(w, 'elite'), vault = area(w, 'vault');
    w.cheats.god = true;
    expect(inside(w, arena.id).some((e) => e.champion)).toBe(true);
    // without the key the door stays shut
    const di = vault.door[1], dx = ((di % f.w) + 0.5) * TILE, dy = (Math.floor(di / f.w) + 0.5) * TILE;
    const south = f.tiles[di + f.w] !== T_WALL && tileHeight(f.tiles[di + f.w]) === 0 ? 1 : -1;
    p.x = dx; p.y = dy + south * TILE;
    run(w, {}, 5);
    expect(vault.doorOpen).toBe(false);
    killAll(w, arena.id);
    w.events.length = 0;
    run(w, {}, 3);
    expect(arena.state).toBe('cleared');
    // the key comes, and (standing at the door) is used at once
    expect(w.events.some((e) => e.type === 'area' && e.what === 'key')).toBe(true);
    expect(vault.doorOpen).toBe(true);
    expect(f.keys).toBe(0);
    for (const i of vault.door) expect(f.tiles[i]).toBe(T_FLOOR);
    // every vault chest holds gear
    w.pickups = [];
    w.enemies = [];
    for (const id of vault.chests) {
      const c = f.props.find((q) => q.id === id)!;
      expect(c.rich).toBe(true);
      p.x = c.x; p.y = c.y + TILE;
      run(w, { interact: true });
      expect(c.open).toBe(true);
    }
    expect(w.pickups.filter((k) => k.kind === 'gear' || k.kind === 'armor').length).toBeGreaterThanOrEqual(vault.chests.length);
    run(w);
    expect(vault.state).toBe('cleared');
  });

  it('the count of areas cleared is kept with the life, and an older save gains it', () => {
    const w = createWorld(4, 'normal');
    enterTower(w, 0, 0);
    w.run.areas = 5;
    const data = JSON.parse(JSON.stringify(toSave(w)));
    expect(fromSave(migrate(data)!, 1)!.run.areas).toBe(5);
    // a V2.1 save (version 2) has no such count
    data.version = 2;
    delete data.run.run.areas;
    data.records = [{ outcome: 'fallen', difficulty: 'normal', seed: 1, level: 3, kills: 10, deaths: 1, seconds: 100, segmentsCleared: 0, year: 1, weapon: 'x', where: 'x', at: null, value: 1, champions: 0, chests: 0, breakthroughs: 0, lands: [], imprint: null }];
    const m = migrate(data)!;
    expect(m.version).toBe(balance.SAVE.version);
    expect(m.records[0].areas).toBe(0);
    const w2 = fromSave(m, 1)!;
    expect(w2.run.areas).toBe(0);
    expect(w2.floor.areas.length).toBeGreaterThan(0);
  });
});

describe('V3 stage 1: lands and guardians that fight differently', () => {
  const land = (theme: string, seed = 1): World => {
    const w = createWorld(seed, 'normal');
    for (let s = 0; s < w.run.order.length; s++) if (segmentAt(w.run, s).floors[0].theme === theme) { enterTower(w, s, 0); w.enemies = []; w.floor.areas = []; return w; }
    throw new Error(theme);
  };
  const shooter = (w: World, type: string) => {
    const p = w.players[0];
    const e = spawnEnemy(w, type, p.x, p.y - 200, 1);
    e.angry = true; e.cd = 0;
    return e;
  };
  it('every land has a twist, and says what it is', () => {
    for (const sg of SEGMENTS) { const th = THEMES[sg.floors[0].theme]; expect(th.twist, th.id).toBeTruthy(); expect(th.twistLine, th.id).toBeTruthy(); }
  });
  it('demons: fire keeps burning where it lands', () => {
    const w = land('demons'), p = w.players[0];
    w.cheats.god = true;
    shooter(w, 'imp');
    let pools = 0;
    for (let i = 0; i < 1500 && !pools; i++) { run(w); pools = w.zones.filter((z) => z.look === 'pool' && z.tick > 0).length; }
    expect(pools).toBeGreaterThan(0);
    expect(p.hp).toBe(p.maxHp);
  });
  it('the undead: some of the fallen rise again, once, and give nothing the second time', () => {
    const w = land('undead'), p = w.players[0];
    const type = THEMES.undead.enemyPool[0];
    let rose = 0;
    for (let i = 0; i < 60; i++) killEnemy(w, spawnEnemy(w, type, p.x + 300, p.y - 300, 1), p);
    w.enemies = [];
    expect(w.floor.risers.length).toBeGreaterThan(5);
    expect(w.floor.risers.length).toBeLessThan(50);
    const waiting = w.floor.risers.length;
    run(w, {}, Math.ceil(THEMES.undead.twist!.revive!.delay * 60) + 2);
    rose = w.enemies.filter((e) => e.risen).length;
    expect(rose).toBe(waiting);
    expect(w.enemies[0].hp).toBeLessThan(w.enemies[0].maxHp);
    const xp = p.xp, level = p.level, kills = w.floor.risers.length;
    for (const e of [...w.enemies]) killEnemy(w, e, p);
    expect(w.floor.risers.length).toBe(kills);
    expect([p.level, p.xp]).toEqual([level, xp]);
  });
  it('the swamp: more of them in every area, each one weaker', () => {
    const count = (theme: string) => {
      const w = createWorld(1, 'normal');
      for (let s = 0; s < w.run.order.length; s++) if (segmentAt(w.run, s).floors[0].theme === theme) enterTower(w, s, 0);
      return w.enemies.filter((e) => e.area >= 0).length / questAreas(w.floor).filter((a) => a.activity !== 'ambush' && a.activity !== 'vault').length;
    };
    expect(count('swamp')).toBeGreaterThan(count('demons') * 1.25);
  });
  it('spiders: venom slows; the dark wizard\'s land: spells follow you', () => {
    const w = land('spiders'), p = w.players[0];
    const spitter = THEMES.spiders.enemyPool.find((id) => ENEMIES[id].behavior === 'lobber' || ENEMIES[id].behavior === 'fanner');
    if (spitter) {
      shooter(w, spitter);
      for (let i = 0; i < 600 && !w.projectiles.some((q) => !q.fromPlayer); i++) run(w);
      expect(w.projectiles.find((q) => !q.fromPlayer)!.effect).toBe('slow');
    }
    const w2 = land('spire');
    const caster = THEMES.spire.enemyPool.find((id) => ENEMIES[id].behavior === 'lobber' || ENEMIES[id].behavior === 'fanner')!;
    shooter(w2, caster);
    for (let i = 0; i < 600 && !w2.projectiles.some((q) => !q.fromPlayer); i++) run(w2);
    expect(w2.projectiles.find((q) => !q.fromPlayer)!.homing).toBeGreaterThan(0);
  });
  it('guardians hit harder than before, and a warlord\'s guards come back at half health', () => {
    const w = createWorld(2, 'normal');
    let found = false;
    for (let s = 0; s < w.run.order.length && !found; s++) for (let fl = 0; fl < segmentAt(w.run, s).floors.length && !found; fl++) {
      enterTower(w, s, fl);
      const boss = w.enemies.find((e) => ENEMIES[e.type].behavior === 'warlord' && e.bossRoom);
      if (!boss) continue;
      found = true;
      const p = w.players[0], br = w.floor.bossRoom!;
      w.cheats.god = true;
      expect(enemyDamageMult(boss)).toBeCloseTo(enemyDamageMult({ ...boss, type: THEMES[w.floor.def.theme].enemyPool[0] }) * balance.TUNING.bossDamage);
      p.x = (br.tx + br.tw / 2) * TILE; p.y = (br.ty + br.th - 3) * TILE;
      run(w);
      for (const e of w.enemies.filter((q) => q.bossRoom && q !== boss)) killEnemy(w, e, p);
      w.enemies = w.enemies.filter((e) => !e.dead);
      run(w, {}, 30);
      expect(w.enemies.filter((e) => e.bossRoom).length).toBe(1);
      boss.hp = boss.maxHp * 0.49;
      run(w, {}, 3);
      const guards = w.enemies.filter((e) => e.bossRoom && e !== boss);
      expect(guards.length).toBe(w.floor.def.partySize ?? 4);
      expect(guards.every((e) => inBossRoom(w.floor, e.x, e.y))).toBe(true);
      // only once
      for (const e of guards) killEnemy(w, e, p);
      w.enemies = w.enemies.filter((e) => !e.dead);
      run(w, {}, 60);
      expect(w.enemies.filter((e) => e.bossRoom).length).toBe(1);
      expect(w.floor.objectiveDone).toBe(false);
    }
    expect(found).toBe(true);
  });
  it('each kind of guardian has its new attack', () => {
    const seen = new Set<string>();
    const want: Record<string, string> = { warlord: 'barrageWind', duelist: 'crossWind', sorcerer: 'cage', tyrant: 'leapWind' };
    for (const seed of [1, 2]) {
      const w = createWorld(seed, 'normal');
      for (let s = 0; s < w.run.order.length; s++) for (let fl = 0; fl < segmentAt(w.run, s).floors.length; fl++) {
        enterTower(w, s, fl);
        const boss = w.enemies.find((e) => e.bossRoom && ENEMIES[e.type].boss)!;
        const kind = ENEMIES[boss.type].behavior;
        if (seen.has(kind)) continue;
        const p = w.players[0], br = w.floor.bossRoom!;
        w.cheats.god = true;
        p.x = (br.tx + br.tw / 2) * TILE; p.y = (br.ty + br.th - 3) * TILE;
        for (let i = 0; i < 60 * 90 && !seen.has(kind); i++) {
          run(w, { moveX: Math.sin(i / 50), moveY: 0 });
          if (boss.state === want[kind]) seen.add(kind);
          expect(Number.isFinite(boss.x) && Number.isFinite(boss.y)).toBe(true);
        }
        expect(inBossRoom(w.floor, boss.x, boss.y), `${boss.type} stays in its room`).toBe(true);
      }
    }
    expect([...seen].sort()).toEqual(['duelist', 'sorcerer', 'tyrant', 'warlord']);
  });
});

describe('the furnace: robes and boots, and repairs (owner, 2026-12-18)', () => {
  const burn = (w: World) => run(w, {}, Math.ceil(GEAR_TUNING.refineTime * 60) + 2);
  it('a refining with nothing sealed makes a weapon whole again; with a seal it does not', () => {
    const w = createWorld(3, 'normal'), p = w.players[0];
    p.weapon = makeGear(w.nextId++, 'bow', 3, new Rng(9));
    p.gems = 100000;
    const g = p.weapon;
    g.durability = 12;
    open(w, 'furnace');
    act(w, { type: 'seal', what: 'line', index: 0 });
    act(w, { type: 'refine' }); burn(w);
    if (g.breakthroughs === 0) expect(g.durability).toBe(12);
    g.durability = 12;
    act(w, { type: 'seal', what: 'line', index: 0 });
    act(w, { type: 'refine' }); burn(w);
    expect(g.durability).toBe(GEAR_TUNING.maxDurability);
  });
  it('a robe or boots can go in the furnace: re-rolled, repaired, and seals keep what you sealed', () => {
    const w = createWorld(3, 'normal'), p = w.players[0];
    p.gems = 1000000;
    p.robe = makeArmor(w.nextId++, 'battle', 3, new Rng(2));
    p.boots = makeArmor(w.nextId++, Object.values(armorData.ARMOR_BASES).find((b) => b.slot === 'boots')!.id, 2, new Rng(3));
    const robe = p.robe, boots = p.boots, weapon = JSON.stringify(p.weapon);
    robe.durability = 0; boots.durability = 30;
    open(w, 'furnace');
    act(w, { type: 'furnaceItem', item: 'robe' });
    const cost = refineCostOf(robe), gems = p.gems;
    const seen = new Set<string>();
    for (let i = 0; i < 12; i++) { act(w, { type: 'refine' }); burn(w); seen.add(`${robe.roll}/${robe.stat}/${robe.statRoll}/${robe.art}`); }
    expect(seen.size).toBeGreaterThan(6);
    expect(p.gems).toBeLessThanOrEqual(gems - cost * 12);
    expect(robe.durability).toBe(GEAR_TUNING.maxDurability);
    expect(JSON.stringify(p.weapon)).toBe(weapon);
    expect(w.run.refines).toBe(12);
    // seal the stat: it stays, it costs more, and there is no repair
    act(w, { type: 'seal', what: 'line', index: 1 });
    expect(armorSeals(robe)).toBe(1);
    expect(refineCostOf(robe)).toBeGreaterThan(refineCostOf({ ...robe, locks: [] }));
    const kept = [robe.stat, robe.statRoll], rarity = robe.rarity;
    robe.durability = 40;
    for (let i = 0; i < 6; i++) { act(w, { type: 'refine' }); burn(w); if (robe.rarity === rarity) expect([robe.stat, robe.statRoll]).toEqual(kept); }
    if (robe.rarity === rarity) expect(robe.durability).toBe(40);
    // boots have no stat to seal
    act(w, { type: 'furnaceItem', item: 'boots' });
    act(w, { type: 'seal', what: 'line', index: 1 });
    expect(armorSeals(boots)).toBe(0);
    act(w, { type: 'refine' }); burn(w);
    expect(boots.durability).toBe(GEAR_TUNING.maxDurability);
    expect(boots.stat).toBeNull();
    // a wrecked robe that survives a save keeps its seals
    const w2 = fromSave(migrate(JSON.parse(JSON.stringify(toSave(w))))!, 1)!;
    expect(w2.players[0].robe!.locks).toEqual(['stat']);
  });
  it('a breakthrough on a robe raises its rarity and never makes it worse', () => {
    for (let seed = 1; seed < 30; seed++) {
      const a = makeArmor(1, 'battle', 2, new Rng(seed));
      const before = { ...a };
      applyArmorRefine(a, rollArmorRefine(a, new Rng(seed * 7), true));
      expect(a.rarity).toBe(3);
      expect(a.roll).toBeGreaterThanOrEqual(before.roll);
      if (before.art) expect(a.art).toBeTruthy();
      expect(a.breakthroughs).toBe(1);
    }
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

describe('the hidden market: a smith and a merchant on some tower floors (owner, 2026-12-18)', () => {
  /** a world standing on its first floor that hides a market */
  const hiding = (seed = 1): World => {
    const w = createWorld(seed, 'normal');
    for (let s = 0; s < w.run.order.length; s++) for (let fl = 0; fl < segmentAt(w.run, s).floors.length; fl++) { enterTower(w, s, fl); if (hideoutOf(w.floor)) return w; }
    throw new Error('no hidden market in this world');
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

  it('about one floor in three hides one, on both styles of floor, never a throne room; it is off the roads and can be walked to', { timeout: FLOOR_TEST_TIME }, () => {
    let floors = 0, hidden = 0;
    const styles = new Set<string>(), lands = new Set<string>();
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]) {
      const w = createWorld(seed, 'normal');
      for (let s = 0; s < w.run.order.length; s++) for (let fl = 0; fl < segmentAt(w.run, s).floors.length; fl++) {
        enterTower(w, s, fl);
        const f = w.floor, h = hideoutOf(f), tag = `seed ${seed} ${s}/${fl} ${f.def.title}`;
        if (f.def.final) { expect(h, tag).toBeUndefined(); expect(f.def.hideout, tag).toBe(0); continue; }
        floors++;
        if (!f.def.hideout) { expect(h, tag).toBeUndefined(); expect(f.stock, tag).toEqual([]); continue; }
        // a floor that is meant to hide one always finds somewhere to put it
        expect(h, tag).toBeTruthy();
        hidden++;
        styles.add(f.def.shape === 'rooms' ? 'rooms' : 'natural'); lands.add(f.def.theme);
        expect(h!.hidden, tag).toBe(true);
        expect(h!.state, tag).toBe('untouched');
        // no road runs into it, and it keeps clear of the other areas and of the guardian room
        for (let y = h!.ty; y < h!.ty + h!.h; y++) for (let x = h!.tx; x < h!.tx + h!.w; x++) expect(tileAt(f, x, y), tag).not.toBe(T_PATH);
        for (const b of f.areas) if (b !== h) expect(h!.tx + h!.w <= b.tx || b.tx + b.w <= h!.tx || h!.ty + h!.h <= b.ty || b.ty + b.h <= h!.ty, tag).toBe(true);
        expect(inBossRoom(f, h!.x, h!.y), tag).toBe(false);
        // its two keepers are there, and you can walk up to both
        const at = reach(w);
        for (const kind of ['towerSmith', 'towerShop']) {
          const k = f.props.filter((q) => q.kind === kind);
          expect(k.length, `${tag} ${kind}`).toBe(1);
          expect(k[0].area, tag).toBe(h!.id);
          expect(at(k[0].x, k[0].y + TILE), `${tag} ${kind} reach`).toBe(true);
        }
        // nobody to fight lives there, and the merchant has laid out their wares
        expect(w.enemies.some((e) => e.area === h!.id), tag).toBe(false);
        expect(f.stock.length, tag).toBe(HIDEOUT.stock);
      }
    }
    expect(hidden / floors).toBeGreaterThan(0.2);
    expect(hidden / floors).toBeLessThan(0.47);
    expect([...styles].sort()).toEqual(['natural', 'rooms']);
    expect(lands.size).toBe(5);
    // every land has its own names for the place and the two who keep it
    for (const land of lands) { const sp = LAND_AREAS[land].hideout; expect(sp.name && sp.smith && sp.merchant, land).toBeTruthy(); }
  });

  it('it is found by walking in; it is never cleared and never counts as one of the floor\'s areas', () => {
    const w = hiding(), p = w.players[0], h = hideoutOf(w.floor)!;
    expect(questAreas(w.floor)).not.toContain(h);
    expect(questAreas(w.floor).length).toBe(w.floor.areas.length - 1);
    const smith = w.floor.props.find((q) => q.kind === 'towerSmith')!;
    w.enemies = w.enemies.filter((e) => e.bossRoom);
    w.floor.areas = [h]; h.id = 0; // (only the market is left, so nothing else pays out)
    const before = w.run.areas;
    w.events.length = 0;
    p.x = smith.x; p.y = smith.y + TILE;
    run(w, {}, 30);
    expect(h.state).toBe('entered');
    expect(w.events.some((e) => e.type === 'area' && e.what === 'entered')).toBe(true);
    expect(w.events.some((e) => e.type === 'area' && e.what === 'cleared')).toBe(false);
    expect(w.run.areas).toBe(before);
    expect(areaHint(w, h)).toMatch(/smith and a merchant/);
  });

  it('the merchant has a stock of their own, better than the floor drops; what you buy goes into your hands', () => {
    const w = hiding(), p = w.players[0], f = w.floor;
    w.enemies = [];
    const level = f.def.level ?? 1;
    for (const e of f.stock) {
      expect(e.price).toBe(Math.round(RARITIES[e.item.rarity].gemValue * (isArmor(e.item) ? 0.7 : 1) * HIDEOUT.priceMult));
      expect(e.item.rarity).toBeLessThanOrEqual(rarityCap(level) + HIDEOUT.capBonus);
      expect(e.item.rarity).toBeGreaterThanOrEqual(1); // never the lowest tier
    }
    // the same floor of the same world always has the same wares
    const again = hiding();
    expect(again.floor.stock.map((e) => [e.item.baseId, e.item.rarity, e.price])).toEqual(f.stock.map((e) => [e.item.baseId, e.item.rarity, e.price]));
    const townShop = w.run.shop.length;
    open(w, 'towerShop');
    expect(p.menu?.kind).toBe('merchant');
    expect(interactTarget(w, { ...p, menu: null })!.label).toContain(keeperName(w, 'merchant').toUpperCase());
    // not enough gems: nothing happens
    p.gems = 0;
    act(w, { type: 'buy', index: 0 });
    expect(f.stock.length).toBe(HIDEOUT.stock);
    // enough: every one of them can be bought, each lands on you, and whatever it replaces is left at your feet
    p.gems = 1000000;
    const mine = p.weapon!;
    w.events.length = 0;
    while (f.stock.length) {
      const e = f.stock[0], gems = p.gems;
      act(w, { type: 'buy', index: 0 });
      expect(p.gems).toBe(gems - e.price);
      expect(isArmor(e.item) ? p[e.item.slot] : p.weapon).toBe(e.item);
    }
    const lying = w.pickups.filter((k) => !k.dead).map((k) => k.gear ?? k.armor);
    const held = [p.weapon, p.offhand, p.robe, p.boots];
    expect(held.includes(mine) || lying.includes(mine)).toBe(true); // nothing is lost
    // the town's shop is another shop, and nothing is saved part way through a floor
    expect(w.run.shop.length).toBe(townShop);
    expect(w.events.some((e) => e.type === 'save')).toBe(false);
    act(w, { type: 'buy', index: 0 });
    expect(f.stock.length).toBe(0);
    // spare qi is sold here too
    p.weapon = makeGear(w.nextId++, 'dart', 0, new Rng(4));
    const had = p.weapon.reserve, gems = p.gems;
    act(w, { type: 'buyQi' });
    expect(p.weapon.reserve).toBeGreaterThan(had);
    expect(p.gems).toBe(gems - TOWN.qiPrice);
  });

  it('the smith mends everything you carry, for half again what the town\'s smith asks', () => {
    const w = hiding(), p = w.players[0];
    w.enemies = [];
    p.robe = makeArmor(w.nextId++, 'silk', 1, new Rng(3));
    p.weapon!.durability = 20; p.robe.durability = 35;
    const town = repairCost(p);
    expect(town).toBeGreaterThan(0);
    expect(repairPrice(w, p)).toBe(Math.ceil(town * HIDEOUT.repairMarkup));
    open(w, 'towerSmith');
    expect(p.menu?.kind).toBe('smith');
    p.gems = repairPrice(w, p) - 1;
    act(w, { type: 'repair' });
    expect(p.weapon!.durability).toBe(20);
    p.gems = repairPrice(w, p) + 7;
    act(w, { type: 'repair' });
    expect(p.gems).toBe(7);
    expect(p.weapon!.durability).toBe(GEAR_TUNING.maxDurability);
    expect(p.robe.durability).toBe(GEAR_TUNING.maxDurability);
    // in the overworld the smith's price is what it always was
    const t = createWorld(1, 'normal'), tp = t.players[0];
    tp.weapon!.durability = 20;
    expect(repairPrice(t, tp)).toBe(repairCost(tp));
  });
});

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
    die(h);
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
    for (const r of RECIPES.filter((q) => !q.form)) { // (elder blood has its own tests)
      expect(MADE[r.id], r.id).toBeTruthy();
      expect(USES[r.id], r.id).toBeTruthy();
      for (const [id, n] of Object.entries(r.needs)) { expect(RESOURCES[id], `${r.id} needs ${id}`).toBeTruthy(); expect(n).toBeGreaterThan(0); expect(RESOURCES[id].land).toBe(MADE[r.id].land); used.add(id); }
    }
    for (const id of Object.keys(RESOURCES)) expect(used.has(id), `${id} is used in a recipe`).toBe(true);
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
    expect(w.run.reach).toEqual({ segment: 0, floor: 0 });
    expect(canGoDown(w)).toBe(false);
    const pad0 = w.floor.props.find((q) => q.kind === 'arrival')!;
    p.x = pad0.x; p.y = pad0.y - 20;
    expect(interactTarget(w, p)?.prop?.kind).not.toBe('arrival'); // no way out of a land from its first floor
    const chests0 = w.floor.props.filter((q) => q.kind === 'chest').length;
    expect(chests0).toBeGreaterThan(0);
    expect(w.floor.props.filter((q) => q.kind === 'chest').every((q) => !q.open)).toBe(true);
    enterTower(w, 0, 1);
    expect(w.run.reach).toEqual({ segment: 0, floor: 1 });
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
    run(w, { interact: true });
    expect(w.loc).toEqual({ kind: 'tower', segment: 0, floor: 0 });
    expect(w.run.reach).toEqual({ segment: 0, floor: 1 });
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
    expect(w2.run.reach).toEqual({ segment: 0, floor: 1 });
    // climbing back up: the next floor is the one you had reached, so it is as it was (chests and all)
    enterTower(w, 0, 1);
    expect(w.floor.again).toBeFalsy();
    expect(w.floor.props.filter((q) => q.kind === 'chest').some((q) => !q.open)).toBe(true);
    // home again, and the next climb starts fresh
    act(w, { type: 'closeMenu' });
    enterTower(w, 0, 2); enterTower(w, 1, 0);
    expect(w.run.reach).toEqual({ segment: 1, floor: 0 });
    expect(w.floor.again).toBeFalsy();
  });

  it('a save from before the way down loads, and a broken note of how far you got is forgotten', () => {
    const w = createWorld(3, 'normal');
    enterTower(w, 0, 2);
    const data = JSON.parse(JSON.stringify(toSave(w)));
    delete data.run.run.reach;
    const w2 = fromSave(migrate(data)!, 1)!;
    expect(w2.run.reach).toEqual({ segment: 0, floor: 2 });
    expect(w2.floor.again).toBeFalsy();
    data.run.run.reach = { segment: 'x', floor: 99 };
    expect(fromSave(migrate(data)!, 1)!.run.reach).toEqual({ segment: 0, floor: 2 });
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

describe('how melee is swung: committed swings for swords, stamina for daggers (owner, 2026-12-19)', () => {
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

  it('daggers: holding keeps cutting until your stamina is gone; then you are winded until half of it is back', () => {
    const { w, p, swings } = armed('daggers');
    const cost = WEAPON_BASES.daggers.melee!.stamina!;
    let held = 0;
    while (!p.winded && held++ < 600) run(w, { fire: true });
    expect(swings()).toBe(Math.round(1 / cost));
    expect(p.winded).toBe(true);
    expect(p.stamina).toBeLessThan(0.02);
    // still holding: nothing, until some has come back
    run(w, { fire: true }, 20);
    expect(swings()).toBe(0);
    // rest: nothing until the wait is over, then it fills, and at half you can cut again
    run(w, {}, Math.ceil((MELEE.staminaDelay + MELEE.windedUntil / MELEE.staminaRegen) * 60) + 2);
    expect(p.winded).toBe(false);
    run(w, { fire: true }, 3);
    expect(swings()).toBe(1);
    // a few cuts and a rest never wind you
    run(w, {}, 300);
    expect(p.stamina).toBe(1);
    run(w, { fire: true }, 20);
    expect(p.winded).toBe(false);
  });
});

describe('proficiency with a kind of weapon, affinity with one weapon, and the kind\'s skill (owner, 2026-12-19)', () => {
  const armed = (baseId: string) => {
    const w = createWorld(5, 'normal'), p = w.players[0];
    w.enemies = [];
    p.weapon = makeGear(9001, baseId, 0); p.fireCd = 0; w.events.length = 0;
    const dummy = () => { const e = spawnEnemy(w, 'brute', p.x, p.y - 60, 1); e.hp = e.maxHp = 1e7; return e; };
    return { w, p, g: p.weapon, dummy };
  };

  it('hits that land with a weapon grow both; a kill is worth more; fists and kicks grow neither', () => {
    const { w, p, g, dummy } = armed('sword');
    dummy();
    run(w, { fire: true });
    expect(p.prof.sword).toBe(MASTERY.xpHit);
    expect(g.aff).toBe(MASTERY.xpHit);
    run(w, { kick: true });
    expect(p.prof.sword).toBe(MASTERY.xpHit);
    // a kill
    const weak = spawnEnemy(w, 'brute', p.x, p.y - 60, 1); weak.hp = 1;
    p.fireCd = 0; run(w, {}); run(w, { fire: true });
    expect(p.prof.sword).toBe(MASTERY.xpHit * 3 + MASTERY.xpKill);
    // a shot counts when it lands, for the weapon it came from
    const b = armed('dart');
    b.dummy();
    run(b.w, { fire: true }); run(b.w, {}, 30);
    expect(b.p.prof.dart).toBeGreaterThanOrEqual(MASTERY.xpHit);
    expect(b.g.aff).toBe(b.p.prof.dart);
    expect(b.p.prof.sword).toBeUndefined();
  });

  it('levels: more damage with the kind and with the weapon, and they are told', () => {
    const { w, p, g } = armed('sword');
    expect(profLevel(p, 'sword')).toBe(1);
    expect(masteryDamage(p, g)).toBe(1);
    p.prof.sword = MASTERY.profLevels[1] - 1; g.aff = MASTERY.affLevels[1] - 1;
    practise(w, p, g, false);
    expect(profLevel(p, 'sword')).toBe(2);
    expect(ownAffinity(g)).toBe(2);
    expect(w.events.filter((e) => e.type === 'mastery').map((e) => (e.type === 'mastery' ? e.what + e.level : ''))).toEqual(['prof2', 'aff2']);
    expect(masteryDamage(p, g)).toBeCloseTo((1 + MASTERY.profDamage) * (1 + MASTERY.affDamage), 6);
    // the top
    p.prof.sword = 1e9; g.aff = 1e9;
    expect(profLevel(p, 'sword')).toBe(MASTERY.profLevels.length);
    expect(ownAffinity(g)).toBe(MASTERY.affLevels.length);
    // the real thing: the swing is that much bigger
    const plain = armed('sword'), strong = armed('sword');
    strong.p.prof.sword = 1e9;
    const hit = (a: ReturnType<typeof armed>) => { const e = a.dummy(); let min = 1e9; for (let i = 0; i < 30; i++) { a.p.fireCd = 0; run(a.w, {}); e.x = a.p.x; e.y = a.p.y - 60; e.kx = 0; e.ky = 0; const hp = e.hp; run(a.w, { fire: true }); min = Math.min(min, hp - e.hp); } return min; };
    expect(hit(strong) / hit(plain)).toBeCloseTo(masteryDamage(strong.p, strong.g), 1);
  });

  it('a master knows any weapon of the kind at once; proficiency belongs to you, affinity to the weapon', () => {
    const { p, g } = armed('sword');
    p.prof.sword = MASTERY.profLevels[MASTERY.affPerProf * 2 - 1];
    expect(ownAffinity(g)).toBe(1);
    expect(affinityLevel(p, g)).toBe(2);
    const other = makeGear(9002, 'saber', 0);
    expect(affinityLevel(p, other)).toBe(1); // a different kind
    g.aff = 1e9;
    expect(affinityLevel(p, g)).toBe(MASTERY.affLevels.length);
    expect(affinityLevel(p, makeGear(9003, 'sword', 0))).toBe(2);
  });

  it('every kind of weapon has a skill: locked until proficiency 3, then on its key, with a rest', () => {
    for (const id of Object.keys(WEAPON_BASES)) {
      expect(SKILLS[id], id).toBeTruthy();
      const { w, p, g, dummy } = armed(id);
      const e = dummy();
      run(w, { skill: true });
      expect(w.events.some((q) => q.type === 'skill'), id).toBe(false);
      p.prof[id] = MASTERY.profLevels[MASTERY.skillAt - 1];
      expect(skillOf(p), id).toBe(SKILLS[id]);
      const mag = g.mag;
      run(w, { skill: true });
      expect(w.events.some((q) => q.type === 'skill' && q.baseId === id), id).toBe(true);
      expect(p.skillCd, id).toBeCloseTo(SKILLS[id].cooldown, 1);
      expect(g.mag, id).toBe(mag); // it costs no qi
      if (SKILLS[id].volley) expect(w.projectiles.filter((q) => q.fromPlayer).length, id).toBe(SKILLS[id].volley!.count);
      if (SKILLS[id].strike) expect(e.hp, id).toBeLessThan(e.maxHp);
      if (SKILLS[id].flurry) expect(p.flurryT, id).toBeGreaterThan(0);
      // not again until it has rested
      w.events.length = 0; run(w, { skill: true });
      expect(w.events.some((q) => q.type === 'skill'), id).toBe(false);
      // proficiency 6: ready sooner
      p.prof[id] = MASTERY.profLevels[MASTERY.quickAt - 1];
      expect(skillCooldown(p, g), id).toBeCloseTo(SKILLS[id].cooldown * MASTERY.quick, 6);
    }
  });

  it('the dagger skill: cuts cost no stamina while it lasts', () => {
    const { w, p } = armed('daggers');
    p.prof.daggers = MASTERY.profLevels[MASTERY.skillAt - 1]; p.stamina = 0; p.winded = true;
    run(w, { skill: true });
    expect(p.winded).toBe(false);
    run(w, { fire: true }, 60);
    expect(p.stamina).toBe(1);
  });

  it('practice is saved with you and with the weapon; nonsense in a save is dropped', () => {
    const { w, p, g } = armed('sword');
    p.prof = { sword: 200, dart: 7 }; g.aff = 99;
    const data = JSON.parse(JSON.stringify(toSave(w)));
    const q = fromSave(migrate(data)!, 1)!.players[0];
    expect(q.prof).toEqual({ sword: 200, dart: 7 });
    expect(q.weapon!.aff).toBe(99);
    data.run.players[0].prof = { sword: 'x', nothing: 5, dart: -3, bow: 4.9 };
    expect(fromSave(migrate(data)!, 1)!.players[0].prof).toEqual({ bow: 4 });
    delete data.run.players[0].prof; data.version = 5;
    expect(fromSave(migrate(data)!, 1)!.players[0].prof).toEqual({});
  });
});

describe('weapons are made of a list of parts (owner, 2026-12-19); step 1: nothing a player can see changes', () => {
  it('a new weapon has its kind\'s parts, all of the weapon\'s rarity, and fights exactly as one without parts', () => {
    for (const id of Object.keys(WEAPON_BASES)) for (const rarity of [0, 2, 5]) {
      const g = makeGear(1, id, rarity, new Rng(7 + rarity));
      expect(partsOf(g).map((q) => q.slot), id).toEqual(PART_SLOTS[WEAPON_BASES[id].melee ? 'melee' : 'ranged'].map((s) => s.slot));
      expect(g.parts!.every((q) => q.rarity === rarity && q.pulls === 0), id).toBe(true);
      const old = JSON.parse(JSON.stringify(g)); delete old.parts;
      expect(effectiveStats(old), id).toEqual(effectiveStats(g));
      expect(partsOf(old), id).toEqual(g.parts);
    }
    // every stat line is carried by exactly one part
    for (const kind of ['melee', 'ranged'] as const) expect(PART_SLOTS[kind].flatMap((s) => s.lines).sort()).toEqual([...STAT_LINES].sort());
  });

  it('a part\'s own rarity is what multiplies the lines it carries, and only those', () => {
    const g = makeGear(1, 'dart', 1), base = effectiveStats(g);
    g.parts![0].rarity = 5;
    const strong = effectiveStats(g);
    expect(strong.damage).toBeCloseTo(base.damage * RARITIES[5].statMult / RARITIES[1].statMult, 6);
    expect(strong.fireRate).toBe(base.fireRate);
    expect(strong.magSize).toBe(base.magSize);
    g.parts![1].rarity = 5;
    expect(effectiveStats(g).fireRate).toBeGreaterThan(base.fireRate);
    // a list of any length is fine: a part nobody knows changes nothing, a missing one falls back to the weapon's rarity
    g.parts!.push({ slot: 'tassel', rarity: 6, land: null, pulls: 0 });
    expect(effectiveStats(g).damage).toBe(strong.damage);
    g.parts = [g.parts![2]];
    expect(effectiveStats(g).damage).toBeCloseTo(base.damage, 6);
  });

  it('a found weapon rolls each part\'s rarity on its own; it is named by the average; it remembers its land', () => {
    const rng = new Rng(11);
    let mixed = 0;
    for (let i = 0; i < 300; i++) {
      const g = rollGear(i + 1, rng, 2, 4, 'swamp');
      const rs = g.parts!.map((q) => q.rarity);
      expect(rs.every((r) => r >= 0 && r <= 4)).toBe(true); // the floor's cap holds for every part
      expect(g.rarity).toBe(Math.round(rs.reduce((s, r) => s + r, 0) / rs.length));
      expect(g.parts!.every((q) => q.land === 'swamp')).toBe(true);
      expect(g.slots.length).toBe(RARITIES[g.rarity].slots);
      expect(g.mag).toBe(effectiveStats(g).magSize);
      if (new Set(rs).size > 1) mixed++;
    }
    expect(mixed).toBeGreaterThan(100);
    expect(overallRarity([{ slot: 'a', rarity: 0, land: null, pulls: 0 }, { slot: 'b', rarity: 2, land: null, pulls: 0 }, { slot: 'c', rarity: 6, land: null, pulls: 0 }])).toBe(3);
    // a breakthrough at the furnace still raises the weapon a tier, parts and all
    const g = makeGear(1, 'sword', 2);
    g.parts = [{ slot: 'blade', rarity: 4, land: null, pulls: 0 }, { slot: 'hilt', rarity: 2, land: null, pulls: 0 }, { slot: 'handle', rarity: 0, land: null, pulls: 0 }];
    applyRefine(g, { ...rollRefine(g, new Rng(1)), breakthrough: true, newRarity: 3 });
    expect(g.parts.map((q) => q.rarity)).toEqual([5, 3, 1]);
    expect(g.rarity).toBe(3);
  });

  it('parts are saved; a weapon saved before there were parts loads and fights as it did; nonsense is dropped', () => {
    const w = createWorld(3, 'normal'), p = w.players[0];
    p.weapon = makeGear(9001, 'sword', 3, new Rng(2)); p.weapon.parts![0].rarity = 5;
    const want = effectiveStats(p.weapon);
    const data = JSON.parse(JSON.stringify(toSave(w)));
    expect(effectiveStats(fromSave(migrate(data)!, 1)!.players[0].weapon!)).toEqual(want);
    delete data.run.players[0].weapon.parts;
    const old = fromSave(migrate(data)!, 1)!.players[0].weapon!;
    expect(old.parts).toBeUndefined();
    expect(effectiveStats(old).damage).toBeCloseTo(want.damage * RARITIES[3].statMult / RARITIES[5].statMult, 6);
    data.run.players[0].weapon.parts = [{ slot: 'blade', rarity: 99, land: null, pulls: 0 }];
    expect(fromSave(migrate(data)!, 1)!.players[0].weapon!.parts).toBeUndefined();
  });
});

describe('the slot machine\'s rules: lock reels, spin the rest (owner, 2026-12-19)', () => {
  const mixed = () => { const g = makeGear(1, 'sword', 2, new Rng(4)); g.parts = [{ slot: 'blade', rarity: 3, land: null, pulls: 0 }, { slot: 'hilt', rarity: 2, land: null, pulls: 0 }, { slot: 'handle', rarity: 1, land: null, pulls: 0 }]; return g; };

  it('the price goes by the reels that spin; a locked part is never touched', () => {
    const g = mixed();
    const all = spinCost(g, [false, false, false]);
    expect(spinCost(g, [true, false, false]) + spinCost(g, [false, true, true])).toBeCloseTo(all, -1);
    expect(spinCost(g, [true, true, true])).toBe(0);
    expect(spinCost(g, [false, true, true])).toBeGreaterThan(spinCost(g, [true, true, false])); // a rarer part costs more to spin
    const rng = new Rng(9);
    for (let i = 0; i < 200; i++) {
      const before = JSON.parse(JSON.stringify(g));
      const r = rollSpin(g, [true, false, true], rng);
      expect(r.landings[0]).toBe('locked'); expect(r.landings[2]).toBe('locked');
      expect(r.jackpot).toBe(false); expect(r.repair).toBe(false);
      applySpin(g, r);
      expect(g.parts![0]).toEqual(before.parts[0]);
      expect(g.parts![2]).toEqual(before.parts[2]);
      expect(g.rolls.damage).toBe(before.rolls.damage); // the blade's line
      expect(g.rolls.magSize).toBe(before.rolls.magSize); // the handle's lines
      expect(g.parts![1].pulls).toBe(before.parts[1].pulls + 1);
      expect(Math.abs(g.parts![1].rarity - before.parts[1].rarity)).toBeLessThanOrEqual(1);
      expect(g.rarity).toBe(overallRarity(g.parts!));
      expect(g.slots.length).toBeGreaterThanOrEqual(before.slots.length);
    }
  });

  it('a part can come up better or worse; worse is rare at first, grows with pulls, and falls again with use', () => {
    const q = { slot: 'blade', rarity: 3, land: null, pulls: 0 };
    expect(downChance(q)).toBe(MACHINE.downBase);
    expect(downChance({ ...q, pulls: 5 })).toBeCloseTo(MACHINE.downBase + 5 * MACHINE.downPerPull, 6);
    expect(downChance({ ...q, pulls: 999 })).toBe(MACHINE.downMax);
    expect(downChance({ ...q, rarity: 0, pulls: 9 })).toBe(0); // nothing below grey
    expect(upChance({ ...q, rarity: RARITIES.length - 1 })).toBe(0); // nothing above the top
    expect(upChance({ ...q, rarity: 0 })).toBeGreaterThan(upChance(q));
    // the dice really are those chances
    const rng = new Rng(21); let up = 0, down = 0; const n = 4000;
    for (let i = 0; i < n; i++) { const g = mixed(); g.parts![0].pulls = 5; const l = rollSpin(g, [false, true, true], rng).landings[0]; if (l === 'up') up++; if (l === 'down') down++; }
    expect(up / n).toBeCloseTo(upChance({ ...q, pulls: 5 }), 1);
    expect(down / n).toBeCloseTo(downChance({ ...q, pulls: 5 }), 1);
    // use: landed hits forget pulls
    const w = createWorld(5, 'normal'), p = w.players[0];
    p.weapon = mixed(); p.weapon.parts![0].pulls = 2;
    for (let i = 0; i < MACHINE.restHits; i++) practise(w, p, p.weapon, false);
    expect(p.weapon.parts![0].pulls).toBeCloseTo(1, 6);
    for (let i = 0; i < MACHINE.restHits * 3; i++) practise(w, p, p.weapon, false);
    expect(p.weapon.parts![0].pulls).toBe(0);
  });

  it('every reel spinning and every one coming up better is the jackpot: a breakthrough; nothing locked also mends', () => {
    const g = mixed(); g.durability = 10;
    const slots = g.slots.length;
    applySpin(g, { landings: ['up', 'up', 'up'], rolls: { ...g.rolls }, slots: [...g.slots, 'might'], jackpot: true, repair: true });
    expect(g.parts!.map((x) => x.rarity)).toEqual([4, 3, 2]);
    expect(g.rarity).toBe(3);
    expect(g.breakthroughs).toBe(1);
    expect(g.slots.length).toBeGreaterThan(slots);
    expect(g.durability).toBe(GEAR_TUNING.maxDurability);
    // found by the dice too, and only when nothing is locked
    const rng = new Rng(3); let jack = 0;
    for (let i = 0; i < 6000; i++) { const h = makeGear(1, 'dart', 0); const r = rollSpin(h, [false, false, false], rng); expect(r.repair).toBe(true); if (r.jackpot) { jack++; expect(r.landings).toEqual(['up', 'up', 'up']); expect(r.slots.every((s) => s !== null)).toBe(true); } }
    expect(jack).toBeGreaterThan(0);
  });

  it('at the furnace: the spin is paid for, counted, and refused with every reel locked or too few gems', () => {
    const w = createWorld(3, 'normal'), p = w.players[0];
    p.weapon = mixed(); p.gems = 100000;
    open(w, 'furnace');
    const gems = p.gems, refines = w.run.refines, cost = spinCost(p.weapon, [false, true, false]);
    w.events.length = 0;
    act(w, { type: 'spin', locked: [false, true, false] });
    expect(p.gems).toBe(gems - cost);
    expect(w.run.refines).toBe(refines + 1);
    expect(w.events.some((e) => e.type === 'spin' && e.landings[1] === 'locked')).toBe(true);
    act(w, { type: 'spin', locked: [true, true, true] });
    expect(p.gems).toBe(gems - cost);
    p.gems = 0; act(w, { type: 'spin', locked: [false, false, false] });
    expect(w.run.refines).toBe(refines + 1);
  });

  it('a spin in town is saved at once; a refused spin saves nothing (outside review, 2026-12-20, bug 4)', () => {
    const w = createWorld(3, 'normal'), p = w.players[0];
    p.weapon = mixed(); p.gems = 100000;
    open(w, 'furnace');
    expect(w.floor.def.kind).not.toBe('fight');
    w.events.length = 0;
    act(w, { type: 'spin', locked: [false, true, false] });
    expect(w.events.some((e) => e.type === 'spin')).toBe(true);
    expect(w.events.some((e) => e.type === 'save')).toBe(true);
    // refused: every reel locked, then too few gems
    w.events.length = 0;
    act(w, { type: 'spin', locked: [true, true, true] });
    p.gems = 0; act(w, { type: 'spin', locked: [false, false, false] });
    expect(w.events.some((e) => e.type === 'spin')).toBe(false);
    expect(w.events.some((e) => e.type === 'save')).toBe(false);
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
    enterTower(w, 0, 1); clearFloor(w);
    expect(w.pickups.some((k) => k.res === id1)).toBe(false);
    // drunk from the belt, once and for good
    p.beltCd = 0;
    run(w, { belt: p.belt.indexOf(id2) + 1 });
    expect(p.blood2[theme]).toEqual([1]);
    expect(packCount(p, id2)).toBe(0);
    enterTower(w, 0, 1); clearFloor(w);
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
    expect(back.cheats).toEqual({ god: false, kill: false, keep: false, enemyHp: 1, loot: 0 });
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

// ---------------------------------------------------------------------------------------------
// Rich ground (owner, 2026-12-20: "spots in floors that are resource nodes guarded by harder enemies"; answer "A")
// ---------------------------------------------------------------------------------------------
describe('rich ground, guarded (handoff task 13, 2026-12-20)', () => {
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

  it('about one floor in two has some, on both styles of floor, never a throne room; it keeps clear of everything and can be walked to', { timeout: FLOOR_TEST_TIME }, () => {
    let floors = 0, meant = 0, found = 0;
    const styles = new Set<string>(), lands = new Set<string>();
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]) {
      const w = createWorld(seed, 'normal');
      for (let s = 0; s < w.run.order.length; s++) for (let fl = 0; fl < segmentAt(w.run, s).floors.length; fl++) {
        enterTower(w, s, fl);
        const f = w.floor, g = groveOf(f), tag = `seed ${seed} ${s}/${fl} ${f.def.title}`;
        if (f.def.final) { expect(g, tag).toBeUndefined(); expect(f.def.grove, tag).toBe(0); continue; }
        floors++;
        if (!f.def.grove) { expect(g, tag).toBeUndefined(); continue; }
        meant++;
        expect(g, `${tag}: meant to have rich ground, and there was no room for it`).toBeTruthy(); // (12 worlds, 2026-12-20: 88 of 88)
        if (!g) continue;
        found++;
        styles.add(f.def.shape === 'rooms' ? 'rooms' : 'natural'); lands.add(f.def.theme);
        expect(g.hidden, tag).toBe(false); // on the map from the start, as a square still to find
        expect(g.name, tag).toBe(LAND_AREAS[f.def.theme].grove.name);
        for (const b of f.areas) if (b !== g) expect(g.tx + g.w <= b.tx || b.tx + b.w <= g.tx || g.ty + g.h <= b.ty || b.ty + b.h <= g.ty, tag).toBe(true);
        expect(inBossRoom(f, g.x, g.y), tag).toBe(false);
        // six spots of the floor's own find, every one of them reachable
        const at = reach(w), spots = f.props.filter((q) => q.kind === 'node' && q.area === g.id);
        expect(spots.length, tag).toBe(6);
        for (const q of spots) { expect(q.look, tag).toBe(floorResource(w)); expect(at(q.x, q.y), `${tag} spot`).toBe(true); }
        // its guards: a band and a champion, stronger than the floor, and you can walk up to them
        const guards = w.enemies.filter((e) => e.area === g.id);
        expect(guards.length, tag).toBeGreaterThanOrEqual(5);
        expect(guards.filter((e) => e.champion).length, tag).toBe(1);
        for (const e of guards) { expect(e.level, tag).toBeGreaterThanOrEqual((f.def.level ?? 1) + GROVE.levels); expect(at(e.x, e.y), `${tag} ${e.type}`).toBe(true); }
      }
    }
    expect(meant / floors).toBeGreaterThan(0.35);
    expect(meant / floors).toBeLessThan(0.65);
    expect(found).toBe(meant);
    expect([...styles].sort()).toEqual(['natural', 'rooms']);
    expect(lands.size).toBe(5);
  });

  it('it clears like any area once its guards fall, and its spots fill again when you walk back down', () => {
    let w: World | null = null, at: [number, number] = [0, 0];
    for (let seed = 1; seed < 40 && !w; seed++) {
      const v = createWorld(seed, 'normal');
      for (let fl = 1; fl < segmentAt(v.run, 0).floors.length - 1 && !w; fl++) { enterTower(v, 0, fl); if (groveOf(v.floor)) { w = v; at = [0, fl]; } }
    }
    expect(w).toBeTruthy();
    const g = groveOf(w!.floor)!, p = w!.players[0];
    expect(areaHint(w!, g)).toMatch(/six gathering spots/);
    for (const e of w!.enemies.filter((q) => q.area === g.id)) killEnemy(w!, e, p);
    w!.enemies = w!.enemies.filter((e) => !e.dead);
    run(w!, {}, 2);
    expect(g.state).toBe('cleared');
    // gather them all, walk down a floor and back: full again
    for (const q of w!.floor.props.filter((x) => x.kind === 'node' && x.area === g.id)) q.open = true;
    enterTower(w!, at[0], at[1] - 1); enterTower(w!, at[0], at[1]);
    const g2 = groveOf(w!.floor)!;
    expect(w!.floor.props.filter((x) => x.kind === 'node' && x.area === g2.id).every((x) => !x.open)).toBe(true);
    expect(w!.enemies.some((e) => e.area === g2.id)).toBe(true);
  });
});

describe('one key press counts once, however many steps run in a frame (outside review, 2026-12-20, bug 1)', () => {
  // The screen gives every step of a frame the same command, and spends its presses after the first step.
  const twice = (w: World, cmd: Partial<InputCmd>) => {
    const c: InputCmd = { ...emptyInput(), aimX: w.players[0].x, aimY: w.players[0].y - 100, ...cmd };
    step(w, { 0: c }); spendPresses(c); step(w, { 0: c });
  };

  it('every press is used up by the first step; what is held stays held', () => {
    const c: InputCmd = { moveX: 1, moveY: -1, aimX: 5, aimY: 6, fire: true, kick: true, art: true, dash: true, parry: true, switchWeapon: true, form: true, skill: true, belt: 2, reload: true, interact: true, actions: [{ type: 'closeMenu' }] };
    spendPresses(c);
    expect(c).toEqual({ ...emptyInput(), moveX: 1, moveY: -1, aimX: 5, aimY: 6, fire: true, kick: true });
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
    p.prof.sword = MASTERY.profLevels[MASTERY.skillAt - 1];
    w.events.length = 0;
    twice(w, { skill: true });
    expect(w.events.filter((e) => e.type === 'skill').length).toBe(1);
  });
});

describe('Fire Lotus: a blast is a hit of the weapon it came from (outside review, 2026-12-20, bug 3)', () => {
  const lotusArena = (slots: (string | null)[] = [null]) => {
    const w = openArena(5), p = w.players[0];
    p.weapon = makeGear(9001, 'lotus', 0); p.weapon.slots = slots; p.weapon.lockSlots = slots.map(() => false);
    p.fireCd = 0; w.events.length = 0;
    return { w, p, g: p.weapon };
  };
  const foe = (w: World, x: number, y: number, hp = 1e7) => { const e = spawnEnemy(w, 'brute', x, y, 1); e.hp = e.maxHp = hp; return e; };
  /** one of the player's lotuses bursts at (x, y) */
  const blast = (w: World, x: number, y: number, o: Partial<Projectile> = {}) => {
    const p = w.players[0], g = p.weapon!, st = effectiveStats(g);
    const pr = spawnProjectile(w, { kind: 'shell', look: 'lotus', fromPlayer: true, ownerId: p.id, gearId: g.id, x, y, vx: 0, vy: 0, damage: 10, explode: st.explodeRadius, critBonus: st.critBonus, lifesteal: st.lifesteal, ...o });
    endProjectile(w, pr, x, y);
  };

  it('a lotus thrown at an enemy gains proficiency and bond', () => {
    const { w, p, g } = lotusArena();
    foe(w, p.x, p.y - 90);
    let burst = false;
    for (let i = 0; i < 120 && !burst; i++) { run(w, { fire: true }); burst = w.events.some((e) => e.type === 'explosion'); }
    expect(burst).toBe(true);
    expect(p.prof.lotus ?? 0).toBeGreaterThan(0);
    expect(g.aff ?? 0).toBeGreaterThan(0);
  });

  it('a blast over three enemies practises once; a kill in it counts as a kill', () => {
    const { w, p, g } = lotusArena();
    const x = p.x, y = p.y - 200;
    foe(w, x - 30, y); foe(w, x + 30, y); foe(w, x, y + 30);
    blast(w, x, y);
    expect(w.events.filter((e) => e.type === 'damage').length).toBe(3);
    expect(p.prof.lotus).toBe(MASTERY.xpHit);
    expect(g.aff).toBe(MASTERY.xpHit);
    foe(w, x + 10, y - 10, 1);
    blast(w, x, y);
    expect(p.prof.lotus).toBe(MASTERY.xpHit * 2 + MASTERY.xpKill);
    // a blast that hurts nobody is no practice
    w.enemies = [];
    blast(w, x, y);
    expect(p.prof.lotus).toBe(MASTERY.xpHit * 2 + MASTERY.xpKill);
  });

  it('Life Drain on it heals once a blast', () => {
    const { w, p } = lotusArena(['lifesteal']);
    const x = p.x, y = p.y - 200;
    foe(w, x - 30, y); foe(w, x + 30, y); foe(w, x, y + 30);
    p.hp = 10;
    blast(w, x, y);
    expect(p.hp).toBeCloseTo(10 + weaponsData.TRAIT_TUNING.lifestealHeal, 6);
  });

  it('Insight on it raises its crit chance; a parried shot still has none of it', () => {
    const crits = (slots: (string | null)[], parried = false) => {
      const { w, p } = lotusArena(slots);
      const x = p.x, y = p.y - 200;
      foe(w, x, y);
      w.events.length = 0;
      for (let i = 0; i < 300; i++) blast(w, x, y, parried ? { parried: true, gearId: undefined } : {});
      const hits = w.events.filter((e) => e.type === 'damage' && !e.toPlayer);
      expect(hits.length).toBe(300);
      return hits.filter((e) => e.type === 'damage' && e.crit).length / hits.length;
    };
    const plain = crits([null, null, null]), sharp = crits(['insight', 'insight', 'insight']);
    expect(plain).toBeLessThan(0.15);
    expect(sharp).toBeGreaterThan(0.35);
    expect(crits(['insight', 'insight', 'insight'], true)).toBeLessThan(0.15);
  });
});

describe('a better Handle or Grip does something (outside review, 2026-12-20, bug 2)', () => {
  /** the numbers a weapon fights with, each turned so that bigger is better */
  const fighting = (g: ReturnType<typeof makeGear>): Record<string, number> => {
    const st = effectiveStats(g);
    return st.melee
      ? { damage: st.damage, fireRate: st.fireRate, reach: st.reach, knockback: st.knockback, arc: st.arc }
      : { damage: st.damage, fireRate: st.fireRate, magSize: st.magSize, recharge: 1 / st.reloadTime, knockback: st.knockback };
  };
  const plain = (baseId: string, rarities: number[]) => {
    const g = makeGear(1, baseId, 0);
    g.slots = g.slots.map(() => null); g.rolls = { damage: 1, fireRate: 1, magSize: 1, reloadTime: 1 };
    g.parts = partsOf(g).map((q, i) => ({ ...q, rarity: rarities[i] }));
    return g;
  };

  it('for every kind of weapon, raising any one part from Grey to Gold makes something better and nothing worse', () => {
    for (const baseId of Object.keys(WEAPON_BASES)) {
      const n = partsOf(makeGear(1, baseId, 0)).length;
      const grey = fighting(plain(baseId, Array(n).fill(0)));
      for (let i = 0; i < n; i++) {
        const up = fighting(plain(baseId, Array.from({ length: n }, (_, j) => (j === i ? 4 : 0))));
        let better = 0;
        for (const [k, v] of Object.entries(up)) {
          const was = grey[k];
          expect(v, `${baseId} part ${i}: ${k}`).toBeGreaterThanOrEqual(was - 1e-9);
          if (v > was + 1e-9) better++;
        }
        expect(better, `${baseId} part ${i} should make something better`).toBeGreaterThan(0);
      }
    }
  });

  it('a weapon with all Grey parts fights exactly as before', () => {
    for (const [baseId, b] of Object.entries(WEAPON_BASES)) {
      const n = partsOf(makeGear(1, baseId, 0)).length;
      const st = effectiveStats(plain(baseId, Array(n).fill(0)));
      expect(st.reach, baseId).toBe(b.melee?.range ?? 0);
      expect(st.knockback, baseId).toBe(b.knockback ?? 0);
      expect(st.reloadTime, baseId).toBe(b.reloadTime);
    }
  });

  it('the Handle and the Grip, by the numbers', () => {
    const t = GEAR_TUNING, gold = RARITIES[4].statMult - 1;
    const sword = effectiveStats(plain('sword', [0, 0, 4])), sword0 = effectiveStats(plain('sword', [0, 0, 0]));
    expect(sword.reach / sword0.reach).toBeCloseTo(1 + gold * t.handleReach, 9);
    expect(sword.knockback / sword0.knockback).toBeCloseTo(1 + gold * t.handleForce, 9);
    const bow = effectiveStats(plain('bow', [0, 0, 4])), bow0 = effectiveStats(plain('bow', [0, 0, 0]));
    expect(bow0.reloadTime / bow.reloadTime).toBeCloseTo(1 + gold * t.gripRecharge, 9);
    expect(bow.knockback).toBe(bow0.knockback); // a ranged weapon's shove is not the Grip's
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

describe("an echo's rarity matches its parts (outside review, 2026-12-20, bug 7)", () => {
  it('the echo of a weapon of mixed parts takes the average of its lowered parts', () => {
    // the review's example: Grey, Red, Gold says Orange overall (2.33 rounds to 2); its echo's parts are Grey, Blue, Orange, which average Blue
    const g = makeGear(1, 'sword', 2);
    g.parts = partsOf(g).map((q, i) => ({ ...q, rarity: [0, 3, 4][i] }));
    g.rarity = overallRarity(g.parts); g.aff = 120; g.parts[1].pulls = 3;
    const c = echoOf(g, 2) as typeof g;
    expect(c.parts!.map((q) => q.rarity)).toEqual([0, 1, 2]);
    expect(c.rarity).toBe(overallRarity(c.parts!));
    expect(c.slots.length).toBe(Math.max(1, RARITIES[c.rarity].slots));
    // its bond and its pulls are left as they were (a question for the owner)
    expect(c.aff).toBe(120);
    expect(c.parts![1].pulls).toBe(3);
    // and many more
    const rng = new Rng(11);
    for (let i = 0; i < 300; i++) {
      const h = rollGear(i, rng);
      h.parts = h.parts!.map((q) => ({ ...q, rarity: rng.int(0, raritiesData.RARITY_MAX) }));
      h.rarity = overallRarity(h.parts);
      const e = echoOf(h, 9999) as typeof h;
      expect(e.rarity).toBe(overallRarity(e.parts!));
      expect(e.slots.length).toBe(Math.min(h.slots.length, Math.max(1, RARITIES[e.rarity].slots))); // (an echo only ever cuts slots)
    }
  });

  it('the echo of a weapon without parts is as before: two tiers down', () => {
    const g = makeGear(1, 'bow', 5);
    delete g.parts;
    const c = echoOf(g, 2) as typeof g;
    expect(c.parts).toBeUndefined();
    expect(c.rarity).toBe(5 - ARMOR_TUNING.echoTiers);
    expect(c.slots.length).toBe(Math.max(1, RARITIES[c.rarity].slots));
  });
});

describe('an emptied vault does not pay again on a floor you walk back down to (outside review, 2026-12-20, bug 8)', () => {
  const vaultOf = (w: World) => w.floor.areas.find((a) => a.activity === 'vault')!;
  const eliteOf = (w: World) => w.floor.areas.find((a) => a.activity === 'elite')!;
  const world = () => {
    for (let seed = 1; seed < 60; seed++) {
      const w = createWorld(seed, 'normal');
      enterTower(w, 0, 0);
      if (w.floor.areas.some((a) => a.activity === 'vault') && w.floor.areas.some((a) => a.activity === 'elite')) return w;
    }
    throw new Error('no first floor with a vault and an arena');
  };
  const paid = (w: World) => ({ areas: w.run.areas, xp: w.players[0].xp + w.players[0].level * 1e6 });

  it('on a first visit the vault is shut, and the champion leaves its key', () => {
    const w = world(), v = vaultOf(w);
    expect(w.floor.again).toBe(false);
    expect(v.doorOpen).toBe(false);
    expect(v.state).toBe('untouched');
    for (const i of v.door) expect(w.floor.tiles[i]).toBe(T_SOLID);
    w.players[0].invuln = 99;
    for (const e of w.enemies) if (e.area === eliteOf(w).id) e.dead = true;
    run(w);
    expect(w.floor.keys).toBe(1);
  });

  it('on a floor entered again, the vault is open and cleared from the start, and walking through it pays nothing', () => {
    const w = world(), p = w.players[0];
    enterTower(w, 0, 1); enterTower(w, 0, 0);
    expect(w.floor.again).toBe(true);
    const v = vaultOf(w);
    expect(v.doorOpen).toBe(true);
    expect(v.state).toBe('cleared');
    for (const i of v.door) expect(w.floor.tiles[i]).toBe(T_FLOOR);
    expect(w.events.some((e) => e.type === 'area' && e.id === v.id)).toBe(false);
    // the champion falls: no key (the vault is not shut)
    p.invuln = 99;
    for (const e of w.enemies) if (e.area === eliteOf(w).id) e.dead = true;
    run(w);
    expect(w.floor.keys).toBe(0);
    // and walking into the vault changes nothing
    const before = paid(w);
    w.events.length = 0; // (the other areas keep their enemies, or they would clear themselves and pay)
    p.x = v.x; p.y = v.y;
    run(w, {}, 30);
    expect(paid(w)).toEqual(before);
    expect(w.events.some((e) => e.type === 'area' && e.id === v.id)).toBe(false);
  });
});

describe("Iron Leg's longer kick reaches trees and stones too (outside review, 2026-12-20, bug 9)", () => {
  /** a tower floor, the player straight below a fruit tree that stands alone, between the plain kick's reach and Iron Leg's */
  const atTree = (iron: boolean) => {
    const w = openArena(5), p = w.players[0];
    w.enemies = [];
    const all = w.floor.props.filter((q) => q.kind === 'decor');
    const t = all.find((q) => q.fruit && !all.some((o) => o !== q && Math.hypot(o.x - q.x, o.y - q.y) < 200))!;
    expect(t).toBeTruthy();
    const k = UNARMED.kick, plain = k.range + 24, longer = k.range * ARMOR_TUNING.ironlegRange + 24;
    expect(longer).toBeGreaterThan(plain + 10);
    p.x = t.x; p.y = t.y + (plain + longer) / 2; p.kickCd = 0; p.invuln = 99;
    p.boots = makeArmor(w.nextId++, 'leather', 2); p.boots.art = iron ? 'ironleg' : null;
    run(w, { kick: true }); // (the helper aims straight up, at the tree)
    return t;
  };

  it('with Iron Leg boots a tree just past the plain kick is shaken; without them it is not', () => {
    const shaken = atTree(true);
    expect(shaken.open).toBe(true);
    expect(shaken.fruit).toBeFalsy();
    const missed = atTree(false);
    expect(missed.open).toBeFalsy();
    expect(missed.fruit).toBe(true);
  });
});

describe('a save with a trait the game does not know (outside review, 2026-12-20, bug 10)', () => {
  it('loads: the weapon is kept, that slot is empty, its other traits stay; the same in storage and the true form', () => {
    const w = createWorld(4, 'normal'), p = w.players[0];
    p.weapon = makeGear(w.nextId++, 'sword', 4);
    p.weapon.slots = ['might', 'splitShotOfOldTimes', 'reach'];
    p.weapon.lockSlots = [false, true, false];
    const stored = makeGear(w.nextId++, 'bow', 3); stored.slots = ['nonsense', 'insight'];
    w.run.storage.push(stored);
    const held = makeGear(w.nextId++, 'dart', 2); held.slots = ['toString'];
    w.vault.push(held);
    const data = migrate(JSON.parse(JSON.stringify(toSave(w))))!;
    expect(data.run).not.toBe(null);
    const q = fromSave(data, 1)!;
    expect(q).toBeTruthy();
    const g = q.players[0].weapon!;
    expect(g.baseId).toBe('sword');
    expect(g.slots).toEqual(['might', null, 'reach']);
    expect(g.lockSlots).toEqual([false, true, false]); // (the slot itself is kept)
    expect((q.run.storage[0] as typeof stored).slots).toEqual([null, 'insight']);
    expect((q.vault[0] as typeof held).slots).toEqual([null]);
  });
});
