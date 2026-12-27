// A SETTLEMENT OF YOUR OWN (Phase 2 of the overworld, piece 6; docs/OVERWORLD_PHASE2.md). Where the party may found
// one, what it takes, the two ways (a kingdom's charter, or on its own), its name, the steward's orders and share, the
// people who come, a kingdom's claim and the season it waits, swearing, the party's name in the chronicle, and what
// outlives a life.

import { describe, expect, it } from 'vitest';
import { TILE } from '../src/data/balance';
import { FOUNDING } from '../src/data/founding';
import { BUILDINGS, CLOCK, GOODS, RULES, TIERS, YEAR_DAYS } from '../src/data/overworld';
import { atlasOf, knownPlaces, placeLines } from '../src/sim/atlas';
import { nextSeason } from '../src/sim/clock';
import { BATTLE } from '../src/data/battle';
import { hostAlert, hostsOn, standIn } from '../src/sim/battle';
import { rngOf } from '../src/sim/core';
import { devClaim } from '../src/sim/siege';
import { answerClaim, answerClaims, claimOn, cleanSteward, drawSettlers, layDue } from '../src/sim/founding';
import { headlineOf } from '../src/sim/headline';
import { wantAll } from '../src/sim/economy';
import { factWords } from '../src/sim/inspect';
import { FREE, isKingdom, roadsFrom, settlementAt, towerOf, type Overworld, type Settlement } from '../src/sim/overworld';
import { Rng } from '../src/sim/rng';
import { fromSave, migrate, toSave } from '../src/sim/save';
import { wikiEntries } from '../src/sim/wiki';
import { abandon } from '../src/sim/settlements';
import {
  addToPack, bedOf, charterBlock, charterFor, charterOf, chartersNear, claimAlert, createWorld, dueOf, enterPlace, foundBlock, foundCost, interactTarget, nameChoices, nameOk, nextBuilding, orderBlock,
  orderOf, packCount, partyName, passTime, siteBlock, siteDangers, siteHere, siteWords, stewardOf, swearChoices, unitsCarried,
} from '../src/sim/sim';
import type { Prop, World } from '../src/sim/types';
import { advanceWorld, makeWorld } from '../src/sim/worldgen';
import { act, run } from './helpers';
import { hereFloor } from '../src/sim/here';

const SEEDS = [7919, 23757, 63352, 15838, 31676];
const BLANK = /undefined|NaN|null|\[object|Infinity/;
const season = (w: World, n = 1) => { for (let i = 0; i < n; i++) passTime(w, nextSeason(w.overworld.day) - w.overworld.day); };
const sites = (o: Overworld) => o.nodes.filter((n) => !siteBlock(o, n.id));
/** Stand at the first thing of this kind in the place and press E. */
function at(w: World, find: (q: Prop) => boolean): Prop {
  const p = w.players[0], prop = hereFloor(w).props.find(find)!;
  p.menu = null; p.x = prop.x; p.y = prop.y + TILE;
  run(w, { interact: true });
  return prop;
}
const atStake = (w: World) => at(w, (q) => q.kind === 'stake');
const atHall = (w: World) => at(w, (q) => q.kind === 'building' && (q.look === 'hall' || q.look === 'hallRuin'));
/** Fill the pack with what founding takes, and to spare. */
function laden(w: World): void {
  const p = w.players[0];
  for (const [id, n] of [['pinewood', 80], ['ironstone', 40], ['wildmillet', 99], ['wheat', 99], ['greens', 20]] as const) addToPack(p, id, n);
}
/** A world where the party has just founded a settlement on its own, on the wild ground richest in food, and stands before its Town Hall with the ledger open. */
function founded(seed = SEEDS[0], name = 'Lantern Rest'): { w: World; o: Overworld; s: Settlement } {
  const w = createWorld(seed), o = w.overworld, site = sites(o).sort((a, b) => b.rich.food - a.rich.food || a.id - b.id)[0];
  enterPlace(w, site.id);
  laden(w);
  atStake(w);
  act(w, { type: 'found', own: true, name });
  const s = stewardOf(o)!;
  atHall(w);
  return { w, o, s };
}

describe('where: "a wild place you stand in that the world\'s own rule allows (no bandit camp, so break it first; no ruins still quiet; no landmark that forbids it; never the Tower)"', () => {
  it('a stake stands on every wild place that can be settled and on no other; E at it opens the founding screen', () => {
    for (const seed of SEEDS.slice(0, 3)) {
      const w = createWorld(seed), o = w.overworld;
      expect(sites(o).length).toBeGreaterThan(2);
      for (const n of o.nodes) {
        enterPlace(w, n.id);
        const stake: Prop[] = hereFloor(w).props.filter((q) => q.kind === 'stake'), ok = !siteBlock(o, n.id);
        expect(stake.length, `${n.name}: ${siteBlock(o, n.id)}`).toBe(ok ? 1 : 0);
        expect(siteHere(w)).toBe(ok);
        if (!ok) continue;
        const p = w.players[0];
        p.x = stake[0].x; p.y = stake[0].y + TILE; p.menu = null;
        expect(interactTarget(w, p)?.label).toMatch(/FOUND A SETTLEMENT/);
        run(w, { interact: true });
        expect((p.menu as { kind: string } | null)?.kind).toBe('found');
        p.menu = null;
      }
    }
  });

  it('never the Tower, a settlement, a bandit camp or a landmark nobody settles: each with its reason', () => {
    const o = makeWorld(SEEDS[0]);
    expect(siteBlock(o, towerOf(o))).toMatch(/Tower/);
    expect(siteBlock(o, o.home)).toMatch(/stands here already/);
    const camp = o.nodes.find((n) => n.camp);
    if (camp) expect(siteBlock(o, camp.id)).toMatch(/break their camp first/);
    expect(siteBlock(o, 999)).toBe('not here');
    for (const n of o.nodes) { expect(siteBlock(o, n.id)).not.toMatch(BLANK); expect(siteWords(o, n.id)).not.toMatch(BLANK); for (const d of siteDangers(o, n.id)) expect(d).not.toMatch(BLANK); }
  });

  it('the screen says what threatens the ground, in the rules\' own terms: bandits within two roads, a kingdom within an army\'s march', () => {
    let camps = 0, realms = 0;
    for (const seed of SEEDS) {
      const o = makeWorld(seed);
      for (const n of sites(o)) {
        const roads = roadsFrom(o, n.id), lines = siteDangers(o, n.id);
        const near = o.nodes.some((x) => x.camp && roads[x.id] <= 2);
        expect(lines.some((l) => /bandit/.test(l))).toBe(near);
        const claimers = o.settlements.some((s) => isKingdom(o, s.faction) && s.hall && s.people >= 60 && roads[s.node] <= RULES.war.reach && s.people >= FOUNDING.own.first * RULES.realms.claim.times);
        expect(lines.some((l) => /will be claimed/.test(l))).toBe(claimers);
        if (near) camps++; if (claimers) realms++;
      }
    }
    expect(camps).toBeGreaterThan(0);
    expect(realms).toBeGreaterThan(0);
  });
});

describe('its name: "three names the world\'s own tables offer, and the option to type your own" (the owner, archive N130, answer 6)', () => {
  it('three names no place of the world has had, the same three all season, others the next', () => {
    const o = makeWorld(SEEDS[0]), node = sites(o)[0].id, three = nameChoices(o, node);
    expect(three.length).toBe(FOUNDING.name.offered);
    expect(new Set(three).size).toBe(3);
    expect(nameChoices(o, node)).toEqual(three);
    for (const n of three) { expect(nameOk(o, n)).toEqual({ name: n, why: '' }); expect(o.settlements.some((s) => s.name === n)).toBe(false); }
    expect(nameChoices(o, sites(o)[1].id)).not.toEqual(three);
  });

  it('a typed name is tidied; too short, too long, or one a place has had is refused', () => {
    const o = makeWorld(SEEDS[0]);
    expect(nameOk(o, '  red   lantern  ')).toEqual({ name: 'Red Lantern', why: '' });
    expect(nameOk(o, "o'brien-on-sea").name).toBe("O'brien-on-sea");
    expect(nameOk(o, 'x1!2@y3').name).toBe('Xy');
    expect(nameOk(o, 'ab').why).toMatch(/at least 3/);
    expect(nameOk(o, 'A very long name for a small place').why).toMatch(/at most 18/);
    expect(nameOk(o, o.settlements[0].name.toUpperCase()).why).toMatch(/has had that name/);
    expect(nameOk(o, '').why).toBeTruthy();
    expect(nameOk(o, undefined as unknown as string).why).toBeTruthy();
  });
});

describe('on your own: "no charter. You stock it yourself ... It is a free settlement of a faction of its own"', () => {
  it('founding takes a Town Hall\'s worth and the food out of the pack, and a settlement stands: free, thirty people, yours', () => {
    const w = createWorld(SEEDS[0]), o = w.overworld, p = w.players[0], site = sites(o)[0], count = o.settlements.length;
    enterPlace(w, site.id);
    atStake(w);
    // not without the goods
    expect(foundBlock(w, p, true, 'Lantern Rest')).toBe('not enough wood');
    act(w, { type: 'found', own: true, name: 'Lantern Rest' });
    expect(o.settlements.length).toBe(count);
    expect(p.menu?.kind).toBe('found');
    laden(w);
    const c = foundCost(true), had = { wood: unitsCarried(p, 'wood'), ore: unitsCarried(p, 'ore'), food: unitsCarried(p, 'food') };
    expect(c).toEqual({ wood: FOUNDING.hall.wood, ore: FOUNDING.hall.ore, food: FOUNDING.own.food });
    // not without a name
    act(w, { type: 'found', own: true, name: 'x' });
    expect(o.settlements.length).toBe(count);
    act(w, { type: 'found', own: true, name: 'lantern rest' });
    const s = stewardOf(o)!;
    expect(s).toBeTruthy();
    expect(s).toMatchObject({ node: site.id, name: 'Lantern Rest', tier: 1, faction: FREE, liege: null, people: FOUNDING.own.first, hall: true, steward: true, buildings: [] });
    expect(s.stores).toEqual({ food: c.food, ore: 0, wood: 0, lux: 0 });
    expect(unitsCarried(p, 'wood')).toBe(had.wood - c.wood);
    expect(unitsCarried(p, 'ore')).toBe(had.ore - c.ore);
    expect(unitsCarried(p, 'food')).toBe(had.food - c.food);
    // the place is a settlement now, and the party stands before its Town Hall
    expect(hereFloor(w).props.some((q) => q.kind === 'stake')).toBe(false);
    const hall = hereFloor(w).props.find((q) => q.kind === 'building' && q.look === 'hall')!;
    expect(hall).toBeTruthy();
    expect(Math.hypot(p.x - hall.x, p.y - hall.y)).toBeLessThan(TILE * 3);
    expect(p.menu).toBeNull();
    expect(settlementAt(o, site.id)).toBe(s);
    // the world tells it
    const fact = o.chronicle[o.chronicle.length - 1];
    expect(fact).toMatchObject({ what: 'founded', whom: { kind: 'party' }, where: site.id });
    expect(factWords(o, fact)).toMatch(/A wandering cultivator founds Lantern Rest on the .*, answering to nobody\. 30 people followed them there/);
    expect(headlineOf(w, site.id)).toMatch(/Founded .* by a wandering cultivator, answering to nobody/);
    expect(factWords(o, fact) + headlineOf(w, site.id)).not.toMatch(BLANK);
    // one a world: no stake stands anywhere now
    expect(sites(o).length).toBe(0);
    expect(siteBlock(o, sites(makeWorld(SEEDS[0]))[1].id)).toMatch(/already have a settlement in this world: Lantern Rest/);
  });

  it('THE PARTY\'S NAME (the owner, archive N130): "a wandering cultivator" until it founds; then the Founder of its settlement, in every line that names it, old or new; the Lord once it is a town', () => {
    const w = createWorld(SEEDS[1]), o = w.overworld;
    expect(partyName(o)).toBe('a wandering cultivator');
    // an older deed of the party's: a Town Hall raised
    const other = o.settlements.find((x) => !x.home)!;
    o.chronicle.push({ day: Math.floor(o.day), what: 'rebuilt', who: { kind: 'settlement', id: other.id }, whom: { kind: 'party', id: 0 }, where: other.node });
    const old = o.chronicle[o.chronicle.length - 1];
    expect(factWords(o, old)).toMatch(/^A wandering cultivator raises/);
    const site = sites(o)[0];
    enterPlace(w, site.id); laden(w); atStake(w);
    act(w, { type: 'found', own: true, name: 'Crane Ford' });
    const s = stewardOf(o)!;
    expect(partyName(o)).toBe('the Founder of Crane Ford');
    expect(factWords(o, old)).toMatch(/^The Founder of Crane Ford raises/);
    expect(headlineOf(w, other.node) ?? '').not.toMatch(/wandering cultivator raised/);
    s.tier = 3;
    expect(partyName(o)).toBe('the Lord of Crane Ford');
    // it is abandoned: the name it gave the party stays
    s.tier = 1;
    abandon(o, s, { k: 'dwindled' });
    expect(stewardOf(o)).toBeUndefined();
    expect(partyName(o)).toBe('the Founder of Crane Ford');
    // ...and the party may found again
    expect(sites(o).length).toBeGreaterThan(0);
  });

  it('people come to a free settlement of yours from places near that are hungry, struck or disloyal, while it can feed them; never more than fifteen a season; nobody is made', () => {
    const { o, s } = founded(SEEDS[0]);
    const roads = roadsFrom(o, s.node), near = o.settlements.filter((x) => x !== s && roads[x.node] <= FOUNDING.own.roads);
    expect(near.length, 'a settlement within two roads').toBeGreaterThan(0);
    for (const x of o.settlements) { x.hungry = 0; delete x.blows; delete x.spared; x.loyalty = 1; }
    const heads = () => o.settlements.reduce((n, x) => n + x.people, 0);
    let all = heads();
    drawSettlers(o);
    expect(s.came).toBeUndefined();
    expect(heads()).toBe(all);
    // a hungry neighbour
    near[0].hungry = 2;
    const was = s.people, theirs = near[0].people;
    drawSettlers(o);
    const n = s.people - was;
    expect(n).toBeGreaterThan(0);
    expect(n).toBeLessThanOrEqual(FOUNDING.own.come);
    expect(n).toBeLessThanOrEqual(Math.floor(theirs * FOUNDING.own.from));
    expect(near[0].people).toBe(theirs - n);
    expect(s.came).toEqual({ n, from: near[0].id });
    expect(heads()).toBeCloseTo(all, 6);
    // not when it cannot feed them, and never as a kingdom's vassal
    s.stores.food = 0; all = s.people;
    drawSettlers(o);
    expect(s.people).toBe(all);
    expect(s.came).toBeUndefined();
    s.stores.food = 1e4; s.faction = near.find((x) => isKingdom(o, x.faction))?.faction ?? 0;
    drawSettlers(o);
    expect(s.people).toBe(all);
  });
});

describe('under a kingdom: "buy a charter at the Town Hall of a town or city of that kingdom within 3 roads. It sends 50 settlers. Your place is its vassal"', () => {
  it('a town or a city of a kingdom sells a charter for 300 gems; a village, a free place and a fallen hall do not', () => {
    const w = createWorld(SEEDS[0]), o = w.overworld, p = w.players[0];
    p.gems = 1000;
    for (const s of o.settlements) {
      const can = s.hall && isKingdom(o, s.faction) && s.tier >= FOUNDING.charter.tier;
      if (!can) expect(charterBlock(o, s, p)).toMatch(/only a town or a city of a kingdom/);
      else if (s.people >= FOUNDING.charter.leave + FOUNDING.charter.settlers) expect(charterBlock(o, s, p)).toBe('');
    }
    const town = o.settlements.find((s) => !charterBlock(o, s, p))!;
    enterPlace(w, town.node);
    atHall(w);
    p.gems = FOUNDING.charter.gems - 1;
    act(w, { type: 'charter' });
    expect(o.charter).toBeUndefined();
    p.gems = FOUNDING.charter.gems + 7;
    act(w, { type: 'charter' });
    expect(p.gems).toBe(7);
    expect(charterOf(o)).toBe(town);
    p.gems = 1000;
    act(w, { type: 'charter' }); // (not twice)
    expect(p.gems).toBe(1000);
    // a village's hall takes the action for nothing
    const village = o.settlements.find((s) => s.tier < 3 && !s.home)!;
    enterPlace(w, village.node); atHall(w);
    act(w, { type: 'charter' });
    expect(charterOf(o)).toBe(town);
    expect(p.gems).toBe(1000);
  });

  it('founding under it: within three roads of the town, its settlers leave it, the new place is its vassal, and the charter is used', () => {
    for (const seed of SEEDS.slice(0, 3)) {
      const w = createWorld(seed), o = w.overworld, p = w.players[0];
      const site = sites(o).find((n) => chartersNear(o, n.id).some((t) => t.people >= 250));
      if (!site) continue;
      const town = chartersNear(o, site.id).find((t) => t.people >= 250)!, far = sites(o).find((n) => roadsFrom(o, town.node)[n.id] > FOUNDING.charter.roads);
      p.gems = 500;
      enterPlace(w, town.node); atHall(w);
      act(w, { type: 'charter' });
      expect(charterFor(o, site.id)).toBe(town);
      laden(w);
      if (far) {
        enterPlace(w, far.id);
        expect(charterFor(o, far.id)).toBeNull();
        expect(foundBlock(w, p, false, 'Crane Ford')).toMatch(/lies more than 3 roads from here/);
      }
      enterPlace(w, site.id); atStake(w);
      const people = town.people, food = unitsCarried(p, 'food');
      act(w, { type: 'found', own: false, name: 'Crane Ford' });
      const s = stewardOf(o)!;
      expect(s).toMatchObject({ faction: town.faction, liege: town.id, people: FOUNDING.charter.settlers, steward: true, tier: 1 });
      expect(town.people).toBe(people - FOUNDING.charter.settlers);
      expect(unitsCarried(p, 'food')).toBe(food - FOUNDING.charter.food);
      expect(o.charter).toBeUndefined();
      const fact = o.chronicle[o.chronicle.length - 1];
      expect(factWords(o, fact)).toMatch(new RegExp(`A wandering cultivator founds Crane Ford on the .*, under a charter of ${o.factions[town.faction].name}\\. ${town.name} sold the charter and sent 50 settlers`));
      expect(factWords(o, fact)).not.toMatch(BLANK);
      // without a charter the way is shut
      const w2 = createWorld(seed); enterPlace(w2, site.id); laden(w2);
      expect(foundBlock(w2, w2.players[0], false, 'Crane Ford')).toBe('you hold no charter');
      return;
    }
    throw new Error('no world of these had wild ground within three roads of a kingdom\'s town');
  });
});

describe('you are its steward: "at its Town Hall\'s ledger you choose what it builds next (your order takes the place of nextBuilding), give it goods, and take a steward\'s share of its spare. It has a bed for you"', () => {
  it('your order is built before what the place would choose, out of its own stores, and is then done; an order it has no room for is refused', () => {
    const { w, o, s } = founded();
    const self = nextBuilding(o, s)!, order = (['wall', 'granary', 'barracks'] as const).find((b) => b !== self)!;
    expect(orderOf(s)).toBeNull();
    act(w, { type: 'order', b: order });
    expect(s.order).toBe(order);
    expect(orderOf(s)).toBe(order);
    s.stores.wood = 200; s.stores.ore = 200;
    season(w);
    expect(s.buildings).toEqual([order]);
    expect(s.order).toBeUndefined();
    expect(s.stores.wood).toBeLessThan(200 - BUILDINGS[order].wood + 30);
    // with no order it chooses for itself again
    season(w);
    expect(s.buildings.length).toBe(2);
    // caps: one granary, two walls
    s.buildings = ['granary'];
    expect(orderBlock(s, 'granary')).toMatch(/has 1 already/);
    act(w, { type: 'order', b: 'granary' });
    expect(s.order).toBeUndefined();
    act(w, { type: 'order', b: 'farm' });
    act(w, { type: 'order', b: null });
    expect(s.order).toBeUndefined();
    // nobody orders another place about
    const other = o.settlements.find((x) => !x.steward && !x.home)!;
    enterPlace(w, other.node); atHall(w);
    act(w, { type: 'order', b: 'farm' });
    expect(other.order).toBeUndefined();
  });

  it('a share of what it can spare is laid aside each season, out of its stores, two seasons of it at most; [1] takes it into the pack', () => {
    const { w, o, s } = founded();
    s.stores.food = 2000; s.stores.wood = 300; s.stores.ore = 100; s.stores.lux = 50;
    const before = { ...s.stores };
    season(w);
    const due = { ...s.due };
    expect(due.food).toBeGreaterThan(50);
    expect(due.wood).toBeGreaterThan(5);
    for (const g of GOODS) { expect(s.stores[g]).toBeGreaterThanOrEqual(0); expect(s.stores[g] + (due[g] ?? 0)).toBeLessThan(before[g] + s.people * 6); }
    // the cap: what waits is never more than two of the season's parts
    expect(layDue(s, 'ore', 10)).toBeCloseTo(Math.max(0, Math.min(10, 20 - (due.ore ?? 0))), 6);
    for (let i = 0; i < 5; i++) layDue(s, 'ore', 10);
    expect(s.due!.ore).toBeCloseTo(Math.max(20, due.ore ?? 0), 6);
    expect(layDue(s, 'ore', 0)).toBe(0);
    // a hungry place lays nothing aside
    const hungry = founded(SEEDS[1]);
    hungry.s.stores.food = 0; hungry.s.hungry = 1;
    season(hungry.w);
    expect(hungry.s.due?.food ?? 0).toBe(0);
    // take it
    atHall(w);
    const p = w.players[0], had = packCount(p, 'pinewood'), whole = dueOf(s);
    act(w, { type: 'collect', slot: -1 });
    expect(packCount(p, 'pinewood')).toBe(had + whole.wood!);
    expect((s.due?.wood ?? 0)).toBeLessThan(1);
    // (what the pack has no room for goes on waiting, and the map says so until it is all taken)
    if (s.due) expect(placeLines(w, s.node).join(' ')).toMatch(/share waits/);
    delete s.due;
    expect(placeLines(w, s.node).join(' ')).not.toMatch(/share waits/);
    // nobody else's hall gives a share
    const other = o.settlements.find((x) => !x.steward && !x.home)!;
    other.due = { food: 50 };
    enterPlace(w, other.node); atHall(w);
    const food = packCount(p, 'wildmillet');
    act(w, { type: 'collect' });
    expect(packCount(p, 'wildmillet')).toBe(food);
  });

  it('you give it any of the four goods; it keeps a bed for you, free, at any size, and that is where you wake', () => {
    const { w, o, s } = founded();
    const p = w.players[0];
    addToPack(p, 'riverjade', 4);
    const had = { ...s.stores }, food = unitsCarried(p, 'food');
    act(w, { type: 'give', g: 'food' }, { type: 'give', g: 'lux' });
    expect(s.stores.food).toBe(had.food + food);
    expect(s.stores.lux).toBe(had.lux + 4);
    expect(unitsCarried(p, 'food')).toBe(0);
    // the bed
    passTime(w, 0.6);
    atHall(w);
    const gems = p.gems, day = o.day;
    p.hp = 1;
    act(w, { type: 'rest' });
    expect(o.day).toBeGreaterThan(day);
    expect(p.hp).toBe(p.maxHp);
    expect(p.gems).toBe(gems);
    expect(w.run.bed).toBe(s.node);
    expect(bedOf(w)).toBe(s.node);
    // not twice without half a day awake
    atHall(w);
    const then = o.day;
    act(w, { type: 'rest' });
    expect(o.day).toBe(then);
    // abandoned: the bed falls back to your home
    abandon(o, s, { k: 'dwindled' });
    expect(bedOf(w)).toBe(o.home);
  });
});

describe('a claim: "A claim on your settlement waits one season for your answer at the ledger ... unanswered, your steward yields to a host four times your people and refuses a smaller one" (the owner, archive N130, answer 3)', () => {
  /** A founded free settlement with a kingdom's claim laid on it today, by a claimant with so many times its people. */
  function claimed(times: number, seed = SEEDS[0]) {
    const f = founded(seed), { o, s } = f, a = o.settlements.filter((x) => isKingdom(o, x.faction) && x.hall).sort((x, y) => y.people - x.people)[0];
    a.people = s.people * times;
    claimOn(o, s, a, a.faction, times);
    return { ...f, a };
  }

  it('the claim does nothing yet: it waits, and is said loudly: the chronicle, the place\'s headline, the world map, the map\'s own data', () => {
    const { w, o, s, a } = claimed(6);
    expect(s.faction).toBe(FREE);
    expect(s.claim).toEqual({ by: a.id, k: a.faction, day: Math.floor(o.day), m: 6 });
    const alert = claimAlert(o)!;
    expect(alert).toMatchObject({ s, by: a, kingdom: o.factions[a.faction].name, times: 6 });
    expect(alert.days).toBeGreaterThan(CLOCK.seasonDays - 1.01);
    expect(alert.days).toBeLessThanOrEqual(CLOCK.seasonDays);
    const fact = o.chronicle[o.chronicle.length - 1];
    expect(factWords(o, fact)).toMatch(new RegExp(`${a.name} lays claim to ${s.name} for ${o.factions[a.faction].name}, and waits a season for its steward's answer\\. ${a.name} has 6 times its people`));
    expect(headlineOf(w, s.node)).toMatch(/the claim waits for its steward's answer/);
    expect(placeLines(w, s.node).join(' ')).toMatch(/A CLAIM WAITS: .* claims it for .* 15 days left/);
    expect(atlasOf(w).places.find((x) => x.id === s.node)).toMatchObject({ mine: true });
    expect(atlasOf(w).places.find((x) => x.id === s.node)!.claim).toBeGreaterThan(0);
    // on the map of any life, wherever it stands
    enterPlace(w, o.home);
    expect(knownPlaces(w).has(s.node)).toBe(true);
    expect(atlasOf(w).places.some((x) => x.claim >= 0)).toBe(true);
    // the hall's own prompt
    enterPlace(w, s.node);
    const p = w.players[0], hall = hereFloor(w).props.find((q) => q.kind === 'building' && q.look === 'hall')!;
    p.x = hall.x; p.y = hall.y + TILE;
    expect(interactTarget(w, p)?.note).toMatch(/A CLAIM WAITS FOR YOUR ANSWER/);
    expect(factWords(o, fact) + placeLines(w, s.node).join(' ')).not.toMatch(BLANK);
  });

  it('the world\'s own rule lays a claim on your settlement and marches into nobody\'s else: a kingdom that would have annexed it waits', () => {
    // twenty summers in five worlds: wherever the rule picks the party's settlement, it is claimed, never annexed unasked
    let claims = 0;
    for (const seed of SEEDS) {
      const { o, s } = founded(seed);
      s.stores.food = 1e5;
      for (let t = 0; t < 40; t++) {
        const was = s.faction, had = !!s.claim;
        advanceWorld(o, nextSeason(o.day));
        if (!o.settlements.includes(s)) break;
        if (s.claim && !had) claims++;
        // it changed sides only through a claim that had waited (answered by its steward), or by force in a war
        if (s.faction !== was) {
          const last = [...o.chronicle].reverse().find((f) => f.whom?.kind === 'settlement' && f.whom.id === s.id && (f.what === 'annexed' || f.what === 'took'))
            ?? [...o.chronicle].reverse().find((f) => f.who?.kind === 'settlement' && f.who.id === s.id && (f.what === 'broke' || f.what === 'defected'));
          expect(last, `${s.name} changed sides in world ${seed}`).toBeTruthy();
          if (last!.what === 'annexed') expect(had).toBe(true);
        }
        // never by its own choice, and never crowned
        expect(o.chronicle.some((f) => f.who?.kind === 'settlement' && f.who.id === s.id && (f.what === 'swore' || f.what === 'proclaimed' || f.what === 'crowned'))).toBe(false);
      }
    }
    expect(claims, 'the claim rule found the party\'s settlement at least once in five worlds').toBeGreaterThan(0);
  });

  it('yield at the ledger: it is that kingdom\'s vassal at once, with no battle', () => {
    const { w, o, s, a } = claimed(6);
    const people = s.people;
    atHall(w);
    act(w, { type: 'claim', yield: true });
    expect(s).toMatchObject({ faction: a.faction, liege: a.id, steward: true });
    expect(s.claim).toBeUndefined();
    expect(s.people).toBe(people);
    expect(o.chronicle[o.chronicle.length - 1].what).toBe('annexed');
    expect(claimAlert(o)).toBeNull();
    expect(w.players[0].menu?.kind).toBe('hall');
    // and nothing more to answer
    act(w, { type: 'claim', yield: false });
    expect(s.faction).toBe(a.faction);
  });

  it('refuse at the ledger (Phase 3): the claimant\'s host musters and marches, and NOTHING is decided until it reaches the gate; there, it is fought', () => {
    const { w, o, s, a } = claimed(2);
    // (asked by the day, not by the chronicle's length: the chronicle forgets its oldest lines as the days go by)
    const day0 = o.day, people = s.people, mine = (r?: { kind: string; id: number } | null) => r?.kind === 'settlement' && r.id === s.id;
    const ended = () => o.chronicle.filter((f) => f.day >= day0 && (f.what === 'held' || f.what === 'took') && (mine(f.who) || mine(f.whom)));
    atHall(w);
    w.events.length = 0;
    act(w, { type: 'claim', yield: false });
    expect(s.claim?.host).toBe(true);
    expect(s.faction).toBe(FREE);
    expect(s.people).toBe(people);
    expect(ended()).toHaveLength(0);
    expect(claimAlert(o)).toBeNull(); // (it is answered: what is told now is the host)
    expect(hostAlert(o)).toMatchObject({ s, by: a.name, c: 'claim', out: false });
    const said = w.events.filter((e) => e.type === 'notice').map((e) => (e as { text: string }).text);
    expect(said.some((x) => new RegExp(`^${s.name} refuses\\. The host of ${a.name} musters: it will be at the gate in .+\\.$`).test(x))).toBe(true);
    expect(said.join(' ')).not.toMatch(BLANK);
    // answered once: a second answer changes nothing
    act(w, { type: 'claim', yield: true });
    expect(s.faction).toBe(FREE);
    expect(hostsOn(o, s)).toHaveLength(1);
    expect(hostsOn(o, s)[0].p.left).toBeCloseTo(o.day + BATTLE.muster, 0);
    // you are there on its day: the clock stops, and the battle is yours
    for (const q of w.players) q.menu = null;
    expect(passTime(w, 200)).toBe(true);
    expect(ended()).toHaveLength(0);
    run(w);
    expect(w.battle).toMatchObject({ node: s.node, by: a.name });
    for (let i = 0; i < 400 && w.battle; i++) { for (const e of w.enemies) if (e.host) { e.hp = 0; e.dead = true; } run(w, {}, 60); }
    expect(w.battle).toBeUndefined();
    expect(s.claim).toBeUndefined();
    expect(s.siege).toBeUndefined();
    expect(s.faction).toBe(FREE);
    expect(s.freeUntil).toBe(Math.floor(o.day) + FOUNDING.claim.restYears * YEAR_DAYS);
    expect(ended()).toHaveLength(1);
    expect(ended()[0]).toMatchObject({ what: 'held', who: { id: s.id }, whom: { id: a.id }, why: { k: 'fought' } });
    expect(factWords(o, ended()[0])).toBe(`The defenders of ${s.name} break the host of ${a.name} at its gate.`);
    // the inspector's SEND A CLAIM lays one on a free settlement of yours, and says so
    delete s.freeUntil;
    expect(devClaim(w)).toMatch(new RegExp(`lays claim to ${s.name}\\. Answer at its Town Hall`));
    expect(claimAlert(o)).toBeTruthy();
    expect(devClaim(w)).toMatch(/already/);
  });

  // (since Phase 3 a refusal sends the claimant's host marching, and nothing is decided until it reaches the gate:
  // tests/battle.test.ts. This is the sum that settles it when nobody is there to fight, and when no host can be sent)
  it('refuse, with no host to send: the war\'s own dice decide. A host no bigger than you is thrown back and leaves you alone for years; a far bigger one takes the place', () => {
    const weak = claimed(0.6);
    expect(answerClaim(weak.o, weak.s, false, rngOf(weak.w))).toBe('held');
    expect(weak.s.faction).toBe(FREE);
    expect(weak.s.claim).toBeUndefined();
    expect(weak.s.freeUntil).toBe(Math.floor(weak.o.day) + FOUNDING.claim.restYears * YEAR_DAYS);
    expect(weak.o.chronicle[weak.o.chronicle.length - 1]).toMatchObject({ what: 'held', who: { id: weak.s.id }, whom: { id: weak.a.id } });
    expect(factWords(weak.o, weak.o.chronicle[weak.o.chronicle.length - 1])).not.toMatch(BLANK);
    const strong = claimed(12);
    strong.s.stores.food = 300;
    expect(answerClaim(strong.o, strong.s, false, rngOf(strong.w))).toBe('taken');
    expect(strong.s).toMatchObject({ faction: strong.a.faction, liege: strong.a.id, steward: true });
    expect(strong.s.stores.food).toBeCloseTo(300 * (1 - RULES.war.loot), 6);
    expect(strong.s.people).toBeCloseTo(FOUNDING.own.first * (1 - RULES.war.lossRaided), 6);
    const fact = strong.o.chronicle[strong.o.chronicle.length - 1];
    expect(fact).toMatchObject({ what: 'took', who: { id: strong.a.id }, whom: { id: strong.s.id } });
    expect(factWords(strong.o, fact)).toMatch(/Its steward had refused their claim/);
    expect(factWords(strong.o, fact)).not.toMatch(BLANK);
    // walls count: the same host against two walls is beaten off more often than against none
    const held = (walls: number): number => { let n = 0; for (let k = 0; k < 60; k++) { const c = claimed(2.5, SEEDS[2]); c.s.buildings = Array(walls).fill('wall'); const rng = new Rng(100 + k); c.o.day += 0; const before = c.s.faction; void before; answerOne(c.o, c.s, rng); if (c.s.faction === FREE) n++; } return n; };
    expect(held(2)).toBeGreaterThan(held(0));
  });

  it('unanswered: nothing for a season; then your steward yields to four times your people, and refuses a smaller host', () => {
    // (eight times its people, not five: in the season that passes the new settlement grows by a third and the claimant
    // may lose people, and the rule asks four times of the day it is answered)
    const big = claimed(8), small = claimed(1);
    // (not yet: the season has not turned)
    answerClaims(big.o, new Rng(1));
    expect(big.s.claim).toBeTruthy();
    for (const c of [big, small]) { c.s.stores.food = 1e4; c.a.stores.food = 1e6; }
    advanceWorld(big.o, nextSeason(big.o.day));
    advanceWorld(small.o, nextSeason(small.o.day));
    // the season's own growth and losses may shift the two a little: the rule's threshold is asked of the day
    expect(big.s.claim).toBeUndefined();
    expect(big.s.faction).toBe(big.a.faction);
    expect(big.o.chronicle.some((f) => f.what === 'annexed' && f.whom?.kind === 'settlement' && f.whom.id === big.s.id)).toBe(true);
    // (the smaller host is refused: it marches, and is settled when it reaches the gate with nobody there to fight it)
    expect(small.s.claim?.host).toBe(true);
    expect(small.s.faction).toBe(FREE);
    standIn(small.o, -1);
    advanceWorld(small.o, hostsOn(small.o, small.s)[0].day + 0.01);
    expect(small.s.claim).toBeUndefined();
    expect(small.o.chronicle.some((f) => (f.what === 'held' && f.who?.kind === 'settlement' && f.who.id === small.s.id) || (f.what === 'took' && f.whom?.kind === 'settlement' && f.whom.id === small.s.id))).toBe(true);
    // a claim whose kingdom is gone lapses
    const gone = claimed(5);
    gone.a.faction = FREE;
    answerClaims(gone.o, new Rng(1));
    expect(gone.s.claim).toBeUndefined();
    expect(gone.s.faction).toBe(FREE);
  });

  it('swearing: a free settlement of yours swears itself to a kingdom only when you choose, to a town of it within the swearing roads', () => {
    for (const seed of SEEDS) {
      const { w, o, s } = founded(seed), lords = swearChoices(o, s);
      const roads = roadsFrom(o, s.node);
      for (const t of lords) { expect(isKingdom(o, t.faction)).toBe(true); expect(t.tier).toBeGreaterThanOrEqual(RULES.swear.tier); expect(roads[t.node]).toBeLessThanOrEqual(RULES.swear.roads); }
      expect(new Set(lords.map((t) => t.faction)).size).toBe(lords.length);
      act(w, { type: 'swear', town: 99999 });
      expect(s.faction).toBe(FREE);
      if (!lords.length) continue;
      act(w, { type: 'swear', town: lords[0].id });
      expect(s).toMatchObject({ faction: lords[0].faction, liege: lords[0].id, steward: true });
      const fact = o.chronicle[o.chronicle.length - 1];
      expect(factWords(o, fact)).toMatch(new RegExp(`${s.name} swears itself to ${lords[0].name}\\. Its steward chose it\\.`));
      expect(swearChoices(o, s)).toEqual([]);
      return;
    }
    throw new Error('no world of these had a kingdom\'s town within the swearing roads of the founded place');
  });
});

/** One claim answered by the steward's own rule with these dice, whatever the day. */
function answerOne(o: Overworld, s: Settlement, rng: Rng): void {
  s.claim!.day -= FOUNDING.claim.wait * CLOCK.seasonDays;
  // (a host under four times its people: the steward refuses, and the dice decide)
  answerClaims(o, rng);
}

describe('it is your house\'s (the owner, archive N130, answer 4): "the next life born into that world is its steward too"', () => {
  it('the settlement, its order, your share, a claim, a charter and your name are kept through a save and are the next life\'s; nothing of them is on a Floor', () => {
    const { w, o, s } = founded(SEEDS[0], 'Crane Ford');
    s.stores.food = 3000; s.stores.wood = 100;
    season(w);
    act(w, { type: 'order', b: 'wall' });
    const a = o.settlements.find((x) => isKingdom(o, x.faction) && x.hall)!;
    claimOn(o, s, a, a.faction, 3);
    o.charter = { s: a.id, day: 5 };
    const kept = JSON.parse(JSON.stringify({ steward: s.steward, order: s.order, due: s.due, claim: s.claim }));
    expect(kept.due.food).toBeGreaterThan(0);
    expect(JSON.stringify(hereFloor(w))).not.toMatch(/"steward"|"claim"|"due"/);
    const back = fromSave(migrate(JSON.parse(JSON.stringify(toSave(w))))!, 3)!;
    const s2 = stewardOf(back.overworld)!;
    expect({ steward: s2.steward, order: s2.order, due: s2.due, claim: s2.claim }).toEqual(kept);
    expect(back.overworld.founder).toBe('Crane Ford');
    expect(back.overworld.charter).toEqual({ s: a.id, day: 5 });
    expect(partyName(back.overworld)).toBe('the Founder of Crane Ford');
    // the next life, born at home: it is the steward, the place is on its map, the claim is flagged
    const next = createWorld(w.run.seed, 'normal', { worlds: migrate(toSave(w))!.worlds });
    const s3 = stewardOf(next.overworld)!;
    expect(s3.name).toBe('Crane Ford');
    expect(knownPlaces(next).has(s3.node)).toBe(true);
    expect(claimAlert(next.overworld)?.s).toBe(s3);
    expect(placeLines(next, s3.node).join(' ')).toMatch(/You founded it, and are its steward/);
    enterPlace(next, s3.node);
    const p = next.players[0], hall = next.floor.props.find((q) => q.kind === 'building' && q.look === 'hall')!;
    p.x = hall.x; p.y = hall.y + TILE;
    expect(interactTarget(next, p)?.label).toMatch(/YOUR TOWN HALL/);
  });

  it('a save cleans stewardship: one steward a world, a real order, sensible numbers, a claim by a settlement that stands', () => {
    const o = makeWorld(SEEDS[0]), [a, b, c] = o.settlements.filter((x) => !x.home);
    a.steward = true; b.steward = true;
    a.order = 'palace' as never; a.due = { food: 12.5, ore: NaN, wood: -4 }; a.claim = { by: 99999, k: 0, day: 1, m: 2 }; a.came = { n: 0, from: 1 };
    c.order = 'farm'; c.due = { food: 9 }; c.claim = { by: a.id, k: 0, day: 1, m: 2 };
    o.founder = '   '; o.charter = { s: 99999, day: 1 };
    cleanSteward(o);
    expect(a.steward).toBe(true);
    expect(b.steward).toBeUndefined();
    expect(a.order).toBeUndefined();
    expect(a.due).toEqual({ food: 12.5 });
    expect(a.claim).toBeUndefined();
    expect(a.came).toBeUndefined();
    expect(c.order).toBeUndefined(); expect(c.due).toBeUndefined(); expect(c.claim).toBeUndefined();
    expect(o.founder).toBeUndefined();
    expect(o.charter).toBeUndefined();
    a.due = 'x' as never; o.founder = 7 as never;
    cleanSteward(o);
    expect(a.due).toBeUndefined();
    expect(o.founder).toBeUndefined();
  });
});

describe('it is an ordinary settlement: "Every rule of Phase 1 holds for it: it makes, eats, trades, grows, can be raided, can fall, can be abandoned"', () => {
  it('founded both ways in five worlds and lived for twenty years with nobody tending it: every number stays a number, nothing is negative, and it is told when it ends', () => {
    let alive = 0, grown = 0, ended = 0;
    for (const seed of SEEDS) for (const own of [true, false]) {
      const w = createWorld(seed), o = w.overworld, p = w.players[0];
      const site = own ? sites(o).sort((x, y) => y.rich.food - x.rich.food)[0] : sites(o).find((n) => chartersNear(o, n.id).some((t) => t.people >= 250));
      if (!site) continue;
      p.gems = 1000;
      if (!own) { const t = chartersNear(o, site.id).find((x) => x.people >= 250)!; enterPlace(w, t.node); atHall(w); act(w, { type: 'charter' }); }
      enterPlace(w, site.id); laden(w); atStake(w);
      act(w, { type: 'found', own, name: 'Crane Ford' });
      const s = stewardOf(o)!;
      expect(s, `world ${seed}, ${own ? 'own' : 'charter'}`).toBeTruthy();
      for (let t = 0; t < 80; t++) {
        advanceWorld(o, nextSeason(o.day));
        if (!o.settlements.includes(s)) break;
        expect(Number.isFinite(s.people) && s.people >= 0).toBe(true);
        for (const g of GOODS) { expect(Number.isFinite(s.stores[g]) && s.stores[g] >= -1e-6, `${g} in world ${seed}`).toBe(true); expect(Number.isFinite(s.due?.[g] ?? 0) && (s.due?.[g] ?? 0) >= 0).toBe(true); }
        expect(s.buildings.length).toBeLessThanOrEqual(TIERS[s.tier].slots);
        expect(o.settlements.filter((x) => x.steward).length).toBe(1);
      }
      if (o.settlements.includes(s)) { alive++; if (s.tier > 1 || s.people > 60) grown++; }
      else { ended++; expect(o.gone.some((x) => x.id === s.id)).toBe(true); expect(stewardOf(o)).toBeUndefined(); expect(partyName(o)).toBe('the Founder of Crane Ford'); }
    }
    console.log(`founded settlements after twenty untended years: ${alive} stand (${grown} grown), ${ended} ended`);
    expect(alive + ended).toBeGreaterThanOrEqual(8);
    expect(alive).toBeGreaterThanOrEqual(4); // (most last; a bandit stronghold beside it or a war can end one)
  });
});

describe('the wiki: THE WORLD tells how the world lives, each page found by doing the thing once', () => {
  it('a board, a plot, a Town Hall and a stake each open a page; founding fills in what a steward does; every number is the game\'s own', () => {
    const w = createWorld(SEEDS[0]), o = w.overworld, p = w.players[0];
    const page = (id: string) => wikiEntries(w, p, 'overworld').find((e) => e.key === `overworld:life:${id}`)!;
    for (const id of ['market', 'price', 'farm', 'deed', 'found']) { expect(page(id), id).toBeTruthy(); expect(page(id).known, id).toBe(false); expect(page(id).name).toBe('? ? ?'); }
    // the board on the home's square: two pages at once
    at(w, (q) => q.kind === 'board');
    expect(page('market').known).toBe(true);
    expect(page('price').known).toBe(true);
    expect(page('farm').known).toBe(false);
    // a plot behind the house
    at(w, (q) => q.kind === 'plot');
    expect(page('farm').known).toBe(true);
    // a Town Hall
    const town = o.settlements.find((s) => !s.home && s.hall)!;
    enterPlace(w, town.node); atHall(w);
    expect(page('deed').known).toBe(true);
    // a stake: the first half of its page
    enterPlace(w, sites(o)[0].id); atStake(w);
    expect(page('found')).toMatchObject({ known: true, stage: 1, stages: 2, next: 'Found one: what its steward does.' });
    const before = page('found').lines.length;
    laden(w);
    act(w, { type: 'found', own: true, name: 'Crane Ford' });
    expect(page('found')).toMatchObject({ stage: 2, stages: 2 });
    expect(page('found').lines.length).toBeGreaterThan(before);
    const all = ['market', 'price', 'farm', 'deed', 'found'].flatMap((id) => page(id).lines.map((l) => l.text)).join(' ');
    expect(all).not.toMatch(BLANK);
    expect(all).toMatch(new RegExp(`${FOUNDING.hall.wood} wood and ${FOUNDING.hall.ore} ore`));
    expect(all).toMatch(new RegExp(`a charter \\(${FOUNDING.charter.gems} gems\\)`));
    expect(all).toMatch(/You pay 10% over the price and are paid 10% under it \(5% where the place has built a market\)/);
    expect(all).toMatch(/A deed costs 6 seasons/);
    // nothing is learned in the test room
    const t = createWorld(SEEDS[0]); t.test = { id: 'strain' } as never;
    at(t, (q) => q.kind === 'board');
    expect(wikiEntries(t, t.players[0], 'overworld').find((e) => e.key === 'overworld:life:market')!.known).toBe(false);
  });
});

describe('the audit of Phase 2 (docs/REVIEW_LOG.md): a steward\'s order', () => {
  it('what a steward orders is what the place saves for', () => {
    const { o, s } = founded();
    // (what it sets aside, asked of the rule itself: a place so small that it wants less than the least any place
    // wants, ECON.wantLeast, shows only a part of it in what it wants)
    const aside = { food: 0, ore: 0, wood: 0, lux: 0 }, set = { food: 0, ore: 0, wood: 0, lux: 0 };
    const free = wantAll(o, s, aside);
    s.order = 'wall';
    const walled = wantAll(o, s, set), own = nextBuilding(o, s);
    expect(orderOf(s)).toBe('wall');
    expect(set.ore - aside.ore).toBeCloseTo(BUILDINGS.wall.ore - (own ? BUILDINGS[own].ore : 0), 6);
    expect(set.wood - aside.wood).toBeCloseTo(BUILDINGS.wall.wood - (own ? BUILDINGS[own].wood : 0), 6);
    expect(walled.ore).toBeGreaterThan(free.ore); expect(walled.wood).toBeGreaterThan(free.wood);
  });
});
