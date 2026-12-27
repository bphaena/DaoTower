// Tests for the game rules: the tower and its floors: lands, key areas, chests and champions, the hidden market, rich ground.
// (Split out of tests/sim.test.ts, handoff task 23, 2026-12-21: the blocks are as they were, in the same order.)
import { describe, expect, it } from 'vitest';
import { missingAssets } from '../src/assets/manifest';
import { AREAS, AREA_TEMPLATES, GROVE, HIDEOUT, LAND_AREAS } from '../src/data/areas';
import * as balance from '../src/data/balance';
import { TILE, TOWN } from '../src/data/balance';
import { CHAMPION, ENEMIES } from '../src/data/enemies';
import { SEGMENTS, THEMES, TILESETS } from '../src/data/floors';
import { RARITIES } from '../src/data/rarities';
import { GEAR_TUNING } from '../src/data/weapons';
import { enemyDamageMult, killEnemy } from '../src/sim/core';
import { spawnEnemy } from '../src/sim/enemies';
import { isArmor, makeArmor, makeGear, rarityCap, rollItem } from '../src/sim/gear';
import { inBossRoom, portalOf, tileAt, tileHeight } from '../src/sim/map';
import { Rng } from '../src/sim/rng';
import { fromSave, migrate, toSave } from '../src/sim/save';
import { floorLeft, floorResource } from '../src/sim/sim';
import { groveOf, passTime, serviceMult } from '../src/sim/sim';
import { REFILL } from '../src/data/balance';
import { areaHint, createWorld, enterTower, floorLevel, hideoutOf, interactTarget, keeperName, landOrder, questAreas, repairCost, repairPrice, segmentAt, totalFloors } from '../src/sim/sim';
import { T_FLOOR, T_PATH, T_SOLID, T_WALL, type World } from '../src/sim/types';
import { FLOOR_TEST_TIME, run, act, open, clearFloor, usePortal } from './helpers';

describe('5–7. the tower', () => {
  it('five lands, each ending with its ruler; Demons has five floors and Undead four, as in V1', () => {
    expect(SEGMENTS.map((s) => s.id)).toEqual(['demons', 'undead', 'swamp', 'spiders', 'spire']);
    expect(SEGMENTS.map((s) => s.floors.length)).toEqual([5, 4, 4, 4, 5]);
    for (const s of SEGMENTS) {
      const last = s.floors[s.floors.length - 1];
      expect(last.final).toBe(true);
      expect(ENEMIES[last.boss!].ruler).toBe(true);
      expect(s.floors.slice(0, -1).every((f) => !f.final)).toBe(true);
    }
  });
  it('Q1: every world climbs the lands in its own order, and the same world always has the same order', () => {
    const orders = new Set<string>();
    for (let seed = 1; seed <= 30; seed++) {
      const o = landOrder(seed);
      expect([...o].sort()).toEqual([0, 1, 2, 3, 4]);
      expect(landOrder(seed)).toEqual(o);
      if (seed <= 10) expect(createWorld(seed, 'normal').run.order).toEqual(o); // (a world is made with its whole history: ten are enough to show that a life climbs in its world's order)
      orders.add(o.join(''));
    }
    expect(orders.size).toBeGreaterThan(10);
  });
  it('enemies get stronger with every floor climbed, whichever land comes first', () => {
    for (const seed of [1, 2, 3]) {
      const w = createWorld(seed, 'normal');
      let level = 0;
      for (let s = 0; s < w.run.order.length; s++) for (let fl = 0; fl < segmentAt(w.run, s).floors.length; fl++) {
        enterTower(w, s, fl);
        level++;
        expect(w.floor.def.level).toBe(level);
        expect(floorLevel(w.run, s, fl)).toBe(level);
        expect(Math.min(...w.enemies.map((e) => e.level))).toBe(level);
      }
      expect(level).toBe(totalFloors(w.run));
      expect(level).toBe(22);
    }
  });
  it('every floor of every world can be finished: the guardian room and the way up can be walked to', { timeout: FLOOR_TEST_TIME }, () => {
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const w = createWorld(seed, 'normal');
      for (let s = 0; s < w.run.order.length; s++) for (let fl = 0; fl < segmentAt(w.run, s).floors.length; fl++) {
        enterTower(w, s, fl);
        const f = w.floor, br = f.bossRoom!;
        // (a vault is shut until its key comes: open it, so what is inside counts as somewhere you can get to)
        for (const a of f.areas) for (const i of a.door) f.tiles[i] = T_FLOOR;
        const seen = new Uint8Array(f.w * f.h);
        let q = [Math.floor(f.spawn.x / TILE) + Math.floor(f.spawn.y / TILE) * f.w];
        seen[q[0]] = 1;
        while (q.length) {
          const next: number[] = [];
          for (const i of q) for (const d of [1, -1, f.w, -f.w]) {
            const n = i + d;
            if (seen[n] || tileHeight(tileAt(f, n % f.w, Math.floor(n / f.w))) > 0) continue;
            seen[n] = 1; next.push(n);
          }
          q = next;
        }
        const portal = portalOf(f)!;
        const at = (x: number, y: number) => seen[Math.floor(x / TILE) + Math.floor(y / TILE) * f.w];
        expect(at((br.tx + br.tw / 2) * TILE, (br.ty + br.th / 2) * TILE), `seed ${seed} ${s}/${fl} room`).toBe(1);
        expect(at(portal.x, portal.y + TILE), `seed ${seed} ${s}/${fl} portal`).toBe(1);
        expect(inBossRoom(f, portal.x, portal.y + TILE)).toBe(true);
        // every enemy stands somewhere you can get to
        for (const e of w.enemies) expect(at(e.x, e.y), `seed ${seed} ${s}/${fl} ${e.type}`).toBe(1);
        // and so does every chest and furnace
        for (const q of f.props) if (q.kind === 'chest' || q.kind === 'furnace') expect(at(q.x, q.y + TILE) || at(q.x, q.y - TILE) || at(q.x + TILE, q.y) || at(q.x - TILE, q.y), `seed ${seed} ${s}/${fl} ${q.kind}`).toBe(1);
      }
    }
  });
  it('the way up is shut until the guardian room is cleared; the room seals while the fight is on', () => {
    const w = createWorld(2, 'normal');
    enterTower(w, 0, 0);
    const p = w.players[0];
    expect(portalOf(w.floor)!.open).toBe(false);
    usePortal(w);
    expect(w.loc).toEqual({ kind: 'tower', segment: 0, floor: 0 });
    const br = w.floor.bossRoom!;
    p.x = (br.tx + br.tw / 2) * TILE; p.y = (br.ty + br.th - 3) * TILE;
    run(w);
    expect(w.floor.gateClosed).toBe(true);
    for (const e of w.enemies.filter((q) => q.bossRoom)) killEnemy(w, e, p);
    expect(w.floor.gateClosed).toBe(false);
    usePortal(w);
    expect(w.loc).toEqual({ kind: 'tower', segment: 0, floor: 1 });
  });
  it('there is no way back to the overworld until the ruler of the land is beaten; then you go home, and no year passes for it (the clock alone moves time: owner, archive N114)', () => {
    const w = createWorld(2, 'normal');
    enterTower(w, 0, 0);
    const floors = segmentAt(w.run, 0).floors.length;
    for (let f = 0; f < floors - 1; f++) {
      expect(w.floor.props.some((q) => q.kind === 'towerGate')).toBe(false);
      clearFloor(w); usePortal(w);
      expect(w.loc.kind).toBe('tower');
    }
    expect(w.floor.def.final).toBe(true);
    expect(w.run.segmentsCleared).toBe(0);
    const shopBefore = w.run.shop.map((s) => s.item.id), yearBefore = w.run.year;
    clearFloor(w);
    expect(w.run.segmentsCleared).toBe(1);
    usePortal(w);
    expect(w.loc.kind).toBe('overworld');
    expect(w.run.year).toBe(yearBefore);
    // Q11: the shop has new stock. (It is BETTER only once the news of the cleared land has reached the place: Phase 2, piece 3, tests/climb.test.ts)
    expect(w.run.shop.map((s) => s.item.id)).not.toEqual(shopBefore);
    expect(w.run.shop.length).toBe(TOWN.shopTiers[0].count + TOWN.shopArmor);
    // and the tower gate now leads to the next land of this world
    open(w, 'towerGate'); act(w, { type: 'enterTower' });
    expect(w.loc).toEqual({ kind: 'tower', segment: 1, floor: 0 });
    expect(w.floor.def.theme).toBe(segmentAt(w.run, 1).theme);
    expect(w.floor.def.theme).not.toBe(segmentAt(w.run, 0).theme);
  });
  it('the lands look and fight differently: each has its own enemies, guardians and tile sets', () => {
    const ids = (s: number) => new Set(SEGMENTS[s].floors.flatMap((f) => [f.boss!, ...(f.enemyPool ?? THEMES[f.theme].enemyPool), THEMES[f.theme].swarmer]));
    const tiles = (s: number) => new Set(SEGMENTS[s].floors.map((f) => f.tileset));
    for (let a = 0; a < SEGMENTS.length; a++) for (let b = a + 1; b < SEGMENTS.length; b++) {
      for (const id of ids(a)) expect(ids(b).has(id), `${id} in ${a} and ${b}`).toBe(false);
      for (const t of tiles(a)) { expect(tiles(b).has(t), t).toBe(false); expect(TILESETS[t]).toBeTruthy(); }
    }
    expect(new Set(SEGMENTS.map((s) => THEMES[s.theme].color)).size).toBe(SEGMENTS.length);
  });
  it('floors are not all boxes: there are caves, pools and halls of rooms', () => {
    const shapes = new Set(SEGMENTS.flatMap((s) => s.floors.map((f) => f.shape)));
    for (const sh of ['open', 'cave', 'pools', 'rooms']) expect(shapes.has(sh as never), sh).toBe(true);
  });
  it('every enemy and every shot has a picture', () => {
    expect(missingAssets()).toEqual([]);
  });
  it('every enemy named by a floor exists', () => {
    for (const s of SEGMENTS) for (const f of s.floors) {
      expect(ENEMIES[f.boss!], f.boss).toBeTruthy();
      for (const id of f.enemyPool ?? THEMES[f.theme].enemyPool) expect(ENEMIES[id], id).toBeTruthy();
    }
  });
});

describe('V2: chests, champions and what drops', () => {
  it('every floor but a throne room hides chests and has a champion; a chest opens once', () => {
    const w = createWorld(3, 'normal');
    enterTower(w, 0, 0);
    const p = w.players[0];
    // loose chests off the roads; the rest belong to the key areas (see the stage 1 tests below)
    const chests = w.floor.props.filter((q) => q.kind === 'chest' && q.area === undefined);
    expect(chests.length).toBe(w.floor.def.chests);
    expect(chests.length).toBeGreaterThan(0);
    w.enemies = [];
    const c = chests[0], gems = p.gems;
    const spot = [[0, 1], [0, -1], [1, 0], [-1, 0]].map(([dx, dy]) => ({ x: c.x + dx * TILE, y: c.y + dy * TILE })).find((q) => tileHeight(tileAt(w.floor, Math.floor(q.x / TILE), Math.floor(q.y / TILE))) === 0)!;
    p.x = spot.x; p.y = spot.y;
    expect(interactTarget(w, p)!.label).toMatch(/CHEST/);
    run(w, { interact: true });
    expect(c.open).toBe(true);
    expect(w.run.chests).toBe(1);
    run(w, {}, 240);
    expect(p.gems).toBeGreaterThan(gems);
    const got = p.gems;
    run(w, { interact: true }); run(w, {}, 120);
    expect(w.run.chests).toBe(1);
    expect(p.gems).toBe(got);
  });
  it('a champion is much tougher than its kind and always leaves gear behind', () => {
    const w = createWorld(3, 'normal');
    enterTower(w, 0, 0);
    const champs = w.enemies.filter((e) => e.champion);
    expect(champs.length).toBeGreaterThan(0);
    const c = champs[0], plain = spawnEnemy(w, c.type, c.x, c.y, c.level - CHAMPION.levels);
    expect(c.bossRoom).toBe(false);
    expect(c.maxHp).toBeGreaterThan(plain.maxHp * 3);
    w.pickups = [];
    killEnemy(w, c, w.players[0]);
    expect(w.pickups.some((k) => k.kind === 'gear' || k.kind === 'armor')).toBe(true);
    expect(w.run.champions).toBe(1);
    // throne rooms have neither
    enterTower(w, 0, segmentAt(w.run, 0).floors.length - 1);
    expect(w.enemies.some((e) => e.champion)).toBe(false);
    expect(w.floor.props.some((q) => q.kind === 'chest')).toBe(false);
  });
  it('the rarest things wait higher in the climb', () => {
    expect(rarityCap(1)).toBeLessThan(rarityCap(22));
    expect(rarityCap(22)).toBe(RARITIES.length - 1);
    const rng = new Rng(3);
    for (let i = 0; i < 3000; i++) expect(rollItem(i, rng, 50, rarityCap(1)).rarity).toBeLessThanOrEqual(rarityCap(1));
    let armor = 0;
    for (let i = 0; i < 2000; i++) if (isArmor(rollItem(i, rng))) armor++;
    expect(armor).toBeGreaterThan(400); expect(armor).toBeLessThan(1100);
  });
});

// ---------------------------------------------------------------------------------------------
// V3 stage 1: the floor overhaul (key areas, roads, two floor styles, lands that fight differently)
// ---------------------------------------------------------------------------------------------
describe('V3 stage 1: key areas and roads', () => {
  /** every fight floor (not throne rooms) of a world */
  const floors = (seed: number, each: (w: World, s: number, fl: number) => void) => {
    const w = createWorld(seed, 'normal');
    for (let s = 0; s < w.run.order.length; s++) for (let fl = 0; fl < segmentAt(w.run, s).floors.length - 1; fl++) { enterTower(w, s, fl); each(w, s, fl); }
  };
  /** a world standing on the first floor that passes the test */
  const find = (ok: (w: World) => boolean, seed = 1): World => {
    const w = createWorld(seed, 'normal');
    for (let s = 0; s < w.run.order.length; s++) for (let fl = 0; fl < segmentAt(w.run, s).floors.length - 1; fl++) { enterTower(w, s, fl); if (ok(w)) return w; }
    throw new Error('no such floor');
  };
  const area = (w: World, activity: string) => w.floor.areas.find((a) => a.activity === activity)!;
  const inside = (w: World, id: number) => w.enemies.filter((e) => e.area === id && !e.dead);
  const killAll = (w: World, id: number) => { for (const e of inside(w, id)) killEnemy(w, e, w.players[0]); w.enemies = w.enemies.filter((e) => !e.dead); };
  const reach = (w: World) => {
    const f = w.floor, seen = new Uint8Array(f.w * f.h);
    let q = [Math.floor(f.spawn.x / TILE) + Math.floor(f.spawn.y / TILE) * f.w];
    seen[q[0]] = 1;
    while (q.length) {
      const next: number[] = [];
      for (const i of q) for (const d of [1, -1, f.w, -f.w]) { const n = i + d; if (!seen[n] && tileHeight(tileAt(f, n % f.w, Math.floor(n / f.w))) === 0) { seen[n] = 1; next.push(n); } }
      q = next;
    }
    return (x: number, y: number) => seen[Math.floor(x / TILE) + Math.floor(y / TILE) * f.w] === 1;
  };

  it('the area templates are well formed, and every land has its own version of each', () => {
    for (const [kind, t] of Object.entries(AREA_TEMPLATES)) {
      for (const row of t.rows) expect(row.length, kind).toBe(t.rows[0].length);
      expect(t.gates.length, kind).toBeGreaterThan(0);
      expect(t.rows.join('')).toMatch(kind === 'vault' ? /D/ : kind === 'hideout' ? /B.*M/ : /[eL]/);
    }
    for (const theme of Object.keys(THEMES)) {
      if (!SEGMENTS.some((sg) => sg.floors.some((f) => f.theme === theme && f.kind === 'fight'))) continue;
      for (const kind of Object.keys(AREA_TEMPLATES)) {
        const spec = LAND_AREAS[theme]?.[kind as keyof typeof AREA_TEMPLATES];
        expect(spec, `${theme} ${kind}`).toBeTruthy();
        for (const id of [...spec!.enemies, ...(spec!.leader ? [spec!.leader] : [])]) expect(ENEMIES[id], `${theme} ${kind} ${id}`).toBeTruthy();
      }
    }
  });

  it('every floor gets every one of its areas, joined by roads, in every world; every land has both floor styles', { timeout: FLOOR_TEST_TIME }, () => {
    const styles: Record<string, Set<string>> = {};
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]) floors(seed, (w, s, fl) => {
      const f = w.floor, tag = `seed ${seed} ${s}/${fl} ${f.def.title}`;
      // (a floor may also hide a market, and may have rich ground: neither is one of its listed areas, and each has its own tests)
      expect(f.areas.filter((a) => !a.hidden && a.kind !== 'grove').map((a) => a.kind), tag).toEqual(f.def.areas);
      (styles[f.def.theme] ??= new Set()).add(f.def.shape === 'rooms' ? 'rooms' : 'natural');
      let roads = 0;
      for (const t of f.tiles) if (t === T_PATH) roads++;
      expect(roads, tag).toBeGreaterThan(150);
      // areas keep clear of each other, of where you arrive and of the guardian room
      for (const a of f.areas) {
        for (const b of f.areas) if (a.id < b.id) expect(a.tx + a.w <= b.tx || b.tx + b.w <= a.tx || a.ty + a.h <= b.ty || b.ty + b.h <= a.ty, tag).toBe(true);
        expect(inBossRoom(f, a.x, a.y), tag).toBe(false);
      }
      // you can walk to the middle of every area but a shut vault, and to every enemy
      const at = reach(w);
      for (const a of f.areas) if (a.activity !== 'vault') expect(f.props.some((q) => q.area === a.id) || a.spots.length > 0, tag).toBe(true);
      for (const a of f.areas) if (a.activity !== 'trial') for (const sp of a.spots) expect(at(sp.x, sp.y), `${tag} ${a.kind} spot`).toBe(true); // (a puzzle room's warden waits behind its door)
      for (const e of w.enemies) expect(at(e.x, e.y), `${tag} ${e.type}`).toBe(true);
      // a vault is shut tight until its key comes
      for (const a of f.areas) if (a.activity === 'vault') {
        expect(a.doorOpen, tag).toBe(false);
        expect(a.door.length, tag).toBeGreaterThan(0);
        for (const i of a.door) expect(f.tiles[i], tag).toBe(T_SOLID);
        for (const id of a.chests) { const c = f.props.find((q) => q.id === id)!; expect(at(c.x, c.y + TILE) || at(c.x, c.y - TILE) || at(c.x + TILE, c.y) || at(c.x - TILE, c.y), `${tag} vault chest`).toBe(false); }
      }
    });
    for (const [theme, set] of Object.entries(styles)) expect([...set].sort(), theme).toEqual(['natural', 'rooms']);
  });

  it('the land between areas is quiet: most of a floor\'s enemies live in its areas', () => {
    floors(3, (w) => {
      const out = w.enemies.filter((e) => !e.bossRoom);
      const inAreas = out.filter((e) => e.area >= 0).length;
      expect(inAreas).toBeGreaterThan(out.length * 0.6);
      expect(out.length).toBeGreaterThan(12);
    });
  });

  it('clearing a camp opens its chest and counts; an emptied area cannot be cleared twice', () => {
    const w = find((q) => !!area(q, 'clear'));
    const p = w.players[0], a = area(w, 'clear'), chest = w.floor.props.find((q) => q.id === a.chests[0])!;
    expect(chest.locked).toBe(true);
    expect(inside(w, a.id).length).toBeGreaterThan(2);
    // sealed: E does nothing but say why
    p.x = chest.x; p.y = chest.y + TILE; p.invuln = 99;
    expect(interactTarget(w, p)!.label).toMatch(/sealed chest/);
    run(w, { interact: true });
    expect(chest.open).toBeFalsy();
    expect(a.state).toBe('entered');
    const xp = p.xp + p.level * 1e6;
    killAll(w, a.id);
    run(w);
    expect(a.state).toBe('cleared');
    expect(chest.locked).toBe(false);
    expect(w.run.areas).toBe(1);
    expect(p.xp + p.level * 1e6).toBeGreaterThan(xp);
    expect(w.events.some((e) => e.type === 'area' && e.what === 'cleared')).toBe(true);
    w.pickups = []; // (what they dropped would be picked up first)
    run(w, { interact: true });
    expect(chest.open).toBe(true);
    run(w, {}, 30);
    expect(w.run.areas).toBe(1);
  });

  it('an ambush is empty until you walk in, then comes in waves; the chest opens after the last', () => {
    const w = find((q) => !!area(q, 'ambush'));
    const p = w.players[0], a = area(w, 'ambush');
    expect(inside(w, a.id).length).toBe(0);
    run(w, {}, 30);
    expect(a.state).toBe('untouched');
    p.x = a.x; p.y = a.y + 60; p.invuln = 9999;
    w.cheats.god = true;
    run(w);
    expect(a.wave).toBe(1);
    const first = inside(w, a.id).length;
    expect(first).toBeGreaterThan(0);
    expect(inside(w, a.id).every((e) => e.angry)).toBe(true);
    for (let wave = 1; wave <= AREAS.ambushWaves.length; wave++) {
      expect(a.wave).toBe(wave);
      expect(a.state).not.toBe('cleared');
      killAll(w, a.id);
      run(w, {}, Math.ceil(AREAS.ambushGap * 60) + 3);
    }
    expect(a.state).toBe('cleared');
    expect(w.floor.props.find((q) => q.id === a.chests[0])!.locked).toBe(false);
  });

  it('a shrine heals when its keepers fall', () => {
    const w = find((q) => !!area(q, 'seal'));
    const a = area(w, 'seal'), shrine = w.floor.props.find((q) => q.id === a.shrine)!;
    expect(shrine.kind).toBe('shrine');
    w.pickups = [];
    killAll(w, a.id);
    w.pickups = [];
    run(w);
    expect(shrine.open).toBe(true);
    expect(w.pickups.filter((k) => k.kind === 'health').length).toBeGreaterThan(0);
  });

  it('the arena\'s champion holds the vault key; the vault opens when the key comes, and its chests are better', () => {
    const w = find((q) => !!area(q, 'elite') && !!area(q, 'vault'));
    const p = w.players[0], f = w.floor, arena = area(w, 'elite'), vault = area(w, 'vault');
    w.cheats.god = true;
    expect(inside(w, arena.id).some((e) => e.champion)).toBe(true);
    // without the key the door stays shut
    const di = vault.door[1], dx = ((di % f.w) + 0.5) * TILE, dy = (Math.floor(di / f.w) + 0.5) * TILE;
    const south = f.tiles[di + f.w] !== T_WALL && tileHeight(f.tiles[di + f.w]) === 0 ? 1 : -1;
    p.x = dx; p.y = dy + south * TILE;
    run(w, {}, 5);
    expect(vault.doorOpen).toBe(false);
    killAll(w, arena.id);
    w.events.length = 0;
    run(w, {}, 3);
    expect(arena.state).toBe('cleared');
    // the key comes, and (standing at the door) is used at once
    expect(w.events.some((e) => e.type === 'area' && e.what === 'key')).toBe(true);
    expect(vault.doorOpen).toBe(true);
    expect(f.keys).toBe(0);
    for (const i of vault.door) expect(f.tiles[i]).toBe(T_FLOOR);
    // every vault chest holds gear
    w.pickups = [];
    w.enemies = [];
    for (const id of vault.chests) {
      const c = f.props.find((q) => q.id === id)!;
      expect(c.rich).toBe(true);
      p.x = c.x; p.y = c.y + TILE;
      run(w, { interact: true });
      expect(c.open).toBe(true);
    }
    expect(w.pickups.filter((k) => k.kind === 'gear' || k.kind === 'armor').length).toBeGreaterThanOrEqual(vault.chests.length);
    run(w);
    expect(vault.state).toBe('cleared');
  });

  it('the count of areas cleared is kept with the life, and an older save gains it', () => {
    const w = createWorld(4, 'normal');
    enterTower(w, 0, 0);
    w.run.areas = 5;
    const data = JSON.parse(JSON.stringify(toSave(w)));
    expect(fromSave(migrate(data)!, 1)!.run.areas).toBe(5);
    // a V2.1 save (version 2) has no such count
    data.version = 2;
    delete data.run.run.areas;
    data.records = [{ outcome: 'fallen', difficulty: 'normal', seed: 1, level: 3, kills: 10, deaths: 1, seconds: 100, segmentsCleared: 0, year: 1, weapon: 'x', where: 'x', at: null, value: 1, champions: 0, chests: 0, breakthroughs: 0, lands: [], imprint: null }];
    const m = migrate(data)!;
    expect(m.version).toBe(balance.SAVE.version);
    expect(m.records[0].areas).toBe(0);
    const w2 = fromSave(m, 1)!;
    expect(w2.run.areas).toBe(0);
    expect(w2.floor.areas.length).toBeGreaterThan(0);
  });
});

describe('V3 stage 1: lands and guardians that fight differently', () => {
  const land = (theme: string, seed = 1): World => {
    const w = createWorld(seed, 'normal');
    for (let s = 0; s < w.run.order.length; s++) if (segmentAt(w.run, s).floors[0].theme === theme) { enterTower(w, s, 0); w.enemies = []; w.floor.areas = []; return w; }
    throw new Error(theme);
  };
  const shooter = (w: World, type: string) => {
    const p = w.players[0];
    const e = spawnEnemy(w, type, p.x, p.y - 200, 1);
    e.angry = true; e.cd = 0;
    return e;
  };
  it('every land has a twist, and says what it is', () => {
    for (const sg of SEGMENTS) { const th = THEMES[sg.floors[0].theme]; expect(th.twist, th.id).toBeTruthy(); expect(th.twistLine, th.id).toBeTruthy(); }
  });
  it('demons: fire keeps burning where it lands', () => {
    const w = land('demons'), p = w.players[0];
    w.cheats.god = true;
    shooter(w, 'imp');
    let pools = 0;
    for (let i = 0; i < 1500 && !pools; i++) { run(w); pools = w.zones.filter((z) => z.look === 'pool' && z.tick > 0).length; }
    expect(pools).toBeGreaterThan(0);
    expect(p.hp).toBe(p.maxHp);
  });
  it('the undead: some of the fallen rise again, once, and give nothing the second time', () => {
    const w = land('undead'), p = w.players[0];
    const type = THEMES.undead.enemyPool[0];
    let rose = 0;
    for (let i = 0; i < 60; i++) killEnemy(w, spawnEnemy(w, type, p.x + 300, p.y - 300, 1), p);
    w.enemies = [];
    expect(w.floor.risers.length).toBeGreaterThan(5);
    expect(w.floor.risers.length).toBeLessThan(50);
    const waiting = w.floor.risers.length;
    run(w, {}, Math.ceil(THEMES.undead.twist!.revive!.delay * 60) + 2);
    rose = w.enemies.filter((e) => e.risen).length;
    expect(rose).toBe(waiting);
    expect(w.enemies[0].hp).toBeLessThan(w.enemies[0].maxHp);
    const xp = p.xp, level = p.level, kills = w.floor.risers.length;
    for (const e of [...w.enemies]) killEnemy(w, e, p);
    expect(w.floor.risers.length).toBe(kills);
    expect([p.level, p.xp]).toEqual([level, xp]);
  });
  it('the swamp: more of them in every area, each one weaker', () => {
    const count = (theme: string) => {
      const w = createWorld(1, 'normal');
      for (let s = 0; s < w.run.order.length; s++) if (segmentAt(w.run, s).floors[0].theme === theme) enterTower(w, s, 0);
      return w.enemies.filter((e) => e.area >= 0).length / questAreas(w.floor).filter((a) => a.activity !== 'ambush' && a.activity !== 'vault').length;
    };
    expect(count('swamp')).toBeGreaterThan(count('demons') * 1.25);
  });
  it('spiders: venom slows; the dark wizard\'s land: spells follow you', () => {
    const w = land('spiders'), p = w.players[0];
    const spitter = THEMES.spiders.enemyPool.find((id) => ENEMIES[id].behavior === 'lobber' || ENEMIES[id].behavior === 'fanner');
    if (spitter) {
      shooter(w, spitter);
      for (let i = 0; i < 600 && !w.projectiles.some((q) => !q.fromPlayer); i++) run(w);
      expect(w.projectiles.find((q) => !q.fromPlayer)!.effect).toBe('slow');
    }
    const w2 = land('spire');
    const caster = THEMES.spire.enemyPool.find((id) => ENEMIES[id].behavior === 'lobber' || ENEMIES[id].behavior === 'fanner')!;
    shooter(w2, caster);
    for (let i = 0; i < 600 && !w2.projectiles.some((q) => !q.fromPlayer); i++) run(w2);
    expect(w2.projectiles.find((q) => !q.fromPlayer)!.homing).toBeGreaterThan(0);
  });
  it('guardians hit harder than before, and a warlord\'s guards come back at half health', () => {
    const w = createWorld(2, 'normal');
    let found = false;
    for (let s = 0; s < w.run.order.length && !found; s++) for (let fl = 0; fl < segmentAt(w.run, s).floors.length && !found; fl++) {
      enterTower(w, s, fl);
      const boss = w.enemies.find((e) => ENEMIES[e.type].behavior === 'warlord' && e.bossRoom);
      if (!boss) continue;
      found = true;
      const p = w.players[0], br = w.floor.bossRoom!;
      w.cheats.god = true;
      expect(enemyDamageMult(boss)).toBeCloseTo(enemyDamageMult({ ...boss, type: THEMES[w.floor.def.theme].enemyPool[0] }) * balance.TUNING.bossDamage);
      p.x = (br.tx + br.tw / 2) * TILE; p.y = (br.ty + br.th - 3) * TILE;
      run(w);
      for (const e of w.enemies.filter((q) => q.bossRoom && q !== boss)) killEnemy(w, e, p);
      w.enemies = w.enemies.filter((e) => !e.dead);
      run(w, {}, 30);
      expect(w.enemies.filter((e) => e.bossRoom).length).toBe(1);
      boss.hp = boss.maxHp * 0.49;
      run(w, {}, 3);
      const guards = w.enemies.filter((e) => e.bossRoom && e !== boss);
      expect(guards.length).toBe(w.floor.def.partySize ?? 4);
      expect(guards.every((e) => inBossRoom(w.floor, e.x, e.y))).toBe(true);
      // only once
      for (const e of guards) killEnemy(w, e, p);
      w.enemies = w.enemies.filter((e) => !e.dead);
      run(w, {}, 60);
      expect(w.enemies.filter((e) => e.bossRoom).length).toBe(1);
      expect(w.floor.objectiveDone).toBe(false);
    }
    expect(found).toBe(true);
  });
  it('each kind of guardian has its new attack', () => {
    const seen = new Set<string>();
    const want: Record<string, string> = { warlord: 'barrageWind', duelist: 'crossWind', sorcerer: 'cage', tyrant: 'leapWind' };
    for (const seed of [1, 2]) {
      const w = createWorld(seed, 'normal');
      for (let s = 0; s < w.run.order.length; s++) for (let fl = 0; fl < segmentAt(w.run, s).floors.length; fl++) {
        enterTower(w, s, fl);
        const boss = w.enemies.find((e) => e.bossRoom && ENEMIES[e.type].boss)!;
        const kind = ENEMIES[boss.type].behavior;
        if (seen.has(kind)) continue;
        const p = w.players[0], br = w.floor.bossRoom!;
        w.cheats.god = true;
        p.x = (br.tx + br.tw / 2) * TILE; p.y = (br.ty + br.th - 3) * TILE;
        for (let i = 0; i < 60 * 90 && !seen.has(kind); i++) {
          run(w, { moveX: Math.sin(i / 50), moveY: 0 });
          if (boss.state === want[kind]) seen.add(kind);
          expect(Number.isFinite(boss.x) && Number.isFinite(boss.y)).toBe(true);
        }
        expect(inBossRoom(w.floor, boss.x, boss.y), `${boss.type} stays in its room`).toBe(true);
      }
    }
    expect([...seen].sort()).toEqual(['duelist', 'sorcerer', 'tyrant', 'warlord']);
  });
});

describe('the hidden market: a smith and a merchant on some tower floors (owner, 2026-12-18)', () => {
  /** a world standing on its first floor that hides a market */
  const hiding = (seed = 1): World => {
    const w = createWorld(seed, 'normal');
    for (let s = 0; s < w.run.order.length; s++) for (let fl = 0; fl < segmentAt(w.run, s).floors.length; fl++) { enterTower(w, s, fl); if (hideoutOf(w.floor)) return w; }
    throw new Error('no hidden market in this world');
  };
  const reach = (w: World) => {
    const f = w.floor, seen = new Uint8Array(f.w * f.h);
    let q = [Math.floor(f.spawn.x / TILE) + Math.floor(f.spawn.y / TILE) * f.w];
    seen[q[0]] = 1;
    while (q.length) {
      const next: number[] = [];
      for (const i of q) for (const d of [1, -1, f.w, -f.w]) { const n = i + d; if (!seen[n] && tileHeight(tileAt(f, n % f.w, Math.floor(n / f.w))) === 0) { seen[n] = 1; next.push(n); } }
      q = next;
    }
    return (x: number, y: number) => seen[Math.floor(x / TILE) + Math.floor(y / TILE) * f.w] === 1;
  };

  it('about one floor in three hides one, on both styles of floor, never a throne room; it is off the roads and can be walked to', { timeout: FLOOR_TEST_TIME }, () => {
    let floors = 0, hidden = 0;
    const styles = new Set<string>(), lands = new Set<string>();
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]) {
      const w = createWorld(seed, 'normal');
      for (let s = 0; s < w.run.order.length; s++) for (let fl = 0; fl < segmentAt(w.run, s).floors.length; fl++) {
        enterTower(w, s, fl);
        const f = w.floor, h = hideoutOf(f), tag = `seed ${seed} ${s}/${fl} ${f.def.title}`;
        if (f.def.final) { expect(h, tag).toBeUndefined(); expect(f.def.hideout, tag).toBe(0); continue; }
        floors++;
        if (!f.def.hideout) { expect(h, tag).toBeUndefined(); expect(f.stock, tag).toEqual([]); continue; }
        // a floor that is meant to hide one always finds somewhere to put it
        expect(h, tag).toBeTruthy();
        hidden++;
        styles.add(f.def.shape === 'rooms' ? 'rooms' : 'natural'); lands.add(f.def.theme);
        expect(h!.hidden, tag).toBe(true);
        expect(h!.state, tag).toBe('untouched');
        // no road runs into it, and it keeps clear of the other areas and of the guardian room
        for (let y = h!.ty; y < h!.ty + h!.h; y++) for (let x = h!.tx; x < h!.tx + h!.w; x++) expect(tileAt(f, x, y), tag).not.toBe(T_PATH);
        for (const b of f.areas) if (b !== h) expect(h!.tx + h!.w <= b.tx || b.tx + b.w <= h!.tx || h!.ty + h!.h <= b.ty || b.ty + b.h <= h!.ty, tag).toBe(true);
        expect(inBossRoom(f, h!.x, h!.y), tag).toBe(false);
        // its two keepers are there, and you can walk up to both
        const at = reach(w);
        for (const kind of ['towerSmith', 'towerShop']) {
          const k = f.props.filter((q) => q.kind === kind);
          expect(k.length, `${tag} ${kind}`).toBe(1);
          expect(k[0].area, tag).toBe(h!.id);
          expect(at(k[0].x, k[0].y + TILE), `${tag} ${kind} reach`).toBe(true);
        }
        // nobody to fight lives there, and the merchant has laid out their wares
        expect(w.enemies.some((e) => e.area === h!.id), tag).toBe(false);
        expect(f.stock.length, tag).toBe(HIDEOUT.stock);
      }
    }
    expect(hidden / floors).toBeGreaterThan(0.2);
    expect(hidden / floors).toBeLessThan(0.47);
    expect([...styles].sort()).toEqual(['natural', 'rooms']);
    expect(lands.size).toBe(5);
    // every land has its own names for the place and the two who keep it
    for (const land of lands) { const sp = LAND_AREAS[land].hideout; expect(sp.name && sp.smith && sp.merchant, land).toBeTruthy(); }
  });

  it('it is found by walking in; it is never cleared and never counts as one of the floor\'s areas', () => {
    const w = hiding(), p = w.players[0], h = hideoutOf(w.floor)!;
    expect(questAreas(w.floor)).not.toContain(h);
    expect(questAreas(w.floor).length).toBe(w.floor.areas.length - 1);
    const smith = w.floor.props.find((q) => q.kind === 'towerSmith')!;
    w.enemies = w.enemies.filter((e) => e.bossRoom);
    w.floor.areas = [h]; h.id = 0; // (only the market is left, so nothing else pays out)
    const before = w.run.areas;
    w.events.length = 0;
    p.x = smith.x; p.y = smith.y + TILE;
    run(w, {}, 30);
    expect(h.state).toBe('entered');
    expect(w.events.some((e) => e.type === 'area' && e.what === 'entered')).toBe(true);
    expect(w.events.some((e) => e.type === 'area' && e.what === 'cleared')).toBe(false);
    expect(w.run.areas).toBe(before);
    expect(areaHint(w, h)).toMatch(/smith and a merchant/);
  });

  it('the merchant has a stock of their own, better than the floor drops; what you buy goes into your hands', () => {
    const w = hiding(), p = w.players[0], f = w.floor;
    w.enemies = [];
    const level = f.def.level ?? 1;
    for (const e of f.stock) {
      expect(e.price).toBe(Math.round(RARITIES[e.item.rarity].gemValue * (isArmor(e.item) ? 0.7 : 1) * HIDEOUT.priceMult));
      expect(e.item.rarity).toBeLessThanOrEqual(rarityCap(level) + HIDEOUT.capBonus);
      expect(e.item.rarity).toBeGreaterThanOrEqual(1); // never the lowest tier
    }
    // the same floor of the same world always has the same wares
    const again = hiding();
    expect(again.floor.stock.map((e) => [e.item.baseId, e.item.rarity, e.price])).toEqual(f.stock.map((e) => [e.item.baseId, e.item.rarity, e.price]));
    const townShop = w.run.shop.length;
    open(w, 'towerShop');
    expect(p.menu?.kind).toBe('merchant');
    expect(interactTarget(w, { ...p, menu: null })!.label).toContain(keeperName(w, 'merchant').toUpperCase());
    // not enough gems: nothing happens
    p.gems = 0;
    act(w, { type: 'buy', index: 0 });
    expect(f.stock.length).toBe(HIDEOUT.stock);
    // enough: every one of them can be bought, each lands on you, and whatever it replaces is left at your feet
    p.gems = 1000000;
    const mine = p.weapon!;
    w.events.length = 0;
    while (f.stock.length) {
      const e = f.stock[0], gems = p.gems;
      act(w, { type: 'buy', index: 0 });
      expect(p.gems).toBe(gems - e.price);
      expect(isArmor(e.item) ? p[e.item.slot] : p.weapon).toBe(e.item);
    }
    const lying = w.pickups.filter((k) => !k.dead).map((k) => k.gear ?? k.armor);
    const held = [p.weapon, p.offhand, p.robe, p.boots];
    expect(held.includes(mine) || lying.includes(mine)).toBe(true); // nothing is lost
    // the town's shop is another shop, and nothing is saved part way through a floor
    expect(w.run.shop.length).toBe(townShop);
    expect(w.events.some((e) => e.type === 'save')).toBe(false);
    act(w, { type: 'buy', index: 0 });
    expect(f.stock.length).toBe(0);
    // spare qi is sold here too
    p.weapon = makeGear(w.nextId++, 'dart', 0, new Rng(4));
    const had = p.weapon.reserve, gems = p.gems;
    act(w, { type: 'buyQi' });
    expect(p.weapon.reserve).toBeGreaterThan(had);
    expect(p.gems).toBe(gems - TOWN.qiPrice);
  });

  it('the smith mends everything you carry, for half again what the town\'s smith asks', () => {
    const w = hiding(), p = w.players[0];
    w.enemies = [];
    p.robe = makeArmor(w.nextId++, 'silk', 1, new Rng(3));
    p.weapon!.durability = 20; p.robe.durability = 35;
    const town = repairCost(p);
    expect(town).toBeGreaterThan(0);
    expect(repairPrice(w, p)).toBe(Math.ceil(town * HIDEOUT.repairMarkup));
    open(w, 'towerSmith');
    expect(p.menu?.kind).toBe('smith');
    p.gems = repairPrice(w, p) - 1;
    act(w, { type: 'repair' });
    expect(p.weapon!.durability).toBe(20);
    p.gems = repairPrice(w, p) + 7;
    act(w, { type: 'repair' });
    expect(p.gems).toBe(7);
    expect(p.weapon!.durability).toBe(GEAR_TUNING.maxDurability);
    expect(p.robe.durability).toBe(GEAR_TUNING.maxDurability);
    // in the overworld the smith has no markup: his price follows the price of ore where he works (Phase 2, piece 2)
    const t = createWorld(1, 'normal'), tp = t.players[0];
    tp.weapon!.durability = 20;
    expect(repairPrice(t, tp)).toBe(Math.ceil(repairCost(tp) * serviceMult(t, 'smith')));
  });
});

// ---------------------------------------------------------------------------------------------
// Rich ground (owner, 2026-12-20: "spots in floors that are resource nodes guarded by harder enemies"; answer "A")
// ---------------------------------------------------------------------------------------------
describe('rich ground, guarded (handoff task 13, 2026-12-20)', () => {
  const reach = (w: World) => {
    const f = w.floor, seen = new Uint8Array(f.w * f.h);
    let q = [Math.floor(f.spawn.x / TILE) + Math.floor(f.spawn.y / TILE) * f.w];
    seen[q[0]] = 1;
    while (q.length) {
      const next: number[] = [];
      for (const i of q) for (const d of [1, -1, f.w, -f.w]) { const n = i + d; if (!seen[n] && tileHeight(tileAt(f, n % f.w, Math.floor(n / f.w))) === 0) { seen[n] = 1; next.push(n); } }
      q = next;
    }
    return (x: number, y: number) => seen[Math.floor(x / TILE) + Math.floor(y / TILE) * f.w] === 1;
  };

  it('about one floor in two has some, on both styles of floor, never a throne room; it keeps clear of everything and can be walked to', { timeout: FLOOR_TEST_TIME }, () => {
    let floors = 0, meant = 0, found = 0;
    const styles = new Set<string>(), lands = new Set<string>();
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]) {
      const w = createWorld(seed, 'normal');
      for (let s = 0; s < w.run.order.length; s++) for (let fl = 0; fl < segmentAt(w.run, s).floors.length; fl++) {
        enterTower(w, s, fl);
        const f = w.floor, g = groveOf(f), tag = `seed ${seed} ${s}/${fl} ${f.def.title}`;
        if (f.def.final) { expect(g, tag).toBeUndefined(); expect(f.def.grove, tag).toBe(0); continue; }
        floors++;
        if (!f.def.grove) { expect(g, tag).toBeUndefined(); continue; }
        meant++;
        expect(g, `${tag}: meant to have rich ground, and there was no room for it`).toBeTruthy(); // (12 worlds, 2026-12-20: 88 of 88)
        if (!g) continue;
        found++;
        styles.add(f.def.shape === 'rooms' ? 'rooms' : 'natural'); lands.add(f.def.theme);
        expect(g.hidden, tag).toBe(false); // on the map from the start, as a square still to find
        expect(g.name, tag).toBe(LAND_AREAS[f.def.theme].grove.name);
        for (const b of f.areas) if (b !== g) expect(g.tx + g.w <= b.tx || b.tx + b.w <= g.tx || g.ty + g.h <= b.ty || b.ty + b.h <= g.ty, tag).toBe(true);
        expect(inBossRoom(f, g.x, g.y), tag).toBe(false);
        // six spots of the floor's own find, every one of them reachable
        const at = reach(w), spots = f.props.filter((q) => q.kind === 'node' && q.area === g.id);
        expect(spots.length, tag).toBe(6);
        for (const q of spots) { expect(q.look, tag).toBe(floorResource(w)); expect(at(q.x, q.y), `${tag} spot`).toBe(true); }
        // its guards: a band and a champion, stronger than the floor, and you can walk up to them
        const guards = w.enemies.filter((e) => e.area === g.id);
        expect(guards.length, tag).toBeGreaterThanOrEqual(5);
        expect(guards.filter((e) => e.champion).length, tag).toBe(1);
        for (const e of guards) { expect(e.level, tag).toBeGreaterThanOrEqual((f.def.level ?? 1) + GROVE.levels); expect(at(e.x, e.y), `${tag} ${e.type}`).toBe(true); }
      }
    }
    expect(meant / floors).toBeGreaterThan(0.35);
    expect(meant / floors).toBeLessThan(0.65);
    expect(found).toBe(meant);
    expect([...styles].sort()).toEqual(['natural', 'rooms']);
    expect(lands.size).toBe(5);
  });

  it('it clears like any area once its guards fall, and its spots fill again when you walk back down', () => {
    let w: World | null = null, at: [number, number] = [0, 0];
    for (let seed = 1; seed < 40 && !w; seed++) {
      const v = createWorld(seed, 'normal');
      for (let fl = 1; fl < segmentAt(v.run, 0).floors.length - 1 && !w; fl++) { enterTower(v, 0, fl); if (groveOf(v.floor)) { w = v; at = [0, fl]; } }
    }
    expect(w).toBeTruthy();
    const g = groveOf(w!.floor)!, p = w!.players[0];
    expect(areaHint(w!, g)).toMatch(/six gathering spots/);
    for (const e of w!.enemies.filter((q) => q.area === g.id)) killEnemy(w!, e, p);
    w!.enemies = w!.enemies.filter((e) => !e.dead);
    run(w!, {}, 2);
    expect(g.state).toBe('cleared');
    // gather them all, walk down a floor and back: the spots are full again at once, and the ground stands cleared,
    // its guards not yet back (a floor of the tower fills again over REFILL.days: src/sim/refill.ts)
    for (const q of w!.floor.props.filter((x) => x.kind === 'node' && x.area === g.id)) q.open = true;
    enterTower(w!, at[0], at[1] - 1); enterTower(w!, at[0], at[1]);
    const soon = groveOf(w!.floor)!;
    expect(w!.floor.props.filter((x) => x.kind === 'node' && x.area === soon.id).every((x) => !x.open)).toBe(true);
    expect(w!.enemies.some((e) => e.area === soon.id)).toBe(false);
    expect(soon.state).toBe('cleared');
    // a month on: its guards are back, and it is to be cleared again
    enterTower(w!, at[0], at[1] - 1); passTime(w!, REFILL.days); enterTower(w!, at[0], at[1]);
    const g2 = groveOf(w!.floor)!;
    expect(g2.state).not.toBe('cleared');
    expect(w!.floor.props.filter((x) => x.kind === 'node' && x.area === g2.id).every((x) => !x.open)).toBe(true);
    expect(w!.enemies.some((e) => e.area === g2.id)).toBe(true);
  });
});

describe('an emptied vault does not pay again on a floor you walk back down to (outside review, 2026-12-20, bug 8)', () => {
  const vaultOf = (w: World) => w.floor.areas.find((a) => a.activity === 'vault')!;
  const eliteOf = (w: World) => w.floor.areas.find((a) => a.activity === 'elite')!;
  const world = () => {
    for (let seed = 1; seed < 60; seed++) {
      const w = createWorld(seed, 'normal');
      enterTower(w, 0, 0);
      if (w.floor.areas.some((a) => a.activity === 'vault') && w.floor.areas.some((a) => a.activity === 'elite')) return w;
    }
    throw new Error('no first floor with a vault and an arena');
  };
  const paid = (w: World) => ({ areas: w.run.areas, xp: w.players[0].xp + w.players[0].level * 1e6 });

  it('on a first visit the vault is shut, and the champion leaves its key', () => {
    const w = world(), v = vaultOf(w);
    expect(w.floor.again).toBe(false);
    expect(v.doorOpen).toBe(false);
    expect(v.state).toBe('untouched');
    for (const i of v.door) expect(w.floor.tiles[i]).toBe(T_SOLID);
    w.players[0].invuln = 99;
    for (const e of w.enemies) if (e.area === eliteOf(w).id) e.dead = true;
    run(w);
    expect(w.floor.keys).toBe(1);
  });

  it('on a floor entered again, the vault is open and cleared from the start, and walking through it pays nothing', () => {
    const w = world(), p = w.players[0];
    enterTower(w, 0, 1); enterTower(w, 0, 0);
    expect(w.floor.again).toBe(true);
    const v = vaultOf(w);
    expect(v.doorOpen).toBe(true);
    expect(v.state).toBe('cleared');
    for (const i of v.door) expect(w.floor.tiles[i]).toBe(T_FLOOR);
    expect(w.events.some((e) => e.type === 'area' && e.id === v.id)).toBe(false);
    // the champion falls: no key (the vault is not shut)
    p.invuln = 99;
    for (const e of w.enemies) if (e.area === eliteOf(w).id) e.dead = true;
    run(w);
    expect(w.floor.keys).toBe(0);
    // and walking into the vault changes nothing
    const before = paid(w);
    w.events.length = 0; // (the other areas keep their enemies, or they would clear themselves and pay)
    p.x = v.x; p.y = v.y;
    run(w, {}, 30);
    expect(paid(w)).toEqual(before);
    expect(w.events.some((e) => e.type === 'area' && e.id === v.id)).toBe(false);
  });

  it('a game saved on such a floor and loaded again finds the vault open and cleared still (Fable\'s review, 2026-12-21)', () => {
    const w = world();
    enterTower(w, 0, 1); enterTower(w, 0, 0);
    const q = fromSave(migrate(JSON.parse(JSON.stringify(toSave(w))))!, 7)!;
    expect(q.floor.again).toBe(true);
    const v = vaultOf(q);
    expect(v.doorOpen).toBe(true);
    expect(v.state).toBe('cleared');
    for (const i of v.door) expect(q.floor.tiles[i]).toBe(T_FLOOR);
    expect(q.floor.props.filter((x) => x.kind === 'chest').every((x) => x.open)).toBe(true);
  });
});

describe('the way up says what the floor still holds (owner, 2026-12-21: "There\'s no game systems that push you towards it")', () => {
  it('lists what is known and not done; says nothing more once it is all done; never gives away what is hidden', () => {
    const w = createWorld(5, 'normal'), p = w.players[0];
    enterTower(w, 0, 0);
    p.invuln = 99;
    clearFloor(w);
    const portal = portalOf(w.floor)!;
    const at = () => { p.menu = null; p.x = portal.x; p.y = portal.y + TILE; return interactTarget(w, p)!; };
    const areas = questAreas(w.floor).filter((a) => a.state !== 'cleared').length, spots = w.floor.props.filter((q) => q.kind === 'node' && !q.open).length;
    expect(areas).toBeGreaterThan(1);
    expect(spots).toBeGreaterThan(1);
    expect(at().label).toBe('climb to the NEXT FLOOR');
    expect(at().note).toBe(`Still on this floor: ${areas} areas not cleared, ${spots} gathering spots`);
    expect(floorLeft(w.floor)).not.toMatch(/chamber|market/);
    // a puzzle room that has been found and not opened is named
    const room = w.floor.areas.find((a) => a.activity === 'trial');
    if (room) { room.state = 'entered'; expect(floorLeft(w.floor)).toContain('a sealed chamber'); room.state = 'untouched'; }
    // one area and one spot left: no plural
    const open = questAreas(w.floor).filter((a) => a.state !== 'cleared');
    for (const a of open.slice(1)) a.state = 'cleared';
    const nodes = w.floor.props.filter((q) => q.kind === 'node' && !q.open);
    for (const q of nodes.slice(1)) q.open = true;
    expect(floorLeft(w.floor)).toBe('1 area not cleared, 1 gathering spot');
    // everything done: the plain prompt
    open[0].state = 'cleared'; nodes[0].open = true;
    expect(at().label).toBe('climb to the NEXT FLOOR');
    expect(at().note).toBeUndefined();
  });

  it('says nothing outside the tower', () => {
    expect(floorLeft(createWorld(5, 'normal').floor)).toBe('');
  });
});
