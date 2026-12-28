// THE THREE PILLARS (Phase 4 of the overworld, piece 3; the owner, archive N141 fix 3 and N149). MIGHT is no new
// number: it is the level, said as a word (`realmName`). PERCEPTION and PRESENCE belong to the life (`Run.pillars`),
// begin at 2 and grow by what the party does: marks earned by the rules of a conversation (src/sim/dialogue.ts), and
// by later pieces. They are read by a conversation's sum, by what a person's page shows, and by how far off a
// party of the roads is known for what it is.

import { TILE } from '../data/balance';
import { PILLARS } from '../data/lines';
import { realmName } from './core';
import type { Player, Run, World } from './types';

export interface Pillars { per: number; pre: number; perMarks: number; preMarks: number }
export type Pillar = 'per' | 'pre';
export const PILLAR_NAMES: Record<Pillar, string> = { per: 'Perception', pre: 'Presence' };

const whole = (x: unknown, lo: number, hi: number, d: number): number => (typeof x === 'number' && Number.isFinite(x) ? Math.max(lo, Math.min(hi, Math.floor(x))) : d);
/** The life's two pillars (made, if the life had none: one begun before piece 3). */
export function pillarsOf(run: Run): Pillars {
  return (run.pillars ??= { per: PILLARS.start, pre: PILLARS.start, perMarks: 0, preMarks: 0 });
}
/** Read without making (for a screen). */
export const pillarsNow = (run: Run): Pillars => run.pillars ?? { per: PILLARS.start, pre: PILLARS.start, perMarks: 0, preMarks: 0 };
/** How many marks the next step takes. */
export const marksFor = (step: number): number => PILLARS.marks * step;

/** A life out of a save: its pillars are whole numbers in their bounds, or they are not there. */
export function cleanPillars(run: Run): void {
  const p = run.pillars as Pillars | undefined;
  if (p === undefined) return;
  if (!p || typeof p !== 'object') { delete run.pillars; return; }
  run.pillars = { per: whole(p.per, 1, PILLARS.most, PILLARS.start), pre: whole(p.pre, 1, PILLARS.most, PILLARS.start), perMarks: whole(p.perMarks, 0, 1e6, 0), preMarks: whole(p.preMarks, 0, 1e6, 0) };
}

/** A pillar is a step or more higher at once (the Fate Prelude: src/sim/prelude.ts), never past the most it can be. */
export function raisePillar(run: Run, k: Pillar, n: number): void {
  const p = pillarsOf(run);
  p[k] = Math.max(1, Math.min(PILLARS.most, p[k] + Math.floor(n)));
}

/** The party earns marks toward a pillar. When a step is reached the game says so. */
export function mark(w: World, k: Pillar, n: number): void {
  if (!(n > 0)) return;
  const p = pillarsOf(w.run), at = k === 'per' ? 'per' : 'pre', marks = k === 'per' ? 'perMarks' : 'preMarks';
  if (p[at] >= PILLARS.most) return;
  p[marks] += Math.floor(n);
  while (p[at] < PILLARS.most && p[marks] >= marksFor(p[at])) {
    p[marks] -= marksFor(p[at]);
    p[at] += 1;
    w.events.push({ type: 'notice', text: `Your ${PILLAR_NAMES[k]} grows: ${p[at]}.`, color: 0x9ad8ff });
  }
  if (p[at] >= PILLARS.most) p[marks] = 0;
}

/** MIGHT, in a word: the realm of the one who asks. */
export const mightWord = (p: Player): string => realmName(p.level);

/** PERCEPTION ON THE ROAD: from how far off (pixels) the party reads what a party of the roads is. */
export const readsFrom = (w: World): number => (PILLARS.readTiles + PILLARS.readPer * pillarsNow(w.run).per) * TILE;

/** The pillars in one line, for a screen. */
export function pillarsLine(w: World, p: Player): string {
  const s = pillarsNow(w.run);
  return `Might: ${mightWord(p)}  ·  Perception ${s.per}  ·  Presence ${s.pre}`;
}
