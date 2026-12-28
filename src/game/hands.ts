// WHAT THE HAND WOULD USE THIS FRAME (Reset Pass 1, piece 1A): what E would use, and, with the weapon put up, what
// a click where the pointer is would use (src/sim/reach.ts). The scene asks once a frame; the HUD writes the
// prompt from it, the name-tags light the one it means, and the pointer turns to a hand over it. No rule lives here.

import type Phaser from 'phaser';
import { clickTarget, eTarget } from '../sim/sim';
import type { InteractTarget } from '../sim/interact';
import type { Player, World } from '../sim/types';

export interface Hands {
  /** what E would use */
  e: InteractTarget | null;
  /** what a click would use (only with the weapon put up) */
  click: InteractTarget | null;
}
export const NO_HANDS: Hands = { e: null, click: null };

/** The same thing or person? */
export const sameTarget = (a: InteractTarget | null, b: InteractTarget | null): boolean =>
  !!a && !!b && a.who === b.who && a.pickupId === b.pickupId && a.prop?.id === b.prop?.id && a.spot === b.spot && a.party === b.party;

/** `still`: a menu is open, or the game is paused (nothing can be used then). */
export function readHands(game: Phaser.Game, w: World, me: Player, aimX: number, aimY: number, still: boolean): Hands {
  const idle = still || me.dead || w.status !== 'playing';
  const h: Hands = idle ? NO_HANDS : { e: eTarget(w, me), click: me.sheathed ? clickTarget(w, me, aimX, aimY) : null };
  const cursor = h.click ? 'pointer' : '';
  if (game.canvas.style.cursor !== cursor) game.canvas.style.cursor = cursor;
  return h;
}
