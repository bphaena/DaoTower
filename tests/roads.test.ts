// THE ROAD YOU WALK (Phase 3 of the overworld, piece 2; the plan is docs/OVERWORLD_PHASE3.md): a walk that can be
// stopped, lying in wait, a meeting as a map, robbing and being robbed, a price on your head, a camp's chest.
// The rules: src/sim/travel.ts, src/sim/roads.ts, src/sim/wanted.ts. The numbers: src/data/roads.ts.
import { describe, expect, it } from 'vitest';
import { ECON, GOOD_THING, MARKET } from '../src/data/economy';
import { CLOCK, GOODS, YEAR_DAYS } from '../src/data/overworld';
import { PARTY_KINDS } from '../src/data/parties';
import { ROAD, WANTED } from '../src/data/roads';
import { passTime } from '../src/sim/calendar';
import { floorPurse } from '../src/sim/ceiling';
import { packCount } from '../src/sim/inventory';
import { roadsOf, settlementAt, settlementOf, type Overworld, type Party, type Ref, type Settlement } from '../src/sim/overworld';
import { sendParty, stopsOf } from '../src/sim/parties';
import { askedOf, barred, fightersOf, loadWorth, metParty, noteRoad, roadLevel, robWagon, standing, tollOf, witnesses } from '../src/sim/roads';
import { heardRows, roadNoteWords } from '../src/sim/roadwords';
import { fromSave, toSave } from '../src/sim/save';
import { breakCamp, createWorld, enterPlace, enterTower, placeLines, ridesFrom, segmentAt, step } from '../src/sim/sim';
import { createTestWorld, restartTestRoom, stageParty } from '../src/sim/testroom';
import { leaveRoad, lieInWait, ride, travel, tripTo, waitChoice } from '../src/sim/travel';
import type { World } from '../src/sim/types';
import { cleanWanted, lawName, lawOf, payPrice, priceAt, priceBy, pricesOn, setPrice, wantedHere, wantedLine } from '../src/sim/wanted';
import { act, die, open, run } from './helpers';

const SEEDS = [7919, 23757, 63352];
const S = (s: Settlement): Ref => ({ kind: 'settlement', id: s.id });
const P = (id: number): Ref => ({ kind: 'place', id });
/** A new life at its home, with the roads empty: every party of a test is put there by the test. */
function fresh(seed = SEEDS[0]): { w: World; o: Overworld; home: number; next: number; days: number } {
  const w = createWorld(seed), o = w.overworld;
  o.parties = [];
  for (const n of o.nodes) n.camp = null;
  const road = roadsOf(o, o.home)[0];
  return { w, o, home: o.home, next: road.to, days: road.days };
}
/** A camp on the far end of the home's first road (or on a wild place beside it), with a band lying on that road all season. */
function band(o: Overworld, a: number, b: number, guards = 12): { camp: number; band: Party } {
  const camp = !settlementAt(o, b) ? b : a;
  o.nodes[camp].camp = { size: 48, since: o.day - 400 };
  const other = camp === b ? a : b;
  const p = sendParty(o, 'band', P(camp), [camp, other], o.day, P(other), guards, { days: 30 })!;
  o.nodes[camp].camp!.watch = other;
  return { camp, band: p };
}
/** A caravan of a settlement, half a day from setting out along a road, loaded (staged: its town's stores are not asked, src/sim/testroom.ts). */
function caravan(o: Overworld, from: Settlement, to: number, cargo = [0, 40, 12, 3], guards = 3): Party {
  return stageParty(o, 'caravan', from.node, to, o.day + 0.5, guards, cargo)!;
}
/** Everybody of the party met falls (as if cut down), but `spare` of them. */
function cutDown(w: World, spare = 0): void {
  const alive = w.enemies.filter((e) => !e.dead && e.slot !== undefined);
  for (const e of alive.slice(spare)) e.dead = true;
  if (w.floor.meet) w.floor.meet.fought = true;
  w.floor.truce = false;
}
const wagon = (w: World) => w.floor.props.find((q) => q.kind === 'wagon' && q.name !== 'yours')!;

describe('a walk: road by road, and stopped only when somebody stops you', () => {
  it('a clear road is the quick jump it was: you arrive on the day the signpost promised, and are told whom you passed', () => {
    const { w, o, home, next } = fresh();
    const t = tripTo(w, next)!, day0 = o.day;
    caravan(o, settlementAt(o, home)!, next);
    expect(travel(w, next)).toBe(true);
    expect(w.loc).toEqual({ kind: 'overworld', nodeId: next });
    expect(o.day).toBeCloseTo(day0 + t.days, 9);
    expect(w.events.some((e) => e.type === 'notice' && /On the road you passed a caravan/.test(e.text))).toBe(true);
    expect(w.events.some((e) => e.type === 'travel' && e.to === next && e.days === t.days)).toBe(true);
  });
  it('a band lying on your road stops you: a toll or a fight, and the way on is barred until one of them', () => {
    const { w, o, home, next } = fresh();
    const { camp, band: b } = band(o, home, next), p = w.players[0];
    p.gems = 300;
    const t = tripTo(w, next)!, day0 = o.day;
    expect(travel(w, next)).toBe(false);
    expect(w.loc.kind).toBe('road');
    if (w.loc.kind !== 'road') return;
    expect(w.loc.from).toBe(home); expect(w.loc.to).toBe(next); expect(w.loc.party).toBe(b.id);
    expect(w.loc.back + w.loc.left).toBeCloseTo(t.days, 9);
    expect(o.day).toBeCloseTo(day0 + w.loc.back, 9);
    expect(w.floor.truce).toBe(true);
    expect(w.floor.meet).toMatchObject({ party: b.id, ask: 'toll' });
    expect(p.menu?.kind).toBe('meet');
    expect(standing(w)).toBe(fightersOf(o, b)!.n);
    expect(barred(w)).toBe(true);
    expect(leaveRoad(w, next)).toBe(false); // (they bar the way on)
    // nobody moves while nobody has drawn steel
    const at = w.enemies.map((e) => [e.x, e.y]);
    run(w, {}, 120);
    expect(w.enemies.map((e) => [e.x, e.y])).toEqual(at);
    expect(o.day).toBeCloseTo(day0 + (w.loc as { back: number }).back, 9); // (and the clock stands: a meeting is a moment)
    // pay: a fifth of your gems, into the camp's chest
    expect(askedOf(w)).toBe(60); expect(tollOf(p)).toBe(60);
    act(w, { type: 'meetChoice', pay: true });
    expect(p.gems).toBe(240);
    expect(o.nodes[camp].camp!.chest![4]).toBe(60);
    expect(barred(w)).toBe(false);
    expect(p.menu).toBeNull();
    expect(leaveRoad(w, next)).toBe(true);
    expect(w.loc).toEqual({ kind: 'overworld', nodeId: next });
    expect(o.day).toBeCloseTo(day0 + t.days, 9);
    expect(pricesOn(o)).toEqual([]);
  });
  it('the way back is never barred; with too few gems they take what you have; a patrol on the road keeps them off', () => {
    const { w, o, home, next } = fresh();
    band(o, home, next);
    w.players[0].gems = 7;
    travel(w, next);
    expect(w.loc.kind).toBe('road');
    expect(askedOf(w)).toBe(7);
    const day = o.day, back = (w.loc as { back: number }).back;
    expect(leaveRoad(w, home)).toBe(true);
    expect(w.loc).toEqual({ kind: 'overworld', nodeId: home });
    expect(o.day).toBeCloseTo(day + back, 9);
    // a patrol walking that road on those days: nobody is stopped
    const f = fresh();
    band(f.o, f.home, f.next);
    sendParty(f.o, 'patrol', S(settlementAt(f.o, f.home)!), [f.home, f.next], f.o.day - 0.2, P(f.next), 6, { n: 20 });
    expect(travel(f.w, f.next)).toBe(true);
  });
  it('refusing is a fight; a band beaten on the road is off it for the season, and its dead are its camp\'s', () => {
    const { w, o, home, next } = fresh();
    const { camp, band: b } = band(o, home, next, 12);
    travel(w, next);
    act(w, { type: 'meetChoice', pay: false });
    expect(w.floor.truce).toBe(false);
    expect(w.floor.meet!.fought).toBe(true);
    cutDown(w);
    expect(barred(w)).toBe(false);
    expect(leaveRoad(w, next)).toBe(true);
    expect(o.parties!.includes(b)).toBe(false);
    expect(o.nodes[camp].camp!.size).toBe(36);
    expect(o.nodes[camp].camp!.watch).toBeUndefined();
    expect(pricesOn(o)).toEqual([]); // (bandits have no law)
  });
});

describe('lying in wait, and robbing', () => {
  it('somebody comes: you see who, and stop them or let them pass; nobody comes: the days are gone', () => {
    const { w, o, home, next } = fresh();
    const day0 = o.day;
    expect(lieInWait(w, next)).toBe(true);
    expect(o.day).toBeCloseTo(day0 + ROAD.waitMost, 9);
    expect(w.wait).toBeUndefined();
    const c = caravan(o, settlementAt(o, home)!, next), day1 = o.day;
    lieInWait(w, next);
    expect(w.wait).toMatchObject({ party: c.id, to: next });
    expect(w.players[0].menu?.kind).toBe('wait');
    expect(o.day).toBeCloseTo(day1 + 0.5, 9);
    // let it pass: the wait goes on to its end
    act(w, { type: 'waitChoice', stop: false });
    expect(w.wait).toBeUndefined();
    expect(o.day).toBeCloseTo(day1 + ROAD.waitMost, 9);
    expect(w.loc.kind).toBe('overworld');
  });
  it('a stopped caravan stands in truce; a hand on its cart draws steel; with nobody left to guard it, its load is yours, out of its town\'s books', () => {
    const { w, o, home, next } = fresh();
    const town = settlementAt(o, home)!, c = caravan(o, town, next), p = w.players[0];
    lieInWait(w, next);
    act(w, { type: 'waitChoice', stop: true });
    expect(w.loc.kind).toBe('road');
    expect(w.floor.truce).toBe(true);
    expect(w.floor.meet!.ask).toBeUndefined();
    // (its guards are its town's to count, by what it carries: every one of them stands on the road)
    expect(c.guards).toBeGreaterThanOrEqual(3);
    expect(standing(w)).toBe(fightersOf(o, c)!.n);
    expect(w.floor.props.filter((q) => q.kind === 'wagon').length).toBeGreaterThanOrEqual(1);
    // a hand on the cart (the caravan loaded itself as it left, by its town's stores: whatever that is, it is whole units)
    const load = [...c.cargo!];
    expect(load.some((n) => n > 0)).toBe(true);
    robWagon(w, p, wagon(w));
    expect(w.floor.truce).toBe(false);
    expect(c.cargo).toEqual(load);
    cutDown(w);
    const lostBefore = [0, 1, 2, 3].map((k) => town.road?.[k * 3 + 2] ?? 0);
    robWagon(w, p, wagon(w));
    // into the pack as far as there is room (a stack holds MARKET.stack), and the rest stays on the cart
    const took = load.map((n) => Math.min(n, MARKET.stack));
    expect(c.cargo).toEqual(load.map((n, k) => n - took[k]));
    GOODS.forEach((g, k) => expect(packCount(p, GOOD_THING[g])).toBe(took[k]));
    expect([0, 1, 2, 3].map((k) => (town.road?.[k * 3 + 2] ?? 0) - lostBefore[k])).toEqual(took);
    expect(w.floor.meet!.took).toBe(GOODS.reduce((n, g, k) => n + took[k] * ECON.base[g], 0));
    expect(wagon(w).open).toBe(load.every((n, k) => n === took[k]));
    expect(roadNoteWords(o, o.roadNotes![o.roadNotes!.length - 1])).toMatch(/^You stopped a caravan of .+ on its way to .+: .+ lost\.$/);
    expect(w.events.some((e) => e.type === 'notice' && /^Taken: /.test(e.text))).toBe(true);
    // nobody lived to tell: no price
    leaveRoad(w, home);
    expect(pricesOn(o)).toEqual([]);
    expect(c.guards).toBe(0);
    // (what is left on the cart goes on its way: the cart is still on the roads after a save, and is not told as robbed by bandits)
    expect(c.hit).toBe(-1);
    const back = fromSave(JSON.parse(JSON.stringify(toSave(w))), 5)!;
    const again = (back.overworld.parties ?? []).find((x) => x.id === c.id);
    expect(again).toBeTruthy();
    expect(again!.cargo).toEqual(c.cargo);
  });
  it('THE LAST OF A CART\'S PEOPLE RUNS: he guards nothing, the cart is emptied, and at the gate he is away to tell: a price of twice what you took', () => {
    const { w, o, home, next } = fresh();
    const town = settlementAt(o, home)!, p = w.players[0];
    caravan(o, town, next, [0, 40, 12, 3], 4);
    lieInWait(w, next);
    act(w, { type: 'waitChoice', stop: true });
    const stood = w.floor.meet!.stood;
    expect(stood).toBeGreaterThanOrEqual(ROAD.runs.least);
    cutDown(w, 2);
    // (two still guard it: nobody runs, and nothing is taken)
    run(w, {}, 5);
    expect(w.enemies.some((e) => e.runs)).toBe(false);
    robWagon(w, p, wagon(w));
    expect(packCount(p, GOOD_THING.ore)).toBe(0);
    cutDown(w, 1);
    p.invuln = 600;
    run(w, {}, 2);
    const last = w.enemies.find((e) => !e.dead && e.slot !== undefined)!;
    expect(last.runs).toBe(ROAD.runs.pace);
    expect(w.events.some((e) => e.type === 'notice' && /^The last of them runs for the gate\./.test(e.text))).toBe(true);
    // he makes for the gate away from you, and fights nobody on the way
    const away = Math.sign(last.homeX - p.x), x0 = last.x, hp = p.hp;
    expect(Math.sign(last.x - p.x) || away).toBe(away);
    run(w, {}, 30);
    expect(Math.sign(last.x - x0)).toBe(away);
    expect(p.hp).toBe(hp);
    // while he runs the cart is nobody's to guard
    expect(standing(w)).toBe(0);
    expect(witnesses(w)).toBe(1);
    robWagon(w, p, wagon(w));
    expect(packCount(p, GOOD_THING.ore)).toBe(40);
    const took = w.floor.meet!.took;
    expect(took).toBe(40 * ECON.base.ore + 12 * ECON.base.wood + 3 * ECON.base.lux);
    // at the gate he is gone from the map, and counted
    for (let i = 0; i < 60 * 40 && !w.floor.meet!.fled; i++) run(w);
    expect(w.floor.meet!.fled).toBe(1);
    expect(w.enemies.includes(last)).toBe(false);
    expect(witnesses(w)).toBe(1);
    expect(w.events.some((e) => e.type === 'notice' && /^He is away down the road\./.test(e.text))).toBe(true);
    leaveRoad(w, home);
    const by = lawOf(o, town);
    expect(priceBy(o, by)).toBe(Math.max(WANTED.least, WANTED.times * took));
    expect(priceBy(o, by)).toBeGreaterThan(WANTED.least);
    expect(w.events.some((e) => e.type === 'notice' && new RegExp(`^One of them lived to tell: .+ has a price of ${(WANTED.times * took).toLocaleString('en-US')} gems on your head`).test(e.text))).toBe(true);
    expect(lawName(o, by).length).toBeGreaterThan(3);
  });
  it('...cut him down before the gate and nobody tells: no price. He lives to tell if you leave while he still runs. Bandits and patrols never run', () => {
    {
      const { w, o, home, next } = fresh();
      const town = settlementAt(o, home)!, p = w.players[0];
      caravan(o, town, next, [0, 40, 12, 3], 4);
      lieInWait(w, next);
      act(w, { type: 'waitChoice', stop: true });
      cutDown(w, 1);
      p.invuln = 600;
      run(w, {}, 2);
      const last = w.enemies.find((e) => e.runs)!;
      robWagon(w, p, wagon(w));
      last.dead = true;
      run(w, {}, 5);
      expect(witnesses(w)).toBe(0);
      leaveRoad(w, home);
      expect(pricesOn(o)).toEqual([]);
    }
    {
      const { w, o, home, next } = fresh();
      const town = settlementAt(o, home)!, p = w.players[0];
      caravan(o, town, next, [0, 40, 12, 3], 4);
      lieInWait(w, next);
      act(w, { type: 'waitChoice', stop: true });
      cutDown(w, 1);
      p.invuln = 600;
      run(w, {}, 2);
      robWagon(w, p, wagon(w));
      const took = w.floor.meet!.took;
      leaveRoad(w, home);
      expect(priceBy(o, lawOf(o, town))).toBe(WANTED.times * took);
    }
    {
      const { w, o, home, next } = fresh();
      band(o, home, next);
      travel(w, next);
      expect(w.loc.kind).toBe('road');
      cutDown(w, 1);
      w.players[0].invuln = 600;
      run(w, {}, 30);
      expect(w.enemies.some((e) => e.runs)).toBe(false);
      expect(w.floor.meet!.ran).toBeUndefined();
    }
  });
});

describe('a price on your head', () => {
  it('shuts that law\'s carriages and ledgers, is said where it is kept, is paid at its Town Hall, and is forgotten in time', () => {
    const { w, o, home } = fresh();
    const town = settlementAt(o, home)!, by = lawOf(o, town), p = w.players[0];
    expect(setPrice(o, by, 120)).toBe(120);
    expect(setPrice(o, by, 30)).toBe(150);
    expect(priceAt(o, town)).toBe(150); expect(wantedHere(w)).toBe(150);
    expect(wantedLine(o, town, true)).toMatch(/has a price of 150 gems on your head\.$/);
    expect(placeLines(w, home).join(' ')).toMatch(/a price of 150 gems on your head/);
    expect(ridesFrom(w)).toEqual([]);
    enterPlace(w, home);
    expect(w.events.some((e) => e.type === 'notice' && /a price of 150 gems on your head/.test(e.text))).toBe(true);
    p.gems = 100;
    expect(payPrice(w, p)).toBe(false);
    p.gems = 200;
    expect(payPrice(w, p)).toBe(true);
    expect(p.gems).toBe(50); expect(pricesOn(o)).toEqual([]);
    // forgotten after its years
    setPrice(o, by, 80);
    o.day += WANTED.years * YEAR_DAYS + 1;
    expect(pricesOn(o)).toEqual([]);
    // a damaged save's prices are dropped, a whole one kept
    o.wanted = [{ by, gems: 60, day: o.day }, { by: { kind: 'faction', id: 999 }, gems: 10, day: o.day }, { by, gems: NaN, day: o.day }] as never;
    cleanWanted(o);
    expect(o.wanted).toEqual([{ by, gems: 60, day: o.day }]);
  });
  it('its patrols stop you on the road and ask it; paid, they stand aside; a soft floor stays: shops, boards, healers, inns and your home never shut', () => {
    const { w, o, home, next } = fresh();
    const town = settlementAt(o, home)!, by = lawOf(o, town), p = w.players[0];
    setPrice(o, by, 90);
    const patrol = sendParty(o, 'patrol', S(town), [home, next], o.day - 0.2, P(next), 6, { n: 20 })!;
    p.gems = 500;
    expect(travel(w, next)).toBe(false);
    expect(w.floor.meet).toMatchObject({ party: patrol.id, ask: 'price' });
    expect(askedOf(w)).toBe(90);
    act(w, { type: 'meetChoice', pay: true });
    expect(p.gems).toBe(410); expect(pricesOn(o)).toEqual([]);
    expect(leaveRoad(w, next)).toBe(true);
    // the soft floor
    const f = fresh(SEEDS[1]);
    setPrice(f.o, lawOf(f.o, settlementAt(f.o, f.home)!), 500);
    enterPlace(f.w, f.home);
    for (const kind of ['shop', 'healer', 'storage', 'board', 'waystone', 'home'] as const) expect(f.w.floor.props.some((q) => q.kind === kind), kind).toBe(true);
    // (and each of them serves you: the board sells, the healer heals, the shop sells qi)
    const q = f.w.players[0];
    q.gems = 5000; q.hp = 1;
    open(f.w, 'board'); act(f.w, { type: 'buyGood', g: 'food', n: 1 });
    expect(packCount(q, GOOD_THING.food)).toBe(1);
    open(f.w, 'healer'); act(f.w, { type: 'heal' });
    expect(q.hp).toBe(q.maxHp);
    const gems = q.gems;
    open(f.w, 'shop'); act(f.w, { type: 'buyQi' });
    expect(q.gems).toBeLessThan(gems);
    // but its ledger is shut: a deed is refused with the reason, and no gems change hands
    const hall = f.w.floor.props.find((x) => x.kind === 'building' && x.look === 'hall');
    if (hall) {
      const had = q.gems, town = settlementAt(f.o, f.home)!;
      q.menu = null; q.x = hall.x; q.y = hall.y + 48; run(f.w, { interact: true });
      expect(f.w.players[0].menu?.kind).toBe('hall');
      f.w.events.length = 0;
      act(f.w, { type: 'deed', slot: 0 });
      expect(q.gems).toBe(had); expect(town.deeds ?? {}).toEqual({});
      expect(f.w.events.some((e) => e.type === 'notice' && /ledger is shut to you/.test(e.text))).toBe(true);
      // paid there by the key of its screen, the ledger opens again
      act(f.w, { type: 'payPrice' });
      expect(q.gems).toBe(had - 500); expect(pricesOn(f.o)).toEqual([]);
    }
  });
});

describe('what is never saved, and what a camp keeps', () => {
  it('a save made on a road wakes you in the place you left; the world keeps what happened', () => {
    const { w, o, home, next } = fresh();
    band(o, home, next);
    travel(w, next);
    expect(w.loc.kind).toBe('road');
    const back = fromSave(JSON.parse(JSON.stringify(toSave(w))), 5)!;
    expect(back.loc).toEqual({ kind: 'overworld', nodeId: home });
    expect(back.overworld.day).toBeCloseTo(o.day, 9);
  });
  it('a camp\'s chest lies where the camp stood when it is broken: every unit of it was taken from somebody', () => {
    const { w, o } = fresh();
    const at = o.nodes.find((n) => !settlementAt(o, n.id) && roadsOf(o, n.id).length > 0 && n.id !== o.home)!.id;
    o.nodes[at].camp = { size: 40, since: o.day - 100, chest: [10, 20, 0, 3, 75] };
    enterPlace(w, at);
    const before = w.pickups.length;
    breakCamp(w, at);
    const bundle = w.pickups.slice(before).find((k) => k.pack);
    expect(bundle?.pack).toEqual({ [GOOD_THING.food]: 10, [GOOD_THING.ore]: 20, [GOOD_THING.lux]: 3 });
    expect(o.nodes[at].camp).toBeNull();
  });
  it('word from the road: a board tells what its place has heard of prices elsewhere, and how old the word is', () => {
    const { o, home, next } = fresh();
    const town = settlementAt(o, home)!, far = settlementAt(o, next) ?? o.settlements.find((s) => s !== town)!;
    town.heard = [{ k: 'prices', of: S(far), v: [120, 80, 100, 250], day: o.day - 12 }];
    expect(heardRows(o, town)).toEqual([{ node: far.node, name: far.name, mult: [1.2, 0.8, 1, 2.5], days: 12 }]);
  });
  it('the people of a road are as strong as the road is far from home, and every kind that can be met has fighters that exist', () => {
    const { o, home, next } = fresh();
    expect(roadLevel(o, home, next)).toBe(ROAD.level.base);
    for (const n of o.nodes) for (const r of roadsOf(o, n.id)) { const L = roadLevel(o, n.id, r.to); expect(L).toBeGreaterThanOrEqual(1); expect(L).toBeLessThanOrEqual(ROAD.level.most); }
    expect(loadWorth({ cargo: [1, 1, 1, 1], gems: 5 } as Party)).toBe(ECON.base.food + ECON.base.ore + ECON.base.wood + ECON.base.lux + 5);
    expect(Object.values(PARTY_KINDS).filter((k) => k.fighters).length).toBeGreaterThanOrEqual(4);
    void step; void settlementOf; void noteRoad;
  });
});

describe('the test room\'s two scenes on a road', () => {
  it('THE ROAD: AN AMBUSH: a loaded caravan stands in truce at the scene\'s own strength; robbed, nothing is saved and no price is set', () => {
    const w = createTestWorld(11, 'ambush'), o = w.overworld, p = w.players[0];
    expect(w.loc.kind).toBe('road');
    expect(w.floor.truce).toBe(true);
    expect(standing(w)).toBe(5);
    expect(w.enemies.every((e) => e.level === 4)).toBe(true);
    expect(w.floor.props.filter((q) => q.kind === 'wagon').length).toBe(2);
    expect(p.menu).toBeNull();
    // nobody moves; a hand on the cart draws steel; then they come
    run(w, {}, 60);
    expect(w.floor.truce).toBe(true);
    robWagon(w, p, wagon(w));
    expect(w.floor.truce).toBe(false);
    cutDown(w);
    robWagon(w, p, wagon(w));
    expect(packCount(p, GOOD_THING.ore)).toBe(60); expect(packCount(p, GOOD_THING.lux)).toBe(12);
    expect(leaveRoad(w, (w.loc as { to: number }).to)).toBe(false); // (the road leads nowhere from the test room)
    expect(pricesOn(o)).toEqual([]);
    // everyone falls: the scene starts over, the cart loaded again
    restartTestRoom(w);
    expect(standing(w)).toBe(5); expect(w.floor.truce).toBe(true);
    expect(metParty(w)!.cargo).toEqual([30, 60, 40, 12]);
  });
  it('THE ROAD: A TOLL: bandits bar the way and ask a fifth of your gems; paid, they stand aside; refused, they fight', () => {
    const w = createTestWorld(11, 'toll'), p = w.players[0];
    expect(w.loc.kind).toBe('road');
    expect(w.floor.meet?.ask).toBe('toll');
    expect(p.menu?.kind).toBe('meet');
    expect(p.gems).toBe(400); expect(askedOf(w)).toBe(80);
    expect(standing(w)).toBe(5);
    expect(barred(w)).toBe(true);
    act(w, { type: 'meetChoice', pay: true });
    expect(p.gems).toBe(320); expect(barred(w)).toBe(false); expect(w.floor.truce).toBe(true);
    const again = createTestWorld(11, 'toll');
    act(again, { type: 'meetChoice', pay: false });
    expect(again.floor.truce).toBe(false);
    const at = again.enemies.map((e) => e.x + e.y).join();
    run(again, {}, 90);
    expect(again.enemies.map((e) => e.x + e.y).join()).not.toBe(at); // (steel is drawn: they move)
  });
});

describe('an outlaw\'s living (the plan\'s hole 5: new gems from nowhere)', () => {
  it('an outlaw\'s best season earns no more than the same time in the Tower', () => {
    // THE OUTLAW'S CEILING: everything that rides in a wagon along ANY road beside the best place in the world to
    // lie in wait, for a whole season, taken whole: every party stopped, every guard cut down, every unit carried
    // off and sold at the usual price. (Nobody can do it: you lie beside one road at a time, a stack holds
    // MARKET.stack, and a market's purse runs dry.) Against THE SAME TIME IN THE TOWER: a season outdoors is
    // ${CLOCK.seasonDays} days of ${CLOCK.daySeconds.overworld} seconds, about the time a new cultivator takes to
    // climb the first land, the poorest floors of the whole Tower.
    for (const seed of SEEDS) {
      const w = createWorld(seed), o = w.overworld;
      const worth = new Map<string, number>(); // (a party on a road: the most it was worth there)
      for (let t = 0; t < CLOCK.seasonDays * 4; t++) {
        passTime(w, 0.25);
        for (const p of o.parties ?? []) {
          if (!PARTY_KINDS[p.kind]?.wagon) continue;
          const st = stopsOf(o, p);
          for (let i = 1; i < st.nodes.length; i++) {
            if (o.day < st.days[i - 1] || o.day > st.days[i]) continue;
            for (const node of [st.nodes[i - 1], st.nodes[i]]) worth.set(`${p.id}@${node}`, Math.max(worth.get(`${p.id}@${node}`) ?? 0, loadWorth(p)));
          }
        }
      }
      const byPlace = new Map<number, number>();
      for (const [key, n] of worth) { const node = Number(key.split('@')[1]); byPlace.set(node, (byPlace.get(node) ?? 0) + n); }
      const outlaw = Math.max(0, ...byPlace.values());
      const climb = createWorld(seed);
      let tower = 0;
      for (let f = 0; f < segmentAt(climb.run, 0).floors.length; f++) { enterTower(climb, 0, f); tower += floorPurse(climb); }
      expect(outlaw, `seed ${seed}: an outlaw's ceiling ${Math.round(outlaw)}, the first land of the Tower ${Math.round(tower)}`).toBeGreaterThan(0);
      expect(outlaw, `seed ${seed}: an outlaw's ceiling ${Math.round(outlaw)}, the first land of the Tower ${Math.round(tower)}`).toBeLessThanOrEqual(tower);
    }
  }, 60_000);
});

describe('more of the walk: the rest of the way, a hired carriage, a death, and watching', () => {
  /** A way of three places from the home (two roads), if this world has one. */
  function threePlaces(w: World): number[] | null {
    const o = w.overworld;
    for (const r of roadsOf(o, o.home)) for (const r2 of roadsOf(o, r.to)) if (r2.to !== o.home && tripTo(w, r2.to)?.via.join() === [o.home, r.to, r2.to].join()) return [o.home, r.to, r2.to];
    return null;
  }
  it('stopped on the first of two roads and let through, you walk on along the rest of your way, and arrive on the promised day', () => {
    let tried = 0;
    for (const seed of [...SEEDS, 4242, 101, 202]) {
      const { w, o } = fresh(seed), way = threePlaces(w);
      if (!way) continue;
      tried++;
      const t = tripTo(w, way[2])!, day0 = o.day;
      band(o, way[0], way[1], 400); // (a host of a band: it stops you for certain... or nearly; the dice are the road's)
      w.players[0].gems = 100;
      const arrived = travel(w, way[2]);
      if (arrived) continue;
      expect(w.loc).toMatchObject({ kind: 'road', from: way[0], to: way[1], rest: [way[2]] });
      act(w, { type: 'meetChoice', pay: true });
      expect(leaveRoad(w, way[1])).toBe(true);
      expect(w.loc).toEqual({ kind: 'overworld', nodeId: way[2] });
      expect(o.day).toBeCloseTo(day0 + t.days, 6);
      return;
    }
    expect(tried, 'no world of these had a way of two roads from home').toBeGreaterThan(0);
  });
  it('a hired carriage is stopped by the same rule; your carriage stands on the road behind you; let through, it drives on', () => {
    for (const seed of [...SEEDS, 4242, 101, 202]) {
      const { w, o } = fresh(seed), p = w.players[0];
      const post = o.settlements.find((s) => { enterPlace(w, s.node); return ridesFrom(w).length > 0; });
      if (!post) continue;
      const r = ridesFrom(w)[0], day0 = o.day;
      band(o, r.via[0], r.via[1], 400);
      p.gems = r.price + 200;
      expect(ride(w, p, r.to)).toBe(true);
      if (w.loc.kind !== 'road') continue; // (the road's dice let it by: another world)
      expect(w.loc.by).toBe('carriage');
      expect(w.floor.props.some((q) => q.kind === 'wagon' && q.name === 'yours')).toBe(true);
      expect(w.floor.meet?.ask).toBe('toll');
      act(w, { type: 'meetChoice', pay: true });
      expect(leaveRoad(w, r.via[1])).toBe(true);
      expect(w.loc).toEqual({ kind: 'overworld', nodeId: r.to });
      expect(o.day).toBeCloseTo(day0 + r.days, 6);
      return;
    }
    throw new Error('no carriage of these worlds was stopped');
  });
  it('walking and watching, you stop for whoever you meet: they stand in truce and ask nothing, and both gates are open', () => {
    const { w, o, home, next } = fresh();
    const c = caravan(o, settlementAt(o, home)!, next);
    c.left = o.day; // (it sets out as you do)
    expect(travel(w, next, true)).toBe(false);
    expect(w.loc).toMatchObject({ kind: 'road', party: c.id });
    expect(w.floor.truce).toBe(true);
    expect(w.floor.meet?.ask).toBeUndefined();
    expect(barred(w)).toBe(false);
    expect(w.players[0].menu).toBeNull();
    expect(leaveRoad(w, next)).toBe(true);
    expect(pricesOn(o)).toEqual([]); // (stopping somebody is no crime)
  });
  it('a death on a road: the meeting is settled, and you wake in your bed as from anywhere else', () => {
    const { w, o, home, next } = fresh();
    const town = settlementAt(o, home)!;
    caravan(o, town, next);
    lieInWait(w, next);
    act(w, { type: 'waitChoice', stop: true });
    expect(w.loc.kind).toBe('road');
    act(w, { type: 'closeMenu' });
    robWagon(w, w.players[0], wagon(w)); // (steel is drawn, and they are many)
    die(w);
    expect(w.loc.kind).not.toBe('road');
    expect(w.status).toBe('playing');
    expect(priceBy(o, lawOf(o, town))).toBe(WANTED.least); // (they all lived to tell of it)
  });
});
