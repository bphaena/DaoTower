// Enemy and guardian behaviour. Ten behaviours, each visibly different; every enemy type in
// src/data/enemies.ts picks one of them and brings its own numbers, shots, colour and lines.

import { clearElements, elementSpeed, weaponElements } from './elements';
import { EARLY, earlyMult, PARRY, PLAYER, POPULATION, TILE, TUNING, SWORD_CUT } from '../data/balance';
import { AWAKENED, FORM_POWER } from '../data/blood';
import { BOSS_TRAITS, BOSS_TRAIT_TUNING, CHAMPION, ENEMIES, LAND_KITS, LEVEL_SCALING, type BossTrait, type EnemyDef } from '../data/enemies';
import { ARENA, THEMES, type LandTwist } from '../data/floors';
import { SPINE } from '../data/spine';
import { RUNE, RUNGS, blocked, damagePlayer, dist, enemyDamageMult, enemyRadius, hitPower, hurtEnemy, levelDamageMult, moveBody, nearestPlayer, newId, openGround, parrySuccess, rngOf, spawnProjectile, wallBetween } from './core';
import { effectiveStats } from './gear';
import { inBossRoom } from './map';
import { clearLine, dirToPlayer, dirToSpot } from './path';
import type { Enemy, Floor, Player, Projectile, World, Zone } from './types';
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
/** The states of a body in which what is coming CANNOT BE PARRIED (the scene marks them with the one sign for "move": crimson and gold, `NO_PARRY`). */
export const NO_PARRY_STATES: readonly string[] = ['chargeWind', 'charge', 'sweepWind', 'spinWind', 'spin', 'spiralWind', 'spiral', 'soulWind', 'soul', 'sporeWind', 'spore', 'lanceWind', 'lance'];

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
  const ox = e.x, oy = e.y, step = speed * TUNING.enemySpeed * e.mods.speed * (e.webbed ? FORM_POWER.webSlow : 1) * elementSpeed(e) * (ENEMIES[e.type].boss && e.bossRoom && bossTrait(e)?.id === 'swift' ? BOSS_TRAIT_TUNING.swift.speed : 1) * dt;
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
    // (ONE WHO STANDS ABOVE YOU: a parry only takes the edge off his blow. It stuns nobody and sends nothing back. src/sim/spine.ts)
    if (!unblockable && (p.parryT > 0 || p.riposteT > 0) && RUNGS.above?.(w, e)) {
      if (p.parryT > 0 && damagePlayer(w, p, damage * SPINE.parry, false, e)) { w.events.push({ type: 'text', x: p.x, y: p.y - 46, text: 'TOO STRONG TO TURN', color: 0xff6a5a }); return true; }
      if (damagePlayer(w, p, damage, false, e)) return true;
      continue;
    }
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
/** A RING OF SHOTS CANNOT BE PARRIED OR CUT (the one rule: a wall or a ring you walk through the gaps of; a shot aimed at you, and a spiral, you may turn. docs/ACT1_RESET_PLAN.md, 5.4). */
function ring(w: World, e: Enemy, count: number, speed: number, damage: number, offset = 0, o: Shot = {}) {
  for (let i = 0; i < count; i++) shoot(w, e, offset + (i / count) * Math.PI * 2, speed, damage, { unblockable: true, ...o });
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

// ------------------------------------------------------------------ the lands' own moves (the Tower's lands 2 to 5)
//
// Every enemy of the silk, grave, arcane and mire lands fights with its behaviour AND with its land's kit (LAND_KITS in
// src/data/enemies.ts). An ordinary enemy uses its kit move on every third attack; a guardian or ruler picks one of its
// land's three big moves in place of one of its own, now and then. Each move warns first: a state whose name ends in
// "Wind" (the "!" over its head), a circle on the floor, or a thin line.

const K = LAND_KITS;
const KIT_STATES = new Set([
  'webWind', 'pounceWind', 'pounce', 'rippleWind', 'eggWind', 'hatch', 'boneWind', 'soulWind', 'soul', 'relungeWind', 'raiseWind', 'raise',
  'prismWind', 'runeWind', 'lanceWind', 'lance', 'bogWind', 'hookWind', 'hook', 'sporeWind', 'spore',
]);

/** The lands' moves, the guardians' traits and the pools on their floors belong to the Tower alone. */
const kitOn = (w: World): boolean => w.loc.kind === 'tower';

/** A warning circle of a land's move: never drawn inside a wall. */
function kzone(w: World, e: Enemy, color: number, x: number, y: number, r: number, delay: number, damage: number, o: Partial<Zone> = {}): void {
  if (blocked(w.floor, x, y, 4)) return;
  zone(w, e, x, y, r, delay, damage, { color, ...o });
}
/** The spots of a row of `count`, `step` apart, centred on (cx, cy) and running along `angle`. */
function row(cx: number, cy: number, angle: number, count: number, step: number): { x: number; y: number }[] {
  const out: { x: number; y: number }[] = [];
  for (let i = 0; i < count; i++) { const k = i - (count - 1) / 2; out.push({ x: cx + Math.cos(angle) * k * step, y: cy + Math.sin(angle) * k * step }); }
  return out;
}
/**
 * `n` spots round the enemy's marked place (homeX, homeY), `spread` out from it, turned by its angle `a`. One spot: the
 * place itself. A spot that would lie in a wall, behind one, or on the other side of a guardian's door is the place itself
 * instead: whatever is hatched or raised there can always be walked up to.
 */
function spotsRound(w: World, e: Enemy, n: number, spread: number): { x: number; y: number }[] {
  const f = w.floor, hx = e.homeX, hy = e.homeY, out: { x: number; y: number }[] = [];
  if (n <= 1) return [{ x: hx, y: hy }];
  for (let i = 0; i < n; i++) {
    const a = e.a + (i / n) * Math.PI * 2, x = hx + Math.cos(a) * spread, y = hy + Math.sin(a) * spread;
    const ok = !blocked(f, x, y, 14) && !wallBetween(f, hx, hy, x, y) && inBossRoom(f, x, y) === inBossRoom(f, hx, hy);
    out.push(ok ? { x, y } : { x: hx, y: hy });
  }
  return out;
}
/** The move is over: back to the fight, after the rest this enemy takes between attacks. */
function rest(e: Enemy): void {
  const def = ENEMIES[e.type], ai = def.ai;
  e.cd = def.boss ? (e.phase === 2 ? ai.phase2Cooldown ?? 0.6 : ai.attackCooldown ?? ai.castCooldown ?? 0.9) : ai.cooldown ?? 1;
  setState(e, 'chase');
}

/** A helper hatched or raised by a move: it gives nothing when it falls, so nobody can farm them. */
function helper(w: World, e: Enemy, type: string, x: number, y: number, hp: number): void {
  if (!ENEMIES[type]) return;
  const g = spawnEnemy(w, type, x, y, e.level);
  g.maxHp = Math.max(1, Math.round(g.maxHp * hp)); g.hp = g.maxHp;
  g.risen = true; g.angry = true; g.bossRoom = e.bossRoom; g.area = e.area; g.state = 'chase';
  w.events.push({ type: 'dash', x, y });
}
/** May this guardian call more helpers? At most LAND_KITS.summonsMost times a fight, and never with three still standing. */
function maySummon(w: World, e: Enemy): boolean {
  // (the count rides on its attack counter in steps of 60, which leaves every "each third / fourth / fifth attack" pattern alone)
  return Math.floor(e.atk / 60) < K.summonsMost && w.enemies.filter((o) => o.risen && o.bossRoom && !o.dead).length < 3;
}

// ---- silk

/** A line of sticky web across the ground behind the player (a guardian: behind and to both sides, the way to it left open). */
function webs(w: World, e: Enemy, t: Player, dmg: number, big: boolean): void {
  const c = K.silk.web, a = aimAngle(e);
  (big ? [0, Math.PI / 2, -Math.PI / 2] : [0]).forEach((turn, l) => {
    const out = big ? c.bossGap : c.behind, dir = a + turn;
    for (const s of row(t.x + Math.cos(dir) * out, t.y + Math.sin(dir) * out, dir + Math.PI / 2, big ? c.bossCount : c.count, c.step)) {
      kzone(w, e, K.silk.color, s.x, s.y, c.radius, c.delay + l * c.bossStagger, c.damage * dmg, { life: c.life, effect: 'slow', effectTime: c.slow, look: 'pool' });
    }
  });
  w.events.push({ type: 'sound', name: 'lob' });
}
function canPounce(w: World, e: Enemy, t: Player, d: number): boolean {
  const c = K.silk.pounce, f = w.floor;
  return d >= c.min && d <= c.max && !wallBetween(f, e.x, e.y, t.x, t.y) && !blocked(f, t.x, t.y, ENEMIES[e.type].radius + 4) && inBossRoom(f, t.x, t.y) === inBossRoom(f, e.x, e.y);
}
/** It crouches: a circle shows where it will come down. */
function startPounce(w: World, e: Enemy, t: Player, dmg: number, big: boolean): void {
  const c = K.silk.pounce;
  aimAt(e, t);
  e.homeX = t.x - e.dirX * 8; e.homeY = t.y - e.dirY * 8; // (a hair short: never on the very spot the player stands on)
  setState(e, 'pounceWind');
  zone(w, e, t.x, t.y, big ? c.bossRadius : c.radius, c.windup + c.air, (big ? c.bossDamage : c.damage) * dmg, { color: K.silk.color });
}
/** Rings of snares that ripple outward from it, one after another. */
function ripple(w: World, e: Enemy, dmg: number): void {
  const c = K.silk.ripple;
  for (let k = 0; k < c.rings; k++) {
    const n = c.count + k * c.more, r = c.first + k * c.step;
    for (let i = 0; i < n; i++) {
      const a = e.seed * 6 + ((i + (k % 2) / 2) / n) * Math.PI * 2;
      kzone(w, e, K.silk.color, e.x + Math.cos(a) * r, e.y + Math.sin(a) * r, c.radius, c.delay + k * c.gap, c.damage * dmg, { effect: 'slow', effectTime: c.slow });
    }
  }
  w.events.push({ type: 'sound', name: 'enemyRing' });
}

// ---- grave

/** A wall of soulfire, side by side, rolling the way it faces, with ONE gap in it. */
function soulWave(w: World, e: Enemy, dmg: number, big: boolean): void {
  const c = K.grave.wave, a = aimAngle(e), n = big ? c.bossCount : c.count, sp = big ? c.bossSpacing : c.spacing;
  const gap = rngOf(w).int(1, n - c.gap - 1);
  for (const [i, s] of row(e.x, e.y, a + Math.PI / 2, n, sp).entries()) {
    if ((i >= gap && i < gap + c.gap) || blocked(w.floor, s.x, s.y, 6)) continue;
    shoot(w, e, a, c.speed, (big ? c.bossDamage : c.damage) * dmg, { x: s.x, y: s.y, homing: 0, life: c.life, spin: false, unblockable: true }); // (a wall: its gap is the way through)
  }
  w.events.push({ type: 'sound', name: 'enemyFan' });
}
/** Bone spikes: a wall in front of the player (a guardian: three rows marching out from it, each with one gap). */
function boneWall(w: World, e: Enemy, t: Player, dmg: number, big: boolean): void {
  const c = K.grave.wall, a = aimAngle(e), rng = rngOf(w);
  if (!big) {
    for (const s of row(t.x - Math.cos(a) * c.front, t.y - Math.sin(a) * c.front, a + Math.PI / 2, c.count, c.step)) {
      kzone(w, e, K.grave.color, s.x, s.y, c.radius, c.delay, c.damage * dmg, { life: c.life, tick: c.tick * dmg, look: 'pool' });
    }
  } else for (let r = 0; r < c.bossRows; r++) {
    const out = c.bossFirst + r * c.bossAdvance, gap = rng.int(1, c.bossCount - 2);
    for (const [i, s] of row(e.x + Math.cos(a) * out, e.y + Math.sin(a) * out, a + Math.PI / 2, c.bossCount, c.bossStep).entries()) {
      if (i !== gap) kzone(w, e, K.grave.color, s.x, s.y, c.radius, c.delay + r * c.bossGap, c.bossDamage * dmg, { life: c.bossLife, tick: c.tick * dmg, look: 'pool' });
    }
  }
  w.events.push({ type: 'sound', name: 'lob' });
}

// ---- arcane

/** A slow prism that flies true and bursts into shards just short of the player (src/sim/combat.ts splits it). */
function prisms(w: World, e: Enemy, d: number, dmg: number, big: boolean): void {
  const c = K.arcane.prism, sp = c.speed * (twistOf(w)?.shotSpeed ?? 1);
  const life = Math.max(c.minLife, Math.min(c.maxLife, (d - c.short) / sp));
  fan(w, e, big ? c.bossCount : 1, c.bossArc, c.speed, c.damage * dmg, aimAngle(e), { radius: c.radius, homing: 0, explode: c.shards, life, leave: 0 });
  w.events.push({ type: 'sound', name: 'enemyOrb' });
}
/** Runes that go off late: one under the player, then one to each side (a guardian: a three by three board, in two beats). */
function runes(w: World, e: Enemy, t: Player, dmg: number, big: boolean): void {
  const c = K.arcane.runes, a = aimAngle(e), o: Partial<Zone> = { effect: 'weak', effectTime: c.weak };
  if (!big) {
    for (const [i, s] of row(t.x, t.y, a + Math.PI / 2, 3, c.side).entries()) kzone(w, e, K.arcane.color, s.x, s.y, c.radius, c.delay + (i === 1 ? 0 : c.gap), c.damage * dmg, o);
  } else for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
    kzone(w, e, K.arcane.color, t.x + i * c.bossCell, t.y + j * c.bossCell, c.bossRadius, (i + j) % 2 === 0 ? c.bossFirst : c.bossSecond, c.damage * dmg, o);
  }
  w.events.push({ type: 'sound', name: 'curse' });
}
/** A lance of light along the way it faces: a thin line, then it burns. */
function lance(w: World, e: Enemy, dmg: number, big: boolean): void {
  const c = K.arcane.lance;
  w.beams.push({
    id: newId(w), ownerId: e.id, angle: aimAngle(e), turn: 0, delay: big ? c.bossWarn : c.warn, life: big ? c.bossBurn : c.burn, width: c.width,
    length: big ? c.bossLength : c.length, reach: big ? c.bossLength : c.length, damage: (big ? c.bossDamage : c.damage) * dmg, color: K.arcane.color, dead: false,
  });
  w.events.push({ type: 'sound', name: 'beamCharge' });
}

// ---- mire

/** Bog puddles all round the player: they hurt, they slow, and they stay. */
function puddles(w: World, e: Enemy, t: Player, dmg: number, big: boolean): void {
  const c = K.mire.puddles, rng = rngOf(w);
  for (let i = 0; i < (big ? c.bossCount : c.count); i++) {
    const a = rng.range(0, Math.PI * 2), r = i === 0 ? 0 : rng.range(c.near + c.radius, big ? c.bossFar : c.far);
    kzone(w, e, K.mire.color, t.x + Math.cos(a) * r, t.y + Math.sin(a) * r, c.radius, c.delay + i * c.gap, c.damage * dmg, { life: big ? c.bossLife : c.life, tick: c.tick * dmg, effect: 'slow', effectTime: c.slow, look: 'pool' });
  }
  w.events.push({ type: 'sound', name: 'lob' });
}
/** The players a thrown hook would catch: on its line, in reach, not dashing, no wall between. */
function hooked(w: World, e: Enemy, big: boolean): Player[] {
  const c = K.mire.hook, reach = big ? c.bossReach : c.reach, cx = Math.cos(e.a), cy = Math.sin(e.a);
  return w.players.filter((p) => {
    if (p.dead || p.dashT > 0) return false;
    const along = (p.x - e.x) * cx + (p.y - e.y) * cy;
    if (along < c.keep || along > reach) return false;
    return dist(p.x, p.y, e.x + cx * along, e.y + cy * along) < c.width / 2 + PLAYER.radius && !wallBetween(w.floor, e.x, e.y, p.x, p.y);
  });
}
/** A ring of slow spores bursting out of each marked spot. */
function sporeBurst(w: World, e: Enemy, dmg: number, big: boolean): void {
  const c = K.mire.spores, n = big ? c.bossCount : c.count;
  for (const s of spotsRound(w, e, big ? c.bossPods : 1, c.bossSpread)) {
    for (let i = 0; i < n; i++) shoot(w, e, e.seed * 6 + (i / n) * Math.PI * 2, c.speed, c.damage * dmg, { x: s.x, y: s.y, look: c.shot, life: c.life, homing: 0, unblockable: true }); // (a ring)
  }
  w.events.push({ type: 'sound', name: 'enemyRing' });
}

// ---- when a move begins

/** An ordinary enemy is about to attack: the state of its land's move if this is the attack for it (else nothing: its usual attack). */
function kitOpen(w: World, e: Enemy, t: Player, d: number): string | null {
  const def = ENEMIES[e.type];
  if (!def.kit || def.boss || !kitOn(w)) return null;
  e.atk++;
  const turn = e.atk % K.every === 0;
  switch (`${def.kit} ${def.behavior}`) {
    case 'silk ringer': return turn ? 'rippleWind' : null;
    case 'silk bomber': return K.silk.eggs.at.includes(e.atk) ? 'eggWind' : null;
    case 'grave lobber': return turn ? 'boneWind' : null;
    case 'grave ringer': return K.grave.raise.at.includes(e.atk) ? 'raiseWind' : null;
    case 'arcane lobber': return turn ? 'prismWind' : null;
    case 'arcane ringer': return turn ? 'lanceWind' : null;
    case 'mire ringer': return turn && d >= K.mire.hook.min && d <= K.mire.hook.reach ? 'hookWind' : null;
    case 'mire bomber': return turn ? 'sporeWind' : null;
  }
  return null;
}

/** A guardian or ruler is about to attack: now and then it uses one of its land's three big moves instead. True if it did. */
function bossKit(w: World, e: Enemy, t: Player, d: number): boolean {
  const def = ENEMIES[e.type];
  if (!def.kit || !def.boss || !kitOn(w)) return false;
  const rng = rngOf(w);
  if (!rng.chance(K.bossChance)) return false;
  let pick = rng.int(0, 2);
  aimAt(e, t);
  if (def.kit === 'silk') {
    if (pick === 2 && !maySummon(w, e)) pick = 0;
    if (pick === 1 && def.behavior !== 'tyrant' && !canPounce(w, e, t, d)) pick = 0;
    // (a tyrant leaps already: its second move is the ripple of snares)
    if (pick === 1 && def.behavior !== 'tyrant') startPounce(w, e, t, enemyDamageMult(e), true);
    else setState(e, pick === 0 ? 'webWind' : pick === 1 ? 'rippleWind' : 'eggWind');
  } else if (def.kit === 'grave') {
    if (pick === 2 && !maySummon(w, e)) pick = 0;
    setState(e, pick === 0 ? 'soulWind' : pick === 1 ? 'boneWind' : 'raiseWind');
  } else if (def.kit === 'arcane') {
    setState(e, pick === 0 ? 'prismWind' : pick === 1 ? 'runeWind' : 'lanceWind');
  } else {
    if (pick === 0 && (d < K.mire.hook.min || d > K.mire.hook.bossReach || wallBetween(w.floor, e.x, e.y, t.x, t.y))) pick = 1;
    setState(e, pick === 0 ? 'hookWind' : pick === 1 ? 'bogWind' : 'sporeWind');
  }
  return true;
}

/** One step of a land's move, from its warning to its end. False when the state is the behaviour's own after all. */
function kitStep(w: World, e: Enemy, t: Player | null, dt: number): boolean {
  const def = ENEMIES[e.type], ai = def.ai, big = !!def.boss, dmg = enemyDamageMult(e), rng = rngOf(w);
  const d = t ? dist(e.x, e.y, t.x, t.y) : 0;
  switch (e.state) {
    case 'webWind':
      if (e.stateT >= K.silk.web.windup) { if (t) { aimAt(e, t); webs(w, e, t, dmg, big); } rest(e); }
      return true;
    case 'pounceWind':
      if (e.stateT >= K.silk.pounce.windup) { const hx = e.homeX, hy = e.homeY; setState(e, 'pounce'); e.homeX = hx; e.homeY = hy; }
      return true;
    case 'pounce': {
      // through the air, over low cover: the circle on the floor does the hurting when it lands
      const c = K.silk.pounce, left = c.air - e.stateT;
      if (left > dt) { e.x += ((e.homeX - e.x) * dt) / left; e.y += ((e.homeY - e.y) * dt) / left; e.moving = true; return true; }
      e.x = e.homeX; e.y = e.homeY;
      w.events.push({ type: 'shockwave', x: e.x, y: e.y });
      if (big) { ring(w, e, c.bossRing, c.bossRingSpeed, c.bossRingDamage * dmg, rng.range(0, 1), { life: 2.4 }); rest(e); }
      else setState(e, 'dazed'); // (a lunger: it lands winded, as after a lunge)
      return true;
    }
    case 'rippleWind':
      if (e.stateT >= K.silk.ripple.windup) { ripple(w, e, dmg); rest(e); }
      return true;
    case 'eggWind': {
      const c = K.silk.eggs;
      if (e.stateT < c.windup) return true;
      if (!t) { rest(e); return true; }
      // egg sacs thrown at the player's feet (a guardian: three round them)
      e.homeX = t.x; e.homeY = t.y; e.a = rng.range(0, Math.PI * 2);
      for (const s of spotsRound(w, e, big ? c.bossCount : 1, c.bossSpread)) zone(w, e, s.x, s.y, c.radius, c.delay, c.damage * dmg, { color: K.silk.color });
      w.events.push({ type: 'sound', name: 'lob' });
      const a = e.a; setState(e, 'hatch'); e.a = a;
      return true;
    }
    case 'hatch': {
      const c = K.silk.eggs;
      if (e.stateT < c.delay) return true;
      for (const s of spotsRound(w, e, big ? c.bossCount : 1, c.bossSpread)) helper(w, e, c.hatch, s.x, s.y, c.hp);
      if (big) e.atk += 60;
      rest(e);
      return true;
    }
    case 'boneWind':
      if (e.stateT >= K.grave.wall.windup) {
        if (t) { aimAt(e, t); boneWall(w, e, t, dmg, big); }
        if (big) rest(e); else setState(e, 'windup'); // (an archer looses its usual shot over the wall)
      }
      return true;
    case 'soulWind':
      if (t) aimAt(e, t);
      if (e.stateT >= K.grave.wave.windup) setState(e, 'soul');
      return true;
    case 'soul': {
      const c = K.grave.wave;
      while (e.n < c.bossWaves && e.stateT >= e.n * c.bossEvery) { if (t) aimAt(e, t); soulWave(w, e, dmg, true); e.n++; }
      if (e.n >= c.bossWaves) rest(e);
      return true;
    }
    case 'relungeWind':
      if (t) aimAt(e, t);
      if (e.stateT >= K.grave.relunge.windup) { setState(e, 'lunge'); e.a = 1; }
      return true;
    case 'raiseWind': {
      const c = K.grave.raise;
      if (e.stateT < c.windup) return true;
      // the floor cracks round it where the dead will climb out
      e.homeX = e.x; e.homeY = e.y; e.a = rng.range(0, Math.PI * 2);
      for (const s of spotsRound(w, e, big ? c.bossCount : c.count, (c.near + c.far) / 2)) zone(w, e, s.x, s.y, c.radius, c.delay, c.damage * dmg, { color: K.grave.color });
      w.events.push({ type: 'sound', name: 'curse' });
      const a = e.a; setState(e, 'raise'); e.a = a;
      return true;
    }
    case 'raise': {
      const c = K.grave.raise;
      if (e.stateT < c.delay) return true;
      for (const s of spotsRound(w, e, big ? c.bossCount : c.count, (c.near + c.far) / 2)) helper(w, e, c.raise, s.x, s.y, c.hp);
      if (big) e.atk += 60;
      rest(e);
      return true;
    }
    case 'prismWind':
      if (t) aimAt(e, t);
      if (e.stateT >= K.arcane.prism.windup) { if (t) prisms(w, e, d, dmg, big); rest(e); }
      return true;
    case 'runeWind':
      if (e.stateT >= K.arcane.runes.windup) { if (t) { aimAt(e, t); runes(w, e, t, dmg, true); } rest(e); }
      return true;
    case 'lanceWind': {
      // each lance is aimed where the player stands as it is drawn (a guardian draws three, one after another)
      const c = K.arcane.lance, n = big ? c.bossCount : 1, warn = big ? c.bossWarn : c.warn;
      while (e.n < n && e.stateT >= e.n * c.bossEvery) { if (t) aimAt(e, t); lance(w, e, dmg, big); e.n++; }
      if (e.stateT >= (n - 1) * c.bossEvery + warn) setState(e, 'lance');
      return true;
    }
    case 'lance':
      if (e.stateT >= (big ? K.arcane.lance.bossBurn : K.arcane.lance.burn)) rest(e);
      return true;
    case 'bogWind':
      if (e.stateT >= K.mire.puddles.windup) { if (t) puddles(w, e, t, dmg, true); rest(e); }
      return true;
    case 'hookWind': {
      const c = K.mire.hook;
      if (e.n === 0) {
        // the warning: a thin line along the throw (a beam that never burns: the hook itself is thrown below)
        e.n = 1; e.a = aimAngle(e);
        const reach = big ? c.bossReach : c.reach;
        w.beams.push({ id: newId(w), ownerId: e.id, angle: e.a, turn: 0, delay: c.warn + 5, life: 0.01, width: c.width, length: reach, reach, damage: 0, color: K.mire.color, dead: false });
        w.events.push({ type: 'sound', name: 'beamCharge' });
      }
      if (e.stateT < c.warn) return true;
      for (const b of w.beams) if (b.ownerId === e.id && b.damage === 0) b.dead = true;
      const caught = hooked(w, e, big);
      const parried = caught.find((p) => p.parryT > 0);
      if (parried) {
        // caught on a parry: the chain goes slack and the thrower is left wide open
        parrySuccess(w, parried, true);
        rest(e);
        e.stunT = big ? PARRY.bossStunTime : PARRY.stunTime;
        return true;
      }
      for (const p of caught) if (damagePlayer(w, p, c.damage * dmg, false, e) && !w.cheats.god) p.slowT = Math.max(p.slowT, c.slow);
      const a = e.a; setState(e, 'hook'); e.a = a;
      return true;
    }
    case 'hook': {
      const c = K.mire.hook, speed = (big ? c.bossPull : c.pull) / c.time;
      // whoever is still on the line is dragged in along it
      for (const p of hooked(w, e, big)) moveBody(w.floor, p, -Math.cos(e.a) * speed * dt, -Math.sin(e.a) * speed * dt, PLAYER.radius);
      if (e.stateT < c.time) return true;
      if (big) { zone(w, e, e.x, e.y, c.slamRadius, c.slamDelay, c.slamDamage * dmg, { color: K.mire.color }); rest(e); }
      else setState(e, 'windup'); // (a crusher: its rings follow, at whoever it dragged in)
      return true;
    }
    case 'sporeWind': {
      const c = K.mire.spores;
      if (e.stateT < c.windup) return true;
      if (!t) { rest(e); return true; }
      // pods lobbed at the player (a guardian: three round them): each leaves its pool and bursts into spores as it lands
      e.homeX = t.x; e.homeY = t.y; e.a = rng.range(0, Math.PI * 2);
      for (const s of spotsRound(w, e, big ? c.bossPods : 1, c.bossSpread)) {
        if (big) zone(w, e, s.x, s.y, c.bossRadius, c.bossDelay, c.bossDamage * dmg, { color: K.mire.color });
        else zone(w, e, s.x, s.y, ai.splashRadius, ai.lobDelay, ai.splashDamage * dmg, { life: ai.poolTime, tick: ai.poolTick * dmg, effect: 'slow', effectTime: 0.5, look: 'pool' });
      }
      w.events.push({ type: 'sound', name: 'lob' });
      const a = e.a; setState(e, 'spore'); e.a = a;
      return true;
    }
    case 'spore':
      if (e.stateT >= (big ? K.mire.spores.bossDelay : ai.lobDelay)) { sporeBurst(w, e, dmg, big); rest(e); }
      return true;
  }
  return false;
}

// ------------------------------------------------------------------ a guardian's trait of the day, and the pools on its floor

/**
 * The one extra trait this guardian or ruler fights with. It comes from the number the world's dice gave it when its
 * floor was laid, so the same guardian differs from floor to floor and from life to life, and never changes mid-fight.
 */
export function bossTrait(e: Enemy): BossTrait | undefined {
  const def = ENEMIES[e.type];
  if (!def?.boss) return undefined;
  const list = BOSS_TRAITS.filter((x) => !x.not?.includes(def.behavior));
  return list[Math.min(list.length - 1, Math.floor(e.seed * list.length))];
}

/** Where the pools of its land's hazard lie on this guardian's floor: one of the plans of ARENA, clear of walls, the door and its own place. */
export function arenaPools(f: Floor, e: Enemy): { x: number; y: number }[] {
  const br = f.bossRoom, hz = THEMES[f.def.theme]?.hazard;
  if (!br || !hz) return [];
  const plan = ARENA.plans[Math.floor(((e.seed * 7.31) % 1) * ARENA.plans.length)] ?? ARENA.plans[0];
  const cx = (br.tx + br.tw / 2) * TILE, cy = (br.ty + br.th / 2) * TILE;
  return plan.map(([sx, sy]) => ({ x: cx + sx * br.tw * TILE, y: cy + sy * br.th * TILE }))
    .filter((s) => !blocked(f, s.x, s.y, 8) && inBossRoom(f, s.x, s.y) && dist(s.x, s.y, br.doorX, br.doorY) > hz.radius + 110 && dist(s.x, s.y, e.spawnX, e.spawnY) > hz.radius + 70);
}

function bossExtras(w: World, e: Enemy, dt: number): void {
  const f = w.floor, T = f.fightT, dmg = enemyDamageMult(e), tr = bossTrait(e), c = BOSS_TRAIT_TUNING;
  const every = (p: number) => T > 0 && Math.floor(T / p) > Math.floor((T - dt) / p);
  // the pools: a warning as the fight begins, then they stand for as long as it lasts
  const hz = THEMES[f.def.theme]?.hazard;
  if (hz && (T === 0 || every(ARENA.renew))) {
    for (const s of arenaPools(f, e)) {
      w.zones.push({ id: newId(w), x: s.x, y: s.y, r: hz.radius, delay: T === 0 ? ARENA.warn : 0, damage: hz.tick * dmg, life: ARENA.renew + 0.1, tick: hz.tick * dmg, effect: hz.effect, effectTime: hz.effectTime, look: hz.look, color: hz.color, dead: false });
    }
  }
  if (!tr) return;
  if (T === 0) w.events.push({ type: 'text', x: e.x, y: e.y - 124, text: tr.shout, color: 0xffe14a });
  const t = nearestPlayer(w, e.x, e.y);
  switch (tr.id) {
    case 'swift': e.cd -= dt * c.swift.haste; break; // (its faster walk is in goDir)
    case 'frenzy': if (e.hp < e.maxHp * c.frenzy.below) e.cd -= dt * c.frenzy.haste; break;
    case 'nova':
      if (every(c.nova.every)) { ring(w, e, c.nova.count, c.nova.speed, c.nova.damage * dmg, e.seed * 6 + T, { life: c.nova.life }); w.events.push({ type: 'sound', name: 'enemyRing' }); }
      break;
    case 'hunter':
      if (t && every(c.hunter.every)) zone(w, e, t.x, t.y, c.hunter.radius, c.hunter.delay, c.hunter.damage * dmg);
      break;
    case 'wake':
      // (a pool wherever it stands every so often, unless one of its pools lies there already: so it is a trail when it moves)
      if (every(c.wake.every) && !blocked(f, e.x, e.y, 4) && !w.zones.some((z) => z.r === c.wake.radius && !z.dead && dist(z.x, z.y, e.x, e.y) < c.wake.radius)) zone(w, e, e.x, e.y, c.wake.radius, 0.5, 0, { life: c.wake.life, tick: c.wake.tick * dmg, look: 'pool' });
      break;
    case 'pack': {
      const swarmer = THEMES[f.def.theme]?.swarmer;
      if (e.called || !swarmer || e.hp >= e.maxHp * c.pack.at) break;
      e.called = true;
      for (let i = 0; i < c.pack.count; i++) { const s = roomSpot(w, e, e.x, e.y, 110, 300, false) ?? openGround(f, e.x, e.y); helper(w, e, swarmer, s.x, s.y, 1); }
      w.events.push({ type: 'text', x: e.x, y: e.y - 96, text: 'THE PACK ANSWERS!', color: 0xffe14a });
      w.events.push({ type: 'sound', name: 'bossRoom' });
      break;
    }
  }
}

// ------------------------------------------------------------------ one step for one enemy

export function stepEnemy(w: World, e: Enemy, dt: number): void {
  const def = ENEMIES[e.type];
  const ai = def.ai;
  e.hurtT -= dt; e.cd -= dt; e.cd2 -= dt; e.buffT -= dt; e.stateT += dt;
  e.moving = false;
  // (a cart of the roads: nothing shoves it, and it does nothing by itself. src/sim/muster.ts rolls it)
  if (e.cart) { e.kx = 0; e.ky = 0; return; }
  // a guardian in its room: its trait of the day, and the pools on its floor
  if (def.boss && e.bossRoom && w.floor.bossAwake && kitOn(w)) bossExtras(w, e, dt);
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
  if (e.fighter) { RUNE.fight?.(w, e, dt); return; } // (a rune world's sparring partner: his mind is his own. src/sim/fighter.ts)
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

  // a move of its land (the Tower's lands 2 to 5) runs from its warning to its end here
  if (KIT_STATES.has(e.state) && kitStep(w, e, t, dt)) return;

  switch (def.behavior) {
    case 'lobber': {
      if (e.state === 'windup') {
        if (e.stateT >= ai.windup) {
          if (t) {
            aimAt(e, t);
            // (AN ARCHER WHO LEADS, `ai.lead`: he shoots where you will be if you keep walking as you did while he
            // drew. Change your step once the arrow is loosed and it passes behind you.)
            if (ai.lead && e.led && ai.windup > 0) {
              // (he reckons how fast you go ROUND him, and with a walk, never with a dash: a leap aside while he draws
              // does not send his arrow wide)
              const was = Math.atan2(e.led.y - e.y, e.led.x - e.x), now = Math.atan2(t.y - e.y, t.x - e.x);
              let turn = now - was;
              turn -= Math.round(turn / (Math.PI * 2)) * Math.PI * 2;
              const most = PLAYER.speed / Math.max(1, d), rate = Math.max(-most, Math.min(most, turn / ai.windup));
              const a = now + rate * (d / ai.shotSpeed) * ai.lead;
              e.dirX = Math.cos(a); e.dirY = Math.sin(a);
            }
            delete e.led;
            // (the mire: a slung stone skips off the walls)
            const o: Shot = def.kit === 'mire' && kitOn(w) ? { bounces: K.mire.ricochet.bounces, life: 3 } : {};
            if (e.level >= ai.tripleFromLevel) fan(w, e, 3, ai.tripleArc, ai.shotSpeed, ai.shotDamage * dmg, aimAngle(e), o);
            else shoot(w, e, aimAngle(e), ai.shotSpeed, ai.shotDamage * dmg, o);
            w.events.push({ type: 'sound', name: 'enemyShot' });
          }
          e.cd = ai.cooldown;
          setState(e, 'chase');
        }
      } else if (t) {
        tryBlink(w, e, t, d);
        if (d > ai.range) chase(w, e, t, def.speed, dt);
        else if (e.cd <= 0 && sees(w, e, t)) { aimAt(e, t); if (ai.lead) e.led = { x: t.x, y: t.y }; setState(e, kitOpen(w, e, t, d) ?? 'windup'); }
        else if (!sees(w, e, t)) chase(w, e, t, def.speed, dt);
        else if (d < ai.range * 0.45) goDir(w, e, (e.x - t.x) / d, (e.y - t.y) / d, def.speed * 0.7, dt);
      }
      break;
    }
    case 'lunger': {
      const leap = twistOf(w)?.lunge ?? 1; // the spider lands: they leap from further away, and faster
      // (THE RUSH of a spearman kept at arm's length, `e.a` 2: a longer wind-up in which he marks you, then a run that
      // follows you until he is `rushCommit` from you: from there his line is set, and it ends at his first blow with
      // the spear's whole reach. Walking does not take you off it; a dash at the last moment does. `rush` numbers of his row.)
      const rush = e.a === 2;
      if (e.state === 'windup') {
        if (rush && t) aimAt(e, t);
        if (e.stateT >= (rush ? ai.rushWind : ai.windup)) setState(e, 'lunge');
      } else if (e.state === 'lunge') {
        if (rush && t && e.rush !== -1) { if (d > ai.rushCommit) aimAt(e, t); else e.rush = -1; }
        goDir(w, e, e.dirX, e.dirY, rush ? ai.rushSpeed : ai.lungeSpeed * leap, dt);
        if (e.n === 0 && strike(w, e, rush ? ai.rushReach : def.radius + 4, ai.lungeDamage * dmg)) e.n = 1;
        if (e.state === 'lunge' && (e.stateT >= (rush ? ai.rushTime : ai.lungeTime) || (rush && e.n === 1))) {
          // (the dead do not lunge once: every third lunge is two)
          if (def.kit === 'grave' && kitOn(w) && e.a === 0 && e.atk % K.every === 0) { e.a = 1; setState(e, 'relungeWind'); }
          else { e.a = 0; if (rush) e.rush = 0; setState(e, 'dazed'); }
        }
      } else if (e.state === 'dazed') {
        if (e.stateT >= ai.dazedTime) { setState(e, 'chase'); e.cd = 1.0; }
      } else if (t) {
        // (the silk lands: every third attack is a leap through the air, from far off and over low cover)
        if (def.kit === 'silk' && kitOn(w) && e.cd <= 0 && (e.atk + 1) % K.every === 0 && canPounce(w, e, t, d)) { e.atk++; startPounce(w, e, t, dmg, false); }
        else if (d < ai.lungeRange * leap && e.cd <= 0 && sees(w, e, t)) { e.rush = 0; aimAt(e, t); e.atk++; setState(e, 'windup'); }
        else if (ai.rushEvery && (e.rush = (e.rush ?? 0) + dt) >= ai.rushEvery && d < ai.rushRange && e.cd <= 0 && sees(w, e, t)) { e.rush = 0; e.a = 2; aimAt(e, t); e.atk++; setState(e, 'windup'); }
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
          if (e.atk % 3 === 0 && def.kit && kitOn(w) && t) {
            // its land's move, in place of the long stream
            if (def.kit === 'silk') webs(w, e, t, dmg, false);
            else if (def.kit === 'grave') soulWave(w, e, dmg, false);
            else if (def.kit === 'arcane') runes(w, e, t, dmg, false);
            else puddles(w, e, t, dmg, false);
            e.cd = ai.cooldown; setState(e, 'chase');
          }
          else if (e.atk % 3 === 0) { setState(e, 'stream'); e.a = aimAngle(e); }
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
            const kit = kitOn(w) ? def.kit : undefined;
            // (the grave lands: a plague cloud, which weakens the blows of whoever stands in it)
            if (kit === 'grave') zone(w, e, t.x, t.y, ai.splashRadius, ai.lobDelay, ai.splashDamage * dmg, { life: ai.poolTime, tick: ai.poolTick * dmg, effect: 'weak', effectTime: K.grave.plague.weak, look: 'cloud' });
            else zone(w, e, t.x, t.y, ai.splashRadius, ai.lobDelay, ai.splashDamage * dmg, { life: ai.poolTime, tick: ai.poolTick * dmg, effect: 'slow', effectTime: 0.5, look: 'pool' });
            // (the spire: every third flask goes off a second time, wider, before its pool fades)
            if (kit === 'arcane' && e.atk % K.every === 0) zone(w, e, t.x, t.y, ai.splashRadius * K.arcane.reblast.grow, ai.lobDelay + K.arcane.reblast.after, ai.splashDamage * dmg, { color: K.arcane.color });
            w.events.push({ type: 'sound', name: 'lob' });
          }
          e.cd = ai.cooldown; setState(e, 'chase');
        }
      } else if (t) {
        tryBlink(w, e, t, d);
        if (d > ai.range + 60) chase(w, e, t, def.speed, dt);
        else if (e.cd <= 0) setState(e, kitOpen(w, e, t, d) ?? 'windup');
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
        if (d < ai.range && e.cd <= 0 && sees(w, e, t)) setState(e, kitOpen(w, e, t, d) ?? 'windup');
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
          for (let k = 0; k < ai.spinArms; k++) shoot(w, e, e.a + (k / ai.spinArms) * Math.PI * 2, ai.spinSpeed, ai.spinDamage * dmg, { life: 3, unblockable: true }); // (the warlord's spin: walls of shots turning, the gaps between its arms the way through)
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
          if (bossKit(w, e, t, d)) break;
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
          for (let k = 0; k < arms; k++) shoot(w, e, e.a + (k / arms) * Math.PI * 2, ai.spiralSpeed, ai.spiralDamage * dmg, { life: 3.2, unblockable: true }); // (the duelist's spiral: turning walls with the gaps between them)
          e.a += ai.spiralTurn * (e.atk % 2 ? 1 : -1); e.n++;
          if (e.n % 3 === 0) w.events.push({ type: 'sound', name: 'enemyFan' });
        }
        if (e.stateT >= ai.spiralTime) { e.atk++; e.cd = 0.6; setState(e, 'chase'); }
      } else if (t && e.cd <= 0) {
        if (bossKit(w, e, t, d)) break;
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
          else if (e.cd <= 0) { if (!bossKit(w, e, t, d)) setState(e, ['orbs', 'clouds', 'curse', 'cage'][e.atk % 4]); }
          else if (d < 230) goDir(w, e, (e.x - t.x) / d, (e.y - t.y) / d, def.speed, dt);
          else if (d > 430 || !sees(w, e, t)) chase(w, e, t, def.speed, dt);
        } else if (e.cd <= 0) {
          if (bossKit(w, e, t, d)) break;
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
    case 'swordsman': {
      // ONE OF THE WORLD'S PEOPLE WHO HAS LEARNED THE SWORD (a captain, a master; Reset Pass 1, piece 1B). He closes and
      // cuts: that can be parried. Every so many moves he raises his blade (told: NO_PARRY_STATES) and comes straight
      // on: that cannot, so dash aside, and he is open after it. A master also sweeps a ring with one gap in it.
      if (e.state === 'slashWind') {
        if (t && e.stateT < ai.slashWindup * 0.6) aimAt(e, t);
        if (e.stateT >= ai.slashWindup) setState(e, 'slash');
      } else if (e.state === 'slash') {
        goDir(w, e, e.dirX, e.dirY, ai.slashSpeed, dt);
        if (e.n === 0 && strike(w, e, def.radius + 10, ai.slashDamage * dmg)) e.n = 1;
        if (e.state === 'slash' && e.stateT >= ai.slashTime) { e.cd = ai.rest; setState(e, 'chase'); }
      } else if (e.state === 'chargeWind') {
        if (t && e.stateT < ai.heavyWindup * 0.7) aimAt(e, t);
        if (e.stateT >= ai.heavyWindup) { setState(e, 'charge'); w.events.push({ type: 'sound', name: 'enemyShot' }); }
      } else if (e.state === 'charge') {
        goDir(w, e, e.dirX, e.dirY, ai.heavySpeed, dt);
        if (e.n === 0 && strike(w, e, def.radius + 12, ai.heavyDamage * dmg, true)) e.n = 1;
        if (e.stateT >= ai.heavyTime) setState(e, 'open');
      } else if (e.state === 'open') {
        if (e.stateT >= ai.heavyRest) { e.cd = 0.2; setState(e, 'chase'); }
      } else if (e.state === 'sweepWind') {
        if (e.stateT >= ai.sweepWindup) {
          const gap = Math.floor(rng.range(0, ai.sweepCount));
          for (let i = 0; i < ai.sweepCount; i++) if ((i - gap + ai.sweepCount) % ai.sweepCount >= ai.sweepGap) shoot(w, e, (i / ai.sweepCount) * Math.PI * 2, ai.sweepSpeed, ai.sweepDamage * dmg, { unblockable: true });
          w.events.push({ type: 'sound', name: 'enemyShot' });
          e.cd = ai.rest; setState(e, 'chase');
        }
      } else if (t) {
        if (d < ai.slashRange && e.cd <= 0 && sees(w, e, t)) {
          aimAt(e, t); e.atk++;
          setState(e, ai.sweepEvery > 0 && e.atk % ai.sweepEvery === 0 ? 'sweepWind' : e.atk % ai.heavyEvery === 0 ? 'chargeWind' : 'slashWind');
        } else if (d > def.radius + 34) chase(w, e, t, def.speed, dt);
      }
      break;
    }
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
          if (bossKit(w, e, t, d)) break;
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
