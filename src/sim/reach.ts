// HANDS: IS THE WEAPON DRAWN, AND WHAT DOES A CLICK REACH (Reset Pass 1, piece 1A: docs/ACT1_RESET_PLAN.md).
//
// The owner's first deep playtest (archive N153): a left click in a town loosed a dart at whoever stood there.
//
// - IN A SETTLEMENT THE WEAPON IS PUT UP (`Player.sheathed`, never saved). It is put up each time the party steps
//   onto the ground of a settlement, into one of its rooms or into its own house (`peaceGround`), unless a fight is
//   on; it is drawn again when the party steps off that ground, when anybody within sight has steel drawn on it, in
//   a bout on a school's mats, and by H (the action 'steel'), which also puts it up again. Drawing steel in a
//   street is seen and is no crime.
// - SHEATHED, the hand does no harm: no shot, swing, punch, kick, skill, art or change of form (`sheathedCmd`). A
//   LEFT CLICK on one of the place's people or on a thing, within reach, is E on that one (`interactAt`): so a click
//   may choose a person even where a thing stands nearer, which E alone never could.
// - E ITSELF is `useE` here: what E would use is `eTarget`, which also knows a landmark (src/sim/peak.ts). The long
//   list of things in src/sim/interact.ts is as it was.

import { PLAYER, REACH } from '../data/balance';
import { PRESENCE } from '../data/rooms';
import { ACTIONS } from './actions';
import { dist } from './core';
import { type InteractTarget, interact, interactTarget } from './interact';
import { settlementAt } from './overworld';
import { isMark, markTarget, openMark } from './peak';
import { speakTarget } from './presence';
import type { InputCmd, Player, World } from './types';

/** The ground a weapon is put up on: a settlement's, one of its rooms, the party's own house. '' anywhere else. */
export function peaceGround(w: World): string {
  const l = w.loc;
  if (l.kind === 'room') return `r${l.node}:${l.room}`;
  if (l.kind === 'house') return 'house';
  return l.kind === 'overworld' && settlementAt(w.overworld, l.nodeId) ? `p${l.nodeId}` : '';
}

/** Somebody within sight has steel drawn (one who runs, a cart and anybody at peace do not count), or a bout or a battle is on. */
export function fightOn(w: World, p: Player): boolean {
  return !!w.spar || !!w.battle || w.enemies.some((e) => !e.dead && !e.peace && !e.runs && !e.cart && dist(e.x, e.y, p.x, p.y) <= PRESENCE.sight);
}

/** Each step, before the player's keys are read: the weapon is put up on new peaceful ground, and drawn for you when a fight comes. */
export function stepSheath(w: World, p: Player): void {
  const g = peaceGround(w);
  if (g !== (p.ground ?? '')) {
    p.ground = g;
    if (g && !p.dead && !fightOn(w, p)) p.sheathed = true; else delete p.sheathed;
  } else if (p.sheathed && fightOn(w, p)) {
    delete p.sheathed;
    w.events.push({ type: 'sound', name: 'switch' });
  }
}

/** The weapon is out, here, from the start (a scene that begins with steel drawn: the test room's, the tests'). */
export function unsheathe(w: World, p: Player): void { p.ground = peaceGround(w); delete p.sheathed; }

/** H: draw, or put up. Nobody puts a weapon up with steel drawn on him. */
export function toggleSteel(w: World, p: Player): void {
  if (p.dead || p.menu) return;
  if (p.sheathed) delete p.sheathed;
  else if (fightOn(w, p)) { w.events.push({ type: 'sound', name: 'deny' }); return; }
  else p.sheathed = true;
  w.events.push({ type: 'sound', name: 'switch' });
}
ACTIONS.steel = (w, p) => toggleSteel(w, p);

/** What E would use: a thing, a landmark, one of the place's people (a thing or a landmark first, as ever). */
export function eTarget(w: World, p: Player): InteractTarget | null {
  const t = interactTarget(w, p);
  if (t && t.who === undefined && t.spot === undefined && t.party === undefined) return t;
  return markTarget(w, p) ?? t;
}

/** E: on what E would use, or on `t` (what a click chose). */
export function useE(w: World, p: Player, t?: InteractTarget | null): void {
  if (p.menu) { p.menu = null; return; }
  if (t === undefined) t = eTarget(w, p);
  if (t?.prop && isMark(t.prop)) { openMark(w, p, t.prop); return; }
  interact(w, p, t);
}

/** Where a target is, for telling whether it is in reach. */
function spotOf(w: World, t: InteractTarget): { x: number; y: number } | null {
  if (t.prop) return t.prop;
  if (t.pickupId !== undefined) return w.pickups.find((q) => q.id === t.pickupId) ?? null;
  return t.who !== undefined ? w.enemies.find((e) => e.who === t.who && !e.dead) ?? null : null;
}

/**
 * WHAT A CLICK AT THIS POINT WOULD USE (the point is the one the hand aims at: the pointer, on the ground): one of
 * the place's people under it first, then the thing E would use if you stood there. Null when nothing is there, or
 * it is out of your reach (a click never walks you anywhere).
 */
export function clickTarget(w: World, p: Player, x: number, y: number): InteractTarget | null {
  const near = (t: InteractTarget): boolean => { const at = spotOf(w, t); return !!at && dist(p.x, p.y, at.x, at.y) - 20 <= PLAYER.interactRadius + REACH.slack; };
  // (somebody under the pointer but out of your reach does not hide the thing he stands by)
  const who = speakTarget(w, x, y, REACH.body);
  const body: InteractTarget | null = who ? { who: who.e.who, label: `speak with ${who.seen.what}` } : null;
  if (body && near(body)) return body;
  const ghost = { ...p, x, y } as Player; // (what E would use, stood where the pointer is)
  const t = eTarget(w, ghost);
  if (!t || t.spot !== undefined || t.party !== undefined || t.who !== undefined) return null;
  const at = spotOf(w, t);
  return at && dist(x, y, at.x, at.y) <= REACH.thing && near(t) ? t : null;
}

/** A click, sheathed: E on what it points at. True if it used something. */
export function interactAt(w: World, p: Player, x: number, y: number): boolean {
  if (p.menu || p.dead) return false;
  const t = clickTarget(w, p, x, y);
  if (!t) return false;
  useE(w, p, t);
  return true;
}

/** The keys of a player whose weapon is put up: the hand does no harm, and a click is E on what it points at. */
export function sheathedCmd(w: World, p: Player, cmd: InputCmd): InputCmd {
  if (cmd.click && !cmd.interact) interactAt(w, p, cmd.aimX, cmd.aimY);
  return { ...cmd, fire: false, kick: false, art: false, form: false, skill: 0 };
}
