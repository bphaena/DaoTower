// THE PACK (V3 stage 2): stacks of the things you gather. It belongs to a PLAYER (each has their own),
// is plain data (a count per resource id) and is saved with them. Weapons, robes and boots are not kept
// here: they have their own four slots and the storage in town (owner, 2026-12-18: "The simple pack is fine for now").
//
// What a death does to it follows the gear rule (owner: "B"): Normal keeps it, Hard leaves it where you
// fell with your gear, Hardcore ends the journey.

import { BLOODS } from '../data/blood';
import { BELT, THINGS, USES } from '../data/recipes';
import type { ResourceDef } from '../data/resources';
import { spawnPickup } from './core';
import type { Pickup, Player, World } from './types';

export type Pack = Record<string, number>;

/** Things that were made under another name once (the placeholder bread of Phase 1 is the bread of Phase 2, piece 4). */
const RENAMED: Record<string, string> = { travelbread: 'bread' };

/** A pack with only real things in it, in whole numbers above zero (for loading saves). */
export function cleanPack(raw: unknown): Pack {
  const out: Pack = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [id, n] of Object.entries(raw as Record<string, unknown>)) {
    const now = RENAMED[id] ?? id;
    if (THINGS[now] && typeof n === 'number' && Number.isFinite(n) && n >= 1) out[now] = (out[now] ?? 0) + Math.floor(n);
  }
  return out;
}

export function packCount(p: Player, id: string): number {
  return p.pack[id] ?? 0;
}
/** `purity`: how pure what goes in is, 0 to 1 (a material you gathered: the floor's). It is blended with what the stack held. Not given: the stack's purity stays as it is. */
export function addToPack(p: Player, id: string, n = 1, purity?: number): void {
  if (!THINGS[id] || n <= 0) return;
  const had = packCount(p, id), more = Math.floor(n);
  if (purity !== undefined && more > 0) {
    const was = had > 0 ? p.purity[id] ?? purity : purity;
    p.purity[id] = Math.round(((was * had + Math.max(0, Math.min(1, purity)) * more) / (had + more)) * 1000) / 1000;
  }
  p.pack[id] = had + more;
  // something you can eat goes onto your belt by itself, if there is an empty place for it
  // (but not a guardian's blood you have already drunk: that is only kept to make elder blood from)
  const spent = !!BLOODS[id] && (p.blood[BLOODS[id].theme] ?? []).includes(BLOODS[id].index);
  if (USES[id] && !spent && !p.belt.includes(id)) { const free = p.belt.indexOf(null); if (free >= 0 && free < BELT.slots) p.belt[free] = id; }
}
/** Take `n` of something out. Nothing is taken unless there is enough. */
export function takeFromPack(p: Player, id: string, n = 1): boolean {
  const have = packCount(p, id);
  if (n <= 0 || have < n) return false;
  if (have === n) { delete p.pack[id]; delete p.purity[id]; } else p.pack[id] = have - n; // (an emptied stack forgets how pure it was: the next of its kind is not blended with nothing)
  return true;
}
export const packEmpty = (pack: Pack) => Object.keys(pack).length === 0;

/** What is in a pack, in the order of the resource table (so it does not jump about on screen). */
export function packList(pack: Pack): { def: ResourceDef; n: number }[] {
  return Object.values(THINGS).filter((d) => (pack[d.id] ?? 0) > 0).map((def) => ({ def, n: pack[def.id] }));
}

/** Leave a whole pack on the ground as a bundle (a death on Hard). It stays put and is remembered by the save. */
export function dropPack(w: World, x: number, y: number, pack: Pack): Pickup | null {
  if (packEmpty(pack)) return null;
  const pk = spawnPickup(w, 'pack', x, y, 0, undefined, 0);
  pk.vx = 0; pk.vy = 0; pk.keep = true; pk.pack = { ...pack };
  return pk;
}
/** Walk over a bundle and everything in it is yours again. */
export function takeBundle(p: Player, pk: Pickup): void {
  for (const [id, n] of Object.entries(pk.pack ?? {})) addToPack(p, id, n);
}
