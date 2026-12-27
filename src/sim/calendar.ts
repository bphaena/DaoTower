// WHAT TIME DOES (Phase 1 of the overworld). The clock itself is src/sim/clock.ts, the lowest layer, and knows
// nothing of what a season brings. This file sits above every layer of the overworld and conducts them: it moves
// the clock, and when a season turns it calls each layer's own rules in order, from the lowest up (the owner's
// standing rule A5). Every way time passes goes through `passTime`: the clock running by itself each step, a road
// travelled on the world map, a rest, and the inspector's "step a season / a year / ten years".
//
// THE RULES OF THE WORLD RUN EVERY SEASON, not once a year (Fable's pick, from the owner's pace of archive N114: at
// 90 seconds a day a year is an hour and a half of walking, and a world that only moved once a year would look
// frozen for a whole evening of play).

import { dateOf, daysIn, passDays, seasonCount } from './clock';
import { restockShop } from './core';
import { stepRoads } from './parties';
import { tickSeason } from './seasons';
import { stockPlace } from './shops';
import { Rng } from './rng';
import type { World } from './types';

/** A season has turned: what that brings, lowest layer first. */
function turnSeason(w: World): void {
  const d = dateOf(w.overworld.day), newYear = d.season === 0;
  w.run.year = d.year; // (a life's records and screens read the year here)
  tickSeason(w.overworld); // the rules of settlements and factions (src/sim/settlements.ts), before anything that reads them
  // the shop has new stock each season, rolled with dice of the season's own: a season can turn in the middle of a
  // fight, and the fight's dice must fall as they would have
  restockShop(w, new Rng((((w.run.seed ^ 0x5a17) + seasonCount(w.overworld.day) * 0x9e3779b1) >>> 0) || 1));
  stockPlace(w); // (and so has the shop of the town you stand in: src/sim/shops.ts)
  w.events.push({ type: 'calendar', year: d.year, season: d.season, newYear });
}

/** Let this many days go by, with everything they bring. */
export function passTime(w: World, days: number): void {
  passDays(w, days, turnSeason);
  stepRoads(w.overworld, w.overworld.day); // (everything on the roads moves on to this moment: src/sim/parties.ts. A season's turn has already brought home what was due before it)
}
/**
 * THE INSPECTOR'S STEP (the owner's standing rule B2: "step 1 year or 10"): the world moves on this many days at
 * once, by the same rules as when the days are lived (`passTime`). Called from the pause screen, where the game
 * stands still. Never in the test room, which is in no world. Of the seasons that turned only the last is told on
 * the screen (forty banners for ten years would say nothing).
 */
export function stepWorld(w: World, days: number): void {
  if (w.test || w.loc.kind === 'test' || w.status !== 'playing' || !(days > 0)) return;
  const told = w.events.length;
  passTime(w, days);
  let last = -1;
  for (let i = w.events.length - 1; i >= told; i--) if (w.events[i].type === 'calendar') { if (last < 0) last = i; else w.events.splice(i, 1); }
  if (w.floor.def.kind !== 'fight') w.events.push({ type: 'save' }); // (nothing is saved part way through a tower floor)
}
/** One step of the game: the clock runs by itself (src/sim/clock.ts says when it stands still, and how fast it goes where). */
export function stepClock(w: World, dt: number): void {
  const days = daysIn(w, dt);
  if (days > 0) passTime(w, days);
}
