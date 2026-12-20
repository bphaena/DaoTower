// MONSTER BLOOD, the sums (V3 stage 2): what the potions you have drunk and the true form you hold are worth.
// Only arithmetic lives here, so the files that need the numbers (gear, core, combat, player) can read them
// without knowing how a potion is drunk. The doing is in forms.ts; the numbers are in src/data/blood.ts.

import { BLOOD, BLOOD2, FORMS, FORM_POWER, bloodCount, bloodShare, type FormDef } from '../data/blood';
import type { Player } from './types';

/** The true form this player holds, if any. */
export const formOf = (p: Player): FormDef | undefined => (p.form ? FORMS[p.form] : undefined);
/** Transformed right now? Give a theme to ask about one form. */
export const inForm = (p: Player, theme?: string): boolean => !!p.form && p.formT > 0 && (!theme || p.form === theme);

export const drunk = (p: Player, theme: string): number[] => p.blood[theme] ?? [];
export const hasAllBlood = (p: Player, theme: string): boolean => bloodCount(theme) > 0 && drunk(p, theme).length >= bloodCount(theme);

// Tier 2 (elder blood): it only ever strengthens the true monster you are.
export const drunk2 = (p: Player, theme: string): number[] => p.blood2[theme] ?? [];
export const hasAllBlood2 = (p: Player, theme: string): boolean => bloodCount(theme) > 0 && drunk2(p, theme).length >= bloodCount(theme);
/** How far along your form's elder blood you are: 0 (none) to 1 (all of it). */
export const tier2 = (p: Player): number => (p.form ? Math.min(1, drunk2(p, p.form).reduce((s, i) => s + bloodShare(p.form!, i), 0)) : 0);
/** One of the form's always-on numbers: a bonus grows with elder blood, a drawback does not. */
const stat = (p: Player, v: number | undefined): number => ((v ?? 0) > 0 ? v! * (1 + BLOOD2.stats * tier2(p)) : v ?? 0);
export const formTimeOf = (p: Player): number => BLOOD.formTime + BLOOD2.formTime * tier2(p);
export const formCooldownOf = (p: Player): number => BLOOD.formCooldown - BLOOD2.formCooldown * tier2(p);
/** The true monster's numbers as they are now, elder blood included, for showing to the player (the pause screen).
 *  Fractions (0.3 = +30%); the always-on bonuses are 0 when the form has none; seconds for the transformation. */
export function formNow(p: Player): { damage: number; health: number; melee: number; speed: number; qi: number; kind: number; time: number; cooldown: number } | undefined {
  const d = formOf(p);
  if (!d) return undefined;
  const up = (v: number | undefined) => Math.max(0, stat(p, v)); // only bonuses: a drawback is told in words and does not grow
  return { damage: up(d.damage), health: up(d.health), melee: up(d.melee), speed: up(d.speed), qi: up(d.qi), kind: BLOOD.trueKind + BLOOD2.kind * tier2(p), time: formTimeOf(p), cooldown: formCooldownOf(p) };
}

/** How much harder you hit, from blood: a little against everything, a lot against the kind whose land you stand in. */
export function bloodDamage(p: Player, floorTheme: string): number {
  let m = 1 + stat(p, formOf(p)?.damage);
  for (const theme of Object.keys(p.blood)) {
    const share = drunk(p, theme).reduce((s, i) => s + bloodShare(theme, i), 0);
    const isTrue = p.form === theme;
    if (!isTrue) m += BLOOD.all * share; // the true monster's own stats replace its land's small bonus
    if (theme === floorTheme) m += isTrue ? BLOOD.trueKind + BLOOD2.kind * tier2(p) : BLOOD.kind * share;
  }
  return m;
}
export const bloodHealth = (p: Player): number => 1 + stat(p, formOf(p)?.health);
export const bloodSpeed = (p: Player): number => (1 + stat(p, formOf(p)?.speed)) * (inForm(p, 'spiders') ? 1 + FORM_POWER.speed : 1);
export const bloodMelee = (p: Player): number => (1 + stat(p, formOf(p)?.melee)) * (inForm(p, 'swamp') ? FORM_POWER.melee : 1);
export const bloodKnockback = (p: Player): number => (inForm(p, 'swamp') ? FORM_POWER.knockback : 1);
export const bloodHealing = (p: Player): number => 1 + (formOf(p)?.healing ?? 0);
export const bloodTaken = (p: Player): number => 1 + (formOf(p)?.taken ?? 0);
export const bloodPierce = (p: Player): number => (inForm(p, 'spire') ? FORM_POWER.pierce : 0);
/** What one shot costs in qi: 1 as a rule; 0 or 2 now and then (roll = a number from 0 to 1). */
export function shotCost(p: Player, roll: number): number {
  if (inForm(p, 'spire')) return 0;
  const qi = stat(p, formOf(p)?.qi);
  if (qi > 0) return roll < qi / (1 + qi) ? 0 : 1; // +20% qi = one shot in six is free
  if (qi < 0) return roll < -qi ? 2 : 1;
  return 1;
}
