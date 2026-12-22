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
import { affinityLevel, masteryDamage, ownAffinity, practise, profLevel, skillCooldown, skillOf } from '../src/sim/sim';
import { MASTERY, SKILLS } from '../src/data/mastery';
import { createWorld } from '../src/sim/sim';
import { type Projectile, type World } from '../src/sim/types';
import { run, openArena, setTraits } from './helpers';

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

  it('the dagger skill: cuts cost no strain while it lasts', () => {
    const { w, p } = armed('daggers');
    p.prof.daggers = MASTERY.profLevels[MASTERY.skillAt - 1];
    run(w, { skill: true });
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
