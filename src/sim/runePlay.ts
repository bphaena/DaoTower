// A CULTIVATOR'S HANDS IN A RUNE WORLD (Shot 1 of the `rune-tower` branch; archive N156).
//
// The left button is the weapon's plain strike (a string of three, the third a finisher); F is a kick; 1 to 4 are
// the four techniques; the weapon's own skill is E (when nothing is in reach to use) or R; Q changes to the other
// weapon. Every one of them is a row of runes handed to the one executor (src/sim/runeExec.ts). The base game's own
// weapons, parry, belt and binds are put aside while a rune world lasts (`RUNE.input`): movement and the dash stay.

import { M1, SKILL_SLOTS } from '../data/runes';
import { ACTIONS } from './actions';
import { STRAIN } from '../data/skilltable';
import { counterTry } from './clash';
import { RUNE, unarmedMult } from './core';
import { castTech, techSpan } from './runeExec';
import { bodyOf, compile, compileM1, skillTech, tuned, weaponDef, weaponSkill, type RuneBody, type Tech } from './runes';
import { addStrain, ringLate, ringMet, stepShield } from './shield';
import { tolerance } from './strain';
import type { InputCmd, Player, World } from './types';

/** What of a command the base game's player still gets in a rune world: his feet, his dash, E, and what the menus send. */
RUNE.input = (w, p, cmd) => {
  if (!w.rune) return cmd;
  // (what the screens ask for is done whatever state the body is in, stunned or fallen: the way home is always open,
  // and a slider always moves. The base game drops a stunned player's actions with the rest of his controls)
  let actions = cmd.actions;
  if (actions.some((a) => a.type === 'rune')) {
    for (const a of actions) if (a.type === 'rune') ACTIONS.rune?.(w, p, a);
    actions = actions.filter((a) => a.type !== 'rune');
  }
  const b = bodyOf(w, p.id), still = !!b.brk || b.rootT > 0;
  // (a raised shield, a chill: slower. The base game's own slow is what does it)
  if (b.guard || b.slowT > 0) p.slowT = Math.max(p.slowT, 0.05);
  let interact = cmd.interact;
  if (interact && !still && RUNE.use?.(w, p)) interact = false;
  return {
    ...cmd, actions, fire: false, kick: false, parry: false, belt: 0, skill: 0, slot: 0, swapSet: false, switchWeapon: false, art: false, form: false, reload: false, click: false,
    interact, moveX: still ? 0 : cmd.moveX, moveY: still ? 0 : cmd.moveY, dash: cmd.dash && !still && !b.guard,
  };
};

const SLOT_WEAPON = 4, SLOT_KICK = 5;
const say = (w: World, what: string, p: Player, more: { a?: number; text?: string; runes?: string[] } = {}): void => { w.events.push({ type: 'rune', what, x: p.x, y: p.y, id: p.id, ...more }); };

/** The technique on a key: 0 to 3 the four skills, 4 the weapon's own. */
export function techOf(b: RuneBody, slot: number): Tech | null {
  if (slot === SLOT_WEAPON) return weaponSkill(b.weapon);
  if (slot < 0 || slot >= SKILL_SLOTS) return null;
  const t = skillTech(b, slot);
  return t.stages.length ? t : null;
}

/**
 * LOOSE THE TECHNIQUE ON A KEY. False: not now (it rests, your hands are stopped, or it would take you past your
 * limit: then a ring begins, if you have a Push-Through left). `pushed`: the ring was met, and it goes past the limit.
 */
export function useSkill(w: World, p: Player, slot: number, pushed = false): boolean {
  const b = bodyOf(w, p.id), tech = techOf(b, slot);
  if (!tech || p.dead || p.stunT > 0 || b.brk) return false;
  if (b.cd[slot] > 0) { b.maxedT = 0.3; say(w, 'notReady', p, { a: slot }); return false; }
  if (b.flinchT > 0 || b.rootT > 0) return false;
  const cost = tech.strain, tol = tolerance(p);
  if (!pushed && !w.cheats.calm && p.strain + cost > tol + 1e-6) {
    if (p.pushes >= 1) { b.ring = { slot, t: 0 }; say(w, 'ring', p, { a: slot }); } else { b.maxedT = 0.6; say(w, 'spent', p, { text: 'SPENT' }); }
    return false;
  }
  if (pushed) { p.pushes = Math.max(0, p.pushes - 1); p.strain = Math.max(p.strain * 0, tol * STRAIN.pushTo); p.linger = Math.min(p.linger, p.strain); p.quiet = 0; }
  else if (!w.cheats.calm) addStrain(p, cost);
  b.cd[slot] = b.cdMax[slot] = tech.cooldown;
  b.guard = false; b.perfectT = 0;
  const clash = counterTry(w, p, tech);
  castTech(w, 'player', p.id, tech, { bonus: clash?.bonus ?? 0 });
  b.busyT = Math.min(0.5, techSpan(tech) * 0.7);
  b.last = { runes: [...tech.runes], strain: cost };
  p.swingT = 0.14; b.hand = 1 - b.hand;
  return true;
}

/** One plain strike of the weapon in the hand. */
function strikeM1(w: World, p: Player, b: RuneBody): void {
  const finisher = b.string === M1.string - 1, tech = compileM1(b.weapon, finisher);
  // (at your limit a strike still comes, but there is nothing behind it)
  const spent = !w.cheats.calm && p.strain + tech.strain > tolerance(p) + 1e-6;
  if (spent) { tech.stages[0].poise = 0; tech.stages[0].knock *= 0.4; b.maxedT = 0.3; } else if (!w.cheats.calm) addStrain(p, tech.strain);
  castTech(w, 'player', p.id, tech, { mult: unarmedMult(p, false) * (spent ? 0.4 : 1), cost: 0 });
  b.m1T = tech.cooldown / tuned(w, 'm1Tempo') + (finisher ? 0.12 : 0);
  b.string = (b.string + 1) % M1.string; b.stringT = M1.stringTime;
  b.last = { runes: [...tech.runes], strain: spent ? 0 : tech.strain };
  p.swingT = 0.14; b.hand = 1 - b.hand;
  say(w, finisher ? 'm1Finish' : 'm1', p, { text: weaponDef(b.weapon).form });
}

/** One step of a cultivator's rune play. `cmd` is what the keys said, before the base game's player put most of it aside. */
export function stepRunePlay(w: World, p: Player, cmd: InputCmd, dt: number): void {
  const b = bodyOf(w, p.id);
  for (let i = 0; i < b.cd.length; i++) if (b.cd[i] > 0) b.cd[i] = Math.max(0, b.cd[i] - dt);
  if (b.m1T > 0) b.m1T -= dt;
  if (b.busyT > 0) b.busyT -= dt;
  if (b.stringT > 0) { b.stringT -= dt; if (b.stringT <= 0) b.string = 0; }
  const wasBroken = !!b.brk;
  stepShield(w, p, b, cmd, dt);
  if (p.dead || p.stunT > 0 || b.brk || wasBroken) { b.ring = null; return; }

  // --- a technique pressed past the limit: its one ring
  const g = b.ring;
  if (g) {
    g.t += dt;
    const pressed = g.slot === SLOT_WEAPON ? !!cmd.wskill : cmd.rune === g.slot + 1;
    if (pressed && ringMet(g.t)) { b.ring = null; say(w, 'ringPass', p, { a: 1 }); w.events.push({ type: 'text', x: p.x, y: p.y - 56, text: 'PUSHED BEYOND!', color: 0xffd23e }); useSkill(w, p, g.slot, true); }
    else if ((pressed && g.t >= STRAIN.pushDeaf) || ringLate(g.t)) { b.ring = null; p.stunT = 1; p.stunKind = 'miss'; say(w, 'ringMiss', p); }
    return;
  }
  if (cmd.switchWeapon && b.busyT <= 0) { const x = b.weapon; b.weapon = b.alt; b.alt = x; b.string = 0; say(w, 'swap', p); }
  if (cmd.rune && cmd.rune >= 1 && cmd.rune <= SKILL_SLOTS) { useSkill(w, p, cmd.rune - 1); return; }
  if (cmd.wskill || (cmd.interact && !RUNE.reach?.(w, p))) { if (weaponSkill(b.weapon)) useSkill(w, p, SLOT_WEAPON); }
  if (b.flinchT > 0 || b.rootT > 0 || b.busyT > 0 || b.guard) return;
  if (cmd.kick && b.cd[SLOT_KICK] <= 0 && (w.cheats.calm || p.strain + M1.kick.strain <= tolerance(p) + 1e-6)) {
    const tech = compile(M1.kick.runes);
    tech.stages[0].poise *= M1.kick.poise;
    if (!w.cheats.calm) addStrain(p, M1.kick.strain);
    castTech(w, 'player', p.id, tech, { mult: unarmedMult(p, false) * M1.kick.mult, cost: 0 });
    b.cd[SLOT_KICK] = b.cdMax[SLOT_KICK] = M1.kick.cooldown; b.m1T = Math.max(b.m1T, 0.28); b.busyT = 0.2;
    b.last = { runes: [...tech.runes], strain: M1.kick.strain };
    p.swingT = 0.14;
    say(w, 'kick', p);
    return;
  }
  if (cmd.fire && b.m1T <= 0) strikeM1(w, p, b);
}
