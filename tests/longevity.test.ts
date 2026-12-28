// THE LONG RUN (the owner, 2026-12-23, archive N124: "the world stayed like this for like 300 years in this run, only
// bandits changed"; "make it run a 1,000 year test (10,000 would be better if possible), it's ok for third nations to
// pop up, and other nations to fall").
//
//   A THOUSAND YEARS    several worlds, each run a thousand years past its first day with nobody acting in it, looked
//                       at once a year. In `npm test`.
//   TEN THOUSAND YEARS  the deep soak: `npm run world:soak` (it takes some seconds a world, so it is not part of
//                       `npm test`; it runs when DST_SOAK is set). It prints its summary.
//
// The lines a world is held to are LONGEVITY in src/data/overworld.ts.

import { PEOPLE } from '../src/data/people';
import { castFaults } from '../src/sim/people';
import { describe, expect, it } from 'vitest';
import { ECON, ECONOMY_HEALTH } from '../src/data/economy';
import { GOODS, LONGEVITY, RULES, WORLDS, YEAR_DAYS } from '../src/data/overworld';
import { dateOf } from '../src/sim/clock';
import { FREE, BANDITS, isShift, kingdomsOf, type Fact, type FactKind, type Overworld } from '../src/sim/overworld';
import { factWords } from '../src/sim/inspect';
import { soundWorld } from '../src/sim/worlds';
import { advanceWorld, makeWorld, worldAt } from '../src/sim/worldgen';
import { MarketWatch } from './markets';

/** A place changed hands or sides, or a kingdom rose or fell: the map of who holds what is not the same. */
const HANDS = new Set<FactKind>(['took', 'annexed', 'defected', 'broke', 'swore', 'proclaimed', 'fell', 'crowned']);

interface LongRun {
  seed: number; ms: number; years: number; end: Overworld;
  wars: number; risen: number; fallen: number; kinds: Partial<Record<FactKind, number>>;
  still: number; hands: number; // the longest stretch, in years, with nothing that changed the map; with no change of hands
  lair: number; // the oldest a stronghold ever got, in years
  kingdoms: [number, number]; settlements: [number, number]; people: number; factions: number; // the fewest and the most, year by year
  unsound: number[]; // the years (every hundredth is looked at) in which the world was not sound
  untold: string[]; // strongholds that were there one year and gone the next with no word in the chronicle
  blank: string[]; // sentences of the chronicle with a hole in them
  saveKB: number;
  named: [number, number]; castKB: number; folk: string[]; // THE PEOPLE (Phase 4): the fewest and the most named people, year by year; the most their part of the save came to; what was wrong with them, the first few
  markets: MarketWatch; // what its prices and its trade did, looked at once a year (Phase 2)
}
/** One world, run on year by year with nobody acting in it. */
function longRun(seed: number, years: number): LongRun {
  const t0 = performance.now(), o = makeWorld(seed), born = o.day, wars0 = o.wars;
  const r: LongRun = { seed, ms: 0, years, end: o, wars: 0, risen: 0, fallen: 0, kinds: {}, still: 0, hands: 0, lair: 0, kingdoms: [99, 0], settlements: [999, 0], people: Infinity, factions: 0, unsound: [], untold: [], blank: [], saveKB: 0, named: [9999, 0], castKB: 0, folk: [], markets: new MarketWatch(seed) };
  r.markets.look(o);
  let seen = born, lastShift = born, lastHands = born, lairs = new Set<string>();
  for (const n of o.nodes) if (n.camp?.name) lairs.add(n.camp.name);
  for (let y = 1; y <= years; y++) {
    advanceWorld(o, born + y * YEAR_DAYS);
    const fresh: Fact[] = o.chronicle.filter((f) => f.day > seen);
    seen = o.day;
    for (const f of fresh) {
      r.kinds[f.what] = (r.kinds[f.what] ?? 0) + 1;
      if (isShift(f)) { r.still = Math.max(r.still, (f.day - lastShift) / YEAR_DAYS); lastShift = f.day; }
      if (HANDS.has(f.what)) { r.hands = Math.max(r.hands, (f.day - lastHands) / YEAR_DAYS); lastHands = f.day; }
      // (the newest things that shaped the world are told whole, whatever the year: a few a year are read)
      if ((f.what === 'proclaimed' || f.what === 'fell' || f.what === 'annexed' || f.what === 'withered' || f.what === 'tide') && r.blank.length < 5) { const words = factWords(o, f); if (/undefined|NaN|\[object|a lost/.test(words)) r.blank.push(`year ${dateOf(f.day).year}: ${words}`); }
    }
    // no stronghold vanishes untold (owner, archive N124)
    const now = new Set<string>();
    for (const n of o.nodes) if (n.camp) { if (n.camp.name) now.add(n.camp.name); r.lair = Math.max(r.lair, (o.day - n.camp.since) / YEAR_DAYS); }
    for (const name of lairs) if (!now.has(name) && !fresh.some((f) => (f.what === 'cleared' || f.what === 'withered') && f.why?.name === name)) r.untold.push(`${name}, gone by year ${dateOf(o.day).year}`);
    lairs = now;
    const k = kingdomsOf(o).length, heads = o.settlements.reduce((n, s) => n + s.people, 0);
    r.kingdoms = [Math.min(r.kingdoms[0], k), Math.max(r.kingdoms[1], k)];
    r.settlements = [Math.min(r.settlements[0], o.settlements.length), Math.max(r.settlements[1], o.settlements.length)];
    r.people = Math.min(r.people, heads);
    r.factions = Math.max(r.factions, o.factions.length);
    if (y % 100 === 0 && !soundWorld(o)) r.unsound.push(y);
    // the people: how many are named, every year; whether they are sound, and how much of the save they are, every tenth
    const named = o.cast?.people.length ?? 0;
    r.named = [Math.min(r.named[0], named), Math.max(r.named[1], named)];
    if (y % 10 === 0) { if (r.folk.length < 5) for (const f of castFaults(o)) r.folk.push(`year ${y}: ${f}`); r.castKB = Math.max(r.castKB, Math.round(JSON.stringify(o.cast ?? null).length / 1024)); }
    r.markets.look(o);
  }
  r.still = Math.round(Math.max(r.still, (o.day - lastShift) / YEAR_DAYS));
  r.hands = Math.round(Math.max(r.hands, (o.day - lastHands) / YEAR_DAYS));
  r.lair = Math.round(r.lair);
  r.wars = o.wars - wars0; r.risen = o.risen ?? 0; r.fallen = o.fallen ?? 0;
  r.saveKB = Math.round(JSON.stringify(o).length / 1024);
  r.ms = Math.round(performance.now() - t0);
  return r;
}
const line = (r: LongRun): string => `  world ${r.seed}: ${r.years} years in ${r.ms} ms; ${r.wars} wars; ${r.risen} kingdoms risen, ${r.fallen} fallen (${r.kingdoms[0]} to ${r.kingdoms[1]} standing at a time, ${kingdomsOf(r.end).length} at the end); ${r.kinds.took ?? 0} places taken, ${r.kinds.annexed ?? 0} claimed, ${(r.kinds.broke ?? 0) + (r.kinds.defected ?? 0)} broke away or went over; ${r.settlements[0]} to ${r.settlements[1]} settlements; longest quiet ${r.still} years (no change of hands: ${r.hands}); oldest stronghold ${r.lair} years; ${r.kinds.cleared ?? 0} camps cleared, ${r.kinds.withered ?? 0} withered; factions listed ${r.factions} at most; saved ${r.saveKB} KB`;

/** What every long run is held to, whatever its length. */
function hold(r: LongRun): void {
  const L = LONGEVITY, at = `world ${r.seed}`;
  // no heat death: the map goes on changing, and it is not only bandits
  expect(r.still, `${at}: years with nothing that changed the map`).toBeLessThan(L.still);
  expect(r.hands, `${at}: years with no place changing hands and no kingdom rising or falling`).toBeLessThan(L.hands);
  expect(r.lair, `${at}: a stronghold stood for ever`).toBeLessThan(L.lairYears);
  expect(r.untold, `${at}: strongholds that vanished with no word`).toEqual([]);
  // no runaway collapse
  expect(r.settlements[0], `${at}: settlements at the fewest`).toBeGreaterThanOrEqual(L.settlements);
  expect(r.people, `${at}: people at the fewest`).toBeGreaterThanOrEqual(L.people);
  expect(r.kingdoms[0], `${at}: no kingdom stood`).toBeGreaterThanOrEqual(1);
  expect(r.kingdoms[1]).toBeLessThanOrEqual(RULES.realms.most);
  expect(r.end.settlements.some((s) => s.home), `${at}: the home is gone`).toBe(true);
  // no bloat: the save stays the size it was, and the dead are tidied away
  expect(r.saveKB * 1024, `${at}: saved size`).toBeLessThan(L.saveBytes);
  expect(r.factions, `${at}: the list of factions`).toBeLessThanOrEqual(L.factions);
  expect(r.unsound, `${at}: years in which the world was not sound`).toEqual([]);
  expect(r.end.factions[FREE].kind).toBe('free'); expect(r.end.factions[BANDITS].kind).toBe('bandits');
  for (const f of r.end.feuds) { expect(kingdomsOf(r.end)).toContain(f.a); expect(kingdomsOf(r.end)).toContain(f.b); }
  expect(r.end.feuds.length).toBe((kingdomsOf(r.end).length * (kingdomsOf(r.end).length - 1)) / 2);
  for (const s of r.end.settlements) expect(s.faction === FREE || kingdomsOf(r.end).includes(s.faction), `${at}: ${s.name} belongs to a kingdom that fell`).toBe(true);
  expect(r.blank, `${at}: sentences with a hole in them`).toEqual([]);
  // THE PEOPLE (Phase 4, piece 1; PEOPLE.lines): sound in every year looked at, their number inside its band, their part of the save under its line
  expect(r.folk, `${at}: its people are not sound`).toEqual([]);
  expect(r.named[0], `${at}: too few named people`).toBeGreaterThanOrEqual(PEOPLE.lines.named[0]);
  expect(r.named[1], `${at}: too many named people`).toBeLessThanOrEqual(PEOPLE.lines.named[1]);
  expect(r.castKB * 1024, `${at}: its people's part of the save`).toBeLessThan(PEOPLE.lines.bytes);
  // THE MARKETS (Phase 2; the lines of ECONOMY_HEALTH, as in tests/economy.test.ts): every store and price a number
  // within its bounds in every year, no dead market, no world of want or of glut, and things move
  const M = r.markets, H = ECONOMY_HEALTH;
  expect(M.faults, `${at}: ${M.faults.join('; ')}`).toEqual([]);
  for (const g of GOODS) {
    expect(M.low[g]).toBeGreaterThanOrEqual(ECON.floor - 1e-9); expect(M.high[g]).toBeLessThanOrEqual(ECON.ceiling + 1e-9);
    expect(M.spreadOf(g), `${at}: ${g} costs the same everywhere (${M.words()})`).toBeGreaterThanOrEqual(g === 'food' ? H.spreadFood : H.spread);
    expect(M.dearShare(g), `${at}: ${g} is dear nearly always (${M.words()})`).toBeLessThanOrEqual(H.dearMost);
    expect(M.cheapShare(g), `${at}: ${g} is cheap nearly always (${M.words()})`).toBeLessThanOrEqual(H.cheapMost);
  }
  expect(M.loads, `${at}: nothing moves along the roads (${M.words()})`).toBeGreaterThanOrEqual(H.loads);
  expect(M.dry, `${at}: years in which nothing moved`).toBeLessThanOrEqual(r.years / 100);
  // kingdoms rise and fall
  expect(r.risen, `${at}: kingdoms risen`).toBeGreaterThanOrEqual(L.risen * (r.years / L.years));
  expect(r.fallen, `${at}: kingdoms fallen`).toBeGreaterThanOrEqual(L.fallen * (r.years / L.years));
}

describe('A THOUSAND YEARS: no heat death, no collapse, no bloat, and kingdoms rise and fall (owner, archive N124)', () => {
  let runs: LongRun[] | null = null;
  const all = (): LongRun[] => (runs ??= LONGEVITY.seeds.map((seed) => longRun(seed, LONGEVITY.years)));
  it('every world of the pool is held to the long run\'s lines', () => {
    const made = all();
    console.log(`a thousand years, with nobody acting in the world:\n${made.map(line).join('\n')}\nand their markets:\n${made.map((r) => `  world ${r.seed}: ${r.markets.words()}`).join('\n')}`);
    for (const r of made) hold(r);
    // across the pool: a third kingdom rises in every world, and some world sees four stand at once
    expect(Math.max(...made.map((r) => r.kingdoms[1]))).toBeGreaterThanOrEqual(3);
    expect(made.reduce((n, r) => n + r.risen, 0)).toBeGreaterThanOrEqual(made.length * 4);
    expect(made.reduce((n, r) => n + r.fallen, 0)).toBeGreaterThanOrEqual(made.length * 3);
  }, 240_000);
  it('the owner\'s world that stood still for three hundred years does not (seed 1739456708)', () => {
    const r = all().find((x) => x.seed === 1739456708)!;
    expect(r.still).toBeLessThan(60);
    expect(r.hands).toBeLessThan(60);
    expect(r.kinds.took ?? 0).toBeGreaterThan(20);
  }, 240_000);
  it('a world is still its seed and its date, with kingdoms rising and falling in it', () => {
    const seed = LONGEVITY.seeds[2], a = makeWorld(seed), day = a.day + 300 * YEAR_DAYS;
    for (let y = 1; y <= 300; y++) advanceWorld(a, a.day + YEAR_DAYS);
    expect(a.day).toBe(day);
    expect((a.risen ?? 0)).toBeGreaterThan(0); // (so the comparison below is of a world that has had its changes)
    expect(JSON.stringify(worldAt(seed, day))).toBe(JSON.stringify(a));
  }, 240_000);
});

// (not part of `npm test`: `npm run world:soak` sets DST_SOAK)
describe.skipIf(!process.env.DST_SOAK)('TEN THOUSAND YEARS: the deep soak (npm run world:soak)', () => {
  it('nothing crashes, freezes, overflows or bloats in ten thousand years', () => {
    const years = Number(process.env.DST_SOAK_YEARS) || LONGEVITY.soakYears;
    expect(years).toBeLessThanOrEqual(WORLDS.farthest);
    const made = LONGEVITY.soakSeeds.map((seed) => longRun(seed, years));
    console.log(`THE DEEP SOAK: ${years} years, with nobody acting in the world:\n${made.map(line).join('\n')}\n${made.map((r) => `  world ${r.seed}, its markets: ${r.markets.words()}`).join('\n')}`);
    for (const r of made) {
      hold(r);
      // (numbers stay numbers: nothing has run away or gone to nothing)
      expect(Number.isSafeInteger(r.end.nextId)).toBe(true);
      expect(Number.isFinite(r.end.day)).toBe(true);
      for (const s of r.end.settlements) { expect(Number.isFinite(s.people) && s.people >= 1 && s.people < 1e6).toBe(true); for (const v of Object.values(s.stores)) expect(Number.isFinite(v) && v >= 0 && v < 1e9).toBe(true); }
      expect(dateOf(r.end.day).year).toBeGreaterThan(years);
    }
  }, 900_000);
});
