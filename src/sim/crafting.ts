// CRAFTING (V3 stage 2): the workbench in town turns what you gathered into food and qi fruits.
// The recipes are data (RECIPES in src/data/recipes.ts). Owner, 2026-12-18: one workbench, in the town.

import { RECIPES, type RecipeDef } from '../data/recipes';
import { addToPack, packCount, takeFromPack } from './inventory';
import type { Player } from './types';

export const recipeOf = (id: string): RecipeDef | undefined => RECIPES.find((r) => r.id === id);

export function canCraft(p: Player, r: RecipeDef): boolean {
  if (r.form && p.form !== r.form) return false; // elder blood: only that land's true monster knows how
  return Object.entries(r.needs).every(([id, n]) => packCount(p, id) >= n);
}

/** Make one batch. Nothing is taken unless everything is there. */
export function craft(p: Player, id: string): boolean {
  const r = recipeOf(id);
  if (!r || !canCraft(p, r)) return false;
  for (const [need, n] of Object.entries(r.needs)) takeFromPack(p, need, n);
  addToPack(p, r.id, r.makes);
  return true;
}
