// What the rules tests share: stepping a world, standing at things, clearing floors, dummies to hit.
// (Split out of tests/sim.test.ts, handoff task 23, 2026-12-21. Nothing in here changed.)
import { expect } from 'vitest';
import * as balance from '../src/data/balance';
import { TILE } from '../src/data/balance';
import { killEnemy } from '../src/sim/core';
import { spawnEnemy } from '../src/sim/enemies';
import { portalOf } from '../src/sim/map';
import { createWorld, enterTower, segmentAt, step } from '../src/sim/sim';
import { towerOf } from '../src/sim/overworld';
import { enterPlace } from '../src/sim/world';
import { makeParts, traitsOf } from '../src/sim/gear';
import { emptyInput, type Action, type Gear, type InputCmd, type World } from '../src/sim/types';

/** Tests that build every floor of many worlds take about 2.5 s here and twice that on GitHub's machine, which is
 *  past vitest's 5 s limit (the publish of 2026-12-20, commit 197b03d, failed so): they get longer. */
export const FLOOR_TEST_TIME = 30_000;

export const run = (w: World, cmd: Partial<InputCmd> = {}, steps = 1) => {
  for (let i = 0; i < steps; i++) step(w, { 0: { ...emptyInput(), aimX: w.players[0].x, aimY: w.players[0].y - 100, ...cmd } });
};
export const act = (w: World, ...actions: Action[]) => run(w, { actions });
/** stand next to a prop of the overworld / heaven and open it */
export function open(w: World, kind: string) {
  // (the tower gate stands at the Tower, a place of its own: a test that asks for it from anywhere else in the overworld is taken there, as the waystone would)
  if (kind === 'towerGate' && w.loc.kind === 'overworld' && !w.floor.props.some((q) => q.kind === kind)) enterPlace(w, towerOf(w.overworld), 'towerGate');
  const p = w.players[0], prop = w.floor.props.find((q) => q.kind === kind)!;
  p.menu = null;
  p.x = prop.x; p.y = prop.y + TILE;
  run(w, { interact: true });
  return prop;
}
/** At the fire of the camp in the place the party stands in: open it, and answer (Phase 3, piece 5: a beaten camp is broken or kept there; a chief takes his share, sleeps, or sends the band away). */
export function atFire(w: World, what: 'break' | 'keep' | 'take' | 'sleep' | 'leave'): void {
  const p = w.players[0], fire = w.floor.props.find((q) => q.kind === 'building' && q.look === 'camp')!;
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
  expect(w.floor.bossAwake).toBe(true);
  for (const e of w.enemies.filter((q) => q.bossRoom)) killEnemy(w, e, p);
  run(w);
}
export function usePortal(w: World) {
  const p = w.players[0], portal = portalOf(w.floor)!;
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
