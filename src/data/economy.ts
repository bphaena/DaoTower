// THE WORLD'S ECONOMY: every number (Phase 2 of the overworld, piece 1, "a world with prices"; the plan is
// docs/OVERWORLD_PHASE2.md, approved by the owner on 2026-12-24, archive N130). The rules that read these are in
// src/sim/economy.ts. Every number is a first guess of Fable's unless it says whose it is.
//
// TUNED 2026-12-24 from the owner's read of the three printed markets (archive N133): capitals are hungry buyers
// (`courtHead`, `levy`, a year of food wanted), prices spread wider (`curve`, `keep`, `thrift.give`, `trade.margin`,
// heavier `use`), and no place sells what is dear there (`trade.sellUnder`). What each was before is said beside it.
//
// THE OWNER'S DECISION (archive N129): stockpiles, trade between settlements and prices stay on the four buckets
// (Food, Ore, Wood, Luxuries). Concrete things (wheat, bread, an ingot) come with the later pieces, each tied to one
// bucket.

import type { FormId } from './materials';
import type { Good } from './overworld';

export const ECON = {
  /** What one unit of a good costs, in gems, where a place holds exactly what it wants. */
  base: { food: 2, ore: 5, wood: 3, lux: 12 } as Record<Good, number>,

  // ------------------------------------------------------------------ the price
  // price = base x (wanted / held) to the power `curve`, never under `floor` and never over `ceiling` times the base.
  // So a place with half of what it wants pays a little over one and a half times, and one with twice what it wants
  // about two thirds; the ceiling is reached with a quarter of the want, the floor with nearly three times it.
  // (curve: 0.6 until the tuning of N133: "steepen `ECON.curve` slightly")
  curve: 0.65, floor: 0.5, ceiling: 2.5,
  /** A place is "short of" a good when its price is at least this many times the base, and has "plenty" at this or under. */
  dear: 1.5, cheap: 0.7,
  /** A shortage is told when the price reaches `shortAt` times the base, and told as over when it is back at `easedAt` (apart, so that a price on the line does not flicker). */
  shortAt: 1.8, easedAt: 1.25,
  /** Ground this poor in a good, or this rich, is named among the reasons for its price there. */
  poorGround: 0.3, richGround: 0.8,
  /** What a place sold beyond what it bought in a season (or bought beyond what it sold) is named among the reasons for its price when it is this share of a season's use or more. */
  soldNamed: 0.1,
  /** What a place is saving for (a building, a tier, its settlers) is named in the short reason for a dear price only when it is this share of what it wants or more. */
  savingNamed: 0.1,
  /** How many market notes (a shortage begun or over) a world remembers, the newest. */
  notesKept: 40,

  // ------------------------------------------------------------------ what a place uses up, and what it wants
  /**
   * THE SINKS BY TIER ("Village → Town → City → Capital sinks": the owner's brief, archive N129). What one head uses
   * up in a season besides its food, by the tier of the place it lives in (index 1 a settlement, 2 a village, 3 a
   * town, 4 a city): tools, firewood, comforts. The bigger the place, the more of the fine goods it burns. (Until
   * Phase 2 every head used 0.01 ore, 0.04 wood and 0.03 luxuries wherever it lived, and going without cost nothing.)
   * Set so that the middle place of a world pays about the usual price for each good in its first fifty years. (Until
   * the tuning of N133: ore and luxuries 0.02, 0.04, 0.08, 0.13; wood 0.1, 0.15, 0.24, 0.32.) As a world ages its
   * places grow into towns and cities, which use more a head: over centuries luxuries grow dearer than this.
   */
  use: [
    { ore: 0, wood: 0, lux: 0 },
    { ore: 0.025, wood: 0.105, lux: 0.025 },
    { ore: 0.05, wood: 0.165, lux: 0.05 },
    { ore: 0.1, wood: 0.265, lux: 0.09 },
    { ore: 0.14, wood: 0.34, lux: 0.12 },
  ] as Record<'ore' | 'wood' | 'lux', number>[],
  /** A capital's court uses this much more each season, whatever its people. (Its food is taken after everybody has eaten: a court never starves a city.) */
  court: { food: 40, ore: 10, wood: 0, lux: 15 } as Record<Good, number>,
  /**
   * ...and this much more for every head of its whole kingdom: the grander the kingdom, the grander its court. THE
   * OWNER (archive N133): "Make Capitals hungry buyers, not cheap surplus exporters": a court of 15 luxuries a
   * season was fed many times over by its vassals' tribute, and a capital sold luxuries cheap. A kingdom of fifteen
   * thousand heads now has a court that uses 540.
   */
  courtHead: { food: 0, ore: 0, wood: 0, lux: 0.035 } as Record<Good, number>,
  /**
   * A kingdom at war: its capital uses up this much a season for every head of the whole kingdom: arms for its host,
   * and bread (taken, like the court's table, after its own people have eaten and above its reserve). So a capital
   * at war wants ore and grain, sells none, and has less to give its vassals. (Until the tuning of N133: 0.008 ore
   * a head, and no food.)
   */
  levy: { food: 0.2, ore: 0.025, wood: 0, lux: 0 } as Record<Good, number>,
  /**
   * How many seasons of its own use a place wants to hold of a good: food, a year; the rest, a year and a half. Food
   * was three seasons until the tuning of N133: storehouses hold three seasons and more, so food was never dear. With
   * a year wanted, a place down to its reserve of two seasons (RULES.reserve) pays one and a half times: a blight, a
   * drought, a raid or a capital that keeps its grain for its host makes food DEAR where it bites, and a place with a
   * granary still pays under the usual. Food is never CHEAP: no storehouse holds enough for that.
   */
  cover: { food: 4, ore: 6, wood: 6, lux: 6 } as Record<Good, number>,
  // people make do and live well: a place uses a good (not food) by how much of it it holds against what it wants
  // for its use, never less than `least` times its usual use and never more than `most` times
  // (give: how far they bend. At 1, as it was until the tuning of N133, a place that holds half of what it wants
  // uses half as much, and a shortage was over before the price said so. At 0.55 it uses two thirds as much: so a
  // place that gets two thirds of what it would use settles at about one and a half times the price, and one that
  // gets half at about twice)
  thrift: { least: 0.2, most: 1.5, give: 0.55 },
  /** A place never wants less than this of anything (so that a hamlet of thirty has a price at all). */
  wantLeast: 6,
  /** A place saves for its Town Hall's next tier once it has this share of the people that tier needs. */
  riseAt: 0.7,
  /** A place keeps at most this many times what it wants of ore, wood and luxuries: past that it has no use for more, and the price is at its floor (the floor is reached at 2.9 times: with 2.1, as it was until the tuning of N133, no price could fall under 0.64 times the usual). (Food keeps the storehouse rule it had: RULES.storeFood.) */
  keep: 3,

  // ------------------------------------------------------------------ going without (kept mild on purpose: every new want can stall a world)
  /** A place "went without" a good in a season when it held less than this share of what it wants for its own use (its price is then one and a half times the usual or more: dear). */
  without: 0.5,
  /** A town or a city whose people went without their luxuries this season is this much less loyal to its liege. */
  dullLoyalty: 0.05,
  /** A kingdom at war whose capital held less ore than it uses in one season (its people, its court, its host) strikes this much weaker that summer. */
  bluntArms: 0.9,

  // ------------------------------------------------------------------ trade along the roads
  trade: {
    /** Two settlements trade when this many roads or fewer lie between them, with nothing but wild places on the way. */
    roads: 2,
    /** What a road carries each way in a season: this many gems' worth of goods (at the prices the two ends strike) for each tier of the two places together. */
    load: 90,
    /** A market at either end carries this many times as much. */
    market: 2,
    // ("a bandit camp on the way lets half through" was a number here until Phase 3: now its band stops real caravans
    // on the road it watches and takes half of each load it stops. PARTIES.band in src/data/parties.ts)
    /** Carrying costs: goods move only while one good is this much dearer at one end, measured against another good, than at the other end. (0.12 until the tuning of N133: neighbours' prices were never further apart than that, which left nothing for a trader.) */
    margin: 0.25,
    /** Each road's trade is settled in this many steps a season (smaller steps overshoot less). */
    steps: 3,
    /** In one step a place takes in no more of a good than this share of what it wants of it. */
    gulp: 0.25,
    /** A seller keeps this many seasons of its own use of a good (food: its reserve, as the season's rules always had it). */
    hold: { food: 2, ore: 1, wood: 1, lux: 1 } as Record<Good, number>,
    /** ...and never sells a good down to where its own price for it would pass this many times the usual: a place does not export what it is short of. (A starving place still gives anything for grain.) */
    sellUnder: 1.3,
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
 * THE MARKET'S COUNTER (Phase 2, piece 2: "The market: buying, selling, shortages you can cause"; the owner's go,
 * archive N134). The rules that read these are in src/sim/market.ts. Every number is a first guess of Fable's
 * unless it says whose it is (the plan's section 5, approved by the owner: archive N130).
 */
export const MARKET = {
  /** Of what a place holds above one season of its own need, this share is on its shelf for the party each season. */
  // (The counter's price moves as if each unit that crosses it were five in the storehouse, one over this share: the
  // shelf is small, so a pack can move its price; the storehouse is large, so the place's own price follows a
  // season later, and gently: the plan's hole 6.)
  shelf: 0.2,
  /** What you pay over the price to buy, and get under it to sell; and where a `market` stands. Buying and selling back at one counter always loses gems. */
  spread: { buy: 1.1, sell: 0.9 }, spreadMarket: { buy: 1.05, sell: 0.95 },
  /** An empty shelf: any amount comes from further off, at this times the usual price. It is the most a good ever costs at a counter: never a closed door. */
  importMult: 2,
  /** A full shelf: the place pays this times the usual price at the least, for as long as its purse lasts. */
  glutMult: 0.5,
  /** A market's purse for a season, in gems a head: what it can pay the party for all it sells there, beyond what the party paid it. It is this, times one more for each land of the Tower the place has heard was cleared (the owner, archive N130, fix 2: "richer Tower trade brings richer markets"; `landsHeard` in src/sim/climb.ts). */
  purseHead: 0.5,
  /** SELLING GEAR (the owner, archive N130, answer 2: "at ~1/3 shop value inside the purse"): a weapon, a robe or boots sells for this share of what a shop would ask for it; a loose part for a third of that (a weapon is three parts). */
  gearShare: 1 / 3,
  /** A MATERIAL OF THE TOWER'S WORTH at a counter, where its bucket costs the usual: this share of what a weapon of the tier it can be forged into is worth. Nine of them make a whole weapon, which sells for a third of a shop's price (0.53 of that worth): bought materials cost 0.9 of it or more, so forging them to sell what they make never pays. */
  materialShare: 0.1,
  /** A thing made of others (an ingot, a jar of resin) sells for at least this many times the goods that went into it. */
  madeWorth: 1.2,
  /** THE OWNER'S (archive N130, answer 5): at your home nothing costs more than this times the usual, goods or services, "so a fresh Level 1 isn't punished on Day 1". */
  homeCap: 1.5,
  /**
   * SERVICES FOLLOW THE BUCKETS: the healer and an inn's bed follow the price of food; the blacksmith's repairs and
   * fees and the weapons in a shop follow ore; robes, boots and spare qi follow luxuries. Each between these bounds
   * times what it cost before prices: so the worst a fighter ever pays is twice.
   */
  service: { least: 0.5, most: 2 },
  /** An inn's bed, in gems, where food is at its usual price (it was free "until Phase 2 has prices"). Your own bed is free. */
  innBed: 10,
  /** In a town or city where ore (or luxuries) is dear, each weapon (or robe, or boots) past the first has this chance to be on the shop's shelf that season: "a thinner shelf of gear". Your home's shop is as it was. */
  thinShelf: 0.5,
  /** The most of one good you can carry away from a counter: a stack in your pack holds this many when bought (what you gather is not counted against it). */
  stack: 99,
  /** What the party bought in a place is remembered there, fading by this each season ("fading over a year"), and forgotten under one unit. */
  demandFade: 0.5,
  /** A place that remembers the party buying this share of a season's use of a good builds for that good next, if its ground gives any of it and it has the room. */
  demandBuilds: 0.25,
};

/**
 * WHICH THING IS WHICH GOOD: a thing in your pack that a market trades, the bucket it belongs to and how many units
 * of it one is worth. Piece 2: what the wilds give (WILD_RESOURCE in src/data/resources.ts). What is bought at a
 * counter comes as these. (Wheat, bread, an ingot: piece 4, each carrying the units of what went into it.)
 */
export interface WareDef { g: Good; units: number; fine?: number } // fine: it sells for this many times its units' price (1 if not given)
export const GOODS_OF: Record<string, WareDef> = {
  wildmillet: { g: 'food', units: 1 },
  ironstone: { g: 'ore', units: 1 },
  pinewood: { g: 'wood', units: 1 },
  riverjade: { g: 'lux', units: 1 },
  // PIECE 3 (the overworld's own materials): an ingot is three ironstone smelted, a jar of resin four pinewood boiled
  // down at the workbench, a bolt of hemp cloth is bought at a counter. Each carries the units of what went into it.
  // They trade as the goods they are, whatever their purity: only a material of the Tower is paid for by its purity
  // (else ironstone bought for one unit of ore at a spirit vein would sell as an ingot worth an Orange part).
  ironingot: { g: 'ore', units: 3, fine: MARKET.madeWorth },
  pineresin: { g: 'wood', units: 4, fine: MARKET.madeWorth },
  hempcloth: { g: 'lux', units: 1 },
  // PIECE 4 (what a yard grows and a hunt brings): each is a skin of its bucket, like the wild things. A handful of a
  // crop is also its seed. Bread and sandwiches are not here: a dish is eaten, never sold (so no kitchen is a mint).
  wheat: { g: 'food', units: 1 },
  greens: { g: 'food', units: 1 },
  tea: { g: 'lux', units: 1 },
  rawmeat: { g: 'food', units: 2 },
};
/**
 * A MATERIAL OF THE TOWER at a counter (piece 3): by its form, the bucket it goes into when it is sold and how many
 * units of it one is (the plan: "an ingot or a clump: Ore; logs: Wood; a sheet or a bucket: Luxuries"). Its price is
 * set by its form and its purity, never by which land it is from (the plan's hole 10).
 */
export const FORM_GOOD: Record<FormId, { g: Good; units: number }> = {
  ingot: { g: 'ore', units: 3 }, clump: { g: 'ore', units: 3 }, logs: { g: 'wood', units: 5 }, sheet: { g: 'lux', units: 1 }, bucket: { g: 'lux', units: 1 },
};
/** A land's fruit at a counter: food, and dearer than grain. */
export const FRUIT_WARE: WareDef = { g: 'food', units: 1, fine: 3 };
/** What a counter sells beside the four goods wherever it stands, off the shelf of the good each belongs to. */
export const COUNTER_WARES: string[] = ['hempcloth', 'wheat', 'greens', 'tea', 'rawmeat'];
/** ...but these only where the good they belong to is plentiful (its price at or under the usual): "markets sell [meat] where food is plentiful". */
export const PLENTY_WARES: string[] = ['rawmeat'];

/**
 * THE TOWER FEEDS THE MARKETS (Phase 2, piece 3; the owner's decision 2, archive N129: "Floor 1 gear is the ceiling
 * of common overworld market loot initially; as the player clears deeper Lands in the Tower, higher-tier loot and
 * ingredients gradually enter that world's markets (persisting on `World.overworld` across lives)"). The rules are
 * src/sim/climb.ts. Every number is a first guess of Fable's (the plan's section 5).
 */
export const CLIMB = {
  /** How many seasons after a land is cleared the news of it has reached a place: a capital at once, a city, a town, and anywhere else (your home, a village). */
  seasons: { capital: 0, city: 1, town: 2, other: 3 },
  /** The best tier a shop of the overworld sells where no land has been heard of: what the Tower's first floor drops (Orange). One tier more for each land heard of. */
  shopCap: 2,
  /** Of each material and fruit of a land heard of, a market has this many to sell in a season: in a capital, a city, a town, and anywhere else. They come down from the Tower: they are not taken from the place's stores. */
  stock: { capital: 8, city: 6, town: 4, other: 2 },
};
/** The thing a counter hands over for each good. */
export const GOOD_THING: Record<Good, string> = { food: 'wildmillet', ore: 'ironstone', wood: 'pinewood', lux: 'riverjade' };
/** Which good a service follows. */
export const SERVICE_GOOD = { heal: 'food', bed: 'food', smith: 'ore', weapon: 'ore', worn: 'lux', qi: 'lux' } as const satisfies Record<string, Good>;
export type Service = keyof typeof SERVICE_GOOD;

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
  spread: 1.3, // ore, wood and luxuries (the flattest seen: 1.5; since the tuning of N133 the flattest is wood at 1.5, the widest ore at 4)
  spreadFood: 1.15, // food, which every place grows (1.27)
  // A WORLD OF WANT, OR OF GLUT: one good is dear, or cheap, in more than this share of all places and years of a world
  dearMost: 0.8, // (the most seen: ore dear 61% of the time in one world poor in ore; since the tuning of N133: 56%)
  cheapMost: 0.7, // (33%)
  dearMean: 0.3, // ...or, over all the worlds and all four goods, things are dear more often than this (7%)
  // NOTHING MOVES: fewer loads than this go along the roads in an average season (80 to 110)
  loads: 40,
  // CAPITALS THAT SELL CHEAP (the owner's read of the printed markets, archive N133: a capital is a hungry buyer):
  // over all the worlds, luxuries or ore cost less than this many times the usual in a capital on an average day
  crownLux: 1.1, crownOre: 1.1,
  // SHORTAGES FOR EVER: one place short of one good (ECON.shortAt) for more than this many years in a row...
  stuckYears: 40,
  stuckShare: 0.15, // ...is true of more than this share of all the goods of all the places of one world (seen: 0 to 8 of a world's 116 place-goods, 7% at the most)
  stuckMean: 0.08, // ...or of more than this share over all the worlds (seen: about 3 a world, 2%)
};
