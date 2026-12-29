// THE IN-GAME WIKI (owner, 2026-12-22, archive N84: "It fills out as you find things, go places, and fight
// enemies. It will have all data on things like enemies after you kill enough of them (like weaknesses and
// abilities)"; N101: the first step of step 3; N105, "A": what it knows is kept across lives).
// Every number here is Fable's first guess. The rules that read it are in src/sim/wiki.ts.

import { AREAS, GROVE, HIDEOUT, type AreaKind } from './areas';
import type { Behavior } from './enemies';
import type { GroundId, MarkKind } from './overworld';
import { TRIAL, TRIAL_HINT, type TrialKind } from './trials';

export type WikiSection = 'enemies' | 'lands' | 'overworld' | 'places' | 'materials' | 'gear' | 'skills' | 'elements';

/** name: on its button; long: over its list of pages; blurb: told on a page you have not found yet. */
export const WIKI_SECTIONS: { id: WikiSection; name: string; long: string; blurb: string }[] = [
  { id: 'enemies', name: 'ENEMIES', long: 'ENEMIES, GUARDIANS AND RULERS', blurb: 'Hit one and it is listed. Kill more of its kind and the page fills in: how it fights, its numbers, its weaknesses.' },
  { id: 'lands', name: 'LANDS', long: 'THE LANDS OF THE TOWER', blurb: 'A land is listed when you first set foot in it. Each floor you reach is added to its page.' },
  { id: 'overworld', name: 'THE WORLD', long: 'THE WORLD OUTSIDE THE TOWER', blurb: 'The kinds of ground, settlement and landmark of the world. One is listed when you first stand in it.' },
  { id: 'places', name: 'PLACES', long: 'PLACES ON A FLOOR', blurb: 'The kinds of place a floor can hold. One is listed when you walk into it, and tells what it gives once you have cleared one.' },
  { id: 'materials', name: 'MATERIALS', long: 'THINGS YOU GATHER AND MAKE', blurb: 'Everything you gather, cook and brew. A thing is listed once it has been in your pack.' },
  { id: 'gear', name: 'GEAR', long: 'WEAPONS, PARTS AND PASSIVES', blurb: 'The kinds of weapon, what parts are made of, and the passives parts carry. Listed once you have carried one.' },
  { id: 'skills', name: 'SKILLS', long: 'WEAPON SKILLS AND ARTS', blurb: 'Weapon skills and the arts of robes and boots. Listed once a weapon you carry holds one, or you wear one.' },
  { id: 'elements', name: 'ELEMENTS', long: 'THE FIVE ELEMENTS', blurb: 'The five elements. One is listed when you enter a land made of it or carry a weapon that has it.' },
];

export const WIKI = {
  /** kills of one kind of enemy at which its page fills in: how it fights, then its numbers, then its weaknesses */
  kills: [1, 5, 15],
  /** the same for a guardian or a ruler, which you meet far less often */
  bossKills: [1, 1, 2],
  /** what each of those steps shows, told on the page while it is still to come */
  killWords: ['how it fights', 'its numbers', 'its weaknesses'],
  /** the most entries one player's wiki keeps in a save (there are far fewer things to know than this) */
  maxKeys: 600,
  /** how often what you carry is looked over for new things, in seconds */
  scanEvery: 1,
};

// THE WORLD OUTSIDE THE TOWER (Phase 1 of the overworld, piece 5; the owner's brief, archive N128: "unlocking pages as
// you visit places/landmarks"). A page is a KIND of thing (a ground, a size of settlement, a kind of landmark), never
// one place of one world: what the wiki knows is kept across lives and worlds. Its numbers are read from the game's
// own tables when the page is written (src/sim/wiki.ts).
export const GROUND_WORDS: Record<GroundId, { name: string; color: number; what: string }> = {
  plain: { name: 'Plain', color: 0x97b650, what: 'Open grass under a wide sky, with fields of grain and stacks of hay.' },
  valley: { name: 'Valley', color: 0x4c9a52, what: 'Green meadows thick with flowers, between gentle slopes.' },
  crossing: { name: 'River crossing', color: 0x5a9ae0, what: 'A river runs through it. Every road meets it at a bridge; nothing else crosses.' },
  forest: { name: 'Forest', color: 0x2c8a4a, what: 'Tall pines over a dark floor of needles, with grassy glades between.' },
  ridge: { name: 'Ridge', color: 0xb0a890, what: 'Bare rock, boulders and clumps of cliff, with thin grass between.' },
  pass: { name: 'Mountain pass', color: 0xc8d4e8, what: 'Grey stone between cliffs, with snow lying in the hollows.' },
  marsh: { name: 'Marsh', color: 0x8a9a4a, what: 'Mud, dark pools and reeds. The ground is firm only in patches.' },
};
export const MARK_WORDS: Record<MarkKind, { name: string; color: number; what: string }> = {
  tower: { name: 'The Tower', color: 0x7d6cff, what: 'It has stood in the middle of the world since its first day. Nobody settles at its foot. Its gate leads into the five lands; the waystone before it leads home.' },
  vein: { name: 'Spirit vein', color: 0x5ad8a0, what: 'Ore of rare purity runs through the ground here. Settlers come for it, and kingdoms go to war over it.' },
  peak: { name: 'Sacred peak', color: 0xc8d4e8, what: 'A height where the qi is dense. Hermits and ascetics climb it.' },
  deep: { name: 'Monsters\' deep', color: 0xff5a5a, what: 'Where beasts breed. Nobody settles it. Its beasts are stronger and more than anywhere else, and now and then they come out and empty a place nearby.' },
  temple: { name: 'Ancient temple', color: 0xc0a0ff, what: 'A ruin older than either kingdom. Nobody remembers who built it.' },
  sect: { name: 'Sect grounds', color: 0xffd23e, what: 'A small martial sect or clan holds this place and keeps to itself.' },
};
/**
 * What a landmark GIVES TODAY, told when you stand at it and press E (the owner, archive N153: "Hermit Crag is
 * confusing"; N154: the sacred peak is a place to meditate). Only what a rule of the game really does: a kind that
 * nothing reads yet says so.
 */
export const MARK_GIVES: Record<MarkKind, string> = {
  tower: 'Its gate leads into the five lands.',
  vein: 'A settlement that stands on it digs far richer ore, and its neighbours covet the ground.',
  peak: 'You may sit here and still your breath: your strain is cleared, and if you are Broken, what is left of it is cut in half. Once a day.',
  deep: 'Beasts stronger than the ground around it, and more of them. Now and then they come out.',
  temple: 'Nothing is known to come of it yet. It is here to be looked at.',
  sect: 'A school is seated here. Its master may take a student.',
};
/** By tier: 1 a settlement ... 4 a city. */
export const TIER_WORDS: { name: string; what: string }[] = [
  { name: 'Wilds', what: '' },
  { name: 'Settlement', what: 'A few houses round a Town Hall. No shop and no inn: only what its people built.' },
  { name: 'Village', what: 'A Town Hall, houses and a handful of buildings. No shop and no inn.' },
  { name: 'Town', what: 'A shop with shelves of its own, a blacksmith, an inn with a bed, and a carriage post.' },
  { name: 'City', what: 'All a town has, and its shop is luckier. A kingdom\'s capital is a city.' },
];
export const WILD_WORDS = {
  camp: { name: 'Bandit camp', color: 0xff8a7a, what: 'Bandits camp where no settlement stands, and rob the roads near them. Its band stands round the camp.', gives: 'Beat every bandit of the band and the camp is broken: it is gone from the world, the chronicle tells who did it, the settlements near speak of it, and the band\'s loot is yours. Beat only some, and they are back within weeks.' },
  hold: { name: 'Bandit stronghold', color: 0xff5a5a, what: 'A camp that has stood for years earns a name. Its band is larger and stronger, and a chief leads it.', gives: 'Broken like a camp, by beating every one of the band. Its chief always leaves a find, and its loot is richer.' },
  ruins: { name: 'Ruins', color: 0xc89a8a, what: 'What is left of a settlement its people abandoned. The world remembers its name, and for some years nobody settles there again.' },
  wall: 'A settlement that has built a wall has it round its whole edge, in stone, with a gatehouse at every road and a guard beside it. A second wall makes it a heavy one, with a tower at each corner.',
};

/**
 * HOW THE WORLD LIVES (Phase 2 of the overworld): five pages of THE WORLD, each found by doing the thing once. Only
 * the names and the first line are here: the numbers are written from the game's own tables in src/sim/wiki.ts.
 */
export const LIFE_WORDS = {
  market: { name: "A market's board", color: 0xffd27a, hint: 'Something that stands on a square', what: 'The board on a square lists the four goods a settlement lives on (food, ore, wood, luxuries) with what each costs there today, and why.' },
  price: { name: 'Prices', color: 0xffd27a, hint: 'Something a market teaches', what: 'Nothing has a fixed price. A place asks more for what it holds little of and less for what it has too much of, and each line on a board is a thing the world weighed.' },
  farm: { name: 'Farming and cooking', color: 0x9adf6a, hint: 'Something of the ground behind a house', what: 'A handful of a crop is its own seed: put it in a plot and it grows by the days of the world, whether you are there or not.' },
  deed: { name: 'Buildings of your own', color: 0x7fe0a0, hint: "Something of a Town Hall's ledger", what: 'At a Town Hall you can buy the deed of a farm, a mine, a sawmill, a workshop or a market, or build one in a free slot. It is yours, and your house\'s after you.' },
  found: { name: 'A settlement of your own', color: 0x7fe0a0, hint: 'Something of open ground', what: 'Where a stake stands on wild ground, a settlement can be founded: one in a world, yours and your house\'s after you.' },
  // Phase 3 of the overworld: the roads, a price on your head, a host, the Tower's law
  road: { name: 'The roads, and who walks them', color: 0xe8d09a, hint: 'Something of a gate in the edge of a place', what: 'Caravans, hired carriages, patrols and bandits\' bands walk the roads, each taking the days its road takes. Near you they are people on the road: watch them pass, walk beside them, or take a hand.' },
  wanted: { name: 'A price on your head', color: 0xff6a5a, hint: 'Something a robber learns', what: 'Rob somebody on a road, or draw steel on them, and let one of their people live to tell: the kingdom they belonged to (or their free town) puts a price on your head.' },
  host: { name: 'A host at your gates', color: 0xff4a3a, hint: 'Something that marches on a home', what: 'An army that comes for your home, or for a settlement you founded, marches there along the roads. Be in the place when it arrives, and you fight it at the gate.' },
  outlaw: { name: "An outlaw's camp", color: 0xff8a2e, hint: "Something of a beaten camp's fire", what: 'A bandit camp whose every bandit you have beaten can be broken at its fire, or kept: you are its chief. One camp in a world, yours and your house\'s after you.' },
  law: { name: "The Tower's law", color: 0xc0b4ff, hint: "Something of the Tower's gate", what: 'The Tower admits a few cultivators at a time, and no army: whoever fights beside you in the world outside stays outside.' },
};

const oneIn = (chance: number) => `about 1 floor in ${Math.round(1 / chance)}`;
/** The kinds of place a floor can hold (src/data/areas.ts): what it is, told when you walk into one, and what it gives, told once you have cleared one. */
export const PLACE_WORDS: Record<AreaKind, { name: string; color: number; what: string; gives: string }> = {
  camp: { name: 'War camp', color: 0xff8a2e, what: 'A camp of the land\'s people behind a broken palisade.', gives: 'Clear it out and its chest opens.' },
  shrine: { name: 'Sealed shrine', color: 0x5ac8ff, what: 'A shrine ringed by pools. Its keepers hold the seal.', gives: 'Defeat the keepers and the seal breaks: the shrine gives back health and qi.' },
  nest: { name: 'Ambush', color: 0xff5a5a, what: 'It looks empty, with a chest left out in the middle. It is not empty.', gives: `Walk up to the chest and ${AREAS.ambushWaves.length} waves come out, one after the other. Beat them all and the chest is yours.` },
  hall: { name: 'Ruined hall', color: 0xc8b8e0, what: 'A ruined hall: enemies shooting from behind its cover, and two chests.', gives: 'Clear it out and both chests open.' },
  arena: { name: 'Champion\'s ring', color: 0xffd23e, what: `A ring with a champion in it, ${AREAS.eliteLevels} level${AREAS.eliteLevels > 1 ? 's' : ''} above the floor. You can walk on by.`, gives: 'Beat it for what it carries, and for the key to the floor\'s vault.' },
  vault: { name: 'Locked vault', color: 0xffd23e, what: 'Three chests behind a door that needs a key. The champion of the floor holds it.', gives: 'Walk up to the door with the key. What its chests hold is luckier than anything else on the floor.' },
  hideout: { name: 'Hidden market', color: 0x7affc8, what: `A smith and a merchant in a walled nook, off the roads, on ${oneIn(HIDEOUT.chance)}. Nothing to fight. It is not on the map until you walk in; the line under the map says when one is near.`, gives: 'What the merchant sells is luckier than what the floor drops, and can be a tier better. The smith does a smith\'s work, and charges more than the one in town.' },
  trial: { name: 'Puzzle room', color: 0xc84dff, what: `A sealed room on ${oneIn(TRIAL.chance)}, not on the map. A puzzle somewhere on the floor opens it, and a warden waits inside, ${TRIAL.warden.levels} levels above the floor.`, gives: `Beat the warden for the chest behind it: far luckier than a plain one, ${TRIAL.chestGems} times the gems, and it can be a tier above what the floor drops.` },
  grove: { name: 'Rich ground', color: 0x9aff3a, what: `Six gathering spots of the floor's find close together, on ${oneIn(GROVE.chance)}, held by guards ${GROVE.levels} levels above the floor and a champion.`, gives: 'Clear the guards and gather in peace: six of the floor\'s find in one place.' },
};
/** The four puzzles, told once one of the kind has been solved. */
export const PUZZLE_WORDS: Record<TrialKind, string> = Object.fromEntries(Object.entries(TRIAL_HINT).map(([k, v]) => [k, v.replace(/^Sealed\. /, '')])) as Record<TrialKind, string>;

/** How each of the ten behaviours fights, in a line (the behaviours themselves are in src/sim/enemies.ts). */
export const BEHAVIOR_WORDS: Record<Behavior, string> = {
  lobber: 'Slow. It keeps its distance and throws single shots, three at a time on later floors.',
  lunger: 'It staggers in, winds up and lunges hard, and is dazed afterwards. The lunge can be parried.',
  fanner: 'It strafes at range and throws fans of shots. Every third attack is a sweeping stream.',
  bomber: 'Quick. It lobs something that lands where you stand and leaves a pool that slows you.',
  ringer: 'A tough elite that throws rings of shots in every direction.',
  swarmer: 'A fast pack that circles in and hits. It comes with a warlord.',
  warlord: 'A guardian. Cone sprays, bouncing shots and a walking barrage, and it rallies its warband. At half health its guards return and it spins and sprays.',
  duelist: 'A guardian that never walks: it darts. Fans, a slash you can parry, crossing lines of blade strikes, and a spiral of shots that cannot be parried.',
  sorcerer: 'A guardian. Curses, homing shots, lingering clouds, a closing cage, and it teleports. It has a second form with sweeping beams.',
  swordsman: 'One of the world\'s people who has learned the sword: a captain of the watch, a hall\'s master. He closes and cuts (the cut can be parried). Every third move he raises his blade, marked in crimson and gold, and comes straight on: that blow cannot be parried, so dash aside, and he is open after it. A master also sweeps a ring with one gap in it.',
  tyrant: 'A guardian. A stomp that sends out a shockwave, a bouncing fan, a charge that cannot be parried, falling fire, a great leap, and a counter stance.',
};
