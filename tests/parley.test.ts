// WORDS IN A FIGHT (Phase 4 of the overworld, piece 6; src/sim/parley.ts). What is held here: V speaks only to people
// who fight you, within reach, once a party; the world stands still while the strip is up; every hint is a term the
// sum weighed; a leader with half his side down calls the halt himself, once, and what he offers follows his temper;
// a band that yields throws down gems that were really in its chest (none are made) and does not turn on you again;
// mercy with enough behind it brings one of them into your household; a toll can be faced down; the same world gives
// the same answer.

import { describe, expect, it } from 'vitest';
import { PARLEY } from '../src/data/parley';
import { TILE } from '../src/data/balance';
import { spawnEnemy } from '../src/sim/enemies';
import { handsOf } from '../src/sim/hire';
import { roadsOf, settlementAt, towerOf } from '../src/sim/overworld';
import { callOut, faceDown, parleyRows, speakerOf, voiceTo, weigh } from '../src/sim/parley';
import { sendParty } from '../src/sim/parties';
import { drawSteel, musterOf, partyOf, peopleOf } from '../src/sim/roads';
import { pillarsOf } from '../src/sim/pillars';
import type { Muster, World } from '../src/sim/types';
import { act, emptyRoads, run, standOnRoad, strike } from './helpers';

const P = (id: number) => ({ kind: 'place' as const, id });
/** A band of a camp with 200 gems in its chest, set down round the party on its road; steel drawn if asked. */
function band(seed = 7919, guards = 12, steel = true, presence = 2): { w: World; m: Muster; camp: number; a: number } {
  const { w, o } = emptyRoads(seed);
  const wild = o.nodes.find((n) => !settlementAt(o, n.id) && n.id !== towerOf(o) && roadsOf(o, n.id).some((r) => settlementAt(o, r.to)))!;
  const a = roadsOf(o, wild.id).find((r) => settlementAt(o, r.to))!.to;
  wild.camp = { size: 48, since: o.day - 400, watch: a, chest: [0, 0, 0, 0, 200] } as never;
  const b = sendParty(o, 'band', P(wild.id), [wild.id, a], o.day - 1, P(a), guards, { days: 30 })!;
  w.run.pillars = { per: 2, pre: presence, perMarks: 0, preMarks: 0 };
  standOnRoad(w, a, wild.id);
  run(w, {}, 4);
  const m = musterOf(w, b.id)!;
  expect(m).toBeDefined();
  if (steel) drawSteel(w, m);
  near(w, m);
  return { w, m, camp: wild.id, a };
}
/** The first player stands beside the one who speaks for them. */
function near(w: World, m: Muster): void { const e = speakerOf(w, m)!; w.players[0].x = e.x - 40; w.players[0].y = e.y; }
const me = (w: World) => w.players[0];

describe('words in a fight', () => {
  it('V speaks to the one who speaks for those who fight you, within reach, and once; never to a beast, never at peace', () => {
    const { w, m } = band(7919, 12, false);
    expect(voiceTo(w, me(w))).toBeNull(); // (no steel is drawn)
    drawSteel(w, m);
    const e = speakerOf(w, m)!;
    expect(e.slot).toBe(0);
    me(w).x = e.x - (PARLEY.reach + 3) * TILE;
    expect(voiceTo(w, me(w))).toBeNull(); // (out of reach)
    near(w, m);
    const beast = spawnEnemy(w, 'imp', me(w).x + 20, me(w).y, 1);
    beast.angry = true;
    expect(voiceTo(w, me(w))).toBe(e); // (the beast beside you is never the one)
    act(w, { type: 'voice' });
    expect(w.parley).toMatchObject({ mode: 'you', party: m.party, foe: e.id });
    expect(me(w).menu).toMatchObject({ kind: 'parley' });
    expect(parleyRows(w, me(w)).map((r) => r.id)).toEqual(['taunt', 'mercy', 'surrender', 'strike']);
    // THE WORLD STANDS STILL
    const day = w.overworld.day, at = peopleOf(w, m).map((x) => [x.x, x.y]), t = w.floor.time;
    run(w, { moveX: 1 }, 40);
    expect(w.overworld.day).toBe(day);
    expect(w.floor.time).toBe(t);
    expect(peopleOf(w, m).map((x) => [x.x, x.y])).toEqual(at);
    // every hint names only what the sum weighed
    for (const r of parleyRows(w, me(w)).slice(0, 3)) expect(r.hint).toMatch(/^(It should work|It could go either way|He will not have it)(: |\.)/);
    for (const what of ['taunt', 'mercy', 'surrender', 'face'] as const) { const x = weigh(w, me(w), e, what); for (const s of [x.for, x.against]) expect(['', 'your Presence', 'he is hurt', 'he is unhurt', 'you are the stronger', 'he is the stronger', 'you are his match', 'the fear of you', 'he is bold', 'he is not bold', 'none of his are down'].includes(s) || /of his \d+ are down$/.test(s)).toBe(true); }
    act(w, { type: 'parley', id: 'strike' });
    expect(w.parley!.said).toBeDefined();
    run(w, {}, 60);
    expect(w.parley).toBeUndefined();
    expect(me(w).menu).toBeNull();
    expect(m.peace).toBe(false); // (words ended nothing)
    expect(voiceTo(w, me(w))).toBeNull(); // (once a party)
    expect(callOut(w, me(w))).toBe(false);
  });

  it('half his side down: the leader calls the halt himself, once; a band offers its purse, and the gems are the chest\'s own', () => {
    const { w, m, camp } = band();
    const o = w.overworld, chest = o.nodes[camp].camp!.chest!;
    const all = peopleOf(w, m).sort((a, b) => (b.slot ?? 0) - (a.slot ?? 0));
    for (const e of all.slice(0, Math.ceil(m.stood / 2))) strike(w, e);
    near(w, m);
    const gems = me(w).gems, held = chest[4];
    run(w);
    expect(w.parley).toMatchObject({ mode: 'halt', offer: 'purse' });
    expect(parleyRows(w, me(w)).map((r) => r.id)).toEqual(['accept', 'strike']);
    act(w, { type: 'parley', id: 'accept' });
    const got = me(w).gems - gems;
    expect(got).toBe(Math.floor(held * PARLEY.surrender.purse));
    expect(chest[4]).toBe(held - got); // (no gem is made)
    expect(m.peace).toBe(true);
    expect(m.paid).toBe(true);
    run(w, {}, 240);
    expect(w.parley).toBeUndefined();
    expect(m.peace).toBe(true); // (they see you still, and do not turn on you again)
    // ...and the halt is called once: steel drawn again by your own hand, nobody calls it
    strike(w, peopleOf(w, m)[1] ?? peopleOf(w, m)[0]);
    near(w, m);
    run(w, {}, 5);
    expect(w.parley).toBeUndefined();
  });

  it('mercy with enough behind it: they go, your Presence is marked, and one of them walks with you', () => {
    const { w, m } = band(7919, 12, true, 9);
    const all = peopleOf(w, m).sort((a, b) => (b.slot ?? 0) - (a.slot ?? 0));
    for (const e of all.slice(0, Math.ceil(m.stood / 2))) strike(w, e);
    for (const e of peopleOf(w, m)) e.level = me(w).level; // (your match, not six levels your better)
    near(w, m);
    expect(callOut(w, me(w))).toBe(true);
    expect(weigh(w, me(w), speakerOf(w, m)!, 'mercy').sum).toBeGreaterThanOrEqual(PARLEY.mercy.recruit);
    act(w, { type: 'parley', id: 'mercy' });
    expect(w.parley!.said).toMatchObject({ ok: true });
    expect(m.peace).toBe(true);
    const hands = handsOf(w.overworld);
    expect(hands).toHaveLength(1);
    expect(hands[0]).toMatchObject({ job: 'fighter', with: 1 });
    expect(w.run.pillars!.preMarks + w.run.pillars!.pre).toBeGreaterThan(9);
    // (and a second mercy cannot fill the household: one follows at Presence under four... this one is at nine, so two)
    run(w, {}, 200);
    expect(w.parley).toBeUndefined();
  });

  it('a thing said to the unbroken and bold by nobody in particular does not work; and the same world answers the same', () => {
    const said = (): boolean => {
      const { w, m } = band(4242, 12, true, 0);
      near(w, m);
      callOut(w, me(w));
      expect(weigh(w, me(w), speakerOf(w, m)!, 'surrender').sum).toBeLessThan(PARLEY.pass - PARLEY.dice);
      act(w, { type: 'parley', id: 'surrender' });
      expect(w.parley!.said).toMatchObject({ ok: false });
      expect(m.peace).toBe(false);
      act(w, { type: 'parley', id: 'taunt' }); // (one answer a strip)
      run(w, {}, 200);
      const { w: w2, m: m2 } = band(4242, 12, true, 2);
      near(w2, m2);
      callOut(w2, me(w2));
      act(w2, { type: 'parley', id: 'taunt' });
      return w2.parley!.said!.ok;
    };
    expect(said()).toBe(said());
  });

  it('asked for a toll: faced down by one they fear to cross, they stand aside unpaid; by a nobody, steel is drawn', () => {
    const strong = band(7919, 12, false, 9), m = strong.m, w = strong.w;
    m.out = true; m.ask = 'toll'; m.asked = true; m.paid = false;
    const gems = me(w).gems;
    faceDown(w, me(w), m);
    expect(m.paid).toBe(true);
    expect(m.peace).toBe(true);
    expect(me(w).gems).toBe(gems);
    // (the audit: the band remembers it as a toll paid, so it does not step out again to be faced down again; and
    // one party's words give one mark of Presence a day, however often it is met)
    expect(partyOf(w.overworld, m.party)!.paid).toBeCloseTo(w.overworld.day, 1);
    const marks = pillarsOf(w.run).preMarks;
    m.out = true; m.ask = 'toll'; m.asked = true; m.paid = false;
    faceDown(w, me(w), m);
    expect(pillarsOf(w.run).preMarks).toBe(marks);
    const weak = band(7919, 12, false, 0), m2 = weak.m;
    m2.out = true; m2.ask = 'toll'; m2.asked = true; m2.paid = false;
    for (const e of peopleOf(weak.w, m2)) e.level = me(weak.w).level + 8;
    faceDown(weak.w, me(weak.w), m2);
    expect(m2.peace).toBe(false);
  });
});
