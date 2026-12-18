// The game simulation: create a world, then call step() 60 times a second with each player's input.
// Nothing in here touches the screen, the keyboard, the mouse or the save file.

import { DASH, DEATH, DEBUFFS, DIFFICULTIES, DROPS, KILL_REWARD, PARRY, PLAYER, POPULATION, TILE, TOWN, UNARMED, WEAPON_SLOTS, type DifficultyId } from '../data/balance';
import { ENEMIES } from '../data/enemies';
import { HEAVEN_FLOOR, SEGMENTS, THEMES, TIME, TOWN_FLOOR, type FloorDef } from '../data/floors';
import { GEAR_TUNING, WEAPON_BASES } from '../data/weapons';
import {
  blocked, completeObjective, damagePlayer, dist, enemyRadius, explodeAt, healPlayer, hitPower, hurtEnemy, levelDamageMult, moveBody, newId, parrySuccess, restockShop, rngOf,
  spawnPickup, spawnProjectile, unarmedMult, wallBetween,
} from './core';
import { resetEnemy, separateEnemies, spawnEnemy, stepEnemy, tryCounter } from './enemies';
import { applyRefine, effectiveStats, gearName, makeGear, refineCost, rollRefine, toggleSeal, type EffectiveStats } from './gear';
import { buildFloor, inBossRoom, portalOf, randomOpenSpot, tileAtWorld, tileHeight } from './map';
import { Rng } from './rng';
import { T_BOSS, T_SOLID, type Action, type Gear, type InputCmd, type Location, type Player, type Projectile, type Prop, type Run, type RunRecord, type World } from './types';

export const STEP = 1 / 60;

// ---------------------------------------------------------------- starting and travelling

export function newRun(seed: number, difficulty: DifficultyId): Run {
  return {
    seed, difficulty, segmentsCleared: 0, year: TIME.startYear, storage: [], shop: [], ascended: false,
    kills: 0, deaths: 0, seconds: 0, refines: 0, breakthroughs: 0, parries: 0, gemsEarned: 0,
  };
}

/** An empty world with no floor yet. Used by createWorld and by loading a save. */
export function blankWorld(seed: number, difficulty: DifficultyId, records: RunRecord[]): World {
  return {
    seed, time: 0, nextId: 1, loc: { kind: 'town' }, floor: null as never, run: newRun(seed, difficulty), records,
    players: [], enemies: [], projectiles: [], pickups: [], shockwaves: [], zones: [], beams: [],
    events: [], status: 'playing', deathT: 0, endT: 0,
  };
}

/** A brand new journey: one cultivator per player, standing in the overworld. */
export function createWorld(seed: number, difficulty: DifficultyId = 'normal', records: RunRecord[] = [], playerCount = 1): World {
  const w = blankWorld(seed, difficulty, records);
  for (let i = 0; i < playerCount; i++) w.players.push(makePlayer(w, i));
  restockShop(w);
  enterTown(w);
  return w;
}

export function makePlayer(w: World, id: number): Player {
  return {
    id, x: 0, y: 0, aim: -Math.PI / 2, moving: false,
    dashT: 0, dashCd: 0, dashX: 0, dashY: 0, parryT: 0, parryCd: 0, parryFlash: 0, slowT: 0, weakT: 0, tickT: 0,
    weapon: makeGear(newId(w), PLAYER.startWeapon, 0), offhand: null, switchT: 0, burstLeft: 0, burstT: 0, charge: 0, bloom: 0,
    reloadT: 0, drawing: false, fireCd: 0, kickCd: 0, swingT: 0,
    hp: PLAYER.maxHp, maxHp: PLAYER.maxHp, gems: PLAYER.startGems, level: 1, xp: 0,
    boostT: 0, boostStacks: 0, invuln: 0, hurtT: 0, dead: false, deathX: 0, deathY: 0, menu: null, kills: 0,
  };
}

/** Every floor of a world is laid out from the world's seed, so it is the same each time you come back to it. */
function floorSeed(seed: number, loc: Location): number {
  const a = loc.kind === 'tower' ? (loc.segment + 1) * 0x9e3779b1 + (loc.floor + 1) * 0x85ebca6b : loc.kind === 'town' ? 0x51ed270b : 0x7ea7beef;
  return ((seed ^ a) >>> 0) || 1;
}

export function floorDefAt(loc: Location): FloorDef {
  return loc.kind === 'tower' ? SEGMENTS[loc.segment].floors[loc.floor] : loc.kind === 'town' ? TOWN_FLOOR : HEAVEN_FLOOR;
}

/** Gear a death left lying on this floor (Hard), so a loaded save can put it back. */
export interface FloorDrop { x: number; y: number; gear: Gear }

/** Build the floor at `loc` and put the party at its start. */
export function loadFloor(w: World, loc: Location, drops: FloorDrop[] = []): void {
  const def = floorDefAt(loc);
  const rng = new Rng(floorSeed(w.run.seed, loc));
  w.loc = loc;
  w.floor = buildFloor(def, rng, { next: () => newId(w) });
  w.enemies = []; w.projectiles = []; w.pickups = []; w.shockwaves = []; w.zones = []; w.beams = [];
  w.deathT = 0;
  const f = w.floor;
  w.players.forEach((p, i) => {
    p.x = f.spawn.x + (i - (w.players.length - 1) / 2) * 40; p.y = f.spawn.y;
    clearMoment(p);
  });
  f.mercyT = DROPS.mercyQiEvery;
  if (def.kind === 'fight') populate(w, rng);
  else f.objectiveDone = true;
  for (const d of drops) {
    const pk = spawnPickup(w, 'gear', d.x, d.y, 0, d.gear, 0);
    pk.vx = 0; pk.vy = 0; pk.keep = true;
  }
  w.events.push({ type: 'floor' });
  w.events.push({ type: 'save' });
}

/** Forget everything short-lived about a player (when arriving somewhere, or coming back from a death). */
function clearMoment(p: Player): void {
  p.menu = null; p.dashT = 0; p.parryT = 0; p.slowT = 0; p.weakT = 0; p.charge = 0; p.bloom = 0; p.burstLeft = 0;
  p.reloadT = 0; p.drawing = false; p.parryCd = Math.min(p.parryCd, 0); p.swingT = 0;
}

/** D8 — back to the overworld. D25: time moves on one step for each segment cleared since the last visit. */
export function enterTown(w: World): void {
  const year = TIME.startYear + w.run.segmentsCleared * TIME.yearsPerSegment;
  const passed = year - w.run.year;
  if (passed > 0) {
    w.run.year = year;
    restockShop(w); // Q11: the shop's stock improves
  }
  loadFloor(w, { kind: 'town' });
  if (passed > 0) {
    const p = w.players[0];
    w.events.push({ type: 'text', x: p.x, y: p.y - 80, text: passed === 1 ? 'A year has passed.' : `${passed} years have passed.`, color: 0xffd23e });
  }
}

export function enterTower(w: World, segment: number, floor: number): void {
  loadFloor(w, { kind: 'tower', segment, floor });
}

export function allSegmentsCleared(w: World): boolean {
  return w.run.segmentsCleared >= SEGMENTS.length;
}

export function makeRecord(w: World, outcome: RunRecord['outcome']): RunRecord {
  const p = w.players[0];
  return {
    outcome, difficulty: w.run.difficulty, seed: w.run.seed, level: p.level, kills: w.run.kills, deaths: w.run.deaths, seconds: Math.round(w.run.seconds),
    segmentsCleared: w.run.segmentsCleared, year: w.run.year, weapon: gearName(p.weapon), where: w.floor.def.title, at: null,
  };
}

/** D59, D47 — ascension. The finished incarnation is recorded (with its difficulty) and you arrive in the Heavenly Realm. */
export function ascend(w: World): void {
  if (!allSegmentsCleared(w) || w.run.ascended) return;
  w.run.ascended = true;
  w.records.push(makeRecord(w, 'ascended'));
  loadFloor(w, { kind: 'heaven' });
  w.events.push({ type: 'ascended' });
}

/** Q10 — replay: the same world again from the beginning, as a fresh cultivator. The records are kept. */
export function rebirth(w: World, difficulty: DifficultyId): void {
  const count = w.players.length;
  w.run = newRun(w.run.seed, difficulty);
  w.players = [];
  for (let i = 0; i < count; i++) w.players.push(makePlayer(w, i));
  restockShop(w);
  enterTown(w);
}

/** Place every enemy the floor will ever have. Nothing respawns. */
function populate(w: World, rng: Rng): void {
  const f = w.floor, def = f.def;
  const level = def.level ?? 1;
  const theme = THEMES[def.theme];
  const place = (type: string, cx: number, cy: number, i: number, n: number, radius: number, lvl: number) => {
    const a = (i / Math.max(1, n)) * Math.PI * 2;
    let x = cx + Math.cos(a) * radius, y = cy + Math.sin(a) * radius;
    if (blocked(f, x, y, ENEMIES[type].radius + 2)) { x = cx; y = cy; }
    return spawnEnemy(w, type, x, y, lvl);
  };

  // The guardian room
  const br = f.bossRoom;
  if (br && def.boss) {
    const cx = (br.tx + br.tw / 2) * TILE, cy = (br.ty + br.th / 2 - 1) * TILE;
    const boss = spawnEnemy(w, def.boss, cx, cy, def.bossLevel ?? level);
    boss.bossRoom = true;
    if (ENEMIES[def.boss].behavior === 'warlord' && theme.swarmer) {
      const n = def.partySize ?? 4;
      for (let i = 0; i < n; i++) place(theme.swarmer, cx, cy, i, n, 90, level).bossRoom = true;
    }
  }

  // Ordinary packs, spread across the floor and away from where you arrive
  const pool = (def.enemyPool ?? theme.enemyPool).filter((id) => (ENEMIES[id].minLevel ?? 1) <= level);
  const centers: { x: number; y: number }[] = [];
  for (let k = 0; k < (def.packs ?? 0) && pool.length > 0; k++) {
    for (let tries = 0; tries < 80; tries++) {
      const s = randomOpenSpot(f, rng);
      if (dist(s.x, s.y, f.spawn.x, f.spawn.y) < POPULATION.minDistFromSpawn) continue;
      if (centers.some((c) => dist(c.x, c.y, s.x, s.y) < POPULATION.packSpacing)) continue;
      if (blocked(f, s.x, s.y, 20)) continue;
      if (br && dist(s.x, s.y, br.doorX, br.doorY) < POPULATION.packSpacing) continue; // leave the guardian room door clear
      centers.push(s);
      const n = rng.int(POPULATION.packMin, POPULATION.packMax);
      for (let i = 0; i < n; i++) {
        const type = rng.weighted(pool, (id) => ENEMIES[id].spawnWeight);
        place(type, s.x, s.y, i, n, 46, level + (rng.chance(POPULATION.eliteChance) ? 1 : 0));
      }
      break;
    }
  }
}

// ---------------------------------------------------------------- step

export function step(w: World, inputs: Record<number, InputCmd>, dt = STEP): void {
  w.time += dt;
  if (w.status !== 'playing') { w.endT -= dt; return; }
  w.floor.time += dt;
  w.run.seconds += dt;
  for (const p of w.players) {
    const cmd = inputs[p.id];
    if (cmd) stepPlayer(w, p, cmd, dt);
  }
  if (w.players.some((p) => !p.dead)) {
    stepBossRoom(w, dt);
    stepMercy(w, dt);
    for (const e of w.enemies) if (!e.dead) stepEnemy(w, e, dt);
    separateEnemies(w);
  }
  stepProjectiles(w, dt);
  stepShockwaves(w, dt);
  stepZones(w, dt);
  stepBeams(w, dt);
  stepPickups(w, dt);
  stepProps(w, dt);
  if (w.deathT > 0) {
    w.deathT -= dt;
    if (w.deathT <= 0) resolveDeath(w);
  }
  w.enemies = w.enemies.filter((e) => !e.dead);
  w.projectiles = w.projectiles.filter((p) => !p.dead);
  w.pickups = w.pickups.filter((p) => !p.dead);
  w.shockwaves = w.shockwaves.filter((s) => !s.dead);
  w.zones = w.zones.filter((z) => !z.dead);
  w.beams = w.beams.filter((b) => !b.dead);
}

// ---------------------------------------------------------------- death (D41: the difficulty box)

/** The whole party has fallen. What that costs depends on the difficulty chosen at the start. */
function resolveDeath(w: World): void {
  const diff = DIFFICULTIES[w.run.difficulty];
  w.run.deaths++;
  if (diff.onDeath === 'permadeath') {
    // Hardcore: the journey is over, for good
    w.records.push(makeRecord(w, 'fallen'));
    w.status = 'lost';
    w.endT = 0.6;
    w.events.push({ type: 'save' });
    return;
  }
  const f = w.floor;
  for (const p of w.players) {
    const carried = [p.weapon, p.offhand].filter((g): g is Gear => !!g);
    for (const g of carried) g.durability = Math.max(0, g.durability - diff.durabilityLoss);
    if (diff.onDeath === 'drop') {
      // Hard: everything you carried is left where you fell, damaged (D41, C11)
      carried.forEach((g, i) => {
        // side by side where you fell (never inside an obstacle, where you could not reach it)
        const ox = p.deathX + (i === 0 ? -18 : 18);
        const pk = spawnPickup(w, 'gear', tileHeight(tileAtWorld(f, ox, p.deathY)) === 0 ? ox : p.deathX, p.deathY, 0, g, 0);
        pk.vx = 0; pk.vy = 0; pk.keep = true;
      });
      p.weapon = null; p.offhand = null;
    }
    // Q9: you come back at the start of the floor you died on
    p.dead = false;
    p.hp = p.maxHp;
    p.x = f.spawn.x + (p.id - (w.players.length - 1) / 2) * 40; p.y = f.spawn.y;
    p.invuln = PLAYER.respawnInvuln; p.boostStacks = 0; p.boostT = 0;
    clearMoment(p);
  }
  // the floor settles: everything still alive goes back to where it started, and an unfinished guardian fight starts over
  w.projectiles = []; w.shockwaves = []; w.zones = []; w.beams = [];
  for (const e of w.enemies) if (!e.dead) resetEnemy(w, e);
  if (!f.objectiveDone) {
    f.bossAwake = false; f.fightT = 0;
    for (const i of f.gate) f.tiles[i] = T_BOSS;
    f.gateClosed = false;
  }
  w.events.push({ type: 'respawn', mode: diff.onDeath });
  w.events.push({ type: 'save' });
}

// ---------------------------------------------------------------- players

function stepPlayer(w: World, p: Player, cmd: InputCmd, dt: number): void {
  p.invuln -= dt; p.hurtT -= dt; p.fireCd -= dt; p.kickCd -= dt; p.swingT -= dt;
  p.dashCd -= dt; p.parryCd -= dt; p.parryFlash -= dt; p.slowT -= dt; p.weakT -= dt; p.switchT -= dt; p.tickT -= dt;
  if (p.parryT > 0) p.parryT -= dt;
  if (p.boostT > 0) { p.boostT -= dt; if (p.boostT <= 0) p.boostStacks = 0; }
  if (p.dead) { p.moving = false; p.charge = 0; p.dashT = 0; p.parryT = 0; return; }
  const f = w.floor;
  const boost = p.boostStacks / KILL_REWARD.maxStacks;

  // --- move, dash
  let mx = cmd.moveX, my = cmd.moveY;
  const ml = Math.hypot(mx, my);
  p.moving = ml > 0.1;
  if (p.moving) { mx /= ml; my /= ml; }
  if (Math.hypot(cmd.aimX - p.x, cmd.aimY - p.y) > 4) p.aim = Math.atan2(cmd.aimY - p.y, cmd.aimX - p.x);
  if (cmd.dash && p.dashCd <= 0 && p.dashT <= 0 && !p.menu) {
    // dash the way you are moving, or the way you are aiming if standing still
    p.dashX = p.moving ? mx : Math.cos(p.aim); p.dashY = p.moving ? my : Math.sin(p.aim);
    p.dashT = DASH.time; p.dashCd = DASH.cooldown;
    p.invuln = Math.max(p.invuln, DASH.invuln);
    w.events.push({ type: 'dash', x: p.x, y: p.y });
  }
  if (p.dashT > 0) {
    p.dashT -= dt;
    moveBody(f, p, p.dashX * DASH.speed * dt, p.dashY * DASH.speed * dt, PLAYER.radius);
  } else if (p.moving) {
    const speed = PLAYER.speed * (1 + KILL_REWARD.speedBonus * boost) * (p.charge > 0 ? 0.75 : 1) * (p.slowT > 0 ? DEBUFFS.slowMult : 1);
    moveBody(f, p, mx * speed * dt, my * speed * dt, PLAYER.radius);
  }

  // --- parry
  if (cmd.parry && p.parryCd <= 0 && !p.menu) {
    p.parryT = PARRY.window;
    p.parryCd = PARRY.window + PARRY.cooldown;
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
    const prop = f.props.find((q) => q.id === p.menu!.propId);
    if (!prop || dist(p.x, p.y, prop.x, prop.y) > PLAYER.interactRadius + 60) p.menu = null;
  }
  for (const a of cmd.actions) { doAction(w, p, a); if (w.floor !== f) return; } // an action may have taken us to another floor
  if (cmd.interact) { interact(w, p); if (w.floor !== f) return; }

  // --- attack
  const ready = !p.menu && p.switchT <= 0;
  const rate = 1 + KILL_REWARD.fireRateBonus * boost;
  const g = p.weapon;
  if (!g) {
    // bare fists: quick punches
    const u = UNARMED.fists;
    if (cmd.fire && ready && p.fireCd <= 0) {
      p.fireCd = 1 / (u.rate * rate);
      meleeHit(w, p, { range: u.range, arc: u.arc, damage: u.damage * unarmedMult(p), knockback: u.knockback, critBonus: 0, lifesteal: 0, stun: 0, kind: 'punch' });
    }
  } else {
    const base = WEAPON_BASES[g.baseId];
    const st = effectiveStats(g);
    if (st.melee) {
      if (cmd.fire && ready && p.fireCd <= 0) {
        p.fireCd = 1 / (st.fireRate * rate);
        wear(w, p, g, st);
        meleeHit(w, p, { range: st.reach, arc: st.arc, damage: st.damage * levelDamageMult(p), knockback: st.knockback, critBonus: st.critBonus, lifesteal: st.lifesteal, stun: 0, kind: 'weapon' });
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
        if (cmd.fire && ready && g.mag > 0 && p.fireCd <= 0) p.charge = Math.min(base.charge.time, p.charge + dt);
        else if (p.charge > 0) {
          const k = p.charge / base.charge.time;
          p.fireCd = 1 / (st.fireRate * rate);
          fireShot(w, p, g, st, base.charge.minMult + (1 - base.charge.minMult) * k, k >= 1);
          p.charge = 0;
        }
      } else if (cmd.fire && p.fireCd <= 0 && ready && g.mag > 0) {
        p.fireCd = 1 / (st.fireRate * rate);
        fireShot(w, p, g, st, 1);
        if (base.burst) { p.burstLeft = base.burst.count - 1; p.burstT = base.burst.gap; }
      }
    }
  }

  // --- legs: a kick that is always there, whatever you are holding (D39)
  if (cmd.kick && !p.menu && p.kickCd <= 0) {
    const k = UNARMED.kick;
    p.kickCd = k.cooldown;
    meleeHit(w, p, { range: k.range, arc: k.arc, damage: k.damage * unarmedMult(p), knockback: k.knockback, critBonus: 0, lifesteal: 0, stun: k.stun, kind: 'kick' });
  }
}

/** Using a weapon wears it out (D40). At 0 it is broken: half damage until the blacksmith repairs it. */
function wear(w: World, p: Player, g: Gear, st: EffectiveStats): void {
  if (st.broken) return;
  // scaled by charge size so every kind of weapon lasts about the same number of charges
  g.durability = Math.max(0, g.durability - GEAR_TUNING.wearPerShot * st.wearMult * (12 / WEAPON_BASES[g.baseId].magSize));
  if (g.durability <= 0) w.events.push({ type: 'text', x: p.x, y: p.y - 50, text: 'WEAPON BROKEN!', color: 0xff5a5a });
}

function angleDiff(a: number, b: number): number {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return Math.abs(d);
}

interface Swing { range: number; arc: number; damage: number; knockback: number; critBonus: number; lifesteal: number; stun: number; kind: 'weapon' | 'punch' | 'kick' }

/** A melee swing, punch or kick: hits every enemy inside an arc in front of the player. */
function meleeHit(w: World, p: Player, s: Swing): void {
  p.swingT = 0.14;
  w.events.push({ type: 'swing', x: p.x, y: p.y, aim: p.aim, range: s.range, arc: s.arc, kind: s.kind });
  for (const e of w.enemies) {
    if (e.dead) continue;
    const dx = e.x - p.x, dy = e.y - 6 - p.y, d = Math.hypot(dx, dy), r = enemyRadius(e);
    if (d > s.range + r) continue;
    // right on top of you always counts; otherwise it has to be inside the arc (a big body is easier to catch)
    if (d > r + 18 && angleDiff(Math.atan2(dy, dx), p.aim) > s.arc / 2 + Math.atan2(r, d)) continue;
    if (wallBetween(w.floor, p.x, p.y, e.x, e.y)) continue;
    if (tryCounter(w, e, p, false)) continue;
    const def = ENEMIES[e.type];
    const dealt = hurtEnemy(w, e, s.damage, p, s.critBonus);
    if (dealt > 0 && s.lifesteal > 0) healPlayer(p, s.lifesteal);
    if (!def.boss && dealt > 0) {
      if (s.knockback > 0 && d > 1) { e.kx += (dx / d) * s.knockback; e.ky += (dy / d) * s.knockback; }
      if (s.stun > 0 && !e.dead) e.stunT = Math.max(e.stunT, s.stun);
    }
  }
}

function fireShot(w: World, p: Player, g: Gear, st: EffectiveStats, mult: number, full = false): void {
  const rng = rngOf(w);
  const base = WEAPON_BASES[g.baseId];
  g.mag--;
  wear(w, p, g, st);
  const mx = p.x + Math.cos(p.aim) * 18, my = p.y + Math.sin(p.aim) * 18;
  const spread = st.spread + p.bloom;
  if (base.bloom) p.bloom = Math.min(base.bloom.max, p.bloom + base.bloom.perShot);
  const kind: Projectile['kind'] = base.explode ? 'shell' : base.charge ? 'beam' : 'bolt';
  for (let i = 0; i < st.pellets; i++) {
    const a = p.aim + rng.range(-spread, spread);
    const speed = st.bulletSpeed * (st.pellets > 1 ? rng.range(0.85, 1.1) : 1);
    spawnProjectile(w, {
      kind, look: base.shot, spin: !!base.explode || !!base.bounces, fromPlayer: true, ownerId: p.id, x: mx, y: my,
      vx: Math.cos(a) * speed, vy: Math.sin(a) * speed,
      damage: st.damage * mult * levelDamageMult(p), radius: st.bulletRadius, life: st.range, pierce: st.pierce, bounces: st.bounces,
      knockback: st.knockback, explode: st.explodeRadius, charged: full, critBonus: st.critBonus, lifesteal: st.lifesteal,
    });
  }
  w.events.push({ type: 'shot', x: mx, y: my, weapon: g.baseId });
}

function equip(p: Player, g: Gear | null): void {
  p.weapon = g;
  if (g) g.mag = Math.min(g.mag, effectiveStats(g).magSize);
  p.reloadT = 0; p.drawing = false; p.charge = 0; p.bloom = 0; p.burstLeft = 0;
  p.switchT = WEAPON_SLOTS.switchTime;
}

/** Put a weapon into the player's hands if they are empty, else the other slot. False if both are full. */
function giveGear(p: Player, g: Gear): boolean {
  if (!p.weapon) { equip(p, g); return true; }
  if (!p.offhand) { p.offhand = g; return true; }
  return false;
}

// ---------------------------------------------------------------- using things

export interface InteractTarget { prop?: Prop; gearPickupId?: number; label: string }

/** What is the player standing next to that E would use? Also used by the screen to show the prompt. */
export function interactTarget(w: World, p: Player): InteractTarget | null {
  let best: InteractTarget | null = null, bd = Infinity;
  for (const q of w.pickups) {
    if (q.kind !== 'gear' || q.dead) continue;
    const d = dist(p.x, p.y, q.x, q.y);
    if (d < 44 && d < bd) {
      bd = d;
      const name = gearName(q.gear!);
      best = { gearPickupId: q.id, label: !p.weapon ? `take the ${name}` : !p.offhand ? `pick up the ${name} (your ${gearName(p.weapon)} goes to the second slot)` : `swap your ${gearName(p.weapon)} for the ${name}` };
    }
  }
  const labels: Partial<Record<Prop['kind'], string>> = {
    furnace: 'use the REFINING FURNACE', healer: 'see the HEALER', shop: 'browse the SHOP', smith: 'see the BLACKSMITH', storage: 'open your STORAGE',
    stele: 'read the STELE OF INCARNATIONS', worldGate: 'step up to the WORLD GATE',
  };
  for (const q of w.floor.props) {
    const d = dist(p.x, p.y, q.x, q.y) - 20;
    if (d > PLAYER.interactRadius || d >= bd) continue;
    let label = labels[q.kind];
    if (q.kind === 'portal' && q.open) {
      label = !w.floor.def.final ? 'climb to the NEXT FLOOR' : allSegmentsCleared(w) && w.loc.kind === 'tower' && w.loc.segment === SEGMENTS.length - 1 ? 'step into the LIGHT' : 'return to the OVERWORLD';
    } else if (q.kind === 'towerGate') {
      label = allSegmentsCleared(w) ? 'the tower is conquered: ASCEND' : `enter the TOWER: ${SEGMENTS[w.run.segmentsCleared].name}`;
    }
    if (label) { bd = d; best = { prop: q, label }; }
  }
  return best;
}

function openMenu(w: World, p: Player, kind: NonNullable<Player['menu']>['kind'], prop: Prop): void {
  p.menu = { kind, propId: prop.id };
  w.events.push({ type: 'sound', name: 'menu' });
}

function interact(w: World, p: Player): void {
  if (p.menu) { p.menu = null; return; }
  const t = interactTarget(w, p);
  if (!t) return;
  if (t.gearPickupId !== undefined) {
    const pk = w.pickups.find((q) => q.id === t.gearPickupId)!;
    takeFromFloor(w, p, pk.gear!);
    pk.dead = true;
    return;
  }
  const prop = t.prop!;
  switch (prop.kind) {
    case 'furnace': case 'healer': case 'shop': case 'smith': case 'storage': case 'stele':
      openMenu(w, p, prop.kind, prop); break;
    case 'worldGate': openMenu(w, p, 'rebirth', prop); break;
    case 'towerGate': openMenu(w, p, allSegmentsCleared(w) ? 'ascend' : 'tower', prop); break;
    case 'portal':
      if (w.loc.kind !== 'tower') break;
      if (!w.floor.def.final) enterTower(w, w.loc.segment, w.loc.floor + 1);
      else if (allSegmentsCleared(w)) openMenu(w, p, 'ascend', prop); // the last ruler has fallen: ascend now, or go home first
      else enterTown(w);
      break;
  }
}

/** Pick a weapon up off the floor. With a free slot you keep everything; otherwise the one in your hands is dropped. */
function takeFromFloor(w: World, p: Player, g: Gear): void {
  if (p.weapon && p.offhand) {
    const drop = spawnPickup(w, 'gear', p.x, p.y + 30, 0, p.weapon, 0);
    drop.vx = 0; drop.vy = 0;
    equip(p, g);
  } else if (p.weapon) {
    p.offhand = p.weapon;
    equip(p, g);
  } else equip(p, g);
  w.events.push({ type: 'pickup', kind: 'gear', value: g.rarity, playerId: p.id });
}

export function repairCostOf(g: Gear | null): number {
  if (!g) return 0;
  return Math.ceil((GEAR_TUNING.maxDurability - g.durability) * TOWN.repairPricePerPoint * (1 + g.rarity * TOWN.repairRarityMult));
}
/** The blacksmith repairs everything you are carrying. */
export function repairCost(p: Player): number {
  return repairCostOf(p.weapon) + repairCostOf(p.offhand);
}
export function healCost(p: Player): number {
  return Math.ceil((p.maxHp - p.hp) * TOWN.healPricePerHp);
}

function doAction(w: World, p: Player, a: Action): void {
  if (a.type === 'closeMenu') { p.menu = null; return; }
  if (!p.menu) return;
  const menu = p.menu.kind;
  const prop = w.floor.props.find((q) => q.id === p.menu!.propId);
  if (!prop) return;
  const deny = () => { w.events.push({ type: 'sound', name: 'deny' }); };
  const done = (sound = 'buy') => { w.events.push({ type: 'sound', name: sound }); w.events.push({ type: 'save' }); };
  const run = w.run;

  switch (a.type) {
    case 'seal':
      if (menu !== 'furnace' || !p.weapon || (prop.refineT ?? 0) > 0) return;
      toggleSeal(p.weapon, a.what, a.index);
      w.events.push({ type: 'sound', name: 'seal' });
      return;
    case 'refine': {
      // the weapon in your hands goes into the furnace: pay gems, and it is refined
      if (menu !== 'furnace' || !p.weapon || (prop.refineT ?? 0) > 0) return;
      const cost = refineCost(p.weapon);
      if (p.gems < cost) return deny();
      p.gems -= cost;
      run.refines++;
      prop.pending = rollRefine(p.weapon, rngOf(w));
      prop.refineT = GEAR_TUNING.refineTime;
      prop.refinePlayer = p.id;
      w.events.push({ type: 'refineStart', propId: prop.id });
      return;
    }
    case 'heal': {
      if (menu !== 'healer') return;
      const missing = p.maxHp - p.hp;
      const amount = Math.min(missing, Math.floor(p.gems / TOWN.healPricePerHp)); // heal as much as you can pay for
      if (amount <= 0) return deny();
      p.gems -= Math.ceil(amount * TOWN.healPricePerHp);
      healPlayer(p, amount);
      return done();
    }
    case 'buyQi': {
      if (menu !== 'shop') return;
      const ranged = [p.weapon, p.offhand].filter((g): g is Gear => !!g && !effectiveStats(g).melee);
      if (!ranged.length || p.gems < TOWN.qiPrice) return deny();
      p.gems -= TOWN.qiPrice;
      for (const g of ranged) g.reserve += effectiveStats(g).magSize * TOWN.qiCharges;
      return done();
    }
    case 'buy': {
      if (menu !== 'shop') return;
      const item = run.shop[a.index];
      if (!item || p.gems < item.price) return deny();
      if (!giveGear(p, item.gear)) {
        if (run.storage.length >= TOWN.storageSlots) return deny();
        run.storage.push(item.gear); // hands full: it is sent to your storage
      }
      p.gems -= item.price;
      run.shop.splice(a.index, 1);
      return done();
    }
    case 'repair': {
      if (menu !== 'smith') return;
      const cost = repairCost(p);
      if (cost <= 0 || p.gems < cost) return deny();
      p.gems -= cost;
      for (const g of [p.weapon, p.offhand]) if (g) g.durability = GEAR_TUNING.maxDurability;
      return done('repair');
    }
    case 'store': {
      if (menu !== 'storage') return;
      const g = a.slot === 'weapon' ? p.weapon : p.offhand;
      if (!g || run.storage.length >= TOWN.storageSlots) return deny();
      run.storage.push(g);
      if (a.slot === 'weapon') equip(p, null); else p.offhand = null;
      return done('switch');
    }
    case 'take': {
      if (menu !== 'storage') return;
      const g = run.storage[a.index];
      if (!g) return deny();
      if (giveGear(p, g)) run.storage.splice(a.index, 1);
      else { run.storage[a.index] = p.weapon!; equip(p, g); } // both slots full: it swaps with the one in your hands
      return done('switch');
    }
    case 'enterTower':
      if (menu !== 'tower' || allSegmentsCleared(w)) return;
      p.menu = null;
      enterTower(w, run.segmentsCleared, 0);
      return;
    case 'ascend':
      if (menu !== 'ascend' || !allSegmentsCleared(w)) return;
      p.menu = null;
      ascend(w);
      return;
    case 'returnTown':
      if (menu !== 'ascend' || w.loc.kind !== 'tower') return;
      p.menu = null;
      enterTown(w);
      return;
    case 'rebirth':
      if (menu !== 'rebirth' || w.loc.kind !== 'heaven') return;
      rebirth(w, a.difficulty);
      return;
  }
}

// ---------------------------------------------------------------- everything else

function stepProps(w: World, dt: number): void {
  for (const prop of w.floor.props) {
    if (prop.kind !== 'furnace' || !prop.refineT || prop.refineT <= 0) continue;
    prop.refineT -= dt;
    if (prop.refineT <= 0) {
      prop.refineT = 0;
      const p = w.players.find((q) => q.id === prop.refinePlayer);
      const r = prop.pending;
      prop.pending = null;
      if (p && r && p.weapon) {
        applyRefine(p.weapon, r);
        prop.lastBreakthrough = r.breakthrough;
        if (r.breakthrough) w.run.breakthroughs++;
        w.events.push({ type: 'refineEnd', propId: prop.id, breakthrough: r.breakthrough });
        if (w.floor.def.kind !== 'fight') w.events.push({ type: 'save' });
      }
    }
  }
}

/** Safety net: during a guardian fight, a player whose ranged weapon has no spare qi gets a qi orb now and then. */
function stepMercy(w: World, dt: number): void {
  const f = w.floor;
  if (!f.bossAwake || f.objectiveDone) return;
  f.mercyT -= dt;
  if (f.mercyT > 0) return;
  f.mercyT = DROPS.mercyQiEvery;
  const needy = w.players.find((p) => !p.dead && !!p.weapon && !effectiveStats(p.weapon).melee && p.weapon.reserve === 0 && inBossRoom(f, p.x, p.y));
  if (needy && !w.pickups.some((k) => k.kind === 'qi')) {
    const pk = spawnPickup(w, 'qi', needy.x, needy.y, 1, undefined, 260);
    pk.age = -0.6; // give it a moment to scatter before it can be grabbed
  }
}

/** The guardian fight starts when a player walks properly into the room. The doorway seals until it is over. */
function stepBossRoom(w: World, dt: number): void {
  const f = w.floor, br = f.bossRoom;
  if (!br || f.objectiveDone) return;
  if (f.bossAwake) { f.fightT += dt; return; }
  const first = w.players.find((p) => !p.dead && inBossRoom(f, p.x, p.y) && p.y < (br.ty + br.th - 1) * TILE);
  if (!first) return;
  f.bossAwake = true; f.fightT = 0;
  for (const i of f.gate) f.tiles[i] = T_SOLID;
  f.gateClosed = true;
  // nobody gets left outside
  for (const p of w.players) if (!p.dead && p !== first && !inBossRoom(f, p.x, p.y)) { p.x = first.x; p.y = first.y; p.menu = null; }
  const boss = w.enemies.find((e) => e.bossRoom && ENEMIES[e.type].boss);
  for (const e of w.enemies) if (e.bossRoom) e.angry = true;
  w.events.push({ type: 'bossRoomEntered', boss: boss?.type ?? '' });
}

function stepProjectiles(w: World, dt: number): void {
  const f = w.floor;
  for (const pr of w.projectiles) {
    if (pr.dead) continue;
    if (pr.homing > 0 && !pr.fromPlayer) {
      // steer gently toward the nearest player
      let tgt: Player | null = null, bd = Infinity;
      for (const p of w.players) { const d = dist(pr.x, pr.y, p.x, p.y); if (!p.dead && d < bd) { bd = d; tgt = p; } }
      if (tgt) {
        const cur = Math.atan2(pr.vy, pr.vx), want = Math.atan2(tgt.y - pr.y, tgt.x - pr.x);
        let da = want - cur; while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2;
        const na = cur + Math.max(-pr.homing * dt, Math.min(pr.homing * dt, da)), sp = Math.hypot(pr.vx, pr.vy);
        pr.vx = Math.cos(na) * sp; pr.vy = Math.sin(na) * sp;
      }
    }
    const ox = pr.x, oy = pr.y;
    pr.x += pr.vx * dt; pr.y += pr.vy * dt;
    pr.life -= dt;
    if (tileHeight(tileAtWorld(f, pr.x, pr.y)) > 20) {
      if (pr.bounces > 0) {
        pr.bounces--;
        // work out which side we hit and flip that direction
        if (tileHeight(tileAtWorld(f, ox + pr.vx * dt, oy)) > 20) pr.vx = -pr.vx;
        if (tileHeight(tileAtWorld(f, ox, oy + pr.vy * dt)) > 20) pr.vy = -pr.vy;
        pr.x = ox; pr.y = oy;
      } else { endProjectile(w, pr, ox, oy); continue; }
    }
    if (pr.life <= 0) { endProjectile(w, pr, pr.x, pr.y); continue; }

    if (pr.fromPlayer) {
      const owner = w.players.find((p) => p.id === pr.ownerId) ?? null;
      for (const e of w.enemies) {
        if (e.dead || pr.hit.includes(e.id)) continue;
        const def = ENEMIES[e.type];
        if (dist(pr.x, pr.y, e.x, e.y - 6) > pr.radius + enemyRadius(e) + 4) continue;
        if (tryCounter(w, e, owner, pr.charged)) { pr.dead = true; break; }
        if (pr.explode > 0) { endProjectile(w, pr, pr.x, pr.y); break; }
        const dealt = hurtEnemy(w, e, pr.damage, owner, pr.parried ? 0 : pr.critBonus);
        if (owner && dealt > 0 && pr.lifesteal > 0 && !pr.parried) healPlayer(owner, pr.lifesteal);
        if (pr.knockback > 0 && !def.boss) {
          const sp = Math.hypot(pr.vx, pr.vy) || 1;
          e.kx += (pr.vx / sp) * pr.knockback; e.ky += (pr.vy / sp) * pr.knockback;
        }
        pr.hit.push(e.id);
        if (pr.pierce > 0) pr.pierce--; else { pr.dead = true; break; }
      }
    } else {
      for (const p of w.players) {
        if (p.dead) continue;
        const d = dist(pr.x, pr.y, p.x, p.y);
        if (p.parryT > 0 && !pr.unblockable && d < PARRY.radius + pr.radius) {
          // parried: the shot is sent back where the player is aiming, faster and much harder
          const sp = Math.hypot(pr.vx, pr.vy) * PARRY.reflectSpeedMult;
          pr.fromPlayer = true; pr.ownerId = p.id; pr.parried = true; pr.homing = 0; pr.effect = '';
          pr.vx = Math.cos(p.aim) * sp; pr.vy = Math.sin(p.aim) * sp;
          pr.damage = Math.max(pr.damage * PARRY.reflectDamageMult, hitPower(p) * PARRY.reflectWeaponMult);
          pr.life = 1.2; pr.bounces = 0; pr.hit = [];
          parrySuccess(w, p, false);
          break;
        }
        if (d > pr.radius + PLAYER.radius) continue;
        if (damagePlayer(w, p, pr.damage)) {
          if (pr.effect === 'slow') p.slowT = Math.max(p.slowT, DEBUFFS.slowTime);
          if (pr.effect === 'weak') p.weakT = Math.max(p.weakT, DEBUFFS.weakTime);
          pr.dead = true; break;
        }
      }
    }
  }
}

function endProjectile(w: World, pr: Projectile, x: number, y: number): void {
  pr.dead = true;
  if (pr.explode > 0 && pr.fromPlayer) explodeAt(w, x, y, pr.explode, pr.damage, w.players.find((p) => p.id === pr.ownerId) ?? null);
}

function stepShockwaves(w: World, dt: number): void {
  for (const s of w.shockwaves) {
    s.r += s.speed * dt;
    if (s.r >= s.maxR) { s.dead = true; continue; }
    for (const p of w.players) {
      if (p.dead || s.hit.includes(p.id)) continue;
      const d = dist(s.x, s.y, p.x, p.y);
      // the wave rolls along the floor: parry it, or dash through it
      if (Math.abs(d - s.r) > 16) continue;
      if (p.parryT > 0) { s.hit.push(p.id); parrySuccess(w, p, false); }
      else if (damagePlayer(w, p, s.damage)) s.hit.push(p.id);
    }
  }
}

/** Warning circles on the floor that go off, and the pools / clouds they leave behind. */
function stepZones(w: World, dt: number): void {
  for (const z of w.zones) {
    const inside = (p: Player) => !p.dead && dist(z.x, z.y, p.x, p.y) < z.r + PLAYER.radius - 4;
    const debuff = (p: Player) => {
      if (z.effect === 'slow') p.slowT = Math.max(p.slowT, z.effectTime);
      if (z.effect === 'weak') p.weakT = Math.max(p.weakT, z.effectTime);
    };
    if (z.delay > 0) {
      z.delay -= dt;
      if (z.delay > 0) continue;
      w.events.push({ type: 'zone', x: z.x, y: z.y, look: z.look, color: z.color });
      for (const p of w.players) if (inside(p) && damagePlayer(w, p, z.damage)) debuff(p);
      if (z.life <= 0) z.dead = true;
      continue;
    }
    z.life -= dt;
    if (z.life <= 0) { z.dead = true; continue; }
    for (const p of w.players) {
      if (!inside(p) || p.dashT > 0) continue;
      debuff(p);
      if (z.tick > 0) damagePlayer(w, p, z.tick * PLAYER.hurtInvuln, true);
    }
  }
}

/** Beams: a thin warning line first, then they burn whatever they sweep across. Walls block them. */
function stepBeams(w: World, dt: number): void {
  const f = w.floor;
  for (const b of w.beams) {
    const owner = w.enemies.find((e) => e.id === b.ownerId && !e.dead);
    if (!owner) { b.dead = true; continue; }
    if (b.delay > 0) b.delay -= dt;
    else { b.life -= dt; b.angle += b.turn * dt; if (b.life <= 0) { b.dead = true; continue; } }
    const ox = owner.x, oy = owner.y, cx = Math.cos(b.angle), cy = Math.sin(b.angle);
    b.reach = b.length;
    for (let d = 24; d < b.length; d += 12) if (tileHeight(tileAtWorld(f, ox + cx * d, oy + cy * d)) > 20) { b.reach = d; break; }
    if (b.delay > 0) continue;
    for (const p of w.players) {
      if (p.dead) continue;
      const along = Math.max(0, Math.min(b.reach, (p.x - ox) * cx + (p.y - oy) * cy));
      if (dist(p.x, p.y, ox + cx * along, oy + cy * along) < b.width / 2 + PLAYER.radius - 3) damagePlayer(w, p, b.damage);
    }
  }
}

function stepPickups(w: World, dt: number): void {
  for (const pk of w.pickups) {
    pk.age += dt;
    const fr = Math.pow(0.02, dt);
    pk.vx *= fr; pk.vy *= fr;
    const nx = pk.x + pk.vx * dt, ny = pk.y + pk.vy * dt;
    if (tileHeight(tileAtWorld(w.floor, nx, ny)) < 20) { pk.x = nx; pk.y = ny; } else { pk.vx = 0; pk.vy = 0; }
    if (pk.kind === 'gear') continue; // gear is picked up with E, and never fades
    if (pk.age > DROPS.pickupLife) { pk.dead = true; continue; }
    if (pk.age < 0.35) continue;
    for (const p of w.players) {
      if (p.dead) continue;
      const d = dist(pk.x, pk.y, p.x, p.y);
      if (d < PLAYER.pickupRadius) {
        pk.dead = true;
        if (pk.kind === 'gems') { p.gems += pk.value; w.run.gemsEarned += pk.value; }
        else if (pk.kind === 'health') healPlayer(p, pk.value);
        else if (pk.kind === 'qi') {
          // every ranged weapon you carry is topped up
          for (const g of [p.weapon, p.offhand]) if (g && !effectiveStats(g).melee) g.reserve += Math.round(effectiveStats(g).magSize * DROPS.qiOrbCharges);
        }
        w.events.push({ type: 'pickup', kind: pk.kind, value: pk.value, playerId: p.id });
        break;
      } else if (d < PLAYER.magnetRadius) {
        const pull = 420 * dt;
        pk.x += ((p.x - pk.x) / d) * pull; pk.y += ((p.y - pk.y) / d) * pull;
      }
    }
  }
}

export { portalOf };
