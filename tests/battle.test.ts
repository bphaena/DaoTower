// A HOST AT YOUR GATES (Phase 3 of the overworld, piece 3; docs/OVERWORLD_PHASE3.md): a refused claim, a war's army
// and a camp's raid MARCH on the party's home and on a settlement it founded; nobody there, the old weights settle
// it; the party there, it is fought (src/sim/battle.ts, src/sim/siege.ts). And the owner's guard (archive N142):
// "resting MUST stop cleanly on the day the host reaches the gate so the player wakes up for their own battle".
// (A claim refused at the ledger is in tests/founding.test.ts, with the settlement it needs.)
import { describe, expect, it } from 'vitest';
import { BATTLE } from '../src/data/battle';
import { CLOCK } from '../src/data/overworld';
import { SCENARIOS } from '../src/data/testroom';
import { atlasOf, placeLines } from '../src/sim/atlas';
import { headlineOf } from '../src/sim/headline';
import { cleanHosts, hostAlert, hostLine, hostsOn, launchHost, settleSiege, standIn, standsIn } from '../src/sim/battle';
import { passTime, stepWorld } from '../src/sim/calendar';
import { factWords } from '../src/sim/inspect';
import { isKingdom, roadsFrom, roadsOf, settlementAt, type Overworld, type Settlement } from '../src/sim/overworld';
import { sleep, wakeInBed } from '../src/sim/rest';
import { fromSave, toSave } from '../src/sim/save';
import { battleLine, devClaim, devHost, hostStanding, hostTarget, leaveSiege } from '../src/sim/siege';
import { createTestWorld, createWorld, enterPlace } from '../src/sim/sim';
import { lieInWait, travel } from '../src/sim/travel';
import type { World } from '../src/sim/types';
import { advanceWorld } from '../src/sim/worldgen';
import { die, goFar, roadSpots, run } from './helpers';
import { TILE } from '../src/data/balance';
import { placeFloor } from '../src/sim/here';
import { sightOf } from '../src/sim/sight';

const BLANK = /undefined|NaN|null|\[object/;
const STORE = (s: Settlement): number[] => Object.values(s.stores).map((x) => Math.round(x));
const notices = (w: World): string[] => w.events.filter((e) => e.type === 'notice').map((e) => (e as { text: string }).text);
/** The nearest settlement of a kingdom that does not hold this place. */
function crown(o: Overworld, d: Settlement): Settlement {
  const far = roadsFrom(o, d.node);
  return o.settlements.filter((a) => a !== d && isKingdom(o, a.faction) && a.faction !== d.faction).sort((x, y) => far[x.node] - far[y.node] || y.people - x.people || x.id - y.id)[0];
}
/** A life standing in its home town, with a host of the nearest other kingdom sent on it today (no muster): a war's army, by hand. */
function marched(seed = 7919): { w: World; o: Overworld; home: Settlement; a: Settlement; day: number } {
  const w = createWorld(seed), o = w.overworld, home = settlementAt(o, o.home)!;
  w.cheats.roads = true; // (a test's walk is on a clear road)
  enterPlace(w, home.node);
  const a = crown(o, home);
  expect(launchHost(o, a, home, { c: 'war', k: a.faction, roads: roadsFrom(o, home.node)[a.node], test: 1 }, 0)).toBe(true);
  return { w, o, home, a, day: hostsOn(o, home)[0].day };
}
/** The host is at the gate and the battle has begun. */
function besieged(seed = 7919) {
  const m = marched(seed);
  expect(passTime(m.w, 60)).toBe(true);
  run(m.w);
  expect(m.w.battle).toBeTruthy();
  m.w.events.length = 0;
  return m;
}
/** Everybody of the host on the ground falls, wave after wave, until the battle is over. */
function breakHost(w: World): void {
  for (let i = 0; i < 400 && w.battle; i++) {
    for (const e of w.enemies) if (e.host) { e.hp = 0; e.dead = true; }
    run(w, {}, 60);
  }
}

describe('a host is sent, and seen coming: "refusing a kingdom\'s claim spawns a real marching siege force heading for your settlement" (the owner, archive N139)', () => {
  it('a host is a party on the roads: it musters, takes its road\'s days, and is told in red where the waiting claim was', () => {
    const w = createWorld(7919), o = w.overworld, home = settlementAt(o, o.home)!, a = crown(o, home);
    expect(hostAlert(o)).toBeNull();
    expect(hostLine(o)).toBeNull();
    expect(launchHost(o, a, home, { c: 'war', k: a.faction, roads: 2, test: 1 })).toBe(true);
    const h = hostsOn(o, home);
    expect(h).toHaveLength(1);
    expect(h[0].p).toMatchObject({ kind: 'host', of: { kind: 'settlement', id: a.id }, aim: { kind: 'settlement', id: home.id }, host: { c: 'war' } });
    expect(h[0].p.left).toBeCloseTo(o.day + BATTLE.muster, 1);
    expect(h[0].day).toBeGreaterThan(h[0].p.left);
    const alert = hostAlert(o)!;
    expect(alert).toMatchObject({ s: home, by: a.name, out: false, c: 'war' });
    expect(alert.days).toBeCloseTo(h[0].day - o.day, 6);
    expect(hostLine(o)).toMatch(new RegExp(`^A HOST MUSTERS IN ${a.name.toUpperCase()} AGAINST ${home.name.toUpperCase()}: AT ITS GATE IN \\d+ DAYS?$`));
    // and where the place itself is told: its headline, its lines on the map, the map's own data (red rings)
    expect(headlineOf(w, home.node)).toMatch(new RegExp(`^The host of ${a.name} is \\d+ days? from its gate\\.$`));
    expect(placeLines(w, home.node).join(' ')).toMatch(new RegExp(`A HOST MARCHES ON IT: the host of ${a.name}, at its gate in \\d+ days?\\. Be there to fight it\\.`));
    expect(atlasOf(w).places.find((x) => x.id === home.node)!.host).toBeCloseTo(alert.days, 6);
    expect(atlasOf(w).places.filter((x) => x.host >= 0)).toHaveLength(1);
    // one host of one sender on a place at a time
    launchHost(o, a, home, { c: 'war', k: a.faction, roads: 2, test: 1 });
    expect(hostsOn(o, home)).toHaveLength(1);
    // it has set out: the line says so
    standIn(o, -1);
    advanceWorld(o, h[0].p.left + 0.1);
    expect(hostLine(o)).toMatch(/^THE HOST OF .+ MARCHES ON .+: AT ITS GATE IN \d+ DAYS?$/);
    expect(hostLine(o)).not.toMatch(BLANK);
  });

  it('nobody there when it arrives: it is settled on its day by the weights, and the chronicle is told as it always was', () => {
    const { o, home, a, day } = marched();
    // (asked by the day, not by the chronicle's length: the chronicle forgets its oldest lines as the days go by)
    const day0 = o.day;
    const ours = (): ReturnType<typeof o.chronicle.slice> => o.chronicle.filter((f) => f.day >= day0).filter((f) => (f.who?.kind === 'settlement' && f.who.id === a.id && f.whom?.kind === 'settlement' && f.whom.id === home.id) || (f.who?.kind === 'settlement' && f.who.id === home.id && f.whom?.kind === 'settlement' && f.whom.id === a.id));
    standIn(o, -1);
    advanceWorld(o, day - 0.05);
    expect(home.siege).toBeUndefined();
    expect(ours()).toHaveLength(0);
    advanceWorld(o, day + 0.01);
    expect(home.siege).toBeUndefined();
    expect(hostsOn(o, home)).toHaveLength(0);
    expect(ours().length).toBeGreaterThan(0);
    for (const f of ours()) { expect(['held', 'raided', 'struck', 'sacked', 'took']).toContain(f.what); expect(factWords(o, f)).not.toMatch(BLANK); }
  });

  it('a place with a host at its gate is sent no other; a war\'s host whose war is over arrives, and nothing comes of it', () => {
    const { w, o, home, a } = besieged();
    const b = o.settlements.filter((s) => s !== home && s !== a && isKingdom(o, s.faction) && s.faction !== home.faction)[0];
    launchHost(o, b, home, { c: 'war', k: b.faction, roads: 2, test: 1 }, 0);
    expect(hostsOn(o, home)).toHaveLength(0);
    expect(home.siege).toMatchObject({ by: { kind: 'settlement', id: a.id } });
    breakHost(w);
    expect(home.siege).toBeUndefined();
    // a war's own host (not sent by hand) of a kingdom the place's kingdom is at peace with
    // (peace is made by hand between the place's realm and the nearest other kingdom: every war between them is over)
    const peace = crown(o, home);
    for (const f of o.feuds) if ((f.a === peace.faction && f.b === home.faction) || (f.b === peace.faction && f.a === home.faction)) f.warSince = null;
    const facts = o.chronicle.length;
    expect(launchHost(o, peace, home, { c: 'war', k: peace.faction, roads: 2 }, 0)).toBe(true);
    const day = hostsOn(o, home)[0].day;
    // (if a war between the two breaks out on the way, it is a host like any other: only a peace kept is asked here)
    passTime(w, day - o.day + 0.01);
    const war = o.feuds.some((f) => f.warSince !== null && ((f.a === peace.faction && f.b === home.faction) || (f.b === peace.faction && f.a === home.faction)));
    if (war) return;
    expect(home.siege).toBeUndefined();
    run(w);
    expect(w.battle).toBeUndefined();
    expect(o.chronicle.slice(facts).some((f) => f.who?.kind === 'settlement' && f.who.id === peace.id && f.whom?.kind === 'settlement' && f.whom.id === home.id)).toBe(false);
  });
});

describe('the owner\'s guard (archive N142): "resting MUST stop cleanly on the day the host reaches the gate so the player wakes up for their own battle (never sleeping straight past it)"', () => {
  const stopped = (m: ReturnType<typeof marched>): void => {
    expect(m.o.day).toBeCloseTo(m.day, 6);
    expect(m.home.siege).toMatchObject({ by: { kind: 'settlement', id: m.a.id }, h: { c: 'war' } });
    expect(notices(m.w)).toContain(`A HOST IS AT THE GATES OF ${m.home.name.toUpperCase()}.`);
    run(m.w);
    expect(m.w.battle).toMatchObject({ node: m.home.node });
  };

  it('the clock\'s own running stops on the host\'s day', () => {
    const m = marched();
    expect(passTime(m.w, m.day - m.o.day - 0.5)).toBe(false);
    expect(m.home.siege).toBeUndefined();
    expect(passTime(m.w, 1)).toBe(true);
    stopped(m);
  });

  it('a night\'s sleep in your own house stops on the host\'s day; the host waits a day at the gate for you to come out', () => {
    const m = marched();
    m.w.loc = { kind: 'house' } as World['loc'];
    // (a night is shorter than the march: sleep night after night; the last one is cut short)
    for (let nights = 0; nights < 80 && !m.home.siege; nights++) { m.w.run.woke = m.o.day - 1; expect(sleep(m.w)).toBe(true); }
    expect(m.o.day).toBeCloseTo(m.day, 6);
    expect(m.home.siege).toBeTruthy();
    expect(notices(m.w)).toContain(`A HOST IS AT THE GATES OF ${m.home.name.toUpperCase()}.`);
    // another night asked for: nobody sleeps with a host at the gate
    m.w.run.woke = m.o.day - 1;
    expect(sleep(m.w)).toBe(false);
    expect(m.o.day).toBeCloseTo(m.day, 6);
    expect(notices(m.w)).toContain('A host is at the gate: nobody sleeps.');
    run(m.w);
    expect(m.w.battle).toBeUndefined();
    expect(m.home.siege).toBeTruthy();
    enterPlace(m.w, m.home.node);
    run(m.w);
    expect(m.w.battle).toMatchObject({ node: m.home.node });
  });

  it('waiting beside a road stops on the host\'s day', () => {
    const m = marched();
    const to = roadsOf(m.o, m.home.node)[0].to;
    for (let i = 0; i < 400 && !m.home.siege; i++) {
      const day = m.o.day;
      expect(lieInWait(m.w, to)).toBe(true);
      if (m.o.day === day) passTime(m.w, 0.25); // (somebody is in sight on that road already: they are let pass)
    }
    expect(m.w.loc.kind).toBe('overworld'); // (watching a road never takes you from where you stand)
    stopped(m);
  });

  it('the inspector\'s step stops on the host\'s day, however long the step', () => {
    const m = marched();
    stepWorld(m.w, CLOCK.seasonDays * 40);
    stopped(m);
  });

  it('a walk into the place ends on the host\'s day: you arrive with it', () => {
    const m = marched();
    const next = roadsOf(m.o, m.home.node).slice().sort((x, y) => x.days - y.days)[0];
    expect(travel(m.w, next.to)).toBe(true);
    expect(m.w.loc).toMatchObject({ kind: 'overworld', nodeId: next.to });
    expect(m.home.siege).toBeUndefined();
    expect(m.o.day).toBeLessThan(m.day); // (the host of another kingdom is more than one short road away)
    // (in a place no host marches on, the days go by whole)
    const wait = m.day - m.o.day - next.days * 0.5;
    if (wait > 0) expect(passTime(m.w, wait)).toBe(false);
    expect(m.home.siege).toBeUndefined();
    expect(travel(m.w, m.home.node)).toBe(true);
    expect(m.w.loc).toMatchObject({ kind: 'overworld', nodeId: m.home.node });
    stopped(m);
  });

  it('the day a death costs stops on the host\'s day, if your bed is in that place', () => {
    const m = marched();
    expect(passTime(m.w, m.day - m.o.day - 0.3)).toBe(false);
    expect(m.home.siege).toBeUndefined();
    wakeInBed(m.w); // (the bed is the house in the home)
    expect(m.o.day).toBeCloseTo(m.day, 6);
    expect(m.home.siege).toBeTruthy();
  });

  it('a host on its way is told wherever you are: the day it sets out, and the day before it arrives', () => {
    const w = createWorld(7919), o = w.overworld, home = settlementAt(o, o.home)!, a = crown(o, home);
    enterPlace(w, home.node);
    launchHost(o, a, home, { c: 'war', k: a.faction, roads: 2, test: 1 });
    const due = hostsOn(o, home)[0];
    passTime(w, BATTLE.muster + 0.1);
    expect(notices(w).some((t) => new RegExp(`^A host has set out from ${a.name} for ${home.name}: it is there in \\d+ days?\\.$`).test(t))).toBe(true);
    passTime(w, due.day - o.day - 0.5);
    expect(notices(w)).toContain(`The host of ${a.name} reaches ${home.name} tomorrow.`);
  });
});

describe('the battle: "physically stand on your walls and fight them back" (the owner, archive N139)', () => {
  it('it begins when the host is at the gate and you stand in the place: the militia by the place\'s people, archers by its walls, the host in waves by the gate of its road', () => {
    const { w, home, a } = besieged();
    const b = w.battle!, walls = home.buildings.filter((x) => x === 'wall').length;
    expect(b.by).toBe(a.name);
    expect(b.total).toBe(Math.max(BATTLE.host.base, Math.min(BATTLE.host.most, BATTLE.host.base + BATTLE.host.perTimes * Math.floor(a.people / home.people))));
    const militia = w.allies.filter((x) => x.post && !x.range), archers = w.allies.filter((x) => x.range);
    expect(militia).toHaveLength(Math.max(BATTLE.militia.least, Math.min(BATTLE.militia.most, Math.floor(home.people / BATTLE.militia.per))));
    expect(archers).toHaveLength(walls * BATTLE.archers.perWall);
    expect(battleLine(w)!.text).toMatch(new RegExp(`^THE HOST OF ${a.name.toUpperCase()}: ${b.total} at the gate`));
    // the gate holds the first wave: a wall is time
    const hold = BATTLE.wave.first + walls * BATTLE.wave.gateSeconds;
    run(w, {}, Math.floor((hold - 1) * 60));
    expect(hostStanding(w)).toBe(0);
    run(w, {}, 150);
    expect(hostStanding(w) + w.battle!.fell).toBe(Math.min(BATTLE.wave.size, b.total));
    // they come in by the gate of the road they marched, and make for the square
    expect(w.floor.props.some((q) => q.kind === 'roadGate' && q.to === home.siege!.from)).toBe(true);
    for (const e of w.enemies.filter((x) => x.host)) { expect(e.homeX).toBe(b.sx); expect(e.homeY).toBe(b.sy); expect(e.march).toBe(BATTLE.host.pace); }
    expect(battleLine(w)!.text).toMatch(/still stand\. They break when \d+ are down/);
    expect(battleLine(w)!.text).not.toMatch(BLANK);
    // never more on the ground than the screen bears
    w.cheats.god = true;
    for (let i = 0; i < 90 && w.battle; i++) { run(w, {}, 60); expect(hostStanding(w)).toBeLessThanOrEqual(BATTLE.host.onScreen); }
  });

  it('THEY BREAK when half of them are down: the place has held, the chronicle says its defenders did it, and nothing of the battle is left', () => {
    const { w, o, home, a } = besieged();
    const facts = o.chronicle.length, faction = home.faction;
    breakHost(w);
    expect(w.battle).toBeUndefined();
    expect(home.siege).toBeUndefined();
    expect(home.faction).toBe(faction);
    expect(w.enemies.some((e) => e.host)).toBe(false);
    expect(w.allies.some((x) => x.post)).toBe(false);
    expect(notices(w)).toContain(`THE HOST OF ${a.name.toUpperCase()} BREAKS AND RUNS: ${home.name} has held.`);
    const held = o.chronicle.slice(facts).find((f) => f.what === 'held')!;
    expect(held).toMatchObject({ who: { id: home.id }, whom: { id: a.id }, why: { k: 'fought' } });
    expect(factWords(o, held)).toBe(`The defenders of ${home.name} break the host of ${a.name} at its gate.`);
    // and no second battle of the same host
    run(w, {}, 120);
    expect(w.battle).toBeUndefined();
  });

  it('THEY BREAK when their captain falls, though the rest stand', () => {
    const { w, home } = besieged();
    const b = w.battle!;
    // (the captain comes with the last of them: a host of two, and both are in)
    b.total = 2; b.next = b.t;
    w.cheats.god = true;
    run(w, {}, 3);
    expect(hostStanding(w)).toBe(2);
    const lead = w.enemies.find((e) => e.id === w.battle?.leadId)!;
    expect(lead).toBeTruthy();
    expect(lead.champion).toBe(true);
    lead.hp = 0; lead.dead = true;
    run(w, {}, 3);
    expect(w.battle).toBeUndefined();
    expect(home.siege).toBeUndefined();
  });

  it('THEY HOLD THE SQUARE 20 seconds with no defender in it: the day is theirs, and the weights are told so', () => {
    const { w, o, home, a } = besieged();
    const b = w.battle!, p = w.players[0], facts = o.chronicle.length;
    w.cheats.god = true;
    // nobody of yours in the square: the militia is gone, and you stand far from it
    w.allies = w.allies.filter((x) => !x.post || x.range);
    const far = w.floor.props.filter((q) => q.kind === 'roadGate').sort((x, y) => Math.hypot(y.x - b.sx, y.y - b.sy) - Math.hypot(x.x - b.sx, x.y - b.sy))[0];
    expect(Math.hypot(far.x - b.sx, far.y - b.sy)).toBeGreaterThan(BATTLE.hold.tiles * 48);
    b.next = b.t;
    let said = false;
    for (let i = 0; i < 60 * 240 && w.battle; i++) {
      p.x = far.x; p.y = far.y;
      for (const e of w.enemies) if (e.host) { e.x = b.sx; e.y = b.sy; }
      run(w);
      if (w.battle && w.battle.hold > 1) { expect(battleLine(w)!.text).toMatch(/^THEY HOLD THE SQUARE: \d+ seconds until the place is theirs/); said = true; }
    }
    expect(said).toBe(true);
    expect(w.battle).toBeUndefined();
    expect(home.siege).toBeUndefined();
    const told = o.chronicle.slice(facts).filter((f) => f.who?.kind === 'settlement' && f.whom?.kind === 'settlement' && ((f.who.id === a.id && f.whom.id === home.id) || (f.who.id === home.id && f.whom.id === a.id)));
    expect(told.length).toBeGreaterThan(0);
    expect(told.some((f) => f.what === 'held')).toBe(false); // (a lost square is never told as a place that held)
    expect(notices(w).some((t) => t.startsWith(`${home.name.toUpperCase()} IS TAKEN`) || t.startsWith(`THE HOST OF ${a.name.toUpperCase()} PLUNDERS`))).toBe(true);
    for (const f of told) expect(factWords(o, f)).not.toMatch(BLANK);
    // the place is drawn again from what is left of it, and you are still in it
    expect(w.loc).toMatchObject({ kind: 'overworld', nodeId: home.node });
    expect(w.enemies.some((e) => e.host)).toBe(false);
    expect(w.allies.some((x) => x.post)).toBe(false);
  });

  it('THEY WITHDRAW after six minutes: the place has held', () => {
    const { w, home, a } = besieged();
    w.cheats.god = true;
    w.battle!.t = BATTLE.minutes * 60 - 0.5;
    w.battle!.next = 1e9;
    run(w, {}, 40);
    expect(w.battle).toBeUndefined();
    expect(home.siege).toBeUndefined();
    expect(notices(w)).toContain(`THE HOST OF ${a.name.toUpperCase()} WITHDRAWS: ${home.name} has held.`);
  });

  it('YOU FALL: what is left of each side is settled by the weights, and you wake in your bed a day later', () => {
    const { w, o, home } = besieged();
    const day = o.day;
    die(w);
    expect(w.battle).toBeUndefined();
    expect(home.siege).toBeUndefined();
    expect(o.day).toBeGreaterThan(day);
    expect(w.players[0].dead).toBe(false);
    expect(notices(w).some((t) => /^Without you, /.test(t))).toBe(true);
    expect(notices(w).join(' ')).not.toMatch(BLANK);
  });

  it('YOU WALK OUT: the same; and nobody sleeps while a host is in the streets', () => {
    const { w, o, home } = besieged();
    w.run.woke = o.day - 1;
    expect(sleep(w)).toBe(false);
    const next = roadsOf(o, home.node)[0].to;
    expect(travel(w, next)).toBe(true);
    expect(w.battle).toBeUndefined();
    expect(home.siege).toBeUndefined();
    expect(w.enemies.some((e) => e.host)).toBe(false);
    expect(w.allies.some((x) => x.post)).toBe(false);
    expect(notices(w).some((t) => /^Without you, /.test(t))).toBe(true);
    expect(notices(w).some((t) => /is gone from/.test(t))).toBe(false);
  });

  it('YOU WALK OUT with some of them down: the weights are handed what still stood, exactly as when you fall (the end-of-phase audit: a road gate settled the host whole)', () => {
    // (three ways out of the same battle, three of the host down in each: by a road's gate, by the battle's own leaving, and whole)
    const out = (how: 'gate' | 'left' | 'whole') => {
      const { w, o, home, a } = besieged();
      a.people = home.people * 1.5; // (a host the place can throw back only if some of it is down)
      const b = w.battle!;
      if (how !== 'whole') {
        w.players[0].invuln = 9999;
        for (let i = 0; i < 60 * 60 && w.enemies.filter((e) => e.host && !e.dead).length < 3; i++) run(w);
        let n = 0;
        for (const e of w.enemies) if (e.host && !e.dead && n < 3) { e.hp = 0; e.dead = true; n++; }
        run(w, {}, 3);
        expect(b.fell).toBeGreaterThanOrEqual(3);
        expect(w.battle).toBe(b);
      }
      const facts = o.chronicle.length;
      if (how === 'left') leaveSiege(w);
      if (how === 'whole') { delete w.battle; }
      expect(travel(w, roadsOf(o, home.node)[0].to)).toBe(true);
      expect(home.siege).toBeUndefined();
      return { people: Math.round(home.people), store: STORE(home), told: o.chronicle.slice(facts).map((f) => factWords(o, f)), said: notices(w).filter((t) => /^Without you, |is gone from/.test(t)) };
    };
    const gate = out('gate'), left = out('left'), whole = out('whole');
    expect(gate).toEqual(left);
    expect(gate.said).toHaveLength(1);
    expect(gate.said[0]).toMatch(/^Without you, /);
    // (and it is not what the whole host would have done)
    expect(gate.told).not.toEqual(whole.told);
  });

  it('a militiaman can fall, a wall\'s archer shoots from his post, and neither is one of Bone Call\'s', () => {
    const { w } = besieged();
    const b = w.battle!;
    w.cheats.god = true;
    b.next = b.t;
    const archers = w.allies.filter((x) => x.range), posts = archers.map((x) => ({ x: x.x, y: x.y }));
    const before = w.allies.filter((x) => x.post && !x.range).length;
    for (const x of w.allies.filter((q) => q.post)) { expect(x.ownerId).toBe(-1); expect(x.life).toBeGreaterThan(1e6); }
    let shots = 0;
    const standing = (): number => w.allies.filter((x) => x.post && !x.range && !x.dead).length;
    for (let i = 0; i < 60 * 200 && w.battle && standing() === before; i++) {
      run(w);
      shots += w.events.filter((e) => e.type === 'arrow').length; w.events.length = 0;
      for (const e of w.enemies) if (e.host) e.hp = e.maxHp; // (nobody of the host falls: the militia has the worst of it)
      if (w.battle) w.battle.hold = 0;
    }
    expect(standing()).toBeLessThan(before);
    if (archers.length) { expect(shots).toBeGreaterThan(0); archers.forEach((x, i) => { expect(x.x).toBe(posts[i].x); expect(x.y).toBe(posts[i].y); }); }
  });

  it('nothing of a battle is kept on a Floor or in a save: a save made in the middle wakes you with the host still at the gate', () => {
    const { w, home } = besieged();
    w.battle!.next = w.battle!.t;
    run(w, {}, 5);
    expect(hostStanding(w)).toBeGreaterThan(0);
    const text = JSON.stringify(toSave(w));
    expect(text).not.toMatch(/"battle"|"leadId"|"militia"/);
    expect(JSON.stringify(w.floor)).not.toMatch(/"battle"|"siege"|"host"/);
    const back = fromSave(JSON.parse(text), 5)!;
    const there = settlementAt(back.overworld, back.overworld.home)!;
    expect(there.siege).toEqual(home.siege);
    expect(back.battle).toBeUndefined();
    run(back);
    expect(back.battle).toMatchObject({ node: there.node, sent: 0, fell: 0 });
    // a siege a save has broken is dropped
    (there as { siege?: unknown }).siege = { by: { kind: 'settlement', id: 1 }, day: 'x', from: 0, h: { c: 'war' } };
    cleanHosts(back.overworld);
    expect(there.siege).toBeUndefined();
    // and so is a siege by somebody who is not in the world (it would bar the bed, and never be fought)
    (there as { siege?: unknown }).siege = { by: { kind: 'settlement', id: 9999 }, day: back.overworld.day, from: 0, h: { c: 'war' } };
    cleanHosts(back.overworld);
    expect(there.siege).toBeUndefined();
  });

  it('a host that turns for home on its day cuts no rest short: the days asked for are lived (the end-of-phase audit)', () => {
    const w = createWorld(7919), o = w.overworld, home = settlementAt(o, o.home)!;
    enterPlace(w, home.node);
    // a war's own host (not sent by hand) of a kingdom at peace with the place's: its reason is gone when it arrives
    const peace = crown(o, home);
    for (const f of o.feuds) if ((f.a === peace.faction && f.b === home.faction) || (f.b === peace.faction && f.a === home.faction)) f.warSince = null;
    expect(launchHost(o, peace, home, { c: 'war', k: peace.faction, roads: 2 }, 0)).toBe(true);
    const due = hostsOn(o, home)[0].day, day0 = o.day, days = Math.ceil(due - o.day) + 3;
    const cut = passTime(w, days);
    // (in this world the peace holds until the host's day: it turns for home at the gate)
    expect(cut).toBe(false);
    expect(home.siege).toBeUndefined();
    expect(o.day).toBeCloseTo(day0 + days, 6);
  });
});

describe('a camp\'s raid on your home marches too', () => {
  it('a quarter of the camp comes; thrown back at the gate, the camp is the smaller for it and nothing is robbed; nobody there, it robs as a camp always has', () => {
    for (const seed of [7919, 23757, 63352, 11, 5, 6, 8, 9]) {
      const w = createWorld(seed), o = w.overworld, home = settlementAt(o, o.home)!;
      const camp = roadsOf(o, home.node).map((r) => o.nodes[r.to]).find((n) => n.camp);
      if (!camp) continue;
      enterPlace(w, home.node);
      expect(launchHost(o, camp.id, home, { c: 'raid' })).toBe(true);
      const h = hostsOn(o, home)[0];
      expect(h.p.left).toBeCloseTo(o.day + BATTLE.raidMuster, 1);
      expect(hostAlert(o)).toMatchObject({ s: home, c: 'raid' });
      expect(hostLine(o)).not.toMatch(BLANK);
      expect(passTime(w, 60)).toBe(true);
      run(w);
      const b = w.battle!, size = camp.camp!.size, food = home.stores.food, facts = o.chronicle.length;
      expect(b.total).toBe(Math.max(BATTLE.raid.least, Math.min(BATTLE.raid.most, Math.ceil((size * BATTLE.raid.share) / BATTLE.raid.per))));
      expect(battleLine(w)!.text).not.toMatch(BLANK);
      breakHost(w);
      expect(w.battle).toBeUndefined();
      expect(camp.camp!.size).toBeCloseTo(Math.max(1, size * (1 - BATTLE.raid.share)), 6);
      expect(home.stores.food).toBeGreaterThanOrEqual(food - 1e-6);
      const held = o.chronicle.slice(facts).find((f) => f.what === 'held')!;
      expect(held).toMatchObject({ who: { id: home.id }, whom: { kind: 'place', id: camp.id } });
      expect(factWords(o, held)).toMatch(new RegExp(`^${home.name} throws back the raiders of `));
      expect(factWords(o, held)).not.toMatch(BLANK);
      // nobody there: they rob it, and it is told as it always was
      home.siege = { by: { kind: 'place', id: camp.id }, day: o.day, from: camp.id, h: { c: 'raid' } };
      const told = o.chronicle.length;
      expect(settleSiege(o, home)).toBe('raided');
      expect(o.chronicle.slice(told).map((f) => f.what)).toEqual(['robbed']);
      expect(home.siege).toBeUndefined();
      return;
    }
    throw new Error('no world of these has a bandit camp beside its home');
  });

  it('over a hundred years no siege is left at a gate and no host is left on the road long after its day', () => {
    const w = createWorld(23757), o = w.overworld, born = o.day;
    standIn(o, -1);
    for (let q = 1; q <= 400; q++) {
      advanceWorld(o, born + q * CLOCK.seasonDays);
      for (const s of o.settlements) expect(s.siege, `${s.name} in season ${q}`).toBeUndefined();
      for (const p of (o.parties ?? []).filter((x) => x.host)) expect(p.left, `a host in season ${q}`).toBeGreaterThan(o.day - CLOCK.seasonDays * 2);
    }
    expect(standsIn(o)).toBe(-1);
    expect(o.settlements.length).toBeGreaterThan(5);
  }, 60000);
});

describe('to see it without waiting a year: the inspector\'s SEND A HOST, and the test room\'s THE SIEGE', () => {
  it('SEND A HOST: the nearest kingdom that does not hold the place sends one now, on the place of yours you stand in (or your settlement, or your home)', () => {
    const w = createWorld(7919), o = w.overworld, home = settlementAt(o, o.home)!;
    expect(hostTarget(w)).toBe(home);
    expect(devClaim(w)).toMatch(/founded no settlement/);
    const said = devHost(w);
    expect(said).toMatch(new RegExp(`^The host of .+ marches on ${home.name}: at its gate in [\\d.]+ days\\.`));
    expect(said).not.toMatch(BLANK);
    const h = hostsOn(o, home)[0];
    expect(h.p.left).toBeCloseTo(o.day, 1);
    expect(h.p.host).toMatchObject({ c: 'war', test: 1 });
    expect(devHost(w)).toMatch(/already/);
    // it comes whether or not there is a war on, and is fought
    enterPlace(w, home.node);
    expect(passTime(w, 90)).toBe(true);
    run(w);
    expect(w.battle).toBeTruthy();
    expect(devHost(w)).toMatch(/at the gate of .+ already/);
  });

  it('THE SIEGE: a host of the scene\'s own strength at the gate of a town; it is fought, it ends, and falling in it starts it over', () => {
    const sc = SCENARIOS.find((s) => s.id === 'siege')!;
    const w = createTestWorld(11, 'siege'), o = w.overworld, d = settlementAt(o, o.home)!;
    expect(w.loc).toMatchObject({ kind: 'overworld', nodeId: d.node });
    expect(w.battle).toMatchObject({ total: sc.siege!.host, level: sc.enemyLevel, sent: 0 });
    expect(w.allies.filter((x) => x.post && !x.range).length).toBeGreaterThanOrEqual(BATTLE.militia.least);
    w.events.length = 0;
    breakHost(w);
    expect(w.battle).toBeUndefined();
    expect(d.siege).toBeUndefined();
    expect(notices(w).some((t) => /BREAKS AND RUNS/.test(t))).toBe(true);
    // falling in it: the scene starts over, with the host at the gate again
    const again = createTestWorld(11, 'siege');
    again.battle!.next = again.battle!.t;
    run(again, {}, 5);
    expect(hostStanding(again)).toBeGreaterThan(0);
    die(again);
    expect(again.battle).toMatchObject({ total: sc.siege!.host, sent: 0, fell: 0 });
    expect(again.players[0].dead).toBe(false);
    expect(again.enemies.some((e) => e.host)).toBe(false);
  });
});

describe('IN SIGHT OF A PLACE (Phase 4, piece 0; the owner, archive N148: "Never auto-resolve a host off-screen while the player is within active chunk-window sight of the target settlement — trigger the live siege / keep the host live on screen instead!")', () => {
  /** The first player is set down on the road to `to`, a few tiles outside the place's ground: on the land, not in the place. */
  function stepOut(w: World, home: Settlement, to: number, tiles = 6): void {
    const f = placeFloor(w, home.node)!, p = w.players[0];
    const out = roadSpots(w, home.node, to).find((s) => { const tx = s.x / TILE, ty = s.y / TILE; return tx < f.ox - tiles || ty < f.oy - tiles || tx >= f.ox + f.w + tiles || ty >= f.oy + f.h + tiles; })!;
    p.x = out.x; p.y = out.y;
    run(w, {}, 2);
    expect(w.loc.kind).toBe('land');
  }
  /** The road the host comes by, as the place sees it: the neighbour it comes from. */
  const cameBy = (o: Overworld, home: Settlement): number => { const p = hostsOn(o, home)[0].p; return p.via.length ? p.via[p.via.length - 1] : p.from; };

  it('the owner\'s exact case: standing just outside the wall on the host\'s day, nothing is settled: the clock stops, the host waits at the gate, and the battle is fought', () => {
    const { w, o, home, day } = marched();
    stepOut(w, home, roadsOf(o, home.node)[0].to);
    expect(sightOf(w)).toContain(home.node);
    const facts = o.chronicle.length, people = home.people;
    expect(passTime(w, 60)).toBe(true);
    expect(o.day).toBeCloseTo(day, 5);
    expect(home.siege).toBeTruthy();
    expect(o.chronicle.length).toBe(facts);
    expect(notices(w).some((t) => /A HOST IS AT THE GATES OF/.test(t))).toBe(true);
    run(w);
    expect(w.loc.kind).toBe('land');
    expect(w.battle).toMatchObject({ node: home.node });
    expect(w.allies.some((a) => a.kind === 'militia')).toBe(true);
    expect(home.people).toBe(people);
    // fought from outside the wall, it ends as any battle does
    w.players[0].invuln = 9999;
    breakHost(w);
    expect(w.battle).toBeUndefined();
    expect(home.siege).toBeUndefined();
    expect(notices(w).some((t) => /BREAKS AND RUNS/.test(t))).toBe(true);
    expect(w.enemies.some((e) => e.host)).toBe(false);
  });

  it('the clock\'s own running stops on the host\'s day for a place in sight, and a rest beside the road does not sleep past it', () => {
    const { w, o, home, day } = marched();
    stepOut(w, home, roadsOf(o, home.node)[0].to);
    stepWorld(w, CLOCK.seasonDays * 40);
    expect(o.day).toBeCloseTo(day, 5);
    expect(home.siege).toBeTruthy();
  });

  it('THE SAME BODIES: the soldiers who marched up the road in your sight are the host at the gate, never taken off and made again', () => {
    const { w, o, home, day } = marched();
    const by = cameBy(o, home), party = hostsOn(o, home)[0].p.id;
    w.cheats.god = true;
    stepOut(w, home, by, 9);
    expect(passTime(w, day - o.day - 0.06)).toBe(false);
    w.cheats.roads = false;
    let marching: number[] = [];
    for (let i = 0; i < 900 && !home.siege && !w.battle; i++) { run(w); const now = w.enemies.filter((e) => e.party === party && !e.dead).map((e) => e.id); if (now.length) marching = now; }
    expect(marching.length).toBeGreaterThan(0);
    run(w, {}, 2);
    const b = w.battle!;
    expect(b).toMatchObject({ node: home.node });
    const host = w.enemies.filter((e) => e.host && !e.dead).map((e) => e.id);
    for (const id of marching) expect(host).toContain(id);
    expect(b.sent).toBe(host.length);
    expect(w.enemies.some((e) => e.party === party)).toBe(false);
    expect(w.floor.land!.musters.has(party)).toBe(false);
    // they come on with the first wave, and the battle counts every one of them exactly once
    breakHost(w);
    expect(w.battle).toBeUndefined();
    expect(b.fell).toBeLessThanOrEqual(b.total);
  });

  it('YOU ARE GONE is the place passing out of sight: it is settled once, and only once, with what still stood', () => {
    const { w, o, home } = marched();
    stepOut(w, home, roadsOf(o, home.node)[0].to);
    expect(passTime(w, 60)).toBe(true);
    run(w);
    expect(w.battle).toBeTruthy();
    w.events.length = 0;
    const heard: string[] = [];
    for (let i = 0; i < 4 && w.battle; i++) { goFar(w); heard.push(...notices(w)); w.events.length = 0; }
    for (let i = 0; i < 700 && w.battle; i++) { run(w); heard.push(...notices(w)); w.events.length = 0; }
    expect(w.battle).toBeUndefined();
    expect(home.siege).toBeUndefined();
    expect(heard.filter((t) => /^Without you, |is gone from/.test(t))).toHaveLength(1);
    expect(sightOf(w)).not.toContain(home.node);
    expect(w.enemies.some((e) => e.host)).toBe(false);
  });

  it('a step back and forth over the edge of sight is not leaving: the place stays in sight a few seconds', () => {
    const { w, home } = marched();
    expect(sightOf(w)).toEqual([home.node]);
    const p = w.players[0], was = { x: p.x, y: p.y };
    p.x += 60 * TILE; // (two chunks off: its ground is out of the square, and still on the map)
    run(w, {}, 30);
    if (w.floor.land!.stands.some((s) => s.node === home.node)) expect(sightOf(w)).toContain(home.node);
    p.x = was.x; p.y = was.y;
    run(w, {}, 2);
    expect(sightOf(w)[0]).toBe(home.node);
  });

  it('a save made in sight of the gate wakes with the host still at it, and the battle begins', () => {
    const { w, o, home } = marched();
    stepOut(w, home, roadsOf(o, home.node)[0].to);
    expect(passTime(w, 60)).toBe(true);
    const back = fromSave(JSON.parse(JSON.stringify(toSave(w))), 5)!;
    const there = settlementAt(back.overworld, back.overworld.home)!;
    expect(back.loc.kind).toBe('land');
    expect(there.siege).toBeTruthy();
    run(back, {}, 2);
    expect(there.siege).toBeTruthy();
    expect(back.battle).toMatchObject({ node: there.node });
  });

  it('nobody in sight: it is settled by the weights on its day, exactly as before', () => {
    const { w, o, home } = marched();
    for (let i = 0; i < 5; i++) goFar(w);
    expect(sightOf(w)).not.toContain(home.node);
    expect(passTime(w, 60)).toBe(false);
    expect(home.siege).toBeUndefined();
    expect(hostsOn(o, home)).toHaveLength(0);
    expect(w.battle).toBeUndefined();
  });
});
