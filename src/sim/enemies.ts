// Enemy and guardian behaviour. Ten behaviours, each visibly different; every enemy type in
// src/data/enemies.ts picks one of them and brings its own numbers, shots, colour and lines.

import { clearElements, elementSpeed, weaponElements } from './elements';
import { EARLY, earlyMult, PARRY, POPULATION, TUNING, SWORD_CUT } from '../data/balance';
import { AWAKENED, FORM_POWER } from '../data/blood';
import { CHAMPION, ENEMIES, LEVEL_SCALING, type EnemyDef } from '../data/enemies';
import { THEMES, type LandTwist } from '../data/floors';
import { blocked, damagePlayer, dist, enemyDamageMult, enemyRadius, hitPower, hurtEnemy, levelDamageMult, moveBody, nearestPlayer, newId, openGround, parrySuccess, rngOf, spawnProjectile } from './core';
import { effectiveStats } from './gear';
import { inBossRoom } from './map';
import { clearLine, dirToPlayer, dirToSpot } from './path';
import type { Enemy, Player, Projectile, World, Zone } from './types';
import { pow } from './steady';

/** An enemy's health at this level, before what a floor walked back down to, a champion's size or a test rule does to it. */
export const enemyHpAt = (type: string, level: number): number => { const def = ENEMIES[type]; return def.hp * (1 + (level - 1) * LEVEL_SCALING.hpPerLevel) * earlyMult(level, EARLY.hp) * TUNING.enemyHp * (def.boss ? TUNING.bossHp : 1); };

export function spawnEnemy(w: World, type: string, x: number, y: number, level: number): Enemy {
  const def = ENEMIES[type];
  const rng = rngOf(w);
  const again = !!w.floor.again; // a floor walked back down to: everything on it is stronger
  const hp = Math.round(enemyHpAt(type, level) * (again ? AWAKENED.hp : 1) * w.cheats.enemyHp);
  const e: Enemy = {
    id: newId(w), type, level, x, y, hp, maxHp: hp,
    state: 'idle', stateT: 0,
    cd: rng.range(0.5, 1.5), cd2: rng.range(3, 6),
    dirX: 0, dirY: 1, homeX: x, homeY: y, spawnX: x, spawnY: y, facing: 1, moving: false, hurtT: 0,
    buffT: startBuff(def),
    stunT: 0, frozenT: 0, champion: false, kx: 0, ky: 0, n: 0, a: 0, atk: 0,
    angry: false, seed: rng.next(), phase: 1, bossRoom: false, area: -1, risen: false, called: false, mods: { speed: 1, damage: again ? AWAKENED.damage : 1 }, dead: false,
  };
  w.enemies.push(e);
  return e;
}

/** Turn an ordinary enemy into the champion of its pack: a mini boss. */
export function makeChampion(e: Enemy): void {
  e.champion = true;
  e.level += CHAMPION.levels;
  e.maxHp = Math.round(e.maxHp * CHAMPION.hp);
  e.hp = e.maxHp;
}

function startBuff(def: EnemyDef): number {
  return def.behavior === 'tyrant' ? def.ai.randomCounterEvery : def.behavior === 'sorcerer' ? def.ai.blinkEvery : 0;
}

/**
 * Put a living enemy back where it started (used when the floor settles after the party dies).
 * It keeps its wounds: so however hard a guardian is, every attempt brings it closer to falling,
 * and nobody can end up stuck in the tower for good.
 */
export function resetEnemy(w: World, e: Enemy): void {
  const def = ENEMIES[e.type];
  e.x = e.spawnX; e.y = e.spawnY; e.homeX = e.spawnX; e.homeY = e.spawnY;
  e.state = 'idle'; e.stateT = 0; e.n = 0; e.a = 0; e.atk = 0;
  if (e.hp >= e.maxHp * 0.5) e.phase = 1;
  e.cd = rngOf(w).range(0.5, 1.5); e.cd2 = rngOf(w).range(3, 6);
  e.buffT = startBuff(def);
  clearElements(e);
  e.stunT = 0; e.frozenT = 0; e.kx = 0; e.ky = 0; e.angry = false; e.moving = false; e.hurtT = 0;
}

function setState(e: Enemy, s: string) { e.state = s; e.stateT = 0; e.n = 0; }

function go(w: World, e: Enemy, tx: number, ty: number, speed: number, dt: number): boolean {
  const dx = tx - e.x, dy = ty - e.y;
  const d = Math.hypot(dx, dy);
  if (d < 1) return false;
  return goDir(w, e, dx / d, dy / d, speed, dt);
}
/** Walk toward a player, going around walls and obstacles when they are in the way. */
function chase(w: World, e: Enemy, p: Player, speed: number, dt: number): void {
  const v = dirToPlayer(w, e, p, ENEMIES[e.type].radius);
  goDir(w, e, v.x, v.y, speed, dt);
}
/** Returns false if it ran into something. */
function goDir(w: World, e: Enemy, nx: number, ny: number, speed: number, dt: number): boolean {
  const r = ENEMIES[e.type].radius;
  const ox = e.x, oy = e.y, step = speed * TUNING.enemySpeed * e.mods.speed * (e.webbed ? FORM_POWER.webSlow : 1) * elementSpeed(e) * dt;
  moveBody(w.floor, e, nx * step, ny * step, r);
  if (Math.abs(nx) > 0.2) e.facing = nx > 0 ? 1 : -1;
  e.moving = true;
  return Math.hypot(e.x - ox, e.y - oy) > step * 0.5;
}
function aimAt(e: Enemy, p: Player) {
  const d = dist(e.x, e.y, p.x, p.y) || 1;
  e.dirX = (p.x - e.x) / d; e.dirY = (p.y - e.y) / d;
  e.facing = e.dirX >= 0 ? 1 : -1;
}
const aimAngle = (e: Enemy) => Math.atan2(e.dirY, e.dirX);

/** Is there a clear straight line (no wall or obstacle) between this enemy and the player? */
function sees(w: World, e: Enemy, p: Player): boolean {
  return clearLine(w.floor, e.x, e.y, p.x, p.y);
}

/**
 * A melee swing. A player who parries at the right moment takes nothing, stuns the attacker and hits back.
 * Returns true once the swing has landed or been parried.
 */
function strike(w: World, e: Enemy, range: number, damage: number, unblockable = false): boolean {
  for (const p of w.players) {
    if (p.dead || dist(e.x, e.y, p.x, p.y) >= range + 13) continue;
    if (!unblockable && p.parryT > 0) {
      const def = ENEMIES[e.type];
      const chain = p.parryMult;
      parrySuccess(w, p, true);
      setState(e, 'chase');
      e.cd = Math.max(e.cd, 0.8);
      // the counter lands first, so it does not get the bonus a stunned enemy takes
      hurtEnemy(w, e, hitPower(p) * chain, p);
      e.stunT = def.boss ? PARRY.bossStunTime : PARRY.stunTime;
      return true;
    }
    // a riposte: a blade swung at just this moment, at this enemy, turns the blow aside and answers it
    const g = p.weapon;
    if (!unblockable && g && p.riposteT > 0 && g.durability > 0) {
      const st = effectiveStats(g);
      let da = Math.atan2(e.y - p.y, e.x - p.x) - p.aim;
      while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2;
      if (st.melee && Math.abs(da) <= st.arc / 2 + 0.35) {
        p.riposteT = 0;
        p.invuln = Math.max(p.invuln, 0.25);
        g.durability = Math.max(0, g.durability - SWORD_CUT.riposteWear * st.wearMult);
        setState(e, 'chase');
        e.cd = Math.max(e.cd, 0.6);
        hurtEnemy(w, e, st.damage * levelDamageMult(p) * SWORD_CUT.riposteDamage, p, st.critBonus, p, weaponElements(g));
        w.events.push({ type: 'riposte', x: e.x, y: e.y });
        return true;
      }
    }
    if (damagePlayer(w, p, damage, false, e)) return true;
  }
  return false;
}

function say(w: World, e: Enemy, line: string, color: number, dy = -70): void {
  const text = ENEMIES[e.type].lines?.[line];
  if (text) w.events.push({ type: 'text', x: e.x, y: e.y + dy, text, color });
}

// ------------------------------------------------------------------ shot patterns

/** What makes this land's enemies fight differently (see LandTwist in src/data/floors.ts). */
const twistOf = (w: World): LandTwist | undefined => THEMES[w.floor.def.theme]?.twist;

type Shot = Partial<Projectile>;
function shoot(w: World, e: Enemy, angle: number, speed: number, damage: number, o: Shot = {}) {
  const def = ENEMIES[e.type], tw = twistOf(w);
  const extra: Shot = {};
  if (tw) {
    // every shot carries the land's twist: a guardian's by half, since it throws so many
    speed *= tw.shotSpeed ?? 1;
    if (tw.homing) extra.homing = tw.homing * (def.boss ? 0.5 : 1);
    if (tw.shotEffect) { extra.effect = tw.shotEffect.effect; extra.effectTime = tw.shotEffect.time; }
    if (tw.burn && rngOf(w).chance(def.boss ? tw.burn.bossChance : tw.burn.chance)) extra.leave = tw.burn.radius;
  }
  spawnProjectile(w, { look: def.shot, spin: true, x: e.x, y: e.y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, damage, radius: 6, life: 2.6, ...extra, ...o });
}
function fan(w: World, e: Enemy, count: number, arc: number, speed: number, damage: number, base = aimAngle(e), o: Shot = {}) {
  for (let i = 0; i < count; i++) shoot(w, e, count === 1 ? base : base - arc / 2 + (arc * i) / (count - 1), speed, damage, o);
}
function ring(w: World, e: Enemy, count: number, speed: number, damage: number, offset = 0, o: Shot = {}) {
  for (let i = 0; i < count; i++) shoot(w, e, offset + (i / count) * Math.PI * 2, speed, damage, o);
}
function zone(w: World, e: Enemy, x: number, y: number, r: number, delay: number, damage: number, o: Partial<Zone> = {}) {
  w.zones.push({ id: newId(w), x, y, r, delay, damage, life: 0, tick: 0, effect: '', effectTime: 0, look: 'blast', color: ENEMIES[e.type].color, dead: false, ...o });
}
/** A random clear spot in the guardian room, between min and max pixels from (x, y). */
function roomSpot(w: World, e: Enemy, x: number, y: number, min: number, max: number, needLine: boolean): { x: number; y: number } | null {
  const rng = rngOf(w), f = w.floor, r = ENEMIES[e.type].radius + 6;
  for (let i = 0; i < 16; i++) {
    const a = rng.range(0, Math.PI * 2), d = rng.range(min, max);
    const sx = x + Math.cos(a) * d, sy = y + Math.sin(a) * d;
    if (f.bossRoom && !inBossRoom(f, sx, sy)) continue;
    if (blocked(f, sx, sy, r)) continue;
    if (needLine && !clearLine(f, e.x, e.y, sx, sy)) continue;
    return { x: sx, y: sy };
  }
  return null;
}

/** A clear spot between min and max pixels from (x, y) that can be seen from there, outside the guardian room. */
function openSpot(w: World, e: Enemy, x: number, y: number, min: number, max: number): { x: number; y: number } | null {
  const rng = rngOf(w), f = w.floor, r = ENEMIES[e.type].radius + 6;
  for (let i = 0; i < 12; i++) {
    const a = rng.range(0, Math.PI * 2), d = rng.range(min, max);
    const sx = x + Math.cos(a) * d, sy = y + Math.sin(a) * d;
    if (inBossRoom(f, sx, sy) || blocked(f, sx, sy, r) || !clearLine(f, x, y, sx, sy)) continue;
    return { x: sx, y: sy };
  }
  return null;
}

/** The dark wizard's land: a shooter that you get too close to steps through the air to somewhere else. */
function tryBlink(w: World, e: Enemy, t: Player, d: number): void {
  const blink = twistOf(w)?.blink;
  if (!blink || e.bossRoom || d > blink.range || e.buffT > 0) return;
  e.buffT = blink.every;
  const spot = openSpot(w, e, t.x, t.y, 240, 340);
  if (!spot) return;
  w.events.push({ type: 'dash', x: e.x, y: e.y });
  e.x = spot.x; e.y = spot.y;
  w.events.push({ type: 'dash', x: e.x, y: e.y });
}

/** A guardian calls its guards back (owner, 2026-12-18: "I clear them super fast and then forget they were ever there"). */
function callGuards(w: World, e: Enemy): void {
  const f = w.floor, swarmer = THEMES[f.def.theme]?.swarmer;
  if (e.called || !swarmer || !ENEMIES[swarmer]) return;
  e.called = true;
  const n = f.def.partySize ?? 4;
  for (let i = 0; i < n; i++) {
    const spot = roomSpot(w, e, e.x, e.y, 110, 300, false) ?? openGround(f, e.x, e.y);
    const g = spawnEnemy(w, swarmer, spot.x, spot.y, e.level);
    g.bossRoom = true; g.angry = true; g.state = 'chase';
  }
  w.events.push({ type: 'text', x: e.x, y: e.y - 96, text: 'THE GUARDS RETURN!', color: 0xffe14a });
  w.events.push({ type: 'sound', name: 'bossRoom' });
}

// ------------------------------------------------------------------ one step for one enemy

export function stepEnemy(w: World, e: Enemy, dt: number): void {
  const def = ENEMIES[e.type];
  const ai = def.ai;
  e.hurtT -= dt; e.cd -= dt; e.cd2 -= dt; e.buffT -= dt; e.stateT += dt;
  e.moving = false;
  // (a cart of the roads: nothing shoves it, and it does nothing by itself. src/sim/muster.ts rolls it)
  if (e.cart) { e.kx = 0; e.ky = 0; return; }
  // being shoved back
  if (Math.abs(e.kx) + Math.abs(e.ky) > 1) {
    moveBody(w.floor, e, e.kx * dt, e.ky * dt, def.radius);
    const fr = pow(0.002, dt);
    e.kx *= fr; e.ky *= fr;
  }
  // stunned by a parry or a kick (or by charging into a wall): cannot act
  if ((e.dazeT ?? 0) > 0) { e.dazeT = (e.dazeT ?? 0) - dt; return; } // staggered by earth
  if (e.frozenT > 0) { e.frozenT -= dt; return; }
  if (e.stunT > 0) { e.stunT -= dt; return; }
  // AT PEACE (one of a party of the roads nobody has drawn steel on): he notices nobody; src/sim/muster.ts walks him
  if (e.peace) return;
  // RUNNING (the last of a robbed cart's people: src/sim/roads.ts): he fights nobody, and makes for his spot
  if (e.runs) { const v = dirToSpot(w, e, e.homeX, e.homeY, def.radius); goDir(w, e, v.x, v.y, def.speed * e.runs, dt); return; }
  const t = nearestPlayer(w, e.x, e.y);
  const d = t ? dist(e.x, e.y, t.x, t.y) : Infinity;
  const dmg = enemyDamageMult(e);
  const rng = rngOf(w);

  // Enemies do nothing until a player comes close (or attacks them). Guardian-room enemies wait
  // for the fight to start (a player walking into the room).
  if (e.state === 'idle') {
    // (on the land a beast walking home notices nobody: src/sim/window.ts)
    const noticed = e.bossRoom ? w.floor.bossAwake : !e.back && !!t && d < POPULATION.aggroRange;
    if ((e.angry && (!e.bossRoom || w.floor.bossAwake)) || noticed) {
      setState(e, 'chase');
      if (!e.bossRoom) for (const o of w.enemies) if (o.state === 'idle' && !o.dead && !o.bossRoom && dist(e.x, e.y, o.x, o.y) < POPULATION.alertRange) o.angry = true;
    } else {
      // ON THE MARCH (a host making for a town's square: src/sim/siege.ts): it walks to its home round the walls, at its
      // marching pace, and mills about only once it is there
      if (e.march && dist(e.x, e.y, e.homeX, e.homeY) > POPULATION.wanderRadius * 1.5) {
        const v = dirToSpot(w, e, e.homeX, e.homeY, def.radius);
        goDir(w, e, v.x, v.y, def.speed * e.march, dt);
      }
      // mill about near where they were placed
      else if (!def.boss && !e.bossRoom) {
        const a = e.seed * 6.283 + Math.floor(w.time / 3 + e.seed * 10) * 2.4;
        const hx = e.homeX + Math.cos(a) * POPULATION.wanderRadius, hy = e.homeY + Math.sin(a) * POPULATION.wanderRadius;
        if (dist(e.x, e.y, hx, hy) > 8) go(w, e, hx, hy, def.speed * 0.35, dt);
      }
      return;
    }
  }

  switch (def.behavior) {
    case 'lobber': {
      if (e.state === 'windup') {
        if (e.stateT >= ai.windup) {
          if (t) {
            aimAt(e, t);
            if (e.level >= ai.tripleFromLevel) fan(w, e, 3, ai.tripleArc, ai.shotSpeed, ai.shotDamage * dmg);
            else shoot(w, e, aimAngle(e), ai.shotSpeed, ai.shotDamage * dmg);
            w.events.push({ type: 'sound', name: 'enemyShot' });
          }
          e.cd = ai.cooldown;
          setState(e, 'chase');
        }
      } else if (t) {
        tryBlink(w, e, t, d);
        if (d > ai.range) chase(w, e, t, def.speed, dt);
        else if (e.cd <= 0 && sees(w, e, t)) { aimAt(e, t); setState(e, 'windup'); }
        else if (!sees(w, e, t)) chase(w, e, t, def.speed, dt);
        else if (d < ai.range * 0.45) goDir(w, e, (e.x - t.x) / d, (e.y - t.y) / d, def.speed * 0.7, dt);
      }
      break;
    }
    case 'lunger': {
      const leap = twistOf(w)?.lunge ?? 1; // the spider lands: they leap from further away, and faster
      if (e.state === 'windup') {
        if (e.stateT >= ai.windup) setState(e, 'lunge');
      } else if (e.state === 'lunge') {
        goDir(w, e, e.dirX, e.dirY, ai.lungeSpeed * leap, dt);
        if (e.n === 0 && strike(w, e, def.radius + 4, ai.lungeDamage * dmg)) e.n = 1;
        if (e.state === 'lunge' && e.stateT >= ai.lungeTime) setState(e, 'dazed');
      } else if (e.state === 'dazed') {
        if (e.stateT >= ai.dazedTime) { setState(e, 'chase'); e.cd = 1.0; }
      } else if (t) {
        if (d < ai.lungeRange * leap && e.cd <= 0 && sees(w, e, t)) { aimAt(e, t); setState(e, 'windup'); }
        else {
          // weave from side to side on the way in
          const v = dirToPlayer(w, e, t);
          const a = Math.atan2(v.y, v.x) + Math.sin(w.time * 2.3 + e.seed * 20) * ai.wobble;
          goDir(w, e, Math.cos(a), Math.sin(a), def.speed, dt);
        }
      }
      break;
    }
    case 'fanner': {
      if (e.state === 'windup') {
        if (t) aimAt(e, t);
        if (e.stateT >= ai.windup) {
          e.atk++;
          if (e.atk % 3 === 0) { setState(e, 'stream'); e.a = aimAngle(e); }
          else {
            fan(w, e, ai.fanCount, ai.fanArc, ai.shotSpeed, ai.shotDamage * dmg);
            w.events.push({ type: 'sound', name: 'enemyFan' });
            e.cd = ai.cooldown; setState(e, 'chase');
          }
        }
      } else if (e.state === 'stream') {
        // a long sweeping stream of shots
        while (e.n < ai.streamCount && e.stateT >= e.n * ai.streamGap) {
          const k = e.n / (ai.streamCount - 1) - 0.5;
          shoot(w, e, e.a + k * ai.streamSweep * (e.seed < 0.5 ? 1 : -1), ai.streamSpeed, ai.shotDamage * dmg);
          w.events.push({ type: 'sound', name: 'enemyFan' });
          e.n++;
        }
        if (e.n >= ai.streamCount) { e.cd = ai.cooldown * 1.2; setState(e, 'chase'); }
      } else if (t) {
        tryBlink(w, e, t, d);
        if (d > ai.range || !sees(w, e, t)) chase(w, e, t, def.speed, dt);
        else if (e.cd <= 0) { aimAt(e, t); setState(e, 'windup'); }
        else if (d < ai.range * 0.5) goDir(w, e, (e.x - t.x) / d, (e.y - t.y) / d, def.speed, dt);
        else {
          // strafe around the player, switching direction now and then
          const side = Math.floor(w.time / 2.5 + e.seed * 7) % 2 ? 1 : -1;
          goDir(w, e, (-(t.y - e.y) / d) * side, ((t.x - e.x) / d) * side, def.speed * 0.8, dt);
        }
      }
      break;
    }
    case 'bomber': {
      if (e.state === 'windup') {
        if (e.stateT >= ai.windup) {
          if (t) {
            // lobbed where the player is standing: it lands a moment later and leaves a pool
            zone(w, e, t.x, t.y, ai.splashRadius, ai.lobDelay, ai.splashDamage * dmg, { life: ai.poolTime, tick: ai.poolTick * dmg, effect: 'slow', effectTime: 0.5, look: 'pool' });
            w.events.push({ type: 'sound', name: 'lob' });
          }
          e.cd = ai.cooldown; setState(e, 'chase');
        }
      } else if (t) {
        tryBlink(w, e, t, d);
        if (d > ai.range + 60) chase(w, e, t, def.speed, dt);
        else if (e.cd <= 0) setState(e, 'windup');
        else if (d < 150) goDir(w, e, (e.x - t.x) / d, (e.y - t.y) / d, def.speed, dt);
        else {
          const side = e.seed < 0.5 ? 1 : -1;
          goDir(w, e, (-(t.y - e.y) / d) * side, ((t.x - e.x) / d) * side, def.speed, dt);
        }
      }
      break;
    }
    case 'ringer': {
      if (e.state === 'windup') {
        if (e.stateT >= ai.windup) setState(e, 'rings');
      } else if (e.state === 'rings') {
        while (e.n < ai.ringWaves && e.stateT >= e.n * ai.ringGap) {
          ring(w, e, ai.ringCount, ai.ringSpeed, ai.ringDamage * dmg, e.seed * 6 + (e.n % 2) * (Math.PI / ai.ringCount), { life: 3 });
          w.events.push({ type: 'sound', name: 'enemyRing' });
          e.n++;
        }
        if (e.n >= ai.ringWaves) { e.cd = ai.cooldown; setState(e, 'chase'); }
      } else if (t) {
        if (d < ai.range && e.cd <= 0 && sees(w, e, t)) setState(e, 'windup');
        else if (d > 180) chase(w, e, t, def.speed, dt);
      }
      break;
    }
    case 'swarmer': {
      const speed = def.speed * (e.buffT > 0 ? ai.rallySpeed : 1) * (e.angry && e.bossRoom && !leaderAlive(w) ? ai.avengeSpeed : 1);
      if (e.state === 'windup') {
        if (e.stateT >= ai.windup) {
          strike(w, e, ai.punchRange + 10, ai.punchDamage * dmg);
          if (e.state === 'windup') { e.cd = ai.cooldown; setState(e, 'chase'); }
        }
      } else if (t) {
        if (d < ai.punchRange + 13 && e.cd <= 0) { aimAt(e, t); setState(e, 'windup'); }
        else if (d > 80) {
          // circle in as a pack rather than in a straight line
          const a = e.seed * Math.PI * 2 + w.time * 0.9;
          const v = dirToPlayer(w, e, t);
          // straight line of sight: swing wide around the target; otherwise just follow the path
          if (Math.abs(v.x * (t.y - e.y) - v.y * (t.x - e.x)) < 1) go(w, e, t.x + Math.cos(a) * 50, t.y + Math.sin(a) * 50, speed, dt);
          else goDir(w, e, v.x, v.y, speed, dt);
        } else if (d > ai.punchRange) chase(w, e, t, speed, dt);
      }
      break;
    }

    // ---------------------------------------------------------------- WARLORD
    case 'warlord': {
      if (e.phase === 1 && e.hp < e.maxHp * 0.5) { e.phase = 2; say(w, e, 'phase2', 0xffe14a); }
      if (!e.called && e.hp < e.maxHp * ai.guardsAt) callGuards(w, e);
      const after = () => { e.cd = e.phase === 2 ? ai.phase2Cooldown : ai.attackCooldown; setState(e, 'chase'); };
      if (e.state === 'windup') {
        if (e.stateT >= ai.sprayWindup) {
          fan(w, e, ai.sprayCount + (e.phase === 2 ? 2 : 0), ai.sprayArc, ai.spraySpeed, ai.sprayDamage * dmg);
          w.events.push({ type: 'sound', name: 'spray' });
          after();
        }
      } else if (e.state === 'boltWind') {
        if (t) aimAt(e, t);
        if (e.stateT >= ai.boltWindup) {
          fan(w, e, ai.boltCount, ai.boltArc, ai.boltSpeed, ai.boltDamage * dmg, aimAngle(e), { bounces: ai.boltBounces, life: 3.4, radius: 7 });
          w.events.push({ type: 'sound', name: 'enemyShot' });
          after();
        }
      } else if (e.state === 'barrageWind') {
        if (t) aimAt(e, t);
        if (e.stateT >= ai.barrageWindup) {
          // a line of blasts walking out from the warlord (three lines below half health): step aside, not back
          const lines = e.phase === 2 ? [-ai.barrageSplay, 0, ai.barrageSplay] : [0];
          for (const off of lines) {
            const a = aimAngle(e) + off;
            for (let k = 1; k <= ai.barrageCount; k++) zone(w, e, e.x + Math.cos(a) * k * ai.barrageStep, e.y + Math.sin(a) * k * ai.barrageStep, ai.barrageRadius, ai.barrageDelay + k * ai.barrageGap, ai.barrageDamage * dmg);
          }
          w.events.push({ type: 'sound', name: 'lob' });
          after();
        }
      } else if (e.state === 'spinWind') {
        if (e.stateT >= ai.spinWindup) { setState(e, 'spin'); e.a = rng.range(0, 6.28); }
      } else if (e.state === 'spin') {
        // spins on the spot throwing shots out in a spiral
        while (e.stateT >= e.n * ai.spinGap && e.n * ai.spinGap < ai.spinTime) {
          for (let k = 0; k < ai.spinArms; k++) shoot(w, e, e.a + (k / ai.spinArms) * Math.PI * 2, ai.spinSpeed, ai.spinDamage * dmg, { life: 3 });
          e.a += ai.spinTurn; e.n++;
          if (e.n % 4 === 0) w.events.push({ type: 'sound', name: 'spray' });
        }
        if (e.stateT >= ai.spinTime) after();
      } else if (t) {
        if (e.cd2 <= 0 && d < 700) {
          e.cd2 = ai.rallyCooldown;
          for (const o of w.enemies) if (ENEMIES[o.type].behavior === 'swarmer' && o.bossRoom && !o.dead) o.buffT = ai.rallyTime;
          say(w, e, 'rally', 0xffe14a, -60);
        }
        if (e.cd <= 0 && d < ai.sprayRange && sees(w, e, t)) {
          aimAt(e, t);
          const r = rng.next();
          e.atk++;
          setState(e, e.phase === 2 && e.atk % 3 === 0 ? 'spinWind' : e.atk % 4 === 2 ? 'barrageWind' : r < 0.45 ? 'boltWind' : 'windup');
        } else if (d > 200) chase(w, e, t, def.speed, dt);
      }
      break;
    }

    // ---------------------------------------------------------------- DUELIST
    case 'duelist': {
      if (e.phase === 1 && e.hp < e.maxHp * ai.phase2At) { e.phase = 2; say(w, e, 'phase2', 0xff3b3b); }
      const two = e.phase === 2;
      if (e.state === 'dart') {
        // zips to a new spot faster than you can track
        const arrived = dist(e.x, e.y, e.homeX, e.homeY) < 14 || !go(w, e, e.homeX, e.homeY, ai.dartSpeed, dt) || e.stateT > 0.7;
        if (arrived) {
          if (t) {
            aimAt(e, t);
            fan(w, e, ai.fanCount, ai.fanArc, ai.shotSpeed, ai.shotDamage * dmg);
            if (two) fan(w, e, ai.fanCount - 1, ai.fanArc * 0.85, ai.shotSpeed * 0.72, ai.shotDamage * dmg);
            w.events.push({ type: 'sound', name: 'enemyFan' });
          }
          e.atk++;
          e.cd = two ? ai.phase2Pause : ai.dartPause;
          setState(e, 'chase');
        }
      } else if (e.state === 'slashWind') {
        if (e.stateT >= ai.slashWindup) setState(e, 'slash');
      } else if (e.state === 'slash') {
        // a blink-fast lunge straight through you: parry it and the duelist is wide open
        goDir(w, e, e.dirX, e.dirY, ai.slashSpeed, dt);
        if (e.n === 0 && strike(w, e, def.radius + 8, ai.slashDamage * dmg)) e.n = 1;
        if (e.state === 'slash' && e.stateT >= ai.slashTime) { e.atk++; e.cd = 0.35; setState(e, 'chase'); }
      } else if (e.state === 'crossWind') {
        if (e.stateT >= ai.crossWindup) {
          // crossing lines of blade strikes through where you stood (three lines when enraged), then straight into a slash
          const lines = two ? 3 : 2, base = rng.range(0, Math.PI);
          for (let l = 0; l < lines; l++) {
            const a = base + (l * Math.PI) / lines;
            for (let k = -ai.crossReach; k <= ai.crossReach; k++) zone(w, e, e.homeX + Math.cos(a) * k * ai.crossStep, e.homeY + Math.sin(a) * k * ai.crossStep, ai.crossRadius, ai.crossDelay + Math.abs(k) * 0.05, ai.crossDamage * dmg);
          }
          w.events.push({ type: 'sound', name: 'enemyFan' });
          e.atk++;
          if (t) { aimAt(e, t); setState(e, 'slashWind'); } else setState(e, 'chase');
        }
      } else if (e.state === 'spiralWind') {
        if (e.stateT >= ai.spiralWindup) { setState(e, 'spiral'); e.a = rng.range(0, 6.28); }
      } else if (e.state === 'spiral') {
        const arms = two ? 3 : 2;
        while (e.stateT >= e.n * ai.spiralGap && e.n * ai.spiralGap < ai.spiralTime) {
          for (let k = 0; k < arms; k++) shoot(w, e, e.a + (k / arms) * Math.PI * 2, ai.spiralSpeed, ai.spiralDamage * dmg, { life: 3.2 });
          e.a += ai.spiralTurn * (e.atk % 2 ? 1 : -1); e.n++;
          if (e.n % 3 === 0) w.events.push({ type: 'sound', name: 'enemyFan' });
        }
        if (e.stateT >= ai.spiralTime) { e.atk++; e.cd = 0.6; setState(e, 'chase'); }
      } else if (t && e.cd <= 0) {
        if (e.atk % ai.spiralEvery === ai.spiralEvery - 1) setState(e, 'spiralWind');
        else if (e.atk % ai.crossEvery === ai.crossEvery - 2) { e.homeX = t.x; e.homeY = t.y; setState(e, 'crossWind'); }
        else if (d < ai.slashRange && rng.chance(0.6)) { aimAt(e, t); setState(e, 'slashWind'); }
        else {
          const spot = roomSpot(w, e, t.x, t.y, ai.dartMin, ai.dartMax, true);
          if (spot) { e.homeX = spot.x; e.homeY = spot.y; setState(e, 'dart'); }
          else { aimAt(e, t); setState(e, 'slashWind'); }
        }
      }
      break;
    }

    // ---------------------------------------------------------------- SORCERER
    case 'sorcerer': {
      if (e.phase === 1 && e.hp < e.maxHp * 0.5 && e.state !== 'morph') {
        // second form: cannot be hurt while it changes
        setState(e, 'morph');
        w.projectiles = w.projectiles.filter((q) => q.fromPlayer);
        say(w, e, 'morph1', def.color, -80);
        w.events.push({ type: 'sound', name: 'morph' });
      }
      const after = () => { e.atk++; e.cd = e.phase === 2 ? ai.phase2Cooldown : ai.castCooldown; setState(e, 'chase'); };
      if (e.state === 'morph') {
        if (e.stateT >= ai.morphTime) {
          e.phase = 2; e.cd = 0.8; e.atk = 0; setState(e, 'chase');
          say(w, e, 'morph2', 0xff3b3b, -120);
          w.events.push({ type: 'shockwave', x: e.x, y: e.y });
        }
      } else if (e.state === 'blink') {
        // teleports across the room
        if (e.n === 0 && e.stateT >= ai.blinkTime / 2) {
          const spot = t ? roomSpot(w, e, t.x, t.y, 260, 420, false) : null;
          if (spot) { e.x = spot.x; e.y = spot.y; }
          e.n = 1;
        }
        if (e.stateT >= ai.blinkTime) setState(e, 'chase');
      } else if (e.state === 'orbs') {
        // volleys of shots that curve toward you
        while (e.n < ai.orbBursts && e.stateT >= ai.orbWindup + e.n * ai.orbGap) {
          if (t) aimAt(e, t);
          fan(w, e, ai.orbCount, ai.orbArc, ai.orbSpeed, ai.orbDamage * dmg, aimAngle(e), { homing: ai.orbHoming, life: ai.orbLife, effect: 'slow' });
          w.events.push({ type: 'sound', name: 'enemyOrb' });
          e.n++;
        }
        if (e.n >= ai.orbBursts) after();
      } else if (e.state === 'clouds') {
        if (e.stateT >= ai.cloudWindup) {
          // clouds that linger and slow you down
          for (let i = 0; i < ai.cloudCount && t; i++) {
            const a = rng.range(0, 6.28), r = i === 0 ? 0 : rng.range(90, 190);
            zone(w, e, t.x + Math.cos(a) * r, t.y + Math.sin(a) * r, ai.cloudRadius, ai.cloudDelay + i * 0.12, ai.cloudDamage * dmg, { life: ai.cloudTime, tick: ai.cloudTick * dmg, effect: 'slow', effectTime: 0.6, look: 'cloud' });
          }
          w.events.push({ type: 'sound', name: 'lob' });
          after();
        }
      } else if (e.state === 'cage') {
        if (e.stateT >= ai.cageWindup) {
          // a ring of slowing cloud closes round you with one gap in it, and the middle goes off: get out through the gap
          if (t) {
            const gap = rng.int(0, ai.cageCount - 1);
            for (let i = 0; i < ai.cageCount; i++) {
              if (i === gap || i === (gap + 1) % ai.cageCount) continue;
              const a = (i / ai.cageCount) * Math.PI * 2;
              zone(w, e, t.x + Math.cos(a) * ai.cageRadius, t.y + Math.sin(a) * ai.cageRadius, ai.cageCloud, ai.cageDelay, ai.cloudDamage * dmg, { life: ai.cageTime, tick: ai.cageTick * dmg, effect: 'slow', effectTime: 0.6, look: 'cloud' });
            }
            zone(w, e, t.x, t.y, ai.cageBlast, ai.cageFuse, ai.cageDamage * dmg);
          }
          w.events.push({ type: 'sound', name: 'lob' });
          after();
        }
      } else if (e.state === 'curse') {
        if (t) aimAt(e, t);
        if (e.stateT >= ai.curseWindup) {
          // a fast bolt that weakens your damage
          fan(w, e, e.phase === 2 ? 3 : 1, 0.5, ai.curseSpeed, ai.curseDamage * dmg, aimAngle(e), { effect: 'weak', radius: 8, look: 'curse' });
          w.events.push({ type: 'sound', name: 'curse' });
          after();
        }
      } else if (e.state === 'beams') {
        if (e.stateT >= ai.beamWindup + ai.beamTime + 0.2) after();
      } else if (e.state === 'sweep') {
        // one beam turning all the way round, with rings of shots on top
        while (e.stateT >= ai.beamWindup + e.n * ai.ringEvery && e.stateT < ai.beamWindup + ai.sweepTime) {
          ring(w, e, ai.ringCount, ai.ringSpeed, ai.orbDamage * dmg, e.n * 0.26, { life: 4 });
          w.events.push({ type: 'sound', name: 'enemyOrb' });
          e.n++;
        }
        if (e.stateT >= ai.beamWindup + ai.sweepTime + 0.2) after();
      } else if (t) {
        if (e.phase === 1) {
          if (e.buffT <= 0) { e.buffT = ai.blinkEvery; setState(e, 'blink'); }
          else if (e.cd <= 0) setState(e, ['orbs', 'clouds', 'curse', 'cage'][e.atk % 4]);
          else if (d < 230) goDir(w, e, (e.x - t.x) / d, (e.y - t.y) / d, def.speed, dt);
          else if (d > 430 || !sees(w, e, t)) chase(w, e, t, def.speed, dt);
        } else if (e.cd <= 0) {
          aimAt(e, t);
          const pick = e.atk % 5;
          const beam = (angle: number, turn: number, life: number) => w.beams.push({
            id: newId(w), ownerId: e.id, angle, turn, delay: ai.beamWindup, life, width: ai.beamWidth, length: ai.beamLength, reach: ai.beamLength, damage: ai.beamDamage * dmg, color: def.color, dead: false,
          });
          if (pick === 0 || pick === 2) {
            // two beams that start either side of you and sweep across
            const a = aimAngle(e);
            beam(a - ai.beamSpread, ai.beamTurn, ai.beamTime);
            beam(a + ai.beamSpread, -ai.beamTurn, ai.beamTime);
            setState(e, 'beams');
          } else if (pick === 1) setState(e, 'orbs');
          else if (pick === 4) setState(e, 'cage');
          else {
            beam(aimAngle(e) + Math.PI, ai.sweepTurn * (rng.chance(0.5) ? 1 : -1), ai.sweepTime);
            setState(e, 'sweep');
          }
          if (e.state !== 'orbs' && e.state !== 'cage') w.events.push({ type: 'sound', name: 'beamCharge' });
        } else if (d > 150) chase(w, e, t, ai.giantSpeed, dt);
      }
      break;
    }

    // ---------------------------------------------------------------- TYRANT
    case 'tyrant': {
      if (e.phase === 1 && e.hp < e.maxHp * 0.5) { e.phase = 2; say(w, e, 'phase2', 0xff3b3b, -110); }
      const two = e.phase === 2;
      const fast = two ? 0.8 : 1;
      const afterAttack = () => { e.cd = two ? ai.phase2Cooldown : ai.attackCooldown; setState(e, 'chase'); };
      const stomp = () => {
        w.shockwaves.push({ id: newId(w), x: e.x, y: e.y, r: 20, maxR: ai.stompRadius, speed: ai.stompSpeed, damage: ai.stompDamage * dmg, color: def.color, hit: [], dead: false });
        w.events.push({ type: 'shockwave', x: e.x, y: e.y });
      };
      if (e.state === 'counter') {
        if (e.stateT >= ai.counterTime) { e.cd2 = ai.counterCooldown; setState(e, 'chase'); }
      } else if (e.state === 'stompWind') {
        if (e.stateT >= ai.stompWindup * fast) { stomp(); if (two) setState(e, 'stomp2'); else afterAttack(); }
      } else if (e.state === 'stomp2') {
        if (e.stateT >= ai.stomp2Delay) { stomp(); afterAttack(); }
      } else if (e.state === 'fanWind') {
        if (e.stateT >= ai.fanWindup * fast) {
          if (t) aimAt(e, t);
          fan(w, e, ai.fanCount, ai.fanArc, ai.fanSpeed, ai.fanDamage * dmg, aimAngle(e), { bounces: ai.fanBounces, life: 3 });
          if (two) fan(w, e, ai.fanCount - 1, ai.fanArc, ai.fanSpeed * 0.7, ai.fanDamage * dmg, aimAngle(e), { bounces: ai.fanBounces, life: 3.4 });
          w.events.push({ type: 'sound', name: 'enemyRing' });
          afterAttack();
        }
      } else if (e.state === 'rainWind') {
        if (e.stateT >= ai.rainWindup * fast) {
          // fire falls from above: get out of the circles
          for (let i = 0; i < ai.rainCount + (two ? 3 : 0) && t; i++) {
            const a = rng.range(0, 6.28), r = i < 2 ? i * 40 : rng.range(60, ai.rainSpread);
            zone(w, e, t.x + Math.cos(a) * r, t.y + Math.sin(a) * r, ai.rainRadius, ai.rainDelay + i * 0.09, ai.rainDamage * dmg);
          }
          w.events.push({ type: 'sound', name: 'lob' });
          afterAttack();
        }
      } else if (e.state === 'leapWind') {
        if (e.stateT >= ai.leapWindup * fast) {
          // it jumps: a circle shows where it will come down. Be somewhere else.
          const land = t && !blocked(w.floor, t.x, t.y, def.radius + 4) ? { x: t.x, y: t.y } : roomSpot(w, e, t?.x ?? e.x, t?.y ?? e.y, 0, 160, false);
          if (!land) afterAttack();
          else {
            e.homeX = land.x; e.homeY = land.y;
            zone(w, e, land.x, land.y, ai.leapRadius, ai.leapAir, ai.leapDamage * dmg);
            setState(e, 'leap');
          }
        }
      } else if (e.state === 'leap') {
        const left = ai.leapAir - e.stateT;
        if (left > dt) { e.x += ((e.homeX - e.x) * dt) / left; e.y += ((e.homeY - e.y) * dt) / left; e.moving = true; }
        else {
          e.x = e.homeX; e.y = e.homeY;
          ring(w, e, ai.leapRing, ai.leapRingSpeed, ai.fanDamage * dmg, rng.range(0, 1), { life: 2.4 });
          w.events.push({ type: 'shockwave', x: e.x, y: e.y });
          afterAttack();
        }
      } else if (e.state === 'chargeWind') {
        if (t) aimAt(e, t);
        if (e.stateT >= ai.chargeWindup * fast) setState(e, 'charge');
      } else if (e.state === 'charge') {
        // cannot be parried: dash out of the way. Hitting a wall stuns the tyrant.
        const moved = goDir(w, e, e.dirX, e.dirY, ai.chargeSpeed, dt);
        if (e.n === 0 && strike(w, e, def.radius + 6, ai.chargeDamage * dmg, true)) e.n = 1;
        if (!moved && e.stateT > 0.12) {
          afterAttack();
          e.stunT = ai.wallDaze;
          say(w, e, 'crash', 0xffe14a, -110);
          w.events.push({ type: 'sound', name: 'shockwave' });
        } else if (e.stateT >= ai.chargeTime) afterAttack();
      } else if (t) {
        // The counter: it reads a wind-up (a charging weapon) and braces to throw the hit back. It also does it unprompted now and then.
        const sawWindup = w.players.some((p) => !p.dead && p.charge >= ai.counterWindupThreshold && dist(p.x, p.y, e.x, e.y) < ai.counterSightRange);
        if (e.cd2 <= 0 && (sawWindup || e.buffT <= 0)) {
          e.buffT = ai.randomCounterEvery * rng.range(0.7, 1.3);
          setState(e, 'counter');
          w.events.push({ type: 'counterStance', x: e.x, y: e.y });
        } else if (e.cd <= 0) {
          const r = rng.next();
          aimAt(e, t);
          if (d < 230) setState(e, r < 0.4 ? 'stompWind' : r < 0.65 ? 'chargeWind' : r < 0.85 ? 'rainWind' : 'leapWind');
          else setState(e, r < 0.28 ? 'fanWind' : r < 0.5 ? 'chargeWind' : r < 0.7 ? 'rainWind' : r < 0.92 ? 'leapWind' : 'stompWind');
        } else if (d > 70) chase(w, e, t, def.speed * (two ? 1.25 : 1), dt);
      }
      break;
    }
  }
}

/** Is the guardian room's leader still standing? */
function leaderAlive(w: World): boolean {
  return w.enemies.some((o) => o.bossRoom && ENEMIES[o.type].boss && !o.dead);
}

/**
 * A tyrant in its counter stance throws a player's hit straight back. Returns true if it did
 * (the hit does nothing).
 */
export function tryCounter(w: World, e: Enemy, by: Player | null, charged: boolean): boolean {
  const def = ENEMIES[e.type];
  if (def.behavior !== 'tyrant' || e.state !== 'counter') return false;
  const ai = def.ai;
  const tgt = by ?? w.players[0];
  const d = dist(e.x, e.y, tgt.x, tgt.y) || 1;
  spawnProjectile(w, {
    kind: 'reflect', look: 'reflect', spin: true, x: e.x, y: e.y, vx: ((tgt.x - e.x) / d) * ai.reflectSpeed, vy: ((tgt.y - e.y) / d) * ai.reflectSpeed,
    damage: (charged ? ai.reflectChargedDamage : ai.reflectDamage) * enemyDamageMult(e), radius: 7, life: 2,
  });
  w.events.push({ type: 'counter', x: e.x, y: e.y });
  return true;
}

/** Keep enemies from standing inside each other. */
export function separateEnemies(w: World): void {
  const es = w.enemies;
  for (let i = 0; i < es.length; i++) for (let j = i + 1; j < es.length; j++) {
    const a = es[i], b = es[j];
    const min = enemyRadius(a) + enemyRadius(b);
    const dx = b.x - a.x, dy = b.y - a.y;
    if (Math.abs(dx) >= min || Math.abs(dy) >= min) continue;
    const d = Math.hypot(dx, dy);
    if (d >= min || d < 0.01) continue;
    const push = (min - d) / 2, nx = dx / d, ny = dy / d;
    if (!ENEMIES[a.type].boss) moveBody(w.floor, a, -nx * push, -ny * push, ENEMIES[a.type].radius);
    if (!ENEMIES[b.type].boss) moveBody(w.floor, b, nx * push, ny * push, ENEMIES[b.type].radius);
  }
}
