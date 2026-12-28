// SPARE WEAPONS (owner, 2026-12-20: "give reasons to own more than two weapons"; where they live: "A", a weapons
// part of the pack with a limit). They belong to a PLAYER, are carried and not fought with, and are saved. From
// here one can be put in your hands or dropped, and a weapon in your hands can be put in here or dropped (owner,
// 2026-12-21: "No way to drop weapons, or move them to or from inventory"); they are also fed to a slot machine.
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

/** Put spare number `i` in your hands. The weapon you were holding goes to your second slot if that is free,
 *  and takes the spare's place in the pack if it is not.
 *  `hand` 'offhand': straight into your SECOND slot instead (the owner, archive N153: "No way to equip a spare into
 *  the second slot"); what lay there takes the spare's place in the pack. */
export function spareToHand(p: Player, i: number, hand: Hand = 'weapon'): boolean {
  const g = p.spares[i];
  if (!g) return false;
  if (hand === 'offhand') {
    if (p.offhand) p.spares[i] = p.offhand; else p.spares.splice(i, 1);
    p.offhand = g;
    return true;
  }
  if (p.weapon && !p.offhand) { p.offhand = p.weapon; p.spares.splice(i, 1); }
  else if (p.weapon) p.spares[i] = p.weapon;
  else p.spares.splice(i, 1);
  equip(p, g);
  return true;
}

/** One of the two weapons you carry ready: the one in your hands, or the one in your second slot. */
export type Hand = 'weapon' | 'offhand';

/** Take the weapon out of a hand. Emptying your hands brings the second slot's weapon to them. */
function takeFromHand(p: Player, hand: Hand): Gear | null {
  const g = p[hand];
  if (!g) return null;
  if (hand === 'offhand') p.offhand = null;
  else { equip(p, p.offhand); p.offhand = null; }
  return g;
}

/** Put a weapon you carry ready into the pack (owner, 2026-12-21: "No way to ... move them to or from inventory").
 *  False, and nothing happens, when the pack is full or that hand is empty. */
export function handToSpare(p: Player, hand: Hand): boolean {
  if (sparesFull(p) || !p[hand]) return false;
  p.spares.push(takeFromHand(p, hand)!);
  return true;
}

/** Leave a weapon you carry ready on the ground at your feet (owner, 2026-12-21: "No way to drop weapons"). */
export function dropHand(w: World, p: Player, hand: Hand): boolean {
  const g = takeFromHand(p, hand);
  if (!g) return false;
  const pk = dropItem(w, p.x, p.y + 30, g, 0);
  pk.vx = 0; pk.vy = 0;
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
