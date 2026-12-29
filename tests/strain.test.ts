// STRAIN, the one table of skills, and the test room (the owner's brief of 2026-12-22, step 1, piece 1).
import { describe, expect, it } from 'vitest';
import { bloodCount, bloodId } from '../src/data/blood';
import { drinkBlood } from '../src/sim/forms';
import { spendPresses } from '../src/sim/input';
import { applyBinds, bindSet, boundTo, cleanBinds, freshBinds, keyOf, setBind, slotOf, swapSet, toggleBind, toggles } from '../src/sim/binds';
import { weaponSkills } from '../src/sim/partskills';
import { ARTS } from '../src/data/armor';
import { DROPS, PLAYER } from '../src/data/balance';
import { MASTERY, SKILLS } from '../src/data/mastery';
import { BINDS, PASSIVES, SKILL_TABLE, STRAIN, SUMS } from '../src/data/skilltable';
import { ARMOR_TUNING } from '../src/data/armor';
import { RARITIES } from '../src/data/rarities';
import { levelDamageMult, unarmedMult } from '../src/sim/core';
import { abilityMult, artPower, bodyGrowth, focusShare, skillMult, sumOf } from '../src/sim/sums';
import { SCENARIOS } from '../src/data/testroom';
import { TRAIT_IDS, WEAPON_BASES } from '../src/data/weapons';
import { effectiveStats, gearTraits, makeArmor, makeGear, traitOn, traitsOf, wornStats } from '../src/sim/gear';
import { bootsArtText, canToggle, gearBase, gearSpike, passiveText, toggleBootsArt, toggleTrait } from '../src/sim/passives';
import { fromSave, migrate, toSave } from '../src/sim/save';
import { alone, drawn } from './helpers';
import { createTestWorld, createWorld as makeWorld, setCheat, step } from '../src/sim/sim';
import { heft, readyTier, suitTier, weaponTier } from '../src/sim/heft';
import { baseStrain, dashFree, lingerRate, nextPush, recoverRate, recoveredIn, spike, suddenStrain, wearyPart, strainCost, strainWarning, tolerance, wouldStrain } from '../src/sim/strain';
import { emptyInput, type InputCmd, type World } from '../src/sim/types';
import { dummy, openArena, run, setTraits } from './helpers';

// (These tests swing and shoot in the home village, where a weapon is put up now: src/sim/reach.ts. It is drawn for them.)
const createWorld = (...a: Parameters<typeof makeWorld>) => alone(drawn(makeWorld(...a))); // (and its streets are empty: a stray swing would raise the town, src/sim/alarm.ts)

const armed = (baseId: string | null, seed = 5) => {
  const w = createWorld(seed, 'normal'), p = w.players[0];
  w.enemies = [];
  p.weapon = baseId ? makeGear(9001, baseId, 0) : null; p.fireCd = 0; w.events.length = 0;
  const count = (type: string) => { const n = w.events.filter((e) => e.type === type).length; w.events.length = 0; return n; };
  const strained = (what: string) => w.events.some((e) => e.type === 'strain' && e.what === what);
  return { w, p, count, strained };
};
const secs = (s: number) => Math.round(s * 60);
/** press a key (one step), then let the ring close, then press it again as it meets its mark */
function push(w: World, key: Partial<InputCmd>, at = STRAIN.pushTime) {
  run(w, key);
  expect(w.players[0].push, 'a ring started').not.toBe(null);
  run(w, {}, secs(at) - 1);
  run(w, key);
}

describe('the one table of skills (brief of 2026-12-22: "everything that happens" is a skill)', () => {
  it('has a row for every basic attack, every weapon skill, every robe art and the body\'s own moves, each with a cost', () => {
    for (const id of Object.keys(WEAPON_BASES)) {
      expect(SKILL_TABLE[`basic:${id}`], id).toMatchObject({ of: 'ability', from: 'weapon', kind: 'basic', key: 'fire' });
    }
    for (const id of Object.keys(SKILLS)) expect(SKILL_TABLE[`skill:${id}`], id).toMatchObject({ of: 'ability', from: 'weapon', kind: 'active', key: 'skill', rest: SKILLS[id].cooldown, name: SKILLS[id].name });
    for (const a of Object.values(ARTS)) {
      if (a.slot === 'robe') expect(SKILL_TABLE[`art:${a.id}`], a.id).toMatchObject({ of: 'ability', from: 'robe', key: 'art', rest: a.cooldown });
      else expect(SKILL_TABLE[`art:${a.id}`], a.id).toBeUndefined(); // boot arts are passives: the next piece
    }
    for (const id of ['fists', 'kick', 'dash', 'parry']) expect(SKILL_TABLE[id], id).toMatchObject({ of: 'skill', from: 'body' });
    for (const r of Object.values(SKILL_TABLE)) { expect(r.strain, r.id).toBeGreaterThan(0); expect(r.strain, r.id).toBeLessThan(STRAIN.tolerance / 2); expect(r.rest, r.id).toBeGreaterThanOrEqual(0); }
  });
  it('a basic attack costs about the same for every second of attacking, whatever the weapon: about what weariness leaves by; the daggers cost far more, all of it sudden', () => {
    for (const b of Object.values(WEAPON_BASES)) {
      const perSecond = SKILL_TABLE[`basic:${b.id}`].strain * b.fireRate;
      // (owner, 2026-12-22, N85: a weapon that suits you builds "almost not at all": what it costs is what leaves)
      expect(!!SKILL_TABLE[`basic:${b.id}`].sudden, b.id).toBe(b.id === 'daggers');
      if (b.id === 'daggers') expect(perSecond).toBeGreaterThan(STRAIN.basicPerSecond * 1.5);
      else { expect(perSecond, b.id).toBeGreaterThan(STRAIN.basicPerSecond - 1); expect(perSecond, b.id).toBeLessThan(STRAIN.basicPerSecond + 1); }
    }
    expect(STRAIN.lingerFall).toBe(STRAIN.basicPerSecond);
    // a skill that rests longer costs more
    expect(SKILL_TABLE['skill:daggers'].strain).toBeGreaterThan(SKILL_TABLE['skill:sword'].strain);
  });
});

describe('strain: what a body can bear', () => {
  it('everything you do costs strain, and it falls by itself', () => {
    const { w, p, count } = armed('sword');
    expect(p.strain).toBe(0);
    run(w, { fire: true });
    expect(count('swing')).toBe(1);
    expect(p.strain).toBeCloseTo(SKILL_TABLE['basic:sword'].strain, 6);
    run(w, {}, 90);
    expect(p.strain).toBe(0);
    // the body's own moves
    for (const [cmd, row] of [[{ dash: true }, 'dash'], [{ parry: true }, 'parry'], [{ kick: true }, 'kick']] as const) {
      run(w, {}, 120);
      if (row === 'dash') p.dashWarm = 1; // (a dash soon after another: the first one is free, see the tests of 2026-12-22 below)
      run(w, cmd);
      expect(p.strain, row).toBeCloseTo(SKILL_TABLE[row].strain, 6);
    }
    // fists
    run(w, {}, 120); p.weapon = null;
    run(w, { fire: true });
    expect(p.strain).toBeCloseTo(STRAIN.fists, 6);
    // a robe's art
    run(w, {}, 120);
    p.robe = { ...makeArmor(9002, 'daoist', 2), art: 'fire' };
    run(w, { art: true });
    expect(p.artCd).toBeGreaterThan(0);
    expect(p.strain).toBeCloseTo(STRAIN.art.fire, 6);
    // a weapon's skill
    run(w, {}, 300);
    p.weapon = makeGear(9003, 'sword', 0);
    run(w, { skill: 1 });
    expect(count('skill')).toBe(1);
    expect(p.strain).toBeCloseTo(SKILL_TABLE['skill:sword'].strain, 6);
  });
  it('a ranged weapon held down never fills the bar by itself; a charge is paid for as it begins; a burst once', () => {
    for (const id of Object.keys(WEAPON_BASES).filter((q) => !WEAPON_BASES[q].melee)) {
      const { w, p } = armed(id);
      p.weapon!.reserve = 99999;
      let top = 0;
      for (let i = 0; i < 600; i++) { run(w, { fire: true, reload: p.weapon!.mag === 0 }); top = Math.max(top, p.strain); }
      expect(top, id).toBeGreaterThan(0);
      expect(top, id).toBeLessThan(tolerance(p) * 0.6);
      expect(p.push, id).toBe(null);
    }
  });
  it('tolerance grows with cultivation, and is what a true form gives (in place of health and damage: N76)', () => {
    const { p } = armed('sword');
    expect(tolerance(p)).toBe(STRAIN.tolerance);
    p.level = 11;
    expect(tolerance(p)).toBe(STRAIN.tolerance + 10 * STRAIN.tolerancePerLevel);
    p.boon = 0.5;
    expect(tolerance(p)).toBe(Math.round((STRAIN.tolerance + 10 * STRAIN.tolerancePerLevel) * 1.5));
  });
  it('a weapon you are bonded with costs less strain', () => {
    const { p } = armed('sword');
    const g = p.weapon!, plain = strainCost(p, 'basic:sword', g);
    expect(plain).toBe(SKILL_TABLE['basic:sword'].strain);
    g.aff = MASTERY.affLevels[2];
    expect(strainCost(p, 'basic:sword', g)).toBeCloseTo(plain * (1 - 2 * STRAIN.bondLess), 6);
    expect(strainCost(p, 'skill:sword', g)).toBeCloseTo(SKILL_TABLE['skill:sword'].strain * (1 - 2 * STRAIN.bondLess), 6);
    expect(strainCost(p, 'dash')).toBe(STRAIN.dash); // the body's own moves are not the weapon's
  });
  it('the test rule NO STRAIN: nothing costs anything', () => {
    const { w, p, count } = armed('daggers');
    setCheat(w, 'calm', true);
    run(w, { fire: true }, 600);
    expect(count('swing')).toBeGreaterThan(WEAPON_BASES.daggers.fireRate * 10 * 0.9);
    expect(p.strain).toBe(0);
    run(w, { dash: true });
    expect(p.strain).toBe(0);
  });
});

describe('past your tolerance (owner, 2026-12-21, N68 and N69)', () => {
  it('a fresh press at your limit starts a ring; pressing again as it closes PUSHES BEYOND, twice', () => {
    const { w, p, count, strained } = armed('sword');
    const tol = tolerance(p), cost = SKILL_TABLE['basic:sword'].strain;
    p.strain = tol;
    expect(wouldStrain(p, 'basic:sword', p.weapon)).toBe(true);
    expect(nextPush(p)).toBe('ring');
    run(w, { fire: true });
    expect(count('swing')).toBe(0); // not yet
    expect(p.push).toMatchObject({ row: 'basic:sword', rings: 1 });
    run(w, {}, secs(STRAIN.pushTime) - 1);
    run(w, { fire: true });
    expect(strained('pass')).toBe(true);
    expect(count('swing')).toBe(1);
    expect(p.push).toBe(null);
    expect(p.pushes).toBe(STRAIN.pushes - 1);
    expect(p.strain).toBeCloseTo(tol * STRAIN.pushTo, 6); // (owner, 2026-12-22: a passed push leaves you at half)
    expect(p.stunT).toBe(0);
    // again, a little early and a little late both pass
    run(w, {}, 60); p.fireCd = 0; p.strain = tol; w.events.length = 0;
    push(w, { fire: true }, STRAIN.pushTime - STRAIN.pushWindow + 0.03);
    expect(count('swing')).toBe(1);
    expect(p.pushes).toBe(0);
    expect(nextPush(p)).toBe('faint');
  });
  it('a missed press stuns you for two seconds and uses up no push; so does letting the ring close', () => {
    for (const how of ['early', 'never'] as const) {
      const { w, p, count, strained } = armed('sword');
      p.strain = tolerance(p);
      run(w, { fire: true });
      expect(p.push).not.toBe(null);
      if (how === 'early') { run(w, {}, secs(STRAIN.pushDeaf) + 2); run(w, { fire: true }); }
      else run(w, {}, secs(STRAIN.pushTime + STRAIN.pushWindow) + 2);
      expect(strained('miss'), how).toBe(true);
      expect(p.push, how).toBe(null);
      expect(p.pushes, how).toBe(STRAIN.pushes);
      expect(p.stunT, how).toBeGreaterThan(STRAIN.stun - 0.2);
      expect(strainWarning(p), how).toMatchObject({ title: 'YOU MISSED THE MOMENT' });
      expect(count('swing'), how).toBe(0);
      // stunned: no walking, no swinging, no dashing
      const x = p.x;
      run(w, { moveX: 1, fire: true }, 30); run(w, { moveX: 1, dash: true }, 30);
      expect(p.x, how).toBe(x);
      expect(count('swing') + count('dash'), how).toBe(0);
      run(w, {}, secs(STRAIN.stun));
      expect(p.stunT, how).toBe(0);
      expect(strainWarning(p), how).toBe(null);
      run(w, { moveX: 1 }, 10);
      expect(p.x, how).toBeGreaterThan(x);
    }
  });
  it('the press that started the ring is not heard as a miss', () => {
    const { w, p } = armed('sword');
    p.strain = tolerance(p);
    run(w, { fire: true }); run(w, {}); run(w, { fire: true }); // a quick double press
    expect(p.push).not.toBe(null);
    expect(p.stunT).toBe(0);
  });
  it('with no pushes left the thing still happens, and your body pays: a faint, then half your health each time, and at 1 health death', () => {
    const { w, p, count, strained } = armed('sword');
    const again = () => { run(w, {}, secs(STRAIN.stun) + 30); p.fireCd = 0; p.strain = Math.max(p.strain, tolerance(p)); w.events.length = 0; };
    p.strain = tolerance(p); p.pushes = 0;
    // the first: a faint, and no health lost
    run(w, { fire: true });
    expect(count('swing')).toBe(1); // it went off
    expect(p.stunT).toBe(0);
    run(w, {}, secs(STRAIN.priceDelay) + 1);
    expect(p.stunT).toBeGreaterThan(STRAIN.faint - 0.1);
    expect(p.stunKind).toBe('faint');
    expect(p.hp).toBe(PLAYER.maxHp);
    expect(strainWarning(p)!.text).toContain('HALF YOUR HEALTH');
    // then half of what is left, each time
    for (const want of [50, 25, 13, 7, 4, 2, 1]) {
      again();
      expect(nextPush(p)).toBe('health');
      run(w, { fire: true });
      expect(count('swing')).toBe(1);
      run(w, {}, secs(STRAIN.priceDelay) + 1);
      expect(p.hp).toBe(want);
      expect(p.stunKind).toBe('health');
      expect(p.dead).toBe(false);
    }
    expect(strainWarning(p)!.text).toContain('KILLS YOU');
    // at 1 health the next one kills
    again();
    expect(nextPush(p)).toBe('death');
    run(w, { fire: true });
    expect(count('swing')).toBe(1);
    run(w, {}, secs(STRAIN.priceDelay) + 1);
    expect(p.dead).toBe(true);
    expect(strained('rested')).toBe(false);
    expect(w.run.deaths).toBe(0);
    run(w, {}, 200); // the death plays out as any other
    expect(w.run.deaths).toBe(1);
    expect(p.dead).toBe(false);
    expect(p.strain).toBe(0); expect(p.pushes).toBe(STRAIN.pushes); expect(p.over).toBe(0); expect(p.stunT).toBe(0);
  });
  it('GOD MODE: a push still stuns you, but takes no health and never kills', () => {
    const { w, p } = armed('sword');
    setCheat(w, 'god', true);
    p.strain = tolerance(p); p.pushes = 0; p.over = 1; p.hp = 1;
    run(w, { fire: true }); run(w, {}, secs(STRAIN.priceDelay) + 1);
    expect(p.dead).toBe(false);
    expect(p.hp).toBe(1);
    expect(p.stunKind).toBe('health');
  });
  it('pushes come back when your strain has fully recovered, and not before', () => {
    const { w, p, strained } = armed('sword');
    p.strain = tolerance(p); p.pushes = 0; p.over = 2;
    run(w, {}, secs(tolerance(p) / STRAIN.recoverFast) - 10);
    expect(p.pushes).toBe(0); expect(p.over).toBe(2);
    expect(strained('rested')).toBe(false);
    run(w, {}, 20);
    expect(p.strain).toBe(0);
    expect(p.pushes).toBe(STRAIN.pushes); expect(p.over).toBe(0);
    expect(strained('rested')).toBe(true);
  });
  it('holding a key at your limit never starts a push: nothing happens until there is room', () => {
    const { w, p, count } = armed('daggers');
    run(w, { fire: true }, 900);
    expect(p.push).toBe(null); expect(p.pushes).toBe(STRAIN.pushes); expect(p.stunT).toBe(0);
    expect(count('swing')).toBeGreaterThan(20);
    // the kick is a held key too
    p.strain = tolerance(p); p.kickCd = 0;
    run(w, { kick: true }); // (a fresh press: a ring)
    expect(p.push).toMatchObject({ row: 'kick' });
  });
  it('every key can push: dash, parry, kick, a weapon\'s skill, a robe\'s art', () => {
    const cases: [Partial<InputCmd>, string, string][] = [[{ dash: true }, 'dash', 'dash'], [{ parry: true }, 'parry', 'parrySwing'], [{ kick: true }, 'kick', 'kick'], [{ skill: 1 }, 'skill:sword', 'skill'], [{ art: true }, 'art:fire', 'art']];
    for (const [cmd, row, event] of cases) {
      const { w, p, count, strained } = armed('sword');
      p.robe = { ...makeArmor(9002, 'daoist', 2), art: 'fire' };
      p.strain = tolerance(p); p.dashWarm = 1; // (dashWarm: you dashed a moment ago, so this dash costs its strain)
      run(w, cmd);
      expect(p.push, row).toMatchObject({ row });
      expect(count(event), row).toBe(0);
      // another key does not answer this ring
      run(w, {}, secs(STRAIN.pushTime) - 1);
      run(w, cmd);
      expect(strained('pass'), row).toBe(true);
      expect(p.pushes, row).toBe(STRAIN.pushes - 1);
      expect(p.strain, row).toBeCloseTo(tolerance(p) * STRAIN.pushTo, 0); // (a passed push leaves you at half)
      if (row === 'dash') expect(p.dashT, row).toBeGreaterThan(0);
      if (row === 'parry') expect(p.parryT, row).toBeGreaterThan(0);
      if (row === 'kick') expect(p.kickCd, row).toBeGreaterThan(0);
      if (row === 'skill:sword') expect(p.skillRest.sword, row).toBeGreaterThan(0);
      if (row === 'art:fire') expect(p.artCd, row).toBeGreaterThan(0);
    }
  });
  it('a "super" row needs both timed presses in a row, and stuns you even so (a reading of N69; no row is marked yet)', () => {
    const { w, p, count, strained } = armed('sword');
    const row = SKILL_TABLE['basic:sword'];
    row.super = true;
    try {
      p.strain = tolerance(p);
      run(w, { fire: true });
      expect(p.push).toMatchObject({ ring: 1, rings: 2 });
      run(w, {}, secs(STRAIN.pushTime) - 1); run(w, { fire: true });
      expect(p.push).toMatchObject({ ring: 2, rings: 2 });
      expect(count('swing')).toBe(0);
      run(w, {}, secs(STRAIN.pushTime) - 1); run(w, { fire: true });
      expect(strained('pass')).toBe(true);
      expect(count('swing')).toBe(1);
      expect(p.pushes).toBe(0);
      run(w, {}, secs(STRAIN.priceDelay) + 1);
      expect(p.stunKind).toBe('super');
      expect(p.hp).toBe(PLAYER.maxHp);
      // with only one push left it cannot be rung: the body pays at once
      run(w, {}, secs(STRAIN.stun) + 10);
      p.pushes = 1; p.strain = tolerance(p); p.fireCd = 0;
      expect(nextPush(p, row)).toBe('faint');
    } finally { delete row.super; }
  });
  it('nothing of it is saved: a loaded journey starts rested', () => {
    const { w, p } = armed('sword');
    p.strain = 80; p.pushes = 0; p.over = 3; p.stunT = 1; p.stunKind = 'faint';
    const data = toSave(w);
    expect(JSON.stringify(data)).not.toContain('"strain"');
    const q = fromSave(JSON.parse(JSON.stringify(data)), 3)!.players[0];
    expect(q).toMatchObject({ strain: 0, pushes: STRAIN.pushes, over: 0, push: null, pushGo: null, price: null, stunT: 0, stunKind: null });
  });
});

describe('the test room (owner, 2026-12-21, N77: built first)', () => {
  it('every scenario drops a set-up cultivator into a room with enemies, in a world of its own', () => {
    for (const sc of SCENARIOS) {
      const w = createTestWorld(7, sc.id), p = w.players[0];
      expect(w.test, sc.id).toBe(sc.id);
      // (a scene on a road stands on a real road of the test world's land, with the party met there: tests/roads.test.ts)
      // (and a scene at a gate in a town's own map, with the host coming in: tests/battle.test.ts)
      // (and a scene in a room of a place, among its people: tests/scenes.test.ts)
      expect(w.loc.kind).toBe(sc.road ? 'land' : sc.siege ? 'overworld' : sc.place ? 'room' : 'test');
      if (!sc.road && !sc.siege && !sc.place) expect(w.floor.def.kind).toBe('test');
      expect(p.level).toBe(sc.level);
      expect(p.weapon?.baseId ?? null).toBe(sc.weapon?.base ?? null);
      expect(p.offhand?.baseId ?? null).toBe(sc.offhand?.base ?? null);
      expect(p.robe?.art ?? null).toBe(sc.robe?.art ?? null);
      if (!sc.road) expect(w.enemies.length).toBe(sc.enemies.reduce((n, e) => n + e.n, 0));
      else { run(w, {}, 30); expect(w.enemies.length).toBeGreaterThan(0); } // (the people of its road are set down as the scene begins to run: tests/muster.test.ts)
      expect(sc.lines.length).toBeLessThanOrEqual(6);
      for (const line of sc.lines) expect(line.length, line).toBeLessThanOrEqual(46);
      expect(p.hp).toBe(p.maxHp);
      // it plays
      run(w, { fire: true, moveX: 1 }, 120);
      expect(p.dead).toBe(false);
    }
    // a name it does not know: the first one
    expect(createTestWorld(7, 'nope').test).toBe(SCENARIOS[0].id);
  });
  it('its enemies come back after the last one falls, and a death starts the room over with nothing lost', () => {
    const sc = SCENARIOS[0], w = createTestWorld(7, sc.id), p = w.players[0];
    const n = w.enemies.length;
    for (const e of w.enemies) e.dead = true;
    run(w);
    expect(w.enemies.length).toBe(0);
    run(w, {}, secs(sc.again) + 2);
    expect(w.enemies.length).toBe(n);
    // die of strain
    const robe = p.robe!.id;
    p.weapon!.durability = 40; p.hp = 1; p.pushes = 0; p.over = 1; p.strain = tolerance(p); p.fireCd = 0;
    run(w, { fire: true }); run(w, {}, secs(STRAIN.priceDelay) + 1);
    expect(p.dead).toBe(true);
    run(w, {}, 200);
    expect(p.dead).toBe(false);
    expect(p.hp).toBe(p.maxHp);
    expect(p.weapon!.durability).toBe(100); // set up again, as it was
    expect(p.robe!.id).not.toBe(robe);
    expect(w.enemies.length).toBe(n);
    expect(w.run.deaths).toBe(0);
    expect(w.status).toBe('playing');
  });
  it('a dummy to hit: the strain scenario\'s daggers fill the bar in a few seconds', () => {
    const w = createTestWorld(7, 'strain'), p = w.players[0];
    w.enemies = [];
    dummy(w);
    run(w, { switchWeapon: true }); run(w, {}, 60);
    expect(p.weapon!.baseId).toBe('daggers');
    let steps = 0;
    const cmd = { ...emptyInput(), aimX: p.x, aimY: p.y - 100, fire: true };
    while (p.maxedT <= 0 && steps++ < 900) step(w, { 0: cmd });
    expect(steps / 60).toBeGreaterThan(2);
    expect(steps / 60).toBeLessThan(8);
  });
});

describe('passives: a weapon\'s traits and the arts of boots (brief of 2026-12-22; owner: "so I guess traits are more like passives?")', () => {
  const GOLD = 4;
  const withTraits = (baseId: string, ids: (string | null)[], rarity = GOLD) => {
    const a = armed(baseId);
    a.p.level = 1 + (rarity + STRAIN.suitBelow - DROPS.rarityCapBase) * DROPS.rarityCapEvery; // (the level this tier suits: a weapon is heavy or light for your level, and that is tested by itself below)
    a.p.weapon = makeGear(9001, baseId, rarity);
    setTraits(a.p.weapon, ids);
    return { ...a, g: a.p.weapon };
  };
  it('every trait and both boot arts are passives, of three kinds, and none is free of strain', () => {
    for (const id of TRAIT_IDS) expect(PASSIVES[id], id).toBeDefined();
    for (const a of Object.values(ARTS)) if (a.slot === 'boots') expect(PASSIVES[a.id], a.id).toMatchObject({ kind: 'toggle' });
    const kinds = new Set(Object.values(PASSIVES).map((d) => d.kind));
    expect([...kinds].sort()).toEqual(['base', 'toggle', 'trigger']);
    for (const [id, d] of Object.entries(PASSIVES)) {
      expect((d.base ?? 0) + (d.spike ?? 0) + (d.more ?? 0) + (d.kick ?? 0), id).toBeGreaterThan(0);
      if (d.kind === 'trigger') { expect(d.spike, id).toBeGreaterThan(0); expect(d.when, id).toBeTruthy(); }
      if (d.kind === 'base') expect(d.base, id).toBeGreaterThan(0);
    }
  });
  it('the always-on kind holds your strain up while the weapon is in your hands: the bar never empties below it', () => {
    const { w, p, g, strained } = withTraits('sword', ['might', 'reach', 'force']);
    const hold = PASSIVES.might.base! + PASSIVES.reach.base! + PASSIVES.force.base!;
    expect(gearBase(g)).toBeCloseTo(hold, 6);
    expect(baseStrain(p)).toBeCloseTo(hold, 6);
    run(w);
    expect(p.strain).toBeCloseTo(hold, 6);
    run(w, { fire: true }); run(w, {}, 120);
    expect(p.strain).toBeCloseTo(hold, 6); // back to the base line, and no lower
    // the pushes come back there, not at nothing
    p.pushes = 0; run(w);
    expect(strained('rested')).toBe(true);
    expect(p.pushes).toBe(STRAIN.pushes);
    // put the weapon away (fists in the other hand): the bar empties
    run(w, { switchWeapon: true }); run(w, {}, 120);
    expect(p.weapon).toBe(null);
    expect(p.strain).toBe(0);
    // a higher tier strains more, a lower one less
    const low = makeGear(1, 'sword', 0), high = makeGear(2, 'sword', 7);
    setTraits(low, ['might']); setTraits(high, ['might']);
    expect(gearBase(low)).toBeLessThan(PASSIVES.might.base!);
    expect(gearBase(high)).toBeGreaterThan(PASSIVES.might.base!);
    // and however many there are, they never hold more than most of the bar
    const full = makeGear(3, 'sword', 7);
    setTraits(full, Array.from({ length: 9 }, () => 'might'));
    p.weapon = full;
    expect(gearBase(full)).toBeGreaterThan(STRAIN.tolerance * 0.5);
    p.level = 1; full.parts!.forEach((q) => traitsOf(q).forEach((t) => { if (t) t.tier = 7; }));
    expect(baseStrain(p)).toBeLessThanOrEqual(tolerance(p) * STRAIN.baseCap);
  });
  it('the conditional kind spikes your strain when it triggers: a heal, a critical hit, a kill, an enemy passed through, a bounce', () => {
    // life drain: every hit that heals
    const a = withTraits('sword', ['lifesteal']);
    const e = dummy(a.w, 'brute'); e.hp = e.maxHp = 1e7;
    a.p.hp = 50;
    run(a.w, { fire: true });
    expect(a.p.hp).toBeGreaterThan(50);
    expect(a.p.strain).toBeCloseTo(SKILL_TABLE['basic:sword'].strain + PASSIVES.lifesteal.spike!, 1);
    // insight: only on a critical hit (thirty swings: some crit, some do not; the spikes are exactly the crits)
    const b = withTraits('sword', ['insight']);
    const e2 = dummy(b.w, 'brute'); e2.hp = e2.maxHp = 1e7;
    let crits = 0, spikes = 0;
    for (let i = 0; i < 60; i++) {
      b.p.strain = 0; b.p.fireCd = 0; b.p.fireHeld = false; b.w.events.length = 0; e2.x = b.p.x; e2.y = b.p.y - 40; e2.kx = e2.ky = 0;
      const swing = strainCost(b.p, 'basic:sword', b.g); // (the bond with this sword grows as the test goes on, and takes a little off)
      run(b.w, { fire: true });
      const crit = b.w.events.some((q) => q.type === 'damage' && !q.toPlayer && q.crit);
      if (crit) crits++;
      if (b.p.strain > swing + 0.01) { spikes++; expect(crit).toBe(true); expect(b.p.strain).toBeCloseTo(swing + PASSIVES.insight.spike!, 1); }
      run(b.w, {}, 30);
    }
    expect(crits).toBeGreaterThan(0);
    expect(spikes).toBe(crits);
    // fortune: a kill
    const c = withTraits('sword', ['fortune']);
    const e3 = dummy(c.w, 'imp'); e3.hp = 1;
    run(c.w, { fire: true });
    expect(e3.dead).toBe(true);
    expect(c.p.strain).toBeCloseTo(SKILL_TABLE['basic:sword'].strain + PASSIVES.fortune.spike!, 1);
    // piercing: each enemy a shot passes through; and the weapon's own spike is what is counted
    const d = withTraits('dart', ['piercing']);
    expect(gearSpike(d.g, 'piercing')).toBeCloseTo(PASSIVES.piercing.spike!, 6);
    expect(gearSpike(d.g, 'rebound')).toBe(0);
    const near = dummy(d.w, 'brute', 0, -60), far = dummy(d.w, 'brute', 0, -130);
    near.hp = near.maxHp = far.hp = far.maxHp = 1e7;
    run(d.w, { fire: true });
    const shot = d.p.strain;
    run(d.w, {}, 40);
    expect(far.hurtT > 0 || far.hp < far.maxHp).toBe(true); // it went through the first and reached the second
    expect(d.p.strain + recoveredIn(40 / 60) + STRAIN.lingerFall * (40 / 60)).toBeGreaterThan(shot + PASSIVES.piercing.spike! - 0.2);
    // a spike never starts a push, never lifts you far past your limit, and never lowers your strain
    const tol = tolerance(d.p);
    d.p.strain = tol - 0.5;
    spike(d.w, d.p, d.g, 'piercing', 100);
    expect(d.p.strain).toBeCloseTo(tol * STRAIN.spikeCap, 6);
    expect(d.p.push).toBe(null); expect(d.p.stunT).toBe(0);
    d.p.strain = tol * 2;
    spike(d.w, d.p, d.g, 'piercing');
    expect(d.p.strain).toBe(tol * 2);
    // NO STRAIN: no spikes, no base line
    setCheat(d.w, 'calm', true);
    d.p.strain = 0; spike(d.w, d.p, d.g, 'piercing');
    expect(d.p.strain).toBe(0);
  });
  it('the toggled kind can be switched off: then it does nothing and costs nothing', () => {
    const { p, g } = withTraits('dart', ['split', 'might', 'double']);
    const plain = SKILL_TABLE['basic:dart'].strain;
    const split = g.parts![0].traits![0]!, might = g.parts![1].traits![0]!;
    expect(canToggle(split)).toBe(true); expect(canToggle(might)).toBe(false);
    expect(effectiveStats(g).split).toBeGreaterThan(0);
    expect(effectiveStats(g).twin).toBeGreaterThan(0);
    expect(strainCost(p, 'basic:dart', g)).toBeCloseTo(plain * (1 + PASSIVES.split.more! + PASSIVES.double.more!), 6);
    toggleTrait(split);
    expect(split.off).toBe(true);
    expect(effectiveStats(g).split).toBe(0);
    expect(effectiveStats(g).twin).toBeGreaterThan(0);
    expect(strainCost(p, 'basic:dart', g)).toBeCloseTo(plain * (1 + PASSIVES.double.more!), 6);
    expect(passiveText(split, false)).toContain('strain a shot');
    // the kind that is always there cannot be switched
    toggleTrait(might);
    expect(might.off).toBeUndefined();
    expect(traitOn(might)).toBe(true);
    // it is the weapon's skill that is not touched: only basic attacks cost more
    expect(strainCost(p, 'skill:dart', g)).toBe(SKILL_TABLE['skill:dart']?.strain ?? 0);
    // switched off survives a save; switched back on, it is as it was
    const w = createWorld(3, 'normal'); w.players[0].weapon = g;
    const back = fromSave(JSON.parse(JSON.stringify(toSave(w))), 3)!.players[0].weapon!;
    expect(back.parts![0].traits![0]).toMatchObject({ id: 'split', off: true });
    toggleTrait(split);
    expect(split.off).toBeUndefined();
    expect(effectiveStats(g).split).toBeGreaterThan(0);
  });
  it('boots: Wind Step holds your strain up for its second dash, Iron Leg makes every kick cost more; both can be switched off', () => {
    const { w, p } = armed(null);
    p.boots = { ...makeArmor(9002, 'leather', 2), art: 'windstep' };
    run(w, {}, 200);
    expect(p.dashN).toBe(2);
    expect(p.strain).toBe(PASSIVES.windstep.base);
    toggleBootsArt(p.boots);
    expect(wornStats(p).bootsArt).toBe(null);
    run(w, {}, 60);
    expect(p.dashN).toBe(1);
    expect(p.strain).toBe(0);
    toggleBootsArt(p.boots);
    expect(wornStats(p).bootsArt).toBe('windstep');
    // broken boots: their art sleeps, and costs nothing
    p.boots.durability = 0; run(w, {}, 60);
    expect(p.strain).toBe(0);
    // Iron Leg
    p.boots = { ...makeArmor(9003, 'iron', 2), art: 'ironleg' };
    expect(strainCost(p, 'kick')).toBe(STRAIN.kick + PASSIVES.ironleg.kick!);
    expect(bootsArtText('ironleg')).toContain('a kick');
    toggleBootsArt(p.boots);
    expect(strainCost(p, 'kick')).toBe(STRAIN.kick);
    expect(wornStats(p).bootsArt).toBe(null);
    // a robe's art is not a passive: it cannot be switched off here
    const robe = { ...makeArmor(9004, 'daoist', 2), art: 'fire' };
    toggleBootsArt(robe);
    expect(robe.artOff).toBeUndefined();
  });
  it('the test room has a scenario for it, with every slot of both weapons filled', () => {
    const w = createTestWorld(7, 'passives'), p = w.players[0];
    expect(gearTraits(p.weapon!).map((t) => t.id)).toEqual(SCENARIOS.find((s) => s.id === 'passives')!.weapon!.traits);
    expect(gearTraits(p.offhand!).length).toBe(6);
    expect(p.boots!.art).toBe('windstep');
    run(w);
    expect(p.strain).toBeGreaterThan(PASSIVES.windstep.base!);
    expect(p.strain).toBe(baseStrain(p));
  });
});

describe('bind slots: four keys in two sets, and a set remembers which passives are on (the brief of 2026-12-22, step 1 piece 4)', () => {
  const start = () => {
    const w = createWorld(5, 'normal'), p = w.players[0];
    w.enemies = [];
    const g = makeGear(9001, 'sword', 0);
    g.parts!.forEach((q, i) => { q.skill = { id: ['sword', 'saber', 'spear'][i] }; });
    p.weapon = g; p.fireCd = 0;
    p.prof.sword = MASTERY.profLevels[1]; g.aff = MASTERY.affLevels[1]; // (bond 2 and proficiency 2: what a skill borrowed from another kind of weapon needs)
    p.robe = { ...makeArmor(9002, 'daoist', 2), art: 'fire' };
    w.events.length = 0;
    const used = () => w.events.filter((q) => q.type === 'skill').map((q) => (q.type === 'skill' ? q.skill : ''));
    const count = (type: string) => w.events.filter((q) => q.type === type).length;
    return { w, p, g, used, count };
  };

  it('X, C, V and G each do what the set has on them: at first, where those things always were', () => {
    const { w, p, used, count } = start();
    expect(p.binds).toEqual(freshBinds());
    expect(BINDS.keys).toEqual(['X', 'C', 'V', 'G']);
    expect(BINDS.keys.map((_, i) => boundTo(p, i + 1))).toEqual(['skill2', 'skill1', 'form', 'art']);
    expect([keyOf(p, 'skill1'), keyOf(p, 'skill2'), keyOf(p, 'skill3'), keyOf(p, 'art'), keyOf(p, 'form')]).toEqual(['C', 'X', null, 'G', 'V']);
    run(w, { slot: 2 }); expect(used()).toEqual(['sword']);
    run(w, {}, 40); run(w, { slot: 1 }); expect(used()).toEqual(['sword', 'saber']);
    run(w, { slot: 4 }); expect(count('art')).toBe(1);
    run(w, { slot: 3 }); expect(count('form')).toBe(0); // (no true monster: nothing to transform into)
    run(w, { slot: 9 }); run(w, { slot: -1 }); expect(used().length).toBe(2);
    // the command itself is not changed by the binds
    const cmd = { ...emptyInput(), slot: 2 };
    expect(applyBinds(p, cmd)).toMatchObject({ skill: 1, slot: 2 });
    expect(cmd.skill).toBe(0);
    // a true monster's transformation is on V
    for (let i = 0; i < bloodCount('spire'); i++) drinkBlood(w, p, bloodId('spire', i));
    w.events.length = 0;
    run(w, { slot: 3 }); expect(count('form')).toBe(1);
  });

  it('a key can be given to anything you can do: a weapon\'s third skill; a thing is on one key at most', () => {
    const { w, p, used } = start();
    setBind(p, 3, 'skill3');
    expect(boundTo(p, 3)).toBe('skill3'); expect(slotOf(p, 'form')).toBe(0);
    run(w, { slot: 3 }); expect(used()).toEqual(['spear']);
    // onto a key that is taken, from a key of its own: the two change places
    setBind(p, 1, 'skill1');
    expect(bindSet(p).slots).toEqual(['skill1', 'skill2', 'skill3', 'art']);
    // from no key onto a taken one: what was there has no key now
    setBind(p, 4, 'form');
    expect(bindSet(p).slots).toEqual(['skill1', 'skill2', 'skill3', 'form']);
    expect(keyOf(p, 'art')).toBeNull();
    run(w, { slot: 4 }); expect(w.events.some((q) => q.type === 'art')).toBe(false);
    // the pause screen's click: on its own key it comes off; on another it goes there
    toggleBind(p, 4, 'form'); expect(bindSet(p).slots).toEqual(['skill1', 'skill2', 'skill3', null]);
    toggleBind(p, 4, 'art'); expect(bindSet(p).slots).toEqual(['skill1', 'skill2', 'skill3', 'art']);
    setBind(p, 0, 'art'); setBind(p, 5, 'art'); expect(bindSet(p).slots).toEqual(['skill1', 'skill2', 'skill3', 'art']);
    setBind(p, 2, null); expect(bindSet(p).slots).toEqual(['skill1', null, 'skill3', 'art']);
  });

  it('T goes to the other set: it has its own keys, and switches your toggled passives as it remembers them (the second starts with them off)', () => {
    const { w, p } = start();
    const dart = makeGear(9003, 'dart', 5);
    setTraits(dart, ['might', 'split', 'double']);
    p.weapon = dart;
    p.boots = { ...makeArmor(9004, 'leather', 3), art: 'windstep' };
    const trait = (id: string) => gearTraits(dart).find((t) => t.id === id)!;
    const high = { base: baseStrain(p), shot: strainCost(p, 'basic:dart', dart) };
    expect(toggles(p).map((t) => t.on)).toEqual([true, true, true]);
    w.events.length = 0;
    run(w, { swapSet: true });
    expect(p.binds.set).toBe(1);
    expect(w.events.find((q) => q.type === 'bindSet')).toMatchObject({ set: 1, on: 0, off: 3 });
    expect([trait('split').off, trait('double').off, p.boots!.artOff, trait('might').off]).toEqual([true, true, true, undefined]);
    expect(strainCost(p, 'basic:dart', dart)).toBeLessThan(high.shot);
    expect(baseStrain(p)).toBeLessThan(high.base);
    expect(wornStats(p).bootsArt).toBeNull();
    // what you switch in a set, it remembers; and its keys are its own
    toggleTrait(trait('split'));
    setBind(p, 3, 'skill3');
    run(w, { swapSet: true });
    expect(p.binds.set).toBe(0);
    expect(toggles(p).map((t) => t.on)).toEqual([true, true, true]);
    expect(baseStrain(p)).toBeCloseTo(high.base, 6);
    expect(boundTo(p, 3)).toBe('form');
    w.events.length = 0;
    run(w, { swapSet: true });
    expect(w.events.find((q) => q.type === 'bindSet')).toMatchObject({ set: 1, on: 1, off: 2 });
    expect([trait('split').off, trait('double').off, p.boots!.artOff]).toEqual([undefined, true, true]);
    expect(boundTo(p, 3)).toBe('skill3');
    // something picked up later: the set that is up leaves it on, and the second set, which has never seen it, switches it off
    run(w, { swapSet: true });
    const sword = makeGear(9005, 'sword', 5);
    setTraits(sword, ['beam']);
    p.offhand = sword;
    run(w, { swapSet: true }); expect(p.binds.set).toBe(1); expect(gearTraits(sword)[0].off).toBe(true);
    run(w, { swapSet: true }); expect(gearTraits(sword)[0].off).toBeUndefined();
    // not from inside a menu, and not while you are down
    p.menu = { kind: 'shop' } as never; run(w, { swapSet: true }); expect(p.binds.set).toBe(0);
    p.menu = null; p.stunT = 1; run(w, { swapSet: true }); expect(p.binds.set).toBe(0);
  });

  it('every press is spent: a held T or a held key does not swap or fire twice', () => {
    const { w, p, used } = start();
    const c = { ...emptyInput(), aimX: p.x, aimY: p.y - 100, slot: 2, swapSet: true };
    step(w, { 0: c }); spendPresses(c); step(w, { 0: c }); step(w, { 0: c });
    expect(p.binds.set).toBe(1);
    expect(used()).toEqual(['sword']);
    expect(c.slot).toBe(0); expect(c.swapSet).toBe(false);
  });

  it('a ring wants the key of the skill that started it', () => {
    const tryKey = (answer: number) => {
      const { w, p } = start();
      p.strain = tolerance(p);
      run(w, { skill: 2 });
      expect(p.push).toMatchObject({ row: 'skill:saber' });
      run(w, {}, Math.round(STRAIN.pushTime * 60) - 1);
      w.events.length = 0;
      run(w, { skill: answer });
      return w.events.some((q) => q.type === 'strain' && q.what === 'pass');
    };
    expect(tryKey(2)).toBe(true);
    expect(tryKey(1)).toBe(false);
  });

  it('your binds are saved; a save without any, or with nonsense, gets the defaults', () => {
    const w = createWorld(31, 'normal'), p = w.players[0];
    setBind(p, 3, 'skill3');
    run(w, { swapSet: true });
    setBind(p, 1, null);
    const data = JSON.parse(JSON.stringify(toSave(w)));
    const back = fromSave(migrate(JSON.parse(JSON.stringify(data)))!, 1)!.players[0];
    expect(back.binds.set).toBe(1);
    expect(back.binds.sets[0].slots).toEqual(['skill2', 'skill1', 'skill3', 'art']);
    expect(back.binds.sets[1].slots).toEqual([null, 'skill1', 'form', 'art']);
    const none = JSON.parse(JSON.stringify(data)); delete none.run.players[0].binds;
    expect(fromSave(migrate(none)!, 1)!.players[0].binds).toEqual(freshBinds());
    const bad = JSON.parse(JSON.stringify(data));
    bad.run.players[0].binds = { set: 7, sets: [{ slots: ['art', 'art', 'fly', 5, 'form', 'skill1'], passives: { a: true, b: 'yes' } }, 'nonsense'] };
    const cleaned = fromSave(migrate(bad)!, 1)!.players[0].binds;
    expect(cleaned.set).toBe(0);
    expect(cleaned.sets[0]).toEqual({ slots: ['art', null, null, null], passives: { a: true } });
    expect(cleaned.sets[1]).toEqual(freshBinds().sets[1]);
    expect(cleanBinds('x')).toEqual(freshBinds());
  });

  it('the test room has a scenario for this piece: passives to swap, and a sword with a third skill that has no key yet', () => {
    const w = createTestWorld(4, 'binds'), p = w.players[0];
    expect(w.test).toBe('binds');
    expect(p.binds).toEqual(freshBinds());
    expect(toggles(p).length).toBe(3); // Split Shot, Double Shot, Wind Step
    expect(weaponSkills(p.offhand).map((s) => s.id)).toEqual(['sword', 'saber', 'spear']);
    run(w, { swapSet: true });
    expect(toggles(p).every((t) => !t.on)).toBe(true);
  });
});

describe('the two sums: an ability draws mainly from the item, a skill mainly from the body (the brief of 2026-12-22, step 1 piece 5)', () => {
  const at = (level: number, weapon: [string, number] | null = null, seed = 5) => {
    const w = openArena(seed), p = w.players[0];
    p.level = level; p.robe = null; p.boots = null; p.offhand = null;
    p.weapon = weapon ? makeGear(9001, weapon[0], weapon[1]) : null;
    w.cheats.calm = true;
    return { w, p };
  };
  /** the least of a few tries, in worlds with other dice: a critical hit never counts */
  const least = (f: (seed: number) => number) => Math.min(...[1, 2, 3, 4, 5, 6, 7, 8].map(f));
  // (resRoll: it resists every element wholly, so that Fire Blast's FIRE number adds nothing here: these tests measure the two sums alone)
  const target = (w: World) => { const e = dummy(w, 'brute'); e.hp = e.maxHp = 1e6; e.resRoll = 1e6; return e; };

  it('the body grows by a tenth a level: a skill takes all of that, an ability four tenths of it', () => {
    const { p } = at(11);
    expect(bodyGrowth(p)).toBeCloseTo(1, 6);
    expect(skillMult(p)).toBeCloseTo(2, 6);
    expect(abilityMult(p)).toBeCloseTo(1.4, 6);
    expect(levelDamageMult(p)).toBe(abilityMult(p)); expect(unarmedMult(p)).toBe(skillMult(p));
    const one = at(1).p; expect([abilityMult(one), skillMult(one)]).toEqual([1, 1]);
    for (const lv of [2, 10, 30]) { const q = at(lv).p; expect(abilityMult(q) - 1).toBeCloseTo((skillMult(q) - 1) * SUMS.abilityFromBody, 6); }
    expect(SUMS.abilityFromBody).toBeLessThan(1);
    // what you wear adds to both
    const worn = at(11).p; worn.robe = makeArmor(9002, 'daoist', 5);
    const more = wornStats(worn).damage;
    expect(abilityMult(worn)).toBeCloseTo(1.4 * (1 + more), 6); expect(skillMult(worn)).toBeCloseTo(2 * (1 + more), 6);
  });

  it('a skill takes a limited share of the weapon in your hands: nothing from a Grey one, never more than half', () => {
    RARITIES.forEach((r, i) => expect(focusShare(at(1, ['sword', i]).p), r.name).toBeCloseTo(Math.min(SUMS.skillFromItemMost, (r.statMult - 1) * SUMS.skillFromItem), 6));
    expect(focusShare(at(1, ['sword', 0]).p)).toBe(0);
    expect(focusShare(at(1, ['sword', 3]).p)).toBeCloseTo(0.125, 6);
    expect(focusShare(at(1, ['sword', 7]).p)).toBe(SUMS.skillFromItemMost);
    expect(focusShare(at(1).p)).toBe(0);
    const broken = at(1, ['sword', 7]).p; broken.weapon!.durability = 0;
    expect(focusShare(broken)).toBe(0);
    // a punch has no weapon to focus through
    const { p } = at(5, ['sword', 7]);
    expect(skillMult(p)).toBeCloseTo(1.4 * 1.5, 6); expect(skillMult(p, false)).toBeCloseTo(1.4, 6);
  });

  it('in a fight: a kick is your body\'s, and half again as hard through a Dark Matter sword', () => {
    const kick = (level: number, rarity: number) => least((seed) => {
      const { w } = at(level, ['sword', rarity], seed), e = target(w);
      run(w, { kick: true });
      return e.maxHp - e.hp;
    });
    const plain = kick(1, 0);
    expect(plain).toBeGreaterThan(0);
    // (what a hit takes off is a whole number, so the shares are told apart to a tenth)
    expect(kick(11, 0) / plain).toBeCloseTo(2, 1);
    expect(kick(1, 7) / plain).toBeCloseTo(1.5, 1);
    expect(kick(1, 3) / plain).toBeCloseTo(1.125, 1);
    expect(kick(11, 7) / plain).toBeCloseTo(3, 1);
  });

  it('a robe\'s art is an ability: the robe\'s rarity counts most, and the body adds its share', () => {
    const fire = (level: number, rarity: number) => least((seed) => {
      const { w, p } = at(level, null, seed), e = target(w);
      p.robe = { ...makeArmor(9002, 'daoist', rarity), art: 'fire' };
      run(w, { art: true });
      return (e.maxHp - e.hp) / (1 + wornStats(p).damage);
    });
    const plain = fire(1, 0);
    expect(plain).toBeGreaterThan(0);
    expect(fire(1, 3) / plain).toBeCloseTo(RARITIES[3].statMult, 1);
    expect(fire(11, 0) / plain).toBeCloseTo(1.4, 1); // (a kick would be twice as hard at this level)
    const { p } = at(11);
    p.robe = { ...makeArmor(9002, 'daoist', 3), art: 'summon' };
    expect(artPower(p)).toBeCloseTo(RARITIES[3].statMult * abilityMult(p), 6);
  });

  it('Bone Call\'s skeletons are the robe\'s too, and no more than six of yours stand at once', () => {
    const { w, p } = at(11);
    p.robe = { ...makeArmor(9002, 'daoist', 3), art: 'summon' };
    run(w, { art: true });
    expect(w.allies.length).toBe(3);
    expect(w.allies[0].damage).toBeCloseTo(ARTS.summon.damage! * artPower(p), 6);
    const first = w.allies.map((a) => a.id);
    for (let i = 0; i < 2; i++) { p.artCd = 0; run(w, { art: true }); }
    run(w, {}, 2);
    const up = w.allies.filter((a) => !a.dead);
    expect(up.length).toBe(ARMOR_TUNING.allyMost);
    expect(up.some((a) => first.includes(a.id))).toBe(false); // (the oldest went back to the earth)
  });

  it('every row of the table can say where its power comes from', () => {
    const { p } = at(10, ['sword', 3]);
    p.robe = { ...makeArmor(9002, 'daoist', 3), art: 'fire' };
    const swing = sumOf(p, 'basic:sword')!;
    expect(swing).toMatchObject({ of: 'ability', from: 'weapon', item: 0 });
    expect(swing.body).toBeCloseTo(0.36, 6); expect(swing.total).toBeCloseTo(abilityMult(p), 6);
    expect(sumOf(p, 'skill:sword')!.total).toBeCloseTo(abilityMult(p), 6);
    const kick = sumOf(p, 'kick')!;
    expect(kick).toMatchObject({ of: 'skill', from: 'body' });
    expect([kick.item, kick.body]).toEqual([focusShare(p), bodyGrowth(p)]); expect(kick.total).toBeCloseTo(skillMult(p), 6);
    expect(sumOf(p, 'fists')!.item).toBe(0); expect(sumOf(p, 'fists')!.total).toBeCloseTo(skillMult(p, false), 6);
    const fire = sumOf(p, 'art:fire')!;
    expect(fire).toMatchObject({ of: 'ability', from: 'robe' });
    expect(fire.item).toBeCloseTo(RARITIES[3].statMult - 1, 6); expect(fire.total).toBeCloseTo(artPower(p), 6);
    for (const none of ['art:frost', 'dash', 'parry', 'nonsense']) expect(sumOf(p, none), none).toBeNull();
    for (const row of Object.values(SKILL_TABLE)) { const s = sumOf(p, row.id); if (s) { expect(s.of, row.id).toBe(row.of); expect(s.total, row.id).toBeGreaterThanOrEqual(1); } }
  });

  it('the pass over the numbers: no one use is more than half a fresh bar, and a weapon that suits you hardly tires you (daggers do)', () => {
    const { p } = at(1);
    for (const row of Object.values(SKILL_TABLE)) expect(row.strain, row.id).toBeLessThanOrEqual(tolerance(p) * 0.5);
    for (const id of Object.keys(WEAPON_BASES)) {
      const g = makeGear(9001, id, 0), each = strainCost(p, `basic:${id}`, g) * effectiveStats(g).fireRate;
      if (id === 'daggers') expect(each).toBeGreaterThan(STRAIN.basicPerSecond * 1.5);
      else expect(each, id).toBeLessThan(STRAIN.basicPerSecond + 1);
    }
    // an art with no rest left (practice 10) is held back by strain alone: Frost Seal cannot be kept up for ever, and nothing else can be done meanwhile
    expect(recoveredIn(ARTS.frost.time!) + STRAIN.lightUse).toBeLessThan(STRAIN.art.frost);
    expect(STRAIN.art.summon).toBeGreaterThan(STRAIN.art.fire);
  });

  it('the test room has a scenario for this piece: a Grey sword and a Dark Matter sword to kick through', () => {
    const w = createTestWorld(4, 'sums'), p = w.players[0];
    expect(w.test).toBe('sums');
    expect(p.level).toBe(10);
    expect([p.weapon!.rarity, p.offhand!.rarity, p.robe!.art]).toEqual([0, 7, 'fire']);
    expect(focusShare(p)).toBe(0);
    const before = skillMult(p);
    run(w, { switchWeapon: true });
    expect(skillMult(p) / before).toBeCloseTo(1 + SUMS.skillFromItemMost, 6);
    expect(SCENARIOS.map((s) => s.id)).toEqual(['strain', 'passives', 'skills', 'binds', 'sums', 'elements', 'heavy', 'parts', 'materials', 'forge', 'worn', 'charges', 'wornforge', 'ambush', 'toll', 'siege', 'stranger', 'trial', 'parley', 'cell']);
  });
});

describe('two kinds of strain on the one bar (owner, 2026-12-22, archive N84 and N85)', () => {
  const body = (level: number, rarity: number, baseId = 'sword') => { const a = armed(baseId); a.p.level = level; a.p.weapon = makeGear(9001, baseId, rarity); return { ...a, g: a.p.weapon }; };
  /** swing without a rest (press, let go, press: a sword takes one press a swing) for this many seconds, or until a swing would take you past the bar */
  const swingFor = (w: World, seconds: number) => { const p = w.players[0]; let n = 0; while (!p.push && n < seconds * 60) { run(w, { fire: n % 6 < 3 }); n++; } return n / 60; };

  it('of every use, up to a little is weariness and the rest is sudden; the daggers are all sudden', () => {
    expect(wearyPart('basic:sword', 6)).toBe(6);
    expect(wearyPart('art:fire', 28)).toBe(STRAIN.lightUse);
    expect(wearyPart('basic:daggers', 6)).toBe(0);
    // a light use: all weariness
    const a = armed('sword');
    run(a.w, { fire: true });
    expect(a.p.strain).toBeCloseTo(SKILL_TABLE['basic:sword'].strain, 6);
    expect(a.p.linger).toBeCloseTo(a.p.strain, 6);
    expect(suddenStrain(a.p)).toBeCloseTo(0, 6);
    // a heavy one: a little weariness, the rest sudden
    const b = armed('sword');
    b.p.robe = { ...makeArmor(9002, 'daoist', 2), art: 'fire' };
    run(b.w, { art: true });
    expect(b.p.strain).toBeCloseTo(STRAIN.art.fire, 6);
    expect(b.p.linger).toBeCloseTo(STRAIN.lightUse, 6);
    expect(suddenStrain(b.p)).toBeCloseTo(STRAIN.art.fire - STRAIN.lightUse, 6);
  });

  it('"some should build slowly and dissipate slowly": weariness leaves a little all the time, and more once you rest', () => {
    expect(lingerRate(0)).toBe(STRAIN.lingerFall);
    expect(lingerRate(STRAIN.recoverHold + STRAIN.recoverRamp)).toBe(STRAIN.lingerRest);
    expect(STRAIN.lingerRest).toBeGreaterThan(STRAIN.lingerFall);
    const { w, p } = armed('sword');
    p.strain = 60; p.linger = 60; p.quiet = 0;
    run(w, {}, 30);
    expect(60 - p.strain).toBeCloseTo(STRAIN.lingerFall * 0.5, 1); // it leaves from the first moment, with no wait
    expect(p.linger).toBeCloseTo(p.strain, 6);
    run(w, {}, secs(STRAIN.recoverHold + STRAIN.recoverRamp));
    const mark = p.strain;
    run(w, {}, 30);
    expect(mark - p.strain).toBeCloseTo(STRAIN.lingerRest * 0.5, 1);
    // slowly: a whole bar of it takes several seconds to go, where the sudden kind is gone in a moment
    expect(STRAIN.tolerance / STRAIN.lingerRest).toBeGreaterThan(3);
  });

  it('"...drain pretty quick once you\'ve recovered from that one swing. (assuming you\'re not doing other straining stuff in the meantime)"', () => {
    expect(recoverRate(0)).toBe(0);
    expect(recoverRate(STRAIN.recoverHold)).toBe(0);
    expect(recoverRate(STRAIN.recoverHold + STRAIN.recoverRamp)).toBeCloseTo(STRAIN.recoverFast, 6);
    expect(recoverRate(99)).toBe(STRAIN.recoverFast);
    expect(STRAIN.recoverFast).toBeGreaterThan(STRAIN.lingerRest * 2);
    expect(recoveredIn(STRAIN.recoverHold)).toBe(0);
    expect(recoveredIn(10) - recoveredIn(9)).toBeCloseTo(STRAIN.recoverFast, 6);
    // one great blow: 80 of sudden strain
    const { w, p } = armed('sword');
    p.strain = 80; p.linger = 0; p.quiet = 0;
    run(w, {}, secs(STRAIN.recoverHold) - 1);
    expect(p.strain).toBe(80); // while you recover from it, nothing leaves
    run(w, {}, secs(STRAIN.recoverRamp + 80 / STRAIN.recoverFast) + 10);
    expect(p.strain).toBe(0); // then it is gone, far sooner than weariness would be
    const wait = STRAIN.recoverHold + STRAIN.recoverRamp;
    expect(wait + 80 / STRAIN.recoverFast).toBeLessThan(wait + (80 - STRAIN.lingerFall * wait) / STRAIN.lingerRest - 1); // (what the same 80 of weariness would take)
    // doing other straining things meanwhile: it stays
    const b = armed('sword');
    b.p.strain = 60; b.p.linger = 0; b.p.quiet = 0;
    for (let i = 0; i < 60 * 5; i++) run(b.w, { fire: i % 30 < 3 }); // a swing every half second
    expect(suddenStrain(b.p)).toBeCloseTo(60, 6);
    run(b.w, {}, secs(STRAIN.recoverHold + STRAIN.recoverRamp + 60 / STRAIN.recoverFast) + 20);
    expect(b.p.strain).toBe(0);
  });

  it('"low tier weapons build it up almost not at all", "mid tier ... a little", "the best weapon on the floor should be draining to use for extended periods"', () => {
    // level 1: Grey suits you, Blue is the middle of what turns up, Orange the best of it
    const low = body(1, 0), mid = body(1, 1), best = body(1, 2), above = body(1, 4);
    const tol = tolerance(low.p);
    // low: half a minute of swinging without a rest leaves you with most of the bar
    expect(swingFor(low.w, 30)).toBe(30);
    expect(low.p.strain).toBeLessThan(tol * 0.4);
    // mid: it builds, a little: you can swing for a good while before the bar is full
    const midTime = swingFor(mid.w, 60);
    expect(mid.p.strain).toBeGreaterThan(low.p.strain);
    expect(midTime).toBeGreaterThan(15);
    // the best of the floor: draining. It fills the bar in a fight of some length, not at once
    const bestTime = swingFor(best.w, 60);
    expect(bestTime).toBeLessThan(midTime);
    expect(bestTime).toBeGreaterThan(5);
    expect(bestTime).toBeLessThan(20);
    // better than the floor should hold: a few swings
    const aboveTime = swingFor(above.w, 60);
    expect(aboveTime).toBeLessThan(3);
    // "you can't just use it to breeze through": at the top of the bar a heavy weapon swings far less often than a light one does
    expect(STRAIN.lingerFall / (strainCost(best.p, 'basic:sword', best.g) * effectiveStats(best.g).fireRate)).toBeLessThan(0.7);
  });

  it('"dashes should pause strain at first BEFORE causing it to go back up at all": the first dash is free and holds strain and the recovery still', () => {
    const { w, p } = armed('sword');
    const tol = tolerance(p);
    // high on strain, part of the way through recovering
    p.strain = tol - 1; p.linger = 40; p.quiet = 0.5; p.dashCd = 0;
    expect(dashFree(p)).toBe(true);
    expect(wouldStrain(p, 'dash')).toBe(false);
    run(w, { dash: true, moveX: 1 });
    expect(p.dashT).toBeGreaterThan(0); // you dodged at the very top of the bar...
    expect(p.push).toBe(null); // ...with no ring
    expect(p.strain).toBeLessThanOrEqual(tol - 1 + 1e-6); // ...and it cost nothing
    const s0 = p.strain, q0 = p.quiet, l0 = p.linger;
    let n = 0;
    while (p.dashT > 0 && n++ < 120) { run(w, { moveX: 1 }); if (p.dashT > 0) { expect(p.strain).toBe(s0); expect(p.quiet).toBe(q0); expect(p.linger).toBe(l0); } } // held still while the dash lasts
    expect(q0).toBeGreaterThanOrEqual(0.5); // the recovery was not started again
    run(w, {}, 10);
    expect(p.strain).toBeLessThan(s0); // and then it goes on leaving
    expect(p.quiet).toBeGreaterThan(q0);
    // a second dash at once costs its strain
    expect(dashFree(p)).toBe(false);
    p.dashN = Math.max(1, p.dashN); p.dashT = 0; p.strain = 10; p.linger = 0;
    run(w, { dash: true, moveX: 1 });
    expect(p.strain).toBeCloseTo(10 + SKILL_TABLE.dash.strain, 0);
    expect(p.quiet).toBeLessThan(0.05);
    // ...and at the top of the bar it is a ring like anything else
    p.dashN = 1; p.dashT = 0; p.strain = tol;
    run(w, { dash: true, moveX: 1 });
    expect(p.push).toMatchObject({ row: 'dash' });
    // left alone for a while, the next one is free again
    const b = armed('sword');
    b.p.dashWarm = STRAIN.dashChain; run(b.w, {}, secs(STRAIN.dashChain) + 2);
    expect(dashFree(b.p)).toBe(true);
  });

  it('"a sucssfull push through should put your strain straight down to 50% so you can push a little more after it works"', () => {
    const { w, p, count, strained } = armed('sword');
    const tol = tolerance(p);
    p.strain = tol; p.linger = tol * 0.8;
    push(w, { fire: true });
    expect(strained('pass')).toBe(true);
    expect(count('swing')).toBe(1);
    expect(p.strain).toBeCloseTo(tol * STRAIN.pushTo, 6);
    expect(p.linger).toBeLessThanOrEqual(p.strain); // (weariness is never more than all your strain)
    expect(p.pushes).toBe(STRAIN.pushes - 1);
    // there is room to go on at once, with no ring
    p.fireCd = 0; p.swingT = 0;
    run(w, {}, 2); run(w, { fire: true });
    expect(p.push).toBe(null);
    // the pushes are not back until you have rested all the way down
    run(w, {}, secs(STRAIN.recoverHold) - 5);
    expect(p.pushes).toBe(STRAIN.pushes - 1);
    run(w, {}, secs(STRAIN.recoverRamp + tol / STRAIN.lingerRest) + 30);
    expect(p.strain).toBe(0);
    expect(p.pushes).toBe(STRAIN.pushes);
  });

  it('passives that hold you above half the bar do not give the pushes straight back after a passed push', () => {
    const { w, p } = body(13, 4);
    setTraits(p.weapon!, ['might', 'reach', 'force']);
    const tol = tolerance(p);
    const base = baseStrain(p);
    expect(base).toBeGreaterThan(0);
    p.strain = tol;
    push(w, { fire: true });
    expect(p.strain).toBeCloseTo(Math.max(base, tol * STRAIN.pushTo), 6);
    expect(p.pushes).toBe(STRAIN.pushes - 1);
    run(w, {}, 3);
    expect(p.pushes).toBe(STRAIN.pushes - 1);
  });
});

describe('a weapon is heavy or light for the body that holds it (owner, 2026-12-22, archive N84 and N85)', () => {
  const body = (level: number, rarity: number, baseId = 'sword') => { const a = armed(baseId); a.p.level = level; a.p.weapon = makeGear(9001, baseId, rarity); return { ...a, g: a.p.weapon }; };
  const H = STRAIN.heavyPerTier, A = STRAIN.heavyAbove;
  it('the tier that suits you costs its plain strain; each tier up to the best of your level a little more; each tier above that, a lot', () => {
    expect(readyTier(1)).toBe(DROPS.rarityCapBase);
    expect(readyTier(1 + DROPS.rarityCapEvery)).toBe(DROPS.rarityCapBase + 1);
    expect(suitTier(1)).toBe(0); // Grey at level 1
    const plain = SKILL_TABLE['basic:sword'].strain;
    const at1 = [0, 1, 2, 3, 4, 7].map((r) => body(1, r));
    expect(at1.map((a) => heft(a.p, a.g))).toEqual([1, H, H * H, H * H * A, H * H * A * A, H * H * A ** 5]);
    expect(A).toBeGreaterThan(H);
    // "an all gold weapon at level 1 should put a lot of strain on each use"
    const gold = at1[4];
    expect(heft(gold.p, gold.g)).toBeGreaterThan(5);
    expect(strainCost(gold.p, 'basic:sword', gold.g)).toBeCloseTo(plain * H * H * A * A, 6);
    expect(strainCost(gold.p, 'skill:sword', gold.g)).toBeCloseTo(SKILL_TABLE['skill:sword'].strain * H * H * A * A, 6);
    // what your body does without the weapon is not heavier
    expect(strainCost(gold.p, 'kick')).toBe(SKILL_TABLE.kick.strain);
    expect(strainCost(gold.p, 'dash')).toBe(SKILL_TABLE.dash.strain);
    expect(heft(gold.p, null)).toBe(1);
    // "players will prefer to work their way up": it gets lighter with every level, suits you in the end, and is light after that
    let last = Infinity;
    for (let level = 1; level <= 13; level++) { const { p, g } = body(level, 4); const h = heft(p, g); expect(h, String(level)).toBeLessThan(last); last = h; }
    expect(last).toBeCloseTo(1, 6);
    const old = body(16, 4);
    expect(heft(old.p, old.g)).toBeCloseTo(1 / H, 6);
    // ...but never lighter than the lightest
    const grey = body(30, 0);
    expect(heft(grey.p, grey.g)).toBe(STRAIN.lightest);
  });

  it('it is the average of its parts: one great part on a plain weapon is not the whole weapon', () => {
    const { p, g } = body(1, 0);
    g.parts![0].rarity = 7;
    expect(weaponTier(g)).toBeCloseTo(7 / g.parts!.length, 6);
    const whole = body(1, 7);
    expect(heft(p, g)).toBeGreaterThan(1);
    expect(heft(p, g)).toBeLessThan(heft(whole.p, whole.g) / 10);
  });

  it('its passives weigh the same way: what they hold up, what they spike, what they add to each use', () => {
    const hi = body(13, 4), lo = body(1, 4);
    for (const a of [hi, lo]) setTraits(a.g, ['might', 'lifesteal', 'beam']);
    expect(heft(hi.p, hi.g)).toBeCloseTo(1, 6);
    const h = heft(lo.p, lo.g);
    expect(baseStrain(lo.p)).toBeCloseTo(Math.min(baseStrain(hi.p) * h, tolerance(lo.p) * STRAIN.baseCap), 6);
    expect(strainCost(lo.p, 'basic:sword', lo.g)).toBeCloseTo(strainCost(hi.p, 'basic:sword', hi.g) * h, 6);
    lo.p.strain = 0; hi.p.strain = 0;
    spike(lo.w, lo.p, lo.g, 'lifesteal'); spike(hi.w, hi.p, hi.g, 'lifesteal');
    expect(lo.p.strain).toBeCloseTo(hi.p.strain * h, 6);
  });

  it('"some should almost fill it in one swing": a Radiant sword at level 1. The swing after it is a ring, and passing it leaves you at half', () => {
    const { w, p, g, count } = body(1, 5);
    const tol = tolerance(p), cost = strainCost(p, 'basic:sword', g);
    expect(cost).toBeGreaterThan(tol * 0.6);
    expect(cost).toBeLessThan(tol);
    run(w, { fire: true });
    expect(count('swing')).toBe(1);
    expect(p.push).toBe(null);
    expect(p.strain).toBeCloseTo(cost, 6);
    expect(p.linger).toBeCloseTo(STRAIN.lightUse, 6); // nearly all of it is the sudden kind...
    // ...so, left alone, it is gone in a few seconds
    const c = body(1, 5);
    run(c.w, { fire: true });
    run(c.w, {}, secs(STRAIN.recoverHold + STRAIN.recoverRamp + cost / STRAIN.recoverFast) + 10);
    expect(c.p.strain).toBe(0);
    // swung again at once: a ring
    run(w, {}, 40); p.fireCd = 0; p.swingT = 0;
    push(w, { fire: true });
    expect(count('swing')).toBe(1);
    expect(p.strain).toBeCloseTo(tol * STRAIN.pushTo, 6);
    expect(p.pushes).toBe(STRAIN.pushes - 1);
  });

  it('"the perfect sword ... puts them just one QTE over the strain bar": a Dark Matter sword at level 1 takes a push for every swing, and two swings are all you get', () => {
    const { w, p, g, count } = body(1, 7);
    const tol = tolerance(p);
    expect(strainCost(p, 'basic:sword', g)).toBeGreaterThan(tol);
    expect(wouldStrain(p, 'basic:sword', g)).toBe(true); // even rested
    run(w, { fire: true });
    expect(count('swing')).toBe(0);
    expect(p.push).toMatchObject({ row: 'basic:sword' });
    run(w, {}, secs(STRAIN.pushTime) - 1); run(w, { fire: true });
    expect(count('swing')).toBe(1);
    expect(p.strain).toBeCloseTo(tol * STRAIN.pushTo, 6);
    expect(p.pushes).toBe(STRAIN.pushes - 1);
    run(w, {}, 40); p.fireCd = 0; p.swingT = 0;
    push(w, { fire: true });
    expect(count('swing')).toBe(1);
    expect(p.pushes).toBe(0);
    // the third makes you faint
    run(w, {}, 40); p.fireCd = 0; p.swingT = 0;
    run(w, { fire: true });
    run(w, {}, secs(STRAIN.priceDelay) + 2);
    expect(p.stunKind).toBe('faint');
  });

  it('the test room has a scene for it, and its older scenes\' weapons suit the level they are played at', () => {
    const sc = SCENARIOS.find((s) => s.id === 'heavy')!;
    expect(sc).toBeTruthy();
    for (const line of sc.lines) expect(line.length, line).toBeLessThanOrEqual(46);
    expect(sc.lines.length).toBeLessThanOrEqual(6);
    const w = createTestWorld(5, 'heavy'), p = w.players[0];
    expect(heft(p, p.weapon)).toBeCloseTo(H * H * A * A, 6);
    expect(heft(p, p.weapon).toFixed(1)).toBe('6.3'); // (what the scene's first line says the card says)
    expect(strainCost(p, 'basic:sword', p.offhand)).toBeGreaterThan(tolerance(p) * 0.6);
    expect(strainCost(p, 'basic:sword', p.offhand)).toBeLessThan(tolerance(p));
    for (const id of ['strain', 'passives', 'skills', 'binds']) {
      const q = createTestWorld(5, id).players[0];
      expect(heft(q, q.weapon), id).toBeLessThanOrEqual(1); expect(heft(q, q.offhand), id).toBeLessThanOrEqual(1);
    }
  });
});
