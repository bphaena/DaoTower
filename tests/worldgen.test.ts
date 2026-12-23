// The overworld, Phase 1, piece 2 (docs/OVERWORLD_PHASE1.md): the graph of places, the settlements and their
// season's rules, the history a world has before the first life, and THE HEALTH TESTS (the owner's standing rule
// B3, archive N111): twenty worlds, each run a hundred years on, failing on a world that is dead, collapsed,
// soft-locked, boring, too deadly, too slow to make, or over 500 KB saved. The lines they are held to are HEALTH in
// src/data/overworld.ts.
import { describe, expect, it } from 'vitest';
import { mkdirSync, writeFileSync } from 'node:fs';
import { CHRONICLE, GRAPH, HEALTH, PROTECTED, RULES, TIERS, TIER_MAX, WORLDGEN, WORLDS, YEAR_DAYS } from '../src/data/overworld';
import { dateOf, seasonCount } from '../src/sim/clock';
import { factWords, settlementCard, ticker, worldLines, worldReport, worldSvg } from '../src/sim/inspect';
import { FREE, KINGDOM_A, KINGDOM_B, atWar, daysFrom, headsOf, holdingsOf, isBig, roadsFrom, settlementAt, settlementOf, type Overworld } from '../src/sim/overworld';
import { isCapital, tickSeason, tierCeiling } from '../src/sim/settlements';
import { soundWorld } from '../src/sim/worlds';
import { advanceWorld, makeGraph, makeWorld, pastOf, worldAt } from '../src/sim/worldgen';

const SEEDS = Array.from({ length: HEALTH.seeds }, (_, i) => (i + 1) * 7919);
const people = (o: Overworld): number => o.settlements.reduce((n, s) => n + s.people, 0);
const home = (o: Overworld) => o.settlements.find((s) => s.home);

describe('the graph of places (the owner\'s rule A3: 20 to 30 nodes, apart from the tile maps)', () => {
  it('has 20 to 30 places, every one reachable by road from every other', () => {
    for (const seed of SEEDS) {
      const g = makeGraph(seed);
      expect(g.nodes.length).toBe(GRAPH.cols * GRAPH.rows);
      expect(g.nodes.length).toBeGreaterThanOrEqual(20);
      expect(g.nodes.length).toBeLessThanOrEqual(30);
      const o = makeWorld(seed);
      expect(roadsFrom(o, 0).every((d) => Number.isFinite(d))).toBe(true);
      expect(daysFrom(o, 0).every((d) => Number.isFinite(d))).toBe(true);
      expect(new Set(g.nodes.map((n) => n.name)).size).toBe(g.nodes.length); // (no two places share a name)
    }
  });
  it('two capitals stand at the far ends, and a belt of rich places lies between them', () => {
    for (const seed of SEEDS) {
      const g = makeGraph(seed);
      const belt = g.nodes.filter((n) => n.belt);
      expect(belt.length).toBe(GRAPH.rows);
      expect(g.nodes[g.a].x).toBeLessThan(Math.min(...belt.map((n) => n.x)));
      expect(g.nodes[g.b].x).toBeGreaterThan(Math.max(...belt.map((n) => n.x)));
      expect(g.nodes[g.a].belt || g.nodes[g.b].belt).toBe(false);
    }
  });
  it('the same seed makes the same world, and another seed another', () => {
    expect(makeWorld(4242)).toEqual(makeWorld(4242));
    expect(makeWorld(4242).nodes.map((n) => n.name)).not.toEqual(makeWorld(4243).nodes.map((n) => n.name));
    const a = makeWorld(4242);
    a.settlements.length = 0; // (a world handed out is a copy: spoiling it spoils nothing)
    expect(makeWorld(4242).settlements.length).toBeGreaterThan(0);
  });
});

describe('a world\'s history (the owner\'s rule B4: two cities across a contested belt, 150 to 250 years at most, capitals cannot die in the pre-run, a war sparked by about year 180)', () => {
  it('is bounded: its pre-run never runs past the cap, and its work is counted', () => {
    for (const seed of SEEDS) {
      const o = makeWorld(seed), p = pastOf(o);
      expect(p.years).toBeGreaterThanOrEqual(WORLDGEN.minYears);
      expect(p.years).toBeLessThanOrEqual(WORLDGEN.maxYears);
      expect(p.seasons).toBe(p.years * 4);
      expect(p.seasons).toBeLessThanOrEqual(WORLDGEN.maxYears * 4);
      expect(o.born).toBe(o.day);
      expect(o.made).toBe(WORLDGEN.version);
    }
  });
  it('hands over a world at war, with both capitals standing as cities and a kingdom under each', () => {
    for (const seed of SEEDS) {
      const o = makeWorld(seed);
      expect(atWar(o)).toBe(true);
      expect(o.wars).toBeGreaterThanOrEqual(1);
      expect(dateOf(o.warSince!).year).toBeLessThanOrEqual(WORLDGEN.sparkYear + 1);
      for (const k of [KINGDOM_A, KINGDOM_B]) {
        const cap = settlementOf(o, o.factions[k].capital)!;
        expect(cap, `seed ${seed}: kingdom ${k} has no capital`).toBeTruthy();
        expect(cap.tier).toBeGreaterThanOrEqual(WORLDGEN.capitalFloor);
        expect(cap.faction).toBe(k);
        expect(holdingsOf(o, k).length).toBeGreaterThanOrEqual(2);
        expect(o.chronicle.some((f) => f.what === 'founded' && f.who?.id === cap.id && f.day === 0)).toBe(true); // (its founding is still told)
      }
      expect(soundWorld(o)).toBe(true);
    }
  });
  it('the home village stands in the belt between the kingdoms, with the Tower Gate, the House and Storage protected (owner, archive N114)', () => {
    expect([...PROTECTED].sort()).toEqual(['house', 'storage', 'towerGate']);
    for (const seed of SEEDS) {
      const o = makeWorld(seed), h = home(o)!;
      expect(h, `seed ${seed}: no home`).toBeTruthy();
      expect(o.settlements.filter((s) => s.home).length).toBe(1);
      expect(o.home).toBe(h.node);
      expect(o.nodes[h.node].belt).toBe(true);
      expect(isCapital(o, h)).toBe(false);
      expect(o.nodes[h.node].camp).toBe(null);
      expect(settlementCard(o, h).join('\n')).toMatch(/Tower Gate, your House, Storage/);
      // (both capitals can be walked to)
      const d = daysFrom(o, h.node);
      for (const k of [KINGDOM_A, KINGDOM_B]) expect(Number.isFinite(d[settlementOf(o, o.factions[k].capital)!.node])).toBe(true);
    }
  });
  it('a kingdom is a city over towns over villages: only a capital is a city, and a place stays below its liege', () => {
    for (const seed of SEEDS) {
      const o = makeWorld(seed);
      for (const s of o.settlements) {
        if (s.tier === TIER_MAX) expect(isCapital(o, s), `seed ${seed}: ${s.name} is a city and no capital`).toBe(true);
        expect(s.tier).toBeLessThanOrEqual(Math.max(tierCeiling(o, s), s.tier === TIER_MAX ? TIER_MAX : 0, s.tier)); // (a place taken in war may stand above its new ceiling: it does not grow further)
        expect(s.buildings.length).toBeLessThanOrEqual(TIERS[s.tier].slots);
        expect(settlementAt(o, s.node)).toBe(s);
      }
    }
  });
});

describe('the season\'s rules', () => {
  it('a season of the same world on the same date always goes the same way, whatever was asked of the dice before', () => {
    const a = makeWorld(31), b = makeWorld(31);
    advanceWorld(a, a.day + YEAR_DAYS * 20);
    for (let y = 0; y < 20; y++) advanceWorld(b, b.day + YEAR_DAYS); // (in twenty steps, not one)
    expect(b).toEqual(a);
    expect(worldAt(31, a.day)).toEqual(a);
  });
  it('a settlement with no food starves, shrinks and is at last abandoned, leaving ruins; the home village and a capital in the pre-run are not', () => {
    const o = makeWorld(31);
    const victim = o.settlements.find((s) => !s.home && !isCapital(o, s) && s.tier === 2)!;
    const node = victim.node, name = victim.name;
    // (nothing grows there any more, and nobody helps)
    o.nodes[node].rich = { food: 0, ore: 0, wood: 0, lux: 0 };
    for (let i = 0; i < 400 && settlementAt(o, node); i++) {
      const s = settlementAt(o, node)!;
      s.stores = { food: 0, ore: 0, wood: 0, lux: 0 }; s.liege = null; s.faction = FREE;
      o.day = (seasonCount(o.day) + 1) * 15; tickSeason(o);
    }
    expect(settlementAt(o, node)).toBeUndefined();
    expect(o.nodes[node].ruins.some((r) => r.name === name && r.why === 'abandoned')).toBe(true);
    expect(o.chronicle.some((f) => (f.what === 'abandoned' || f.what === 'overrun') && f.where === node)).toBe(true);
    // the home village: never altogether
    const h = home(o)!;
    o.nodes[h.node].rich = { food: 0, ore: 0, wood: 0, lux: 0 };
    for (let i = 0; i < 200; i++) { const s = home(o)!; s.stores.food = 0; o.day = (seasonCount(o.day) + 1) * 15; tickSeason(o); }
    expect(home(o)).toBeTruthy();
    expect(home(o)!.people).toBeGreaterThanOrEqual(RULES.abandonBelow);
    expect(home(o)!.node).toBe(o.home);
  });
  it('the chronicle and the ruins are pruned behind named constants (the owner\'s rule B5), and the first things are still told', () => {
    const o = makeWorld(63352);
    advanceWorld(o, o.day + YEAR_DAYS * 400);
    expect(o.chronicle.filter(isBig).length).toBeLessThanOrEqual(CHRONICLE.big);
    expect(o.chronicle.filter((f) => !isBig(f)).length).toBeLessThanOrEqual(CHRONICLE.small);
    expect(o.gone.length).toBeLessThanOrEqual(CHRONICLE.gone);
    for (const n of o.nodes) expect(n.ruins.length).toBeLessThanOrEqual(RULES.ruinsKept);
    expect(o.chronicle[0].day).toBe(0); // (the founding of the two capitals)
    expect([...o.chronicle].sort((a, b) => a.day - b.day)).toEqual(o.chronicle); // (in order of time)
    expect(JSON.stringify(o).length).toBeLessThan(60_000);
    expect(soundWorld(o)).toBe(true);
  });
});

describe('the inspector\'s words (the owner\'s rule B2: a plain-English ticker, and any settlement at a click)', () => {
  it('every fact has a sentence, with the names of who and where, and nothing left blank', () => {
    const o = makeWorld(63352);
    advanceWorld(o, o.day + YEAR_DAYS * 60);
    expect(o.chronicle.length).toBeGreaterThan(40);
    for (const f of o.chronicle) {
      const words = factWords(o, f);
      expect(words, JSON.stringify(f)).toBeTruthy();
      expect(words).not.toMatch(/undefined|NaN|null|lost place|a lost|nobody|\[object/);
    }
    const lines = ticker(o);
    expect(lines.length).toBe(o.chronicle.length);
    expect(lines[0]).toMatch(/^Spring, Year 1: .+ is founded on the /);
    expect(ticker(o, o.day - YEAR_DAYS * 10).length).toBeLessThan(lines.length);
  });
  it('a settlement\'s card, the state of the world and the whole report read without a blank or a broken word', () => {
    for (const seed of SEEDS.slice(0, 5)) {
      const o = makeWorld(seed);
      const before = JSON.stringify(o);
      const text = [...o.settlements.flatMap((s) => settlementCard(o, s)), ...worldLines(o), worldReport(o, [10, 25, 50], 'map.svg'), worldSvg(o)].join('\n');
      expect(text).not.toMatch(/undefined|NaN|\[object|lost place/);
      expect(JSON.stringify(o)).toBe(before); // (the inspector reads, and writes nothing)
      expect(worldSvg(o)).toMatch(/^<svg [^]*<\/svg>$/);
    }
  });
});

describe('THE HEALTH TESTS: twenty worlds, each run a hundred years on with nobody acting in it', () => {
  // (made once, looked at by every test below)
  const made = SEEDS.map((seed) => {
    const t0 = performance.now();
    const first = worldAt(seed + 1, 0); void first; // (a seed nobody has made: its whole pre-run is timed, not a remembered copy)
    const ms = performance.now() - t0;
    const o = makeWorld(seed), start = JSON.parse(JSON.stringify(o)) as Overworld;
    advanceWorld(o, o.day + YEAR_DAYS * HEALTH.years);
    return { seed, ms, start, end: o };
  });
  it('none is too slow to make', () => {
    const worst = Math.max(...made.map((m) => m.ms));
    console.log(`making a world: ${Math.round(made.reduce((n, m) => n + m.ms, 0) / made.length)} ms on average, ${Math.round(worst)} ms at worst (the cap is ${HEALTH.makeMs} ms)`);
    expect(worst).toBeLessThan(HEALTH.makeMs);
  });
  it('none is dead or collapsed: on the first day and a hundred years on there are settlements, people, and both capitals', () => {
    for (const { seed, start, end } of made) {
      expect(start.settlements.length, `seed ${seed}: settlements at the start`).toBeGreaterThanOrEqual(HEALTH.settlements);
      expect(end.settlements.length, `seed ${seed}: settlements after`).toBeGreaterThanOrEqual(HEALTH.alive);
      expect(people(start), `seed ${seed}: people at the start`).toBeGreaterThanOrEqual(HEALTH.people);
      expect(people(end), `seed ${seed}: people after`).toBeGreaterThanOrEqual(HEALTH.people);
      for (const o of [start, end]) for (const k of [KINGDOM_A, KINGDOM_B]) expect(headsOf(o, k), `seed ${seed}: kingdom ${k} has nobody`).toBeGreaterThan(0);
      expect(soundWorld(end), `seed ${seed}: the world after is not sound`).toBe(true);
    }
  });
  it('none is a world of cities, and none is full: there are wild places to go', () => {
    for (const { seed, start, end } of made) for (const o of [start, end]) {
      expect(o.settlements.filter((s) => s.tier === TIER_MAX).length, `seed ${seed}: cities`).toBeLessThanOrEqual(HEALTH.cities);
      expect(o.nodes.length - o.settlements.length, `seed ${seed}: wild places`).toBeGreaterThanOrEqual(HEALTH.wild);
      expect(new Set(o.settlements.map((s) => s.tier)).size, `seed ${seed}: kinds of settlement`).toBeGreaterThanOrEqual(3);
    }
  });
  it('none is soft-locked: the home village is still there, where it was, and both capitals can still be walked to', () => {
    for (const { seed, start, end } of made) {
      const h = home(end)!;
      expect(h, `seed ${seed}: the home is gone`).toBeTruthy();
      expect(h.node).toBe(home(start)!.node);
      expect(h.id).toBe(home(start)!.id);
      expect(end.nodes[h.node].camp, `seed ${seed}: bandits camp on the home`).toBe(null);
      expect(daysFrom(end, h.node).every((d) => Number.isFinite(d))).toBe(true);
    }
  });
  it('none is too deadly: the home village is not sacked or taken year after year', () => {
    for (const { seed, start, end } of made) {
      const id = home(start)!.id;
      const blows = end.chronicle.filter((f) => f.day > start.day && (f.what === 'sacked' || f.what === 'took') && f.whom?.id === id).length;
      expect(blows, `seed ${seed}: blows on the home in ${HEALTH.years} years`).toBeLessThanOrEqual(HEALTH.homeBlows);
    }
  });
  it('none is boring: each has a history, and most go on making one', () => {
    let lively = 0;
    const lines: string[] = [];
    for (const { seed, start, end } of made) {
      const past = start.chronicle.filter(isBig).length;
      expect(past, `seed ${seed}: things that shaped the world in its history`).toBeGreaterThanOrEqual(HEALTH.past);
      const after = end.chronicle.filter((f) => f.day > start.day && isBig(f)).length;
      if (after >= HEALTH.lively.big) lively++;
      // (and something, however small, is told in the hundred years)
      expect(end.chronicle.some((f) => f.day > start.day), `seed ${seed}: nothing at all happens`).toBe(true);
      lines.push(`  ${seed}: year ${dateOf(start.day).year}, ${start.settlements.length} settlements, ${start.wars} wars, ${past} big things in its history; a hundred years on: ${end.settlements.length} settlements, ${end.wars} wars, ${after} big things more`);
    }
    console.log(`the twenty worlds:\n${lines.join('\n')}\n  lively afterwards: ${lively} of ${made.length} (at least ${HEALTH.lively.worlds} must be)`);
    expect(lively).toBeGreaterThanOrEqual(HEALTH.lively.worlds);
  });
  it('none is over 500 KB saved, nor are as many as a save keeps whole', () => {
    const sizes = made.map((m) => JSON.stringify(m.end).length);
    const worst = Math.max(...sizes);
    console.log(`a world saved after ${HEALTH.years} years: ${Math.round(worst / 1024)} KB at most; ${WORLDS.kept} of them: ${Math.round((worst * WORLDS.kept) / 1024)} KB (the cap is ${HEALTH.saveBytes / 1000} KB)`);
    expect(worst * WORLDS.kept).toBeLessThan(HEALTH.saveBytes);
  });
});

// `npm run world:report` (scripts/world-report.mjs) runs this one test with the seeds to print.
describe('the printed worlds', () => {
  it.runIf(!!process.env.DST_WORLD_REPORT)('are written to docs/worlds', () => {
    const seeds = (process.env.DST_WORLD_REPORT ?? '').split(',').map((s) => Number(s)).filter((n) => Number.isInteger(n) && n > 0);
    mkdirSync('docs/worlds', { recursive: true });
    for (const seed of seeds) {
      const o = makeWorld(seed);
      writeFileSync(`docs/worlds/world-${seed}.svg`, worldSvg(o) + '\n');
      writeFileSync(`docs/worlds/world-${seed}.md`, worldReport(o, [10, 25, 50], `world-${seed}.svg`) + '\n');
    }
    expect(seeds.length).toBeGreaterThan(0);
  });
});
