// THE FALL ON THE LAND (Reset Pass 1, piece 1B: docs/ACT1_RESET_PLAN.md, 5.3; the owner, archive N153: "Losing all
// HP should leave you Broken", not "an instant soft reset").
//
// Where the whole party falls OUTSIDE the Tower (on the land, in a place, in a room of one), it is not carried to its
// bed a day later any more:
// - IT LIES WHERE IT FELL for BROKEN.lie of a day (six hours), which the world lives (`lieFallen`);
// - THEN WHAT THE ONE WHO WON CHOSE HAPPENS, by the table as built (src/sim/defeat.ts: robbed, the cell, the camp, the
//   mark, carried out). One who LEAVES IT FOR DEAD no longer ends an ordinary life: it comes to in the place it fell
//   in, its purse gone (on Hardcore that is the end, as it was);
// - A FALL TO BEASTS, or to anyone who makes nothing of it, is the same: it comes to at the edge of that place
//   (`comeTo`), having paid what a death costs on its difficulty;
// - AND IT IS BROKEN (src/sim/broken.ts) for BROKEN.days.
// What was done is told on one dark screen (`w.fallen`, never saved; src/game/menus/brokenBox.ts) while the world
// stands still; it is closed by a key, or by itself after FALLEN_READ seconds (nothing can hold a world for ever).
// A fall inside the Tower, the heaven or your own house is as it was (the owner's pick 4: the day and the bed).
//
// The healer's mending of it (`mend`) is here too: it is the one action this file brings.

import { PLAYER } from '../data/balance';
import { BROKEN } from '../data/defeat';
import { ACTIONS } from './actions';
import { endAlarm } from './alarm';
import { breakParty, isBroken, mendBroken, mendPrice } from './broken';
import { passTime } from './calendar';
import { serviceMult } from './market';
import { settlementAt } from './overworld';
import { placeName } from './roadwords';
import { enterPlace } from './world';
import type { InputCmd, World } from './types';

/** What the dark screen says: its lines, and the seconds it still waits for a key. */
export interface Fallen { title: string; lines: string[]; t: number }
/** Seconds the screen waits before the party gets up by itself. */
export const FALLEN_READ = 90;
/** The most lines of what was done that the screen holds (the last ones: the day's other news comes before them). */
const TOLD = 4;

/** Does a fall here leave the party Broken (and not in its bed a day later)? Not under the test rule "nothing lost". */
export const fallsBroken = (w: World): boolean => !w.cheats.keep && (w.loc.kind === 'overworld' || w.loc.kind === 'land' || w.loc.kind === 'room');
const nodeHere = (w: World): number => (w.loc.kind === 'overworld' ? w.loc.nodeId : w.loc.kind === 'land' ? w.loc.near : w.loc.kind === 'room' ? w.loc.node : w.overworld.home);

/** THE HOURS LYING WHERE IT FELL: the world lives them. Returns where the telling of what follows begins (a mark in the step's events). */
export function lieFallen(w: World): number {
  endAlarm(w); // (the deed is answered: nobody is hunted through the hours he lies there, nor in the cell after)
  passTime(w, BROKEN.lie);
  return w.events.length;
}

/** IT COMES TO in the place it fell in: a settlement's square, the edge of a wild place. Returns the line that says so. */
export function comeTo(w: World, purse: boolean): string {
  const o = w.overworld, node = nodeHere(w), town = !!settlementAt(o, node);
  enterPlace(w, node);
  return `You come to ${town ? 'in' : 'at the edge of'} ${placeName(o, node)}${purse ? ', your purse gone' : ''}.`;
}

/**
 * THE PARTY IS BROKEN, AND TOLD SO: the screen holds what the world said was done with it since `from` (the notices
 * of the rules themselves), then `more`, then what being Broken weighs and what shortens it.
 */
export function fellBroken(w: World, from: number, more: string[] = []): void {
  breakParty(w);
  const said = w.events.slice(from).filter((e): e is Extract<typeof e, { type: 'notice' }> => e.type === 'notice').map((e) => e.text).slice(-TOLD);
  const B = BROKEN, less = (x: number): number => Math.round((1 - x) * 100), hours = Math.round(B.lie * 24);
  w.fallen = {
    title: 'YOU HAVE FALLEN', t: FALLEN_READ,
    lines: [
      `You lie where you fell. ${hours} hours pass.`, ...said, ...more,
      `YOU ARE BROKEN for ${B.days} days: your blows are ${less(B.damage)} in 100 lighter, your health ${less(B.health)} in 100 less, your legs ${less(B.speed)} in 100 slower.`,
      `A night in a bed, or an hour sat at a sacred peak, halves what is left (one of them a day). A healer mends all of it for ${B.healer} gems a day left.`,
    ],
  };
}

/** While the screen is up the world stands still: it waits for the key (`rise`), or for its seconds to run out. */
export function stepFallen(w: World, inputs: Record<number, InputCmd>, dt: number): void {
  const f = w.fallen;
  if (!f) return;
  f.t -= dt;
  if (f.t > 0 && !w.players.some((p) => inputs[p.id]?.actions.some((a) => a.type === 'rise'))) return;
  delete w.fallen;
  for (const p of w.players) if (!p.dead) p.invuln = Math.max(p.invuln, PLAYER.respawnInvuln);
  w.events.push({ type: 'sound', name: 'menu' });
}

/** What the healer of the place the party stands in asks to mend it (0: it is whole). It follows the price of food, as his healing does. */
export const mendCost = (w: World): number => mendPrice(w, serviceMult(w, 'heal'));
ACTIONS.mend = (w, p) => {
  if (p.menu?.kind !== 'healer' || !isBroken(w) || !mendBroken(w, p, serviceMult(w, 'heal'))) { w.events.push({ type: 'sound', name: 'deny' }); return; }
  w.events.push({ type: 'notice', text: 'The healer sets what was broken. You are whole again.', color: 0x8ae86a }, { type: 'sound', name: 'heal' }, { type: 'save' });
};
