// WHAT A PAUSED SCREEN MAY ASK FOR (Reset Pass 1, piece 1A: docs/ACT1_RESET_PLAN.md).
//
// While the game is paused no step runs, so the actions a menu pushes are never read. The pause screen's gear
// buttons and the HOUSEHOLD screen therefore called the rules' own functions straight from the screen: the one
// place where a button reached past `Action`. Now such a screen SENDS ACTIONS like every other, and hands them to
// `runPaused`, which runs them at once through `doAction`.
//
// Only the short list below may be sent that way: what you carry in which hand, and a word to one of your own
// hands. Nothing that moves the world (a purchase, a journey, a blow) can run while it stands still.
// (The dev cheats of the pause screen stay direct calls: they are test switches, not the game's rules.)

import { ACTIONS } from './actions';
import { dismissHand, setFollow, setWord } from './hire';
import { doAction } from './interact';
import { dropHand, dropSpare, handToSpare, spareToHand } from './spares';
import type { Action, World } from './types';

/** The actions a paused screen may send. */
export const PAUSED_ACTIONS: ReadonlySet<Action['type']> = new Set<Action['type']>(['spare', 'hand', 'dropSpare', 'roster']);

/** What the last paused action had to say for itself ('' when it simply did it): why it could not be done. */
let said = '';

ACTIONS.spare = (_w, p, a) => { if (!spareToHand(p, a.i, a.hand)) said = 'there is no such weapon'; };
ACTIONS.hand = (w, p, a) => { if (!(a.to === 'pack' ? handToSpare(p, a.hand) : dropHand(w, p, a.hand))) said = a.to === 'pack' ? 'your pack is full' : 'that hand is empty'; };
ACTIONS.dropSpare = (w, p, a) => { if (!dropSpare(w, p, a.i)) said = 'there is no such weapon'; };
ACTIONS.roster = (w, _p, a) => {
  if (a.what === 'follow' || a.what === 'wait') said = setFollow(w, a.id, a.what === 'follow');
  else if (a.what === 'dismiss') { if (!dismissHand(w, a.id)) said = 'nobody of that name serves you'; }
  else setWord(w.overworld, a.id, a.what === 'noword' ? null : a.what);
};

/**
 * Run these actions now, for this player, though the game is paused. An action that is not on the list is left
 * out. Gives back what each had to say: '' for one that was simply done, or why it could not be.
 */
export function runPaused(w: World, playerId: number, actions: readonly Action[]): string[] {
  const p = w.players.find((q) => q.id === playerId), out: string[] = [];
  if (!p) return out;
  for (const a of actions) {
    if (!PAUSED_ACTIONS.has(a.type)) continue;
    said = '';
    doAction(w, p, a);
    out.push(said);
  }
  return out;
}
