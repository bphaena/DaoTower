// CRAFTING (V3 stage 2): the workbench in town turns what you gathered into food and qi fruits.
// The recipes are data (RECIPES in src/data/recipes.ts). Owner, 2026-12-18: one workbench, in the town.

import { RECIPES, THINGS, useText, type RecipeDef } from '../data/recipes';
import { addToPack, packCount, takeFromPack } from './inventory';
import { isMaterial } from './materials';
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
  // (a thing made of one material is as pure as that material was: pine resin from pinewood)
  const from = Object.keys(r.needs), purity = isMaterial(r.id) && from.length === 1 && isMaterial(from[0]) ? p.purity[from[0]] : undefined;
  for (const [need, n] of Object.entries(r.needs)) takeFromPack(p, need, n);
  addToPack(p, r.id, r.makes, purity);
  return true;
}

/** Everything this player has the makings of right now (for the workbench's prompt: a reason to walk over to it). */
export const craftable = (p: Player): RecipeDef[] => RECIPES.filter((r) => canCraft(p, r));

/**
 * What a gathered thing is for, in a few words: what the workbench makes of it and what that does. Shown where the
 * thing is gathered, so nobody has to wonder (owner, 2026-12-21: "They don't seem to do anything I need right now").
 * Elder blood is left out: only a true monster makes it, and its recipe is told at the workbench.
 */
export function goesInto(id: string): string {
  const made = RECIPES.filter((r) => !r.form && r.needs[id]);
  if (!made.length) return '';
  return made.map((r) => `${THINGS[r.id]?.name ?? r.id}: ${useText(r.id)}`).join('; ');
}