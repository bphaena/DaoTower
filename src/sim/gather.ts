// GATHERING (V3 stage 2): the things to find on a tower floor, apart from fights.
//   - every key area has a few gathering spots (the 'r' letters of its template). Press E at one for the
//     thing that is found only on this floor.
//   - some of the tall scenery holds the land's fruit, and shows it; a kick knocks it down ("kicking demon trees should
//     drop demon fruits"; owner, 2026-12-20: "change how its looks so you know it doesn't have fruit and not every tree
//     should have fruit").
// A floor is built again each time you come to it, so its spots and its scenery are full again: a reason to go back.
// What there is to gather is data in src/data/resources.ts.

import { FLOOR_RESOURCE, GATHER, LAND_FRUIT, RESOURCES } from '../data/resources';
import { angleDiff } from './combat';
import { dist, newId, rngOf, spawnPickup } from './core';
import { Rng } from './rng';
import { addToPack } from './inventory';
import { floorPurity } from './smithing';
import type { Player, Prop, World } from './types';

/** The thing found only on this floor, if it has one. */
export function floorResource(w: World): string | undefined {
  return w.floor.def.kind === 'fight' ? FLOOR_RESOURCE[w.floor.def.tileset] : undefined;
}

/** Put a gathering spot on every place the floor's areas marked for one. Called once, when the floor is filled. */
export function placeNodes(w: World): void {
  const id = floorResource(w);
  if (!id || !RESOURCES[id]) return;
  for (const a of w.floor.areas) for (const n of a.nodes) {
    w.floor.props.push({ id: newId(w), kind: 'node', x: n.x, y: n.y, area: a.id, look: id, open: false });
  }
}

/** E at a gathering spot: what grows there goes into your pack, and the spot is bare until you come back to the floor. */
export function gatherNode(w: World, p: Player, prop: Prop): void {
  const id = prop.look ?? '';
  if (prop.kind !== 'node' || prop.open || !RESOURCES[id]) return;
  prop.open = true;
  const n = rngOf(w).int(GATHER.nodeMin, GATHER.nodeMax);
  addToPack(p, id, n, floorPurity(w, id)); // (a material is as pure as its floor is high, or as its ground is rich: src/sim/smithing.ts)
  w.run.gathered += n;
  w.events.push({ type: 'gather', id, n, x: prop.x, y: prop.y, playerId: p.id });
}

/** Which of the floor's tall scenery holds fruit. Called once, when the floor is filled. It has its own random stream,
 *  made from the world's seed and the floor, so the same floor of the same world always has the same fruit trees, and
 *  adding this changed nothing else about any floor. */
export function placeFruit(w: World): void {
  const loc = w.loc;
  if (loc.kind !== 'tower' || !LAND_FRUIT[w.floor.def.theme] || w.floor.def.kind !== 'fight') return;
  const rng = new Rng((((w.run.seed ^ 0x6b43a9b5) + (loc.segment + 1) * 0x1b873593 + (loc.floor + 1) * 0x5bd1e995) >>> 0) || 1);
  for (const q of w.floor.props) if (q.kind === 'decor') q.fruit = rng.chance(GATHER.treeChance);
}

/** A kick lands on tall scenery: each piece can be shaken once a visit, and one that holds fruit drops it. */
export function shakeScenery(w: World, p: Player, range: number, arc: number): void {
  const fruit = LAND_FRUIT[w.floor.def.theme];
  if (!fruit || w.floor.def.kind !== 'fight') return;
  for (const q of w.floor.props) {
    if (q.kind !== 'decor' || q.open) continue;
    const d = dist(p.x, p.y, q.x, q.y);
    if (d > range + 24 || (d > 30 && angleDiff(Math.atan2(q.y - p.y, q.x - p.x), p.aim) > arc / 2 + 0.35)) continue;
    q.open = true;
    w.events.push({ type: 'shake', x: q.x, y: q.y });
    if (!q.fruit) continue;
    q.fruit = false;
    // it lands between you and the tree, where you can walk
    const k = spawnPickup(w, 'res', (p.x + q.x) / 2, (p.y + q.y) / 2, 1, undefined, 50);
    k.res = fruit;
  }
}
