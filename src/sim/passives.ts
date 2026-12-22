// PASSIVES (the owner's brief of 2026-12-22, step 1; "so I guess traits are more like passives?", archive N74).
// The fifteen traits of a weapon and the two arts of a pair of boots are passives, of three kinds:
//
//   "Some can be toggled, others just lower your strain tolerance by raising your base line current
//    strain, some are conditional and only spike your strain when they are triggered."
//   No passive is free of strain.
//
// Which trait is which kind and what it costs: PASSIVES in src/data/skilltable.ts. A trait of a higher tier
// strains more. Only the weapon in your hands counts; the one put away costs nothing.

import { PASSIVES, STRAIN, type PassiveDef } from '../data/skilltable';
import { gearTraits, traitOn } from './gear';
import { heft } from './heft';
import type { Armor, Gear, Player, Trait } from './types';

export const passiveOf = (id: string): PassiveDef | undefined => PASSIVES[id];
const tierScale = (t: Trait): number => STRAIN.passiveTier[t.tier] ?? 1;
const round = (n: number): number => Math.round(n * 10) / 10;

/** What this trait costs, by kind: `base` strain while held, a `spike` each time it triggers, a share `more` on every attack. */
export function traitStrain(t: Trait): { base: number; spike: number; more: number } {
  const d = PASSIVES[t.id];
  if (!d || !traitOn(t)) return { base: 0, spike: 0, more: 0 };
  const k = tierScale(t);
  return { base: round((d.base ?? 0) * k), spike: round((d.spike ?? 0) * k), more: (d.more ?? 0) * k };
}
/** The strain a weapon's passives hold you at while it is in your hands. */
export const gearBase = (g: Gear): number => gearTraits(g).reduce((s, t) => s + traitStrain(t).base, 0);
/** How much more every basic attack with this weapon costs for the passives switched on (0.4 = 40% more). */
export const gearMore = (g: Gear): number => gearTraits(g).reduce((s, t) => s + traitStrain(t).more, 0);
/** What one trigger of this trait costs on this weapon (every copy of it counts). */
export const gearSpike = (g: Gear, id: string): number => gearTraits(g).reduce((s, t) => s + (t.id === id ? traitStrain(t).spike : 0), 0);

/** Boots: is their art (a passive) switched on? */
export const bootsArtOn = (a: Armor | null): string | null => (a && a.slot === 'boots' && a.art && !a.artOff && a.durability > 0 ? a.art : null);
/** The strain your passives hold you at: the weapon in your hands, and your boots. */
export function passiveBase(p: Player): number {
  const art = bootsArtOn(p.boots);
  return (p.weapon ? gearBase(p.weapon) * heft(p, p.weapon) : 0) + (art ? PASSIVES[art]?.base ?? 0 : 0); // (a weapon above you holds more up: src/sim/heft.ts)
}
/** What your boots add to a kick's strain. */
export const kickMore = (p: Player): number => { const art = bootsArtOn(p.boots); return art ? PASSIVES[art]?.kick ?? 0 : 0; };

/** Can this trait be switched on and off? */
export const canToggle = (t: Trait): boolean => PASSIVES[t.id]?.kind === 'toggle';
/** Switch a trait on or off. Only the kind that can be. */
export function toggleTrait(t: Trait): void { if (canToggle(t)) { if (t.off) delete t.off; else t.off = true; } }
/** Switch the art of a pair of boots on or off. */
export function toggleBootsArt(a: Armor): void { if (a.slot === 'boots' && a.art) { if (a.artOff) delete a.artOff; else a.artOff = true; } }

const num = (n: number): string => (Number.isInteger(n) ? `${n}` : n.toFixed(1));
/** What a trait costs, in a few words (as it would be switched on): "+4.6 strain held", "1.7 strain a pierce", "+46% strain a shot". */
export function passiveText(t: Trait, melee: boolean): string {
  const d = PASSIVES[t.id];
  if (!d) return '';
  const k = tierScale(t);
  if (d.kind === 'base') return `+${num(round((d.base ?? 0) * k))} strain held`;
  if (d.kind === 'trigger') return `${num(round((d.spike ?? 0) * k))} strain a ${d.when ?? 'time'}`;
  return `+${Math.round((d.more ?? 0) * k * 100)}% strain a ${melee ? 'swing' : 'shot'}`;
}
/** What a boot art costs, in words. */
export function bootsArtText(id: string): string {
  const d = PASSIVES[id];
  if (!d) return '';
  return d.base ? `+${num(d.base)} strain worn` : d.kick ? `+${num(d.kick)} strain a kick` : '';
}
