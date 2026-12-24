// A place you stand in (Phase 1 of the overworld, piece 4): the maps of the overworld's places, built from the
// world's lasting state each time you arrive (src/sim/nodes.ts).
import { describe, expect, it } from 'vitest';
import { SAVE, TILE } from '../src/data/balance';
import { PLACES, TIERS, WORLDGEN } from '../src/data/overworld';
import { tileAt, tileHeight } from '../src/sim/map';
import { buildPlace, lotsOf, placePlan, placeSize } from '../src/sim/nodes';
import { settlementAt, towerOf } from '../src/sim/overworld';
import { Rng } from '../src/sim/rng';
import { fromSave, migrate, toSave } from '../src/sim/save';
import { createWorld, enterTower, partyNode, useWaystone, waystoneTo } from '../src/sim/sim';
import type { Floor, World } from '../src/sim/types';
import { enterHome, enterPlace, floorSeed } from '../src/sim/world';
import { act, open, run } from './helpers';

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
const below = (f: Floor, q: { x: number; y: number }) => Math.floor(q.x / TILE) + (Math.floor(q.y / TILE) + 1) * f.w;
const placeOf = (w: World, node: number) => buildPlace(w.overworld, node, new Rng(floorSeed(w.run.seed, { kind: 'overworld', nodeId: node })), { next: () => 0 });
const shape = (f: Floor) => JSON.stringify({ w: f.w, h: f.h, tiles: Array.from(f.tiles), props: f.props.map((q) => [q.kind, q.x, q.y, q.look ?? '']) });

describe('a place you stand in: "Location gains { kind: \'overworld\', nodeId }" (the plan of piece 4, step 1)', () => {
  it('a new life stands in its home\'s place, drawn from the world\'s state: its name, its size by its tier', () => {
    for (const seed of SEEDS) {
      const w = createWorld(seed), o = w.overworld, s = settlementAt(o, o.home)!;
      expect(w.loc).toEqual({ kind: 'overworld', nodeId: o.home });
      expect(partyNode(w)).toBe(o.home);
      expect(w.floor.def.kind).toBe('place');
      expect(w.floor.def.title).toBe(s.name);
      expect([w.floor.w, w.floor.h]).toEqual(PLACES.size[s.tier]);
      expect(w.run.made).toBe(WORLDGEN.version);
    }
  });

  it('the sizes are the owner\'s (N114): a village about 48 by 36 tiles, a town about 68 by 50, a city about 90 by 66', () => {
    expect(placeSize(2)).toEqual({ w: 48, h: 36 });
    expect(placeSize(3)).toEqual({ w: 68, h: 50 });
    expect(placeSize(4)).toEqual({ w: 90, h: 66 });
    expect(placeSize(0).w).toBeGreaterThan(0);
  });

  it('the home holds everything the old town held, whatever its tier, and each can be walked to from where you arrive', () => {
    for (const seed of SEEDS) {
      const w = createWorld(seed), f = w.floor, can = reach(f);
      for (const kind of ['healer', 'shop', 'smith', 'storage', 'furnace', 'workbench', 'home', 'waystone']) {
        const q = f.props.filter((x) => x.kind === kind);
        expect(q.length, `${kind} in world ${seed}`).toBe(1);
        expect(can[below(f, q[0])], `${kind} can be walked to in world ${seed}`).toBe(1);
      }
      expect(f.props.filter((x) => x.kind === 'npc').length).toBe(3);
      // and they work as they did
      const p = w.players[0];
      p.hp = 10; p.gems = 500;
      open(w, 'healer'); expect(p.menu?.kind).toBe('healer');
      act(w, { type: 'heal' }); expect(p.hp).toBe(p.maxHp);
      open(w, 'waystone'); expect(p.menu?.kind).toBe('waystone'); act(w, { type: 'closeMenu' });
      open(w, 'home'); expect(w.loc.kind).toBe('house');
      open(w, 'door'); expect(w.loc).toEqual({ kind: 'overworld', nodeId: w.overworld.home });
      // out of your house you stand at its door
      const home = w.floor.props.find((x) => x.kind === 'home')!;
      expect(Math.hypot(p.x - home.x, p.y - home.y)).toBeLessThan(TILE * 2);
    }
  });

  it('the waystone at home leads to the Tower\'s own place and back, both ways, and no time passes (N124, N126)', () => {
    for (const seed of SEEDS) {
      const w = createWorld(seed), o = w.overworld, t = towerOf(o), p = w.players[0];
      expect(waystoneTo(w)).toBe(t);
      const day = o.day;
      open(w, 'waystone'); act(w, { type: 'waystone' });
      expect(w.loc).toEqual({ kind: 'overworld', nodeId: t });
      expect(partyNode(w)).toBe(t);
      expect(w.floor.def.title).toBe('The Tower');
      expect([w.floor.w, w.floor.h]).toEqual(PLACES.towerSize);
      expect(o.day - day).toBeLessThan(0.01);
      // you stand at the stone on the other side, and the gate is a short clear walk away
      const stone = w.floor.props.find((q) => q.kind === 'waystone')!, gate = w.floor.props.find((q) => q.kind === 'towerGate')!;
      expect(Math.hypot(p.x - stone.x, p.y - stone.y)).toBeLessThan(TILE * 1.5);
      expect(Math.hypot(gate.x - stone.x, gate.y - stone.y)).toBeLessThan(TILE * 7);
      expect(reach(w.floor)[below(w.floor, gate)]).toBe(1);
      // nobody lives at the Tower's foot: no building, no service
      expect(w.floor.props.some((q) => ['building', 'house', 'healer', 'shop', 'smith', 'storage', 'home'].includes(q.kind))).toBe(false);
      // the gate opens the tower as it always did
      open(w, 'towerGate'); expect(p.menu?.kind).toBe('tower');
      act(w, { type: 'enterTower' }); expect(w.loc).toEqual({ kind: 'tower', segment: 0, floor: 0 });
      // out by the pad you arrived on: you stand before the gate, at the Tower
      { const pad = w.floor.props.find((q) => q.kind === 'arrival')!; w.enemies = []; p.y -= 200; run(w, {}, 2); p.x = pad.x; p.y = pad.y - 20; run(w, { interact: true }); } // (the pad opens once you have stepped off it)
      act(w, { type: 'leave', to: 'town' });
      expect(w.loc).toEqual({ kind: 'overworld', nodeId: t });
      expect(Math.hypot(p.x - gate.x, p.y - gate.y)).toBeLessThan(TILE * 1.5);
      // and the stone leads home again, to the stone there
      expect(waystoneTo(w)).toBe(o.home);
      open(w, 'waystone'); act(w, { type: 'waystone' });
      expect(w.loc).toEqual({ kind: 'overworld', nodeId: o.home });
      const back = w.floor.props.find((q) => q.kind === 'waystone')!;
      expect(Math.hypot(p.x - back.x, p.y - back.y)).toBeLessThan(TILE * 1.5);
      expect(o.day - day).toBeLessThan(0.01);
    }
  });

  it('there is no waystone anywhere else, and the action does nothing without one', () => {
    const w = createWorld(11), o = w.overworld, other = o.settlements.find((s) => !s.home)!;
    enterPlace(w, other.node);
    expect(waystoneTo(w)).toBeNull();
    expect(w.floor.props.some((q) => q.kind === 'waystone' || q.kind === 'towerGate')).toBe(false);
    expect(useWaystone(w)).toBe(false);
    expect(w.loc).toEqual({ kind: 'overworld', nodeId: other.node });
    // nor from inside the tower or your house
    enterTower(w, 0, 0); expect(waystoneTo(w)).toBeNull();
  });

  it('a land\'s ruler fallen still leads home (its portal), and a save made at the Tower wakes at the Tower', () => {
    const w = createWorld(2024), t = towerOf(w.overworld);
    enterPlace(w, t);
    const back = fromSave(migrate(JSON.parse(JSON.stringify(toSave(w))))!, 3)!;
    expect(back.loc).toEqual({ kind: 'overworld', nodeId: t });
    expect(back.floor.props.some((q) => q.kind === 'towerGate')).toBe(true);
  });

  it('the Town Hall and the buildings stand where the world says: one for each building of the settlement, the Hall or its ruin', () => {
    for (const seed of SEEDS) {
      const w = createWorld(seed), o = w.overworld;
      for (const s of o.settlements) {
        const f = placeOf(w, s.node), built = f.props.filter((q) => q.kind === 'building');
        const lots = lotsOf(f.w, f.h).length, fit = Math.min(s.buildings.length, Math.max(0, lots - PLACES.firstSlot));
        expect(built.filter((q) => q.look === 'hall' || q.look === 'hallRuin').map((q) => q.look)).toEqual([s.hall ? 'hall' : 'hallRuin']);
        expect(built.filter((q) => q.look !== 'hall' && q.look !== 'hallRuin').map((q) => q.look)).toEqual(s.buildings.slice(0, fit));
        expect(fit, `every building of ${s.name} (tier ${s.tier}) has a lot`).toBe(s.buildings.length);
        // houses for its people
        expect(f.props.filter((q) => q.kind === 'house').length).toBeGreaterThanOrEqual(PLACES.housesMin);
        // and nothing closes a way: every open tile of the place can be walked to
        const can = reach(f);
        for (let i = 0; i < f.tiles.length; i++) if (tileHeight(f.tiles[i]) === 0) expect(can[i], `tile ${i % f.w},${Math.floor(i / f.w)} of ${s.name}`).toBe(1);
      }
    }
  });

  it('a building\'s spot comes from its slot: a place you come back to is as you left it, and what the world built since stands where its slot is', () => {
    const w = createWorld(2024), o = w.overworld, s = settlementAt(o, o.home)!;
    s.buildings = ['farm'];
    const spots = (f: Floor) => Object.fromEntries(f.props.filter((q) => q.kind === 'building').map((q) => [q.look, `${q.x},${q.y}`]));
    const before = placeOf(w, s.node);
    expect(shape(placeOf(w, s.node))).toBe(shape(before)); // (leaving and coming back)
    s.buildings.push('granary');
    const grown = placeOf(w, s.node);
    expect(spots(grown).farm).toBe(spots(before).farm);
    expect(spots(grown).hall).toBe(spots(before).hall);
    expect(spots(grown).granary).toBeDefined();
    expect(spots(grown).granary).not.toBe(spots(grown).farm);
    // its Town Hall falls: the ruin lies where the Hall stood; the way to the Tower, your House and Storage stand (protected: N114)
    s.hall = false;
    const struck = placeOf(w, s.node);
    expect(spots(struck).hallRuin).toBe(spots(before).hall);
    expect(spots(struck).hall).toBeUndefined();
    for (const kind of ['waystone', 'home', 'storage']) expect(struck.props.some((q) => q.kind === kind)).toBe(true);
    // a building replaced in its slot (a second farm becomes a wall) stands on the same lot
    s.buildings[1] = 'wall';
    expect(spots(placeOf(w, s.node)).wall).toBe(spots(grown).granary);
  });

  it('the lots never overlap, lie inside the map and off the two roads, and every tier has a lot for the Hall, a house and each of its building slots', () => {
    for (let tier = 1; tier < PLACES.size.length; tier++) {
      const { w, h } = placeSize(tier), lots = lotsOf(w, h), cx = Math.floor(w / 2), cy = Math.floor(h / 2), L = PLACES.lot;
      expect(lots.length).toBeGreaterThanOrEqual(PLACES.firstSlot + TIERS[tier].slots + PLACES.housesMin);
      const taken = new Set<number>();
      for (const l of lots) for (let y = l.y; y < l.y + L.h; y++) for (let x = l.x; x < l.x + L.w; x++) {
        expect(x > 0 && y > 0 && x < w - 1 && y < h - 1).toBe(true);
        // (a lot's own lane may be the road itself; its building, six tiles by three, never stands on a road)
        if (x > l.x && x < l.x + L.w - 1 && y > l.y && y <= l.y + 3) expect(x === cx - 1 || x === cx || y === cy - 1 || y === cy).toBe(false);
        expect(taken.has(x + y * w)).toBe(false);
        taken.add(x + y * w);
      }
      // the four nearest the square are one in each quarter
      expect(lots.slice(0, 4).map((l) => l.q).sort()).toEqual([0, 1, 2, 3]);
    }
  });

  it('what stands in the lots is the world\'s state and nothing else: services only at home, houses by the people', () => {
    const w = createWorld(77123), o = w.overworld, home = settlementAt(o, o.home)!;
    const plan = placePlan(home, 99);
    expect(plan.filter((u) => u.kind === 'stall').map((u) => u.look)).toEqual([...PLACES.homeServices]);
    expect(plan.filter((u) => u.kind === 'home').map((u) => u.lot)).toEqual([PLACES.ownLot]);
    const other = o.settlements.find((s) => !s.home)!;
    const theirs = placePlan(other, 99);
    expect(theirs.some((u) => u.kind === 'stall' || u.kind === 'home')).toBe(false);
    const houses = (people: number) => placePlan({ ...other, people }, 99).filter((u) => u.kind === 'house').length;
    expect(houses(900)).toBeGreaterThan(houses(90));
  });

  it('a wild place has a map too, of its own size, with no building on it', () => {
    const w = createWorld(11), o = w.overworld, wild = o.nodes.find((n) => !settlementAt(o, n.id) && n.id !== towerOf(o))!;
    enterPlace(w, wild.id);
    expect(w.loc).toEqual({ kind: 'overworld', nodeId: wild.id });
    expect([w.floor.w, w.floor.h]).toEqual(PLACES.size[0]);
    expect(w.floor.props.some((q) => q.kind === 'building' || q.kind === 'house' || q.kind === 'healer')).toBe(false);
    expect(partyNode(w)).toBe(wild.id);
    // a place that is not on the map leads home
    enterPlace(w, 9999);
    expect(w.loc).toEqual({ kind: 'overworld', nodeId: o.home });
  });
});

describe('a place and the save (version 15)', () => {
  const load = (d: unknown) => fromSave(migrate(JSON.parse(JSON.stringify(d)))!, 5)!;

  it('the place you stand in is saved and loaded, and nothing of it is kept but which place it is', () => {
    const w = createWorld(500600), o = w.overworld, other = o.settlements.find((s) => !s.home)!;
    enterPlace(w, other.node);
    const data = toSave(w);
    expect(data.version).toBe(SAVE.version);
    expect(SAVE.version).toBe(15);
    expect(data.run!.loc).toEqual({ kind: 'overworld', nodeId: other.node });
    const back = load(data);
    expect(back.loc).toEqual({ kind: 'overworld', nodeId: other.node });
    expect(shape(back.floor)).toBe(shape(w.floor));
  });

  it('a journey saved standing in the old town (version 14) wakes in its home\'s place', () => {
    const w = createWorld(2024);
    const data = JSON.parse(JSON.stringify(toSave(w)));
    data.version = 14; data.run.loc = { kind: 'town' }; delete data.run.run.made;
    const back = load(data);
    expect(back.loc).toEqual({ kind: 'overworld', nodeId: back.overworld.home });
    expect(back.floor.props.some((q) => q.kind === 'home')).toBe(true);
    expect(back.run.made).toBe(WORLDGEN.version);
    // ...and one saved inside the tower still wakes on its floor
    enterTower(w, 0, 1);
    const inTower = JSON.parse(JSON.stringify(toSave(w)));
    inTower.version = 14;
    expect(load(inTower).loc).toEqual({ kind: 'tower', segment: 0, floor: 1 });
  });

  it('a world made again by a newer worldgen is another world: the life wakes at its (new) home, never at a place that is gone', () => {
    const w = createWorld(9), o = w.overworld, other = o.settlements.find((s) => !s.home)!;
    enterPlace(w, other.node);
    const data = JSON.parse(JSON.stringify(toSave(w)));
    data.run.run.made = WORLDGEN.version - 1; data.worlds[0].made = WORLDGEN.version - 1; // (saved in a world of the worldgen before this one)
    const back = load(data);
    expect(back.overworld.made).toBe(WORLDGEN.version);
    expect(back.loc).toEqual({ kind: 'overworld', nodeId: back.overworld.home });
    expect(back.run.made).toBe(WORLDGEN.version);
    // the same making of the world: the place is kept
    expect(load(toSave(w)).loc).toEqual({ kind: 'overworld', nodeId: other.node });
  });

  it('nonsense for a place leads home, and a save is never refused for it', () => {
    const w = createWorld(11);
    for (const bad of [-1, 48, 1e9, 2.5]) {
      const data = JSON.parse(JSON.stringify(toSave(w)));
      data.run.loc = { kind: 'overworld', nodeId: bad };
      expect(load(data).loc).toEqual({ kind: 'overworld', nodeId: w.overworld.home });
    }
    const data = JSON.parse(JSON.stringify(toSave(w)));
    data.run.loc = { kind: 'overworld', nodeId: 'x' };
    expect(migrate(data)!.run).toBeNull(); // (not a number at all: the journey cannot be read, the records and worlds are kept)
  });

  it('coming home from anywhere stands you in the same home', () => {
    const w = createWorld(11);
    const first = shape(w.floor);
    enterTower(w, 0, 0);
    enterHome(w);
    expect(shape(w.floor)).toBe(first);
  });
});
