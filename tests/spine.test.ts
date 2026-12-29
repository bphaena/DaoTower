// THE TOWER-FLOOR POWER SPINE (Reset Pass 1, piece 1B: docs/ACT1_RESET_PLAN.md, 5.1; lines 6 and 8 of section 7; the
// owner, archive N153). The rules: src/sim/spine.ts, src/sim/spinewire.ts, src/sim/martial.ts. The duels that say what
// it feels like: tests/feel.test.ts.

import { describe, expect, it } from 'vitest';
import { TILE } from '../src/data/balance';
import { ENEMIES, NO_PARRY } from '../src/data/enemies';
import { PEOPLE } from '../src/data/people';
import { TRIAL } from '../src/data/schools';
import { PLACE_MIGHT, SPINE } from '../src/data/spine';
import { holderOf } from '../src/sim/cast';
import { damagePlayer, hurtEnemy, spawnProjectile } from '../src/sim/core';
import { standUp, worth } from '../src/sim/martial';
import { fromSave, migrate, toSave } from '../src/sim/save';
import { boutNeed, trialWith } from '../src/sim/schools';
import { isCapital } from '../src/sim/settlements';
import { NO_PARRY_STATES, aboveBy, createWorld, enterPlace, enterTower, partyRung, pressure, roomsAt, rungOf, seenAt, segmentAt, step } from '../src/sim/sim';
import { mightOf, sealFloor, sealsOf } from '../src/sim/spine';
import { emptyInput, type Enemy, type World } from '../src/sim/types';
import { alone, clearFloor, drawn, openArena, run } from './helpers';

describe('a rung is a floor of the Tower', () => {
  it('might counts out of the Tower\'s hundred; the table of a realm\'s weight is what the plan says', () => {
    expect(rungOf(0)).toBe(0);
    expect(rungOf(100)).toBe(SPINE.top);
    for (let r = 0; r <= SPINE.top; r++) expect(rungOf(mightOf(r)), `the least might of rung ${r}`).toBe(r);
    expect(pressure(0, 0)).toEqual({ yours: 1, his: 1 });
    expect(pressure(0, 1)).toEqual({ yours: 0.4, his: 1.75 });
    expect(pressure(0, 2)).toEqual({ yours: 0.15, his: 3 });
    expect(pressure(0, 3)).toEqual({ yours: 0.05, his: 5 });
    expect(pressure(0, 9)).toEqual({ yours: 0.05, his: 5 });
    expect(pressure(1, 0)).toEqual({ yours: 1.25, his: 0.8 });
    expect(pressure(5, 0)).toEqual({ yours: 1.5, his: 0.6 });
    // (who stands where: a village's captain on rung 1, a town's on 3; a village hall's master on 2)
    for (const m of PLACE_MIGHT.captain[1]) expect(rungOf(m)).toBe(1);
    for (const m of PLACE_MIGHT.captain[2]) expect(rungOf(m)).toBe(3);
    for (const m of PLACE_MIGHT.captain[3]) expect(rungOf(m)).toBe(5);
    for (const m of PLACE_MIGHT.hall.master) expect(rungOf(m)).toBe(2);
    for (const m of PLACE_MIGHT.hall.disciple) expect(rungOf(m)).toBe(1);
  });

  it('the party stands on as many rungs as this life has cleared floors: a guardian\'s fall raises it once, and a save keeps it', () => {
    const w = createWorld(5, 'normal');
    expect(partyRung(w)).toBe(0);
    enterTower(w, 0, 0);
    clearFloor(w);
    expect(w.run.seals).toBe(1);
    // (the same floor again: no second rung)
    expect(sealFloor(w)).toBe(false);
    expect(w.run.seals).toBe(1);
    enterTower(w, 0, 1);
    clearFloor(w);
    expect(partyRung(w)).toBe(2);
    const back = fromSave(migrate(JSON.parse(JSON.stringify(toSave(w))))!, 3)!;
    expect(partyRung(back)).toBe(2);
    // a life from before the spine: its rung is counted from what it remembers of its climb
    const old = JSON.parse(JSON.stringify(toSave(w)));
    delete old.run.run.seals;
    const loaded = fromSave(migrate(old)!, 3)!;
    expect(loaded.run.seals).toBe(sealsOf(loaded.run));
    expect(loaded.run.seals).toBeGreaterThanOrEqual(1);
    expect(sealsOf({ ...w.run, segmentsCleared: 1, reach: null })).toBe(segmentAt(w.run, 0).floors.length);
  });
});

/** A world with nobody in it, the party's weapon drawn, and one body of the peer table beside it. */
function facing(kit: string, rung: number, mine = 0): { w: World; e: Enemy } {
  const w = drawn(alone(createWorld(3)));
  w.cheats.roads = true;
  w.run.seals = mine;
  const p = w.players[0], e = standUp(w, 'guard', { k: kit, rung }, p.x + 60, p.y);
  e.angry = true;
  return { w, e };
}

describe('between people a rung weighs; never against beasts, never in the Tower', () => {
  it('your blow on one above you is worth the row\'s share, his on you its weight; level and below as the table says', () => {
    for (const [mine, his] of [[0, 1], [0, 2], [0, 4], [1, 1], [2, 1], [4, 1]] as [number, number][]) {
      const { w, e } = facing('sword', his, mine), p = w.players[0], row = pressure(mine, his);
      p.maxHp = p.hp = 1000;
      const hp = e.hp;
      hurtEnemy(w, e, 20, p);
      const dealt = hp - e.hp;
      const { w: w2, e: e2 } = facing('sword', mine, mine), hp2 = e2.hp;
      hurtEnemy(w2, e2, 20, w2.players[0]);
      expect(dealt / (hp2 - e2.hp), `rung ${mine} strikes rung ${his}`).toBeCloseTo(row.yours, 2);
      p.invuln = 0;
      const mineHp = p.hp;
      expect(damagePlayer(w, p, 20, false, e)).toBe(true);
      expect((mineHp - p.hp) / 20, `rung ${his} strikes rung ${mine}`).toBeCloseTo(row.his, 1);
      expect(aboveBy(w, e)).toBe(Math.max(0, his - mine));
    }
  });

  it('the first blow on one above says what it is worth; a beast carries no rung, and inside the Tower nothing weighs', () => {
    const { w, e } = facing('spear', 2), p = w.players[0];
    w.events.length = 0;
    hurtEnemy(w, e, 5, p); hurtEnemy(w, e, 5, p);
    const told = w.events.filter((x) => x.type === 'notice' && /2 floors of the Tower above you/.test((x as { text: string }).text));
    expect(told.length).toBe(1);
    expect(w.events.some((x) => x.type === 'notice' && /Your blows are worth 15 in 100 on him; his land 3 times as hard\./.test((x as { text: string }).text))).toBe(true);
    // (the notice lane holds about seventy letters: a longer line is cut short on the screen)
    for (const x of w.events) if (x.type === 'notice') expect(x.text.length, x.text).toBeLessThanOrEqual(72);
    // a beast of the land
    const { w: wb } = facing('sword', 0), pb = wb.players[0], wolf = standUp(wb, 'imp', { k: 'folk', rung: 0 }, pb.x + 60, pb.y);
    delete wolf.rung;
    expect(aboveBy(wb, wolf)).toBe(0);
    // the Tower: the same body, the same blow, with and without a rung
    const t = createWorld(5, 'normal');
    enterTower(t, 0, 0);
    const pt = t.players[0], a = standUp(t, 'guard', { k: 'sword', rung: 5 }, pt.x + 60, pt.y), b = standUp(t, 'guard', { k: 'sword', rung: 5 }, pt.x - 60, pt.y);
    delete b.rung;
    const ha = a.hp, hb = b.hp;
    hurtEnemy(t, a, 10, pt); hurtEnemy(t, b, 10, pt);
    expect(ha - a.hp).toBeCloseTo(hb - b.hp, 5);
    expect(aboveBy(t, a)).toBe(0);
  });

  it('a spearman\'s levelled spear takes its share off your blow while he walks at you; while he strikes, or reels, it is whole', () => {
    const { w, e } = facing('spear', 0), p = w.players[0], g = ENEMIES[e.type].ai.guard;
    expect(g).toBeGreaterThan(0);
    e.state = 'chase';
    let hp = e.hp;
    hurtEnemy(w, e, 10, p);
    const walking = hp - e.hp;
    e.state = 'dazed'; hp = e.hp;
    hurtEnemy(w, e, 10, p);
    expect(walking / (hp - e.hp)).toBeCloseTo(g, 2);
  });

  it('every body of the peer table has its row\'s health; a blow of his is the row\'s share of a first life on his rung', () => {
    for (const k of ['folk', 'spear', 'bow', 'sword', 'master']) for (const r of [0, 1, 3, 6]) {
      const { e } = facing(k, r), v = worth(k, r);
      expect(e.maxHp, `${k} on rung ${r}`).toBeCloseTo(v.hp, 0);
      expect(e.level).toBe(r + 1);
      expect(e.rung).toBe(r);
    }
  });
});

describe('the watch, counted (line 6)', () => {
  it('every settlement of twenty worlds has its watch\'s count besides its captain, on its rung; no place of people has fewer than two who would fight', () => {
    let places = 0;
    for (let i = 0; i < 20; i++) {
      const o = createWorld(300 + i * 7919).overworld;
      for (const s of o.settlements) {
        places++;
        const cap = isCapital(o, s), all = [null, ...roomsAt(o, s.node)].flatMap((r) => seenAt(o, s.node, r)).filter((x) => x.key[0] !== 'h');
        const guards = all.filter((x) => x.watch && x.key[0] === 'f'), want = cap ? PEOPLE.watchCapital : PEOPLE.watch[s.tier];
        expect(guards.length, `${s.name} (tier ${s.tier}${cap ? ', a capital' : ''})`).toBe(want);
        const rung = cap ? SPINE.watchCapital : SPINE.watch[s.tier];
        for (const g of guards) { expect(g.rung, `${s.name}: ${g.key}`).toBe(rung); expect(g.fights).toBe(true); expect(['spear', 'bow']).toContain(g.kit); }
        expect(all.filter((x) => x.fights).length, `${s.name}: who would fight`).toBeGreaterThanOrEqual(2);
        // (its captain, where one lives, is the strongest of a village: on the rung of his place's size)
        const captain = holderOf(o.cast!, 'captain', { s: s.id });
        if (captain && !cap) { const [lo, hi] = PLACE_MIGHT.captain[Math.max(0, Math.min(3, s.tier - 1))]; expect(captain.might, `${s.name}: its captain`).toBeGreaterThanOrEqual(lo); expect(captain.might).toBeLessThanOrEqual(hi); }
      }
    }
    expect(places).toBeGreaterThan(400);
  }, 120_000);
});

describe('a trial under the spine', () => {
  it('one who stands below the school\'s own must touch five times before he is touched twice; level with him, the rank\'s own row', () => {
    const row = TRIAL.ranks[1]!;
    const p = { might: mightOf(2) } as Parameters<typeof boutNeed>[2];
    expect(boutNeed(row, 0, p)).toEqual({ you: Math.max(row.you, TRIAL.need.below.you), him: Math.min(row.him, TRIAL.need.below.him), below: true });
    expect(boutNeed(row, 2, p)).toEqual({ you: row.you, him: row.him, below: false });
    expect(boutNeed(row, 5, p)).toEqual({ you: row.you, him: row.him, below: false });
    // (and the screen says the same)
    const w = createWorld(4242), o = w.overworld, c = o.cast!;
    for (const sc of c.schools) {
      const first = holderOf(c, 'disciple', { sc: sc.id });
      if (!first || rungOf(first.might) < 1) continue;
      const v = trialWith(o, first, 0)!;
      expect(v).toMatchObject({ below: true, you: TRIAL.need.below.you, him: TRIAL.need.below.him });
      expect(trialWith(o, first, 22)).toMatchObject({ below: false, you: row.you, him: row.him });
      return;
    }
    throw new Error('no school with a first disciple above a fresh life');
  });
});

describe('what cannot be parried (5.4; line 8)', () => {
  it('one sign: crimson in a gold rim; and the states it is shown over are states a body can be in', () => {
    expect(NO_PARRY.core).toBe(0xff2a3c);
    expect(NO_PARRY.rim).toBe(0xffd24a);
    expect(NO_PARRY_STATES).toContain('chargeWind');
    expect(NO_PARRY_STATES).toContain('soulWind');
  });

  it('a shot that carries it passes a parry and hurts; the same shot without it is sent back', () => {
    for (const unblockable of [false, true]) {
      const w = openArena(), p = w.players[0];
      const shot = spawnProjectile(w, { x: p.x, y: p.y - 30, vx: 0, vy: 300, damage: 10, look: 'fireball', fromPlayer: false, unblockable });
      run(w, { parry: true }, 3);
      run(w, {}, 10);
      expect(p.hp < p.maxHp, unblockable ? 'it hurt' : 'it was parried').toBe(unblockable);
      expect(!!shot.fromPlayer).toBe(!unblockable);
      expect(w.run.parries ?? 0).toBe(unblockable ? 0 : 1);
    }
  });

  // every guardian and ruler of every land, by the land it is the guardian of
  const bosses = new Map<string, { seed: number; s: number; fl: number; theme: string }>();
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const w = createWorld(seed, 'normal');
    for (let s = 0; s < w.run.order.length; s++) segmentAt(w.run, s).floors.forEach((f, fl) => { if (f.boss && !bosses.has(f.boss)) bosses.set(f.boss, { seed, s, fl, theme: f.theme }); });
  }
  it('every guardian and ruler the game has stands on some floor of these worlds', () => {
    const all = Object.values(ENEMIES).filter((d) => d.boss && !d.thing).map((d) => d.id);
    for (const id of all) expect(bosses.has(id), id).toBe(true);
    expect(new Set([...bosses.values()].map((b) => b.theme)).size).toBeGreaterThanOrEqual(5);
  });
  for (const theme of [...new Set([...bosses.values()].map((b) => b.theme))]) {
    it(`${theme}: each of its guardians and its ruler has a move that cannot be parried, and shows the sign before it`, () => {
      for (const [id, at] of bosses) {
        if (at.theme !== theme) continue;
        const w = createWorld(at.seed, 'normal');
        enterTower(w, at.s, at.fl);
        w.cheats.god = true;
        const boss = w.enemies.find((e) => e.bossRoom && e.type === id)!, p = w.players[0], br = w.floor.bossRoom!;
        expect(boss, id).toBeDefined();
        p.x = (br.tx + br.tw / 2) * TILE; p.y = (br.ty + br.th - 3) * TILE;
        let shots = 0, told = false;
        for (let i = 0; i < 60 * 120 && !(shots > 0 || told); i++) {
          // (a guardian with a second half keeps its worst for it: a minute in, it is brought there)
          if (i === 60 * 60) boss.hp = Math.min(boss.hp, boss.maxHp * 0.3);
          const c = emptyInput(); c.moveX = Math.sin(i / 50);
          step(w, { 0: c });
          if (boss.stunT <= 0 && NO_PARRY_STATES.includes(boss.state)) told = true;
          shots += w.projectiles.filter((q) => !q.fromPlayer && q.unblockable).length;
        }
        expect(shots > 0 || told, `${ENEMIES[id].name} (${id})`).toBe(true);
      }
    }, 180_000);
  }
});
