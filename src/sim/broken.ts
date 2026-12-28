// BROKEN (Reset Pass 1, piece 1B: docs/ACT1_RESET_PLAN.md, 5.3; the owner, archive N153: "Losing all HP should
// leave you Broken", not "an instant soft reset").
//
// A fall to people or to beasts ON THE LAND leaves the party weak for a while: lighter blows, less health, slower
// legs (BROKEN in src/data/defeat.ts). A fall inside the Tower is as it was (the day and the bed: the owner's pick 4).
//
// - It is the LIFE's (`Run.broken`, a day it lasts until): saved, cleaned on load, and counted in the world's days.
// - What it weighs is told to each body as `Player.frail`, set each step from the life's (never saved), the way a
//   night's rest is: the sums of a blow, of health and of a stride read that and nothing else.
// - WHAT SHORTENS IT: a night in a bed and a sit at a sacred peak each cut what is left in half, once a day between
//   them (`easeBroken`); a healer mends all of it for gems (`mendBroken`).
// - The fall itself (the six hours lying where you fell, and who chose what) is src/sim/defeat.ts and src/sim/sim.ts:
//   they call `breakParty`.

import { BROKEN } from '../data/defeat';
import { refreshMaxHp } from './gear';
import type { Player, World } from './types';

/** Days of being Broken still to come (0: whole). */
export const brokenLeft = (w: World): number => Math.max(0, (w.run.broken?.until ?? 0) - w.overworld.day);
export const isBroken = (w: World): boolean => brokenLeft(w) > 0;

/** The party is Broken from now, for BROKEN.days (a second fall starts the count again; it never adds up). */
export function breakParty(w: World): void {
  w.run.broken = { until: w.overworld.day + BROKEN.days };
  stepBroken(w);
}

/** Cut what is left in half: a night in a bed, a sit at a sacred peak. Once a day between them. True if it did. */
export function easeBroken(w: World): boolean {
  const b = w.run.broken, left = brokenLeft(w), day = Math.floor(w.overworld.day);
  if (!b || left <= 0 || b.eased === day) return false;
  b.until = w.overworld.day + left / 2;
  b.eased = day;
  return true;
}

/** What a healer asks to mend it all, where the party stands: so many gems for each day left (at least one day's). */
export const mendPrice = (w: World, mult = 1): number => (isBroken(w) ? Math.max(1, Math.ceil(Math.max(1, brokenLeft(w)) * BROKEN.healer * mult)) : 0);
/** A healer mends it, for gems. False, and nothing happens, when the party is whole or cannot pay. */
export function mendBroken(w: World, p: Player, mult = 1): boolean {
  const ask = mendPrice(w, mult);
  if (ask <= 0 || p.gems < ask) return false;
  p.gems -= ask;
  delete w.run.broken;
  stepBroken(w);
  return true;
}

/** How long is left, in words for the HUD: "1 day and a half", "a few hours". */
export function brokenWords(w: World): string {
  const d = brokenLeft(w);
  if (d <= 0) return '';
  const h = Math.max(1, Math.round(d * 24));
  return h >= 36 ? `${Math.round(d * 2) / 2} days` : h >= 20 ? '1 day' : `${h} hour${h > 1 ? 's' : ''}`;
}

/** Each step: every body of the party is frail while the life is Broken, and whole again when its day comes. */
export function stepBroken(w: World): void {
  const on = isBroken(w);
  if (!on && w.run.broken) {
    delete w.run.broken;
    w.events.push({ type: 'notice', text: 'You are whole again: your strength is back.', color: 0x8ae86a });
  }
  for (const p of w.players) {
    if (!!p.frail === on) continue;
    if (on) p.frail = true; else delete p.frail;
    refreshMaxHp(p);
  }
}
