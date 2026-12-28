// THE WORLD'S CLOCK, and the home of a world's lasting state (Phase 1 of the overworld, piece 1). This is the lowest
// layer of the overworld (the owner's standing rule A5: world graph and clock, then settlements and economy, then
// events, then people, then screens; a layer only ever looks down). Nothing in here knows what a season DOES: what
// happens when one turns is in src/sim/calendar.ts, which sits above every layer.
//
// THE CLOCK (owner, 2026-12-23, archive N104 and N114). A count of days, with a fraction, since the first day of
// year 1. It runs by itself: a day lasts CLOCK.daySeconds.overworld real seconds in the overworld and twice that in
// the tower ("half speed in the tower"). It stands still
//   - whenever a menu is open ("Pause the clock whenever ANY menu is open (`p.menu !== null`)"): with more than one
//     player, while every one of them has a menu open (Fable's pick: one player reading a shop must not freeze the
//     world for another);
//   - while the game is paused (the rules are not stepped at all then);
//   - in the test room and in the Heavenly Realm, which are outside the world.
// Felling a land's ruler no longer moves the year ("let the clock alone move time", N114).
//
// Where the world's lasting state lives, and how it outlives a life: src/sim/worlds.ts. Its shape: src/sim/overworld.ts.

import { CLOCK, YEAR_DAYS } from '../data/overworld';
import type { World } from './types';

// ------------------------------------------------------------------ dates
export interface WorldDate { year: number; season: number; day: number } // season: 0 to 3; day: of the season, from 1
/** The first day of this year (year 1 is where the count starts). */
export const dayOfYear = (year: number): number => (Math.max(1, Math.floor(year)) - 1) * YEAR_DAYS;
/** How many whole seasons have gone by since the count began. */
export const seasonCount = (day: number): number => Math.floor(Math.max(0, day) / CLOCK.seasonDays + 1e-9);
/**
 * The first moment of the season after this day. Counted WITHOUT the hair of tolerance `seasonCount` allows: a clock
 * that is lived adds up small steps and can stand a hair under a season's edge (9014.999999999996), and with the
 * tolerance that day already counted as the new season, whose turn was then never called: a whole season of the
 * world's rules was skipped (found 2026-12-23 by the test that a lived year equals a stepped one).
 */
export const nextSeason = (day: number): number => (Math.floor(Math.max(0, day) / CLOCK.seasonDays) + 1) * CLOCK.seasonDays;
/** The date of a day of the count. */
export function dateOf(day: number): WorldDate {
  const d = Math.floor(Math.max(0, day) + 1e-9), inYear = d % YEAR_DAYS;
  return { year: 1 + Math.floor(d / YEAR_DAYS), season: Math.floor(inYear / CLOCK.seasonDays), day: (inYear % CLOCK.seasonDays) + 1 };
}
/** "Day 4 of Spring, Year 212". */
export const dateWords = (day: number): string => { const d = dateOf(day); return `Day ${d.day} of ${CLOCK.seasons[d.season]}, Year ${d.year}`; };
/** "Spring, Year 212". */
export const seasonWords = (day: number): string => { const d = dateOf(day); return `${CLOCK.seasons[d.season]}, Year ${d.year}`; };
/** The date where this world stands. */
export const today = (w: World): WorldDate => dateOf(w.overworld.day);

// ------------------------------------------------------------------ the clock running
/** How many real seconds a day lasts where the party is. */
export const daySeconds = (w: World): number => (w.loc.kind === 'tower' ? CLOCK.daySeconds.tower : CLOCK.daySeconds.overworld);
/** Is the clock running? Not outside the world (the test room, the Heavenly Realm), not once the journey is lost, and not while every player has a menu open. */
export function clockRuns(w: World): boolean {
  if (w.test && w.testPeople && w.overworld.cast?.held && w.status === 'playing') return true; // (a scene of the test room in a cell: its days are served as in a life)
  if (w.test || w.loc.kind === 'test' || w.loc.kind === 'heaven' || w.status !== 'playing') return false;
  return w.players.length === 0 || w.players.some((p) => p.menu === null || p.menu.kind === 'held'); // (one who is held serves his days: src/sim/defeat.ts)
}
/** How many days go by in `dt` real seconds, here and now (0 while the clock stands still). */
export const daysIn = (w: World, dt: number): number => (clockRuns(w) ? (dt * Math.max(0, w.cheats.time)) / daySeconds(w) : 0);
/**
 * Move the clock on by this many days. Every time it passes into a new season `turn` is called, with the clock
 * standing on the first moment of that season: so nothing a season does is skipped, however long the jump (a road
 * of twenty days, a rest, the inspector's ten years).
 */
export function passDays(w: World, days: number, turn: (w: World) => void): void {
  const o = w.overworld;
  let left = Number.isFinite(days) ? Math.max(0, days) : 0;
  while (left > 1e-12) {
    const edge = nextSeason(o.day); // the first moment of the next season
    if (o.day + left < edge) { o.day += left; return; }
    left -= edge - o.day; o.day = edge;
    turn(w);
  }
}

