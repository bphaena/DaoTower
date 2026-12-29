// SOLID BODIES (Shot 1 of the `rune-tower` branch; archive N156).
//
// In a rune world a cultivator and an enemy cannot stand in the same place: where two circles overlap they are
// pushed apart, a little each step (so nobody pops), and every push goes through `moveBody`, which never ends inside
// a wall. One of the two pinned against a wall? Then the other takes the rest of the push. So three guards really do
// close a ring round you, and a dash (or a Dash-Strike, or a Blink) is the way out of it.
// Enemy against enemy was already solid (`separateEnemies`, src/sim/enemies.ts): this adds the cultivator.

import { PLAYER } from '../data/balance';
import { ENEMIES } from '../data/enemies';
import { RUNE_FEEL } from '../data/runes';
import { enemyRadius, moveBody } from './core';
import { tuned } from './runes';
import type { World } from './types';

export function separateBodies(w: World): void {
  const r = w.rune;
  if (!r) return;
  const push = tuned(w, 'bodyPush');
  if (push <= 0) return;
  for (const p of w.players) {
    if (p.dead || p.dashT > 0 || (r.of[p.id]?.throughT ?? 0) > 0) continue; // (a dash goes through)
    for (const e of w.enemies) {
      if (e.dead || (e.fighter?.throughT ?? 0) > 0 || (e.airT ?? 0) > 0) continue;
      const er = enemyRadius(e), min = PLAYER.radius + er, dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy);
      if (d >= min) continue;
      // (standing on the very same spot: apart along the way he faces)
      const ux = d > 0.01 ? dx / d : Math.cos(p.aim + Math.PI), uy = d > 0.01 ? dy / d : Math.sin(p.aim + Math.PI);
      const over = Math.min((min - d) * Math.min(1, push), RUNE_FEEL.bodyStep * Math.max(1, push));
      // (who gives way: a guardian and a cart not at all; one who is set to strike, or guarding, far less than you)
      const def = ENEMIES[e.type], fixed = !!def?.boss || !!e.cart;
      const braced = e.fighter && (e.fighter.guarding || e.state.endsWith('Wind')) ? RUNE_FEEL.bodyBraced : 1;
      const mine = fixed ? 1 : braced / (braced + 1);
      const px = p.x, py = p.y, ex = e.x, ey = e.y;
      moveBody(w.floor, p, ux * over * mine, uy * over * mine, PLAYER.radius);
      if (!fixed) moveBody(w.floor, e, -ux * over * (1 - mine), -uy * over * (1 - mine), er);
      // (a wall stopped one of them: the other takes what is left)
      const got = Math.hypot(p.x - px, p.y - py) + Math.hypot(e.x - ex, e.y - ey), left = over - got;
      if (left > 0.05) {
        const pStuck = Math.hypot(p.x - px, p.y - py) < over * mine - 0.05;
        if (pStuck && !fixed) moveBody(w.floor, e, -ux * left, -uy * left, er); else if (!pStuck) moveBody(w.floor, p, ux * left, uy * left, PLAYER.radius);
      }
    }
  }
}
