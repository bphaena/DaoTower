// PARTIES ON THE ROADS (Phase 3 of the overworld, piece 1; the plan is docs/OVERWORLD_PHASE3.md): what moves in the
// world when nobody is looking. The rules are in src/sim/parties.ts, the numbers in src/data/parties.ts.
import { describe, expect, it } from 'vitest';
import { CLOCK, GOODS, YEAR_DAYS } from '../src/data/overworld';
import { PARTIES, PARTY_KINDS, WORDS } from '../src/data/parties';
import { passTime } from '../src/sim/calendar';
import { nextSeason } from '../src/sim/clock';
import { scarceAt } from '../src/sim/economy';
import { roadsOf, settlementAt, type Overworld, type Party, type Ref, type Settlement } from '../src/sim/overworld';
import { believed, cleanParties, disband, endOf, hear, heardOf, kindOf, launch, restRoads, sendParty, stepRoads, stopsOf, whereIs } from '../src/sim/parties';
import { caravanLines, partyCard, partyWords, roadKey, roadLines, roadMarks, roadNews, roadNoteWords } from '../src/sim/roadwords';
import { tickerRows } from '../src/sim/atlas';
import { fromSave, migrate, toSave } from '../src/sim/save';
import { createWorld } from '../src/sim/sim';
import { openOverworld } from '../src/sim/worlds';
import { advanceWorld, makeWorld } from '../src/sim/worldgen';

const SEEDS = [7919, 23757, 63352, 4242, 101, 202];
const S = (s: Settlement): Ref => ({ kind: 'settlement', id: s.id });
const copy = (o: Overworld): Overworld => JSON.parse(JSON.stringify(o)) as Overworld;
/** Every unit of each good in a world: in the stores, on the carts and in the camps' chests. */
function goods(o: Overworld): number[] {
  const all = [0, 0, 0, 0];
  for (const s of o.settlements) GOODS.forEach((g, k) => { all[k] += s.stores[g]; });
  for (const p of o.parties ?? []) for (const load of [p.cargo, p.got]) if (load) load.forEach((n, k) => { all[k] += n; });
  for (const n of o.nodes) if (n.camp?.chest) for (let k = 0; k < 4; k++) all[k] += n.camp.chest[k] ?? 0;
  return all;
}
/** The last moment of the season a world is in. */
const seasonsEnd = (o: Overworld): number => nextSeason(o.day) - 0.001;
/** A place with a camp of this size beside a road (the world's own, or one put there), and the band that watches from it. */
function withBand(o: Overworld, size = 80): { camp: number; band: Party } {
  let at = o.nodes.find((n) => n.camp)?.id;
  if (at === undefined) {
    at = o.nodes.find((n) => !settlementAt(o, n.id) && roadsOf(o, n.id).length > 0 && n.id !== o.home)!.id;
    o.nodes[at].camp = { size, since: o.day };
  }
  o.nodes[at].camp!.size = size;
  delete o.nodes[at].camp!.chest;
  o.parties = [];
  launch(o);
  const band = o.parties!.find((p) => kindOf(p)?.stops && p.from === at)!;
  o.parties = [band];
  return { camp: at, band };
}

describe('a season on the roads: "the goods a season trades ride in caravans that take the road\'s days"', () => {
  it('nothing is made and nothing vanishes: day by day, every unit is in a store, on a cart or in a camp\'s chest', () => {
    for (const seed of SEEDS) {
      const o = makeWorld(seed), was = goods(o), end = seasonsEnd(o);
      expect((o.parties ?? []).length, `seed ${seed}`).toBeGreaterThan(10);
      let moved = false;
      for (let day = Math.floor(o.day) + 1; day < end; day++) {
        stepRoads(o, day);
        const now = goods(o);
        for (let k = 0; k < 4; k++) expect(now[k], `seed ${seed}, day ${day}, ${GOODS[k]}`).toBeCloseTo(was[k], 6);
        if ((o.parties ?? []).some((p) => (p.cargo ?? []).some((n) => n > 0))) moved = true;
        for (const p of o.parties ?? []) for (const load of [p.cargo, p.got]) if (load) for (const n of load) { expect(Number.isInteger(n)).toBe(true); expect(n).toBeGreaterThanOrEqual(0); }
        for (const s of o.settlements) for (const g of GOODS) expect(s.stores[g], `seed ${seed}, day ${day}: ${s.name}'s ${g}`).toBeGreaterThanOrEqual(-1e-9);
      }
      expect(moved, `seed ${seed}: no cart was ever loaded`).toBe(true);
    }
  });
  it('a season comes out the same whether its days are lived one by one or stepped at once', () => {
    for (const seed of SEEDS.slice(0, 3)) {
      const a = makeWorld(seed), b = copy(a), end = seasonsEnd(a);
      for (let day = a.day + 0.25; day < end; day += 0.25) stepRoads(a, day);
      stepRoads(a, end);
      stepRoads(b, end, true);
      expect(a).toEqual(b); // (field for field: a copy that came out of a save keeps its fields in another order)
      // and the season that follows it
      advanceWorld(a, nextSeason(a.day)); advanceWorld(b, nextSeason(b.day));
      expect(a).toEqual(b); // (field for field: a copy that came out of a save keeps its fields in another order)
    }
  });
  it('no party outlives its road: every one of a season is gone when the next begins, and a world never holds more than it may', () => {
    for (const seed of SEEDS) {
      const o = makeWorld(seed);
      for (let i = 0; i < 12; i++) {
        advanceWorld(o, nextSeason(o.day));
        const all = o.parties ?? [], end = nextSeason(o.day);
        expect(all.length).toBeLessThanOrEqual(PARTIES.most);
        expect(new Set(all.map((p) => p.id)).size).toBe(all.length);
        for (const p of all) {
          expect(p.left, `seed ${seed}: ${p.kind} ${p.id} is of a season gone by`).toBeGreaterThanOrEqual(o.day);
          expect(endOf(o, p), `seed ${seed}: ${p.kind} ${p.id} is not home by the season's end`).toBeLessThanOrEqual(end + 1e-9);
          if (kindOf(p)!.does === 'trade') expect(endOf(o, p)).toBeLessThanOrEqual(end - PARTIES.caravan.homeBy + 0.011);
        }
        // half way through the season: a party is on its road from the day it leaves to the day its road ends
        const mid = o.day + CLOCK.seasonDays / 2;
        advanceWorld(o, mid);
        for (const p of o.parties ?? []) {
          const at = whereIs(o, p, mid);
          expect(!!at).toBe(p.left <= mid && mid <= endOf(o, p));
          if (at) { expect(at.f).toBeGreaterThanOrEqual(0); expect(at.f).toBeLessThanOrEqual(1); expect(roadsOf(o, at.a).some((r) => r.to === at.b)).toBe(true); }
        }
      }
      expect(JSON.stringify(o.parties ?? []).length, `seed ${seed}: a season's parties, saved`).toBeLessThan(30_000);
    }
  });
  it('a world that holds as many parties as it may sends no more', () => {
    const o = makeWorld(SEEDS[0]), a = o.settlements[0], to = roadsOf(o, a.node)[0].to;
    while ((o.parties ?? []).length < PARTIES.most) expect(sendParty(o, 'patrol', S(a), [a.node, to], o.day + 1, { kind: 'place', id: to }, 1)).toBeTruthy();
    expect(sendParty(o, 'patrol', S(a), [a.node, to], o.day + 1, { kind: 'place', id: to }, 1)).toBeNull();
    expect(sendParty(o, 'dragon', S(a), [a.node, to], o.day + 1, { kind: 'place', id: to }, 1)).toBeNull(); // (no such row)
    expect(o.parties!.length).toBe(PARTIES.most);
  });
  it('the roads carry the world\'s trade: over twenty years goods move every season, and where there are camps their bands take a share', () => {
    let robbed = 0, camps = 0;
    for (const seed of SEEDS) {
      const o = makeWorld(seed);
      let quiet = 0;
      for (let i = 0; i < 80; i++) { advanceWorld(o, nextSeason(o.day)); if (!(o.flows ?? []).length) quiet++; }
      expect(quiet, `seed ${seed}: seasons in which nothing was traded`).toBeLessThanOrEqual(4);
      camps += o.nodes.filter((n) => n.camp).length;
      robbed += (o.roadNotes ?? []).length;
      for (const n of o.roadNotes ?? []) { expect(n.took.some((x) => x > 0)).toBe(true); expect(n.took.every((x) => Number.isInteger(x) && x >= 0)).toBe(true); expect(PARTY_KINDS[n.k]?.prey).toBe(true); }
      expect((o.roadNotes ?? []).length).toBeLessThanOrEqual(PARTIES.notesKept);
      expect((o.passed ?? []).length).toBeLessThanOrEqual(PARTIES.passedMost);
      for (const x of o.passed ?? []) expect(x.day).toBeGreaterThanOrEqual(Math.floor(o.day) - PARTIES.passedDays);
    }
    console.log(`six worlds, twenty years on: ${camps} bandit camps stand, and the last robberies on the roads that are remembered number ${robbed}`);
    expect(robbed).toBeGreaterThan(0);
  });
});

describe('a band lies in wait: "whatever prey sets out along that road may be stopped, and never on a day a patrol walks it"', () => {
  it('a carriage with no guards is stopped: its strongbox goes whole into the camp\'s chest, and the road remembers it', () => {
    const o = makeWorld(SEEDS[0]), { camp, band } = withBand(o), a = o.settlements[0];
    const p = sendParty(o, 'carriage', S(a), [camp, band.to], o.day + 2, { kind: 'place', id: band.to }, 0, { gems: 90 })!;
    stepRoads(o, o.day + 2.5);
    expect(p.gems).toBe(0);
    expect(p.hit).toBe(camp);
    expect(o.nodes[camp].camp!.chest).toEqual([0, 0, 0, 0, 90]);
    const note = o.roadNotes![o.roadNotes!.length - 1];
    expect(note).toEqual({ day: Math.floor(o.day + 2), by: camp, k: 'carriage', of: S(a), to: band.to, took: [0, 0, 0, 0, 90] });
    expect((o.passed ?? []).some((x) => x.k === 'carriage' && x.a === Math.min(camp, band.to) && x.b === Math.max(camp, band.to))).toBe(true);
  });
  it('a caravan loses half of each good, in whole units, and its town\'s books say so', () => {
    const o = makeWorld(SEEDS[0]), { camp, band } = withBand(o), a = o.settlements[0], was = goods(o);
    const p = sendParty(o, 'carriage', S(a), [camp, band.to], o.day + 2, { kind: 'place', id: band.to }, 0, { cargo: [9, 0, 4, 1], got: [0, 3, 0, 0] })!;
    const before = goods(o);
    stepRoads(o, o.day + 2.5);
    expect(p.cargo).toEqual([5, 0, 2, 1]); expect(p.got).toEqual([0, 2, 0, 0]);
    expect(o.nodes[camp].camp!.chest).toEqual([4, 1, 2, 0, 0]);
    expect(goods(o)).toEqual(before);
    expect(before[0]).toBe(was[0] + 9);
    expect([0, 1, 2, 3].map((k) => a.road![k * 3 + 2])).toEqual([4, 1, 2, 0]); // (what was lost on the road, by good: it goes into the books when the season turns)
  });
  it('the more guards, the seldomer; and never while a patrol is on that road', () => {
    const tried = 60;
    const stopped = (guards: number, patrol: boolean): number => {
      const o = makeWorld(SEEDS[1]), { camp, band } = withBand(o), a = o.settlements[0];
      if (patrol) sendParty(o, 'patrol', S(a), [band.to, camp], o.day + 1, { kind: 'place', id: camp }, 6, { n: Math.ceil(10 / roadsOf(o, camp).find((r) => r.to === band.to)!.days) }); // (there and back, for ten days and more)
      const sent: Party[] = [];
      for (let i = 0; i < tried; i++) sent.push(sendParty(o, 'carriage', S(a), [camp, band.to], o.day + 2 + i / 10, { kind: 'place', id: band.to }, guards, { gems: 50 })!);
      stepRoads(o, o.day + 2 + tried / 10);
      return sent.filter((p) => p.hit !== undefined).length;
    };
    const none = stopped(0, false), some = stopped(8, false), many = stopped(60, false);
    expect(none).toBe(tried);
    expect(some).toBeLessThan(tried); expect(some).toBeGreaterThan(many);
    expect(stopped(0, true)).toBe(0);
  });
  it('a camp spends a quarter of its chest each season, and a band whose camp is broken leaves the road', () => {
    const o = makeWorld(SEEDS[0]), { camp } = withBand(o);
    o.nodes[camp].camp!.chest = [40, 8, 0, 3, 100];
    launch(o);
    expect(o.nodes[camp].camp!.chest).toEqual([30, 6, 0, 2, 75]);
    expect(o.parties!.some((p) => kindOf(p)?.stops && p.from === camp)).toBe(true);
    disband(o, camp);
    expect(o.parties!.some((p) => kindOf(p)?.stops && p.from === camp)).toBe(false);
    // (and where the world's own soldiers cleared it, the band is gone the next time the roads move)
    const o2 = makeWorld(SEEDS[0]), { camp: c2 } = withBand(o2);
    o2.nodes[c2].camp = null;
    stepRoads(o2, seasonsEnd(o2));
    expect((o2.parties ?? []).some((p) => kindOf(p)?.stops)).toBe(false);
  });
});

describe('word that travels: "traders act on delayed intel they actually gathered"', () => {
  it('a caravan brings home the prices of the place it went to, as they were on the day it was there', () => {
    let told = 0;
    for (const seed of SEEDS.slice(0, 3)) {
      const o = makeWorld(seed), start = o.day;
      for (const s of o.settlements) delete s.heard;
      o.parties = []; launch(o);
      const caravans = o.parties!.filter((p) => kindOf(p)!.does === 'trade').map((p) => ({ of: p.of.id, to: p.to, at: stopsOf(o, p).days[1 + p.via.length] }));
      stepRoads(o, seasonsEnd(o));
      expect(o.parties!.some((p) => kindOf(p)!.does === 'trade')).toBe(false); // (every caravan is home)
      for (const c of caravans) {
        const a = o.settlements.find((s) => s.id === c.of)!, b = settlementAt(o, c.to)!;
        const w = heardOf(a, 'prices', S(b));
        if (!w) continue; // (nothing looked worth the road: it stayed at home)
        told++;
        expect(w.day).toBe(Math.floor(c.at));
        expect(w.day).toBeGreaterThanOrEqual(Math.floor(start));
        expect(w.v.length).toBe(4);
        for (const v of w.v) { expect(Number.isInteger(v)).toBe(true); expect(v).toBeGreaterThan(0); }
        expect(heardOf(b, 'prices', S(a))).toBeTruthy(); // (and the far end has heard its)
      }
      for (const s of o.settlements) { expect((s.heard ?? []).length).toBeLessThanOrEqual(PARTIES.heardMost); expect(heardOf(s, 'prices', S(s))).toBeUndefined(); }
    }
    expect(told).toBeGreaterThan(20);
  });
  it('old word is trusted less: in full for a season or two, then fading to the usual prices, and forgotten after two years', () => {
    const o = makeWorld(SEEDS[0]), [a, b] = o.settlements, day = o.day, K = WORDS.prices.keep, F = PARTIES.caravan.fresh;
    delete a.heard;
    expect(believed(a, b, day)).toEqual([1, 1, 1, 1].map(scarceAt));
    hear(a, { k: 'prices', of: S(b), v: [200, 100, 50, 300], day });
    expect(believed(a, b, day + F)).toEqual([2, 1, 0.5, 3].map(scarceAt));
    const half = believed(a, b, day + F + (K - F) / 2);
    expect(half[0]).toBeCloseTo(scarceAt(1.5), 9); expect(half[2]).toBeCloseTo(scarceAt(0.75), 9);
    expect(believed(a, b, day + K)).toEqual([1, 1, 1, 1].map(scarceAt));
    // newer word takes the place of older, never the other way; a place hears nothing about itself
    hear(a, { k: 'prices', of: S(b), v: [90, 90, 90, 90], day: day - 5 });
    expect(heardOf(a, 'prices', S(b))!.v).toEqual([200, 100, 50, 300]);
    hear(a, { k: 'prices', of: S(a), v: [1, 1, 1, 1], day });
    expect(heardOf(a, 'prices', S(a))).toBeUndefined();
    // forgotten when a season's parties are launched, once it is older than it is kept
    o.day = nextSeason(day + K); o.parties = []; launch(o);
    expect(heardOf(a, 'prices', S(b))).toBeUndefined();
  });
});

describe('a new kind is a new row (the owner\'s check, archive N141: "enforcers, thugs and couriers later"; "a rumour of the player")', () => {
  it('a made-up kind of party carrying a made-up kind of word travels, is where it should be, is heard at each stop and passed on, and is gone at its road\'s end', () => {
    PARTY_KINDS.courier = { name: 'a courier', many: 'couriers', crew: 'riders', mark: 'coach', color: 0x80ffc0, travel: 'trip', pace: 0.5, does: 'none', word: ['rumour'] };
    WORDS.rumour = { name: 'a rumour', keep: 60, passes: true };
    try {
      const o = makeWorld(SEEDS[0]);
      // three settlements in a row along the roads
      let row: Settlement[] | null = null;
      for (const a of o.settlements) {
        for (const r of roadsOf(o, a.node)) {
          const b = settlementAt(o, r.to), c = b ? roadsOf(o, b.node).map((q) => settlementAt(o, q.to)).find((x) => !!x && x !== a && x !== b) : undefined;
          if (b && c) { row = [a, b, c]; break; }
        }
        if (row) break;
      }
      expect(row).toBeTruthy();
      const [a, b, c] = row!, about: Ref = { kind: 'party', id: 0 };
      o.parties = [];
      hear(a, { k: 'rumour', of: about, v: [7], day: o.day }); // (the first place has heard something)
      const legs = [roadsOf(o, a.node).find((r) => r.to === b.node)!.days, roadsOf(o, b.node).find((r) => r.to === c.node)!.days];
      const p = sendParty(o, 'courier', S(a), [a.node, b.node, c.node], o.day + 1, S(c), 1)!;
      expect(stopsOf(o, p).nodes).toEqual([a.node, b.node, c.node]);
      expect(stopsOf(o, p).days[2]).toBeCloseTo(p.left + (legs[0] + legs[1]) / 2, 9); // (at its row's pace)
      expect(p.days).toBeCloseTo((legs[0] + legs[1]) / 2, 2);
      expect(whereIs(o, p, o.day + 0.5)).toBeNull();
      const on = whereIs(o, p, p.left + legs[0] / 4)!;
      expect([on.a, on.b]).toEqual([a.node, b.node]); expect(on.f).toBeCloseTo(0.5, 9);
      // it has its words and its mark with its row: nothing else was written for it
      expect(partyWords(o, p)).toBe(`a courier of ${a.name}`);
      expect(roadMarks(o, p.left + legs[0] / 4).find((k) => k.id === p.id)).toMatchObject({ a: a.node, b: b.node, mark: 'coach', color: 0x80ffc0 });
      expect(partyCard(o, p.id, p.left + legs[0] / 4)!.join(' ')).toMatch(/1 riders\..*a rumour/);
      expect(roadKey(o).map((k) => k.name)).toEqual(['courier']);
      // half way: the second place has heard it, the third has not
      stepRoads(o, p.left + legs[0] / 2 + 0.001);
      expect(heardOf(b, 'rumour', about)?.v).toEqual([7]);
      expect(heardOf(c, 'rumour', about)).toBeUndefined();
      expect(o.parties).toContain(p);
      stepRoads(o, p.left + (legs[0] + legs[1]) / 2);
      expect(heardOf(c, 'rumour', about)?.v).toEqual([7]);
      expect(o.parties).not.toContain(p);
      // a word handed to a party when it is sent is heard along its way as well
      const q = sendParty(o, 'courier', S(c), [c.node, b.node], o.day + 9, S(b), 1, { word: [{ k: 'rumour', of: { kind: 'settlement', id: 999 }, v: [1, 2], day: o.day + 9 }] })!;
      stepRoads(o, endOf(o, q));
      expect(heardOf(b, 'rumour', { kind: 'settlement', id: 999 })?.v).toEqual([1, 2]);
      // and it is kept through a save's cleaning, while a kind with no row is dropped
      sendParty(o, 'courier', S(a), [a.node, b.node], o.day + 20, S(b), 1);
      const kept = copy(o);
      cleanParties(kept);
      expect(kept.parties!.length).toBe(1);
      expect(heardOf(kept.settlements.find((s) => s.id === b.id)!, 'rumour', about)).toBeTruthy();
      delete PARTY_KINDS.courier; delete WORDS.rumour;
      cleanParties(kept);
      expect(kept.parties).toBeUndefined();
      expect(heardOf(kept.settlements.find((s) => s.id === b.id)!, 'rumour', about)).toBeUndefined();
    } finally { delete PARTY_KINDS.courier; delete WORDS.rumour; }
  });
});

describe('saved with the world (the owner\'s standing rule B5: prune the save from day one)', () => {
  it('what is on the roads survives a save, a damaged party is dropped and not the world, and the days go on the same', () => {
    const w = createWorld(SEEDS[0], 'normal');
    passTime(w, 3.5);
    const o = w.overworld;
    expect(o.parties!.some((p) => p.at > 0)).toBe(true);
    const raw = JSON.parse(JSON.stringify(toSave(w)));
    const back = fromSave(migrate(JSON.parse(JSON.stringify(raw)))!, 5)!;
    expect(back.overworld.parties).toEqual(JSON.parse(JSON.stringify(o.parties)));
    expect(back.overworld.passed).toEqual(o.passed);
    expect(back.overworld.settlements.map((s) => s.heard)).toEqual(JSON.parse(JSON.stringify(o.settlements.map((s) => s.heard))));
    // damaged
    const n = raw.worlds[0].parties.length;
    raw.worlds[0].parties[0].kind = 'dragon';
    raw.worlds[0].parties[1].via = 'x';
    raw.worlds[0].parties[2].cargo = [1, 2];
    raw.worlds[0].parties.push(null, 7, { id: 'x' });
    raw.worlds[0].passed = [{ a: 'x' }];
    raw.worlds[0].roadNotes = 'none';
    raw.worlds[0].settlements[0].heard = [{ k: 'prices' }, 3];
    raw.worlds[0].settlements[1].road = [1, 2, 3];
    const safe = fromSave(migrate(raw)!, 5)!;
    expect(safe.overworld.parties!.length).toBe(n - 3);
    expect(safe.overworld.passed).toBeUndefined(); expect(safe.overworld.roadNotes).toBeUndefined();
    expect(safe.overworld.settlements[0].heard).toBeUndefined(); expect(safe.overworld.settlements[1].road).toBeUndefined();
    passTime(safe, YEAR_DAYS);
    expect(safe.overworld.parties!.length).toBeGreaterThan(10);
  });
  it('a world at rest: put on the shelf, its roads are empty, every cart has come home with its goods, and it wakes with the next season', () => {
    for (const seed of SEEDS.slice(0, 3)) {
      const o = makeWorld(seed);
      advanceWorld(o, o.day + 6);
      const was = goods(o), size = JSON.stringify(o).length;
      restRoads(o);
      expect(o.parties).toBeUndefined(); expect(o.passed).toBeUndefined(); expect(o.roadNotes).toBeUndefined();
      const now = goods(o);
      for (let k = 0; k < 4; k++) expect(now[k]).toBeCloseTo(was[k], 6);
      expect(JSON.stringify(o).length).toBeLessThan(size - 5_000);
      advanceWorld(o, nextSeason(o.day));
      expect(o.parties!.length).toBeGreaterThan(10);
    }
    // a life that moves to another world leaves the first at rest
    const w = createWorld(SEEDS[0], 'normal'), first = w.overworld;
    expect(first.parties!.length).toBeGreaterThan(10);
    openOverworld(w, 31676);
    expect(w.shelf[0]).toBe(first);
    expect(first.parties).toBeUndefined();
    expect(w.overworld.parties!.length).toBeGreaterThan(10);
  });
});

describe('the roads in words (the World Sim Inspector, v3: "parties as marks on the roads, a card for each, lines in the ticker")', () => {
  const BLANK = /undefined|NaN|\[object|null|lost place|a party of/;
  it('every party of six worlds, day after day of a season, has a card that can be read, and a mark while it is on its road', () => {
    let cards = 0;
    for (const seed of SEEDS) {
      const o = makeWorld(seed), end = seasonsEnd(o);
      for (let day = o.day; day < end; day += 2.5) {
        stepRoads(o, day);
        const marks = roadMarks(o, day);
        expect(marks.length).toBe((o.parties ?? []).filter((p) => whereIs(o, p, day)).length);
        for (const k of marks) { expect(k.f).toBeGreaterThanOrEqual(0); expect(k.f).toBeLessThanOrEqual(1); expect(k.label).not.toMatch(BLANK); expect(roadsOf(o, k.a).some((r) => r.to === k.b)).toBe(true); }
        for (const p of o.parties ?? []) {
          const card = partyCard(o, p.id, day)!;
          cards++;
          expect(card.length).toBeGreaterThanOrEqual(4);
          expect(card.join('\n'), `seed ${seed}, day ${day}, ${p.kind} ${p.id}`).not.toMatch(BLANK);
          for (const line of card.slice(1)) expect(line).toMatch(/\.$/);
        }
        const lines = roadLines(o, day);
        expect(lines[0]).toMatch(/^On the roads this season: \d+ [a-z ]+.*\. \d+ of them (is|are) out today\.$/);
        expect(lines.join('\n')).not.toMatch(BLANK);
        expect(caravanLines(o, day).join('\n')).not.toMatch(BLANK);
      }
      expect(partyCard(o, 999_999_999)).toBeNull();
    }
    expect(cards).toBeGreaterThan(1500);
  });
  it('a robbery on the road is told in a line, and the ticker has it among everything', () => {
    const o = makeWorld(SEEDS[0]), { camp, band } = withBand(o), a = o.settlements[0];
    sendParty(o, 'carriage', S(a), [camp, band.to], o.day + 2, { kind: 'place', id: band.to }, 0, { gems: 90, cargo: [0, 40, 3, 0] });
    stepRoads(o, o.day + 2.5);
    const note = o.roadNotes![o.roadNotes!.length - 1], said = roadNoteWords(o, note);
    expect(said).toMatch(new RegExp(` stopped a carriage of ${a.name} on its way to .+: 20 ore and 1 wood lost, and its strongbox of 90 gems\\.$`));
    expect(said[0]).toBe(said[0].toUpperCase());
    expect(said).not.toMatch(BLANK);
    expect(roadNews(o)[0]).toContain(said);
    expect(roadLines(o).join(' ')).toMatch(/lies in wait on the road to .+\. The camp's chest holds 20 ore, 1 wood and 90 gems\./);
    // the camp is broken: the line still reads
    o.nodes[camp].camp = null;
    expect(roadNoteWords(o, note)).not.toMatch(BLANK);
    // in a lived world: the ticker tells it among everything, never among the big things
    const w = createWorld(SEEDS[0], 'normal');
    w.overworld.roadNotes = [{ ...note, day: Math.floor(w.overworld.day) }];
    expect(tickerRows(w, false).some((r) => / stopped a carriage of /.test(r.what))).toBe(true);
    expect(tickerRows(w, true).some((r) => / stopped a carriage of /.test(r.what))).toBe(false);
  });
});
