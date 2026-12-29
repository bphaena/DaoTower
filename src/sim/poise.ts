// POISE: THE FOOTING OF ONE WHO STANDS ON EVEN TERMS WITH YOU (Shot 1 of the `rune-tower` branch; archive N156).
//
// Chaff has none: a blow shoves it about and a jolt stuns it. A peer has footing. While it holds, a blow still
// hurts him, but it does not stop his hands and it barely moves him: so he hits back THROUGH a mashed kick or a
// string of plain strikes. Break it (heavy runes do: Force, Earth, Stagger, Armor-Crack) and he is staggered, open
// and hurt more, for a moment; then it is whole again. Left alone a while it comes back by itself.

import { RUNE_FEEL } from '../data/runes';
import { tuned } from './runes';
import type { Enemy, World } from './types';

export const hasPoise = (e: Enemy): boolean => (e.poiseMax ?? 0) > 0;
/** Is his footing holding right now: he has some, and he is not already staggered. */
export const firm = (e: Enemy): boolean => hasPoise(e) && e.stunT <= 0 && (e.poise ?? 0) > 0;

/** Give a body footing (a sparring partner's; nobody of the Tower has any). */
export function givePoise(w: World, e: Enemy, amount: number): void {
  e.poiseMax = amount * tuned(w, 'poise'); e.poise = e.poiseMax; e.poiseT = 99;
}

/**
 * A blow shakes his footing by `amount`. True: it BROKE. He is staggered, and it is whole again when he recovers.
 * `crack`: seconds for which his footing will not come back by itself (Armor-Crack).
 */
export function hitPoise(w: World, e: Enemy, amount: number, crack = 0): boolean {
  if (!hasPoise(e) || e.dead) return false;
  e.poiseT = 0;
  if (crack > 0) e.crackT = Math.max(e.crackT ?? 0, crack);
  if (e.stunT > 0) return false; // (already open: nothing more to break)
  e.poise = (e.poise ?? 0) - amount;
  if (e.poise > 0) return false;
  breakPoise(w, e);
  return true;
}
/** His footing is gone: he is staggered. */
export function breakPoise(w: World, e: Enemy, seconds = tuned(w, 'staggerTime')): void {
  e.stunT = Math.max(e.stunT, seconds);
  e.poise = e.poiseMax ?? 0; e.poiseT = 0;
  w.events.push({ type: 'rune', what: 'break', x: e.x, y: e.y - 40 });
}

/** One step of time for everybody's footing. */
export function stepPoise(w: World, dt: number): void {
  for (const e of w.enemies) {
    if (e.airT) e.airT = Math.max(0, e.airT - dt);
    if (!hasPoise(e) || e.dead) continue;
    e.poiseT = (e.poiseT ?? 0) + dt;
    if (e.crackT) { e.crackT = Math.max(0, e.crackT - dt); continue; }
    if (e.stunT <= 0) e.poise = Math.min(e.poiseMax!, (e.poise ?? 0) + (RUNE_FEEL.poiseTrickle + (e.poiseT >= RUNE_FEEL.poiseHold ? RUNE_FEEL.poiseRegen : 0)) * dt);
  }
}
