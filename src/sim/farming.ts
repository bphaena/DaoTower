// FARMING, COOKING AND A HOUSE THAT DOES SOMETHING (Phase 2 of the overworld, piece 4; docs/OVERWORLD_PHASE2.md).
// The numbers are FARM, CROPS and KITCHEN in src/data/farming.ts.
//
// A PLOT IS KEPT WITH THE WORLD (standing rule A2: nothing lasting on a `Floor`): `Overworld.fields`, by place and
// plot, holds what is planted and the day it was planted, and nothing else. How far it has grown, whether it is
// ripe, whether winter took it and what it gives are all worked out from the days gone by when somebody looks.
// Nothing ticks while you are away. The plots on a place's map are pictures of this (src/sim/nodes.ts).
//
// THE WORLD'S WEATHER IS YOUR WEATHER: a harvest is multiplied by how rich the place's ground is in food, by the
// season's luck, and by a year of drought or a blight on the fields if the world has one there (the same facts the
// settlements' own harvests follow: src/sim/settlements.ts). What still stands in a yard when winter comes is lost.
//
// Also here, because they are the same small household: the meat a beast leaves, an inn's kitchen, the larder, and
// how much a weapon rack adds to your Storage. The bed's rules are src/sim/rest.ts.

import { TOWN } from '../data/balance';
import { CROPS, FARM, KITCHEN } from '../data/farming';
import { FURNITURE } from '../data/house';
import { CLOCK, RULES, WILDS, YEAR_DAYS } from '../data/overworld';
import { RECIPES, USES, type RecipeDef } from '../data/recipes';
import { dateOf } from './clock';
import { newId } from './core';
import { addToPack, packCount, takeFromPack, type Pack } from './inventory';
import { serviceMult } from './market';
import { settlementAt, type Overworld, type Plot } from './overworld';
import { Rng } from './rng';
import { blighted, droughtYear } from './settlements';
import type { Enemy, Player, Run, World } from './types';

// ------------------------------------------------------------------ plots
/** Which plot of a place: one of the yard's, by its number, or the one indoors (a planter in the house). */
export type PlotId = number | 'in';
export type { Plot };
export const plotKey = (node: number, i: PlotId): string => `${node}:${i}`;
export const plotOf = (o: Overworld, node: number, i: PlotId): Plot | undefined => o.fields?.[plotKey(node, i)];

/** The first day of the first winter after `day` (a day in winter: the winter after that one). */
export function winterAfter(day: number): number {
  const start = Math.floor(day / YEAR_DAYS) * YEAR_DAYS + FARM.winter * CLOCK.seasonDays;
  return day < start ? start : start + YEAR_DAYS;
}

export type PlotState = 'empty' | 'growing' | 'ripe' | 'lost';
/** A plot as it stands today: `ripe` is the day it is (or was) ripe, `lost` the day winter takes it (never, indoors), `part` how far it has grown (0 to 1). */
export interface PlotView { state: PlotState; crop?: string; ripe?: number; lost?: number; part?: number }
export function plotView(o: Overworld, node: number, i: PlotId): PlotView {
  const pl = plotOf(o, node, i), def = pl ? CROPS[pl.crop] : undefined;
  if (!pl || !def) return { state: 'empty' };
  const ripe = pl.day + def.days, lost = i === 'in' ? Infinity : winterAfter(pl.day);
  const part = Math.max(0, Math.min(1, (o.day - pl.day) / def.days));
  if (o.day >= lost) return { state: 'lost', crop: pl.crop, ripe, lost, part };
  return { state: o.day >= ripe ? 'ripe' : 'growing', crop: pl.crop, ripe, lost, part };
}
/** The picture a plot shows (a plot's prop carries it as its `look`). */
export function plotLook(o: Overworld, node: number, i: PlotId): string {
  const v = plotView(o, node, i);
  return v.state === 'empty' ? 'empty' : v.state === 'lost' ? 'lost' : v.state === 'ripe' ? `ripe_${v.crop}` : (v.part ?? 0) < 0.5 ? 'sown' : 'grow';
}

/** Why this crop cannot go into this plot now, in a few words; '' when it can. */
export function plantBlock(o: Overworld, p: Player, node: number, i: PlotId, crop: string): string {
  const def = CROPS[crop];
  if (!def) return 'no such crop';
  if (plotOf(o, node, i)) return 'something grows here';
  if (i !== 'in' && !def.plant.includes(dateOf(o.day).season)) return 'the wrong season';
  if (packCount(p, crop) < 1) return 'none to plant';
  return '';
}
/** Would this crop, planted outdoors today, be ripe before winter takes it? (The plot's screen warns when not.) */
export const ripeInTime = (o: Overworld, i: PlotId, crop: string): boolean => i === 'in' || !CROPS[crop] || o.day + CROPS[crop].days < winterAfter(o.day);

/** A crop goes into an empty plot, whoever's hand plants it (a hired farmhand's: src/sim/hire.ts). False: something grows there, or it is the wrong season. */
export function sow(o: Overworld, node: number, i: PlotId, crop: string): boolean {
  const def = CROPS[crop];
  if (!def || plotOf(o, node, i) || (i !== 'in' && !def.plant.includes(dateOf(o.day).season))) return false;
  (o.fields ??= {})[plotKey(node, i)] = { crop, day: o.day };
  return true;
}
/** A ripe plot is cut, or what winter took is cleared away, whoever's hand does it. What it gave (nothing of a lost crop), or null: nothing to cut. */
export function reap(o: Overworld, node: number, i: PlotId): { crop: string; n: number } | null {
  const v = plotView(o, node, i);
  if ((v.state !== 'ripe' && v.state !== 'lost') || !v.crop) return null;
  const n = v.state === 'ripe' ? yieldOf(o, node, i) : 0;
  clearPlot(o, node, i);
  return { crop: v.crop, n };
}
/** Plant one handful of a crop from this player's pack. */
export function plant(w: World, p: Player, node: number, i: PlotId, crop: string): boolean {
  const o = w.overworld;
  if (plantBlock(o, p, node, i, crop) || !takeFromPack(p, crop, 1)) return false;
  (o.fields ??= {})[plotKey(node, i)] = { crop, day: o.day };
  return true;
}

/** What multiplies a harvest here, each with its name (the plot's screen tells them; never a reason nobody weighed). */
export interface YieldPart { k: 'ground' | 'luck' | 'drought' | 'blight'; mult: number }
export function yieldParts(o: Overworld, node: number, i: PlotId): YieldPart[] {
  const pl = plotOf(o, node, i);
  if (!pl) return [];
  const rng = plotRng(o, node, i, pl), out: YieldPart[] = [];
  rng.next(); // (the first throw is the plot's own count: `yieldOf`)
  const luck = rng.range(FARM.luck[0], FARM.luck[1]);
  if (i !== 'in') {
    // the ground and the weather are outdoors; a planter is a pot of earth you water yourself
    const rich = Math.max(0, Math.min(1, o.nodes[node]?.rich.food ?? 0.5));
    out.push({ k: 'ground', mult: FARM.rich[0] + (FARM.rich[1] - FARM.rich[0]) * rich });
    if (droughtYear(o, dateOf(pl.day).year)) out.push({ k: 'drought', mult: RULES.drought.food });
    const s = settlementAt(o, node);
    if (s && blighted(o, s)) out.push({ k: 'blight', mult: RULES.omens.blight.food });
  }
  out.push({ k: 'luck', mult: luck });
  return out;
}
/** A plot's own dice: the same for the same world, place, plot and planting, whoever looks and whenever. */
const plotRng = (o: Overworld, node: number, i: PlotId, pl: Plot): Rng =>
  new Rng(((Math.imul(o.seed ^ 0x51ed27, 0x9e3779b1) + Math.imul(node + 1, 0x85ebca6b) + Math.imul(i === 'in' ? 97 : i + 1, 0xc2b2ae35) + Math.floor(pl.day * 16)) >>> 0) || 1);
/** How many this plot gives when it is cut (at least one: a crop that came up is never nothing). */
export function yieldOf(o: Overworld, node: number, i: PlotId): number {
  const pl = plotOf(o, node, i), def = pl ? CROPS[pl.crop] : undefined;
  if (!pl || !def) return 0;
  const base = plotRng(o, node, i, pl).range(def.yield[0], def.yield[1]);
  return Math.max(1, Math.round(yieldParts(o, node, i).reduce((n, part) => n * part.mult, base)));
}

/**
 * Cut a ripe plot into this player's pack, or clear away what winter took. Returns how many were harvested
 * (0: nothing ripe here; a lost crop is cleared and gives nothing).
 */
export function harvest(w: World, p: Player, node: number, i: PlotId): number {
  const o = w.overworld, v = plotView(o, node, i);
  if (v.state !== 'ripe' && v.state !== 'lost') return 0;
  const n = v.state === 'ripe' ? yieldOf(o, node, i) : 0;
  clearPlot(o, node, i);
  if (n > 0 && v.crop) addToPack(p, v.crop, n);
  return n;
}
export function clearPlot(o: Overworld, node: number, i: PlotId): void {
  if (!o.fields) return;
  delete o.fields[plotKey(node, i)];
  if (!Object.keys(o.fields).length) delete o.fields;
}
/** The plot a player's open screen is about: a plot of the yard they stand before, or the planter in their house. */
export function plotAt(w: World, p: Player): { node: number; i: PlotId } | null {
  const prop = p.menu ? w.floor.props.find((q) => q.id === p.menu!.propId) : undefined;
  if (!prop) return null;
  if (p.menu!.kind === 'plot' && prop.kind === 'plot' && prop.plot !== undefined && w.loc.kind === 'overworld') return { node: w.loc.nodeId, i: prop.plot };
  if (p.menu!.kind === 'furniture' && w.loc.kind === 'house' && FURNITURE[prop.look ?? '']?.use === 'planter') return { node: w.overworld.home, i: 'in' };
  return null;
}
/** Only real plots of real places, each holding a real crop and a day (for loading saves). */
export function cleanFields(raw: unknown, o: Overworld): Record<string, Plot> | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const out: Record<string, Plot> = {};
  for (const [key, pl] of Object.entries(raw as Record<string, Plot>)) {
    const [node, i] = key.split(':');
    if (!o.nodes[+node] || !Number.isInteger(+node) || !(i === 'in' || (Number.isInteger(+i) && +i >= 0 && +i < FARM.yard + FARM.farm))) continue;
    if (pl && CROPS[pl.crop] && Number.isFinite(pl.day) && pl.day <= o.day + 1e-6) out[plotKey(+node, i === 'in' ? 'in' : +i)] = { crop: pl.crop, day: pl.day };
  }
  return Object.keys(out).length ? out : undefined;
}

/**
 * Once a step: the plots on the map where the party stands show how they stand today (a crop ripens while you
 * watch), and a night's rest wears off.
 */
export function stepFarm(w: World): void {
  const o = w.overworld, rested = (w.run.rested ?? 0) > o.day ? FARM.rested : 0;
  for (const p of w.players) p.rested = rested;
  if (!rested && w.run.rested !== undefined) delete w.run.rested;
  if (w.loc.kind !== 'overworld' && w.loc.kind !== 'land') return;
  // (on the land a plot says which place's it is: the map under the party's feet may hold several places)
  const here = w.loc.kind === 'overworld' ? w.loc.nodeId : -1;
  for (const q of w.floor.props) if (q.kind === 'plot' && q.plot !== undefined && (q.node ?? here) >= 0) q.look = plotLook(o, q.node ?? here, q.plot); // (the screen draws a plot by its look)
}

// ------------------------------------------------------------------ meat
const BEASTS = new Set(Object.values(WILDS.beasts).flat());
/** A beast of the wilds sometimes leaves Raw Meat where it fell. */
export function meatDrop(w: World, e: Enemy, rng: Rng): void {
  if (w.loc.kind !== 'overworld' || e.risen || !BEASTS.has(e.type) || !rng.chance(FARM.meat)) return;
  w.pickups.push({ id: newId(w), kind: 'res', x: e.x, y: e.y, vx: 0, vy: 0, value: 1, age: 0, dead: false, res: 'rawmeat', keep: true });
}

// ------------------------------------------------------------------ cooking
/** What a stove cooks, in the table's order. */
export const DISHES: RecipeDef[] = RECIPES.filter((r) => r.at === 'stove');
/** Does this house hold a piece with this use? */
export const hasPiece = (run: Run, use: NonNullable<(typeof FURNITURE)[string]['use']>): boolean => run.house.some((h) => FURNITURE[h.id]?.use === use);
/** What an inn's kitchen asks for cooking one dish of what you bring (it follows the price of food here). */
export const cookFee = (w: World): number => Math.max(1, Math.round(FARM.cookFee * serviceMult(w, 'bed')));
/** What a dish costs at the inn where the party stands. */
export const dishPrice = (w: World, id: string): number => Math.max(1, Math.round((KITCHEN.dish[id]?.gems ?? 0) * serviceMult(w, 'bed')));
/** How many more dishes this inn's kitchen has today. */
export function dishesLeft(w: World): number {
  if (w.loc.kind !== 'overworld') return 0;
  const k = w.run.kitchen?.[w.loc.nodeId], today = Math.floor(w.overworld.day + 1e-9);
  return Math.max(0, KITCHEN.day - (k && k.day === today ? k.n : 0));
}
/**
 * Buy one dish at the inn where the party stands: it is made of the place's own food, so a town that is starving
 * has an empty kitchen. Returns '' when it was bought, else why not.
 */
export function buyDish(w: World, p: Player, id: string): string {
  const dish = KITCHEN.dish[id], s = w.loc.kind === 'overworld' ? settlementAt(w.overworld, w.loc.nodeId) : undefined;
  if (!dish || !s || w.loc.kind !== 'overworld') return 'no kitchen here';
  if (dishesLeft(w) < 1) return 'the kitchen has no more today';
  if (s.stores.food < dish.food) return 'the kitchen is bare';
  const price = dishPrice(w, id);
  if (p.gems < price) return 'not enough gems';
  p.gems -= price;
  s.stores.food -= dish.food;
  const today = Math.floor(w.overworld.day + 1e-9), all = (w.run.kitchen ??= {}), k = all[w.loc.nodeId];
  all[w.loc.nodeId] = { day: today, n: (k && k.day === today ? k.n : 0) + 1 };
  addToPack(p, id, 1);
  return '';
}

// ------------------------------------------------------------------ the larder, and the weapon rack
/** Can a larder hold it: anything eaten, anything planted, meat and grain. (Never a monster's blood.) */
export const isFood = (id: string): boolean => (!!USES[id] && !USES[id].blood) || !!CROPS[id] || id === 'rawmeat' || id === 'wildmillet';
/** What lies in the larder. */
export const larderOf = (run: Run): Pack => run.larder ?? {};
/** Put all of one food from this player's pack into the larder of the house they stand in, or take all of it back out. */
export function larderMove(w: World, p: Player, id: string, out: boolean): boolean {
  if (w.loc.kind !== 'house' || !hasPiece(w.run, 'larder') || !isFood(id)) return false;
  const larder = (w.run.larder ??= {}), n = out ? larder[id] ?? 0 : packCount(p, id);
  if (n < 1) return false;
  if (out) { delete larder[id]; addToPack(p, id, n); } else { takeFromPack(p, id, n); larder[id] = (larder[id] ?? 0) + n; }
  if (!Object.keys(larder).length) delete w.run.larder;
  return true;
}
/** A piece of furniture is taken away: what it held is not lost with it (a larder's food goes to who took it), but a planter's crop is. */
export function pieceGone(w: World, p: Player, id: string): void {
  const use = FURNITURE[id]?.use;
  if (use === 'larder' && !hasPiece(w.run, 'larder') && w.run.larder) { for (const [food, n] of Object.entries(w.run.larder)) addToPack(p, food, n); delete w.run.larder; }
  if (use === 'planter' && !hasPiece(w.run, 'planter')) clearPlot(w.overworld, w.overworld.home, 'in');
}
/** How many things your Storage holds: two more with a weapon rack in your house. */
export const storageCap = (run: Run): number => TOWN.storageSlots + (hasPiece(run, 'rack') ? FARM.rack : 0);
