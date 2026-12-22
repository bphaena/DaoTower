// PRACTICE (owner, 2026-12-21, archive N69 to N71): every row of the table of skills that has a rest time has a
// practice level of its own. Each use is practice, and each level takes a share off the rest time, until at the
// top "it becomes spammable with your strain bar as the limit". The numbers are PRACTICE in src/data/skilltable.ts.
// For this life only (carrying it between lives is parked with the rest of per-skill proficiency).

import { PRACTICE, SKILL_TABLE } from '../data/skilltable';
import type { Player, World } from './types';

const levelOf = (xp: number): number => { let l = 1; while (l < PRACTICE.levels.length && xp >= PRACTICE.levels[l]) l++; return l; };

/** Your practice with one row of the table: 1 to 10. */
export const practiceLevel = (p: Player, rowId: string): number => levelOf(p.practice[rowId] ?? 0);
/** How far along the present level, 0 to 1 (1 at the top). */
export function practiceAlong(p: Player, rowId: string): number {
  const xp = p.practice[rowId] ?? 0, l = levelOf(xp), t = PRACTICE.levels;
  return l >= t.length ? 1 : (xp - t[l - 1]) / (t[l] - t[l - 1]);
}
/** Is this a row that practice shortens? (One with a rest time.) */
export const practised = (rowId: string): boolean => (SKILL_TABLE[rowId]?.rest ?? 0) > 0;
/** The rest a use of this asks for now. `base`: its rest unpractised, where that is not the table's (boots change a kick's). */
export function restOf(p: Player, rowId: string, base: number = SKILL_TABLE[rowId]?.rest ?? 0): number {
  const row = SKILL_TABLE[rowId];
  if (!row) return base;
  return Math.max(Math.min(base, PRACTICE.floor[row.key] ?? 0), base * (PRACTICE.rest[practiceLevel(p, rowId) - 1] ?? 0));
}
/** It was used: practice grows. */
export function gainPractice(w: World, p: Player, rowId: string): void {
  const row = SKILL_TABLE[rowId];
  if (!row || row.rest <= 0) return;
  const before = practiceLevel(p, rowId);
  p.practice[rowId] = Math.round(((p.practice[rowId] ?? 0) + PRACTICE.perUse + PRACTICE.perRest * row.rest) * 100) / 100;
  const now = practiceLevel(p, rowId);
  if (now > before) w.events.push({ type: 'practice', row: rowId, level: now, playerId: p.id });
}
