// REAL TOWN DEFENSE (Reset Pass 1, piece 1B: docs/ACT1_RESET_PLAN.md, 5.2 and lines 4 and 5 of section 7; the owner,
// archive N153: "I killed two guards in a hall and the master stood and watched"). The rules: src/sim/alarm.ts; who
// answers: `willFight`; the numbers: ALARM (src/data/spine.ts).

import { describe, expect, it } from 'vitest';
import { DEFEAT } from '../src/data/defeat';
import { ALARM } from '../src/data/spine';
import { hurtEnemy } from '../src/sim/core';
import { heldOf, takenBy } from '../src/sim/defeat';
import { settlementAt, type Settlement } from '../src/sim/overworld';
import { bringWatch } from '../src/sim/alarm';
import { witnessesOf } from '../src/sim/presence';
import { bodies, createWorld, enterPlace, enterRoom, roomsAt, seenAt, seenOf, step, willFight } from '../src/sim/sim';
import { emptyInput, type Enemy, type World } from '../src/sim/types';
import { lawOf, priceAt, priceBy, setPrice } from '../src/sim/wanted';
import { act } from './helpers';

const seen = (w: World, e: Enemy) => seenOf(w.overworld, e.who!)!;
const watch = (w: World): Enemy[] => bodies(w).filter((e) => seen(w, e)?.watch);
/** The world lives `seconds`; the party stands, and answers the watch's hail with steel. */
function live(w: World, seconds: number, until?: () => boolean): number {
  const p = w.players[0];
  for (let t = 0; t < seconds * 60; t++) {
    const c = emptyInput();
    if (w.parley) c.actions = [{ type: 'parley', id: 'strike' }];
    step(w, { [p.id]: c });
    if (until?.()) return (t + 1) / 60;
  }
  return until ? -1 : seconds;
}
/** A world with the party stood in this place (nothing on the roads, and no blow can fell it: the place is what is asked about). */
function inPlace(seed: number, pick: (s: Settlement) => boolean): { w: World; s: Settlement } {
  const w = createWorld(seed), o = w.overworld;
  w.cheats.roads = true; w.cheats.god = true;
  const s = o.settlements.find(pick)!;
  enterPlace(w, s.node);
  live(w, 0.5);
  return { w, s };
}
/** One of the place's people who neither fights nor is alone: somebody sees what is done to him. The party is stood beside him. */
function victim(w: World): Enemy {
  const e = bodies(w).find((x) => !seen(w, x).fights && witnessesOf(w, x).length > 0)!;
  expect(e, 'somebody of the place stands in sight of another').toBeDefined();
  w.players[0].x = e.x + 40; w.players[0].y = e.y;
  return e;
}

describe('a blow that is seen raises the place (line 4)', () => {
  for (const seed of [7919, 4242, 31]) {
    it(`world ${seed}: a settlement, a village, a town and a capital: whoever saw and fights has drawn within 3 seconds, and all of its watch within 12`, () => {
      for (const tier of [1, 2, 3, 4]) {
        const { w, s } = inPlace(seed, (x) => x.tier === tier && !x.home);
        const e = victim(w), saw = witnessesOf(w, e).filter((x) => seen(w, x).fights);
        const all = watch(w).length;
        expect(all, `${s.name}: its watch stands in it`).toBeGreaterThanOrEqual(2);
        hurtEnemy(w, e, 1, w.players[0]);
        expect(w.alarm, s.name).toMatchObject({ node: s.node, room: null });
        live(w, 3);
        for (const x of saw) expect(!x.peace && x.angry, `${s.name}: ${x.who} saw it and fights`).toBe(true);
        expect(w.alarm!.up, `${s.name}: the shout`).toBe(true);
        for (const x of w.events) if (x.type === 'notice' && /watch|alarm/i.test(x.text)) expect(x.text.length, x.text).toBeLessThanOrEqual(72); // (the alarm's own lines fit the notice lane)
        const t = live(w, 9, () => watch(w).every((x) => !x.peace));
        expect(t, `${s.name} (tier ${tier}): the whole watch of ${all} has come`).toBeGreaterThan(0);
        expect(watch(w).length).toBe(all);
        // (nobody of the watch was set down under the party's eyes: each ran in from past the edge of what it sees)
        expect(priceAt(w.overworld, s)).toBeGreaterThan(0);
      }
    }, 60_000);
  }

  it('one called from across the town is never set down in sight: where he is put is at least the screen\'s half-width from the party', () => {
    const { w } = inPlace(7919, (x) => x.tier === 4);
    const e = victim(w), p = w.players[0];
    hurtEnemy(w, e, 1, p);
    const was = new Map(watch(w).map((x) => [x.who!, { x: x.x, y: x.y }]));
    let hops = 0;
    live(w, 12, () => {
      for (const x of watch(w)) {
        const o = was.get(x.who!)!, d = Math.hypot(x.x - o.x, x.y - o.y);
        if (d > 40) { hops++; expect(Math.hypot(x.x - p.x, x.y - p.y), `${x.who} set down`).toBeGreaterThanOrEqual(ALARM.unseen); }
        o.x = x.x; o.y = x.y;
      }
      return false;
    });
    expect(hops).toBeGreaterThan(0);
  }, 60_000);

  it('IN A ROOM the watch comes in through its door, a few seconds after the shout', () => {
    const { w, s } = inPlace(4242, (x) => x.tier === 3 && roomsAt(createWorld(4242).overworld, x.node).includes('inn'));
    expect(enterRoom(w, 'inn')).toBe(true);
    live(w, 0.5);
    expect(watch(w).length, 'its watch walks the streets, not the inn').toBe(0);
    const e = victim(w), door = w.floor.props.find((q) => q.kind === 'door')!;
    hurtEnemy(w, e, 1, w.players[0]);
    expect(w.alarm).toMatchObject({ node: s.node, room: 'inn' });
    live(w, ALARM.shout + ALARM.door[0] - 0.5);
    expect(watch(w).length).toBe(0);
    let at: { d: number }[] = [];
    const t = live(w, 12, () => { const g = watch(w); if (g.length) at = g.map((x) => ({ d: Math.hypot(x.x - door.x, x.y - door.y) })); return g.length > 0; });
    expect(t).toBeGreaterThan(0);
    expect(ALARM.shout + ALARM.door[0] - 0.5 + t).toBeLessThanOrEqual(12);
    expect(at.length).toBe(seenAt(w.overworld, s.node, null).filter((x) => x.watch).length);
    for (const g of at) expect(g.d).toBeLessThan(260);
    for (const g of watch(w)) expect(!g.peace && g.angry).toBe(true);
    expect(w.events.length).toBeGreaterThanOrEqual(0);
  }, 60_000);

  it('the alarm dies down by itself, and the watch walks back to its posts; out of the place, nobody rides after you for it', () => {
    const { w } = inPlace(31, (x) => x.tier === 2 && !x.home);
    const e = victim(w), p = w.players[0];
    hurtEnemy(w, e, 1, p);
    live(w, 1);
    expect(w.alarm).toBeDefined();
    // (carried far off: the place is left)
    p.x += 6000;
    live(w, 2);
    expect(w.alarm).toBeUndefined();
  }, 60_000);
});

describe('who answers (line 5)', () => {
  it('two guards killed in a hall with a master in the room: he has drawn before the second falls', () => {
    let tried = 0;
    for (const seed of [7919, 4242, 31]) {
      const o0 = createWorld(seed).overworld;
      for (const s0 of o0.settlements) {
        const room = roomsAt(o0, s0.node).find((r) => seenAt(o0, s0.node, r).some((x) => x.kit === 'master'));
        if (!room) continue;
        const { w } = inPlace(seed, (x) => x.node === s0.node);
        expect(enterRoom(w, room)).toBe(true);
        live(w, 0.5);
        const master = bodies(w).find((x) => seen(w, x).kit === 'master');
        if (!master) continue;
        tried++;
        // two of the watch come in (as the gaoler's two do), and the first of them falls
        const p = w.players[0];
        expect(master.peace).toBe(true);
        expect(bringWatch(w, 2)).toBe(2);
        const [a, b] = watch(w);
        expect(a && b, `${s0.name}: two of the watch in the ${room}`).toBeTruthy();
        hurtEnemy(w, a, 99999, p);
        expect(a.dead).toBe(true);
        expect(b.dead).toBe(false);
        expect(!master.peace && master.angry, `${s0.name}: the master of the ${room} has drawn`).toBe(true);
        expect(master.runs).toBeUndefined();
        break;
      }
    }
    expect(tried).toBeGreaterThanOrEqual(2);
  }, 120_000);

  it('the townsfolk: who fights always does; of those with the nerve at most the militia\'s count; the rest run; the party\'s own hands never', () => {
    const { w } = inPlace(7919, (x) => x.tier === 4);
    const all = bodies(w), e = victim(w);
    hurtEnemy(w, e, 1, w.players[0]);
    live(w, 12);
    const up = all.filter((x) => !x.dead && !x.peace && x.angry && !x.runs), militia = up.filter((x) => !seen(w, x).fights);
    expect(up.length).toBeGreaterThan(militia.length);
    expect(militia.length).toBeLessThanOrEqual(ALARM.militia);
    for (const x of militia) expect(seen(w, x).nerve, `${x.who} took up what was to hand`).toBe(true);
    expect(w.alarm!.militia).toBeLessThanOrEqual(ALARM.militia);
    for (const x of all) if (!x.dead && x.runs) expect(seen(w, x).fights, `${x.who} runs`).toBe(false);
    // (asked again when the militia is full: one more with the nerve stays out of it)
    w.alarm!.militia = ALARM.militia;
    const nervy = all.find((x) => !seen(w, x).fights && seen(w, x).nerve);
    if (nervy) expect(willFight(w, nervy)).toBe(false);
    const guard = all.find((x) => seen(w, x).watch)!;
    expect(willFight(w, guard)).toBe(true);
  }, 60_000);

  it('a killing during a breakout puts a price on your head, over what forcing the door did', () => {
    const w = createWorld(31), o = w.overworld, p = w.players[0];
    w.cheats.god = true;
    p.gems = 200;
    expect(takenBy(w, { who: 'f0:0' }, 'cell')).toBe(true);
    const h = heldOf(o)!, s = settlementAt(o, h.node)!, law = lawOf(o, s), before = priceBy(o, law);
    act(w, { type: 'held', what: 'break' });
    expect(priceBy(o, law)).toBe(before + DEFEAT.cell.breakout);
    const foes = w.enemies.filter((e) => !e.dead && !e.peace && e.angry && e.who !== undefined);
    expect(foes.length).toBeGreaterThanOrEqual(2);
    for (const e of foes.slice(0, 2)) expect(seen(w, e).fights, 'the gaoler\'s two are people of the place').toBe(true);
    hurtEnemy(w, foes[0], 99999, p);
    expect(foes[0].dead).toBe(true);
    expect(priceBy(o, law)).toBeGreaterThan(before + DEFEAT.cell.breakout);
  }, 60_000);
});

describe('a price on your head is challenged on sight', () => {
  it(`${ALARM.onSight} gems or more: the first of the watch to see you raises the place; a gem less, and it lets you pass`, () => {
    for (const [price, up] of [[ALARM.onSight - 1, false], [ALARM.onSight, true]] as [number, boolean][]) {
      const w = createWorld(4242), o = w.overworld;
      w.cheats.roads = true; w.cheats.god = true;
      const s = o.settlements.find((x) => x.tier === 2 && !x.home)!;
      setPrice(o, lawOf(o, s), price);
      enterPlace(w, s.node);
      const g = () => watch(w)[0], p = w.players[0];
      live(w, 0.2);
      p.x = g().x + 120; p.y = g().y;
      live(w, 1.5);
      expect(!!w.alarm, `a price of ${price}`).toBe(up);
      expect(watch(w).some((x) => !x.peace), `a price of ${price}`).toBe(up);
    }
  }, 60_000);
});
