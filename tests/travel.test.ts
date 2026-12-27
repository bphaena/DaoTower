// Walking the world (Phase 1 of the overworld, piece 4): the waystone's rules are tested with the places
// (tests/nodes.test.ts); here are the roads: a gate for each, signposts, travel on foot, and what a life learns
// of the map (src/sim/travel.ts).
import { describe, expect, it } from 'vitest';
import { TILE } from '../src/data/balance';
import { CARRIAGE, CLOCK, HEADLINE, PLACES } from '../src/data/overworld';
import { tileAt, tileHeight } from '../src/sim/map';
import { FREE, daysFrom, enemies, isKingdom, roadsOf, settlementAt, towerOf, wayBetween, type Fact, type Ref } from '../src/sim/overworld';
import { fromSave, migrate, toSave } from '../src/sim/save';
import { agoWords, headlineOf } from '../src/sim/sim';
import { createWorld as newWorld, enterTower, gatesOf, interactTarget, knownPlaces, partyNode, partySpeed, placeTitle, postIn, ride, ridesFrom, ridesShut, toggleMap, travel, tripTo } from '../src/sim/sim';
import type { Floor, Prop, World } from '../src/sim/types';
import { enterPlace } from '../src/sim/world';
import { act, run, walkRoad } from './helpers';
import { hereFloor } from '../src/sim/here';

// THE WALKS OF THIS FILE ARE ON A CLEAR ROAD (the test switch `roads`): they are about the walk itself, its days and
// its gates. Who stops you on a road, and what follows, is tests/roads.test.ts (Phase 3, piece 2).
const createWorld: typeof newWorld = (...args) => { const w = newWorld(...args); w.cheats.roads = true; return w; };

const SEEDS = [11, 2024, 77123, 1739456708, 500600, 9];

/** every tile that can be walked to from where you arrive */
function reach(f: Floor): Uint8Array {
  // (counted in the map's own tiles, from its own corner: on the land a place lies somewhere on a continent)
  const seen = new Uint8Array(f.w * f.h);
  const sx = Math.floor(f.spawn.x / TILE) - f.ox, sy = Math.floor(f.spawn.y / TILE) - f.oy;
  const q = [sx + sy * f.w];
  seen[q[0]] = 1;
  for (let k = 0; k < q.length; k++) {
    const x = q[k] % f.w, y = (q[k] - x) / f.w;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy, ni = nx + ny * f.w;
      if (nx < 0 || ny < 0 || nx >= f.w || ny >= f.h || seen[ni] || tileHeight(tileAt(f, nx + f.ox, ny + f.oy)) > 0) continue;
      seen[ni] = 1; q.push(ni);
    }
  }
  return seen;
}
/** the tile just inside the floor's edge at a gate */
// (every tile here is counted in the place's own map, from its own corner: on the land a place lies somewhere on a continent)
const local = (f: Floor, q: { x: number; y: number }): [number, number] => [Math.floor(q.x / TILE) - f.ox, Math.floor(q.y / TILE) - f.oy];
const inside = (f: Floor, q: Prop): [number, number] => { const [x, y] = local(f, q); return [Math.max(1, Math.min(f.w - 2, x)), Math.max(1, Math.min(f.h - 2, y))]; };
/** stand the first player on a tile of the place's own map */
const standOn = (w: World, tx: number, ty: number) => { const f = hereFloor(w), p = w.players[0]; p.x = (tx + f.ox + 0.5) * TILE; p.y = (ty + f.oy + 0.5) * TILE; };
const gateTo = (w: World, to: number) => hereFloor(w).props.find((q) => q.kind === 'roadGate' && q.to === to)!;
/** walk up to the gate of the road to a place, and press E */
function atGate(w: World, to: number) {
  const g = gateTo(w, to), [tx, ty] = inside(hereFloor(w), g);
  standOn(w, tx, ty);
  run(w, { interact: true });
  return g;
}
/** walk up to the signpost of the road to a place, and press E */
function atPost(w: World, to: number) {
  const q = hereFloor(w).props.find((x) => x.kind === 'signpost' && x.to === to)!, p = w.players[0];
  p.menu = null; p.x = q.x; p.y = q.y + 30;
  run(w, { interact: true });
  return q;
}

describe('the roads out of a place: "edge gates with signposts ... walking through one: travelTo" (the plan of piece 4, step 3)', () => {
  it('every place of six worlds has one gate for each of its roads, a signpost beside each, and a clear walk to every gate', () => {
    for (const seed of SEEDS) {
      const w = createWorld(seed), o = w.overworld;
      for (const n of o.nodes) {
        enterPlace(w, n.id);
        const f = hereFloor(w), gates = f.props.filter((q) => q.kind === 'roadGate'), posts = f.props.filter((q) => q.kind === 'signpost');
        const roads = roadsOf(o, n.id);
        expect(gates.map((g) => g.to).sort((a, b) => a! - b!), `${seed}/${n.id}`).toEqual(roads.map((r) => r.to).sort((a, b) => a - b));
        expect(posts.map((g) => g.to).sort((a, b) => a! - b!)).toEqual(gates.map((g) => g.to).sort((a, b) => a! - b!));
        const can = reach(f), spots = new Set<string>();
        for (const g of gates) {
          expect(g.days).toBe(roads.find((r) => r.to === g.to)!.days);
          // in the floor's edge, on no other gate, and not where the Tower's own gate stands
          const [gx, gy] = local(f, g);
          expect(gx === 0 || gy === 0 || gx === f.w - 1 || gy === f.h - 1).toBe(true);
          expect(spots.has(`${gx},${gy}`)).toBe(false); spots.add(`${gx},${gy}`);
          for (const q of f.props) if (q.kind === 'towerGate') expect(Math.abs(q.x - g.x) + Math.abs(q.y - g.y)).toBeGreaterThan(TILE * 4);
          const [tx, ty] = inside(f, g);
          expect(can[tx + ty * f.w], `${seed}/${n.id} gate to ${g.to}`).toBe(1);
          // its signpost stands beside it, a tile inside the edge (two to four tiles along it: tests/nodes.test.ts has the rest)
          const post = posts.find((q) => q.to === g.to)!;
          expect(Math.hypot(post.x - g.x, post.y - g.y)).toBeLessThan(TILE * 4.2);
        }
      }
    }
  });

  it('a gate is on the side that faces where its road leads', () => {
    const w = createWorld(11), o = w.overworld;
    for (const n of o.nodes) {
      const f = { w: 48, h: 36 };
      for (const g of gatesOf(o, n.id, f.w, f.h)) {
        const m = o.nodes[g.to], dx = m.x - n.x, dy = m.y - n.y;
        if (g.side === 'e') expect(dx).toBeGreaterThan(0);
        if (g.side === 'w') expect(dx).toBeLessThan(0);
        if (g.side === 's') expect(dy).toBeGreaterThan(0);
        if (g.side === 'n') expect(dy).toBeLessThan(0);
      }
    }
  });

  // ON THE LAND (the continuous world, archive N145 and N146): "Gates are ways, not menus." Until then E at a gate
  // opened the road's screen and [1] walked it in one step, costing the road's days.
  it('a gate is a way, not a menu: E does nothing at it; its signpost names the road and its days; the road is walked on your own feet to the gate that leads back, in a part of a cart\'s days, and the way home is the same road', () => {
    for (const seed of SEEDS.slice(0, 3)) {
      const w = createWorld(seed), o = w.overworld, p = w.players[0], home = o.home;
      const road = roadsOf(o, home)[0], day = o.day;
      const g = atGate(w, road.to);
      expect(p.menu).toBeNull();
      expect(interactTarget(w, p)?.prop).not.toBe(g);
      // the signpost beside it
      const post = atPost(w, road.to);
      expect(p.menu?.kind).toBe('road');
      act(w, { type: 'closeMenu' });
      const t = interactTarget(w, p)!;
      expect(t.prop).toBe(post);
      expect(t.label).toContain(placeTitle(o, road.to));
      // its screen offers no walk: nobody is carried down a road by a signpost
      run(w, { interact: true });
      act(w, { type: 'travel', to: road.to });
      expect(partyNode(w)).toBe(home);
      expect(o.day - day).toBeLessThan(0.01);
      // walked
      act(w, { type: 'closeMenu' });
      w.events.length = 0;
      const heard = walkRoad(w, road.to);
      expect(heard.some((e) => e.type === 'floor')).toBe(false); // (nothing was loaded on the way)
      expect(w.loc).toEqual({ kind: 'overworld', nodeId: road.to });
      expect(o.day - day).toBeGreaterThan(0);
      expect(o.day - day).toBeLessThan(road.days);
      const back = gateTo(w, home);
      expect(Math.hypot(p.x - back.x, p.y - back.y)).toBeLessThan(TILE * 4);
      expect(w.run.seen).toEqual(expect.arrayContaining([home, road.to]));
      // ...and back
      walkRoad(w, home);
      expect(partyNode(w)).toBe(home);
      expect(w.loc).toEqual({ kind: 'overworld', nodeId: home });
      const out = gateTo(w, road.to);
      expect(Math.hypot(p.x - out.x, p.y - out.y)).toBeLessThan(TILE * 4);
    }
  });

  it('you can walk from home to the Tower by road, without the waystone, and climb', () => {
    for (const seed of SEEDS) {
      const w = createWorld(seed), o = w.overworld, t = towerOf(o), way = wayBetween(o, o.home, t), day = o.day;
      let days = 0;
      for (let i = 1; i < way.length; i++) {
        days += roadsOf(o, way[i - 1]).find((r) => r.to === way[i])!.days;
        walkRoad(w, way[i]); // (on your own feet, out through the gate: the land is one)
        expect(w.loc, `${seed}: step ${i}`).toEqual({ kind: 'overworld', nodeId: way[i] });
      }
      expect(o.day - day).toBeGreaterThan(0);
      expect(o.day - day).toBeLessThan(days); // (a road's days are a loaded cart's: the owner, N146, question 1)
      const gate = hereFloor(w).props.find((q) => q.kind === 'towerGate')!, p = w.players[0];
      p.x = gate.x; p.y = gate.y + TILE;
      run(w, { interact: true });
      expect(p.menu?.kind).toBe('tower');
      act(w, { type: 'enterTower' });
      expect(w.loc.kind).toBe('tower');
    }
  });

  it('quick boots shorten the road: the days are the road\'s divided by your speed', () => {
    const w = createWorld(2024), o = w.overworld, road = [...roadsOf(o, o.home)].sort((a, b) => b.days - a.days)[0];
    expect(partySpeed(w)).toBeGreaterThanOrEqual(1);
    const plain = tripTo(w, road.to)!;
    expect(plain.road).toBe(road.days);
    expect(plain.days).toBeCloseTo(road.days / partySpeed(w), 1);
    w.players[0].boots = null;
    expect(partySpeed(w)).toBe(1);
    expect(tripTo(w, road.to)!.days).toBe(road.days);
  });

  it('a season can turn on the road: the world lives the days you walk', () => {
    const w = createWorld(77123), o = w.overworld;
    const season = () => Math.floor(o.day / CLOCK.seasonDays);
    const first = season();
    let turned = false;
    for (let i = 0; i < 80 && season() === first; i++) {
      const road = roadsOf(o, partyNode(w))[i % roadsOf(o, partyNode(w)).length];
      w.events.length = 0;
      expect(travel(w, road.to)).toBe(true);
      turned ||= w.events.some((e) => e.type === 'calendar');
      expect(w.events.some((e) => e.type === 'travel')).toBe(true);
    }
    expect(season()).toBeGreaterThan(first);
    expect(turned).toBe(true);
    expect(w.status).toBe('playing');
  });

  it('there are no roads to walk from inside the tower, your house or the test room', () => {
    const w = createWorld(11), to = roadsOf(w.overworld, w.overworld.home)[0].to;
    enterTower(w, 0, 0);
    expect(tripTo(w, to)).toBeNull();
    expect(travel(w, to)).toBe(false);
    expect(w.loc.kind).toBe('tower');
  });
});

describe('what a life learns of the map: "the fog map learns what you pass" (the plan of piece 4, step 3)', () => {
  it('a signpost names the place its road leads to once you come near, and the place you stand in is known', () => {
    for (const seed of SEEDS) {
      const w = createWorld(seed), o = w.overworld, p = w.players[0];
      // walk one road out of home: the place beyond it has roads to places a new life does not know
      const first = roadsOf(o, o.home)[0].to;
      travel(w, first);
      run(w);
      expect(w.run.seen).toContain(first);
      const before = knownPlaces(w);
      const fresh = hereFloor(w).props.filter((q) => q.kind === 'signpost' && !before.has(q.to!));
      for (const post of fresh) {
        // far from it: nothing is learned
        expect(knownPlaces(w).has(post.to!)).toBe(false);
        const [tx, ty] = inside(hereFloor(w), post);
        standOn(w, tx, ty);
        w.events.length = 0;
        run(w);
        expect(knownPlaces(w).has(post.to!), `${seed}: ${post.to}`).toBe(true);
        expect(w.events.some((e) => e.type === 'notice' && e.text.includes(placeTitle(o, post.to!)))).toBe(true);
        // told once
        w.events.length = 0; run(w);
        expect(w.events.some((e) => e.type === 'notice' && e.text.startsWith('On your map'))).toBe(false);
      }
      expect(PLACES.signRead).toBeGreaterThan(1.5);
    }
  });

  it('what was learned is saved with the life, and a new life knows only what every life knows', () => {
    const w = createWorld(2024), o = w.overworld, born = knownPlaces(w).size;
    let at = o.home;
    for (let i = 0; i < 6; i++) { const next = roadsOf(o, at).find((r) => !(w.run.seen ?? []).includes(r.to)) ?? roadsOf(o, at)[0]; travel(w, next.to); at = next.to; run(w); }
    const known = knownPlaces(w);
    expect(known.size).toBeGreaterThan(born);
    const back = fromSave(migrate(JSON.parse(JSON.stringify(toSave(w))))!, 3)!;
    expect([...knownPlaces(back)].sort((a, b) => a - b)).toEqual([...known].sort((a, b) => a - b));
    expect(back.loc).toEqual(w.loc);
    // a list that was damaged is made safe
    const raw = JSON.parse(JSON.stringify(toSave(w)));
    raw.run.run.seen = [1, 1, -4, 9999, 'x', 2.5];
    const safe = fromSave(migrate(raw)!, 3)!;
    expect(safe.run.seen).toEqual([1]);
    expect(knownPlaces(createWorld(2024)).size).toBe(born);
  });

  it('on the world map you walk to a place you know, by the shortest way over places you know; an unknown place cannot be picked', () => {
    const w = createWorld(11), o = w.overworld, p = w.players[0], t = towerOf(o), day = o.day;
    // every life knows the Tower and the way to it: the map walks all of it at once
    const way = wayBetween(o, o.home, t);
    let days = 0;
    for (let i = 1; i < way.length; i++) days += roadsOf(o, way[i - 1]).find((r) => r.to === way[i])!.days;
    const trip = tripTo(w, t)!;
    expect(trip.via[0]).toBe(o.home);
    expect(trip.via[trip.via.length - 1]).toBe(t);
    expect(trip.road).toBeLessThanOrEqual(days + 0.001);
    // an action with no map open does nothing
    act(w, { type: 'travel', to: t });
    expect(partyNode(w)).toBe(o.home);
    // a place nobody has told you of
    const unknown = o.nodes.find((n) => !knownPlaces(w).has(n.id) && !roadsOf(o, o.home).some((r) => r.to === n.id))!;
    expect(tripTo(w, unknown.id)).toBeNull();
    toggleMap(w, p);
    expect(p.menu?.kind).toBe('worldMap');
    act(w, { type: 'travel', to: unknown.id });
    expect(partyNode(w)).toBe(o.home);
    expect(p.menu?.kind).toBe('worldMap');
    act(w, { type: 'travel', to: t });
    expect(partyNode(w)).toBe(t);
    expect(p.menu).toBeNull();
    expect(o.day - day).toBeCloseTo(trip.days, 1);
    // you arrive by the gate of the last road you walked, and every place passed is on the map for good
    const last = trip.via[trip.via.length - 2], g = gateTo(w, last);
    expect(Math.hypot(p.x - g.x, p.y - g.y)).toBeLessThan(TILE * 1.6);
    expect(w.run.seen).toEqual(expect.arrayContaining(trip.via));
    // where you are is no trip
    expect(tripTo(w, t)).toBeNull();
  });
});

describe('hired carriages: "fast travel for coin; the clock still moves, by less than on foot" (owner, archive N124; the plan of piece 4, step 7)', () => {
  /** stand before the carriage post of the place, and press E */
  const atPost = (w: World) => { const q = hereFloor(w).props.find((x) => x.kind === 'carriage')!, p = w.players[0]; p.x = q.x; p.y = q.y + TILE; run(w, { interact: true }); return q; };
  /** a world, standing in one of its towns or cities that has somewhere to drive to */
  const inTown = (seed: number) => {
    const w = createWorld(seed), o = w.overworld;
    for (const s of o.settlements.filter((x) => postIn(x) && !x.home)) { enterPlace(w, s.node); if (ridesFrom(w).length) return { w, o, s, p: w.players[0] }; }
    throw new Error(`world ${seed}: no town with a ride`);
  };

  it('every town and city of six worlds has a carriage post you can walk to, and no smaller place has one', () => {
    let posts = 0;
    for (const seed of SEEDS) {
      const w = createWorld(seed), o = w.overworld;
      for (const s of o.settlements) {
        enterPlace(w, s.node);
        const q = hereFloor(w).props.filter((x) => x.kind === 'carriage');
        expect(q.length, `world ${seed}, ${s.name}`).toBe(postIn(s) ? 1 : 0);
        expect(postIn(s)).toBe(s.tier >= PLACES.townTier);
        if (!q.length) { expect(ridesFrom(w)).toEqual([]); continue; }
        posts++;
        const seen = reach(hereFloor(w)), [tx, ty0] = local(hereFloor(w), q[0]), ty = ty0 + 1;
        expect(seen[tx + ty * hereFloor(w).w], `world ${seed}, ${s.name}: the post can be walked to`).toBe(1);
        // the shop, the blacksmith and the inn are still there beside it
        if (!s.home) expect(['shop', 'smith', 'inn'].every((k) => hereFloor(w).props.some((x) => x.kind === k))).toBe(true);
      }
      // the wilds and the Tower have none
      enterPlace(w, towerOf(o));
      expect(hereFloor(w).props.some((x) => x.kind === 'carriage')).toBe(false);
      expect(ridesFrom(w)).toEqual([]);
    }
    expect(posts).toBeGreaterThan(12);
  });

  it('a home that has grown into a town keeps its four services and gets a post of its own', () => {
    const w = createWorld(11), o = w.overworld, home = settlementAt(o, o.home)!;
    home.tier = 3;
    enterPlace(w, o.home);
    for (const k of ['healer', 'shop', 'smith', 'storage', 'home', 'waystone', 'carriage']) expect(hereFloor(w).props.filter((x) => x.kind === k).length, k).toBe(1);
    const q = hereFloor(w).props.find((x) => x.kind === 'carriage')!;
    expect(reach(hereFloor(w))[local(hereFloor(w), q)[0] + (local(hereFloor(w), q)[1] + 1) * hereFloor(w).w]).toBe(1);
  });

  it('a post offers the nearest towns and cities: a third of the days on foot, a price by the days saved', () => {
    for (const seed of SEEDS) {
      const { w, o, s } = inTown(seed);
      const rides = ridesFrom(w), far = daysFrom(o, s.node);
      expect(rides.length).toBeLessThanOrEqual(CARRIAGE.most);
      for (const r of rides) {
        const there = settlementAt(o, r.to)!;
        expect(postIn(there)).toBe(true);
        expect(r.to).not.toBe(s.node);
        expect(r.via[0]).toBe(s.node);
        expect(r.via.at(-1)).toBe(r.to);
        for (let i = 1; i < r.via.length; i++) expect(roadsOf(o, r.via[i - 1]).some((x) => x.to === r.via[i])).toBe(true);
        expect(r.foot).toBeGreaterThanOrEqual(Math.round(far[r.to] * 10) / 10); // (never shorter than the shortest way there is)
        expect(r.days).toBeCloseTo(Math.max(0.1, Math.round(r.foot * CARRIAGE.share * 10) / 10), 6);
        expect(r.days).toBeLessThan(r.foot);
        expect(r.price).toBe(Math.max(CARRIAGE.least, Math.ceil((r.foot - r.days) * CARRIAGE.perDay)));
      }
      expect(rides.map((r) => r.foot)).toEqual([...rides.map((r) => r.foot)].sort((a, b) => a - b));
    }
  });

  it('E at the post, then a number: you pay, the days pass, the world lives them, and you step down at the post there', () => {
    const { w, o, s, p } = inTown(2024);
    atPost(w);
    expect(p.menu?.kind).toBe('carriage');
    const r = ridesFrom(w)[0], day = o.day;
    p.gems = r.price + 7;
    act(w, { type: 'ride', to: r.to });
    expect(p.menu).toBeNull();
    expect(p.gems).toBe(7);
    expect(w.loc).toEqual({ kind: 'overworld', nodeId: r.to });
    expect(o.day - day).toBeCloseTo(r.days, 6);
    const post = hereFloor(w).props.find((x) => x.kind === 'carriage')!;
    expect(Math.hypot(p.x - post.x, p.y - post.y)).toBeLessThan(TILE * 1.5);
    expect(w.events.some((e) => e.type === 'travel' && e.to === r.to && e.by === 'carriage')).toBe(true);
    // the places passed are on your map now, and the town you left is among the rides back
    for (const id of r.via) expect(knownPlaces(w).has(id)).toBe(true);
    expect(ridesFrom(w).some((x) => x.to === s.node)).toBe(true);
    // saved where you stepped down
    expect(fromSave(migrate(JSON.parse(JSON.stringify(toSave(w))))!, 3)!.loc).toEqual({ kind: 'overworld', nodeId: r.to });
  });

  it('the driver knows the roads: a town that is not on your map can be ridden to', () => {
    const { w, p } = inTown(77123);
    const r = ridesFrom(w).find((x) => !knownPlaces(w).has(x.to));
    if (!r) return; // (this world's towns are all known from where it starts: nothing to show)
    p.gems = 9999;
    expect(tripTo(w, r.to) === null || r.via.length === 2).toBe(true);
    expect(ride(w, p, r.to)).toBe(true);
    expect(knownPlaces(w).has(r.to)).toBe(true);
  });

  it('too few gems, a place with no post, or no post where you stand: no ride, nothing paid, no time passed', () => {
    const { w, o, p } = inTown(9);
    atPost(w);
    const r = ridesFrom(w)[0], day = o.day, here = w.loc; // (the clock stands still while the post's menu is open)
    p.gems = r.price - 1;
    act(w, { type: 'ride', to: r.to });
    expect([w.loc, o.day, p.gems]).toEqual([here, day, r.price - 1]);
    expect(p.menu?.kind).toBe('carriage');
    p.gems = 9999;
    const village = o.settlements.find((x) => !postIn(x))!;
    act(w, { type: 'ride', to: towerOf(o) });
    act(w, { type: 'ride', to: village.node });
    act(w, { type: 'ride', to: here.kind === 'overworld' ? here.nodeId : -1 });
    expect([w.loc, o.day, p.gems]).toEqual([here, day, 9999]);
    // the action is the post's own: not from another menu, and not from a village
    act(w, { type: 'closeMenu' });
    act(w, { type: 'ride', to: r.to });
    expect(w.loc).toEqual(here);
    enterPlace(w, village.node);
    expect(ride(w, p, r.to)).toBe(false);
    expect(w.loc).toEqual({ kind: 'overworld', nodeId: village.node });
  });

  it('a carriage does not cross a border at war: no ride into, or through, a place of a kingdom the post\'s kingdom fights', () => {
    let shutSeen = 0, detours = 0;
    for (const seed of SEEDS) {
      const w = createWorld(seed), o = w.overworld;
      for (const s of o.settlements.filter((x) => postIn(x))) {
        enterPlace(w, s.node);
        const foe = (id: number) => { const t = settlementAt(o, id); return !!t && enemies(o, s.faction, t.faction); };
        const far = daysFrom(o, s.node);
        for (const r of ridesFrom(w)) {
          expect(r.via.some(foe), `world ${seed}, from ${s.name}`).toBe(false);
          if (r.foot > Math.round(far[r.to] * 10) / 10) detours++;
        }
        const shut = o.settlements.filter((t) => t.node !== s.node && postIn(t) && foe(t.node)).length;
        expect(ridesShut(w)).toBe(shut);
        shutSeen += shut;
      }
    }
    expect(shutSeen).toBeGreaterThan(0); // (every world is handed over at war: some post has a town it will not drive to)
    expect(detours).toBeGreaterThanOrEqual(0);
    // and when the war ends, the road is open again
    const w = createWorld(11), o = w.overworld;
    const s = o.settlements.find((x) => { if (!postIn(x)) return false; enterPlace(w, x.node); return ridesShut(w) > 0; })!;
    const before = ridesFrom(w).length;
    for (const f of o.feuds) f.warSince = null;
    expect(ridesShut(w)).toBe(0);
    expect(ridesFrom(w).length).toBeGreaterThanOrEqual(before);
    expect(s).toBeTruthy();
  });

  it('there is no carriage to hire from inside the tower, your house or the test room', () => {
    const w = createWorld(3);
    enterTower(w, 0, 0);
    expect(ridesFrom(w)).toEqual([]);
    expect(ride(w, w.players[0], 0)).toBe(false);
  });
});

describe('the headline: one line of news under a settlement\'s name as you walk in (owner, archive N127: "A")', () => {
  const YEAR = CLOCK.seasonDays * CLOCK.seasons.length;
  const ref = (id: number): Ref => ({ kind: 'settlement', id });
  /** a world with nothing in its chronicle, a town of a kingdom in it, and another settlement */
  const quiet = (seed = 11) => {
    const w = createWorld(seed), o = w.overworld;
    o.chronicle = [];
    const s = o.settlements.find((x) => !x.home && x.tier >= 3 && isKingdom(o, x.faction))!, t = o.settlements.find((x) => x !== s && !x.home)!;
    s.hall = true;
    for (const x of o.settlements) delete x.short; // (no shortage told: that is a headline of its own, below)
    const tell = (back: number, what: Fact['what'], who: Ref | null, whom: Ref | null, more: Partial<Fact> = {}) => { o.chronicle.push({ day: o.day - back, what, who, whom, where: s.node, ...more }); o.chronicle.sort((a, b) => a.day - b.day); };
    return { w, o, s, t, tell };
  };

  it('when a thing happened is said as in the street: this season, last season, last year\'s season, then the year', () => {
    const now = 160 * YEAR + CLOCK.seasonDays + 3; // (the fourth day of the second season of a year)
    const [first, second] = CLOCK.seasons.map((x) => x.toLowerCase());
    expect(agoWords(now, now - 2)).toBe(`this ${second}`);
    expect(agoWords(now, now - 5)).toBe(`last ${first}`);
    expect(agoWords(now, now - YEAR)).toBe(`last ${second}`);
    expect(agoWords(now, now - YEAR - CLOCK.seasonDays)).toMatch(/^in Year \d+$/);
  });

  it('a fact is told from the place\'s own side, with who did it', () => {
    const { w, o, s, t, tell } = quiet();
    tell(20, 'sacked', ref(t.id), ref(s.id), { n: 2 });
    expect(headlineOf(w, s.node)).toBe(`Sacked ${agoWords(o.day, o.day - 20)} by ${t.name}: its Town Hall fell.`);
    // the one who did it has the same fact as its own news, told the other way round
    expect(headlineOf(w, t.node)).toBe(`Its soldiers sacked ${s.name} ${agoWords(o.day, o.day - 20)}.`);
    // and a place it does not concern says nothing of it
    const other = o.settlements.find((x) => x !== s && x !== t && x.hall && !isKingdom(o, x.faction));
    if (other) expect(headlineOf(w, other.node)).toBeNull();
    o.chronicle = [];
    tell(3, 'grew', ref(s.id), null, { n: 3 });
    expect(headlineOf(w, s.node)).toBe(`Grew into a town ${agoWords(o.day, o.day - 3)}.`);
    o.chronicle = [];
    tell(3, 'robbed', { kind: 'place', id: 0 }, ref(s.id), { why: { k: 'weak', name: 'Black Fang Hold' } as Fact['why'] });
    expect(headlineOf(w, s.node)).toBe(`Robbed ${agoWords(o.day, o.day - 3)} by the bandits of Black Fang Hold.`);
    o.chronicle = [];
    tell(3, 'tide', null, null, { why: { k: 'weak', hit: [s.id] } as Fact['why'] });
    expect(headlineOf(w, s.node)).toBe(`Struck ${agoWords(o.day, o.day - 3)} by a tide of beasts out of the Tower.`);
  });

  it('the freshest news wins; a thing that shaped the world stays news for longer than a small one; old news is no news', () => {
    const { w, o, s, t, tell } = quiet();
    for (const f of o.feuds) f.warSince = null;
    tell(0.5 * YEAR, 'sacked', ref(t.id), ref(s.id));
    tell(0.1 * YEAR, 'raided', ref(t.id), ref(s.id));
    expect(headlineOf(w, s.node)).toMatch(/^Sacked /); // (the raid is newer, but by less than a year)
    o.chronicle = [];
    tell((HEADLINE.big - 0.4) * YEAR, 'sacked', ref(t.id), ref(s.id));
    tell(0.1 * YEAR, 'raided', ref(t.id), ref(s.id));
    expect(headlineOf(w, s.node)).toMatch(/^Raided /);
    o.chronicle = [];
    tell((HEADLINE.small + 0.1) * YEAR, 'raided', ref(t.id), ref(s.id));
    expect(headlineOf(w, s.node)).toBeNull();
    tell((HEADLINE.big + 0.1) * YEAR, 'sacked', ref(t.id), ref(s.id));
    expect(headlineOf(w, s.node)).toBeNull();
    tell((HEADLINE.big - 0.1) * YEAR, 'took', ref(t.id), ref(s.id));
    expect(headlineOf(w, s.node)).toMatch(/^Taken in Year \d+ by /);
  });

  it('with no news, a place says how it stands: its Town Hall fallen, or its kingdom at war; else nothing', () => {
    const { w, o, s } = quiet();
    const war = o.feuds.find((f) => f.warSince !== null && (f.a === s.faction || f.b === s.faction));
    if (war) expect(headlineOf(w, s.node)).toBe(`At war with ${o.factions[war.a === s.faction ? war.b : war.a].name} since ${CLOCK.seasons[Math.floor((war.warSince! % YEAR) / CLOCK.seasonDays)]}, Year ${Math.floor(war.warSince! / YEAR) + 1}.`);
    s.hall = false;
    expect(headlineOf(w, s.node)).toBe('Its Town Hall lies fallen.');
    s.hall = true;
    for (const f of o.feuds) f.warSince = null;
    expect(headlineOf(w, s.node)).toBeNull();
    // a free place is at war with nobody
    const free = o.settlements.find((x) => x.faction === FREE && x.hall);
    if (free) expect(headlineOf(w, free.node)).toBeNull();
  });

  it('a shortage you can see: a place its market has told short of a good says so as you walk in, after its news and a fallen Town Hall, before a war (Phase 2, piece 2)', () => {
    const { w, o, s, t, tell } = quiet();
    s.short = ['ore'];
    expect(headlineOf(w, s.node)).toBe('Ore runs short here.');
    s.short = ['lux'];
    expect(headlineOf(w, s.node)).toBe('Luxuries run short here.');
    s.short = ['food', 'ore', 'lux'];
    expect(headlineOf(w, s.node)).toBe('Food, ore and luxuries run short here.');
    s.hall = false;
    expect(headlineOf(w, s.node)).toBe('Its Town Hall lies fallen.');
    s.hall = true;
    tell(0.1 * YEAR, 'raided', ref(t.id), ref(s.id));
    expect(headlineOf(w, s.node)).toMatch(/^Raided /);
    o.chronicle = []; delete s.short;
    for (const f of o.feuds) f.warSince = null;
    expect(headlineOf(w, s.node)).toBeNull();
  });

  it('the wilds and the Tower have no headline, and every settlement of six worlds has a line that can be read, or none', () => {
    let lines = 0, places = 0;
    for (const seed of SEEDS) {
      const w = createWorld(seed), o = w.overworld;
      expect(headlineOf(w, towerOf(o))).toBeNull();
      const wild = o.nodes.find((n) => !settlementAt(o, n.id) && n.id !== towerOf(o))!;
      expect(headlineOf(w, wild.id)).toBeNull();
      for (const s of o.settlements) {
        const h = headlineOf(w, s.node);
        places++;
        if (h === null) continue;
        lines++;
        expect(h, `world ${seed}, ${s.name}`).toMatch(/^[A-Z].*\.$/);
        expect(h).not.toMatch(/undefined|NaN|nobody|a lost |null/);
        expect(h.length, h).toBeLessThanOrEqual(96); // (the banner's line shrinks its letters to fit: 116 fit at the smallest)
      }
    }
    expect(lines).toBeGreaterThan(places / 2); // (a new life begins in a world at war: most places have something to say)
  });
});
