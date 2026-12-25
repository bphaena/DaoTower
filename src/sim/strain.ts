// STRAIN (the owner's brief of 2026-12-22, step 1; archive N67 to N77). Everything a cultivator does costs
// strain (the costs: SKILL_TABLE in src/data/skilltable.ts), strain falls by itself, and there is only so
// much a body can bear: its TOLERANCE, which grows with cultivation and is what a true form gives.
//
// Past the tolerance (N68, N69): the press that would take you over starts a ring that closes on you.
// Press the same key again as it meets its mark and the thing happens: you have PUSHED BEYOND. Two of
// those; they come back when strain has fully recovered. A missed press stuns you and uses up nothing.
// With none left the thing still happens, and your body pays a moment later: first you faint, then every
// push takes half the health you have left and stuns you, and at 1 health it kills.
//
// TWO KINDS OF STRAIN ON THE ONE BAR (N84, N85). Of every use, up to STRAIN.lightUse is WEARINESS (Player.linger):
// it builds a little at a time and leaves slowly, all the time. What a use costs above that is SUDDEN strain: none
// of it leaves until you have recovered from the blow (Player.quiet), then it drains fast. Every use starts the
// recovery again. So light work wears you down slowly, and one heavy blow fills the bar and is gone in a moment.
// A dash holds everything still while it lasts; your first dash costs nothing, one soon after another costs its
// strain. A press that was passed leaves you at half your tolerance. A weapon is heavy or light for the body that
// holds it (src/sim/heft.ts).
//
// Nothing here is saved: a journey that is loaded starts rested.

import { SKILL_TABLE, STRAIN, type SkillRow } from '../data/skilltable';
import { killPlayer } from './core';
import { heft } from './heft';
import { affinityLevel } from './mastery';
import { gearMore, gearSpike, kickMore, passiveBase } from './passives';
import { gainPractice } from './practice';
import { repeatStrain, skillsOf } from './abilities';
import type { Gear, InputCmd, Player, World } from './types';

/** What a player's strain looks like when rested (also: the fields a new player starts with). */
export const restedStrain = (): Pick<Player, 'strain' | 'pushes' | 'over' | 'push' | 'pushGo' | 'price' | 'stunT' | 'stunKind' | 'maxedT' | 'kickHeld' | 'linger' | 'quiet' | 'dashWarm'> =>
  ({ strain: 0, pushes: STRAIN.pushes, over: 0, push: null, pushGo: null, price: null, stunT: 0, stunKind: null, maxedT: 0, kickHeld: false, linger: 0, quiet: 99, dashWarm: 0 });
/** Arriving somewhere, or coming back from a death: rested. */
export function restStrain(p: Player): void { Object.assign(p, restedStrain()); }

/** How much strain this body can bear. */
export const tolerance = (p: Player): number => Math.round((STRAIN.tolerance + (p.level - 1) * STRAIN.tolerancePerLevel) * (1 + p.boon + (p.rested ?? 0))); // rested: a night in your own bed (src/sim/rest.ts)
/** Where strain comes to rest: your passives hold it up (src/sim/passives.ts), but never past most of the bar. */
export const baseStrain = (p: Player): number => Math.min(passiveBase(p), tolerance(p) * STRAIN.baseCap);
/** How fast the SUDDEN kind drains when you last spent strain this many seconds ago: not at all until you have recovered, then fast. */
export function recoverRate(quiet: number): number {
  const k = Math.max(0, Math.min(1, (quiet - STRAIN.recoverHold) / STRAIN.recoverRamp));
  return STRAIN.recoverFast * k * k;
}
/** How much of the sudden kind drains in this many seconds of leaving it alone. */
export function recoveredIn(seconds: number): number {
  const t = STRAIN, ramp = Math.max(0, Math.min(seconds - t.recoverHold, t.recoverRamp)), k = ramp / t.recoverRamp;
  return (t.recoverFast * t.recoverRamp * k * k * k) / 3 + t.recoverFast * Math.max(0, seconds - t.recoverHold - t.recoverRamp);
}
/** How fast WEARINESS leaves: a little all the time, more once you have left your strain alone. */
export const lingerRate = (quiet: number): number => (quiet >= STRAIN.recoverHold + STRAIN.recoverRamp ? STRAIN.lingerRest : STRAIN.lingerFall);
/** How much of one use of this row is weariness; the rest of what it costs is the sudden kind. */
export const wearyPart = (rowId: string, cost: number): number => (SKILL_TABLE[rowId]?.sudden ? 0 : Math.min(cost, STRAIN.lightUse));
/** The sudden part of your strain. */
export const suddenStrain = (p: Player): number => Math.max(0, p.strain - p.linger);
/** Is your next dash free: it has been a while since your last one. */
export const dashFree = (p: Player): boolean => p.dashWarm <= 0;
/** What one use of a row costs this player. A weapon you are bonded with is lighter in the hand; one above you is heavier (src/sim/heft.ts). */
export function strainCost(p: Player, rowId: string, g?: Gear | null): number {
  const row = SKILL_TABLE[rowId];
  if (!row) return 0;
  // (toggled passives make every basic attack with the weapon cost more; Iron Leg boots, every kick)
  // (...and a weapon skill you have twice over costs a little more each use: archive N100)
  const more = (g && row.kind === 'basic' ? 1 + gearMore(g) : 1) * (g && rowId.startsWith('skill:') ? repeatStrain(p, g, rowId.slice(6)) : 1);
  return (row.strain * more + (rowId === 'kick' ? kickMore(p) : 0)) * (g ? Math.max(0.2, 1 - STRAIN.bondLess * (affinityLevel(p, g) - 1)) * heft(p, g) : 1);
}
/** Is this thing too much right now: would using it take you past your tolerance? */
export const wouldStrain = (p: Player, rowId: string, g?: Gear | null): boolean => !(rowId === 'dash' && dashFree(p)) && p.strain + strainCost(p, rowId, g) > tolerance(p) + 1e-6;

/** What the next press past your tolerance would be. */
export function nextPush(p: Player, row?: SkillRow): 'ring' | 'faint' | 'health' | 'death' {
  if (p.pushes >= (row?.super ? STRAIN.pushes : 1)) return 'ring';
  if (p.over === 0) return 'faint';
  return p.hp <= 1 ? 'death' : 'health';
}

/** A conditional passive of this weapon has triggered: a spike of strain. It never starts a push, and it never lifts you far past your limit. */
export function spike(w: World, p: Player, g: Gear | null | undefined, traitId: string, times = 1): void {
  if (!g || w.cheats.calm) return;
  const c = gearSpike(g, traitId) * times * heft(p, g);
  if (c > 0) p.strain = Math.max(p.strain, Math.min(tolerance(p) * STRAIN.spikeCap, p.strain + c));
}

const say = (w: World, p: Player, text: string, color: number): void => { w.events.push({ type: 'text', x: p.x, y: p.y - 56, text, color }); };

/**
 * Something is about to be done: may it go ahead now? Call this LAST, when everything else says yes,
 * because it takes the strain. `fresh` = the key was pressed this very step (holding a key down never
 * starts a push). False means not now: you are at your limit and holding back, or a ring has just started.
 */
export function payStrain(w: World, p: Player, rowId: string, fresh: boolean, g?: Gear | null): boolean {
  const ok = pay(w, p, rowId, fresh, g);
  if (ok) gainPractice(w, p, rowId); // (it happens: that is a use, and a use is practice)
  if (ok && rowId === 'dash') p.dashWarm = STRAIN.dashChain; // (another dash this soon costs its strain)
  return ok;
}
function pay(w: World, p: Player, rowId: string, fresh: boolean, g?: Gear | null): boolean {
  const row = SKILL_TABLE[rowId];
  if (!row || w.cheats.calm) return true;
  const cost = strainCost(p, rowId, g), tol = tolerance(p);
  // a timed press was passed for exactly this: it goes, and takes you past your limit
  if (p.pushGo?.row === rowId) {
    if (p.pushGo.stun) p.price = { kind: 'stun', t: STRAIN.priceDelay };
    p.pushGo = null;
    p.strain = Math.max(baseStrain(p), tol * STRAIN.pushTo); // it worked: you are left at half, with room to push a little more
    p.linger = Math.min(p.linger, p.strain);
    p.quiet = 0;
    return true;
  }
  if (p.push || p.price || p.pushGo) return false; // a ring is closing, or your body is about to pay
  if (rowId === 'dash' && dashFree(p)) return true; // your first dash costs nothing: it only holds your strain still while it lasts (stepStrain)
  if (p.strain + cost <= tol + 1e-6) { p.strain += cost; p.linger += wearyPart(rowId, cost); p.quiet = 0; return true; }
  if (!fresh) { p.maxedT = 0.5; return false; }
  // --- at your limit, and you pressed anyway
  const next = nextPush(p, row);
  if (next === 'ring') {
    p.push = { row: rowId, t: 0, ring: 1, rings: row.super ? STRAIN.pushes : 1 };
    p.swingBuf = 0; // (a sword's early press is not kept: the ring wants its own)
    w.events.push({ type: 'strain', what: 'ring', playerId: p.id });
    return false;
  }
  // no pushes left: it happens, and your body pays for it a moment later
  p.over++;
  p.price = { kind: next === 'faint' ? 'faint' : 'health', t: STRAIN.priceDelay };
  p.strain = Math.max(p.strain, tol) + cost;
  p.linger += wearyPart(rowId, cost);
  p.quiet = 0;
  return true;
}

function stun(w: World, p: Player, kind: NonNullable<Player['stunKind']>, seconds: number): void {
  p.stunT = seconds; p.stunKind = kind;
  p.push = null; p.pushGo = null; p.charge = 0; p.dashT = 0; p.parryT = 0; p.swingBuf = 0; p.menu = null;
  w.events.push({ type: 'strain', what: kind, playerId: p.id });
}

/** The words shown while you cannot move: what happened, and what the next push will cost (N69: "There should be a warrning during each stun too"). */
export function strainWarning(p: Player): { title: string; text: string } | null {
  if (p.stunT <= 0 || !p.stunKind) return null;
  const next = nextPush(p);
  const cost = next === 'ring' ? `You have ${p.pushes} push${p.pushes === 1 ? '' : 'es'} left.`
    : next === 'faint' ? 'No pushes left: the next one makes you FAINT.'
      : next === 'health' ? 'Push again before your strain is gone: it takes HALF YOUR HEALTH.'
        : 'AT 1 HEALTH THE NEXT PUSH KILLS YOU. Let your strain recover.';
  const title = p.stunKind === 'miss' ? 'YOU MISSED THE MOMENT' : p.stunKind === 'faint' ? 'YOU FAINTED' : p.stunKind === 'health' ? 'YOUR BODY GIVES WAY' : 'SPENT';
  return { title, text: cost };
}

/** One step of time for a player's strain. Call before the player acts, and before `fireHeld` and `kickHeld` are brought up to date. */
export function stepStrain(w: World, p: Player, cmd: InputCmd, dt: number): void {
  if (w.cheats.calm) { restStrain(p); p.kickHeld = cmd.kick; return; }
  const base = baseStrain(p);
  // weariness leaves a little all the time; the sudden kind drains fast once you have recovered from the blow.
  // A dash holds both, and the recovery, where they are
  const dashing = p.dashT > 0;
  if (!dashing) p.quiet += dt;
  if (p.dashWarm > 0) p.dashWarm = Math.max(0, p.dashWarm - dt);
  p.linger = Math.max(0, Math.min(p.linger, p.strain));
  if (!dashing && p.strain > base) {
    const sudden = p.strain - p.linger;
    const slow = Math.min(p.linger, lingerRate(p.quiet) * dt), fast = Math.min(sudden, recoverRate(p.quiet) * dt);
    p.linger -= slow;
    p.strain = Math.max(base, p.strain - slow - fast);
  } else if (p.strain < base) p.strain = base;
  // (rested: back where your passives hold you, and left alone for a moment. Without the moment, passives that hold
  // you above half the bar would give the pushes back the instant a passed press left you there)
  if (p.strain <= base + 1e-6 && p.quiet >= STRAIN.recoverHold && (p.pushes < STRAIN.pushes || p.over > 0)) {
    // "They recharge when your strain has fully recovered."
    p.pushes = STRAIN.pushes; p.over = 0;
    w.events.push({ type: 'strain', what: 'rested', playerId: p.id });
  }
  if (p.maxedT > 0) p.maxedT -= dt;
  if (p.stunT > 0) { p.stunT -= dt; if (p.stunT <= 0) { p.stunT = 0; p.stunKind = null; } }

  // a passed press that nothing used (the weapon was put away, a menu opened): the pushes are given back
  if (p.pushGo) { p.pushGo.t -= dt; if (p.pushGo.t <= 0) { p.pushes = Math.min(STRAIN.pushes, p.pushes + p.pushGo.rings); p.pushGo = null; } }

  // what a push with none left costs, a moment after the thing itself
  if (p.price) {
    p.price.t -= dt;
    if (p.price.t <= 0) {
      const kind = p.price.kind;
      p.price = null;
      if (kind === 'faint') { say(w, p, 'FAINTED', 0xff5a5a); stun(w, p, 'faint', STRAIN.faint); }
      else if (kind === 'stun') stun(w, p, 'super', STRAIN.stun);
      else if (w.cheats.god) stun(w, p, 'health', STRAIN.stun);
      else if (p.hp <= 1) { say(w, p, 'PUSHED TOO FAR', 0xff3b3b); killPlayer(w, p); return; }
      else {
        const lost = Math.floor(p.hp * STRAIN.healthShare);
        p.hp = Math.max(1, p.hp - lost);
        p.hurtT = 0.25;
        w.events.push({ type: 'damage', x: p.x, y: p.y, amount: lost, crit: false, toPlayer: true });
        stun(w, p, 'health', STRAIN.stun);
      }
    }
  }

  // the ring
  const u = p.push;
  if (u) {
    u.t += dt;
    const key = SKILL_TABLE[u.row].key;
    const pressed = key === 'fire' ? cmd.fire && !p.fireHeld : key === 'kick' ? cmd.kick && !p.kickHeld : key === 'skill' ? cmd.skill > 0 && `skill:${skillsOf(p, p.weapon)[cmd.skill - 1]?.id}` === u.row : cmd[key];
    const late = u.t > STRAIN.pushTime + STRAIN.pushWindow;
    if (pressed && u.t >= STRAIN.pushDeaf && !late && Math.abs(u.t - STRAIN.pushTime) <= STRAIN.pushWindow) {
      if (u.ring < u.rings) { u.ring++; u.t = 0; w.events.push({ type: 'strain', what: 'ring', playerId: p.id }); }
      else {
        p.pushes = Math.max(0, p.pushes - u.rings);
        p.pushGo = { row: u.row, t: 0.25, rings: u.rings, stun: u.rings > 1 };
        p.push = null;
        say(w, p, 'PUSHED BEYOND!', 0xffd23e);
        w.events.push({ type: 'strain', what: 'pass', playerId: p.id });
      }
    } else if ((pressed && u.t >= STRAIN.pushDeaf) || late) {
      // "If you miss the QTE you get the stun but still have 2 QTEs to use."
      say(w, p, 'MISSED!', 0xff5a5a);
      stun(w, p, 'miss', STRAIN.stun);
    }
  }
  p.kickHeld = cmd.kick;
}
