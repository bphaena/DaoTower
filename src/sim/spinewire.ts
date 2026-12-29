// THE SPINE, WIRED INTO THE CORE'S SUMS (Reset Pass 1, piece 1B). src/sim/spine.ts says what a rung weighs; the core's
// two damage sums and its guardian rooms ask through the RUNGS hooks (src/sim/core.ts), which this file fills. It is
// its own file because the core's files stand below the people's rules, and those read src/sim/spine.ts.

import { ENEMIES } from '../data/enemies';
import { SPINE } from '../data/spine';
import { RUNGS, nearestPlayer } from './core';
import { aboveBy, partyRung, pressure, sealFloor, spineOn } from './spine';
import type { Enemy, Player, World } from './types';

/**
 * HIS GUARD (a spearman of the watch, `guard` in his row's numbers): while he walks at you with his spear levelled,
 * not winding up, not lunging, not reeling, your blow is worth that share. While he strikes and while he reels it is
 * whole (bait the lunge, then hit); and so is the blow of anyone he is not walking at (a friend at his flank).
 */
export function guardShare(w: World, e: Enemy, by: Player): number {
  const g = ENEMIES[e.type]?.ai.guard;
  if (!g || e.state !== 'chase' || e.stunT > 0) return 1;
  return nearestPlayer(w, e.x, e.y) === by ? g : 1;
}

/** The first blow on one who stands above the party says what it is worth (once a body). */
function tellAbove(w: World, e: Enemy): void {
  const up = aboveBy(w, e);
  if (!up || e.told) return;
  e.told = true;
  const row = pressure(partyRung(w), e.rung!);
  // (two short lines: the notice lane holds about seventy letters a line, and two lines at once; it stacks upwards, so the line read second is sent first)
  w.events.push(
    { type: 'notice', text: `Your blows are worth ${Math.round(row.yours * 100)} in 100 on him; his land ${row.his} times as hard.`, color: 0xff6a5a },
    { type: 'notice', text: `He stands ${up === 1 ? 'a floor' : `${up} floors`} of the Tower above you: clear ${up === 1 ? 'it' : 'them'} to stand level.`, color: 0xff6a5a },
  );
}

RUNGS.dealt = (w, e, by) => {
  if (e.rung === undefined || !spineOn(w)) return 1;
  tellAbove(w, e);
  return pressure(partyRung(w), e.rung).yours * guardShare(w, e, by);
};
RUNGS.taken = (w, _p, from) => (from.rung === undefined || !spineOn(w) ? 1 : pressure(partyRung(w), from.rung).his);
RUNGS.above = (w, e) => aboveBy(w, e) > 0;
RUNGS.sealed = (w) => { if (sealFloor(w)) w.events.push({ type: 'notice', text: `You stand on rung ${partyRung(w)} of the Tower's ${SPINE.top}: its people are your peers now.`, color: 0xffd24a }); };
