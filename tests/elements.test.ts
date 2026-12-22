// ELEMENTS (the owner's brief of 2026-12-22, step 2, piece 1): the cycle, what each land and enemy is, matchups, and the five effects.
import { describe, expect, it } from 'vitest';
import { EFFECTS, ELEMENTS, ELEMENT_IDS, ELEMENT_TUNING, ENEMY_ELEMENTS, LAND_ELEMENTS, beatenBy, type Element } from '../src/data/elements';
import { ENEMIES } from '../src/data/enemies';
import { SEGMENTS, THEMES } from '../src/data/floors';
import { RARITY_MAX } from '../src/data/rarities';
import { SCENARIOS } from '../src/data/testroom';
import { useArt } from '../src/sim/combat';
import { hurtEnemy } from '../src/sim/core';
import { elementMult, elementSpeed, elementTaken, elementWords, enemyElements, landElement, landElementLine, matchup, resistOf, weaponElements } from '../src/sim/elements';
import { spawnEnemy } from '../src/sim/enemies';
import { makeArmor, makeGear, makeParts, rollGear } from '../src/sim/gear';
import { Rng } from '../src/sim/rng';
import { fromSave, migrate, toSave } from '../src/sim/save';
import { createTestWorld, setCheat } from '../src/sim/sim';
import type { Enemy, World } from '../src/sim/types';
import { openArena, run } from './helpers';

/** an enemy that stands still and awake, with a lot of health, so a hit can be measured */
function foe(w: World, type: string, level = 10): Enemy {
  const p = w.players[0];
  const e = spawnEnemy(w, type, p.x, p.y - 60, level);
  e.cd = 99; e.cd2 = 99;
  return e;
}
/** one hit that cannot be a critical one */
const hit = (w: World, e: Enemy, damage: number, el?: Element | Partial<Record<Element, number>>) => hurtEnemy(w, e, damage, w.players[0], -1, w.players[0], el === undefined ? undefined : typeof el === 'string' ? { [el]: 1 } : el);

describe('elements: the tables', () => {
  it('the cycle is a ring: every element overcomes one other and is overcome by one other', () => {
    expect(ELEMENT_IDS).toHaveLength(5);
    expect(new Set(ELEMENT_IDS.map((el) => ELEMENTS[el].beats)).size).toBe(5);
    for (const el of ELEMENT_IDS) {
      expect(ELEMENTS[el].beats).not.toBe(el);
      expect(ELEMENTS[beatenBy(el)].beats).toBe(el);
      expect(EFFECTS[ELEMENTS[el].effect]).toBeTruthy();
    }
    // the classic order
    expect(ELEMENT_IDS.map((el) => `${el}>${ELEMENTS[el].beats}`).sort()).toEqual(['earth>water', 'fire>metal', 'metal>wood', 'water>fire', 'wood>earth']);
  });

  it('matchups move damage around and add none: over every pair of elements they sum to nothing', () => {
    let sum = 0;
    for (const a of ELEMENT_IDS) for (const b of ELEMENT_IDS) sum += matchup(a, [b]);
    expect(sum).toBeCloseTo(0, 9);
    expect(ELEMENT_TUNING.strong).toBe(ELEMENT_TUNING.weak);
    expect(matchup('water', ['fire'])).toBeCloseTo(ELEMENT_TUNING.strong);
    expect(matchup('fire', ['water'])).toBeCloseTo(-ELEMENT_TUNING.weak);
    expect(matchup('fire', ['fire'])).toBe(0);
    expect(matchup('fire', ['earth'])).toBe(0);
    // against a ruler of two elements both count: wood breaks earth and is cut by metal
    expect(matchup('wood', ['earth', 'metal'])).toBeCloseTo(0);
    expect(matchup('fire', ['earth', 'metal'])).toBeCloseTo(ELEMENT_TUNING.strong);
  });

  it("the lands are the owner's table", () => {
    expect(LAND_ELEMENTS).toEqual({ demons: ['fire'], spiders: ['wood'], undead: ['earth', 'metal'], spire: ['metal', 'water'], swamp: ['water', 'wood'] });
    for (const land of Object.keys(LAND_ELEMENTS)) expect(THEMES[land]).toBeTruthy();
    expect(landElementLine('demons')).toBe('The foes here are FIRE (weak to WATER)');
    expect(landElementLine('undead')).toBe('The foes here are EARTH (weak to WOOD) and METAL (weak to FIRE)');
    expect(landElementLine('overworld')).toBe('');
  });

  it('every enemy of the five lands has an element of its own land, and each land of two has some of both', () => {
    for (const id of Object.keys(ENEMY_ELEMENTS)) expect(ENEMIES[id], id).toBeTruthy();
    for (const seg of SEGMENTS) {
      const land = LAND_ELEMENTS[seg.theme];
      if (!land) continue;
      const kinds = [...THEMES[seg.theme].enemyPool, THEMES[seg.theme].swarmer, ...seg.floors.map((f) => f.boss).filter((b): b is string => !!b)];
      const seen = new Set<Element>();
      for (const id of kinds) {
        const els = enemyElements(id);
        expect(els.length, id).toBeGreaterThan(0);
        for (const el of els) { expect(land, id).toContain(el); seen.add(el); }
      }
      expect([...seen].sort(), seg.theme).toEqual([...land].sort());
      // the land's ruler is all of its land
      const ruler = seg.floors.find((f) => f.final)?.boss;
      if (ruler) expect([...enemyElements(ruler)].sort(), ruler).toEqual([...land].sort());
    }
    // every enemy in the game is placed (nothing new is forgotten)
    for (const id of Object.keys(ENEMIES)) expect(enemyElements(id).length, id).toBeGreaterThan(0);
  });
});

describe('elements: weapons', () => {
  it("a weapon found in a land carries that land's element on every part; in a land of two, one of them", () => {
    const fire = rollGear(7, new Rng(3), 1, RARITY_MAX, 'demons');
    expect(fire.parts!.every((q) => q.el === 'fire')).toBe(true);
    expect(weaponElements(fire)).toEqual({ fire: 1 });
    const seen = new Set<string>();
    for (let id = 1; id <= 12; id++) {
      const g = rollGear(id, new Rng(id), 1, RARITY_MAX, 'undead');
      expect(new Set(g.parts!.map((q) => q.el)).size).toBe(1); // all its parts match
      expect(['earth', 'metal']).toContain(g.parts![0].el);
      seen.add(g.parts![0].el!);
    }
    expect([...seen].sort()).toEqual(['earth', 'metal']);
    // the overworld has no element: nor does what is bought or carried from there
    expect(weaponElements(rollGear(9, new Rng(3), 1, RARITY_MAX, null))).toEqual({});
    expect(weaponElements(makeGear(1, 'sword', 2))).toEqual({});
    expect(weaponElements(null)).toEqual({});
    expect(landElement('swamp', 0)).toBe('water');
    expect(landElement('swamp', 1)).toBe('wood');
    expect(landElement('overworld', 5)).toBeNull();
    expect(landElement(null)).toBeNull();
  });

  it('finding a weapon in a land throws the same dice as before elements (its element comes from its id)', () => {
    const a = rollGear(4, new Rng(99), 1, RARITY_MAX, 'undead'), b = rollGear(4, new Rng(99), 1, RARITY_MAX, null);
    expect(a.baseId).toBe(b.baseId);
    expect(a.parts!.map((q) => q.rarity)).toEqual(b.parts!.map((q) => q.rarity));
    expect(a.rolls).toEqual(b.rolls);
  });

  it('a weapon of mixed parts shares its hit out, each part counting the same', () => {
    const g = makeGear(1, 'sword', 3);
    g.parts![0].el = 'fire'; g.parts![1].el = 'fire'; g.parts![2].el = 'water';
    const s = weaponElements(g);
    expect(s.fire).toBeCloseTo(2 / 3); expect(s.water).toBeCloseTo(1 / 3);
    expect(elementWords(s)).toBe('FIRE 2/3 + WATER 1/3');
    expect(elementWords({ wood: 1 })).toBe('WOOD');
    expect(elementWords({})).toBe('');
    expect(elementMult(s, ['metal'])).toBeCloseTo(1 + (2 / 3) * ELEMENT_TUNING.strong); // fire melts metal
    expect(elementMult(s, ['fire'])).toBeCloseTo(1 + (1 / 3) * ELEMENT_TUNING.strong); // its water quenches fire
    expect(elementMult(s, ['water'])).toBeCloseTo(1 - (2 / 3) * ELEMENT_TUNING.weak); // its fire is quenched
    // a part with no element adds none
    g.parts![2].el = null;
    expect(weaponElements(g)).toEqual({ fire: 2 / 3 });
    expect(elementMult({}, ['fire'])).toBe(1);
  });

  it('a weapon saved before there were elements gets its land\'s, and nonsense is dropped', () => {
    const w = openArena(), p = w.players[0];
    const old = makeGear(40, 'sword', 2, undefined, makeParts('sword', 2, 'demons'));
    expect(old.parts!.every((q) => q.el === undefined)).toBe(true);
    const odd = makeGear(41, 'dart', 2, undefined, makeParts('dart', 2, 'undead'));
    (odd.parts![0] as { el?: unknown }).el = 'plasma';
    odd.parts![1].el = null; // made with no element: stays so
    odd.parts![2].el = 'water'; // not its land's, but a real one: kept
    p.weapon = old; p.offhand = odd;
    const back = fromSave(migrate(JSON.parse(JSON.stringify(toSave(w))))!, 1)!.players[0];
    expect(back.weapon!.parts!.map((q) => q.el)).toEqual(['fire', 'fire', 'fire']);
    expect(['earth', 'metal']).toContain(back.offhand!.parts![0].el);
    expect(back.offhand!.parts![1].el).toBeNull();
    expect(back.offhand!.parts![2].el).toBe('water');
    // and what is saved now comes back as it was
    const again = fromSave(migrate(JSON.parse(JSON.stringify(toSave(w))))!, 1)!.players[0];
    expect(again.weapon!.parts!.map((q) => q.el)).toEqual(['fire', 'fire', 'fire']);
  });
});

describe('elements: in a fight', () => {
  it('a hit does more to what its element overcomes, less to what overcomes it, and the same to the rest', () => {
    const w = openArena();
    const t = ELEMENT_TUNING;
    const plain = hit(w, foe(w, 'imp'), 100);
    expect(hit(w, foe(w, 'imp'), 100, 'water')).toBe(Math.round(plain * (1 + t.strong))); // water quenches fire
    expect(hit(w, foe(w, 'imp'), 100, 'metal')).toBe(Math.round(plain * (1 - t.weak))); // fire melts metal
    expect(hit(w, foe(w, 'imp'), 100, 'fire')).toBe(plain);
    expect(hit(w, foe(w, 'imp'), 100, 'earth')).toBe(plain);
    // what the screen is told
    w.events = [];
    hit(w, foe(w, 'imp'), 100, 'water');
    const ev = w.events.find((e) => e.type === 'damage');
    expect(ev && ev.type === 'damage' && ev.el).toBe('water');
    expect(ev && ev.type === 'damage' && ev.match).toBe(1);
    w.events = [];
    hit(w, foe(w, 'imp'), 100);
    const none = w.events.find((e) => e.type === 'damage');
    expect(none && none.type === 'damage' && none.el).toBeUndefined();
    expect(none && none.type === 'damage' && none.match).toBe(0);
  });

  it('INSTAKILL still kills with an element the enemy resists', () => {
    const w = openArena();
    setCheat(w, 'kill', true);
    const e = foe(w, 'imp', 30);
    hit(w, e, 1, 'metal');
    expect(e.dead).toBe(true);
  });

  it('an effect takes hold only when the elemental damage of the hit is more than the resistance', () => {
    const w = openArena();
    const e = foe(w, 'golem'); // metal: water neither beats it nor is beaten by it
    const need = resistOf(e, 'water');
    expect(need).toBeCloseTo(e.maxHp * ELEMENT_TUNING.resist);
    w.events = [];
    hit(w, e, Math.floor(need) - 1, 'water');
    expect(e.chillT ?? 0).toBe(0);
    expect(w.events.some((q) => q.type === 'element')).toBe(false);
    hit(w, e, Math.ceil(need) + 2, 'water');
    expect(e.chillT).toBe(EFFECTS.chill.time);
    const ev = w.events.find((q) => q.type === 'element');
    expect(ev && ev.type === 'element' && ev.effect).toBe('chill');
    expect(elementSpeed(e)).toBe(ELEMENT_TUNING.chillSpeed);
    // a weapon that is only one third water needs three times the hit
    const e2 = foe(w, 'golem');
    hit(w, e2, Math.ceil(need) * 2, { water: 1 / 3 });
    expect(e2.chillT ?? 0).toBe(0);
    hit(w, e2, Math.ceil(need) * 3 + 6, { water: 1 / 3 });
    expect(e2.chillT).toBe(EFFECTS.chill.time);
  });

  it('what resists an element is far harder to mark, and what is weak to it far easier', () => {
    const w = openArena();
    const t = ELEMENT_TUNING;
    const ghoul = foe(w, 'ghoul'), imp = foe(w, 'imp'), golem = foe(w, 'golem'); // earth dams water; water quenches fire; metal: neither
    expect(resistOf(ghoul, 'water')).toBeCloseTo(ghoul.maxHp * t.resist * t.resistStrong);
    expect(resistOf(imp, 'water')).toBeCloseTo(imp.maxHp * t.resist * t.resistWeak);
    expect(resistOf(golem, 'water')).toBeCloseTo(golem.maxHp * t.resist);
    // a hit that marks the golem does not mark the ghoul
    const dmg = Math.ceil(ghoul.maxHp * t.resist * 1.6);
    hit(w, ghoul, dmg, 'water');
    expect(ghoul.chillT ?? 0).toBe(0);
    // a guardian's health is huge, so its share is small; and it is held for less long
    const boss = foe(w, 'gravewarden'); // earth
    boss.bossRoom = false;
    expect(resistOf(boss, 'fire')).toBeCloseTo(boss.maxHp * t.resistBoss);
    hit(w, boss, Math.ceil(resistOf(boss, 'wood')) + 5, 'wood');
    expect(boss.rootT).toBeCloseTo(EFFECTS.root.time * t.bossTime);
  });

  it('the five effects: burn, chill, root, sunder, stagger', () => {
    const w = openArena(), p = w.players[0];
    const big = (e: Enemy, el: Element) => hit(w, e, Math.ceil(resistOf(e, el)) + 40, el);
    // fire: it burns for a share of the hit, and the kill is yours
    const a = foe(w, 'ghoul');
    const dealt = big(a, 'fire');
    expect(a.burnT).toBe(EFFECTS.burn.time);
    const before = a.hp;
    run(w, {}, Math.ceil(EFFECTS.burn.time * 60) + 30);
    expect(before - a.hp).toBeGreaterThan(dealt * ELEMENT_TUNING.burnShare * 0.6);
    expect(before - a.hp).toBeLessThan(dealt * ELEMENT_TUNING.burnShare * 1.4);
    expect(a.burnBy).toBe(p.id);
    // wood: rooted, it cannot walk
    const b = foe(w, 'imp'); // (fire: wood neither breaks it nor is broken by it)
    big(b, 'wood');
    expect(b.rootT).toBe(EFFECTS.root.time);
    expect(elementSpeed(b)).toBe(0);
    // metal: sundered, it takes more
    const c = foe(w, 'ghoul');
    expect(elementTaken(c)).toBe(1);
    big(c, 'metal');
    expect(c.sunderT).toBe(EFFECTS.sunder.time);
    expect(elementTaken(c)).toBe(1 + ELEMENT_TUNING.sunderTaken);
    const plain = hit(w, foe(w, 'ghoul'), 10);
    expect(hit(w, c, 10)).toBe(Math.round(plain * (1 + ELEMENT_TUNING.sunderTaken)));
    // earth: staggered, it cannot act
    const d = foe(w, 'imp');
    big(d, 'earth');
    expect(d.dazeT).toBe(EFFECTS.stagger.time);
    // time undoes them
    run(w, {}, Math.ceil(EFFECTS.sunder.time * 60) + 10);
    expect(elementSpeed(b)).toBe(1);
    expect(elementTaken(c)).toBe(1);
    expect(d.dazeT ?? 0).toBeLessThanOrEqual(0);
  });

  it('the same effect cannot take hold of the same enemy again at once', () => {
    const w = openArena();
    const e = foe(w, 'golem', 30);
    const dmg = Math.ceil(resistOf(e, 'water')) + 5;
    hit(w, e, dmg, 'water');
    expect(e.chillT).toBe(EFFECTS.chill.time);
    run(w, {}, Math.ceil(EFFECTS.chill.time * 60) + 5); // the chill has passed, the wait has not
    expect(e.chillT).toBe(0);
    hit(w, e, dmg, 'water');
    expect(e.chillT).toBe(0);
    run(w, {}, Math.ceil((ELEMENT_TUNING.again - EFFECTS.chill.time) * 60) + 5);
    hit(w, e, dmg, 'water');
    expect(e.chillT).toBe(EFFECTS.chill.time);
    // another element's effect does not wait for it
    const f = foe(w, 'golem', 30);
    hit(w, f, dmg, 'water');
    hit(w, f, Math.ceil(resistOf(f, 'earth')) + 5, 'earth');
    expect(f.dazeT).toBe(EFFECTS.stagger.time);
  });

  it('Fire Blast is fire: it melts metal and is quenched by water', () => {
    const w = openArena(), p = w.players[0];
    p.robe = { ...makeArmor(900, 'daoist', 3), art: 'fire' };
    const metal = foe(w, 'golem', 20), water = foe(w, 'slinger', 20);
    w.events = [];
    useArt(w, p, 'fire');
    const hits = w.events.filter((q) => q.type === 'damage');
    expect(hits).toHaveLength(2);
    for (const q of hits) expect(q.type === 'damage' && q.el).toBe('fire');
    const lostMetal = metal.maxHp - metal.hp, lostWater = water.maxHp - water.hp;
    expect(lostMetal).toBeGreaterThan(lostWater * 1.5);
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

  it('the test room has a scenario for elements, and a swing of its sword is water', () => {
    const sc = SCENARIOS.find((s) => s.id === 'elements')!;
    expect(sc).toBeTruthy();
    for (const line of sc.lines) expect(line.length, line).toBeLessThanOrEqual(46);
    expect(sc.lines.length).toBeLessThanOrEqual(6);
    const w = createTestWorld(5, 'elements'), p = w.players[0];
    expect(weaponElements(p.weapon)).toEqual({ water: 1 });
    expect(weaponElements(p.offhand)).toEqual({ fire: 1 });
    expect(w.enemies.map((e) => enemyElements(e.type)[0]).sort()).toEqual(['fire', 'fire', 'metal', 'water', 'wood']);
    // stand under an imp and cut it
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
