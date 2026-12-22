// SPARE WEAPONS (owner, 2026-12-20: "give reasons to own more than two weapons"; where they live: "A", a weapons
// part of the pack with a limit). They belong to a PLAYER, are carried and not fought with, and are saved. From
// here one can be put in your hands or dropped; later they are fed to a slot machine.
//
// How one gets in (owner, 2026-12-21, "A"): with a weapon in each hand, E on a weapon on the ground puts it in
// here, and HOLDING E swaps it into your hand instead. That part is in interact.ts (stepHold), beside E itself.
//
// What a death does follows the gear rule: Normal keeps them, Hard leaves them where you fell, Hardcore ends
// the journey. Numbers: SPARES in src/data/balance.ts.

import { SPARES } from '../data/balance';
import { WEAPON_BASES } from '../data/weapons';
import { dropItem } from './core';
import { equip } from './gear';
import type { Gear, Player, World } from './types';

export const sparesFull = (p: Player): boolean => p.spares.length >= SPARES.max;

/** Put a weapon among your spares. False, and nothing happens, when there is no room. */
export function addSpare(p: Player, g: Gear): boolean {
  if (sparesFull(p)) return false;
  p.spares.push(g);
  return true;
}

/** Put spare number `i` in your hands. The weapon you were holding takes its place among the spares. */
export function spareToHand(p: Player, i: number): boolean {
  const g = p.spares[i];
  if (!g) return false;
  if (p.weapon) p.spares[i] = p.weapon; else p.spares.splice(i, 1);
  equip(p, g);
  return true;
}

/** Leave spare number `i` on the ground at your feet. */
export function dropSpare(w: World, p: Player, i: number): boolean {
  const g = p.spares[i];
  if (!g) return false;
  p.spares.splice(i, 1);
  const pk = dropItem(w, p.x, p.y + 30, g, 0);
  pk.vx = 0; pk.vy = 0;
  return true;
}

/** Spares out of a save: only real weapons, and no more than fit. (`ok` is the save's own check of a weapon.) */
export function cleanSpares(raw: unknown, ok: (g: Gear) => boolean): Gear[] {
  if (!Array.isArray(raw)) return [];
  return (raw as Gear[]).filter((g) => !!g && typeof g === 'object' && g.baseId in WEAPON_BASES && ok(g)).slice(0, SPARES.max);
}
