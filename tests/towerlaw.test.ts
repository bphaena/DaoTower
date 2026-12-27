// THE TOWER'S LAW (Phase 3 of the overworld, piece 4): "The Tower admits three cultivators at a time" (the owner,
// archive N141). One number, one check, asked at the gate and at every pad that leads up; and the wiki's four pages
// of Phase 3, each found by doing the thing once.
import { describe, expect, it } from 'vitest';
import { TOWER } from '../src/data/balance';
import { BATTLE } from '../src/data/battle';
import { ROAD, WANTED } from '../src/data/roads';
import { hostsOn, launchHost } from '../src/sim/battle';
import { passTime } from '../src/sim/calendar';
import { isKingdom, roadsOf, settlementAt } from '../src/sim/overworld';
import { createWorld, enterPlace, enterTower } from '../src/sim/sim';
import { cultivators, towerAdmits, towerBars, towerLawWords } from '../src/sim/towerlaw';
import type { World } from '../src/sim/types';
import { wikiEntries, wikiLife } from '../src/sim/wiki';
import { act, clearFloor, open, run, usePortal } from './helpers';
import { hereFloor } from '../src/sim/here';

const BLANK = /undefined|NaN|null|\[object/;
const notices = (w: World): string[] => w.events.filter((e) => e.type === 'notice').map((e) => (e as { text: string }).text);

describe('the Tower admits three cultivators at a time (the owner, archive N141)', () => {
  it('the number is one row of the tables, and the law is said in the world\'s words', () => {
    expect(TOWER.partyMost).toBe(3);
    expect(towerLawWords()).toBe('The Tower admits three cultivators at a time.');
  });

  it('one, two and three pass the gate; four do not, and the gate says why', () => {
    for (const n of [1, 2, 3]) {
      const w = createWorld(11, 'normal', { playerCount: n });
      expect(cultivators(w)).toBe(n);
      expect(towerAdmits(w)).toBe(true);
      expect(towerBars(w)).toBeNull();
      open(w, 'towerGate');
      expect(w.players[0].menu?.kind).toBe('tower');
      act(w, { type: 'enterTower' });
      expect(w.loc.kind, `${n} cultivators`).toBe('tower');
    }
    const w = createWorld(11, 'normal', { playerCount: 4 });
    expect(towerAdmits(w)).toBe(false);
    expect(towerBars(w)).toBe('The Tower admits three cultivators at a time. You are four: one must wait outside.');
    open(w, 'towerGate');
    w.events.length = 0;
    act(w, { type: 'enterTower' });
    expect(w.loc.kind).toBe('overworld');
    expect(w.players[0].menu?.kind).toBe('tower'); // (the gate's screen stays up, with the law in red)
    expect(notices(w)).toContain('The Tower admits three cultivators at a time. You are four: one must wait outside.');
    expect(w.events.some((e) => e.type === 'sound' && e.name === 'deny')).toBe(true);
    // six: the words count them
    expect(towerBars(createWorld(11, 'normal', { playerCount: 6 }))).toBe('The Tower admits three cultivators at a time. You are six: three must wait outside.');
  });

  it('the same is asked where a pad leads up: a party that has grown past three on a floor goes no higher', () => {
    const w = createWorld(11, 'normal', { playerCount: 3 });
    enterTower(w, 0, 0);
    clearFloor(w);
    // (a fourth joins them on the floor: Era 2's co-op, or a companion of Phase 4)
    w.players.push({ ...w.players[2], id: 99 });
    w.events.length = 0;
    usePortal(w);
    expect(w.loc).toMatchObject({ kind: 'tower', segment: 0, floor: 0 });
    expect(notices(w)).toContain('The Tower admits three cultivators at a time. You are four: one must wait outside.');
    w.players.pop();
    usePortal(w);
    expect(w.loc).toMatchObject({ kind: 'tower', segment: 0, floor: 1 });
  });

  it('a summoned skeleton is not a cultivator; a militiaman never comes in at all', () => {
    const w = createWorld(11, 'normal', { playerCount: 3 }), p = w.players[0];
    // three, each with a skeleton of Bone Call at their side, and a militiaman of the last battle beside them
    for (const q of w.players) w.allies.push({ id: 5000 + q.id, ownerId: q.id, kind: 'skeleton', x: q.x, y: q.y, life: 30, cd: 0, damage: 5, facing: 1, moving: false, dead: false });
    w.allies.push({ id: 6000, ownerId: -1, kind: 'militia', x: p.x, y: p.y, life: 1e9, cd: 0, damage: 5, facing: 1, moving: false, dead: false, post: { x: p.x, y: p.y }, hp: 70, maxHp: 70 });
    expect(cultivators(w)).toBe(3);
    expect(towerBars(w)).toBeNull();
    open(w, 'towerGate');
    act(w, { type: 'enterTower' });
    expect(w.loc.kind).toBe('tower');
    expect(w.allies.some((a) => a.post)).toBe(false);
  });
});

describe('the wiki: four pages of Phase 3, each found by doing the thing once, every number the game\'s own', () => {
  it('a road\'s gate, a price on your head, a host on its way, the Tower\'s gate', () => {
    const w = createWorld(7919), o = w.overworld, p = w.players[0], home = settlementAt(o, o.home)!;
    const page = (id: string) => wikiEntries(w, p, 'overworld').find((e) => e.key === `overworld:life:${id}`)!;
    for (const id of ['road', 'wanted', 'host', 'law']) { expect(page(id), id).toBeTruthy(); expect(page(id).known, id).toBe(false); expect(page(id).name).toBe('? ? ?'); }
    // a gate in the edge of a place
    enterPlace(w, home.node);
    // (on the land a gate is a way and not a menu: the road is read at the signpost beside it)
    const post = hereFloor(w).props.find((q) => q.kind === 'signpost' && q.to === roadsOf(o, home.node)[0].to)!;
    p.x = post.x; p.y = post.y + 30;
    run(w, { interact: true });
    expect(p.menu?.kind).toBe('road');
    expect(page('road').known).toBe(true);
    p.menu = null;
    // a price on your head (told by the rule that sets one: tests/roads.test.ts plays the robbery)
    expect(page('wanted').known).toBe(false);
    wikiLife(w, 'wanted');
    expect(page('wanted').known).toBe(true);
    // a host sets out for your home
    const a = o.settlements.filter((s) => s !== home && isKingdom(o, s.faction) && s.faction !== home.faction)[0];
    launchHost(o, a, home, { c: 'war', k: a.faction, roads: 2, test: 1 }, 0);
    expect(page('host').known).toBe(false);
    passTime(w, Math.min(0.5, (hostsOn(o, home)[0].day - o.day) / 2));
    expect(page('host').known).toBe(true);
    // the Tower's gate
    open(w, 'towerGate');
    expect(page('law').known).toBe(true);
    const all = ['road', 'wanted', 'host', 'law'].flatMap((id) => [page(id).name, ...page(id).lines.map((l) => l.text)]).join(' ');
    expect(all).not.toMatch(BLANK);
    expect(all).toMatch(new RegExp(`a toll: ${Math.round(ROAD.toll.share * 100)}% of the gems you carry, ${ROAD.toll.least} at the least`));
    expect(all).toMatch(new RegExp(`The price is ${WANTED.times} times the worth of what you took, ${WANTED.least} gems at the least`));
    expect(all).toMatch(new RegExp(`A host musters ${BATTLE.muster} days \\(raiders ${BATTLE.raidMuster}\\)`));
    expect(all).toMatch(new RegExp(`holding the square ${BATTLE.hold.seconds} seconds`));
    expect(all).toMatch(/The Tower admits three cultivators at a time\./);
    // a page that points at another points at a page that is there
    const keys = new Set(wikiEntries(w, p, 'overworld').map((e) => e.key));
    for (const id of ['road', 'wanted', 'host', 'law', 'found']) for (const l of page(id).lines) if (l.to) expect(keys.has(l.to), `${id} -> ${l.to}`).toBe(true);
  });
});
