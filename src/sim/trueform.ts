// D46-D56 — the true form. Pure sums over the record of finished lives; the numbers are in src/data/trueform.ts.

import { TRUE_FORM } from '../data/trueform';
import type { RunRecord } from './types';
import { pow } from './steady';

type Deeds = Pick<RunRecord, 'outcome' | 'difficulty' | 'level' | 'deaths'> & Partial<Pick<RunRecord, 'champions' | 'chests' | 'breakthroughs'>>;

/** D52, D42 — what one life is worth. Deeds done, never hours spent. Only a life that ascended is worth anything. */
export function lifeValue(r: Deeds): number {
  if (r.outcome !== 'ascended') return 0;
  const t = TRUE_FORM;
  const deeds = t.valueBase + r.level * t.valuePerLevel + (r.champions ?? 0) * t.valuePerChampion + (r.chests ?? 0) * t.valuePerChest + (r.breakthroughs ?? 0) * t.valuePerBreakthrough;
  return Math.round((deeds * (t.difficulty[r.difficulty] ?? 1)) / (1 + r.deaths * t.deathPenalty));
}

export interface TrueForm {
  lives: number; // lives that ascended
  power: number;
  level: number;
  boon: number; // what it gives the next life
  startGems: number;
  /** each ascended life, best first: its place in `records`, its value and how much of it counts */
  ranked: { index: number; value: number; weight: number; base: boolean }[];
}

/** D53-D55 — lives ranked by quality: the best counts in full, each one after it less. The base story always counts. */
export function trueForm(records: RunRecord[]): TrueForm {
  const t = TRUE_FORM;
  const lives = records.map((r, index) => ({ r, index })).filter((x) => x.r.outcome === 'ascended');
  const baseIndex = lives.length ? lives[0].index : -1;
  const ranked = lives
    .map((x) => ({ index: x.index, value: x.r.value ?? lifeValue(x.r), weight: 0, base: x.index === baseIndex }))
    .sort((a, b) => b.value - a.value);
  ranked.forEach((x, i) => { x.weight = Math.max(pow(t.rankDecay, i), x.base ? t.baseFloor : 0); });
  const power = Math.round(ranked.reduce((sum, x) => sum + x.value * x.weight, 0));
  const level = lives.length ? 1 + Math.floor(Math.sqrt(power / t.powerPerLevel)) : 0;
  return {
    lives: lives.length, power, level,
    boon: Math.min(t.boonCap, Math.max(0, level - 1) * t.boonPerLevel),
    startGems: Math.max(0, level - 1) * t.gemsPerLevel,
    ranked,
  };
}
