// THE SHOPS OF OTHER PLACES (Phase 1 of the overworld, piece 4, step 4). Your home's shop is `Run.shop`, as it has
// always been. A town or a city has a shop of its own: its stock is rolled the first time you walk in during a
// season, with dice of the place's and the season's own, and is kept with the life until that season is over
// (`Run.stock`, by place: never on a `Floor`, rule A2). A city's shelves are a step luckier than your home's
// (PLACES.cityLuck). Since Phase 2, piece 2, a price follows the place (`shopPrice`) and a town short of ore or of
// luxuries has a thinner shelf. Since piece 3 what a shop can hold at best follows the WORLD's climb, by the news of
// it that has reached the place (src/sim/climb.ts), no longer the climb of the life that walks in.

import { ECON, MARKET } from '../data/economy';
import { PLACES } from '../data/overworld';
import { landsHeard } from './climb';
import { seasonCount } from './clock';
import { rollStock } from './core';
import { isArmor } from './gear';
import { serviceAt, serviceMult } from './market';
import { settlementAt } from './overworld';
import { Rng } from './rng';
import type { ShopItem, World } from './types';
import { hereFloor } from './here';

/** The place whose shop the party stands at: null at home (its shop is `Run.shop`) and wherever there is no shop. */
function shopPlace(w: World): number | null {
  if (w.loc.kind !== 'overworld' || w.loc.nodeId === w.overworld.home) return null;
  return hereFloor(w).props.some((q) => q.kind === 'shop') ? w.loc.nodeId : null;
}

/** What a thing on a shop's shelf costs today where the party stands: a weapon follows the price of ore there, a robe or boots that of luxuries (the hidden merchant's prices follow nothing). */
export const shopPrice = (w: World, e: ShopItem): number => Math.max(1, Math.round(e.price * serviceMult(w, isArmor(e.item) ? 'worn' : 'weapon')));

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
  let items = rollStock(w, rng, landsHeard(w.overworld, s), s && s.tier >= 4 ? PLACES.cityLuck : 0); // (what this place has heard of the climb: src/sim/climb.ts)
  // A SHORTAGE YOU CAN SEE (Phase 2, piece 2): where ore is dear the shop has fewer weapons this season, and where
  // luxuries are dear fewer robes and boots. The first of each is always there: never an empty shelf of weapons
  if (s) {
    const thin = { weapon: serviceAt(w.overworld, s, 'weapon') >= ECON.dear, worn: serviceAt(w.overworld, s, 'worn') >= ECON.dear }, seen = { weapon: 0, worn: 0 };
    items = items.filter((e) => { const k = isArmor(e.item) ? 'worn' : 'weapon'; return seen[k]++ === 0 || !thin[k] || rng.chance(MARKET.thinShelf); });
  }
  stock[at] = { season, items };
}
