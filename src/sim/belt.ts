// THE BELT (V3 stage 2): three places for things to eat, on keys 1, 2 and 3. A place holds a KIND of thing;
// each press eats one from your pack. What each thing does is data (USES in src/data/recipes.ts).

import { BELT, BUFFS, USES, type BuffKind } from '../data/recipes';
import { healPlayer } from './core';
import { askBeforeBlood, drinkBlood, wantsBlood } from './forms';
import { effectiveStats } from './gear';
import { packCount, takeFromPack } from './inventory';
import type { Gear, Player, World } from './types';

/** Put a kind of thing in a place on the belt (null empties it). It is never in two places at once. */
export function setBelt(p: Player, slot: number, id: string | null): void {
  if (slot < 0 || slot >= BELT.slots || (id !== null && !USES[id])) return;
  if (id !== null) p.belt = p.belt.map((b) => (b === id ? null : b));
  p.belt[slot] = id;
}

/** A belt as it was saved, made safe: three places, each empty or something that can be eaten. */
export function cleanBelt(raw: unknown): (string | null)[] {
  const out: (string | null)[] = [];
  for (let i = 0; i < BELT.slots; i++) {
    const id = Array.isArray(raw) ? raw[i] : null;
    out.push(typeof id === 'string' && USES[id] && !out.includes(id) ? id : null);
  }
  return out;
}

/** Would eating this do anything right now? (No sense eating food at full health.) */
export function worthEating(p: Player, id: string): boolean {
  const u = USES[id];
  if (u?.blood) return wantsBlood(p, id);
  return !!u && (!!u.qi || !!u.buff || p.hp < p.maxHp);
}

/** Key 1, 2 or 3: eat one of what is in that place. */
export function useBelt(w: World, p: Player, slot: number): void {
  const id = p.belt[slot], u = id ? USES[id] : undefined;
  if (!id || !u || p.dead || p.beltCd > 0) return;
  if (packCount(p, id) < 1 || !worthEating(p, id)) { w.events.push({ type: 'sound', name: 'deny' }); return; }
  if (u.blood && askBeforeBlood(w, p, id)) { p.beltCd = BELT.cooldown; return; } // it asks first; the same key again drinks it
  takeFromPack(p, id, 1);
  p.beltCd = BELT.cooldown;
  if (u.blood) { drinkBlood(w, p, id); p.belt[slot] = null; } // drunk once, for good: it leaves the belt
  if (u.heal) healPlayer(p, p.maxHp * u.heal);
  if (u.qi) for (const g of [p.weapon, p.offhand].filter((q): q is Gear => !!q && !effectiveStats(q).melee)) {
    const size = effectiveStats(g).magSize;
    g.mag = size; g.reserve += size * u.qi; // the weapon is full again, with as much again to spare
  }
  if (u.buff) p.buffs[u.buff] = Math.max(p.buffs[u.buff], u.seconds ?? 0);
  w.events.push({ type: 'eat', id, x: p.x, y: p.y, playerId: p.id });
}

/** Is this buff on you now, and how much does it change things? (0 when it is not.) */
export const buffAmount = (p: Player, kind: BuffKind): number => (p.buffs[kind] > 0 ? BUFFS[kind].amount : 0);

export function stepBuffs(p: Player, dt: number): void {
  p.beltCd -= dt;
  for (const k of Object.keys(p.buffs) as BuffKind[]) p.buffs[k] = Math.max(0, p.buffs[k] - dt);
}
