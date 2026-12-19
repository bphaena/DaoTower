// MONSTER BLOOD, the sums (V3 stage 2): what the potions you have drunk and the true form you hold are worth.
// Only arithmetic lives here, so the files that need the numbers (gear, core, combat, player) can read them
// without knowing how a potion is drunk. The doing is in forms.ts; the numbers are in src/data/blood.ts.

import { BLOOD, FORMS, FORM_POWER, bloodCount, bloodShare, type FormDef } from '../data/blood';
import type { Player } from './types';

/** The true form this player holds, if any. */
export const formOf = (p: Player): FormDef | undefined => (p.form ? FORMS[p.form] : undefined);
/** Transformed right now? Give a theme to ask about one form. */
export const inForm = (p: Player, theme?: string): boolean => !!p.form && p.formT > 0 && (!theme || p.form === theme);

export const drunk = (p: Player, theme: string): number[] => p.blood[theme] ?? [];
export const hasAllBlood = (p: Player, theme: string): boolean => bloodCount(theme) > 0 && drunk(p, theme).length >= bloodCount(theme);

/** How much harder you hit, from blood: a little against everything, a lot against the kind whose land you stand in. */
export function bloodDamage(p: Player, floorTheme: string): number {
  let m = 1 + (formOf(p)?.damage ?? 0);
  for (const theme of Object.keys(p.blood)) {
    const share = drunk(p, theme).reduce((s, i) => s + bloodShare(theme, i), 0);
    const isTrue = p.form === theme;
    if (!isTrue) m += BLOOD.all * share; // the true monster's own stats replace its land's small bonus
    if (theme === floorTheme) m += isTrue ? BLOOD.trueKind : BLOOD.kind * share;
  }
  return m;
}
export const bloodHealth = (p: Player): number => 1 + (formOf(p)?.health ?? 0);
export const bloodSpeed = (p: Player): number => (1 + (formOf(p)?.speed ?? 0)) * (inForm(p, 'spiders') ? 1 + FORM_POWER.speed : 1);
export const bloodMelee = (p: Player): number => (1 + (formOf(p)?.melee ?? 0)) * (inForm(p, 'swamp') ? FORM_POWER.melee : 1);
export const bloodKnockback = (p: Player): number => (inForm(p, 'swamp') ? FORM_POWER.knockback : 1);
export const bloodHealing = (p: Player): number => 1 + (formOf(p)?.healing ?? 0);
export const bloodTaken = (p: Player): number => 1 + (formOf(p)?.taken ?? 0);
export const bloodPierce = (p: Player): number => (inForm(p, 'spire') ? FORM_POWER.pierce : 0);
/** What one shot costs in qi: 1 as a rule; 0 or 2 now and then (roll = a number from 0 to 1). */
export function shotCost(p: Player, roll: number): number {
  if (inForm(p, 'spire')) return 0;
  const qi = formOf(p)?.qi ?? 0;
  if (qi > 0) return roll < qi / (1 + qi) ? 0 : 1; // +20% qi = one shot in six is free
  if (qi < 0) return roll < -qi ? 2 : 1;
  return 1;
}
