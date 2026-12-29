// LOSING TO PEOPLE (Phase 4 of the overworld, piece 6; src/sim/defeat.ts). What is held here: a fall to the roads'
// people is not an ordinary death; a band robs (the gems into its chest, the pack into its camp's keeping: nothing is
// made, and breaking the camp lays it on the ground) or works you; the law gives a cell in a real Town Hall, left by
// paying from your own purse, by serving, or by breaking out with a higher price on your head; one of a school leaves
// a mark; one who walks with you carries you out; the ruthless leave you for dead, and on Hardcore that is the end;
// nobody is taken twice in a day; AND THE GUARANTEE: over 200 worlds, a party that presses nothing is free within six
// days, whole, in a place with people. It all comes out of a save.

import { describe, expect, it } from 'vitest';
import { DEATH } from '../src/data/balance';
import { DEFEAT } from '../src/data/defeat';
import { holderOf } from '../src/sim/cast';
import { damagePlayer } from '../src/sim/core';
import { choose, heldOf, heldPrice, heldView, markTrust, takenBy } from '../src/sim/defeat';
import { spawnEnemy } from '../src/sim/enemies';
import { recruit } from '../src/sim/hire';
import { roadsOf, settlementAt, towerOf } from '../src/sim/overworld';
import { sendParty } from '../src/sim/parties';
import { drawSteel, musterOf, peopleOf } from '../src/sim/roads';
import { leaveRoom } from '../src/sim/rooms';
import { fromSave, toSave } from '../src/sim/save';
import { createWorld } from '../src/sim/sim';
import { beginLife } from '../src/sim/world';
import { lawOf, priceBy, setPrice } from '../src/sim/wanted';
import { breakCamp } from '../src/sim/wild';
import type { Party } from '../src/sim/overworld';
import type { World } from '../src/sim/types';
import { act, emptyRoads, run, standOnRoad } from './helpers';

const P = (id: number) => ({ kind: 'place' as const, id });
const me = (w: World) => w.players[0];
/** A camp on a wild place beside a settlement, and its band on the road between (not yet bodies). */
function camped(w: World, gems = 100): { camp: number; a: number; band: Party } {
  const o = w.overworld;
  const wild = o.nodes.find((n) => !settlementAt(o, n.id) && n.id !== towerOf(o) && roadsOf(o, n.id).some((r) => settlementAt(o, r.to)))!;
  const a = roadsOf(o, wild.id).find((r) => settlementAt(o, r.to))!.to;
  wild.camp = { size: 48, since: o.day - 400, watch: a, chest: [0, 0, 0, 0, gems] } as never;
  const band = sendParty(o, 'band', P(wild.id), [wild.id, a], o.day - 1, P(a), 12, { days: 30 })!;
  return { camp: wild.id, a, band };
}
/** The party stands among a band with steel drawn, and can be hurt. */
function ambushed(seed = 7919): { w: World; camp: number; band: Party } {
  const { w } = emptyRoads(seed), { camp, a, band } = camped(w);
  standOnRoad(w, a, camp);
  run(w, {}, 4);
  drawSteel(w, musterOf(w, band.id)!);
  w.cheats.god = false;
  return { w, camp, band };
}
/** The last of the party falls to one of this party's people, and what follows a death is lived. */
function fall(w: World, party: number): void {
  const e = peopleOf(w, musterOf(w, party)!)[0], p = me(w);
  p.invuln = 0; p.hp = 1;
  expect(damagePlayer(w, p, 9999, false, e)).toBe(true);
  expect(p.dead).toBe(true);
  run(w, {}, Math.ceil(DEATH.delay * 60) + 2);
  // (what was done with the party is told on a dark screen while the world stands still: it gets up. src/sim/fall.ts)
  if (w.fallen) act(w, { type: 'rise' });
}
/** The day the dice make a band do this with you (the row's dice turn with the day). */
function dayFor(w: World, band: Party, what: string): void {
  const o = w.overworld;
  for (let i = 0; i < 80; i++) { if (choose(w, { party: band.id })?.what === what) return; o.day += 1; }
  throw new Error('no day for ' + what);
}

describe('losing to people', () => {
  it('ROBBED by a band: not a death; the gems are in its chest, the pack in its keeping; breaking the camp lays it down', () => {
    const { w, camp, band } = ambushed();
    const o = w.overworld, p = me(w);
    dayFor(w, band, 'robbed');
    p.gems = 340; p.pack = { herb: 5, ore: 2 };
    const deaths = w.run.deaths, day = o.day, chest = o.nodes[camp].camp!.chest![4];
    fall(w, band.id);
    expect(p.dead).toBe(false);
    expect(w.run.deaths).toBe(deaths);
    expect(p.gems).toBe(0);
    expect(p.pack).toEqual({});
    expect(o.nodes[camp].camp!.chest![4]).toBe(chest + 340); // (no gem is made or lost)
    expect(o.nodes[camp].camp!.yours).toEqual({ pack: { herb: 5, ore: 2 } });
    expect(p.weapon).not.toBeNull(); // (Normal: what you hold is yours still)
    expect(w.loc).toMatchObject({ kind: 'overworld' });
    expect(o.day).toBeGreaterThanOrEqual(day + 1);
    expect(o.cast!.taken).toBeDefined();
    expect(w.events.some((e) => e.type === 'siege' && e.title === 'ROBBED')).toBe(true);
    // nobody is taken twice in a day
    expect(choose(w, { party: band.id })).toBeNull();
    // the camp is broken: what was yours lies there
    w.pickups = [];
    breakCamp(w, camp);
    expect(w.pickups.some((k) => k.pack && k.pack.herb === 5 && k.pack.ore === 2)).toBe(true);
    expect(o.nodes[camp].camp).toBeNull();
  });

  it('on Hard a band takes what you hold and wear as well; left for dead costs your purse, and on Hardcore it is the end', () => {
    const hard = ambushed();
    hard.w.run.difficulty = 'hard';
    dayFor(hard.w, hard.band, 'robbed');
    const held = me(hard.w).weapon;
    fall(hard.w, hard.band.id);
    expect(me(hard.w).weapon).toBeNull();
    expect(hard.w.overworld.nodes[hard.camp].camp!.yours!.items).toContain(held);
    expect(hard.w.pickups.some((k) => k.keep)).toBe(false); // (nothing lies where you fell: it is in their camp)

    const dead = ambushed();
    dayFor(dead.w, dead.band, 'execute');
    me(dead.w).gems = 90;
    const deaths = dead.w.run.deaths;
    fall(dead.w, dead.band.id);
    expect(me(dead.w).gems).toBe(0);
    expect(dead.w.run.deaths).toBe(deaths + 1); // (an ordinary death)
    expect(dead.w.status).toBe('playing');

    const core = ambushed();
    core.w.run.difficulty = 'hardcore';
    dayFor(core.w, core.band, 'labour');
    fall(core.w, core.band.id);
    expect(core.w.status).toBe('playing'); // (worked, not killed)
    expect(heldOf(core.w.overworld)).toMatchObject({ k: 'labour', node: core.camp });
    const end = ambushed();
    end.w.run.difficulty = 'hardcore';
    dayFor(end.w, end.band, 'execute');
    fall(end.w, end.band.id);
    expect(end.w.status).toBe('lost');
  });

  it('IMPRISONED: a cell in a real Town Hall; the clock runs; paid from your own purse, or served, the price on your head is settled', () => {
    const w = createWorld(31), o = w.overworld, p = me(w), town = settlementAt(o, o.home)!;
    setPrice(o, lawOf(o, town), 80);
    p.gems = 500; p.pack = { herb: 3 };
    expect(takenBy(w, { who: 'f0:0' }, 'cell')).toBe(true);
    const h = heldOf(o)!;
    expect(h).toMatchObject({ k: 'cell' });
    expect(h.until - h.since).toBeLessThanOrEqual(DEFEAT.most);
    expect(w.loc).toMatchObject({ kind: 'room', room: 'hall', node: h.node });
    expect(p.gems).toBe(0);
    // (the audit: a cell is never the cheap way to clear a great price: the Hall takes the price from the purse it keeps, as far as it goes)
    expect(priceBy(o, lawOf(o, town))).toBe(0);
    expect(h.goods[p.id].gems).toBe(420);
    expect(p.menu).toMatchObject({ kind: 'held' });
    expect(heldView(w)!.rows.map((r) => [r.id, !!r.off])).toEqual([['serve', false], ['pay', false], ['break', false]]);
    // (the days pass by themselves: a held party's screen does not stop the clock, and it cannot be walked away from)
    const day = o.day, at = [p.x, p.y];
    act(w, { type: 'closeMenu' });
    run(w, { moveX: 1 }, 300);
    expect(o.day).toBeGreaterThan(day);
    expect([p.x, p.y]).toEqual(at);
    expect(p.menu).toMatchObject({ kind: 'held' });
    const price = heldPrice(o, h);
    act(w, { type: 'held', what: 'pay' });
    expect(heldOf(o)).toBeUndefined();
    expect(p.gems).toBe(500 - 80 - price); // (from your own purse: no gem is made; and the Hall took the price on your head out of it at the door)
    expect(p.pack).toEqual({ herb: 3 });
    expect(priceBy(o, lawOf(o, settlementAt(o, h.node)!))).toBe(0);
    expect(w.loc).toEqual({ kind: 'overworld', nodeId: h.node });
    expect(p.menu).toBeNull();
    // served: a day later (nobody is taken twice in a day), the days go by at once
    o.day += 2;
    expect(takenBy(w, { who: 'f0:0' }, 'cell')).toBe(true);
    const until = heldOf(o)!.until;
    act(w, { type: 'held', what: 'serve' });
    expect(heldOf(o)).toBeUndefined();
    expect(o.day).toBeGreaterThanOrEqual(until - 0.01);
    expect(p.gems).toBe(500 - 80 - price);
  });

  it('BREAKING OUT: the guards draw steel, the price on your head rises, and through the door you have your goods; felled, you are back on the straw', () => {
    const w = createWorld(31), o = w.overworld, p = me(w);
    p.gems = 200;
    expect(takenBy(w, { who: 'f0:0' }, 'cell')).toBe(true);
    const h = heldOf(o)!, law = lawOf(o, settlementAt(o, h.node)!), before = priceBy(o, law);
    act(w, { type: 'held', what: 'break' });
    expect(heldOf(o)!.out).toBe(true);
    expect(p.menu).toBeNull();
    expect(priceBy(o, law)).toBe(before + DEFEAT.cell.breakout);
    const foes = w.enemies.filter((e) => !e.dead && !e.peace && e.angry);
    expect(foes.length).toBeGreaterThanOrEqual(2);
    // felled by one of them: back in the cell, the days as they were
    p.invuln = 0; p.hp = 1;
    // (the audit: by ANY blow, a nameless guard's too, and on Hardcore as well: never an ordinary death, never a way out)
    w.run.difficulty = 'hardcore';
    const deaths = w.run.deaths;
    damagePlayer(w, p, 9999, false, spawnEnemy(w, 'guard', p.x + 30, p.y, 1));
    run(w, {}, Math.ceil(DEATH.delay * 60) + 2);
    expect(p.dead).toBe(false);
    expect(heldOf(o)).toMatchObject({ k: 'cell', until: h.until });
    expect(heldOf(o)!.out).toBeUndefined();
    expect(w.alarm).toBeUndefined(); // (the fight is over: its guards put up their steel, and nobody hails a man in his cell)
    run(w, {}, 5);
    expect(p.menu).toEqual({ kind: 'held', propId: -1 });
    expect(p.gems).toBe(0);
    expect([w.status, w.run.deaths]).toEqual(['playing', deaths]);
    // again, and out through the door
    act(w, { type: 'held', what: 'break' });
    leaveRoom(w);
    run(w, {}, 2);
    expect(heldOf(o)).toBeUndefined();
    expect(p.gems).toBe(200);
    expect(priceBy(o, law)).toBeGreaterThanOrEqual(before + DEFEAT.cell.breakout);
  });

  it('a new life in the world is nobody\'s captive (the audit)', () => {
    const w = createWorld(31), o = w.overworld, p = me(w);
    p.gems = 200;
    expect(takenBy(w, { who: 'f0:0' }, 'cell')).toBe(true);
    beginLife(w, 31, w.run.difficulty, 1, []);
    expect(heldOf(o)).toBeUndefined();
    expect(o.cast!.taken).toBeUndefined();
    run(w, {}, 5);
    expect(me(w).menu).toBeNull();
    expect(w.loc.kind).toBe('overworld');
  });

  it('FORCED LABOUR: the choices are honest; one who walks with you carries you out instead, and the debt is remembered', () => {
    const { w, camp, band } = ambushed();
    const o = w.overworld;
    dayFor(w, band, 'labour');
    me(w).gems = 60;
    fall(w, band.id);
    const h = heldOf(o)!;
    expect(h).toMatchObject({ k: 'labour', node: camp });
    expect(w.loc).toMatchObject({ kind: 'room', room: 'safehouse' });
    expect(o.nodes[camp].camp!.chest![4]).toBe(160);
    const v = heldView(w)!;
    expect(v.rows.map((r) => r.id)).toEqual(['serve', 'slip', 'pay']);
    expect(v.rows[2].off).toBe(true); // (no steward, no strongroom: nobody to send the gems)
    act(w, { type: 'held', what: 'slip' });
    if (heldOf(o)) { expect(heldOf(o)!.until - h.since).toBeLessThanOrEqual(DEFEAT.most); expect(heldView(w)!.rows[1].off).toBe(true); act(w, { type: 'held', what: 'serve' }); }
    expect(heldOf(o)).toBeUndefined();
    expect(w.loc.kind).toBe('overworld');
    expect(settlementAt(o, (w.loc as { nodeId: number }).nodeId)).toBeDefined();
    expect(o.nodes[camp].camp).not.toBeNull(); // (the camp stands: its people were not harmed by your being held)

    const two = ambushed(4242);
    dayFor(two.w, two.band, 'robbed');
    expect(recruit(two.w, 77)).not.toBe('');
    me(two.w).gems = 75;
    fall(two.w, two.band.id);
    expect(me(two.w).gems).toBe(75); // (nothing is lost)
    expect(two.w.overworld.cast!.owed).toHaveLength(1);
    expect(two.w.overworld.cast!.owed![0].hand).toBeDefined();
    expect(two.w.events.some((e) => e.type === 'siege' && e.title === 'RESCUED')).toBe(true);
  });

  it('one of a school leaves a mark: you wake at its place days later, and people trust you less while it lasts', () => {
    let seen = 0;
    for (let i = 0; i < 12 && !seen; i++) {
      const w = createWorld(900 + i * 131), o = w.overworld, c = o.cast!;
      for (const sc of c.schools) {
        const master = holderOf(c, 'master', { sc: sc.id });
        if (!master || !settlementAt(o, sc.node)) continue;
        w.loc = { kind: 'overworld', nodeId: sc.node };
        if (choose(w, { who: `p${master.id}` })?.what !== 'experiment') continue;
        const day = o.day;
        w.loc = { kind: 'overworld', nodeId: o.home };
        loadAt(w, sc.node);
        expect(takenBy(w, { who: `p${master.id}` })).toBe(true);
        expect(o.day).toBeGreaterThanOrEqual(day + DEFEAT.experiment.days - 0.01);
        expect(markTrust(o)).toBe(DEFEAT.experiment.trust);
        o.day += DEFEAT.experiment.mark + 1;
        expect(markTrust(o)).toBe(0);
        seen++;
        break;
      }
    }
    expect(seen).toBe(1);
  });

  it('a captivity comes whole out of a save; one that was breaking out wakes on the straw; no captivity is longer than six days', () => {
    const w = createWorld(31), o = w.overworld;
    me(w).gems = 120; me(w).pack = { herb: 2 };
    expect(takenBy(w, { who: 'f0:0' }, 'cell')).toBe(true);
    const h = { ...heldOf(o)! };
    act(w, { type: 'held', what: 'break' });
    const raw = JSON.stringify(toSave(w));
    const back = fromSave(JSON.parse(raw), 5)!;
    expect(heldOf(back.overworld)).toEqual({ k: 'cell', node: h.node, since: h.since, until: h.until, goods: { [me(w).id]: { gems: 120, pack: { herb: 2 } } } });
    run(back, {}, 3);
    expect(back.loc).toMatchObject({ kind: 'room', room: 'hall', node: h.node });
    expect(back.players[0].menu).toMatchObject({ kind: 'held' });
    const long = fromSave(JSON.parse(raw.split(`"until":${h.until}`).join(`"until":${h.since + 500}`)), 5)!;
    expect(heldOf(long.overworld)!.until).toBe(h.since + DEFEAT.most);
    const bad = fromSave(JSON.parse(raw.split('"k":"cell"').join('"k":"pit"')), 5)!;
    expect(heldOf(bad.overworld)).toBeUndefined();
  });

  // THE GUARANTEE (the plan's line): over 200 worlds, a party that presses nothing is free within six days, whole, in
  // a place with people (from every one of which the roads lead to the Tower Gate: tests/overworld.test.ts).
  // (Ten tests of twenty worlds: each world lives its six days, and GitHub's machine is three times slower.)
  for (let part = 0; part < 10; part++) {
    it(`pressing nothing, a held party is free within six days: worlds ${part * 20 + 1} to ${part * 20 + 20}`, () => {
      for (let i = 0; i < 20; i++) {
        const seed = 5000 + (part * 20 + i) * 97, w = createWorld(seed), o = w.overworld, p = me(w), cell = i % 2 === 0;
        p.gems = 40;
        if (cell) expect(takenBy(w, { who: 'f0:0' }, 'cell'), `seed ${seed}`).toBe(true);
        else { const { band } = camped(w); expect(takenBy(w, { party: band.id }, 'labour'), `seed ${seed}`).toBe(true); }
        const h = heldOf(o)!;
        expect(h.until - h.since, `seed ${seed}`).toBeLessThanOrEqual(DEFEAT.most);
        o.day = h.since + DEFEAT.most;
        run(w, {}, 3);
        expect(heldOf(o), `seed ${seed}`).toBeUndefined();
        expect(p.dead).toBe(false);
        expect(p.hp).toBe(p.maxHp);
        expect(p.menu).toBeNull();
        expect(w.loc.kind, `seed ${seed}`).toBe('overworld');
        expect(settlementAt(o, (w.loc as { nodeId: number }).nodeId), `seed ${seed}`).toBeDefined();
        if (cell) expect(p.gems).toBe(40);
      }
    });
  }
});

/** The party is set down in a place. */
function loadAt(w: World, node: number): void { w.loc = { kind: 'overworld', nodeId: node }; }
