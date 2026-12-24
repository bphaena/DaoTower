// TRAVEL (Phase 1 of the overworld, piece 4): the ways from one place of the world to another.
//
// THE WAYSTONE (the owner, archive N124: "Waystone is good for testing"): a temporary stone in your home that leads
// straight to the Tower's place in the middle of the map, and one there that leads back. Both ways, and no time
// passes (Fable's picks, approved by the owner at N126): it is a testing aid, and the Tower is also reached by road.

import { towerOf } from './overworld';
import type { World } from './types';
import { enterPlace } from './world';

/** Where the waystone of the place the party stands in leads: from your home to the Tower, from the Tower home. None elsewhere. */
export function waystoneTo(w: World): number | null {
  if (w.loc.kind !== 'overworld') return null;
  const o = w.overworld, t = towerOf(o);
  if (t < 0) return null;
  return w.loc.nodeId === o.home ? t : w.loc.nodeId === t ? o.home : null;
}

/** Step through the waystone: the party stands at the stone on the other side. No time passes. */
export function useWaystone(w: World): boolean {
  const to = waystoneTo(w);
  if (to === null) return false;
  enterPlace(w, to, 'waystone');
  return true;
}
