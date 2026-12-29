// One player for one step of time: moving, dashing, parrying, switching weapons, attacking, kicking, using an art.

import { weaponElements } from './elements';
import { ARMOR_TUNING } from '../data/armor';
import { DASH, DEBUFFS, DROPS, KILL_REWARD, PARRY, PLAYER, UNARMED, SWORD_CUT } from '../data/balance';
import { MELEE, WEAPON_BASES } from '../data/weapons';
import { BROKEN } from '../data/defeat';
import { masteryDamage } from './mastery';
import { useSkill } from './skills';
import { restOf } from './practice';
import { applyBinds, swapSet } from './binds';
import { cutShots, fireShot, meleeHit, swordBeam, useArt, wearDown } from './combat';
import { RUNE, dist, levelDamageMult, moveBody, unarmedMult, wearArmor } from './core';
import { effectiveStats, equip, wornStats } from './gear';
import { doAction, stepHold } from './interact';
import { sheathedCmd, stepSheath, useE } from './reach';
import { buffAmount, stepBuffs, useBelt } from './belt';
import { bloodSpeed } from './blood';
import { stepForm, transform } from './forms';
import { payStrain, stepStrain } from './strain';
import { shakeScenery } from './gather';
import { kickStone } from './trials';
import { center } from './map';
import { toggleMap } from './atlas';
import { type InputCmd, type Player, type World } from './types';

/** A press of parry is over: it either built the chain or, having caught nothing, lost it. */
export function endParry(p: Player): void {
  p.parryMult = p.parryCaught ? p.parryNext : PARRY.chainStart;
  p.parryNext = p.parryMult; p.parryCaught = false;
}

export function stepPlayer(w: World, p: Player, cmd: InputCmd, dt: number): void {
  // your bind slots: T goes to your other set, and a slot's key is whatever that set has on it (src/sim/binds.ts)
  if (w.rune) { const was = w.floor; cmd = RUNE.input?.(w, p, cmd) ?? cmd; if (w.floor !== was) return; } // (a rune world: its own hands take the weapons' keys, and a screen's request may have taken us to another floor. src/sim/runePlay.ts)
  if (cmd.swapSet && !p.dead && !p.menu && p.stunT <= 0) swapSet(w, p);
  cmd = applyBinds(p, cmd);
  stepSheath(w, p);
  if (p.sheathed) cmd = sheathedCmd(w, p, cmd); // (a weapon put up: no blow, kick or skill; a click is E on what it points at. src/sim/reach.ts)
  p.invuln -= dt; p.hurtT -= dt; p.fireCd -= dt; p.kickCd -= dt; p.swingT -= dt; p.riposteT -= dt; p.rootT -= dt; p.swingBuf -= dt; p.flurryT -= dt;
  // a weapon skill's rest brings back one charge at a time (a skill you have twice over has two: src/sim/abilities.ts)
  for (const id in p.skillRest) {
    p.skillRest[id] -= dt;
    if (p.skillRest[id] > 0) continue;
    const still = Math.max(0, (p.skillUsed?.[id] ?? 1) - 1), again = still > 0 ? restOf(p, `skill:${id}`) : 0;
    if (again > 0) { p.skillUsed![id] = still; p.skillRest[id] = again; }
    else { delete p.skillRest[id]; if (p.skillUsed) delete p.skillUsed[id]; }
  }
  stepBuffs(p, dt);
  stepForm(w, p, dt);
  p.artCd -= dt; p.parryCd -= dt; p.parryFlash -= dt; p.slowT -= dt; p.weakT -= dt; p.switchT -= dt; p.tickT -= dt;
  if (p.parryT > 0) {
    p.parryT -= dt;
    if (p.parryT <= 0) endParry(p);
  }
  if (p.parryChainT > 0) { p.parryChainT -= dt; if (p.parryChainT <= 0 && p.parryT <= 0) p.parryMult = p.parryNext = PARRY.chainStart; }
  if (p.boostT > 0) { p.boostT -= dt; if (p.boostT <= 0) p.boostStacks = 0; }
  if (p.dead) { p.moving = false; p.charge = 0; p.dashT = 0; p.parryT = 0; p.parryMult = p.parryNext = PARRY.chainStart; p.parryCaught = false; return; }
  const f = w.floor;
  // strain: it falls by itself; a ring may be closing; your body may be paying for a push
  const freshFire = cmd.fire && !p.fireHeld, freshKick = cmd.kick && !p.kickHeld;
  stepStrain(w, p, cmd, dt);
  if (p.dead) return;
  if (p.stunT > 0) { p.moving = false; p.fireHeld = cmd.fire; return; } // fainted or stunned: still, and without controls
  const boost = p.boostStacks / KILL_REWARD.maxStacks;
  const worn = wornStats(p);
  if (worn.regen > 0 && p.hp < p.maxHp) p.hp = Math.min(p.maxHp, p.hp + worn.regen * dt);
  // dashes come back one at a time (boots with Wind Step hold two)
  const maxDash = worn.bootsArt === 'windstep' ? ARMOR_TUNING.windstepDashes : 1;
  if (p.dashN > maxDash) p.dashN = maxDash;
  if (p.dashN < maxDash) { p.dashCd -= dt; if (p.dashCd <= 0) { p.dashN++; p.dashCd = p.dashN < maxDash ? restOf(p, 'dash') * (maxDash > 1 ? ARMOR_TUNING.windstepRecharge : 1) : 0; } }

  // --- move, dash
  let mx = cmd.moveX, my = cmd.moveY;
  if (p.menu?.kind === 'worldMap' || p.menu?.kind === 'meet' || p.menu?.kind === 'held' || p.menu?.kind === 'prelude' || p.menu?.kind === 'parley') mx = my = 0; // (you stand still to read the map of the world: it hides the whole screen; and while you are asked something on a road)
  const ml = Math.hypot(mx, my);
  p.moving = ml > 0.1;
  if (p.moving) { mx /= ml; my /= ml; }
  if (Math.hypot(cmd.aimX - p.x, cmd.aimY - p.y) > 4) p.aim = Math.atan2(cmd.aimY - p.y, cmd.aimX - p.x);
  if (cmd.dash && p.dashN > 0 && p.dashT <= 0 && !p.menu && payStrain(w, p, 'dash', true)) {
    // dash the way you are moving, or the way you are aiming if standing still
    p.dashX = p.moving ? mx : Math.cos(p.aim); p.dashY = p.moving ? my : Math.sin(p.aim);
    if (p.dashN < maxDash) wearArmor(w, p, 'boots', ARMOR_TUNING.wearPerSecondDash); // the extra dash
    p.dashT = DASH.time; p.dashN--; if (p.dashCd <= 0) p.dashCd = restOf(p, 'dash') * (maxDash > 1 ? ARMOR_TUNING.windstepRecharge : 1);
    p.invuln = Math.max(p.invuln, DASH.invuln);
    w.events.push({ type: 'dash', x: p.x, y: p.y });
  }
  if (p.dashT > 0) {
    p.dashT -= dt;
    moveBody(f, p, p.dashX * DASH.speed * dt, p.dashY * DASH.speed * dt, PLAYER.radius);
  } else if (p.moving) {
    const speed = PLAYER.speed * (1 + worn.speed) * (1 + KILL_REWARD.speedBonus * boost) * (p.charge > 0 ? 0.75 : 1) * (p.slowT > 0 ? DEBUFFS.slowMult : 1) * (1 + buffAmount(p, 'swift')) * bloodSpeed(p) * (p.rootT > 0 ? MELEE.rootMove : 1) * (p.frail ? BROKEN.speed : 1);
    moveBody(f, p, mx * speed * dt, my * speed * dt, PLAYER.radius);
  }

  // --- parry
  if (cmd.parry && p.parryCd <= 0 && !p.menu && payStrain(w, p, 'parry', true)) {
    if (p.parryT > 0) endParry(p); // pressed again before the last one was over
    p.parryT = PARRY.window;
    p.parryCd = restOf(p, 'parry');
    w.events.push({ type: 'sound', name: 'parrySwing' });
  }

  // --- the other weapon slot (an empty slot is your bare fists)
  if (cmd.switchWeapon && p.burstLeft === 0 && (p.weapon || p.offhand)) {
    const other = p.offhand;
    p.offhand = p.weapon;
    equip(p, other);
    w.events.push({ type: 'sound', name: 'switch' });
  }

  // --- menus
  if (p.menu) {
    const m = p.menu;
    const prop = f.props.find((q) => q.id === m.propId);
    const at = prop ?? (m.kind === 'decorate' && m.tx !== undefined && m.ty !== undefined ? { x: center(m.tx), y: center(m.ty) } : null);
    if (m.kind !== 'worldMap' && m.kind !== 'meet' && m.kind !== 'talk' && m.kind !== 'held' && m.kind !== 'prelude' && m.kind !== 'parley' && (!at || dist(p.x, p.y, at.x, at.y) > PLAYER.interactRadius + 60)) p.menu = null; // (the world map is no prop's: it stays until it is closed)
  }
  if (cmd.map) toggleMap(w, p);
  for (const a of cmd.actions) { doAction(w, p, a); if (w.floor !== f) return; } // an action may have taken us to another floor
  if (cmd.interact) { useE(w, p); if (w.floor !== f) return; }
  stepHold(w, p, cmd.interactHeld, dt);

  // --- attack
  const ready = !p.menu && p.switchT <= 0;
  const rate = 1 + KILL_REWARD.fireRateBonus * boost;
  const g = p.weapon;
  if (!g) {
    // bare fists: quick punches
    const u = UNARMED.fists;
    if (cmd.fire && ready && p.fireCd <= 0 && payStrain(w, p, 'fists', freshFire)) {
      p.fireCd = 1 / (u.rate * rate);
      meleeHit(w, p, { range: u.range, arc: u.arc, damage: u.damage * unarmedMult(p, false), knockback: u.knockback, critBonus: 0, lifesteal: 0, stun: 0, kind: 'punch' });
    }
  } else {
    const base = WEAPON_BASES[g.baseId];
    const st = effectiveStats(g);
    if (st.melee) {
      const m = base.melee!;
      // a committed swing wants a fresh press each time (one a moment early still counts); daggers swing for as long as the button is held
      if (freshFire) p.swingBuf = MELEE.buffer;
      const want = m.root ? p.swingBuf > 0 : cmd.fire;
      // (the daggers' Shadow Flurry: for a while their cuts cost no strain)
      if (want && ready && p.fireCd <= 0 && ((p.flurryT > 0 && !m.root) || payStrain(w, p, `basic:${g.baseId}`, freshFire || !!m.root, g))) {
        p.fireCd = 1 / (st.fireRate * rate);
        p.swingBuf = 0;
        if (m.root) p.rootT = m.root;
        wearDown(w, p, g, st);
        meleeHit(w, p, { range: st.reach, arc: st.arc, damage: st.damage * levelDamageMult(p) * masteryDamage(p, g), knockback: st.knockback, critBonus: st.critBonus, lifesteal: st.lifesteal, stun: 0, kind: 'weapon', elem: weaponElements(g) });
        cutShots(w, p, g, st);
        if (st.through > 0 && !st.broken) swordBeam(w, p, g, st, st.damage * levelDamageMult(p) * masteryDamage(p, g));
        p.riposteT = st.broken ? 0 : SWORD_CUT.riposteWindow;
      }
    } else {
      if (g.mag > st.magSize) g.mag = st.magSize;
      if (!cmd.fire && p.bloom > 0) p.bloom = Math.max(0, p.bloom - (base.bloom?.recover ?? 1) * dt);
      if (p.burstLeft > 0) {
        // the rest of a volley fires by itself
        p.burstT -= dt;
        if (p.burstT <= 0) {
          if (g.mag > 0) { fireShot(w, p, g, st, 1); p.burstLeft--; p.burstT = base.burst?.gap ?? 0.07; } else p.burstLeft = 0;
        }
      } else if (p.reloadT > 0) {
        p.charge = 0;
        p.reloadT -= dt;
        if (p.reloadT <= 0) {
          if (p.drawing) g.mag = st.magSize; // out of spare qi: a slow, free charge drawn from the air
          else { const take = Math.min(st.magSize - g.mag, g.reserve); g.mag += take; g.reserve -= take; }
          p.drawing = false;
        }
      } else if ((cmd.reload && g.mag < st.magSize && (g.reserve > 0 || g.mag === 0)) || (g.mag === 0 && cmd.fire && p.charge <= 0)) {
        p.drawing = g.reserve === 0;
        p.reloadT = st.reloadTime * (p.drawing ? DROPS.drawQiMult : 1);
        p.charge = 0;
        w.events.push({ type: 'sound', name: 'reload' });
      } else if (base.charge) {
        // charge weapons: hold to charge, release to fire
        if (cmd.fire && ready && g.mag > 0 && p.fireCd <= 0 && (p.charge > 0 || payStrain(w, p, `basic:${g.baseId}`, freshFire, g))) p.charge = Math.min(base.charge.time, p.charge + dt); // (the strain is paid as the charge begins)
        else if (p.charge > 0) {
          const k = p.charge / base.charge.time;
          p.fireCd = 1 / (st.fireRate * rate);
          fireShot(w, p, g, st, base.charge.minMult + (1 - base.charge.minMult) * k, k >= 1);
          p.charge = 0;
        }
      } else if (cmd.fire && p.fireCd <= 0 && ready && g.mag > 0 && payStrain(w, p, `basic:${g.baseId}`, freshFire, g)) {
        p.fireCd = 1 / (st.fireRate * rate);
        fireShot(w, p, g, st, 1);
        if (base.burst) { p.burstLeft = base.burst.count - 1; p.burstT = base.burst.gap; }
      }
    }
  }

  p.fireHeld = cmd.fire;

  // --- the skill of the weapon in your hands
  if (cmd.skill && !p.menu) useSkill(w, p, cmd.skill);

  // --- your true monster: a quick transformation
  if (cmd.form && !p.menu) transform(w, p);

  // --- the belt: eat what is on key 1, 2 or 3
  if (cmd.belt && !p.menu) useBelt(w, p, cmd.belt - 1);

  // --- legs: a kick that is always there, whatever you are holding (D39)
  if (cmd.kick && !p.menu && p.kickCd <= 0 && payStrain(w, p, 'kick', freshKick)) {
    const k = UNARMED.kick, iron = worn.bootsArt === 'ironleg';
    const range = k.range * (iron ? ARMOR_TUNING.ironlegRange : 1); // (Iron Leg reaches further at everything a kick touches)
    p.kickCd = restOf(p, 'kick', k.cooldown);
    if (iron) wearArmor(w, p, 'boots', ARMOR_TUNING.wearPerIronKick);
    meleeHit(w, p, { range, arc: k.arc, damage: k.damage * unarmedMult(p) * (iron ? ARMOR_TUNING.ironlegDamage : 1), knockback: k.knockback, critBonus: 0, lifesteal: 0, stun: k.stun, kind: 'kick' });
    shakeScenery(w, p, range, k.arc); // a kick at tall scenery may shake its fruit loose
    kickStone(w, p, range, k.arc); // and a kick at a puzzle's stone sends it sliding
  }

  // --- the art woven into your robe
  if (cmd.art && !p.menu && p.artCd <= 0 && worn.robeArt && payStrain(w, p, `art:${worn.robeArt}`, true)) useArt(w, p, worn.robeArt);
}
