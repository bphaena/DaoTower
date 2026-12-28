// WHICH PLACES THE PARTY IS IN SIGHT OF (Phase 4 of the overworld, piece 0; docs/OVERWORLD_PHASE4.md, section 6).
//
// THE BUG THIS MENDS (the owner, archive N148): a host marching on the owner's town reached it while they stood "just
// outside the city wall", and because the rules asked "does the party stand IN this place?" the whole siege was
// settled off the screen and the army vanished in front of them. The owner's rule from now on: "Never auto-resolve a
// host off-screen while the player is within active chunk-window sight of the target settlement".
//
// So three rules ask HERE in place of "stands in": the clock's stop on a host's day and the settling of a host with
// nobody there (src/sim/calendar.ts, which tells src/sim/battle.ts), and the battle itself (src/sim/siege.ts).
//
// IN SIGHT OF A PLACE: the party stands in it; or, on the land, any of the place's ground lies in the square of
// chunks pictured round one of the party (CONTINENT.sight chunks to each side: 3 by 3). A place stays in sight for
// CONTINENT.sightGrace seconds after its ground has left that square, so that a step back and forth over a chunk's
// edge is not "you are gone". It is asked of every player, never of the first.
//
// NOTHING OF IT IS SAVED: when each place was last in sight is kept beside the map under the party's feet, and is
// gone with that map.

import { TILE } from '../data/balance';
import { CONTINENT } from '../data/continent';
import type { Floor, World } from './types';

const seen = new WeakMap<Floor, Map<number, number>>();

/** The places the party of players is in sight of: the one it stands in first (its own house is in its home), then the others. */
export function sightOf(w: World): number[] {
  if (w.loc.kind === 'house') return [w.overworld.home];
  if (w.loc.kind === 'room') return [w.loc.node]; // (indoors in a place: src/sim/rooms.ts)
  if (w.loc.kind !== 'overworld' && w.loc.kind !== 'land') return [];
  const here = w.loc.kind === 'overworld' ? w.loc.nodeId : -1, out = here >= 0 ? [here] : [], l = w.floor?.land;
  if (!l) return out;
  const C = CONTINENT.chunk * TILE, R = CONTINENT.sight, live = w.players.filter((q) => !q.dead), who = live.length ? live : w.players;
  let memo = seen.get(w.floor);
  if (!memo) seen.set(w.floor, (memo = new Map()));
  for (const st of l.stands) {
    const x0 = st.x * TILE, y0 = st.y * TILE, x1 = (st.x + st.floor.w) * TILE, y1 = (st.y + st.floor.h) * TILE;
    const near = who.some((q) => { const cx = Math.floor(q.x / C), cy = Math.floor(q.y / C); return x0 < (cx + R + 1) * C && x1 > (cx - R) * C && y0 < (cy + R + 1) * C && y1 > (cy - R) * C; });
    if (near || st.node === here) memo.set(st.node, w.time);
  }
  for (const [node, t] of [...memo]) {
    // (its ground has left the map altogether, or the grace is over, or the clock was set back: no longer in sight)
    if (t > w.time || w.time - t > CONTINENT.sightGrace || !l.stands.some((s) => s.node === node)) { memo.delete(node); continue; }
    if (node !== here) out.push(node);
  }
  return out;
}
/** Is the party in sight of this place? */
export const inSight = (w: World, node: number): boolean => sightOf(w).includes(node);
