// THE OVERWORLD: every number (Phase 1 of the overworld; the plan is docs/OVERWORLD_PHASE1.md, the owner's standing
// rules docs/V3_PLAN.md, section 10). The rules that read these are src/sim/clock.ts (the clock) and, from piece 2,
// src/sim/overworld.ts, settlements.ts and worldgen.ts. Every number is a first guess unless it says whose it is.

// ------------------------------------------------------------------ the clock
// "Time moves at half speed while you are in the tower. Otherwise it just runs on a clock of like idk whatever feels
// good? We can have a slider for testing." (owner, 2026-12-23, archive N104). "1–2 minutes per day in the overworld,
// half speed in the tower — I'll tune it with the speed slider" (owner, archive N114).
export const CLOCK = {
  seasons: ['Spring', 'Summer', 'Autumn', 'Winter'],
  seasonDays: 15, // a season; four make a year of 60 days (Fable's pick: the outside reviewer proposed 30 or 60)
  // how many real seconds a day lasts, by where the party is
  daySeconds: {
    overworld: 90, // the owner's "1–2 minutes per day"
    tower: 180, // the owner's "half speed in the tower"
  },
};
/** Days in a year. */
export const YEAR_DAYS = CLOCK.seasonDays * CLOCK.seasons.length;

// ------------------------------------------------------------------ rest and death (Phase 1, piece 4)
export const REST = {
  nightMin: 0.25, // sleeping takes at least this much of a day: lie down just before dawn and you sleep through to the next one
  deathDays: 1, // "a death anywhere costs a day" (the owner, archive N124): the clock moves on this much, and the world lives it
  leftMax: 8, // on Hard: how many places a life remembers dropped gear in. The oldest is forgotten, with what lay there
};

// ------------------------------------------------------------------ how many worlds a save holds
// A world keeps its history across lives (owner, archive N104), so a save holds every world it has known. The
// browser gives about 5 MB (the owner's rule B5: prune from day one, behind named constants).
export const WORLDS = {
  kept: 6, // this many worlds, the last lived in first, are kept whole
  remembered: 40, // and this many more are remembered by their seed and their date only (a life that comes back to one finds a world of that age)
  farthest: 12000, // no world's clock is ever taken to stand past this year (a save with a nonsense date must not cost an hour of history; ten thousand years cost some seconds: `npm run world:soak`)
};

// ------------------------------------------------------------------ the map's live cues (Phase 1, piece 3; owner, archive N116 and N122)
// "I guess A for now but shouldn't it be based on what you know?" The map shows a cue only for a place the party
// knows, and only once word of it could have reached the party by road. First guesses, all Fable's.
export const ATLAS = {
  lately: 30, // days: smoke stands over a place this long after it was struck, and a glint this long after it grew (half a year)
  news: 1, // days word needs for each day of road between where it happened and where the party is (word of a war or a truce sets out from the nearer capital)
};

// ------------------------------------------------------------------ goods and ground (Phase 1, piece 2)
// Four kinds of goods at first (the owner's rule B1, archive N111).
export const GOODS = ['food', 'ore', 'wood', 'lux'] as const;
export type Good = (typeof GOODS)[number];
export const GOOD_NAMES: Record<Good, string> = { food: 'Food', ore: 'Ore', wood: 'Wood', lux: 'Luxuries' };

/** What kind of ground a place is: how rich it is in each of the goods (1 = rich), and how slow its roads are. */
export type GroundId = 'plain' | 'valley' | 'crossing' | 'forest' | 'ridge' | 'pass' | 'marsh';
export interface GroundDef { name: string; rich: Record<Good, number>; slow: number; weight: number; nouns: string[] } // weight: how common it is; nouns: for the names of wild places
export const GROUNDS: Record<GroundId, GroundDef> = {
  plain: { name: 'plain', rich: { food: 1.0, ore: 0.1, wood: 0.3, lux: 0.2 }, slow: 1, weight: 3, nouns: ['Plain', 'Fields', 'Flats', 'Meadows'] },
  valley: { name: 'valley', rich: { food: 0.9, ore: 0.3, wood: 0.6, lux: 0.4 }, slow: 1, weight: 2, nouns: ['Valley', 'Vale', 'Dale', 'Hollow'] },
  crossing: { name: 'river crossing', rich: { food: 0.8, ore: 0.1, wood: 0.3, lux: 0.7 }, slow: 1.1, weight: 1.5, nouns: ['Ford', 'Crossing', 'Banks', 'Shallows'] },
  forest: { name: 'forest', rich: { food: 0.5, ore: 0.1, wood: 1.0, lux: 0.3 }, slow: 1.2, weight: 3, nouns: ['Forest', 'Wood', 'Thicket', 'Grove'] },
  ridge: { name: 'ridge', rich: { food: 0.35, ore: 1.0, wood: 0.3, lux: 0.3 }, slow: 1.3, weight: 2.5, nouns: ['Ridge', 'Heights', 'Crags', 'Hills'] },
  pass: { name: 'pass', rich: { food: 0.25, ore: 0.7, wood: 0.15, lux: 0.3 }, slow: 1.5, weight: 1, nouns: ['Pass', 'Gap', 'Notch', 'Stair'] },
  marsh: { name: 'marsh', rich: { food: 0.5, ore: 0.2, wood: 0.4, lux: 0.6 }, slow: 1.4, weight: 1.5, nouns: ['Marsh', 'Fen', 'Mire', 'Bog'] },
};

// ------------------------------------------------------------------ the map of places
// Places on a graph, never one giant map (the owner's rule A3: "20 to 30"; then, 2026-12-23, archive N124: "Maybe we
// can make the world a bit bigger?", about 42 to 48). Two seed cities on opposite sides of a contested rich belt (rule B4).
export const GRAPH = {
  cols: 8, rows: 6, // 48 places, laid on a loose grid. (Six rows set the scale of the map on the screen, so eight columns cost no more than seven.)
  capitalInset: 1, // the two seed cities stand this many columns in from the map's west and east edges: so they lie as near the belt as on the old, narrower map (the kingdoms still meet within the pre-run), and each has a hinterland at its back
  bridgeSide: 2, // no chokepoints (owner, archive N124): no group of this many places or more hangs from the rest of the map by a single road, and no capital, belt place or the Tower ever does
  cell: 200, jitter: 55, // map units from one place to the next, and how far a place may stray from its square
  bridges: 2, // every belt place has at least this many roads: one toward each kingdom, so both always have a way into the belt (owner, archive N119)
  marks: { peak: 0.5, sects: [1, 2] as [number, number], veinOre: 2.5 }, // landmarks: always a vein (in the belt, its ore this much richer), a monsters' deep and an ancient temple; a peak this often; and so many sects
  extraRoad: 0.4, // past the roads that join every place: how many of the other roads between neighbours exist
  diagonalRoad: 0.1, // and of the roads across a square
  dayUnits: 100, // a day's walk on easy ground, in map units (so neighbours lie about two days apart)
  capitalGround: ['plain', 'valley', 'crossing'] as GroundId[], // a seed city stands on ground that feeds it
  richSpread: [0.7, 1.3], // a place is this much richer or poorer than its kind of ground
  beltRich: 1.6, // the belt between the kingdoms: every good is this much richer there
};

// ------------------------------------------------------------------ settlements
// "Settlement, Village, Town, City" with 3, 5, 9 and 14 building slots (the brief's examples, archive N102).
export interface TierDef { name: string; slots: number; cap: number; needs: { people: number; wood: number; ore: number; lux: number } } // cap: the most people it holds; needs: what it takes to raise the Town Hall to this tier
export const TIERS: TierDef[] = [
  { name: 'wild', slots: 0, cap: 0, needs: { people: 0, wood: 0, ore: 0, lux: 0 } },
  { name: 'settlement', slots: 3, cap: 120, needs: { people: 0, wood: 0, ore: 0, lux: 0 } },
  { name: 'village', slots: 5, cap: 350, needs: { people: 100, wood: 40, ore: 10, lux: 0 } },
  { name: 'town', slots: 9, cap: 1000, needs: { people: 300, wood: 120, ore: 60, lux: 15 } },
  { name: 'city', slots: 14, cap: 3000, needs: { people: 850, wood: 300, ore: 200, lux: 80 } },
];
export const TIER_MAX = TIERS.length - 1;

/** What stands in a building slot. `good`: the good it helps make. The rest help in war, in hunger or with loyalty. */
/** The kinds of landmark (owner, archive N119): tags on places of the seven kinds of ground, with no art of their own in Phase 1. */
export type MarkKind = 'tower' | 'vein' | 'peak' | 'deep' | 'temple' | 'sect';
export const LANDMARKS: Record<MarkKind, { names: string[]; grounds: GroundId[]; settled: boolean }> = {
  tower: { names: ['Tower'], grounds: [], settled: false }, // THE TOWER: a place of its own in the middle of the map, from the first day of year 1 (owner, archive N120). Nobody settles at its foot, no bandit camps there, and now and then a tide of beasts pours out of it
  vein: { names: ['Jade Spirit Vein', 'Dragon Vein', 'Heavenly Iron Lode', 'Spirit Stone Vein'], grounds: ['ridge', 'pass', 'valley'], settled: true }, // ultra-pure ore, in the belt: worth a war
  peak: { names: ['Ascetic Peak', 'Nine Clouds Peak', 'Hermit Crag', 'Still Heart Summit'], grounds: ['ridge', 'pass'], settled: true }, // where the qi is dense
  deep: { names: ['Cursed Mire', 'Monster Deep', 'Beast Hollow', 'Wailing Fen'], grounds: ['marsh', 'forest'], settled: false }, // where beasts breed: nobody settles it, and now and then they come out
  temple: { names: ['Ancient Sunken Temple', 'Drowned Pagoda', 'Buried Shrine', 'Hall of Nameless Steles'], grounds: ['marsh', 'crossing', 'forest', 'valley'], settled: false }, // a ruin older than both kingdoms
  sect: { names: [], grounds: ['ridge', 'pass', 'forest'], settled: false }, // a small martial sect or clan holds the place (named from NAMES.sect)
};
export type BuildingId = 'farm' | 'mine' | 'sawmill' | 'workshop' | 'granary' | 'wall' | 'barracks' | 'market';
export const BUILDINGS: Record<BuildingId, { name: string; good?: Good; wood: number; ore: number }> = {
  farm: { name: 'farm', good: 'food', wood: 20, ore: 0 },
  mine: { name: 'mine', good: 'ore', wood: 25, ore: 0 },
  sawmill: { name: 'sawmill', good: 'wood', wood: 15, ore: 5 },
  workshop: { name: 'workshop', good: 'lux', wood: 25, ore: 10 },
  granary: { name: 'granary', wood: 30, ore: 5 },
  wall: { name: 'wall', wood: 30, ore: 25 },
  barracks: { name: 'barracks', wood: 30, ore: 30 },
  market: { name: 'market', wood: 40, ore: 10 },
};

/** What can never be removed, closed or emptied (owner, archive N114): your House and Storage in the home village, outside its building slots; and the Tower Gate, which since N120 stands at the Tower, a place of its own in the middle of the map. */
export const PROTECTED = ['towerGate', 'house', 'storage'] as const;

// ------------------------------------------------------------------ the wilds (src/sim/wild.ts)
// Beasts in the wild places and bandits at the camps (Phase 1, piece 5; the owner's brief, archive N128: "low-floor
// style combat and drops"). All first guesses.
export const WILDS = {
  /** Which beasts live on which ground (ids of ENEMIES in src/data/enemies.ts). */
  beasts: {
    plain: ['jackal', 'boar'], valley: ['jackal', 'boar', 'wolf'], crossing: ['boar', 'fenlurker'], forest: ['wolf', 'thicketspider', 'boar'],
    ridge: ['stalker', 'cliffspitter'], pass: ['frosthound', 'stalker'], marsh: ['fenlurker', 'mirecrawler'],
  } as Record<GroundId, string[]>,
  /** How many packs roam a wild place, by its ground, and how many beasts a pack is (a pack that swarms has one more). */
  packs: { plain: 4, valley: 4, crossing: 4, forest: 6, ridge: 5, pass: 5, marsh: 6 } as Record<GroundId, number>,
  pack: [2, 3] as readonly [number, number],
  /** A wild place's level: `base` beside your home, `perRoad` more for every road further from it, `most` at most; a monsters' deep is `deep` higher and has `deepPacks` times the packs. */
  // (perRoad was 1.5 until the pass over Phase 1's numbers: the home is out of the way, so two wild places in three stood at the cap and the wilds were one flat level)
  level: { base: 1, perRoad: 1, most: 8, deep: 2 },
  deepPacks: 1.5,
  /** No beast stands within this many tiles of a road's gate (you walk in unseen), or of a bandit camp. */
  clear: 10, campClear: 9,
  /** The beaten are back, and the wounded mended, this many days after you leave. */
  days: 20,
  /** Things to gather: this many spots in a wild place, each one of the four goods by how rich the ground is in it (WILD_RESOURCE in src/data/resources.ts); a spot gathered is bare for this many days. */
  nodes: 8, nodeDays: 15,
  bandits: {
    blade: 'bandit', archer: 'banditarcher', brute: 'banditbrute', chief: 'banditchief',
    /** One bandit on the ground for this many of the band the world counts (Camp.size, 20 to 80), never fewer or more than these. */
    per: 8, least: 4, most: 10,
    /** They stand this many tiles from their camp, at least and at most; where the ground leaves too little room for the whole band (a river, a marsh), the ring is widened a tile at a time as far as `ringMost`. None stands within `gateClear` tiles of a road's gate. */
    ring: [2, 6] as readonly [number, number], ringMost: 14, gateClear: 5,
    /** Their level above the place's beasts: a camp's, a stronghold's. */
    level: 1, holdLevel: 2,
    /** A broken camp's loot: gems for each of the band the world counted, and one find (luckier from a stronghold). */
    gems: 3, luck: 2, holdLuck: 2,
  },
};

// ------------------------------------------------------------------ the headline (src/sim/headline.ts)
// The one line of news under a settlement's name as you walk in (the owner, archive N127: "A"). First guesses.
export const HEADLINE = {
  /** For how many years a thing stays news: one that shaped the world (BIG_FACTS), and a small one. The fresher wins, and a big one beats a small one that is less than a year newer. */
  big: 2, small: 1,
  /** A camp the party broke on foot is news in every settlement within this many roads of it. */
  near: 2,
};

// ------------------------------------------------------------------ hired carriages (src/sim/travel.ts)
// Phase 1, piece 4, step 7 (the owner, archive N117: "a must have"; N124: "fast travel for coin; the clock still moves,
// by less than on foot"; N126: between towns and cities). Every number is Fable's first guess.
export const CARRIAGE = {
  /** A carriage covers the roads in this share of the days they take on foot in plain shoes. */
  share: 1 / 3,
  /** Its price: gems for each day it saves you, and never less than `least`. */
  perDay: 8, least: 10,
  /** A post offers at most this many places: the nearest (the menu's keys are 1 to 6). */
  most: 6,
};

// ------------------------------------------------------------------ the maps you walk on (src/sim/nodes.ts)
// Phase 1, piece 4: a place of the graph is a map to walk on, built each time you arrive from what the world's state
// says stands there. Nothing here is saved: a building's spot comes from its slot, so it stands where it stood.
export const PLACES = {
  /** Tiles wide and high, by tier: wild, settlement, village, town, city. The last three are the owner's (archive N114: "tighter maps"); the first two are Fable's picks. */
  size: [[64, 48], [40, 30], [48, 36], [68, 50], [90, 66]] as [number, number][],
  /** The Tower's own place: a court before the gate, and little else (nobody settles at its foot). Fable's pick. */
  towerSize: [40, 30] as [number, number],
  /** A building lot: room for one building (6 tiles by 3), its yard and the lane in front of it. */
  lot: { w: 8, h: 6 },
  /** What the lots hold, counted outward from the square: the four round the square are for services, then the Town Hall, then a house (yours, in your home), then one lot for each building slot of the tier, then houses. */
  serviceLots: 4, hallLot: 4, ownLot: 5, firstSlot: 6,
  /** The services of your home, whatever its tier (owner, archive N114: nothing playable is lost). */
  homeServices: ['healer', 'shop', 'smith', 'storage'] as const,
  /** What a town or a city that is not your home holds, lot by lot: a shop and a blacksmith (stalls) and an inn with a bed (a house). The fourth lot is the carriage post's (`postIn` in src/sim/nodes.ts). */
  townServices: ['shop', 'smith', 'inn'] as const,
  townTier: 3, // from this tier up a settlement has them
  /** A city's shop is this many steps luckier than your home's (the steps of TOWN.shopTiers). */
  cityLuck: 1,
  /** A wild place: how thick its trees stand, by its ground, against a settlement's (which is 1). */
  wildTrees: { plain: 1.5, valley: 3, crossing: 2, forest: 7, ridge: 1, pass: 0.5, marsh: 2.5 } as Record<string, number>,
  /** How many of a place's old ruins are shown at most. */
  ruinsShown: 2,
  /** One house for this many people, and never fewer houses than this (while lots are free). */
  peoplePerHouse: 45, housesMin: 2,
  /** A signpost is read from this many tiles away: the place it names is on your map from then on. */
  signRead: 3.5,
  /** Tall scenery (trees, pines, boulders): this many for every tile of the map, each only on open ground with open ground all round it (so they never close a way). */
  trees: 0.012,
  /**
   * WHAT EACH GROUND LOOKS LIKE (owner, 2026-12-23, archive N128: "distinct visual identity"). Its colours and pictures
   * are the tileset `ground_<id>` in src/data/floors.ts; these are what is laid on it (src/sim/nodes.ts):
   * `alt`: the share of the map covered by its second ground (fields on a plain, flowers in a valley, glades in a
   * forest, grass on a ridge, snow in a pass, firm hummocks in a marsh), in patches `size` tiles a side;
   * `low`: low things for every tile (hay, bushes, reeds, stumps, rocks); `spires`: clumps of rock for every tile;
   * `pools`: pools of water for every tile; `river`: a river runs across it, with a bridge wherever a road meets it.
   * All first guesses.
   */
  grounds: {
    plain: { alt: 0.16, size: [4, 8], low: 0.004, spires: 0, pools: 0, river: false },
    valley: { alt: 0.14, size: [2, 5], low: 0.006, spires: 0, pools: 0, river: false },
    crossing: { alt: 0, size: [2, 3], low: 0.005, spires: 0, pools: 0, river: true },
    forest: { alt: 0.07, size: [3, 6], low: 0.008, spires: 0, pools: 0, river: false },
    ridge: { alt: 0.08, size: [2, 4], low: 0.012, spires: 0.004, pools: 0, river: false },
    pass: { alt: 0.12, size: [2, 5], low: 0.01, spires: 0.008, pools: 0, river: false },
    marsh: { alt: 0.08, size: [2, 4], low: 0.012, spires: 0, pools: 0.012, river: false },
  } as Record<string, { alt: number; size: [number, number]; low: number; spires: number; pools: number; river: boolean }>,
  /** In a settlement the low things, rocks and pools are this much thinner than in the wild (people cleared them). */
  settledClutter: 0.5,
  /** A river: how many tiles south of the square its middle runs, and how far it reaches to each side of that. Through a settlement it is two tiles, between the first and the second row of lots. */
  river: { wild: 9, half: 1, sway: 1, town: 6 },
  /**
   * THE PEOPLE IN THE STREETS (owner, archive N128: "ambient background life", "scaled loosely by settlement tier"):
   * how many walk a settlement's roads, by its tier (0 a wild place, 1 a hamlet ... 4 a city); pictures only, until
   * Phase 4 gives a settlement people of its own. `stroll`: how many tiles a walk is long, at least and at most.
   * Guards: one beside each road's gate of a walled place (two when the wall is a heavy one), and this many on the
   * square of a place with a barracks.
   */
  folk: [0, 3, 5, 8, 12], stroll: [3, 8], squareGuards: 2,
  folkLooks: ['townsman', 'townswoman', 'farmer', 'villager', 'child', 'townsman', 'townswoman', 'farmer', 'elder'],
  /** From a town up, and wherever there is a market, a merchant or two walk among them. */
  merchantLook: 'merchant',
};

// ------------------------------------------------------------------ the rules of a season (src/sim/settlements.ts)
// The coarse form of the economy (the plan's hole 2): goods made and eaten by the season, no prices. Phase 2 adds
// prices and trade by the day on top of the same stores.
export const RULES = {
  make: { food: 1.5, ore: 0.3, wood: 0.4, lux: 0.2 } as Record<Good, number>, // what one head makes in a season on ground of richness 1
  seasonFood: [0.8, 1.1, 1.5, 0.6], // spring, summer, autumn, winter: the harvest is in autumn
  mostAlike: 2, mostAlikeCity: 3, // at most this many buildings of one kind in a settlement, village or town; and in a city (owner, archive N119)
  perBuilding: 0.35, // each farm, mine, sawmill or workshop adds this share to what is made of its good
  brokenHall: 0.7, // a settlement whose Town Hall is broken makes this share of everything
  eat: 1, // food a head eats in a season
  reserve: 2, // seasons of food a settlement keeps before it grows, founds or gives any away
  storeFood: 3, storeFlat: 150, granaryFood: 1.5, // the most food it can keep: this many seasons of it (more with each granary), and so much whatever its size
  // (What a head uses up besides food, the most a place keeps of ore, wood and luxuries, and how a hungry place buys
  // food are the economy's since Phase 2: ECON.use, ECON.keep and ECON.trade in src/data/economy.ts. The three numbers
  // that stood here, `use`, `storeOther` and `barter` (3 food for 1 of anything), are gone with the rules that read them.)
  tribute: 0.1, // a vassal sends this share of its spare goods to its liege each season
  provision: 0.5, // a liege gives this share of the food it can spare to its vassals that are short of their reserve
  capByFood: [0.9, 0.3, 1.3] as [number, number, number], // how many people a place holds, as a share of its tier's cap: this much (never so few that it could not rise a tier), plus this much for each point of its ground's richness in food, and this much at most
  grow: 0.03, // a fed settlement with its reserve grows by this share a season, up to its tier's cap
  starve: 0.1, // a settlement with no food at all loses this share of its people a season
  famineAt: 3, // seasons of hunger in a row before the chronicle calls it a famine
  shrinkBelow: 0.6, // it drops a tier when its people fall below this share of what that tier needed
  abandonBelow: 25, // and is abandoned when fewer than this many are left
  found: { tier: 2, full: 0.6, chance: 0.06, people: 50, food: 120, wood: 20, holdBase: 0, holdPerTier: 3, toBelt: 1.5, vein: 3, most: 0.6 }, // who may found an outpost (a village or more, of a kingdom), how often, what the settlers take; the most places a kingdom founds: so many for each tier of its capital; and nobody founds once this share of the map's places is lived in (the wilds stay wild)
  peers: 3, // of the places that answer to one liege, this many at most stand a tier below it (a city has three towns, a town three villages); the rest stay smaller
  freeTier: 3, // a free settlement that answers to nobody grows into a town at most; a vassal stays a tier below its liege; only a capital becomes a city
  harvest: [0.75, 1.25] as [number, number], // each settlement's harvest is this lucky, season by season
  drought: { chance: 0.12, food: 0.35 }, // a year in ten is a year of drought: every harvest is this much of itself
  loyalty: { base: 0.75, perRoad: 0.1, war: 0.1, hungry: 0.25, broken: 0.15, aided: 0.1, market: 0.05, drift: 0.12, breakBelow: 0.3, breakChance: 0.06, start: 0.7, taken: 0.35, alone: 0.2, aloneYears: 8, aloneHit: 0.15 }, // a vassal's loyalty drifts toward: this, less for each road past the first to its capital, less in a war, hungry or with a broken Town Hall, more when its liege fed it and for a market
  swear: { tier: 3, times: 2.5, chance: 0.02, roads: 3 }, // a free settlement within so many roads of a far bigger town of a kingdom swears to it (owner, archive N124: no free place frozen for ever)
  // (apart: two kingdoms that touch nowhere feel only this share of the old rivalry; split: the tension two halves of a kingdom begin with after a succession crisis)
  tension: { contact: 0.0007, near: 0.0007, belt: 0.0005, rivalry: 0.0035, apart: 0.25, split: 0.5, lost: 0.0007, vein: 0.002, defect: 0.06, truce: 0.1, nameAt: 10 }, // (lost: each place one kingdom holds that it took from the other)
  // KINGDOMS RISE AND FALL (owner, archive N124: "it's ok for third nations to pop up, and other nations to fall"). All first guesses.
  realms: {
    most: 4, // kingdoms alive at one time, at most
    // HOW A KINGDOM FALLS. One whose capital is taken, and that has fewer places left than this share of its conqueror's, does not crown another: it falls, and its places stand alone.
    // And one that comes to the end of a war holding no more places than this share of an enemy that took a place from it in that war gets no truce: it yields, and all it holds is the victor's
    yield: 0.34,
    // a free place proclaims a kingdom: a town, or one that this many free places follow or that leads this many people; with this chance a season; the free places within so many roads that answer to nobody join it
    // (never a kingdom of one place: at least one other must follow it or join it)
    proclaim: { tier: 3, followers: 2, people: 700, chance: 0.03, roads: 2 },
    // a kingdom claims a free place: once a summer with this chance, a place of its own within an army's march that has this many times the free place's people marches in without a battle
    claim: { chance: 0.3, times: 2.5 },
    // a succession crisis splits a kingdom that holds this many places or more: this chance a year for one that holds just so many, more for a bigger one and for every stretch of quiet years (RULES.omens.calmYears). The pretender is a place this many roads or more from the capital, and takes every place nearer to itself than to the capital
    // (alone: a kingdom with no rival left is so many times likelier to split: an empire that has won everything does not stand for a century)
    // (quiet: where as many kingdoms stand as the land bears, no new crown is raised: after so many years in which nothing changed the map, the pretender's side breaks away and stands free behind him instead. Phase 3)
    crisis: { holdings: 6, chance: 0.002, roads: 2, alone: 6, quiet: 15 },
  },
  free: { years: [5, 10] as [number, number] }, // a place that broke away to stand alone swears itself to nobody for so many years
  ruin: { years: [5, 15] as [number, number], camp: 3 }, // nobody settles an abandoned place's ruins for so many years; and bandits are this much likelier to camp in ruins
  // rare things that shake a quiet world (owner, archive N119): each has this chance a year, more for every `calmYears` in which nothing shaped the world
  // (tide: a beast tide from the Tower, which stands in the middle of the map: owner, archive N120)
  // (calmMost: however long the quiet, a shock is never likelier than so many times its chance)
  // (what is "quiet" is counted from the last thing that changed the map: a place founded, lost, taken, gone over; bandits coming and going do not count. Owner, archive N124: "only bandits changed")
  omens: { calmYears: 5, calmMost: 30, blight: { chance: 0.0024, years: 2, roads: 2, food: 0.45 }, awakening: { chance: 0.004, roads: 2, loss: 0.25 }, tide: { chance: 0.003, roads: 2, loss: 0.2, breaks: 2 } }, // (breaks: beside the Tower itself a place up to this tier is emptied; further off, only a settlement)
  grudgeYears: 30, // how long a kingdom wants back a place that was taken from it
  // the above, in full: // a season of: each road joining the two kingdoms; each pair of their places two roads apart; each belt place both can reach in two roads; two kingdoms merely being there. And what a truce leaves
  war: {
    dare: 0.7, // an army does not march on a place unless it has at least this share of the place's people
    raidsBase: 1, raidsPer: 6, // raids a kingdom tries each season: one, and one more for every six settlements
    march: 0.5, barracks: 0.4, wall: 0.5, homeGround: 1.2, luck: [0.6, 1.4] as [number, number],
    raid: 1, sack: 1.6, take: 2.5, // how far the attack must outweigh the defence: to raid, to break the Town Hall, to take the place
    takeTier: 2, // only a settlement or a village is taken outright; a town or city is sacked first
    loot: 0.3, lossRaided: 0.08, lossSacked: 0.2, lossRepelled: 0.05,
    truceAfterYears: 3, truceChance: 0.08, // a war this old ends in a truce with this chance each season
    campaign: 1, // armies march in summer: the season raids are made in
    reach: 3, // an army marches this many roads, through wild places and its own kingdom's
    spareYears: 4, // a place whose Town Hall fell, or that was taken, is left alone this long
    blows: 3, blowYears: 5, // a Town Hall falls at this many blows within this many years (the owner's numbers, archive N117); an older blow is mended and forgotten
    spareBlow: 0, // after a blow that did not fell it, a place is left alone this many years (0: it may be struck again the next summer)
    lossStruck: 0.1, // the share of its people a place loses to a blow that does not fell its Town Hall
    spareRelief: 1, // a place whose relief threw an army back is left alone this long (the beaten army does not come straight back)
    spareTaken: 8, // a place that was taken is left alone this long (so a village is not traded back and forth within one war)
    lure: { back: 2.5, finish: 2.5, vein: 2, rich: 1.5, weak: 1.5 }, // (vein: a place on a landmark worth having)
    // THE KING'S HOST (owner, archive N124: two walled villages "bounce off each other's walls + relief armies forever" while both capitals sit five roads away). A kingdom whose war has brought it nothing for so many years sends its capital's own host: it marches so many roads, and arrives at this share of its strength
    // (and where a border army takes only a village, the king's host takes a town: `hostTakeTier`)
    // (hostLevy: the host is the capital's own people and this share of the people of every other place of the kingdom: so an empire's host breaks a city that a single town's never could)
    hostAfter: 1, hostReach: 7, hostMarch: 0.85, hostTakeTier: 3, hostLevy: 0.25,
    farReach: 12, farMarch: 0.6, // a kingdom with no enemy place within reach marches from its strongest place as far as this, and arrives at this share of its strength: a war is never without a battle (owner, archive N119)
    relief: { reach: 3, share: 0.2, chance: 0.4 }, // a liege or the capital within so many roads sends this share of its strength to a place attacked: always to one already struck, in the belt or on a landmark, else this often
 // how much more an army wants a place: one its kingdom lost; one already struck; one in the rich belt; one with no wall
  },
  // (rugged ground hides a camp: it comes likelier there and is so many times harder to clear; one that has stood `holdYears` and grown to `holdAt` is a stronghold with a name, bigger and harder still)
  rugged: ['pass', 'marsh', 'forest'] as GroundId[],
  // NO STRONGHOLD IS FOR EVER (owner, archive N124). For every `wrathYears` a stronghold has stood, those who march on it bring this much more (up to `wrathMost` times), and march this much more readily; and once it has stood that long, the capital of the kingdom it robs marches on it from anywhere on the map (at RULES.war.farMarch of its strength)
  lair: { come: 2, clear: 2, holdYears: 6, holdAt: 50, holdMax: 120, holdClear: 1.5, holdChance: 0.3, wrathYears: 20, wrathMore: 0.5, wrathMost: 3 }, // (so a town cannot clear a young stronghold, and a city with a barracks can)
  // (clearRoadsCapital: a capital marches this far to clear a camp; muster: the other places of its kingdom within clearRoads of the camp add this share of their strength)
  camp: { chance: 0.005, hungry: 2, war: 2, start: 20, grow: 3, max: 80, most: 5, none: 6, rob: 0.05, clearTimes: 3, clearChance: 0.035, guard: 0.3, clearRoads: 3, clearRoadsCapital: 6, muster: 0.5, overrunAt: 60, overrunTimes: 2.5, overrunChance: 0.015 }, // bandit camps: how they come, grow, rob, and are cleared (by the strongest place within so many roads); and a big camp may overrun a small settlement beside it
  repair: { wood: 60, ore: 20, afterYears: 1 }, // to mend a broken Town Hall, for each tier (and not while armies still spare the place: war.spareYears)
  ruinsKept: 3, // ruins remembered in one place
};

// ------------------------------------------------------------------ worldgen (src/sim/worldgen.ts)
// The owner's rule B4: 150 to 250 years at most, capitals cannot die in the pre-run, a war sparked by about year 180.
export const WORLDGEN = {
  version: 10, // (10: Reset Pass 1, piece 1B: the watch counted, might by the size of the place; 6: Phase 2, a world with prices; 7: its numbers tuned from the owner's read of the printed markets, archive N133; 8: Phase 3, trade rides in caravans that bands stop; 9: Reset Pass 1, piece 1A, people's wants fit their sliders and tags) raised when worldgen changes: a world made by an older one is made again (the plan's hole 3)
  seed: { tier: 2, people: 150, food: 400, wood: 80, ore: 20 }, // each of the two seed cities, on the first day
  minYears: 150, // the pre-run is at least this long...
  sparkYear: 180, // ...if the kingdoms are at peace by then, a war is sparked...
  maxYears: 250, // ...and it never runs past this
  warAge: 1, // it ends once a war is on and this many years old (after minYears)
  camps: 1, // ...and at least this many bandit camps stand (a first day has somebody to fight on the road: owner, archive N119)
  capitalFloor: 3, // in the pre-run a capital never falls below this tier and never changes hands
  // the home village: the settlement most out of the way (owner, archive N117: "one that starts out in the boonies").
  // Its score: for each road between it and the nearest place of the other kingdom (counted up to `far`; a free place
  // has no enemy); more at the top or bottom edge of the map and for a village or smaller; a little for each day from
  // its own capital; less for every road that meets there, and for a place struck, sacked or taken in the last years
  // (fromTower: and never a place within this many roads of the Tower, if any other could be home: the Tower is in the middle of the map and its tides break over what stands at its foot. Added with Phase 2, when a world first chose such a home)
  home: { perEnemyRoad: 1.5, far: 6, edge: 3, small: 4, perDay: 0.25, perRoad: 1, loud: 6, quietYears: 20, fromTower: 2 },
};

// ------------------------------------------------------------------ what a world remembers (the owner's rule B5: prune from day one)
/** The name a settlement earns (owner, archive N119): stormed this often (a blow to its Town Hall, or taken), or never stormed and its attackers thrown back this often. */
// (owner, archive N124: "Ensure heavily battered survivors ... reliably earn epithets". Burnt: its Town Hall fell so often; scarred: it lived through so many beast tides or awakenings; unbowed: stormed or scarred so often AND threw back so many armies; tried: so many storms, scars and burnings together)
// (fade: a name is earned within living memory: every so many years each of a place's counts drops by one, so a world a thousand years old is not all "Ever-Besieged")
export const EPITHET = { thrice: 3, oft: 4, ever: 7, unbroken: 6, burnt: 2, scarred: 2, unbowed: 2, tried: 3, fade: 40 };
export const CHRONICLE = {
  big: 140, // the newest of the facts that shaped the world (founded, grew, fell, war, taken, broke away) are kept
  small: 60, // and the newest of the small ones (raids, robberies, camps, famines, repairs)
  gone: 60, // names of settlements that are no more, kept while the chronicle still speaks of them
  lairs: 60, // the names of strongholds past that a world remembers, so that none is given twice within memory
};

// ------------------------------------------------------------------ names
export const NAMES = {
  // a kingdom is named for its capital's first word, and only a capital has a grand second word (owner, archive N119)
  realm: ['Jade', 'Azure', 'Crimson', 'Golden', 'Phoenix', 'Dragon', 'Tiger', 'Vermilion', 'Obsidian', 'Ivory', 'Qilin', 'Thunder', 'Frost', 'Sun', 'Moon', 'Star', 'Iron', 'Silver', 'Storm', 'Peach', 'Stone', 'Pearl', 'Amber', 'Ember', 'Snow', 'Onyx', 'Cinnabar', 'Bronze', 'Emerald', 'Sable', 'White Crane', 'Black Tortoise'],
  grand: ['Court', 'Pavilion', 'Citadel', 'Palace'],
  // every other place has a rustic name
  first: ['Crane', 'Lotus', 'Pine', 'Lantern', 'Cloud', 'Willow', 'Plum', 'Heron', 'Bamboo', 'Copper', 'Mist', 'River', 'Reed', 'Orchid', 'Sparrow', 'Carp', 'Cedar', 'Maple', 'Tortoise', 'Magpie', 'Mulberry', 'Peony', 'Ginkgo', 'Wisteria', 'Camellia', 'Swallow', 'Cicada', 'Firefly', 'Badger', 'Otter', 'Egret', 'Quail', 'Barley', 'Millet', 'Tea', 'Clay', 'Salt', 'Lacquer', 'Hemp', 'Indigo', 'Chestnut', 'Persimmon', 'Juniper', 'Catalpa', 'Drum', 'Bell', 'Kiln', 'Loom', 'Anvil', 'Oxbow', 'Three Pines', 'Old Stone', 'Nine Bends', 'Yellow Reed', 'Dawn', 'Dusk', 'Rain', 'Wind'],
  last: ['Hollow', 'Ford', 'Rest', 'Bridge', 'Well', 'Watch', 'Garden', 'Steps', 'Wharf', 'Mill', 'Haven', 'Fields', 'Rise', 'Shade', 'Landing', 'Cross', 'Spring', 'Bank', 'Market', 'Orchard', 'Ferry', 'Meadow', 'Brook', 'Hearth', 'Gate', 'Bend', 'Hamlet', 'Stead'],
  // a bandit stronghold, and a small sect or clan
  lairFirst: ['Black Fang', 'Red Knife', 'Iron Wolf', 'Ash Hand', 'Broken Oath', 'Night Lantern', 'Yellow Scarf', 'Bone Crow', 'Nine Daggers', 'Blood Sparrow', 'Grey Viper', 'Laughing Skull', 'Crooked Spear', 'Hollow Drum', 'Burnt Banner', 'One Eye', 'Rust Chain', 'Pale Moth', 'Seven Graves', 'Mad Ox'],
  lairLast: ['Lair', 'Hold', 'Den', 'Stockade', 'Nest'],
  sectFirst: ['Azure Sword', 'White Lotus', 'Iron Fist', 'Nine Clouds', 'Silent Crane', 'Burning Palm', 'Jade Needle', 'Mountain Tiger', 'Still Water', 'Thousand Leaf'],
  sectLast: ['Sect', 'Sect', 'Clan', 'Hall', 'School'],
  wild: ['Grey', 'Black', 'Red', 'White', 'Long', 'Broken', 'Silent', 'Windy', 'Old', 'Cold', 'Green', 'Crow', 'Wolf', 'Thorn', 'Ash', 'Salt', 'Deep', 'High', 'Far', 'Lonely', 'Whispering', 'Sunken', 'Burnt', 'Fox', 'Raven', 'Bitter', 'Hidden', 'Twin', 'Last', 'Quiet'],
  kingdomColors: { cool: [0x4a8fe0, 0x9a6ad8, 0x3fb8b0], warm: [0xe0584a, 0xd9a840, 0xe08a3a] }, // one kingdom's colour is cool and the other's warm, so the two are never alike on a map
  // a kingdom that rises later takes, of these, the colour least like those of the kingdoms that stand (and never the grey of the free)
  risenColors: [0x4a8fe0, 0xe0584a, 0x5fbf4a, 0xd9a840, 0x9a6ad8, 0x3fb8b0, 0xe07ab8, 0xe08a3a, 0x8a5a3a, 0xf0f0a0],
  // ...and is named for its capital ("Loom Brook": the Loom Kingdom); if that name was ever another's, with the next of these
  crown: ['Kingdom', 'Realm', 'Dominion', 'League', 'Marches'],
};


// THE LONG RUN (owner, 2026-12-23, archive N124: "make it run a 1,000 year test (10,000 would be better if possible)").
// What tests/longevity.test.ts holds a world to, a thousand years past its first day with nobody acting in it; and
// the deep soak (`npm run world:soak`), which runs ten thousand. All first guesses.
export const LONGEVITY = {
  seeds: [7919, 23757, 63352, 1739456708, 101, 202], // the worlds run a thousand years (the three printed samples, the owner's world that stood still, and two more)
  years: 1000,
  still: 100, // heat death: so many years in a row in which nothing changed the map (`isShift`: bandits coming and going do not count)
  hands: 100, // ...or in which no place changed hands or sides and no kingdom rose or fell
  lairYears: 250, // a stronghold for ever: one that has stood longer than this
  settlements: 8, people: 5000, // runaway collapse: fewer settlements, or fewer people, than this in any year
  saveBytes: 400_000, // bloat: a world saved after the thousand years, with its people, is bigger than this (HEALTH.worldBytes; one is about 270 KB, of which its people are about 130: PEOPLE.lines.bytes holds them to 150)
  factions: 24, // bloat: the list of factions, dead kingdoms included, is ever longer than this
  risen: 2, fallen: 1, // frozen nations: fewer kingdoms than this rise, or fall, in a world's thousand years
  soakSeeds: [7919, 1739456708], soakYears: 10000, // the deep soak
};

/**
 * What the health tests hold every world to (tests/worldgen.test.ts; the owner's standing rule B3: "failing on a
 * world that is dead, collapsed, soft-locked, boring, too deadly, too slow to make, or over 500 KB saved"). Each
 * number is the line between a world worth living in and one that is not: Fable's first guesses.
 */
export const HEALTH = {
  seeds: 20, // worlds looked at
  years: 100, // how long each is run on after it is handed over, with nobody acting in it
  makeMs: 2000, // too slow to make: a world's whole pre-run takes longer than this (it takes about 30 ms)
  settlements: 6, // dead: fewer settlements than this on the first day
  alive: 5, // dead: fewer than this after the hundred years
  people: 3000, // collapsed: fewer people than this in the whole world, on the first day or after the hundred years
  cities: 6, // not a world of cities: more cities than this (only a capital becomes one; a kingdom that yields leaves its own behind, and up to four kingdoms stand)
  wild: 5, // not a full map: fewer wild places than this (there must be somewhere to go that nobody holds)
  past: 12, // boring: fewer than this many things that shaped the world in its history
  lively: { big: 5, worlds: 15 }, // boring: fewer than this many of the worlds have this many things that shape them in the hundred years after
  homeBlows: 10, // too deadly: the home village is sacked or taken more often than this in the hundred years
  // THE SAVE'S LINES (Phase 4, piece 0: the save moved to IndexedDB, and the 500 KB line of the old store went with it; docs/OVERWORLD_PHASE4.md, section 5)
  saveBytes: 2_000_000, // a whole save (one world lived in, the rest at rest on the shelf) over 2 MB
  worldBytes: 400_000, // one world that is lived in, with its people, over 400 KB
  saveReadMs: 150, // a save that takes longer than this to read and clean
  // (added with the owner's brief of 2026-12-23, archive N119)
  camps: 1, // no hook: fewer bandit camps or strongholds than this on the first day
  ruinWorlds: 8, // no hook: fewer than this many of the worlds have the ruins of an abandoned place still standing empty on the first day (every world has its ancient temple besides)
  reliefWorlds: 15, // nobody helps anybody: fewer than this many of the worlds see a relief army win in the hundred years
  quietYears: 30, // asleep: a stretch this long with nothing that shaped the world
  // (added with the owner's brief of 2026-12-23, archive N120: "~1 in 2–3 worlds per century ... so wars actually reshape borders without wiping the map")
  battleWars: 0.8, // phony wars: fewer than this share of the wars that lasted a summer had a battle (with three or four kingdoms, two at war may have no road to each other)
  // (moved with the owner's brief of 2026-12-23, archive N124, from 4 to 16: the map is 60% bigger, a king's host is meant to crack a border, and kingdoms fall. The owner, archive N125: "That's fine as is")
  fallWorlds: [8, 20] as [number, number], // wars that change nothing, or that wipe the map: fewer or more than this many of the worlds see a Town Hall fall in the hundred years
};
