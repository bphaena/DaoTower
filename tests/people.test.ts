// THE PEOPLE OF A WORLD (Phase 4 of the overworld, piece 1): the cast as rules. What is held here:
//
//   THE HEALTH OF A CAST   20 worlds, each run a hundred years with nobody acting in it, looked at every year: every
//                          kingdom has a ruler and every school a master; nobody is in two places or holds a job
//                          while dead; kin links agree from both ends; the named stay inside their band; never a
//                          loop over every pair; every fact of the annals makes a sentence with no hole in it.
//   THE SAME EVERYWHERE    the same seed gives the same people; a world made again from its seed and its date has
//                          the same people as one run season by season.
//   THE WORLD'S RULES      a world's settlements, factions and chronicle are the same with people in it and without.
//   THE SAVE               a cast goes through a save whole; a world saved before Phase 4 gets its people on loading;
//                          a broken cast is made again and never refuses a save.
//
// The thousand years (the named inside their band, the cast's part of the save) are held in tests/longevity.test.ts,
// which runs those worlds anyway. The six changes have a file of their own: tests/acts.test.ts.

import { mkdirSync, writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { HEALTH, YEAR_DAYS } from '../src/data/overworld';
import { CONTRA, PEOPLE, POSTS, SLIDERS, TAGS, WANTS, WANT_LEANS } from '../src/data/people';
import { drawWants, fitPerson, fitTraits, wantFits, wantWeight } from '../src/sim/fit';
import { Rng } from '../src/sim/rng';
import { SCHOOL_KINDS } from '../src/data/schools';
import { folkView, postWords } from '../src/sim/cast';
import { WEIGHED } from '../src/sim/kin';
import { kingdomsOf, type Overworld } from '../src/sim/overworld';
import { castFaults, cleanCast, lifeRoll, makeCast } from '../src/sim/people';
import { annalWords, annalsReport, castLines, forebears, peopleReport, personCard, stoneWords } from '../src/sim/peoplewords';
import { cleanWorlds } from '../src/sim/worlds';
import { hallMight } from '../src/sim/spine';
import { advanceWorld, makeWorld, worldAt } from '../src/sim/worldgen';

const SEEDS = Array.from({ length: HEALTH.seeds }, (_, i) => (i + 1) * 7919);
const HOLE = /undefined|NaN|\[object|null/;
const copy = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;

describe('the people of a world on its first day', () => {
  it('every world has its three tiers, and nobody and nothing is unsound', () => {
    for (const seed of SEEDS) {
      const o = makeWorld(seed), c = o.cast!;
      expect(castFaults(o), `world ${seed}`).toEqual([]);
      const movers = c.people.filter((p) => p.mover).length, folk = Object.values(c.folk).reduce((n, l) => n + l.length, 0);
      // (the plan's first numbers: about 30 to 40 movers, about 130 notables, about 220 residents, 6 to 9 schools)
      expect(movers, `world ${seed}: movers`).toBeGreaterThanOrEqual(18); expect(movers).toBeLessThanOrEqual(45);
      expect(c.people.length, `world ${seed}: named`).toBeGreaterThanOrEqual(PEOPLE.lines.named[0]); expect(c.people.length).toBeLessThanOrEqual(PEOPLE.lines.named[1]);
      expect(folk, `world ${seed}: residents`).toBeGreaterThanOrEqual(100); expect(folk).toBeLessThanOrEqual(400);
      expect(c.schools.length, `world ${seed}: schools`).toBeGreaterThanOrEqual(5); expect(c.schools.length).toBeLessThanOrEqual(10);
      expect(c.annals, 'the making of a cast is not news').toEqual([]);
      // (one of each kind of school that the world has a seat for)
      for (const k of ['hall', 'cave', 'dojo', 'order']) expect(c.schools.some((s) => s.k === k), `world ${seed}: no ${SCHOOL_KINDS[k].name}`).toBe(true);
      for (const p of c.people) {
        expect(p.want.every((w) => WANTS.includes(w)) && p.tags.every((t) => TAGS.includes(t)) && p.tags.length === 2).toBe(true);
        if (p.post) expect(POSTS[p.post.k], p.post.k).toBeTruthy();
        // (a master is as strong as his school's row says: a sect's between 70 and 90 of the Tower's 100)
        // (...but a hall in a village or smaller is a village hall, and its master is worth a village's: Reset Pass 1, piece 1B)
        if (p.post?.k === 'master') { const sc = c.schools.find((s) => s.id === p.post!.sc)!, k = (sc.k === 'hall' ? hallMight(o, sc.node, 'master') : null) ?? SCHOOL_KINDS[sc.k].might; expect(p.might).toBeGreaterThanOrEqual(k[0]); expect(p.might).toBeLessThanOrEqual(k[1]); }
      }
    }
  });

  it('a living king has a named father, remembered for something the chronicle says his kingdom did', () => {
    let deeds = 0, lines = 0;
    for (const seed of SEEDS) {
      const o = makeWorld(seed), c = o.cast!;
      for (const f of kingdomsOf(o)) {
        const ruler = c.people.find((p) => p.post?.k === 'ruler' && p.post.f === f)!, line = forebears(c, ruler);
        expect(line.length, `world ${seed}: ${o.factions[f].name} has no rulers before`).toBeGreaterThanOrEqual(1);
        lines++;
        for (const st of line) {
          const words = stoneWords(o, c, st);
          expect(words).not.toMatch(HOLE);
          expect(st.d, 'a father dies before his child is crowned, and after he is born').toBeGreaterThan(st.b);
          if (st.deed) {
            deeds++;
            // (the deed is a fact of this world's own chronicle: the same thing, in the same year)
            const [what, , year] = st.deed;
            expect(o.chronicle.some((x) => x.what === what && Math.floor(x.day / YEAR_DAYS) + 1 === year), `world ${seed}: ${words}`).toBe(true);
          }
        }
      }
    }
    expect(deeds, 'no dead ruler is remembered for anything').toBeGreaterThan(lines / 2);
  });

  it('the same seed gives the same people, and making a cast is quick', () => {
    const a = makeWorld(7919), b = makeWorld(7919);
    expect(JSON.stringify(a.cast)).toBe(JSON.stringify(b.cast));
    const bare = copy(a); delete bare.cast;
    const t0 = performance.now();
    for (let i = 0; i < 10; i++) makeCast(copy(bare));
    expect((performance.now() - t0) / 10, 'too slow to make').toBeLessThan(PEOPLE.lines.makeMs);
    makeCast(bare);
    expect(JSON.stringify(bare.cast), 'a cast is its world and its dice, and nothing else').toBe(JSON.stringify(a.cast));
  });

  it('everyone and everything can be put into words', () => {
    const o = makeWorld(23757), c = o.cast!;
    for (const p of c.people) { for (const l of personCard(o, c, p)) expect(l).not.toMatch(HOLE); expect(postWords(o, c, p.post)).not.toMatch(HOLE); }
    for (const l of Object.values(c.folk)) for (const f of l) { const v = folkView(f); expect(v.name.length).toBeGreaterThan(1); expect(v.jobName).toBeTruthy(); expect(Math.floor((o.day - v.born) / YEAR_DAYS)).toBeGreaterThanOrEqual(PEOPLE.grown); }
    const report = peopleReport(o);
    expect(report).not.toMatch(HOLE);
    expect(report).not.toMatch(/NO (RULER|HEIR|MARSHAL|MASTER|DISCIPLE)/);
    expect(castLines(o).join(' ')).toMatch(/named people/);
  });
});

describe('the people of 20 worlds over a hundred years (rule B3)', () => {
  it('are sound in every year, stay inside their band, never weigh every pair, and every fact of theirs makes a sentence', () => {
    let seasons = 0, ms = 0, facts = 0;
    const kinds = new Set<string>();
    for (const seed of SEEDS) {
      const o = makeWorld(seed), born = o.day;
      let seen = 0;
      for (let y = 1; y <= HEALTH.years; y++) {
        WEIGHED.n = 0;
        advanceWorld(o, born + y * YEAR_DAYS);
        const c = o.cast!, n = c.people.length;
        expect(castFaults(o), `world ${seed}, year ${y}`).toEqual([]);
        expect(n, `world ${seed}, year ${y}: named`).toBeGreaterThanOrEqual(PEOPLE.lines.named[0]); expect(n).toBeLessThanOrEqual(PEOPLE.lines.named[1]);
        // NEVER EVERY PAIR (the owner, archive N149): in a year's four seasons one person was weighed against another fewer times than the cap of ties, a person
        expect(WEIGHED.n / 4, `world ${seed}, year ${y}: ${WEIGHED.n} weighings of one person against another`).toBeLessThan(PEOPLE.ties * n);
        for (const a of c.annals) if (a.day > seen) { facts++; kinds.add(`${a.k}:${a.why?.k ?? ''}`); const words = annalWords(o, c, a); expect(words, `world ${seed}, year ${y}: ${JSON.stringify(a)}`).not.toMatch(HOLE); expect(words.length).toBeGreaterThan(12); }
        seen = Math.floor(o.day);
      }
      // (a season of everyone's lives, by itself: the same season lived again and again costs the same)
      const t0 = performance.now();
      for (let i = 0; i < 40; i++) lifeRoll(o);
      ms += performance.now() - t0; seasons += 40;
      expect(castFaults(o), `world ${seed}: after forty more seasons`).toEqual([]);
    }
    console.log(`the people of ${SEEDS.length} worlds over ${HEALTH.years} years: ${facts} facts of ${kinds.size} kinds; a season of everyone's lives takes ${(ms / seasons).toFixed(2)} ms`);
    expect(ms / seasons, 'a season of lives is too slow').toBeLessThan(PEOPLE.lines.seasonMs);
    // (a century of twenty worlds has seen every common thing happen: a death of age, a death by what befell a place, an heir, a wedding, a resident raised, a flight)
    for (const k of ['died:age', 'died:fall', 'post:heir', 'post:came', 'post:risen', 'wed:near', 'moved:fled', 'post:born']) expect([...kinds], `nobody ever: ${k}`).toContain(k);
  }, 120_000);

  it('a world made again from its seed and its date has the same people as one lived season by season', () => {
    const o = makeWorld(63352), day = o.day + 37.5 * YEAR_DAYS;
    advanceWorld(o, o.day + 10 * YEAR_DAYS); advanceWorld(o, o.day + 20 * YEAR_DAYS); advanceWorld(o, day);
    expect(JSON.stringify(worldAt(63352, day).cast)).toBe(JSON.stringify(o.cast));
  });

  it('PEOPLE READ THE WORLD AND NEVER WRITE TO IT: a world has the same history with people in it and without', () => {
    for (const seed of [7919, 1739456708]) {
      const withPeople = makeWorld(seed), without = makeWorld(seed);
      delete without.cast;
      advanceWorld(withPeople, withPeople.day + 150 * YEAR_DAYS); advanceWorld(without, without.day + 150 * YEAR_DAYS);
      expect(without.cast, 'a world with no people is given none by a season').toBeUndefined();
      delete withPeople.cast;
      expect(JSON.stringify(withPeople), `world ${seed}`).toBe(JSON.stringify(without));
    }
  });
});

describe('the people and the save', () => {
  const stand = (o: Overworld): Overworld => cleanWorlds([copy(o)])[0] as Overworld;
  it('a cast goes through a save whole', () => {
    const o = makeWorld(7919);
    advanceWorld(o, o.day + 30 * YEAR_DAYS);
    const back = stand(o);
    expect(JSON.stringify(back.cast)).toBe(JSON.stringify(o.cast));
    expect(castFaults(back)).toEqual([]);
  });
  it('a world saved before Phase 4 gets its people the first time it is loaded, from the world as it stands that day', () => {
    const o = makeWorld(7919);
    advanceWorld(o, o.day + 30 * YEAR_DAYS);
    delete o.cast;
    const back = stand(o);
    expect(back.cast).toBeTruthy();
    expect(castFaults(back)).toEqual([]);
    expect(back.cast!.day).toBe(Math.floor(o.day));
    // (and it goes on living from there)
    advanceWorld(back, back.day + 5 * YEAR_DAYS);
    expect(castFaults(back)).toEqual([]);
  });
  it('a broken cast is made again, and never refuses a save', () => {
    const breaks: ((o: Overworld) => void)[] = [
      (o) => { (o as unknown as { cast: unknown }).cast = 'people'; },
      (o) => { (o.cast!.people[0] as unknown as { kin: unknown }).kin = null; },
      (o) => { o.cast!.people[3].node = 9999; },
      (o) => { (o.cast as unknown as { folk: unknown }).folk = [1, 2, 3]; },
      (o) => { o.cast!.people[5].sl = [0, 0]; },
      (o) => { for (let i = 0; i < 30; i++) o.cast!.people[2].ties.push({ id: 900 + i, k: 'friend', v: 10, day: 1 }); },
    ];
    for (const b of breaks) {
      const o = makeWorld(23757);
      b(o);
      const back = stand(o);
      expect(castFaults(back)).toEqual([]);
    }
    const o = makeWorld(23757);
    o.cast!.people[0].post = { k: 'no such post' };
    cleanCast(o);
    expect(o.cast!.people[0].post).toBeUndefined();
  });
});

// THE PRINTED PEOPLE (`npm run people:report`): pages to read, written to docs/people/. Not a part of `npm test`.
describe('the printed people', () => {
  it.skipIf(!process.env.DST_PEOPLE_REPORT)('writes a world\'s people, and a century of their lives, to docs/people/', () => {
    mkdirSync('docs/people', { recursive: true });
    for (const seed of process.env.DST_PEOPLE_REPORT!.split(',').map(Number)) {
      const o = makeWorld(seed), born = o.day, YEARS = 100;
      const out = [peopleReport(o), '', `## The ${YEARS} years after, if nobody acts in the world`, '',
        'What the people\'s own annals tell: crowns, schools, killings and merchant princes in full; the small things of the places counted.', ''];
      // (the annals keep only the newest: they are read ten years at a time)
      let seen = Math.floor(born);
      const yearOf = (day: number): number => Math.floor(day / YEAR_DAYS) + 1;
      for (let y = 10; y <= YEARS; y += 10) {
        advanceWorld(o, born + y * YEAR_DAYS);
        const c = o.cast!, fresh = c.annals.filter((a) => a.day > seen);
        const from = yearOf(seen + 1);
        seen = Math.floor(o.day);
        out.push(`### Years ${from} to ${yearOf(seen)}`, '', ...annalsReport(o, c, fresh), '', castLines(o).join(' '), '');
      }
      out.push(`## The same world's people, ${YEARS} years on`, '', peopleReport(o).split('\n').slice(2).join('\n'));
      const text = out.join('\n');
      expect(text).not.toMatch(HOLE);
      writeFileSync(`docs/people/people-${seed}.md`, `${text}\n`);
    }
  }, 120_000);
});

describe('wants that fit the one who holds them (Reset Pass 1, piece 1A; the owner, archive N153; line 13)', () => {
  const G = SLIDERS.indexOf('greed'), B = SLIDERS.indexOf('boldness'), HON = SLIDERS.indexOf('honor');
  it('"Wants to be rich" with greed -62 cannot be drawn, and a world from before is mended when it is loaded', () => {
    expect(wantFits('wealth', [0, -62, 0, 0], [])).toBe(false);
    expect(wantWeight('wealth', ['wealth'], [0, -62, 0, 0], [])).toBe(0);
    const rng = new Rng(11);
    for (let i = 0; i < 2000; i++) {
      const sl = SLIDERS.map(() => rng.int(-100, 100)), tags = [TAGS[rng.int(0, TAGS.length - 1)]];
      const want = drawWants(rng, ['wealth', 'safety', 'power', 'loyalty'], sl, tags);
      expect(want.length === 1 || want.length === 2).toBe(true);
      expect(new Set(want).size).toBe(want.length);
      for (const k of want) expect(wantFits(k, sl, tags), `${k} with ${sl.join(' ')} ${tags}`).toBe(true);
    }
    // the Marshal of the playtest, as an old save would hold him
    const o = makeWorld(SEEDS[0]), c = o.cast!;
    const p = c.people.find((x) => x.post?.k === 'marshal') ?? c.people[0];
    p.want = ['wealth']; p.sl[G] = -62;
    const q = c.people.find((x) => x !== p)!;
    q.want = ['safety', 'status']; q.tags = ['bold', 'pious']; q.sl[B] = -70;
    const r = c.people.find((x) => x !== p && x !== q)!;
    r.tags = ['bloodthirsty', 'soft_hearted']; r.want = ['loyalty']; r.sl[HON] = -90;
    expect(castFaults(o).join(' | ')).toMatch(/wants wealth, against what/);
    expect(castFaults(o).join(' | ')).toMatch(/two tags that cannot meet/);
    cleanCast(o);
    expect(o.cast).toBe(c); // (mended, not made again)
    expect(p.want).not.toContain('wealth'); expect(p.want.length).toBeGreaterThan(0); expect(p.sl[G]).toBe(-62);
    expect(q.want).toEqual(['status']); expect(q.sl[B]).toBe(-20); // (the slider gives way to the tag, the want to both)
    expect(r.tags).toEqual(['bloodthirsty']); expect(r.want).not.toContain('loyalty'); expect(r.want.length).toBe(1);
    expect(castFaults(o)).toEqual([]);
    // (and nothing that fits is touched)
    const text = JSON.stringify(c.people);
    cleanCast(o);
    expect(JSON.stringify(c.people)).toBe(text);
  });

  it('a want is drawn more often by one who leans to it, and every person and resident of twenty worlds fits', () => {
    const by: Record<string, { n: number; sum: number }> = {};
    let people = 0, residents = 0;
    for (const seed of SEEDS) {
      const o = makeWorld(seed), c = o.cast!;
      expect(castFaults(o), `world ${seed}`).toEqual([]);
      for (const p of c.people) {
        people++;
        for (const k of p.want) { const lean = WANT_LEANS[k]; if (lean) { const b = (by[k] ??= { n: 0, sum: 0 }); b.n++; b.sum += lean.sign * p.sl[SLIDERS.indexOf(lean.s)]; } }
        expect(fitPerson({ want: [...p.want], sl: [...p.sl], tags: [...p.tags] })).toBe(false);
      }
      for (const l of Object.values(c.folk)) for (const f of l) { residents++; expect(fitTraits(f[5])).toBe(f[5]); expect(CONTRA.tags.some(([a, b]) => folkView(f).tags.includes(a) && folkView(f).tags.includes(b))).toBe(false); }
    }
    expect(people).toBeGreaterThan(1000); expect(residents).toBeGreaterThan(2000);
    // (those who want to be rich are, on the whole, the grasping; those who want to be safe, the cautious; and so on)
    for (const k of Object.keys(WANT_LEANS)) { expect(by[k].n, k).toBeGreaterThan(30); expect(by[k].sum / by[k].n, `${k}: the mean lean of those who hold it`).toBeGreaterThan(8); }
  }, 60_000);
});
