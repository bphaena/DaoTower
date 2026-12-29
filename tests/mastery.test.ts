// Tests for the game rules: proficiency, affinity and weapon skills.
// (Split out of tests/sim.test.ts, handoff task 23, 2026-12-21: the blocks are as they were, in the same order.)
import { describe, expect, it } from 'vitest';
import * as weaponsData from '../src/data/weapons';
import { WEAPON_BASES } from '../src/data/weapons';
import { spawnProjectile } from '../src/sim/core';
import { endProjectile } from '../src/sim/combat';
import { spawnEnemy } from '../src/sim/enemies';
import { effectiveStats, makeGear } from '../src/sim/gear';
import { fromSave, migrate, toSave } from '../src/sim/save';
import { affinityLevel, masteryDamage, ownAffinity, practise, profLevel, skillOf } from '../src/sim/sim';
import { MASTERY, SKILLS } from '../src/data/mastery';
import { alone, drawn } from './helpers';
import { createWorld as makeWorld } from '../src/sim/sim';
import { type Projectile, type World } from '../src/sim/types';
import { run, openArena, setTraits } from './helpers';
import { PART_SKILLS } from '../src/data/mastery';
import { PRACTICE, SKILL_TABLE } from '../src/data/skilltable';
import { rollGear } from '../src/sim/gear';
import { rollReelSkill, settlePieces, skillFits, skillPool, volleyCount, weaponSkills } from '../src/sim/partskills';
import { gainPractice, practiceLevel, restOf } from '../src/sim/practice';
import { Rng } from '../src/sim/rng';
import { createTestWorld } from '../src/sim/sim';
import { makeArmor } from '../src/sim/gear';
import { DASH, PARRY, UNARMED } from '../src/data/balance';
import { ARTS } from '../src/data/armor';
import type { Gear, PartSkill, Player } from '../src/sim/types';
import { ABILITY_NEEDS } from '../src/data/mastery';
import { abilityGrade, abilityNeeds, abilityReady, chargesLeft, heldFor, heldRows, repeatPower, repeatStrain, skillCharges, skillCopies, skillsOf, treeSkill } from '../src/sim/abilities';
import { REPEAT } from '../src/data/mastery';
import { strainCost } from '../src/sim/strain';
import { madeOf, materialName, partAbility, partName, partTitle } from '../src/sim/partnames';
import { MATERIALS } from '../src/data/materials';
import { LAND_ELEMENTS } from '../src/data/elements';

// (These tests swing and shoot in the home village, where a weapon is put up now: src/sim/reach.ts. It is drawn for them.)
const createWorld = (...a: Parameters<typeof makeWorld>) => alone(drawn(makeWorld(...a))); // (and its streets are empty: a stray swing would raise the town, src/sim/alarm.ts)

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
    const hit = (a: ReturnType<typeof armed>) => { a.w.cheats.calm = true; /* (thirty swings with no rest between them) */ const e = a.dummy(); let min = 1e9; for (let i = 0; i < 30; i++) { a.p.fireCd = 0; run(a.w, {}); e.x = a.p.x; e.y = a.p.y - 60; e.kx = 0; e.ky = 0; const hp = e.hp; run(a.w, { fire: true }); min = Math.min(min, hp - e.hp); } return min; };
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

  it('every kind of weapon has a skill, carried by its parts: no proficiency needed, on its key, with a rest', () => {
    for (const id of Object.keys(WEAPON_BASES)) {
      expect(SKILLS[id], id).toBeTruthy();
      const { w, p, g, dummy } = armed(id);
      const e = dummy();
      // a made weapon carries its kind's own skill, and a beginner can use it at once (owner, 2026-12-21, archive N73)
      expect(profLevel(p, id), id).toBe(1);
      expect(skillOf(p), id).toBe(SKILLS[id]);
      const mag = g.mag;
      run(w, { skill: 1 });
      expect(w.events.some((q) => q.type === 'skill' && q.baseId === id && q.skill === id), id).toBe(true);
      expect(p.skillRest[id], id).toBeCloseTo(SKILLS[id].cooldown, 1);
      expect(g.mag, id).toBe(mag); // it costs no qi
      if (SKILLS[id].volley) expect(w.projectiles.filter((q) => q.fromPlayer).length, id).toBe(SKILLS[id].volley!.count);
      if (SKILLS[id].strike) expect(e.hp, id).toBeLessThan(e.maxHp);
      if (SKILLS[id].flurry) expect(p.flurryT, id).toBeGreaterThan(0);
      // not again until it has rested
      w.events.length = 0; run(w, { skill: 1 });
      expect(w.events.some((q) => q.type === 'skill'), id).toBe(false);
      // a weapon whose parts carry nothing has no skill for a beginner...
      for (const q of g.parts!) q.skill = null;
      p.skillRest = {};
      expect(skillOf(p), id).toBeUndefined();
      run(w, { skill: 1 });
      expect(w.events.some((q) => q.type === 'skill'), id).toBe(false);
      // ...until your own practice with the kind opens its skill (owner, 2026-12-22, archive N86)
      p.prof[id] = MASTERY.profLevels[MASTERY.skillAt - 1] - 1;
      expect(skillOf(p), id).toBeUndefined();
      p.prof[id] = MASTERY.profLevels[MASTERY.skillAt - 1];
      expect(skillOf(p), id).toBe(SKILLS[id]);
      run(w, { skill: 1 });
      expect(w.events.some((q) => q.type === 'skill' && q.skill === id), id).toBe(true);
    }
  });

  it('the dagger skill: cuts cost no strain while it lasts', () => {
    const { w, p } = armed('daggers');
    run(w, { skill: 1 });
    expect(p.flurryT).toBeGreaterThan(0);
    const after = p.strain; // what the skill itself cost
    expect(after).toBeGreaterThan(0);
    w.events.length = 0;
    run(w, { fire: true }, 60);
    expect(w.events.filter((q) => q.type === 'swing').length).toBeGreaterThan(4);
    expect(p.strain).toBeLessThan(after); // a second of cutting, and it only fell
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

describe('Fire Lotus: a blast is a hit of the weapon it came from (outside review, 2026-12-20, bug 3)', () => {
  const lotusArena = (slots: (string | null)[] = [null]) => {
    const w = openArena(5), p = w.players[0];
    // (with traits it is a gold one: a trait is never a higher tier than its part, and at gold a trait is at its standard strength)
    p.weapon = makeGear(9001, 'lotus', slots.some(Boolean) ? 4 : 0); setTraits(p.weapon, slots);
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
    expect(p.hp).toBeCloseTo(10 + weaponsData.TRAITS.lifesteal.at, 6);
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

describe('skills sit on a weapon\'s parts, and every skill has a practice level (the brief of 2026-12-22, step 1 piece 3; archive N70, N73, N74)', () => {
  const armed = (baseId: string, skills?: (PartSkill | null)[]) => {
    const w = createWorld(5, 'normal'), p = w.players[0];
    w.enemies = []; w.cheats.calm = true; // (strain is not what these are about)
    const g = makeGear(9001, baseId, 0);
    if (skills) g.parts!.forEach((q, i) => { q.skill = skills[i] ?? null; });
    p.weapon = g; p.fireCd = 0; w.events.length = 0;
    const dummy = () => { const e = spawnEnemy(w, 'brute', p.x, p.y - 60, 1); e.hp = e.maxHp = 1e7; return e; };
    const used = () => w.events.filter((q) => q.type === 'skill').map((q) => (q.type === 'skill' ? q.skill : ''));
    return { w, p, g, dummy, used };
  };
  const set = (g: Gear, skills: (PartSkill | null)[]) => { g.parts!.forEach((q, i) => { q.skill = skills[i] ?? null; }); return g; };
  const whole = (id: string): PartSkill => ({ id }); // (a part holds a whole ability or nothing: archive N92)
  /** bond 2 and proficiency 2 with the weapon in hand: what a skill borrowed from another kind of weapon needs (ABILITY_NEEDS; tested by itself at the end of this file) */
  const knows = (p: Player) => { p.prof[p.weapon!.baseId] = MASTERY.profLevels[1]; p.weapon!.aff = MASTERY.affLevels[1]; };

  it('which skills fit which weapon: any blade strikes, any ranged weapon looses a volley; two belong to their own kind', () => {
    for (const id of Object.keys(WEAPON_BASES)) {
      const pool = skillPool(id);
      expect(pool[0], id).toBe(id); // its own, first
      for (const s of pool) expect(!!SKILLS[s].volley, `${s} on ${id}`).toBe(!WEAPON_BASES[id].melee);
    }
    expect(skillPool('sword').sort()).toEqual(['saber', 'spear', 'sword']);
    expect(skillPool('daggers').sort()).toEqual(['daggers', 'saber', 'spear', 'sword']);
    expect(skillFits('daggers', 'sword')).toBe(false); // the flurry is the daggers' own
    expect(skillFits('intent', 'bow')).toBe(false); // a full blade of qi needs a weapon that gathers
    expect(skillFits('intent', 'intent')).toBe(true);
    expect(skillFits('bow', 'intent')).toBe(true);
    expect(skillFits('sword', 'bow')).toBe(false);
    expect(skillFits('nonsense', 'bow')).toBe(false);
  });

  it('a part holds a whole ability or nothing: each one that fits the weapon counts once, in the order of the parts (the brief on step 2\'s refinements, archive N92)', () => {
    const g = makeGear(9002, 'sword', 0);
    // a made weapon carries its kind's own skill, on its first part
    expect(g.parts!.map((q) => q.skill)).toEqual([{ id: 'sword' }, null, null]);
    expect(weaponSkills(g)).toEqual([{ id: 'sword' }]);
    expect(weaponSkills(set(g, [null, null, null]))).toEqual([]);
    expect(weaponSkills(set(g, [null, whole('saber'), null]))).toEqual([{ id: 'saber' }]);
    expect(weaponSkills(set(g, [whole('sword'), whole('saber'), whole('spear')]))).toEqual([{ id: 'sword' }, { id: 'saber' }, { id: 'spear' }]);
    // the same ability on two parts is still one ability
    expect(weaponSkills(set(g, [whole('saber'), whole('saber'), whole('sword')]))).toEqual([{ id: 'saber' }, { id: 'sword' }]);
    // what does not fit the weapon counts for nothing
    expect(weaponSkills(set(g, [whole('bow'), whole('daggers'), null]))).toEqual([]);
    expect(weaponSkills(null)).toEqual([]);
    // no skill has a weaker version any more
    for (const d of Object.values(SKILLS)) expect('weak' in d).toBe(false);
  });

  it('a weapon saved with thirds of skills (save versions 7 and 8) keeps every skill it could use, as a whole ability on one part; a lone piece is gone', () => {
    type Old = { id: string; whole?: boolean } | null;
    const settle = (baseId: string, old: Old[]) => { const g = makeGear(9004, baseId, 0); g.parts!.forEach((q, i) => { q.skill = old[i] as PartSkill | null; }); settlePieces(g.parts!, baseId); return g.parts!.map((q) => q.skill); };
    expect(settle('sword', [{ id: 'sword' }, { id: 'sword' }, { id: 'sword' }])).toEqual([{ id: 'sword' }, null, null]); // three matching pieces
    expect(settle('sword', [{ id: 'sword' }, { id: 'sword' }, null])).toEqual([{ id: 'sword' }, null, null]); // two: it was the weaker version, and is whole now
    expect(settle('sword', [{ id: 'sword' }, { id: 'saber' }, { id: 'spear' }])).toEqual([null, null, null]); // lone pieces
    expect(settle('sword', [{ id: 'spear' }, { id: 'saber', whole: true }, null])).toEqual([null, { id: 'saber' }, null]);
    expect(settle('sword', [{ id: 'saber', whole: true }, { id: 'saber', whole: true }, { id: 'sword', whole: true }])).toEqual([{ id: 'saber' }, null, { id: 'sword' }]);
    expect(settle('sword', [{ id: 'bow', whole: true }, { id: 'daggers' }, { id: 'daggers' }])).toEqual([null, null, null]); // what does not fit
    expect(settle('sword', ['nonsense' as never, { id: 5 } as never, undefined as never])).toEqual([null, null, null]);
    // through a real save of version 8
    const w = createWorld(31, 'normal'), p = w.players[0];
    p.weapon = makeGear(9001, 'bow', 2);
    const data = JSON.parse(JSON.stringify(toSave(w)));
    expect(data.version).toBe(15);
    data.version = 8;
    data.run.players[0].weapon.parts.forEach((q: { skill: Old }, i: number) => { q.skill = [{ id: 'dart', whole: true }, { id: 'bow' }, { id: 'bow' }][i]; });
    data.vault = [JSON.parse(JSON.stringify(data.run.players[0].weapon))];
    const m = migrate(data)!;
    expect(fromSave(m, 1)!.players[0].weapon!.parts!.map((q) => q.skill)).toEqual([{ id: 'dart' }, { id: 'bow' }, null]);
    expect((m.vault[0] as Gear).parts!.map((q) => q.skill)).toEqual([{ id: 'dart' }, { id: 'bow' }, null]);
  });

  it('a found weapon: about 6 in 10 carry an ability and about 1 in 10 carry two (the owner: "really make sure the odds are good")', () => {
    const rng = new Rng(2026);
    const n = 6000; let one = 0, two = 0;
    for (let i = 0; i < n; i++) {
      const g = rollGear(i + 1, rng);
      for (const q of g.parts!) { expect(q.skill === null || skillFits(q.skill!.id, g.baseId), g.baseId).toBe(true); }
      const have = weaponSkills(g).length;
      expect(have).toBe(g.parts!.filter((q) => q.skill).length); // (two abilities on one weapon are never the same one)
      if (have >= 1) one++;
      if (have >= 2) two++;
    }
    expect(one / n).toBeCloseTo(PART_SKILLS.foundTwo + PART_SKILLS.foundOne, 1);
    expect(two / n).toBeGreaterThan(0.07); expect(two / n).toBeLessThan(0.14);
    // a new part from the slot machine comes with one about 1 time in 4
    let reel = 0;
    for (let i = 0; i < n; i++) { const s = rollReelSkill(rng, 'bow'); if (s) { reel++; expect(skillFits(s.id, 'bow')).toBe(true); expect(s).toEqual({ id: s.id }); } }
    expect(reel / n).toBeCloseTo(PART_SKILLS.reelAbility, 1);
  });

  it('a weapon with two skills: C uses the first and X the second, each with a rest of its own', () => {
    const { w, p, dummy, used } = armed('sword', [whole('sword'), whole('saber'), null]);
    knows(p);
    const e = dummy();
    run(w, { skill: 2 });
    expect(used()).toEqual(['saber']);
    expect(p.skillRest.saber).toBeCloseTo(SKILLS.saber.cooldown, 1);
    expect(p.skillRest.sword).toBeUndefined();
    expect(e.hp).toBeLessThan(e.maxHp);
    run(w, { skill: 1 }, 1); run(w, {}, 30); // (a swing must end before the next)
    expect(used()).toEqual(['saber', 'sword']);
    w.events.length = 0;
    run(w, { skill: 3 }); run(w, { skill: 2 }); run(w, { skill: 1 });
    expect(used()).toEqual([]); // no third skill, and the two are resting
    // practice with one says nothing of the other
    expect(p.practice['skill:saber']).toBeGreaterThan(0);
    expect(p.practice['skill:sword']).toBeGreaterThan(0);
    expect(p.practice['skill:spear']).toBeUndefined();
  });

  it('a volley on another kind of weapon is worth the same seconds of shooting', () => {
    for (const id of Object.keys(SKILLS)) if (SKILLS[id].volley) expect(volleyCount(id, id), id).toBe(SKILLS[id].volley!.count);
    expect(volleyCount('seal', 'dart')).toBe(1); // one bolt is one bolt
    const rate = (id: string) => WEAPON_BASES[id].fireRate * Math.max(1, WEAPON_BASES[id].pellets) * (WEAPON_BASES[id].burst?.count ?? 1);
    expect(volleyCount('dart', 'lotus')).toBe(Math.max(1, Math.round((SKILLS.dart.volley!.count * rate('lotus')) / rate('dart'))));
    expect(volleyCount('dart', 'lotus')).toBeLessThan(SKILLS.dart.volley!.count); // a slow weapon looses fewer
    expect(volleyCount('lotus', 'needles')).toBe(PART_SKILLS.volleyMost); // never more than this
    // in play: a bow that carries the darts' fan
    const { w, p: archer, used } = armed('bow', [whole('dart'), null, null]);
    knows(archer);
    run(w, { skill: 1 });
    expect(used()).toEqual(['dart']);
    expect(w.projectiles.filter((q) => q.fromPlayer).length).toBe(volleyCount('dart', 'bow'));
  });

  it('practice: every use of a skill with a rest time is practice, and each level takes a share off its rest, down to none', () => {
    const { w, p } = armed('sword');
    p.robe = { ...makeArmor(9004, 'daoist', 2), art: 'fire' };
    const rests: Record<string, number> = { dash: DASH.cooldown, kick: UNARMED.kick.cooldown, parry: PARRY.window + PARRY.cooldown, 'skill:sword': SKILLS.sword.cooldown, 'art:fire': ARTS.fire.cooldown! };
    for (const [row, base] of Object.entries(rests)) {
      expect(SKILL_TABLE[row].rest, row).toBeCloseTo(base, 6);
      expect(practiceLevel(p, row), row).toBe(1);
      expect(restOf(p, row), row).toBeCloseTo(base, 6);
      // each level, as the table says; never less than the move's own time
      PRACTICE.levels.forEach((xp, l) => {
        p.practice[row] = xp;
        expect(practiceLevel(p, row), row).toBe(l + 1);
        expect(restOf(p, row), `${row} at ${l + 1}`).toBeCloseTo(Math.max(Math.min(base, PRACTICE.floor[SKILL_TABLE[row].key]), base * PRACTICE.rest[l]), 6);
      });
      expect(restOf(p, row), row).toBeLessThan(base * 0.5);
      delete p.practice[row];
    }
    expect(PRACTICE.rest[PRACTICE.rest.length - 1]).toBe(0);
    expect(PRACTICE.rest.length).toBe(PRACTICE.levels.length);
    // a use is worth more for a skill that rests longer; a basic attack has no rest and no practice
    gainPractice(w, p, 'dash'); gainPractice(w, p, 'art:fire'); gainPractice(w, p, 'basic:sword'); gainPractice(w, p, 'fists');
    expect(p.practice.dash).toBeCloseTo(PRACTICE.perUse + PRACTICE.perRest * DASH.cooldown, 6);
    expect(p.practice['art:fire']).toBeGreaterThan(p.practice.dash);
    expect(p.practice['basic:sword']).toBeUndefined();
    expect(p.practice.fists).toBeUndefined();
  });

  it('practice in play: it grows as you dash, kick, parry and use skills and arts, says so at each level, and the rests really shrink', () => {
    const { w, p } = armed('sword');
    p.robe = { ...makeArmor(9004, 'daoist', 2), art: 'fire' };
    const levels = () => w.events.filter((q) => q.type === 'practice').map((q) => (q.type === 'practice' ? `${q.row}:${q.level}` : ''));
    // dashes: each is practice, and the first level comes after a handful
    let n = 0;
    while (practiceLevel(p, 'dash') < 2) { run(w, { dash: true }); run(w, {}, 80); n++; expect(n).toBeLessThan(50); }
    expect(n).toBe(Math.ceil(PRACTICE.levels[1] / (PRACTICE.perUse + PRACTICE.perRest * DASH.cooldown)));
    expect(levels()).toEqual(['dash:2']);
    // the next dash rests less
    run(w, { dash: true });
    expect(p.dashCd).toBeCloseTo(DASH.cooldown * PRACTICE.rest[1], 1);
    run(w, {}, 80);
    // at the top a dash needs no rest: it is back as soon as the dash is over
    p.practice.dash = PRACTICE.levels[PRACTICE.levels.length - 1];
    run(w, { dash: true }); run(w, {}, 12);
    expect(p.dashT).toBeLessThanOrEqual(0); expect(p.dashN).toBe(1);
    // the others
    run(w, { kick: true }); expect(p.kickCd).toBeCloseTo(UNARMED.kick.cooldown, 1); expect(p.practice.kick).toBeGreaterThan(0);
    run(w, { parry: true }); expect(p.parryCd).toBeCloseTo(PARRY.window + PARRY.cooldown, 1); expect(p.practice.parry).toBeGreaterThan(0);
    run(w, { art: true }); expect(p.artCd).toBeCloseTo(ARTS.fire.cooldown!, 1); expect(p.practice['art:fire']).toBeGreaterThan(0);
    run(w, {}, 60); run(w, { skill: 1 }); expect(p.practice['skill:sword']).toBeGreaterThan(0);
    // practised: the same moves rest less, and never less than their own time
    for (const row of ['kick', 'parry', 'art:fire', 'skill:sword']) p.practice[row] = PRACTICE.levels[PRACTICE.levels.length - 1];
    run(w, {}, 60 * 60); p.kickCd = 0; p.parryCd = 0; p.artCd = 0; p.skillRest = {}; p.parryT = 0;
    run(w, { kick: true }); expect(p.kickCd).toBeCloseTo(PRACTICE.floor.kick, 1);
    run(w, {}, 30);
    run(w, { parry: true }); expect(p.parryCd).toBeCloseTo(PARRY.window, 1);
    run(w, { art: true }); expect(p.artCd).toBeCloseTo(PRACTICE.floor.art, 1);
    run(w, {}, 60); run(w, { skill: 1 }); expect(p.skillRest.sword).toBeCloseTo(PRACTICE.floor.skill, 1);
  });

  it('practice is kept in a save, with nothing but rows that exist; a weapon from before version 7 gets its kind\'s own skill, whole', () => {
    const w = createWorld(31, 'normal'), p = w.players[0];
    p.practice = { dash: 41.5, 'skill:dart': 12 };
    p.weapon = set(makeGear(9001, 'bow', 2), [whole('dart'), whole('bow'), null]);
    const data = JSON.parse(JSON.stringify(toSave(w)));
    const back = fromSave(migrate(JSON.parse(JSON.stringify(data)))!, 1)!;
    expect(back.players[0].practice).toEqual({ dash: 41.5, 'skill:dart': 12 });
    expect(back.players[0].weapon!.parts!.map((q) => q.skill)).toEqual([{ id: 'dart' }, { id: 'bow' }, null]);
    expect(back.players[0].skillRest).toEqual({});
    // nonsense in a save is dropped, never refused
    const bad = JSON.parse(JSON.stringify(data));
    bad.run.players[0].practice = { dash: 'lots', nonsense: 5, 'basic:dart': 9, kick: -3, parry: 7 };
    bad.run.players[0].weapon.parts[0].skill = { id: 'sword' }; // a blade's skill on a bow
    bad.run.players[0].weapon.parts[1].skill = 'bow';
    bad.run.players[0].weapon.parts[2].skill = { id: 'needles', whole: 'yes' };
    const cleaned = fromSave(migrate(bad)!, 1)!;
    expect(cleaned.players[0].practice).toEqual({ parry: 7 });
    expect(cleaned.players[0].weapon!.parts!.map((q) => q.skill)).toEqual([null, null, { id: 'needles' }]);
    // a save from before skills sat on parts: every weapon keeps the skill its kind had
    const old = JSON.parse(JSON.stringify(data));
    old.version = 6;
    for (const q of old.run.players[0].weapon.parts) delete q.skill;
    delete old.run.players[0].practice;
    old.vault = [JSON.parse(JSON.stringify(old.run.players[0].weapon))];
    const m = migrate(old)!;
    const up = fromSave(m, 1)!;
    expect(weaponSkills(up.players[0].weapon)).toEqual([{ id: 'bow' }]);
    expect(weaponSkills(m.vault[0] as Gear)).toEqual([{ id: 'bow' }]);
    expect(up.players[0].practice).toEqual({});
  });

  it('the test room has a scenario for this piece: a sword with two abilities, a dart with a bow\'s, a practised skill', () => {
    const w = createTestWorld(4, 'skills'), p = w.players[0];
    expect(w.test).toBe('skills');
    expect(weaponSkills(p.weapon)).toEqual([{ id: 'sword' }, { id: 'saber' }]);
    expect(weaponSkills(p.offhand)).toEqual([{ id: 'bow' }]);
    expect(profLevel(p, 'sword')).toBe(2); // (what its borrowed skill needs, with bond 2)
    expect(affinityLevel(p, p.weapon!)).toBe(2);
    expect(skillsOf(p, p.weapon).map((s) => s.id)).toEqual(['sword', 'saber']);
    expect(practiceLevel(p, 'skill:saber')).toBe(9);
    expect(restOf(p, 'skill:saber')).toBeCloseTo(SKILLS.saber.cooldown * PRACTICE.rest[8], 6);
    w.events.length = 0;
    run(w, { skill: 2 });
    expect(w.events.some((q) => q.type === 'skill' && q.skill === 'saber')).toBe(true);
  });
});

describe('skills from your practice, abilities from the weapon (owner, 2026-12-22, archive N86 and N87)', () => {
  const armed = (baseId: string, skills: (PartSkill | null)[]) => {
    const w = createWorld(5, 'normal'), p = w.players[0];
    w.enemies = []; w.cheats.calm = true;
    const g = makeGear(9001, baseId, 0);
    g.parts!.forEach((q, i) => { q.skill = skills[i] ?? null; });
    p.weapon = g; p.fireCd = 0; w.events.length = 0;
    const used = () => w.events.filter((q) => q.type === 'skill').map((q) => (q.type === 'skill' ? q.skill : ''));
    return { w, p, g, used };
  };
  const prof = (p: Player, id: string, level: number) => { p.prof[id] = MASTERY.profLevels[level - 1]; };
  const bond = (g: Gear, level: number) => { g.aff = MASTERY.affLevels[level - 1]; };

  it('"there will be skill trees where you can unlock sword skills": a kind\'s own skill opens with that kind\'s proficiency, on any weapon of the kind', () => {
    for (const id of Object.keys(WEAPON_BASES)) {
      const { w, p, g, used } = armed(id, [null, null, null]);
      expect(treeSkill(p, id), id).toBe(null);
      expect(skillsOf(p, g), id).toEqual([]);
      prof(p, id, MASTERY.skillAt);
      expect(treeSkill(p, id), id).toBe(id);
      expect(skillsOf(p, g), id).toEqual([{ id, tree: true }]);
      run(w, { skill: 1 });
      expect(used(), id).toEqual([id]);
      // any weapon of the kind, also one just picked up; and no other kind
      p.weapon = makeGear(9002, id, 3); for (const q of p.weapon.parts!) q.skill = null;
      expect(skillsOf(p, p.weapon).map((s) => s.id), id).toEqual([id]);
      const other = Object.keys(WEAPON_BASES).find((o) => o !== id)!;
      expect(treeSkill(p, other), id).toBe(null);
    }
  });

  it('"some swords might come with sword skills ... letting you use a skill before you\'ve technically unlocked it": the kind\'s own skill on a weapon needs nothing', () => {
    const { w, p, g, used } = armed('sword', [{ id: 'sword' }, null, null]);
    expect(profLevel(p, 'sword')).toBe(1);
    expect(abilityGrade('sword', 'sword')).toBe(1);
    expect(abilityNeeds('sword', 'sword')).toEqual({ bond: 1, prof: 1 });
    expect(skillsOf(p, g)).toEqual([{ id: 'sword' }]);
    run(w, { skill: 1 });
    expect(used()).toEqual(['sword']);
    // when your practice opens it too, it is still one skill, on the same key
    prof(p, 'sword', MASTERY.skillAt);
    expect(skillsOf(p, g)).toEqual([{ id: 'sword' }]);
    // and with the ability gone from the weapon, it is yours all the same
    g.parts![0].skill = null;
    expect(skillsOf(p, g)).toEqual([{ id: 'sword', tree: true }]);
  });

  it('"Skill on weapons should require certain bond and proficiency levels that scales based on how good the skill ... is": a borrowed skill needs bond 2 and proficiency 2', () => {
    const { w, p, g, used } = armed('sword', [null, { id: 'saber' }, null]);
    expect(abilityGrade('saber', 'sword')).toBe(2);
    expect(abilityNeeds('saber', 'sword')).toEqual(ABILITY_NEEDS[1]);
    // the better the ability, the more it needs
    for (let i = 1; i < ABILITY_NEEDS.length; i++) { expect(ABILITY_NEEDS[i].bond).toBeGreaterThanOrEqual(ABILITY_NEEDS[i - 1].bond); expect(ABILITY_NEEDS[i].prof).toBeGreaterThan(ABILITY_NEEDS[i - 1].prof); }
    expect(abilityReady(p, g, 'saber')).toBe(false);
    expect(skillsOf(p, g)).toEqual([]);
    run(w, { skill: 1 });
    expect(used()).toEqual([]);
    // the proficiency alone is not enough, nor the bond alone
    prof(p, 'sword', 2);
    expect(abilityReady(p, g, 'saber')).toBe(false);
    p.prof = {}; bond(g, 2);
    expect(abilityReady(p, g, 'saber')).toBe(false);
    prof(p, 'sword', 2);
    expect(abilityReady(p, g, 'saber')).toBe(true);
    expect(skillsOf(p, g)).toEqual([{ id: 'saber' }]);
    run(w, { skill: 1 });
    expect(used()).toEqual(['saber']);
    // in play the bond comes from using the weapon
    const b = armed('sword', [null, { id: 'saber' }, null]);
    for (let i = 0; i < MASTERY.affLevels[1]; i++) practise(b.w, b.p, b.g, false);
    expect(abilityReady(b.p, b.g, 'saber')).toBe(true);
    // a master of the kind knows any such weapon at once
    const m = armed('sword', [null, { id: 'saber' }, null]);
    prof(m.p, 'sword', MASTERY.affPerProf * 2);
    expect(abilityReady(m.p, m.g, 'saber')).toBe(true);
    // with the kind's own skill opened too, the weapon's ability keeps the first key and yours comes after
    expect(skillsOf(m.p, m.g).map((s) => s.id)).toEqual(['saber', 'sword']);
  });

  it('the card says all of it: yours, the weapon\'s, what it needs, and when the kind\'s own skill opens', () => {
    const { p, g } = armed('sword', [{ id: 'spear' }, { id: 'saber' }, null]);
    expect(heldFor(p, g)).toEqual([
      { id: 'sword', state: 'later', prof: MASTERY.skillAt },
      { id: 'spear', state: 'locked', ...ABILITY_NEEDS[1] },
      { id: 'saber', state: 'locked', ...ABILITY_NEEDS[1] },
    ]);
    expect(heldRows(g)).toBe(3);
    prof(p, 'sword', MASTERY.skillAt); bond(g, 2);
    expect(heldFor(p, g).map((s) => s.state)).toEqual(['tree', 'whole', 'whole']);
    expect(heldFor(p, g).length).toBe(heldRows(g)); // (the card is as tall whoever holds it)
    // a weapon that gives its kind's own skill has no second line for it
    const own = armed('sword', [{ id: 'sword' }, null, null]);
    expect(heldFor(own.p, own.g)).toEqual([{ id: 'sword', state: 'whole' }]);
    expect(heldRows(own.g)).toBe(1);
    prof(own.p, 'sword', MASTERY.skillAt);
    expect(heldFor(own.p, own.g).map((s) => s.state)).toEqual(['tree']);
  });

  it('a part is a named thing: "Gold Demon Core · Split Shot · Needle Ring" (its tier, its material, its place, its passives, its ability)', () => {
    expect(Object.keys(MATERIALS).sort()).toEqual(Object.keys(LAND_ELEMENTS).sort()); // every land has a material, with the owner's name for it
    expect(Object.values(MATERIALS).map((m) => m.name)).toEqual(['Demon', 'Silk', 'Death', 'Arcane', 'Mire']);
    const g = makeGear(1, 'dart', 4);
    const q = g.parts![0];
    expect(partTitle(q, 'dart')).toBe('Gold Core'); // (a plain part has no word for its material)
    expect(materialName(q.land)).toBe('Plain');
    q.land = 'demons';
    expect(partTitle(q, 'dart')).toBe('Gold Demon Core');
    setTraits(g, ['split']);
    expect(partName(q, 'dart')).toBe('Gold Demon Core · Split Shot · Needle Fan'); // (a made weapon: its kind's own skill, on its first part)
    q.skill = { id: 'needles' };
    expect(partAbility(q)).toBe('Needle Ring');
    expect(partName(q, 'dart')).toBe('Gold Demon Core · Split Shot · Needle Ring');
    expect(partAbility(g.parts![1])).toBe(null);
    expect(partName(g.parts![1], 'dart')).toBe('Gold Channel');
    // what the weapon is made of
    expect(madeOf(g)).toBe('Demon, Plain, Plain');
    for (const x of g.parts!) x.land = 'swamp';
    expect(madeOf(g)).toBe('Mire');
    expect(madeOf(makeGear(2, 'sword', 0))).toBe('Plain');
    // a weapon found in a land is made of that land's material
    const found = rollGear(3, new Rng(5), 1, 7, 'undead');
    expect(madeOf(found)).toBe('Death');
  });
});

describe('a skill you have twice has a second charge (owner, 2026-12-22, archive N100: "another charge of that skill and a slight bump to each casts power and strain")', () => {
  const armed = (baseId: string, skills: (PartSkill | null)[]) => {
    const w = createWorld(5, 'normal'), p = w.players[0];
    w.enemies = []; w.cheats.calm = true;
    const g = makeGear(9001, baseId, 0);
    g.parts!.forEach((q, i) => { q.skill = skills[i] ?? null; });
    p.weapon = g; p.fireCd = 0; w.events.length = 0;
    const used = () => w.events.filter((q) => q.type === 'skill').length;
    return { w, p, g, used };
  };
  const opened = (p: Player, baseId: string) => { p.prof[baseId] = 1e6; };

  it('one copy is one charge, as it always was: from the weapon alone, or from your practice alone', () => {
    const a = armed('sword', [{ id: 'sword' }, null, null]);
    expect(skillCopies(a.p, a.g, 'sword')).toBe(1);
    expect(skillCharges(a.p, a.g, 'sword')).toBe(1);
    expect(repeatPower(a.p, a.g, 'sword')).toBe(1);
    expect(repeatStrain(a.p, a.g, 'sword')).toBe(1);
    run(a.w, { skill: 1 }); run(a.w, { skill: 1 }, 5);
    expect(a.used()).toBe(1);
    expect(a.p.skillRest.sword).toBeGreaterThan(SKILLS.sword.cooldown - 1);
    const b = armed('sword', [null, null, null]);
    opened(b.p, 'sword');
    expect(skillCopies(b.p, b.g, 'sword')).toBe(1);
    expect(skillCharges(b.p, b.g, 'sword')).toBe(1);
    // a skill nobody has
    expect(skillCopies(b.p, b.g, 'saber')).toBe(0);
    expect(skillCharges(b.p, b.g, 'saber')).toBe(1);
    expect(skillCopies(b.p, null, 'sword')).toBe(0);
  });

  it('yours by practice AND on the weapon: two charges, used one after the other, coming back one at a time', () => {
    const { w, p, g, used } = armed('sword', [{ id: 'sword' }, null, null]);
    opened(p, 'sword');
    expect(skillsOf(p, g)).toEqual([{ id: 'sword' }]); // (still one skill, on one key)
    expect(skillCopies(p, g, 'sword')).toBe(2);
    expect(skillCharges(p, g, 'sword')).toBe(2);
    expect(chargesLeft(p, g, 'sword')).toBe(2);
    const rest = restOf(p, 'skill:sword');
    run(w, { skill: 1 });
    expect(used()).toBe(1);
    expect(chargesLeft(p, g, 'sword')).toBe(1);
    run(w, {}, 30); // (half a second later: the first charge is still resting)
    expect(p.skillRest.sword).toBeGreaterThan(0);
    run(w, { skill: 1 });
    expect(used()).toBe(2);
    expect(chargesLeft(p, g, 'sword')).toBe(0);
    // the second use did not start the rest again: it is still the first charge's
    expect(p.skillRest.sword).toBeLessThan(rest - 0.4);
    run(w, { skill: 1 }, 5);
    expect(used()).toBe(2);
    // one comes back after one rest, the other after a second one
    run(w, {}, Math.ceil(rest * 60));
    expect(chargesLeft(p, g, 'sword')).toBe(1);
    expect(p.skillRest.sword).toBeGreaterThan(rest - 1);
    run(w, {}, Math.ceil(rest * 60) + 2);
    expect(chargesLeft(p, g, 'sword')).toBe(2);
    expect(p.skillRest.sword).toBeUndefined();
    expect(p.skillUsed?.sword).toBeUndefined();
  });

  it('"a slight bump to each casts power and strain": each copy past the first makes every use a little stronger and a little dearer', () => {
    const one = armed('sword', [{ id: 'sword' }, null, null]), two = armed('sword', [{ id: 'sword' }, null, null]);
    opened(one.p, 'sword'); opened(two.p, 'sword');
    one.g.parts![0].skill = null; // (yours by practice only)
    expect(repeatPower(two.p, two.g, 'sword')).toBeCloseTo(1 + REPEAT.power, 6);
    expect(strainCost(two.p, 'skill:sword', two.g)).toBeCloseTo(strainCost(one.p, 'skill:sword', one.g) * (1 + REPEAT.strain), 6);
    // (only the skill: a basic attack with the weapon costs what it did)
    expect(strainCost(two.p, 'basic:sword', two.g)).toBeCloseTo(strainCost(one.p, 'basic:sword', one.g), 6);
    const hit = (a: typeof one) => {
      const e = spawnEnemy(a.w, 'brute', a.p.x, a.p.y - 50, 1); e.hp = e.maxHp = 1e7; e.stunT = 99;
      let best = 0;
      for (let i = 0; i < 40 && best === 0; i++) { a.p.skillRest = {}; a.p.skillUsed = {}; e.hp = 1e7; run(a.w, { skill: 1 }); best = 1e7 - e.hp; }
      return best;
    };
    const d1 = hit(one), d2 = hit(two);
    expect(d1).toBeGreaterThan(0);
    expect(d2 / d1).toBeGreaterThan(1.02);
    expect(d2 / d1).toBeLessThan(2.6); // (a crit on one of them is the widest it can be apart)
  });

  it('the same ability on two parts counts twice, and with your practice three times: never more charges than REPEAT.most', () => {
    const { p, g } = armed('saber', [{ id: 'saber' }, { id: 'saber' }, { id: 'saber' }]);
    expect(weaponSkills(g)).toEqual([{ id: 'saber' }]);
    expect(skillCopies(p, g, 'saber')).toBe(3);
    opened(p, 'saber');
    expect(skillCopies(p, g, 'saber')).toBe(4);
    expect(skillCharges(p, g, 'saber')).toBe(REPEAT.most);
    expect(repeatPower(p, g, 'saber')).toBeCloseTo(1 + REPEAT.power * (REPEAT.most - 1), 6);
  });

  it('an ability you do not know the weapon well enough for is no copy; and a spare charge does not outlive the weapon that gave it', () => {
    // a borrowed skill on two parts of a sword you have just picked up: needs bond 2, proficiency 2
    const { w, p, g, used } = armed('sword', [{ id: 'saber' }, { id: 'saber' }, { id: 'sword' }]);
    expect(abilityReady(p, g, 'saber')).toBe(false);
    expect(skillCopies(p, g, 'saber')).toBe(0);
    opened(p, 'sword');
    expect(skillCopies(p, g, 'sword')).toBe(2);
    // use both charges, then the part that carried it is gone: one charge, and it is resting
    const first = skillsOf(p, g).findIndex((s) => s.id === 'sword') + 1;
    run(w, { skill: first }); run(w, {}, 20); run(w, { skill: first });
    expect(used()).toBe(2);
    g.parts![2].skill = null;
    expect(skillCharges(p, g, 'sword')).toBe(1);
    expect(chargesLeft(p, g, 'sword')).toBe(0);
    // nothing of the charges is saved: a loaded player is rested
    const back = fromSave(migrate(JSON.parse(JSON.stringify(toSave(w))))!, 1)!.players[0];
    expect(back.skillRest).toEqual({});
    expect(back.skillUsed ?? {}).toEqual({});
  });

  it('the test room has a scene for it: a sword with two charges and a saber with three', () => {
    const w = createTestWorld(1, 'charges'), p = w.players[0];
    expect(skillCharges(p, p.weapon, 'sword')).toBe(2);
    expect(skillCharges(p, p.offhand, 'saber')).toBe(3);
  });
});
