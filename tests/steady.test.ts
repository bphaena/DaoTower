// THE SAME WORLD ON EVERY MACHINE (src/sim/steady.ts). A world is its seed: the same seed must give the same history
// on Windows and on GitHub's Linux, on this version of the engine and the next. `Math.pow` with a fraction in the
// power gives each machine a last digit of its own, so no rule may call it (found 2026-12-26: two tests of
// tests/founding.test.ts passed here and failed on GitHub, from Phase 3's caravans on).
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { createWorld } from '../src/sim/sim';
import { pow } from '../src/sim/steady';
import { advanceWorld } from '../src/sim/worldgen';

describe('numbers that come out the same on every machine', () => {
  it('no rule and no table calls Math.pow: they call pow of src/sim/steady.ts', () => {
    for (const dir of ['src/sim', 'src/data']) for (const name of readdirSync(dir)) {
      if (!name.endsWith('.ts') || (dir === 'src/sim' && name === 'steady.ts')) continue;
      const code = readFileSync(`${dir}/${name}`, 'utf8').split('\n').filter((l) => !/^\s*(\/\/|\*|\/\*)/.test(l)).join('\n');
      expect(/Math\.pow\(/.test(code), `${dir}/${name} calls Math.pow`).toBe(false);
    }
  });
  it('pow is a power: whole powers to the digit, the rest as near as a number can say', () => {
    expect(pow(2, 10)).toBe(1024); expect(pow(1.5, 2)).toBe(2.25); expect(pow(2, -2)).toBe(0.25); expect(pow(7, 0)).toBe(1); expect(pow(7, 1)).toBe(7);
    expect(pow(0, 2)).toBe(0); expect(pow(0, 0.5)).toBe(0); expect(pow(0, -0.5)).toBe(Infinity); expect(Number.isNaN(pow(NaN, 0.5))).toBe(true);
    for (const x of [0.001, 0.02, 0.37, 1, 1.0001, 2.5, 17, 4000]) for (const y of [-2.5, -0.6, 0.3, 0.5, 1 / 0.6, 3.7]) expect(Math.abs(pow(x, y) / Math.pow(x, y) - 1)).toBeLessThan(1e-13);
  });
  it('a world\'s history has one fingerprint, wherever it is worked out: these are the fingerprints of three worlds after fifty more years', () => {
    // (if a rule of the world changes, these change with it: print them again with `--silent=false` and write the
    // new ones here. If they differ BETWEEN MACHINES, a rule has found a number that is not steady: that is the fault)
    const got = [7919, 23757, 63352].map((seed) => {
      const o = createWorld(seed).overworld;
      advanceWorld(o, o.day + 50 * 60);
      let h = 0;
      const text = JSON.stringify([o.day, o.settlements.map((s) => [s.id, s.faction, s.tier, s.people, s.stores]), o.chronicle.length, (o.parties ?? []).map((p) => [p.id, p.kind, p.cargo, p.guards])]);
      for (let i = 0; i < text.length; i++) h = (Math.imul(h, 31) + text.charCodeAt(i)) | 0;
      return h >>> 0;
    });
    console.log(`world fingerprints: ${JSON.stringify(got)}`);
    expect(got).toEqual(FINGERPRINTS);
  }, 60_000);
});
const FINGERPRINTS = [2782530359, 3787622573, 3619518444];
