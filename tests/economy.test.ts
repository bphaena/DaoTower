// THE WORLD'S ECONOMY (Phase 2 of the overworld, piece 1, "a world with prices"; the owner's go, archive N130).
// The price and what it is made of, trade along the roads, food bought from afar, going without, the words the
// inspector and the printed page say, and THE ECONOMY'S HEALTH: twenty worlds run fifty years with nobody acting in
// them, each held to the lines of ECONOMY_HEALTH (src/data/economy.ts). The same lines are asked of the
// thousand-year worlds in tests/longevity.test.ts.

import { describe, expect, it } from 'vitest';
import { ECON, ECONOMY_HEALTH } from '../src/data/economy';
import { CLOCK, GOODS, RULES, YEAR_DAYS, type Good } from '../src/data/overworld';
import { marketMap, tickerRows } from '../src/sim/atlas';
import { BOUGHT, SOLD, TAKEN, USED, bookOf, crownOf, desksOf, imports, keepOf, multOf, multsOf, openBooks, priceOf, priceParts, routesFrom, routesOf, shortOf, useOf, wantAll, wantsOf } from '../src/sim/economy';
import { nextSeason } from '../src/sim/clock';
import { launch, stepRoads } from '../src/sim/parties';
import { settlementCard, whyWords, worldLines } from '../src/sim/inspect';
import { enemies, roadsFrom, roadsOf, settlementAt, settlementOf, warring, type Overworld } from '../src/sim/overworld';
import { flowLines, gems, marketLines, marketReport, noteWords, priceMark, priceWhy, priceWords, pricesLine } from '../src/sim/pricewords';
import { foodNeed, isCapital } from '../src/sim/settlements';
import { createWorld } from '../src/sim/sim';
import { advanceWorld, makeWorld } from '../src/sim/worldgen';
import { MarketWatch, watchMarkets } from './markets';

const SEEDS = [7919, 23757, 63352, 15838, 31676];
const copy = (o: Overworld): Overworld => JSON.parse(JSON.stringify(o)) as Overworld;
const total = (o: Overworld, g: Good): number => o.settlements.reduce((n, s) => n + s.stores[g], 0);
const BLANK = /undefined|NaN|null|\[object|Infinity|lost place/;
/** A SEASON'S TRADE, TO ITS END (since Phase 3 it rides in caravans: src/sim/parties.ts): everything on the roads walks its road out, the caravans come home, and the books are opened on what they dealt. `fresh`: this season's parties are launched anew first (after the test has changed the world). */
function trade(o: Overworld, fresh = false): void {
  if (fresh) { o.parties = []; launch(o); }
  stepRoads(o, nextSeason(o.day) - 0.001, true);
  openBooks(o);
}
/** What is on the roads and in the camps' chests of a good (its place in GOODS). */
const abroad = (o: Overworld, k: number): number => (o.parties ?? []).reduce((n, p) => n + (p.cargo?.[k] ?? 0) + (p.got?.[k] ?? 0), 0) + o.nodes.reduce((n, x) => n + (x.camp?.chest?.[k] ?? 0), 0);

describe('the price: the base, times what a place wants over what it holds, between a floor and a ceiling', () => {
  it('is the usual price where a place holds what it wants, dearer with less, cheaper with more, and never out of its bounds or anything but a number', () => {
    expect(multOf(100, 100)).toBeCloseTo(1, 9);
    expect(multOf(50, 100)).toBeCloseTo(Math.pow(2, ECON.curve), 9); // (half of what it wants: about one and a half times)
    expect(multOf(200, 100)).toBeCloseTo(Math.pow(0.5, ECON.curve), 9); // (twice what it wants: about two thirds)
    expect(multOf(0, 100)).toBe(ECON.ceiling);
    expect(multOf(1e-9, 100)).toBeCloseTo(ECON.ceiling, 9);
    expect(multOf(1e12, 100)).toBeCloseTo(ECON.floor, 9);
    for (const [have, want] of [[NaN, 10], [10, NaN], [-5, 10], [10, -5], [0, 0], [Infinity, 10], [10, Infinity], [NaN, NaN]]) {
      const m = multOf(have, want);
      expect(Number.isFinite(m), `${have} held, ${want} wanted`).toBe(true);
      expect(m).toBeGreaterThanOrEqual(ECON.floor - 1e-9);
      expect(m).toBeLessThanOrEqual(ECON.ceiling + 1e-9);
    }
    let last = Infinity;
    for (let have = 1; have < 2000; have += 7) { const m = multOf(have, 300); expect(m).toBeLessThanOrEqual(last); last = m; }
  });
  it('is worked out fresh each time it is asked, from what the place holds and wants: nothing is stored for it', () => {
    const o = makeWorld(SEEDS[0]), before = JSON.stringify(o);
    for (const s of o.settlements) for (const g of GOODS) {
      const w = wantsOf(o, s);
      expect(priceOf(o, s, g)).toBeCloseTo(ECON.base[g] * multOf(s.stores[g], w.all[g]), 9);
      priceParts(o, s, g); priceWords(o, s, g); shortOf(o, s);
    }
    expect(JSON.stringify(o)).toBe(before);
    // (more of a good, and it is cheaper there at once)
    const s = o.settlements.find((x) => multsOf(o, x).ore > ECON.floor + 0.2)!, was = priceOf(o, s, 'ore');
    s.stores.ore += wantsOf(o, s).all.ore;
    expect(priceOf(o, s, 'ore')).toBeLessThan(was);
  });
  it('what a place wants is so many seasons of its own use and what it is saving for, each part named; the quick sum the season uses is the same number', () => {
    for (const seed of SEEDS) {
      const o = makeWorld(seed);
      for (const s of o.settlements) {
        const w = wantsOf(o, s), quick = wantAll(o, s);
        for (const g of GOODS) {
          expect(quick[g], `seed ${seed}, ${s.name}, ${g}`).toBeCloseTo(w.all[g], 6);
          const sum = w.parts[g].reduce((n, p) => n + p[1], 0);
          expect(w.all[g]).toBeCloseTo(Math.max(ECON.wantLeast, sum), 6);
          expect(keepOf(s, g, w.all[g])).toBeGreaterThanOrEqual(g === 'food' ? foodNeed(s) : w.all[g]); // (it can always hold what it wants)
        }
        expect(w.parts.food[0]).toEqual(['use', ECON.cover.food * foodNeed(s)]);
        if (isCapital(o, s)) expect(w.parts.lux.some((p) => p[0] === 'court')).toBe(true);
        if (!s.hall) expect(w.parts.wood.some((p) => p[0] === 'mend')).toBe(true);
      }
      // (a bigger place burns more of the fine goods, head for head: the sinks by tier)
      const by = (tier: number): number => ECON.use[tier].ore + ECON.use[tier].wood + ECON.use[tier].lux;
      expect(by(4)).toBeGreaterThan(by(3)); expect(by(3)).toBeGreaterThan(by(2)); expect(by(2)).toBeGreaterThan(by(1));
    }
  });
  it('every price has its terms, and its words read whole: what it holds and wants and what for, what it makes and uses, last season, and why', () => {
    const kinds = new Set(['ground', 'rich', 'hall', 'blight', 'drought', 'taken', 'dues', 'relief', 'sold', 'shut', 'camp', 'full', 'alone']);
    let dear = 0, cheap = 0;
    for (const seed of SEEDS) {
      const o = makeWorld(seed);
      for (const s of o.settlements) {
        const lines = marketLines(o, s);
        expect(lines.length).toBe(1 + GOODS.length);
        expect(lines[0]).toBe(pricesLine(o, s));
        expect(lines[0]).toMatch(/^Prices, in gems a unit: Food [\d.,]+( \(\w+\))?, Ore [\d.,]+( \(\w+\))?, Wood [\d.,]+( \(\w+\))?, Luxuries [\d.,]+( \(\w+\))?\.$/);
        for (const g of GOODS) {
          const p = priceParts(o, s, g), words = priceWords(o, s, g);
          expect(p.price).toBeCloseTo(priceOf(o, s, g), 9);
          expect(p.have).toBe(s.stores[g]);
          for (const c of p.causes) expect(kinds.has(c.k)).toBe(true);
          expect(words, `seed ${seed}, ${s.name}`).not.toMatch(BLANK);
          expect(words).toMatch(/gems a unit/);
          expect(words).toMatch(/It holds [\d,]+ and wants [\d,]+/);
          expect(words).toMatch(/Last season it made /); // (a world is handed over with a season's books)
          const mark = priceMark(p.mult);
          if (mark === 'high') { dear++; expect(words).toMatch(/\(HIGH: /); expect(shortOf(o, s)).toContain(g); }
          if (mark === 'cheap') { cheap++; expect(words).toMatch(/\(CHEAP: /); expect(shortOf(o, s)).not.toContain(g); }
          const why = priceWhy(o, s, g);
          expect(why).not.toMatch(BLANK);
          expect(why).toMatch(/^it holds [\d,]+ and wants [\d,]+/);
        }
        const card = settlementCard(o, s).join('\n');
        expect(card).toContain(lines[0]);
        expect(settlementCard(o, s, 'line').length).toBe(settlementCard(o, s).length - GOODS.length);
      }
      expect(worldLines(o).join('\n')).toMatch(/Prices today\. Food \(usually 2 gems\): from [\d.,]+ in .+ to [\d.,]+ in /);
      expect(worldLines(o).join('\n')).toMatch(/Trade last season: [\d,]+ gems' worth of goods moved, in \d+ loads between \d+ places/);
    }
    expect(dear).toBeGreaterThan(0); // (five worlds have things that are dear, and things that are cheap)
    expect(cheap).toBeGreaterThan(0);
    expect(gems(12.44)).toBe('12'); expect(gems(9.96)).toBe('10.0'); expect(gems(1.26)).toBe('1.3');
  });
});

describe('trade along the roads: goods for goods, value for value, between settlements a road or two apart', () => {
  it('moves goods and never makes or loses any; what one place sold another bought or a band took, and the books and the roads agree', () => {
    for (const seed of SEEDS) {
      const o = makeWorld(seed), before = GOODS.map((g, k) => total(o, g) + abroad(o, k));
      for (const s of o.settlements) s.books = new Array<number>(24).fill(0);
      trade(o);
      // (what is not in a storehouse is on a cart or in a camp's chest: none made, none lost)
      GOODS.forEach((g, k) => expect(total(o, g) + abroad(o, k), `seed ${seed}: ${g}`).toBe(before[k]));
      expect((o.parties ?? []).some((p) => p.kind === 'caravan'), `seed ${seed}: a caravan is not home at the season's end`).toBe(false);
      expect(o.flows!.length, `seed ${seed}: nothing moved`).toBeGreaterThan(0);
      for (const g of GOODS) {
        const sum = (col: number): number => o.settlements.reduce((n, s) => n + bookOf(s, g)![col], 0);
        const moved = o.flows!.filter((f) => f.g === g).reduce((n, f) => n + f.n, 0);
        // (a caravan's town books what it bought when the cart is home: what a band took on the way back was sold and never bought)
        expect(sum(BOUGHT)).toBeLessThanOrEqual(sum(SOLD));
        expect(sum(SOLD) - sum(BOUGHT)).toBeLessThanOrEqual(sum(TAKEN));
        expect(moved).toBe(sum(SOLD));
      }
      for (const s of o.settlements) for (const g of GOODS) { expect(s.stores[g], `seed ${seed}: ${s.name} holds less than nothing`).toBeGreaterThanOrEqual(0); expect(Number.isInteger(s.stores[g]), `seed ${seed}: ${s.name} holds a part of a unit`).toBe(true); }
      for (const f of o.flows!) {
        const from = settlementOf(o, f.from)!, to = settlementOf(o, f.to)!;
        expect(f.n).toBeGreaterThan(0);
        // (by one road, or by two with the wild place between them named)
        if (f.via === undefined) expect(roadsOf(o, from.node).some((r) => r.to === to.node)).toBe(true);
        else { expect(settlementAt(o, f.via)).toBeUndefined(); expect(roadsOf(o, from.node).some((r) => r.to === f.via)).toBe(true); expect(roadsOf(o, to.node).some((r) => r.to === f.via)).toBe(true); }
      }
    }
  });
  it('a good that has gone one way along a road in a season does not come back along it', () => {
    for (const seed of SEEDS) {
      const o = makeWorld(seed);
      trade(o);
      const way = new Set(o.flows!.map((f) => `${f.from}>${f.to}:${f.g}`));
      for (const f of o.flows!) expect(way.has(`${f.to}>${f.from}:${f.g}`), `seed ${seed}: ${f.g} went both ways between ${f.from} and ${f.to}`).toBe(false);
    }
  });
  it('a war shuts the roads between enemies: nothing passes, and the shut road is among the reasons for a price', () => {
    let shut = 0, told = 0;
    for (const seed of SEEDS) {
      const o = makeWorld(seed); // (a world is handed over at war)
      trade(o);
      for (const f of o.flows!) expect(enemies(o, settlementOf(o, f.from)!.faction, settlementOf(o, f.to)!.faction), `seed ${seed}: goods passed between enemies`).toBe(false);
      for (const r of routesOf(o)) {
        expect(r.shut).toBe(enemies(o, r.a.faction, r.b.faction));
        if (!r.shut) continue;
        shut++;
        expect(routesFrom(o, r.a).some((x) => x.with === r.b && x.shut)).toBe(true);
        const p = priceParts(o, r.a, 'ore');
        expect(p.causes.some((c) => c.k === 'shut' && c.s!.includes(r.b.id))).toBe(true);
        // (it is said of a price that is over the usual, where a shut road is a reason for it)
        r.a.stores.ore = 0;
        if (/the war has shut its roads? to /.test(priceWords(o, r.a, 'ore'))) told++;
      }
    }
    expect(shut).toBeGreaterThan(0);
    expect(told).toBe(shut);
  });
  it('a bandit camp on the wild place between two settlements: where its band lies in wait on their road it is among the reasons for their prices, and it takes from what passes (tests/parties.test.ts has the rest)', () => {
    let tried = 0, took = 0, watched = 0;
    for (const seed of SEEDS) {
      const o = makeWorld(seed);
      for (const r of routesOf(o).filter((x) => x.via !== null && !x.camp && !x.shut).slice(0, 8)) {
        const held = copy(o);
        held.nodes[r.via!].camp = { since: held.day, size: 80 };
        trade(held, true);
        tried++;
        // (a band watches one road beside its camp, the one that carried the most: only the ways that take that road are robbed)
        const watch = held.nodes[r.via!].camp!.watch, on = watch === r.a.node || watch === r.b.node;
        expect(watch).not.toBeUndefined();
        if (on) watched++;
        expect(routesOf(held).find((x) => x.a.id === r.a.id && x.b.id === r.b.id)!.camp).toBe(on);
        // (and it is a reason for a place's prices where any of that place's ways takes the watched road)
        const robbed = routesOf(held).some((x) => (x.a.id === r.a.id || x.b.id === r.a.id) && x.via === r.via && x.camp && !x.shut);
        expect(priceParts(held, settlementOf(held, r.a.id)!, 'ore').causes.some((c) => c.k === 'camp' && c.at === r.via)).toBe(robbed);
        if (on) expect(robbed).toBe(true);
        if (on) expect(priceWords(held, settlementOf(held, r.a.id)!, 'ore') + priceWhy(held, settlementOf(held, r.a.id)!, 'ore')).not.toMatch(/half of what passes/);
        took += (held.nodes[r.via!].camp!.chest ?? []).slice(0, 4).reduce((n, x) => n + x, 0);
      }
    }
    expect(tried).toBeGreaterThan(3);
    expect(watched).toBeGreaterThan(3);
    expect(took, 'no band took anything from any caravan').toBeGreaterThan(0);
  });
  it('a place with none of a good gets some from a neighbour that has plenty, and pays for it in what it has', () => {
    let seen = 0;
    for (const seed of SEEDS) {
      const o = makeWorld(seed);
      const r = routesOf(o).find((x) => !x.shut && !x.camp && x.a.hall && x.b.hall && x.a.tier >= 2 && x.b.tier >= 2);
      if (!r) continue;
      seen++;
      const a = r.a, b = r.b, want = wantsOf(o, b).all;
      a.stores.ore = 0;
      b.stores.ore = want.ore * 4; // (plenty: the seller is past its storehouses with it)
      a.stores.food = wantsOf(o, a).all.food * 2;
      const paidWith = GOODS.map((g) => a.stores[g]);
      // (a trader goes by what his town has heard: here each end has fresh word of the other)
      for (const [x, y] of [[a, b], [b, a]]) { const m = multsOf(o, y); x.heard = [{ k: 'prices', of: { kind: 'settlement', id: y.id }, v: GOODS.map((g) => Math.round(m[g] * 100)), day: o.day }]; }
      trade(o, true);
      expect(a.stores.ore, `seed ${seed}: ${a.name} got no ore from ${b.name}`).toBeGreaterThan(0);
      expect(GOODS.some((g, i) => g !== 'ore' && a.stores[g] < paidWith[i])).toBe(true);
      expect(flowLines(o).join('\n')).toMatch(new RegExp(`${b.name} sent [\\d,]+ Ore to ${a.name}`));
    }
    expect(seen).toBeGreaterThan(2);
  });
  it('a place in a famine buys food from further off, at twice the price: real food, from a real place, paid for', () => {
    const o = makeWorld(SEEDS[1]);
    const s = o.settlements.filter((x) => x.tier >= 2 && !isCapital(o, x)).sort((x, y) => y.stores.ore + y.stores.wood - x.stores.ore - x.stores.wood)[0];
    s.stores.food = 0; s.hungry = ECON.far.after;
    const before = GOODS.map((g) => total(o, g)), had = { ...s.stores };
    o.flows = [];
    imports(o, desksOf(o));
    expect(s.stores.food).toBeGreaterThan(0);
    GOODS.forEach((g, i) => expect(total(o, g)).toBeCloseTo(before[i], 4));
    expect(s.stores.ore + s.stores.wood + s.stores.lux).toBeLessThan(had.ore + had.wood + had.lux);
    const loads = o.flows!.filter((f) => f.to === s.id && f.g === 'food');
    expect(loads.length).toBeGreaterThan(0);
    const hops = roadsFrom(o, s.node);
    for (const f of loads) { expect(f.far).toBe(1); const from = settlementOf(o, f.from)!; expect(hops[from.node]).toBeLessThanOrEqual(ECON.far.roads); expect(from.stores.food).toBeGreaterThanOrEqual(foodNeed(from) * RULES.reserve - 1e-6); }
    expect(flowLines(o).join('\n')).toMatch(/from afar, at twice the price/);
    // (and not before word of its hunger has had time to travel)
    const early = makeWorld(SEEDS[1]), t = early.settlements.find((x) => x.id === s.id)!;
    t.stores.food = 0; t.hungry = ECON.far.after - 1; early.flows = [];
    imports(early, desksOf(early));
    expect(t.stores.food).toBe(0);
  });
});

describe('a season with the economy in it', () => {
  it('people make do and live well: a place uses more of what it has plenty of and less of what it lacks, within bounds', () => {
    const o = makeWorld(SEEDS[2]);
    const rich = o.settlements.find((s) => s.tier === 3 && s.hall && !isCapital(o, s))!;
    const use = useOf(o, rich, 'lux');
    rich.stores.lux = use * ECON.cover.lux * 20;
    advanceWorld(o, o.day + CLOCK.seasonDays);
    const used = bookOf(rich, 'lux')![USED];
    expect(used).toBeGreaterThan(use * 1.2);
    expect(used).toBeLessThanOrEqual(use * ECON.thrift.most * 1.15); // (its people changed a little over the season)
    // nobody anywhere used more than that, and a place holds no more than it can keep
    for (let i = 0; i < 8; i++) {
      // (what each place would use as it stood before the season: its people, its tier, its court and its arms can all change in it)
      const was = new Map(o.settlements.map((s) => [s.id, { ore: useOf(o, s, 'ore'), wood: useOf(o, s, 'wood'), lux: useOf(o, s, 'lux'), war: warring(o, s.faction) }]));
      advanceWorld(o, o.day + CLOCK.seasonDays);
      for (const s of o.settlements) for (const g of ['ore', 'wood', 'lux'] as const) {
        const line = bookOf(s, g), before = was.get(s.id);
        if (!line || !before || before.war !== warring(o, s.faction)) continue; // (a capital's use of ore jumps when a war begins: its arms)
        expect(line[USED]).toBeGreaterThanOrEqual(0);
        expect(line[USED], `${s.name}, ${g}`).toBeLessThanOrEqual(before[g] * ECON.thrift.most * 1.05 + 2);
        expect(s.stores[g]).toBeLessThanOrEqual(keepOf(s, g, wantAll(o, s)[g]) * 1.3 + 2);
      }
    }
  });
  it('a famine still happens where no food can be had, and is told with its reason', () => {
    const o = makeWorld(SEEDS[3]);
    for (const n of o.nodes) n.rich.food = 0;
    for (const s of o.settlements) s.stores.food = 0;
    const from = o.day;
    advanceWorld(o, o.day + CLOCK.seasonDays * (RULES.famineAt + 1));
    const famines = o.chronicle.filter((f) => f.what === 'famine' && f.day > from);
    expect(famines.length).toBeGreaterThan(0);
    for (const f of famines) { expect(f.why).toBeTruthy(); expect(whyWords(o, f)).toBeTruthy(); expect(whyWords(o, f)).not.toMatch(BLANK); }
    // (and every food price in the world is at its ceiling)
    for (const s of o.settlements) expect(multsOf(o, s).food).toBe(ECON.ceiling);
  });
  it('a shortage that begins or ends is written down, for the ticker; a world remembers the newest', () => {
    const w = createWorld(SEEDS[2], 'normal'), o = w.overworld;
    advanceWorld(o, o.day + YEAR_DAYS * 30);
    expect(o.notes!.length).toBeGreaterThan(0);
    expect(o.notes!.length).toBeLessThanOrEqual(ECON.notesKept);
    for (const n of o.notes!) { expect(noteWords(o, n)).not.toMatch(BLANK); expect(noteWords(o, n)).toMatch(n.on ? /runs? short in / : / enough again\.$/); }
    expect([...o.notes!].sort((a, b) => a.day - b.day)).toEqual(o.notes);
    // (a place marked short of a good is one whose price for it has not yet come back down)
    for (const s of o.settlements) for (const g of s.short ?? []) expect(multsOf(o, s)[g]).toBeGreaterThan(ECON.easedAt - 1e-6);
    expect(tickerRows(w, false, 1e6).some((t) => /runs? short in /.test(t.what))).toBe(true);
  });
  it('the inspector\'s map of a price: every settlement with its price, and last season\'s trade along real roads', () => {
    const w = createWorld(SEEDS[0], 'normal'), o = w.overworld;
    for (const g of GOODS) {
      const m = marketMap(w, g);
      expect(m.places.length).toBe(o.settlements.length);
      for (const p of m.places) { const s = settlementAt(o, p.id)!; expect(p.mult).toBeCloseTo(multsOf(o, s)[g], 9); expect(p.price).toBe(gems(priceOf(o, s, g))); }
      for (const r of m.roads) { expect(roadsOf(o, r.a).some((x) => x.to === r.b), `${g}: no road from ${r.a} to ${r.b}`).toBe(true); expect(r.n).toBeGreaterThan(0); expect(r.n).toBeLessThanOrEqual(m.most); }
      expect(m.roads.length).toBeGreaterThan(0);
    }
  });
  it('the printed page of a world\'s markets reads whole, and touches nothing', () => {
    for (const seed of SEEDS.slice(0, 3)) {
      const o = makeWorld(seed), before = JSON.stringify(o), page = marketReport(o, [10]);
      expect(JSON.stringify(o)).toBe(before);
      expect(page).not.toMatch(BLANK);
      for (const head of ['# The markets of world', '## The markets today', '## Every settlement, and what a unit costs there', '## Three markets in full', '## Why prices are high', '## What moved along the roads last season', '## Shortages lately told', '### 10 years on']) expect(page).toContain(head);
      for (const s of o.settlements) expect(page).toContain(`**${s.name}**`);
    }
  });
});

describe('the owner\'s read of the printed markets (archive N133): capitals that buy, gluts that reach the floor, nothing sold that is dear, reasons that do not contradict', () => {
  it('a true glut reaches the floor of the price: a place keeps enough of a good for that', () => {
    expect(multOf(ECON.keep * 100, 100)).toBe(ECON.floor);
    expect(multOf(ECON.keep * 100 * 0.8, 100)).toBeGreaterThan(ECON.floor);
  });
  it('a capital\'s court grows with its kingdom, and a kingdom at war wants arms and bread for its host', () => {
    let wars = 0;
    for (const seed of SEEDS) {
      const o = makeWorld(seed);
      for (const s of o.settlements.filter((x) => isCapital(o, x))) {
        const w = wantsOf(o, s), heads = o.settlements.filter((x) => x.faction === s.faction).reduce((n, x) => n + x.people, 0);
        const part = (g: Good, k: string): number => w.parts[g].find((p) => p[0] === k)?.[1] ?? 0;
        expect(part('lux', 'court')).toBeCloseTo(ECON.cover.lux * (ECON.court.lux + heads * ECON.courtHead.lux), 6);
        expect(part('lux', 'court')).toBeGreaterThan(ECON.cover.lux * ECON.court.lux * 5); // (a court of a kingdom, not of a household)
        if (!warring(o, s.faction)) { expect(part('ore', 'arms')).toBe(0); expect(part('food', 'arms')).toBe(0); continue; }
        wars++;
        expect(part('ore', 'arms')).toBeCloseTo(ECON.cover.ore * heads * ECON.levy.ore, 6);
        expect(part('food', 'arms')).toBeCloseTo(ECON.cover.food * heads * ECON.levy.food, 6);
        expect(priceWords(o, s, 'food', w)).toMatch(/to feed its kingdom's host in the war/);
        // (the quick sum the season uses is the same number)
        const all = wantAll(o, s);
        for (const g of GOODS) expect(all[g]).toBeCloseTo(w.all[g], 6);
      }
    }
    expect(wars).toBeGreaterThan(3); // (a world is handed over at war)
  });
  it('a place does not sell a good down to where it would be dear there, unless it is starving and sells for grain', () => {
    let sold = 0, grain = 0;
    for (const seed of SEEDS) {
      const o = makeWorld(seed);
      for (let season = 0; season < 4; season++) {
        advanceWorld(o, o.day + YEAR_DAYS / 4);
        const before = copy(o), desks = desksOf(before);
        const starving = new Set(before.settlements.filter((s) => s.stores.food < foodNeed(s)).map((s) => s.id));
        trade(before);
        for (const f of before.flows ?? []) {
          if (starving.has(f.from)) continue;
          const s = settlementOf(before, f.from)!, want = desks.get(s.id)!.want[f.g];
          // (food is eaten a season at a time after the selling: what is left once this season is eaten is not dear)
          if (f.g === 'food') { grain++; expect(multOf(s.stores.food - foodNeed(s) - crownOf(before, s, 'food'), want), `seed ${seed}: ${s.name} sold ${f.n} food and is left dear once it has eaten`).toBeLessThanOrEqual(ECON.dear + 1e-6); continue; }
          sold++;
          expect(multOf(s.stores[f.g], want), `seed ${seed}: ${s.name} sold ${f.n} ${f.g} and is left dear`).toBeLessThanOrEqual(ECON.trade.sellUnder + 1e-6);
        }
      }
    }
    expect(sold).toBeGreaterThan(100);
    expect(grain).toBeGreaterThan(100);
  });
  it('what a place sold beyond what it bought is named among the reasons for a dear price, and what it bought beyond what it sold for a cheap one', () => {
    let out = 0, into = 0;
    for (const seed of SEEDS) {
      const o = makeWorld(seed);
      for (const s of o.settlements) for (const g of GOODS) {
        const line = bookOf(s, g)!, net = Math.round(line[SOLD] - line[BOUGHT]), p = priceParts(o, s, g), named = p.causes.find((c) => c.k === 'sold');
        if (Math.abs(net) >= 1 && Math.abs(net) >= ECON.soldNamed * useOf(o, s, g)) expect(named?.n, `${s.name}, ${g}`).toBe(net); else expect(named).toBeUndefined();
        if (!named) continue;
        const why = priceWhy(o, s, g);
        if (p.mult > 1 && net > 0) { out++; expect(why).toContain(`it exported ${net.toLocaleString('en-US')} to its neighbours last season`); }
        if (p.mult <= 1 && net < 0) { into++; expect(why).toContain(`it took in ${(-net).toLocaleString('en-US')} from its neighbours last season`); }
        if (p.mult > 1 && net < 0) expect(why).not.toContain('took in'); // (a dear price is not explained by what came in)
      }
    }
    expect(out).toBeGreaterThan(0);
    expect(into).toBeGreaterThan(0);
  });
  it('the short reason for a price names what a place is saving for only when that is a real share of what it wants', () => {
    let small = 0, large = 0;
    for (const seed of SEEDS) {
      const o = makeWorld(seed);
      for (const s of o.settlements) for (const g of GOODS) {
        const p = priceParts(o, s, g);
        if (p.mult <= 1) continue;
        const why = priceWhy(o, s, g);
        for (const [k, n] of p.wants) {
          if (k === 'use' || k === 'court') continue;
          const words = k === 'settlers' ? 'for the settlers it will send out' : k === 'rise' ? "for its Town Hall's next tier" : k === 'mend' ? 'to raise its fallen Town Hall again' : k === 'build' ? 'it means to raise' : 'in the war';
          if (n >= ECON.savingNamed * p.want) { large++; expect(why, `${s.name}, ${g}`).toContain(words); } else { small++; expect(why, `${s.name}, ${g}`).not.toContain(words); }
        }
      }
    }
    expect(small).toBeGreaterThan(5);
    expect(large).toBeGreaterThan(0);
  });
  it('food given to the hungry is not called tribute: no place without a liege "sent to its liege", and none without vassals was "sent by its vassals"', () => {
    let relief = 0;
    for (const seed of SEEDS) {
      const o = makeWorld(seed);
      for (let season = 0; season < 8; season++) {
        // (who answered to whom as the season began: a vassal that paid its tribute and was taken from its liege in the
        // same season did send it, and the words say so truly)
        const was = new Map(o.settlements.map((v) => [v.id, v.liege ?? null]));
        advanceWorld(o, o.day + YEAR_DAYS / 4);
        for (const s of o.settlements) for (const g of GOODS) {
          const words = priceWords(o, s, g), liege = o.settlements.find((v) => v.id === s.liege);
          if (!(liege && liege.faction === s.faction) && (was.get(s.id) ?? null) === null) expect(words, `seed ${seed}: ${s.name}, ${g}`).not.toMatch(/to its liege/);
          if (!o.settlements.some((v) => v.liege === s.id && v.faction === s.faction) && ![...was.values()].includes(s.id)) expect(words, `seed ${seed}: ${s.name}, ${g}`).not.toMatch(/its vassals sent it/);
          if (priceParts(o, s, g).causes.some((c) => c.k === 'relief')) { relief++; expect(g).toBe('food'); }
        }
      }
    }
    expect(relief).toBeGreaterThan(5);
  });
  it('"Luxuries run short", and every other good runs short', () => {
    const o = makeWorld(SEEDS[0]), s = o.settlements[0];
    expect(noteWords(o, { day: o.day, s: s.id, g: 'lux', on: true })).toMatch(/^Luxuries run short in /);
    for (const g of ['food', 'ore', 'wood'] as Good[]) expect(noteWords(o, { day: o.day, s: s.id, g, on: true })).toMatch(/^(Food|Ore|Wood) runs short in /);
  });
});

describe('THE ECONOMY\'S HEALTH: twenty worlds, each run fifty years with nobody acting in it (the owner\'s standing rule B3)', () => {
  const H = ECONOMY_HEALTH;
  let made: MarketWatch[] | null = null;
  const all = (): MarketWatch[] => (made ??= Array.from({ length: H.seeds }, (_, i) => watchMarkets(makeWorld((i + 1) * 7919), H.years, advanceWorld)));
  const OTHERS = ['ore', 'wood', 'lux'] as const;
  it('every store and every price is a number within its bounds, on every day looked at', () => {
    const faults = all().flatMap((w) => w.faults);
    expect(faults, faults.join('\n')).toEqual([]);
    for (const w of all()) for (const g of GOODS) { expect(w.low[g]).toBeGreaterThanOrEqual(ECON.floor - 1e-9); expect(w.high[g]).toBeLessThanOrEqual(ECON.ceiling + 1e-9); }
  }, 240_000);
  it('none is a dead market: every good is dearer in some places than in others, and things move along the roads', () => {
    for (const w of all()) {
      for (const g of OTHERS) expect(w.spreadOf(g), `world ${w.seed}: ${g} costs the same everywhere (${w.words()})`).toBeGreaterThanOrEqual(H.spread);
      expect(w.spreadOf('food'), `world ${w.seed}: food costs the same everywhere (${w.words()})`).toBeGreaterThanOrEqual(H.spreadFood);
      expect(w.loads, `world ${w.seed}: nothing moves (${w.words()})`).toBeGreaterThanOrEqual(H.loads);
      expect(w.dry, `world ${w.seed}: years in which nothing moved`).toBe(0);
    }
  }, 240_000);
  it('none is a world of want or of glut: no good is dear nearly everywhere and always, nor cheap', () => {
    let dear = 0, seen = 0;
    for (const w of all()) for (const g of GOODS) {
      expect(w.dearShare(g), `world ${w.seed}: ${g} is dear nearly always (${w.words()})`).toBeLessThanOrEqual(H.dearMost);
      expect(w.cheapShare(g), `world ${w.seed}: ${g} is cheap nearly always (${w.words()})`).toBeLessThanOrEqual(H.cheapMost);
      dear += w.dear[g]; seen += w.seen[g];
    }
    expect(dear / seen).toBeLessThanOrEqual(H.dearMean);
    expect(dear).toBeGreaterThan(0); // (and things are dear somewhere, sometimes: there is something to carry)
  }, 240_000);
  it('capitals are hungry buyers: luxuries and ore cost more than the usual there', () => {
    const mean = (g: Good): number => all().reduce((n, w) => n + w.crownMult(g), 0) / all().length;
    expect(mean('lux'), 'luxuries in the capitals').toBeGreaterThanOrEqual(H.crownLux);
    expect(mean('ore'), 'ore in the capitals').toBeGreaterThanOrEqual(H.crownOre);
    console.log(`in the capitals of twenty worlds, on an average day: food ${mean('food').toFixed(2)}, ore ${mean('ore').toFixed(2)}, wood ${mean('wood').toFixed(2)}, luxuries ${mean('lux').toFixed(2)} times the usual`);
  }, 240_000);
  it('most shortages end: in no world do many places stay short of a good for forty years', () => {
    // (a place that makes none of a good and has no neighbour with any to spare stays short of it: that is the
    // standing route for a trader, and a capital's court is always hungry. The line is that these are few)
    for (const w of all()) expect(w.stuckShare(H.stuckYears), `world ${w.seed}: ${w.stuck(H.stuckYears)} shortages of forty years (${w.words()})`).toBeLessThanOrEqual(H.stuckShare);
    const mean = all().reduce((n, w) => n + w.stuckShare(H.stuckYears), 0) / all().length;
    expect(mean, 'over all the worlds').toBeLessThanOrEqual(H.stuckMean);
    console.log(`shortages of more than forty years, a world: ${all().map((w) => w.stuck(H.stuckYears)).join(' ')}`);
    console.log(`the markets of twenty worlds over fifty years:\n${all().map((w) => `  world ${w.seed}: ${w.words()}`).join('\n')}`);
  }, 240_000);
});
