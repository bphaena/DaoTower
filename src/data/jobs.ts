// THE JOBS OF RESIDENTS AND GRUNTS (Phase 4 of the overworld, piece 1; hands for hire are piece 4). A resident is
// packed (src/sim/cast.ts: a seed, a job, a wage, loyalty, strength, traits): his job is a row here. `wage`: gems a
// season. `fights`: he takes up arms (a guard answers a blow in a town; a grunt can be hired to follow). `share`: how
// often a place's residents have this job (a guard, a porter and a server come first, so the smallest place has them).

export interface JobDef { name: string; wage: number; fights?: true; share: number }
export const JOBS: Record<string, JobDef> = {
  guard: { name: 'guard', wage: 40, fights: true, share: 3 },
  server: { name: 'server', wage: 18, share: 2 },
  porter: { name: 'porter', wage: 22, share: 2 },
  farmer: { name: 'farmhand', wage: 16, share: 3 },
  hand: { name: 'forge hand', wage: 24, share: 1 },
  miner: { name: 'miner', wage: 26, share: 1 },
  cutter: { name: 'woodcutter', wage: 20, share: 1 },
  grunt: { name: 'sword for hire', wage: 60, fights: true, share: 1 },
};
/** The jobs in a fixed order (a resident keeps his job's place in this list: never reorder it, only add at the end). */
export const JOB_IDS = ['guard', 'server', 'porter', 'farmer', 'hand', 'miner', 'cutter', 'grunt'] as const;
/** The jobs the first residents of any place have, in order: so the smallest place has a guard, a server and a porter. */
export const FIRST_JOBS = ['guard', 'server', 'porter', 'farmer'] as const;

// ------------------------------------------------------------------ HANDS FOR HIRE (Phase 4 of the overworld, piece 4)
/**
 * WHAT THE PARTY CAN HIRE SOMEONE AS (docs/OVERWORLD_PHASE4.md, piece 4). A row: its name; the residents' jobs it is
 * hired from (`from`; none: any job that does not fight); the wage, as so many times the resident's own; `named`: the
 * one hired becomes a named person (the owner's trigger, archive N143: "hired as a lieutenant or steward"); `one`:
 * one of them a place; `follows`: he walks with the party instead of working in his place.
 */
export interface HireDef { name: string; from: readonly string[]; wage: number; named?: true; one?: true; follows?: true; does: string }
export const HIRES: Record<string, HireDef> = {
  farmhand: { name: 'farmhand', from: ['farmer', 'cutter', 'porter', 'miner'], wage: 1, does: 'cuts what is ripe in your plots here, keeps the harvest in the barn, and plants each plot again with what it bore' },
  keeper: { name: 'stallkeeper', from: ['server', 'porter', 'hand'], wage: 1.2, one: true, does: 'stands at your stall here: it takes half as much again of the trade that comes in by road' },
  steward: { name: 'steward', from: [], wage: 3, named: true, one: true, does: 'gathers every share that waits for you in this place into a strongroom with no limit of seasons, pays your hands, and answers a claim by your standing word' },
  fighter: { name: 'fighter', from: ['grunt'], wage: 1, follows: true, does: 'walks with you, on the land and into the Tower' },
};
export const HIRE_IDS = ['farmhand', 'keeper', 'steward', 'fighter'] as const;

export const HANDS = {
  recruitLoyalty: 35, // one who yielded on the road and asked to walk with you: how loyal he starts (0 to 100; src/sim/parley.ts)
  /** The party's household holds no more hands than this in one world (rule B5: the save's lines). */
  most: 24,
  /** Loyalty runs from 0 to 100. A season paid adds so much; a season unpaid takes so much; a kind word (small talk, a gift) adds so much, a few times a day. */
  paid: 4, unpaid: 25, word: 1, gift: 4,
  /** A hand whose loyalty is under this leaves when the season turns. */
  leaves: 15,
  /** A GREEDY hand whose loyalty is under this may rob you, once, and run: so often a season. (About three residents in ten are greedy: `greedy` in a hundred, by his seed. A named person: his greed at or over `greed`.) */
  robs: 40, robChance: 0.5, greedy: 30, greed: 40,
  /** The one who runs takes a road out of his place at this pace (a row of PARTY_KINDS: `runaway`). */
  runaway: 'runaway',
  /** A steward must have been at least this loyal a resident, and this old. */
  stewardLoyalty: 55, stewardAge: 25,
  /** A farmhand's barn holds so many things when no steward of yours is in the place (a steward's strongroom has no limit). */
  barn: 60,
  /** A STALLKEEPER: the stall takes so much more of the trade that comes in by road. */
  keeperMore: 0.5,
  /** FIGHTERS WHO FOLLOW (docs/OVERWORLD_PHASE4.md, section 5): one, or two at this Presence and over. */
  follow: 1, followMore: 2, presence: 4,
  /** A fighter's health and blows: as a place's militia (BATTLE.militia), at the level of the watch of the place that raised him; and so much more for each point of his own strength over ten. */
  perStrength: 0.02,
  /** A fighter who falls is carried out alive: he is fit again after so many days, and thinks the worse of his master. */
  hurtDays: 6, hurtLoyalty: 8,
  /** A hand goes home for good at this age. */
  old: 66,
  /** The loyalty words, from the lowest: under 15, 40, 60, 80, and over. */
  words: ['about to leave', 'restless', 'steady', 'loyal', 'devoted'], wordAt: [15, 40, 60, 80],
};
