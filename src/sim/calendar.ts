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
import { hostAlert, hostDay, ownCampAt, settleLeft, standIn } from './battle';
import { sightOf } from './sight';
import { settlementAt } from './overworld';
import { endOf, stepRoads } from './parties';
import { tickSeason } from './seasons';
import { handsSeason } from './hire';
import { stockPlace } from './shops';
import { Rng } from './rng';
import type { World } from './types';
import { wikiLife } from './wiki';

/** A season has turned: what that brings, lowest layer first. */
function turnSeason(w: World): void {
  const d = dateOf(w.overworld.day), newYear = d.season === 0;
  w.run.year = d.year; // (a life's records and screens read the year here)
  tickSeason(w.overworld); // the rules of settlements and factions (src/sim/settlements.ts), before anything that reads them
  // the shop has new stock each season, rolled with dice of the season's own: a season can turn in the middle of a
  // fight, and the fight's dice must fall as they would have
  handsSeason(w); // (the party's household, a layer above the people: wages, loyalty, what a steward gathered. src/sim/hire.ts)
  restockShop(w, new Rng((((w.run.seed ^ 0x5a17) + seasonCount(w.overworld.day) * 0x9e3779b1) >>> 0) || 1));
  stockPlace(w); // (and so has the shop of the town you stand in: src/sim/shops.ts)
  w.events.push({ type: 'calendar', year: d.year, season: d.season, newYear });
}

/** Where the party of players stands, for the world's rules: the place it is in (its own house is in its home); -1 in the Tower, on a road, in the test room. */
export const standing = (w: World): number => (w.test ? -1 : w.loc.kind === 'overworld' ? w.loc.nodeId : w.loc.kind === 'house' ? w.overworld.home : w.loc.kind === 'room' ? w.loc.node : -1);
const num = (n: number): string => (Math.round(n * 10) / 10).toString();
/** Days as the red line of a host counts them (`hostLine` in src/sim/battle.ts): whole, and never none. */
const whole = (days: number): string => { const d = Math.max(1, Math.ceil(days)); return `${d} day${d === 1 ? '' : 's'}`; };
/** A host on its way to a place of the party's is told on the day it sets out and on its last day, wherever the party is (rule C: in the world's words, as a line). */
function hostNews(w: World, day0: number): void {
  const o = w.overworld, a = hostAlert(o);
  if (!a || w.test) return;
  const at = endOf(o, a.p), crossed = (d: number): boolean => day0 < d && o.day >= d;
  wikiLife(w, 'host'); // (a host marches on a place of the party's: its page of the wiki is listed)
  if (crossed(at - 1) && at > o.day) w.events.push({ type: 'notice', text: `The host of ${a.by} reaches ${a.name} tomorrow.`, color: 0xff6a5a });
  else if (crossed(a.p.left) && at > o.day) w.events.push({ type: 'notice', text: `A host has set out from ${a.by} for ${a.name}: it is there in ${whole(at - o.day)}.`, color: 0xff6a5a });
}
/**
 * Let this many days go by, with everything they bring. `to`: where the party will stand when they are over (a walk
 * or a ride that ends there); -1 for nowhere (the middle of a walk); not given, the party stays where it stands.
 *
 * A REST NEVER SLEEPS PAST A HOST (the owner's guard, archive N142: "resting MUST stop cleanly on the day the host
 * reaches the gate so the player wakes up for their own battle"). Every way the clock moves comes through here: the
 * clock running by itself, a bed, a rest, a wait beside a road, a walk, a ride, the day a death costs, the
 * inspector's step. If a host reaches the gate of a place the party is IN SIGHT OF (src/sim/sight.ts: the place it
 * stands in, and on the land any place whose ground is pictured round it; or the place it arrives in) within these days,
 * THE CLOCK STOPS ON THAT DAY: the rest of the days are not lived, the host waits at the gate (`Settlement.siege`),
 * and the battle is fought (src/sim/siege.ts). True: the days were cut short by a host.
 */
/** What must be done before the party walks away from where it stands (filled by src/sim/siege.ts: a battle being fought is settled first). */
export const LEAVING: { battle?: (w: World) => void } = {};
export function passTime(w: World, days: number, to?: number, again = 0): boolean {
  // (the party walks out of a battle being fought, by a road, a carriage or a waystone: the battle is settled FIRST, with
  // what still stood of the host. Else the weights below would settle the host whole, as if nobody had fought it)
  if (w.battle && to !== undefined && to !== w.battle.node) LEAVING.battle?.(w);
  const o = w.overworld, day0 = o.day;
  // (the places a host would be seen at: where the party stands and what it is in sight of; a walk or a ride, where it ends)
  const seen: number[] = to !== undefined ? (to >= 0 ? [to] : []) : w.test ? [] : sightOf(w);
  let stop: number | null = null;
  if (days > 0) for (const n of seen) { const d = hostDay(o, n, o.day, o.day + days); if (d !== null && (stop === null || d < stop)) stop = d; }
  standIn(o, to === undefined || stop !== null ? seen : []);
  if (!w.test) settleLeft(o); // (the party has walked away from a host at a gate: the weights settle it now. src/sim/battle.ts)
  passDays(w, stop !== null ? stop - o.day : days, turnSeason);
  if (stop !== null && o.day < stop) o.day = stop; // (the sum of two days may fall a hair short of the day itself)
  stepRoads(o, o.day); // (everything on the roads moves on to this moment: src/sim/parties.ts. A season's turn has already brought home what was due before it)
  hostNews(w, day0);
  // (the party's own camp can be stormed too: src/sim/outlaw.ts)
  const hit = stop === null ? undefined : seen.find((n) => !!settlementAt(o, n)?.siege || !!ownCampAt(o, n)?.siege), cut = hit !== undefined;
  // (the host that was due turned for home, its reason gone: the rest of the days are lived after all)
  if (stop !== null && !cut && again < 4 && day0 + days - o.day > 1e-6) return passTime(w, day0 + days - o.day, to, again + 1);
  if (hit !== undefined) w.events.push({ type: 'notice', text: settlementAt(o, hit)?.siege ? `A HOST IS AT THE GATES OF ${settlementAt(o, hit)!.name.toUpperCase()}.` : `SOLDIERS ARE AT ${(ownCampAt(o, hit)?.name ?? 'your camp').toUpperCase()}.`, color: 0xff4a3a });
  return cut;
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
