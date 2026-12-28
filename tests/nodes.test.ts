// A place you stand in (Phase 1 of the overworld, piece 4): the maps of the overworld's places, built from the
// world's lasting state each time you arrive (src/sim/nodes.ts).
import { describe, expect, it } from 'vitest';
import { SAVE, TILE } from '../src/data/balance';
import { TILESETS } from '../src/data/floors';
import { GROUNDS, PLACES, TIERS, WORLDGEN, type GroundId } from '../src/data/overworld';
import { tileAt, tileHeight } from '../src/sim/map';
import { buildPlace, gatesOf, lotsOf, placeDef, placePlan, placeSize, schoolAt, wallsOf } from '../src/sim/nodes';
import { settlementAt, towerOf } from '../src/sim/overworld';
import { Rng } from '../src/sim/rng';
import { fromSave, migrate, toSave } from '../src/sim/save';
import { bedOf, createWorld, enterTower, nightLeft, partyNode, passTime, shopStock, sleep, useWaystone, waystoneTo, wildPlan } from '../src/sim/sim';
import { enterHouse } from '../src/sim/world';
import { CLOCK } from '../src/data/overworld';
import { T_ALT, T_FLOOR, T_PATH, T_POOL, T_SOLID, T_WALL, type Floor, type World } from '../src/sim/types';
import { enterHome, enterPlace, floorSeed } from '../src/sim/world';
import { act, open, run } from './helpers';
import { hereFloor } from '../src/sim/here';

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
const below = (f: Floor, q: { x: number; y: number }) => Math.floor(q.x / TILE) - f.ox + (Math.floor(q.y / TILE) + 1 - f.oy) * f.w;
const placeOf = (w: World, node: number) => buildPlace(w.overworld, node, new Rng(floorSeed(w.run.seed, { kind: 'overworld', nodeId: node })), { next: () => 0 });
const shape = (f: Floor) => JSON.stringify({ w: f.w, h: f.h, tiles: Array.from(f.tiles), props: f.props.map((q) => [q.kind, q.x, q.y, q.look ?? '']) });

describe('a place you stand in: "Location gains { kind: \'overworld\', nodeId }" (the plan of piece 4, step 1)', () => {
  it('a new life stands in its home\'s place, drawn from the world\'s state: its name, its size by its tier', () => {
    for (const seed of SEEDS) {
      const w = createWorld(seed), o = w.overworld, s = settlementAt(o, o.home)!;
      expect(w.loc).toEqual({ kind: 'overworld', nodeId: o.home });
      expect(partyNode(w)).toBe(o.home);
      expect(hereFloor(w).def.kind).toBe('place');
      expect(hereFloor(w).def.title).toBe(s.name);
      expect([hereFloor(w).w, hereFloor(w).h]).toEqual(PLACES.size[s.tier]);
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
      const w = createWorld(seed), f = hereFloor(w), can = reach(f);
      for (const kind of ['healer', 'shop', 'smith', 'storage', 'furnace', 'workbench', 'home', 'waystone']) {
        const q = f.props.filter((x) => x.kind === kind);
        expect(q.length, `${kind} in world ${seed}`).toBe(1);
        expect(can[below(f, q[0])], `${kind} can be walked to in world ${seed}`).toBe(1);
      }
      expect(f.props.filter((x) => x.kind === 'npc').length, 'no painted figure that cannot be spoken to (the owner, archive N153)').toBe(0);
      // and they work as they did
      const p = w.players[0];
      p.hp = 10; p.gems = 500;
      open(w, 'healer'); expect(p.menu?.kind).toBe('healer');
      act(w, { type: 'heal' }); expect(p.hp).toBe(p.maxHp);
      open(w, 'waystone'); expect(p.menu?.kind).toBe('waystone'); act(w, { type: 'closeMenu' });
      open(w, 'home'); expect(w.loc.kind).toBe('house');
      open(w, 'door'); expect(w.loc).toEqual({ kind: 'overworld', nodeId: w.overworld.home });
      // out of your house you stand at its door
      const home = hereFloor(w).props.find((x) => x.kind === 'home')!;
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
      expect(hereFloor(w).def.title).toBe('The Tower');
      expect([hereFloor(w).w, hereFloor(w).h]).toEqual(PLACES.towerSize);
      expect(o.day - day).toBeLessThan(0.01);
      // you stand at the stone on the other side, and the gate is a short clear walk away
      const stone = hereFloor(w).props.find((q) => q.kind === 'waystone')!, gate = hereFloor(w).props.find((q) => q.kind === 'towerGate')!;
      expect(Math.hypot(p.x - stone.x, p.y - stone.y)).toBeLessThan(TILE * 1.5);
      expect(Math.hypot(gate.x - stone.x, gate.y - stone.y)).toBeLessThan(TILE * 7);
      expect(reach(hereFloor(w))[below(hereFloor(w), gate)]).toBe(1);
      // nobody lives at the Tower's foot: no building, no service
      expect(hereFloor(w).props.some((q) => ['building', 'house', 'healer', 'shop', 'smith', 'storage', 'home'].includes(q.kind))).toBe(false);
      // the gate opens the tower as it always did
      open(w, 'towerGate'); expect(p.menu?.kind).toBe('tower');
      act(w, { type: 'enterTower' }); expect(w.loc).toEqual({ kind: 'tower', segment: 0, floor: 0 });
      // out by the pad you arrived on: you stand before the gate, at the Tower
      { const pad = hereFloor(w).props.find((q) => q.kind === 'arrival')!; w.enemies = []; p.y -= 200; run(w, {}, 2); p.x = pad.x; p.y = pad.y - 20; run(w, { interact: true }); } // (the pad opens once you have stepped off it)
      act(w, { type: 'leave', to: 'town' });
      expect(w.loc).toEqual({ kind: 'overworld', nodeId: t });
      expect(Math.hypot(p.x - gate.x, p.y - gate.y)).toBeLessThan(TILE * 1.5);
      // and the stone leads home again, to the stone there
      expect(waystoneTo(w)).toBe(o.home);
      open(w, 'waystone'); act(w, { type: 'waystone' });
      expect(w.loc).toEqual({ kind: 'overworld', nodeId: o.home });
      const back = hereFloor(w).props.find((q) => q.kind === 'waystone')!;
      expect(Math.hypot(p.x - back.x, p.y - back.y)).toBeLessThan(TILE * 1.5);
      expect(o.day - day).toBeLessThan(0.01);
    }
  });

  it('there is no waystone anywhere else, and the action does nothing without one', () => {
    const w = createWorld(11), o = w.overworld, other = o.settlements.find((s) => !s.home)!;
    enterPlace(w, other.node);
    expect(waystoneTo(w)).toBeNull();
    expect(hereFloor(w).props.some((q) => q.kind === 'waystone' || q.kind === 'towerGate')).toBe(false);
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
    expect(hereFloor(back).props.some((q) => q.kind === 'towerGate')).toBe(true);
  });

  it('the Town Hall and the buildings stand where the world says: one for each building of the settlement, the Hall or its ruin', () => {
    for (const seed of SEEDS) {
      const w = createWorld(seed), o = w.overworld;
      for (const s of o.settlements) {
        const f = placeOf(w, s.node), built = f.props.filter((q) => q.kind === 'building');
        const lots = lotsOf(f.w, f.h).length, fit = Math.min(s.buildings.length, Math.max(0, lots - PLACES.firstSlot));
        expect(built.filter((q) => q.look === 'hall' || q.look === 'hallRuin').map((q) => q.look)).toEqual([s.hall ? 'hall' : 'hallRuin']);
        expect(built.filter((q) => q.look !== 'hall' && q.look !== 'hallRuin' && q.look !== 'ruin' && q.look !== 'school' && !q.look!.startsWith('mark_')).map((q) => q.look)).toEqual(s.buildings.slice(0, fit).filter((b) => b !== 'wall'));
        // what fell with a tier it lost lies in ruins past its houses, where there is room, each with its name (Phase 2, piece 5)
        const ruins = built.filter((q) => q.look === 'ruin');
        expect(ruins.length).toBeLessThanOrEqual((s.ruined ?? []).length);
        for (const q of ruins) expect(q.name).toMatch(/^The ruin of a /);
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
    // a building replaced in its slot stands on the same lot
    s.buildings[1] = 'mine';
    expect(spots(placeOf(w, s.node)).mine).toBe(spots(grown).granary);
    // a wall is no building in a lot (owner, N128): a house stands where its slot is, and the wall is round the place
    s.buildings[1] = 'wall';
    const walled = placeOf(w, s.node);
    expect(spots(walled).wall).toBeUndefined();
    expect(walled.props.filter((q) => q.kind === 'house').map((q) => `${q.x},${q.y}`)).toContain(spots(grown).granary);
    expect(walled.def.walls).toBe(1);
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
    const other = o.settlements.find((s) => !s.home && s.tier < PLACES.townTier)!;
    const theirs = placePlan(other, 99);
    expect(theirs.some((u) => u.kind === 'stall' || u.kind === 'home' || u.kind === 'inn')).toBe(false);
    // a town or a city that is not your home: a shop, a blacksmith, an inn, and the carriage post in the fourth lot
    const town = placePlan({ ...other, tier: 3 }, 99);
    expect(town.filter((u) => u.kind === 'stall').map((u) => u.look)).toEqual(['shop', 'smith', 'carriage']);
    expect(town.filter((u) => u.kind === 'inn').map((u) => u.lot)).toEqual([2]);
    expect(town.filter((u) => u.lot === 3).map((u) => u.look)).toEqual(['carriage']);
    // a home that grew into a town: its four services stay, the post takes the first lot after its buildings, the houses follow
    const grown = placePlan({ ...home, tier: 3, buildings: home.buildings.filter((b) => b !== 'wall') }, 99), slots = PLACES.firstSlot + 99;
    expect(grown.filter((u) => u.kind === 'stall').slice(0, 4).map((u) => u.look)).toEqual([...PLACES.homeServices]);
    const post = grown.find((u) => u.look === 'carriage')!;
    expect(post.lot).toBeGreaterThanOrEqual(PLACES.firstSlot);
    expect(post.lot).toBeLessThan(slots);
    expect(new Set(grown.map((u) => u.lot)).size).toBe(grown.length); // (no two things in one lot)
    expect(grown.filter((u) => u.kind === 'house').every((u) => u.lot > post.lot)).toBe(true);
    // your home keeps its own four, whatever it grows to, and has no inn: your bed is in your house
    expect(placePlan({ ...home, tier: 4 }, 99).filter((u) => u.kind === 'stall' || u.kind === 'inn').map((u) => u.look)).toEqual([...PLACES.homeServices, 'carriage']);
    const houses = (people: number) => placePlan({ ...other, people }, 99).filter((u) => u.kind === 'house').length;
    expect(houses(900)).toBeGreaterThan(houses(90));
  });

  it('a wild place has a map too, of its own size, with nobody living on it', () => {
    const w = createWorld(11), o = w.overworld, wild = o.nodes.find((n) => !settlementAt(o, n.id) && n.id !== towerOf(o))!;
    enterPlace(w, wild.id);
    expect(w.loc).toEqual({ kind: 'overworld', nodeId: wild.id });
    expect([hereFloor(w).w, hereFloor(w).h]).toEqual(PLACES.size[0]);
    expect(hereFloor(w).props.some((q) => q.kind === 'house' || q.kind === 'healer' || q.kind === 'shop' || q.kind === 'inn')).toBe(false);
    expect(w.enemies.length).toBeGreaterThan(0); // (its beasts: piece 5, tests/wild.test.ts)
    expect(partyNode(w)).toBe(wild.id);
    // a place that is not on the map leads home
    enterPlace(w, 9999);
    expect(w.loc).toEqual({ kind: 'overworld', nodeId: o.home });
  });
});

describe('the look of a place: "walls are a building in the middle of town called \'walls\'", "a very empty world" (owner, archive N128)', () => {
  const GROUND_IDS = Object.keys(GROUNDS) as GroundId[];
  const inside = (f: Floor, g: { side: string; tx: number; ty: number }) => (g.side === 'w' ? 1 : g.side === 'e' ? f.w - 2 : g.tx) + (g.side === 'n' ? 1 : g.side === 's' ? f.h - 2 : g.ty) * f.w;

  it('a wall is built round the place and never in a lot: one wall is a stone wall, two a heavy one with a tower at each corner', () => {
    let seen = 0;
    for (const seed of SEEDS) {
      const w = createWorld(seed), o = w.overworld;
      for (const s of o.settlements) {
        const f = placeOf(w, s.node), n = s.buildings.filter((b) => b === 'wall').length;
        expect(f.props.some((q) => q.kind === 'building' && q.look === 'wall')).toBe(false);
        expect(f.def.walls).toBe(Math.min(2, n));
        expect(wallsOf(s)).toBe(Math.min(2, n));
        expect(f.props.filter((q) => q.kind === 'rampart').length).toBe(n >= 2 ? 4 : 0);
        // (the towers stand on the edge itself, in nobody's way)
        for (const q of f.props.filter((x) => x.kind === 'rampart')) expect(tileAt(f, Math.floor(q.x / TILE), Math.floor(q.y / TILE))).toBe(T_WALL);
        if (n) seen++;
      }
      // a wild place and the Tower's have none
      const wild = o.nodes.find((x) => !settlementAt(o, x.id) && x.id !== towerOf(o))!;
      expect(placeOf(w, wild.id).def.walls).toBe(0);
    }
    expect(seen).toBeGreaterThan(0);
    // and by hand: none, one, two
    const w = createWorld(11), s = settlementAt(w.overworld, w.overworld.home)!;
    for (const [built, want] of [[['farm'], 0], [['wall', 'farm'], 1], [['wall', 'wall'], 2], [['wall', 'wall', 'wall'], 2]] as [string[], number][]) {
      s.buildings = built as typeof s.buildings;
      expect(placeDef(w.overworld, s.node).walls).toBe(want);
    }
  });

  it('each of the seven grounds has colours, a second ground, an edge and scenery of its own, and every place is painted with its ground\'s', () => {
    const looks = new Set<string>();
    for (const g of GROUND_IDS) {
      const ts = TILESETS[`ground_${g}`];
      expect(ts, g).toBeDefined();
      expect(ts.alt, g).toBeDefined();
      expect(ts.edge, g).toBeDefined();
      expect(PLACES.grounds[g], g).toBeDefined();
      looks.add(`${ts.floor.pattern}:${ts.floor.base}`);
    }
    expect(looks.size).toBe(GROUND_IDS.length);
    for (const seed of SEEDS) {
      const o = createWorld(seed).overworld;
      for (const n of o.nodes) expect(placeDef(o, n.id).tileset).toBe(`ground_${n.ground}`);
    }
  });

  it('what a ground lays down: fields, a river with a bridge at every road, pools, rock; and nothing of it closes a way, in any place of six worlds', () => {
    const met: Record<string, number> = {};
    for (const seed of SEEDS) {
      const w = createWorld(seed), o = w.overworld;
      for (const n of o.nodes) {
        const f = placeOf(w, n.id), can = reach(f), s = settlementAt(o, n.id);
        // every open tile can be walked to, and so can the inside of every road's gate
        for (let i = 0; i < f.tiles.length; i++) if (tileHeight(f.tiles[i]) === 0) expect(can[i], `tile ${i % f.w},${Math.floor(i / f.w)} of place ${n.id} (${n.ground}), world ${seed}`).toBe(1);
        for (const g of gatesOf(o, n.id, f.w, f.h)) expect(can[inside(f, g)], `a gate of place ${n.id}`).toBe(1);
        const count = (tile: number) => f.tiles.reduce((k, x, i) => k + (x === tile && i % f.w > 0 && i % f.w < f.w - 1 && i >= f.w && i < f.tiles.length - f.w ? 1 : 0), 0);
        met[n.ground] = (met[n.ground] ?? 0) + 1;
        if (n.ground === 'crossing') {
          // the river runs from edge to edge, and the place's own road crosses it as a road (the screen draws the bridge)
          const cx = Math.floor(f.w / 2), wet: number[] = [];
          for (let y = 1; y < f.h - 1; y++) if (tileAt(f, cx - 3, y) === T_POOL || tileAt(f, cx + 3, y) === T_POOL) wet.push(y);
          expect(wet.length, `a river in place ${n.id}`).toBeGreaterThan(0);
          for (const y of wet) { expect(tileAt(f, cx, y)).toBe(T_PATH); expect(tileAt(f, cx - 1, y)).toBe(T_PATH); }
          // no building stands in it: through a settlement it runs between two rows of lots
          if (s) for (const y of wet) for (let x = 1; x < f.w - 1; x++) expect(tileAt(f, x, y) === T_SOLID, `a building in the river of ${s.name}`).toBe(false);
        }
        if (n.ground === 'marsh' && !s) expect(count(T_POOL), 'pools in a marsh').toBeGreaterThan(0);
        if ((n.ground === 'pass' || n.ground === 'ridge') && !s) expect(count(T_WALL), 'rock in a pass or on a ridge').toBeGreaterThan(0);
        if (n.ground !== 'crossing' && !s) expect(count(T_ALT), `a second ground in a wild ${n.ground}`).toBeGreaterThan(0);
      }
    }
    for (const g of GROUND_IDS) expect(met[g] ?? 0, `six worlds have a ${g}`).toBeGreaterThan(0);
  });

  it('a signpost stands a tile inside the edge beside its gate, on open ground: never in the stone of a wall, never in the way in; a gate\'s guards stand apart, clear of the gate, of each other and of the signpost (the review of piece 5)', () => {
    for (const seed of SEEDS) {
      const w = createWorld(seed), o = w.overworld;
      for (const n of o.nodes) {
        const s = settlementAt(o, n.id), was = s?.buildings;
        for (const walls of s ? [0, 1, 2] : [0]) {
          if (s) s.buildings = Array(walls).fill('wall') as typeof s.buildings;
          const f = placeOf(w, n.id), tag = `${seed} ${n.name}, ${walls} walls`;
          const at = (q: { x: number; y: number }) => [Math.floor(q.x / TILE), Math.floor(q.y / TILE)] as const;
          const gates = f.props.filter((q) => q.kind === 'roadGate'), posts = f.props.filter((q) => q.kind === 'signpost');
          const guards = f.props.filter((q) => q.kind === 'folk' && q.look === 'guard');
          expect(posts.length, tag).toBe(gates.length);
          expect(guards.length, tag).toBe(walls * gates.length);
          for (const g of gates) {
            const post = posts.find((q) => q.to === g.to)!, [px, py] = at(post), [gx, gy] = at(g);
            // just inside the gate: the tile you arrive on
            const ix = gx === 0 ? 1 : gx === f.w - 1 ? f.w - 2 : gx, iy = gy === 0 ? 1 : gy === f.h - 1 ? f.h - 2 : gy;
            expect(px > 0 && py > 0 && px < f.w - 1 && py < f.h - 1, tag).toBe(true); // inside the edge
            expect([T_FLOOR, T_ALT], tag).toContain(tileAt(f, px, py)); // open ground: no wall, no road, no water
            expect(px === ix || py === iy, tag).toBe(true); // along the edge from the gate
            const far = Math.abs(px - ix) + Math.abs(py - iy);
            expect(far, tag).toBeGreaterThanOrEqual(2);
            expect(far, tag).toBeLessThanOrEqual(PLACES.signRead); // (read as you walk in)
            expect(post.days, tag).toBe(g.days);
          }
          const all = [...guards, ...posts].map(at);
          expect(new Set(all.map((t) => t.join())).size, tag).toBe(all.length); // no two on one tile
          for (const q of guards) {
            const [tx, ty] = at(q);
            expect(tileHeight(tileAt(f, tx, ty)), tag).toBe(0);
            // never on a gate's own tile or the one inside it (the way in), and never under the gatehouse: a step further in
            for (const g of gates) expect(Math.abs(tx - at(g)[0]) + Math.abs(ty - at(g)[1]), tag).toBeGreaterThanOrEqual(2);
            expect(q.x % TILE, tag).toBe(TILE / 2); // (on a tile's middle: not pushed half a tile into another)
          }
        }
        if (s) s.buildings = was!;
      }
    }
  });

  it('people walk a settlement\'s streets, more of them the larger it is; guards stand at the gates of a walled place and pace the road by a barracks', () => {
    for (const seed of SEEDS) {
      const w = createWorld(seed), o = w.overworld;
      for (const s of o.settlements) {
        const f = placeOf(w, s.node), folk = f.props.filter((q) => q.kind === 'folk'), guards = folk.filter((q) => q.look === 'guard');
        const gates = gatesOf(o, s.node, f.w, f.h).length, walls = wallsOf(s);
        expect(folk.length - guards.length, s.name).toBe(PLACES.folk[s.tier]);
        expect(guards.length, s.name).toBe(walls * gates + (s.buildings.includes('barracks') ? PLACES.squareGuards : 0));
        for (const q of folk) {
          const tx = Math.floor(q.x / TILE), ty = Math.floor(q.y / TILE);
          // they stand on open ground, are in nobody's way (the tile under them is still open), and stroll in a straight line along a road
          expect(tileHeight(tileAt(f, tx, ty)), `${q.look} in ${s.name}`).toBe(0);
          if (!q.walk) continue;
          expect(q.walk.x === q.x || q.walk.y === q.y).toBe(true);
          const ex = Math.floor(q.walk.x / TILE), ey = Math.floor(q.walk.y / TILE);
          for (let x = Math.min(tx, ex); x <= Math.max(tx, ex); x++) for (let y = Math.min(ty, ey); y <= Math.max(ty, ey); y++) expect(tileAt(f, x, y)).toBe(T_PATH);
        }
        // the same place is the same each time you come
        expect(shape(placeOf(w, s.node))).toBe(shape(f));
      }
      // nobody walks a wild place, or the Tower's
      for (const n of o.nodes) if (!settlementAt(o, n.id)) expect(placeOf(w, n.id).props.some((q) => q.kind === 'folk')).toBe(false);
    }
    expect([...PLACES.folk]).toEqual([...PLACES.folk].sort((a, b) => a - b));
  });
});

describe('other places: "a town or a city also a shop, a blacksmith and an inn with a bed ... a wild place is its ground, with its ruins, its landmark or its camp shown" (the plan of piece 4, step 4)', () => {
  const towns = (w: World) => w.overworld.settlements.filter((s) => !s.home && s.tier >= PLACES.townTier);

  it('every town and city that is not your home has a shop, a blacksmith and an inn, each walked up to and opened; a village has none', () => {
    for (const seed of SEEDS) {
      const w = createWorld(seed), o = w.overworld, p = w.players[0];
      expect(towns(w).length).toBeGreaterThan(0);
      for (const s of o.settlements) {
        if (s.home) continue;
        enterPlace(w, s.node);
        const has = (k: string) => hereFloor(w).props.some((q) => q.kind === k);
        if (s.tier < PLACES.townTier) { expect(has('shop') || has('smith') || has('inn'), s.name).toBe(false); continue; }
        const can = reach(hereFloor(w));
        for (const kind of ['shop', 'smith', 'inn']) {
          const q = hereFloor(w).props.find((x) => x.kind === kind)!;
          expect(q, `${s.name} has no ${kind}`).toBeTruthy();
          expect(can[below(hereFloor(w), q)], `${s.name}: the ${kind} cannot be walked to`).toBe(1);
          open(w, kind);
          expect(p.menu?.kind, `${s.name}: ${kind}`).toBe(kind);
          act(w, { type: 'closeMenu' });
        }
        // no healer, no storage, no waystone, no house of yours: those are your home's
        expect(has('healer') || has('storage') || has('waystone') || has('home')).toBe(false);
      }
      // your home has no inn: your bed is in your house
      enterPlace(w, o.home);
      expect(hereFloor(w).props.some((q) => q.kind === 'inn')).toBe(false);
    }
  });

  it('a town\'s shop has shelves of its own: filled when you walk in, kept for the season, new with the next, and saved', () => {
    const w = createWorld(2024), o = w.overworld, p = w.players[0], town = towns(w)[0];
    const home = w.run.shop.map((e) => e.item.id);
    expect(shopStock(w)).toBe(w.run.shop); // (at home: the home's shop)
    enterPlace(w, town.node);
    const shelves = shopStock(w);
    expect(shelves).not.toBe(w.run.shop);
    expect(shelves.length).toBeGreaterThanOrEqual(3);
    expect(shelves.some((e) => home.includes(e.item.id))).toBe(false);
    for (const e of shelves) expect(e.price).toBeGreaterThan(0);
    // buying takes it off these shelves, and not off your home's
    p.gems = 99999;
    const first = shelves[0].item.id, n = shelves.length;
    open(w, 'shop'); act(w, { type: 'buy', index: 0 });
    expect(shopStock(w).length).toBe(n - 1);
    expect(shopStock(w).some((e) => e.item.id === first)).toBe(false);
    expect(w.run.shop.map((e) => e.item.id)).toEqual(home);
    // away and back in the same season: the shelves are as you left them
    const left = shopStock(w).map((e) => e.item.id);
    enterPlace(w, o.home); enterPlace(w, town.node);
    expect(shopStock(w).map((e) => e.item.id)).toEqual(left);
    // saved with the life
    const back = fromSave(migrate(JSON.parse(JSON.stringify(toSave(w))))!, 3)!;
    expect(shopStock(back).map((e) => e.item.id)).toEqual(left);
    // a season on: new shelves here (the season turned while you stood in the shop)
    passTime(w, CLOCK.seasonDays);
    expect(shopStock(w).length).toBeGreaterThanOrEqual(3); // (how many, by the season: where ore or luxuries run short a shelf is thinner, src/sim/shops.ts)
    expect(shopStock(w).some((e) => left.includes(e.item.id))).toBe(false);
    // shelves of seasons gone by are forgotten: only this season's are kept
    expect(Object.keys(w.run.stock ?? {})).toEqual([String(town.node)]);
    // a damaged list of shelves is dropped, not the save
    const raw = JSON.parse(JSON.stringify(toSave(w)));
    raw.run.run.stock = { [town.node]: { season: 'x', items: 3 }, 9999: { season: 1, items: [] } };
    raw.run.run.bed = 9999;
    const safe = fromSave(migrate(raw)!, 3)!;
    expect(safe.run.bed).toBeUndefined();
    expect(shopStock(safe).map((e) => e.item.baseId)).toEqual(shopStock(w).map((e) => e.item.baseId)); // (filled again on waking there: this season's shelves, by the same dice)
  });

  it('the inn: you sleep until morning, wake mended, and that bed is where you wake from now on; your own bed takes it back', () => {
    const w = createWorld(77123), o = w.overworld, p = w.players[0], town = towns(w)[0];
    expect(bedOf(w)).toBe(o.home);
    enterPlace(w, town.node);
    passTime(w, 0.4);
    p.hp = 7;
    const day = o.day, night = nightLeft(w);
    expect(night).toBeGreaterThanOrEqual(0.25);
    expect(night).toBeLessThanOrEqual(1.25);
    open(w, 'inn');
    expect(p.menu?.kind).toBe('inn');
    act(w, { type: 'sleep' });
    expect(p.hp).toBe(p.maxHp);
    expect(p.menu).toBeNull();
    expect(o.day).toBeCloseTo(day + night, 6);
    expect(Math.abs(o.day - Math.round(o.day))).toBeLessThan(1e-6); // (it is morning)
    expect(w.run.bed).toBe(town.node);
    expect(bedOf(w)).toBe(town.node);
    // no bed here: nothing happens
    const village = o.settlements.find((s) => !s.home && s.tier < PLACES.townTier)!;
    enterPlace(w, village.node);
    expect(sleep(w)).toBe(false);
    expect(bedOf(w)).toBe(town.node);
    // THE OWNER'S GUARD (archive N126): the inn's town shrinks below a town, or is gone: you wake at home
    const tier = town.tier;
    town.tier = 2;
    expect(bedOf(w)).toBe(o.home);
    town.tier = tier;
    expect(bedOf(w)).toBe(town.node);
    const all = o.settlements;
    o.settlements = all.filter((s) => s !== town);
    expect(bedOf(w)).toBe(o.home);
    o.settlements = all;
    // your own bed, in your house: home is where you wake again (after half a day awake: tests/farming.test.ts)
    enterHouse(w);
    passTime(w, 0.5);
    expect(sleep(w)).toBe(true);
    expect(w.run.bed).toBe(o.home);
    expect(bedOf(w)).toBe(o.home);
    // saved with the life
    passTime(w, 0.5); // (half a day awake before the next bed)
    enterPlace(w, town.node); open(w, 'inn'); act(w, { type: 'sleep' });
    expect(bedOf(fromSave(migrate(JSON.parse(JSON.stringify(toSave(w))))!, 3)!)).toBe(town.node);
  });

  it('a wild place shows what the world says is there: its landmark, its bandit camp, its ruins, each with its name and a clear walk to it', () => {
    let marks = 0, camps = 0, ruins = 0;
    for (const seed of SEEDS) {
      const w = createWorld(seed), o = w.overworld;
      for (const n of o.nodes) {
        if (settlementAt(o, n.id) || n.id === towerOf(o)) continue;
        const f = placeOf(w, n.id), shown = f.props.filter((q) => q.kind === 'building');
        const want: string[] = [];
        if (n.mark) { want.push(n.mark.name); marks++; }
        if (n.camp) { want.push(n.camp.name ?? 'A bandit camp'); camps++; }
        for (const r of n.ruins.filter((x) => x.why === 'abandoned').slice(-PLACES.ruinsShown)) { want.push(`The ruins of ${r.name}`); ruins++; }
        expect(wildPlan(o, n.id, 99).map((u) => u.name)).toEqual(want);
        // (and the court of a school seated there, after them: Phase 4, piece 2)
        const sc = schoolAt(o, n.id);
        expect(shown.map((q) => q.name), `${seed}/${n.id}`).toEqual(sc ? [...want, sc.name] : want);
        const can = reach(f);
        for (const q of shown) expect(can[below(f, q)]).toBe(1);
        for (let i = 0; i < f.tiles.length; i++) if (tileHeight(f.tiles[i]) === 0) expect(can[i], `${seed}/${n.id}: tile ${i}`).toBe(1);
        expect(f.props.some((q) => q.kind === 'house' || q.kind === 'inn' || q.kind === 'shop')).toBe(false);
      }
    }
    expect(marks).toBeGreaterThan(0);
    expect(camps).toBeGreaterThan(0);
    expect(ruins).toBeGreaterThanOrEqual(0);
  });

  it('a settled place with a landmark shows it past its houses, and the Tower\'s place shows nothing but the Tower', () => {
    let seen = 0;
    for (const seed of SEEDS) {
      const w = createWorld(seed), o = w.overworld;
      for (const s of o.settlements) {
        const n = o.nodes[s.node];
        if (!n.mark) continue;
        const f = placeOf(w, s.node), mark = f.props.filter((q) => q.kind === 'building' && q.look?.startsWith('mark_'));
        expect(mark.length).toBeLessThanOrEqual(1);
        if (mark.length) { expect(mark[0].name).toBe(n.mark.name); expect(mark[0].look).toBe(`mark_${n.mark.kind}`); seen++; }
      }
      expect(placeOf(w, towerOf(o)).props.some((q) => q.kind === 'building')).toBe(false);
    }
    expect(seen).toBeGreaterThan(0);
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
    expect(shape(hereFloor(back))).toBe(shape(hereFloor(w)));
  });

  it('a journey saved standing in the old town (version 14) wakes in its home\'s place', () => {
    const w = createWorld(2024);
    const data = JSON.parse(JSON.stringify(toSave(w)));
    data.version = 14; data.run.loc = { kind: 'town' }; delete data.run.run.made;
    const back = load(data);
    expect(back.loc).toEqual({ kind: 'overworld', nodeId: back.overworld.home });
    expect(hereFloor(back).props.some((q) => q.kind === 'home')).toBe(true);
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
    const first = shape(hereFloor(w));
    enterTower(w, 0, 0);
    enterHome(w);
    expect(shape(hereFloor(w))).toBe(first);
  });
});
