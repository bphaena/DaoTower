// THE RUNE WORLD, PART ONE: runes, weapons, bodies, the Qi Shield, the dojo (Shot 1 of the `rune-tower` branch; N156).
import { describe, expect, it } from 'vitest';
import { PLAYER } from '../src/data/balance';
import { DOJO, FEEL, RUNES, RUNE_FEEL, RUNE_IDS, RUNE_TABS, RUNE_WEAPONS, STARTER_SKILLS } from '../src/data/runes';
import { STRAIN } from '../src/data/skilltable';
import { blocked, damagePlayer, enemyRadius } from '../src/sim/core';
import { Rng } from '../src/sim/rng';
import { compile, compileM1, createDojoWorld, dummyOf, goHome, partnersOf, rollWeapon, runeBody, runeRate, step, weaponSkill } from '../src/sim/sim';
import { castTech } from '../src/sim/runeExec';
import { tolerance } from '../src/sim/strain';
import type { Enemy, SimEvent, World } from '../src/sim/types';
import { act, face, go, said } from './runeHelpers';

const finite = (o: unknown, path = ''): void => {
  if (typeof o === 'number') { if (!Number.isFinite(o)) throw new Error(`not a number at ${path}: ${o}`); return; }
  if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) finite(v, `${path}.${k}`);
};
const worldFinite = (w: World): void => { finite(w.players.map((p) => [p.x, p.y, p.hp, p.strain, p.linger, p.aim])); finite(w.enemies.map((e) => [e.x, e.y, e.hp, e.kx, e.ky, e.poise ?? 0, e.stunT])); finite(w.rune!.acts); finite(w.rune!.of); };

describe('the rune table', () => {
  it('holds forty runes, ten to a tab, each with a sigil, a word and a cost', () => {
    expect(RUNE_IDS.length).toBe(40);
    for (const t of RUNE_TABS) expect(RUNE_IDS.filter((r) => RUNES[r].tab === t.id).length, t.id).toBe(10);
    expect(new Set(RUNE_IDS.map((r) => RUNES[r].glyph)).size).toBe(40);
    for (const r of RUNE_IDS) { expect(RUNES[r].strain, r).toBeGreaterThan(0); expect(RUNES[r].short.length, r).toBeGreaterThan(1); expect(RUNES[r].about.length, r).toBeGreaterThan(10); }
  });
  it('starts a cultivator with four different techniques', () => {
    expect(STARTER_SKILLS.length).toBe(4);
    expect(new Set(STARTER_SKILLS.map((s) => compile(s.runes).stages[0].form)).size).toBeGreaterThanOrEqual(3);
    for (const s of STARTER_SKILLS) { expect(s.runes.length).toBeGreaterThanOrEqual(1); expect(s.runes.length).toBeLessThanOrEqual(5); expect(compile(s.runes).damage).toBeGreaterThan(0); }
  });
});

describe('one executor reads every row', () => {
  const rows = (): string[][] => {
    const out: string[][] = [], rng = new Rng(77);
    for (const r of RUNE_IDS) for (let n = 1; n <= 5; n++) { out.push(Array(n).fill(r)); if (n > 1) out.push(['slash', ...Array(n - 1).fill(r)]); }
    for (let i = 0; i < 160; i++) out.push(Array.from({ length: rng.int(1, 5) }, () => RUNE_IDS[rng.int(0, 39)]));
    return out;
  };
  it('compiles all forty runes in one to five slots, and never to a number that is not one', () => {
    for (const row of rows()) {
      const t = compile(row);
      finite(t, row.join('+'));
      expect(t.stages.length, row.join('+')).toBeGreaterThanOrEqual(1);
      expect(t.strain, row.join('+')).toBeGreaterThan(0);
      expect(t.cooldown, row.join('+')).toBeGreaterThan(0);
      expect(t.damage, row.join('+')).toBeGreaterThan(0);
    }
  });
  it('plays all of them in the world, from either side, and nothing breaks', () => {
    const w = createDojoWorld(5);
    w.cheats.calm = true;
    const d = dummyOf(w)!, p = w.players[0], all = rows();
    act(w, { type: 'rune', op: 'spar', id: 'fighter' });
    const foe = partnersOf(w)[0];
    all.forEach((row, i) => {
      face(w, d, 70); p.hp = p.maxHp; p.stunT = 0; foe.stunT = 0; foe.x = d.x + 90; foe.y = d.y; foe.hp = foe.maxHp; foe.state = 'rest'; foe.stateT = 0;
      castTech(w, i % 3 === 2 ? 'foe' : 'player', i % 3 === 2 ? foe.id : p.id, compile(row), i % 3 === 2 ? { aim: Math.PI } : {});
      go(w, {}, 50);
      worldFinite(w);
    });
    expect(w.status).toBe('playing');
  }, 60_000);
  it('makes every Form do harm to the dummy', () => {
    for (const f of RUNE_IDS.filter((r) => RUNES[r].tab === 'form')) {
      const w = createDojoWorld(3);
      const d = dummyOf(w)!, p = w.players[0];
      face(w, d, 50);
      castTech(w, 'player', p.id, compile([f]));
      go(w, {}, 120);
      expect(w.rune!.dojo!.dummy.combo, f).toBeGreaterThan(0);
    }
  });
  it('stacks: the same rune again does its work again', () => {
    const dmg = (row: string[]) => compile(row).damage;
    expect(dmg(['beam', 'force', 'force'])).toBeGreaterThan(dmg(['beam', 'force']));
    expect(dmg(['beam', 'force', 'force', 'force'])).toBeGreaterThan(dmg(['beam', 'force', 'force']));
    expect(dmg(['beam', 'force', 'force', 'force', 'overcharge'])).toBeGreaterThan(dmg(['beam', 'force', 'force', 'force']) * 1.4);
    expect(compile(['bolt', 'echo', 'echo']).hitCount).toBe(3);
    expect(compile(['bolt', 'split', 'split']).hitCount).toBe(5);
    expect(compile(['slash', 'overcharge', 'overcharge']).damage).toBeCloseTo(RUNES.slash.n.damage * 2.25, 0);
    // order matters: a rune that multiplies, multiplies what stands to its left
    expect(dmg(['slash', 'force', 'overcharge'])).toBeGreaterThan(dmg(['slash', 'overcharge', 'force']));
    // two Forms: two stages
    expect(compile(['slash', 'fire', 'bolt', 'ice']).stages.map((s) => s.form)).toEqual(['slash', 'bolt']);
  });
  it('strain only ever grows with one more rune, and the heavy twists multiply it', () => {
    const rng = new Rng(9);
    for (let i = 0; i < 300; i++) {
      const row = Array.from({ length: rng.int(1, 4) }, () => RUNE_IDS[rng.int(0, 39)]);
      const more = [...row, RUNE_IDS[rng.int(0, 39)]];
      expect(compile(more).strain, more.join('+')).toBeGreaterThan(compile(row).strain);
    }
    const base = compile(['slash', 'fire']).strain;
    for (const heavy of ['overcharge', 'echo', 'scale', 'split', 'linger']) expect(compile(['slash', 'fire', heavy]).strain, heavy).toBeGreaterThan((base + RUNES[heavy].strain) * 1.15);
    // ...and with power: the same row round a heavier Form costs more
    expect(compile(['slam', 'fire']).strain).toBeGreaterThan(compile(['bolt', 'fire']).strain);
  });
});

describe('rune weapons', () => {
  it('a weapon of one rune puts it in every plain strike', () => {
    const plain = compileM1({ base: 'sword', runes: [] }), force = compileM1({ base: 'sword', runes: ['force'] }), swift = compileM1({ base: 'sword', runes: ['swift'] }), fire = compileM1({ base: 'sword', runes: ['fire'] });
    expect(force.damage).toBeGreaterThan(plain.damage);
    expect(force.stages[0].knock).toBeGreaterThan(plain.stages[0].knock);
    expect(force.stages[0].poise).toBeGreaterThan(plain.stages[0].poise);
    expect(fire.stages[0].n.fire).toBe(1);
    expect(swift.cooldown).toBeLessThan(plain.cooldown + 1e-9);
    expect(swift.stages[0].wind).toBeLessThanOrEqual(plain.stages[0].wind);
    expect(weaponSkill({ base: 'sword', runes: [] })).toBeNull();
    expect(weaponSkill({ base: 'sword', runes: ['force'] })).toBeNull();
  });
  it('...and it shows on the dummy: a burning sword leaves it burning', () => {
    const w = createDojoWorld(4);
    const d = dummyOf(w)!;
    act(w, { type: 'rune', op: 'weapon', id: 'sword' });
    runeBody(w, 0).weapon.runes = ['fire'];
    face(w, d, 50);
    go(w, { fire: true }, 30);
    expect(d.burnT ?? 0).toBeGreaterThan(0);
    expect(w.rune!.dojo!.dummy.combo).toBeGreaterThan(0);
  });
  it('a weapon of two or three runes has a skill made of exactly those, on E', () => {
    for (const runes of [['fire', 'echo'], ['force', 'overcharge', 'stagger']]) {
      const s = weaponSkill({ base: 'spear', runes })!;
      expect(s.runes).toEqual(runes);
      expect(s.stages[0].form).toBe('thrust'); // (a spear's own strike is a thrust)
      const w = createDojoWorld(4);
      const d = dummyOf(w)!, b = runeBody(w, 0);
      b.weapon = { base: 'spear', runes };
      face(w, d, 90);
      const heard = go(w, { interact: true });
      go(w, {}, 40, undefined, heard);
      expect(said(heard, 'cast').some((e) => e.runes!.join() === runes.join())).toBe(true);
      expect(b.cd[4]).toBeGreaterThan(0);
      expect(w.rune!.dojo!.dummy.combo).toBeGreaterThan(0);
    }
  });
  it('the roller gives one to three runes, never a Form, on any of the six', () => {
    const rng = new Rng(12), counts = new Set<number>(), bases = new Set<string>();
    for (let i = 0; i < 300; i++) { const g = rollWeapon(rng); counts.add(g.runes.length); bases.add(g.base); expect(g.runes.every((r) => RUNES[r] && RUNES[r].tab !== 'form')).toBe(true); }
    expect([...counts].sort()).toEqual([1, 2, 3]);
    expect(bases.size).toBe(RUNE_WEAPONS.length);
    expect(RUNE_WEAPONS.map((d) => d.name)).toEqual(['Fists', 'Iron Sword', 'Spear', 'Heavy Saber', 'Staff', 'Bow']);
    const w = createDojoWorld(8);
    const heard = act(w, { type: 'rune', op: 'roll' });
    expect(said(heard, 'armed').length).toBe(1);
    expect(runeBody(w, 0).weapon.runes.length).toBeGreaterThanOrEqual(1);
  });
});

describe('solid bodies', () => {
  it('a cultivator and a fighter cannot stand in the same place', () => {
    const w = createDojoWorld(6);
    act(w, { type: 'rune', op: 'spar', id: 'passive' });
    const e = partnersOf(w)[0], p = w.players[0];
    p.x = e.x - 4; p.y = e.y + 2;
    go(w, {}, 40, e);
    expect(Math.hypot(p.x - e.x, p.y - e.y)).toBeGreaterThanOrEqual(PLAYER.radius + enemyRadius(e) - 0.6);
  });
  it('walking into one does not get you through him', () => {
    const w = createDojoWorld(6);
    act(w, { type: 'rune', op: 'spar', id: 'passive' });
    const e = partnersOf(w)[0], p = w.players[0];
    p.x = e.x - 80; p.y = e.y;
    for (let i = 0; i < 90; i++) { go(w, { moveX: 1 }, 1, e); expect(p.x).toBeLessThan(e.x); expect(Math.hypot(p.x - e.x, p.y - e.y)).toBeGreaterThan(PLAYER.radius + enemyRadius(e) - RUNE_FEEL.bodyStep - 2); }
  });
  it('three guards close a ring round you, and nobody is ever pushed into a wall', () => {
    const w = createDojoWorld(7);
    w.cheats.god = true;
    act(w, { type: 'rune', op: 'spar', id: 'squad' });
    const p = w.players[0];
    // (in a corner of the hall, against two walls)
    p.x = 48 + 20; p.y = 48 + 20;
    let ringed = 0;
    for (let i = 0; i < 900; i++) {
      go(w, {}, 1, partnersOf(w)[0]);
      expect(blocked(w.floor, p.x, p.y, PLAYER.radius - 1), `you, step ${i}`).toBe(false);
      for (const e of partnersOf(w)) expect(blocked(w.floor, e.x, e.y, enemyRadius(e) - 1), `a guard, step ${i}`).toBe(false);
      if (partnersOf(w).filter((e) => Math.hypot(e.x - p.x, e.y - p.y) < 62).length >= 2) ringed++;
    }
    expect(partnersOf(w).length).toBe(3);
    expect(ringed).toBeGreaterThan(200);
    // ...in the open they come round on every side: the widest gap between two of them, seen from you, is under 200 degrees
    p.x = w.floor.spawn.x; p.y = w.floor.spawn.y - 200;
    go(w, {}, 600, partnersOf(w)[0]);
    const angs = partnersOf(w).map((e) => Math.atan2(e.y - p.y, e.x - p.x)).sort((a, b) => a - b);
    const gaps = angs.map((a, i) => (i === angs.length - 1 ? angs[0] + Math.PI * 2 - a : angs[i + 1] - a));
    expect(Math.max(...gaps)).toBeLessThan((200 * Math.PI) / 180);
  });
});

describe('the Qi Shield', () => {
  const start = (mode = 'passive'): { w: World; e: Enemy } => { const w = createDojoWorld(11); act(w, { type: 'rune', op: 'spar', id: mode }); const e = partnersOf(w)[0]; return { w, e }; };
  it('PERFECT: raised just before a shot lands, it flashes gold, lets nothing through, gives strain back and sends the shot home', () => {
    const { w, e } = start();
    const p = w.players[0];
    p.x = e.x - 200; p.y = e.y; p.strain = 40; p.quiet = 0;
    castTech(w, 'foe', e.id, compile(['bolt', 'fire']), { aim: Math.PI });
    const heard: SimEvent[] = [];
    // (the shot crosses in about a quarter of a second: the shield goes up as it arrives)
    for (let i = 0; i < 60 && !said(heard, 'perfect').length; i++) { const shot = w.rune!.acts.find((a) => a.side === 'foe'); go(w, { guard: !!shot && Math.abs(shot.x - p.x) < 60 }, 1, e, heard); }
    expect(said(heard, 'perfect').length).toBe(1);
    expect(p.hp).toBe(p.maxHp);
    expect(p.strain).toBeLessThan(40);
    expect(runeBody(w, 0).goldT).toBeGreaterThan(0);
    expect(w.rune!.acts.some((a) => a.side === 'player' && a.kind === 'shot')).toBe(true);
    const hp = e.hp;
    go(w, {}, 60, e, heard);
    expect(e.hp).toBeLessThan(hp);
  });
  it('PERFECT against a blow in the hand: the man is staggered', () => {
    const { w, e } = start('fighter');
    const p = w.players[0];
    p.x = e.x - 50; p.y = e.y;
    const heard: SimEvent[] = [];
    let done = false;
    for (let i = 0; i < 600 && !done; i++) {
      // (he winds a blow: the shield goes up in its last moment)
      const about = e.state === 'blowWind' && e.stateT > 0.2;
      go(w, { guard: about }, 1, e, heard);
      done = said(heard, 'perfect').length > 0;
    }
    expect(done).toBe(true);
    expect(e.stunT).toBeGreaterThan(0.5);
    expect(p.hp).toBe(p.maxHp);
  });
  it('HELD: past the perfect moment it only absorbs, and the harm becomes strain', () => {
    const { w } = start();
    const p = w.players[0];
    go(w, { guard: true }, 30); // (long past the perfect window)
    expect(runeBody(w, 0).perfectT).toBe(0);
    const before = p.strain;
    const heard: SimEvent[] = [];
    expect(damagePlayer(w, p, 20)).toBe(true);
    heard.push(...w.events);
    expect(p.hp).toBe(p.maxHp);
    expect(p.strain).toBeCloseTo(before + 20 * FEEL.blockMult.a, 5);
    expect(said(heard, 'block').length).toBe(1);
    expect(said(heard, 'perfect').length).toBe(0);
    // ...and mashing the key is only ever a block: the second press, a moment after the first, is not perfect
    const w2 = createDojoWorld(11);
    go(w2, { guard: true }, 14); go(w2, { guard: false }, 2); go(w2, { guard: true }, 1);
    expect(runeBody(w2, 0).perfectT).toBe(0);
    go(w2, { guard: false }, 30); go(w2, { guard: true }, 1);
    expect(runeBody(w2, 0).perfectT).toBeGreaterThan(0);
  });
  it('BROKEN: a blow that does not fit brings both rings; met, you are still stunned, hurt, full of strain and out of pushes', () => {
    const { w } = start();
    const p = w.players[0], b = runeBody(w, 0);
    go(w, { guard: true }, 30);
    p.strain = tolerance(p) - 8;
    damagePlayer(w, p, 120);
    expect(b.brk).not.toBeNull();
    expect(b.brk!.rings).toBe(STRAIN.pushes);
    expect(p.hp).toBe(p.maxHp); // (nothing is settled until the rings are)
    expect(runeRate(w)).toBeLessThan(1); // (and the world slows for them)
    const heard: SimEvent[] = [];
    for (let ring = 0; ring < 2; ring++) {
      while (b.brk && b.brk.t < STRAIN.pushTime - 1 / 60) go(w, { guard: false }, 1, undefined, heard);
      go(w, { guard: true }, 1, undefined, heard);
      go(w, { guard: false }, 1, undefined, heard);
    }
    expect(said(heard, 'ringPass').length).toBe(2);
    expect(b.brk).toBeNull();
    const over = 120 - 8 / FEEL.blockMult.a, through = Math.round(over - 2 * RUNE_FEEL.ringBuffer * p.maxHp);
    expect(p.maxHp - p.hp).toBe(through);
    expect(p.hp).toBeGreaterThan(0);
    expect(p.hp).toBeLessThan(p.maxHp * 0.5);
    expect(p.stunT).toBeGreaterThan(0.5);
    expect(p.strain).toBe(tolerance(p));
    expect(p.pushes).toBe(0);
  });
  it('...missed, the whole overflow lands; and with no pushes left there are no rings at all', () => {
    const { w } = start();
    const p = w.players[0], b = runeBody(w, 0);
    go(w, { guard: true }, 30);
    p.strain = tolerance(p) - 8;
    damagePlayer(w, p, 60);
    go(w, { guard: false }, 14);
    go(w, { guard: true }, 1); // (too early: the ring is not closed yet)
    expect(b.brk).toBeNull();
    expect(p.maxHp - p.hp).toBe(Math.round(60 - 8 / FEEL.blockMult.a));
    expect(p.stunT).toBeGreaterThan(0.5);
    // --- again, with nothing left
    p.stunT = 0; p.hp = p.maxHp; p.invuln = 0; p.pushes = 0; p.strain = tolerance(p) - 8;
    go(w, { guard: false }, 1); go(w, { guard: true }, 30);
    p.strain = tolerance(p) - 8; p.invuln = 0;
    damagePlayer(w, p, 60);
    expect(b.brk).toBeNull();
    expect(p.hp).toBeLessThan(p.maxHp);
    expect(p.stunT).toBeGreaterThan(0.5);
  });
  it('a technique past the limit asks for one ring; met, it goes', () => {
    const w = createDojoWorld(2);
    const p = w.players[0], b = runeBody(w, 0), d = dummyOf(w)!;
    face(w, d, 50);
    p.strain = tolerance(p) - 2; p.quiet = 0;
    let heard = go(w, { rune: 2 });
    expect(b.ring).not.toBeNull();
    expect(said(heard, 'cast').length).toBe(0);
    while (b.ring && b.ring.t < STRAIN.pushTime - 1 / 60) go(w, {}, 1);
    heard = go(w, { rune: 2 });
    expect(said(heard, 'cast').length).toBe(1);
    expect(p.pushes).toBe(STRAIN.pushes - 1);
    expect(p.strain).toBeLessThanOrEqual(tolerance(p) * STRAIN.pushTo + 1e-6);
  });
});

describe('the dojo', () => {
  it('is a hall with a dummy, a partner, a bench, a rack, a gong and a door, and four techniques ready', () => {
    const w = createDojoWorld(1);
    expect(w.floor.def.width).toBe(DOJO.width);
    for (const k of ['dojoBench', 'dojoRack', 'dojoGong', 'dojoDoor']) expect(w.floor.props.some((q) => q.kind === k), k).toBe(true);
    expect(dummyOf(w)).toBeDefined();
    expect(partnersOf(w).length).toBe(1);
    expect(runeBody(w, 0).skills).toEqual(STARTER_SKILLS.map((s) => s.runes));
    expect(w.players[0].weapon).toBeNull();
  });
  it('the dummy tells what a blow did: last hit, the string, a rate, the strain and the runes', () => {
    const w = createDojoWorld(1);
    const d = dummyOf(w)!, st = () => w.rune!.dojo!.dummy;
    face(w, d, 50);
    go(w, { rune: 2 }); go(w, {}, 40);
    expect(st().last).toBeGreaterThan(0);
    expect(st().runes).toEqual(STARTER_SKILLS[1].runes);
    expect(st().strain).toBe(compile(STARTER_SKILLS[1].runes).strain);
    expect(st().knock).toBeGreaterThan(0);
    const one = st().combo;
    face(w, d, 50);
    go(w, { fire: true }, 60);
    expect(st().combo).toBeGreaterThan(one);
    expect(st().hits).toBeGreaterThan(2);
    expect(st().dps).toBeGreaterThan(0);
    expect(d.hp).toBe(d.maxHp);
  });
  it('the four partners can each be called, and one that falls stands up again', () => {
    const w = createDojoWorld(1);
    for (const [mode, n] of [['fighter', 1], ['master', 1], ['squad', 3], ['passive', 1]] as const) { act(w, { type: 'rune', op: 'spar', id: mode }); expect(partnersOf(w).length, mode).toBe(n); expect(w.rune!.dojo!.mode).toBe(mode); }
    const e = partnersOf(w)[0];
    e.hp = 1; face(w, e, 50);
    go(w, { rune: 2 }, 1, e); go(w, {}, 30, e);
    expect(partnersOf(w).length).toBe(0);
    go(w, {}, Math.ceil(DOJO.reviveT * 60) + 5);
    expect(partnersOf(w).length).toBe(1);
  });
  it('the workbench: the world stands still while it is open, and a technique is whatever is put on it', () => {
    const w = createDojoWorld(1);
    act(w, { type: 'rune', op: 'still', n: 1 });
    const t = w.time, x = w.players[0].x;
    go(w, { moveX: 1, actions: [{ type: 'rune', op: 'set', n: 0, runes: ['beam', 'force', 'force', 'force', 'overcharge', 'fire', 'nonsense'] }] }, 5);
    expect(w.floor.time).toBe(w.floor.time); expect(w.players[0].x).toBe(x); expect(w.time).toBeGreaterThan(t);
    expect(runeBody(w, 0).skills[0]).toEqual(['beam', 'force', 'force', 'force', 'overcharge']); // (five at most, and only runes there are)
    act(w, { type: 'rune', op: 'presets' });
    expect(runeBody(w, 0).skills[0]).toEqual(STARTER_SKILLS[0].runes);
    act(w, { type: 'rune', op: 'still', n: 0 });
    go(w, { moveX: 1 }, 5);
    expect(w.players[0].x).toBeGreaterThan(x);
  });
  it('the tuner moves the numbers of feel, in two sets', () => {
    const w = createDojoWorld(1);
    act(w, { type: 'rune', op: 'feel', id: 'perfectWindow', value: 0.3 });
    go(w, { guard: true });
    expect(runeBody(w, 0).perfectT).toBeCloseTo(0.3, 5);
    act(w, { type: 'rune', op: 'feelSet', id: 'b' });
    expect(w.rune!.feel.b.perfectWindow).toBe(FEEL.perfectWindow.b);
    act(w, { type: 'rune', op: 'feel', id: 'perfectWindow', value: 99 });
    expect(w.rune!.feel.b.perfectWindow).toBe(FEEL.perfectWindow.max);
    act(w, { type: 'rune', op: 'feelReset' });
    expect(w.rune!.feel.a.perfectWindow).toBe(FEEL.perfectWindow.a);
    expect(w.rune!.feel.set).toBe('b');
  });
  it('the north door leads to a real floor of the Tower with everything you carry, and back', () => {
    const w = createDojoWorld(1);
    const p = w.players[0], door = w.floor.props.find((q) => q.kind === 'dojoDoor')!;
    act(w, { type: 'rune', op: 'set', n: 3, runes: ['nova', 'fire', 'scale'] });
    p.x = door.x; p.y = door.y + 120;
    let n = 0;
    while (w.loc.kind === 'test' && n++ < 200) go(w, { moveY: -1 }, 1, door);
    expect(w.loc).toEqual({ kind: 'tower', segment: 0, floor: 0 });
    expect(w.rune!.dojo!.away).toBe(true);
    expect(w.enemies.length).toBeGreaterThan(0);
    expect(runeBody(w, 0).skills[3]).toEqual(['nova', 'fire', 'scale']);
    // (a technique works on the Tower's own: one of them set beside you takes it)
    const e = w.enemies.find((x) => !x.bossRoom)!;
    e.x = p.x + 60; e.y = p.y;
    const hp = e.hp;
    go(w, { rune: 4 }, 1, e); go(w, {}, 40, e);
    expect(e.hp).toBeLessThan(hp);
    // ...and bodies are solid there too
    e.x = p.x + 3; e.y = p.y; e.stunT = 2; e.hp = e.maxHp; e.dead = false;
    go(w, {}, 30, e);
    if (!e.dead) expect(Math.hypot(e.x - p.x, e.y - p.y)).toBeGreaterThan(PLAYER.radius + enemyRadius(e) - 1);
    act(w, { type: 'rune', op: 'home' });
    expect(w.loc.kind).toBe('test');
    expect(dummyOf(w)).toBeDefined();
    expect(w.rune!.dojo!.away).toBe(false);
    // the way home is open whatever state you are in: stunned in the Tower, it still brings you back, and a slider still moves
    act(w, { type: 'rune', op: 'door', n: 1 });
    expect(w.loc.kind).toBe('tower');
    p.stunT = 2;
    go(w, { actions: [{ type: 'rune', op: 'feel', id: 'perfectWindow', value: 0.25 }, { type: 'rune', op: 'home' }] });
    expect(w.loc.kind).toBe('test');
    expect(w.rune!.feel[w.rune!.feel.set].perfectWindow).toBe(0.25);
    act(w, { type: 'rune', op: 'feelReset' });
    // floor 2 by the bar's button; and falling there wakes you in the hall, whole
    act(w, { type: 'rune', op: 'door', n: 2 });
    expect(w.loc).toEqual({ kind: 'tower', segment: 0, floor: 1 });
    w.players[0].hp = 1; w.players[0].invuln = 0;
    damagePlayer(w, w.players[0], 50);
    expect(w.players[0].dead).toBe(true);
    go(w, {}, 150);
    expect(w.loc.kind).toBe('test');
    expect(w.players[0].dead).toBe(false);
    expect(w.players[0].hp).toBe(w.players[0].maxHp);
    goHome(w);
    expect(w.loc.kind).toBe('test');
  });
});
