// RARE THINGS THAT SHAKE A QUIET WORLD (the owner, archive N119: "2–3 Rare World-Shaping Historical Events (1–2 per
// Century)", so that a long peace never reads "Nothing that shaped the world"). Part of the second layer, beside the
// season's rules (src/sim/settlements.ts), which call `omens` first in every season; it reads the graph and the
// settlements and knows nothing of people or screens.
//
//   A GREAT BLIGHT       the fields rot for some years around the place it began: hunger follows by the ordinary rules
//   A MONSTER AWAKENING  the beasts of the world's monsters' deep (a landmark) come out: the places within a few roads
//                        lose people, and the smallest are emptied and left as ruins
//
// Each has a small chance a year, greater for every stretch of years in which nothing changed the map (`calmOf`,
// src/sim/realms.ts: bandits coming and going do not count; owner, archive N124). Every die is the season's own, so a
// world is still its seed and its date.
//
// WHO WAS HIT IS WRITTEN DOWN (owner, archive N124: "name the surviving settlements affected ... so players can see
// scars like a town surviving two Beast Tides without counting map hops"): the fact keeps the places that lived
// (`why.hit`) and those that were emptied (`why.gone`), and each survivor counts its scars (`Settlement.scars`).
//
//   A BEAST TIDE         a tide of beasts pours out of the Tower, which stands in the middle of the map from the first
//                        day (the owner, archive N120): the places within a few roads lose people, and the smallest
//                        outposts are emptied. It is why the Tower is feared, and why ruins ring it

import { RULES, YEAR_DAYS } from '../data/overworld';
import { dateOf } from './clock';
import { roadsFrom, towerOf, type Overworld, type Settlement } from './overworld';
import { calmOf, stillYears } from './realms';
import type { Rng } from './rng';
import { abandon, isCapital, note } from './settlements';

const ids = (list: Settlement[]): number[] => list.map((s) => s.id);

export function omens(o: Overworld, rng: Rng, season: number): void {
  if (o.blight && o.blight.until <= o.day) delete o.blight;
  if (season !== 0) return; // (once a year, in spring)
  const O = RULES.omens, year = dateOf(o.day).year;
  if (year < 25 || !o.settlements.length) return; // (not while the world is two villages)
  const still = stillYears(o), calm = calmOf(o); // (the longer nothing has changed the map, the likelier by far)
  // a great blight: it begins in good farmland, where the most mouths are fed
  if (!o.blight && rng.chance(O.blight.chance * calm)) {
    const origin = rng.weighted(o.settlements, (s) => s.people * o.nodes[s.node].rich.food);
    o.blight = { at: origin.node, until: Math.floor(o.day) + O.blight.years * YEAR_DAYS };
    const reach = roadsFrom(o, origin.node);
    note(o, 'blight', { kind: 'settlement', id: origin.id }, null, origin.node, O.blight.years, { k: 'blight', g: 'food', hit: ids(o.settlements.filter((s) => s !== origin && reach[s.node] <= O.blight.roads)), ...(still >= O.calmYears ? { y: still } : {}) });
  }
  // a monster awakening, from the monsters' deep
  const deep = o.nodes.find((n) => n.mark?.kind === 'deep');
  if (deep && rng.chance(O.awakening.chance * calm)) {
    const roads = roadsFrom(o, deep.id), hit = o.settlements.filter((s) => roads[s.node] <= O.awakening.roads);
    const emptied = hit.filter((s) => s.tier === 1 && !s.home && !isCapital(o, s));
    if (hit.length) note(o, 'awakening', null, null, deep.id, emptied.length, { k: 'monsters', n: hit.length, hit: ids(hit.filter((s) => !emptied.includes(s))), gone: ids(emptied), ...(still >= O.calmYears ? { y: still } : {}) });
    for (const s of hit) { s.people *= 1 - O.awakening.loss; s.scars = (s.scars ?? 0) + 1; }
    for (const s of emptied) abandon(o, s, { k: 'monsters' });
  }
  // a beast tide, out of the Tower
  const tower = towerOf(o);
  if (tower >= 0 && rng.chance(O.tide.chance * calm)) {
    const roads = roadsFrom(o, tower), hit = o.settlements.filter((s) => roads[s.node] <= O.tide.roads);
    const emptied = hit.filter((s) => s.tier <= (roads[s.node] <= 1 ? O.tide.breaks : 1) && !s.home && !isCapital(o, s)); // (it breaks over the places at the Tower's foot first)
    if (hit.length) note(o, 'tide', null, null, tower, emptied.length, { k: 'tide', n: hit.length, hit: ids(hit.filter((s) => !emptied.includes(s))), gone: ids(emptied), ...(still >= O.calmYears ? { y: still } : {}) });
    for (const s of hit) { s.people *= 1 - O.tide.loss; s.scars = (s.scars ?? 0) + 1; }
    for (const s of emptied) abandon(o, s, { k: 'tide' });
  }
}
