// HANDS AND EYES (Reset Pass 1, piece 1A: docs/ACT1_RESET_PLAN.md, lines 9, 11 and 12; src/sim/reach.ts, peak.ts,
// menuacts.ts, src/game/safe.ts, src/game/tags.ts). What is held here: in a settlement the weapon is put up, and a
// thousand clicks across a town strike nobody; a click on a person opens talk, and a click on a thing uses it,
// within reach only; H draws and puts up; a hostile in sight draws it for you; the open land and the Tower put
// nothing up. A landmark has a page, and at a sacred peak you may sit, once a day. What a paused screen asks for
// arrives as an action. In every room the view keeps you clear of the HUD's bands. A crowd's name-tags never overlap.

import { describe, expect, it } from 'vitest';
import { PLAYER, REACH, TILE } from '../src/data/balance';
import { BROKEN } from '../src/data/defeat';
import { ROOMS } from '../src/data/rooms';
import { HUD_SAFE, onScreen, roomAxis } from '../src/game/safe';
import { TAGS, layTags, tagBox, type Tag } from '../src/game/tags';
import { brokenLeft, isBroken } from '../src/sim/broken';
import { spawnEnemy } from '../src/sim/enemies';
import { PAUSED_ACTIONS, runPaused } from '../src/sim/menuacts';
import { type Settlement } from '../src/sim/overworld';
import { isMark, markView, sitBlock } from '../src/sim/peak';
import { bodies } from '../src/sim/presence';
import { clickTarget, eTarget, fightOn, peaceGround } from '../src/sim/reach';
import { Rng } from '../src/sim/rng';
import { roomsAt } from '../src/sim/rooms';
import { createWorld, enterTower } from '../src/sim/sim';
import type { Gear, World } from '../src/sim/types';
import { enterPlace } from '../src/sim/world';
import { act, alone, goFar, run } from './helpers';

const me = (w: World) => w.players[0];
/** A town (it keeps an inn) that is not the home, the party standing in it on a clear day. */
function inTown(seed = 7919): { w: World; s: Settlement } {
  const w = createWorld(seed), o = w.overworld;
  w.cheats.roads = true;
  const s = o.settlements.filter((x) => !x.home && x.hall && roomsAt(o, x.node).includes('inn')).sort((a, b) => b.people - a.people)[0];
  enterPlace(w, s.node);
  run(w);
  return { w, s };
}
const shots = (w: World): number => w.projectiles.filter((q) => q.fromPlayer).length;

describe('the weapon is put up in a settlement (line 9)', () => {
  it('at home it is put up: a held fire, a kick and a skill do nothing; H draws it, and H puts it up again', () => {
    const w = alone(createWorld(7919)), p = me(w); // (its streets empty: a shot that found somebody would be a fight)
    run(w);
    expect(peaceGround(w)).toMatch(/^p\d+$/);
    expect(p.sheathed).toBe(true);
    const strain = p.strain;
    run(w, { fire: true, kick: true, skill: 1, aimX: p.x + 100, aimY: p.y }, 40);
    expect(shots(w)).toBe(0);
    expect(p.strain).toBe(strain);
    expect(w.events.some((e) => e.type === 'swing' || e.type === 'shot')).toBe(false);
    act(w, { type: 'steel' });
    expect(p.sheathed).toBeUndefined();
    run(w, { fire: true, aimX: p.x + 100, aimY: p.y }, 3);
    expect(shots(w) > 0 || p.strain > strain || w.events.some((e) => e.type === 'swing')).toBe(true);
    w.projectiles = [];
    act(w, { type: 'steel' });
    expect(p.sheathed).toBe(true);
    run(w, { fire: true, aimX: p.x + 100, aimY: p.y }, 10);
    expect(shots(w)).toBe(0);
  });

  it('a hostile within sight draws it for you, and with steel drawn on you it is not put up', () => {
    const w = createWorld(7919), p = me(w);
    run(w);
    expect(p.sheathed).toBe(true);
    expect(fightOn(w, p)).toBe(false);
    const e = spawnEnemy(w, 'imp', p.x + 120, p.y, 1);
    e.stunT = 99;
    run(w);
    expect(p.sheathed).toBeUndefined();
    act(w, { type: 'steel' }); // (nobody puts a weapon up with steel drawn on him)
    expect(p.sheathed).toBeUndefined();
    // (somebody at peace, or one who runs, is no threat)
    e.peace = true;
    act(w, { type: 'steel' });
    expect(p.sheathed).toBe(true);
  });

  it('the open land and the Tower put nothing up; stepping back onto a settlement does', () => {
    const w = createWorld(7919), p = me(w);
    run(w);
    expect(p.sheathed).toBe(true);
    goFar(w);
    expect(w.loc.kind).toBe('land');
    expect(peaceGround(w)).toBe('');
    expect(p.sheathed).toBeUndefined();
    const t = createWorld(5);
    run(t);
    expect(me(t).sheathed).toBe(true);
    enterTower(t, 0, 0);
    run(t);
    expect(me(t).sheathed).toBeUndefined();
  });

  it('A THOUSAND CLICKS ACROSS A TOWN STRIKE NOBODY, and bring no price on your head', () => {
    const { w } = inTown(), p = me(w), rng = new Rng(4242), o = w.overworld;
    expect(p.sheathed).toBe(true);
    expect(bodies(w).length).toBeGreaterThan(3);
    let opened = 0;
    for (let n = 0; n < 1000; n++) {
      // (on somebody, beside somebody, or anywhere near; walking between clicks)
      const list = bodies(w), e = list[rng.int(0, list.length - 1)], onHim = rng.chance(0.6);
      if (rng.chance(0.3)) { p.x = e.x + rng.int(-90, 90); p.y = e.y + rng.int(-90, 90); }
      const aimX = onHim ? e.x + rng.int(-10, 10) : p.x + rng.int(-300, 300), aimY = onHim ? e.y + rng.int(-10, 10) : p.y + rng.int(-300, 300);
      run(w, { fire: true, click: true, aimX, aimY });
      run(w, { fire: true, aimX, aimY }, 2);
      if (p.menu) { opened++; p.menu = null; }
      expect(shots(w), `click ${n}`).toBe(0);
      expect(p.sheathed, `click ${n}`).toBe(true);
    }
    expect(opened).toBeGreaterThan(50); // (and many of them were heard as a word)
    for (const e of bodies(w)) { expect(e.hp).toBe(e.maxHp); expect(e.peace).toBe(true); }
    expect(o.wanted ?? []).toEqual([]);
    expect(w.overworld.cast!.annals.some((a) => a.k === 'struck' || a.k === 'slain')).toBe(false);
  });

  it('a click on a person within reach opens talk with THAT person; out of reach it does nothing', () => {
    const { w } = inTown(), p = me(w);
    const e = bodies(w)[0], other = bodies(w)[1];
    p.x = e.x - 60; p.y = e.y;
    run(w, { click: true, aimX: e.x, aimY: e.y - 20 });
    expect(p.menu).toMatchObject({ kind: 'talk', who: e.who });
    p.menu = null;
    // (the pointer chooses: somebody further off than the one E would take)
    other.x = e.x + 70; other.y = e.y; delete other.walk;
    p.x = e.x + 20; p.y = e.y + 30;
    expect(clickTarget(w, p, other.x, other.y)?.who).toBe(other.who);
    run(w, { click: true, aimX: other.x, aimY: other.y });
    expect(p.menu).toMatchObject({ kind: 'talk', who: other.who });
    p.menu = null;
    // (out of reach: a click never walks you anywhere, and never strikes)
    p.x = e.x - (PLAYER.interactRadius + REACH.slack + 80); p.y = e.y;
    expect(clickTarget(w, p, e.x, e.y)).toBeNull();
    run(w, { click: true, fire: true, aimX: e.x, aimY: e.y });
    expect(p.menu).toBeNull();
    expect(shots(w)).toBe(0);
    // (and a click on empty ground is nothing)
    expect(clickTarget(w, p, p.x + 30, p.y + 30)).toBeNull();
  });

  it('a click on a thing uses it, as E beside it would; with the weapon drawn a click is a blow again, not a word', () => {
    const w = createWorld(7919), p = me(w);
    run(w);
    const healer = w.floor.props.find((q) => q.kind === 'healer')!;
    p.x = healer.x; p.y = healer.y + TILE;
    run(w);
    expect(eTarget(w, p)?.prop?.id).toBe(healer.id);
    run(w, { click: true, aimX: healer.x, aimY: healer.y });
    expect(p.menu?.kind).toBe('healer');
    p.menu = null;
    act(w, { type: 'steel' });
    expect(clickTarget(w, p, healer.x, healer.y)?.prop?.id).toBe(healer.id); // (what it WOULD use: the screen asks only when sheathed)
    run(w, { click: true, aimX: healer.x, aimY: healer.y });
    expect(p.menu).toBeNull();
  });
});

describe('a landmark has a page, and a sacred peak a place to sit (the owner, archive N153 and N154)', () => {
  /** A world with a peak, the party stood at it. */
  function atPeak(): { w: World; name: string } {
    for (let i = 0; i < 40; i++) {
      const w = createWorld(7919 + i * 31), o = w.overworld;
      w.cheats.roads = true;
      const n = o.nodes.findIndex((x) => x.mark?.kind === 'peak');
      if (n < 0) continue;
      enterPlace(w, n);
      run(w);
      const q = w.floor.props.find((x) => isMark(x) && x.look === 'mark_peak' && (x.node === undefined || x.node === n));
      if (!q) continue;
      me(w).x = q.x; me(w).y = q.y + TILE;
      run(w);
      return { w, name: o.nodes[n].mark!.name };
    }
    throw new Error('no world with a peak');
  }

  it('E at a peak opens its page: its name, what it is, what it gives; SIT clears strain and halves what is left of being Broken, once a day', () => {
    const { w, name } = atPeak(), p = me(w), o = w.overworld;
    const t = eTarget(w, p);
    expect(t?.label).toContain(name.toUpperCase());
    run(w, { interact: true });
    expect(p.menu?.kind).toBe('mark');
    const v = markView(w, p)!;
    expect(v.name).toBe(name);
    expect(v.what.length).toBeGreaterThan(20);
    expect(v.gives).toMatch(/sit/i);
    expect(v.sit).toEqual({ block: '', broken: '' });
    // Broken (here for three times the two days a fall gives), and strained
    const days = BROKEN.days * 3;
    w.run.broken = { until: o.day + days };
    p.strain = 40; p.linger = 25;
    expect(markView(w, p)!.sit!.broken).toMatch(/6 days/);
    act(w, { type: 'meditate' });
    expect(p.strain).toBe(0); expect(p.linger).toBe(0);
    expect(brokenLeft(w)).toBeCloseTo(days / 2, 2);
    expect(w.run.sat).toBe(Math.floor(o.day));
    // once a day
    expect(sitBlock(w)).toMatch(/tomorrow/);
    p.strain = 30;
    act(w, { type: 'meditate' });
    expect(p.strain).toBeGreaterThan(0);
    expect(brokenLeft(w)).toBeCloseTo(days / 2, 2);
    // the next day it may be done again
    o.day = Math.floor(o.day) + 1.01;
    const left = brokenLeft(w);
    expect(sitBlock(w)).toBe('');
    act(w, { type: 'meditate' });
    expect(p.strain).toBe(0);
    expect(brokenLeft(w)).toBeCloseTo(left / 2, 2);
    expect(isBroken(w)).toBe(true);
  });

  it('every other landmark has a page too, with nothing to press that no rule holds', () => {
    let seen = 0;
    for (let i = 0; i < 6 && seen < 3; i++) {
      const w = createWorld(100 + i * 977), o = w.overworld;
      w.cheats.roads = true;
      const n = o.nodes.findIndex((x) => x.mark && x.mark.kind !== 'peak');
      if (n < 0) continue;
      enterPlace(w, n);
      run(w);
      const q = w.floor.props.find((x) => isMark(x) && (x.node === undefined || x.node === n));
      if (!q) continue;
      const p = me(w);
      p.x = q.x; p.y = q.y + TILE;
      run(w);
      if (eTarget(w, p)?.prop?.id !== q.id) continue; // (a thing of the place stands nearer: E is its)
      run(w, { interact: true });
      const v = markView(w, p);
      expect(v, o.nodes[n].mark!.kind).not.toBeNull();
      expect(v!.sit).toBeUndefined();
      act(w, { type: 'meditate' });
      expect(w.run.sat).toBeUndefined();
      seen++;
    }
    expect(seen).toBeGreaterThan(0);
  });
});

describe('what a paused screen asks for arrives as an action (line 12)', () => {
  const blade = (w: World, baseId: string): Gear => ({ ...me(w).weapon!, id: w.nextId++, baseId });

  it('a spare goes straight into EITHER hand; what lay there takes its place in the pack', () => {
    const w = createWorld(7919), p = me(w);
    const main = p.weapon!, a = blade(w, 'sword'), b = blade(w, 'spear'), second = blade(w, 'daggers');
    p.spares = [a, b]; p.offhand = second;
    expect(runPaused(w, p.id, [{ type: 'spare', i: 1, hand: 'offhand' }])).toEqual(['']);
    expect(p.offhand).toBe(b);
    expect(p.weapon).toBe(main);
    expect(p.spares).toEqual([a, second]);
    // (into an EMPTY second slot: the pack is one shorter)
    p.offhand = null;
    runPaused(w, p.id, [{ type: 'spare', i: 0, hand: 'offhand' }]);
    expect(p.offhand).toBe(a);
    expect(p.spares).toEqual([second]);
    // (into the main hand, as before: what was held goes to the pack, the second slot being full)
    runPaused(w, p.id, [{ type: 'spare', i: 0, hand: 'weapon' }]);
    expect(p.weapon).toBe(second);
    expect(p.offhand).toBe(a);
    expect(p.spares).toEqual([main]);
    // (to the pack, and to the ground)
    expect(runPaused(w, p.id, [{ type: 'hand', hand: 'offhand', to: 'pack' }, { type: 'hand', hand: 'weapon', to: 'ground' }, { type: 'dropSpare', i: 0 }])).toEqual(['', '', '']);
    expect(p.offhand).toBeNull(); expect(p.weapon).toBeNull();
    expect(p.spares).toEqual([a]);
    expect(w.pickups.filter((k) => k.gear === second || k.gear === main).length).toBe(2);
    // (what cannot be done says why)
    expect(runPaused(w, p.id, [{ type: 'spare', i: 7, hand: 'weapon' }, { type: 'hand', hand: 'weapon', to: 'ground' }])).toEqual(['there is no such weapon', 'that hand is empty']);
  });

  it('nothing but the listed actions runs while the world stands still', () => {
    const w = createWorld(7919), p = me(w);
    run(w);
    p.hp = 10;
    const gems = p.gems, day = w.overworld.day;
    expect(runPaused(w, p.id, [{ type: 'heal' }, { type: 'steel' }, { type: 'sleep' }, { type: 'meditate' }])).toEqual([]);
    expect(p.hp).toBe(10); expect(p.gems).toBe(gems); expect(w.overworld.day).toBe(day); expect(p.sheathed).toBe(true);
    expect([...PAUSED_ACTIONS].sort()).toEqual(['dropSpare', 'hand', 'roster', 'spare']);
    // (a word to a hand who is not there is refused in words)
    expect(runPaused(w, p.id, [{ type: 'roster', id: 99999, what: 'dismiss' }])).toEqual(['nobody of that name serves you']);
    expect(runPaused(w, p.id, [{ type: 'roster', id: 99999, what: 'follow' }])[0]).not.toBe('');
  });
});

describe('the view indoors keeps you clear of the HUD (line 11; src/game/safe.ts)', () => {
  const W = 1280, H = 720;
  it('in every room of the table, in each corner and along each wall, you stand inside the HUD\'s bands', () => {
    for (const [k, r] of Object.entries(ROOMS)) {
      const rw = r.w * TILE, rh = r.h * TILE;
      for (const z of [1, 1.4]) for (const foot of [HUD_SAFE.bottom, HUD_SAFE.talk]) { // (and with the view pulled out by awareness; and while you speak with somebody)
        for (const fx of [0, 0.25, 0.5, 0.75, 1]) for (const fy of [0, 0.25, 0.5, 0.75, 1]) {
          // (the walkable floor: inside the wall tiles)
          const x = TILE * 1.5 + fx * (rw - TILE * 3), y = TILE * 1.5 + fy * (rh - TILE * 3);
          const mx = roomAxis(x, rw, W * z, HUD_SAFE.side * z, HUD_SAFE.side * z), my = roomAxis(y - 20, rh, H * z, HUD_SAFE.top * z, foot * z);
          const sx = onScreen(x, mx, W * z) / z, sy = onScreen(y, my, H * z) / z;
          expect(sx, `${k} at ${fx},${fy}: x`).toBeGreaterThanOrEqual(HUD_SAFE.side); expect(sx).toBeLessThanOrEqual(W - HUD_SAFE.side);
          expect(sy, `${k} at ${fx},${fy}: y`).toBeGreaterThanOrEqual(HUD_SAFE.top); expect(sy).toBeLessThanOrEqual(H - foot);
          // (and the room's own edge never comes further in than the band: no empty dark where the room could be)
          if (rh + (HUD_SAFE.top + foot) * z >= H * z) { expect(onScreen(0, my, H * z) / z).toBeLessThanOrEqual(HUD_SAFE.top + 0.001); expect(onScreen(rh, my, H * z) / z).toBeGreaterThanOrEqual(H - foot - 0.001); }
        }
      }
    }
  });
  it('a room smaller than what the HUD leaves is held in the middle of what is left', () => {
    expect(roomAxis(10, 300, H, HUD_SAFE.top, HUD_SAFE.bottom)).toBe(roomAxis(290, 300, H, HUD_SAFE.top, HUD_SAFE.bottom));
    expect(onScreen(150, roomAxis(10, 300, H, HUD_SAFE.top, HUD_SAFE.bottom), H)).toBe((HUD_SAFE.top + H - HUD_SAFE.bottom) / 2);
  });
});

describe("a crowd's name-tags (line 11; src/game/tags.ts)", () => {
  const meet = (a: ReturnType<typeof tagBox>, b: ReturnType<typeof tagBox>) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
  it('twenty-four bodies on a square: no two tags overlap, no more than the cap are shown, the nearest first, and the one a click would use always', () => {
    const rng = new Rng(99);
    for (let round = 0; round < 200; round++) {
      const tags: Tag[] = [];
      for (let i = 0; i < 24; i++) { const x = rng.int(0, 260), y = rng.int(0, 200); tags.push({ x, y, s: ['GUARD', 'TOWNSWOMAN', 'INNKEEPER', 'FIRST DISCIPLE', 'PORTER'][i % 5], color: '#fff', size: 11, d: Math.hypot(x - 130, y - 100) }); }
      const lit = rng.int(0, 23);
      tags[lit] = { ...tags[lit], lit: true, s: `► ${tags[lit].s} ◄`, size: 13 };
      const kept = [tagBox(130, 60, '[L-ALT] SPEAK', 15)];
      const out = layTags(tags, kept);
      expect(out.length).toBeLessThanOrEqual(TAGS.most + 1);
      expect(out.some((t) => t.lit), `round ${round}: the lit one`).toBe(true);
      const boxes = out.map((t) => tagBox(t.x, t.y, t.s, t.size));
      for (let i = 0; i < boxes.length; i++) {
        if (!out[i].lit) expect(kept.some((q) => meet(q, boxes[i])), `round ${round}`).toBe(false);
        for (let j = i + 1; j < boxes.length; j++) if (!out[i].lit || !out[j].lit) expect(meet(boxes[i], boxes[j]), `round ${round}: "${out[i].s}" on "${out[j].s}"`).toBe(false);
      }
      // (a tag is lifted, never moved aside or dropped lower; and by whole rows)
      for (const t of out) { const from = tags.find((q) => q.x === t.x && q.s === t.s && q.d === t.d)!; expect((from.y - t.y) % TAGS.row).toBe(0); expect(from.y - t.y).toBeLessThanOrEqual((TAGS.rows - 1) * TAGS.row); }
      // (nobody further off is shown while somebody nearer, who had room on the first row, is not)
      expect(out.filter((t) => !t.lit).every((t, i, a) => i === 0 || a[i - 1].d <= t.d)).toBe(true);
    }
  });
});
