// THE ROADS, MET IN THE OPEN (Phase 3 of the overworld, piece 2, whose rules these are; rewritten on the one land for
// the continuous world, piece 3: docs/OVERWORLD_CONTINUOUS.md): the quick walk that stops only where somebody would
// stop you, a band that steps out of its trees, a cart broken open and its real load, the last guard who runs, a
// price on your head and the patrol that comes for it, a camp's chest.
// The rules: src/sim/travel.ts, src/sim/roads.ts, src/sim/carts.ts, src/sim/muster.ts, src/sim/wanted.ts.
// The numbers: src/data/roads.ts, src/data/muster.ts. Setting a party down and writing it back: tests/muster.test.ts.
import { describe, expect, it } from 'vitest';
import { PLAYER, TILE } from '../src/data/balance';
import { ECON, GOOD_THING, MARKET } from '../src/data/economy';
import { CARTS, MUSTER } from '../src/data/muster';
import { ALARM } from '../src/data/spine';
import { CLOCK, GOODS, YEAR_DAYS } from '../src/data/overworld';
import { PARTY_KINDS } from '../src/data/parties';
import { ROAD, WANTED } from '../src/data/roads';
import { passTime } from '../src/sim/calendar';
import { floorPurse } from '../src/sim/ceiling';
import { dist, hurtEnemy } from '../src/sim/core';
import { addToPack, packCount } from '../src/sim/inventory';
import { tileAtWorld } from '../src/sim/map';
import { ambushAt } from '../src/sim/muster';
import { roadsOf, settlementAt, towerOf, type Overworld, type Party, type Ref, type Settlement } from '../src/sim/overworld';
import { sendParty, stopsOf } from '../src/sim/parties';
import { askedOf, asking, fightersOf, loadWorth, meetLine, mustersOf, partyOf, peopleOf, roadLevel, standing, tollOf, wagonsOf, witnesses } from '../src/sim/roads';
import { heardRows, roadNoteWords } from '../src/sim/roadwords';
import { fromSave, toSave } from '../src/sim/save';
import { breakCamp, createWorld, enterPlace, enterTower, placeLines, ridesFrom, segmentAt } from '../src/sim/sim';
import { createTestWorld, restartTestRoom, stageParty } from '../src/sim/testroom';
import { lieInWait, ride, travel, tripTo } from '../src/sim/travel';
import { T_PATH, type Enemy, type Muster, type World } from '../src/sim/types';
import { cleanWanted, lawName, lawOf, payPrice, priceAt, priceBy, pricesOn, setPrice, wantedHere, wantedLine } from '../src/sim/wanted';
import { hereFloor } from '../src/sim/here';
import { act, coming, die, emptyRoads, gather, goFar, noWords, open, roadSpots, run, standOnRoad, strike, walkTo } from './helpers';

const SEEDS = [7919, 23757, 63352];
const S = (s: Settlement): Ref => ({ kind: 'settlement', id: s.id });
const P = (id: number): Ref => ({ kind: 'place', id });
const fresh = emptyRoads;
const notices = (w: World): string[] => w.events.filter((e) => e.type === 'notice').map((e) => (e as { text: string }).text);
const texts = (w: World): string[] => w.events.filter((e) => e.type === 'text').map((e) => (e as { text: string }).text);
const bodiesOf = (w: World, p: Party): Enemy[] => w.enemies.filter((e) => e.party === p.id && !e.dead);
const cartsOf = (w: World, p: Party): Enemy[] => bodiesOf(w, p).filter((e) => e.cart);
const tiles = (a: { x: number; y: number }, b: { x: number; y: number }): number => dist(a.x, a.y, b.x, b.y) / TILE;

/** A road out of a settlement to a wild place, with a camp there and its band lying on that road all season: [the settlement's place, the camp's place]. */
function banded(o: Overworld, guards = 12, own = false): { a: number; camp: number; band: Party } {
  const wild = o.nodes.find((n) => !settlementAt(o, n.id) && n.id !== towerOf(o) && roadsOf(o, n.id).some((r) => settlementAt(o, r.to)))!;
  const a = roadsOf(o, wild.id).find((r) => settlementAt(o, r.to))!.to;
  wild.camp = { size: 48, since: o.day - 400, watch: a, ...(own ? { own: true } : {}) } as never;
  const band = sendParty(o, 'band', P(wild.id), [wild.id, a], o.day - 1, P(a), guards, { days: 30 })!;
  return { a, camp: wild.id, band };
}
/** The first player walks the road from `a` toward `b` on their own feet, from where they stand, until something is so (or the road ends). What the rules told on the way is kept in the world's events. */
function walkOn(w: World, a: number, b: number, until: () => boolean, most = 60 * 90): boolean {
  const p = w.players[0], spots = roadSpots(w, a, b), kept: World['events'] = [];
  let k = 0, bd = Infinity;
  spots.forEach((s, i) => { const d = dist(s.x, s.y, p.x, p.y); if (d < bd) { bd = d; k = i; } });
  let steps = 0;
  for (k = Math.min(spots.length - 1, k + 1); k < spots.length && steps < most && !until(); k++) {
    for (; steps < most && !until() && dist(spots[k].x, spots[k].y, p.x, p.y) > 20 && !p.menu; steps++) {
      const dx = spots[k].x - p.x, dy = spots[k].y - p.y;
      run(w, { moveX: Math.abs(dx) > 6 ? Math.sign(dx) : 0, moveY: Math.abs(dy) > 6 ? Math.sign(dy) : 0 });
      kept.push(...w.events); w.events.length = 0;
    }
    if (p.menu) break;
  }
  w.events.push(...kept);
  return until();
}
/** The quick walk toward a band's road is stopped short of it: the party of players stands on the real road, and the band is bodies in its trees. */
function stoppedByBand(seed = SEEDS[0], gems = 300, guards = 12) {
  const f = fresh(seed), { w, o } = f, b = banded(o, guards), p = w.players[0];
  enterPlace(w, b.a);
  p.gems = gems;
  w.events.length = 0;
  const t = tripTo(w, b.camp)!, day0 = o.day;
  expect(travel(w, b.camp)).toBe(false);
  run(w, {}, 30);
  const m = mustersOf(w).find((x) => x.party === b.band.id)!;
  return { ...f, ...b, p, t, day0, m, amb: ambushAt(o, b.a, b.camp)! };
}
/** A caravan of the home at its road's ambush place, where the party of players stands. */
function met(guards = 4, cargo = [0, 40, 12, 3], seed = SEEDS[0]) {
  const f = fresh(seed), { w, o, home, next } = f, town = settlementAt(o, home)!;
  const c = coming(o, 'caravan', home, next, 8, guards, cargo);
  standOnRoad(w, home, next);
  run(w, {}, 30);
  const m = mustersOf(w)[0];
  w.events.length = 0;
  return { ...f, town, c, m, p: w.players[0] };
}
/** Everybody of a party falls but `spare` of them. */
function cutDown(w: World, m: Muster, spare = 0): void { for (const e of peopleOf(w, m).filter((x) => !x.runs).slice(spare)) strike(w, e); }

describe('the quick walk: road by road, and stopped only where somebody would stop you', () => {
  it('a clear road is the quick jump it was: you arrive on the day the signpost promised, and are told whom you passed', () => {
    const { w, o, home, next } = fresh();
    const t = tripTo(w, next)!, day0 = o.day;
    stageParty(o, 'caravan', home, next, o.day + 0.5, 3, [0, 40, 12, 3]);
    expect(travel(w, next)).toBe(true);
    expect(w.loc).toEqual({ kind: 'overworld', nodeId: next });
    expect(o.day).toBeCloseTo(day0 + t.days, 9);
    expect(notices(w).some((x) => /On the road you passed a caravan/.test(x))).toBe(true);
    expect(w.events.some((e) => e.type === 'travel' && e.to === next && e.days === t.days)).toBe(true);
    expect(mustersOf(w)).toHaveLength(0);
  });

  it('a band lying on your road stops the walk: you stand on the real road short of it, it lies in its trees, steps out as you come, and asks its toll; paid, it stands aside', () => {
    const s = stoppedByBand(), { w, o, p, m, amb } = s;
    expect(w.loc).toEqual({ kind: 'land', near: s.a });
    // on the road itself, ROAD.short tiles short of the ambush place, on the day you would have come there
    expect(tileAtWorld(w.floor, p.x, p.y)).toBe(T_PATH);
    expect(tiles(p, amb)).toBeGreaterThan(ROAD.short - 6); expect(tiles(p, amb)).toBeLessThanOrEqual(ROAD.short + 1);
    expect(o.day).toBeGreaterThan(s.day0); expect(o.day).toBeLessThan(s.day0 + s.t.days);
    expect(notices(w).join(' ')).toMatch(/On the road to .+: a band of bandits .+ is ahead\./);
    // the band is bodies already, and nobody of it stands on the road: it lies in the trees to both sides
    expect(m.stood).toBe(fightersOf(o, s.band)!.n);
    expect(peopleOf(w, m)).toHaveLength(m.stood);
    expect(m.out).toBeFalsy(); expect(p.menu).toBeNull();
    for (const e of peopleOf(w, m)) { expect(tileAtWorld(w.floor, e.x, e.y)).not.toBe(T_PATH); expect(tiles(e, amb)).toBeGreaterThanOrEqual(MUSTER.band.hide[0] - 1.5); }
    expect(new Set(peopleOf(w, m).map((e) => Math.sign((e.x - amb.x) * 7 + (e.y - amb.y) * 3))).size).toBe(2); // (to both sides)
    expect(meetLine(w)).toBeNull();
    // you walk on: it steps out and bars the road
    w.events.length = 0;
    expect(walkOn(w, s.a, s.camp, () => !!m.out)).toBe(true);
    expect(notices(w).join(' ')).toMatch(/steps out of the trees and bars the road\./);
    expect(tiles(p, amb)).toBeLessThan(MUSTER.band.sight + 1);
    // ...and asks its toll when you are near: a fifth of your gems
    expect(walkOn(w, s.a, s.camp, () => !!m.asked)).toBe(true);
    expect(p.menu).toEqual({ kind: 'meet', propId: -1, party: s.band.id });
    expect(m.ask).toBe('toll'); expect(asking(w, m)).toBe(true);
    expect(askedOf(w, m)).toBe(60); expect(tollOf(p)).toBe(60);
    expect(meetLine(w)!.text).toMatch(/^A BAND OF BANDITS .+ asks a toll of 60 gems\. Pay, fight, or turn back\.$/);
    // they come to stand across the road, and nobody draws steel while the question is open
    run(w, {}, 240);
    expect(peopleOf(w, m).filter((e) => tiles(e, amb) < 3).length).toBeGreaterThanOrEqual(3);
    expect(m.peace).toBe(true);
    // pay: into the camp's chest; they stand aside, and the road is yours
    act(w, { type: 'meetChoice', pay: true });
    expect(p.gems).toBe(240);
    expect(o.nodes[s.camp].camp!.chest![4]).toBe(60);
    expect(p.menu).toBeNull(); expect(asking(w, m)).toBe(false);
    expect(notices(w)).toContain('You pay the toll: 60 gems. They stand aside.');
    expect(walkOn(w, s.a, s.camp, () => tiles(p, amb) < 1.5)).toBe(true);
    expect(walkOn(w, s.a, s.camp, () => tiles(p, amb) > MUSTER.band.ask + 3)).toBe(true);
    expect(m.peace).toBe(true); expect(p.menu).toBeNull(); expect(p.gems).toBe(240);
    run(w, {}, 30);
    expect(m.out).toBe(false); // (back into their trees)
    expect(pricesOn(o)).toEqual([]);
  });

  it('turn back and they do not follow; with too few gems they ask what you have; a patrol on the road keeps them in their trees', () => {
    const s = stoppedByBand(SEEDS[0], 7), { w, p, m, amb } = s;
    walkOn(w, s.a, s.camp, () => !!m.asked);
    expect(askedOf(w, m)).toBe(7);
    // close the question and walk back the way you came: nobody follows, nobody strikes, and they go back into the trees
    act(w, { type: 'closeMenu' });
    expect(p.menu).toBeNull();
    expect(walkOn(w, s.camp, s.a, () => tiles(p, amb) > MUSTER.band.away + 2)).toBe(true);
    run(w, {}, 60 * (MUSTER.band.back + 5));
    expect(m.peace).toBe(true); expect(m.out).toBe(false); expect(m.fought).toBeFalsy();
    expect(p.gems).toBe(7);
    for (const e of peopleOf(w, m)) expect(tileAtWorld(w.floor, e.x, e.y)).not.toBe(T_PATH);
    // the walk by the map: a patrol is on that road on those days, and nobody is stopped
    const f = fresh(), b = banded(f.o);
    enterPlace(f.w, b.a);
    sendParty(f.o, 'patrol', S(settlementAt(f.o, b.a)!), [b.a, b.camp], f.o.day - 0.2, P(b.camp), 6, { n: 20 });
    expect(travel(f.w, b.camp)).toBe(true);
    // and on your own feet: the band stays where it lies
    const g = fresh(), gb = banded(g.o), q = g.w.players[0];
    sendParty(g.o, 'patrol', S(settlementAt(g.o, gb.a)!), [gb.a, gb.camp], g.o.day - 0.2, P(gb.camp), 6, { n: 20 });
    const gamb = standOnRoad(g.w, gb.a, gb.camp, 12);
    run(g.w, {}, 30);
    const gm = mustersOf(g.w).find((x) => x.party === gb.band.id)!;
    expect(walkOn(g.w, gb.a, gb.camp, () => tiles(q, gamb) < 1.5)).toBe(true);
    expect(gm.out).toBeFalsy(); expect(q.menu).toBeNull();
  });

  it('refusing is a fight, and so is pushing on unpaid; a band beaten on its road is off it for the season, and its dead are its camp\'s', () => {
    const s = stoppedByBand(), { w, o, p, m } = s;
    walkOn(w, s.a, s.camp, () => !!m.asked);
    w.events.length = 0;
    act(w, { type: 'meetChoice', pay: false });
    expect(m.peace).toBe(false); expect(m.fought).toBe(true); expect(p.menu).toBeNull();
    expect(peopleOf(w, m).every((e) => e.angry && !e.peace)).toBe(true);
    expect(notices(w)).toContain('Steel is drawn.');
    // they come at you
    const near = () => Math.min(...peopleOf(w, m).map((e) => tiles(e, p))), d0 = near();
    run(w, {}, 90);
    expect(near()).toBeLessThan(Math.max(1.5, d0 - 1));
    expect(meetLine(w)!.text).toMatch(new RegExp(`^A BAND OF BANDITS .+: ${m.stood} of ${m.stood} bandits still stand\\.$`));
    cutDown(w, m);
    expect(standing(w, m)).toBe(0); expect(witnesses(w, m)).toBe(0);
    goFar(w); run(w, {}, 30);
    expect(o.parties!.includes(s.band)).toBe(false);
    expect(o.nodes[s.camp].camp!.size).toBe(36);
    expect(o.nodes[s.camp].camp!.watch).toBeUndefined();
    expect(notices(w)).toContain('The band is broken. This road is open for the rest of the season.');
    expect(pricesOn(o)).toEqual([]); // (bandits have no law)
    // pushing on unpaid
    const t = stoppedByBand(SEEDS[0], 300);
    walkOn(t.w, t.a, t.camp, () => !!t.m.asked);
    act(t.w, { type: 'closeMenu' });
    t.w.events.length = 0;
    expect(walkOn(t.w, t.a, t.camp, () => !t.m.peace)).toBe(true);
    expect(notices(t.w)).toContain('You push on unpaid. They draw steel.');
    expect(tiles(t.p, t.amb)).toBeLessThan(MUSTER.band.push + 1);
    expect(t.p.gems).toBe(300);
  });

  it('the band of a camp of your own never bars your way; and a band you paid lets you by again that day', () => {
    const f = fresh(), b = banded(f.o, 12, true), q = f.w.players[0];
    const amb = standOnRoad(f.w, b.a, b.camp, 12);
    run(f.w, {}, 30);
    const m = mustersOf(f.w).find((x) => x.party === b.band.id)!;
    expect(walkOn(f.w, b.a, b.camp, () => tiles(q, amb) < 1.5)).toBe(true);
    expect(m.out).toBeFalsy(); expect(q.menu).toBeNull();
    const g = fresh(), gb = banded(g.o, 12, true);
    enterPlace(g.w, gb.a);
    expect(travel(g.w, gb.camp)).toBe(true);
    // paid, and past them; then back the same way the same day
    const s = stoppedByBand();
    walkOn(s.w, s.a, s.camp, () => !!s.m.asked);
    act(s.w, { type: 'meetChoice', pay: true });
    expect(walkOn(s.w, s.a, s.camp, () => tiles(s.p, s.amb) > MUSTER.band.sight + 3 && !s.m.out)).toBe(true);
    expect(walkOn(s.w, s.camp, s.a, () => tiles(s.p, s.amb) < 1.5)).toBe(true);
    expect(s.m.out).toBe(false); expect(s.p.menu).toBeNull(); expect(s.p.gems).toBe(240);
  });
});

describe('watching the road', () => {
  it('nobody comes: the days are gone. Somebody comes: the clock stops as they come into sight, and then they really come', () => {
    const { w, o, home, next } = fresh(), p = w.players[0];
    const day0 = o.day;
    expect(lieInWait(w, next)).toBe(true);
    expect(o.day).toBeCloseTo(day0 + ROAD.waitMost, 9);
    expect(notices(w).join(' ')).toMatch(/Nobody comes along the road in /);
    const c = stageParty(o, 'caravan', home, next, o.day + 0.5, 3, [0, 40, 12, 3])!, day1 = o.day;
    // (you stand at the road's own gate)
    const gate = hereFloor(w).props.find((q) => q.kind === 'roadGate' && q.to === next)!;
    p.x = gate.x; p.y = gate.y;
    w.events.length = 0;
    expect(lieInWait(w, next)).toBe(true);
    expect(o.day).toBeCloseTo(day1 + 0.5, 6);
    expect(notices(w).join(' ')).toMatch(/Somebody is coming along the road: a caravan of /);
    expect(w.loc).toEqual({ kind: 'overworld', nodeId: home });
    expect(p.menu).toBeNull();
    // and there they are: bodies, at peace, setting out by that gate
    run(w, {}, 60);
    const m = mustersOf(w).find((x) => x.party === c.id)!;
    expect(m).toBeTruthy(); expect(m.peace).toBe(true);
    expect(Math.min(...bodiesOf(w, c).map((e) => tiles(e, gate)))).toBeLessThan(ROAD.sight);
    // watching again while they are in sight passes no time
    const day2 = o.day;
    expect(lieInWait(w, next)).toBe(true);
    expect(o.day).toBeCloseTo(day2, 6);
  });
});

describe('robbing a cart', () => {
  it('a cart has a lock: a blow on it is a hand on a guarded cart, and its guards draw steel; broken, its real load falls piece for piece, and is the caravan\'s until it is picked up', () => {
    const { w, o, town, c, m, p } = met();
    const load = [...c.cargo!], carts = cartsOf(w, c), x = carts[0];
    expect(carts).toHaveLength(wagonsOf(c));
    expect(x.maxHp).toBe(CARTS.lock.hp + CARTS.lock.perLevel * (x.level - 1)); expect(x.hp).toBe(x.maxHp);
    hurtEnemy(w, x, 3, p);
    expect(x.hp).toBeLessThan(x.maxHp); expect(x.hp).toBeGreaterThan(0);
    expect(m.peace).toBe(false); expect(m.fought).toBe(true);
    expect(notices(w)).toContain('A hand on their cart: its guards draw steel.');
    expect(peopleOf(w, m).every((e) => e.angry && !e.peace)).toBe(true);
    expect(w.pickups.some((k) => k.kind === 'load')).toBe(false);
    // the lock breaks: the cart stands open (it is never "dead"), and what it held lies on the road
    for (const q of carts) strike(w, q);
    expect(carts.every((q) => q.hp === 0 && !q.dead && w.enemies.includes(q))).toBe(true);
    expect(texts(w)).toContain('THE LOCK BREAKS');
    const lying = () => w.pickups.filter((k) => k.kind === 'load' && k.party === c.id && !k.dead);
    GOODS.forEach((_, g) => expect(lying().filter((k) => k.good === g).reduce((n, k) => n + k.value, 0), GOODS[g]).toBe(load[g]));
    expect(lying().length).toBeLessThanOrEqual(GOODS.length * CARTS.pieces);
    expect(c.cargo).toEqual(load); expect(m.took).toBe(0); // (nothing has left it yet)
    // a cart that stands open cannot be broken open again
    const n = lying().length;
    strike(w, x);
    expect(lying()).toHaveLength(n);
    // picked up, piece for piece: into the pack, out of the cart, into its town's books as lost
    const lostBefore = [0, 1, 2, 3].map((k) => town.road?.[k * 3 + 2] ?? 0);
    cutDown(w, m);
    w.events.length = 0;
    gather(w, c.id);
    GOODS.forEach((g, k) => expect(packCount(p, GOOD_THING[g])).toBe(load[k]));
    expect(c.cargo).toEqual([0, 0, 0, 0]);
    expect([0, 1, 2, 3].map((k) => (town.road?.[k * 3 + 2] ?? 0) - lostBefore[k])).toEqual(load);
    expect(m.took).toBe(GOODS.reduce((sum, g, k) => sum + load[k] * ECON.base[g], 0));
    expect(lying()).toHaveLength(0);
    // the words over each piece: where it went the first time, and only what it was after
    const said = texts(w).filter((t) => t.startsWith('+'));
    expect(said[0]).toMatch(/^\+\d+ [A-Z]+ → PACK \(sell at a Market Board\)$/);
    expect(said.filter((t) => /PACK \(/.test(t))).toHaveLength(1);
    for (const t of said.slice(1)) expect(t).toMatch(/^\+\d+ [A-Z]+$/);
    expect(roadNoteWords(o, o.roadNotes![o.roadNotes!.length - 1])).toMatch(/^You stopped a caravan of .+ on its way to .+: .+ lost\.$/);
    expect(o.roadNotes!.filter((x) => x.by === -1)).toHaveLength(1); // (one line for the robbery, not one a piece)
    // nobody lived to tell: no price
    goFar(w); run(w, {}, 30);
    expect(pricesOn(o)).toEqual([]);
    expect(c.guards).toBe(0); expect(c.hit).toBe(-1);
    // (the cart is still on the roads after a save, and holds what it holds)
    const back = fromSave(JSON.parse(JSON.stringify(toSave(w))), 5)!;
    expect((back.overworld.parties ?? []).find((q) => q.id === c.id)?.cargo).toEqual(c.cargo);
  });

  it('a full pack takes what it has room for, and the rest stays on the road: still the caravan\'s, and there for whoever stops it next. Nothing is made, nothing vanishes, nothing is taken twice', () => {
    const { w, o, c, m, p, home, next } = met(4, [0, 40, 0, 0]);
    addToPack(p, GOOD_THING.ore, MARKET.stack - 15);
    cutDown(w, m);
    for (const q of cartsOf(w, c)) strike(w, q);
    w.events.length = 0;
    gather(w, c.id);
    expect(packCount(p, GOOD_THING.ore)).toBe(MARKET.stack);
    expect(c.cargo![1]).toBe(25);
    expect(texts(w).some((t) => /^PACK FULL: \d+ ORE stays on the road$/.test(t))).toBe(true);
    const lying = () => w.pickups.filter((k) => k.kind === 'load' && !k.dead).reduce((n, k) => n + k.value, 0);
    expect(lying()).toBe(25);
    // walked over again with the pack still full: nothing moves
    gather(w, c.id);
    expect(lying()).toBe(25); expect(c.cargo![1]).toBe(25);
    // they have gone, and so has what lay there. Met again, the cart is shut again and holds what was left
    goFar(w); run(w, {}, 30);
    expect(w.pickups.some((k) => k.kind === 'load')).toBe(false);
    expect(partyOf(o, c.id)!.cargo![1]).toBe(25);
    delete p.pack[GOOD_THING.ore];
    standOnRoad(w, home, next);
    run(w, {}, 30);
    const again = mustersOf(w).find((x) => x.party === c.id)!, cart = cartsOf(w, c)[0];
    expect(again.stood).toBe(0);
    expect(cart.hp).toBe(cart.maxHp);
    for (const q of cartsOf(w, c)) strike(w, q);
    expect(lying()).toBe(25);
    gather(w, c.id);
    expect(packCount(p, GOOD_THING.ore)).toBe(25);
    expect(c.cargo![1]).toBe(0);
    // empty, it stands open, and a third time there is nothing
    goFar(w); run(w, {}, 30);
    standOnRoad(w, home, next); run(w, {}, 30);
    expect(cartsOf(w, c).every((q) => q.hp === 0)).toBe(true);
    for (const q of cartsOf(w, c)) strike(w, q);
    expect(lying()).toBe(0);
  });

  it('a strongbox falls as gems, whole, and goes into your purse', () => {
    const { w, c, m, p } = met(3, [0, 20, 0, 0]);
    c.gems = 85;
    const had = p.gems;
    cutDown(w, m);
    for (const q of cartsOf(w, c)) strike(w, q);
    expect(w.pickups.filter((k) => k.kind === 'load' && k.good === 4).map((k) => k.value)).toEqual([85]);
    gather(w, c.id);
    expect(p.gems).toBe(had + 85); expect(c.gems ?? 0).toBe(0);
    expect(m.took).toBe(85 + 20 * ECON.base.ore);
  });

  it('THE LAST OF A CART\'S PEOPLE RUNS: he guards nothing, and once he is away down the road he tells: a price of twice what you took', () => {
    const { w, o, town, c, m, p } = met(4);
    expect(m.stood).toBeGreaterThanOrEqual(ROAD.runs.least);
    for (const q of cartsOf(w, c)) strike(w, q);
    cutDown(w, m, 2);
    noWords(w); // (half of them are down: their leader calls a halt, and is answered with steel)
    run(w, {}, 5);
    expect(w.enemies.some((e) => e.runs)).toBe(false); // (two still guard it: nobody runs)
    cutDown(w, m, 1);
    run(w, {}, 2);
    const last = peopleOf(w, m)[0];
    expect(last.runs).toBe(ROAD.runs.pace);
    expect(notices(w).some((t) => /^The last of them runs for the gate\./.test(t))).toBe(true);
    // he runs away from you, and fights nobody on the way
    const d0 = tiles(last, p);
    run(w, {}, 90);
    expect(tiles(last, p)).toBeGreaterThan(d0 + 2);
    // while he runs the cart is nobody's to guard, and he can still tell
    expect(standing(w, m)).toBe(0);
    expect(witnesses(w, m)).toBe(1);
    expect(meetLine(w)!.text).toMatch(new RegExp(`: 0 of ${m.stood} guards still stand, and one runs for the gate\\.$`));
    gather(w, c.id);
    const took = m.took;
    expect(took).toBe(40 * ECON.base.ore + 12 * ECON.base.wood + 3 * ECON.base.lux);
    // out of your reach he is gone from the map, and counted
    for (let i = 0; i < 60 * 60 && !m.fled; i++) run(w);
    expect(m.fled).toBe(1);
    expect(w.enemies.includes(last)).toBe(false);
    expect(witnesses(w, m)).toBe(1);
    expect(notices(w).some((t) => /^He is away down the road\./.test(t))).toBe(true);
    goFar(w); run(w, {}, 30);
    const by = lawOf(o, town);
    expect(priceBy(o, by)).toBe(Math.max(WANTED.least, WANTED.times * took));
    expect(priceBy(o, by)).toBeGreaterThan(WANTED.least);
    expect(notices(w).some((t) => new RegExp(`^One of them lived to tell: .+ has a price of ${(WANTED.times * took).toLocaleString('en-US')} gems on your head`).test(t))).toBe(true);
    expect(lawName(o, by).length).toBeGreaterThan(3);
    expect(partyOf(o, c.id)!.guards).toBe(1); // (the caravan goes on with the one it has left)
  });

  it('...cut him down before he is away and nobody tells: no price. He tells if you leave while he still runs. Bandits and patrols never run', () => {
    {
      const { w, o, c, m } = met(4);
      for (const q of cartsOf(w, c)) strike(w, q);
      cutDown(w, m, 1);
      run(w, {}, 2);
      const last = w.enemies.find((e) => e.runs)!;
      gather(w, c.id);
      strike(w, last);
      run(w, {}, 5);
      expect(witnesses(w, m)).toBe(0);
      expect(m.runner).toBeUndefined();
      goFar(w); run(w, {}, 30);
      expect(pricesOn(o)).toEqual([]);
    }
    {
      const { w, o, town, c, m } = met(4);
      for (const q of cartsOf(w, c)) strike(w, q);
      cutDown(w, m, 1);
      run(w, {}, 2);
      gather(w, c.id);
      const took = m.took;
      goFar(w); run(w, {}, 30);
      expect(priceBy(o, lawOf(o, town))).toBe(WANTED.times * took);
    }
    {
      const s = stoppedByBand();
      walkOn(s.w, s.a, s.camp, () => !!s.m.asked);
      act(s.w, { type: 'meetChoice', pay: false });
      cutDown(s.w, s.m, 1);
      run(s.w, {}, 30);
      expect(s.w.enemies.some((e) => e.runs)).toBe(false);
      expect(s.m.ran).toBeUndefined();
    }
  });

  it('a party you fought gives you up when you are gone from it, walks back to its road, and knows you on sight', () => {
    const { w, c, m, p } = met(4);
    hurtEnemy(w, cartsOf(w, c)[0], 3, p);
    expect(m.peace).toBe(false);
    const at = { x: p.x, y: p.y };
    // (a long way off, but not so far that they are numbers again)
    p.x += (MUSTER.leash + 8) * TILE * (p.x < w.floor.ox * TILE + (w.floor.w * TILE) / 2 ? 1 : -1);
    run(w, {}, 60 * (MUSTER.cool + 1));
    expect(mustersOf(w)).toContain(m);
    expect(m.peace).toBe(true);
    expect(peopleOf(w, m).every((e) => e.peace && !e.angry)).toBe(true);
    w.events.length = 0;
    p.x = at.x; p.y = at.y;
    for (let i = 0; i < 60 * 20 && m.peace; i++) run(w);
    expect(m.peace).toBe(false);
    expect(notices(w).join(' ')).toMatch(/A caravan of .+ knows you\. Steel is drawn\./);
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
  it('its patrols come for you on the road and ask it; paid, they turn back to their road; lose them, and they give you up; do not pay, and they draw steel', () => {
    /** A price of 90 gems with the home's law, and a patrol of the home on the road you walk by the map. */
    const wanted = () => {
      const f = fresh(), { w, o, home, next } = f, town = settlementAt(o, home)!, by = lawOf(o, town), p = w.players[0];
      setPrice(o, by, 90);
      const patrol = sendParty(o, 'patrol', S(town), [home, next], o.day - 0.2, P(next), 6, { n: 20 })!;
      p.gems = 500;
      w.events.length = 0;
      expect(travel(w, next)).toBe(false);
      expect(w.loc).toEqual({ kind: 'land', near: home });
      expect(notices(w).join(' ')).toMatch(/On the road to .+: a patrol of .+ is ahead\./);
      run(w, {}, 30);
      const m = mustersOf(w).find((x) => x.party === patrol.id)!;
      expect(m.peace).toBe(true);
      // it sees you (at once, or as you walk on)
      expect(walkOn(w, home, next, () => !!m.out)).toBe(true);
      expect(notices(w).join(' ')).toMatch(/Pay it, fight, or lose them\. A patrol of .+ has seen you: there is a price on your head\./); // (the lane stacks upwards: the second line is sent first)
      return { ...f, town, by, p, patrol, m };
    };
    const a = wanted();
    // it comes to you, and asks
    for (let i = 0; i < 60 * 30 && !a.m.asked; i++) run(a.w);
    expect(a.p.menu).toEqual({ kind: 'meet', propId: -1, party: a.patrol.id });
    expect(a.m.ask).toBe('price'); expect(askedOf(a.w, a.m)).toBe(90);
    expect(Math.min(...peopleOf(a.w, a.m).map((e) => tiles(e, a.p)))).toBeLessThan(MUSTER.patrol.ask + 1);
    expect(meetLine(a.w)!.text).toMatch(/^A PATROL OF .+ asks the price on your head: 90 gems\. Pay, fight, or turn back\.$/);
    act(a.w, { type: 'meetChoice', pay: true });
    expect(a.p.gems).toBe(410); expect(pricesOn(a.o)).toEqual([]);
    run(a.w, {}, 30);
    expect(a.m.peace).toBe(true); expect(a.m.out).toBe(false);
    expect(a.p.menu).toBeNull();
    goFar(a.w); run(a.w, {}, 30);
    expect(pricesOn(a.o)).toEqual([]); // (paying is no crime)
    // LOSE THEM: you run (you are the quicker), and are out of their sight for long enough
    const b = wanted();
    const kept: string[] = [];
    for (let i = 0; i < 60 * 40 && b.m.out; i++) {
      const e = peopleOf(b.w, b.m).reduce((x, y) => (dist(x.x, x.y, b.p.x, b.p.y) < dist(y.x, y.y, b.p.x, b.p.y) ? x : y)), d = dist(e.x, e.y, b.p.x, b.p.y) || 1;
      b.p.x += ((b.p.x - e.x) / d) * PLAYER.speed / 60; b.p.y += ((b.p.y - e.y) / d) * PLAYER.speed / 60; // (straight away from the nearest of them, at your own pace)
      run(b.w);
      kept.push(...notices(b.w)); b.w.events.length = 0;
    }
    expect(kept).toContain('The patrol has lost you. It turns back to its road.');
    expect(mustersOf(b.w)).toContain(b.m); // (lost, not left behind: they are still bodies, walking back)
    expect(b.m.out).toBe(false); expect(b.m.peace).toBe(true);
    expect(priceBy(b.o, b.by)).toBe(90); expect(b.p.gems).toBe(500);
    // DO NOT PAY: close the question and stand there
    const c = wanted();
    for (let i = 0; i < 60 * 30 && !c.m.asked; i++) run(c.w);
    act(c.w, { type: 'closeMenu' });
    expect(c.m.peace).toBe(true);
    c.w.events.length = 0;
    run(c.w, {}, 60 * (MUSTER.patrol.grace + 1));
    expect(c.m.peace).toBe(false);
    expect(notices(c.w)).toContain('You do not pay. They draw steel.');
    // (and they all live to tell of it: the price grows)
    goFar(c.w); run(c.w, {}, 30);
    expect(priceBy(c.o, c.by)).toBe(90 + WANTED.least);
  });

  it('a soft floor stays: shops, boards, healers, inns and your home never shut', () => {
    const f = fresh(SEEDS[1]);
    setPrice(f.o, lawOf(f.o, settlementAt(f.o, f.home)!), ALARM.onSight - 1); // (a head worth more is challenged on sight by the watch: tests/alarm.test.ts)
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
      expect(q.gems).toBe(had - (ALARM.onSight - 1)); expect(pricesOn(f.o)).toEqual([]);
    }
  });
});

describe('what is saved, and what a camp keeps', () => {
  it('a save made on the open road wakes you on that road; the world keeps what happened', () => {
    const s = stoppedByBand();
    const back = fromSave(JSON.parse(JSON.stringify(toSave(s.w))), 5)!;
    expect(back.loc).toEqual({ kind: 'land', near: s.a });
    expect(back.overworld.day).toBeCloseTo(s.o.day, 9);
    expect(tiles(back.players[0], s.p)).toBeLessThan(2);
    // (and the band is there again, in its trees)
    run(back, {}, 30);
    expect(mustersOf(back).some((m) => m.party === s.band.id && !m.out)).toBe(true);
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
  });
});

describe('the test room\'s two scenes on a road, on the real land', () => {
  it('THE ROAD: AN AMBUSH: a loaded caravan comes up the road to where you wait, at the scene\'s own strength; robbed, nothing is saved and no price is set', () => {
    const w = createTestWorld(11, 'ambush'), o = w.overworld, p = w.players[0];
    expect(w.loc.kind).toBe('land');
    expect(w.floor.land).toBeTruthy();
    expect(tileAtWorld(w.floor, p.x, p.y)).toBe(T_PATH);
    run(w, {}, 30);
    const m = mustersOf(w)[0], c = partyOf(o, m.party)!;
    expect(m.peace).toBe(true);
    expect(standing(w, m)).toBe(5);
    expect(peopleOf(w, m).every((e) => e.level === 4 || e.champion)).toBe(true);
    expect(cartsOf(w, c)).toHaveLength(2);
    expect(p.menu).toBeNull();
    // they come to you: the scene's own clock moves them, though the test world's days stand still
    const near = () => Math.min(...bodiesOf(w, c).map((e) => tiles(e, p))), d0 = near(), day = o.day;
    run(w, {}, 300);
    expect(near()).toBeLessThan(d0 - 1.5);
    expect(o.day).toBe(day);
    expect(m.peace).toBe(true);
    // a hand on the cart draws steel; with nobody left, its load is yours
    for (const q of cartsOf(w, c)) strike(w, q);
    expect(m.peace).toBe(false);
    cutDown(w, m);
    gather(w, c.id);
    expect(packCount(p, GOOD_THING.ore)).toBe(60); expect(packCount(p, GOOD_THING.lux)).toBe(12);
    goFar(w); run(w, {}, 30);
    expect(pricesOn(o)).toEqual([]);
    // the scene starts over: the same caravan, loaded again
    restartTestRoom(w);
    run(w, {}, 30);
    const again = mustersOf(w)[0];
    expect(standing(w, again)).toBe(5); expect(again.peace).toBe(true);
    expect(partyOf(o, again.party)!.cargo).toEqual([30, 60, 40, 12]);
    expect(w.pickups.some((k) => k.kind === 'load')).toBe(false);
  });
  it('THE ROAD: A TOLL begins out of the band\'s sight in every test world (on a short road it began at the road\'s end, with the band already in the road)', () => {
    // (1, 25, 37 and 52 were the worlds of the first sixty where it did)
    for (const seed of [1, 25, 37, 52, 11]) {
      const w = createTestWorld(seed, 'toll');
      run(w, {}, 120);
      const m = mustersOf(w)[0];
      expect(!!m && !m.out && standing(w, m) === 5, `world ${seed}`).toBe(true);
    }
  });
  it('THE ROAD: A TOLL: bandits lie in the trees ahead; they step out and ask a fifth of your gems; paid, they stand aside; refused, they fight', () => {
    const w = createTestWorld(11, 'toll'), o = w.overworld, p = w.players[0];
    expect(w.loc.kind).toBe('land');
    run(w, {}, 30);
    const m = mustersOf(w)[0], band = partyOf(o, m.party)!;
    expect(m.out).toBeFalsy(); expect(p.menu).toBeNull();
    expect(standing(w, m)).toBe(5);
    expect(p.gems).toBe(400);
    expect(walkOn(w, band.to, band.from, () => !!m.asked)).toBe(true);
    expect(p.menu?.kind).toBe('meet');
    expect(askedOf(w, m)).toBe(80);
    act(w, { type: 'meetChoice', pay: true });
    expect(p.gems).toBe(320); expect(asking(w, m)).toBe(false); expect(m.peace).toBe(true);
    const again = createTestWorld(11, 'toll');
    run(again, {}, 30);
    const am = mustersOf(again)[0], ab = partyOf(again.overworld, am.party)!;
    walkOn(again, ab.to, ab.from, () => !!am.asked);
    act(again, { type: 'meetChoice', pay: false });
    expect(am.peace).toBe(false);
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

describe('more of the road: a hired carriage, and a death', () => {
  it('a hired carriage is never stopped: its price buys the driver\'s knowledge of the roads', () => {
    /** A camp at one end of a road (the wild end, if it has one), its band lying on that road. */
    const bandOn = (o: Overworld, a: number, b: number): void => {
      const camp = !settlementAt(o, b) ? b : a, other = camp === b ? a : b;
      o.nodes[camp].camp = { size: 48, since: o.day - 400, watch: other };
      sendParty(o, 'band', P(camp), [camp, other], o.day - 1, P(other), 400, { days: 30 });
    };
    let tried = 0;
    for (const seed of [...SEEDS, 4242, 101, 202]) {
      const { w, o } = fresh(seed), p = w.players[0];
      const post = o.settlements.find((s) => { enterPlace(w, s.node); return ridesFrom(w).length > 0; });
      if (!post) continue;
      tried++;
      const r = ridesFrom(w)[0], day0 = o.day;
      bandOn(o, r.via[0], r.via[1]);
      p.gems = r.price + 200;
      expect(ride(w, p, r.to)).toBe(true);
      expect(w.loc).toEqual({ kind: 'overworld', nodeId: r.to });
      expect(o.day).toBeCloseTo(day0 + r.days, 6);
      expect(p.gems).toBe(200);
      // (the same road, the same day, on your own feet by the map: stopped)
      const g = fresh(seed);
      enterPlace(g.w, post.node);
      bandOn(g.o, r.via[0], r.via[1]);
      expect(travel(g.w, r.via[1])).toBe(false);
      expect(g.w.loc).toEqual({ kind: 'land', near: r.via[0] });
      break;
    }
    expect(tried, 'no settlement of these worlds has a carriage post').toBeGreaterThan(0);
  });
  it('a fall on the road among a caravan\'s guards: the meeting is settled as you fall, and it is the law\'s cell, not your bed (Phase 4, piece 6: src/sim/defeat.ts)', () => {
    const { w, o, town, c, m } = met(3);
    hurtEnemy(w, cartsOf(w, c)[0], 3, w.players[0]); // (steel is drawn, and they are many)
    expect(m.peace).toBe(false);
    w.cheats.god = false;
    const deaths = w.run.deaths;
    for (const q of w.players) q.gems = 0; // (with an empty purse the Hall can take nothing of the price: the days alone will settle it)
    die(w);
    expect(w.loc).toMatchObject({ kind: 'room', room: 'hall' });
    expect(o.cast!.held).toMatchObject({ k: 'cell' });
    expect(w.run.deaths).toBe(deaths);
    expect(w.status).toBe('playing');
    expect(mustersOf(w)).toHaveLength(0);
    expect(priceBy(o, lawOf(o, town))).toBe(WANTED.least); // (they all lived to tell of it)
  });
});

describe('what the audit of the continuous world found, and what holds now (piece 4)', () => {
  it('NEVER MORE BODIES THAN PEOPLE: a band cut down to its last man and left is one man the next time, not three, and then it is broken', () => {
    const s = stoppedByBand(SEEDS[0], 300, 3), { w, o, m } = s;
    expect(m.stood).toBe(3);
    cutDown(w, m, 1);
    goFar(w); run(w, {}, 30);
    expect(s.band.guards).toBe(1);
    expect(fightersOf(o, s.band)).toMatchObject({ n: 1, each: 1 });
    standOnRoad(w, s.a, s.camp, 8); run(w, {}, 30);
    const again = mustersOf(w).find((x) => x.party === s.band.id)!;
    expect(again.stood).toBe(1);
    expect(bodiesOf(w, s.band)).toHaveLength(1);
    cutDown(w, again);
    goFar(w); run(w, {}, 30);
    expect(o.parties!.includes(s.band)).toBe(false);
    // and every kind: nobody stands more bodies than it has people
    for (const kind of Object.keys(PARTY_KINDS)) for (let g = 1; g <= 12; g++) {
      const f = fightersOf(o, { ...s.band, kind, guards: g });
      if (f) { expect(f.n, kind + ' of ' + g).toBeLessThanOrEqual(g); expect(f.n * f.each).toBeCloseTo(g, 9); }
    }
  });

  it('A CHIEF WHO FELL IS NOT AT ITS HEAD AGAIN: a stronghold\'s band has one chief, once', () => {
    const f = fresh(), b = banded(f.o, 9), { w, o } = f;
    o.nodes[b.camp].camp!.name = 'The Red Hold';
    standOnRoad(w, b.a, b.camp, 8); run(w, {}, 30);
    const m = mustersOf(w).find((x) => x.party === b.band.id)!;
    const chief = bodiesOf(w, b.band).filter((e) => e.champion);
    expect(chief).toHaveLength(1);
    strike(w, chief[0]);
    expect(m.fell).toBe(1);
    goFar(w); run(w, {}, 30);
    expect(b.band.noLead).toBe(true);
    expect(fightersOf(o, b.band)!.lead).toBe(false);
    standOnRoad(w, b.a, b.camp, 8); run(w, {}, 30);
    expect(bodiesOf(w, b.band).length).toBeGreaterThan(0);
    expect(bodiesOf(w, b.band).some((e) => e.champion)).toBe(false);
    // (and it is saved with the band)
    const back = fromSave(toSave(w), 3)!;
    expect(back.overworld.parties!.find((x) => x.id === b.band.id)!.noLead).toBe(true);
  });

  it('A BAND YOU PAID REMEMBERS IT ITSELF: the map laid anew, or the game saved and loaded, and it still lets you by that day', () => {
    const s = stoppedByBand();
    walkOn(s.w, s.a, s.camp, () => !!s.m.asked);
    act(s.w, { type: 'meetChoice', pay: true });
    expect(s.p.gems).toBe(240);
    expect(s.band.paid).toBeCloseTo(s.o.day, 1);
    // the map is laid anew under your feet (as a waystone, a death or a walk by the map lays it)
    standOnRoad(s.w, s.a, s.camp, 12); run(s.w, {}, 30);
    const m = mustersOf(s.w).find((x) => x.party === s.band.id)!;
    expect(walkOn(s.w, s.a, s.camp, () => tiles(s.p, s.amb) < 1.5)).toBe(true);
    expect(m.out).toBeFalsy(); expect(s.p.menu).toBeNull(); expect(s.p.gems).toBe(240);
    // saved and loaded
    const back = fromSave(toSave(s.w), 3)!, q = back.players[0];
    back.cheats.roads = false;
    standOnRoad(back, s.a, s.camp, 12); run(back, {}, 30);
    const m2 = mustersOf(back).find((x) => x.party === s.band.id)!;
    expect(walkOn(back, s.a, s.camp, () => tiles(q, s.amb) < 1.5)).toBe(true);
    expect(m2.out).toBeFalsy(); expect(q.menu).toBeNull(); expect(q.gems).toBe(240);
  });
});
