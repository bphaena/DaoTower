// Walking the world (Phase 1 of the overworld, piece 4): the waystone's rules are tested with the places
// (tests/nodes.test.ts); here are the roads: a gate for each, signposts, travel on foot, and what a life learns
// of the map (src/sim/travel.ts).
import { describe, expect, it } from 'vitest';
import { TILE } from '../src/data/balance';
import { CLOCK, PLACES } from '../src/data/overworld';
import { tileAt, tileHeight } from '../src/sim/map';
import { roadsOf, towerOf, wayBetween } from '../src/sim/overworld';
import { fromSave, migrate, toSave } from '../src/sim/save';
import { createWorld, enterTower, gatesOf, interactTarget, knownPlaces, partyNode, partySpeed, placeTitle, toggleMap, travel, tripTo } from '../src/sim/sim';
import type { Floor, Prop, World } from '../src/sim/types';
import { enterPlace } from '../src/sim/world';
import { act, run } from './helpers';

const SEEDS = [11, 2024, 77123, 1739456708, 500600, 9];

/** every tile that can be walked to from where you arrive */
function reach(f: Floor): Uint8Array {
  const seen = new Uint8Array(f.w * f.h);
  const sx = Math.floor(f.spawn.x / TILE), sy = Math.floor(f.spawn.y / TILE);
  const q = [sx + sy * f.w];
  seen[q[0]] = 1;
  for (let k = 0; k < q.length; k++) {
    const x = q[k] % f.w, y = (q[k] - x) / f.w;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy, ni = nx + ny * f.w;
      if (nx < 0 || ny < 0 || nx >= f.w || ny >= f.h || seen[ni] || tileHeight(tileAt(f, nx, ny)) > 0) continue;
      seen[ni] = 1; q.push(ni);
    }
  }
  return seen;
}
/** the tile just inside the floor's edge at a gate */
const inside = (f: Floor, q: Prop): [number, number] => [Math.max(1, Math.min(f.w - 2, Math.floor(q.x / TILE))), Math.max(1, Math.min(f.h - 2, Math.floor(q.y / TILE)))];
const gateTo = (w: World, to: number) => w.floor.props.find((q) => q.kind === 'roadGate' && q.to === to)!;
/** walk up to the gate of the road to a place, and press E */
function atGate(w: World, to: number) {
  const g = gateTo(w, to), [tx, ty] = inside(w.floor, g), p = w.players[0];
  p.x = (tx + 0.5) * TILE; p.y = (ty + 0.5) * TILE;
  run(w, { interact: true });
  return g;
}

describe('the roads out of a place: "edge gates with signposts ... walking through one: travelTo" (the plan of piece 4, step 3)', () => {
  it('every place of six worlds has one gate for each of its roads, a signpost beside each, and a clear walk to every gate', () => {
    for (const seed of SEEDS) {
      const w = createWorld(seed), o = w.overworld;
      for (const n of o.nodes) {
        enterPlace(w, n.id);
        const f = w.floor, gates = f.props.filter((q) => q.kind === 'roadGate'), posts = f.props.filter((q) => q.kind === 'signpost');
        const roads = roadsOf(o, n.id);
        expect(gates.map((g) => g.to).sort((a, b) => a! - b!), `${seed}/${n.id}`).toEqual(roads.map((r) => r.to).sort((a, b) => a - b));
        expect(posts.map((g) => g.to).sort((a, b) => a! - b!)).toEqual(gates.map((g) => g.to).sort((a, b) => a! - b!));
        const can = reach(f), spots = new Set<string>();
        for (const g of gates) {
          expect(g.days).toBe(roads.find((r) => r.to === g.to)!.days);
          // in the floor's edge, on no other gate, and not where the Tower's own gate stands
          const gx = Math.floor(g.x / TILE), gy = Math.floor(g.y / TILE);
          expect(gx === 0 || gy === 0 || gx === f.w - 1 || gy === f.h - 1).toBe(true);
          expect(spots.has(`${gx},${gy}`)).toBe(false); spots.add(`${gx},${gy}`);
          for (const q of f.props) if (q.kind === 'towerGate') expect(Math.abs(q.x - g.x) + Math.abs(q.y - g.y)).toBeGreaterThan(TILE * 4);
          const [tx, ty] = inside(f, g);
          expect(can[tx + ty * f.w], `${seed}/${n.id} gate to ${g.to}`).toBe(1);
          // its signpost stands right beside it
          const post = posts.find((q) => q.to === g.to)!;
          expect(Math.hypot(post.x - g.x, post.y - g.y)).toBeLessThan(TILE * 1.5);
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

  it('E at a gate names the road and its days; [1] walks it: the days pass, you arrive at the gate that leads back, and the way home is the same road', () => {
    for (const seed of SEEDS) {
      const w = createWorld(seed), o = w.overworld, p = w.players[0], home = o.home;
      const road = roadsOf(o, home)[0], day = o.day;
      const g = atGate(w, road.to);
      expect(p.menu?.kind).toBe('road');
      act(w, { type: 'closeMenu' });
      const t = interactTarget(w, p)!;
      expect(t.prop).toBe(g);
      expect(t.label).toContain(placeTitle(o, road.to));
      expect(t.note).toContain(road.days === 1 ? '1 day' : `${road.days} days`);
      run(w, { interact: true });
      // a gate only leads where its road leads
      act(w, { type: 'travel', to: roadsOf(o, home).find((r) => r.to !== road.to)?.to ?? -1 });
      expect(partyNode(w)).toBe(home);
      act(w, { type: 'travel', to: road.to });
      expect(w.loc).toEqual({ kind: 'overworld', nodeId: road.to });
      expect(o.day - day).toBeCloseTo(road.days, 1);
      expect(p.menu).toBeNull();
      const back = gateTo(w, home);
      expect(Math.hypot(p.x - back.x, p.y - back.y)).toBeLessThan(TILE * 1.6);
      expect(interactTarget(w, p)?.prop).toBe(back);
      expect(w.run.seen).toEqual(expect.arrayContaining([home, road.to]));
      // ...and back
      run(w, { interact: true }); act(w, { type: 'travel', to: home });
      expect(partyNode(w)).toBe(home);
      expect(o.day - day).toBeCloseTo(road.days * 2, 1);
      const out = gateTo(w, road.to);
      expect(Math.hypot(p.x - out.x, p.y - out.y)).toBeLessThan(TILE * 1.6);
    }
  });

  it('you can walk from home to the Tower by road, without the waystone, and climb', () => {
    for (const seed of SEEDS) {
      const w = createWorld(seed), o = w.overworld, t = towerOf(o), way = wayBetween(o, o.home, t), day = o.day;
      let days = 0;
      for (let i = 1; i < way.length; i++) {
        days += roadsOf(o, way[i - 1]).find((r) => r.to === way[i])!.days;
        atGate(w, way[i]); act(w, { type: 'travel', to: way[i] });
        expect(partyNode(w), `${seed}: step ${i}`).toBe(way[i]);
      }
      expect(o.day - day).toBeCloseTo(days, 1);
      const gate = w.floor.props.find((q) => q.kind === 'towerGate')!, p = w.players[0];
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
      const fresh = w.floor.props.filter((q) => q.kind === 'signpost' && !before.has(q.to!));
      for (const post of fresh) {
        // far from it: nothing is learned
        expect(knownPlaces(w).has(post.to!)).toBe(false);
        const [tx, ty] = inside(w.floor, post);
        p.x = (tx + 0.5) * TILE; p.y = (ty + 0.5) * TILE;
        w.events.length = 0;
        run(w);
        expect(knownPlaces(w).has(post.to!), `${seed}: ${post.to}`).toBe(true);
        expect(w.events.some((e) => e.type === 'text' && e.text.includes(placeTitle(o, post.to!)))).toBe(true);
        // told once
        w.events.length = 0; run(w);
        expect(w.events.some((e) => e.type === 'text' && e.text.startsWith('On your map'))).toBe(false);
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
