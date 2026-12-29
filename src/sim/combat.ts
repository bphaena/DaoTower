// Fighting: arts, allies, melee swings and shots, and everything in flight or on the floor that can hurt
// (projectiles, shockwaves, warning circles and pools, beams), plus the guardian room and its mercy rule.

import { ARMOR_TUNING, ARTS } from '../data/armor';
import { DEBUFFS, DROPS, PARRY, PLAYER, SWORD_CUT, TILE } from '../data/balance';
import { BATTLE } from '../data/battle';
import { ENEMIES, LAND_KITS } from '../data/enemies';
import { THEMES } from '../data/floors';
import { RARITIES } from '../data/rarities';
import { GEAR_TUNING, TRAIT_TUNING, WEAPON_BASES } from '../data/weapons';
import { FOLLOW } from './towerlaw';
import { SPINE } from '../data/spine';
import { RUNGS, SPAR, blocked, critLanded, damagePlayer, dist, enemyDamageMult, enemyRadius, explodeAt, healPlayer, hitPower, hurtEnemy, levelDamageMult, moveBody, newId, parrySuccess, rngOf, spawnPickup, spawnProjectile, wallBetween, wearArmor } from './core';
import { artPower } from './sums';
import { bloodKnockback, bloodMelee, bloodPierce, shotCost } from './blood';
import { tryCounter } from './enemies';
import { restOf } from './practice';
import { weaponElements, type ElemStats } from './elements';
import { ELEMENT_TUNING } from '../data/elements';
import { effectiveStats, type EffectiveStats } from './gear';
import { inBossRoom, tileAtWorld, tileHeight } from './map';
import { T_SOLID, type Gear, type Player, type Projectile, type World } from './types';
import { pow } from './steady';

export function useArt(w: World, p: Player, id: string): void {
  const art = ARTS[id];
  p.artCd = restOf(p, `art:${id}`, art.cooldown ?? 10);
  wearArmor(w, p, 'robe', ARMOR_TUNING.wearPerArt); // using the art wears the robe
  const r = art.radius ?? 0;
  w.events.push({ type: 'art', x: p.x, y: p.y, art: id, r });
  const fighting = (e: { bossRoom: boolean }) => !e.bossRoom || w.floor.bossAwake;
  if (id === 'frost') {
    for (const e of w.enemies) {
      if (e.dead || ENEMIES[e.type].boss || !fighting(e) || dist(p.x, p.y, e.x, e.y) > r + enemyRadius(e)) continue;
      e.frozenT = Math.max(e.frozenT, art.time ?? 2.5);
      e.angry = true;
    }
  } else if (id === 'fire') {
    const dmg = (art.damage ?? 0) * artPower(p); // an ability: the robe's own, and a share of the body
    const fire = { fire: Math.round(ELEMENT_TUNING.artFire * (RARITIES[p.robe?.rarity ?? 0]?.statMult ?? 1)) }; // its FIRE number grows with the robe, as a weapon's does with its parts
    for (const e of w.enemies) if (!e.dead && dist(p.x, p.y, e.x, e.y) <= r + enemyRadius(e) && !wallBetween(w.floor, p.x, p.y, e.x, e.y)) hurtEnemy(w, e, dmg, p, 0, p, fire); // Fire Blast is fire
  } else if (id === 'summon') {
    const n = art.count ?? 3;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      let x = p.x + Math.cos(a) * 44, y = p.y + Math.sin(a) * 44;
      if (blocked(w.floor, x, y, 12)) { x = p.x; y = p.y; }
      w.allies.push({ id: newId(w), ownerId: p.id, kind: 'skeleton', x, y, life: art.time ?? 15, cd: 0.4, damage: (art.damage ?? 8) * artPower(p), facing: 1, moving: false, dead: false });
    }
    // no more of yours at once than this: the oldest go back to the earth
    const mine = w.allies.filter((a) => a.ownerId === p.id && !a.dead && !a.post);
    for (const a of mine.slice(0, Math.max(0, mine.length - ARMOR_TUNING.allyMost))) a.dead = true;
  }
}

/** Friendly fighters: they go for the nearest enemy that is in the fight, hit it, and fade when their time is up. */
export function stepAllies(w: World, dt: number): void {
  const t = ARMOR_TUNING, f = w.floor;
  for (const a of w.allies) {
    if (a.post) continue; // (a defender of a place: src/sim/siege.ts)
    a.life -= dt; a.cd -= dt; a.moving = false;
    if (a.life <= 0) { a.dead = true; continue; }
    const owner = w.players.find((p) => p.id === a.ownerId) ?? null;
    let tgt: { x: number; y: number } | null = null, reach = 0, foe = null as World['enemies'][number] | null, bd = t.allySight;
    for (const e of w.enemies) {
      if (e.dead || e.peace || e.spar || e.cart || (e.bossRoom && !f.bossAwake)) continue; // (nor anybody of the roads who is at peace with you: src/sim/muster.ts)
      const d = dist(a.x, a.y, e.x, e.y);
      if (d < bd) { bd = d; foe = e; }
    }
    if (foe) { tgt = foe; reach = t.allyReach + enemyRadius(foe); }
    else if (owner && !owner.dead && dist(a.x, a.y, owner.x, owner.y) > t.allyLeash * 0.4) { tgt = owner; reach = 50; }
    if (!tgt) continue;
    const dx = tgt.x - a.x, dy = tgt.y - a.y, d = Math.hypot(dx, dy) || 1;
    a.facing = dx < 0 ? -1 : 1;
    if (d > reach) { a.moving = moveBody(f, a, (dx / d) * t.allySpeed * dt, (dy / d) * t.allySpeed * dt, 11); }
    else if (foe && a.cd <= 0) {
      a.cd = t.allyHitEvery; hurtEnemy(w, foe, a.damage, owner);
      // (a hired fighter has health: who he strikes strikes back, as often and as hard as at a militiaman. src/sim/hire.ts)
      if (a.hand !== undefined && !foe.dead && rngOf(w).chance(BATTLE.militia.hitBack)) {
        a.hp = (a.hp ?? 0) - BATTLE.militia.hurt * enemyDamageMult(foe);
        if (a.hp <= 0) { a.dead = true; FOLLOW.fell?.(w, a.hand); }
      }
    }
    // never left behind
    if (owner && dist(a.x, a.y, owner.x, owner.y) > 900) { a.x = owner.x; a.y = owner.y; }
  }
}

/** Using a weapon wears it out (D40). At 0 it is broken: half damage until the blacksmith repairs it. */
export function wearDown(w: World, p: Player, g: Gear, st: EffectiveStats): void {
  if (st.broken) return;
  // scaled by charge size so every kind of weapon lasts about the same number of charges
  g.durability = Math.max(0, g.durability - GEAR_TUNING.wearPerShot * st.wearMult * (12 / WEAPON_BASES[g.baseId].magSize));
  if (g.durability <= 0) w.events.push({ type: 'text', x: p.x, y: p.y - 50, text: 'WEAPON BROKEN!', color: 0xff5a5a });
}

export function angleDiff(a: number, b: number): number {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return Math.abs(d);
}

export interface Swing { range: number; arc: number; damage: number; knockback: number; critBonus: number; lifesteal: number; stun: number; kind: 'weapon' | 'punch' | 'kick'; elem?: ElemStats } // elem: the elemental numbers the hit carries (a weapon's; fists have none)

import { gearOf, masteryDamage, practise } from './mastery';
import { spike } from './strain';

/** A melee swing, punch or kick: hits every enemy inside an arc in front of the player. */
export function meleeHit(w: World, p: Player, s: Swing): void {
  s = { ...s, damage: s.damage * bloodMelee(p), knockback: s.knockback * bloodKnockback(p) };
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
    const dealt = hurtEnemy(w, e, s.damage, p, s.critBonus, p, s.elem);
    if (dealt > 0 && s.kind === 'weapon' && p.weapon) { practise(w, p, p.weapon, e.dead); if (critLanded()) spike(w, p, p.weapon, 'insight'); }
    if (dealt > 0 && s.lifesteal > 0) { healPlayer(p, s.lifesteal); if (s.kind === 'weapon') spike(w, p, p.weapon, 'lifesteal'); }
    if (!def.boss && dealt > 0) {
      if (s.knockback > 0 && d > 1) { e.kx += (dx / d) * s.knockback; e.ky += (dy / d) * s.knockback; }
      if (s.stun > 0 && !e.dead) e.stunT = Math.max(e.stunT, s.stun);
    }
  }
}

/** The chance that this blade cuts a shot of this damage out of the air (see SWORD_CUT in src/data/balance.ts). */
export function cutChance(p: Player, g: Gear, st: EffectiveStats, shotDamage: number): number {
  const c = SWORD_CUT;
  if (g.durability <= 0 || !st.melee) return 0;
  if (shotDamage <= 0) return c.max;
  const strength = ((st.damage * levelDamageMult(p)) / shotDamage) * (1 + c.perRarity * g.rarity);
  const k = pow(strength, c.power);
  return Math.max(c.min, Math.min(c.max, k / (k + c.even)));
}

/** A blade in mid-swing can cut enemy shots out of the air: one roll for each. Each shot cut costs the blade durability. */
export function cutShots(w: World, p: Player, g: Gear, st: EffectiveStats): void {
  const rng = rngOf(w);
  for (const pr of w.projectiles) {
    if (pr.dead || pr.fromPlayer || pr.unblockable || g.durability <= 0) continue;
    const dx = pr.x - p.x, dy = pr.y - p.y, d = Math.hypot(dx, dy);
    if (d > st.reach + SWORD_CUT.reach + pr.radius) continue;
    if (d > 22 && angleDiff(Math.atan2(dy, dx), p.aim) > st.arc / 2 + Math.atan2(pr.radius, d)) continue;
    if (!rng.chance(cutChance(p, g, st, pr.damage))) continue;
    pr.dead = true; // (it simply ends: no burning ground, nothing sent back)
    g.durability = Math.max(0, g.durability - SWORD_CUT.wear * st.wearMult);
    w.events.push({ type: 'cut', x: pr.x, y: pr.y });
    if (g.durability <= 0) w.events.push({ type: 'text', x: p.x, y: p.y - 50, text: 'WEAPON BROKEN!', color: 0xff5a5a });
  }
}

export function fireShot(w: World, p: Player, g: Gear, st: EffectiveStats, mult: number, full = false): void {
  const rng = rngOf(w);
  const base = WEAPON_BASES[g.baseId];
  g.mag = Math.max(0, g.mag - (p.form ? shotCost(p, rng.next()) : 1));
  wearDown(w, p, g, st);
  const mx = p.x + Math.cos(p.aim) * 18, my = p.y + Math.sin(p.aim) * 18;
  const spread = st.spread + p.bloom;
  if (base.bloom) p.bloom = Math.min(base.bloom.max, p.bloom + base.bloom.perShot);
  const kind: Projectile['kind'] = base.explode ? 'shell' : base.charge ? 'beam' : 'bolt';
  const damage = st.damage * mult * levelDamageMult(p) * masteryDamage(p, g);
  const elem = weaponElements(g);
  // sky piercer: the shot flies through every enemy and every wall (so it never bounces)
  const shot = (a: number, speed: number, share: number, ox = 0, oy = 0) => spawnProjectile(w, {
    kind, look: base.shot, spin: !!base.explode || !!base.bounces, fromPlayer: true, ownerId: p.id, gearId: g.id, elem, x: mx + ox, y: my + oy,
    vx: Math.cos(a) * speed, vy: Math.sin(a) * speed,
    damage: damage * share, radius: st.bulletRadius, life: st.range, pierce: st.through > 0 ? 99 : st.pierce + bloodPierce(p), bounces: st.through > 0 ? 0 : st.bounces, through: st.through,
    knockback: st.knockback, explode: st.explodeRadius, charged: full, critBonus: st.critBonus, lifesteal: st.lifesteal,
  });
  const gap = TRAIT_TUNING.twinGap;
  for (let i = 0; i < st.pellets; i++) {
    const a = p.aim + rng.range(-spread, spread);
    const speed = st.bulletSpeed * (st.pellets > 1 ? rng.range(0.85, 1.1) : 1);
    shot(a, speed, 1);
    if (st.twin > 0) shot(a, speed, st.twin, -Math.sin(p.aim) * gap, Math.cos(p.aim) * gap); // double shot: a twin beside it
  }
  if (st.split > 0) for (const side of [-1, 1]) shot(p.aim + side * TRAIT_TUNING.splitAngle, st.bulletSpeed, st.split); // split shot: one more to each side
  w.events.push({ type: 'shot', x: mx, y: my, weapon: g.baseId });
}

/** Sky piercer on a melee weapon: every swing fires a small beam that flies through everything, walls too. */
export function swordBeam(w: World, p: Player, g: Gear, st: EffectiveStats, damage: number): void {
  const b = TRAIT_TUNING.beam, cx = Math.cos(p.aim), cy = Math.sin(p.aim);
  spawnProjectile(w, {
    kind: 'beam', look: b.look, spin: false, fromPlayer: true, ownerId: p.id, gearId: g.id, elem: weaponElements(g), x: p.x + cx * 18, y: p.y + cy * 18,
    vx: cx * b.speed, vy: cy * b.speed, damage: damage * st.through * bloodMelee(p), radius: b.radius, life: b.life, pierce: 99, through: 1, critBonus: st.critBonus,
  });
}

/** Safety net: during a guardian fight, a player whose ranged weapon has no spare qi gets a qi orb now and then. */
export function stepMercy(w: World, dt: number): void {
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
export function stepBossRoom(w: World, dt: number): void {
  const f = w.floor, br = f.bossRoom;
  if (!br || f.objectiveDone) return;
  if (f.bossAwake) { f.fightT += dt; return; }
  const first = w.players.find((p) => !p.dead && inBossRoom(f, p.x, p.y) && p.y < (br.ty + br.th - 1) * TILE);
  if (!first) return;
  f.bossAwake = true; f.fightT = 0;
  for (const i of f.gate) f.tiles[i] = T_SOLID; // tiles-ok: a guardian's doorway, on a floor of the tower (its corner is 0)
  f.gateClosed = true;
  // nobody gets left outside
  for (const p of w.players) if (!p.dead && p !== first && !inBossRoom(f, p.x, p.y)) { p.x = first.x; p.y = first.y; p.menu = null; }
  const boss = w.enemies.find((e) => e.bossRoom && ENEMIES[e.type].boss);
  for (const e of w.enemies) if (e.bossRoom) e.angry = true;
  w.events.push({ type: 'bossRoomEntered', boss: boss?.type ?? '' });
}

export function stepProjectiles(w: World, dt: number): void {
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
      if (pr.through) {
        // sky piercer: it flies on through the wall, weaker from its first wall on
        if (!pr.walled) { pr.walled = true; pr.damage *= pr.through; }
      } else if (pr.bounces > 0) {
        pr.bounces--;
        if (pr.fromPlayer) { const o = w.players.find((q) => q.id === pr.ownerId); if (o) spike(w, o, gearOf(o, pr.gearId), 'rebound'); }
        // work out which side we hit and flip that direction
        if (tileHeight(tileAtWorld(f, ox + pr.vx * dt, oy)) > 20) pr.vx = -pr.vx;
        if (tileHeight(tileAtWorld(f, ox, oy + pr.vy * dt)) > 20) pr.vy = -pr.vy;
        pr.x = ox; pr.y = oy;
      } else { endProjectile(w, pr, ox, oy); continue; }
    }
    if (pr.life <= 0) { endProjectile(w, pr, pr.x, pr.y); continue; }
    // (a cart of the roads is solid: a shot of theirs stops at it, unless whoever loosed it stands beside it. src/sim/carts.ts)
    if (!pr.fromPlayer && f.land) {
      const cart = w.enemies.find((e) => e.cart && !e.dead && dist(pr.x, pr.y, e.x, e.y - 6) < pr.radius + enemyRadius(e));
      const by = cart ? w.enemies.find((e) => e.id === pr.ownerId) : undefined;
      if (cart && !(by && dist(by.x, by.y, cart.x, cart.y) < enemyRadius(cart) + 60)) { endProjectile(w, pr, pr.x, pr.y); continue; }
    }

    if (pr.fromPlayer) {
      const owner = w.players.find((p) => p.id === pr.ownerId) ?? null;
      for (const e of w.enemies) {
        if (e.dead || pr.hit.includes(e.id)) continue;
        const def = ENEMIES[e.type];
        if (dist(pr.x, pr.y, e.x, e.y - 6) > pr.radius + enemyRadius(e) + 4) continue;
        if (tryCounter(w, e, owner, pr.charged)) { pr.dead = true; break; }
        if (e.spar && SPAR.turns?.(w, e)) { pr.dead = true; break; } // (a bout with one who is your match: he turns a shot aside, src/sim/schools.ts)
        if (pr.explode > 0) { endProjectile(w, pr, pr.x, pr.y); break; }
        const dealt = hurtEnemy(w, e, pr.damage, owner, pr.parried ? 0 : pr.critBonus, owner, pr.parried ? undefined : pr.elem);
        const from = owner && dealt > 0 ? gearOf(owner, pr.gearId) : undefined;
        if (from) { practise(w, owner!, from, e.dead); if (critLanded() && !pr.parried) spike(w, owner!, from, 'insight'); }
        if (owner && dealt > 0 && pr.lifesteal > 0 && !pr.parried) { healPlayer(owner, pr.lifesteal); spike(w, owner, from, 'lifesteal'); }
        if (pr.knockback > 0 && !def.boss) {
          const sp = Math.hypot(pr.vx, pr.vy) || 1;
          e.kx += (pr.vx / sp) * pr.knockback; e.ky += (pr.vy / sp) * pr.knockback;
        }
        pr.hit.push(e.id);
        if (pr.pierce > 0) { pr.pierce--; if (owner && !pr.parried) spike(w, owner, gearOf(owner, pr.gearId), 'piercing'); } else { pr.dead = true; break; }
      }
    } else {
      for (const p of w.players) {
        if (p.dead) continue;
        const d = dist(pr.x, pr.y, p.x, p.y);
        // (a shot of one who stands above you: a parry stops it, and only takes the edge off it. src/sim/spine.ts)
        const above = p.parryT > 0 && !pr.unblockable && d < PARRY.radius + pr.radius ? w.enemies.find((e) => e.id === pr.ownerId && !!RUNGS.above?.(w, e)) : undefined;
        if (above) { pr.dead = true; if (damagePlayer(w, p, pr.damage * SPINE.parry, false, above)) w.events.push({ type: 'text', x: p.x, y: p.y - 46, text: 'TOO STRONG TO TURN', color: 0xff6a5a }); break; }
        if (p.parryT > 0 && !pr.unblockable && d < PARRY.radius + pr.radius) {
          // parried: the shot is sent back where the player is aiming, faster and much harder
          const sp = Math.hypot(pr.vx, pr.vy) * PARRY.reflectSpeedMult;
          pr.fromPlayer = true; pr.ownerId = p.id; pr.parried = true; pr.homing = 0; pr.effect = ''; pr.explode = 0; // (a parried prism never splits)
          pr.vx = Math.cos(p.aim) * sp; pr.vy = Math.sin(p.aim) * sp;
          // only the first shot a press catches hits back like your weapon; the rest return what they carried
          pr.damage = p.parryCaught ? pr.damage : Math.max(pr.damage, hitPower(p)) * p.parryMult;
          pr.life = 1.2; pr.bounces = 0; pr.hit = [];
          parrySuccess(w, p, false);
          break;
        }
        if (d > pr.radius + PLAYER.radius) continue;
        if (damagePlayer(w, p, pr.damage, false, w.enemies.find((e) => e.id === pr.ownerId) ?? null)) {
          if (pr.effect === 'slow') p.slowT = Math.max(p.slowT, pr.effectTime || DEBUFFS.slowTime);
          if (pr.effect === 'weak') p.weakT = Math.max(p.weakT, pr.effectTime || DEBUFFS.weakTime);
          pr.dead = true; break;
        }
      }
    }
  }
}

export function endProjectile(w: World, pr: Projectile, x: number, y: number): void {
  pr.dead = true;
  if (pr.explode > 0 && pr.fromPlayer) {
    const owner = w.players.find((p) => p.id === pr.ownerId) ?? null;
    // a player's own lotus carries its crit bonus, life drain and weapon into the blast; a parried shot keeps none of them
    const shot = owner && !pr.parried ? { critBonus: pr.critBonus, lifesteal: pr.lifesteal, gear: gearOf(owner, pr.gearId) } : undefined;
    explodeAt(w, x, y, pr.explode, pr.damage, owner, shot);
  }
  // the spire's prism (src/sim/enemies.ts): an enemy shot that carries a burst splits into that many shards where it ends
  if (pr.explode > 0 && !pr.fromPlayer) {
    const c = LAND_KITS.arcane.prism, sp = Math.hypot(pr.vx, pr.vy) * c.shardSpeed, a0 = Math.atan2(pr.vy, pr.vx);
    for (let i = 0; i < pr.explode; i++) {
      const a = a0 + ((i + 0.5) / pr.explode) * Math.PI * 2;
      spawnProjectile(w, { look: pr.look, spin: pr.spin, ownerId: pr.ownerId, x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, damage: pr.damage * c.shardDamage, radius: 6, life: c.shardLife, effect: pr.effect, effectTime: pr.effectTime });
    }
    w.events.push({ type: 'sound', name: 'enemyFan' });
  }
  // the demon lands: a shot that misses keeps burning where it landed
  const burn = THEMES[w.floor.def.theme]?.twist?.burn;
  if (burn && pr.leave > 0 && !pr.fromPlayer) {
    w.zones.push({ id: newId(w), x, y, r: pr.leave, delay: 0, damage: 0, life: burn.time, tick: burn.tick * (pr.damage / 10), effect: '', effectTime: 0, look: 'pool', color: THEMES[w.floor.def.theme].color, dead: false });
  }
}

export function stepShockwaves(w: World, dt: number): void {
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
export function stepZones(w: World, dt: number): void {
  for (const z of w.zones) {
    const inside = (p: Player) => !p.dead && dist(z.x, z.y, p.x, p.y) < z.r + PLAYER.radius - 4;
    const debuff = (p: Player) => {
      if (w.cheats.god) return;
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
export function stepBeams(w: World, dt: number): void {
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
      if (dist(p.x, p.y, ox + cx * along, oy + cy * along) < b.width / 2 + PLAYER.radius - 3) damagePlayer(w, p, b.damage, false, owner);
    }
  }
}
