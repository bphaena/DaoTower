// THE LAND WALKED (the continuous world, piece 2; docs/OVERWORLD_CONTINUOUS.md, sections 5 and 7): the map under the
// party's feet follows it over the land, a place is arrived in by walking onto its ground, the wilds remember, a
// death's drops lie where they fell, and a save holds two numbers of all of it.
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { TILE } from '../src/data/balance';
import { CONTINENT } from '../src/data/continent';
import { WILDS } from '../src/data/overworld';
import { chunkAt, chunkSpot, landOf } from '../src/sim/chunks';
import { footOf, planOf, siteAt } from '../src/sim/continent';
import { killEnemy } from '../src/sim/core';
import { tileAt } from '../src/sim/map';
import { roadsOf, settlementAt, towerOf } from '../src/sim/overworld';
import { fromSave, migrate, toSave } from '../src/sim/save';
import { createWorld, enterTower, passTime, placeDef, step } from '../src/sim/sim';
import { emptyInput, T_SOLID, T_WALL, type SimEvent, type World } from '../src/sim/types';
import { isWild } from '../src/sim/wild';
import { packOf, spotOf } from '../src/sim/wildland';
import { enterPlace, loadFloor } from '../src/sim/world';
import { die, roadSpots, run, walkRoad, walkTo } from './helpers';

const N = CONTINENT.chunk;
const fresh = (seed = 7919, diff: 'normal' | 'hard' = 'normal'): World => { const w = createWorld(seed, diff); w.cheats.roads = true; w.events.length = 0; return w; };
const neighbour = (w: World): number => roadsOf(w.overworld, w.overworld.home)[0].to;

describe('The land walked: the map follows the party', () => {
  it('a new life stands in its home, on a map of 25 chunks that knows where its corner lies, and nothing is sized by the continent', () => {
    const w = fresh(), o = w.overworld, f = w.floor, plan = planOf(o), foot = footOf(o, plan, o.home);
    expect(w.loc).toEqual({ kind: 'overworld', nodeId: o.home });
    expect(f.land).toBeTruthy();
    expect([f.w, f.h]).toEqual([CONTINENT.window * N, CONTINENT.window * N]);
    expect(f.tiles.length).toBe(f.w * f.h);
    expect(f.land!.chunks.length).toBe(CONTINENT.window * CONTINENT.window);
    // the party stands on its home's own ground, at its true spot on the land
    const p = w.players[0], tx = Math.floor(p.x / TILE), ty = Math.floor(p.y / TILE);
    expect(tx >= foot.x && ty >= foot.y && tx < foot.x + foot.w && ty < foot.y + foot.h).toBe(true);
    expect(siteAt(o, plan, tx, ty)).toBe(o.home);
    // the map's words and its things are the home's own (so every rule of a place reads them as it always did)
    expect(f.def.title).toBe(placeDef(o, o.home).title);
    expect(f.props.find((q) => q.kind === 'waystone')?.node).toBe(o.home);
    expect(f.props[0].node).toBe(o.home);
    // the land is far larger than the map
    expect(plan.w * plan.h).toBeGreaterThan(f.tiles.length * 20);
  });

  it('a road is walked from gate to square: no loading, the map laid again as it goes, the place said on its ground, the game saved there', () => {
    const w = fresh(), o = w.overworld, plan = planOf(o), to = neighbour(w), day0 = o.day;
    const heard = walkRoad(w, to);
    const kinds = heard.map((e) => e.type);
    expect(kinds).not.toContain('floor'); // (nothing was loaded)
    expect(kinds.filter((k) => k === 'land').length).toBeGreaterThanOrEqual(2);
    const arrivals = heard.filter((e): e is Extract<SimEvent, { type: 'arrive' }> => e.type === 'arrive');
    expect(arrivals[0]).toEqual({ type: 'arrive', left: o.home });
    expect(arrivals[arrivals.length - 1]).toEqual({ type: 'arrive', node: to });
    expect(kinds.indexOf('save')).toBeGreaterThan(kinds.indexOf('arrive'));
    expect(w.loc).toEqual({ kind: 'overworld', nodeId: to });
    expect(w.floor.def.title).toBe(placeDef(o, to).title);
    expect(w.floor.props[0].node).toBe(to);
    // the map is the same size as it was, and the chunks kept are within their line
    expect(w.floor.tiles.length).toBe(CONTINENT.window * N * CONTINENT.window * N);
    expect(landOf(plan).chunks.size).toBeLessThanOrEqual(CONTINENT.cache);
    // the days the walk took are a small part of a cart's (the owner, N146, question 1)
    expect(o.day - day0).toBeGreaterThan(0);
    expect(o.day - day0).toBeLessThan(roadsOf(o, o.home)[0].days);
  });

  it('out of a place is a few tiles outside its ground: its country is the land, and back in is the place again', () => {
    const w = fresh(), o = w.overworld, plan = planOf(o), foot = footOf(o, plan, o.home), p = w.players[0];
    const gate = w.floor.props.find((q) => q.kind === 'roadGate' && q.node === o.home)!, line = roadSpots(w, o.home, gate.to!);
    p.x = gate.x; p.y = gate.y;
    const heard: SimEvent[] = [];
    for (const s of line.slice(0, 14)) walkTo(w, s.x, s.y, heard);
    expect(w.loc).toEqual({ kind: 'land', near: o.home });
    expect(w.floor.def.title).toBe(`The ${o.nodes[o.home].name}`);
    const out = Math.max(foot.x - p.x / TILE, p.x / TILE - (foot.x + foot.w), foot.y - p.y / TILE, p.y / TILE - (foot.y + foot.h));
    expect(out).toBeGreaterThanOrEqual(CONTINENT.leave - 1);
    for (const s of line.slice(0, 14).reverse()) walkTo(w, s.x, s.y, heard);
    walkTo(w, w.floor.spawn.x, w.floor.spawn.y, heard, 1500);
    expect(w.loc).toEqual({ kind: 'overworld', nodeId: o.home });
    expect(heard.filter((e) => e.type === 'arrive').map((e) => (e as { node?: number }).node)).toEqual([undefined, o.home]);
  });

  it('a wall of the land stops the party as a wall of a floor does, wherever the map lies', () => {
    const w = fresh(), f = w.floor, p = w.players[0];
    // the nearest tree or rock to the party, walked at
    let best: { x: number; y: number } | null = null;
    for (let ty = f.oy + 2; ty < f.oy + f.h - 2; ty++) for (let tx = f.ox + 2; tx < f.ox + f.w - 2; tx++) {
      const t = tileAt(f, tx, ty);
      if ((t === T_WALL || t === T_SOLID) && tileAt(f, tx - 1, ty) === 0 && tileAt(f, tx - 2, ty) === 0 && (!best || Math.hypot(tx * TILE - p.x, ty * TILE - p.y) < Math.hypot(best.x * TILE - p.x, best.y * TILE - p.y))) best = { x: tx, y: ty };
    }
    expect(best).toBeTruthy();
    p.x = (best!.x - 2) * TILE + TILE / 2; p.y = best!.y * TILE + TILE / 2;
    for (let s = 0; s < 120; s++) { step(w, { 0: { ...emptyInput(), aimX: p.x + 100, aimY: p.y, moveX: 1 } }); w.events.length = 0; }
    expect(p.x).toBeLessThan(best!.x * TILE);
    expect(p.x).toBeGreaterThan((best!.x - 1) * TILE);
  });
});

describe('The land walked: every read of a tile goes through one function', () => {
  it('no rule reads a map\'s tiles by its own sums (only the builders of a map, and the two readers themselves)', () => {
    // Since the land, a map knows where its corner lies: a rule that indexes `tiles[...]` itself reads the wrong tile
    // the moment the party has walked. `tileAt` and `tileIndex` (src/sim/map.ts) are the way. Listed here: the files
    // that BUILD a map (their sums are in the map's own tiles), and those that only ever see a map whose corner is 0
    // (a floor of the tower, the inside of your house).
    const allowed: Record<string, string> = {
      'map.ts': 'the readers themselves, and the builder of a floor',
      'nodes.ts': 'builds a place', 'chunks.ts': 'builds the land', 'land.ts': 'sets a place into the land', 'landsketch.ts': 'draws the land for the inspector',
      'areas.ts': 'builds a floor of the tower', 'layout.ts': 'builds a floor of the tower', 'trials.ts': 'builds a puzzle room of the tower', 'floorgen.ts': 'builds a floor of the tower',
      'house.ts': 'builds your house', 'roads.ts': 'builds a road\'s own map', 'testroom.ts': 'builds the test room', 'heaven.ts': 'builds the Heavenly Realm',
      'wildland.ts': 'reads a chunk\'s own tiles', 'path.ts': 'the path-finder: it counts from the map\'s corner itself',
    };
    const found: string[] = [];
    for (const name of readdirSync('src/sim')) {
      if (!name.endsWith('.ts') || allowed[name]) continue;
      const text = readFileSync(`src/sim/${name}`, 'utf8');
      text.split('\n').forEach((line, i) => { if (/\btiles\[/.test(line) && !/\/\/ tiles-ok:/.test(line)) found.push(`src/sim/${name}:${i + 1}: ${line.trim().slice(0, 110)}`); });
    }
    expect(found, 'a rule reads tiles by its own sums: use tileAt / tileIndex of src/sim/map.ts (or, for a map whose corner is always 0, end the line with "// tiles-ok: <why>")').toEqual([]);
  });
});

describe('The land walked: the wilds remember', () => {
  it('a beast beaten in a wild place is still beaten when the party has walked away and come back, and is back after its days', () => {
    const w = fresh(), o = w.overworld;
    w.cheats.roads = false;
    const wild = o.nodes.find((n) => isWild(o, n.id) && !n.camp)!.id;
    enterPlace(w, wild);
    const mine = () => w.enemies.filter((e) => e.place === wild && !e.dead);
    const n0 = mine().length;
    expect(n0).toBeGreaterThan(1);
    killEnemy(w, mine()[0], w.players[0]);
    run(w);
    enterPlace(w, o.home);
    expect(w.run.wilds?.[wild]).toBeTruthy();
    enterPlace(w, wild);
    expect(mine().length).toBe(n0 - 1);
    enterPlace(w, o.home);
    passTime(w, WILDS.days + 1);
    enterPlace(w, wild);
    expect(mine().length).toBe(n0);
  });

  it('a pack of the land between: beaten, it is gone for its days however often that is written down; and a spot gathered stays gathered', () => {
    const w = fresh(), o = w.overworld, plan = planOf(o), land = landOf(plan), p = w.players[0];
    w.cheats.roads = false;
    // a chunk with a pack, near the home
    const hs = plan.sites[o.home], hx = hs.cx >> 5, hy = hs.cy >> 5;
    let at: { cx: number; cy: number; x: number; y: number; size: number } | null = null;
    let id = 5e6;
    for (let r = 1; r < 9 && !at; r++) for (let dy = -r; dy <= r && !at; dy++) for (let dx = -r; dx <= r && !at; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
      const pk = packOf(o, plan, chunkAt(o, land, hx + dx, hy + dy, { next: () => id++ }));
      if (pk) at = { cx: hx + dx, cy: hy + dy, x: pk.x, y: pk.y, size: pk.size };
    }
    expect(at, 'a pack lives somewhere within eight chunks of the home').toBeTruthy();
    const k = chunkSpot(at!.cx, at!.cy), near = { x: at!.x * TILE, y: (at!.y + 6) * TILE };
    const pack = () => w.enemies.filter((e) => e.pack === k && !e.dead);
    loadFloor(w, { kind: 'land', near: o.home }, [], near);
    expect(w.loc.kind).toBe('land');
    const n0 = pack().length;
    expect(n0).toBeGreaterThanOrEqual(2);
    expect(n0).toBeLessThanOrEqual(at!.size);
    killEnemy(w, pack()[0], p);
    run(w);
    // written down at every save, and again on leaving: the same each time
    toSave(w); toSave(w); toSave(w);
    expect(w.run.land!.find((m) => m.k === k)!.n).toBe(1);
    enterPlace(w, o.home);
    expect(w.run.land!.find((m) => m.k === k)!.n).toBe(1);
    loadFloor(w, { kind: 'land', near: o.home }, [], near);
    expect(pack().length).toBe(n0 - 1);
    // all of them beaten, and the party gone and back: nobody (no endless hunt)
    for (const e of pack()) killEnemy(w, e, p);
    run(w);
    enterPlace(w, o.home);
    loadFloor(w, { kind: 'land', near: o.home }, [], near);
    expect(pack().length).toBe(0);
    // after their days they are back
    enterPlace(w, o.home);
    passTime(w, WILDS.days + 1);
    loadFloor(w, { kind: 'land', near: o.home }, [], near);
    expect(pack().length).toBe(n0);
    // what the life remembers of the land is a short list of numbers
    expect((w.run.land ?? []).length).toBeLessThanOrEqual(CONTINENT.memo);
  });

  it('a thing to gather out on the land is taken once, and has grown again after its days', () => {
    const w = fresh(), o = w.overworld, plan = planOf(o), land = landOf(plan), p = w.players[0];
    const hs = plan.sites[o.home], hx = hs.cx >> 5, hy = hs.cy >> 5;
    let at: { x: number; y: number } | null = null, id = 6e6;
    for (let r = 1; r < 9 && !at; r++) for (let dy = -r; dy <= r && !at; dy++) for (let dx = -r; dx <= r && !at; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
      const s = spotOf(o, plan, chunkAt(o, land, hx + dx, hy + dy, { next: () => id++ }));
      if (s) at = { x: s.x * TILE + TILE / 2, y: s.y * TILE + TILE / 2 };
    }
    expect(at, 'something to gather lies within eight chunks of the home').toBeTruthy();
    const spot = () => w.floor.props.find((q) => q.kind === 'node' && q.node === undefined && Math.hypot(q.x - at!.x, q.y - at!.y) < 4)!;
    loadFloor(w, { kind: 'land', near: o.home }, [], { x: at!.x, y: at!.y + TILE });
    expect(spot().open).toBeFalsy();
    for (let i = 0; i < 400 && !spot().open; i++) run(w, { interactHeld: true, interact: i === 0 });
    expect(spot().open, 'the spot is gathered by holding E at it').toBe(true);
    enterPlace(w, o.home);
    loadFloor(w, { kind: 'land', near: o.home }, [], { x: at!.x, y: at!.y + TILE });
    expect(spot().open).toBe(true);
    enterPlace(w, o.home);
    passTime(w, WILDS.nodeDays + 1);
    loadFloor(w, { kind: 'land', near: o.home }, [], { x: at!.x, y: at!.y + TILE });
    expect(spot().open).toBeFalsy();
    void p;
  });

  it('a beast keeps to its ground: led too far it turns for home and notices nobody, and none walks into a settled place', () => {
    const w = fresh(), o = w.overworld;
    w.cheats.roads = false;
    const wild = o.nodes.find((n) => isWild(o, n.id) && !n.camp)!.id;
    enterPlace(w, wild);
    const e = w.enemies.find((q) => q.place === wild && !q.dead)!, p = w.players[0];
    // woken, and dragged far beyond its leash
    e.state = 'chase'; e.angry = true;
    e.x = e.spawnX + (CONTINENT.beasts.leash + 3) * TILE; e.y = e.spawnY;
    p.x = e.x + 60; p.y = e.y;
    run(w);
    expect(e.back).toBe(true);
    expect(e.state).toBe('idle');
    // it does not turn on the party standing beside it
    run(w, {}, 30);
    expect(e.state).toBe('idle');
    expect(e.back).toBe(true);
  });
});

describe('The land walked: a death, and the save', () => {
  it('Hard, out on the land: what you dropped lies where you fell, kept with the life by the nearest place, and is there when you walk back', () => {
    const w = fresh(7919, 'hard'), o = w.overworld, p = w.players[0], to = neighbour(w);
    const line = roadSpots(w, o.home, to), mid = line[Math.floor(line.length / 2)];
    loadFloor(w, { kind: 'land', near: o.home }, [], mid);
    expect(w.loc.kind).toBe('land');
    const dart = p.weapon!, fell = { x: p.x, y: p.y }, near = (w.loc as { near: number }).near;
    die(w);
    expect(w.loc).toEqual({ kind: 'overworld', nodeId: o.home });
    expect(p.weapon).toBeNull();
    expect(w.run.left!.map((e) => e.at)).toEqual([`o${near}`]);
    // saved, loaded, walked back to
    const back = fromSave(migrate(JSON.parse(JSON.stringify(toSave(w))))!, 3)!;
    loadFloor(back, { kind: 'land', near }, [], { x: fell.x + 60, y: fell.y });
    expect(back.pickups.filter((k) => k.keep && k.gear).map((k) => k.gear!.id)).toEqual([dart.id]);
    loadFloor(w, { kind: 'land', near }, [], { x: fell.x + 60, y: fell.y });
    const lying = w.pickups.find((k) => k.keep && k.gear)!;
    expect(Math.hypot(lying.x - fell.x, lying.y - fell.y)).toBeLessThan(40);
    p.x = lying.x; p.y = lying.y;
    run(w, { interact: true });
    expect(p.weapon).toBe(lying.gear);
    expect(w.run.left).toBeUndefined();
  });

  it('a save holds the spot the party stands on, and nothing else of the land: loaded, the party stands there', () => {
    const w = fresh(), o = w.overworld, to = neighbour(w);
    const line = roadSpots(w, o.home, to), mid = line[Math.floor(line.length / 2)];
    const before = JSON.stringify(toSave(w)).length;
    walkRoad(w, to);
    // (stop half way back)
    const p = w.players[0];
    const gate = w.floor.props.find((q) => q.kind === 'roadGate' && q.node === to && q.to === o.home)!;
    p.x = gate.x; p.y = gate.y;
    for (const s of roadSpots(w, to, o.home)) { if (Math.hypot(s.x - mid.x, s.y - mid.y) < 20) break; walkTo(w, s.x, s.y); }
    expect(w.loc.kind).toBe('land');
    const data = JSON.parse(JSON.stringify(toSave(w))), text = JSON.stringify(data);
    expect(data.run.at).toEqual([Math.round(p.x), Math.round(p.y)]);
    expect(data.run.land).toBe(1);
    expect(data.version).toBe(15);
    // nothing of a chunk, a tile or a body is in it
    for (const word of ['"tiles"', '"chunks"', '"stands"', '"enemies"', '"wild"', '"props"']) expect(text.includes(word), `${word} in the save`).toBe(false);
    expect(text.length - before).toBeLessThan(4096);
    const back = fromSave(migrate(data)!, 3)!;
    expect(back.loc).toEqual(w.loc);
    expect(Math.hypot(back.players[0].x - p.x, back.players[0].y - p.y)).toBeLessThan(2);
    expect(back.floor.land).toBeTruthy();
    expect(back.floor.def.title).toBe(w.floor.def.title);
  });

  it('a long walk does not grow the save: three hundred chunks crossed, and it is within 4 KB of where it began', () => {
    const w = fresh(), o = w.overworld, plan = planOf(o);
    w.cheats.roads = false; // (the wilds are met, and remembered: that memory is what could grow)
    const before = JSON.stringify(toSave(w)).length;
    // set down in turn at the middle of chunks all over the land, each a new map (what a walk of that many chunks lays), with what stood there beaten
    let crossed = 0;
    const cw = Math.floor(plan.w / N), ch = Math.floor(plan.h / N);
    for (let i = 0; crossed < 300; i++) {
      const cx = 2 + ((i * 7) % (cw - 4)), cy = 2 + ((i * 13) % (ch - 4));
      loadFloor(w, { kind: 'land', near: o.home }, [], { x: (cx + 0.5) * N * TILE, y: (cy + 0.5) * N * TILE });
      for (const e of w.enemies.filter((q) => q.pack !== undefined)) killEnemy(w, e, w.players[0]);
      for (const q of w.floor.props) if (q.kind === 'node' && q.node === undefined) q.open = true;
      run(w);
      crossed += CONTINENT.window * CONTINENT.window;
    }
    const text = JSON.stringify(toSave(w));
    expect((w.run.land ?? []).length).toBeLessThanOrEqual(CONTINENT.memo);
    expect(text.length - before).toBeLessThan(4096);
    expect(landOf(plan).chunks.size).toBeLessThanOrEqual(CONTINENT.cache);
  });

  it('a save from before the land was one wakes on the square of the place it stood in, and what lay there lies there still (the owner, N146, question 7)', () => {
    // WRITTEN THE OLD WAY. The code that wrote such a save is deleted (the continuous world, piece 4), so the save is
    // made as that code made it: no spot on the land, no mark that the ground is counted from the land's corner, and
    // what lies on the ground of the place counted from the place's own corner.
    const w = createWorld(500600, 'hard'), me = w.players[0];
    const town = w.overworld.settlements.find((s) => !s.home && s.tier >= 2)!.node, corner = footOf(w.overworld, planOf(w.overworld), town);
    enterPlace(w, town);
    const dartId = me.weapon!.id, lay = { x: me.x - corner.x * TILE, y: me.y - corner.y * TILE };
    die(w);
    enterPlace(w, town); // (the drops lie on the map now, and the save is written standing there)
    const data: ReturnType<typeof toSave> = JSON.parse(JSON.stringify(toSave(w)));
    {
      const r = data.run as unknown as { land?: number; at?: unknown; loc: unknown; drops: { x: number; y: number }[] };
      expect(r.drops.length).toBeGreaterThan(0);
      delete r.land; delete r.at;
      r.loc = { kind: 'overworld', nodeId: town };
      for (const d of r.drops) { d.x -= corner.x * TILE; d.y -= corner.y * TILE; }
    }
    const back = fromSave(migrate(data)!, 3)!, o = back.overworld, plan = planOf(o), foot = footOf(o, plan, town);
    expect(back.loc).toEqual({ kind: 'overworld', nodeId: town });
    const p = back.players[0];
    expect(siteAt(o, plan, Math.floor(p.x / TILE), Math.floor(p.y / TILE))).toBe(town);
    expect(Math.hypot(p.x - back.floor.spawn.x, p.y - back.floor.spawn.y)).toBeLessThan(TILE * 3);
    const lying = back.pickups.find((k) => k.keep && k.gear)!;
    expect(lying.gear!.id).toBe(dartId);
    expect(Math.hypot(lying.x - (lay.x + foot.x * TILE), lying.y - (lay.y + foot.y * TILE))).toBeLessThan(TILE * 2);
    void settlementAt; void towerOf;
  });
});

describe('what the audit of the continuous world found, and what holds now (piece 4)', () => {
  it('a save from before the land was one THAT WAS MADE IN THE TOWER: what a death left in a place is moved to where the place lies now, too', () => {
    const w = createWorld(500600, 'hard'), me = w.players[0];
    const town = w.overworld.settlements.find((s) => !s.home && s.tier >= 2)!.node, corner = footOf(w.overworld, planOf(w.overworld), town);
    enterPlace(w, town);
    const lay = { x: me.x, y: me.y };
    die(w);
    enterTower(w, 0, 0);
    const data: ReturnType<typeof toSave> = JSON.parse(JSON.stringify(toSave(w)));
    const r = data.run as unknown as { land?: number; at?: unknown; loc: { kind: string }; run: { left?: { at: string; drops: { x: number; y: number }[] }[] } };
    expect(r.loc.kind).toBe('tower');
    const left = (r.run.left ?? []).find((e) => e.at === 'o' + town)!;
    expect(left.drops.length).toBeGreaterThan(0);
    // (written the old way: counted from the place's own corner, and no mark that the ground is the land's)
    delete r.land; delete r.at;
    for (const d of left.drops) { d.x -= corner.x * TILE; d.y -= corner.y * TILE; }
    const back = fromSave(migrate(data)!, 3)!;
    expect(back.loc.kind).toBe('tower');
    const moved = back.run.left!.find((e) => e.at === 'o' + town)!;
    expect(moved.drops).toHaveLength(left.drops.length);
    for (const d of moved.drops) expect(Math.hypot(d.x - lay.x, d.y - lay.y)).toBeLessThan(TILE * 3);
    // and saved again it is the new way, and is not moved twice
    const again = fromSave(migrate(JSON.parse(JSON.stringify(toSave(back))))!, 3)!;
    for (const d of again.run.left!.find((e) => e.at === 'o' + town)!.drops) expect(Math.hypot(d.x - lay.x, d.y - lay.y)).toBeLessThan(TILE * 3);
  });
});
