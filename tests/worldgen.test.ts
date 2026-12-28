// The overworld, Phase 1, piece 2 (docs/OVERWORLD_PHASE1.md): the graph of places, the settlements and their
// season's rules, the history a world has before the first life, and THE HEALTH TESTS (the owner's standing rule
// B3, archive N111): twenty worlds, each run a hundred years on, failing on a world that is dead, collapsed,
// soft-locked, boring, too deadly, too slow to make, or over 500 KB saved. The lines they are held to are HEALTH in
// src/data/overworld.ts.
import { PEOPLE } from '../src/data/people';
import { describe, expect, it } from 'vitest';
import { mkdirSync, writeFileSync } from 'node:fs';
import { CHRONICLE, EPITHET, GRAPH, HEALTH, LANDMARKS, NAMES, PROTECTED, RULES, TIERS, TIER_MAX, WORLDGEN, WORLDS, YEAR_DAYS } from '../src/data/overworld';
import { SAVE } from '../src/data/balance';
import { dateOf, seasonCount } from '../src/sim/clock';
import { migrate } from '../src/sim/save';
import { epithetOf, factWords, ruinsWords, settlementCard, storyOf, tensionWords, ticker, towerWords, whyWords, worldLines, worldReport, worldSvg } from '../src/sim/inspect';
import { FREE, KINGDOM_A, KINGDOM_B, atWar, daysFrom, feudOf, headsOf, holdingsOf, isBig, kingdomsOf, roadsFrom, roadsOf, settlementAt, settlementOf, towerOf, warsOn, type Fact, type Overworld } from '../src/sim/overworld';
import { blighted, borders, isCapital, lure, tensionParts, tierCeiling, warName, withinReach } from '../src/sim/settlements';
import { restRoads } from '../src/sim/parties';
import { tickSeason } from '../src/sim/seasons';
import { marketReport } from '../src/sim/pricewords';
import { soundWorld } from '../src/sim/worlds';
import { advanceWorld, homeChoices, homeScore, makeGraph, makeWorld, pastOf, weakCut, worldAt } from '../src/sim/worldgen';

const SEEDS = Array.from({ length: HEALTH.seeds }, (_, i) => (i + 1) * 7919);
const people = (o: Overworld): number => o.settlements.reduce((n, s) => n + s.people, 0);
const home = (o: Overworld) => o.settlements.find((s) => s.home);
/**
 * The twenty worlds, each run a hundred years on with nobody acting in it: made once, the first time a test asks.
 * `told` is everything the chronicle said in those years, small things too (gathered year by year, before they are
 * pruned), and `mid` is the world's size saved at fifty years: lived in, and at rest on the shelf (its roads empty).
 */
type Run = { seed: number; ms: number; start: Overworld; end: Overworld; told: Fact[]; mid: [number, number] };
/** A world's size saved: as it is lived in, and at rest on the shelf. (The world itself is left as it is.) */
function sizes(o: Overworld): [number, number] {
  const text = JSON.stringify(o), copy = JSON.parse(text) as Overworld;
  restRoads(copy);
  return [text.length, JSON.stringify(copy).length];
}
/** A whole save's worlds: the one lived in, and the others it keeps whole, at rest. */
const saved = (lived: number, rested: number): number => lived + rested * (WORLDS.kept - 1);
let theRuns: Run[] | null = null;
function runs(): Run[] {
  return (theRuns ??= SEEDS.map((seed) => {
    const t0 = performance.now();
    const first = worldAt(seed + 1, 0); void first; // (a seed nobody has made: its whole pre-run is timed, not a remembered copy)
    const ms = performance.now() - t0;
    const o = makeWorld(seed), start = JSON.parse(JSON.stringify(o)) as Overworld, told: Fact[] = [];
    let mid: [number, number] = [0, 0];
    for (let y = 1; y <= HEALTH.years; y++) {
      const from = o.day;
      advanceWorld(o, start.day + YEAR_DAYS * y);
      told.push(...o.chronicle.filter((f) => f.day > from));
      if (y === 50) mid = sizes(o);
    }
    return { seed, ms, start, end: o, told, mid };
  }));
}
const BATTLES = new Set(['raided', 'struck', 'sacked', 'took', 'held']);
/** Places that stand empty with the ruins of a place that was abandoned (not sacked and lived in still). */
const emptyRuins = (o: Overworld) => o.nodes.filter((n) => !settlementAt(o, n.id) && n.ruins.some((r) => r.why === 'abandoned'));

describe('the graph of places (the owner\'s rule A3, apart from the tile maps; about 42 to 48 of them: archive N124)', () => {
  it('no group of places hangs from the rest of the map by one road or one place: every side has several ways into the belt (owner, archive N124)', () => {
    for (const seed of [...SEEDS, 1739456708]) {
      const g = makeGraph(seed), tower = g.nodes.findIndex((n) => n.mark?.kind === 'tower');
      const key = new Set<number>([g.a, g.b, tower, ...g.nodes.filter((n) => n.belt).map((n) => n.id)]);
      expect(weakCut(g.nodes.length, g.edges, GRAPH.bridgeSide, key), `seed ${seed}: a chokepoint`).toBe(null);
      // (so no capital, belt place or the Tower's ground lies at the end of a single road)
      for (const id of key) expect(g.edges.filter((e) => e.a === id || e.b === id).length, `seed ${seed}: place ${id}`).toBeGreaterThanOrEqual(2);
      // and with any one place gone (but a capital itself), each capital still has a road to the Tower and to the other
      for (let gone = 0; gone < g.nodes.length; gone++) {
        if (gone === g.a || gone === g.b || gone === tower) continue;
        const seen = new Set<number>([g.a]), list = [g.a];
        for (let i = 0; i < list.length; i++) for (const e of g.edges) { const to = e.a === list[i] ? e.b : e.b === list[i] ? e.a : -1; if (to >= 0 && to !== gone && !seen.has(to)) { seen.add(to); list.push(to); } }
        expect(seen.has(g.b) && seen.has(tower), `seed ${seed}: with place ${gone} closed`).toBe(true);
      }
    }
  });
  it('has 42 to 48 places, every one reachable by road from every other', () => {
    for (const seed of SEEDS) {
      const g = makeGraph(seed);
      expect(g.nodes.length).toBe(GRAPH.cols * GRAPH.rows);
      expect(g.nodes.length).toBeGreaterThanOrEqual(42);
      expect(g.nodes.length).toBeLessThanOrEqual(48);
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
      expect(dateOf(warsOn(o)[0].warSince!).year).toBeLessThanOrEqual(WORLDGEN.sparkYear + 1);
      // (the owner's rule B4: a world is handed over with its two seed kingdoms, and how they stand is its one feud)
      expect(kingdomsOf(o)).toEqual([KINGDOM_A, KINGDOM_B]);
      expect(o.feuds.map((f) => [f.a, f.b])).toEqual([[KINGDOM_A, KINGDOM_B]]);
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
  it('the home village is the settlement most out of the way (owner, archive N117: "in the boonies"), with the House and Storage protected (N114); the Tower is a place of its own (N120)', () => {
    expect([...PROTECTED].sort()).toEqual(['house', 'storage', 'towerGate']);
    for (const seed of SEEDS) {
      const o = makeWorld(seed), h = home(o)!;
      expect(h, `seed ${seed}: no home`).toBeTruthy();
      expect(o.settlements.filter((s) => s.home).length).toBe(1);
      expect(o.home).toBe(h.node);
      // (no other place that could be home is more out of the way, and it is no town's worth of trouble: small, or at least no city)
      for (const s of homeChoices(o)) expect(homeScore(o, s), `seed ${seed}: ${s.name} is more out of the way than ${h.name}`).toBeLessThanOrEqual(homeScore(o, h));
      // (and never at the Tower's foot, where its tides break: added with Phase 2, when a world first chose such a home)
      expect(roadsFrom(o, towerOf(o))[h.node], `seed ${seed}: the home lies at the Tower's foot`).toBeGreaterThanOrEqual(WORLDGEN.home.fromTower);
      expect(h.tier).toBeLessThanOrEqual(3);
      expect(isCapital(o, h)).toBe(false);
      expect(o.nodes[h.node].camp).toBe(null);
      expect(settlementCard(o, h).join('\n')).toMatch(/Protected here, whatever happens: your House, Storage\.\nThe Tower stands on the .+: \d+ roads? and [\d.]+ days? from here/);
      expect(h.node).not.toBe(towerOf(o));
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
    // (60,000 until Phase 2: a world then kept each place's books and last season's trade, about 6 KB. Since Phase 3 a
    // world being lived in also holds a season's parties on its roads, about 20 KB; a world on the shelf rests with its
    // roads empty, and what each place has heard of the others' prices is the 5 KB it has grown by)
    // (Since Phase 4 a world holds its people too, held to a line of their own, PEOPLE.lines.bytes: the old lines are for the rest of it)
    const cast = JSON.stringify(o.cast).length;
    expect(cast).toBeLessThan(PEOPLE.lines.bytes);
    expect(JSON.stringify(o).length - cast).toBeLessThan(100_000);
    expect(JSON.stringify(o).length).toBeLessThan(HEALTH.worldBytes);
    restRoads(o);
    expect(o.parties).toBeUndefined();
    expect(JSON.stringify(o).length - cast).toBeLessThan(75_000);
    expect(soundWorld(o)).toBe(true);
  });
});

describe('why things happen (owner, archive N117 and N118: "zero on WHY those things happened"; "What is the tension % even based on? A dice roll?")', () => {
  /** Every fact of some worlds over a hundred years, season by season (the chronicle forgets, so they are gathered as they are written). */
  const lived = SEEDS.slice(0, 6).map((seed) => {
    const o = makeWorld(seed), facts = [...o.chronicle], end = o.day + YEAR_DAYS * 100;
    let last = o.day;
    while (o.day < end) { advanceWorld(o, o.day + 15); facts.push(...o.chronicle.filter((f) => f.day > last)); last = o.day; }
    return { seed, o, facts };
  });
  it('everything that shapes the world is written down with its reason, and the reason has words', () => {
    const must = ['founded', 'shrank', 'abandoned', 'war', 'truce', 'struck', 'sacked', 'took', 'raided', 'broke', 'swore', 'famine', 'camp', 'overrun'];
    const seen = new Set<string>();
    for (const { seed, o, facts } of lived) {
      for (const f of facts) {
        if (!must.includes(f.what) || (f.what === 'founded' && f.whom === null)) continue; // (the first two cities and a home founded by the world's maker have no reason)
        expect(f.why, `seed ${seed}: no reason for ${JSON.stringify(f)}`).toBeTruthy();
        const words = whyWords(o, f);
        expect(words, JSON.stringify(f)).toBeTruthy();
        expect(words).not.toMatch(/undefined|NaN|null|\[object|\?/);
        seen.add(f.what);
      }
    }
    // (a famine is not among these since Phase 2: the roads' trade feeds a hungry place, and six worlds see about one in a hundred years. One is made, and told with its reason, in tests/economy.test.ts)
    for (const what of ['founded', 'war', 'truce', 'took', 'struck', 'raided', 'camp']) expect(seen.has(what), `no ${what} in six worlds`).toBe(true);
  });
  it('tension is no die: it is the sum of its named causes, and a war is told with the share of each', () => {
    for (const { seed, facts } of lived) {
      for (const f of facts.filter((x) => x.what === 'war' && x.why)) {
        const parts = f.why!.parts!;
        expect(parts.length, `seed ${seed}`).toBeGreaterThan(0);
        expect(parts.reduce((n, p) => n + p[1], 0)).toBeGreaterThan(85); // (shares in percent; causes under 5% are not told)
        expect(parts.reduce((n, p) => n + p[1], 0)).toBeLessThan(105);
        for (let i = 1; i < parts.length; i++) expect(parts[i - 1][1]).toBeGreaterThanOrEqual(parts[i][1]);
        expect(f.why!.k).toBe(parts[0][0]);
      }
    }
    // a world at peace: its tension is what its causes have added, and it rises by exactly their sum each season
    const o = makeWorld(63352);
    for (let i = 0; i < 400 && atWar(o); i++) advanceWorld(o, o.day + 15);
    expect(atWar(o)).toBe(false);
    advanceWorld(o, o.day + 15 * 4);
    if (!atWar(o)) {
      // (every two kingdoms that stand have a feud of their own, and each one's tension is the sum of its own causes)
      expect(o.feuds.length).toBe((kingdomsOf(o).length * (kingdomsOf(o).length - 1)) / 2);
      for (const f of o.feuds) {
        const sum = Object.values(f.grudge!).reduce((n: number, v) => n + (v ?? 0), 0);
        expect(Math.abs(sum - f.tension)).toBeLessThan(0.005);
        const before = f.tension, rise = tensionParts(o, f).reduce((n, p) => n + p[1], 0);
        expect(rise).toBeGreaterThan(0);
        const copy = JSON.parse(JSON.stringify(o)) as Overworld;
        advanceWorld(copy, copy.day + 15);
        // (the causes are counted after the season's other rules, so the rise is that of the world as it then stands)
        const then = feudOf(copy, f.a, f.b);
        if (then && then.warSince === null) expect(then.tension - before).toBeGreaterThan(0);
        expect(tensionWords(o, f)).toMatch(/no dice/);
        expect(tensionWords(o, f)).not.toMatch(/undefined|NaN|lost place/);
      }
    }
  });
  it('one attack does not fell a Town Hall: it falls at the third blow within five years, and is raised again (owner, archive N117)', () => {
    expect(RULES.war.blows).toBe(3);
    expect(RULES.war.blowYears).toBe(5);
    let falls = 0, struck = 0;
    for (const { seed, o, facts } of lived) {
      // (the chronicle of the years before the first life has forgotten its oldest things: a fall is looked at only if the years that count before it are all still told)
      const whole = Math.min(...facts.filter((f) => isBig(f) && f.what !== 'founded' && f.what !== 'home').map((f) => f.day)) + RULES.war.blowYears * YEAR_DAYS;
      for (const f of facts) {
        if (f.what === 'struck') { struck++; expect(f.n).toBeLessThan(RULES.war.blows); }
        if (f.what !== 'sacked' || f.day < whole) continue;
        falls++;
        // (the two blows before it, on the same place, within the years that count)
        const before = facts.filter((x) => x.what === 'struck' && x.whom?.id === f.whom?.id && x.day <= f.day && x.day > f.day - RULES.war.blowYears * YEAR_DAYS); // (two armies may reach it in one summer)
        expect(before.length, `seed ${seed}: a Town Hall fell with ${before.length} blows before it`).toBeGreaterThanOrEqual(RULES.war.blows - 1);
      }
      for (const s of o.settlements) {
        expect((s.blows ?? []).length).toBeLessThan(RULES.war.blows);
        for (const day of s.blows ?? []) expect(day).toBeGreaterThan(o.day - RULES.war.blowYears * YEAR_DAYS);
      }
    }
    expect(struck).toBeGreaterThan(0);
    expect(falls).toBeLessThan(struck);
  });
  it('an army picks its target for a reason: to win back a lost place first, then to finish one it has struck', () => {
    const o = makeWorld(63352);
    const a = settlementOf(o, o.factions[KINGDOM_A].capital)!, d = holdingsOf(o, KINGDOM_B).find((s) => !isCapital(o, s))!;
    delete d.lost; delete d.blows;
    const plain = lure(o, a, d);
    expect(['rich', 'weak', 'reach']).toContain(plain.k);
    d.blows = [o.day - 30];
    expect(lure(o, a, d)).toEqual({ k: 'finish', weight: RULES.war.lure.finish });
    d.lost = { from: KINGDOM_A, day: o.day - 300 };
    expect(lure(o, a, d)).toEqual({ k: 'back', weight: RULES.war.lure.back });
    expect(lure(o, a, d).weight).toBeGreaterThan(plain.weight);
  });
  it('what the past left on a place is told once, with who and why; and a settlement has a story', () => {
    const words = ruinsWords([
      { name: 'Dragon Well', day: YEAR_DAYS * 93 + 20, why: 'sacked', by: 'Moon Watch' },
      { name: 'Dragon Well', day: YEAR_DAYS * 118 + 20, why: 'sacked', by: 'Moon Watch' },
      { name: 'Old Ford', day: YEAR_DAYS * 40, why: 'abandoned', cause: 'drought' },
    ], 'Dragon Well');
    expect(words).toEqual(['the ruins of Old Ford, emptied by the drought in Year 41', 'its Town Hall has been burnt to the ground twice, in Year 94 by Moon Watch and in Year 119 by Moon Watch']);
    const o = makeWorld(63352);
    const told = o.settlements.filter((s) => storyOf(o, s).length > 0);
    expect(told.length).toBeGreaterThan(o.settlements.length / 2);
    for (const s of told) for (const line of storyOf(o, s)) expect(line).toMatch(/^Year \d+: /);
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
      const text = [...o.settlements.flatMap((s) => settlementCard(o, s)), ...worldLines(o), worldReport(o, [10, 25, 50], 'map.svg'), marketReport(o, [10]), worldSvg(o)].join('\n');
      expect(text).not.toMatch(/undefined|NaN|\[object|lost place/);
      expect(JSON.stringify(o)).toBe(before); // (the inspector reads, and writes nothing)
      expect(worldSvg(o)).toMatch(/^<svg [^]*<\/svg>$/);
    }
  });
});

describe('THE HEALTH TESTS: twenty worlds, each run a hundred years on with nobody acting in it', () => {
  const made = runs();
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
      // (on the first day both seed kingdoms stand: the owner's rule B4. A hundred years on a kingdom may have fallen
      // and others risen: owner, archive N124. But a kingdom stands, and every one that stands has people and a capital)
      for (const k of [KINGDOM_A, KINGDOM_B]) expect(headsOf(start, k), `seed ${seed}: kingdom ${k} has nobody`).toBeGreaterThan(0);
      expect(kingdomsOf(end).length, `seed ${seed}: no kingdom stands`).toBeGreaterThanOrEqual(1);
      expect(kingdomsOf(end).length).toBeLessThanOrEqual(RULES.realms.most);
      for (const k of kingdomsOf(end)) { expect(headsOf(end, k), `seed ${seed}: kingdom ${k} has nobody`).toBeGreaterThan(0); expect(settlementOf(end, end.factions[k].capital)?.faction).toBe(k); }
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
      const blows = end.chronicle.filter((f) => f.day > start.day && (f.what === 'struck' || f.what === 'sacked' || f.what === 'took') && f.whom?.id === id).length;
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
  it('none is over the save\'s lines: a world lived in, a whole save, and the time it takes to read one', () => {
    const all = made.map((m) => sizes(m.end));
    const lived = Math.max(...all.map((s) => s[0])), rested = Math.max(...all.map((s) => s[1]));
    console.log(`a world saved after ${HEALTH.years} years: ${Math.round(lived / 1024)} KB at most while it is lived in, ${Math.round(rested / 1024)} KB at rest on the shelf; one lived in and ${WORLDS.kept - 1} at rest: ${Math.round(saved(lived, rested) / 1024)} KB (the lines: ${HEALTH.worldBytes / 1000} KB a world lived in, ${HEALTH.saveBytes / 1000} KB a whole save)`);
    expect(saved(lived, rested)).toBeLessThan(HEALTH.saveBytes);
    expect(lived).toBeLessThan(HEALTH.worldBytes);
    // (read and cleaned: the largest of them, as a save holds it; the best of three, so a busy machine does not fail it)
    const big = made.reduce((a, b) => (sizes(a.end)[0] >= sizes(b.end)[0] ? a : b)).end;
    const text = JSON.stringify({ version: SAVE.version, records: [], vault: [], worlds: [big], run: null });
    let best = Infinity;
    for (let i = 0; i < 3; i++) { const t0 = performance.now(); expect(migrate(JSON.parse(text))).toBeTruthy(); best = Math.min(best, performance.now() - t0); }
    console.log(`a save of ${Math.round(text.length / 1024)} KB read and cleaned in ${best.toFixed(1)} ms (the line is ${HEALTH.saveReadMs})`);
    expect(best).toBeLessThan(HEALTH.saveReadMs);
  });
  // ---- the owner's brief of 2026-12-23 (archive N119, B4)
  it('none is a phony war: the kingdoms always meet somewhere, and every war has a battle (owner, archive N119)', () => {
    let wars = 0, fought = 0;
    for (const { seed, start, end, told } of made) {
      // (on the first day the two seed kingdoms meet. A hundred years on, with up to four kingdoms, not every two need
      // touch, and one beaten back to its far corner may touch nobody: but where two or more stand, some two meet)
      for (const o of [start, end]) {
        // ("meet": their places touch, lie near each other or share the belt; or nothing but free settlements stands
        // between them, which an army marches past when it has nobody else in reach. About one world in fifty is
        // handed over like that, with a band of free towns between its kingdoms: the war below still has its battles)
        const meet = o.feuds.some((f) => { const b = borders(o, f.a, f.b); return b.contact + b.near + b.belt > 0; });
        const past = o.feuds.some((f) => holdingsOf(o, f.a).some((s) => withinReach(o, s, RULES.war.farReach, (n) => n.faction === f.b, true).length > 0));
        if (kingdomsOf(o).length > 1) expect(meet || past, `seed ${seed}: no two kingdoms meet, and none can march to another`).toBe(true);
      }
      // the war it was handed over in has had its battles
      expect(start.chronicle.some((f) => f.day >= warsOn(start)[0].warSince! && BATTLES.has(f.what)), `seed ${seed}: the war on the first day has had no battle`).toBe(true);
      // nearly every war of the hundred years that lasted a summer has one (with three or four kingdoms, two at war may have no road to each other)
      for (const w of told.filter((f) => f.what === 'war')) {
        const pair = [w.who!.id, w.whom!.id];
        const over = told.find((f) => f.day > w.day && ((f.what === 'truce' && pair.includes(f.who!.id) && pair.includes(f.whom!.id)) || (f.what === 'fell' && pair.includes(f.who!.id))))?.day ?? end.day;
        if (over - w.day < YEAR_DAYS) continue;
        wars++;
        if (told.some((f) => f.day >= w.day && f.day <= over && BATTLES.has(f.what))) fought++;
      }
    }
    console.log(`the wars of the hundred years that lasted a summer: ${wars}, with a battle: ${fought}`);
    expect(fought / Math.max(1, wars)).toBeGreaterThanOrEqual(HEALTH.battleWars);
  });
  it('the first day has its hooks: bandits on a road somewhere, an ancient ruin, and in most worlds the ruins of a place that was abandoned', () => {
    let withRuins = 0;
    for (const { seed, start } of made) {
      expect(start.nodes.filter((n) => n.camp).length, `seed ${seed}: no bandits on the first day`).toBeGreaterThanOrEqual(HEALTH.camps);
      expect(start.nodes.some((n) => n.mark?.kind === 'temple' && !settlementAt(start, n.id)), `seed ${seed}: no ancient ruin`).toBe(true);
      if (emptyRuins(start).length) withRuins++;
    }
    console.log(`on the first day: ${made.reduce((n, m) => n + m.start.nodes.filter((x) => x.camp).length, 0)} bandit camps in the twenty worlds, ${made.reduce((n, m) => n + m.start.nodes.filter((x) => x.camp?.name).length, 0)} of them strongholds; ${withRuins} worlds with the ruins of an abandoned place still empty (at least ${HEALTH.ruinWorlds} must have)`);
    expect(withRuins).toBeGreaterThanOrEqual(HEALTH.ruinWorlds);
  });
  it('defences are told, and help comes: in every world a place throws an army back, and in most a relief army wins the day', () => {
    let relieved = 0;
    for (const { seed, told } of made) {
      if (!told.some((f) => BATTLES.has(f.what))) continue; // (a kingdom fell, and there was no more war)
      expect(told.some((f) => f.what === 'held'), `seed ${seed}: no defence ever held`).toBe(true);
      if (told.some((f) => f.what === 'held' && f.why?.k === 'relief')) relieved++;
    }
    console.log(`relief armies won in ${relieved} of ${made.length} worlds (at least ${HEALTH.reliefWorlds} must)`);
    expect(relieved).toBeGreaterThanOrEqual(HEALTH.reliefWorlds);
  });
  it('none falls asleep: no stretch of thirty years passes with nothing that shaped the world, and at fifty years it is still small to save', () => {
    let longest = 0;
    for (const { seed, start, end, told, mid } of made) {
      let last = start.day, gap = 0;
      for (const f of told) if (isBig(f)) { gap = Math.max(gap, f.day - last); last = f.day; }
      gap = Math.max(gap, end.day - last);
      longest = Math.max(longest, gap);
      expect(gap / YEAR_DAYS, `seed ${seed}: years with nothing that shaped the world`).toBeLessThan(HEALTH.quietYears);
      expect(told.filter((f) => f.day <= start.day + 50 * YEAR_DAYS && isBig(f)).length, `seed ${seed}: the first fifty years`).toBeGreaterThanOrEqual(HEALTH.lively.big);
      expect(saved(mid[0], mid[1]), `seed ${seed}: saved at fifty years`).toBeLessThan(HEALTH.saveBytes);
    }
    console.log(`the longest stretch with nothing that shaped a world: ${Math.round(longest / YEAR_DAYS)} years (the line is ${HEALTH.quietYears})`);
  });
});

describe('substance (owner, archive N119): landmarks, names, what is built, two ways to revolt, relief, lairs and rare events', () => {
  it('every world has its landmarks: a spirit vein in the belt, a monsters\' deep, an ancient temple, one or two sects, on ground of their kind', () => {
    let all = 0, suited = 0;
    for (const seed of SEEDS) {
      const o = makeWorld(seed), marks = o.nodes.filter((n) => n.mark);
      const of = (k: string) => marks.filter((n) => n.mark!.kind === k);
      expect(of('vein').length).toBe(1);
      expect(of('vein')[0].belt).toBe(true);
      expect(of('deep').length).toBe(1);
      expect(of('temple').length).toBe(1);
      expect(of('sect').length).toBeGreaterThanOrEqual(GRAPH.marks.sects[0]);
      expect(of('sect').length).toBeLessThanOrEqual(GRAPH.marks.sects[1]);
      const places = marks.filter((n) => n.mark!.kind !== 'sect' && n.mark!.kind !== 'tower').length;
      expect(places).toBeGreaterThanOrEqual(3);
      expect(places).toBeLessThanOrEqual(5);
      expect(new Set(marks.map((n) => n.mark!.name)).size).toBe(marks.length); // (no two share a name)
      for (const n of marks) {
        if (n.mark!.kind === 'sect' || n.mark!.kind === 'tower') expect(n.camp).toBe(null);
        if (!LANDMARKS[n.mark!.kind].settled) expect(settlementAt(o, n.id), `seed ${seed}: somebody lives on ${n.mark!.name}`).toBeUndefined();
        if (n.mark!.kind === 'tower') continue; // (the Tower stands where it stands, on whatever ground is there)
        all++; if (LANDMARKS[n.mark!.kind].grounds.includes(n.ground)) suited++; // (on ground of its kind where the map has any free)
        // (nobody settles a deep, a temple or a sect's ground, and no bandit camps on a sect's)
        if (!LANDMARKS[n.mark!.kind].settled) expect(settlementAt(o, n.id), `seed ${seed}: somebody lives on ${n.mark!.name}`).toBeUndefined();
      }
      // the vein is told where it matters: in the state of the world, and (when it weighed) in the war's causes
      expect(worldLines(o).join('\n')).toContain(of('vein')[0].mark!.name);
    }
    expect(suited).toBeGreaterThanOrEqual(all * 0.8);
  });
  it('a grand name is a capital\'s: no village is a Court, a Pavilion, a Citadel or a Palace, and no two places share a name', () => {
    const grand = new RegExp(` (${NAMES.grand.join('|')})$`);
    for (const { seed, start, end } of runs()) for (const o of [start, end]) {
      for (const s of o.settlements) {
        const seat = o.chronicle.some((f) => f.what === 'founded' && f.day === 0 && f.who?.id === s.id); // (one of the two first cities)
        expect(grand.test(s.name), `seed ${seed}: ${s.name}`).toBe(seat);
      }
      expect(new Set(o.settlements.map((s) => s.name)).size).toBe(o.settlements.length);
    }
    for (const last of NAMES.last) expect(NAMES.grand).not.toContain(last);
  });
  it('no place builds the same thing over and over, and what it builds suits its ground and its place', () => {
    let ridges = 0, mines = 0, forests = 0, mills = 0;
    for (const { seed, start, end } of runs()) for (const o of [start, end]) for (const s of o.settlements) {
      const most = isCapital(o, s) || s.tier === TIER_MAX ? RULES.mostAlikeCity : RULES.mostAlike;
      for (const b of new Set(s.buildings)) expect(s.buildings.filter((x) => x === b).length, `seed ${seed}: ${s.name} has too many of ${b}`).toBeLessThanOrEqual(most);
      if (s.buildings.length < 4) continue;
      const ground = o.nodes[s.node].ground;
      if (ground === 'ridge') { ridges++; if (s.buildings.includes('mine')) mines++; }
      if (ground === 'forest') { forests++; if (s.buildings.includes('sawmill')) mills++; }
      // a town or a city has what a town has
      if (s.tier >= 3 && s.buildings.length >= 8) for (const b of ['market', 'wall', 'barracks', 'granary'] as const) expect(s.buildings, `seed ${seed}: ${s.name}, a ${TIERS[s.tier].name}, has no ${b}`).toContain(b);
    }
    console.log(`of ${ridges} places on a ridge with four buildings ${mines} have a mine; of ${forests} in a forest ${mills} have a sawmill`);
    expect(mines).toBeGreaterThanOrEqual(ridges * 0.9);
    expect(mills).toBeGreaterThanOrEqual(forests * 0.9);
  });
  it('a revolt goes one of two ways: independence, sworn to nobody for five to ten years; or a defection, told in one line with its reason', () => {
    let broke = 0, defected = 0;
    for (const { seed, told, end: o } of runs()) {
      for (const f of told) {
        if (f.what === 'broke') {
          broke++;
          // it swears to nobody within the shortest cooldown
          const again = told.find((x) => x.day > f.day && x.what === 'swore' && x.who?.id === f.who!.id);
          if (again) expect((again.day - f.day) / YEAR_DAYS, `seed ${seed}: a place that broke away swore again at once`).toBeGreaterThanOrEqual(RULES.free.years[0] - 0.5);
          // and it does not break away and defect in one breath
          expect(told.some((x) => x.day === f.day && x.what === 'defected' && x.who?.id === f.who!.id)).toBe(false);
        }
        if (f.what === 'defected') {
          defected++;
          expect(f.why, `seed ${seed}: a defection with no reason`).toBeTruthy();
          const line = factWords(o, f);
          expect(whyWords(o, f).length, `seed ${seed}: ${line}`).toBeGreaterThan(10);
          expect(line).not.toMatch(/undefined|NaN/);
          // (told with both kingdoms' names, for as long as the world still speaks of both)
          if (o.chronicle.includes(f)) { expect(line).toMatch(/ defects from the [\w ]+ to the [\w ]+, under the wing of /); expect(line).not.toMatch(/its lords|their rivals/); }
        }
      }
    }
    console.log(`in the twenty worlds' hundred years: ${broke} places broke away to stand alone, ${defected} went over to the other kingdom`);
    expect(broke).toBeGreaterThan(0);
    expect(defected).toBeGreaterThan(0);
  });
  it('a place that breaks away is free for years: it will not swear to the great town beside it until then', () => {
    const o = makeWorld(SEEDS[0]);
    const s = o.settlements.filter((x) => !isCapital(o, x) && !x.home && x.faction !== FREE && settlementOf(o, x.liege) !== undefined).sort((a, b) => a.people - b.people)[0];
    const lord = settlementOf(o, s.liege)!;
    s.faction = FREE; s.liege = null; s.freeUntil = o.day + 6 * YEAR_DAYS;
    for (const v of o.settlements) if (v.liege === s.id) v.liege = lord.id;
    const day = o.day;
    for (let i = 1; i <= 20 && o.settlements.includes(s) && s.faction === FREE; i++) advanceWorld(o, day + (i * YEAR_DAYS) / 4); // (five years, a season at a time)
    // (unless an army took it: that is not swearing)
    if (o.settlements.includes(s) && !o.chronicle.some((f) => f.day > day && f.what === 'took' && f.whom?.id === s.id)) expect(s.faction).toBe(FREE);
    expect(o.chronicle.some((f) => f.day > day && f.what === 'swore' && f.who?.id === s.id)).toBe(false);
  });
  it('ruins linger: nobody settles an abandoned place for five to fifteen years, and bandits like them', () => {
    let seen = 0;
    for (const { seed, start, told } of runs()) {
      const names = new Map(start.nodes.map((n) => [n.id, n.name]));
      for (const f of told) {
        if ((f.what !== 'abandoned' && f.what !== 'overrun') || f.where === null) continue;
        seen++;
        const next = told.find((x) => x.day > f.day && x.what === 'founded' && x.where === f.where);
        if (next) expect((next.day - f.day) / YEAR_DAYS, `seed ${seed}: ${names.get(f.where)} was settled again at once`).toBeGreaterThanOrEqual(RULES.ruin.years[0] - 0.5);
      }
      for (const n of start.nodes) if (n.quiet !== undefined) expect(n.quiet).toBeGreaterThan(start.day); // (a cooldown that is over is tidied away)
    }
    expect(seen).toBeGreaterThan(0);
    expect(RULES.ruin.years[0]).toBeGreaterThanOrEqual(5);
    expect(RULES.ruin.years[1]).toBeLessThanOrEqual(15);
    expect(RULES.ruin.camp).toBeGreaterThan(1);
  });
  it('a camp that lasts becomes a stronghold with a name, and rugged ground is hard to clear', () => {
    let holds = 0, rugged = 0, open = 0;
    for (const { seed, start, told } of runs()) {
      for (const n of start.nodes) {
        if (!n.camp?.name) continue;
        holds++;
        expect(n.camp.name).toMatch(/^[A-Z][a-z]+ [A-Z][a-z]+ [A-Z][a-z]+$/); // ("Black Fang Lair")
        expect(start.day - n.camp.since, `seed ${seed}: ${n.camp.name} is too young`).toBeGreaterThanOrEqual(RULES.lair.holdYears * YEAR_DAYS);
        if ((RULES.rugged as readonly string[]).includes(n.ground)) rugged++; else open++;
      }
      const o = makeWorld(seed);
      for (const f of told) if (f.what === 'stronghold') { expect(f.why?.name).toBeTruthy(); expect(factWords(o, f)).toContain(f.why!.name!); }
      expect(new Set(start.nodes.filter((n) => n.camp?.name).map((n) => n.camp!.name)).size).toBe(start.nodes.filter((n) => n.camp?.name).length);
    }
    console.log(`strongholds on the first day of the twenty worlds: ${holds} (${rugged} in passes, marshes and forests, ${open} elsewhere)`);
    expect(holds).toBeGreaterThanOrEqual(SEEDS.length); // (a stronghold a world, taken together)
    expect(RULES.lair.clear).toBeGreaterThan(1);
    expect(RULES.lair.holdClear).toBeGreaterThan(1);
  });
  it('a relief army is told, with who sent it; a place left alone when it was stormed does not forget', () => {
    let relief = 0, walls = 0, alone = 0;
    for (const { seed, told } of runs()) {
      const o = makeWorld(seed);
      for (const f of told) {
        if (f.what === 'held') {
          const line = factWords(o, f);
          expect(line).not.toMatch(/undefined|NaN/);
          if (f.why?.k === 'relief') { relief++; expect(f.why.s).toBeDefined(); expect(isBig(f)).toBe(true); expect(line).toMatch(/^Soldiers of .+ march to the relief of .+ and throw back the army of /); }
          else { expect(isBig(f)).toBe(false); if (f.why?.k === 'walls') { walls++; expect(line).toMatch(/^The walls of .+ hold off the assault of /); } }
        }
        if ((f.what === 'struck' || f.what === 'sacked' || f.what === 'took') && f.why?.alone) { alone++; expect(whyWords(o, f)).toContain('No help came from its liege.'); }
      }
    }
    console.log(`in the twenty worlds' hundred years: ${relief} reliefs that won, ${walls} assaults held off by walls, ${alone} places stormed with no help`);
    expect(relief).toBeGreaterThan(20);
    expect(walls).toBeGreaterThan(20);
    expect(alone).toBeGreaterThan(0);
    expect(RULES.loyalty.alone).toBeGreaterThan(0);
  });
  it('a war has a name from what set it off, and a place that lived through storms earns one', () => {
    const names = new Set<string>();
    let earned = 0;
    for (const { seed, start, end, told } of runs()) {
      for (const f of [...start.chronicle, ...told]) {
        if (f.what !== 'war') continue;
        expect(f.why?.name, `seed ${seed}: a war with no name`).toBeTruthy();
        names.add(f.why!.name!.replace(/^the (Second|Third|Fourth|Fifth|Sixth) /, 'the '));
        expect(factWords(start, f)).toContain(f.why!.name!);
        // (the name is of a cause that weighed: never the vein's when there was no vein in it)
        if (/Vein|Lode|Seam/.test(f.why!.name!) && !f.why!.name!.includes(' War')) expect(f.why!.parts!.some((p) => p[0] === 'vein')).toBe(true);
      }
      if (atWar(start)) expect(worldLines(start).join('\n')).toContain(warsOn(start)[0].warName!);
      for (const o of [start, end]) for (const s of o.settlements) {
        const e = epithetOf(o, s);
        if (!e) continue;
        earned++;
        // (a name is earned: by storms, a Town Hall burnt twice, beast tides, or armies thrown back)
        const storms = s.storms ?? 0, scars = s.scars ?? 0, burnt = s.burnt ?? 0, stood = s.stood ?? 0;
        expect(storms >= EPITHET.thrice || burnt >= EPITHET.burnt || scars >= EPITHET.scarred || storms + scars + burnt >= EPITHET.tried || (storms + scars >= EPITHET.unbowed && stood >= EPITHET.unbowed) || (!storms && stood >= EPITHET.unbroken)).toBe(true);
        expect(settlementCard(o, s)[0]).toContain(e);
      }
    }
    console.log(`the wars' names in the twenty worlds: ${[...names].sort().slice(0, 30).join('; ')}${names.size > 30 ? `; and ${names.size - 30} more` : ''}. Places with an earned name: ${earned}`);
    expect(names.size).toBeGreaterThan(10); // (not every war is "the War of Two Crowns")
    expect(earned).toBeGreaterThan(0);
    expect(earned).toBeLessThan(SEEDS.length * 2 * 8); // (an earned name is rare: a handful of places in a world)
    // the same causes give the same name, and a second war over the same thing says so
    const o = makeWorld(SEEDS[0]);
    expect(warName(o, { k: 'rivalry' })).toMatch(/War of Two Crowns$/);
  });
  it('rare events shake a quiet world: a blight and an awakening, a few times a century, each told with what it did', () => {
    let blights = 0, awakenings = 0;
    for (const { seed, told } of runs()) {
      const o = makeWorld(seed);
      for (const f of told) {
        if (f.what !== 'blight' && f.what !== 'awakening') continue;
        if (f.what === 'blight') blights++; else awakenings++;
        expect(isBig(f)).toBe(true);
        expect(factWords(o, f), `seed ${seed}`).not.toMatch(/undefined|NaN|\?/);
      }
    }
    const per = (n: number) => Math.round((n / SEEDS.length) * 10) / 10;
    console.log(`a world's hundred years: ${per(blights)} blights and ${per(awakenings)} awakenings on average`);
    for (const n of [blights, awakenings]) { expect(per(n)).toBeGreaterThanOrEqual(0.5); expect(per(n)).toBeLessThanOrEqual(2.5); }
  });
  it('a blight halves the harvest around it, and is over when its years are', () => {
    const o = makeWorld(SEEDS[1]);
    const s = [...o.settlements].sort((a, b) => b.people - a.people)[0];
    const far = o.settlements.find((x) => roadsFrom(o, s.node)[x.node] > RULES.omens.blight.roads)!;
    expect(blighted(o, s)).toBe(false);
    o.blight = { at: s.node, until: o.day + RULES.omens.blight.years * YEAR_DAYS };
    expect(blighted(o, s)).toBe(true);
    expect(blighted(o, far)).toBe(false);
    expect(RULES.omens.blight.food).toBeLessThan(1);
    advanceWorld(o, o.blight.until + YEAR_DAYS / 4);
    expect(o.blight).toBeUndefined();
  });
});

describe('the Tower in the middle of the map, and what else the owner asked on the second reprint (archive N120)', () => {
  it('the Tower is a place of its own in the middle of the map from the first day: beside the heart of the belt, nobody\'s, never settled, never a camp', () => {
    for (const { seed, start, end } of runs()) {
      const g = makeGraph(seed), t = g.nodes.findIndex((n) => n.mark?.kind === 'tower'); // (the map as it is on the first day of year 1)
      expect(g.nodes.filter((n) => n.mark?.kind === 'tower').length).toBe(1);
      expect(Math.floor(t / GRAPH.cols)).toBe(Math.floor(GRAPH.rows / 2)); // (the middle row)
      expect([GRAPH.cols / 2 - 1, GRAPH.cols / 2]).toContain(t % GRAPH.cols); // (one of the two middle columns)
      expect(g.nodes[t].belt).toBe(false);
      const beside = g.edges.flatMap((e) => (e.a === t ? [e.b] : e.b === t ? [e.a] : []));
      expect(beside.some((id) => g.nodes[id].belt), `seed ${seed}: no road from the Tower to the belt`).toBe(true);
      expect(LANDMARKS.tower.settled).toBe(false);
      for (const o of [start, end]) {
        expect(towerOf(o)).toBe(t);
        expect(settlementAt(o, t), `seed ${seed}: somebody lives at the Tower's foot`).toBeUndefined();
        expect(o.nodes[t].camp).toBe(null);
        expect(o.home).not.toBe(t);
        // (the home is still out of the way, and the Tower can be walked to from it)
        expect(Number.isFinite(daysFrom(o, t)[o.home])).toBe(true);
        expect(towerWords(o, o.home)).toMatch(/^The Tower stands on the .+, in the middle of the map: \d+ roads? and [\d.]+ days? from here/);
        expect(worldLines(o).join('\n')).toMatch(/The Tower stands on the /);
      }
      expect(worldSvg(start)).toContain('THE TOWER');
    }
  });
  it('a beast tide pours out of the Tower: the places near it lose people, the outposts at its foot are emptied and leave ruins, the home never', () => {
    let tides = 0, emptied = 0, rings = 0;
    for (const { seed, start, told } of runs()) {
      const o = makeWorld(seed);
      for (const f of told) {
        if (f.what !== 'tide') continue;
        tides++; emptied += f.n ?? 0;
        expect(isBig(f)).toBe(true);
        expect(f.where).toBe(towerOf(o));
        expect(factWords(o, f), `seed ${seed}`).toMatch(/^A tide of beasts pours out of the Tower: /);
        expect(factWords(o, f)).not.toMatch(/undefined|NaN|\?/);
      }
      if (start.nodes.some((n) => n.ruins.some((r) => r.cause === 'tide'))) rings++;
    }
    const per = Math.round((tides / SEEDS.length) * 10) / 10;
    console.log(`a world's hundred years: ${per} beast tides on average, ${emptied} places emptied by them in all; ${rings} of ${SEEDS.length} worlds begin with the ruins of a place a tide emptied`);
    expect(per).toBeGreaterThanOrEqual(0.2); expect(per).toBeLessThanOrEqual(2.5);
    // the rule itself, on one world: a tide is forced by a sure chance
    const o = makeWorld(SEEDS[0]), t = towerOf(o), roads = roadsFrom(o, t), was = RULES.omens.tide.chance;
    const spring = (Math.floor(o.day / YEAR_DAYS) + 1) * YEAR_DAYS;
    advanceWorld(o, spring - 1); // (the omens are read in spring: who stands near the Tower is counted on the last day of winter)
    const near = o.settlements.filter((s) => roads[s.node] <= RULES.omens.tide.roads), before = new Map(near.map((s) => [s.id, s.people]));
    expect(near.length).toBeGreaterThan(0);
    const doomed = near.filter((s) => s.tier <= (roads[s.node] <= 1 ? RULES.omens.tide.breaks : 1) && !s.home && !isCapital(o, s));
    try { RULES.omens.tide.chance = 1; advanceWorld(o, spring); } finally { RULES.omens.tide.chance = was; } // (to the next spring)
    const f = o.chronicle.filter((x) => x.what === 'tide').pop()!;
    expect(f).toBeTruthy();
    expect(f.n).toBe(doomed.length);
    for (const s of doomed) {
      expect(settlementOf(o, s.id)).toBeUndefined();
      expect(ruinsWords(o.nodes[s.node].ruins).join(' ')).toMatch(/emptied by a beast tide from the Tower/);
    }
    for (const s of near) if (!doomed.includes(s) && settlementOf(o, s.id)) expect(settlementOf(o, s.id)!.people).toBeLessThan(before.get(s.id)! * 1.05);
    expect(o.settlements.some((s) => s.home)).toBe(true);
  });
  it('who broke a stronghold is one of the things that shaped the world, and bandits who overrun or rob a place are named', () => {
    let broken = 0, overrun = 0, named = 0;
    for (const { seed, told } of runs()) {
      const o = makeWorld(seed);
      for (const f of told) {
        if (f.what === 'cleared') {
          expect(isBig(f)).toBe(!!f.why?.name); // (a camp cleared is a small thing; a stronghold stormed, a big one)
          if (!f.why?.name) continue;
          broken++;
          const words = factWords(o, f);
          expect(words, `seed ${seed}`).toContain(f.why.name);
          expect(words).toMatch(/ storms .+, the bandit stronghold on the .+ had [\d,]+ people.*; the stronghold held \d+ bandits\./);
          expect(f.who?.kind).toBe('settlement');
        }
        if (f.what === 'overrun') {
          overrun++;
          const words = factWords(o, f);
          expect(words, `seed ${seed}`).toMatch(/^(The bandits of .+, the stronghold on the .+,|Bandits from the camp on the .+) overrun /);
          if (f.why?.name) { named++; expect(words).toContain(f.why.name); }
        }
      }
    }
    console.log(`in the twenty worlds' hundred years: ${broken} strongholds stormed, each told with who did it; ${overrun} places overrun by bandits, ${named} of them by a stronghold with a name`);
    expect(broken).toBeGreaterThan(0);
    expect(overrun).toBeGreaterThan(0);
    // the ruins of a place bandits overran say whose bandits
    const all = runs().flatMap((r) => r.end.nodes.flatMap((n) => n.ruins.filter((x) => x.cause === 'bandits' && x.by)));
    for (const r of all) expect(ruinsWords([r]).join(' ')).toContain(`overrun by the bandits of ${r.by}`);
  });
  it('no stronghold is given a name the world has had before; when every band has had its lair, an old one comes back and is told as that', () => {
    for (const { seed, end } of runs()) {
      const had = end.lairs ?? [];
      expect(new Set(had).size, `seed ${seed}: a stronghold's name was given twice`).toBe(had.length);
      for (const n of end.nodes) if (n.camp?.name) expect(had).toContain(n.camp.name);
    }
    // a world that has used every band up: the next stronghold is an old band come back, under a name it never had
    const o = makeWorld(SEEDS[2]);
    for (const n of o.nodes) n.camp = null;
    o.lairs = NAMES.lairFirst.map((b) => `${b} ${NAMES.lairLast[0]}`);
    const wild = o.nodes.find((n) => !settlementAt(o, n.id) && !n.mark && roadsOf(o, n.id).some((r) => settlementAt(o, r.to) && !isCapital(o, settlementAt(o, r.to)!)))!;
    wild.camp = { since: o.day - (RULES.lair.holdYears + 1) * YEAR_DAYS, size: RULES.lair.holdAt + 5 };
    const was = RULES.camp.clearChance;
    try { RULES.camp.clearChance = 0; advanceWorld(o, o.day + 15); } finally { RULES.camp.clearChance = was; }
    expect(wild.camp?.name).toBeTruthy();
    expect(wild.camp!.back).toBe(true);
    expect(o.lairs.filter((x) => x === wild.camp!.name).length).toBe(1); // (never the exact name again)
    expect(wild.camp!.name!.endsWith(` ${NAMES.lairLast[0]}`)).toBe(false);
    const f = o.chronicle.filter((x) => x.what === 'stronghold').pop()!;
    expect(factWords(o, f)).toMatch(/an old one, broken once and come back/);
    expect(worldLines(o).join('\n')).toMatch(/an old band, broken once and come back/);
  });
  it('wars reshape borders without wiping the map: Town Halls fall in some of the worlds, always at the third blow (the owner: "~1 in 2–3 worlds per century")', () => {
    expect(RULES.war.blows).toBe(3);
    let worlds = 0, falls = 0;
    for (const { told } of runs()) { const n = told.filter((f) => f.what === 'sacked').length; falls += n; if (n) worlds++; }
    console.log(`a Town Hall fell in ${worlds} of ${SEEDS.length} worlds in their hundred years (${falls} falls in all; the line is ${HEALTH.fallWorlds[0]} to ${HEALTH.fallWorlds[1]} worlds)`);
    expect(worlds).toBeGreaterThanOrEqual(HEALTH.fallWorlds[0]);
    expect(worlds).toBeLessThanOrEqual(HEALTH.fallWorlds[1]);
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
      writeFileSync(`docs/worlds/world-${seed}-markets.md`, marketReport(o, [10, 25, 50]) + '\n');
    }
    expect(seeds.length).toBeGreaterThan(0);
  });
});
