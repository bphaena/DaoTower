// THE QI SHIELD, AND WHAT BREAKS IT (Shot 1 of the `rune-tower` branch; the owner, archive N156).
//
// Raise it (the right mouse button): a ring of qi stands round you.
//   PERFECT: a blow that arrives in the first moment after it is raised (FEEL.perfectWindow) is turned. Nothing gets
//     through, a sliver of strain comes back, a shot flies back at its sender and a man's blow leaves him staggered.
//   HELD: after that moment it only absorbs. Every point of harm becomes strain instead (FEEL.blockMult).
//   BROKEN: a blow that does not fit in what room your strain has left breaks it. The Push-Through rings come, as
//     many as you have left (two when rested): each one met takes a share of the overflow off. Then, met or not,
//     you are stunned, the rest of the overflow lands, your strain is full and your Push-Throughs are gone.
// A technique pressed past the limit asks for one ring of its own (src/sim/runePlay.ts starts it; it is judged here).

import { PARRY } from '../data/balance';
import { RUNE_FEEL } from '../data/runes';
import { STRAIN } from '../data/skilltable';
import { RUNE, damagePlayer, moveBody, parrySuccess } from './core';
import { bodyOf, tuned, type RuneBody } from './runes';
import { pow } from './steady';
import { tolerance } from './strain';
import type { Enemy, InputCmd, Player, World } from './types';

/** Strain taken (by a block, a technique): it is the sudden kind, and it stops recovery for a moment. */
export function addStrain(p: Player, amount: number): void {
  p.strain = Math.min(tolerance(p), p.strain + Math.max(0, amount));
  p.linger = Math.min(p.strain, p.linger + Math.min(amount, STRAIN.lightUse) * 0.5);
  p.quiet = 0;
}
export const strainRoom = (p: Player): number => Math.max(0, tolerance(p) - p.strain);

/** How the world's time runs just now (1: as ever). The screen asks; a slowed moment is counted in real seconds. */
export const runeRate = (w: World): number => (w.rune && w.rune.slowT > 0 ? RUNE_FEEL.slowScale : 1);
/** Slow the world for this many real seconds (never shortening a slow moment already running). */
export function slowFor(w: World, seconds: number): void { if (w.rune) w.rune.slowT = Math.max(w.rune.slowT, seconds); }

/** A perfect catch: by the shield's own reckoning, or by the Tower's (an enemy's blade met in the window). */
RUNE.caught = (w, p) => {
  if (!w.rune) return;
  const b = bodyOf(w, p.id);
  b.goldT = 0.45; b.perfectT = Math.max(b.perfectT, 0.06);
  if (b.caughtAt !== w.time) { p.strain = Math.max(0, p.strain - RUNE_FEEL.perfectRefund); p.linger = Math.min(p.linger, p.strain); }
  b.caughtAt = w.time;
  w.events.push({ type: 'rune', what: 'perfect', x: p.x, y: p.y });
};

/** A blow is about to land (every blow on a player passes here: src/sim/core.ts). What of it gets through. */
RUNE.guard = (w, p, amount) => {
  if (!w.rune) return amount;
  const b = bodyOf(w, p.id);
  if (b.brk) return 0; // (the rings are closing: the blow that broke you is the one being settled)
  if (b.ward > 0) {
    const take = Math.min(b.ward, amount);
    b.ward -= take; amount -= take;
    w.events.push({ type: 'rune', what: 'ward', x: p.x, y: p.y, a: take });
    if (amount <= 0) return 0;
  }
  if (!b.guard || p.stunT > 0) return amount;
  const cost = amount * tuned(w, 'blockMult'), room = strainRoom(p);
  if (cost <= room + 1e-6) {
    addStrain(p, cost);
    w.events.push({ type: 'rune', what: 'block', x: p.x, y: p.y, a: amount });
    return 0;
  }
  // --- it does not fit: the guard breaks
  const over = amount - room / Math.max(0.01, tuned(w, 'blockMult'));
  p.strain = tolerance(p); p.quiet = 0;
  b.brk = { t: 0, ring: 1, rings: Math.max(0, Math.min(STRAIN.pushes, p.pushes)), passed: 0, over, from: amount };
  b.guard = false; b.perfectT = 0;
  w.events.push({ type: 'rune', what: 'guardBreak', x: p.x, y: p.y, a: b.brk.rings });
  slowFor(w, 0.1);
  if (b.brk.rings <= 0) settleBreak(w, p, b);
  return 0;
};

/** The rings are done with (met or missed): what the broken guard costs. */
function settleBreak(w: World, p: Player, b: RuneBody): void {
  const k = b.brk;
  if (!k) return;
  b.brk = null; b.guard = false;
  const through = Math.max(k.over * RUNE_FEEL.overflowFloor, k.over - k.passed * RUNE_FEEL.ringBuffer * p.maxHp);
  p.pushes = 0; p.strain = tolerance(p); p.quiet = 0;
  p.invuln = 0;
  const ward = b.ward; b.ward = 0; // (what is settled here was already past the barrier)
  damagePlayer(w, p, through, false, null);
  b.ward = ward;
  if (p.dead) return;
  p.stunT = RUNE_FEEL.guardBreakStun; p.stunKind = 'miss';
  p.invuln = 0.25; // (the blow that broke you is paid: the next one is a moment off, and you cannot answer it)
  w.events.push({ type: 'rune', what: 'broken', x: p.x, y: p.y, a: k.passed, b: Math.round(through) });
}

/** Was the timed press met? `t`: seconds since the ring began to close. */
export const ringMet = (t: number): boolean => t >= STRAIN.pushDeaf && Math.abs(t - STRAIN.pushTime) <= STRAIN.pushWindow;
export const ringLate = (t: number): boolean => t > STRAIN.pushTime + STRAIN.pushWindow;

/**
 * One step of a cultivator's shield. `press`: the shield's key went down this step (it also meets a guard break's
 * rings; so does any technique's key).
 */
export function stepShield(w: World, p: Player, b: RuneBody, cmd: InputCmd, dt: number): void {
  const down = !!cmd.guard, press = down && !b.guardWas;
  b.guardWas = down;
  for (const k of ['regripT', 'goldT', 'perfectT', 'deflectT', 'flinchT', 'rootT', 'maxedT'] as const) if (b[k] > 0) b[k] = Math.max(0, b[k] - dt);
  if (b.wardT > 0) { b.wardT -= dt; if (b.wardT <= 0) { b.wardT = 0; b.ward = 0; } }
  // (thrown by a blow)
  if (Math.abs(b.kx) + Math.abs(b.ky) > 1) { moveBody(w.floor, p, b.kx * dt, b.ky * dt, 13); const fr = pow(0.0015, dt); b.kx *= fr; b.ky *= fr; } else { b.kx = 0; b.ky = 0; }

  // --- a broken guard: its rings
  const k = b.brk;
  if (k) {
    slowFor(w, 0.05);
    k.t += dt;
    const any = press || !!cmd.rune;
    if (any && ringMet(k.t)) {
      k.passed++;
      w.events.push({ type: 'rune', what: 'ringPass', x: p.x, y: p.y, a: k.passed });
      if (k.ring < k.rings) { k.ring++; k.t = 0; } else settleBreak(w, p, b);
    } else if ((any && k.t >= STRAIN.pushDeaf) || ringLate(k.t)) {
      w.events.push({ type: 'rune', what: 'ringMiss', x: p.x, y: p.y });
      settleBreak(w, p, b);
    }
    p.parryT = 0;
    return;
  }
  if (p.dead || p.stunT > 0) { b.guard = false; b.perfectT = 0; p.parryT = 0; return; }

  // --- raising it, holding it
  if (press && b.regripT <= 0) {
    b.perfectT = tuned(w, 'perfectWindow'); b.regripT = Math.max(RUNE_FEEL.perfectRegrip, b.perfectT + 0.1);
    w.events.push({ type: 'rune', what: 'shieldUp', x: p.x, y: p.y });
  }
  b.guard = down;
  b.guardT = down ? b.guardT + dt : 0;
  if (down) p.quiet = 0; // (a raised shield is work: nothing recovers behind it)
  // (the Tower's own blades and shots ask `parryT`: the perfect moment is the parry they know. src/sim/enemies.ts, src/sim/combat.ts)
  p.parryT = b.perfectT > 0 ? b.perfectT : 0;
  if (b.perfectT > 0) { p.parryMult = 1.5; p.parryCaught = false; }
}

/**
 * A SPARRING PARTNER'S BLOW, OR A TECHNIQUE OF HIS, REACHES A CULTIVATOR. 'perfect': turned (the caller staggers a
 * man, or sends a shot back). 'block': the shield drank it (or it broke on it). 'hit': it landed. 'miss': nothing.
 */
export function foeBlow(w: World, p: Player, from: Enemy | null, amount: number, o: { melee: boolean; x: number; y: number; knock?: number }): 'miss' | 'perfect' | 'block' | 'hit' {
  if (!w.rune || p.dead) return 'miss';
  const b = bodyOf(w, p.id);
  if (b.brk) return 'miss';
  if (b.perfectT > 0 && p.stunT <= 0) { parrySuccess(w, p, o.melee); return 'perfect'; }
  if (p.invuln > 0) return 'miss';
  const hp = p.hp;
  if (!damagePlayer(w, p, amount, false, from)) return 'miss';
  if (p.hp >= hp) { p.invuln = RUNE_FEEL.blockInvuln; return 'block'; }
  if (p.dead) return 'hit';
  p.invuln = Math.min(p.invuln, RUNE_FEEL.hitInvuln);
  b.flinchT = Math.max(b.flinchT, tuned(w, 'hurtFlinch'));
  const d = Math.hypot(p.x - o.x, p.y - o.y) || 1, kn = o.knock ?? 0;
  b.kx += ((p.x - o.x) / d) * kn; b.ky += ((p.y - o.y) / d) * kn;
  return 'hit';
}
/** How long a man whose blow was turned perfectly stands open. */
export const turnedStun = (): number => PARRY.stunTime * 0.7;
