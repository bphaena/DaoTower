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
import { createWorld } from '../src/sim/sim';
import { type Projectile, type World } from '../src/sim/types';
import { run, openArena, setTraits } from './helpers';
import { PART_SKILLS } from '../src/data/mastery';
import { PRACTICE, SKILL_TABLE } from '../src/data/skilltable';
import { rollGear } from '../src/sim/gear';
import { rollFoundSkills, skillFits, skillPool, skillsHeld, volleyCount, weaponSkills } from '../src/sim/partskills';
import { gainPractice, practiceLevel, restOf } from '../src/sim/practice';
import { Rng } from '../src/sim/rng';
import { createTestWorld } from '../src/sim/sim';
import { makeArmor } from '../src/sim/gear';
import { DASH, PARRY, UNARMED } from '../src/data/balance';
import { ARTS } from '../src/data/armor';
import type { Gear, PartSkill, Player } from '../src/sim/types';
import { ABILITY_NEEDS } from '../src/data/mastery';
import { abilityGrade, abilityNeeds, abilityReady, heldFor, heldRows, skillsOf, treeSkill } from '../src/sim/abilities';
import { madeOf, materialName, partAbility, partName, partTitle } from '../src/sim/partnames';
import { MATERIALS } from '../src/data/materials';
import { LAND_ELEMENTS } from '../src/data/elements';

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
      expect(w.events.some((q) => q.type === 'skill' && q.baseId === id && q.skill === id && !q.weak), id).toBe(true);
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
      expect(w.events.some((q) => q.type === 'skill' && q.skill === id && !q.weak), id).toBe(true);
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
    const used = () => w.events.filter((q) => q.type === 'skill').map((q) => (q.type === 'skill' ? q.skill + (q.weak ? '?' : '') : ''));
    return { w, p, g, dummy, used };
  };
  const set = (g: Gear, skills: (PartSkill | null)[]) => { g.parts!.forEach((q, i) => { q.skill = skills[i] ?? null; }); return g; };
  const piece = (id: string): PartSkill => ({ id }), whole = (id: string): PartSkill => ({ id, whole: true });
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

  it('three matching pieces are the skill; two are a weaker one where the skill has such a version; one is nothing; a whole one on a part is a skill by itself', () => {
    const g = makeGear(9002, 'sword', 0);
    expect(weaponSkills(g)).toEqual([{ id: 'sword', weak: false }]);
    expect(weaponSkills(set(g, [piece('sword'), piece('sword'), null]))).toEqual([{ id: 'sword', weak: true }]);
    expect(weaponSkills(set(g, [piece('sword'), null, null]))).toEqual([]);
    expect(weaponSkills(set(g, [piece('sword'), piece('saber'), piece('spear')]))).toEqual([]);
    expect(skillsHeld(g)).toEqual([{ id: 'sword', state: 'pieces', have: 1, need: 3 }, { id: 'saber', state: 'pieces', have: 1, need: 3 }, { id: 'spear', state: 'pieces', have: 1, need: 3 }]);
    expect(weaponSkills(set(g, [null, whole('saber'), null]))).toEqual([{ id: 'saber', weak: false }]);
    // whole ones first, then weaker ones; two wholes of one skill are still one skill
    expect(weaponSkills(set(g, [piece('sword'), piece('sword'), whole('spear')]))).toEqual([{ id: 'spear', weak: false }, { id: 'sword', weak: true }]);
    expect(weaponSkills(set(g, [whole('saber'), whole('saber'), whole('sword')]))).toEqual([{ id: 'saber', weak: false }, { id: 'sword', weak: false }]);
    // a skill with no weaker version: two pieces are nothing
    const d = makeGear(9003, 'daggers', 0);
    expect(SKILLS.daggers.weak).toBeUndefined();
    expect(weaponSkills(set(d, [piece('daggers'), piece('daggers'), null]))).toEqual([]);
    // what does not fit the weapon counts for nothing
    expect(weaponSkills(set(g, [whole('bow'), piece('daggers'), piece('daggers')]))).toEqual([]);
    expect(weaponSkills(null)).toEqual([]);
  });

  it('a found weapon: about 6 in 10 carry a complete skill and about 1 in 10 carry two (the owner: "really make sure the odds are good")', () => {
    const rng = new Rng(2026);
    const n = 6000; let one = 0, two = 0, weakOnly = 0;
    for (let i = 0; i < n; i++) {
      const g = rollGear(i + 1, rng);
      for (const q of g.parts!) { expect(q.skill === null || skillFits(q.skill!.id, g.baseId), g.baseId).toBe(true); }
      const full = weaponSkills(g).filter((s) => !s.weak).length;
      if (full >= 1) one++;
      if (full >= 2) two++;
      if (!full && weaponSkills(g).length) weakOnly++;
    }
    expect(one / n).toBeGreaterThan(0.57); expect(one / n).toBeLessThan(0.7);
    expect(two / n).toBeGreaterThan(0.07); expect(two / n).toBeLessThan(0.14);
    expect(weakOnly).toBeGreaterThan(0);
    // rolled by itself: the three ways, at the odds the table says
    let wholes = 0, sets = 0;
    for (let i = 0; i < n; i++) {
      const parts = makeGear(1, 'bow', 0).parts!;
      for (const q of parts) delete q.skill;
      rollFoundSkills(rng, 'bow', parts);
      if (parts.filter((q) => q.skill?.whole).length === 2) wholes++;
      else if (parts.every((q) => q.skill && !q.skill.whole && q.skill.id === parts[0].skill!.id)) sets++;
    }
    expect(wholes / n).toBeCloseTo(PART_SKILLS.foundTwo, 1);
    expect(sets / n).toBeGreaterThan(PART_SKILLS.foundWhole - 0.03);
  });

  it('a weapon with two skills: C uses the first and X the second, each with a rest of its own', () => {
    const { w, p, dummy, used } = armed('sword', [whole('sword'), whole('saber'), piece('spear')]);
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

  it('the weaker version: a strike at a share of its damage with no stun, a volley of fewer shots', () => {
    const hit = (skills: (PartSkill | null)[]) => {
      const { w, dummy, used } = armed('sword', skills);
      const e = dummy();
      w.cheats.kill = false;
      const lands: number[] = [];
      for (let i = 0; i < 40; i++) { e.hp = e.maxHp; w.events.length = 0; w.players[0].skillRest = {}; w.players[0].fireCd = 0; run(w, { skill: 1 }); const d = w.events.find((q) => q.type === 'damage' && !q.toPlayer); if (d && d.type === 'damage' && !d.crit) lands.push(d.amount); run(w, {}, 40); }
      return { amount: Math.max(...lands), tag: used() };
    };
    const full = hit([piece('sword'), piece('sword'), piece('sword')]), weak = hit([piece('sword'), piece('sword'), null]);
    expect(weak.amount / full.amount).toBeCloseTo(SKILLS.sword.weak!, 1);
    // fewer shots
    const a = armed('dart', [piece('dart'), piece('dart'), piece('bow')]);
    run(a.w, { skill: 1 });
    expect(a.used()).toEqual(['dart?']);
    expect(a.w.projectiles.filter((q) => q.fromPlayer).length).toBe(Math.ceil(SKILLS.dart.volley!.count * SKILLS.dart.weak!));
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
    p.weapon = set(makeGear(9001, 'bow', 2), [whole('dart'), piece('bow'), null]);
    const data = JSON.parse(JSON.stringify(toSave(w)));
    const back = fromSave(migrate(JSON.parse(JSON.stringify(data)))!, 1)!;
    expect(back.players[0].practice).toEqual({ dash: 41.5, 'skill:dart': 12 });
    expect(back.players[0].weapon!.parts!.map((q) => q.skill)).toEqual([{ id: 'dart', whole: true }, { id: 'bow' }, null]);
    expect(back.players[0].skillRest).toEqual({});
    // nonsense in a save is dropped, never refused
    const bad = JSON.parse(JSON.stringify(data));
    bad.run.players[0].practice = { dash: 'lots', nonsense: 5, 'basic:dart': 9, kick: -3, parry: 7 };
    bad.run.players[0].weapon.parts[0].skill = { id: 'sword', whole: true }; // a blade's skill on a bow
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
    expect(weaponSkills(up.players[0].weapon)).toEqual([{ id: 'bow', weak: false }]);
    expect(weaponSkills(m.vault[0] as Gear)).toEqual([{ id: 'bow', weak: false }]);
    expect(up.players[0].practice).toEqual({});
  });

  it('the test room has a scenario for this piece: a sword with two whole skills, a dart with two pieces, a practised skill', () => {
    const w = createTestWorld(4, 'skills'), p = w.players[0];
    expect(w.test).toBe('skills');
    expect(weaponSkills(p.weapon)).toEqual([{ id: 'sword', weak: false }, { id: 'saber', weak: false }]);
    expect(weaponSkills(p.offhand)).toEqual([{ id: 'dart', weak: true }]);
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
      expect(skillsOf(p, g), id).toEqual([{ id, weak: false, tree: true }]);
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
    const { w, p, g, used } = armed('sword', [{ id: 'sword' }, { id: 'sword' }, { id: 'sword' }]);
    expect(profLevel(p, 'sword')).toBe(1);
    expect(abilityGrade('sword', 'sword')).toBe(1);
    expect(abilityNeeds('sword', 'sword')).toEqual({ bond: 1, prof: 1 });
    expect(skillsOf(p, g)).toEqual([{ id: 'sword', weak: false }]);
    run(w, { skill: 1 });
    expect(used()).toEqual(['sword']);
    // two pieces: the weaker version, until your practice opens the whole one
    g.parts![2].skill = null;
    expect(skillsOf(p, g)).toEqual([{ id: 'sword', weak: true }]);
    prof(p, 'sword', MASTERY.skillAt);
    expect(skillsOf(p, g)).toEqual([{ id: 'sword', weak: false, tree: true }]);
  });

  it('"Skill on weapons should require certain bond and proficiency levels that scales based on how good the skill ... is": a borrowed skill needs bond 2 and proficiency 2', () => {
    const { w, p, g, used } = armed('sword', [null, { id: 'saber', whole: true }, null]);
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
    expect(skillsOf(p, g)).toEqual([{ id: 'saber', weak: false }]);
    run(w, { skill: 1 });
    expect(used()).toEqual(['saber']);
    // in play the bond comes from using the weapon
    const b = armed('sword', [null, { id: 'saber', whole: true }, null]);
    for (let i = 0; i < MASTERY.affLevels[1]; i++) practise(b.w, b.p, b.g, false);
    expect(abilityReady(b.p, b.g, 'saber')).toBe(true);
    // a master of the kind knows any such weapon at once
    const m = armed('sword', [null, { id: 'saber', whole: true }, null]);
    prof(m.p, 'sword', MASTERY.affPerProf * 2);
    expect(abilityReady(m.p, m.g, 'saber')).toBe(true);
    // with the kind's own skill opened too, the weapon's ability keeps the first key and yours comes after
    expect(skillsOf(m.p, m.g).map((s) => s.id)).toEqual(['saber', 'sword']);
  });

  it('the card says all of it: yours, the weapon\'s, what it needs, what is still pieces, and when the kind\'s own skill opens', () => {
    const { p, g } = armed('sword', [{ id: 'spear' }, { id: 'saber', whole: true }, null]);
    expect(heldFor(p, g)).toEqual([
      { id: 'sword', state: 'later', have: 0, need: 0, prof: MASTERY.skillAt },
      { id: 'saber', state: 'locked', have: 3, need: 3, ...ABILITY_NEEDS[1] },
      { id: 'spear', state: 'pieces', have: 1, need: 3 },
    ]);
    expect(heldRows(g)).toBe(3);
    prof(p, 'sword', MASTERY.skillAt); bond(g, 2);
    expect(heldFor(p, g).map((s) => s.state)).toEqual(['tree', 'whole', 'pieces']);
    expect(heldFor(p, g).length).toBe(heldRows(g)); // (the card is as tall whoever holds it)
    // a weapon that gives its kind's own skill has no second line for it
    const own = armed('sword', [{ id: 'sword' }, { id: 'sword' }, { id: 'sword' }]);
    expect(heldFor(own.p, own.g)).toEqual([{ id: 'sword', state: 'whole', have: 3, need: 3 }]);
    expect(heldRows(own.g)).toBe(1);
    prof(own.p, 'sword', MASTERY.skillAt);
    expect(heldFor(own.p, own.g).map((s) => s.state)).toEqual(['tree']);
  });

  it('a part is a named thing: "Gold Demon Core · Split Shot · Fireball piece" (its tier, its material, its place, its passives, its ability)', () => {
    expect(Object.keys(MATERIALS).sort()).toEqual(Object.keys(LAND_ELEMENTS).sort()); // every land has a material, with the owner's name for it
    expect(Object.values(MATERIALS).map((m) => m.name)).toEqual(['Demon', 'Silk', 'Death', 'Arcane', 'Mire']);
    const g = makeGear(1, 'dart', 4);
    const q = g.parts![0];
    expect(partTitle(q, 'dart')).toBe('Gold Core'); // (a plain part has no word for its material)
    expect(materialName(q.land)).toBe('Plain');
    q.land = 'demons';
    expect(partTitle(q, 'dart')).toBe('Gold Demon Core');
    setTraits(g, ['split']);
    q.skill = { id: 'needles' };
    expect(partAbility(q)).toBe('Needle Ring piece');
    expect(partName(q, 'dart')).toBe('Gold Demon Core · Split Shot · Needle Ring piece');
    q.skill = { id: 'needles', whole: true };
    expect(partName(q, 'dart')).toBe('Gold Demon Core · Split Shot · Needle Ring');
    expect(partName(g.parts![1], 'dart')).toBe('Gold Channel · Needle Fan piece');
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
