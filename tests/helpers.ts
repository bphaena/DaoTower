// What the rules tests share: stepping a world, standing at things, clearing floors, dummies to hit.
// (Split out of tests/sim.test.ts, handoff task 23, 2026-12-21. Nothing in here changed.)
import { expect } from 'vitest';
import * as balance from '../src/data/balance';
import { TILE } from '../src/data/balance';
import { hurtEnemy, killEnemy } from '../src/sim/core';
import { ambushAt, shortOf } from '../src/sim/muster';
import type { Party } from '../src/sim/overworld';
import { stageComing } from '../src/sim/testroom';
import { spawnEnemy } from '../src/sim/enemies';
import { portalOf } from '../src/sim/map';
import { createWorld, enterTower, segmentAt, step, unsheathe } from '../src/sim/sim';
import { roadsOf, towerOf } from '../src/sim/overworld';
import { enterPlace, loadFloor } from '../src/sim/world';
import { hereFloor, placeFloor } from '../src/sim/here';
import { planOf, roadLine } from '../src/sim/continent';
import { botInput, type Bot } from './bot';
import { makeParts, traitsOf } from '../src/sim/gear';
import { emptyInput, type Action, type Enemy, type Gear, type InputCmd, type SimEvent, type World } from '../src/sim/types';

/** Tests that build every floor of many worlds take about 2.5 s here and twice that on GitHub's machine, which is
 *  past vitest's 5 s limit (the publish of 2026-12-20, commit 197b03d, failed so): they get longer. */
export const FLOOR_TEST_TIME = 30_000;

/**
 * THE WORLD AS THE AUTOMATED PLAYER SEES IT (the continuous world, piece 2). `tests/bot.ts` is not to be touched (the
 * owner, archive N145: "zero changes to Tower combat, floors or tests/bot.ts"), and it finds its way by counting a
 * map's tiles from the map's own corner, as a floor of the tower is counted. On the land a place lies somewhere on a
 * continent. So in a place of the overworld the player is shown that place as a map of its own, counted from its own
 * corner (which is what it is: src/sim/here.ts), exactly as a person sees a screen and not coordinates; and where it
 * aims is put back where it lies. In the tower, and anywhere that is not the land, it is handed the world itself.
 */
export function botStep(w: World, bot: Bot): InputCmd {
  if (!w.floor.land || w.loc.kind !== 'overworld') return botInput(w, bot);
  const f = hereFloor(w), dx = f.ox * TILE, dy = f.oy * TILE;
  const at = <T extends { x: number; y: number }>(q: T): T => Object.assign(Object.create(q) as T, { x: q.x - dx, y: q.y - dy });
  const floor = Object.assign(Object.create(f) as World['floor'], { ox: 0, oy: 0, props: f.props.map(at) });
  const view = Object.assign(Object.create(w) as World, { floor, players: w.players.map(at), enemies: w.enemies.map(at), pickups: w.pickups.map(at), projectiles: w.projectiles.map(at), shockwaves: w.shockwaves.map(at) });
  const cmd = botInput(view, bot);
  cmd.aimX += dx; cmd.aimY += dy;
  return cmd;
}

/** ON THE LAND: walk the first player to a spot by the keys, as a player would (straight at it); what the rules told on the way is added to `heard`. */
export function walkTo(w: World, x: number, y: number, heard: SimEvent[] = [], most = 3000): SimEvent[] {
  const p = w.players[0];
  for (let s = 0; s < most && Math.hypot(x - p.x, y - p.y) > 14; s++) {
    const dx = x - p.x, dy = y - p.y;
    step(w, { 0: { ...emptyInput(), aimX: p.x, aimY: p.y - 100, moveX: Math.abs(dx) > 6 ? Math.sign(dx) : 0, moveY: Math.abs(dy) > 6 ? Math.sign(dy) : 0 } });
    heard.push(...w.events);
    w.events.length = 0;
  }
  return heard;
}
/** ON THE LAND: a road's tiles as spots, from the place `a` to the place `b`. */
export function roadSpots(w: World, a: number, b: number): { x: number; y: number }[] {
  const r = roadLine(planOf(w.overworld), a, b)!, pts = Array.from(r.x, (x, i) => ({ x: x * TILE + TILE / 2, y: r.y[i] * TILE + TILE / 2 }));
  return r.a === a ? pts : pts.reverse();
}
/**
 * ON THE LAND: walk the road from the place stood in to a neighbour, on your own feet: set down in the gate, along the
 * road's own tiles, and in through the gate that leads back, a tile onto the neighbour's ground (which is arriving).
 */
export function walkRoad(w: World, to: number, heard: SimEvent[] = []): SimEvent[] {
  const from = (w.loc as { nodeId: number }).nodeId, p = w.players[0], gate = hereFloor(w).props.find((q) => q.kind === 'roadGate' && q.to === to)!;
  p.menu = null; p.x = gate.x; p.y = gate.y;
  for (const s of roadSpots(w, from, to)) walkTo(w, s.x, s.y, heard);
  const f = placeFloor(w, to)!, back = f.props.find((q) => q.kind === 'roadGate' && q.to === from)!;
  walkTo(w, back.x, back.y, heard, 600);
  const tx = Math.max(f.ox + 2, Math.min(f.ox + f.w - 3, Math.floor(back.x / TILE))), ty = Math.max(f.oy + 2, Math.min(f.oy + f.h - 3, Math.floor(back.y / TILE)));
  walkTo(w, (tx + 0.5) * TILE, (ty + 0.5) * TILE, heard, 600);
  return heard;
}

/** The weapon of everybody in this world is out, where they stand (a weapon is put up in a settlement: src/sim/reach.ts). For a test that swings there. */
export const drawn = (w: World): World => { for (const p of w.players) unsheathe(w, p); return w; };
/** A world with nobody in it: its places stand empty (for a test of what a weapon or a key does, where a stray blow would raise the town: src/sim/alarm.ts). */
export const alone = (w: World): World => { delete w.overworld.cast; w.enemies = w.enemies.filter((e) => e.who === undefined); return w; };
export const run = (w: World, cmd: Partial<InputCmd> = {}, steps = 1) => {
  for (let i = 0; i < steps; i++) step(w, { 0: { ...emptyInput(), aimX: w.players[0].x, aimY: w.players[0].y - 100, ...cmd } });
};
export const act = (w: World, ...actions: Action[]) => run(w, { actions });
/** stand next to a prop of the overworld / heaven and open it */
export function open(w: World, kind: string) {
  // (the tower gate stands at the Tower, a place of its own: a test that asks for it from anywhere else in the overworld is taken there, as the waystone would)
  if (kind === 'towerGate' && w.loc.kind === 'overworld' && !hereFloor(w).props.some((q) => q.kind === kind)) enterPlace(w, towerOf(w.overworld), 'towerGate');
  const p = w.players[0], prop = hereFloor(w).props.find((q) => q.kind === kind)!;
  p.menu = null;
  p.x = prop.x; p.y = prop.y + TILE;
  run(w, { interact: true });
  return prop;
}
/** At the fire of the camp in the place the party stands in: open it, and answer (Phase 3, piece 5: a beaten camp is broken or kept there; a chief takes his share, sleeps, or sends the band away). */
export function atFire(w: World, what: 'break' | 'keep' | 'take' | 'sleep' | 'leave'): void {
  const p = w.players[0], fire = hereFloor(w).props.find((q) => q.kind === 'building' && q.look === 'camp')!;
  p.menu = null;
  p.x = fire.x; p.y = fire.y + TILE;
  run(w, { interact: true });
  expect((w.players[0].menu as { kind: string } | null)?.kind, 'the fire should open').toBe('camp');
  act(w, { type: 'camp', what });
}
/** beat the guardian room of the current floor outright */
export function clearFloor(w: World) {
  const p = w.players[0], br = w.floor.bossRoom!;
  p.x = (br.tx + br.tw / 2) * TILE; p.y = (br.ty + br.th - 3) * TILE;
  run(w);
  expect(hereFloor(w).bossAwake).toBe(true);
  for (const e of w.enemies.filter((q) => q.bossRoom)) killEnemy(w, e, p);
  run(w);
}
export function usePortal(w: World) {
  const p = w.players[0], portal = portalOf(hereFloor(w))!;
  p.x = portal.x; p.y = portal.y + TILE;
  run(w, { interact: true });
}
export function clearSegment(w: World, segment: number) {
  enterTower(w, segment, 0);
  for (let f = 0, n = segmentAt(w.run, segment).floors.length; f < n; f++) { clearFloor(w); usePortal(w); }
}
/** an enemy right in front of the player, awake and unable to dodge */
export function dummy(w: World, type = 'imp', dx = 0, dy = -40) {
  const p = w.players[0];
  const e = spawnEnemy(w, type, p.x + dx, p.y + dy, 1);
  e.stunT = 99;
  return e;
}
export function openArena(seed = 5) {
  const w = createWorld(seed, 'normal');
  enterTower(w, 0, 0);
  w.enemies = [];
  w.floor.areas = []; // (an emptied area would count as cleared, and pay out)
  return w;
}
/** kill the player and let the death play out */
export function die(w: World) {
  const p = w.players[0];
  p.invuln = 0; p.hp = 1;
  const e = spawnEnemy(w, 'imp', p.x + 300, p.y, 1);
  w.projectiles.push({ id: 99999, kind: 'bolt', look: 'fireball', spin: false, fromPlayer: false, ownerId: e.id, x: p.x, y: p.y, vx: 0, vy: 0, damage: 50, radius: 6, life: 1, pierce: 0, bounces: 0, charged: false, homing: 0, explode: 0, knockback: 0, critBonus: 0, lifesteal: 0, effect: '', effectTime: 0, leave: 0, unblockable: true, parried: false, hit: [], dead: false });
  run(w);
  expect(p.dead).toBe(true);
  run(w, {}, Math.ceil(balance.DEATH.delay * 60) + 2);
  // (a fall on the land is told on a dark screen while the world stands still: the party gets up. src/sim/fall.ts)
  if (w.fallen) act(w, { type: 'rise' });
}

/** Die on a floor of the tower, wake in your bed a day later (the rule for a death, piece 4), and walk back onto the floor you fell on. */
export function dieThere(w: World) {
  const at = { ...w.loc };
  die(w);
  if (at.kind === 'tower') enterTower(w, at.segment, at.floor);
}

/** Give a weapon these traits and no others: the first on its first part, the next on the next, and round again, each
 *  at its part's own tier (the best it may be there). A null leaves that turn out. */
export function setTraits(g: Gear, ids: (string | null)[]): void {
  const parts = (g.parts ??= makeParts(g.baseId, g.rarity));
  for (const q of parts) traitsOf(q).fill(null);
  ids.forEach((id, s) => { if (!id) return; const q = parts[s % parts.length], ts = traitsOf(q), free = ts.indexOf(null); if (free >= 0) ts[free] = { id, tier: q.rarity }; });
}

// ------------------------------------------------------------------ THE PEOPLE OF THE ROADS, on the land (the continuous world, piece 3)
/** A new life at its home with the roads empty and no camps: every party of a test is put there by the test. Nothing can hurt the first player. */
export function emptyRoads(seed = 7919): { w: World; o: World['overworld']; home: number; next: number; days: number } {
  const w = createWorld(seed), o = w.overworld;
  o.parties = [];
  for (const n of o.nodes) n.camp = null;
  w.cheats.god = true;
  const road = roadsOf(o, o.home)[0];
  w.events.length = 0;
  return { w, o, home: o.home, next: road.to, days: road.days };
}
/** A party of the settlement at `a`, under way to `b`: `ahead` tiles short of that road's ambush place now. (Given a load it is staged loaded: src/sim/testroom.ts.) */
export function coming(o: World['overworld'], kind: string, a: number, b: number, ahead = 17, guards = 4, cargo?: number[]): Party {
  return stageComing(o, kind, a, b, ahead, guards, cargo)!;
}
/** The party of players is set down on the road from `a` to `b`: at its ambush place, or so many tiles short of it coming from `a`. Answers the ambush place. */
export function standOnRoad(w: World, a: number, b: number, short = 0): { x: number; y: number } {
  const o = w.overworld, amb = ambushAt(o, a, b)!, at = short ? shortOf(o, a, b, amb, short) ?? amb : amb;
  loadFloor(w, { kind: 'land', near: a }, [], at);
  return amb;
}
/** The first player is far from where they stood at once (sixty tiles toward the middle of the land): whoever was near is near no more. */
export function goFar(w: World): void {
  const p = w.players[0], plan = planOf(w.overworld), mid = (plan.w * TILE) / 2;
  p.x += (p.x < mid ? 1 : -1) * 60 * TILE;
  run(w, {}, 3);
}
/** If their leader calls a halt now (half his side is down: src/sim/parley.ts), the first player answers with steel, and the words pass. */
export function noWords(w: World): void {
  run(w);
  if (!w.parley) return;
  act(w, { type: 'parley', id: 'strike' });
  for (let i = 0; i < 600 && w.parley; i++) run(w);
}
/** One of the roads' people (or a cart's lock) is struck down by the first player. */
export const strike = (w: World, e: Enemy): void => { hurtEnemy(w, e, 1e7, w.players[0]); };
/** The first player picks up every piece of a party's load that lies on the road (as far as the pack has room). */
export function gather(w: World, party: number): void {
  const p = w.players[0], at = { x: p.x, y: p.y };
  run(w, {}, 24); // (a piece that has just fallen cannot be picked up for a moment)
  for (const k of w.pickups.filter((q) => q.kind === 'load' && q.party === party)) { p.x = k.x; p.y = k.y; run(w, {}, 2); }
  p.x = at.x; p.y = at.y;
}
