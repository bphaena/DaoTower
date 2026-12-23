// A WEAPON SKILL, the doing. A weapon's parts carry its skills (src/sim/partskills.ts): three matching pieces
// or a whole one, and two matching pieces give a weaker version of some. What each skill is lives in
// src/data/mastery.ts (SKILLS). Its rest shortens with practice (src/sim/practice.ts).

import { weaponElements } from './elements';
import { MASTERY, SKILLS } from '../data/mastery';
import { DASH } from '../data/balance';
import { WEAPON_BASES } from '../data/weapons';
import { meleeHit, wearDown } from './combat';
import { levelDamageMult, spawnProjectile } from './core';
import { effectiveStats } from './gear';
import { masteryDamage, skillMight } from './mastery';
import { chargesLeft, chargesUsed, repeatPower, skillsOf } from './abilities';
import { volleyCount } from './partskills';
import { restOf } from './practice';
import { payStrain } from './strain';
import type { Player, Projectile, World } from './types';

/** A skill key: the weapon's first skill (n = 1), its second, its third. */
export function useSkill(w: World, p: Player, n = 1): void {
  const g = p.weapon, have = skillsOf(p, g)[n - 1];
  // (it rests after a use; a skill you have twice over has a second charge, so it can be used again while the first rests)
  if (!g || !have || p.dead || p.switchT > 0 || chargesLeft(p, g, have.id) <= 0) return;
  const s = SKILLS[have.id], row = `skill:${have.id}`;
  if (!payStrain(w, p, row, true, g)) return;
  const st = effectiveStats(g), base = WEAPON_BASES[g.baseId];
  const might = skillMight(p, g, have.id) * repeatPower(p, g, have.id), damage = st.damage * levelDamageMult(p) * masteryDamage(p, g) * might;
  // one charge is spent; the rest that brings it back runs for one charge at a time (src/sim/player.ts)
  const used = chargesUsed(p, have.id), rest = restOf(p, row);
  if (rest > 0) { (p.skillUsed ??= {})[have.id] = used + 1; if (used === 0) p.skillRest[have.id] = rest; }
  w.events.push({ type: 'skill', baseId: g.baseId, skill: have.id, x: p.x, y: p.y, playerId: p.id });
  if (s.flurry) { p.flurryT = MASTERY.flurryTime * might; return; }
  if (s.strike) {
    const k = s.strike;
    wearDown(w, p, g, st);
    meleeHit(w, p, { range: st.reach * k.range, arc: k.arc ?? st.arc, damage: damage * k.damage, knockback: st.knockback * k.knockback, critBonus: st.critBonus, lifesteal: st.lifesteal, stun: k.stun, kind: 'weapon', elem: weaponElements(g) });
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
    const count = Math.max(1, volleyCount(have.id, g.baseId)); // (a borrowed volley is worth the same seconds of shooting)
    for (let i = 0; i < count; i++) {
      const a = p.aim + (count === 1 ? 0 : all ? (i / count) * Math.PI * 2 : (i / (count - 1) - 0.5) * v.spread);
      spawnProjectile(w, {
        kind, look: base.shot, spin: !!base.explode || !!base.bounces, fromPlayer: true, ownerId: p.id, gearId: g.id, elem: weaponElements(g), x: mx, y: my,
        vx: Math.cos(a) * st.bulletSpeed, vy: Math.sin(a) * st.bulletSpeed,
        damage: damage * v.damage, radius: st.bulletRadius, life: st.range, pierce: v.pierce ?? st.pierce, bounces: st.bounces,
        knockback: st.knockback, explode: st.explodeRadius, charged: !!v.full, critBonus: st.critBonus, lifesteal: st.lifesteal,
      });
    }
    p.fireCd = Math.max(p.fireCd, 0.25);
  }
}
