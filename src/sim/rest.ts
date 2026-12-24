// REST (Phase 1 of the overworld, piece 4): beds. Sleeping in a bed (your own, in your house; an inn's, in a town or
// a city) mends everybody, lets the night go by, and makes that bed the one you wake in after a death
// (the owner, archive N124: "the spawn point is the last bed slept in"). Where a life sleeps is kept with the life
// (`Run.bed`, a place of the world; none: its home).

import { passTime } from './calendar';
import { healPlayer } from './core';
import { settlementAt } from './overworld';
import { restStrain } from './strain';
import type { World } from './types';

/** The place of the bed this life wakes in: the last one slept in, as long as it still stands; else the home's. */
export function bedOf(w: World): number {
  const o = w.overworld, at = w.run.bed;
  if (at === undefined || at === o.home || !o.nodes[at]) return o.home;
  // THE OWNER'S GUARD (archive N126): an inn that is gone (its settlement abandoned or overrun, or shrunk below a
  // town, so that it keeps no inn) is no bed to wake in: "fall back safely to my home bed"
  const s = settlementAt(o, at);
  return s && s.tier >= 3 ? at : o.home;
}

/** Whether the place the party stands in has a bed to sleep in for it: an inn (a town's or a city's). */
export const innHere = (w: World): boolean => w.loc.kind === 'overworld' && w.floor.props.some((q) => q.kind === 'inn');

/** How long the night is from now: until the next morning (a day begins in the morning). Never less than a quarter of a day. */
export function nightLeft(w: World): number {
  const left = Math.ceil(w.overworld.day + 1e-9) - w.overworld.day;
  return left < 0.25 ? left + 1 : left;
}

/**
 * Sleep in the bed where the party is: an inn's, or the one in your house. Everybody is mended, the night goes by
 * (the world lives it), and this is the bed you wake in from now on.
 */
export function sleep(w: World): boolean {
  const at = w.loc.kind === 'house' ? w.overworld.home : innHere(w) && w.loc.kind === 'overworld' ? w.loc.nodeId : -1;
  if (at < 0 || w.status !== 'playing') return false;
  passTime(w, nightLeft(w));
  for (const p of w.players) { if (p.dead) continue; healPlayer(p, p.maxHp); restStrain(p); }
  w.run.bed = at;
  return true;
}
