// ELEMENTS (the owner's brief of 2026-12-22, step 2, piece 1; archive N81, N82): an element is a stat. A weapon rolls
// a number for each of its elements, an enemy rolls a resistance to each, what gets past is added on top of the hit,
// and what got through leaves its effect.
import { describe, expect, it } from 'vitest';
import { EFFECTS, ELEMENTS, ELEMENT_IDS, ELEMENT_TUNING, ENEMY_ELEMENTS, LAND_ELEMENTS, beatenBy, type Element } from '../src/data/elements';
import { ENEMIES } from '../src/data/enemies';
import { SEGMENTS, THEMES } from '../src/data/floors';
import { RARITIES, RARITY_MAX } from '../src/data/rarities';
import { SCENARIOS } from '../src/data/testroom';
import { useArt } from '../src/sim/combat';
import { damagePlayer, hurtEnemy } from '../src/sim/core';
import { ARTS } from '../src/data/armor';
import { reelPart } from '../src/sim/machine';
import { armorAffinity, artsFor, canHoldArt, hitElements, landAffinity, matchupWords, wornAffinity, wornFactor } from '../src/sim/worn';
import { bestAgainst, elementHit, elementSpeed, elementTaken, elementWords, enemyAffinity, enemyElements, landElementLine, plainResist, resistFactor, resistOf, conflicts, rawElements, rollElements, washOut, washedOut, weaponElements, type ElemStats } from '../src/sim/elements';
import { spawnEnemy } from '../src/sim/enemies';
import { makeArmor, makeGear, makeParts, rollArmor, rollGear } from '../src/sim/gear';
import { Rng } from '../src/sim/rng';
import { fromSave, migrate, toSave } from '../src/sim/save';
import { createTestWorld, setCheat } from '../src/sim/sim';
import type { Enemy, World } from '../src/sim/types';
import { openArena, run } from './helpers';

const T = ELEMENT_TUNING;

/** an enemy that stands awake with a lot of health, so a hit can be measured */
function foe(w: World, type: string, level = 10): Enemy {
  const p = w.players[0];
  const e = spawnEnemy(w, type, p.x, p.y - 60, level);
  e.cd = 99; e.cd2 = 99;
  return e;
}
/** one hit that cannot be a critical one */
const hit = (w: World, e: Enemy, damage: number, elem?: ElemStats) => hurtEnemy(w, e, damage, w.players[0], -1, w.players[0], elem);
/** a number of this element that gets `over` points past this enemy's resistance */
const past = (e: Enemy, el: Element, over = 10): ElemStats => ({ [el]: resistOf(e, el) + over });

describe('elements: the tables', () => {
  it('the cycle is a ring: every element overcomes one other and is overcome by one other', () => {
    expect(ELEMENT_IDS).toHaveLength(5);
    expect(new Set(ELEMENT_IDS.map((el) => ELEMENTS[el].beats)).size).toBe(5);
    for (const el of ELEMENT_IDS) {
      expect(ELEMENTS[el].beats).not.toBe(el);
      expect(ELEMENTS[beatenBy(el)].beats).toBe(el);
      expect(EFFECTS[ELEMENTS[el].effect]).toBeTruthy();
    }
    expect(ELEMENT_IDS.map((el) => `${el}>${ELEMENTS[el].beats}`).sort()).toEqual(['earth>water', 'fire>metal', 'metal>wood', 'water>fire', 'wood>earth']);
    expect(bestAgainst('fire')).toBe('METAL');
    expect(bestAgainst('water')).toBe('FIRE');
  });

  it("the lands are the owner's table", () => {
    expect(LAND_ELEMENTS).toEqual({ demons: ['fire'], spiders: ['wood'], undead: ['earth', 'metal'], spire: ['metal', 'water'], swamp: ['water', 'wood'] });
    for (const land of Object.keys(LAND_ELEMENTS)) expect(THEMES[land]).toBeTruthy();
    expect(landElementLine('demons')).toBe('The foes here are FIRE (weak to WATER)');
    expect(landElementLine('undead')).toBe('The foes here are EARTH (weak to WOOD) and METAL (weak to FIRE)');
    expect(landElementLine('overworld')).toBe('');
  });

  it("every enemy is made of its own land's elements, and in a land of two some kinds lean each way", () => {
    for (const id of Object.keys(ENEMY_ELEMENTS)) expect(ENEMIES[id], id).toBeTruthy();
    for (const seg of SEGMENTS) {
      const land = LAND_ELEMENTS[seg.theme];
      if (!land) continue;
      const kinds = [...THEMES[seg.theme].enemyPool, THEMES[seg.theme].swarmer, ...seg.floors.map((f) => f.boss).filter((b): b is string => !!b)];
      for (const id of kinds) expect([...enemyElements(id)].sort(), id).toEqual([...land].sort()); // all of its land, and nothing else
      // the common kinds lean both ways
      expect(new Set(THEMES[seg.theme].enemyPool.map((id) => enemyElements(id)[0])).size, seg.theme).toBe(land.length);
    }
    for (const id of Object.keys(ENEMIES)) if (!ENEMIES[id].thing) expect(enemyElements(id).length, id).toBeGreaterThan(0); // nothing new is forgotten (a cart of the roads is a thing, made of nothing)
  });
});

describe("elements: a weapon's numbers", () => {
  it('a weapon found in a land of one element rolls that element on every part', () => {
    const g = rollGear(7, new Rng(3), 1, RARITY_MAX, 'demons');
    for (const q of g.parts!) {
      expect(Object.keys(q.els!)).toEqual(['fire']);
      expect(q.els!.fire).toBeGreaterThanOrEqual(T.rollMin);
      expect(q.els!.fire).toBeLessThanOrEqual(T.rollMax);
    }
    const s = weaponElements(g);
    expect(Object.keys(s)).toEqual(['fire']);
    expect(Number.isInteger(s.fire)).toBe(true);
    // by hand: the average over its parts of roll x rarity, times the base
    const want = Math.round(T.weaponBase * g.parts!.reduce((n, q) => n + q.els!.fire! * RARITIES[q.rarity].statMult, 0) / g.parts!.length);
    expect(s.fire).toBe(want);
    // the overworld has no element: nor does what is bought or carried from there
    expect(weaponElements(rollGear(9, new Rng(3), 1, RARITY_MAX, null))).toEqual({});
    expect(weaponElements(makeGear(1, 'sword', 2))).toEqual({});
    expect(weaponElements(null)).toEqual({});
  });

  it('two weapons of the same land and tier do not roll the same number, and a better part makes a bigger one', () => {
    const seen = new Set<number>();
    for (let id = 1; id <= 30; id++) {
      const g = makeGear(id, 'sword', 0, new Rng(id * 7 + 1), makeParts('sword', 0, 'demons'));
      rollElements(g, 'demons');
      const fire = weaponElements(g).fire!;
      expect(fire).toBeGreaterThanOrEqual(Math.floor(T.weaponBase * T.rollMin));
      expect(fire).toBeLessThanOrEqual(Math.ceil(T.weaponBase * T.rollMax));
      seen.add(fire);
    }
    expect(seen.size).toBeGreaterThan(5);
    // the same rolls on Grey parts and on Dark Matter parts
    const grey = makeGear(3, 'sword', 0), dark = makeGear(3, 'sword', RARITY_MAX);
    for (const g of [grey, dark]) for (const q of g.parts!) q.els = { fire: 1 };
    expect(weaponElements(grey).fire).toBe(T.weaponBase);
    expect(weaponElements(dark).fire).toBe(Math.round(T.weaponBase * RARITIES[RARITY_MAX].statMult));
  });

  it('a weapon of two elements rolls two numbers, each at about half the potency, and they differ', () => {
    let both = 0, sum = 0, differ = 0;
    const n = 60;
    for (let id = 1; id <= n; id++) {
      const g = makeGear(id, 'sword', 0, new Rng(id * 11 + 5), makeParts('sword', 0, 'undead'));
      rollElements(g, 'undead');
      const s = weaponElements(g);
      expect(Object.keys(s).sort()).toEqual(['earth', 'metal']);
      both += s.earth! + s.metal!; sum += s.earth!;
      if (Math.abs(s.earth! - s.metal!) >= 3) differ++;
      // neither is as strong as a weapon of one element can be
      expect(Math.max(s.earth!, s.metal!)).toBeLessThan(T.weaponBase * T.rollMax);
    }
    // together they average about what one element would: each about half
    expect(both / n).toBeGreaterThan(T.weaponBase * 0.85);
    expect(both / n).toBeLessThan(T.weaponBase * 1.15);
    expect(sum / n).toBeGreaterThan(T.weaponBase * 0.35);
    expect(sum / n).toBeLessThan(T.weaponBase * 0.65);
    expect(differ).toBeGreaterThan(n * 0.5); // "wood 20 fire 35": most are plainly uneven
    expect(elementWords({ wood: 20, fire: 35 })).toBe('FIRE 35 · WOOD 20');
    expect(elementWords({})).toBe('');
  });

  it('finding a weapon in a land throws the same dice as before elements, and the same weapon always gets the same rolls', () => {
    const a = rollGear(4, new Rng(99), 1, RARITY_MAX, 'undead'), b = rollGear(4, new Rng(99), 1, RARITY_MAX, null);
    expect(a.baseId).toBe(b.baseId);
    expect(a.parts!.map((q) => q.rarity)).toEqual(b.parts!.map((q) => q.rarity));
    expect(a.rolls).toEqual(b.rolls);
    // the dice after it fall the same too
    const r1 = new Rng(5), r2 = new Rng(5);
    rollGear(8, r1, 1, RARITY_MAX, 'swamp'); rollGear(8, r2, 1, RARITY_MAX, null);
    expect(r1.next()).toBe(r2.next());
    const again = rollGear(4, new Rng(99), 1, RARITY_MAX, 'undead');
    expect(again.parts!.map((q) => q.els)).toEqual(a.parts!.map((q) => q.els));
  });

  it('a weapon of mixed parts adds up what each part holds', () => {
    const g = makeGear(1, 'sword', 0);
    g.parts![0].els = { fire: 1.2 }; g.parts![1].els = { fire: 0.9 }; g.parts![2].els = { wood: 1.5 }; // (fire and wood do not conflict)
    const s = weaponElements(g);
    expect(s.fire).toBe(Math.round(T.weaponBase * (1.2 + 0.9) / 3));
    expect(s.wood).toBe(Math.round(T.weaponBase * 1.5 / 3));
    g.parts![2].els = {};
    expect(Object.keys(weaponElements(g))).toEqual(['fire']);
  });

  it("old saves: a weapon from before elements gets its land's rolls, the same every time; nonsense is dropped", () => {
    const w = openArena(), p = w.players[0];
    const old = makeGear(40, 'sword', 2, undefined, makeParts('sword', 2, 'demons'));
    expect(old.parts!.every((q) => q.els === undefined)).toBe(true);
    const marked = makeGear(41, 'dart', 2, undefined, makeParts('dart', 2, 'undead'));
    for (const q of marked.parts!) (q as { el?: unknown }).el = 'metal'; // the single mark of the alpha's first morning
    p.weapon = old; p.offhand = marked;
    const odd = makeGear(42, 'spear', 2);
    (odd.parts![0] as { els?: unknown }).els = { plasma: 4, fire: 'hot', water: 0.8, wood: 99 };
    odd.parts![1].els = {}; // made with no element: stays so
    (odd.parts![2] as { els?: unknown }).els = 'fire';
    p.spares = [odd];
    const load = () => fromSave(migrate(JSON.parse(JSON.stringify(toSave(w))))!, 1)!.players[0];
    const back = load();
    expect(back.weapon!.parts!.every((q) => Object.keys(q.els!).join() === 'fire' && q.els!.fire! >= T.rollMin && q.els!.fire! <= T.rollMax)).toBe(true);
    expect(load().weapon!.parts!.map((q) => q.els)).toEqual(back.weapon!.parts!.map((q) => q.els));
    expect(back.offhand!.parts!.map((q) => q.els)).toEqual(marked.parts!.map(() => ({ metal: 1 })));
    expect(back.offhand!.parts!.some((q) => 'el' in q)).toBe(false);
    expect(back.spares[0].parts!.slice(0, 3).map((q) => q.els)).toEqual([{ water: 0.8, wood: 3 }, {}, {}]);
    // and what is saved now comes back as it was
    p.weapon = back.weapon; p.offhand = back.offhand; p.spares = back.spares;
    const twice = load();
    expect(twice.weapon!.parts!.map((q) => q.els)).toEqual(back.weapon!.parts!.map((q) => q.els));
    expect(weaponElements(twice.offhand)).toEqual(weaponElements(back.offhand));
  });
});

describe("elements: an enemy's resistances", () => {
  it('a thing resists what its own element overcomes and its own element, and has little against what overcomes it', () => {
    const fire = { fire: 1 };
    expect(resistFactor(fire, 'metal')).toBeCloseTo(T.resStrong); // fire melts metal
    expect(resistFactor(fire, 'water')).toBeCloseTo(T.resWeak); // water quenches fire
    expect(resistFactor(fire, 'fire')).toBeCloseTo(T.resOwn);
    expect(resistFactor(fire, 'wood')).toBe(1);
    expect(resistFactor(fire, 'earth')).toBe(1);
    expect(resistFactor({}, 'fire')).toBe(1);
    const w = openArena();
    const imp = foe(w, 'imp', 10);
    expect(enemyAffinity(imp)).toEqual({ fire: 1 });
    const plain = plainResist(imp), at10 = T.resBase * (1 + 9 * T.resPerLevel);
    expect(plain).toBeGreaterThan(at10 * (1 - T.resRoll) - 0.001);
    expect(plain).toBeLessThan(at10 * (1 + T.resRoll) + 0.001);
    expect(resistOf(imp, 'wood')).toBe(Math.round(plain));
    expect(resistOf(imp, 'metal')).toBe(Math.round(plain * T.resStrong));
    expect(resistOf(imp, 'water')).toBe(Math.round(plain * T.resWeak));
    expect(resistOf(imp, 'water')).toBeLessThan(resistOf(imp, 'wood'));
    // a guardian and a champion resist more
    const boss = foe(w, 'chieftain', 10);
    expect(plainResist(boss) / boss.resRoll!).toBeCloseTo(at10 * T.resBoss);
    const champ = foe(w, 'imp', 10); champ.champion = true;
    expect(plainResist(champ) / champ.resRoll!).toBeCloseTo(at10 * T.resChampion);
    // and no two imps need be alike
    const rolls = new Set<number>();
    for (let i = 0; i < 20; i++) { const e = foe(w, 'imp', 10); plainResist(e); rolls.add(Math.round(e.resRoll! * 1000)); }
    expect(rolls.size).toBeGreaterThan(5);
  });

  it('in a land of two every enemy is both, leaning the way of its kind, and no two need be alike', () => {
    const w = openArena();
    const leans = new Set<number>();
    for (let i = 0; i < 20; i++) {
      const ghoul = foe(w, 'ghoul'), knight = foe(w, 'deathknight');
      const g = enemyAffinity(ghoul), k = enemyAffinity(knight);
      expect(g.earth! + g.metal!).toBeCloseTo(1);
      expect(g.earth).toBeGreaterThanOrEqual(T.lean[0]); expect(g.earth).toBeLessThanOrEqual(T.lean[1]);
      expect(k.metal).toBeGreaterThanOrEqual(T.lean[0]); expect(k.metal).toBeLessThanOrEqual(T.lean[1]);
      leans.add(Math.round(g.earth! * 100));
      expect(enemyAffinity(ghoul)).toBe(g); // rolled once
      // THE POINT OF THE LEAN: wood breaks earth and is cut by metal. A ghoul lets wood through; a death knight stops it
      expect(resistFactor(g, 'wood')).toBeLessThan(0.9);
      expect(resistFactor(k, 'wood')).toBeGreaterThan(1.3);
      // ...and fire melts metal: the knight has least against it
      expect(resistFactor(k, 'fire')).toBeLessThan(0.6);
      expect(resistFactor(k, 'fire')).toBeLessThan(resistFactor(g, 'fire'));
    }
    expect(leans.size).toBeGreaterThan(5);
    // a land's ruler is an even mix
    const lich = enemyAffinity(foe(w, 'lichking'));
    expect(lich.earth).toBeGreaterThanOrEqual(T.rulerLean[0]); expect(lich.earth).toBeLessThanOrEqual(T.rulerLean[1]);
  });

  it('a wood weapon is good against the earth-leaning dead and poor against the metal-leaning ones', () => {
    // the finding that started this (archive N81): with one even mix for a whole land, a Silk (wood) weapon was good nowhere
    const w = openArena();
    const wood = { wood: T.weaponBase };
    for (const id of ['ghoul', 'skeleton', 'bonehound', 'plaguebearer']) for (let i = 0; i < 8; i++) expect(elementHit(foe(w, id, 1), wood).match, id).toBe(1);
    for (const id of ['deathknight', 'wraith', 'bonearcher']) for (let i = 0; i < 8; i++) expect(elementHit(foe(w, id, 1), wood).match, id).toBe(-1);
  });
});

describe('elements: in a fight', () => {
  it('what gets past the resistance is added on top of the hit, a hundredth of the hit a point', () => {
    const w = openArena();
    const plain = hit(w, foe(w, 'golem'), 200);
    const e = foe(w, 'golem');
    const res = resistOf(e, 'wood');
    // under the resistance: nothing is added, and nothing is taken away
    expect(hit(w, e, 200, { wood: res })).toBe(plain);
    expect(hit(w, e, 200, { wood: 1 })).toBe(plain);
    // 25 points past it: a quarter more
    expect(hit(w, e, 200, { wood: res + 25 })).toBe(Math.round(plain * (1 + 25 * T.perPoint)));
    // two elements: each against its own resistance
    const e2 = foe(w, 'golem');
    expect(hit(w, e2, 200, { wood: resistOf(e2, 'wood') + 10, earth: resistOf(e2, 'earth') + 5, fire: 1 })).toBe(Math.round(plain * (1 + 15 * T.perPoint)));
    expect(elementHit(e2, { wood: resistOf(e2, 'wood') + 10, fire: 1 }).through).toEqual({ wood: 10 });
  });

  it('the same weapon does more to what is weak to it than to what resists it', () => {
    const w = openArena();
    const water = { water: 30 };
    const imp = foe(w, 'imp', 6), goblin = foe(w, 'slinger', 6), ghoul = foe(w, 'ghoul', 6); // fire: weak to water. water: its own. earth: dams water
    const a = elementHit(imp, water), b = elementHit(goblin, water), c = elementHit(ghoul, water);
    expect(a.add).toBeGreaterThan(b.add);
    expect(b.add).toBeGreaterThan(c.add);
    expect(a.match).toBe(1);
    expect(c.match).toBe(-1);
    // what the screen is told
    w.events = [];
    hit(w, imp, 50, water);
    const ev = w.events.find((q) => q.type === 'damage');
    expect(ev && ev.type === 'damage' && ev.el).toBe('water');
    expect(ev && ev.type === 'damage' && ev.match).toBe(1);
    w.events = [];
    hit(w, foe(w, 'imp', 6), 50);
    const none = w.events.find((q) => q.type === 'damage');
    expect(none && none.type === 'damage' && none.el).toBeUndefined();
    expect(none && none.type === 'damage' && none.match).toBe(0);
    // a number too small to get past anything: shown as resisted, and nothing added
    const weak = elementHit(foe(w, 'ghoul', 20), { water: 3 });
    expect(weak.add).toBe(0); expect(weak.match).toBe(-1); expect(weak.el).toBe('water');
  });

  it('INSTAKILL still kills, whatever the element', () => {
    const w = openArena();
    setCheat(w, 'kill', true);
    const e = foe(w, 'imp', 30);
    hit(w, e, 1, { metal: 1 });
    expect(e.dead).toBe(true);
  });

  it('an effect takes hold only when some of the element got past the resistance', () => {
    const w = openArena();
    const e = foe(w, 'golem');
    w.events = [];
    hit(w, e, 20, { water: resistOf(e, 'water') });
    expect(e.chillT ?? 0).toBe(0);
    expect(w.events.some((q) => q.type === 'element')).toBe(false);
    hit(w, e, 20, { water: resistOf(e, 'water') + 1 });
    expect(e.chillT).toBe(EFFECTS.chill.time);
    const ev = w.events.find((q) => q.type === 'element');
    expect(ev && ev.type === 'element' && ev.effect).toBe('chill');
    expect(elementSpeed(e)).toBe(T.chillSpeed);
    // a weapon of two elements: only the one that got through leaves its mark
    const e2 = foe(w, 'golem');
    hit(w, e2, 20, { water: resistOf(e2, 'water') + 5, earth: 1 });
    expect(e2.chillT).toBe(EFFECTS.chill.time);
    expect(e2.dazeT ?? 0).toBe(0);
  });

  it('the five effects: burn, chill, root, sunder, stagger', () => {
    const w = openArena(), p = w.players[0];
    // fire: it burns harder the more fire got through, and the kill is yours
    const a = foe(w, 'ghoul', 30);
    const dealt = hit(w, a, 300, past(a, 'fire', 20));
    expect(a.burnT).toBe(EFFECTS.burn.time);
    const before = a.hp;
    run(w, {}, Math.ceil(EFFECTS.burn.time * 60) + 30);
    const burnt = before - a.hp, want = dealt * 20 * T.burnPerPoint;
    expect(burnt).toBeGreaterThan(want * 0.6);
    expect(burnt).toBeLessThan(want * 1.4);
    expect(a.burnBy).toBe(p.id);
    // wood: rooted, it cannot walk
    const b = foe(w, 'imp');
    hit(w, b, 20, past(b, 'wood'));
    expect(b.rootT).toBe(EFFECTS.root.time);
    expect(elementSpeed(b)).toBe(0);
    // metal: sundered, it takes more
    const c = foe(w, 'imp');
    expect(elementTaken(c)).toBe(1);
    hit(w, c, 20, past(c, 'metal'));
    expect(c.sunderT).toBe(EFFECTS.sunder.time);
    expect(elementTaken(c)).toBe(1 + T.sunderTaken);
    const plain = hit(w, foe(w, 'imp'), 40);
    expect(hit(w, c, 40)).toBe(Math.round(plain * (1 + T.sunderTaken)));
    // earth: staggered, it cannot act
    const d = foe(w, 'imp');
    hit(w, d, 20, past(d, 'earth'));
    expect(d.dazeT).toBe(EFFECTS.stagger.time);
    // time undoes them
    run(w, {}, Math.ceil(EFFECTS.sunder.time * 60) + 10);
    expect(elementSpeed(b)).toBe(1);
    expect(elementTaken(c)).toBe(1);
    expect(d.dazeT ?? 0).toBeLessThanOrEqual(0);
    // a guardian is held for less long
    const boss = foe(w, 'gravewarden'); boss.bossRoom = false;
    hit(w, boss, 20, past(boss, 'wood'));
    expect(boss.rootT).toBeCloseTo(EFFECTS.root.time * T.bossTime);
  });

  it('the same effect cannot take hold of the same enemy again at once', () => {
    const w = openArena();
    const e = foe(w, 'golem', 30);
    const water = past(e, 'water');
    hit(w, e, 20, water);
    expect(e.chillT).toBe(EFFECTS.chill.time);
    run(w, {}, Math.ceil(EFFECTS.chill.time * 60) + 5); // the chill has passed, the wait has not
    expect(e.chillT).toBe(0);
    hit(w, e, 20, water);
    expect(e.chillT).toBe(0);
    run(w, {}, Math.ceil((T.again - EFFECTS.chill.time) * 60) + 5);
    hit(w, e, 20, water);
    expect(e.chillT).toBe(EFFECTS.chill.time);
    // another element's effect does not wait for it
    const f = foe(w, 'golem', 30);
    hit(w, f, 20, past(f, 'water'));
    hit(w, f, 20, past(f, 'earth'));
    expect(f.dazeT).toBe(EFFECTS.stagger.time);
  });

  it('a guardian that is staggered and rooted again and again still fights, and nothing breaks', () => {
    const bosses = Object.values(ENEMIES).filter((d) => d.boss).map((d) => d.id);
    expect(bosses.length).toBeGreaterThan(15);
    for (const id of bosses) {
      const w = openArena(11), p = w.players[0];
      setCheat(w, 'god', true);
      const e = spawnEnemy(w, id, p.x + 140, p.y, 5);
      e.angry = true;
      const states = new Set<string>();
      let shots = 0;
      for (let i = 0; i < 60 * 25; i++) {
        if (i % 45 === 20) { e.dazeT = 0.28; e.rootT = 0.64; e.chillT = 1; } // as an earth, a wood and a water weapon would, over and over
        run(w);
        states.add(e.state);
        shots = Math.max(shots, w.projectiles.filter((q) => !q.fromPlayer).length + w.shockwaves.length + w.zones.length + w.beams.length);
        expect(Number.isFinite(e.x) && Number.isFinite(e.y), id).toBe(true);
      }
      expect(e.dead, id).toBe(false);
      expect(states.size, `${id}: ${[...states].join()}`).toBeGreaterThan(1); // it went through more than one state...
      expect(e.atk + shots, id).toBeGreaterThan(0); // ...and it attacked
    }
  }, 60_000);

  it('Fire Blast is fire: its number grows with the robe, and metal lets it through where water stops it', () => {
    const w = openArena(), p = w.players[0];
    p.robe = { ...makeArmor(900, 'daoist', 3), art: 'fire' };
    const metal = foe(w, 'golem', 6), water = foe(w, 'slinger', 6);
    w.events = [];
    useArt(w, p, 'fire');
    const hits = w.events.filter((q) => q.type === 'damage');
    expect(hits).toHaveLength(2);
    for (const q of hits) expect(q.type === 'damage' && q.el).toBe('fire');
    const fire = Math.round(T.artFire * RARITIES[3].statMult);
    expect(elementHit(metal, { fire }).add).toBeGreaterThan(elementHit(water, { fire }).add);
    expect(elementHit(metal, { fire }).match).toBe(1);
    expect(metal.burnT).toBe(EFFECTS.burn.time);
  });

  it('the test room has a scenario for elements, and a swing of its sword is water', () => {
    const sc = SCENARIOS.find((s) => s.id === 'elements')!;
    expect(sc).toBeTruthy();
    for (const line of sc.lines) expect(line.length, line).toBeLessThanOrEqual(46);
    expect(sc.lines.length).toBeLessThanOrEqual(6);
    for (let seed = 1; seed <= 12; seed++) {
      const w = createTestWorld(seed, 'elements'), p = w.players[0];
      expect(weaponElements(p.weapon)).toEqual({ water: Math.round(T.weaponBase * RARITIES[3].statMult) });
      expect(weaponElements(p.offhand)).toEqual({ fire: Math.round(T.weaponBase * RARITIES[3].statMult) });
      expect(w.enemies.map((e) => enemyElements(e.type)[0]).sort()).toEqual(['fire', 'fire', 'metal', 'water', 'wood']);
      // what the scenario's lines promise, whatever these enemies rolled
      const imp = w.enemies.find((e) => e.type === 'imp')!, golem = w.enemies.find((e) => e.type === 'golem')!, goblin = w.enemies.find((e) => e.type === 'slinger')!;
      expect(elementHit(imp, weaponElements(p.weapon)).match).toBe(1);
      expect(elementHit(golem, weaponElements(p.offhand)).match).toBe(1);
      expect(elementHit(goblin, weaponElements(p.offhand)).match).toBe(-1);
      expect(elementHit(golem, weaponElements(p.weapon)).add).toBeGreaterThan(0);
    }
    // stand under an imp and cut it
    const w = createTestWorld(5, 'elements'), p = w.players[0];
    const imp = w.enemies.find((e) => e.type === 'imp')!;
    for (const e of w.enemies) { e.cd = 99; e.cd2 = 99; if (e !== imp) { e.x = p.x + 600; e.y = p.y + 600; } }
    imp.x = p.x; imp.y = p.y - 44; imp.stunT = 5;
    w.events = [];
    let seen = false;
    for (let i = 0; i < 40 && !seen; i++) {
      run(w, { fire: i % 8 < 2, aimX: imp.x, aimY: imp.y });
      const ev = w.events.find((q) => q.type === 'damage' && !q.toPlayer);
      if (ev && ev.type === 'damage') { seen = true; expect(ev.el).toBe('water'); expect(ev.match).toBe(1); }
    }
    expect(seen).toBe(true);
  });
});

describe('elements that conflict on one weapon wash out (owner, 2026-12-22, archive N83 and N87: "A is good")', () => {
  it('two elements conflict when one overcomes the other: each has two it conflicts with and two it gets along with', () => {
    for (const a of ELEMENT_IDS) {
      const foes = ELEMENT_IDS.filter((b) => b !== a && conflicts(a, b));
      expect(foes.sort(), a).toEqual([ELEMENTS[a].beats, beatenBy(a)].sort());
      for (const b of ELEMENT_IDS) expect(conflicts(a, b), a + b).toBe(conflicts(b, a));
      expect(conflicts(a, a)).toBe(false);
    }
    expect(conflicts('fire', 'water')).toBe(true);
    expect(conflicts('fire', 'metal')).toBe(true);
    expect(conflicts('fire', 'wood')).toBe(false);
    expect(conflicts('fire', 'earth')).toBe(false);
  });

  it('"Rolling an element at +30 and then rolling it\'s opposite at +25 results in the first one being a +5 effectively"', () => {
    expect(washOut({ fire: 30, water: 25 })).toEqual({ fire: 5 });
    expect(washOut({ water: 30, fire: 25 })).toEqual({ water: 5 });
    expect(washOut({ fire: 30, metal: 30 })).toEqual({});
    // elements that get along keep everything
    expect(washOut({ fire: 30, wood: 25 })).toEqual({ fire: 30, wood: 25 });
    expect(washOut({ fire: 30 })).toEqual({ fire: 30 });
    // three in a row: the hardest clash first, then what is left
    expect(washOut({ water: 20, fire: 30, metal: 25 })).toEqual({ water: 15 }); // fire and metal lose 25 each, then water takes the fire's last 5
    // washing out never adds anything
    for (const a of ELEMENT_IDS) for (const b of ELEMENT_IDS) { const out = washOut({ [a]: 17, [b]: 9 } as ElemStats); for (const el of ELEMENT_IDS) expect(out[el] ?? 0).toBeLessThanOrEqual(({ [a]: 17, [b]: 9 } as ElemStats)[el] ?? 0); }
  });

  it('no land is made of two elements that conflict, so a weapon all of one material loses nothing', () => {
    for (const [land, els] of Object.entries(LAND_ELEMENTS)) {
      if (els.length === 2) expect(conflicts(els[0], els[1]), land).toBe(false);
      const g = rollGear(1, new Rng(7), 1, RARITY_MAX, land);
      expect(washedOut(g), land).toEqual({});
      const raw = rawElements(g), kept = weaponElements(g);
      for (const el of els) expect(kept[el], land).toBe(Math.round(raw[el]!));
    }
  });

  it('a weapon of mixed parts: two Demon parts and a Mire part lose fire to the water, and the card can say how much', () => {
    const g = makeGear(1, 'sword', 3);
    g.parts![0].els = { fire: 1 }; g.parts![1].els = { fire: 1 }; g.parts![2].els = { water: 0.5, wood: 0.5 };
    const raw = rawElements(g), s = weaponElements(g);
    expect(raw.fire!).toBeCloseTo(raw.water! * 4, 6);
    expect(s.fire).toBe(Math.round(raw.fire! - raw.water!));
    expect(s.water).toBeUndefined();
    expect(s.wood).toBe(Math.round(raw.wood!));
    expect(washedOut(g)).toEqual({ fire: Math.round(raw.fire!) - s.fire!, water: Math.round(raw.water!) });
    // a hit with it carries only what is left
    const pure = makeGear(2, 'sword', 3);
    for (const q of pure.parts!) q.els = { fire: 1 };
    expect(weaponElements(pure).fire!).toBeGreaterThan(s.fire!);
  });

  it('the test room has a scene for named parts: a mixed sword whose fire is washed down, and an all Silk dart', () => {
    const sc = SCENARIOS.find((x) => x.id === 'parts')!;
    expect(sc).toBeTruthy();
    for (const line of sc.lines) expect(line.length, line).toBeLessThanOrEqual(46);
    expect(sc.lines.length).toBeLessThanOrEqual(6);
    const w = createTestWorld(5, 'parts'), p = w.players[0];
    expect(p.weapon!.parts!.map((q) => q.land)).toEqual(['demons', 'demons', 'swamp']);
    expect(washedOut(p.weapon).fire).toBeGreaterThan(0);
    expect(weaponElements(p.weapon).fire).toBeGreaterThan(0);
    expect(p.offhand!.parts!.every((q) => q.land === 'spiders')).toBe(true);
    expect(Object.keys(weaponElements(p.offhand))).toEqual(['wood']);
    expect(washedOut(p.offhand)).toEqual({});
  });
});

// What you wear (the owner's brief of 2026-12-22, archive N67: "A piece of gear's element decides its extra
// resistances and weaknesses and what kind of art it can hold"; "matchups move damage around without adding any
// overall (a weakness is paired with a resistance so the average stays about even)").
describe('elements on what you wear: resistances, weaknesses, and the arts a part can hold', () => {
  /** a robe or boots whose three parts are all of this land, each with a roll of exactly 1 in its elements */
  const of = (id: number, base: string, land: string | null) => {
    const a = makeArmor(id, base, 2), els = land ? LAND_ELEMENTS[land] : [];
    for (const q of a.parts!) { q.land = land; q.els = els.length ? Object.fromEntries(els.map((el) => [el, 1 / els.length])) : undefined; }
    return a;
  };
  /** what one hit of 100 takes off, from an enemy made wholly of this element (or from the land, with none) */
  const taken = (w: World, el: Element | null, from: Enemy | null) => {
    const p = w.players[0];
    p.maxHp = 100000; p.hp = 100000; p.invuln = 0; w.events.length = 0;
    if (from && el) from.aff = { [el]: 1 };
    expect(damagePlayer(w, p, 1000, false, from)).toBe(true);
    return { lost: 100000 - p.hp, ev: w.events.find((e) => e.type === 'damage' && e.toPlayer) as { el?: Element; match?: number } };
  };

  it('a whole outfit of one element takes less from the element its own overcomes and as much more from the one that overcomes it, and the average stays even', () => {
    const w = openArena(3), p = w.players[0], e = foe(w, 'imp');
    p.robe = of(9001, 'daoist', 'demons'); p.boots = of(9002, 'leather', 'demons');
    expect(wornAffinity(p)).toEqual({ fire: 1 });
    const plain = taken(w, 'wood', e).lost; // (wood and fire have nothing to settle)
    expect(taken(w, 'metal', e).lost / plain).toBeCloseTo(1 - T.worn, 2); // fire melts metal
    expect(taken(w, 'water', e).lost / plain).toBeCloseTo(1 + T.worn, 2); // water quenches fire
    expect(taken(w, 'fire', e).lost).toBe(plain);
    expect(taken(w, 'earth', e).lost).toBe(plain);
    const all = ELEMENT_IDS.map((el) => wornFactor(wornAffinity(p), { [el]: 1 }));
    expect(all.reduce((s, v) => s + v, 0) / 5).toBeCloseTo(1, 6);
    // the screen is told which way it went, and for which element
    expect(taken(w, 'metal', e).ev).toMatchObject({ el: 'metal', match: -1 });
    expect(taken(w, 'water', e).ev).toMatchObject({ el: 'water', match: 1 });
    expect(taken(w, 'earth', e).ev.match).toBe(0);
    expect(matchupWords(wornAffinity(p))).toBe(`METAL -${Math.round(T.worn * 100)}%  ·  WATER +${Math.round(T.worn * 100)}%`);
  });

  it('each part counts a sixth: a robe alone does half, plain parts and no clothes do nothing, a broken robe half of its own', () => {
    const w = openArena(3), p = w.players[0];
    p.robe = of(9001, 'daoist', 'demons'); p.boots = null;
    expect(wornFactor(wornAffinity(p), { metal: 1 })).toBeCloseTo(1 - T.worn / 2, 6);
    p.robe.durability = 0;
    expect(wornFactor(wornAffinity(p), { metal: 1 })).toBeCloseTo(1 - T.worn / 4, 6);
    p.robe = of(9003, 'daoist', null); p.boots = of(9004, 'leather', null);
    expect(wornAffinity(p)).toEqual({});
    expect(matchupWords(wornAffinity(p))).toBe('');
    p.robe = null; p.boots = null;
    expect(wornFactor(wornAffinity(p), { water: 1 })).toBe(1);
    // one from before robes had parts has no element at all
    const old = makeArmor(9005, 'daoist', 3); delete old.parts;
    expect(armorAffinity(old)).toEqual({});
    // however much you wear, a hit is never brought below the floor
    expect(wornFactor({ fire: 9 }, { metal: 1 })).toBe(T.wornLeast);
  });

  it('a robe of one land and boots of another add up, and where they pull opposite ways they cancel', () => {
    const w = openArena(3), p = w.players[0];
    p.robe = of(9001, 'daoist', 'demons'); p.boots = of(9002, 'leather', 'spiders'); // fire and wood
    const f = (el: Element) => wornFactor(wornAffinity(p), { [el]: 1 });
    expect(f('metal')).toBeCloseTo(1 - T.worn / 2 + T.worn / 2, 6); // fire resists metal, metal cuts wood: even
    expect(f('water')).toBeCloseTo(1 + T.worn / 2, 6);
    expect(f('earth')).toBeCloseTo(1 - T.worn / 2, 6); // wood breaks earth
    expect(f('fire')).toBe(1); expect(f('wood')).toBe(1);
  });

  it('an enemy\'s hit is of what that enemy is made of; a pool or a wave with no one behind it is of the land', () => {
    const w = openArena(3), p = w.players[0], e = foe(w, 'imp');
    p.robe = of(9001, 'daoist', 'demons'); p.boots = of(9002, 'leather', 'demons');
    w.floor.def = { ...w.floor.def, theme: 'spiders' }; // a land of wood
    const plain = taken(w, null, null).lost;
    w.floor.def = { ...w.floor.def, theme: 'swamp' }; // water and wood: half the hit is water
    expect(taken(w, null, null).lost / plain).toBeCloseTo(1 + T.worn / 2, 2);
    expect(landAffinity('swamp')).toEqual({ water: 0.5, wood: 0.5 });
    expect(landAffinity('town')).toEqual({});
    // the enemy's own lean, where one is known
    e.aff = undefined;
    expect(hitElements(w, e)).toEqual(enemyAffinity(e));
  });

  it('an art has an element, and a part cannot hold one that conflicts with what it is made of; a plain part holds any', () => {
    for (const a of Object.values(ARTS)) expect(ELEMENT_IDS).toContain(a.element);
    expect(artsFor('robe', null).sort()).toEqual(['fire', 'frost', 'summon']);
    expect(artsFor('boots', null).sort()).toEqual(['ironleg', 'windstep']);
    expect(artsFor('robe', 'demons').sort()).toEqual(['fire', 'summon']); // (water quenches fire: no Frost Seal on Demon cloth)
    expect(artsFor('robe', 'spiders').sort()).toEqual(['fire', 'frost']); // (wood breaks earth: no Bone Call on Silk)
    expect(artsFor('robe', 'undead')).toEqual(['summon']);
    expect(artsFor('robe', 'spire')).toEqual(['frost']);
    expect(artsFor('robe', 'swamp')).toEqual(['frost']);
    expect(artsFor('boots', 'demons')).toEqual(['windstep']);
    expect(artsFor('boots', 'undead')).toEqual(['ironleg']);
    expect(canHoldArt('demons', 'nonsense')).toBe(false);
    // every material can hold an art in each place
    for (const land of Object.keys(LAND_ELEMENTS)) for (const slot of ['robe', 'boots'] as const) expect(artsFor(slot, land).length, `${land} ${slot}`).toBeGreaterThan(0);
  });

  it('a robe or boots found in a land, and a new Sash or Binding from the machine, never hold an art their material cannot', () => {
    let arts = 0;
    for (const land of Object.keys(LAND_ELEMENTS)) for (let seed = 1; seed < 120; seed++) {
      const rng = new Rng(seed * 31 + land.length);
      const a = rollArmor(seed, rng, 6, 7, undefined, land);
      if (a.art) { arts++; expect(canHoldArt(land, a.art), `${land} ${a.art}`).toBe(true); }
      const part = reelPart(rng, a, a.parts![2], 7, [{ mat: land, chance: 1 }]);
      if (part.skill) { arts++; expect(canHoldArt(part.land, part.skill.id), `${part.land} ${part.skill.id}`).toBe(true); expect(ARTS[part.skill.id].slot).toBe(a.slot); }
    }
    expect(arts).toBeGreaterThan(100);
  });

  it('the test room\'s scene for robes and boots: a Demon robe and Silk boots, weak to water and strong against earth', () => {
    const w = createTestWorld(7, 'worn'), p = w.players[0];
    const words = matchupWords(wornAffinity(p));
    expect(words).toContain('WATER +'); expect(words).toContain('EARTH -');
    expect(canHoldArt('demons', p.robe!.art!)).toBe(true); expect(canHoldArt('spiders', p.boots!.art!)).toBe(true);
  });
});
