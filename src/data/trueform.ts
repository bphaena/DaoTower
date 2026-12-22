// D46-D56 — the true form: the you that outlasts every life. Every number here is a tuning knob.
//
// Each life that ASCENDS has a value, worked out from deeds done (never from hours spent).
// The true form's power is its lives added up, ranked by value: the best counts in full and each
// one after it counts for less (D55). The very first life that ascended (the "base story") never
// counts for less than baseFloor, however many better lives come later (the owner's condition on D55).

import type { DifficultyId } from './balance';

export const TRUE_FORM = {
  // what a life is worth
  valueBase: 100, // for ascending at all
  valuePerLevel: 3, // cultivation level reached
  valuePerChampion: 5, // champions (mini bosses) killed
  valuePerChest: 2,
  valuePerBreakthrough: 4,
  deathPenalty: 0.04, // each death divides the value by (1 + this)
  difficulty: { normal: 1, hard: 1.5, hardcore: 2.5 } as Record<DifficultyId, number>, // D42

  // how lives add up
  rankDecay: 0.6, // the 2nd best life counts 60%, the 3rd 36%, ...
  baseFloor: 0.5, // the first ascended life always counts at least this much

  // what the true form gives the next life (D50: "nerfed, but stronger than your first time")
  powerPerLevel: 40, // true form level = 1 + the square root of (power / this)
  boonPerLevel: 0.08, // +8% strain tolerance per true form level above 1 (owner, 2026-12-21, N76: tolerance in place of health and damage)
  boonCap: 1.5,
  gemsPerLevel: 40, // extra starting gems per true form level above 1
};
