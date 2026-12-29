// THE CODE'S OWN LINES (Reset Pass 1: docs/ACT1_RESET_PLAN.md, section 8 and line 26). Two files had grown into
// everything's home; the plan stops them growing, and new work goes into files of its own (`ACTIONS`,
// src/sim/actions.ts). And the rules stay rules: nothing in src/sim knows of a screen, of the machine's clock, or of
// dice that are not the world's.

import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ACTIONS } from '../src/sim/actions';
import '../src/sim/sim';

const lines = (f: string): number => readFileSync(f, 'utf8').split('\n').length;
const LIMITS: Record<string, number> = { 'src/game/GameScene.ts': 1450, 'src/sim/interact.ts': 950 };

describe('the code keeps its own lines (line 26)', () => {
  it('the scene and the long list of actions grow no further', () => {
    for (const [f, most] of Object.entries(LIMITS)) expect(lines(f), `${f}: new work belongs in a file of its own`).toBeLessThanOrEqual(most);
  });

  it('nothing in src/sim knows of the screen, the machine\'s clock or dice that are not the world\'s', () => {
    const bad: string[] = [];
    for (const name of readdirSync('src/sim')) {
      if (!name.endsWith('.ts')) continue;
      // (comments may speak of them: only the code is read)
      const code = readFileSync(`src/sim/${name}`, 'utf8').split('\n').map((l) => l.replace(/\/\/.*$/, '')).join('\n').replace(/\/\*[\s\S]*?\*\//g, '');
      for (const [what, re] of [
        ['the screen', /from '(\.\.\/game|phaser)/], ['the machine\'s clock', /Date\.now|performance\.now|new Date\(/], ['loose dice', /Math\.random/],
        ['window or document', /\b(window|document)\./], ...(name === 'steady.ts' ? [] : [['Math.pow', /Math\.pow/] as [string, RegExp]]),
      ] as [string, RegExp][]) if (re.test(code)) bad.push(`${name}: ${what}`);
    }
    expect(bad).toEqual([]);
  });

  it('the actions the new systems brought are rows of the table, each from its own file', () => {
    for (const k of ['steel', 'meditate', 'spare', 'hand', 'dropSpare', 'roster', 'mend'] as const) expect(typeof ACTIONS[k], k).toBe('function');
  });
});
