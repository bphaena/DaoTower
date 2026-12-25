// CRAFTING (V3 stage 2): the workbench in town turns what you gathered into food and qi fruits.
// The recipes are data (RECIPES in src/data/recipes.ts). Owner, 2026-12-18: one workbench, in the town.

import { GROUPS, RECIPES, THINGS, useText, type RecipeDef } from '../data/recipes';
import { addToPack, packCount, takeFromPack } from './inventory';
import { isMaterial } from './materials';
import type { Player } from './types';

export const recipeOf = (id: string): RecipeDef | undefined => RECIPES.find((r) => r.id === id);

/** How many of a need this player carries: of a thing, or of every thing that answers a group ("grain": wheat or wild millet). */
export const needCount = (p: Player, id: string): number => (GROUPS[id] ? GROUPS[id].of.reduce((n, of) => n + packCount(p, of), 0) : packCount(p, id));
/** A need's name. */
export const needName = (id: string): string => GROUPS[id]?.name ?? THINGS[id]?.name ?? id;
/** Take `n` of a need out of a pack: of a group, the first thing of it the pack holds, then the next. */
function takeNeed(p: Player, id: string, n: number): void {
  if (!GROUPS[id]) { takeFromPack(p, id, n); return; }
  for (const of of GROUPS[id].of) { const take = Math.min(n, packCount(p, of)); if (take > 0) { takeFromPack(p, of, take); n -= take; } }
}

export function canCraft(p: Player, r: RecipeDef): boolean {
  if (r.form && p.form !== r.form) return false; // elder blood: only that land's true monster knows how
  return Object.entries(r.needs).every(([id, n]) => needCount(p, id) >= n);
}

/** Make one batch. Nothing is taken unless everything is there. */
export function craft(p: Player, id: string): boolean {
  const r = recipeOf(id);
  if (!r || !canCraft(p, r)) return false;
  // (a thing made of one material is as pure as that material was: pine resin from pinewood)
  const from = Object.keys(r.needs), purity = isMaterial(r.id) && from.length === 1 && isMaterial(from[0]) ? p.purity[from[0]] : undefined;
  for (const [need, n] of Object.entries(r.needs)) takeNeed(p, need, n);
  addToPack(p, r.id, r.makes, purity);
  return true;
}

/** Everything this player has the makings of right now (for the workbench's prompt: a reason to walk over to it). */
export const craftable = (p: Player): RecipeDef[] => RECIPES.filter((r) => !r.at && canCraft(p, r));

/**
 * What a gathered thing is for, in a few words: what the workbench makes of it and what that does. Shown where the
 * thing is gathered, so nobody has to wonder (owner, 2026-12-21: "They don't seem to do anything I need right now").
 * Elder blood is left out: only a true monster makes it, and its recipe is told at the workbench.
 */
export function goesInto(id: string): string {
  const made = madeFrom(id);
  if (!made.length) return '';
  return made.map((r) => `${THINGS[r.id]?.name ?? r.id}${r.at ? ' (at a stove)' : ''}: ${useText(r.id) || 'a material'}`).join('; ');
}
/** The recipes a thing goes into, by itself or as one of a group. */
export const madeFrom = (id: string): RecipeDef[] => RECIPES.filter((r) => !r.form && Object.keys(r.needs).some((need) => need === id || !!GROUPS[need]?.of.includes(id)));