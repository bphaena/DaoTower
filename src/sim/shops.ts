// THE SHOPS OF OTHER PLACES (Phase 1 of the overworld, piece 4, step 4). Your home's shop is `Run.shop`, as it has
// always been. A town or a city has a shop of its own: its stock is rolled the first time you walk in during a
// season, with dice of the place's and the season's own, and is kept with the life until that season is over
// (`Run.stock`, by place: never on a `Floor`, rule A2). A city's shelves are a step luckier than your home's
// (PLACES.cityLuck); what a shop can hold at best is still set by your climb, as at home. Prices are the home shop's:
// stock and prices that follow the world come with the economy (Phase 2).

import { PLACES } from '../data/overworld';
import { seasonCount } from './clock';
import { rollStock } from './core';
import { settlementAt } from './overworld';
import { Rng } from './rng';
import type { ShopItem, World } from './types';

/** The place whose shop the party stands at: null at home (its shop is `Run.shop`) and wherever there is no shop. */
function shopPlace(w: World): number | null {
  if (w.loc.kind !== 'overworld' || w.loc.nodeId === w.overworld.home) return null;
  return w.floor.props.some((q) => q.kind === 'shop') ? w.loc.nodeId : null;
}

/** What the shop where the party stands has for sale (the list itself: a sale takes its entry out). */
export function shopStock(w: World): ShopItem[] {
  const at = shopPlace(w);
  return at === null ? w.run.shop : (w.run.stock?.[at]?.items ?? []);
}

/**
 * On walking into a place with a shop, and when a season turns while you stand in one: its shelves for this season,
 * if they have not been filled yet. Shelves of seasons gone by are forgotten (the save stays small).
 */
export function stockPlace(w: World): void {
  const season = seasonCount(w.overworld.day), stock = (w.run.stock ??= {});
  for (const id of Object.keys(stock)) if (stock[+id].season !== season) delete stock[+id];
  const at = shopPlace(w);
  if (at === null || stock[at]) return;
  const s = settlementAt(w.overworld, at);
  const rng = new Rng((((w.run.seed ^ 0x3c6ef372) + season * 0x9e3779b1 + at * 0x85ebca6b) >>> 0) || 1);
  stock[at] = { season, items: rollStock(w, rng, s && s.tier >= 4 ? PLACES.cityLuck : 0) };
}
