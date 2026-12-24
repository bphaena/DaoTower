// Tests for the game rules: Blacksmithing and the forge (owner, 2026-12-22, archive N95 to N97; the brief of N92, section 3).
import { describe, expect, it } from 'vitest';
import { ARMOR_TUNING, ROBE_STATS } from '../src/data/armor';
import { SLOT_FORM, SMITHING, SMITH_TALK } from '../src/data/smithing';
import { RARITY_MAX } from '../src/data/rarities';
import { PART_SLOTS } from '../src/data/weapons';
import { armorTier, makeArmor, makeGear, overallRarity, rarityCap, refreshMaxHp } from '../src/sim/gear';
import { canHoldArt } from '../src/sim/worn';
import { gatherNode } from '../src/sim/gather';
import { addToPack } from '../src/sim/inventory';
import { Rng } from '../src/sim/rng';
import { fromSave, migrate, toSave } from '../src/sim/save';
import { createWorld, enterTower, extractChance, extractFee, favoured, fitsAt, floorPurity, forgeFee, forgeOdds, keeperLevel, knowsSmithing, purityCap, purityOf, rebirth, segmentAt, smithLevel, smithXpFor, weaponSkills } from '../src/sim/sim';
import { extractPart, forgePart, lessonEarned } from '../src/sim/smithing';
import type { World } from '../src/sim/types';
import { act, clearFloor, open, usePortal } from './helpers';


const taught = (level = 1) => { const w = createWorld(3, 'normal'), p = w.players[0]; w.kept.smith[p.id] = smithXpFor(level); return { w, p }; };

describe('Blacksmithing: "a skill called blacksmithing that you get the first time you talk to the blacksmith"', () => {
  it('nobody has it until the blacksmith teaches them; he has words for it', () => {
    const w = createWorld(3, 'normal'), p = w.players[0];
    expect(knowsSmithing(w, p)).toBe(false); expect(smithLevel(w, p)).toBe(0);
    open(w, 'smith');
    expect(knowsSmithing(w, p)).toBe(true); expect(smithLevel(w, p)).toBe(1);
    expect(w.events.some((e) => e.type === 'smith' && e.what === 'learned')).toBe(true);
    expect(SMITH_TALK.learn.join(' ')).toMatch(/teach ya to forge/);
    // walking up again teaches nothing more: no floor has been cleared since
    w.events.length = 0; open(w, 'smith');
    expect(smithLevel(w, p)).toBe(1);
    expect(w.events.some((e) => e.type === 'smith')).toBe(false);
  });

  it('"after every floor you can talk to him for a free blacksmithing level (but only while you are lower level than him)"', () => {
    const { w, p } = taught(1);
    expect(p.lessons).toBe(0);
    // clear two floors of the first land and come back down: two lessons wait, and are given as you walk up to him
    enterTower(w, 0, 0); clearFloor(w); usePortal(w);
    expect(p.lessons).toBe(1);
    clearFloor(w); usePortal(w);
    expect(p.lessons).toBe(2);
    enterTower(w, 0, 0); // (a floor you have been past earns nothing again)
    expect(p.lessons).toBe(2);
    const town = createWorld(3, 'normal'); // (the same lessons, walked to the smith in town)
    town.kept.smith[0] = smithXpFor(1); town.players[0].lessons = 2; town.events.length = 0;
    open(town, 'smith');
    expect(smithLevel(town, town.players[0])).toBe(3); expect(town.players[0].lessons).toBe(0);
    expect(town.events.some((e) => e.type === 'smith' && e.what === 'lesson' && e.gained === 2 && e.level === 3)).toBe(true);
    // at his level he has nothing more to teach, and the lesson waits for a better smith
    const { w: w2, p: p2 } = taught(SMITHING.townLevel);
    p2.lessons = 3; w2.events.length = 0; open(w2, 'smith');
    expect(smithLevel(w2, p2)).toBe(SMITHING.townLevel); expect(p2.lessons).toBe(3);
    expect(w2.events.some((e) => e.type === 'smith' && e.what === 'done')).toBe(true);
    // one level below him: one lesson is taken, the rest wait
    const { w: w3, p: p3 } = taught(SMITHING.townLevel - 1);
    p3.lessons = 3; open(w3, 'smith');
    expect(smithLevel(w3, p3)).toBe(SMITHING.townLevel); expect(p3.lessons).toBe(2);
    // somebody who was never taught is owed nothing
    const w4 = createWorld(3, 'normal'); lessonEarned(w4);
    expect(w4.players[0].lessons).toBe(0);
  });

  it('a smith hidden in the tower knows more than the one in town, and more the higher he hides', () => {
    const w = createWorld(3, 'normal');
    expect(keeperLevel(w)).toBe(SMITHING.townLevel);
    enterTower(w, 0, 0); const low = keeperLevel(w);
    enterTower(w, 2, 1); const high = keeperLevel(w);
    expect(low).toBeGreaterThan(SMITHING.townLevel); expect(high).toBeGreaterThan(low);
    expect(high).toBeLessThanOrEqual(SMITHING.top);
  });

  it('levels run from 1 to 99, each asking more than the last', () => {
    expect(smithXpFor(1)).toBe(0);
    for (let l = 2; l < SMITHING.top; l++) expect(smithXpFor(l + 1) - smithXpFor(l)).toBeGreaterThan(smithXpFor(l) - smithXpFor(l - 1));
    const { w, p } = taught(1);
    w.kept.smith[p.id] = 1e12;
    expect(smithLevel(w, p)).toBe(SMITHING.top);
  });

  it('"A": it is kept when you die and are reborn, and in the save with no journey in it', () => {
    const { w, p } = taught(17);
    p.lessons = 4;
    rebirth(w, 'normal');
    expect(smithLevel(w, w.players[0])).toBe(17);
    expect(w.players[0].lessons).toBe(0); // (lessons are owed for the floors of one life)
    // a life that has ended: the save holds no journey, and still holds the level
    w.status = 'lost';
    const data = migrate(JSON.parse(JSON.stringify(toSave(w))))!;
    expect(data.run).toBeNull();
    const next = createWorld(8, 'normal', { records: data.records, vault: data.vault, kept: data.kept });
    expect(smithLevel(next, next.players[0])).toBe(17);
    // a save from before the forge: nobody has been taught; nonsense is not a level
    const old = JSON.parse(JSON.stringify(toSave(createWorld(3, 'normal')))); delete old.kept; old.version = 9;
    expect(migrate(old)!.kept).toEqual({ smith: [], wiki: [] });
    const bad = JSON.parse(JSON.stringify(toSave(createWorld(3, 'normal')))); bad.kept = { smith: ['x', -5, 1e99] };
    expect(migrate(bad)!.kept!.smith).toEqual([-1, -1, smithXpFor(SMITHING.top)]);
  });
});

describe('purity: "the purity of materials increases as you go up", and it caps the tier of what is forged ("A")', () => {
  it('a floor higher in the climb gives purer material, up to 100% on the last floor of the last land', () => {
    const w = createWorld(3, 'normal');
    // (at home, in the overworld, a thing is as pure as the ground is rich: between the least and the richest, or a spirit vein's. Phase 2, piece 3)
    expect(floorPurity(w)).toBeGreaterThanOrEqual(SMITHING.purityLeast); expect(floorPurity(w)).toBeLessThanOrEqual(SMITHING.purityVein);
    let last = 0;
    for (let s = 0; s < w.run.order.length; s++) for (let f = 0; f < segmentAt(w.run, s).floors.length; f++) {
      enterTower(w, s, f);
      expect(floorPurity(w), `${s}/${f}`).toBeGreaterThan(last);
      last = floorPurity(w);
      // the forge keeps pace with the loot (owner, archive N108): a floor's material can become the best tier that floor drops, no more and no less
      expect(purityCap(floorPurity(w)), `${s}/${f}`).toBe(rarityCap(w.floor.def.level ?? 1));
    }
    expect(last).toBe(1);
  }, 30_000);

  it('a stack holds one purity: what goes in is blended with what was there', () => {
    const w = createWorld(3, 'normal'), p = w.players[0];
    addToPack(p, 'brimstone', 2, 0.2);
    expect(purityOf(p, 'brimstone')).toBeCloseTo(0.2);
    addToPack(p, 'brimstone', 2, 0.8);
    expect(purityOf(p, 'brimstone')).toBeCloseTo(0.5);
    addToPack(p, 'brimstone', 4); // (no purity given, as when a dropped pack is picked up again: the stack's stays)
    expect(purityOf(p, 'brimstone')).toBeCloseTo(0.5);
    // and it is saved
    const back = fromSave(migrate(JSON.parse(JSON.stringify(toSave(w))))!, 1)!.players[0];
    expect(purityOf(back, 'brimstone')).toBeCloseTo(0.5);
  });

  it('what is gathered is as pure as its floor', () => {
    const w = createWorld(3, 'normal'), p = w.players[0];
    let node = undefined as World['floor']['props'][number] | undefined;
    for (let s = 1; s < w.run.order.length && !node; s++) for (let f = 0; f < segmentAt(w.run, s).floors.length && !node; f++) { enterTower(w, s, f); node = w.floor.props.find((q) => q.kind === 'node' && !q.open); }
    expect(node).toBeDefined();
    gatherNode(w, p, node!);
    const id = node!.look!;
    expect(p.pack[id]).toBeGreaterThan(0);
    expect(purityOf(p, id)).toBeCloseTo(floorPurity(w), 2);
    expect(floorPurity(w)).toBeGreaterThan(SMITHING.purityLeast);
  }, 30_000);

  it('the cap: 0% is Grey, 100% is Dark Matter, 40% about Red', () => {
    expect(purityCap(0)).toBe(0); expect(purityCap(1)).toBe(RARITY_MAX); expect(purityCap(0.4)).toBe(3);
    for (let x = 0; x < 1; x += 0.05) expect(purityCap(x + 0.05)).toBeGreaterThanOrEqual(purityCap(x));
  });
});

describe('the forge: the material is what the part is, its purity the cap, your level how close you get', () => {
  it('the chances add up to 1, rise with the level, and never pass the cap', () => {
    for (const level of [1, 12, 30, 59, 99]) for (const purity of [0.04, 0.4, 1]) for (const liked of [false, true]) {
      const odds = forgeOdds(level, purity, liked);
      expect(odds.reduce((s, o) => s + o.chance, 0)).toBeCloseTo(1);
      for (const o of odds) expect(o.tier).toBeLessThanOrEqual(purityCap(purity));
    }
    const mean = (level: number, liked = false) => forgeOdds(level, 1, liked).reduce((s, o) => s + o.tier * o.chance, 0);
    expect(mean(40)).toBeGreaterThan(mean(20)); expect(mean(20)).toBeGreaterThan(mean(1));
    expect(mean(20, true)).toBeGreaterThan(mean(20)); // the form a slot likes best
    expect(forgeOdds(1, 1, false)[0].tier).toBe(0); // a beginner forges Grey, of however pure a material
    expect(forgeOdds(99, 1, false).every((o) => o.tier === RARITY_MAX)).toBe(true);
    const dirt = forgeOdds(99, 0.04, false); // and a master forges Grey of the overworld's dirt
    expect(dirt.length).toBe(1); expect(dirt[0].tier).toBe(0); expect(dirt[0].chance).toBeCloseTo(1);
  });

  it('forging takes the material, makes a part of its land and of the kind asked for, and puts it in the bag', () => {
    const { w, p } = taught(30);
    addToPack(p, 'brimstone', 7, 1);
    const rng = new Rng(5), tiers = new Set<number>();
    const l = forgePart(w, p, rng, 'sword', 'blade', 'brimstone', false)!;
    expect(l.part.slot).toBe('blade'); expect(l.part.land).toBe('demons'); expect(l.baseId).toBe('sword');
    expect(Object.keys(l.part.els ?? {})).toEqual(['fire']);
    expect(Object.keys(l.rolls)).toEqual(PART_SLOTS.melee[0].lines);
    expect(p.pack.brimstone).toBe(7 - SMITHING.cost); expect(p.parts).toEqual([l]);
    expect(w.events.some((e) => e.type === 'forged' && !e.paid && e.land === 'demons')).toBe(true);
    expect(favoured('blade', 'brimstone')).toBe(true); expect(favoured('hilt', 'brimstone')).toBe(false);
    // the tiers a level-30 smith gets from pure material: around Orange and Red, as the odds say
    for (let i = 0; i < 300; i++) { p.parts = []; w.kept.smith[p.id] = smithXpFor(30); addToPack(p, 'brimstone', SMITHING.cost); tiers.add(forgePart(w, p, rng, 'sword', 'hilt', 'brimstone', false)!.part.rarity); }
    expect([...tiers].sort()).toEqual(forgeOdds(30, 1, false).map((o) => o.tier));
    // impure material: never above its cap
    p.purity.brimstone = 0.15;
    for (let i = 0; i < 100; i++) { p.parts = []; w.kept.smith[p.id] = smithXpFor(99); addToPack(p, 'brimstone', SMITHING.cost); expect(forgePart(w, p, rng, 'sword', 'blade', 'brimstone', false)!.part.rarity).toBeLessThanOrEqual(purityCap(0.15)); }
  });

  it('refused, and nothing spent: untaught, too little material, a full bag, a part the weapon has not, a thing that is no material', () => {
    const w = createWorld(3, 'normal'), p = w.players[0], rng = new Rng(2);
    addToPack(p, 'brimstone', 9, 1);
    expect(forgePart(w, p, rng, 'sword', 'blade', 'brimstone', false)).toBeNull(); // not taught
    w.kept.smith[p.id] = 0;
    expect(forgePart(w, p, rng, 'sword', 'core', 'brimstone', false)).toBeNull(); // a sword has no core
    expect(forgePart(w, p, rng, 'sword', 'blade', 'nothing', false)).toBeNull();
    p.pack.brimstone = SMITHING.cost - 1;
    expect(forgePart(w, p, rng, 'sword', 'blade', 'brimstone', false)).toBeNull();
    p.pack.brimstone = 99;
    for (let i = 0; i < SMITHING.bag; i++) expect(forgePart(w, p, rng, 'sword', 'blade', 'brimstone', false)).not.toBeNull();
    const left = p.pack.brimstone;
    expect(forgePart(w, p, rng, 'sword', 'blade', 'brimstone', false)).toBeNull();
    expect(p.pack.brimstone).toBe(left); expect(p.parts.length).toBe(SMITHING.bag);
  });

  it('your own forging teaches you; "you can also pay him to forge things for you using his level", which teaches nothing', () => {
    const { w, p } = taught(1);
    addToPack(p, 'brimstone', 30, 1); p.gems = 100000;
    const x0 = w.kept.smith[p.id];
    forgePart(w, p, new Rng(3), 'sword', 'blade', 'brimstone', false);
    expect(w.kept.smith[p.id]).toBeGreaterThan(x0);
    // paid: his level (30 in town), his price, no experience; untaught cultivators can pay too
    const x1 = w.kept.smith[p.id], price = forgeFee(w, p, 'brimstone'), rng = new Rng(4);
    expect(price).toBeGreaterThan(0);
    const tiers: number[] = [];
    for (let i = 0; i < 5; i++) { tiers.push(forgePart(w, p, rng, 'sword', 'hilt', 'brimstone', true)!.part.rarity); }
    expect(p.gems).toBe(100000 - 5 * price); expect(w.kept.smith[p.id]).toBe(x1);
    expect(Math.min(...tiers)).toBeGreaterThanOrEqual(2); // level 30: Orange at the least; level 1 would be Grey
    p.parts = []; p.gems = price - 1;
    expect(forgePart(w, p, rng, 'sword', 'hilt', 'brimstone', true)).toBeNull();
    const w2 = createWorld(3, 'normal'), p2 = w2.players[0];
    addToPack(p2, 'brimstone', 3, 1); p2.gems = 100000;
    expect(forgePart(w2, p2, rng, 'sword', 'hilt', 'brimstone', true)).not.toBeNull();
    expect(knowsSmithing(w2, p2)).toBe(false);
  });
});

describe('loose parts: fitted onto a weapon at the blacksmith, with nothing risked', () => {
  it('a loose part takes the place of the part of its kind, with the numbers it carries; the old part comes off whole', () => {
    const { w, p } = taught(30);
    const g = makeGear(7000, 'sword', 1); p.weapon = g; g.spun = 1;
    const old = JSON.parse(JSON.stringify(g)) as typeof g;
    p.parts = [{ part: { slot: 'hilt', rarity: 4, land: 'swamp', els: { water: 0.5, wood: 0.4 }, traits: [{ id: 'might', tier: 3 }], skill: null }, rolls: { fireRate: 1.21 }, baseId: 'saber' }];
    expect(fitsAt(g, p.parts[0])).toBe(1);
    open(w, 'smith'); w.events.length = 0;
    act(w, { type: 'fitPart', hand: 'weapon', loose: 0 });
    expect(g.parts![1].rarity).toBe(4); expect(g.parts![1].land).toBe('swamp'); expect(g.rolls.fireRate).toBe(1.21);
    expect(g.parts![0]).toEqual(old.parts![0]); expect(g.parts![2]).toEqual(old.parts![2]);
    expect(g.rolls.damage).toBe(old.rolls.damage);
    expect(g.rarity).toBe(overallRarity(g.parts!));
    expect(p.parts.length).toBe(1);
    expect(p.parts[0].part).toEqual(old.parts![1]); expect(p.parts[0].rolls).toEqual({ fireRate: old.rolls.fireRate }); expect(p.parts[0].baseId).toBe('sword');
    expect(w.events.some((e) => e.type === 'fitted')).toBe(true);
    expect(w.events.some((e) => e.type === 'save')).toBe(true);
    // and back again: the weapon is exactly as it was
    act(w, { type: 'fitPart', hand: 'weapon', loose: 0 });
    expect(g.parts).toEqual(old.parts); expect(g.rolls).toEqual(old.rolls);
  });

  it('a part fits only a weapon that has its kind of part; an ability the weapon cannot use is lost; a part can be thrown away', () => {
    const { w, p } = taught(30);
    p.weapon = makeGear(7001, 'sword', 1);
    p.parts = [
      { part: { slot: 'core', rarity: 2, land: null, traits: [null], skill: null }, rolls: { damage: 1 }, baseId: 'dart' },
      { part: { slot: 'blade', rarity: 2, land: null, traits: [null], skill: { id: 'dagger' } }, rolls: { damage: 1.1 }, baseId: 'dagger' },
    ];
    expect(fitsAt(p.weapon, p.parts[0])).toBe(-1);
    open(w, 'smith');
    const before = JSON.stringify(p.weapon);
    act(w, { type: 'fitPart', hand: 'weapon', loose: 0 });
    expect(JSON.stringify(p.weapon)).toBe(before);
    act(w, { type: 'fitPart', hand: 'offhand', loose: 1 }); // (an empty hand)
    expect(JSON.stringify(p.weapon)).toBe(before);
    act(w, { type: 'fitPart', hand: 'weapon', loose: 1 });
    expect(p.weapon.parts![0].skill).toBeNull(); // the daggers' flurry is the daggers' alone
    expect(weaponSkills(p.weapon).some((s) => s.id === 'dagger')).toBe(false);
    act(w, { type: 'scrapPart', loose: 0 });
    expect(p.parts.length).toBe(1); expect(p.parts[0].part.slot).toBe('blade');
    // away from a blacksmith nothing of this can be done
    p.menu = null;
    act(w, { type: 'scrapPart', loose: 0 });
    expect(p.parts.length).toBe(1);
  });

  it('loose parts are saved, and nonsense among them is dropped', () => {
    const { w, p } = taught(5);
    p.parts = [{ part: { slot: 'blade', rarity: 3, land: 'demons', els: { fire: 1 }, traits: [{ id: 'might', tier: 2 }], skill: { id: 'sword' } }, rolls: { damage: 1.3 }, baseId: 'sword' }];
    p.lessons = 2;
    const data = JSON.parse(JSON.stringify(toSave(w)));
    data.run.players[0].parts.push({ part: { slot: 'wing', rarity: 3, land: null }, rolls: {}, baseId: 'sword' }, { part: { slot: 'blade', rarity: 99, land: null }, rolls: {}, baseId: 'sword' }, null, { baseId: 'nothing', part: { slot: 'blade', rarity: 1, land: null }, rolls: {} });
    const back = fromSave(migrate(data)!, 1)!, q = back.players[0];
    expect(q.parts.length).toBe(1);
    expect(q.parts[0]).toEqual(p.parts[0]);
    expect(q.lessons).toBe(2); expect(smithLevel(back, q)).toBe(5);
  });
});

describe('taking a part off a weapon: "with risk"', () => {
  it('the chance: even at the level the tier asks, better above it, worse below, and worse the rarer the part', () => {
    const e = SMITHING.extract;
    expect(extractChance(SMITHING.perTier * 3, 3)).toBeCloseTo(e.even);
    expect(extractChance(1, 0)).toBeGreaterThan(extractChance(1, 2));
    expect(extractChance(1, 4)).toBe(e.least); expect(extractChance(99, 0)).toBe(e.most);
    expect(extractChance(40, 3)).toBeGreaterThan(extractChance(30, 3));
    expect(extractChance(30, 3, true)).toBeCloseTo(extractChance(30, 3) + SMITHING.edge); // a smith's hands
  });

  it('the weapon is lost either way; the part comes off whole into the bag, or shatters; your own work teaches you', () => {
    const { w, p } = taught(30);
    const rng = new Rng(9);
    let whole = 0, n = 0;
    for (let i = 0; i < 400; i++) {
      const g = makeGear(7100 + i, 'sword', 3); p.spares = [g]; p.parts = [];
      const want = JSON.parse(JSON.stringify(g.parts![0])), roll = g.rolls.damage, xp = w.kept.smith[p.id];
      const ok = extractPart(w, p, rng, 0, 0, false)!;
      expect(p.spares.length).toBe(0);
      expect(p.parts.length).toBe(ok ? 1 : 0);
      if (ok) { expect(p.parts[0].part).toEqual(want); expect(p.parts[0].rolls).toEqual({ damage: roll }); whole++; }
      expect(w.kept.smith[p.id]).toBeGreaterThan(xp);
      n++;
      w.kept.smith[p.id] = smithXpFor(30); // (hold the level still for the count)
    }
    expect(whole / n).toBeCloseTo(extractChance(30, 3), 1);
    expect(w.events.some((e) => e.type === 'extract' && e.ok)).toBe(true); expect(w.events.some((e) => e.type === 'extract' && !e.ok)).toBe(true);
  });

  it('at the blacksmith: paid, he does it at his level with surer hands, for gems; refused with a full bag or too few gems', () => {
    const w = createWorld(3, 'normal'), p = w.players[0];
    p.gems = 100000;
    open(w, 'smith'); // (he teaches you: level 1)
    p.spares = [makeGear(7500, 'sword', 0)];
    const x = w.kept.smith[p.id];
    act(w, { type: 'extract', spare: 0, part: 1, paid: true });
    expect(p.spares.length).toBe(0); expect(p.gems).toBe(100000 - extractFee(0, w)); expect(w.kept.smith[p.id]).toBe(x); // (his fee follows the price of ore where he works)
    // refused: nothing lost
    p.spares = [makeGear(7501, 'sword', 2)]; p.gems = extractFee(2, w) - 1;
    act(w, { type: 'extract', spare: 0, part: 0, paid: true });
    expect(p.spares.length).toBe(1);
    p.gems = 100000; p.parts = Array.from({ length: SMITHING.bag }, () => ({ part: { slot: 'blade', rarity: 0, land: null, traits: [null], skill: null }, rolls: { damage: 1 }, baseId: 'sword' }));
    act(w, { type: 'extract', spare: 0, part: 0, paid: false });
    expect(p.spares.length).toBe(1);
    act(w, { type: 'extract', spare: 5, part: 0, paid: false }); act(w, { type: 'extract', spare: 0, part: 9, paid: false });
    expect(p.spares.length).toBe(1);
  });
});

describe('robes and boots at the forge: "Yes we can add them to the forge" (owner, archive N110)', () => {
  const dressed = (level = 30) => {
    const { w, p } = taught(level);
    p.robe = makeArmor(8000, 'battle', 2, new Rng(11), 'demons'); p.robe.stat = 'health'; p.robe.art = 'fire';
    p.boots = makeArmor(8001, 'leather', 2, new Rng(12), 'spiders'); p.boots.art = 'windstep';
    refreshMaxHp(p);
    return { w, p };
  };

  it('a part is forged for the robe or the boots you wear: its kind, its land, the number it carries; a Lining brings a stat, a Sash or a Binding an art or none', () => {
    const { w, p } = dressed(40);
    const rng = new Rng(21);
    addToPack(p, 'brimstone', 300, 1);
    const cloth = forgePart(w, p, rng, 'battle', 'cloth', 'brimstone', false)!;
    expect(cloth.baseId).toBe('battle'); expect(cloth.part.slot).toBe('cloth'); expect(cloth.part.land).toBe('demons');
    expect(Object.keys(cloth.part.els ?? {})).toEqual(['fire']);
    expect(Object.keys(cloth.rolls)).toEqual(['armor']); expect(cloth.part.traits).toBeUndefined(); expect(cloth.part.stat).toBeUndefined();
    expect(cloth.rolls.armor).toBeGreaterThanOrEqual(ARMOR_TUNING.rollMin); expect(cloth.rolls.armor).toBeLessThanOrEqual(ARMOR_TUNING.rollMax);
    const lining = forgePart(w, p, rng, 'battle', 'lining', 'brimstone', false)!;
    expect(Object.keys(lining.rolls)).toEqual(['stat']); expect(ROBE_STATS[lining.part.stat!]).toBeTruthy();
    const sole = forgePart(w, p, rng, 'leather', 'sole', 'brimstone', false)!;
    expect(Object.keys(sole.rolls)).toEqual(['speed']); expect(sole.baseId).toBe('leather');
    // a Sash: now and then an art, and only one its material can hold (a Demon part cannot hold water's Frost Seal)
    const arts = new Set<string | null>();
    for (let i = 0; i < 80; i++) { p.parts = []; const sash = forgePart(w, p, rng, 'battle', 'sash', 'brimstone', false)!; expect(sash.rolls).toEqual({}); arts.add(sash.part.skill?.id ?? null); }
    expect(arts.has(null)).toBe(true); expect(arts.has('fire')).toBe(true); expect(arts.has('frost')).toBe(false);
    for (const id of arts) if (id) expect(canHoldArt('demons', id)).toBe(true);
    // the forms these parts like best (Fable's sorting): the same bonus as a weapon's
    for (const slot of ['cloth', 'lining', 'sash', 'sole', 'upper', 'binding']) expect(SLOT_FORM[slot]).toBeTruthy();
    // refused: a robe has no sole, boots have no sash
    p.parts = [];
    expect(forgePart(w, p, rng, 'battle', 'sole', 'brimstone', false)).toBeNull();
    expect(forgePart(w, p, rng, 'leather', 'sash', 'brimstone', false)).toBeNull();
    // at the blacksmith, by the action: for what you wear
    open(w, 'smith'); w.events.length = 0;
    act(w, { type: 'forge', hand: 'robe', slot: 'cloth', id: 'brimstone', paid: false });
    expect(p.parts.length).toBe(1); expect(p.parts[0].baseId).toBe('battle');
    p.gems = 100000; // (his fee follows the price of ore here)
    act(w, { type: 'forge', hand: 'boots', slot: 'upper', id: 'brimstone', paid: true });
    expect(p.parts.length).toBe(2); expect(p.parts[1].part.slot).toBe('upper');
  });

  it('fitted onto what you wear: the part, its number, its stat or its art; the old part comes off whole with its own, and goes back on exactly', () => {
    const { w, p } = dressed();
    const robe = p.robe!, was = JSON.parse(JSON.stringify(robe)) as typeof robe;
    p.parts = [
      { part: { slot: 'lining', rarity: 5, land: 'swamp', els: { water: 0.5, wood: 0.5 }, stat: 'speed' }, rolls: { stat: 1.25 }, baseId: 'silk' },
      { part: { slot: 'sash', rarity: 4, land: 'spire', els: { metal: 0.5, water: 0.5 }, skill: { id: 'frost' } }, rolls: {}, baseId: 'daoist' },
      { part: { slot: 'cloth', rarity: 6, land: null }, rolls: { armor: 1.3 }, baseId: 'daoist' },
      { part: { slot: 'sole', rarity: 3, land: null }, rolls: { speed: 1.2 }, baseId: 'sandals' },
    ];
    expect(fitsAt(robe, p.parts[0])).toBe(1); expect(fitsAt(robe, p.parts[3])).toBe(-1); expect(fitsAt(p.boots, p.parts[3])).toBe(0);
    expect(fitsAt(p.weapon, p.parts[0])).toBe(-1); // (a Lining fits no weapon)
    open(w, 'smith'); w.events.length = 0;
    const hp0 = p.maxHp;
    act(w, { type: 'fitPart', hand: 'robe', loose: 0 });
    expect(robe.stat).toBe('speed'); expect(robe.statRoll).toBe(1.25); expect(robe.parts![1]).toEqual({ slot: 'lining', rarity: 5, land: 'swamp', els: { water: 0.5, wood: 0.5 } });
    expect(robe.rarity).toBe(overallRarity(robe.parts!)); expect(armorTier(robe, 'stat')).toBe(5);
    expect(p.maxHp).toBeLessThan(hp0); // the Hale lining is gone, and your health with it
    expect(p.parts[0]).toEqual({ part: { ...was.parts![1], stat: 'health' }, rolls: { stat: was.statRoll }, baseId: 'battle' });
    expect(w.events.some((e) => e.type === 'fitted')).toBe(true);
    act(w, { type: 'fitPart', hand: 'robe', loose: 1 });
    expect(robe.art).toBe('frost'); expect(p.parts[1].part.skill).toEqual({ id: 'fire' }); expect(p.parts[1].rolls).toEqual({});
    act(w, { type: 'fitPart', hand: 'robe', loose: 2 });
    expect(robe.roll).toBe(1.3); expect(armorTier(robe, 'armor')).toBe(6); expect(p.parts[2].rolls).toEqual({ armor: was.roll });
    // a robe's part on boots, or a boot's on a robe: nothing happens
    const before = JSON.stringify([p.robe, p.boots, p.parts]);
    act(w, { type: 'fitPart', hand: 'robe', loose: 3 }); act(w, { type: 'fitPart', hand: 'boots', loose: 0 }); act(w, { type: 'fitPart', hand: 'weapon', loose: 0 });
    expect(JSON.stringify([p.robe, p.boots, p.parts])).toBe(before);
    act(w, { type: 'fitPart', hand: 'boots', loose: 3 });
    expect(p.boots!.statRoll).toBe(1.2); expect(armorTier(p.boots!, 'speed')).toBe(3);
    // every old part back on: the robe is exactly as it was
    act(w, { type: 'fitPart', hand: 'robe', loose: 0 }); act(w, { type: 'fitPart', hand: 'robe', loose: 1 }); act(w, { type: 'fitPart', hand: 'robe', loose: 2 });
    expect(robe).toEqual(was); expect(p.maxHp).toBe(hp0);
  });

  it('taken apart: what you wear is lost, and the part comes off whole with its stat or its art, or shatters', () => {
    const { w, p } = dressed(99);
    const rng = new Rng(31);
    let whole = 0;
    for (let i = 0; i < 60; i++) {
      p.robe = makeArmor(8100 + i, 'battle', 1, new Rng(40 + i), 'demons'); p.robe.art = 'fire'; p.parts = [];
      const part = JSON.parse(JSON.stringify(p.robe.parts![2]));
      const ok = extractPart(w, p, rng, -1, 2, false, 'robe')!;
      expect(p.robe).toBeNull(); expect(p.parts.length).toBe(ok ? 1 : 0);
      if (ok) { whole++; expect(p.parts[0]).toEqual({ part: { ...part, skill: { id: 'fire' } }, rolls: {}, baseId: 'battle' }); }
    }
    expect(whole).toBeGreaterThan(40); // level 99 on a Blue part: nearly always
    // at the blacksmith, by the action; refused with nothing worn there, and the boots are untouched by a robe's taking apart
    open(w, 'smith');
    const boots = JSON.stringify(p.boots); p.parts = [];
    act(w, { type: 'extract', spare: -1, part: 0, paid: false, worn: 'robe' });
    expect(JSON.stringify(p.boots)).toBe(boots); expect(p.parts.length).toBe(0);
    p.gems = 100000;
    act(w, { type: 'extract', spare: -1, part: 0, paid: true, worn: 'boots' });
    expect(p.boots).toBeNull(); expect(p.gems).toBe(100000 - extractFee(2, w));
    // a spare weapon is still taken apart as before, and a worn piece is not touched by it
    p.robe = makeArmor(8200, 'daoist', 0); p.spares = [makeGear(8201, 'sword', 0)];
    act(w, { type: 'extract', spare: 0, part: 0, paid: false });
    expect(p.spares.length).toBe(0); expect(p.robe).not.toBeNull();
  });

  it('loose parts of robes and boots are saved with what they carry, and nonsense among them is dropped', () => {
    const { w, p } = dressed(5);
    p.parts = [
      { part: { slot: 'lining', rarity: 3, land: 'demons', els: { fire: 1 }, stat: 'crit' }, rolls: { stat: 1.1 }, baseId: 'silk' },
      { part: { slot: 'binding', rarity: 2, land: null, els: undefined, skill: { id: 'ironleg' } }, rolls: {}, baseId: 'iron' },
    ];
    const data = JSON.parse(JSON.stringify(toSave(w)));
    data.run.players[0].parts.push(
      { part: { slot: 'sash', rarity: 2, land: null, skill: { id: 'ironleg' } }, rolls: {}, baseId: 'daoist' }, // a boots' art on a Sash: the part is kept, the art is not
      { part: { slot: 'sole', rarity: 2, land: null }, rolls: {}, baseId: 'daoist' }, // a robe has no sole
      { part: { slot: 'cloth', rarity: 99, land: null }, rolls: {}, baseId: 'daoist' },
    );
    const back = fromSave(migrate(data)!, 1)!, q = back.players[0];
    expect(q.parts.length).toBe(3);
    expect(q.parts[0]).toEqual(p.parts[0]);
    expect(q.parts[1].part.skill).toEqual({ id: 'ironleg' }); expect(q.parts[1].baseId).toBe('iron');
    expect(q.parts[2].part.skill).toBeNull(); expect(q.parts[2].part.slot).toBe('sash');
  });
});
