// THE IN-GAME WIKI (owner, 2026-12-22, archive N84: "It fills out as you find things, go places, and fight
// enemies. It will have all data on things like enemies after you kill enough of them (like weaknesses and
// abilities)"; N101: the first step of step 3; N105, "A": what it knows is kept across lives).
// Every number here is Fable's first guess. The rules that read it are in src/sim/wiki.ts.

import { AREAS, GROVE, HIDEOUT, type AreaKind } from './areas';
import type { Behavior } from './enemies';
import { TRIAL, TRIAL_HINT, type TrialKind } from './trials';

export type WikiSection = 'enemies' | 'lands' | 'places' | 'materials' | 'gear' | 'skills' | 'elements';

/** name: on its button; long: over its list of pages; blurb: told on a page you have not found yet. */
export const WIKI_SECTIONS: { id: WikiSection; name: string; long: string; blurb: string }[] = [
  { id: 'enemies', name: 'ENEMIES', long: 'ENEMIES, GUARDIANS AND RULERS', blurb: 'Hit one and it is listed. Kill more of its kind and the page fills in: how it fights, its numbers, its weaknesses.' },
  { id: 'lands', name: 'LANDS', long: 'THE LANDS OF THE TOWER', blurb: 'A land is listed when you first set foot in it. Each floor you reach is added to its page.' },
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
  duelist: 'A guardian that never walks: it darts. Fans, a slash you can parry, crossing lines of blade strikes, and a spiral of shots.',
  sorcerer: 'A guardian. Curses, homing shots, lingering clouds, a closing cage, and it teleports. It has a second form with sweeping beams.',
  tyrant: 'A guardian. A stomp that sends out a shockwave, a bouncing fan, a charge that cannot be parried, falling fire, a great leap, and a counter stance.',
};
