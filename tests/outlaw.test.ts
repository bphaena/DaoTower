// AN OUTLAW'S CAMP, THIN (Phase 3 of the overworld, piece 5; docs/OVERWORLD_PHASE3.md; the owner, archive N141:
// "small and gives a fun outlaw payoff right away"). A camp you have beaten is broken at its fire (as always) or
// kept: you are its chief. What a chief has (a bed, the band, a share of what it takes) and what it costs (a price
// on your head; soldiers who march on it, met at the fire if you are there).
import { describe, expect, it } from 'vitest';
import { BATTLE } from '../src/data/battle';
import { ECON, GOOD_THING } from '../src/data/economy';
import { OUTLAW } from '../src/data/outlaw';
import { GOODS, RULES } from '../src/data/overworld';
import { PARTIES } from '../src/data/parties';
import { atlasOf, placeLines } from '../src/sim/atlas';
import { cleanHosts, hostAlert, hostLine, hostsOn, launchHost, settleSiege, standIn } from '../src/sim/battle';
import { passTime } from '../src/sim/calendar';
import { killEnemy } from '../src/sim/core';
import { factWords } from '../src/sim/inspect';
import { packCount } from '../src/sim/inventory';
import { campFolk, campHere, canKeep, folkOf, mineOf, ownCamp } from '../src/sim/outlaw';
import { isKingdom, roadsFrom, roadsOf, settlementAt, type Overworld, type Ref, type Settlement } from '../src/sim/overworld';
import { cleanParties, launch, sendParty, stepRoads } from '../src/sim/parties';
import { bedOf, sleep, wakeInBed } from '../src/sim/rest';
import { fromSave, toSave } from '../src/sim/save';
import { battleLine, devHost, hostStanding } from '../src/sim/siege';
import { BAND, createWorld, enterPlace, enterTower, isWild, segmentAt, wikiEntries } from '../src/sim/sim';
import { floorPurse } from '../src/sim/ceiling';
import { lieInWait } from '../src/sim/travel';
import { lawOf, priceBy, pricesOn } from '../src/sim/wanted';
import type { World } from '../src/sim/types';
import { advanceWorld } from '../src/sim/worldgen';
import { nextSeason } from '../src/sim/clock';
import { atFire, die, run } from './helpers';
import { hereFloor } from '../src/sim/here';

const BLANK = /undefined|NaN|null|\[object/;
const S = (s: Settlement): Ref => ({ kind: 'settlement', id: s.id });
const P = (id: number): Ref => ({ kind: 'place', id });
const notices = (w: World): string[] => w.events.filter((e) => e.type === 'notice').map((e) => (e as { text: string }).text);
const band = (w: World) => w.enemies.filter((e) => e.slot! >= BAND);
const wilds = (o: Overworld) => o.nodes.filter((n) => isWild(o, n.id));
/** A world with a camp (a stronghold if asked) in a wild place, the party standing in it. */
function atCamp(seed = 77123, hold = false, size = 30): { w: World; o: Overworld; node: number } {
  const w = createWorld(seed), o = w.overworld;
  const n = wilds(o).find((x) => x.camp && !!x.camp.name === hold) ?? wilds(o).find((x) => !x.mark && roadsOf(o, x.id).length > 0)!;
  n.camp = hold ? { since: o.day - 60 * 30, size: 70, name: n.camp?.name ?? 'Black Knife Hold' } : { since: o.day - 60 * 3, size };
  w.cheats.roads = true; // (a test's walk is on a clear road)
  enterPlace(w, n.id);
  return { w, o, node: n.id };
}
/** The same, with every bandit of it beaten: the fire asks. */
function beaten(seed = 77123, hold = false, size = 30): { w: World; o: Overworld; node: number } {
  const m = atCamp(seed, hold, size), p = m.w.players[0];
  for (const e of band(m.w)) killEnemy(m.w, e, p);
  run(m.w, {}, 2);
  return m;
}
/** The same, kept: the party is its chief. */
function chief(seed = 77123, hold = false, size = 30): { w: World; o: Overworld; node: number } {
  const m = beaten(seed, hold, size);
  atFire(m.w, 'keep');
  expect(m.o.nodes[m.node].camp?.own).toBe(true);
  return m;
}
/** The nearest settlement of a kingdom to a place. */
function crownNear(o: Overworld, node: number): Settlement {
  const far = roadsFrom(o, node);
  return o.settlements.filter((a) => isKingdom(o, a.faction) && far[a.node] > 0).sort((x, y) => far[x.node] - far[y.node] || y.people - x.people || x.id - y.id)[0];
}

describe('a beaten camp: "at its fire, break it (as now) or keep it" (the plan, piece 5)', () => {
  it('the last bandit down, the camp is beaten and not broken: the fire asks, and breaking it there is what it always was', () => {
    const { w, o, node } = atCamp(), p = w.players[0];
    for (const e of band(w).slice(1)) killEnemy(w, e, p);
    run(w, {}, 2);
    expect(w.events.some((e) => e.type === 'camp')).toBe(false);
    w.events.length = 0;
    killEnemy(w, band(w).find((e) => !e.dead)!, p);
    run(w, {}, 2);
    expect(o.nodes[node].camp).not.toBe(null);
    expect(w.events.filter((e) => e.type === 'camp')).toHaveLength(1);
    expect(w.events.find((e) => e.type === 'camp')).toMatchObject({ beaten: true });
    expect(hereFloor(w).def.objective).toMatch(/break it, or keep it/);
    // a chest of what its band had taken: it lies at the fire when the camp is broken, every unit of it
    o.nodes[node].camp!.chest = [7, 0, 3, 0, 40];
    const gems = () => w.pickups.filter((k) => k.kind === 'gems').reduce((n, k) => n + (k.value ?? 0), 0), before = gems();
    w.events.length = 0;
    atFire(w, 'break');
    expect(o.nodes[node].camp).toBe(null);
    expect(ownCamp(o)).toBe(null);
    expect(gems() - before).toBeGreaterThanOrEqual(40);
    expect(o.chronicle[o.chronicle.length - 1]).toMatchObject({ what: 'cleared', who: { kind: 'party' } });
    expect(w.events.some((e) => e.type === 'camp' && !e.beaten && !e.kept)).toBe(true);
    expect(p.menu).toBeNull();
  });

  it('nothing is asked while one of the band stands, in the test room, or of a party that has a camp already', () => {
    const { w } = atCamp(), p = w.players[0], fire = hereFloor(w).props.find((q) => q.kind === 'building' && q.look === 'camp')!;
    p.x = fire.x; p.y = fire.y + 48;
    for (const e of band(w)) { e.x = fire.x + 2000; e.y = fire.y + 2000; } // (far off: nobody strikes the one who tries the fire)
    run(w, { interact: true });
    expect(p.menu).toBeNull();
    // a party that is chief of one camp already: the next camp it beats is broken at once, as it always was
    const m = chief(), o = m.o, other = wilds(o).find((n) => n.id !== m.node && !n.mark && !n.camp && roadsOf(o, n.id).length > 0)!;
    other.camp = { since: o.day - 100, size: 30 };
    expect(canKeep(m.w)).toBe(false);
    enterPlace(m.w, other.id);
    for (const e of band(m.w)) killEnemy(m.w, e, m.w.players[0]);
    run(m.w, {}, 2);
    expect(other.camp).toBe(null);
    expect(o.nodes[m.node].camp?.own).toBe(true);
  });

  it('walking away from a beaten camp decides nothing: it stands, and its fire still asks when you come back before the band has', () => {
    const { w, o, node } = beaten();
    enterPlace(w, o.home);
    expect(o.nodes[node].camp).not.toBe(null);
    enterPlace(w, node);
    expect(band(w).filter((e) => !e.dead)).toHaveLength(0);
    atFire(w, 'keep');
    expect(o.nodes[node].camp?.own).toBe(true);
  });
});

describe('keeping it: one camp in a world, kept with the world like a deed', () => {
  it('half of the band yields, a stronghold keeps its name, the chief\'s share of its chest is yours at once, and nobody there is an enemy', () => {
    for (const hold of [false, true]) {
      const { w, o, node } = beaten(77123, hold), camp = o.nodes[node].camp!, size = camp.size;
      camp.chest = [10, 0, 3, 0, 41];
      w.events.length = 0;
      atFire(w, 'keep');
      expect(camp.own).toBe(true);
      expect(camp.size).toBe(Math.max(OUTLAW.least, Math.round(size * OUTLAW.yield)));
      // ("a fun outlaw payoff right away": the chief's share of what lay in the chest waits at the fire; nothing is made or lost)
      expect(camp.mine).toEqual([5, 0, 1, 0, 20]);
      expect(camp.chest).toEqual([5, 0, 2, 0, 21]);
      expect(!!camp.name).toBe(hold);
      expect(ownCamp(o)?.id).toBe(node);
      expect(canKeep(w)).toBe(false);
      expect(w.events.find((e) => e.type === 'camp')).toMatchObject({ kept: true });
      expect(w.events.some((e) => e.type === 'save')).toBe(true);
      expect(w.players[0].menu).toBeNull();
      // the band at the fire: fighters of your side, with a post
      const folk = w.allies.filter((a) => a.kind === 'outlaw');
      expect(folk).toHaveLength(folkOf(camp));
      expect(folk.every((a) => !!a.post && a.ownerId === -1 && (a.hp ?? 0) > 0)).toBe(true);
      // come back another day: no bandit is drawn, the folk sit there, the place says whose it is
      enterPlace(w, o.home); passTime(w, 3); enterPlace(w, node);
      expect(band(w)).toHaveLength(0);
      expect(w.allies.filter((a) => a.kind === 'outlaw')).toHaveLength(folkOf(camp));
      expect(hereFloor(w).props.find((q) => q.kind === 'building' && q.look === 'camp')!.name).toBe(hold ? `${camp.name}, yours` : 'Your camp');
      expect(hereFloor(w).def.objective).toMatch(/^Your camp/);
      const lines = placeLines(w, node).join(' ');
      expect(lines).toMatch(/YOURS: a band of about/);
      expect(lines).not.toMatch(BLANK);
      expect(atlasOf(w).places.find((q) => q.id === node)).toBeTruthy();
    }
  });

  it('the camp is saved with the world, and a broken save is cleaned: one camp of your own, a share only where it is yours', () => {
    const { w, o, node } = chief(), camp = o.nodes[node].camp!;
    camp.mine = [3, 0, 1, 0, 25];
    const back = fromSave(JSON.parse(JSON.stringify(toSave(w))), 5)!.overworld;
    expect(back.nodes[node].camp).toMatchObject({ own: true, mine: [3, 0, 1, 0, 25] });
    // broken: a second "own", a share at a camp that is nobody's, a share that is no list of five, soldiers at a camp that is not yours
    const other = o.nodes.find((n) => n.id !== node && !n.camp && !settlementAt(o, n.id))!;
    other.camp = { since: 1, size: 20, own: true, mine: [1, 1, 1, 1, 1] };
    camp.mine = [1, 2] as never;
    const a = crownNear(o, node), third = o.nodes.find((n) => n.id !== node && n.id !== other.id && !n.camp && !settlementAt(o, n.id))!;
    third.camp = { since: 1, size: 20, mine: [5, 5, 5, 5, 5], siege: { by: S(a), day: 1, from: 0, h: { c: 'camp' } } };
    cleanParties(o); cleanHosts(o);
    expect(o.nodes.filter((n) => n.camp?.own)).toHaveLength(1);
    expect(o.nodes.filter((n) => n.camp?.mine && !n.camp.own)).toHaveLength(0);
    expect(camp.mine).toBeUndefined();
    expect(third.camp.mine).toBeUndefined();
    expect(third.camp.siege).toBeUndefined();
  });
});

describe('what a chief has: the band, a share of what it takes, a bed', () => {
  /** The chief's camp with its band on a road, and a carriage of somebody's about to come along it. */
  function onRoad(seed = 77123): { w: World; o: Overworld; node: number; to: number; a: Settlement } {
    const m = chief(seed), o = m.o;
    o.nodes[m.node].camp!.size = 80; // (a strong band: it stops whatever has no guards)
    o.parties = [];
    launch(o);
    const mine = o.parties!.find((p) => p.kind === 'band' && p.from === m.node)!;
    expect(mine, 'the camp of your own still sends its band').toBeTruthy();
    const a = o.settlements.find((s) => !s.home && !s.steward && isKingdom(o, s.faction))!;
    return { ...m, to: mine.to, a };
  }

  it('of what the band takes, the chief\'s share waits at the fire, the rest is the band\'s, and all of it was really taken', () => {
    const { w, o, node, to, a } = onRoad(), camp = o.nodes[node].camp!;
    delete camp.chest;
    const p = sendParty(o, 'carriage', S(a), [node, to], o.day + 2, P(to), 0, { cargo: [9, 0, 4, 1], gems: 90 })!;
    stepRoads(o, o.day + 2.5);
    expect(p.hit).toBe(node);
    const took = [4, 0, 2, 0, 90]; // (half of each good, in whole units; a strongbox whole: src/sim/parties.ts)
    const mine = took.map((n) => Math.floor(n * OUTLAW.share));
    expect(camp.mine).toEqual(mine);
    expect(camp.chest).toEqual(took.map((n, k) => n - mine[k]));
    expect(mineOf(camp)).toEqual({ goods: { food: 2, wood: 1 }, gems: 45, any: true });
    // ...and it is on the chief's head with the kingdom whose cart it was: a share of its worth at the usual prices
    const worth = 4 * ECON.base.food + 2 * ECON.base.wood + 90;
    expect(priceBy(o, lawOf(o, a))).toBe(Math.round(worth * OUTLAW.blame));
    expect(pricesOn(o)).toHaveLength(1);
    // the chief takes it at the fire: into the pack and the purse, and nothing is left to take twice
    const pl = w.players[0], gems = pl.gems, food = packCount(pl, GOOD_THING.food), wood = packCount(pl, GOOD_THING.wood);
    atFire(w, 'take');
    expect(pl.gems - gems).toBe(45);
    expect(packCount(pl, GOOD_THING.food) - food).toBe(2);
    expect(packCount(pl, GOOD_THING.wood) - wood).toBe(1);
    expect(camp.mine).toBeUndefined();
    const after = pl.gems;
    atFire(w, 'take');
    expect(pl.gems).toBe(after);
  });

  it('the band lets the carts of your home go by, and never bars your own way; a camp that is nobody\'s own keeps everything and blames nobody', () => {
    const { w, o, node, to } = onRoad(), camp = o.nodes[node].camp!, home = settlementAt(o, o.home)!;
    delete camp.chest;
    const p = sendParty(o, 'carriage', S(home), [node, to], o.day + 2, P(to), 0, { gems: 90 })!;
    stepRoads(o, o.day + 2.5);
    expect(p.gems).toBe(90);
    expect(camp.chest).toBeUndefined();
    expect(pricesOn(o)).toHaveLength(0);
    // lying in wait on that road, nobody of your own band stops you and your band is not yours to stop
    w.cheats.roads = false;
    expect(lieInWait(w, to)).toBe(true);
    expect(w.loc.kind).toBe('overworld');
    expect(w.players[0].menu).toBeNull(); // (a band is not watched for, and nobody asks anything of the one who watches)
    // a camp that is not yours: its chest gets the whole, and nobody has a price for it
    const b = atCamp(4242), bo = b.o;
    bo.nodes[b.node].camp!.size = 80;
    bo.parties = []; launch(bo);
    const theirs = bo.parties!.find((q) => q.kind === 'band' && q.from === b.node)!, s2 = bo.settlements.find((s) => !s.home && isKingdom(bo, s.faction))!;
    delete bo.nodes[b.node].camp!.chest;
    sendParty(bo, 'carriage', S(s2), [b.node, theirs.to], bo.day + 2, P(theirs.to), 0, { gems: 90 });
    stepRoads(bo, bo.day + 2.5);
    expect(bo.nodes[b.node].camp!.chest).toEqual([0, 0, 0, 0, 90]);
    expect(bo.nodes[b.node].camp!.mine).toBeUndefined();
    expect(pricesOn(bo)).toHaveLength(0);
  });

  it('what is left lying is drunk away season by season, so the fire never holds more than about a year\'s share; and a year of it is less than the outlaw\'s ceiling', () => {
    const { o, node } = chief(), camp = o.nodes[node].camp!;
    camp.mine = [1000, 1000, 1000, 1000, 1000];
    launch(o);
    expect(camp.mine).toEqual(new Array(5).fill(Math.floor(1000 * (1 - PARTIES.band.spend))));
    // TWENTY YEARS of a live world with a camp of your own in it (a big one, never stormed, never fetched from: the
    // most a fire could ever hold): what waits there stays whole and finite, and at its fullest is worth less than
    // ONE CLIMB OF THE TOWER'S FIRST LAND, its poorest floors (the measure of tests/roads.test.ts: an outlaw's ceiling)
    delete camp.mine;
    let most = 0, seasons = 0;
    for (let i = 0; i < 80; i++) {
      const c = o.nodes[node].camp;
      if (!c?.own) break;
      c.size = 80; standIn(o, -1);
      for (const p of o.parties ?? []) if (p.host?.c === 'camp') p.guards = 0; // (soldiers on their way are not what is measured here)
      o.parties = (o.parties ?? []).filter((p) => p.host?.c !== 'camp');
      advanceWorld(o, nextSeason(o.day));
      seasons++;
      const m = o.nodes[node].camp?.mine;
      if (!m) continue;
      expect(m.every((x) => Number.isInteger(x) && x >= 0)).toBe(true);
      most = Math.max(most, GOODS.reduce((sum, g, k) => sum + m[k] * ECON.base[g], 0) + m[4]);
    }
    const climb = createWorld(77123);
    let tower = 0;
    for (let f = 0; f < segmentAt(climb.run, 0).floors.length; f++) { enterTower(climb, 0, f); tower += floorPurse(climb); }
    console.log(`a chief's fire over ${seasons} seasons, never fetched from: at most ${Math.round(most)} gems' worth waited there; one climb of the Tower's first land: ${Math.round(tower)}`);
    expect(seasons).toBeGreaterThan(8);
    expect(most).toBeGreaterThan(0);
    expect(most).toBeLessThanOrEqual(tower);
  });

  it('a bed at the fire: a night there mends you, it is the bed you wake in after a death, and it is forgotten when the camp is', () => {
    const { w, o, node } = chief(), p = w.players[0];
    p.hp = 1;
    const day = o.day;
    atFire(w, 'sleep');
    expect(o.day).toBeGreaterThan(day);
    expect(p.hp).toBe(p.maxHp);
    expect(bedOf(w)).toBe(node);
    // a death far away, in the Tower: you wake at your fire
    enterPlace(w, o.home);
    enterTower(w, 0, 0);
    die(w);
    run(w, {}, 200);
    expect(w.loc).toMatchObject({ kind: 'overworld', nodeId: node });
    expect(p.dead).toBe(false);
    // the camp gone: the home's bed
    o.nodes[node].camp = null;
    expect(bedOf(w)).toBe(o.home);
  });

  it('sending the band away: the camp is no more, the road is open, and the chronicle says who cleared it', () => {
    const { w, o, node } = chief(), facts = o.chronicle.length;
    o.parties = []; launch(o);
    expect(o.parties!.some((p) => p.kind === 'band' && p.from === node)).toBe(true);
    atFire(w, 'leave');
    expect(o.nodes[node].camp).toBe(null);
    expect(ownCamp(o)).toBe(null);
    expect(o.parties!.some((p) => p.kind === 'band' && p.from === node)).toBe(false);
    expect(o.chronicle.slice(facts).map((f) => f.what)).toEqual(['cleared']);
    expect(w.allies.some((a) => a.kind === 'outlaw')).toBe(false);
    expect(canKeep(w)).toBe(true);
    expect(notices(w).join(' ')).toMatch(/send the band away/);
  });

  it('the wiki has its page, found at a fire that asks; every number on it is the game\'s own', () => {
    const { w } = beaten(), p = w.players[0];
    const page = () => wikiEntries(w, p, 'overworld').find((e) => e.key === 'overworld:life:outlaw')!;
    expect(page().known).toBe(false);
    atFire(w, 'keep');
    expect(page().known).toBe(true);
    const all = page().lines.map((l) => l.text).join(' ');
    expect(all).not.toMatch(BLANK);
    expect(all).toMatch(new RegExp(`${Math.round(OUTLAW.share * 100)}% of that is put by for you`));
    expect(all).toMatch(new RegExp(`${Math.round(OUTLAW.blame * 100)}% of its worth`));
    const keys = new Set(wikiEntries(w, p, 'overworld').map((e) => e.key));
    for (const l of page().lines) if (l.to) expect(keys.has(l.to), l.to).toBe(true);
  });
});

describe('what it costs: "kingdoms storm camps as they always have, and a storming is piece 3\'s battle, with you in it if you are there"', () => {
  /** A chief's camp with the soldiers of the nearest kingdom sent on it today (no muster), the party standing in it. */
  function stormed(seed = 77123): { w: World; o: Overworld; node: number; a: Settlement; day: number } {
    const m = chief(seed), a = crownNear(m.o, m.node);
    expect(launchHost(m.o, a, m.node, { c: 'camp', test: 1 }, 0)).toBe(true);
    return { ...m, a, day: hostsOn(m.o, m.node)[0].day };
  }

  it('the soldiers march: they are told in red, on the map and at the fire, and a second lot is not sent while the first is on the road', () => {
    const { w, o, node, a } = stormed();
    const alert = hostAlert(o)!;
    expect(alert).toMatchObject({ node, by: a.name, c: 'camp' });
    expect(alert.s).toBeUndefined();
    expect(hostLine(o)).toMatch(new RegExp(`^THE HOST OF ${a.name.toUpperCase()} MARCHES ON YOUR CAMP: AT ITS FIRE IN \\d+ DAYS?$`));
    expect(placeLines(w, node).join(' ')).toMatch(new RegExp(`SOLDIERS MARCH ON IT: those of ${a.name}, at its fire in`));
    expect(launchHost(o, a, node, { c: 'camp', test: 1 }, 0)).toBe(true);
    expect(hostsOn(o, node)).toHaveLength(1);
    // the year's rule of camps sends them by the same hand, and clears nothing itself while they march
    expect(o.nodes[node].camp?.own).toBe(true);
  });

  it('nobody of yours at the fire on their day: the camp is cleared, as the rule of camps always cleared one', () => {
    const { w, o, node, a, day } = stormed(), facts = o.chronicle.length;
    enterPlace(w, o.home);
    passTime(w, day - o.day + 0.5);
    expect(o.nodes[node].camp).toBe(null);
    const told = o.chronicle.slice(facts).filter((f) => f.what === 'cleared');
    expect(told).toHaveLength(1);
    expect(told[0]).toMatchObject({ who: S(a), where: node });
    expect(factWords(o, told[0])).not.toMatch(BLANK);
    expect(ownCamp(o)).toBe(null);
  });

  it('a rest at the fire never sleeps past them (the owner\'s guard, archive N142): you wake for your own battle, and nobody sleeps with them at the edge', () => {
    const { w, o, node, day } = stormed(), camp = o.nodes[node].camp!;
    expect(passTime(w, day - o.day + 5)).toBe(true);
    expect(o.day).toBeCloseTo(day, 6);
    expect(camp.siege).toMatchObject({ h: { c: 'camp' } });
    expect(notices(w).join(' ')).toMatch(/SOLDIERS ARE AT YOUR CAMP/);
    w.run.woke = o.day - 1;
    expect(sleep(w)).toBe(false);
    expect(o.day).toBeCloseTo(day, 6);
  });

  it('the battle at the fire: the band stands with you; half of them down and the camp has held, and the chronicle says so', () => {
    const { w, o, node, a, day } = stormed(), camp = o.nodes[node].camp!, facts = o.chronicle.length, p = w.players[0];
    passTime(w, day - o.day + 1);
    w.events.length = 0;
    run(w);
    const b = w.battle!;
    expect(b).toMatchObject({ node, camp: true, by: a.name });
    const fire = hereFloor(w).props.find((q) => q.kind === 'building' && q.look === 'camp')!;
    expect(Math.hypot(b.sx - fire.x, b.sy - (fire.y + 48))).toBeLessThan(48 * 3);
    expect(b.militia).toBe(folkOf(camp));
    expect(b.total).toBeGreaterThanOrEqual(BATTLE.host.base);
    expect(b.total).toBeLessThanOrEqual(BATTLE.host.most);
    expect(w.events.find((e) => e.type === 'siege')).toMatchObject({ what: 'begun', title: 'SOLDIERS AT YOUR CAMP' });
    expect(battleLine(w)!.text).not.toMatch(BLANK);
    // they come in waves; cut down half of them
    p.x = b.sx; p.y = b.sy;
    for (let i = 0; i < 4000 && w.battle; i++) {
      run(w, {}, 5);
      p.hp = p.maxHp; p.x = b.sx; p.y = b.sy;
      for (const e of w.enemies) if (e.host && !e.dead && w.battle && w.battle.fell < Math.ceil(b.total * BATTLE.breakAt)) { killEnemy(w, e, p); }
    }
    expect(w.battle).toBeUndefined();
    expect(camp.siege).toBeUndefined();
    expect(o.nodes[node].camp?.own).toBe(true);
    const told = o.chronicle.slice(facts).filter((f) => f.what === 'held');
    expect(told).toHaveLength(1);
    expect(told[0]).toMatchObject({ who: P(node), whom: S(a), why: { k: 'fought' } });
    expect(factWords(o, told[0])).toMatch(/^The outlaws of .+ throw back the soldiers of .+ at their fire\.$/);
    expect(hostStanding(w)).toBe(0);
    // those of the band still alive sit down at the fire again
    expect(w.allies.filter((x) => x.kind === 'outlaw' && !x.dead).length).toBeGreaterThan(0);
    expect(w.events.some((e) => e.type === 'siege' && e.what === 'held')).toBe(true);
  });

  it('fall, or lose the fire, and the camp is cleared: the place is the wilds again under your feet', () => {
    // you fall
    const m = stormed(), facts = m.o.chronicle.length;
    passTime(m.w, m.day - m.o.day + 1);
    run(m.w);
    expect(m.w.battle?.camp).toBe(true);
    die(m.w);
    run(m.w, {}, 200);
    expect(m.o.nodes[m.node].camp).toBe(null);
    expect(m.o.chronicle.slice(facts).some((f) => f.what === 'cleared')).toBe(true);
    expect(bedOf(m.w)).toBe(m.o.home);
    // they hold the fire with nobody of yours at it
    const n = stormed(4242);
    passTime(n.w, n.day - n.o.day + 1);
    run(n.w);
    const b = n.w.battle!, p = n.w.players[0];
    n.w.allies = n.w.allies.filter((x) => x.kind !== 'outlaw'); // (the band at the fire has fallen)
    // (the far corner of the camp's own ground from the fight)
    const cf = hereFloor(n.w), cx = cf.ox * 48, cy = cf.oy * 48;
    for (let i = 0; i < 6000 && n.w.battle; i++) { p.x = cx + (b.gx > b.sx ? 60 : (cf.w - 2) * 48); p.y = cy + (b.gy > b.sy ? 60 : (cf.h - 2) * 48); p.hp = p.maxHp; p.invuln = 5; run(n.w, {}, 5); }
    expect(n.w.battle).toBeUndefined();
    expect(n.o.nodes[n.node].camp).toBe(null);
    expect(n.w.events.some((e) => e.type === 'siege' && e.what === 'lost' && e.title === 'YOUR CAMP IS BROKEN')).toBe(true);
    expect(hereFloor(n.w).props.some((q) => q.kind === 'building' && q.look === 'camp')).toBe(false);
    expect(n.w.loc).toMatchObject({ kind: 'overworld', nodeId: n.node });
  });

  it('the rule of camps sends soldiers instead of clearing a camp of your own by a sum; a camp that is not yours is cleared as before', () => {
    // (the year's rule, with its dice forced: a mighty kingdom next door and a tiny camp)
    const { o, node } = chief(), camp = o.nodes[node].camp!, sent = hostsOn(o, node).length;
    camp.size = 1;
    const was = RULES.camp.clearChance;
    (RULES.camp as { clearChance: number }).clearChance = 1;
    try {
      standIn(o, -1);
      for (let i = 0; i < 8 && !hostsOn(o, node).length && o.nodes[node].camp; i++) advanceWorld(o, nextSeason(o.day));
    } finally { (RULES.camp as { clearChance: number }).clearChance = was; }
    // either the soldiers are on the road, or they have been and it is cleared: never cleared without them
    const marched = hostsOn(o, node).length > sent, cleared = !o.nodes[node].camp;
    expect(marched || cleared).toBe(true);
    if (cleared) expect(o.chronicle.some((f) => f.what === 'cleared' && f.where === node && f.who?.kind === 'settlement')).toBe(true);
  });

  it('the inspector\'s SEND A HOST, standing in your camp, sends soldiers on it; and what is told is whole', () => {
    const { w, o, node } = chief();
    const said = devHost(w);
    expect(said).toMatch(/^The soldiers of .+ march on your camp: at its fire in [\d.]+ days\.$/);
    expect(hostsOn(o, node)).toHaveLength(1);
    expect(devHost(w)).toBe('Soldiers are on the road to your camp already.');
    expect(settleSiege(o, node)).toBe(''); // (nothing waits at the fire yet: nothing is settled)
    expect(campHere(w)).toBeTruthy();
    campFolk(w, 1); // (asked twice, the band at the fire is not doubled)
    expect(w.allies.filter((a) => a.kind === 'outlaw')).toHaveLength(folkOf(o.nodes[node].camp!));
  });
});

describe('the end-of-phase audit of Phase 3: what a fresh reviewer found', () => {
  it('raiders who set out from a camp before it was yours do not rob your home once you are its chief', () => {
    for (const seed of [23757, 7919, 63352, 11, 5, 6, 8, 9]) {
      const w = createWorld(seed), o = w.overworld, home = settlementAt(o, o.home)!;
      const camp = roadsOf(o, home.node).map((r) => o.nodes[r.to]).find((n) => n.camp);
      if (!camp) continue;
      w.cheats.roads = true;
      expect(launchHost(o, camp.id, home, { c: 'raid' })).toBe(true);
      const due = hostsOn(o, home)[0].day;
      camp.camp!.own = true; // (kept while they were on their way)
      const stores = { ...home.stores }, facts = o.chronicle.length;
      // the party is away on their day (in the camp itself)
      enterPlace(w, camp.id);
      passTime(w, due - o.day + 0.5);
      expect(home.siege).toBeUndefined();
      expect(hostsOn(o, home)).toHaveLength(0);
      expect(o.chronicle.slice(facts).some((f) => f.what === 'robbed' && f.whom?.kind === 'settlement' && f.whom.id === home.id)).toBe(false);
      for (const g of GOODS) expect(home.stores[g]).toBeGreaterThanOrEqual(Math.floor(stores[g] * 0.9)); // (what a few days eat, never a robbery's share)
      return;
    }
    throw new Error('no world with a camp beside its home');
  });

  it('a loaded world drops a party that could never leave the roads: a place past its last, a day years off, a number twice', () => {
    const w = createWorld(7919), o = w.overworld, home = settlementAt(o, o.home)!, to = roadsOf(o, home.node)[0].to;
    o.parties = [];
    const mk = () => sendParty(o, 'caravan', S(home), [home.node, to], o.day + 1, P(to), 3)!;
    const good = mk(), past = mk(), late = mk(), old = mk(), twin = mk();
    past.at = 99; late.left = o.day + 1e9; old.left = -1e6; twin.id = good.id;
    cleanParties(o);
    expect(o.parties).toEqual([good]);
  });
});
