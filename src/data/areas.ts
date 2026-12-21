// KEY AREAS (V3 stage 1). A tower floor is a few hand-designed places joined by roads, and each
// place has something to do in it. Everything here is data: to add a kind of place, draw its
// template below and add it to each land's set. No rules code changes.
//
// A template is a small picture in letters, one letter a tile:
//   (space)  leave the land as it is (on a floor of rooms: open floor)
//   .        open ground
//   #        wall
//   o        low cover (blocks walking, shots fly over)
//   ~        pool (water, lava, bog: walk round it, shoot across it)
//   T        tall scenery
//   e        an enemy stands here            L   its leader stands here
//   C        a chest                         S   the shrine (a seal)
//   D        a vault door (locked)           r   a resource will be here (stage 2)
//   B        a blacksmith stands here        M   a merchant stands here (the hidden market)
//   P K G i  the pieces of a puzzle room's puzzle (src/data/trials.ts)

import { TRIAL_ROOMS } from './trials';

// what there is to do in an area
export type AreaActivity = 'clear' | 'ambush' | 'seal' | 'vault' | 'elite' | 'haven' | 'trial' | 'grove';
export type AreaKind = 'camp' | 'shrine' | 'nest' | 'hall' | 'arena' | 'vault' | 'hideout' | 'trial' | 'grove';
export type Side = 'N' | 'S' | 'E' | 'W';

export interface AreaTemplate {
  rows: string[];
  activity: AreaActivity;
  gates: Side[]; // the sides a road may come in by (the middle three tiles of that side are opened)
  hidden?: boolean; // never one of a floor's listed areas: no road leads to it and the map does not show it until you walk in
}

export const AREA_TEMPLATES: Record<AreaKind, AreaTemplate> = {
  // a war camp behind a broken palisade. Clear it and its chest opens.
  camp: {
    activity: 'clear', gates: ['N', 'S', 'E', 'W'],
    rows: [
      ' ####.......#### ',
      ' #.............# ',
      ' #..e..T.T..e..# ',
      '.................',
      '....o...C...o....',
      '......e.L.e......',
      '....o.......o....',
      '.................',
      ' #..e..r.r..e..# ',
      ' #.............# ',
      ' ####.......#### ',
    ],
  },
  // a shrine ringed by pools. Its keepers hold the seal.
  shrine: {
    activity: 'seal', gates: ['N', 'S', 'E', 'W'],
    rows: [
      '...............',
      '..T....e....T..',
      '....~~...~~....',
      '....~.....~....',
      '..e....S....e..',
      '....~..C..~....',
      '....~~...~~....',
      '..T....e....T..',
      '...r.......r...',
      '...............',
    ],
  },
  // looks empty, with a chest left in the middle. It is not empty.
  nest: {
    activity: 'ambush', gates: ['N', 'S', 'E', 'W'],
    rows: [
      '   .........   ',
      ' ..o.......o.. ',
      '...e.......e...',
      '..o....r....o..',
      '......o.o......',
      '...e...C...e...',
      '......o.o......',
      '..o....r....o..',
      '...e.......e...',
      ' ..o.......o.. ',
      '   .........   ',
    ],
  },
  // a ruined hall: enemies shooting from behind its cover, and two chests.
  hall: {
    activity: 'clear', gates: ['N', 'S', 'E', 'W'],
    rows: [
      '######.......######',
      '#.................#',
      '#..T...e...e...T..#',
      '#.................#',
      '...oo...T.T...oo...',
      '.....e...L...e.....',
      '...oo...C.C...oo...',
      '#.................#',
      '#..T...r...r...T..#',
      '#.................#',
      '######.......######',
    ],
  },
  // a ring with a champion in it. Optional. It holds the key to the floor's vault.
  arena: {
    activity: 'elite', gates: ['N', 'S', 'E', 'W'],
    rows: [
      '    .........    ',
      '  ..##.....##..  ',
      ' ..#.........#.. ',
      '..#...o...o...#..',
      '..#...........#..',
      '......e...e......',
      '........L........',
      '......r...r......',
      '..#...........#..',
      '..#...o...o...#..',
      ' ..#.........#.. ',
      '  ..##.....##..  ',
      '    .........    ',
    ],
  },
  // a locked vault: three chests behind a door that needs a key.
  vault: {
    activity: 'vault', gates: ['S'],
    rows: [
      '###############',
      '#..C...C...C..#',
      '#.............#',
      '#...o.....o...#',
      '#.............#',
      '######DDD######',
      '...............',
      '...e...r...e...',
      '...............',
    ],
  },
  // the hidden market: a smith and a merchant in a walled nook, off the roads. Nothing to fight (owner, 2026-12-18).
  hideout: {
    activity: 'haven', gates: ['S'], hidden: true,
    rows: [
      '###########',
      '#.........#',
      '#..B...M..#',
      '#.........#',
      '#.o.....o.#',
      '#.........#',
      '####...####',
    ],
  },
  // a puzzle room: a puzzle opens it, a warden waits inside (owner, 2026-12-19). Its room depends on the puzzle: src/data/trials.ts
  trial: { activity: 'trial', gates: ['S'], hidden: true, rows: TRIAL_ROOMS.braziers },
  // rich ground: six gathering spots of the floor's find close together, held by strong guards and a champion (owner,
  // 2026-12-20: "spots in floors that are resource nodes guarded by harder enemies"). About one floor in two; it is
  // tucked off the roads like the market, but it is on the map from the start (src/sim/grove.ts)
  grove: {
    activity: 'grove', gates: ['N', 'S', 'E', 'W'],
    rows: [
      '.............',
      '..T..r.r..T..',
      '....e...e....',
      '..r...L...r..',
      '....e...e....',
      '..T..r.r..T..',
      '.............',
    ],
  },
};

/** What a player is told on walking into an area, by what there is to do there. */
export const ACTIVITY_HINT: Record<AreaActivity, string> = {
  clear: 'Clear it out to open its chest',
  ambush: 'A chest, left out in the open...',
  seal: 'Defeat its keepers to break the seal: the shrine gives back health and qi',
  vault: 'Locked. A champion on this floor holds the key',
  elite: 'A champion waits here. Beat it for what it carries, or walk on by',
  haven: 'A smith and a merchant, hiding from the tower. Walk up and press E',
  trial: 'Sealed. Something on this floor opens it',
  grove: 'Rich ground: six gathering spots, and strong guards. Clear them to gather in peace',
};

/** One land's version of a kind of area: its name there, and who lives in it. */
export interface AreaSpec {
  name: string;
  enemies: string[]; // the enemy at each 'e' spot, in turn
  leader?: string; // the enemy at the 'L' spot (default: the first of `enemies`)
  champion?: boolean; // the leader is a champion
  hp?: number; speed?: number; damage?: number; // what living here does to them
  smith?: string; merchant?: string; // the hidden market: what this land's smith and merchant are called
}

// the six parts every land's enemies play (see src/data/enemies.ts)
interface Roles { lobber: string; lunger: string; fanner: string; bomber: string; ringer: string; swarmer: string }

/** The usual mix for each kind of area. A land can change any of it. */
function standard(r: Roles, names: Record<Exclude<AreaKind, 'hideout'>, string>, hide: { name: string; smith: string; merchant: string }, over: Partial<Record<AreaKind, Partial<AreaSpec>>> = {}): Record<AreaKind, AreaSpec> {
  const base: Record<AreaKind, AreaSpec> = {
    // a mixed warband with a champion at its fire
    camp: { name: names.camp, enemies: [r.lunger, r.lobber, r.lunger, r.fanner], leader: r.lunger, champion: true },
    // spell casters, tougher than most, who keep their distance
    shrine: { name: names.shrine, enemies: [r.fanner, r.bomber, r.fanner, r.lobber], hp: 1.3 },
    // a rush of small fast things
    nest: { name: names.nest, enemies: [r.swarmer, r.swarmer, r.lunger, r.swarmer, r.swarmer, r.lunger], speed: 1.15 },
    // shooters behind cover, led by something big
    hall: { name: names.hall, enemies: [r.lobber, r.fanner, r.lobber, r.bomber], leader: r.ringer, damage: 1.1 },
    // one champion and its two seconds
    arena: { name: names.arena, enemies: [r.lunger, r.fanner], leader: r.ringer, champion: true, hp: 1.2 },
    // the vault's guards stand outside the door
    vault: { name: names.vault, enemies: [r.lunger, r.bomber] },
    // nobody to fight: the two who keep it
    hideout: { ...hide, enemies: [] },
    // a puzzle room holds one warden, alone: the land's biggest, and a champion
    trial: { name: names.trial, enemies: [r.ringer], leader: r.ringer, champion: true },
    // rich ground: a strong band round a champion (all of them GROVE.levels above the floor)
    grove: { name: names.grove, enemies: [r.lunger, r.fanner, r.lunger, r.lobber], leader: r.ringer, champion: true },
  };
  for (const k of Object.keys(over) as AreaKind[]) base[k] = { ...base[k], ...over[k] };
  return base;
}

export const LAND_AREAS: Record<string, Record<AreaKind, AreaSpec>> = {
  demons: standard(
    { lobber: 'imp', lunger: 'hellhound', fanner: 'cultist', bomber: 'witch', ringer: 'brute', swarmer: 'fiendling' },
    { camp: 'Raider Camp', shrine: 'Blood Shrine', nest: 'Hound Pit', hall: 'Ruined Hall', arena: 'Fighting Pit', vault: 'Brimstone Vault', trial: 'Chained Gate', grove: 'Ember Field' },
    { name: 'Cinder Market', smith: 'Demon Blacksmith', merchant: 'Horned Pedlar' },
    { nest: { enemies: ['hellhound', 'fiendling', 'hellhound', 'fiendling', 'hellhound', 'fiendling'] } },
  ),
  undead: standard(
    { lobber: 'bonearcher', lunger: 'ghoul', fanner: 'wraith', bomber: 'plaguebearer', ringer: 'deathknight', swarmer: 'skeleton' },
    { camp: 'Grave Camp', shrine: 'Soul Shrine', nest: 'Open Graves', hall: 'Fallen Chapel', arena: 'Duelling Ground', vault: 'Sealed Crypt', trial: 'Bricked Tomb', grove: 'Barrow Garden' },
    { name: 'Grave Market', smith: 'Bone Smith', merchant: 'Skeleton Trader' },
    { camp: { enemies: ['bonehound', 'bonearcher', 'ghoul', 'bonearcher'], leader: 'ghoul' }, hall: { enemies: ['wraith', 'bonearcher', 'wraith', 'plaguebearer'] } },
  ),
  swamp: standard(
    { lobber: 'slinger', lunger: 'warg', fanner: 'shaman', bomber: 'sapper', ringer: 'crusher', swarmer: 'runt' },
    { camp: 'Goblin Camp', shrine: 'Bog Totem', nest: 'Warg Den', hall: 'Drum Hall', arena: 'Orc Ring', vault: 'Loot Hoard', trial: 'Drowned Door', grove: 'Fat Bog' },
    { name: 'Bog Market', smith: 'Orc Tinker', merchant: 'Goblin Fence' },
    { nest: { enemies: ['warg', 'runt', 'warg', 'runt', 'warg', 'runt'] }, vault: { enemies: ['sapper', 'sapper'] } },
  ),
  spiders: standard(
    { lobber: 'spitter', lunger: 'cavespider', fanner: 'weaver', bomber: 'venomsac', ringer: 'silkguard', swarmer: 'spiderling' },
    { camp: "Hunters' Camp", shrine: 'Silk Altar', nest: 'Egg Nest', hall: 'Woven Hall', arena: 'Web Arena', vault: 'Cocoon Vault', trial: 'Silk-Bound Hollow', grove: 'Glowing Hollow' },
    { name: 'Silk Market', smith: 'Chitin Smith', merchant: 'Silk Trader' },
    { camp: { enemies: ['cavespider', 'spitter', 'cavespider', 'spitter'], leader: 'cavespider' }, nest: { enemies: ['spiderling', 'spiderling', 'spiderling', 'spiderling', 'spiderling', 'cavespider'], speed: 1.25 } },
  ),
  spire: standard(
    { lobber: 'apprentice', lunger: 'armor', fanner: 'hexer', bomber: 'alchemist', ringer: 'golem', swarmer: 'homunculus' },
    { camp: 'Guard Post', shrine: 'Rune Shrine', nest: 'Vat Room', hall: 'Lecture Hall', arena: 'Proving Circle', vault: 'Locked Study', trial: 'Warded Chamber', grove: 'Walled Garden' },
    { name: 'Back Room', smith: 'Rune Smith', merchant: 'Runaway Apprentice' },
    { camp: { enemies: ['armor', 'apprentice', 'armor', 'apprentice'], leader: 'armor' }, hall: { enemies: ['hexer', 'apprentice', 'hexer', 'apprentice'] } },
  ),
};

// The knobs.
export const AREAS = {
  apart: 7, // tiles of open land kept between two areas
  fromSpawn: 13, // no area closer than this many tiles to where you arrive
  roadWidth: 3,
  roomPad: 2, // on a floor of rooms: clear floor between an area and its room's walls
  ambushTrigger: 150, // an ambush springs when a player comes this close to the bait
  ambushWaves: [0.5, 0.7, 1], // how much of the nest comes out in each wave
  ambushGap: 1.4, // seconds between one wave falling and the next arriving
  eliteLevels: 1, // an arena's champion is this many levels higher again
  clearXp: 24, // cultivation for clearing an area, at level 1 (grows like an enemy's)
  vaultLuck: 2, // a vault's chests are this much luckier
  wanderers: { min: 1, max: 2, fromArea: 300 }, // loose enemies between the areas, in ones and twos
  doorReach: 130, // a vault opens when the key comes this close
};

// Rich ground (owner, 2026-12-20; answer "A": about one floor in two, and the usual gathering spots stay).
export const GROVE = {
  chance: 0.5, // how many tower floors have one (never a throne room)
  levels: 2, // its guards are this many levels above the floor
};

// The hidden market (owner, 2026-12-18: "a secrete shop or blacksmith to some floors").
export const HIDEOUT = {
  smellNear: 18, // within this many tiles the hint says the market is close
  chance: 1 / 3, // how many tower floors hide one (never a throne room)
  fromRoad: 4, // on a natural floor: no road within this many tiles of it
  stock: 3, // things the merchant has for sale
  luck: 3, // how much luckier its stock is than what the floor drops...
  capBonus: 1, // ...and it may be this many rarity tiers above what the floor can drop
  floorBelowCap: 1, // nothing it sells is more than this many tiers below the best the floor can drop (and never the lowest tier)
  priceMult: 2.2, // price = the thing's gem value x this (the town's shop: 1.6)
  repairMarkup: 1.5, // a smith inside the tower charges this much more than the one in town
};

