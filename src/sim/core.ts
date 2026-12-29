// Shared game-rule helpers: movement against the map, damage, kills, drops, cultivation.

import { ARMOR_TUNING } from '../data/armor';
import { BUFFS } from '../data/recipes';
import { AWAKENED } from '../data/blood';
import { RARITY_MAX } from '../data/rarities';
import { CLIMB } from '../data/economy';
import { landsHeard, noteClimb } from './climb';
import { towerOf } from './overworld';
import { deedWord } from './people';
import { meatDrop } from './farming';
import { bloodDamage, bloodHealing, bloodTaken, inForm } from './blood';
import { abilityMult, skillMult } from './sums';
import { elementEffects, elementHit, elementTaken, weaponElements, type ElemStats } from './elements';
import { dropBlood, formHit } from './forms';
import { BROKEN } from '../data/defeat';
import { CULTIVATION, DEATH, DEBUFFS, DROPS, GEM_DENOMS, KILL_REWARD, MOVE, PARRY, PLAYER, TILE, TOWN, TUNING, UNARMED, EARLY, earlyMult } from '../data/balance';
import { CHAMPION, ENEMIES, LEVEL_SCALING } from '../data/enemies';
import { SEGMENTS, THEMES } from '../data/floors';
import { effectiveStats, isArmor, itemValue, levelLuck, rarityCap, refreshMaxHp, rollArmor, rollGear, rollItem, wornStats } from './gear';
import { portalOf, tileAt, tileAtWorld, tileHeight } from './map';
import { practise } from './mastery';
import { spike } from './strain';
import { lessonEarned } from './smithing';
import { hitElements, wornHit } from './worn';
import { Rng } from './rng';
import { lootCap, lootLuck } from './testrules';
import { wikiKill, wikiMet } from './wiki';
import { T_BOSS, type Enemy, type Floor, type Gear, type Item, type Pickup, type Player, type Projectile, type ShopItem, type World } from './types';
import { pow } from './steady';

// One random stream per world. Kept outside the World object so the World stays plain data.
const rngs = new WeakMap<World, Rng>();
export function rngOf(w: World): Rng {
  let r = rngs.get(w);
  if (!r) { r = new Rng(w.seed); rngs.set(w, r); }
  return r;
}
export const newId = (w: World) => w.nextId++;

export const dist = (ax: number, ay: number, bx: number, by: number) => Math.hypot(ax - bx, ay - by);

/** Is a circle at (x,y) blocked by the map? z = how high the thing is off the ground. */
export function blocked(f: Floor, x: number, y: number, r: number, z = 0): boolean {
  const x0 = Math.floor((x - r) / TILE), x1 = Math.floor((x + r) / TILE);
  const y0 = Math.floor((y - r) / TILE), y1 = Math.floor((y + r) / TILE);
  for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
    if (tileHeight(tileAt(f, tx, ty)) <= z + 6) continue;
    // circle vs tile rectangle
    const cx = Math.max(tx * TILE, Math.min(x, (tx + 1) * TILE));
    const cy = Math.max(ty * TILE, Math.min(y, (ty + 1) * TILE));
    if ((x - cx) * (x - cx) + (y - cy) * (y - cy) < r * r) return true;
  }
  return false;
}

/**
 * Move with sliding along walls. Returns true if it moved at all.
 * A step that would end inside a wall is shortened until the body rests flush against it, and a body
 * walking straight at the very corner of a wall is eased sideways round it instead of stopping dead.
 */
export function moveBody(f: Floor, b: { x: number; y: number }, dx: number, dy: number, r: number): boolean {
  let moved = false;
  // If we are somehow already overlapping an obstacle, shrink to a point so we can always walk
  // back out instead of being frozen in place.
  if (blocked(f, b.x, b.y, r)) r = 1;
  const along = (ox: number, oy: number, d: number, other: number) => {
    if (d === 0) return;
    if (!blocked(f, b.x + ox * d, b.y + oy * d, r)) { b.x += ox * d; b.y += oy * d; moved = true; return; }
    // as far as it goes
    let lo = 0, hi = 1;
    for (let i = 0; i < 5; i++) { const m = (lo + hi) / 2; if (blocked(f, b.x + ox * d * m, b.y + oy * d * m, r)) hi = m; else lo = m; }
    if (lo * Math.abs(d) > 0.01) { b.x += ox * d * lo; b.y += oy * d * lo; moved = true; }
    // only a corner in the way, and not already steering sideways: slide round it
    if (other !== 0) return;
    const step = Math.min(Math.abs(d), 3);
    for (let n = 2; n <= MOVE.cornerNudge; n += 2) {
      for (const side of [1, -1]) {
        const px = b.x + oy * n * side, py = b.y + ox * n * side;
        if (blocked(f, px + ox * d, py + oy * d, r)) continue;
        const sx = oy * step * side, sy = ox * step * side;
        if (!blocked(f, b.x + sx, b.y + sy, r)) { b.x += sx; b.y += sy; moved = true; }
        return;
      }
    }
  };
  along(1, 0, dx, dy);
  along(0, 1, dy, dx);
  return moved;
}

/** Is there a wall (not just a low obstacle) between two points? */
export function wallBetween(f: Floor, ax: number, ay: number, bx: number, by: number): boolean {
  const n = Math.ceil(Math.hypot(bx - ax, by - ay) / 16);
  for (let i = 1; i < n; i++) if (tileHeight(tileAtWorld(f, ax + ((bx - ax) * i) / n, ay + ((by - ay) * i) / n)) > 20) return true;
  return false;
}

/** How big an enemy's body is (a sorcerer grows in its second form). */
export function enemyRadius(e: Enemy): number {
  const def = ENEMIES[e.type];
  return def.radius * (def.behavior === 'sorcerer' && e.phase === 2 ? def.ai.giantScale : 1) * (e.champion ? 1.2 : 1);
}

// ------------------------------------------------------------------ cultivation

export function xpToNext(level: number): number {
  return Math.round(CULTIVATION.xpBase * pow(CULTIVATION.xpGrowth, level - 1));
}
export function realmName(level: number): string {
  const c = CULTIVATION;
  const realm = Math.min(c.realms.length - 1, Math.floor((level - 1) / c.stagesPerRealm));
  const stage = level - realm * c.stagesPerRealm;
  return `${c.realms[realm]} ${stage}`;
}
/** Everything that multiplies a weapon's damage: an ABILITY's sum (src/sim/sums.ts). (The true form's boon is strain tolerance now: N76.) */
export function levelDamageMult(p: Player): number {
  return abilityMult(p);
}
/** Everything that multiplies a punch or a kick: a SKILL's sum (src/sim/sums.ts). A punch has no weapon to focus through: `focus` false. */
export function unarmedMult(p: Player, focus = true): number {
  return skillMult(p, focus);
}
/** What one full hit of whatever the player is holding is worth (used by parries). */
export function hitPower(p: Player): number {
  if (!p.weapon) return UNARMED.fists.damage * unarmedMult(p, false);
  const st = effectiveStats(p.weapon);
  return st.damage * st.pellets * levelDamageMult(p);
}

export function gainXp(w: World, p: Player, amount: number): void {
  p.xp += Math.round(amount);
  while (p.xp >= xpToNext(p.level)) {
    p.xp -= xpToNext(p.level);
    p.level++;
    refreshMaxHp(p);
    if (!p.dead) p.hp = p.maxHp; // a new level heals you fully
    w.events.push({ type: 'levelUp', x: p.x, y: p.y, level: p.level });
  }
}

// ------------------------------------------------------------------ hits

/** The player's parry caught something. */
export function parrySuccess(w: World, p: Player, melee: boolean): void {
  RUNE.caught?.(w, p, melee); // (a rune world: the Qi Shield's perfect catch. src/sim/shield.ts)
  // the chain grows once per press, however many shots that press caught
  if (!p.parryCaught) { p.parryCaught = true; p.parryNext = Math.min(PARRY.chainMax, p.parryMult + PARRY.chainStep); }
  p.parryChainT = PARRY.chainTime;
  // the next press has to wait until this one is over, and a moment more
  p.parryCd = Math.max(p.parryT, PARRY.chainCooldown);
  p.parryFlash = 0.3;
  p.invuln = Math.max(p.invuln, PARRY.successInvuln);
  w.run.parries++;
  w.events.push({ type: 'parry', x: p.x, y: p.y, melee });
}

/** What a player's own exploding shot carries into its blast (Fire Lotus): its crit bonus, its life drain and its weapon. */
export interface BlastShot { critBonus: number; lifesteal: number; gear?: Gear }

/**
 * A blast: hurts every enemy within r. `damage` already includes the attacker's level bonus.
 * `shot` comes only from a player's own exploding shot (outside review, 2026-12-20, bug 3): every enemy is hurt with its
 * crit bonus, and ONCE per blast that hurt anyone the weapon is practised and life drain heals (Fable's call: once a
 * blast, not once an enemy, so a blast weapon does not level or heal several times faster than the others).
 */
export function explodeAt(w: World, x: number, y: number, r: number, damage: number, by: Player | null, shot?: BlastShot): void {
  w.events.push({ type: 'explosion', x, y, r });
  let hurt = false, killed = false;
  for (const e of w.enemies) {
    if (e.dead) continue;
    const d = dist(x, y, e.x, e.y);
    if (d > r + enemyRadius(e)) continue;
    if (hurtEnemy(w, e, damage, by, shot?.critBonus ?? 0, by, shot?.gear ? weaponElements(shot.gear) : undefined) > 0) { hurt = true; if (e.dead) killed = true; }
    if (!ENEMIES[e.type].boss && d > 1) { e.kx += ((e.x - x) / d) * 120; e.ky += ((e.y - y) / d) * 120; }
  }
  if (!by || !shot || !hurt) return;
  if (shot.gear) practise(w, by, shot.gear, killed);
  if (shot.lifesteal > 0) { healPlayer(by, shot.lifesteal); spike(w, by, shot.gear, 'lifesteal'); }
}

export function nearestPlayer(w: World, x: number, y: number): Player | null {
  let best: Player | null = null, bd = Infinity;
  for (const p of w.players) {
    if (p.dead) continue;
    const d = dist(x, y, p.x, p.y);
    if (d < bd) { bd = d; best = p; }
  }
  return best;
}

export function spawnProjectile(w: World, o: Partial<Projectile> & { x: number; y: number; vx: number; vy: number; damage: number; look: string }): Projectile {
  const p: Projectile = {
    id: newId(w), kind: 'bolt', spin: false, fromPlayer: false, ownerId: -1, radius: 5, life: 1.6, pierce: 0, bounces: 0,
    charged: false, homing: 0, explode: 0, knockback: 0, critBonus: 0, lifesteal: 0, effect: '', effectTime: 0, leave: 0, unblockable: false, parried: false, hit: [], dead: false, ...o,
  };
  w.projectiles.push(p);
  return p;
}

/** The nearest spot to (x, y) that can be walked on: where it is, if that is open ground already. */
export function openGround(f: Floor, x: number, y: number): { x: number; y: number } {
  const tx = Math.floor(x / TILE), ty = Math.floor(y / TILE);
  if (tileHeight(tileAt(f, tx, ty)) === 0) return { x, y };
  for (let ring = 1; ring <= 6; ring++) {
    let best: { x: number; y: number } | null = null, bd = Infinity;
    for (let oy = -ring; oy <= ring; oy++) for (let ox = -ring; ox <= ring; ox++) {
      if (Math.max(Math.abs(ox), Math.abs(oy)) !== ring || tileHeight(tileAt(f, tx + ox, ty + oy)) !== 0) continue;
      const cx = (tx + ox + 0.5) * TILE, cy = (ty + oy + 0.5) * TILE, d = Math.hypot(cx - x, cy - y);
      if (d < bd) { bd = d; best = { x: cx, y: cy }; }
    }
    if (best) return best;
  }
  return { x, y };
}

export function spawnPickup(w: World, kind: Pickup['kind'], x: number, y: number, value: number, gear?: Gear, burst = 120): Pickup {
  const rng = rngOf(w);
  const a = rng.range(0, Math.PI * 2), s = rng.range(0.3, 1) * burst;
  ({ x, y } = openGround(w.floor, x, y));
  const p: Pickup = { id: newId(w), kind, x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, value, gear, age: 0, dead: false };
  w.pickups.push(p);
  return p;
}
/** Leave a weapon, a robe or a pair of boots on the ground. */
export function dropItem(w: World, x: number, y: number, it: Item, burst = 60): Pickup {
  if (!isArmor(it)) return spawnPickup(w, 'gear', x, y, 0, it, burst);
  const pk = spawnPickup(w, 'armor', x, y, 0, undefined, burst);
  pk.armor = it;
  return pk;
}

/** Drop gems worth `total`, as a handful of gem pickups. */
export function dropGems(w: World, x: number, y: number, total: number, burst = 120): void {
  total = Math.round(total);
  if (total <= 0) return;
  let pieces = 0;
  for (let i = GEM_DENOMS.length - 1; i >= 0 && total > 0; i--) {
    const v = GEM_DENOMS[i].value;
    while (total >= v && pieces < 9) { spawnPickup(w, 'gems', x, y, v, undefined, burst); total -= v; pieces++; }
  }
  if (total > 0) spawnPickup(w, 'gems', x, y, total, undefined, burst);
}

export function gemIdxForValue(value: number): number {
  let idx = 0;
  for (let i = 0; i < GEM_DENOMS.length; i++) if (GEM_DENOMS[i].value <= value) idx = i;
  return idx;
}

export function healPlayer(p: Player, amount: number): void {
  if (!p.dead) p.hp = Math.min(p.maxHp, p.hp + amount * bloodHealing(p));
}

/** hazard = slow damage from standing in something: it has its own timer and gives no moment of safety */
/** What you wear wears out: when you are hurt, and when you use its art. At 0 it is broken until mended. */
export function wearArmor(w: World, p: Player, slot: 'robe' | 'boots', amount: number): void {
  const a = p[slot];
  if (!a || a.durability <= 0 || amount <= 0) return;
  a.durability = Math.max(0, a.durability - amount);
  if (a.durability > 0) return;
  w.events.push({ type: 'text', x: p.x, y: p.y - 50, text: slot === 'robe' ? 'ROBE BROKEN!' : 'BOOTS BROKEN!', color: 0xff5a5a });
  refreshMaxHp(p);
}

/** This player dies, here and now, of whatever it was. */
export function killPlayer(w: World, p: Player): void {
  if (p.dead) return;
  p.hp = 0;
  p.dead = true;
  p.deathX = p.x; p.deathY = p.y;
  p.menu = null;
  w.events.push({ type: 'death', playerId: p.id });
  // what dying costs depends on the difficulty box: see resolveDeath in sim.ts
  if (w.players.every((q) => q.dead)) w.deathT = DEATH.delay;
}

let lastCrit = false;
/** Was the hit hurtEnemy just dealt a critical one? (Asked straight after it, by whoever swung: a passive may trigger on it.) */
export const critLanded = (): boolean => lastCrit;

/** `from`: the enemy whose attack this is, if one is known: the hit is of that enemy's elements, else of the land's (src/sim/worn.ts). */
export function damagePlayer(w: World, p: Player, amount: number, hazard = false, from: Enemy | null = null): boolean {
  if (p.dead || w.status !== 'playing') return false;
  if (hazard ? p.tickT > 0 || p.dashT > 0 : p.invuln > 0) return false;
  if (w.cheats.god) return false;
  // (a rune world: the Qi Shield and a Ward drink what they can of a blow. Drunk whole, it still landed: a shot is spent on it. src/sim/shield.ts)
  if (w.rune && !hazard) { amount = RUNE.guard?.(w, p, amount, from) ?? amount; if (amount <= 0) { p.invuln = Math.max(p.invuln, 0.1); return true; } }
  // (a bout on a school's mats: a blow is a touch, and nobody is hurt. src/sim/schools.ts)
  if (SPAR.on?.(w)) { if (hazard) p.tickT = PLAYER.hurtInvuln; else p.invuln = PLAYER.hurtInvuln; p.hurtT = 0.25; SPAR.you?.(w, p); return true; }
  // (THE SPINE: a blow from one of the world's people who stands above the party lands harder, from one below it lighter. src/sim/spine.ts)
  if (from) amount *= RUNGS.taken?.(w, p, from) ?? 1;
  // robes and boots: every point of armour takes 1% off the hit
  // ...and what they are made of resists the element its own overcomes, and is weak to the one that overcomes it
  const worn = wornHit(p, hitElements(w, from));
  amount = Math.max(1, Math.round(amount * (1 - wornStats(p).armor / 100) * worn.mult * (p.buffs.guard > 0 ? 1 - BUFFS.guard.amount : 1) * bloodTaken(p)));
  p.hp -= amount;
  if (p.menu?.kind === 'worldMap') p.menu = null; // (a hit takes the world map out of your hands: it hides the whole screen)
  if (inForm(p, 'undead')) p.hp = Math.max(1, p.hp); // the undead form cannot be brought below 1
  if (hazard) p.tickT = PLAYER.hurtInvuln; else p.invuln = PLAYER.hurtInvuln;
  p.hurtT = 0.25;
  w.events.push({ type: 'damage', x: p.x, y: p.y, amount, crit: false, toPlayer: true, el: worn.match ? worn.el : undefined, match: worn.match });
  if (p.hp <= 0) {
    // (whose blow it was, if one of the world's people: src/sim/defeat.ts)
    if (from && (from.party !== undefined || from.who !== undefined)) w.fellTo = { ...(from.party !== undefined ? { party: from.party } : {}), ...(from.who !== undefined ? { who: from.who } : {}) }; else delete w.fellTo;
    killPlayer(w, p);
  } else {
    // what you wear takes the blow too (the blow that kills you is paid for by the difficulty box instead)
    wearArmor(w, p, 'robe', ARMOR_TUNING.wearPerHit);
    wearArmor(w, p, 'boots', ARMOR_TUNING.wearPerHit);
  }
  return true;
}

export function enemyDamageMult(e: Enemy): number {
  return (1 + (e.level - 1) * LEVEL_SCALING.damagePerLevel) * earlyMult(e.level, EARLY.damage) * TUNING.enemyDamage * (e.champion ? CHAMPION.damage : 1) * e.mods.damage * (ENEMIES[e.type].boss ? TUNING.bossDamage : 1);
}

/**
 * A player's attack lands on an enemy: works out the critical hit, applies the damage, handles the kill.
 * baseDamage must already include the attacker's level bonus.
 * `killer` is who is owed the kill if it dies (who lit a burn, outside review bug 6); it is `by` unless given.
 * `elem` is the elemental numbers the hit carries, if any: a weapon's, or an art's (src/sim/elements.ts).
 */
export function hurtEnemy(w: World, e: Enemy, baseDamage: number, by: Player | null, critBonus = 0, killer: Player | null = by, elem?: ElemStats): number {
  if (e.dead) return 0;
  // (a bout on a school's mats: a blow is a touch, and nobody is hurt; nor is anyone of the court who stands too near, nor he in the moments after it is called. src/sim/schools.ts)
  if (e.spar || (e.who !== undefined && SPAR.on?.(w))) { if (by && e.spar) SPAR.touched?.(w, e); return 0; }
  if (e.cart && e.hp <= 0) return 0; // (a cart broken open: there is nothing more to break)
  // guardian room enemies cannot be picked off from the doorway: the fight starts when you step inside
  if (e.bossRoom && !w.floor.bossAwake) return 0;
  if (e.state === 'morph') return 0;
  if (by && !e.cart && e.who === undefined) wikiMet(w, e.type); // the wiki lists it from the first hit
  if (by && e.who !== undefined) MET.hit?.(w, e);
  // (one of a party of the roads, or its cart: a blow draws steel, and the meeting remembers it. src/sim/roads.ts)
  if (by && e.party !== undefined) MET.struck?.(w, e);
  if (by && w.cheats.kill) baseDamage = Math.max(baseDamage, e.hp);
  if (by && by.weakT > 0 && !w.cheats.kill) baseDamage *= DEBUFFS.weakMult;
  // (THE SPINE: a blow on one who stands above the party is worth a share of itself. BROKEN: the party's blows are lighter. src/sim/spine.ts, src/sim/broken.ts)
  if (by && !w.cheats.kill) baseDamage *= (RUNGS.dealt?.(w, e, by) ?? 1) * (by.frail ? BROKEN.damage : 1);
  if (by) baseDamage *= bloodDamage(by, w.floor.def.theme);
  if (by && by.buffs.might > 0) baseDamage *= 1 + BUFFS.might.amount; // a qi fruit
  if (e.stunT > 0) baseDamage *= PARRY.stunnedDamageTaken;
  // elements: what of the hit's elemental numbers gets past this enemy's resistances is added on top, and a sundered enemy takes more
  const eh = elem ? elementHit(e, elem) : null;
  baseDamage *= (1 + (eh?.add ?? 0)) * elementTaken(e);
  const crit = rngOf(w).chance(PLAYER.baseCritChance + critBonus + (by ? wornStats(by).crit : 0));
  lastCrit = crit;
  const amount = Math.max(1, Math.round(baseDamage * (crit ? PLAYER.critMult : 1)));
  e.hp -= amount;
  if (by) formHit(w, by, e, amount);
  e.hurtT = 0.12;
  e.angry = true;
  w.events.push({ type: 'damage', x: e.x, y: e.y - 30, amount, crit, toPlayer: false, el: eh?.el, match: eh?.match ?? 0 });
  if (e.hp <= 0) killEnemy(w, e, killer);
  else if (eh) elementEffects(w, e, by, amount, eh.through);
  return amount;
}

/** What the meetings on the roads are told of a body of theirs (src/sim/roads.ts, src/sim/carts.ts put their functions here: the core stands below them). */
/** (hooks a layer above fills: a bout on a school's mats, src/sim/schools.ts) */
export const SPAR: { on?: (w: World) => boolean; touched?: (w: World, e: Enemy) => void; you?: (w: World, p: Player) => void; turns?: (w: World, e: Enemy) => boolean } = {}; // (turns: he turns a shot aside)
/** What the spine says of a blow between the party and one of the world's people (src/sim/spine.ts fills these: the core stands below it). `sealed`: a floor's guardian room is cleared. */
/** What a rune world puts in the base game's way (the `rune-tower` branch: src/sim/runePlay.ts, shield.ts, fighter.ts, dojo.ts fill these; the core stands below them). */
export const RUNE: {
  input?: (w: World, p: Player, cmd: import('./types').InputCmd) => import('./types').InputCmd;
  guard?: (w: World, p: Player, amount: number, from: Enemy | null) => number;
  caught?: (w: World, p: Player, melee: boolean) => void;
  fight?: (w: World, e: Enemy, dt: number) => void;
  use?: (w: World, p: Player) => boolean;
  reach?: (w: World, p: Player) => boolean;
} = {};
export const RUNGS: { dealt?: (w: World, e: Enemy, by: Player) => number; taken?: (w: World, p: Player, from: Enemy) => number; above?: (w: World, e: Enemy) => boolean; sealed?: (w: World) => void } = {};
export const MET: { struck?: (w: World, e: Enemy) => void; fell?: (w: World, e: Enemy) => void; broke?: (w: World, e: Enemy) => void; hit?: (w: World, e: Enemy) => void; slain?: (w: World, e: Enemy) => void } = {}; // (hit, slain: one of a place's own people, src/sim/presence.ts)

export function killEnemy(w: World, e: Enemy, by: Player | null): void {
  // (a cart is no life: its lock breaks, and it stands there open. src/sim/carts.ts)
  if (e.cart) { if (!e.dead) MET.broke?.(w, e); e.hp = 0; return; }
  const rng = rngOf(w);
  const def = ENEMIES[e.type];
  e.dead = true;
  e.hp = 0;
  if (e.party !== undefined) MET.fell?.(w, e);
  // (one of a place's own people: a death of the world's, not a kill of the climb. Nothing drops, nothing is learned)
  if (e.who !== undefined) { MET.slain?.(w, e); w.events.push({ type: 'kill', x: e.x, y: e.y, enemy: e.type }); return; }
  w.run.kills++;
  wikiKill(w, e);
  w.events.push({ type: 'kill', x: e.x, y: e.y, enemy: e.type });

  if (by) {
    by.kills++;
    // battle momentum: a little health and a speed / attack-rate boost
    healPlayer(by, KILL_REWARD.heal);
    by.boostT = KILL_REWARD.boostTime;
    by.boostStacks = Math.min(KILL_REWARD.maxStacks, by.boostStacks + 1);
  }
  // cultivation: the whole party learns from every kill
  const big = e.champion ? CHAMPION : null;
  const xp = def.xp * (1 + (e.level - 1) * CULTIVATION.xpPerEnemyLevel) * (big ? big.xp : 1);
  // (something that has already risen from the dead once gives nothing the second time)
  if (!e.risen) for (const p of w.players) gainXp(w, p, xp);
  // the undead lands: the fallen sometimes get up again, once
  const revive = THEMES[w.floor.def.theme]?.twist?.revive;
  if (revive && !e.risen && !def.boss && !e.bossRoom && !e.champion && rng.chance(revive.chance)) w.floor.risers.push({ type: e.type, level: e.level, x: e.x, y: e.y, t: revive.delay, area: e.area });

  if (def.gems > 0 && !e.risen) {
    const bonus = by?.weapon ? effectiveStats(by.weapon).gemBonus : 0;
    if (by && bonus > 0) spike(w, by, by.weapon, 'fortune');
    dropGems(w, e.x, e.y, def.gems * (1 + (e.level - 1) * LEVEL_SCALING.gemsPerLevel) * (1 + bonus) * rng.range(0.7, 1.3) * (big ? big.gems : 1), def.boss || big ? 220 : 120);
  }
  meatDrop(w, e, rng); // (a beast of the wilds sometimes leaves meat: src/sim/farming.ts)
  // what can drop depends on how far up the climb this floor is
  const cap = lootCap(w, rarityCap(e.level));
  // (what is found in the wilds of the overworld is of no land's material)
  const land = w.loc.kind === 'overworld' ? null : w.floor.def.theme;
  const drop = (luck: number, burst = 60) => dropItem(w, e.x, e.y, rollItem(newId(w), rng, levelLuck(e.level, lootLuck(w, luck)), cap, land), burst);
  if (big) {
    // a champion always leaves something behind
    w.run.champions++;
    drop(big.luck);
    spawnPickup(w, 'health', e.x, e.y, DROPS.healthAmount, undefined, 160);
    w.events.push({ type: 'text', x: e.x, y: e.y - 60, text: 'CHAMPION SLAIN', color: 0xffd23e });
  } else if (e.risen) {
    // nothing
  } else if (!def.boss) {
    if (rng.chance(DROPS.qiChance)) spawnPickup(w, 'qi', e.x, e.y, 1);
    if (rng.chance(DROPS.healthChance)) spawnPickup(w, 'health', e.x, e.y, DROPS.healthAmount);
    if (rng.chance(DROPS.gearChance)) drop(1);
  } else {
    // a guardian leaves a (lucky) weapon behind; a land's ruler leaves more, and luckier
    // (on a floor you walked back down to, it is luckier and may be a tier better: the reward for the harder fight)
    const again = !!w.floor.again;
    const plain = (def.ruler ? DROPS.rulerLuck : DROPS.guardianLuck) * (again ? AWAKENED.luck : 1), luck = lootLuck(w, plain);
    dropItem(w, e.x, e.y, rollGear(newId(w), rng, levelLuck(e.level, luck), Math.min(RARITY_MAX, cap + (again ? AWAKENED.capBonus : 0)), w.floor.def.theme), 60);
    dropBlood(w, e);
    if (def.ruler) { for (let i = 0; i < DROPS.rulerExtraGear; i++) drop(plain, 110); dropItem(w, e.x, e.y, rollArmor(newId(w), rng, levelLuck(e.level, luck), cap, undefined, w.floor.def.theme), 110); }
    for (let i = 0; i < 3; i++) spawnPickup(w, 'health', e.x, e.y, DROPS.healthAmount, undefined, 200);
    if (def.lines?.death) w.events.push({ type: 'text', x: e.x, y: e.y - 50, text: def.lines.death, color: 0xffffff });
    // the warband fights on, faster, without its leader
    const swarmer = THEMES[w.floor.def.theme]?.swarmer;
    for (const o of w.enemies) if (o.type === swarmer && o.bossRoom && !o.dead) o.angry = true;
    w.projectiles = w.projectiles.filter((q) => q.fromPlayer);
    w.shockwaves.length = 0;
    w.zones.length = 0;
    w.beams.length = 0;
  }

  // The guardian room is cleared when everything that belongs to it is beaten: that opens the way up.
  if (e.bossRoom && !w.enemies.some((o) => o.bossRoom && !o.dead)) {
    completeObjective(w);
    for (const i of w.floor.gate) w.floor.tiles[i] = T_BOSS; // the doorway opens again // tiles-ok: a guardian's doorway, on a floor of the tower
    w.floor.gateClosed = false;
    w.events.push({ type: 'bossRoomCleared' });
    RUNGS.sealed?.(w); // (a floor of the Tower cleared: the life stands a rung higher. src/sim/spine.ts)
    if (w.floor.def.final && w.loc.kind === 'tower') {
      // D3: the segment's ruler is beaten: the way home is open at last
      if (w.loc.segment + 1 > w.run.segmentsCleared) lessonEarned(w); // (a land's last floor: a smith owes a lesson for it too)
      w.run.segmentsCleared = Math.max(w.run.segmentsCleared, w.loc.segment + 1);
      if (noteClimb(w.overworld, w.loc.segment)) deedWord(w.overworld, 'land', towerOf(w.overworld)); // (and the place nearest the Tower hears of it: word of the party, src/sim/people.ts)
      // (the world remembers it, for every life lived there: its markets follow. src/sim/climb.ts)
      w.events.push({ type: 'segmentCleared', segment: w.loc.segment });
    }
  }
}

export function completeObjective(w: World): void {
  if (w.floor.objectiveDone) return;
  w.floor.objectiveDone = true;
  const portal = portalOf(w.floor);
  if (portal) portal.open = true;
  w.events.push({ type: 'sound', name: 'portal' });
}

// ------------------------------------------------------------------ the shop's stock

/** How many floors of the climb lie below the party's furthest point: what the shop and the true form's echo are scaled to. */
export function climbLevel(w: World): number {
  let floors = 0;
  for (let i = 0; i < w.run.segmentsCleared && i < w.run.order.length; i++) floors += SEGMENTS[w.run.order[i]].floors.length;
  return floors + 1;
}

/** Q11 — re-roll what the shop of your home sells. Better stock once the news of a cleared land has reached it (src/sim/climb.ts). */
export function restockShop(w: World, rng: Rng = rngOf(w)): void {
  w.run.shop = rollStock(w, rng, landsHeard(w.overworld, w.overworld.settlements.find((s) => s.home)));
}
/**
 * A shop's shelves, filled: weapons, a robe and boots. `heard`: how many cleared lands of the Tower its place has
 * heard of. THE TOWER FEEDS THE MARKETS (Phase 2, piece 3; the owner, archive N129): with none, a shop sells up to
 * what the Tower's first floor drops; each land heard of is a tier more and a luckier shelf. (Until then a shop
 * followed the climb of the life that walked in.) `step`: this many steps luckier again (a city's: src/sim/shops.ts).
 */
export function rollStock(w: World, rng: Rng, heard: number, step = 0): ShopItem[] {
  const tiers = TOWN.shopTiers;
  const tier = tiers[Math.min(tiers.length - 1, Math.max(0, heard) + step)];
  const cap = Math.min(RARITY_MAX, CLIMB.shopCap + Math.max(0, heard));
  const out: ShopItem[] = [];
  const add = (item: Item) => out.push({ item, price: Math.round(itemValue(item) * TOWN.shopPriceMult) });
  for (let i = 0; i < tier.count; i++) add(rollGear(newId(w), rng, tier.luck, cap));
  add(rollArmor(newId(w), rng, tier.luck, cap, 'robe'));
  for (let i = 1; i < TOWN.shopArmor; i++) add(rollArmor(newId(w), rng, tier.luck, cap, 'boots'));
  return out;
}
