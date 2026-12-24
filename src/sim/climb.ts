// THE TOWER FEEDS THE MARKETS (Phase 2 of the overworld, piece 3; the plan is docs/OVERWORLD_PHASE2.md). The numbers:
// CLIMB in src/data/economy.ts.
//
// THE OWNER'S DECISION (2026-12-24, archive N129, decision 2): "Floor 1 gear is the ceiling of common overworld market
// loot initially; as the player clears deeper Lands in the Tower, higher-tier loot and ingredients gradually enter
// that world's markets (persisting on `World.overworld` across lives). Leave off-screen NPC Tower climbers for Phase 4."
//
// THE WORLD REMEMBERS THE CLIMB: `Overworld.climb` holds, for each step of the climb (the first land of this world,
// the second, ...), the day its ruler first fell, to anyone of the party, in any life. It is kept with the world
// (rule A2), so a new life in a world its predecessor climbed starts with that world's markets. A world's lands
// stand in an order of its own, decided by its seed: so a step is the same land in every life lived there.
//
// THE NEWS TRAVELS: a capital hears of a cleared land at once, a city a season later, a town two, and anywhere else
// (your home, a village) three (`landsHeard`). What a place has heard of decides
//   - the best tier its shop sells and how lucky its shelves are (src/sim/core.ts, `rollStock`),
//   - the level of its blacksmith (src/sim/smithing.ts, `keeperLevel`),
//   - how deep its market's purse is (src/sim/market.ts, `purseOf`),
//   - which materials and fruit of the Tower are on its market's board (`towerWares`).
// This file sits in the layer of settlements and economy (rule A5): it reads the graph and the clock, and nothing of
// people, floors or screens.

import { CLIMB } from '../data/economy';
import { SEGMENTS } from '../data/floors';
import { CLOCK } from '../data/overworld';
import { RARITY_MAX } from '../data/rarities';
import { FLOOR_RESOURCE, LAND_FRUIT } from '../data/resources';
import type { Overworld, Settlement } from './overworld';

/** The days on which this world's lands were cleared, by step of the climb (a step not yet cleared has none). */
export const climbOf = (o: Overworld): number[] => o.climb ?? [];
/** How many lands of the Tower have been cleared in this world, by anyone of the party, in any life. */
export const landsCleared = (o: Overworld): number => climbOf(o).filter((d) => typeof d === 'number').length;

/**
 * A land's ruler has fallen: the world writes down the day, the first time. `step`: how far up the climb the land
 * stands (0 = the first land of this world). Returns whether it was news.
 */
export function noteClimb(o: Overworld, step: number): boolean {
  if (!Number.isInteger(step) || step < 0 || step >= SEGMENTS.length) return false;
  const climb = (o.climb ??= []);
  if (typeof climb[step] === 'number') return false;
  for (let i = 0; i <= step; i++) if (typeof climb[i] !== 'number') climb[i] = o.day; // (a land cannot be reached before the ones below it: they are cleared too)
  return true;
}

/** Is this settlement the capital of a kingdom that stands? */
const isCapital = (o: Overworld, s: Settlement): boolean => o.factions[s.faction]?.kind === 'kingdom' && o.factions[s.faction].capital === s.id;
/** How a place counts for the news of the climb, and for what comes down from the Tower. */
export const reachOf = (o: Overworld, s: Settlement): keyof typeof CLIMB.seasons => (isCapital(o, s) ? 'capital' : s.tier >= 4 ? 'city' : s.tier >= 3 ? 'town' : 'other');
/** How many seasons the news of a cleared land takes to reach this place. */
export const newsSeasons = (o: Overworld, s: Settlement): number => CLIMB.seasons[reachOf(o, s)];

/**
 * HOW MANY CLEARED LANDS THIS PLACE HAS HEARD OF (the plan's `marketTier`): each land counts from the day its news
 * arrived. With no settlement (the wilds, the Tower's foot): none.
 */
export function landsHeard(o: Overworld, s: Settlement | null | undefined): number {
  if (!s) return 0;
  const wait = newsSeasons(o, s) * CLOCK.seasonDays;
  return climbOf(o).filter((d) => typeof d === 'number' && o.day - d >= wait - 1e-9).length;
}
/** The day the news of the next land this place has not heard of yet arrives, or null when it has heard of every land cleared. */
export function newsDue(o: Overworld, s: Settlement): number | null {
  const wait = newsSeasons(o, s) * CLOCK.seasonDays;
  const due = climbOf(o).filter((d) => typeof d === 'number' && o.day - d < wait - 1e-9).map((d) => d + wait);
  return due.length ? Math.min(...due) : null;
}

/** The best tier a shop of this place sells: what the Tower's first floor drops, and a tier more for each land heard of. */
export const shopCapOf = (o: Overworld, s: Settlement | null | undefined): number => Math.min(RARITY_MAX, CLIMB.shopCap + landsHeard(o, s));

/** One thing of the Tower on a market's board: what it is, the step of the climb its land stands at, and how many the market has of it in a season. */
export interface TowerWare { id: string; step: number; stock: number; fruit: boolean }
/**
 * WHAT HAS COME DOWN FROM THE TOWER to this market: for each land the place has heard was cleared, that land's
 * materials (the thing found only on each of its floors) and its fruit, a few of each a season. `order`: the order
 * this world's lands stand in (`Run.order`).
 */
export function towerWares(o: Overworld, s: Settlement, order: number[]): TowerWare[] {
  const heard = landsHeard(o, s), stock = CLIMB.stock[reachOf(o, s)], out: TowerWare[] = [];
  for (let step = 0; step < heard && step < order.length; step++) {
    const seg = SEGMENTS[order[step]];
    if (!seg) continue;
    for (const f of seg.floors) { const id = FLOOR_RESOURCE[f.tileset]; if (id && !f.final && !out.some((x) => x.id === id)) out.push({ id, step, stock, fruit: false }); }
    const fruit = LAND_FRUIT[seg.theme];
    if (fruit) out.push({ id: fruit, step, stock, fruit: true });
  }
  return out;
}

/** A world's climb out of a save: days that are numbers, one for each step, none after a gap. */
export function cleanClimb(raw: unknown, day: number): number[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const out: number[] = [];
  for (const d of raw.slice(0, SEGMENTS.length)) {
    if (typeof d !== 'number' || !Number.isFinite(d) || d < 0) break;
    out.push(Math.min(d, day));
  }
  return out.length ? out : undefined;
}
