// BIND SLOTS, the rules (the owner's brief of 2026-12-22, step 1 piece 4). Four keys, each holding one thing you
// can do: one of the skills of the weapon in your hands, your robe's art, your transformation. Two sets of them,
// swapped with one key: "a high strain set and a low strain set". A set also remembers which of your toggled
// passives are on, so swapping sets switches them. The numbers and the keys are BINDS in src/data/skilltable.ts.

import { BINDS, PASSIVES } from '../data/skilltable';
import { traitsOf } from './gear';
import { canToggle } from './passives';
import type { Bind, BindSet, InputCmd, Player, World } from './types';

const ALL: Bind[] = ['skill1', 'skill2', 'skill3', 'art', 'form'];
const freshSet = (): BindSet => ({ slots: BINDS.defaults.map((b) => b as Bind), passives: {} });
/** The binds of someone who has changed nothing. */
export const freshBinds = (): Player['binds'] => ({ set: 0, sets: BINDS.sets.map(freshSet) });

/** The set that is up. */
export const bindSet = (p: Player): BindSet => p.binds.sets[p.binds.set] ?? p.binds.sets[0];
/** What a slot holds in the set that is up (slots count from 1). */
export const boundTo = (p: Player, slot: number): Bind | null => bindSet(p).slots[slot - 1] ?? null;
/** The slot a thing is on (from 1), or 0 if it is on none. */
export const slotOf = (p: Player, what: Bind): number => bindSet(p).slots.indexOf(what) + 1;
/** The key a thing is on, or null. */
export const keyOf = (p: Player, what: Bind): string | null => BINDS.keys[slotOf(p, what) - 1] ?? null;

/** Put a thing on a slot of the set that is up (null: empty the slot). A thing is on one slot at most: if it was on another, the two change places. */
export function setBind(p: Player, slot: number, to: Bind | null): void {
  const s = bindSet(p).slots;
  if (slot < 1 || slot > BINDS.keys.length) return;
  const was = to ? s.indexOf(to) : -1;
  if (was >= 0 && was !== slot - 1) s[was] = s[slot - 1] ?? null;
  s[slot - 1] = to;
}
/** The pause screen's click on one of a thing's key boxes: put it on that key, or take it off if it was there. */
export function toggleBind(p: Player, slot: number, what: Bind): void {
  setBind(p, slot, boundTo(p, slot) === what ? null : what);
}

/** Every passive of yours that can be switched: on the two weapons you hold and on your boots. Each with a key that names the item and the place. */
export function toggles(p: Player): { key: string; on: boolean; set: (on: boolean) => void }[] {
  const out: { key: string; on: boolean; set: (on: boolean) => void }[] = [];
  for (const g of [p.weapon, p.offhand]) {
    if (!g) continue;
    (g.parts ?? []).forEach((q, i) => traitsOf(q).forEach((t, s) => {
      if (t && canToggle(t)) out.push({ key: `${g.id}:${i}:${s}:${t.id}`, on: !t.off, set: (on) => { if (on) delete t.off; else t.off = true; } });
    }));
  }
  const b = p.boots;
  if (b?.art && PASSIVES[b.art]?.kind === 'toggle') out.push({ key: `boots:${b.id}:${b.art}`, on: !b.artOff, set: (on) => { if (on) delete b.artOff; else b.artOff = true; } });
  return out;
}

/**
 * Go to the other set. The set you leave remembers which of your toggled passives were on; the one you come to
 * switches them as it remembers them. One it has never seen is on in the first set and off in the second.
 */
export function swapSet(w: World, p: Player): void {
  const all = toggles(p), from = bindSet(p);
  from.passives = Object.fromEntries(all.map((t) => [t.key, t.on])); // (only what you hold now: a set forgets what you have put away)
  p.binds.set = (p.binds.set + 1) % p.binds.sets.length;
  const to = bindSet(p);
  let on = 0, off = 0;
  for (const t of all) { const want = to.passives[t.key] ?? BINDS.fresh[p.binds.set] ?? true; t.set(want); if (want) on++; else off++; }
  to.passives = Object.fromEntries(toggles(p).map((t) => [t.key, t.on]));
  w.events.push({ type: 'bindSet', set: p.binds.set, on, off, playerId: p.id });
}

/** A press of a bind slot's key, turned into what your set has on it. (A new command: the one given is not changed.) */
export function applyBinds(p: Player, cmd: InputCmd): InputCmd {
  if (!cmd.slot) return cmd;
  const b = boundTo(p, cmd.slot), out = { ...cmd };
  if (b === 'art') out.art = true;
  else if (b === 'form') out.form = true;
  else if (b) out.skill = Number(b.slice(5));
  return out;
}

/** Saved binds, made safe: two sets, four slots each, nothing on two slots at once; anything else is the defaults. */
export function cleanBinds(raw: unknown): Player['binds'] {
  const fresh = freshBinds(), r = raw as Player['binds'] | undefined;
  if (!r || typeof r !== 'object' || !Array.isArray(r.sets)) return fresh;
  fresh.sets.forEach((set, i) => {
    const from = r.sets[i];
    if (!from || typeof from !== 'object' || !Array.isArray(from.slots)) return;
    const seen = new Set<string>();
    set.slots = BINDS.keys.map((_, k) => { const b = from.slots[k]; if (typeof b !== 'string' || !ALL.includes(b as Bind) || seen.has(b)) return null; seen.add(b); return b as Bind; });
    if (from.passives && typeof from.passives === 'object') for (const [key, on] of Object.entries(from.passives)) if (typeof on === 'boolean' && Object.keys(set.passives).length < 64) set.passives[key] = on;
  });
  fresh.set = r.set === 1 ? 1 : 0;
  return fresh;
}
