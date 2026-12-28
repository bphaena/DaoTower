// THE PEOPLE OF THE ROADS, LIVE (the continuous world, piece 3; docs/OVERWORLD_CONTINUOUS.md, decision 5 and section
// 7): a party of the roads that is near is real bodies on the land, and what happens to them is written back to the
// party, once. The rules: src/sim/muster.ts (setting down, walking, taking off), src/sim/roads.ts (the meeting),
// src/sim/carts.ts (the cart). The numbers: src/data/muster.ts. What is asked of you, robbing and the witness are in
// tests/roads.test.ts.
import { describe, expect, it } from 'vitest';
import { TILE } from '../src/data/balance';
import { BATTLE } from '../src/data/battle';
import { CLOCK } from '../src/data/overworld';
import { MUSTER } from '../src/data/muster';
import { WANTED } from '../src/data/roads';
import { hostsOn, launchHost } from '../src/sim/battle';
import { passTime } from '../src/sim/calendar';
import { dist } from '../src/sim/core';
import { ambushAt, musterMarks, noteMusters } from '../src/sim/muster';
import { isKingdom, roadsFrom, roadsOf, settlementAt, towerOf, type Overworld, type Party, type Settlement } from '../src/sim/overworld';
import { sendParty, stopsOf, waylaidOn } from '../src/sim/parties';
import { fightersOf, meetLine, mustersOf, partyOf, peopleOf, standing, wagonsOf, witnesses } from '../src/sim/roads';
import { fromSave, toSave } from '../src/sim/save';
import { marchOf } from '../src/sim/siege';
import { enterTower } from '../src/sim/sim';
import { ride, ridesFrom, useWaystone } from '../src/sim/travel';
import type { World } from '../src/sim/types';
import { lawOf, priceBy, pricesOn } from '../src/sim/wanted';
import { enterPlace, loadFloor } from '../src/sim/world';
import { coming, die, emptyRoads, gather, goFar, noWords, run, standOnRoad, strike } from './helpers';

const LOAD = [0, 40, 12, 3];
const bodiesOf = (w: World, p: Party) => w.enemies.filter((e) => e.party === p.id && !e.dead);
const cartsOf = (w: World, p: Party) => bodiesOf(w, p).filter((e) => e.cart);
const notices = (w: World): string[] => w.events.filter((e) => e.type === 'notice').map((e) => (e as { text: string }).text);

describe('a party of the roads that is near is real bodies, and one seen and left alone is written back as exactly what it was', () => {
  it('a caravan comes up the road: its guards and its carts, in a column, every one of them walking; it passes, and nothing of it has changed', () => {
    const { w, o, home, next } = emptyRoads();
    const c = coming(o, 'caravan', home, next, 17, 4, [30, 60, 40, 12]), was = JSON.stringify(c);
    const amb = standOnRoad(w, home, next), me = w.players[0], hp = me.hp;
    expect(mustersOf(w)).toHaveLength(0);
    run(w, {}, 30);
    const m = mustersOf(w)[0];
    expect(m).toMatchObject({ party: c.id, a: home, b: next, peace: true, fell: 0, took: 0 });
    expect(m.stood).toBe(fightersOf(o, c)!.n);
    expect(peopleOf(w, m)).toHaveLength(m.stood);
    expect(cartsOf(w, c)).toHaveLength(wagonsOf(c));
    expect(m.carts).toBe(wagonsOf(c));
    // it is where the world says it is: about seventeen tiles down the road, and coming
    const d0 = Math.min(...bodiesOf(w, c).map((e) => dist(e.x, e.y, amb.x, amb.y) / TILE));
    expect(d0).toBeGreaterThan(8); expect(d0).toBeLessThan(26);
    // NOBODY IS FROZEN (rule D): in four seconds every body has walked, the carts with them, and all of them nearer
    const at = new Map(bodiesOf(w, c).map((e) => [e.id, { x: e.x, y: e.y }]));
    let moving = 0;
    for (let s = 0; s < 240; s++) { run(w); moving += bodiesOf(w, c).filter((e) => e.moving).length; }
    for (const e of bodiesOf(w, c)) expect(dist(e.x, e.y, at.get(e.id)!.x, at.get(e.id)!.y), `${e.type} ${e.slot}`).toBeGreaterThan(TILE);
    expect(moving / 240 / bodiesOf(w, c).length).toBeGreaterThan(0.9); // (and they walk the whole time: no stop-and-go)
    expect(Math.min(...bodiesOf(w, c).map((e) => dist(e.x, e.y, amb.x, amb.y) / TILE))).toBeLessThan(d0 - 1);
    // a column: nobody stands on anybody, and nobody has strayed from the road
    const all = bodiesOf(w, c);
    for (const a of all) for (const b of all) if (a.id < b.id) expect(dist(a.x, a.y, b.x, b.y)).toBeGreaterThan(12);
    // nobody is anybody's enemy: they pass you where you stand, and nothing is asked
    for (let s = 0; s < 60 * 40 && mustersOf(w).length; s++) run(w);
    expect(me.hp).toBe(hp); expect(me.menu).toBeNull();
    expect(meetLine(w)).toBeNull();
    expect(w.events.some((e) => e.type === 'notice' && /steel|price|toll/i.test((e as { text: string }).text))).toBe(false);
    // it is far again (you left it behind): a row of numbers, and the same row
    goFar(w);
    run(w, {}, 30);
    expect(mustersOf(w)).toHaveLength(0);
    expect(bodiesOf(w, c)).toHaveLength(0);
    expect(JSON.stringify(c)).toBe(was);
    expect(pricesOn(o)).toEqual([]);
  });

  it('THE WORLD NEVER LEARNS OF IT: the roads of a world watched and of the same world unwatched are the same, day for day', () => {
    const roads = (watch: boolean): string => {
      const { w, o, home, next } = emptyRoads();
      coming(o, 'caravan', home, next, 17, 4, [30, 60, 40, 12]);
      coming(o, 'patrol', home, next, 9, 6);
      if (!watch) w.cheats.roads = true;
      standOnRoad(w, home, next);
      run(w, {}, 600);
      expect(mustersOf(w).length).toBe(watch ? 2 : 0);
      noteMusters(w);
      return JSON.stringify([o.day, o.parties, o.wanted ?? null, o.roadNotes ?? null]);
    };
    expect(roads(true)).toBe(roads(false));
  });

  it('at most six parties are bodies at once, the nearest, and never more bodies than the map may hold; the head of each is a mark on the map', () => {
    const { w, o, home, next } = emptyRoads();
    const all = Array.from({ length: 9 }, (_, i) => coming(o, 'patrol', home, next, 4 + i * 3, 6));
    standOnRoad(w, home, next);
    run(w, {}, 60);
    expect(mustersOf(w)).toHaveLength(MUSTER.most);
    expect(mustersOf(w).map((m) => m.party).sort((a, b) => a - b)).toEqual(all.slice(0, MUSTER.most).map((p) => p.id).sort((a, b) => a - b));
    expect(w.enemies.length).toBeLessThanOrEqual(MUSTER.bodies);
    expect(musterMarks(w)).toHaveLength(MUSTER.most);
    for (const mk of musterMarks(w)) expect(mk.peace).toBe(true);
    // a map that may hold few bodies: a party that would pass the line stays a mark
    const f = emptyRoads(), had = MUSTER.bodies;
    try {
      MUSTER.bodies = 10;
      Array.from({ length: 5 }, (_, i) => coming(f.o, 'patrol', f.home, f.next, 4 + i * 3, 6));
      standOnRoad(f.w, f.home, f.next);
      f.w.enemies = [];
      run(f.w, {}, 60);
      expect(f.w.enemies.filter((e) => e.party !== undefined).length).toBeLessThanOrEqual(10);
      expect(mustersOf(f.w).length).toBeGreaterThan(0);
      expect(mustersOf(f.w).length).toBeLessThan(5);
    } finally { MUSTER.bodies = had; }
  });

  it('a cart whose people have all fallen rolls on with nobody beside it, and is still a cart to anyone who comes', () => {
    const { w, o, home, next } = emptyRoads();
    const c = coming(o, 'caravan', home, next, 10, 4, LOAD);
    c.guards = 0;
    standOnRoad(w, home, next);
    run(w, {}, 60);
    const m = mustersOf(w)[0];
    expect(m).toMatchObject({ party: c.id, stood: 0 });
    expect(cartsOf(w, c)).toHaveLength(wagonsOf(c));
    const x = cartsOf(w, c)[0], at = { x: x.x, y: x.y };
    run(w, {}, 240);
    expect(dist(x.x, x.y, at.x, at.y)).toBeGreaterThan(TILE);
    // robbed, there is nobody to tell of it
    strike(w, x); gather(w, c.id);
    expect(m.took).toBeGreaterThan(0);
    expect(meetLine(w)!.text).toMatch(/nobody guards it\. You have taken [\d,]+ gems' worth\.$/);
    goFar(w); run(w, {}, 10);
    expect(pricesOn(o)).toEqual([]);
  });
});

/** A caravan robbed at its road's ambush place with two of its four guards cut down and its load taken: steel was drawn, goods were taken, and two live to tell. */
function robbed(seed = 7919, from = -1) {
  const f = emptyRoads(seed), { w, o } = f;
  if (from >= 0) { f.home = from; f.next = roadsOf(o, from)[0].to; }
  const { home, next } = f;
  const c = coming(o, 'caravan', home, next, 8, 4, LOAD);
  standOnRoad(w, home, next);
  run(w, {}, 30);
  const m = mustersOf(w)[0], each = m.each, guards = c.guards;
  for (const e of peopleOf(w, m).slice(0, 2)) strike(w, e);
  noWords(w); // (half of them are down: their leader calls a halt, and is answered with steel)
  for (const x of cartsOf(w, c)) strike(w, x);
  gather(w, c.id);
  noWords(w);
  expect(m).toMatchObject({ peace: false, fought: true, fell: 2 });
  expect(m.took).toBeGreaterThan(0);
  const town = settlementAt(o, home)!;
  return { ...f, c, m, town, by: lawOf(o, town), price: Math.max(WANTED.least, Math.round(WANTED.times * m.took)), left: Math.max(1, Math.round(guards - 2 * each)) };
}

describe('leaving by every way writes back once, and only once', () => {
  const told = (w: World): number => notices(w).filter((t) => /lived to tell/.test(t)).length;
  const settled = (r: ReturnType<typeof robbed>, w = r.w, o: Overworld = r.o) => {
    expect(mustersOf(w)).toHaveLength(0);
    expect(priceBy(o, r.by)).toBe(r.price);
    expect(partyOf(o, r.c.id)!.guards).toBe(r.left);
    // (asked again, there is nothing more to write)
    noteMusters(w);
    expect(priceBy(o, r.by)).toBe(r.price);
    expect(partyOf(o, r.c.id)!.guards).toBe(r.left);
  };
  it('walking off', () => {
    const r = robbed();
    expect(pricesOn(r.o)).toEqual([]); // (nothing is written while they are still before you)
    goFar(r.w); run(r.w, {}, 30);
    settled(r);
    expect(told(r.w)).toBe(1);
    expect(notices(r.w).join(' ')).toMatch(new RegExp(`2 of them lived to tell: .+ has a price of ${r.price.toLocaleString('en-US')} gems on your head\\.`));
    // what fell from its carts and was left is still the caravan's: it is not on the ground when they have gone
    expect(r.w.pickups.some((k) => k.kind === 'load')).toBe(false);
  });
  it('a death', () => {
    const r = robbed();
    r.w.cheats.god = false;
    for (const q of r.w.players) q.gems = 0; // (the fall is to the law's cell, and with an empty purse the Hall takes nothing of the price: src/sim/defeat.ts)
    die(r.w);
    expect(r.w.status).toBe('playing');
    settled(r);
    expect(told(r.w)).toBe(1);
  });
  it('the waystone, the Tower\'s gate, and a walk by the map', () => {
    const a = robbed();
    enterPlace(a.w, a.home); // (the waystone stands in the home)
    settled(a);
    const b = robbed();
    b.w.loc = { kind: 'overworld', nodeId: b.home }; // (back in the home, at its stone: the caravan is still near enough to be bodies)
    expect(mustersOf(b.w)).toHaveLength(1);
    expect(useWaystone(b.w)).toBe(true);
    settled(b);
    const c = robbed();
    enterTower(c.w, 0, 0);
    settled(c);
    expect(told(a.w) + told(b.w) + told(c.w)).toBe(3);
  });
  it('a hired carriage', () => {
    let tried = 0;
    for (const seed of [7919, 23757, 63352, 4242]) {
      const probe = emptyRoads(seed);
      const post = probe.o.settlements.find((s) => { probe.w.loc = { kind: 'overworld', nodeId: s.node }; return ridesFrom(probe.w).length > 0; });
      if (!post) continue;
      tried++;
      const r = robbed(seed, post.node), p = r.w.players[0];
      // (back in the town, at its post: the caravan is still near enough to be bodies)
      r.w.loc = { kind: 'overworld', nodeId: r.home };
      const to = ridesFrom(r.w)[0];
      p.gems = to.price + 10;
      expect(mustersOf(r.w)).toHaveLength(1);
      expect(ride(r.w, p, to.to)).toBe(true);
      settled(r);
      break;
    }
    expect(tried, 'no home of these worlds has a carriage post').toBeGreaterThan(0);
  });
  it('a save made in the middle of it carries its tally, and the game loaded from it settles it at once: whoever stood then lived to tell', () => {
    const r = robbed();
    const save = JSON.parse(JSON.stringify(toSave(r.w)));
    expect(save.run.meets ?? save.meets).toEqual([{ id: r.c.id, stood: 4, alive: 2, each: r.m.each, took: r.m.took, fought: true }]);
    expect(pricesOn(r.o)).toEqual([]); // (saving settles nothing in the game that goes on)
    const back = fromSave(save, 5)!;
    expect(mustersOf(back)).toHaveLength(0);
    expect(priceBy(back.overworld, r.by)).toBe(r.price);
    expect(partyOf(back.overworld, r.c.id)!.guards).toBe(r.left);
    // and saved again there is nothing owed
    const again = JSON.parse(JSON.stringify(toSave(back)));
    expect(again.run.meets ?? again.meets).toBeUndefined();
    const twice = fromSave(again, 5)!;
    expect(priceBy(twice.overworld, r.by)).toBe(r.price);
    // the game that went on settles it once, in its own time
    goFar(r.w); run(r.w, {}, 30);
    settled(r);
  });
  it('a save that was tampered with settles nothing it cannot read', () => {
    const r = robbed();
    const save = JSON.parse(JSON.stringify(toSave(r.w)));
    const box = save.run.meets ? save.run : save;
    box.meets = [{ id: r.c.id, stood: 'many', alive: 2 }, null, { id: 99999999, stood: 4, alive: 2, each: 1, took: 50, fought: true }, { id: r.c.id, stood: 4, alive: NaN, each: 1, took: 1e99, fought: true }];
    const back = fromSave(save, 5)!;
    expect(pricesOn(back.overworld)).toEqual([]);
    expect(partyOf(back.overworld, r.c.id)!.guards).toBe(r.c.guards);
  });
});

describe('what the world\'s dice decided between two parties is shown, not fought', () => {
  it('a carriage a band stopped on the day it set out halts at the band\'s ambush place, the band comes out to it, and it rolls on: nothing more is taken', () => {
    // a camp at the wild end of a road out of a settlement, its band lying on that road all season
    const { w, o } = emptyRoads();
    const wild = o.nodes.find((n) => !settlementAt(o, n.id) && n.id !== towerOf(o) && roadsOf(o, n.id).some((r) => settlementAt(o, r.to)))!;
    const camp = wild.id, next = camp, home = roadsOf(o, camp).find((r) => settlementAt(o, r.to))!.to, town = settlementAt(o, home)!;
    o.nodes[camp].camp = { size: 48, since: o.day - 400, watch: home };
    const band = sendParty(o, 'band', { kind: 'place', id: camp }, [camp, home], o.day - 1, { kind: 'place', id: home }, 12, { days: 30 })!;
    const ride = sendParty(o, 'carriage', { kind: 'settlement', id: town.id }, [home, next], o.day + 0.001, { kind: 'place', id: next }, 0, { gems: 90 })!;
    const amb = standOnRoad(w, home, next, 22), me = w.players[0];
    passTime(w, 0.002); // (it sets out: the world's dice let the band have it)
    expect(waylaidOn(ride)).toMatchObject({ band: band.id, at: 1 });
    expect(ride.gems ?? 0).toBe(0);
    const chest = [...(o.nodes[camp].camp!.chest ?? [])];
    expect(chest[4]).toBe(90);
    w.events.length = 0;
    let halted = 0, out = 0;
    for (let s = 0; s < 60 * 120 && !notices(w).some((t) => /let it roll on/.test(t)); s++) run(w);
    expect(notices(w).join(' ')).toMatch(/stop a carriage of .+\. They take their half of its load, and let it roll on\./);
    const cm = mustersOf(w).find((m) => m.party === ride.id)!, bm = mustersOf(w).find((m) => m.party === band.id)!;
    expect(cm.halt).toBeGreaterThan(0); expect(bm.halt).toBeGreaterThan(0);
    const cart = cartsOf(w, ride)[0];
    expect(dist(cart.x, cart.y, amb.x, amb.y) / TILE).toBeLessThan(MUSTER.halt.near + 4);
    for (let s = 0; s < 60 * (MUSTER.halt.seconds + 1); s++) {
      const x = cart.x, y = cart.y;
      run(w);
      if (cm.halt > 0 && cart.x === x && cart.y === y) halted++;
      if (bodiesOf(w, band).some((e) => dist(e.x, e.y, amb.x, amb.y) < TILE * 2.5)) out++;
    }
    expect(halted).toBeGreaterThan(60 * (MUSTER.halt.seconds - 2)); // (it stood)
    expect(out).toBeGreaterThan(60); // (and the band stood in the road with it)
    expect(cm.halt).toBe(0);
    const at = { x: cart.x, y: cart.y };
    run(w, {}, 120);
    expect(dist(cart.x, cart.y, at.x, at.y)).toBeGreaterThan(TILE); // (it rolls on)
    // nothing was taken twice, and nobody drew steel on anybody
    expect(o.nodes[camp].camp!.chest).toEqual(chest);
    expect(cm.peace && bm.peace).toBe(true);
    expect(me.menu).toBeNull();
  });
});

/** A host of the nearest other kingdom sent on the home today, with no muster; the party of players stands on the last road it comes by, at that road's ambush place, a little before the host does. */
function hostOnRoad(seed = 7919, watch = true) {
  const { w, o, home } = emptyRoads(seed), d = settlementAt(o, home)!;
  const far = roadsFrom(o, home);
  const a = o.settlements.filter((s) => s !== d && isKingdom(o, s.faction) && s.faction !== d.faction).sort((x, y) => far[x.node] - far[y.node] || y.people - x.people || x.id - y.id)[0];
  expect(launchHost(o, a, d, { c: 'war', k: a.faction, roads: far[a.node], test: 1 }, 0)).toBe(true);
  const h = hostsOn(o, d)[0], st = stopsOf(o, h.p), n = st.nodes.length, prev = st.nodes[n - 2];
  const amb = ambushAt(o, prev, home)!;
  if (!watch) w.cheats.roads = true;
  // (the day it is twenty tiles short of the ambush place of its last road)
  const when = st.days[n - 2] + (st.days[n - 1] - st.days[n - 2]) * Math.max(0.01, amb.f - 20 / amb.tiles);
  loadFloor(w, { kind: 'land', near: prev }, [], amb);
  passTime(w, Math.max(0, when - o.day));
  return { w, o, home, d: d as Settlement, a, p: h.p, day: h.day, amb };
}

describe('a host on the real road (the owner\'s yes, N146: "let the player intercept and break a marching siege host right on the road before it reaches the gate")', () => {
  it('it marches as a column, at peace until it is struck; watched or not, it is at its gate on its day, and what comes of it is the same', () => {
    const end = (watch: boolean): string => {
      const h = hostOnRoad(7919, watch), { w, o } = h;
      const was = JSON.stringify(h.p);
      run(w, {}, 60);
      if (watch) {
        const m = mustersOf(w).find((x) => x.party === h.p.id)!, march = marchOf(w, h.p)!;
        expect(m.host).toMatchObject({ total: march.total, full: march.full });
        expect(peopleOf(w, m)).toHaveLength(Math.min(MUSTER.host.most, march.total));
        expect(m.peace).toBe(true);
        const at = new Map(peopleOf(w, m).map((e) => [e.id, { x: e.x, y: e.y }]));
        run(w, {}, 240);
        for (const e of peopleOf(w, m)) expect(dist(e.x, e.y, at.get(e.id)!.x, at.get(e.id)!.y)).toBeGreaterThan(TILE);
        expect(meetLine(w)).toBeNull(); // (nothing is said of a host that nobody has struck)
      } else { expect(mustersOf(w)).toHaveLength(0); run(w, {}, 240); }
      expect(JSON.stringify(h.p)).toBe(was);
      expect(hostsOn(o, h.d)[0].day).toBeCloseTo(h.day, 9);
      // to its day and past it (nobody is at the gate: the weights settle it)
      const day0 = o.day;
      goFar(w);
      passTime(w, h.day - o.day + 0.02);
      expect(hostsOn(o, h.d)).toHaveLength(0);
      return JSON.stringify([o.chronicle.filter((f) => f.day >= day0), h.d.people, h.d.faction, Object.values(h.d.stores).map((x) => Math.round(x))]);
    };
    expect(end(true)).toBe(end(false));
  }, 60_000);

  it('struck on the road it fights; what it loses short of breaking it has lost for good: fewer march on, and fewer stand at the gate', () => {
    const h = hostOnRoad(), { w, o } = h;
    run(w, {}, 60);
    const m = mustersOf(w).find((x) => x.party === h.p.id)!, full = m.host!.full, need = Math.ceil(full * BATTLE.breakAt);
    expect(need).toBeGreaterThan(2);
    for (const e of peopleOf(w, m).filter((x) => !x.champion).slice(0, 2)) strike(w, e);
    expect(m).toMatchObject({ peace: false, fought: true, fell: 2 });
    expect(peopleOf(w, m).every((e) => e.angry && !e.peace)).toBe(true);
    expect(meetLine(w)!.text).toMatch(new RegExp(`^THE HOST OF ${h.a.name.toUpperCase()}, ON THE ROAD: ${m.host!.total - 2} of ${full} still march\\. They break when ${need - 2} more are down`));
    goFar(w); run(w, {}, 30);
    expect(mustersOf(w)).toHaveLength(0);
    expect(h.p.host!.left).toBeCloseTo((full - 2) / full, 9);
    expect(marchOf(w, h.p)).toMatchObject({ total: full - 2, full });
    expect(hostsOn(o, h.d)[0].day).toBeCloseTo(h.day, 9); // (it is not late for it)
    expect(pricesOn(o)).toEqual([]); // (a host is war, not a crime)
    // met again it is that many
    loadFloor(w, { kind: 'land', near: h.home }, [], h.amb);
    passTime(w, 0); run(w, {}, 60);
    const again = mustersOf(w).find((x) => x.party === h.p.id);
    if (again) expect(again.host).toMatchObject({ total: full - 2, full });
  });

  it('half of it down, or its captain: IT BREAKS AND RUNS, and never reaches the gate', () => {
    const h = hostOnRoad(), { w, o } = h;
    run(w, {}, 60);
    const m = mustersOf(w).find((x) => x.party === h.p.id)!, full = m.host!.full, need = Math.ceil(full * BATTLE.breakAt);
    w.events.length = 0;
    const heard: string[] = [];
    for (let i = 0; i < 40 && !m.broke; i++) {
      const e = peopleOf(w, m).find((x) => !x.champion) ?? peopleOf(w, m)[0];
      if (e) strike(w, e);
      run(w, {}, 20);
      heard.push(...notices(w)); w.events.length = 0;
    }
    expect(m.broke).toBe(true);
    expect(m.fell).toBeGreaterThanOrEqual(Math.min(need, 1));
    expect(m.fell).toBeLessThanOrEqual(need);
    expect(heard.join(' ')).toMatch(new RegExp(`THE HOST OF ${h.a.name.toUpperCase()} BREAKS AND RUNS: it will not reach ${h.d.name}\\.`));
    // it is off the roads, and the chronicle tells that the place held
    expect(hostsOn(o, h.d)).toHaveLength(0);
    expect((o.parties ?? []).includes(h.p)).toBe(false);
    expect(o.chronicle.some((f) => f.what === 'held' && f.day >= o.day - 1)).toBe(true);
    expect(h.d.siege).toBeUndefined();
    // those still standing run back the way they came, and are gone
    const runners = w.enemies.filter((e) => e.party === h.p.id && !e.dead);
    expect(runners.every((e) => e.leaves && e.runs && !e.angry)).toBe(true);
    goFar(w); run(w, {}, 30);
    expect(w.enemies.some((e) => e.party === h.p.id)).toBe(false);
    expect(mustersOf(w)).toHaveLength(0);
    // its day comes and goes, and nothing comes of it
    const people = h.d.people;
    passTime(w, Math.max(0, h.day - o.day) + 1);
    expect(h.d.people).toBeGreaterThanOrEqual(Math.floor(people * 0.95));
    expect(pricesOn(o)).toEqual([]);
    void CLOCK; void standing; void witnesses;
  });
});

describe('what the audit of the continuous world found, and what holds now (piece 4)', () => {
  it('A PARTY THAT LEAVES THE ROADS WHILE ITS PEOPLE STILL STAND BEFORE YOU IS SETTLED ALL THE SAME: a robbed caravan that reaches its market does not take the price with it', () => {
    const r = robbed(), { w, o } = r;
    expect(pricesOn(o)).toEqual([]);
    // (it reaches its market: the roads take it off, as they do: src/sim/parties.ts)
    o.parties = o.parties!.filter((x) => x !== r.c);
    w.events.length = 0;
    run(w, {}, 3);
    expect(mustersOf(w)).toHaveLength(0);
    expect(bodiesOf(w, r.c)).toHaveLength(0);
    expect(priceBy(o, r.by)).toBe(r.price);
    expect(notices(w).filter((t) => /lived to tell/.test(t))).toHaveLength(1);
    noteMusters(w); run(w, {}, 3);
    expect(priceBy(o, r.by)).toBe(r.price); // (once)
  });

  it('a host that comes to its gate while its soldiers are still fought on the road stands there without those who fell; one the world has settled already is past writing to', () => {
    for (const waits of [true, false]) {
      const h = hostOnRoad(), { w, o } = h;
      run(w, {}, 60);
      const m = mustersOf(w).find((x) => x.party === h.p.id)!, full = m.host!.full;
      for (const e of peopleOf(w, m).filter((x) => !x.champion).slice(0, 2)) strike(w, e);
      expect(m.fell).toBe(2);
      // (its day has come: the roads take it off, and it waits at its gate with its own reason; or the world settled it there and then)
      o.parties = o.parties!.filter((x) => x !== h.p);
      if (waits) h.d.siege = { by: h.p.of, day: o.day, from: h.p.from, h: h.p.host! } as never;
      // (the very step its day comes, before the battle at the gate begins: src/sim/sim.ts steps the roads' bodies first)
      noteMusters(w);
      expect(mustersOf(w)).toHaveLength(0);
      if (waits) expect(h.p.host!.left).toBeCloseTo((full - 2) / full, 9);
      else expect(h.p.host!.left).toBeUndefined();
      delete h.d.siege;
    }
  });

  it('A COLUMN NEVER GOES FURTHER IN A STEP THAN A COLUMN CAN WALK: left behind by its own true place, it hurries up the road on its feet', () => {
    const { w, o, home, next } = emptyRoads();
    const c = coming(o, 'caravan', home, next, 8, 4, LOAD);
    standOnRoad(w, home, next);
    run(w, {}, 30);
    const m = mustersOf(w)[0];
    // (as after a halt, or a fight: its head is eight tiles short of where the party truly is)
    const s0 = m.s;
    run(w, {}, 2);
    const way = Math.sign(m.s - s0) || 1;
    m.s -= way * 8000;
    const was = new Map(bodiesOf(w, c).map((e) => [e.id, { x: e.x, y: e.y }]));
    let most = 0;
    for (let i = 0; i < 240; i++) {
      run(w);
      for (const e of bodiesOf(w, c)) { const q = was.get(e.id)!; most = Math.max(most, Math.hypot(e.x - q.x, e.y - q.y)); was.set(e.id, { x: e.x, y: e.y }); }
    }
    // (a step is a sixtieth of a second: the fastest a body regains its place is its column's fastest pace times MUSTER.hurry)
    expect(most).toBeLessThan((MUSTER.pace.most * MUSTER.hurry) / 60 + 2);
    expect(most).toBeGreaterThan(0.5);
    expect(m.peace).toBe(true);
  });
});
