// A SETTLEMENT OF YOUR OWN (Phase 2 of the overworld, piece 6; docs/OVERWORLD_PHASE2.md, section 5, "Founding").
// Every number here is a first guess of Fable's, to be tuned by play. The rules are src/sim/founding.ts.

import type { BuildingId } from './overworld';

export const FOUNDING = {
  // A TOWN HALL'S WORTH, out of your pack, on the wild ground where you stand (the wood and ore a Town Hall is mended
  // for: RULES.repair). The food is what the first people eat until their own harvest
  hall: { wood: 60, ore: 20 },
  // UNDER A KINGDOM: a charter bought at the Town Hall of a town or city of that kingdom (its tier or above) within so
  // many roads of the ground. It sends its settlers, as a kingdom's own outpost has them (RULES.found), and you bring
  // their first food. The town keeps at least `leave` people
  charter: { gems: 300, roads: 3, tier: 3, settlers: 50, food: 120, leave: 150 },
  // ON YOUR OWN: no charter. More food, since nobody stands behind the place; the first families who follow you (more
  // than RULES.abandonBelow, or the world would call the place abandoned on its first day); and from then up to `come`
  // people a season from settlements within `roads` roads that are hungry, struck or disloyal (loyalty under
  // `disloyal`), never more than `from` of one place's people in a season, for as long as you can feed them (`fed`
  // seasons of food in store)
  own: { food: 200, first: 30, come: 15, roads: 2, from: 0.04, disloyal: 0.5, fed: 1 },
  // ONE FOUNDED SETTLEMENT STANDING IN A WORLD (the plan's pick for Phase 2)
  most: 1,
  // THE STEWARD'S SHARE: this share of what the place holds past its own needs is laid aside for you each season (as a
  // vassal's tribute is: RULES.tribute), and waits at its Town Hall, so many seasons of it at most
  share: 0.1, keep: 2,
  // A CLAIM ON YOUR SETTLEMENT (the owner, archive N130, answer 3): a kingdom's claim waits so many seasons for your
  // answer. Unanswered, your steward yields to a host with this many times your people and refuses a smaller one. A
  // claim thrown back leaves the place alone for so many years
  claim: { wait: 1, yield: 4, restYears: 6 },
  // ITS NAME: three the world's own tables offer, or one you type (letters, spaces, an apostrophe, a hyphen)
  name: { offered: 3, least: 3, most: 18 },
  // WHAT A STEWARD MAY ORDER BUILT NEXT, and how many of each a place holds at most (the makers follow RULES.mostAlike)
  orders: ['farm', 'mine', 'sawmill', 'workshop', 'market', 'granary', 'wall', 'barracks'] as BuildingId[],
  orderMost: { market: 1, granary: 1, barracks: 1, wall: 2 } as Partial<Record<BuildingId, number>>,
};
