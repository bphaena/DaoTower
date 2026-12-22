// A KIND OF WEAPON'S SKILL, the doing (owner, 2026-12-19: milestones "unlock new abilities"). One skill for
// each kind, on its own key, once your proficiency with the kind reaches MASTERY.skillAt. What each one is
// lives in src/data/mastery.ts (SKILLS); the sums are in mastery.ts.

import { MASTERY } from '../data/mastery';
import { DASH } from '../data/balance';
import { WEAPON_BASES } from '../data/weapons';
import { meleeHit, wearDown } from './combat';
import { levelDamageMult, spawnProjectile } from './core';
import { effectiveStats } from './gear';
import { masteryDamage, skillCooldown, skillMight, skillOf } from './mastery';
import { payStrain } from './strain';
import type { Player, Projectile, World } from './types';

/** The skill key. */
export function useSkill(w: World, p: Player): void {
  const g = p.weapon, s = skillOf(p);
  if (!g || !s || p.dead || p.skillCd > 0 || p.switchT > 0) return;
  if (!payStrain(w, p, `skill:${g.baseId}`, true, g)) return;
  const st = effectiveStats(g), base = WEAPON_BASES[g.baseId];
  const might = skillMight(p, g), damage = st.damage * levelDamageMult(p) * masteryDamage(p, g) * might;
  p.skillCd = skillCooldown(p, g);
  w.events.push({ type: 'skill', baseId: g.baseId, x: p.x, y: p.y, playerId: p.id });
  if (s.flurry) { p.flurryT = MASTERY.flurryTime * might; return; }
  if (s.strike) {
    const k = s.strike;
    wearDown(w, p, g, st);
    meleeHit(w, p, { range: st.reach * k.range, arc: k.arc ?? st.arc, damage: damage * k.damage, knockback: st.knockback * k.knockback, critBonus: st.critBonus, lifesteal: st.lifesteal, stun: k.stun, kind: 'weapon' });
    p.rootT = 0; p.fireCd = Math.max(p.fireCd, 0.25);
    if (k.lunge > 0) { p.dashX = Math.cos(p.aim); p.dashY = Math.sin(p.aim); p.dashT = k.lunge; p.invuln = Math.max(p.invuln, Math.min(DASH.invuln, k.lunge)); }
    return;
  }
  if (s.volley) {
    const v = s.volley;
    wearDown(w, p, g, st);
    const kind: Projectile['kind'] = base.explode ? 'shell' : base.charge ? 'beam' : 'bolt';
    const mx = p.x + Math.cos(p.aim) * 18, my = p.y + Math.sin(p.aim) * 18;
    const all = v.spread > 6; // all the way around: evenly spaced, with no shot doubled at the seam
    for (let i = 0; i < v.count; i++) {
      const a = p.aim + (v.count === 1 ? 0 : all ? (i / v.count) * Math.PI * 2 : (i / (v.count - 1) - 0.5) * v.spread);
      spawnProjectile(w, {
        kind, look: base.shot, spin: !!base.explode || !!base.bounces, fromPlayer: true, ownerId: p.id, gearId: g.id, x: mx, y: my,
        vx: Math.cos(a) * st.bulletSpeed, vy: Math.sin(a) * st.bulletSpeed,
        damage: damage * v.damage, radius: st.bulletRadius, life: st.range, pierce: v.pierce ?? st.pierce, bounces: st.bounces,
        knockback: st.knockback, explode: st.explodeRadius, charged: !!v.full, critBonus: st.critBonus, lifesteal: st.lifesteal,
      });
    }
    p.fireCd = Math.max(p.fireCd, 0.25);
  }
}
