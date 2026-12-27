// A simple automated player plays a whole world start to finish: walk from the overworld into the
// tower, find and beat the guardian on each floor of the first land, beat its ruler, go home, and so on
// through all five lands (in whatever order this world has them), ascend, and arrive in the Heavenly Realm.
// It proves the game can be completed and gives a rough reading of the difficulty.
import { describe, expect, it } from 'vitest';
import { TILE, type DifficultyId } from '../src/data/balance';
import { SEGMENTS } from '../src/data/floors';
import { RARITIES } from '../src/data/rarities';
import { gearName } from '../src/sim/gear';
import { createWorld, segmentAt, step } from '../src/sim/sim';
import type { World } from '../src/sim/types';
import { newBot } from './bot';
import { botStep } from './helpers';

function describeWhere(w: World): string {
  return w.loc.kind === 'tower' ? `${segmentAt(w.run, w.loc.segment).id} floor ${w.loc.floor + 1}` : w.loc.kind;
}

function playRun(seed: number, difficulty: DifficultyId, unkillable: boolean, minutes: number) {
  const w = createWorld(seed, difficulty);
  const bot = newBot();
  let steps = 0, last = '';
  const log: string[] = [];
  let sawHomeAfterALand = false;
  while (w.status === 'playing' && w.loc.kind !== 'heaven' && steps < 60 * 60 * minutes) {
    if (unkillable) w.players[0].hp = w.players[0].maxHp;
    step(w, { 0: botStep(w, bot) }); w.events.length = 0; steps++; // (tests/bot.ts itself is untouched: `botStep` shows it a place of the land as a map of its own, tests/helpers.ts)
    const here = describeWhere(w);
    if (here !== last) {
      last = here;
      const p = w.players[0];
      if (w.loc.kind === 'overworld' && w.run.segmentsCleared === 1) sawHomeAfterALand = true;
      log.push(`${here}@${Math.round(steps / 60)}s hp${Math.round(p.hp)} lv${p.level} ${p.weapon ? RARITIES[p.weapon.rarity].name + ' ' + p.weapon.baseId : 'fists'} gems${p.gems}`);
    }
  }
  const p = w.players[0], f = w.floor;
  const boss = w.enemies.find((e) => e.bossRoom);
  const where = `tile ${Math.floor(p.x / TILE)},${Math.floor(p.y / TILE)} goal=${bot.goalKey} bossAwake=${f.bossAwake} boss=${boss ? boss.type + ':' + boss.state + ' hp' + Math.round(boss.hp) + '/' + boss.maxHp : 'none'}`;
  return {
    w, sawHomeAfterALand, seconds: Math.round(steps / 60),
    line: `seed ${seed} ${difficulty}${unkillable ? ' (cannot die)' : ''}: ${w.status}, ended in ${describeWhere(w)} after ${Math.round(steps / 60)}s, kills ${w.run.kills}, deaths ${w.run.deaths}, weapon ${gearName(p.weapon)}, ${where}\n    ${log.join(' | ')}`,
  };
}

describe('automated player: a whole world', () => {
  it('nothing can leave you stuck: a player who cannot die climbs all five lands and ascends', () => {
    const lines: string[] = [];
    for (const seed of [1, 2, 3]) {
      const r = playRun(seed, 'normal', true, 120); // (120: with a grey weapon it is slow, not stuck. One world spends 35 minutes on a ruler)
      lines.push(r.line);
      if (r.w.loc.kind !== 'heaven') console.log(lines.join('\n'));
      expect(r.w.loc.kind).toBe('heaven');
      expect(r.w.run.ascended).toBe(true);
      expect(r.w.run.segmentsCleared).toBe(SEGMENTS.length);
      expect(r.sawHomeAfterALand).toBe(true); // came home after the first land
      expect(r.w.overworld.day).toBeGreaterThan(0); // and the world's clock ran all the while (no year for a fallen ruler: owner, archive N114)
      expect(r.w.records.length).toBe(1);
      expect(r.w.records[0]).toMatchObject({ outcome: 'ascended', difficulty: 'normal' });
    }
    console.log(lines.join('\n'));
  }, 900000);

  it('a simple player who can die keeps climbing on Normal and Hard (dying costs gear, not the journey)', () => {
    const lines: string[] = [];
    for (const difficulty of ['normal', 'hard'] as const) {
      const r = playRun(7, difficulty, false, 120);
      lines.push(r.line);
      expect(r.w.status).toBe('playing'); // never the end of the journey
      // This player is careless: it runs past the packs and never parries. On floors this big it cannot
      // finish all five lands in the time allowed (the player who cannot die, above, proves the whole climb
      // works). It has to keep going, death after death, and get well up the tower.
      console.log(r.line);
      expect(r.w.run.segmentsCleared).toBeGreaterThanOrEqual(difficulty === 'normal' ? 2 : 1);
    }
    console.log(lines.join('\n'));
  }, 900000);

  it('Hardcore: a simple player who never parries falls, and the journey ends for good', () => {
    const lines: string[] = [];
    let fallen = 0;
    for (const seed of [1, 2, 3]) {
      const r = playRun(seed, 'hardcore', false, 60);
      lines.push(r.line);
      if (r.w.status === 'lost') { fallen++; expect(r.w.records.at(-1)).toMatchObject({ outcome: 'fallen', difficulty: 'hardcore' }); }
    }
    console.log(lines.join('\n') + `\nfell on Hardcore: ${fallen}/3`);
    expect(fallen).toBeGreaterThan(0);
  }, 900000);
});
