// BUILDINGS YOU OWN (Phase 2 of the overworld, piece 5; docs/OVERWORLD_PHASE2.md). The rules are
// src/sim/buildings.ts. Every number is a first guess of Fable's (the plan's section 5), but for the three the owner
// set (archive N130, fix 1): the upkeep is a share of what a building brings, kept back in its own good; its price is
// six seasons of what it would bring you there; so it pays for itself in a year or two, in a village as in a town.

import type { BuildingId } from './overworld';

export const DEEDS = {
  /** What can be owned. A granary, a wall and a barracks are the place's own. */
  forSale: ['farm', 'mine', 'sawmill', 'workshop', 'market'] as BuildingId[],
  /** The owner's share: this part of what the building adds to what the place makes, each season, as goods waiting in it. */
  share: 0.2,
  /** Upkeep: this part of that share is kept back by the place, in the building's own good (the owner, N130, fix 1). */
  upkeep: 0.1,
  /** A building holds no more than this many seasons of its share for you: collect it, or the place keeps the rest. */
  keep: 2,
  /** A deed's price: this many seasons of what the building would bring you there, at the day's prices (the owner, N130, fix 1). */
  priceSeasons: 6,
  /** A building that would cost less than this brings too little there to be worth a deed: it is not for sale. */
  priceLeast: 10,
  /** Raising a ruin again takes this share of a new building's wood and ore. */
  ruin: 0.5,
  /** A settlement remembers this many of the buildings that fell with its tier. */
  ruinsKept: 6,
  /**
   * A MARKET STALL makes no good. Its share is of the trade the market brings: a market doubles what a road carries
   * (ECON.trade.market), so half of what came in by road last season is counted as the market's doing (`trade`).
   * And it is never cheaper than `least`: what it saves you at the counter is worth that by itself.
   */
  stall: { trade: 0.5, least: 120 },
};

/** What an owned building gives beside its share, in the ledger's words. */
export const DEED_PERKS: Partial<Record<BuildingId, string>> = {
  farm: 'a field of your own behind it, to plant',
  workshop: 'a workbench of your own beside it',
  market: 'you sell here at the full price, and goods you leave are sold while you are away',
};
