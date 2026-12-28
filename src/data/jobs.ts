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
