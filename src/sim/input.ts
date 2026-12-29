// What a player's input means across steps. A screen that runs several steps in one frame gives each of them the
// same InputCmd; a key PRESS (as opposed to a key held down) must count for the first of those steps only.

import type { InputCmd } from './types';

/**
 * A step has seen this command: use up every one-shot press in it, so that the next step of the same frame does not
 * see the same press again (outside review, 2026-12-20, bug 1). What is HELD stays: moving, aiming, firing, kicking.
 * Every field of InputCmd that is not held is a press and belongs here.
 */
export function spendPresses(cmd: InputCmd): void {
  cmd.dash = cmd.parry = cmd.switchWeapon = cmd.reload = cmd.interact = cmd.art = false;
  cmd.form = cmd.swapSet = false;
  cmd.map = false; if (cmd.click) cmd.click = false;
  cmd.belt = cmd.skill = cmd.slot = 0;
  cmd.actions = [];
  if (cmd.rune) cmd.rune = 0;
  if (cmd.wskill) cmd.wskill = false;
}
