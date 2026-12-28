// THE TOWER'S LAW (Phase 3 of the overworld, piece 4; the owner, archive N141: "The Tower admits three cultivators at
// a time"): one number (TOWER.partyMost in src/data/balance.ts) and one check, asked where the gate is entered and
// where a pad leads up. WHO COUNTS: players, and from Phase 4 the companions who walk with them (Era 2's co-op is
// three too). A summoned skeleton is not a cultivator and does not count; militia, soldiers and anyone else who
// fights beside the party in the overworld never come in at all (a floor is loaded with no allies on it).

import { TOWER } from '../data/balance';
import type { World } from './types';

const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
const word = (n: number): string => WORDS[n] ?? String(n);

/** The party's companions (filled by src/sim/hire.ts, a layer above): how many walk with it, and what is done when one falls. */
export const FOLLOW: { count?: (w: World) => number; fell?: (w: World, hand: number) => void } = {};
/** How many cultivators the party is: its players, and the hired fighters who walk with them (Phase 4, piece 4). */
export const cultivators = (w: World): number => w.players.length + (FOLLOW.count?.(w) ?? 0);
/** Does the Tower let this party in? */
export const towerAdmits = (w: World): boolean => cultivators(w) <= TOWER.partyMost;
/** The law, in the world's words, as the gate says it. */
export const towerLawWords = (): string => `The Tower admits ${word(TOWER.partyMost)} cultivators at a time.`;
/** Why the gate is shut to this party (null: it is open). */
export function towerBars(w: World): string | null {
  const n = cultivators(w), over = n - TOWER.partyMost;
  return !towerAdmits(w) ? `${towerLawWords()} You are ${word(n)}: ${word(over)} must wait outside.` : null;
}
