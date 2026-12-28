// WHAT AN ACTION DOES, BY ITS TYPE (Reset Pass 1: docs/ACT1_RESET_PLAN.md, section 8).
//
// `doAction` (src/sim/interact.ts) has one long list of everything a menu can ask for. A NEW action does not go on
// that list: the file of the system it belongs to puts a row here, and `doAction` looks here first. So a new system
// brings its own actions with it, and interact.ts does not grow.
//
// A row is told the action whether or not a menu is open: it checks what it needs itself.

import type { Action, Player, World } from './types';

export type ActionRow<T extends Action['type']> = (w: World, p: Player, a: Extract<Action, { type: T }>) => void;
export const ACTIONS: { [T in Action['type']]?: ActionRow<T> } = {};

/** The row for this action, if a system has one. */
export const actionRow = (a: Action): ((w: World, p: Player, a: Action) => void) | undefined => ACTIONS[a.type] as ((w: World, p: Player, a: Action) => void) | undefined;
