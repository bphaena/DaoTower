// THE WORLD'S ECONOMY: every number (Phase 2 of the overworld, piece 1, "a world with prices"; the plan is
// docs/OVERWORLD_PHASE2.md, approved by the owner on 2026-12-24, archive N130). The rules that read these are in
// src/sim/economy.ts. Every number is a first guess of Fable's unless it says whose it is.
//
// THE OWNER'S DECISION (archive N129): stockpiles, trade between settlements and prices stay on the four buckets
// (Food, Ore, Wood, Luxuries). Concrete things (wheat, bread, an ingot) come with the later pieces, each tied to one
// bucket.

import type { Good } from './overworld';

export const ECON = {
  /** What one unit of a good costs, in gems, where a place holds exactly what it wants. */
  base: { food: 2, ore: 5, wood: 3, lux: 12 } as Record<Good, number>,

  // ------------------------------------------------------------------ the price
  // price = base x (wanted / held) to the power `curve`, never under `floor` and never over `ceiling` times the base.
  // So a place with half of what it wants pays about one and a half times, and one with twice what it wants about
  // two thirds.
  curve: 0.6, floor: 0.5, ceiling: 2.5,
  /** A place is "short of" a good when its price is at least this many times the base, and has "plenty" at this or under. */
  dear: 1.5, cheap: 0.7,
  /** A shortage is told when the price reaches `shortAt` times the base, and told as over when it is back at `easedAt` (apart, so that a price on the line does not flicker). */
  shortAt: 1.8, easedAt: 1.25,
  /** Ground this poor in a good, or this rich, is named among the reasons for its price there. */
  poorGround: 0.3, richGround: 0.8,
  /** How many market notes (a shortage begun or over) a world remembers, the newest. */
  notesKept: 40,

  // ------------------------------------------------------------------ what a place uses up, and what it wants
  /**
   * THE SINKS BY TIER ("Village → Town → City → Capital sinks": the owner's brief, archive N129). What one head uses
   * up in a season besides its food, by the tier of the place it lives in (index 1 a settlement, 2 a village, 3 a
   * town, 4 a city): tools, firewood, comforts. The bigger the place, the more of the fine goods it burns. (Until
   * Phase 2 every head used 0.01 ore, 0.04 wood and 0.03 luxuries wherever it lived, and going without cost nothing.)
   */
  use: [
    { ore: 0, wood: 0, lux: 0 },
    { ore: 0.02, wood: 0.1, lux: 0.02 },
    { ore: 0.04, wood: 0.15, lux: 0.04 },
    { ore: 0.08, wood: 0.24, lux: 0.08 },
    { ore: 0.13, wood: 0.32, lux: 0.13 },
  ] as Record<'ore' | 'wood' | 'lux', number>[],
  /** A capital's court uses this much more each season, whatever its people. (Its food is taken after everybody has eaten: a court never starves a city.) */
  court: { food: 40, ore: 10, wood: 0, lux: 15 } as Record<Good, number>,
  /** A kingdom at war: its capital uses up this much ore a season for every head of the whole kingdom (arms). */
  levy: 0.008,
  /** How many seasons of its own use a place wants to hold of a good: food, three seasons; the rest, a year and a half. Set so that the middle place of a world pays about the usual price. */
  cover: { food: 3, ore: 6, wood: 6, lux: 6 } as Record<Good, number>,
  // people make do and live well: a place uses a good (not food) by how much of it it holds against what it wants
  // for its use, never less than `least` times its usual use and never more than `most` times
  thrift: { least: 0.2, most: 1.5 },
  /** A place never wants less than this of anything (so that a hamlet of thirty has a price at all). */
  wantLeast: 6,
  /** A place saves for its Town Hall's next tier once it has this share of the people that tier needs. */
  riseAt: 0.7,
  /** A place keeps at most this many times what it wants of ore, wood and luxuries: past that it has no use for more, and the price is at its floor. (Food keeps the storehouse rule it had: RULES.storeFood.) */
  keep: 2.1,

  // ------------------------------------------------------------------ going without (kept mild on purpose: every new want can stall a world)
  /** A place "went without" a good in a season when it held less than this share of what it wants for its own use (its price is then one and a half times the usual or more: dear). */
  without: 0.5,
  /** A town or a city whose people went without their luxuries this season is this much less loyal to its liege. */
  dullLoyalty: 0.05,
  /** A kingdom at war whose capital had no ore for its arms this season strikes this much weaker that summer. */
  bluntArms: 0.9,

  // ------------------------------------------------------------------ trade along the roads
  trade: {
    /** Two settlements trade when this many roads or fewer lie between them, with nothing but wild places on the way. */
    roads: 2,
    /** What a road carries each way in a season: this many gems' worth of goods (at the prices the two ends strike) for each tier of the two places together. */
    load: 90,
    /** A market at either end carries this many times as much. */
    market: 2,
    /** A bandit camp on the way lets this share through. */
    camp: 0.5,
    /** Carrying costs: goods move only while one good is this much dearer at one end, measured against another good, than at the other end. */
    margin: 0.12,
    /** Each road's trade is settled in this many steps a season (smaller steps overshoot less). */
    steps: 3,
    /** In one step a place takes in no more of a good than this share of what it wants of it. */
    gulp: 0.25,
    /** A seller keeps this many seasons of its own use of a good (food: its reserve, as the season's rules always had it). */
    hold: { food: 2, ore: 1, wood: 1, lux: 1 } as Record<Good, number>,
  },
  /**
   * MARKET MAKERS on the map (the owner's brief, archive N129: "shortage imports at about twice the price"): a place
   * that is still short of food for the season after its own roads have traded buys from the nearest place with food
   * to spare within so many roads, and pays this many times the price for it, in what it has.
   */
  // (after: word of a hunger travels before the carts do. A place has gone hungry this many seasons before anybody
  // from further off sells to it: with RULES.famineAt, the carts set out when the chronicle calls it a famine. So a
  // famine still happens and is told, and does not empty the place. With the roads' own trade famines are rarer
  // than they were before Phase 2: when this number was set, six worlds told about 3 in a hundred years where
  // they had told 5)
  far: { roads: 4, times: 2, after: 3 },
};

/**
 * What the economy's health tests hold every world to (tests/economy.test.ts: twenty worlds, fifty years each, with
 * nobody acting in them, looked at once a year by tests/markets.ts; the same lines are asked of the thousand-year
 * worlds in tests/longevity.test.ts and of the deep soak). The owner's brief, archive N129: "bounded prices, zero
 * `NaN`, non-crafter never soft-locked, player demand moves prices cleanly"; the last two come with the counter,
 * piece 2. Each number is the line between a market worth trading in and one that is not: Fable's first guesses,
 * set from what twenty worlds showed (in brackets).
 */
export const ECONOMY_HEALTH = {
  seeds: 20, // worlds looked at
  years: 50, // each run this long after it is handed over
  // A DEAD MARKET: a good costs nearly the same everywhere. On an average day its price where it is dear (the ninth
  // decile of all places) is fewer than this many times its price where it is cheap (the first decile)
  spread: 1.3, // ore, wood and luxuries (the flattest seen: 1.5)
  spreadFood: 1.15, // food, which every place grows (1.27)
  // A WORLD OF WANT, OR OF GLUT: one good is dear, or cheap, in more than this share of all places and years of a world
  dearMost: 0.8, // (the most seen: ore dear 61% of the time in one world poor in ore)
  cheapMost: 0.7, // (33%)
  dearMean: 0.3, // ...or, over all the worlds and all four goods, things are dear more often than this (7%)
  // NOTHING MOVES: fewer loads than this go along the roads in an average season (130 to 170)
  loads: 40,
  // A SHORTAGE FOR EVER: one place short of one good (ECON.shortAt) for more than this many years in a row...
  stuckYears: 40,
  stuckWorlds: 6, // ...in more than this many of the twenty worlds (2: both worlds poor in ore, where a place that mines none goes short for good)
};
