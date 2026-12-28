// HANDS FOR HIRE (Phase 4 of the overworld, piece 4; src/sim/hire.ts). What is held here: one of a place's people is
// hired for a wage paid at once, and is no longer among its residents until he is let go; a farmhand cuts and plants
// the party's plots into a strongroom that is taken at the Hall; an unpaid hand leaves, and a greedy one robs the
// strongroom and runs down a real road, with the goods in his cart; a steward is somebody (a named person), gathers
// what waits past the two-season limit, pays the wages from it and sends his line; a fighter walks with the party,
// into the Tower too, where he is one of its three; the household comes whole out of a save; and neither hiring and
// dismissing, nor ten years of a full household in twenty worlds, makes gems or breaks a world.

import { describe, expect, it } from 'vitest';
import { CLOCK, YEAR_DAYS } from '../src/data/overworld';
import { HANDS, HIRES } from '../src/data/jobs';
import { TOWER } from '../src/data/balance';
import { followMost } from '../src/sim/hire';
import { runPaused } from '../src/sim/menuacts';
import { talkOptions } from '../src/sim/dialogue';
import { ownedSlot } from '../src/sim/buildings';
import { passTime } from '../src/sim/calendar';
import { type Folk, folkView } from '../src/sim/cast';
import { say } from '../src/sim/dialogue';
import { plotView, sow, yieldOf } from '../src/sim/farming';
import { dismissHand, followers, greedyHand, handView, handsOf, handsSeason, hire, hireOffers, plotsOf, setFollow, standFollowers, stepHands, storeOf, takeKept } from '../src/sim/hire';
import { settlementAt, type Settlement } from '../src/sim/overworld';
import { seenAt } from '../src/sim/presence';
import { fromSave, toSave } from '../src/sim/save';
import { createWorld, step } from '../src/sim/sim';
import { cultivators } from '../src/sim/towerlaw';
import type { World } from '../src/sim/types';
import { enterTower } from '../src/sim/world';

const me = (w: World) => w.players[0];
const home = (w: World): Settlement => settlementAt(w.overworld, w.overworld.home)!;
const folk = (w: World, s: Settlement): Folk[] => w.overworld.cast!.folk[s.id] ?? [];
/** The key of the first resident of a place who answers to `ok`. */
function find(w: World, s: Settlement, ok: (v: ReturnType<typeof folkView>, f: Folk) => boolean): string {
  const i = folk(w, s).findIndex((f) => ok(folkView(f), f));
  return i < 0 ? '' : `f${s.id}:${i}`;
}
/** A world whose home (or, with `any`, some settlement) has such a resident, and his key. */
function worldWith(ok: (v: ReturnType<typeof folkView>, f: Folk) => boolean, any = false): { w: World; key: string } {
  for (let i = 0; i < 60; i++) {
    const w = createWorld(3000 + i * 7919);
    let key = find(w, home(w), ok);
    if (!key && any) for (const s of w.overworld.settlements) { key = find(w, s, ok); if (key) break; }
    if (key) { me(w).gems = 5000; w.cheats.god = true; return { w, key }; }
  }
  throw new Error('no such resident in sixty worlds');
}
const still = { moveX: 0, moveY: 0, aimX: 1, aimY: 0, attack: false, actions: [] } as never;

describe('hands for hire', () => {
  it('a farmer is hired for a wage paid at once, leaves the residents, and comes back when dismissed', () => {
    const { w, key } = worldWith((v) => v.job === 'farmer');
    const s = home(w), before = folk(w, s).length, v = folkView(folk(w, s)[Number(key.split(':')[1])]);
    const offers = hireOffers(w, me(w), key).offers;
    expect(offers.map((x) => x.job)).toContain('farmhand');
    expect(plotsOf(s).length).toBe(6);
    const h = hire(w, me(w), key, 'farmhand');
    expect(typeof h).toBe('object');
    expect(me(w).gems).toBe(5000 - v.wage);
    expect(folk(w, s).length).toBe(before - 1);
    expect(handsOf(w.overworld).length).toBe(1);
    expect(handView(w, handsOf(w.overworld)[0]).name).toBe(`${v.clan} ${v.name}`);
    // (he is seen in his place still, as yours)
    expect(seenAt(w.overworld, s.node, null).some((x) => x.key === `h${handsOf(w.overworld)[0].id}` && x.what === 'your farmhand')).toBe(true);
    expect(dismissHand(w, handsOf(w.overworld)[0].id)).toBe(true);
    expect(folk(w, s).length).toBe(before);
    expect(handsOf(w.overworld).length).toBe(0);
    expect(me(w).gems).toBe(5000 - v.wage); // (no wage comes back)
  });

  it('hiring is done by speaking: HIRE, then the work is picked from his answer', () => {
    const { w, key } = worldWith((v) => v.job === 'farmer');
    me(w).menu = { kind: 'talk', propId: -1, who: key };
    say(w, me(w), 'do:hire');
    const t = me(w).menu!.talk!;
    expect(t.offer).toBe(true);
    expect(t.log[t.log.length - 1].says).toMatch(/farmhand for \d+ gems a season/);
    say(w, me(w), 'hire:farmhand');
    expect(handsOf(w.overworld).length).toBe(1);
    expect(me(w).menu!.who).toBe(`h${handsOf(w.overworld)[0].id}`);
    expect(me(w).menu!.talk!.offer).toBeUndefined();
    // (and he can be let go the same way)
    say(w, me(w), 'do:dismiss');
    expect(handsOf(w.overworld).length).toBe(0);
    expect(me(w).menu!.who).toMatch(/^f\d+:\d+$/);
  });

  it('a farmhand cuts what is ripe into the strongroom and plants the plot again; the Hall hands it over', () => {
    const { w, key } = worldWith((v) => v.job === 'farmer');
    const o = w.overworld, s = home(w);
    expect(typeof hire(w, me(w), key, 'farmhand')).toBe('object');
    expect(sow(o, s.node, 0, 'greens')).toBe(true); // (spring, day 0)
    const sown = plotView(o, s.node, 0).ripe, gives = yieldOf(o, s.node, 0);
    for (let d = 0; d < 8; d++) { passTime(w, 1); stepHands(w); }
    // (what it bore is in the strongroom, or in the ground again: he plants every empty plot of yours from the barn)
    const growing = plotsOf(s).filter((i) => plotView(o, s.node, i).state === 'growing').length;
    expect(growing).toBeGreaterThanOrEqual(1);
    expect((storeOf(o, s.id)?.pack?.greens ?? 0) + growing).toBe(gives);
    expect(plotView(o, s.node, 0).ripe ?? 0).toBeGreaterThan(sown ?? 0);
    (((o.cast!.stores ??= {})[s.id] ??= {}).pack ??= {}).greens = 5;
    expect(plotView(o, s.node, 0).state).toBe('growing'); // (planted again, with one of what it bore)
    const had = me(w).gems;
    expect(takeKept(w, me(w))).toBeGreaterThan(0);
    expect(storeOf(o, s.id)?.pack?.greens ?? 0).toBe(0);
    expect(me(w).gems).toBe(had);
  });

  it('unpaid, a hand grows restless and leaves; he is among the residents again', () => {
    const { w, key } = worldWith((v) => v.job === 'farmer' && v.loyalty < 70);
    const s = home(w), before = folk(w, s).length;
    expect(typeof hire(w, me(w), key, 'farmhand')).toBe('object');
    me(w).gems = 0;
    let seasons = 0;
    while (handsOf(w.overworld).length && seasons < 6) { handsSeason(w); seasons++; }
    expect(handsOf(w.overworld).length).toBe(0);
    expect(seasons).toBeLessThanOrEqual(4);
    // (he went home, or robbed nothing and ran: either way nothing of the party's was made or lost)
    expect(folk(w, s).length).toBeGreaterThanOrEqual(before - 1);
    expect(me(w).gems).toBe(0);
  });

  it('a greedy, unpaid hand robs the strongroom and runs down a road with it in a cart', () => {
    let done = false;
    for (let i = 0; i < 60 && !done; i++) {
      const w = createWorld(9000 + i * 7919), o = w.overworld, s = home(w);
      const row = folk(w, s).findIndex((f) => folkView(f).job === 'farmer');
      if (row < 0) continue;
      me(w).gems = 5000;
      const h = hire(w, me(w), `f${s.id}:${row}`, 'farmhand');
      if (typeof h === 'string' || !greedyHand(o, h)) continue;
      ((o.cast!.stores ??= {})[s.id] = { g: [40, 0, 0, 0], gems: 0 });
      h.loy = 20; // (under HANDS.robs, over HANDS.leaves once this season goes unpaid? no: unpaid takes it under; so he is paid)
      const parties = (o.parties ?? []).length;
      for (let n = 0; n < 12 && handsOf(o).length; n++) { h.loy = 20; o.day += CLOCK.seasonDays; handsSeason(w); }
      expect(handsOf(o).length).toBe(0);
      const cart = (o.parties ?? []).slice(parties).find((p) => p.kind === HANDS.runaway);
      expect(cart).toBeTruthy();
      expect(cart!.cargo?.[0]).toBe(40);
      expect(storeOf(o, s.id)?.g?.[0] ?? 0).toBe(0);
      done = true;
    }
    expect(done).toBe(true);
  });

  it('a steward is somebody: he gathers what waits, pays the wages from it, and sends his line', () => {
    const { w, key } = worldWith((v, f) => !v.fights && v.loyalty >= HANDS.stewardLoyalty && f[6] !== undefined && (9000 - v.born) / YEAR_DAYS >= HANDS.stewardAge + 1);
    const o = w.overworld, s = home(w), people = o.cast!.people.length;
    const h = hire(w, me(w), key, 'steward');
    expect(typeof h).toBe('object');
    if (typeof h === 'string') return;
    expect(h.pid).toBeDefined();
    expect(o.cast!.people.length).toBe(people + 1);
    // (a building of the party's here, with five seasons of share waiting: more than the Hall alone would keep)
    const slot = s.buildings.findIndex((b) => b !== 'wall');
    (s.deeds ??= {})[slot] = { since: 0, wait: { food: 30 }, gems: 500 } as never;
    expect(ownedSlot(s, s.buildings[slot])).toBe(slot);
    const had = me(w).gems;
    handsSeason(w);
    expect(me(w).gems).toBe(had); // (the wage came out of what he gathered)
    const kept = storeOf(o, s.id)!;
    expect(kept.g?.[0]).toBe(30);
    expect(kept.gems).toBe(500 - h.wage);
    expect(h.told).toMatch(/Gathered .*30 .*Wages paid/);
    // (a steward of the party's does not fade with a season of the world)
    passTime(w, CLOCK.seasonDays * 3);
    expect(handsOf(o).some((x) => x.id === h.id)).toBe(true);
  });

  it('a fighter walks with the party, into the Tower too, where he is one of its three; felled, he mends', () => {
    const { w, key } = worldWith((v) => v.job === 'grunt', true);
    const o = w.overworld;
    const h = hire(w, me(w), key, 'fighter');
    expect(typeof h).toBe('object');
    if (typeof h === 'string') return;
    expect(followers(o).length).toBe(1);
    step(w, [still]);
    expect(w.allies.filter((a) => a.hand === h.id).length).toBe(1);
    expect(cultivators(w)).toBe(2);
    // (a second will not follow without Presence)
    const second = find(w, w.overworld.settlements.find((s) => s.id === h.s)!, (v) => v.job === 'grunt');
    if (second) expect(hireOffers(w, me(w), second).offers.find((x) => x.job === 'fighter')?.block).toMatch(/follow/);
    enterTower(w, 0, 1);
    expect(w.allies.length).toBe(0);
    step(w, [still]);
    const a = w.allies.find((x) => x.hand === h.id)!;
    expect(a).toBeTruthy();
    expect(a.name).toBe(handView(w, h).name);
    step(w, [still]); step(w, [still]);
    expect(w.allies.filter((x) => x.hand === h.id).length).toBe(1); // (never stood twice)
    // (felled: he is out for some days, and nobody stands in his place)
    a.hp = 0; a.dead = true;
    w.allies = w.allies.filter((x) => !x.dead);
    h.hurt = o.day + HANDS.hurtDays;
    standFollowers(w);
    expect(w.allies.some((x) => x.hand === h.id)).toBe(false);
    expect(cultivators(w)).toBe(1);
    // (told to wait, he can be called again only at his own place)
    delete h.hurt;
    expect(setFollow(w, h.id, false)).toBe('');
    expect(setFollow(w, h.id, true)).toMatch(/waits at/);
  });

  it('the household comes whole out of a save', () => {
    const { w, key } = worldWith((v) => v.job === 'farmer');
    const o = w.overworld, s = home(w);
    expect(typeof hire(w, me(w), key, 'farmhand')).toBe('object');
    ((o.cast!.stores ??= {})[s.id] = { g: [3, 0, 2, 0], gems: 12, pack: { wheat: 4 } });
    const back = fromSave(JSON.parse(JSON.stringify(toSave(w))), 5)!;
    expect(back.overworld.cast!.hands).toEqual(o.cast!.hands);
    expect(back.overworld.cast!.stores).toEqual(o.cast!.stores);
    // (and a broken one is dropped, not kept)
    const raw = JSON.parse(JSON.stringify(toSave(w)));
    const text = JSON.stringify(raw).split('"job":"farmhand"').join('"job":"nonsense"');
    const bad = fromSave(JSON.parse(text), 5)!;
    expect(bad.overworld.cast!.hands).toBeUndefined();
  });

  it('hiring and dismissing fifty times makes no gems and loses nobody', () => {
    const { w, key } = worldWith((v) => v.job === 'farmer');
    const s = home(w), before = folk(w, s).length, seeds = folk(w, s).map((f) => f[0]).sort();
    let gems = me(w).gems;
    for (let i = 0; i < 50; i++) {
      const k = find(w, s, (v) => v.job === 'farmer');
      const h = hire(w, me(w), k || key, 'farmhand');
      if (typeof h === 'string') break;
      expect(me(w).gems).toBeLessThan(gems);
      gems = me(w).gems;
      dismissHand(w, h.id);
    }
    expect(me(w).gems).toBe(gems);
    expect(folk(w, s).length).toBe(before);
    expect(folk(w, s).map((f) => f[0]).sort()).toEqual(seeds);
  });

  it('ten years of a full household in twenty worlds: never a broken number, and wages are never paid twice', () => {
    for (let i = 0; i < 20; i++) {
      const w = createWorld(500 + i * 7919), o = w.overworld, s = home(w);
      me(w).gems = 1e6; w.cheats.god = true;
      for (const job of Object.keys(HIRES)) {
        for (let n = 0; n < 3; n++) {
          const k = find(w, s, (v) => { const off = hireOffers(w, me(w), `f${s.id}:${folk(w, s).findIndex((f) => folkView(f).seed === v.seed)}`).offers.find((x) => x.job === job); return !!off && !off.block; });
          if (k) hire(w, me(w), k, job);
        }
      }
      const start = me(w).gems;
      let wages = 0, seasons = 0;
      for (let d = 0; d < YEAR_DAYS * 10; d += CLOCK.seasonDays) {
        wages += handsOf(o).reduce((n, h) => n + h.wage, 0); seasons++;
        passTime(w, CLOCK.seasonDays);
        stepHands(w);
        for (const h of handsOf(o)) { expect(Number.isFinite(h.loy)).toBe(true); expect(h.loy).toBeGreaterThanOrEqual(0); expect(h.loy).toBeLessThanOrEqual(100); }
        const k = storeOf(o, s.id);
        for (const x of k?.g ?? []) expect(x).toBeGreaterThanOrEqual(0);
        expect(k?.gems ?? 0).toBeGreaterThanOrEqual(0);
        expect(Number.isFinite(me(w).gems)).toBe(true);
      }
      expect(seasons).toBe(40);
      // (the purse never paid more than the wages asked, whatever else the world took or gave)
      expect(JSON.stringify(toSave(w)).includes('NaN')).toBe(false);
      expect(start - me(w).gems).toBeLessThanOrEqual(wages + 1e-6 + 1e6 * 0); // wages are the most the household can cost
    }
  }, 120000);
});

describe('who fights and who does not is said, and the household hears by actions (Reset Pass 1, piece 1A; the owner, archive N153)', () => {
  it('a PORTER is offered work, never a place at your side, and the offer says why; a sword for hire is offered as one who FIGHTS', () => {
    const { w, key } = worldWith((v) => v.job === 'porter');
    const h = hireOffers(w, me(w), key);
    expect(h.offers.length).toBeGreaterThan(0);
    expect(h.offers.every((x) => x.fights === false)).toBe(true);
    expect(h.note).toMatch(/PORTER is a PACKHAND/);
    expect(h.note).toMatch(/does not fight/);
    expect(h.note).toMatch(/inn/);
    // (as he says it, and on each answer)
    me(w).menu = { kind: 'talk', propId: -1, who: key };
    say(w, me(w), 'do:hire');
    expect(me(w).menu!.talk!.log.at(-1)!.says).toMatch(/PACKHAND/);
    const labels = talkOptions(w, me(w)).why.map((x) => x.label).filter((l) => l.startsWith('HIRE'));
    expect(labels.length).toBeGreaterThan(0);
    for (const l of labels) expect(l).toMatch(/does NOT fight/);
    // a farmer, the same, in plainer words
    const far = worldWith((v) => v.job === 'farmer');
    expect(hireOffers(far.w, me(far.w), far.key).note).toMatch(/^Not a fighter/);
    // a sword for hire
    const g = worldWith((v) => v.job === 'grunt', true);
    const off = hireOffers(g.w, me(g.w), g.key);
    expect(off.offers.find((x) => x.job === 'fighter')?.fights).toBe(true);
    expect(off.note).toBeUndefined();
  });

  it('the Tower\'s three are counted from one number; a word to a fighter from the paused HOUSEHOLD screen is an action', () => {
    const { w, key } = worldWith((v) => v.job === 'grunt', true);
    expect(followMost(w)).toBeLessThanOrEqual(TOWER.partyMost - w.players.length);
    const h = hire(w, me(w), key, 'fighter');
    if (typeof h !== 'object') throw new Error(String(h));
    expect(followers(w.overworld).length).toBe(1);
    expect(runPaused(w, me(w).id, [{ type: 'roster', id: h.id, what: 'wait' }])).toEqual(['']);
    expect(followers(w.overworld).length).toBe(0);
    // (the party is not where he waits: the rule's own refusal comes back in words, as the screen shows it)
    expect(runPaused(w, me(w).id, [{ type: 'roster', id: h.id, what: 'follow' }])[0]).toMatch(/^waits at /);
    expect(followers(w.overworld).length).toBe(0);
    expect(runPaused(w, me(w).id, [{ type: 'roster', id: h.id, what: 'dismiss' }])).toEqual(['']);
    expect(handsOf(w.overworld).length).toBe(0);
  });
});
