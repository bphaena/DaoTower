// THE STRONGEST THING ON EACH FLOOR (the owner's brief, archive N67: "A printed list of the strongest thing that can
// be made on each floor"; what it counts: archive N107, "A"). The rules are in src/sim/ceiling.ts. The printed copy
// is docs/STRONGEST_BY_FLOOR.md: the last test here fails when the game has changed and the copy has not.
// To print it again: npm run list:strongest
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PLAYER } from '../src/data/balance';
import { RARITY_MAX } from '../src/data/rarities';
import { SEGMENTS } from '../src/data/floors';
import { SMITHING } from '../src/data/smithing';
import { GEAR_TUNING, WEAPON_BASES } from '../src/data/weapons';
import { capShare, ceilingReport, floorCeilings, floorPurse, forgedBy, hardestHitter, machineReach, paperDps, paperWeapon, pullPrice } from '../src/sim/ceiling';
import { spawnEnemy } from '../src/sim/enemies';
import { makeGear, partsOf, rollRarity, traitsOf } from '../src/sim/gear';
import { stockHideout } from '../src/sim/hideout';
import { Rng } from '../src/sim/rng';
import { createWorld, enterTower, floorDefAt, floorPurity, forgeOdds, keeperLevel, purityCap, segmentAt, townSmithLevel } from '../src/sim/sim';
import type { World } from '../src/sim/types';
import { FLOOR_TEST_TIME } from './helpers';

const ORDER = [0, 1, 2, 3, 4]; // the lands as the list prints them: the order they are written in
const SEED = 20261223;
const SUMS = [1000, 5000, 20000];
const TRIALS = 1200;
const DOC = 'docs/STRONGEST_BY_FLOOR.md';

/** every floor of a world, from the first up: stands the world on it and calls `each` */
function climb(w: World, each: (i: number, s: number, fl: number) => void) {
  let i = 0;
  for (let s = 0; s < w.run.order.length; s++) for (let fl = 0; fl < segmentAt(w.run, s).floors.length; fl++) { enterTower(w, s, fl); each(i++, s, fl); }
}
function theList(): string {
  const w = createWorld(SEED);
  w.run.order = [...ORDER];
  const purses: number[] = [];
  climb(w, () => purses.push(floorPurse(w)));
  const starts = [...new Set(floorCeilings(ORDER).map((r) => r.drop))].filter((t) => t < RARITY_MAX).sort((a, b) => a - b);
  const reach = starts.flatMap((t) => machineReach(w.players[0], t, SUMS, TRIALS, SEED + t));
  return ceilingReport({ order: ORDER, purses, reach, trials: TRIALS });
}

describe('the strongest thing on each floor', () => {
  it('the list has a line for every floor of the climb, and its tiers never fall as you climb', () => {
    const rows = floorCeilings(ORDER);
    expect(rows.length).toBe(SEGMENTS.reduce((n, s) => n + s.floors.length, 0));
    rows.forEach((r, i) => {
      expect(r.n).toBe(i + 1);
      expect(r.guardian).not.toBe('');
      expect(r.guardianHp).toBeGreaterThan(0);
      expect(r.found).toBeGreaterThanOrEqual(r.drop);
      if (i > 0) { expect(r.drop).toBeGreaterThanOrEqual(rows[i - 1].drop); expect(r.forge).toBeGreaterThanOrEqual(rows[i - 1].forge); expect(r.purity).toBeGreaterThan(rows[i - 1].purity); }
      // a ruler's floor hides nothing
      expect(r.market === null).toBe(r.final);
      expect(r.hiddenSmith === null).toBe(r.final);
    });
    // the last floor's material can become anything, and the top tier drops there
    expect(rows[rows.length - 1].forge).toBe(RARITY_MAX);
    expect(rows[rows.length - 1].drop).toBe(RARITY_MAX);
  });

  it('says what the game does, on every floor of worlds in other orders: the level, the purity, the hidden smith, the market, the guardian', () => {
    for (const seed of [11, 4242, 987654]) {
      const w = createWorld(seed), rows = floorCeilings(w.run.order);
      climb(w, (i, s, fl) => {
        const r = rows[i], def = floorDefAt(w, { kind: 'tower', segment: s, floor: fl });
        expect(def.level).toBe(r.n);
        expect(def.title).toBe(r.title);
        expect(floorPurity(w)).toBeCloseTo(r.purity, 10);
        if (r.hiddenSmith) expect(keeperLevel(w)).toBe(r.hiddenSmith.level);
        // the guardian: the floor's own, at the health the game gives it
        const boss = spawnEnemy(w, def.boss!, 0, 0, def.bossLevel ?? def.level ?? 1);
        expect(boss.maxHp).toBe(r.guardianHp);
        w.enemies = w.enemies.filter((e) => e !== boss);
        // a floor that hides a market: nothing on its stall is above what the list says, and the list never says none
        if (def.hideout) {
          expect(r.market).not.toBeNull();
          stockHideout(w);
          for (const s2 of w.floor.stock ?? []) for (const q of s2.item.parts ?? []) expect(q.rarity).toBeLessThanOrEqual(r.market!);
        }
      });
    }
  }, FLOOR_TEST_TIME);

  it('a drop never beats the floor\'s ceiling, and reaches it', () => {
    const rows = floorCeilings(ORDER), rng = new Rng(5);
    for (const r of [rows[0], rows[5], rows[11]]) {
      let top = 0;
      for (let i = 0; i < 4000; i++) top = Math.max(top, rollRarity(rng, 3, r.drop));
      expect(top).toBe(r.drop);
      expect(capShare(r.n)).toBeGreaterThan(0);
      expect(capShare(r.n)).toBeLessThan(1);
    }
  });

  it('the forge: what a smith makes of a floor\'s material is what the forge\'s own odds say, and never above the purity\'s cap', () => {
    for (const r of floorCeilings(ORDER)) {
      expect(r.forge).toBe(purityCap(r.purity));
      const odds = forgeOdds(townSmithLevel(r.step), r.purity, true); // (a blacksmith of the overworld who has heard of every land below this floor: piece 3 of Phase 2)
      expect(r.townSmith.best).toBe(Math.max(...odds.map((o) => o.tier)));
      expect(r.townSmith.best).toBeLessThanOrEqual(r.forge);
      expect(r.townSmith.usual).toBeLessThanOrEqual(r.townSmith.best);
      // the best smith there can be reaches the cap, always
      expect(forgedBy(SMITHING.top, r.purity)).toEqual({ usual: r.forge, best: r.forge });
    }
  });

  it('on paper: the weapon a life starts with deals what its own numbers say', () => {
    const b = WEAPON_BASES[PLAYER.startWeapon], g = makeGear(0, b.id, 0);
    const hit = b.damage * (1 + (PLAYER.baseCritChance + (b.critBonus ?? 0)) * (PLAYER.critMult - 1));
    expect(paperDps(g)).toBeCloseTo((b.magSize * hit) / (b.magSize / b.fireRate + b.reloadTime), 6);
  });

  it('on paper: a better tier hits harder, passives never make a weapon weaker, and every passive fits its part', () => {
    for (const id of Object.keys(WEAPON_BASES)) {
      let before = 0;
      for (let t = 0; t <= RARITY_MAX; t++) {
        const bare = paperWeapon(id, t, false), full = paperWeapon(id, t, true);
        expect(paperDps(bare)).toBeGreaterThan(before);
        expect(paperDps(full)).toBeGreaterThanOrEqual(paperDps(bare));
        for (const line of Object.values(bare.rolls)) expect(line).toBe(GEAR_TUNING.rollMax);
        // (traitsOf throws out a passive that cannot sit on a part of that tier: none was)
        for (const q of partsOf(full)) { const had = (q.traits ?? []).map((x) => x?.id ?? null); expect(traitsOf(q).map((x) => x?.id ?? null)).toEqual(had); }
        before = paperDps(bare);
      }
    }
    const top = hardestHitter(RARITY_MAX), low = hardestHitter(0);
    expect(top.dps).toBeGreaterThan(low.dps);
    expect(top.dps).toBeGreaterThanOrEqual(top.bare);
    expect(hardestHitter(3, true).baseId in WEAPON_BASES && !!WEAPON_BASES[hardestHitter(3, true).baseId].melee).toBe(true);
    expect(!!WEAPON_BASES[hardestHitter(3, false).baseId].melee).toBe(false);
  });

  it('the slot machine: more gems never buy less, the same dice give the same answer, and nothing is left on the player', () => {
    const w = createWorld(3), p = w.players[0];
    p.heat = { furnace: 0.5 };
    const a = machineReach(p, 2, [0, 2000, 8000], 240, 77), b = machineReach(p, 2, [0, 2000, 8000], 240, 77);
    expect(a).toEqual(b);
    expect(a.map((m) => m.gems)).toEqual([0, 2000, 8000]);
    expect(a[0].pulls).toBe(1); // (with no gems at all: the weapon's free first pull, and no more)
    expect(a[1].pulls).toBeGreaterThan(a[0].pulls);
    expect(a[2].pulls).toBeGreaterThan(a[1].pulls);
    expect(a[2].gain).toBeGreaterThan(a[1].gain);
    expect(a[1].gain).toBeGreaterThanOrEqual(a[0].gain);
    expect(a[2].any).toBeGreaterThanOrEqual(a[1].any);
    for (const m of a) { expect(m.usual).toBeGreaterThanOrEqual(2); expect(m.lucky).toBeGreaterThanOrEqual(m.usual); expect(m.lucky).toBeLessThanOrEqual(RARITY_MAX); }
    expect(p.heat).toEqual({});
    expect(p.offer).toBeNull();
    expect(p.machines).toEqual([]);
    // a weapon that is already the best there is: nothing to buy
    expect(machineReach(p, RARITY_MAX, [5000], 12, 1)[0]).toMatchObject({ pulls: 0, gain: 0, any: 0, usual: RARITY_MAX });
  });

  it('the slot machine: a better weapon costs more to pull, and a worn one less than a whole one', () => {
    for (let t = 1; t <= RARITY_MAX; t++) {
      const a = pullPrice(t - 1), b = pullPrice(t);
      expect(b.pull).toBeGreaterThan(a.pull);
      expect(b.hot).toBeGreaterThan(b.pull);
      expect(b.worn).toBeLessThan(b.pull);
      expect(b.worn).toBeGreaterThan(a.worn);
    }
  });

  it(`the printed list (${DOC}) says what the game does now`, () => {
    const text = theList();
    for (const head of ['## 1. The ceiling of each floor', '## 2. What that is worth in a fight, on paper', '## 3. The slot machine', '## What this list leaves out']) expect(text).toContain(head);
    expect(text).not.toMatch(/NaN|undefined|Infinity/);
    if (process.env.DST_WRITE_LIST) { writeFileSync(DOC, text); return; }
    const printed = existsSync(DOC) ? readFileSync(DOC, 'utf8').replace(/\r\n/g, '\n') : '';
    expect(printed === text, `${DOC} is out of date: the game's numbers have changed since it was printed. Run "npm run list:strongest", read what changed, and commit the new copy.`).toBe(true);
  }, 120_000);
});
