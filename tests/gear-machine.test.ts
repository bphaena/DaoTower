// Tests for the game rules: gear: the furnace, robes and boots, weapon parts and the slot machine.
// (Split out of tests/sim.test.ts, handoff task 23, 2026-12-21: the blocks are as they were, in the same order.)
import { describe, expect, it } from 'vitest';
import * as armorData from '../src/data/armor';
import { ARMOR_TUNING, ARTS, ROBE_STATS } from '../src/data/armor';
import { artPower } from '../src/sim/sums';
import { DIFFICULTIES, DROPS, SPARES, UNARMED } from '../src/data/balance';
import * as raritiesData from '../src/data/rarities';
import { RARITIES } from '../src/data/rarities';
import * as weaponsData from '../src/data/weapons';
import { GEAR_TUNING, PART_SLOTS, STAT_LINES, TRAITS, WEAPON_BASES } from '../src/data/weapons';
import { echoOf, overallRarity, partsOf, rollGear } from '../src/sim/gear';
import { spawnEnemy } from '../src/sim/enemies';
import { armorStats, armorTier, effectiveStats, gearTraits, isArmor, makeArmor, makeGear, rollArmor, rollTrait, traitLabel, traitName, traitPool, traitPower, traitSlots, traitText, traitsOf, wornStats } from '../src/sim/gear';
import { Rng } from '../src/sim/rng';
import { fromSave, migrate, toSave } from '../src/sim/save';
import { MACHINE } from '../src/data/machine';
import { MATERIAL_FORMS } from '../src/data/materials';
import { FLOOR_RESOURCE, LAND_FRUIT, RESOURCES } from '../src/data/resources';
import { formsOf, isMaterial, materialLand, materialNote, materialWords, packMaterials } from '../src/sim/materials';
import { feedMaterial, heatPriceMult, offerFor, previewTake, settleSpin, takeSpin } from '../src/sim/machine';
import { addToPack, packCount } from '../src/sim/inventory';
import { SCENARIOS } from '../src/data/testroom';
import { createTestWorld } from '../src/sim/testroom';
import { feedSpare, fedChance, fedOf, materialOdds } from '../src/sim/machine';
import { makeParts } from '../src/sim/gear';
import { LAND_ELEMENTS } from '../src/data/elements';
import { MATERIALS } from '../src/data/materials';
import { partName } from '../src/sim/partnames';
import { skillFits } from '../src/sim/partskills';
import { PART_SKILLS } from '../src/data/mastery';
import { stepProjectiles } from '../src/sim/combat';
import { levelDamageMult } from '../src/sim/core';
import { TRAIT_TUNING } from '../src/data/weapons';
import { T_SOLID } from '../src/sim/types';
import { TILE } from '../src/data/balance';
import { applySpin, featureChance, featureWeights, feedHeat, freeSpin, heatAfterPull, heatFull, heatOf, heatShare, leanOf, riseChance, rollSpin, spinMend, wornDiscount, spinCost } from '../src/sim/sim';
import { createWorld, enterTower, repairCost } from '../src/sim/sim';
import { addSpare, dropHand, dropSpare, handToSpare, interactTarget, spareToHand, sparesFull } from '../src/sim/sim';
import { tileAtWorld, tileHeight } from '../src/sim/map';
import { type World } from '../src/sim/types';
import { run, act, open, dummy, openArena, die, dieThere, setTraits } from './helpers';

describe('4b. gear and the refining furnace', () => {
  it('rarer weapons are stronger, and melee weapons only get inscriptions that make sense for them', () => {
    expect(effectiveStats(makeGear(1, 'dart', 4)).damage).toBeGreaterThan(effectiveStats(makeGear(1, 'dart', 0)).damage);
    for (const id of traitPool('sword')) expect(TRAITS[id].only).not.toBe('ranged');
    for (const id of traitPool('dart')) expect(TRAITS[id].only).not.toBe('melee');
  });
  it('robes and boots are made with parts (found ones too)', () => {
    for (let seed = 1; seed < 40; seed++) {
      const rng = new Rng(seed);
      const robe = rollArmor(seed, rng, 1, 7, 'robe', 'demons'), boots = rollArmor(seed + 100, rng, 1, 7, 'boots');
      expect(robe.parts!.map((q) => q.slot)).toEqual(['cloth', 'lining', 'sash']);
      expect(boots.parts!.map((q) => q.slot)).toEqual(['sole', 'upper', 'binding']);
      for (const q of robe.parts!) { expect(q.rarity).toBe(robe.rarity); expect(q.land).toBe('demons'); expect(Object.keys(q.els ?? {})).toEqual(['fire']); }
      for (const q of boots.parts!) { expect(q.rarity).toBe(boots.rarity); expect(q.land).toBeNull(); }
      if (robe.art) expect(ARTS[robe.art].slot).toBe('robe');
      if (boots.art) expect(ARTS[boots.art].slot).toBe('boots');
      expect(robe.stat).not.toBeNull();
    }
  });
});

// Robes and boots are made of three parts and go to the slot machine (owner, 2026-12-22: "I want robes and boots to
// spin the same as weapons", archive N89; their parts: "A is good", N91). The old refining of them is gone.
describe('robes and boots: three parts each, spun at the slot machine like a weapon', () => {
  const robed = () => {
    const w = createWorld(3, 'normal'), p = w.players[0];
    p.gems = 1e6; p.machines = ['furnace'];
    p.robe = makeArmor(w.nextId++, 'battle', 3, new Rng(2)); p.robe.spun = 1;
    p.boots = makeArmor(w.nextId++, 'sandals', 2, new Rng(3)); p.boots.spun = 1;
    open(w, 'furnace'); w.events.length = 0;
    return { w, p, robe: p.robe, boots: p.boots };
  };

  it('each number is multiplied by the tier of the part that holds it: Cloth or Upper the armour, Lining the stat, Sole the speed, Sash the art', () => {
    const robe = makeArmor(1, 'battle', 2), boots = makeArmor(2, 'sandals', 2);
    const base = armorStats(robe), feet = armorStats(boots);
    expect(armorTier(robe, 'armor')).toBe(2);
    robe.parts![0].rarity = 5; // the Cloth
    expect(armorStats(robe).armor).toBeGreaterThan(base.armor); expect(armorStats(robe).stat!.value).toBe(base.stat!.value);
    robe.parts![0].rarity = 2; robe.parts![1].rarity = 5; // the Lining
    expect(armorStats(robe).armor).toBe(base.armor); expect(armorStats(robe).stat!.value).toBeGreaterThan(base.stat!.value);
    boots.parts![0].rarity = 5; // the Sole
    expect(armorStats(boots).speed).toBeGreaterThan(feet.speed); expect(armorStats(boots).armor).toBe(feet.armor);
    boots.parts![0].rarity = 2; boots.parts![1].rarity = 5; // the Upper
    expect(armorStats(boots).speed).toBe(feet.speed); expect(armorStats(boots).armor).toBeGreaterThan(feet.armor);
    // the Sash's tier is the art's power
    const w = createWorld(3, 'normal'), p = w.players[0];
    p.robe = makeArmor(3, 'daoist', 2); p.robe.art = 'fire';
    const power = artPower(p);
    p.robe.parts![2].rarity = 6;
    expect(artPower(p)).toBeGreaterThan(power);
    p.robe.parts![2].rarity = 2; p.robe.parts![0].rarity = 6;
    expect(artPower(p)).toBe(power);
    // a Sole's roll moves the speed a little; boots from before have a roll of 1
    boots.parts![1].rarity = 2; boots.statRoll = 1.3;
    expect(armorStats(boots).speed).toBeCloseTo(feet.speed * (1 + 0.3 * ARMOR_TUNING.bootSpeedRoll));
  });

  it('a pull of a robe is paid for, mends it a little, and changes nothing else until its new parts are taken, reel by reel', () => {
    const { w, p, robe } = robed();
    robe.durability = 50;
    act(w, { type: 'furnaceItem', item: 'robe' });
    const before = JSON.stringify({ ...robe, durability: 0, spun: 0 }), cost = spinCost(robe, [false, true, false], p), weapon = JSON.stringify(p.weapon);
    expect(cost).toBeGreaterThan(0);
    act(w, { type: 'spin', locked: [false, true, false] });
    expect(p.gems).toBe(1e6 - cost);
    expect(robe.durability).toBe(50 + 2 * MACHINE.mendPerReel);
    const o = p.offer!;
    expect(offerFor(robe, o)).toBe(true);
    expect(o.parts[1]).toBeNull(); expect(o.parts[0]!.slot).toBe('cloth'); expect(o.parts[2]!.slot).toBe('sash');
    expect({ ...JSON.parse(JSON.stringify(robe)), durability: 100, spun: 1 }).toEqual({ ...JSON.parse(before), durability: 100, spun: 1 });
    expect(w.events.some((e) => e.type === 'spin' && e.gearId === robe.id && e.landings[1] === 'locked')).toBe(true);
    // take the Cloth only: its tier, its material and its armour roll come; the stat and the art stay
    const stat = [robe.stat, robe.statRoll], art = robe.art, lining = JSON.stringify(robe.parts![1]), sash = JSON.stringify(robe.parts![2]);
    act(w, { type: 'takeParts', reels: [true, false, false] });
    expect(robe.roll).toBe(o.rolls.armor);
    expect(robe.parts![0].land).toBe(o.parts[0]!.land); expect(robe.parts![0].rarity).toBe(o.parts[0]!.rarity);
    expect([robe.stat, robe.statRoll]).toEqual(stat); expect(robe.art).toBe(art);
    expect(JSON.stringify(robe.parts![1])).toBe(lining); expect(JSON.stringify(robe.parts![2])).toBe(sash);
    expect(robe.rarity).toBe(overallRarity(robe.parts!));
    expect(JSON.stringify(p.weapon)).toBe(weapon);
    expect(p.offer).toBeNull();
  });

  it('a new Lining brings an extra stat, a new Sash or Binding an art or none, a new Sole a speed roll', () => {
    const { w, p, robe, boots } = robed();
    act(w, { type: 'furnaceItem', item: 'robe' });
    const stats = new Set<string>(), arts = new Set<string | null>();
    for (let i = 0; i < 60; i++) {
      robe.durability = 100; p.heat = {};
      act(w, { type: 'spin', locked: [true, false, false] });
      const o = p.offer!;
      expect(o.parts[0]).toBeNull();
      expect(ROBE_STATS[o.parts[1]!.stat!]).toBeDefined();
      const offered = o.parts[2]!.skill?.id ?? null;
      if (offered) expect(ARTS[offered].slot).toBe('robe');
      act(w, { type: 'takeParts', reels: [false, true, true] });
      expect(robe.stat).toBe(o.parts[1]!.stat); expect(robe.statRoll).toBe(o.rolls.stat); expect(robe.art).toBe(offered);
      // (on the robe itself the part is only its tier and its material: the stat and the art are the robe's)
      expect(robe.parts![1].stat).toBeUndefined(); expect(robe.parts![2].skill).toBeUndefined();
      stats.add(robe.stat!); arts.add(robe.art);
    }
    expect(stats.size).toBeGreaterThan(2); expect(arts.has(null)).toBe(true); expect(arts.size).toBeGreaterThan(1);
    // boots: the Sole brings a speed roll, the Binding an art of boots
    act(w, { type: 'furnaceItem', item: 'boots' });
    const seen = new Set<number>(), feet = new Set<string | null>();
    for (let i = 0; i < 60; i++) {
      boots.durability = 100; p.heat = {};
      act(w, { type: 'spin', locked: [false, true, false] });
      const o = p.offer!;
      act(w, { type: 'takeParts', reels: [true, false, true] });
      expect(boots.statRoll).toBe(o.rolls.speed); expect(boots.stat).toBeNull();
      if (boots.art) expect(ARTS[boots.art].slot).toBe('boots');
      seen.add(boots.statRoll); feet.add(boots.art);
    }
    expect(seen.size).toBeGreaterThan(10); expect(feet.has(null)).toBe(true);
  });

  it('the land the machine stands in, and what was fed, decide what a robe\'s new parts are made of; feeding works with a robe in the furnace', () => {
    const { w, p, robe } = robed();
    act(w, { type: 'furnaceItem', item: 'robe' });
    p.pack = { rawsilk: 12 };
    for (let i = 0; i < 6; i++) act(w, { type: 'feedMaterial', id: 'rawsilk' });
    expect(p.pack.rawsilk).toBe(6);
    expect(fedChance(p)).toBeCloseTo(Math.min(MACHINE.fedMost, 6 * MACHINE.fedPerPart));
    expect(heatOf(p)).toBeGreaterThan(0);
    act(w, { type: 'spin', locked: [false, false, false] });
    const silk = p.offer!.parts.filter((q) => q!.land === 'spiders').length;
    expect(silk).toBeGreaterThanOrEqual(1);
    act(w, { type: 'takeParts', reels: [true, true, true] });
    expect(robe.parts!.filter((q) => q.land === 'spiders').length).toBe(silk);
  });

  it('a robe\'s first pull is free; a broken robe is pulled like any other, mends a little and never drops a tier (owner, archive N122)', () => {
    const w = createWorld(3, 'normal'), p = w.players[0];
    p.gems = 500; p.machines = ['furnace'];
    p.robe = makeArmor(w.nextId++, 'daoist', 3, new Rng(5));
    open(w, 'furnace'); act(w, { type: 'furnaceItem', item: 'robe' });
    expect(freeSpin(p.robe, p)).toBe(true);
    act(w, { type: 'spin', locked: [false, false, false] });
    expect(p.gems).toBe(500); expect(p.robe.durability).toBe(GEAR_TUNING.maxDurability); expect(p.robe.spun).toBe(1);
    p.offer = null; p.gems = 1e6;
    for (let i = 0; i < 100; i++) {
      const a = makeArmor(w.nextId++, 'daoist', 3, new Rng(i + 1)); a.spun = 1; a.durability = 0; p.robe = a; p.heat = {};
      const tiers = a.parts!.map((q) => q.rarity), gems = p.gems;
      act(w, { type: 'spin', locked: [false, false, false] });
      expect(p.gems).toBeLessThan(gems); // broken, and pulled all the same
      expect(a.durability).toBe(3 * MACHINE.mendPerReel);
      expect(a.parts!.map((q) => q.rarity)).toEqual(tiers);
      for (const q of p.offer!.parts) expect(q!.rarity).toBeGreaterThanOrEqual(3);
      act(w, { type: 'takeParts', reels: [false, false, false] });
    }
  });

  it('a robe or boots from before they had parts gets plain parts of its own rarity, and boots are as fast as they were; nonsense parts are replaced', () => {
    const w = createWorld(3, 'normal'), p = w.players[0];
    p.robe = makeArmor(w.nextId++, 'battle', 4, new Rng(2)); p.boots = makeArmor(w.nextId++, 'sandals', 3, new Rng(3));
    const data = JSON.parse(JSON.stringify(toSave(w)));
    data.version = 10;
    const r = data.run.players[0].robe, b = data.run.players[0].boots;
    delete r.parts; delete b.parts; r.locks = ['stat']; b.statRoll = 1.3;
    const plain = { ...makeArmor(1, 'sandals', 3), statRoll: 1 };
    const back = fromSave(migrate(data)!, 1)!.players[0];
    expect(back.robe!.parts).toEqual([{ slot: 'cloth', rarity: 4, land: null }, { slot: 'lining', rarity: 4, land: null }, { slot: 'sash', rarity: 4, land: null }].map((q) => ({ ...q, els: undefined })));
    expect(back.robe!.locks).toBeUndefined();
    expect(back.boots!.statRoll).toBe(1);
    expect(armorStats(back.boots!).speed).toBeCloseTo(armorStats(plain).speed);
    expect(migrate(data)!.version).toBe(15);
    // saved again and loaded: the parts stay as they are
    back.robe!.parts![0] = { slot: 'cloth', rarity: 6, land: 'swamp', els: { water: 0.5, wood: 0.4 } };
    const w2 = fromSave(migrate(JSON.parse(JSON.stringify(toSave({ ...w, players: [back] } as World))))!, 1)!;
    expect(w2.players[0].robe!.parts![0]).toEqual({ slot: 'cloth', rarity: 6, land: 'swamp', els: { water: 0.5, wood: 0.4 } });
    // nonsense
    const bad = JSON.parse(JSON.stringify(toSave(w)));
    bad.run.players[0].robe.parts = [{ slot: 'sash', rarity: 1, land: null }, null, 7];
    expect(fromSave(migrate(bad)!, 1)!.players[0].robe!.parts!.map((q) => q.slot)).toEqual(['cloth', 'lining', 'sash']);
  });

  it('while a pull\'s new parts wait for an answer, the furnace does not let you put something else in', () => {
    const { w, p, robe } = robed();
    act(w, { type: 'furnaceItem', item: 'robe' });
    act(w, { type: 'spin', locked: [false, false, false] });
    act(w, { type: 'furnaceItem', item: 'weapon' });
    expect(p.menu!.item).toBe('robe');
    act(w, { type: 'takeParts', reels: [false, false, false] });
    act(w, { type: 'furnaceItem', item: 'weapon' });
    expect(p.menu!.item).toBe('weapon');
    expect(robe.spun).toBe(2);
  });

  it('the test room has a scene for it: a Demon robe of three tiers with Fire Blast, Silk boots, and a furnace to spin them at', () => {
    const w = createTestWorld(7, 'worn'), p = w.players[0];
    expect(p.robe!.parts!.map((q) => [q.slot, q.rarity, q.land])).toEqual([['cloth', 2, 'demons'], ['lining', 1, 'demons'], ['sash', 3, 'demons']]);
    expect(p.robe!.art).toBe('fire'); expect(p.robe!.rarity).toBe(2);
    expect(p.boots!.parts!.every((q) => q.land === 'spiders')).toBe(true);
    open(w, 'furnace');
    act(w, { type: 'furnaceItem', item: 'boots' });
    act(w, { type: 'spin', locked: [false, false, false] });
    expect(p.offer!.gearId).toBe(p.boots!.id);
    expect(p.offer!.parts.map((q) => q!.slot)).toEqual(['sole', 'upper', 'binding']);
  });

  it('an echo of a robe is two tiers weaker in every part', () => {
    const robe = makeArmor(1, 'battle', 5, new Rng(2));
    robe.parts![0].rarity = 7; robe.parts![2].rarity = 1;
    const e = echoOf(robe, 2) as typeof robe;
    expect(e.parts!.map((q) => q.rarity)).toEqual([5, 3, 0]);
    expect(e.rarity).toBe(overallRarity(e.parts!));
    expect((e.parts![0] as { traits?: unknown }).traits).toBeUndefined();
  });
});

describe('weapons are made of a list of parts (owner, 2026-12-19); step 1: nothing a player can see changes', () => {
  it('a new weapon has its kind\'s parts, all of the weapon\'s rarity, and fights exactly as one without parts', () => {
    for (const id of Object.keys(WEAPON_BASES)) for (const rarity of [0, 2, 5]) {
      const g = makeGear(1, id, rarity, new Rng(7 + rarity));
      expect(partsOf(g).map((q) => q.slot), id).toEqual(PART_SLOTS[WEAPON_BASES[id].melee ? 'melee' : 'ranged'].map((s) => s.slot));
      expect(g.parts!.every((q) => q.rarity === rarity), id).toBe(true);
      for (const q of g.parts!) { q.traits = q.traits!.map(() => null); delete q.skill; } // (traits and skills live on parts: a weapon without parts has none)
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
    g.parts!.push({ slot: 'tassel', rarity: 6, land: null });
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
      for (const q of g.parts!) expect(q.traits!.length).toBe(traitSlots(q.rarity)); // each part has the trait slots of its own tier
      expect(g.mag).toBe(effectiveStats(g).magSize);
      if (new Set(rs).size > 1) mixed++;
    }
    expect(mixed).toBeGreaterThan(100);
    expect(overallRarity([{ slot: 'a', rarity: 0, land: null }, { slot: 'b', rarity: 2, land: null }, { slot: 'c', rarity: 6, land: null }])).toBe(3);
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
    data.run.players[0].weapon.parts = [{ slot: 'blade', rarity: 99, land: null }];
    expect(fromSave(migrate(data)!, 1)!.players[0].weapon!.parts).toBeUndefined();
  });
  it('a save from the machine\'s first version: the pulls counted on each part are dropped, and a weapon that was pulled is not given a free pull', () => {
    const w = createWorld(3, 'normal'), p = w.players[0];
    p.weapon = makeGear(9001, 'sword', 3, new Rng(2)); p.offhand = makeGear(9002, 'dart', 1, new Rng(3));
    const data = JSON.parse(JSON.stringify(toSave(w)));
    for (const q of data.run.players[0].weapon.parts) q.pulls = 0;
    data.run.players[0].weapon.parts[1].pulls = 2.4;
    for (const q of data.run.players[0].offhand.parts) q.pulls = 0;
    const back = fromSave(migrate(data)!, 1)!.players[0];
    expect(back.weapon!.parts!.length).toBe(3);
    expect(back.weapon!.parts!.some((q) => 'pulls' in q)).toBe(false);
    expect(freeSpin(back.weapon!)).toBe(false);
    expect(back.offhand!.parts!.some((q) => 'pulls' in q)).toBe(false);
    expect(freeSpin(back.offhand!)).toBe(true);
  });
});

describe('the slot machine\'s rules, second version: lock reels, spin the rest for new numbers, paid in gems (owner, 2026-12-20; no longer in durability: 2026-12-23, archive N122)', () => {
  const mixed = () => { const g = makeGear(1, 'sword', 2, new Rng(4)); g.parts = [{ slot: 'blade', rarity: 3, land: null, traits: [null] }, { slot: 'hilt', rarity: 2, land: null, traits: [null] }, { slot: 'handle', rarity: 1, land: null, traits: [null] }]; g.spun = 1; return g; }; // (already pulled once: its free pull is spent)

  it('the price goes by the reels that spin; a locked part is never touched; a pull never drops a tier', () => {
    const g = mixed();
    const all = spinCost(g, [false, false, false]);
    expect(spinCost(g, [true, false, false]) + spinCost(g, [false, true, true])).toBeCloseTo(all, -1);
    expect(spinCost(g, [true, true, true])).toBe(0);
    expect(spinCost(g, [false, true, true])).toBeGreaterThan(spinCost(g, [true, true, false])); // a rarer part costs more to spin
    const rng = new Rng(9);
    for (let i = 0; i < 200; i++) {
      g.durability = GEAR_TUNING.maxDurability;
      const before = JSON.parse(JSON.stringify(g));
      const r = rollSpin(g, [true, false, true], rng);
      expect(r.landings[0]).toBe('locked'); expect(r.landings[2]).toBe('locked');
      expect(r.landings[1]).toBe('same');
      expect(r.jackpot).toBe(false); expect(r.free).toBe(false);
      applySpin(g, r);
      expect(g.parts![0]).toEqual(before.parts[0]);
      expect(g.parts![2]).toEqual(before.parts[2]);
      expect(g.rolls.damage).toBe(before.rolls.damage); // the blade's line
      expect(g.rolls.magSize).toBe(before.rolls.magSize); // the handle's lines
      expect(g.spun).toBe(before.spun + 1);
      expect(g.durability).toBe(GEAR_TUNING.maxDurability); // whole, and still whole
      expect(g.parts![1].rarity).toBe(before.parts[1].rarity); // a regular pull never changes a tier
      expect(g.rarity).toBe(overallRarity(g.parts!));
    }
  });

  it('a pull wears nothing and mends a little, never past whole; a broken weapon can be pulled, and no pull drops a tier ("Spinning a weapon should not use durability anymore, in fact it should repair it, very slowly": owner, archive N122)', () => {
    const g = mixed();
    g.durability = 40;
    expect(spinMend(g, [false, false, false])).toBe(3 * MACHINE.mendPerReel);
    expect(spinMend(g, [true, false, true])).toBe(MACHINE.mendPerReel);
    expect(spinMend(g, [true, true, true])).toBe(0);
    expect(3 * MACHINE.mendPerReel).toBeLessThanOrEqual(5); // "very slowly": twenty pulls and more to mend a broken weapon
    g.durability = GEAR_TUNING.maxDurability - 1;
    expect(spinMend(g, [false, false, false])).toBe(1);
    g.durability = GEAR_TUNING.maxDurability;
    expect(spinMend(g, [false, false, false])).toBe(0);
    // the dice: with the weapon at 0, nothing ever lands lower, and the pull mends it
    const rng = new Rng(33);
    for (let i = 0; i < 1000; i++) {
      const h = mixed(); h.durability = 0;
      const r = rollSpin(h, [false, true, true], rng);
      expect(r.landings).toEqual(['same', 'locked', 'locked']);
      expect(r.tiers).toEqual(h.parts!.map((q) => q.rarity));
      expect(r.mend).toBe(MACHINE.mendPerReel);
    }
    // at the furnace: a broken weapon is pulled like any other, and comes out a little mended
    const h = mixed(); h.durability = 0;
    const w = createWorld(3, 'normal'), p = w.players[0];
    p.weapon = h; p.gems = 100000; p.machines = ['furnace'];
    open(w, 'furnace'); w.events.length = 0;
    const tiers = h.parts!.map((q) => q.rarity), cost = spinCost(h, [false, false, false], p);
    act(w, { type: 'spin', locked: [false, false, false] });
    expect(w.events.some((e) => e.type === 'spin' && !e.free)).toBe(true);
    expect(p.gems).toBe(100000 - cost);
    expect(h.durability).toBe(3 * MACHINE.mendPerReel);
    expect(h.parts!.map((q) => q.rarity)).toEqual(tiers);
  });

  it('a pull costs more than it did, and less the more worn the weapon is: 30% off at 30% durability and below ("up to like 30% if it\'s under 30%" ... "over all should be a bit more expensive to spin, esp with a full health weapon": owner, archive N122)', () => {
    const g = mixed(), all = [false, false, false];
    expect(MACHINE.wornOff).toBeCloseTo(0.3, 5); expect(MACHINE.wornAt).toBe(30);
    expect(wornDiscount(g)).toBe(0);
    g.durability = 65; expect(wornDiscount(g)).toBeCloseTo(0.15, 5); // half way down to 30
    g.durability = 30; expect(wornDiscount(g)).toBeCloseTo(0.3, 5);
    g.durability = 0; expect(wornDiscount(g)).toBeCloseTo(0.3, 5); // no more than that
    // the price follows it
    g.durability = GEAR_TUNING.maxDurability;
    const whole = spinCost(g, all);
    g.durability = 65; const half = spinCost(g, all);
    g.durability = 30; const worn = spinCost(g, all);
    g.durability = 5; const wrecked = spinCost(g, all);
    expect(half).toBeLessThan(whole); expect(worn).toBeLessThan(half); expect(wrecked).toBe(worn);
    expect(worn / whole).toBeCloseTo(0.7, 1);
    // against the old price (three reels cost what a refining did): a whole weapon pays clearly more, a worn one about what it did
    const old = g.parts!.reduce((s, q) => s + (GEAR_TUNING.baseRefineCost * RARITIES[q.rarity].refineCostMult) / 3, 0);
    expect(whole / old).toBeGreaterThan(1.2); expect(whole / old).toBeLessThan(1.6);
    expect(worn / old).toBeGreaterThan(0.85); expect(worn / old).toBeLessThan(1.1);
    // the heat still adds to it, on top
    const p = createWorld(3, 'normal').players[0]; p.machines = ['furnace'];
    g.durability = GEAR_TUNING.maxDurability;
    const cold = spinCost(g, all, p);
    p.heat.furnace = heatFull(g);
    expect(spinCost(g, all, p)).toBeGreaterThan(cold);
    // robes and boots follow the same rule
    const robe = makeArmor(77, 'battle', 3, new Rng(2)); robe.spun = 1;
    const robeWhole = spinCost(robe, all);
    robe.durability = 20;
    expect(spinCost(robe, all) / robeWhole).toBeCloseTo(0.7, 1);
    expect(spinMend(robe, all)).toBe(3 * MACHINE.mendPerReel);
  });

  it('a weapon\'s first pull is free: no gems, and it mends like any other (owner, 2026-12-21)', () => {
    const fresh = () => { const g = makeGear(1, 'sword', 2, new Rng(4)); g.durability = 1; return g; }; // never pulled, and nearly broken
    const g = fresh(), all = [false, false, false];
    expect(freeSpin(g)).toBe(true);
    expect(spinCost(g, all)).toBe(0);
    const rng = new Rng(5);
    for (let i = 0; i < 500; i++) { const r = rollSpin(fresh(), all, rng); expect(r.free).toBe(true); expect(r.mend).toBe(3 * MACHINE.mendPerReel); }
    // at the furnace, with no gems at all
    const w = createWorld(3, 'normal'), p = w.players[0];
    p.weapon = g; p.gems = 0;
    open(w, 'furnace'); w.events.length = 0;
    act(w, { type: 'spin', locked: all });
    expect(w.events.some((e) => e.type === 'spin' && e.free)).toBe(true);
    expect(p.gems).toBe(0);
    expect(g.durability).toBe(1 + 3 * MACHINE.mendPerReel);
    expect(g.spun).toBe(1);
    // only the first: the second is paid for, so with no gems it is refused
    expect(freeSpin(g)).toBe(false);
    expect(spinCost(g, all)).toBeGreaterThan(0);
    w.events.length = 0;
    act(w, { type: 'spin', locked: all });
    expect(w.events.some((e) => e.type === 'spin')).toBe(false);
  });

  it('your first pull at a machine you have not used in this life is free too, even with a weapon pulled before (owner, 2026-12-21: "C both")', () => {
    const w = createWorld(3, 'normal'), p = w.players[0], all = [false, false, false];
    const g = mixed(); g.durability = 3; // pulled before, and nearly broken
    expect(p.machines).toEqual([]);
    expect(freeSpin(g)).toBe(false); // the weapon alone earns nothing
    expect(freeSpin(g, p)).toBe(true); // the machine is new to you
    expect(spinCost(g, all, p)).toBe(0);
    p.weapon = g; p.gems = 0;
    open(w, 'furnace'); w.events.length = 0;
    act(w, { type: 'spin', locked: all });
    expect(w.events.some((e) => e.type === 'spin' && e.free)).toBe(true);
    expect(g.durability).toBe(3 + 3 * MACHINE.mendPerReel);
    expect(p.machines).toEqual(['furnace']);
    // once only: the next pull is paid for
    expect(freeSpin(g, p)).toBe(false);
    w.events.length = 0;
    act(w, { type: 'spin', locked: all });
    expect(w.events.some((e) => e.type === 'spin')).toBe(false);
    // a weapon never pulled still gets its own free pull at a machine you know
    const fresh = makeGear(2, 'sword', 2, new Rng(8));
    expect(freeSpin(fresh, p)).toBe(true);
    // and it is remembered in the save, for this life only
    const back = fromSave(migrate(JSON.parse(JSON.stringify(toSave(w))))!, 1)!.players[0];
    expect(back.machines).toEqual(['furnace']);
    expect(createWorld(4, 'normal').players[0].machines).toEqual([]);
  });

  it('every reel spinning and every part rising is a breakthrough, which comes out whole; any other pull mends only its little', () => {
    const g = mixed(); g.durability = 10;
    applySpin(g, { landings: ['up', 'up', 'up'], tiers: [4, 3, 2], parts: [], feature: true, heat: 0, all: false, landed: [], from: [], rolls: { ...g.rolls }, jackpot: true, free: false, mend: 3 });
    expect(g.parts!.map((x) => x.rarity)).toEqual([4, 3, 2]);
    expect(g.rarity).toBe(3);
    expect(g.breakthroughs).toBe(1);
    expect(g.durability).toBe(GEAR_TUNING.maxDurability);
    const h = mixed(); h.durability = 60;
    applySpin(h, { landings: ['same', 'same', 'same'], tiers: [3, 2, 1], parts: [], feature: false, heat: 0, all: false, landed: [], from: [], rolls: { ...h.rolls }, jackpot: false, free: false, mend: 3 });
    expect(h.durability).toBe(63);
  });

  it('at the furnace: the spin is paid for, counted, and refused with every reel locked or too few gems', () => {
    const w = createWorld(3, 'normal'), p = w.players[0];
    p.weapon = mixed(); p.gems = 100000; p.machines = ['furnace'];
    p.weapon.durability = 80;
    open(w, 'furnace');
    const gems = p.gems, refines = w.run.refines, cost = spinCost(p.weapon, [false, true, false], p);
    w.events.length = 0;
    act(w, { type: 'spin', locked: [false, true, false] });
    expect(p.gems).toBe(gems - cost);
    expect(cost).toBeGreaterThan(0);
    expect(p.weapon.durability).toBe(80 + 2 * MACHINE.mendPerReel);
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
    g.rolls = { damage: 1, fireRate: 1, magSize: 1, reloadTime: 1 };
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

describe("an echo's rarity matches its parts (outside review, 2026-12-20, bug 7)", () => {
  it('the echo of a weapon of mixed parts takes the average of its lowered parts', () => {
    // the review's example: Grey, Red, Gold says Orange overall (2.33 rounds to 2); its echo's parts are Grey, Blue, Orange, which average Blue
    const g = makeGear(1, 'sword', 2);
    g.parts = partsOf(g).map((q, i) => ({ ...q, rarity: [0, 3, 4][i] }));
    g.rarity = overallRarity(g.parts); g.aff = 120; g.spun = 3;
    const c = echoOf(g, 2) as typeof g;
    expect(c.parts!.map((q) => q.rarity)).toEqual([0, 1, 2]);
    expect(c.rarity).toBe(overallRarity(c.parts!));
    // its bond and its pulls are left as they were (a question for the owner)
    expect(c.aff).toBe(120);
    expect(c.spun).toBe(3);
    // and many more
    const rng = new Rng(11);
    for (let i = 0; i < 300; i++) {
      const h = rollGear(i, rng);
      h.parts = h.parts!.map((q) => ({ ...q, rarity: rng.int(0, raritiesData.RARITY_MAX) }));
      h.rarity = overallRarity(h.parts);
      const e = echoOf(h, 9999) as typeof h;
      expect(e.rarity).toBe(overallRarity(e.parts!));
      for (const q of e.parts!) { expect(q.traits!.length).toBe(traitSlots(q.rarity)); for (const t of q.traits!) if (t) expect(t.tier).toBeLessThanOrEqual(q.rarity); } // (its traits are no better than its lowered parts)
    }
  });

  it('the echo of a weapon without parts is as before: two tiers down', () => {
    const g = makeGear(1, 'bow', 5);
    delete g.parts;
    const c = echoOf(g, 2) as typeof g;
    expect(c.parts).toBeUndefined();
    expect(c.rarity).toBe(5 - ARMOR_TUNING.echoTiers);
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

describe('spare weapons in the pack: tap E to pack, hold E to swap (owner, 2026-12-20 and 2026-12-21)', () => {
  const HOLD = Math.ceil(SPARES.hold * 60) + 2; // steps of the rules that are surely longer than the hold
  /** in the tower, a weapon in each hand, standing on a weapon on the ground */
  const standing = (difficulty: 'normal' | 'hard' = 'normal') => {
    const w = createWorld(5, difficulty); enterTower(w, 0, 0);
    w.enemies = []; w.floor.areas = [];
    const p = w.players[0];
    p.offhand = makeGear(w.nextId++, 'sword', 1, new Rng(2));
    const lay = (rarity = 3) => { const g = makeGear(w.nextId++, 'dart', rarity, new Rng(rarity + 9)); w.pickups.push({ id: w.nextId++, kind: 'gear', x: p.x, y: p.y, vx: 0, vy: 0, value: 0, gear: g, age: 0, dead: false }); return g; };
    return { w, p, lay };
  };
  const onGround = (w: World, g: unknown) => w.pickups.some((k) => k.gear === g && !k.dead);

  it('with a weapon in each hand, a tap of E puts the find in the pack and leaves your hands alone', () => {
    const { w, p, lay } = standing();
    const mine = p.weapon, second = p.offhand, found = lay();
    expect(interactTarget(w, p)!.label).toContain('in your pack');
    run(w, { interact: true }); // (E down and up again inside one turn)
    expect(p.spares).toEqual([found]);
    expect(p.weapon).toBe(mine); expect(p.offhand).toBe(second);
    expect(onGround(w, found)).toBe(false);
    expect(p.holdE).toBeNull();
    // a longer tap, let go before the hold is up, does the same
    const other = lay(2);
    run(w, { interact: true, interactHeld: true });
    run(w, { interactHeld: true }, 5);
    expect(p.holdE).not.toBeNull();
    expect(p.spares.length).toBe(1);
    run(w);
    expect(p.spares).toEqual([found, other]);
    expect(p.weapon).toBe(mine);
  });

  it('holding E swaps the find into your hand, and the weapon you held is left on the ground', () => {
    const { w, p, lay } = standing();
    const mine = p.weapon, found = lay();
    run(w, { interact: true, interactHeld: true });
    run(w, { interactHeld: true }, HOLD);
    expect(p.weapon).toBe(found);
    expect(onGround(w, mine)).toBe(true);
    expect(onGround(w, found)).toBe(false);
    expect(p.spares).toEqual([]);
    expect(p.holdE).toBeNull();
  });

  it('a free hand takes a weapon as before; walking away while holding does nothing', () => {
    const { w, p, lay } = standing();
    p.offhand = null;
    const mine = p.weapon, found = lay();
    run(w, { interact: true });
    expect(p.weapon).toBe(found); expect(p.offhand).toBe(mine); expect(p.spares).toEqual([]);
    const next = lay(4);
    run(w, { interact: true, interactHeld: true });
    p.x += 200;
    run(w, { interactHeld: true }, HOLD);
    expect(p.weapon).toBe(found); expect(p.spares).toEqual([]);
    expect(onGround(w, next)).toBe(true);
    expect(p.holdE).toBeNull();
  });

  it('six fit: with the pack full a tap is refused and only holding works', () => {
    const { w, p, lay } = standing();
    for (let i = 0; i < SPARES.max; i++) expect(addSpare(p, makeGear(w.nextId++, 'dart', 0))).toBe(true);
    expect(sparesFull(p)).toBe(true);
    expect(addSpare(p, makeGear(w.nextId++, 'dart', 0))).toBe(false);
    const found = lay();
    expect(interactTarget(w, p)!.label).toContain('HOLD');
    run(w, { interact: true });
    expect(p.spares.length).toBe(SPARES.max);
    expect(onGround(w, found)).toBe(true);
    run(w, { interact: true, interactHeld: true });
    run(w, { interactHeld: true }, HOLD);
    expect(p.weapon).toBe(found);
  });

  it('a spare can be put in your hands (the one you held takes its place) or dropped', () => {
    const { w, p } = standing();
    const mine = p.weapon!, a = makeGear(w.nextId++, 'dart', 2), b = makeGear(w.nextId++, 'sword', 4);
    addSpare(p, a); addSpare(p, b);
    expect(spareToHand(p, 1)).toBe(true);
    expect(p.weapon).toBe(b);
    expect(p.spares).toEqual([a, mine]);
    expect(spareToHand(p, 7)).toBe(false);
    // with an empty hand the spare simply leaves the pack
    p.weapon = null;
    spareToHand(p, 0);
    expect(p.weapon).toBe(a); expect(p.spares).toEqual([mine]);
    expect(dropSpare(w, p, 0)).toBe(true);
    expect(p.spares).toEqual([]);
    expect(onGround(w, mine)).toBe(true);
  });

  it('a weapon you hold can be put in the pack or dropped, from either hand (the owner: "No way to drop weapons, or move them to or from inventory")', () => {
    const { w, p } = standing();
    const a = makeGear(w.nextId++, 'dart', 2), b = makeGear(w.nextId++, 'sword', 4);
    p.weapon = a; p.offhand = b; p.spares = [];
    // the second slot's weapon goes to the pack; the one in your hands stays
    expect(handToSpare(p, 'offhand')).toBe(true);
    expect(p.weapon).toBe(a); expect(p.offhand).toBe(null); expect(p.spares).toEqual([b]);
    expect(handToSpare(p, 'offhand')).toBe(false); // nothing there
    // back to your hands: with the second slot free, the weapon you held moves there instead of into the pack
    expect(spareToHand(p, 0)).toBe(true);
    expect(p.weapon).toBe(b); expect(p.offhand).toBe(a); expect(p.spares).toEqual([]);
    // the weapon in your hands goes to the pack: the second slot's comes to hand
    expect(handToSpare(p, 'weapon')).toBe(true);
    expect(p.weapon).toBe(a); expect(p.offhand).toBe(null); expect(p.spares).toEqual([b]);
    // dropped: it lies at your feet, and your hands are empty
    expect(dropHand(w, p, 'weapon')).toBe(true);
    expect(p.weapon).toBe(null); expect(onGround(w, a)).toBe(true);
    expect(dropHand(w, p, 'weapon')).toBe(false);
    // a full pack takes no more: the weapon stays in your hand
    p.weapon = makeGear(w.nextId++, 'bow', 1);
    while (!sparesFull(p)) addSpare(p, makeGear(w.nextId++, 'dart', 0));
    const held = p.weapon;
    expect(handToSpare(p, 'weapon')).toBe(false);
    expect(p.weapon).toBe(held);
  });

  it('a death: Normal keeps your spares; Hard leaves them where you fell, and the save remembers them', () => {
    const n = standing('normal');
    const kept = makeGear(n.w.nextId++, 'dart', 2); addSpare(n.p, kept);
    die(n.w);
    expect(n.p.spares).toEqual([kept]);
    const h = standing('hard');
    const a = makeGear(h.w.nextId++, 'dart', 2), b = makeGear(h.w.nextId++, 'sword', 3);
    addSpare(h.p, a); addSpare(h.p, b);
    dieThere(h.w); // (you wake at home, and walk back onto the floor: they lie where you fell)
    expect(h.p.spares).toEqual([]);
    expect(h.w.pickups.filter((k) => k.keep && (k.gear === a || k.gear === b)).length).toBe(2);
    const back = fromSave(toSave(h.w), 9)!;
    expect(back.pickups.filter((k) => k.keep && k.gear).map((k) => k.gear!.id)).toEqual(expect.arrayContaining([a.id, b.id]));
  });

  it('spares are saved; a save from before has none; nonsense and more than fit are dropped', () => {
    const { w, p } = standing();
    const a = makeGear(w.nextId++, 'dart', 2), b = makeGear(w.nextId++, 'sword', 4);
    addSpare(p, a); addSpare(p, b);
    const data = JSON.parse(JSON.stringify(toSave(w)));
    expect(fromSave(migrate(JSON.parse(JSON.stringify(data)))!, 1)!.players[0].spares.map((g) => g.id)).toEqual([a.id, b.id]);
    const old = JSON.parse(JSON.stringify(data)); delete old.run.players[0].spares;
    expect(fromSave(migrate(old)!, 1)!.players[0].spares).toEqual([]);
    const bad = JSON.parse(JSON.stringify(data));
    bad.run.players[0].spares = [null, 7, { baseId: 'no-such-weapon' }, ...Array.from({ length: 9 }, (_, i) => ({ ...JSON.parse(JSON.stringify(a)), id: 5000 + i }))];
    const got = fromSave(migrate(bad)!, 1)!.players[0].spares;
    expect(got.length).toBe(SPARES.max);
    expect(got.every((g) => g.baseId === 'dart')).toBe(true);
  });
});

describe('loot spreads out on the ground (owner, 2026-12-21)', () => {
  it('weapons, robes and boots dropped on one spot slide apart, never into a wall, and then lie still', () => {
    const w = openArena(), p = w.players[0];
    const at = { x: p.x, y: p.y };
    p.x += 400; // (standing clear of them)
    const things = [
      { gear: makeGear(w.nextId++, 'dart', 1) }, { gear: makeGear(w.nextId++, 'sword', 2) }, { gear: makeGear(w.nextId++, 'dart', 3) },
      { armor: makeArmor(w.nextId++, 'daoist', 2) },
    ];
    const drops = things.map((t) => { const k = { id: w.nextId++, kind: t.gear ? 'gear' as const : 'armor' as const, x: at.x, y: at.y, vx: 0, vy: 0, value: 0, ...t, age: 0, dead: false }; w.pickups.push(k); return k; });
    run(w, {}, 180);
    for (let i = 0; i < drops.length; i++) for (let j = i + 1; j < drops.length; j++) {
      expect(Math.hypot(drops[i].x - drops[j].x, drops[i].y - drops[j].y)).toBeGreaterThan(DROPS.itemSpread - 2);
    }
    for (const k of drops) {
      expect(tileHeight(tileAtWorld(w.floor, k.x, k.y))).toBe(0);
      expect(Math.hypot(k.x - at.x, k.y - at.y)).toBeLessThan(DROPS.itemSpread * 2); // they part, they do not wander off
    }
    const before = drops.map((k) => [k.x, k.y]);
    run(w, {}, 60);
    expect(drops.map((k) => [k.x, k.y])).toEqual(before);
    // gems and other things you walk over are left alone
    const gem = { id: w.nextId++, kind: 'gems' as const, x: drops[0].x, y: drops[0].y, vx: 0, vy: 0, value: 5, age: 0, dead: false };
    w.pickups.push(gem);
    run(w, {}, 30);
    expect([gem.x, gem.y]).toEqual([drops[0].x, drops[0].y]);
  });
});

describe('the machine heats, and a hot machine wakes the True Fire (owner, 2026-12-20 and 2026-12-21)', () => {
  const weapon = (tiers = [3, 2, 1]) => {
    const g = makeGear(1, 'sword', 2, new Rng(4));
    g.parts = [{ slot: 'blade', rarity: tiers[0], land: null }, { slot: 'hilt', rarity: tiers[1], land: null }, { slot: 'handle', rarity: tiers[2], land: null }];
    g.rarity = overallRarity(g.parts); g.spun = 1;
    return g;
  };
  const puller = () => { const w = createWorld(3, 'normal'), p = w.players[0]; p.machines = ['furnace']; p.gems = 1e6; return { w, p }; };
  const ALL = [false, false, false];

  it('every pull warms the machine, by the reels that spin; a better weapon needs more heat; the heat is kept', () => {
    const { p } = puller(), g = weapon();
    expect(heatOf(p)).toBe(0);
    expect(heatAfterPull(g, [false, true, true], p)).toBeCloseTo(MACHINE.heatPerReel);
    expect(heatAfterPull(g, ALL, p)).toBeCloseTo(3 * MACHINE.heatPerReel);
    expect(heatAfterPull(g, ALL)).toBe(0); // nobody pulling: nothing to warm
    // a full bar is a full bar: no pull takes it past, and heat already there is never lost
    p.heat.furnace = heatFull(g) - 0.01; expect(heatAfterPull(g, ALL, p)).toBeCloseTo(heatFull(g));
    p.heat.furnace = heatFull(g) + 1; expect(heatAfterPull(g, ALL, p)).toBeCloseTo(heatFull(g) + 1);
    // "harder to build for higher tier weapons": the same heat fills less of a better weapon's bar
    const gold = weapon([4, 4, 4]);
    expect(heatFull(gold)).toBeGreaterThan(heatFull(g));
    expect(heatShare(gold, 0.5)).toBeLessThan(heatShare(g, 0.5));
    expect(heatShare(g, heatFull(g) * 3)).toBe(1);
    // a pull that does not wake the fire leaves its heat behind
    p.heat = {};
    const rng = new Rng(2); let r = rollSpin(g, ALL, rng, p); while (r.feature) r = rollSpin(g, ALL, rng, p);
    applySpin(g, r, p);
    expect(heatOf(p)).toBeCloseTo(3 * MACHINE.heatPerReel);
  });

  it('the warmer the likelier, and much likelier at a full bar; nobody pulling, or the pull that breaks the weapon, never wakes it', () => {
    expect(featureChance(0)).toBe(MACHINE.featureCold);
    expect(featureChance(0.5)).toBeGreaterThan(featureChance(0.2));
    expect(featureChance(0.99)).toBeLessThanOrEqual(MACHINE.featureWarm);
    expect(featureChance(1)).toBe(MACHINE.featureFull);
    expect(MACHINE.featureFull).toBeGreaterThan(MACHINE.featureWarm * 2);
    const { p } = puller(), g = weapon(), n = 3000;
    const rate = (rng: Rng, who?: typeof p, h = g) => { let f = 0; for (let i = 0; i < n; i++) if (rollSpin(h, ALL, rng, who).feature) f++; return f / n; };
    p.heat.furnace = heatFull(g);
    expect(rate(new Rng(5), p)).toBeCloseTo(MACHINE.featureFull, 1);
    p.heat = {};
    expect(rate(new Rng(6), p)).toBeLessThan(0.1);
    expect(rate(new Rng(6), p)).toBeGreaterThan(0);
    // a regular pull is numbers only: with nobody's heat there is no fire, and no part ever changes tier
    const rng = new Rng(7);
    for (let i = 0; i < 500; i++) { const r = rollSpin(g, ALL, rng); expect(r.feature).toBe(false); expect(r.tiers).toEqual([3, 2, 1]); expect(r.landings).toEqual(['same', 'same', 'same']); }
    // a weapon at 0 durability wakes the fire like any other (a pull breaks nothing any more: owner, archive N122)
    p.heat.furnace = heatFull(g);
    const worn = weapon(); worn.durability = 0;
    let woke = 0;
    for (let i = 0; i < 500; i++) { if (rollSpin(worn, ALL, rng, p).feature) woke++; }
    expect(woke / 500).toBeCloseTo(MACHINE.featureFull, 1);
  });

  it('the fire takes one spinning part, or more rarely all; a part taken lands on a tier and has it if it is better: several tiers at once, never down; a locked part is never taken; then the machine is cold', () => {
    const { p } = puller(), g = weapon(), rng = new Rng(11);
    p.heat.furnace = heatFull(g);
    let fires = 0, bladeUp = 0, bladeTaken = 0, jumps = 0, alls = 0;
    for (let i = 0; i < 4000; i++) {
      const r = rollSpin(g, [false, true, false], rng, p);
      expect(r.landings[1]).toBe('locked'); expect(r.tiers[1]).toBe(2); expect(r.landed[1]).toBeNull();
      expect(r.from).toEqual([3, 2, 1]);
      if (!r.feature) { expect(r.tiers[1]).toBe(2); expect([3, 4]).toContain(r.tiers[0]); expect([1, 2]).toContain(r.tiers[2]); expect(r.landed).toEqual([null, null, null]); expect(r.all).toBe(false); expect(r.heat).toBeCloseTo(heatFull(g)); continue; }
      fires++;
      expect(r.heat).toBe(0);
      expect(r.jackpot).toBe(false); // (a reel was locked)
      // all of the spinning parts, or exactly one of them
      const took = [0, 2].filter((k) => r.landed[k] !== null);
      expect(took.length).toBe(r.all ? 2 : 1);
      if (r.all) alls++;
      if (r.landed[0] !== null) bladeTaken++;
      [0, 2].forEach((k) => {
        // a part not taken is as it was; a part taken has the better of the two tiers
        expect(r.tiers[k]).toBe(r.landed[k] === null ? g.parts![k].rarity : Math.max(g.parts![k].rarity, r.landed[k]!));
        expect(r.tiers[k]).toBeGreaterThanOrEqual(g.parts![k].rarity);
        expect(r.landings[k]).toBe(r.tiers[k] > g.parts![k].rarity ? 'up' : 'same');
        if (r.tiers[k] - g.parts![k].rarity >= 2) jumps++;
      });
      if (r.landings[0] === 'up') bladeUp++;
    }
    expect(fires).toBeGreaterThan(1500);
    expect(jumps).toBeGreaterThan(0);
    expect(alls / fires).toBeCloseTo(MACHINE.featureAll, 1);
    expect(bladeTaken / fires).toBeCloseTo(MACHINE.featureAll + (1 - MACHINE.featureAll) / 2, 1); // all, or the one of two
    expect(bladeUp / bladeTaken).toBeCloseTo(riseChance(g.parts![0], null), 1);
    // one reel spinning: the fire takes that one
    for (let i = 0; i < 300; i++) { const r = rollSpin(g, [true, true, false], rng, p); if (r.feature) { expect(r.all).toBe(false); expect(r.landed[2]).not.toBeNull(); expect(r.landed[0]).toBeNull(); } }
    // applied: the parts are what they landed on, the machine is cold, and what it leaned toward is used up
    p.leans.furnace = 3;
    applySpin(g, { landings: ['up', 'locked', 'same'], tiers: [5, 2, 1], parts: [], feature: true, heat: 0, all: false, landed: [], from: [], rolls: { ...g.rolls }, jackpot: false, free: false, mend: 0 }, p);
    expect(g.parts!.map((q) => q.rarity)).toEqual([5, 2, 1]);
    expect(g.rarity).toBe(overallRarity(g.parts!));
    expect(heatOf(p)).toBe(0);
    expect(leanOf(p)).toBeNull();
  });

  it('what the machine leans toward is that exact tier, not luck in general (owner: "It ups the odds of red parts but not just generally better rolls")', () => {
    const RED = RARITIES.findIndex((r) => r.id === 'red'), q = { slot: 'blade', land: null };
    expect(featureWeights(RED)[RED]).toBeCloseTo(MACHINE.featureTiers[RED] * MACHINE.leanMult);
    expect(featureWeights(RED).filter((_, t) => t !== RED)).toEqual(featureWeights(null).filter((_, t) => t !== RED));
    expect(riseChance({ ...q, rarity: RED - 2 }, RED)).toBeGreaterThan(riseChance({ ...q, rarity: RED - 2 }, null)); // a blue part: likelier to rise
    expect(riseChance({ ...q, rarity: RED }, RED)).toBeLessThan(riseChance({ ...q, rarity: RED }, null)); // a red part: better tiers are crowded out
    expect(riseChance({ ...q, rarity: RED + 1 }, RED)).toBeLessThan(riseChance({ ...q, rarity: RED + 1 }, null)); // "when your weapon is already higher than red"
    expect(riseChance({ ...q, rarity: RARITIES.length - 1 }, null)).toBe(0); // nothing above the top
    // the dice: leaning toward red, red is what a low part lands on far more often
    const { p } = puller(), g = weapon([0, 0, 0]);
    const reds = (lean: boolean) => {
      const rng = new Rng(13); let n = 0, red = 0;
      p.heat.furnace = heatFull(g); if (lean) p.leans.furnace = RED; else p.leans = {};
      for (let i = 0; i < 3000; i++) { const r = rollSpin(g, ALL, rng, p); if (!r.feature) continue; for (const t of r.landed) if (t !== null) { n++; if (t === RED) red++; } }
      return red / n;
    };
    const ws = featureWeights(RED), all = ws.reduce((s, x) => s + x, 0);
    expect(reds(true)).toBeCloseTo(ws[RED] / all, 1);
    expect(reds(true)).toBeGreaterThan(reds(false) * 1.8);
  });

  it('every reel spinning, the fire taking them all, and every part rising is a breakthrough', () => {
    const { p } = puller(), rng = new Rng(3);
    let jack = 0;
    for (let i = 0; i < 1500; i++) {
      const d = makeGear(1, 'dart', 0); d.spun = 1; p.heat.furnace = heatFull(d);
      const r = rollSpin(d, ALL, rng, p);
      if (r.jackpot) { jack++; expect(r.feature).toBe(true); expect(r.all).toBe(true); expect(r.landings).toEqual(['up', 'up', 'up']); }
    }
    expect(jack).toBeGreaterThan(0);
  });

  it('feeding a spare at the furnace: it is gone, the machine is warmer (more for a rarer one), and it leans toward that tier', () => {
    const { w, p } = puller();
    p.weapon = weapon();
    const grey = makeGear(w.nextId++, 'dart', 0), red = makeGear(w.nextId++, 'dart', 3);
    expect(feedHeat(red)).toBeGreaterThan(feedHeat(grey));
    addSpare(p, grey); addSpare(p, red);
    act(w, { type: 'feed', spare: 1 }); // not at the furnace: nothing happens
    expect(p.spares.length).toBe(2); expect(heatOf(p)).toBe(0);
    open(w, 'furnace'); w.events.length = 0;
    act(w, { type: 'feed', spare: 1 });
    expect(p.spares).toEqual([grey]);
    expect(heatOf(p)).toBeCloseTo(feedHeat(red));
    expect(leanOf(p)).toBe(red.rarity);
    expect(w.events.some((e) => e.type === 'feed' && e.tier === red.rarity)).toBe(true);
    expect(w.events.some((e) => e.type === 'save')).toBe(true);
    // no such spare: refused
    act(w, { type: 'feed', spare: 5 });
    expect(p.spares).toEqual([grey]);
    // the next one fed changes what it leans toward, and the bar never goes past full
    act(w, { type: 'feed', spare: 0 });
    expect(p.spares).toEqual([]);
    expect(leanOf(p)).toBe(grey.rarity);
    expect(heatOf(p)).toBeCloseTo(Math.min(heatFull(p.weapon), feedHeat(red) + feedHeat(grey)));
    p.heat.furnace = heatFull(p.weapon);
    addSpare(p, makeGear(w.nextId++, 'dart', 5));
    act(w, { type: 'feed', spare: 0 });
    expect(heatOf(p)).toBeCloseTo(heatFull(p.weapon));
    // and a pull at the furnace tells the screen whether the fire woke
    w.events.length = 0;
    act(w, { type: 'spin', locked: [false, true, false] });
    const ev = w.events.find((e) => e.type === 'spin');
    expect(ev && ev.type === 'spin' && typeof ev.feature).toBe('boolean');
  });

  it('heat and leaning are saved for this life only; a save from before has neither; nonsense is dropped', () => {
    const { w, p } = puller();
    p.heat.furnace = 0.4; p.leans.furnace = 3;
    const data = JSON.parse(JSON.stringify(toSave(w)));
    const load = (d: unknown) => fromSave(migrate(JSON.parse(JSON.stringify(d)))!, 1)!.players[0];
    expect(load(data).heat).toEqual({ furnace: 0.4 }); expect(load(data).leans).toEqual({ furnace: 3 });
    const old = JSON.parse(JSON.stringify(data)); delete old.run.players[0].heat; delete old.run.players[0].leans;
    expect(load(old).heat).toEqual({}); expect(load(old).leans).toEqual({});
    const bad = JSON.parse(JSON.stringify(data)); bad.run.players[0].heat = { furnace: 'hot', nowhere: 3 }; bad.run.players[0].leans = { furnace: 99, nowhere: 1 };
    expect(load(bad).heat).toEqual({}); expect(load(bad).leans).toEqual({});
    const fresh = createWorld(4, 'normal').players[0];
    expect(fresh.heat).toEqual({}); expect(fresh.leans).toEqual({});
  });
});

describe('traits sit on parts, each with a tier of its own (owner, 2026-12-20; never above its part: "A", 2026-12-21)', () => {
  const GOLD = 4, RADIANT = 5;
  const all = (g: ReturnType<typeof makeGear>, tier: number) => { g.parts = g.parts!.map((q) => ({ ...q, rarity: tier, traits: [] })); g.rarity = tier; return g; };

  it('a part has one trait slot, two from Radiant, three at Dark Matter; a new weapon has none filled', () => {
    expect([0, 1, 2, 3, 4, 5, 6, 7].map(traitSlots)).toEqual([1, 1, 1, 1, 1, 2, 2, 3]);
    const g = makeGear(1, 'sword', RADIANT);
    expect(g.parts!.map((q) => q.traits)).toEqual([[null, null], [null, null], [null, null]]);
    expect(gearTraits(g)).toEqual([]);
  });

  it('found weapons: every trait is one its kind of weapon can have, exists at its tier, and is never above its part', () => {
    const rng = new Rng(21); let seen = 0, top = 0;
    for (let i = 0; i < 600; i++) {
      const g = rollGear(i + 1, rng, 6, 7);
      const pool = traitPool(g.baseId);
      for (const q of g.parts!) for (const t of traitsOf(q)) {
        if (!t) continue;
        seen++; if (t.tier === q.rarity) top++;
        expect(pool).toContain(t.id);
        expect(t.tier).toBeLessThanOrEqual(q.rarity);
        expect(t.tier).toBeGreaterThanOrEqual(TRAITS[t.id].min ?? 0);
      }
    }
    expect(seen).toBeGreaterThan(600);
    expect(top).toBeGreaterThan(0); expect(top).toBeLessThan(seen); // (some are as good as their part allows, not all)
  });

  it('a trait is stronger at a better tier, Gold being the standard; from Radiant it carries a grander name', () => {
    expect(traitPower({ id: 'might', tier: GOLD })).toBe(TRAITS.might.at);
    const powers = [0, 1, 2, 3, 4, 5, 6, 7].map((tier) => traitPower({ id: 'might', tier }));
    for (let t = 1; t < powers.length; t++) expect(powers[t]).toBeGreaterThan(powers[t - 1]);
    // on a weapon: one gold Might adds its share of damage; a grey one adds less
    const plain = effectiveStats(makeGear(1, 'sword', GOLD)).damage;
    const g = makeGear(1, 'sword', GOLD); setTraits(g, ['might']);
    expect(effectiveStats(g).damage).toBeCloseTo(plain * (1 + TRAITS.might.at), 6);
    g.parts![0].traits![0]!.tier = 0;
    expect(effectiveStats(g).damage).toBeCloseTo(plain * (1 + TRAITS.might.at * TRAIT_TUNING.tierMult[0]), 6);
    // two of the same add up, wherever they sit
    setTraits(g, ['might', 'might']);
    expect(effectiveStats(g).damage).toBeCloseTo(plain * (1 + 2 * TRAITS.might.at), 6);
    expect(traitName({ id: 'might', tier: GOLD })).toBe('Might');
    expect(traitName({ id: 'might', tier: RADIANT })).toBe('Titan Might');
    expect(traitLabel({ id: 'might', tier: 3 })).toBe('Red Might');
    expect(traitText({ id: 'might', tier: GOLD }, 'sword')).toBe('+20% damage');
    for (const id of Object.keys(TRAITS)) for (let tier = TRAITS[id].min ?? 0; tier <= 7; tier++) { expect(traitPower({ id, tier })).toBeGreaterThan(0); expect(traitText({ id, tier }, TRAITS[id].only === 'melee' ? 'sword' : 'dart').length).toBeGreaterThan(5); }
  });

  it('the rule holds however a part changes: a trait is cut down to its part\'s tier, one that cannot exist that low is gone, and a slot too many is lost', () => {
    const g = makeGear(1, 'dart', RADIANT);
    g.parts![0].traits = [{ id: 'might', tier: 5 }, { id: 'beam', tier: 5 }];
    g.parts![0].rarity = GOLD; // dropped below Radiant: one slot
    expect(traitsOf(g.parts![0])).toEqual([{ id: 'might', tier: 4 }]);
    g.parts![1].traits = [{ id: 'beam', tier: 5 }, { id: 'insight', tier: 2 }];
    g.parts![1].rarity = 3; // Sky Piercer does not exist below Gold
    expect(traitsOf(g.parts![1])).toEqual([null]);
    g.parts![2].rarity = 7; // risen: a third slot, empty
    expect(traitsOf(g.parts![2])).toEqual([null, null, null]);
    // an echo's traits are no better than its lowered parts
    const h = makeGear(2, 'sword', GOLD); setTraits(h, ['might', 'insight', 'reach']);
    const e = echoOf(h, 3) as typeof h;
    expect(e.parts!.every((q) => q.traits!.every((t) => !t || t.tier === q.rarity))).toBe(true);
    expect(e.parts![0].rarity).toBe(GOLD - ARMOR_TUNING.echoTiers);
  });

  it('the three new traits exist only from a tier up: Split Shot from Orange, Double Shot from Red, Sky Piercer from Gold; the first two on ranged weapons only', () => {
    const got = (baseId: string, tier: number) => { const rng = new Rng(7 + tier), ids = new Set<string>(); for (let i = 0; i < 3000; i++) { const t = rollTrait(rng, baseId, tier); expect(t.tier).toBeLessThanOrEqual(tier); expect(t.tier).toBeGreaterThanOrEqual(TRAITS[t.id].min ?? 0); ids.add(t.id); } return ids; };
    const lows = got('dart', 1);
    expect(lows.has('split') || lows.has('double') || lows.has('beam')).toBe(false);
    const orange = got('dart', 2);
    expect(orange.has('split')).toBe(true); expect(orange.has('double')).toBe(false); expect(orange.has('beam')).toBe(false);
    const red = got('dart', 3);
    expect(red.has('double')).toBe(true); expect(red.has('beam')).toBe(false);
    const gold = got('dart', GOLD);
    expect(gold.has('split') && gold.has('double') && gold.has('beam')).toBe(true);
    const sword = got('sword', 7);
    expect(sword.has('beam')).toBe(true); expect(sword.has('split')).toBe(false); expect(sword.has('double')).toBe(false);
  });

  it('Split Shot throws two more shots out to the sides, and Double Shot a twin beside each shot, each for a share of the damage', () => {
    const fire = (ids: string[]) => {
      const w = openArena(5), p = w.players[0];
      p.weapon = makeGear(9001, 'dart', GOLD); setTraits(p.weapon, ids);
      p.fireCd = 0; w.projectiles = [];
      run(w, { fire: true, aimX: p.x + 300, aimY: p.y });
      return { shots: w.projectiles.filter((x) => x.fromPlayer), p, g: p.weapon };
    };
    const one = fire([]).shots;
    expect(one.length).toBe(1);
    const split = fire(['split']).shots;
    expect(split.length).toBe(3);
    const main = split.reduce((a, b) => (b.damage > a.damage ? b : a));
    const sides = split.filter((x) => x !== main);
    for (const s of sides) expect(s.damage).toBeCloseTo(main.damage * TRAITS.split.at, 6);
    expect(sides.map((s) => Math.sign(s.vy)).sort()).toEqual([-1, 1]); // one to each side
    expect(main.damage).toBeCloseTo(one[0].damage, 6); // (the shot itself is no weaker)
    const twin = fire(['double']);
    expect(twin.shots.length).toBe(2);
    const [a, b] = [...twin.shots].sort((x, y) => y.damage - x.damage);
    expect(b.damage).toBeCloseTo(a.damage * TRAITS.double.at, 6);
    expect(Math.atan2(b.vy, b.vx)).toBeCloseTo(Math.atan2(a.vy, a.vx), 6); // the same way, side by side
    expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(4);
    expect(twin.g.mag).toBe(effectiveStats(twin.g).magSize - 1); // the extra shots cost no qi
    expect(fire(['split', 'double']).shots.length).toBe(4);
  });

  it('Sky Piercer: a shot flies through walls and enemies, weaker past its first wall; on a sword every swing fires a small beam', () => {
    const w = openArena(5), p = w.players[0], f = w.floor;
    p.weapon = makeGear(9001, 'dart', GOLD); setTraits(p.weapon, ['beam']);
    expect(effectiveStats(p.weapon).through).toBeCloseTo(TRAITS.beam.at, 6);
    p.fireCd = 0; w.projectiles = [];
    const east = { fire: true, aimX: p.x + 300, aimY: p.y };
    // a wall two tiles ahead of the player
    const tx = Math.floor(p.x / TILE) + 2, ty = Math.floor(p.y / TILE);
    f.tiles[ty * f.w + tx] = T_SOLID;
    run(w, east);
    const pr = w.projectiles.find((x) => x.fromPlayer)!;
    expect(pr.through).toBeCloseTo(TRAITS.beam.at, 6);
    expect(pr.pierce).toBeGreaterThanOrEqual(99);
    const full = pr.damage;
    for (let i = 0; i < 20 && pr.x < (tx + 1) * TILE + 4; i++) stepProjectiles(w, 1 / 60);
    expect(pr.dead).toBe(false);
    expect(pr.x).toBeGreaterThan((tx + 1) * TILE);
    expect(pr.damage).toBeCloseTo(full * TRAITS.beam.at, 6);
    // a plain shot stops at the same wall
    const q = openArena(5), pq = q.players[0];
    pq.weapon = makeGear(9002, 'dart', GOLD); pq.fireCd = 0; q.projectiles = [];
    q.floor.tiles[ty * q.floor.w + tx] = T_SOLID;
    run(q, east);
    const plain = q.projectiles.find((x) => x.fromPlayer)!;
    for (let i = 0; i < 20 && !plain.dead; i++) stepProjectiles(q, 1 / 60);
    expect(plain.dead).toBe(true);
    // a sword: the swing, and a beam for a share of it
    const s = openArena(5), ps = s.players[0];
    ps.weapon = makeGear(9003, 'sword', GOLD); setTraits(ps.weapon, ['beam']);
    ps.fireCd = 0; s.projectiles = [];
    run(s, east);
    const beams = s.projectiles.filter((x) => x.fromPlayer);
    expect(beams.length).toBe(1);
    expect(beams[0].through).toBe(1); // (it is the weaker shot already: walls take no more from it)
    expect(beams[0].damage).toBeCloseTo(effectiveStats(ps.weapon).damage * levelDamageMult(ps) * TRAITS.beam.at, 4);
    // and a sword without it fires nothing
    const n = openArena(5), pn = n.players[0];
    pn.weapon = makeGear(9004, 'sword', GOLD); pn.fireCd = 0; n.projectiles = [];
    run(n, { fire: true });
    expect(n.projectiles.filter((x) => x.fromPlayer).length).toBe(0);
  });
});

describe('the slot machine: each reel lands on a whole named part (owner, 2026-12-22, archive N84 "I agree with A", and N88)', () => {
  const setup = (base = 'bow', tier = 3) => {
    const w = createWorld(77, 'normal'), p = w.players[0];
    const g = makeGear(9001, base, tier); g.spun = 1; p.machines = [MACHINE.id];
    p.weapon = g; p.gems = 1e6;
    return { w, p, g };
  };

  it('a pull gives every free reel a new part of the same tier: passives, an ability or none, a material; a locked part stays exactly as it is', () => {
    const { g } = setup();
    g.parts![0].land = 'demons'; g.parts![0].els = { fire: 1.1 }; g.parts![0].traits = [{ id: 'might', tier: 3 }]; g.parts![0].skill = { id: 'bow' };
    const kept = JSON.stringify(g.parts![0]);
    const rng = new Rng(3);
    let traits = 0, abilities = 0, n = 0;
    const names = new Set<string>();
    for (let i = 0; i < 300; i++) {
      g.durability = 100;
      const r = rollSpin(g, [true, false, false], rng); // (nobody pulling: no fire, so no part rises)
      expect(r.parts[0]).toBe(null);
      for (const k of [1, 2]) {
        const q = r.parts[k]!;
        expect(q.slot).toBe(g.parts![k].slot);
        expect(q.rarity).toBe(3); // the same tier: parts rise only in the fire
        expect(q.traits!.length).toBe(traitSlots(3));
        for (const t of q.traits!) if (t) { expect(traitPool('bow')).toContain(t.id); expect(t.tier).toBeLessThanOrEqual(3); traits++; }
        if (q.skill) { expect(skillFits(q.skill.id, 'bow')).toBe(true); abilities++; }
        n++;
      }
      applySpin(g, r);
      expect(JSON.stringify(g.parts![0])).toBe(kept); // the locked part: not a thing about it changes
      expect(g.parts![1]).toEqual(r.parts[1]); expect(g.parts![2]).toEqual(r.parts[2]);
      expect(g.parts![1]).not.toBe(r.parts[1]); // (a copy: the result can be kept by whoever asked)
      names.add(partName(g.parts![1], 'bow'));
    }
    expect(traits / n).toBeCloseTo(1 - GEAR_TUNING.blankSlotChance, 1);
    expect(abilities / n).toBeCloseTo(PART_SKILLS.reelAbility, 1);
    expect(names.size).toBeGreaterThan(30); // many different parts turn up on one reel
    expect(g.rarity).toBe(3);
  });

  it('"A": what a new part is made of is the land the machine stands in, two times in three; otherwise what it was; in no land it keeps its material', () => {
    const plain = makeParts('bow', 3)[0], mire = makeParts('bow', 3, 'swamp')[0], demon = makeParts('bow', 3, 'demons')[0];
    expect(materialOdds(plain, null)).toEqual([{ mat: null, chance: 1 }]);
    expect(materialOdds(mire, null)).toEqual([{ mat: 'swamp', chance: 1 }]);
    expect(materialOdds(mire, 'town')).toEqual([{ mat: 'swamp', chance: 1 }]); // (a place that is no land)
    const inDemons = materialOdds(mire, 'demons');
    expect(inDemons.map((o) => o.mat)).toEqual(['demons', 'swamp']);
    expect(inDemons[0].chance).toBeCloseTo(MACHINE.placeChance, 6); expect(inDemons[1].chance).toBeCloseTo(1 - MACHINE.placeChance, 6);
    expect(materialOdds(demon, 'demons')).toEqual([{ mat: 'demons', chance: 1 }]);
    // rolled: in the Silk Deeps a plain bow's reels come up Silk about two times in three, and the part's rolls are its material's
    const { g } = setup();
    const rng = new Rng(11); let silk = 0, n = 0;
    for (let i = 0; i < 400; i++) {
      const r = rollSpin(g, [false, false, false], rng, undefined, 'spiders');
      for (const q of r.parts) {
        expect([null, 'spiders']).toContain(q!.land);
        if (q!.land === 'spiders') { silk++; expect(Object.keys(q!.els!)).toEqual(LAND_ELEMENTS.spiders); expect(q!.els!.wood).toBeGreaterThan(0); }
        else expect(q!.els).toBeUndefined();
        n++;
      }
    }
    expect(silk / n).toBeCloseTo(MACHINE.placeChance, 1);
    // a land of two elements: both, and they add up to about one part's worth
    const two = rollSpin(setup().g, [false, false, false], new Rng(2), undefined, 'undead').parts.find((q) => q!.land === 'undead')!;
    expect(Object.keys(two.els!).sort()).toEqual([...LAND_ELEMENTS.undead].sort());
    // in the overworld a pull never changes what a part is made of
    const m = setup().g; for (const q of m.parts!) q.land = 'swamp';
    for (let i = 0; i < 30; i++) for (const q of rollSpin(m, [false, false, false], rng, undefined, null).parts) expect(q!.land).toBe('swamp');
  });

  it('"feeding the machine the right items can skew that": each part of a fed weapon adds to the chance of its material on the next pull, several fed things each contribute, and the pull uses them up', () => {
    const { p, g } = setup();
    const spare = (land: string | null, id: number) => makeGear(id, 'sword', 1, undefined, makeParts('sword', 1, land));
    p.spares = [spare('undead', 9101), spare('swamp', 9102), spare(null, 9103), spare('demons', 9104)];
    expect(fedOf(p)).toEqual([]); expect(fedChance(p)).toBe(0);
    expect(feedSpare(p, 0)!.mats).toEqual(['undead', 'undead', 'undead']);
    expect(fedOf(p)).toEqual(['undead', 'undead', 'undead']);
    expect(fedChance(p)).toBeCloseTo(3 * MACHINE.fedPerPart, 6);
    const q = g.parts![0];
    expect(materialOdds(q, null, p)).toEqual([{ mat: null, chance: 1 - 3 * MACHINE.fedPerPart }, { mat: 'undead', chance: 3 * MACHINE.fedPerPart }]);
    // a second weapon, of another material: each contributes
    feedSpare(p, 0);
    expect(fedOf(p).length).toBe(6);
    expect(fedChance(p)).toBeCloseTo(MACHINE.fedMost, 6);
    const odds = materialOdds(q, null, p);
    expect(odds.find((o) => o.mat === 'undead')!.chance).toBeCloseTo(MACHINE.fedMost / 2, 6);
    expect(odds.find((o) => o.mat === 'swamp')!.chance).toBeCloseTo(MACHINE.fedMost / 2, 6);
    expect(odds.reduce((s2, o) => s2 + o.chance, 0)).toBeCloseTo(1, 6);
    // a plain weapon adds no material (it still warms the machine and leans it to its tier)
    expect(feedSpare(p, 0)!.mats).toEqual([]);
    expect(fedOf(p).length).toBe(6);
    // more of it, and never past the most
    feedSpare(p, 0);
    expect(fedOf(p).length).toBe(9); expect(fedChance(p)).toBe(MACHINE.fedMost);
    // it skews the place too: in the Silk Deeps, what is fed comes first
    const there = materialOdds(q, 'spiders', p);
    expect(there.find((o) => o.mat === 'spiders')!.chance).toBeCloseTo((1 - MACHINE.fedMost) * MACHINE.placeChance, 6);
    // rolled: about that share of the new parts are of a fed material
    const rng = new Rng(21); let fed = 0, n = 0;
    for (let i = 0; i < 300; i++) for (const x of rollSpin(g, [false, false, false], rng, p, null).parts) { if (x!.land) fed++; n++; }
    expect(fed / n).toBeCloseTo(MACHINE.fedMost, 1);
    // the next pull uses it up
    g.durability = 100;
    applySpin(g, rollSpin(g, [false, false, false], rng, p, null), p);
    expect(fedOf(p)).toEqual([]); expect(p.fed).toEqual({});
    expect(materialOdds(g.parts![0], null, p).length).toBe(1);
  });

  it('at the furnace: the floor\'s land is the place, the feed is told with its materials, and what was fed is saved (save version 8)', () => {
    const { w, p, g } = setup();
    open(w, 'furnace');
    expect(MATERIALS[w.floor.def.theme]).toBeUndefined(); // the overworld is no land
    for (const q of g.parts!) q.land = 'swamp';
    p.spares = [makeGear(9101, 'sword', 2, undefined, makeParts('sword', 2, 'demons'))];
    w.events.length = 0;
    act(w, { type: 'feed', spare: 0 });
    expect(w.events.find((e) => e.type === 'feed')).toMatchObject({ tier: 2, mats: ['demons', 'demons', 'demons'] });
    expect(p.fed).toEqual({ furnace: ['demons', 'demons', 'demons'] });
    // saved, and nonsense dropped
    const data = JSON.parse(JSON.stringify(toSave(w)));
    expect(data.version).toBe(15);
    const load = (d: unknown) => fromSave(migrate(JSON.parse(JSON.stringify(d)))!, 1)!.players[0];
    expect(load(data).fed).toEqual({ furnace: ['demons', 'demons', 'demons'] });
    const old = JSON.parse(JSON.stringify(data)); delete old.run.players[0].fed; old.version = 7;
    expect(load(old).fed).toEqual({});
    const bad = JSON.parse(JSON.stringify(data)); bad.run.players[0].fed = { furnace: ['demons', 'nowhere', 7, null], elsewhere: ['demons'] };
    expect(load(bad).fed).toEqual({ furnace: ['demons'] });
    expect(createWorld(4, 'normal').players[0].fed).toEqual({});
    // the pull: in the overworld the parts keep Mire unless the fed Demon comes up, and the fed is used up
    act(w, { type: 'spin', locked: [false, false, false] });
    expect(w.events.some((e) => e.type === 'spin')).toBe(true);
    for (const q of g.parts!) expect(['swamp', 'demons']).toContain(q.land);
    expect(p.fed).toEqual({});
    // there is no pull of the traits any more
    expect(JSON.stringify(w.events)).not.toContain('spinTraits');
  });
});

describe('a regular pull, once in a long while, lands a reel on a part one tier better (owner, 2026-12-22, archive N89: "maybe through a part upgrade on the reels as a 1 in 100 chance or something")', () => {
  it('about 1 spinning reel in 33, outside the True Fire (1 in 100 until the balance pass of 2026-12-22, archive N100); the new part is of that tier; never a locked reel, never past the best tier, never with nobody pulling', () => {
    const w = createWorld(77, 'normal'), p = w.players[0];
    const g = makeGear(9001, 'bow', 3); g.spun = 1; p.machines = [MACHINE.id]; p.weapon = g; p.gems = 1e6;
    expect(MACHINE.riseOnPull).toBeCloseTo(0.03, 6);
    const rng = new Rng(5); let ups = 0, n = 0;
    for (let i = 0; i < 20000; i++) {
      const r = rollSpin(g, [true, false, false], rng, p);
      if (r.feature) continue;
      expect(r.landings[0]).toBe('locked'); expect(r.tiers[0]).toBe(3);
      for (const k of [1, 2]) {
        n++;
        if (r.landings[k] === 'up') { ups++; expect(r.tiers[k]).toBe(4); expect(r.parts[k]!.rarity).toBe(4); expect(r.parts[k]!.traits!.length).toBe(traitSlots(4)); }
        else { expect(r.landings[k]).toBe('same'); expect(r.tiers[k]).toBe(3); expect(r.parts[k]!.rarity).toBe(3); }
      }
    }
    expect(ups / n).toBeGreaterThan(0.024); expect(ups / n).toBeLessThan(0.036);
    // applied: the part has its better tier
    let r = rollSpin(g, [false, false, false], rng, p);
    while (r.feature || !r.landings.includes('up')) r = rollSpin(g, [false, false, false], rng, p);
    g.durability = 100; applySpin(g, r, p);
    expect(g.parts!.map((q) => q.rarity)).toEqual(r.tiers);
    expect(Math.max(...g.parts!.map((q) => q.rarity))).toBe(4);
    // the best tier there is cannot rise; and with nobody pulling nothing rises
    const top = makeGear(9002, 'bow', raritiesData.RARITY_MAX); top.spun = 1;
    for (let i = 0; i < 3000; i++) expect(rollSpin(top, [false, false, false], rng, p).landings).not.toContain('up');
    for (let i = 0; i < 3000; i++) expect(rollSpin(g, [false, false, false], rng).landings).not.toContain('up');
  });
});

// Step 2, piece 3 (the owner's brief of 2026-12-22): the things found on floors are materials, each a skin of a form,
// and a material can be fed to the slot machine (archive N88, N89).
describe('materials you gather', () => {
  const puller = () => { const w = createWorld(3, 'normal'), p = w.players[0]; p.machines = ['furnace']; p.gems = 1e6; return { w, p }; };
  const weapon = () => makeGear(9100, 'sword', 2);

  it('every floor\'s find is a material: it has a form from the table and its land has a material; a fruit is not', () => {
    for (const id of Object.values(FLOOR_RESOURCE)) {
      expect(isMaterial(id), id).toBe(true);
      for (const f of formsOf(id)) expect(MATERIAL_FORMS[f], `${id}: ${f}`).toBeTruthy();
      expect(MATERIALS[materialLand(id)!], id).toBeTruthy();
      expect(materialLand(id)).toBe(RESOURCES[id].land);
    }
    for (const id of Object.values(LAND_FRUIT)) { expect(isMaterial(id), id).toBe(false); expect(materialWords(id)).toBe(''); expect(materialNote(id)).toBe(''); }
    expect(isMaterial('nothing')).toBe(false);
    // every one of the first five forms is found somewhere, and at least one thing fits two
    for (const f of Object.keys(MATERIAL_FORMS)) expect(Object.values(FLOOR_RESOURCE).some((id) => formsOf(id).includes(f as never)), f).toBe(true);
    expect(Object.values(FLOOR_RESOURCE).some((id) => formsOf(id).length === 2)).toBe(true);
    expect(materialWords('brimstone')).toBe('Demon ingot');
    expect(materialWords('quicksilver')).toBe('Arcane ingot or bucket');
  });

  it('feeding a material at the furnace: one is taken, the next pull leans to its land, it warms a little and leans to no tier', () => {
    const { w, p } = puller();
    p.weapon = weapon();
    addToPack(p, 'rawsilk', 2); addToPack(p, 'demonfruit', 1);
    expect(packMaterials(p)).toEqual([{ id: 'rawsilk', n: 2 }]);
    act(w, { type: 'feedMaterial', id: 'rawsilk' }); // not at the furnace: nothing happens
    expect(packCount(p, 'rawsilk')).toBe(2); expect(fedOf(p)).toEqual([]);
    open(w, 'furnace'); w.events.length = 0;
    act(w, { type: 'feedMaterial', id: 'demonfruit' }); // a fruit is no material
    expect(packCount(p, 'demonfruit')).toBe(1); expect(fedOf(p)).toEqual([]);
    act(w, { type: 'feedMaterial', id: 'rawsilk' });
    expect(packCount(p, 'rawsilk')).toBe(1);
    expect(fedOf(p)).toEqual(['spiders']);
    expect(fedChance(p)).toBeCloseTo(MACHINE.fedPerPart);
    expect(heatOf(p)).toBeCloseTo(MACHINE.feedHeatMaterial);
    expect(MACHINE.feedHeatMaterial).toBeLessThan(MACHINE.feedHeat); // "a little heat": less than the least weapon
    expect(leanOf(p)).toBeNull();
    expect(w.events.some((e) => e.type === 'feed' && e.tier === null && e.mats[0] === 'spiders')).toBe(true);
    act(w, { type: 'feedMaterial', id: 'rawsilk' });
    expect(packCount(p, 'rawsilk')).toBe(0);
    expect(fedOf(p)).toEqual(['spiders', 'spiders']);
    act(w, { type: 'feedMaterial', id: 'rawsilk' }); // none left
    expect(fedOf(p).length).toBe(2);
    // the pull's odds follow what was fed, and a weapon and a material fed together both count
    const q = partsOf(p.weapon!)[0];
    const silk = materialOdds(q, null, p).find((o) => o.mat === 'spiders');
    expect(silk?.chance).toBeCloseTo(2 * MACHINE.fedPerPart);
    expect(feedMaterial(p, 'nothing')).toBeNull();
  });

  it('the test room has a furnace of its own and a MATERIALS scene with a pack and gems', () => {
    const sc = SCENARIOS.find((s) => s.id === 'materials')!;
    const w = createTestWorld(5, 'materials');
    const p = w.players[0];
    expect(w.floor.props.some((q) => q.kind === 'furnace')).toBe(true);
    expect(p.gems).toBe(sc.gems);
    expect(packMaterials(p).map((m) => m.id).sort()).toEqual(['gravemoss', 'quicksilver', 'rawsilk']);
    expect(partsOf(p.weapon!).every((q) => q.land === 'demons')).toBe(true);
  });
});

// The owner's brief on step 2's refinements (archive N92, section 1; reel by reel: N93, N94).
describe('keep old or take new: a pull is paid for at once, and its new parts are taken reel by reel or left', () => {
  const at = () => {
    const w = createWorld(3, 'normal'), p = w.players[0];
    const g = makeGear(9200, 'sword', 2);
    g.parts!.forEach((q, i) => { q.rarity = [3, 2, 1][i]; q.land = 'demons'; q.els = { fire: 1 }; q.traits = [{ id: 'might', tier: 1 }]; q.skill = i === 0 ? { id: 'sword' } : null; });
    p.weapon = g; p.gems = 1e6; p.machines = ['furnace']; g.spun = 1; // (not a free pull)
    open(w, 'furnace'); w.events.length = 0;
    return { w, p, g };
  };

  it('a pull changes nothing on the weapon but the little it mends: the new parts wait, and gems and heat are spent either way', () => {
    const { w, p, g } = at();
    g.durability = 70;
    const before = JSON.stringify(g.parts), rolls = JSON.stringify(g.rolls), cost = spinCost(g, [false, true, false], p);
    expect(p.offer).toBeNull();
    act(w, { type: 'spin', locked: [false, true, false] });
    expect(JSON.stringify(g.parts)).toBe(before); expect(JSON.stringify(g.rolls)).toBe(rolls);
    expect(p.gems).toBe(1e6 - cost);
    expect(g.durability).toBe(70 + 2 * MACHINE.mendPerReel);
    expect(heatOf(p)).toBeGreaterThan(0);
    const o = p.offer!;
    expect(offerFor(g, o)).toBe(true);
    expect(o.parts[1]).toBeNull(); // the locked reel offers nothing
    expect(o.parts[0]!.slot).toBe(g.parts![0].slot); expect(o.parts[2]!.rarity).toBe(1);
    // left: the weapon is exactly as it was, and the offer is gone
    act(w, { type: 'takeParts', reels: [false, false, false] });
    expect(JSON.stringify(g.parts)).toBe(before); expect(JSON.stringify(g.rolls)).toBe(rolls);
    expect(p.offer).toBeNull();
    expect(w.events.some((e) => e.type === 'took' && e.taken === 0)).toBe(true);
    expect(p.gems).toBe(1e6 - cost); // nothing comes back
  });

  it('reel by reel: a taken reel has the new part and the numbers it brings; every other part and number stays', () => {
    const { w, p, g } = at();
    act(w, { type: 'spin', locked: [false, false, false] });
    const o = JSON.parse(JSON.stringify(p.offer!)) as NonNullable<typeof p.offer>, old = JSON.parse(JSON.stringify(g)) as typeof g;
    // what the screen shows before you choose is what you get
    const shown = previewTake(g, p.offer!, [false, false, true]);
    expect(JSON.stringify(g)).toBe(JSON.stringify(old)); // (a copy: the weapon is not touched by looking)
    w.events.length = 0;
    act(w, { type: 'takeParts', reels: [false, false, true] });
    expect(g.parts![0]).toEqual(old.parts![0]); expect(g.parts![1]).toEqual(old.parts![1]);
    expect(g.parts![2].land).toBe(o.parts[2]!.land); expect(g.parts![2].skill).toEqual(o.parts[2]!.skill);
    expect(g.parts).toEqual(shown.parts); expect(g.rolls).toEqual(shown.rolls);
    const kinds = PART_SLOTS.melee;
    for (const k of kinds) for (const line of k.lines) expect(g.rolls[line], line).toBe(k.slot === g.parts![2].slot ? o.rolls[line] : old.rolls[line]);
    expect(w.events.some((e) => e.type === 'took' && e.taken === 1)).toBe(true);
    expect(w.events.some((e) => e.type === 'save')).toBe(true); // in town: saved at once
    expect(p.offer).toBeNull();
    // answered once: a second answer does nothing
    const now = JSON.stringify(g);
    act(w, { type: 'takeParts', reels: [true, true, true] });
    expect(JSON.stringify(g)).toBe(now);
  });

  it('nothing is taken by accident: another pull, another weapon, or a reload leaves the old parts', () => {
    const { w, p, g } = at();
    const before = JSON.stringify(g.parts);
    act(w, { type: 'spin', locked: [false, false, false] });
    const first = p.offer;
    act(w, { type: 'spin', locked: [false, false, false] }); // pulled again without answering: the first offer is gone
    expect(p.offer).not.toBe(first);
    expect(JSON.stringify(g.parts)).toBe(before);
    // an offer is for one weapon: with another in the furnace it is dropped, not put on it
    const other = makeGear(9201, 'sword', 0); const otherBefore = JSON.stringify(other);
    p.weapon = other;
    act(w, { type: 'takeParts', reels: [true, true, true] });
    expect(JSON.stringify(other)).toBe(otherBefore);
    expect(p.offer).toBeNull();
    // not saved: a game loaded again kept the old parts
    p.weapon = g;
    act(w, { type: 'spin', locked: [false, false, false] });
    expect(p.offer).not.toBeNull();
    const back = fromSave(migrate(JSON.parse(JSON.stringify(toSave(w))))!, 1)!.players[0];
    expect(back.offer).toBeNull();
    expect(JSON.stringify(back.weapon!.parts)).toBe(before);
    // away from the furnace an answer does nothing
    const w2 = createWorld(3, 'normal'), p2 = w2.players[0];
    p2.weapon = makeGear(9202, 'sword', 1);
    const o2 = settleSpin(p2.weapon, rollSpin(p2.weapon, [false, false, false], new Rng(4), p2), p2);
    expect(p2.offer).toBe(o2);
    const b2 = JSON.stringify(p2.weapon.parts);
    act(w2, { type: 'takeParts', reels: [true, true, true] });
    expect(JSON.stringify(p2.weapon.parts)).toBe(b2);
  });

  it('a part that rose rises only if it is taken; a breakthrough mends at once', () => {
    const g = makeGear(9204, 'sword', 2);
    g.parts!.forEach((q, i) => { q.rarity = [3, 2, 1][i]; });
    g.durability = 40; g.spun = 1;
    const o = settleSpin(g, { landings: ['up', 'up', 'up'], tiers: [4, 3, 2], parts: [], feature: true, heat: 0, all: true, landed: [4, 3, 2], from: [3, 2, 1], rolls: { ...g.rolls }, jackpot: true, free: false, mend: 3 });
    expect(g.parts!.map((q) => q.rarity)).toEqual([3, 2, 1]);
    expect(g.breakthroughs).toBe(1); expect(g.durability).toBe(GEAR_TUNING.maxDurability);
    takeSpin(g, o, [true, false, true]);
    expect(g.parts!.map((q) => q.rarity)).toEqual([4, 2, 2]);
    expect(g.rarity).toBe(overallRarity(g.parts!));
  });

  it('"each roll should already cost a bit more than the last (high heat spins should also cost more ...)": the price follows the heat bar', () => {
    const { w, p, g } = at();
    const free = [false, false, false];
    expect(heatPriceMult(g, p)).toBe(1);
    const cold = spinCost(g, free, p);
    const paid: number[] = [];
    for (let i = 0; i < 4; i++) {
      g.durability = GEAR_TUNING.maxDurability;
      const cost = spinCost(g, free, p), gems = p.gems, heat = heatOf(p);
      act(w, { type: 'spin', locked: free });
      if (heatOf(p) <= heat) break; // (the True Fire woke: the machine is cold again)
      expect(gems - p.gems).toBe(cost);
      paid.push(cost);
    }
    for (let i = 1; i < paid.length; i++) expect(paid[i]).toBeGreaterThan(paid[i - 1]);
    expect(paid[0]).toBe(cold);
    // a full bar: dearer by MACHINE.heatPrice; cold again: the plain price
    p.heat.furnace = heatFull(g);
    expect(heatPriceMult(g, p)).toBeCloseTo(1 + MACHINE.heatPrice);
    expect(spinCost(g, free, p)).toBe(Math.round(cold * (1 + MACHINE.heatPrice)));
    p.heat.furnace = 0;
    expect(spinCost(g, free, p)).toBe(cold);
    // a free pull is free at any heat, and nobody pulling pays the plain price
    p.heat.furnace = heatFull(g);
    expect(spinCost(makeGear(9205, 'sword', 2), free, p)).toBe(0);
    expect(spinCost(g, free)).toBe(cold);
  });
});
