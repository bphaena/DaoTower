// ROOMS, AND PEOPLE YOU CAN SEE (Phase 4 of the overworld, piece 2; src/sim/rooms.ts, src/sim/presence.ts,
// src/sim/glance.ts). What is held here: every room of the table builds, with a way from its door to every spot its
// people stand on; a town's inn, Town Hall and school are walked into and out of, and the inn's counter and the
// Hall's desk still open today's screens; where a person is comes from the day alone (the same twice, nothing saved);
// a place's people are bodies at peace, never more than 24, and E beside one opens a first glance; a blow that is
// seen puts a price on your head and sets the guard on you; a killing that is seen is told with your name, one that
// nobody saw is not; a room is never saved.

import { describe, expect, it } from 'vitest';
import { TILE } from '../src/data/balance';
import { PRESENCE, ROOMS } from '../src/data/rooms';
import { blocked, hurtEnemy } from '../src/sim/core';
import { hereFloor } from '../src/sim/here';
import { buildRoom } from '../src/sim/nodes';
import { settlementAt, type Settlement } from '../src/sim/overworld';
import { annalWords } from '../src/sim/peoplewords';
import { bodies, seenAt, seenOf, syncPresence, whereOf } from '../src/sim/presence';
import { enterRoom, leaveRoom, roomsAt } from '../src/sim/rooms';
import { glanceOf } from '../src/sim/glance';
import { fromSave, toSave } from '../src/sim/save';
import { createWorld, interactTarget } from '../src/sim/sim';
import { T_FLOOR, type World } from '../src/sim/types';
import { priceAt } from '../src/sim/wanted';
import { enterPlace } from '../src/sim/world';
import { run } from './helpers';

/** A town (it keeps an inn) that is not the home, the party standing in it on a clear day. */
function inTown(seed = 7919): { w: World; s: Settlement } {
  const w = createWorld(seed), o = w.overworld;
  w.cheats.roads = true;
  const s = o.settlements.filter((x) => !x.home && x.hall && roomsAt(o, x.node).includes('inn')).sort((a, b) => b.people - a.people)[0];
  enterPlace(w, s.node);
  run(w);
  return { w, s };
}
const last = (w: World): string => { const c = w.overworld.cast!; return annalWords(w.overworld, c, c.annals[c.annals.length - 1]); };
const notices = (w: World): string => w.events.filter((e) => e.type === 'notice').map((e) => (e as { text: string }).text).join(' | ');

describe('the rooms of the table', () => {
  it('every room builds: a door in its south wall, its fittings inside, and a way from the door to every spot its people stand on', () => {
    const w = createWorld(7919), o = w.overworld;
    let id = 1;
    for (const [k, r] of Object.entries(ROOMS)) {
      const f = buildRoom(o, o.home, k, { next: () => id++ });
      expect([f.w, f.h], k).toEqual([r.w, r.h]);
      expect(f.props.filter((q) => q.kind === 'door').length, k).toBe(1);
      expect(f.props.filter((q) => q.kind === 'fitting').length, k).toBe(r.fit.length);
      if (r.use) expect(f.props.filter((q) => q.use === r.use!.menu).length, k).toBe(1);
      // flood from the spawn over open floor
      const seen = new Set<number>(), sx = Math.floor(f.spawn.x / TILE), sy = Math.floor(f.spawn.y / TILE), todo = [[sx, sy]];
      while (todo.length) { const [x, y] = todo.pop()!; const i = y * f.w + x; if (x < 0 || y < 0 || x >= f.w || y >= f.h || seen.has(i) || f.tiles[i] !== T_FLOOR) continue; seen.add(i); todo.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]); }
      expect(r.stands.length, k).toBeGreaterThanOrEqual(5);
      for (const [tx, ty] of r.stands) expect(seen.has(ty * f.w + tx), `${k}: the spot ${tx},${ty}`).toBe(true);
      expect(new Set(r.stands.map(([x, y]) => `${x},${y}`)).size, k).toBe(r.stands.length);
    }
    expect(ROOMS.guild.placed || ROOMS.safehouse.placed).toBe(false); // (drawn and tested, and standing nowhere yet)
  });
});

describe('walking in and out', () => {
  it('a town has an inn and a Town Hall to walk into; E at the door goes in, E at the door inside comes out before it', () => {
    const { w, s } = inTown(), p = w.players[0];
    expect(roomsAt(w.overworld, s.node)).toEqual(expect.arrayContaining(['inn', 'hall']));
    for (const room of ['inn', 'hall']) {
      const door = hereFloor(w).props.find((q) => q.kind === 'entry' && q.look === room)!;
      expect(door, room).toBeTruthy();
      p.x = door.x; p.y = door.y + TILE;
      expect(blocked(w.floor, p.x, p.y, 10), room).toBe(false);
      expect(interactTarget(w, p)?.label, room).toMatch(/^go into the /);
      run(w, { interact: true });
      expect(w.loc, room).toEqual({ kind: 'room', node: s.node, room });
      expect(w.floor.w).toBe(ROOMS[room].w);
      // the way out
      const out = w.floor.props.find((q) => q.kind === 'door')!;
      p.x = out.x; p.y = out.y - TILE;
      expect(interactTarget(w, p)?.label).toBe('go outside');
      run(w, { interact: true });
      expect(w.loc).toEqual({ kind: 'overworld', nodeId: s.node });
      const back = hereFloor(w).props.find((q) => q.kind === 'entry' && q.look === room)!;
      expect(Math.hypot(p.x - back.x, p.y - back.y - TILE)).toBeLessThan(4);
    }
  });
  it("the inn's counter is the inn's screen (a night's sleep there is a bed in that town), and the Hall's desk is its ledger", () => {
    const { w, s } = inTown(), p = w.players[0];
    expect(enterRoom(w, 'inn')).toBe(true);
    const counter = w.floor.props.find((q) => q.use === 'inn')!;
    p.x = counter.x; p.y = counter.y + TILE;
    expect(interactTarget(w, p)?.label).toMatch(/COUNTER/);
    run(w, { interact: true });
    expect(p.menu?.kind).toBe('inn');
    p.gems = 5000;
    const day = w.overworld.day;
    run(w, { actions: [{ type: 'sleep' }] });
    expect(w.overworld.day).toBeGreaterThan(day);
    expect(w.run.bed).toBe(s.node);
    leaveRoom(w);
    expect(enterRoom(w, 'hall')).toBe(true);
    const desk = w.floor.props.find((q) => q.use === 'hall')!;
    p.menu = null; p.x = desk.x; p.y = desk.y + TILE;
    run(w, { interact: true });
    expect((p.menu as { kind: string } | null)?.kind).toBe('hall');
  });
  it('a room is never saved: a game saved indoors wakes in the place', () => {
    const { w, s } = inTown();
    enterRoom(w, 'inn');
    const back = fromSave(JSON.parse(JSON.stringify(toSave(w))), 5)!;
    expect(back.loc).toEqual({ kind: 'overworld', nodeId: s.node });
  });
  it('a school has a court where it is seated, with its own name over its door', () => {
    const w = createWorld(7919), o = w.overworld;
    w.cheats.roads = true;
    const sc = o.cast!.schools.find((x) => settlementAt(o, x.node))!;
    expect(sc).toBeTruthy();
    enterPlace(w, sc.node);
    const first = o.cast!.schools.filter((x) => x.node === sc.node).sort((a, b) => a.since - b.since || a.id - b.id)[0];
    const door = hereFloor(w).props.find((q) => q.kind === 'entry' && q.look === 'school')!;
    expect(door.name).toBe(first.name);
    expect(enterRoom(w, 'school')).toBe(true);
    expect(w.floor.def.title).toBe(first.name);
  });
});

describe('where a person is', () => {
  it('comes from the day and who he is: the same asked twice, and nothing is written to the world', () => {
    const { w, s } = inTown(), o = w.overworld, before = JSON.stringify(o.cast);
    const days = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => Math.floor(o.day) + d);
    const inn = o.cast!.people.find((p) => p.post?.k === 'innkeeper' && p.post.s === s.id)!;
    const at = days.map((d) => whereOf(o, inn, d));
    expect(days.map((d) => whereOf(o, inn, d))).toEqual(at);
    expect(at.filter((r) => r === 'inn').length).toBeGreaterThanOrEqual(5); // (he keeps his counter most days)
    // everyone of the place is in exactly one of its rooms or its streets
    const rooms: (string | null)[] = [null, ...roomsAt(o, s.node)], keys = rooms.flatMap((r) => seenAt(o, s.node, r).map((x) => x.key));
    expect(new Set(keys).size).toBe(keys.length);
    expect(JSON.stringify(o.cast)).toBe(before);
  });
});

describe('a place has people in it', () => {
  it('its people are bodies at peace in its streets and its rooms, never more than 24; walking out takes them off', () => {
    const { w, s } = inTown(), o = w.overworld;
    const street = seenAt(o, s.node, null);
    expect(street.length).toBeGreaterThan(0);
    expect(bodies(w).map((e) => e.who).sort()).toEqual(street.map((x) => x.key).sort());
    expect(bodies(w).every((e) => e.peace && !blocked(w.floor, e.x, e.y, 8))).toBe(true);
    expect(bodies(w).length).toBeLessThanOrEqual(PRESENCE.most);
    const n = w.enemies.length;
    run(w, {}, 30);
    expect(w.enemies.length).toBe(n); // (set down once, not every step)
    enterRoom(w, 'inn'); run(w);
    const inside = seenAt(o, s.node, 'inn');
    expect(bodies(w).map((e) => e.who).sort()).toEqual(inside.map((x) => x.key).sort());
    expect(bodies(w).every((e) => !blocked(w.floor, e.x, e.y, 8))).toBe(true);
    leaveRoom(w); run(w);
    expect(bodies(w).map((e) => e.who).sort()).toEqual(street.map((x) => x.key).sort());
  });
  it('E beside one of them opens a first glance, told to you; a named person remembers that you met', () => {
    const { w, s } = inTown(), o = w.overworld, p = w.players[0];
    for (const room of roomsAt(o, s.node)) {
      enterPlace(w, s.node); run(w); enterRoom(w, room); run(w);
      for (const e of bodies(w)) {
        p.menu = null; p.x = e.x; p.y = e.y + 30;
        const t = interactTarget(w, p);
        if (t?.who !== e.who) continue; // (a thing of the room is nearer)
        expect(t!.label).toMatch(/^speak with (a|the) /);
        run(w, { interact: true });
        expect(p.menu).toMatchObject({ kind: 'talk', who: e.who });
        const g = glanceOf(w, e.who!)!;
        expect(g.lines.length).toBeGreaterThanOrEqual(3);
        expect(g.lines.join(' ')).not.toMatch(/undefined|NaN|\bnull\b/);
        if (e.who![0] === 'p') expect(o.cast!.people.find((x) => `p${x.id}` === e.who)!.mind?.met).toBe(Math.floor(o.day));
      }
    }
    expect(o.cast!.people.some((x) => x.mind?.met !== undefined)).toBe(true);
  });
});

describe('a blow in a town', () => {
  it('seen: a price on your head under its law, the guard draws steel and the rest run', () => {
    const { w, s } = inTown(), o = w.overworld;
    // (one of its watch; and one who neither fights nor has the nerve to: src/sim/alarm.ts, whose own tests are tests/alarm.test.ts)
    const seen = (e: { who?: string }) => seenOf(o, e.who!)!;
    const guard = bodies(w).find((e) => seen(e).watch), soft = bodies(w).find((e) => !seen(e).fights && !seen(e).nerve && e.who![0] === 'f')!;
    expect(guard).toBeDefined();
    // (stood together, so that each sees the other)
    if (guard) { guard.x = soft.x + 60; guard.y = soft.y; }
    expect(priceAt(o, s)).toBe(0);
    w.events.length = 0;
    hurtEnemy(w, soft, 1, w.players[0]);
    expect(priceAt(o, s)).toBe(PRESENCE.blow);
    expect(notices(w)).toMatch(/Seen striking .* gems on your head/);
    expect(soft.peace).toBeUndefined();
    expect(soft.runs).toBe(PRESENCE.runs);
    if (guard) { expect(guard.peace).toBeUndefined(); expect(guard.runs).toBeUndefined(); expect(guard.angry).toBe(true); }
    // a second blow on the same man is no second deed
    hurtEnemy(w, soft, 1, w.players[0]);
    expect(priceAt(o, s)).toBe(PRESENCE.blow);
  });
  it('a killing that is seen is told with your name, a price and the place\'s fear; one that nobody saw is a body found', () => {
    const { w, s } = inTown(), o = w.overworld, c = o.cast!;
    // seen
    const a = bodies(w).find((e) => e.who![0] === 'f')!, name = seenAt(o, s.node, null).find((x) => x.key === a.who)!.name, folk = c.folk[s.id].length;
    const by = bodies(w).find((e) => e !== a)!;
    by.x = a.x + 60; by.y = a.y; // (somebody stands by)
    hurtEnemy(w, a, 1e7, w.players[0]);
    expect(a.dead).toBe(true);
    expect(c.folk[s.id].length).toBe(folk - 1);
    expect(last(w).startsWith(`You killed ${name}, `)).toBe(true);
    expect(priceAt(o, s)).toBe(PRESENCE.blow + PRESENCE.blood);
    expect(c.you?.threat ?? 0).toBeGreaterThan(0);
    expect(w.run.kills).toBe(0); // (a death of the world's, not a kill of the climb)
    expect(w.pickups.length).toBe(0);
    // the bodies that are left are still the people they were
    syncPresence(w);
    for (const e of bodies(w)) if (e.who![0] === 'f') expect(seenAt(o, s.node, null).some((x) => x.key === e.who) || !e.peace).toBe(true);
  });
  it('nobody saw: no price, no name, and the annals say only that he was found dead', () => {
    const { w, s } = inTown(4242), o = w.overworld, c = o.cast!;
    enterRoom(w, 'hall'); run(w);
    const all = bodies(w);
    expect(all.length).toBeGreaterThan(0);
    const one = all.find((e) => e.who![0] === 'p') ?? all[0];
    w.enemies = w.enemies.filter((e) => e === one || e.who === undefined); // (the two of you alone)
    const threat = c.you?.threat ?? 0;
    hurtEnemy(w, one, 1e7, w.players[0]);
    expect(one.dead).toBe(true);
    expect(priceAt(o, s)).toBe(0);
    expect(c.you?.threat ?? 0).toBe(threat);
    expect(last(w)).toMatch(/was found dead in .*nobody saw whose hand it was\.$/);
    expect(c.people.every((p) => !p.ties.some((t) => t.id === 0 && t.k === 'grudge'))).toBe(true);
  });
});
