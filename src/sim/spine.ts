// THE TOWER-FLOOR POWER SPINE (Reset Pass 1, piece 1B: docs/ACT1_RESET_PLAN.md, 5.1; the owner, archive N153: "You
// start WEAK (town guards wreck a fresh mortal). Clearing Tower Floor 1 makes you the strongest fighter in your
// starting village, and every Tower floor after that unlocks the next overworld NPC tier."). Its numbers: SPINE in
// src/data/spine.ts.
//
// - A RUNG IS A FLOOR OF THE TOWER. THE PARTY'S RUNG is the floors this life has cleared (`Run.seals`: raised by
//   `sealFloor` when a floor's guardian falls; a life from before the spine is given its rung on load, `sealsOf`).
// - EVERY ONE OF THE WORLD'S PEOPLE STANDS ON A RUNG (`Enemy.rung`, given by whoever stands him up: src/sim/martial.ts
//   for a place's people, src/sim/muster.ts for the roads'). A body with none is a beast or of the Tower.
// - BETWEEN PEOPLE A RUNG WEIGHS (`pressure`): your blow on one above you is worth a share, his on you is worth more,
//   and a parry only takes the edge off it. Never against beasts, never inside the Tower. The core's sums ask through
//   the RUNGS hooks, which src/sim/spinewire.ts fills (this file imports nothing of the core: the people's rules,
//   which the core's files stand on, read the might of a place here).
// - IT IS ALWAYS TOLD: the name over a drawn body is red when he stands above you (src/game/tags.ts), the first glance
//   says so (src/sim/glance.ts), and the first blow on him tells what it is worth (src/sim/spinewire.ts).

import { SEGMENTS } from '../data/floors';
import { PLACE_MIGHT, SPINE } from '../data/spine';
import { type Overworld, type Settlement, settlementAt } from './overworld';
import type { Enemy, Run, World } from './types';

const hold = (n: number): number => Math.max(0, Math.min(SPINE.top, Math.round(n)));

/** The rung a might stands on (might is out of the Tower's hundred). */
export const rungOf = (might: number): number => hold((might * SPINE.top) / SPINE.might);
/** The least might that stands on this rung (what a body of the rung is told to be worth). */
export const mightOf = (rung: number): number => Math.ceil(((hold(rung) - 0.5) * SPINE.might) / SPINE.top);

/** The floors a life has cleared, counted from what it remembers of its climb: for a life from before the spine. */
export function sealsOf(run: Run): number {
  let n = 0;
  for (let i = 0; i < run.segmentsCleared && i < run.order.length; i++) n += SEGMENTS[run.order[i]]?.floors.length ?? 0;
  if (run.reach && run.reach.segment === run.segmentsCleared) n += Math.max(0, run.reach.floor);
  return hold(n);
}
/** The rung the party stands on: the floors of the Tower this life has cleared. */
export const partyRung = (w: World): number => hold(w.run.seals ?? 0);
/** A floor of the Tower is cleared (its guardian has fallen): the life stands a rung higher, if this is its highest yet. True if it rose. */
export function sealFloor(w: World): boolean {
  if (w.loc.kind !== 'tower') return false;
  let n = w.loc.floor + 1;
  for (let i = 0; i < w.loc.segment && i < w.run.order.length; i++) n += SEGMENTS[w.run.order[i]]?.floors.length ?? 0;
  if (hold(n) <= partyRung(w)) return false;
  w.run.seals = hold(n);
  return true;
}

/** Where a rung weighs: anywhere but inside the Tower and the Heavenly Realm. */
export const spineOn = (w: World): boolean => w.loc.kind !== 'tower' && w.loc.kind !== 'heaven';

/** What a rung weighs between two: `yours` is what your blow on him is worth, `his` what his is on you. */
export function pressure(mine: number, his: number): { yours: number; his: number } {
  const d = hold(his) - hold(mine);
  if (d === 0) return { yours: 1, his: 1 };
  return (d > 0 ? SPINE.above : SPINE.below)[Math.min(Math.abs(d), SPINE.above.length) - 1];
}
/** How far above the party this body stands (0: level, or below, or no rung weighs on him here). */
export const aboveBy = (w: World, e: Enemy): number => (e.rung === undefined || !spineOn(w) ? 0 : Math.max(0, hold(e.rung) - partyRung(w)));
/** ...and how far below it (0: level, or above, or no rung). */
export const belowBy = (w: World, e: Enemy): number => (e.rung === undefined || !spineOn(w) ? 0 : Math.max(0, partyRung(w) - hold(e.rung)));

/**
 * The rung the people of a party of the roads stand on, by what they are (SPINE.party), or undefined: no rung weighs
 * on them (a host: its day is the siege's; a scene of the test room: it is fought at the level it was asked for).
 */
export function roadRung(w: World, p: { kind: string; host?: unknown }): number | undefined {
  if (p.host || (w.test && !w.testPeople)) return undefined;
  return (SPINE.party as Record<string, number | undefined>)[p.kind];
}

// ------------------------------------------------------------------ might, by the size of the place
/** The row of PLACE_MIGHT a settlement reads: its tier's, or a capital's. */
const tierOf = (s: Settlement): number => Math.max(0, Math.min(PLACE_MIGHT.civil.length - 1, s.tier - 1));
const isCapital = (o: Overworld, s: Settlement): boolean => o.factions[s.faction]?.capital === s.id;

/** The rung a place's watch stands on. */
export const watchRung = (o: Overworld, s: Settlement): number => (isCapital(o, s) ? SPINE.watchCapital : SPINE.watch[Math.max(0, Math.min(SPINE.watch.length - 1, s.tier))]);

/**
 * THE MIGHT A HOLDER OF A PLACE'S POST HAS, by the size of the place (from, to), or null: this post's might is not
 * the place's to say (a ruler, a prodigy, a school's own). `base`: the post's own row, for the civil posts.
 */
export function mightAt(o: Overworld, k: string, node: number, base: [number, number]): [number, number] | null {
  const s = settlementAt(o, node);
  if (!s) return null;
  const t = tierOf(s), cap = isCapital(o, s);
  if (k === 'captain') return cap ? PLACE_MIGHT.captainCapital : PLACE_MIGHT.captain[t];
  if (k === 'head') return cap ? PLACE_MIGHT.headCapital : PLACE_MIGHT.head[t];
  const most = cap ? PLACE_MIGHT.civilCapital : PLACE_MIGHT.civil[t];
  return [Math.min(base[0], most), Math.min(base[1], most)];
}
/** A school's hall in a village or smaller is a VILLAGE HALL: what its master and its first disciple are worth, or null (a hall of a town and up, a dojo, a sect: as built). */
export function hallMight(o: Overworld, node: number, k: 'master' | 'disciple'): [number, number] | null {
  const s = settlementAt(o, node);
  return s && s.tier <= PLACE_MIGHT.hall.tier && !isCapital(o, s) ? PLACE_MIGHT.hall[k] : null;
}
