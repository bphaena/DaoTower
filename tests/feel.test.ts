// THE FEEL TESTS (Reset Pass 1, piece 1B: docs/ACT1_RESET_PLAN.md, section 7, lines 1 to 3 and 23). The old tests
// asked whether the sums added up; these ask what a player would: "can a newcomer kill a guard of the watch?" A
// scripted fighter of fixed skill (tests/duel.ts) plays the duels.
//
// `npm run feel:report` plays every row of the spine's table on rungs 0 to 5 and prints docs/feel/duels.md.

import { mkdirSync, writeFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { MARTIAL } from '../src/data/martial';
import { CAVE_ELITE, SPINE } from '../src/data/spine';
import { heroAt } from '../src/sim/ceiling';
import { ENEMIES } from '../src/data/enemies';
import { standUp, worth } from '../src/sim/martial';
import { step } from '../src/sim/sim';
import { pressure } from '../src/sim/spine';
import { emptyInput, type World } from '../src/sim/types';
import { arena, duel, hero, paper, type Foe, type Skill } from './duel';

const DOC = 'docs/feel/duels.md';
/** Twenty duels: five worlds (each its own seed's dice), four duels in each, one after another. */
const WORLDS = 5, EACH = 4, DUELS = WORLDS * EACH;
let worlds: World[] = [];
beforeAll(() => { worlds = Array.from({ length: WORLDS }, (_, i) => arena(1000 + i * 7919)); }, 120_000);

interface Tally { won: number; seconds: number; lost: number }
function play(rung: number, foe: Foe, skill: Skill = 'average', most = 60): Tally {
  const t = { won: 0, seconds: 0, lost: 0 };
  for (const w of worlds) for (let n = 0; n < EACH; n++) {
    const d = duel(w, rung, foe, skill, most);
    if (d.won) t.won++; else if (d.hp <= 0) t.lost++;
    t.seconds += d.seconds / DUELS;
  }
  return t;
}

// who stands where (the plan's table, 5.1), as bodies of the peer table
const VILLAGE_SPEAR: Foe = { kit: 'spear', rung: SPINE.watch[2] }, VILLAGE_CAPTAIN: Foe = { kit: 'sword', rung: 1 }, TOWN_CAPTAIN: Foe = { kit: 'sword', rung: 3 };

describe('the spine, played (lines 1 to 3)', () => {
  it('LINE 1: a fresh life loses to one spearman of a village\'s watch, every time, inside thirty seconds', () => {
    const t = play(0, VILLAGE_SPEAR, 'average', 30);
    expect(t.lost, 'felled inside 30 seconds').toBe(DUELS);
  }, 40_000);

  it('LINE 2: with the first floor cleared it beats that spearman every time, and the village\'s captain in at least 17 of 20', () => {
    expect(play(1, VILLAGE_SPEAR).won).toBe(DUELS);
    expect(play(1, VILLAGE_CAPTAIN).won).toBeGreaterThanOrEqual(17);
  }, 40_000);

  it('LINE 3: on rung 1 it loses to a town\'s captain; on his own rung, 3, it wins', () => {
    expect(play(1, TOWN_CAPTAIN).won).toBe(0);
    expect(play(3, TOWN_CAPTAIN).won).toBeGreaterThanOrEqual(14);
  }, 40_000);

  it('nor does a fresh life walk rings round the watch\'s archer: it loses nearly all of twenty to a village\'s (measured: none or one won), and all twenty to a town\'s', () => {
    expect(play(0, { kit: 'bow', rung: SPINE.watch[2] }).won).toBeLessThanOrEqual(4);
    expect(play(0, { kit: 'bow', rung: SPINE.watch[3] }).won).toBe(0);
  }, 40_000);

  it('a fresh life that only stands and fires is dead in ten seconds', () => {
    const t = play(0, VILLAGE_SPEAR, 'plain', 10);
    expect(t.lost).toBe(DUELS);
  }, 40_000);
});

describe('the watch\'s answers to one who will not stand still', () => {
  /** One of the watch stood this far right of a first life, in the yard; the life walks as `walk` says each step. */
  function face(kit: string, far: number, walk: (n: number, w: World) => { x: number; y: number }, steps: number, seen: (w: World, n: number) => void): World {
    const w = arena(77), p = hero(w, 1), e = standUp(w, 'guard', { k: kit, rung: 1 }, p.x + far, p.y);
    e.angry = true;
    for (let n = 0; n < steps && !p.dead; n++) {
      const c = emptyInput(), v = walk(n, w);
      c.moveX = v.x; c.moveY = v.y; c.aimX = e.x; c.aimY = e.y;
      step(w, { [p.id]: c });
      seen(w, n);
    }
    return w;
  }
  const round = (turn: (n: number) => number) => (n: number, w: World) => { const p = w.players[0], e = w.enemies[0], d = Math.hypot(e.x - p.x, e.y - p.y) || 1; return { x: (-(e.y - p.y) / d) * turn(n), y: ((e.x - p.x) / d) * turn(n) }; };

  it('THE ARCHER LEADS: walk round him at one pace and his arrows find you; change your step when he looses and they pass behind', () => {
    let steady = 0, hp = 0;
    face('bow', 280, round(() => 1), 60 * 12, (w) => { const p = w.players[0]; if (hp && p.hp < hp) steady++; hp = p.hp; });
    expect(steady).toBeGreaterThanOrEqual(3);
    // the same walk, turned about each time an arrow leaves his bow
    let turned = 0, dir = 1, arrows = 0; hp = 0;
    face('bow', 280, round(() => dir), 60 * 12, (w) => {
      const p = w.players[0], n = w.projectiles.filter((q) => !q.fromPlayer).length;
      if (n > arrows) dir = -dir;
      arrows = n;
      if (hp && p.hp < hp) turned++;
      hp = p.hp;
    });
    expect(turned).toBeLessThan(steady);
    expect(turned).toBeLessThanOrEqual(1);
  }, 40_000);

  it('THE SPEARMAN RUNS YOU DOWN: kept out of his reach for a few seconds he lowers his spear and runs, faster than you walk; step aside late and he is open', () => {
    const ai = ENEMIES.watch_spear.ai;
    // backing off whenever he comes within 300 pixels (his spear reaches 200): he closes and strikes
    const back = (_n: number, w: World) => { const p = w.players[0], e = w.enemies[0], d = Math.hypot(e.x - p.x, e.y - p.y) || 1; return d < 300 ? { x: (p.x - e.x) / d, y: (p.y - e.y) / d } : { x: 0, y: 0 }; };
    let rushed = false, struck = false, hp = 0;
    face('spear', 300, back, 60 * 10, (w) => { const p = w.players[0], e = w.enemies[0]; if (e.state === 'lunge' && e.a === 2) rushed = true; if (hp && p.hp < hp) struck = true; hp = p.hp; });
    expect(rushed, 'he rushed').toBe(true);
    expect(struck, 'and caught one who only backs away').toBe(true);
    expect(ai.rushSpeed).toBeGreaterThan(190 * 1.5);
    expect(ai.rushEvery).toBeGreaterThanOrEqual(2);
    // and after it he reels, as after any lunge
    let dazed = false;
    face('spear', 300, back, 60 * 10, (w) => { if (w.enemies[0].state === 'dazed') dazed = true; });
    expect(dazed).toBe(true);
  }, 40_000);
});

describe('the spine, on paper', () => {
  it('every body of the peer table is what its row says of a first life on its rung, on every rung', () => {
    for (const [k, row] of Object.entries(MARTIAL)) for (let r = 0; r <= SPINE.top; r++) {
      const h = heroAt(r), v = worth(k, r);
      expect(v.hp / h.dps, `${k} on rung ${r}: seconds of fire`).toBeCloseTo(row.fell, 0);
      expect(h.hp / v.blow, `${k} on rung ${r}: blows`).toBeCloseTo(row.blows, 0);
    }
  });

  it('a rung is a step: from one below, a spearman of the watch is three times the fire and half the blows; from one above, less than his own', () => {
    for (let r = 1; r <= 5; r++) {
      const level = paper(r, { kit: 'spear', rung: r }), below = paper(r - 1, { kit: 'spear', rung: r }), above = paper(r + 1, { kit: 'spear', rung: r });
      expect(below.seconds).toBeGreaterThan(level.seconds * 2.5);
      expect(below.blows).toBeLessThan(level.blows * 0.62);
      expect(above.seconds).toBeLessThan(level.seconds);
      expect(above.blows).toBeGreaterThan(level.blows);
    }
  });

  it('LINE 23 (the owner, N154): the elite of a village\'s cave is rung 0: 12 to 15 seconds of a fresh life\'s fire alone, about 8 with a friend', () => {
    expect(CAVE_ELITE.rung).toEqual([0, 1, 2]);
    expect(CAVE_ELITE.fell).toBeGreaterThanOrEqual(12);
    expect(CAVE_ELITE.fell).toBeLessThanOrEqual(15);
    const friend = CAVE_ELITE.fell / (1 + CAVE_ELITE.friend);
    expect(friend).toBeGreaterThan(7);
    expect(friend).toBeLessThan(9);
    expect(pressure(0, CAVE_ELITE.rung[0])).toEqual({ yours: 1, his: 1 });
  });
});

// ------------------------------------------------------------------ the printed table (npm run feel:report)
const ROWS: { who: string; foe: Foe }[] = [
  { who: 'A townsman with nerve (militia)', foe: { kit: 'folk', rung: 0 } },
  { who: 'Village watch, spear', foe: VILLAGE_SPEAR },
  { who: 'Village watch, bow', foe: { kit: 'bow', rung: 1 } },
  { who: 'Village captain; a village hall\'s first disciple', foe: VILLAGE_CAPTAIN },
  { who: 'Town watch, spear', foe: { kit: 'spear', rung: 2 } },
  { who: 'Town watch, bow', foe: { kit: 'bow', rung: 2 } },
  { who: 'A sword for hire', foe: { kit: 'sword', rung: SPINE.grunt } },
  { who: 'A village hall\'s master', foe: { kit: 'master', rung: 2 } },
  { who: 'Town captain', foe: TOWN_CAPTAIN },
  { who: 'City watch, spear', foe: { kit: 'spear', rung: 4 } },
  { who: 'City captain', foe: { kit: 'sword', rung: 5 } },
];
const RUNGS = [0, 1, 2, 3, 4, 5];

function report(): string {
  const out: string[] = [];
  const say = (s = '') => out.push(s);
  const table = (head: string[], rows: string[][]) => { say(`| ${head.join(' | ')} |`); say(`|${head.map(() => '---').join('|')}|`); for (const r of rows) say(`| ${r.join(' | ')} |`); say(); };
  say('# The duels: what a rung of the Tower is worth against the world\'s people');
  say();
  say('Written by the game (`npm run feel:report`, tests/feel.test.ts), never by hand. Reprint it after any change to a fight between people.');
  say();
  say(`**The fighter:** a first life that has cleared so many floors of the Tower (its rung): the level of that rung, the plain weapon a life starts with at the tier that floor would have given it, nothing worn. **The Average duelist** keeps its distance, circles, fires, never parries, and dashes once when a blow is told. **The Plain one** stands and fires. Each cell is ${DUELS} duels (${WORLDS} worlds, ${EACH} in each), to the fall of either or 60 seconds.`);
  say();
  say('## 1. On paper: a first life against each kind of body, on his own rung');
  say();
  table(['Body', 'Seconds of your fire to fell him', 'Blows of his that fell you', 'At rung 1: his health', 'At rung 1: his blow'], Object.entries(MARTIAL).map(([k, row]) => { const v = worth(k, 1); return [k, row.fell.toFixed(1), row.blows.toFixed(1), String(Math.round(v.hp)), v.blow.toFixed(1)]; }));
  say('A rung apart, the weight of a realm:');
  say();
  table(['He stands', 'Your blow on him', 'His blow on you'], [...SPINE.above.map((a, i) => [`${i + 1}${i === 2 ? ' or more' : ''} above you`, `x${a.yours}`, `x${a.his}`]).reverse(), ['level with you', 'x1', 'x1'], ...SPINE.below.slice(0, 2).map((a, i) => [`${i + 1}${i === 1 ? ' or more' : ''} below you`, `x${a.yours}`, `x${a.his}`])]);
  say('## 2. Played: the Average duelist, wins in ' + DUELS);
  say();
  const cell = (rung: number, foe: Foe, skill: Skill): string => { const t = play(rung, foe, skill); return `${t.won} (${t.seconds.toFixed(0)} s)`; };
  table(['Who (his rung)', ...RUNGS.map((r) => `You: rung ${r}`)], ROWS.map((row) => [`${row.who} (${row.foe.rung})`, ...RUNGS.map((r) => cell(r, row.foe, 'average'))]));
  say('In brackets: how long a duel lasted, on average.');
  say();
  say('## 3. Played: the Plain duelist (stands and fires), wins in ' + DUELS);
  say();
  table(['Who (his rung)', ...RUNGS.slice(0, 4).map((r) => `You: rung ${r}`)], ROWS.slice(0, 5).map((row) => [`${row.who} (${row.foe.rung})`, ...RUNGS.slice(0, 4).map((r) => cell(r, row.foe, 'plain'))]));
  say('## 4. The elite of a cave (built in piece 4; the numbers it will be built from)');
  say();
  table(['Cave', 'His rung', 'A life on his rung, alone', 'With a friend'], ['By a settlement or a village', 'By a town', 'By the roads, far from either'].map((name, i) => [name, String(CAVE_ELITE.rung[i]), `${CAVE_ELITE.fell.toFixed(1)} s of fire`, `${(CAVE_ELITE.fell / (1 + CAVE_ELITE.friend)).toFixed(1)} s`]));
  return out.join('\n') + '\n';
}

describe.runIf(!!process.env.DST_WRITE_FEEL)('the printed table', () => {
  it(`writes ${DOC}`, () => {
    const text = report();
    expect(text).not.toMatch(/NaN|undefined|Infinity/);
    mkdirSync('docs/feel', { recursive: true });
    writeFileSync(DOC, text);
  }, 1_800_000);
});
