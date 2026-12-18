// Worlds and where you are in them: starting a life, the order of the lands, building a floor and
// filling it with enemies, going to the overworld, your house and the Heavenly Realm, ascending, being reborn.

import { DROPS, PARRY, PLAYER, POPULATION, TILE, type DifficultyId } from '../data/balance';
import { ENEMIES } from '../data/enemies';
import { HEAVEN_FLOOR, HOUSE_FLOOR, SEGMENTS, THEMES, TIME, TOWN_FLOOR, type FloorDef, type SegmentDef } from '../data/floors';
import { DEFAULT_LOOK, LOOK_SIZES } from '../data/looks';
import { GEAR_TUNING } from '../data/weapons';
import { blocked, dist, dropItem, newId, restockShop, rngOf } from './core';
import { makeChampion, spawnEnemy } from './enemies';
import { echoOf, gearName, isArmor, itemName, makeGear, refreshMaxHp, wear } from './gear';

import { buildFloor, randomOpenSpot } from './map';
import { Rng } from './rng';
import { lifeValue, trueForm } from './trueform';
import { type Item, type Location, type Player, type PlayerLook, type Run, type RunRecord, type World } from './types';

export const STEP = 1 / 60;

// ---------------------------------------------------------------- starting and travelling

/** Q1 — every world climbs the five lands in its own order, decided by the world's seed. */
export function landOrder(seed: number): number[] {
  const rng = new Rng(((seed ^ 0x2f6e2b1) >>> 0) || 1);
  const order = SEGMENTS.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) { const k = rng.int(0, i); [order[i], order[k]] = [order[k], order[i]]; }
  return order;
}

export function newRun(seed: number, difficulty: DifficultyId, boon = 0, incarnation = 1): Run {
  return {
    seed, order: landOrder(seed), incarnation, boon, imprinted: false, house: [], champions: 0, chests: 0,
    difficulty, segmentsCleared: 0, year: TIME.startYear, storage: [], shop: [], ascended: false,
    kills: 0, deaths: 0, seconds: 0, refines: 0, breakthroughs: 0, parries: 0, gemsEarned: 0,
  };
}

/** An empty world with no floor yet. Used by createWorld and by loading a save. */
export function blankWorld(seed: number, difficulty: DifficultyId, records: RunRecord[], vault: Item[] = []): World {
  return {
    seed, time: 0, nextId: 1, loc: { kind: 'town' }, floor: null as never, run: newRun(seed, difficulty), records, vault,
    players: [], enemies: [], allies: [], cheats: { god: false, kill: false }, projectiles: [], pickups: [], shockwaves: [], zones: [], beams: [],
    events: [], status: 'playing', deathT: 0, endT: 0,
  };
}

export interface NewWorld { records?: RunRecord[]; vault?: Item[]; playerCount?: number; look?: PlayerLook }

/**
 * A brand new life: one cultivator per player, standing in the overworld.
 * If earlier lives ascended, the true form they built gives this one its boon (D50).
 */
export function createWorld(seed: number, difficulty: DifficultyId = 'normal', o: NewWorld = {}): World {
  const w = blankWorld(seed, difficulty, o.records ?? [], o.vault ?? []);
  beginLife(w, seed, difficulty, o.playerCount ?? 1, o.look ? [o.look] : []);
  return w;
}

/** Start a life in world `seed`: fresh run, fresh cultivators, the true form's boon applied. */
export function beginLife(w: World, seed: number, difficulty: DifficultyId, playerCount: number, looks: PlayerLook[]): void {
  const tf = trueForm(w.records);
  w.run = newRun(seed, difficulty, tf.boon, tf.lives + 1);
  w.players = [];
  for (let i = 0; i < playerCount; i++) {
    const p = makePlayer(w, i, looks[i]);
    p.gems += tf.startGems;
    w.players.push(p);
  }
  restockShop(w);
  enterTown(w);
}

export function makePlayer(w: World, id: number, look?: PlayerLook): Player {
  const p: Player = {
    id, x: 0, y: 0, aim: -Math.PI / 2, moving: false,
    dashT: 0, dashCd: 0, dashN: 1, dashX: 0, dashY: 0, parryT: 0, parryCd: 0, parryMult: PARRY.chainStart, parryChainT: 0, parryCaught: false, parryNext: PARRY.chainStart, parryFlash: 0, slowT: 0, weakT: 0, tickT: 0,
    weapon: makeGear(newId(w), PLAYER.startWeapon, 0), offhand: null, switchT: 0, burstLeft: 0, burstT: 0, charge: 0, bloom: 0,
    robe: null, boots: null, artCd: 0, look: cleanLook(look),
    reloadT: 0, drawing: false, fireCd: 0, kickCd: 0, swingT: 0,
    hp: PLAYER.maxHp, maxHp: PLAYER.maxHp, gems: PLAYER.startGems, level: 1, xp: 0, boon: w.run.boon,
    boostT: 0, boostStacks: 0, invuln: 0, hurtT: 0, dead: false, deathX: 0, deathY: 0, menu: null, kills: 0,
  };
  refreshMaxHp(p);
  p.hp = p.maxHp;
  return p;
}

/** A look with every part inside the lists in src/data/looks.ts. */
export function cleanLook(look?: Partial<PlayerLook> | null): PlayerLook {
  const out = { ...DEFAULT_LOOK };
  for (const k of Object.keys(out) as (keyof PlayerLook)[]) {
    const v = look?.[k];
    if (typeof v === 'number' && Number.isInteger(v) && v >= 0 && v < LOOK_SIZES[k]) out[k] = v;
  }
  return out;
}

/** Every floor of a world is laid out from the world's seed, so it is the same each time you come back to it. */
export function floorSeed(seed: number, loc: Location): number {
  const a = loc.kind === 'tower' ? (loc.segment + 1) * 0x9e3779b1 + (loc.floor + 1) * 0x85ebca6b : loc.kind === 'town' ? 0x51ed270b : loc.kind === 'house' ? 0x40053e11 : 0x7ea7beef;
  return ((seed ^ a) >>> 0) || 1;
}

/** The land that stands at step `pos` of this world's climb. */
export function segmentAt(run: Run, pos: number): SegmentDef {
  return SEGMENTS[run.order[Math.max(0, Math.min(run.order.length - 1, pos))]];
}
/** Enemies get stronger with every floor climbed, whichever land it is: the level is how many floors up you are. */
export function floorLevel(run: Run, pos: number, floor: number): number {
  let n = floor + 1;
  for (let i = 0; i < pos; i++) n += segmentAt(run, i).floors.length;
  return n;
}
export function totalFloors(run: Run): number {
  return run.order.reduce((n, _, i) => n + segmentAt(run, i).floors.length, 0);
}

export function floorDefAt(w: World, loc: Location): FloorDef {
  if (loc.kind === 'town') return TOWN_FLOOR;
  if (loc.kind === 'house') return HOUSE_FLOOR;
  if (loc.kind === 'heaven') return HEAVEN_FLOOR;
  const level = floorLevel(w.run, loc.segment, loc.floor);
  return { ...segmentAt(w.run, loc.segment).floors[loc.floor], level, bossLevel: level };
}

/** Something a death left lying on this floor (Hard), so a loaded save can put it back. */
export interface FloorDrop { x: number; y: number; item: Item }

/** Build the floor at `loc` and put the party at its start. */
export function loadFloor(w: World, loc: Location, drops: FloorDrop[] = []): void {
  const def = floorDefAt(w, loc);
  const rng = new Rng(floorSeed(w.run.seed, loc));
  w.loc = loc;
  w.floor = buildFloor(def, rng, { next: () => newId(w) }, loc.kind === 'house' ? w.run.house : []);
  w.enemies = []; w.allies = []; w.projectiles = []; w.pickups = []; w.shockwaves = []; w.zones = []; w.beams = [];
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
    const pk = dropItem(w, d.x, d.y, d.item, 0);
    pk.vx = 0; pk.vy = 0; pk.keep = true;
  }
  w.events.push({ type: 'floor' });
  w.events.push({ type: 'save' });
}

/** Forget everything short-lived about a player (when arriving somewhere, or coming back from a death). */
export function clearMoment(p: Player): void {
  p.menu = null; p.dashT = 0; p.parryT = 0; p.parryMult = p.parryNext = PARRY.chainStart; p.parryChainT = 0; p.parryCaught = false; p.slowT = 0; p.weakT = 0; p.charge = 0; p.bloom = 0; p.burstLeft = 0;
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

/** D10 — into your house, and back out to its front door. */
export function enterHouse(w: World): void {
  loadFloor(w, { kind: 'house' });
}
export function leaveHouse(w: World): void {
  enterTown(w);
  const home = w.floor.props.find((q) => q.kind === 'home');
  if (home) w.players.forEach((p, i) => { p.x = home.x + (i - (w.players.length - 1) / 2) * 40; p.y = home.y + TILE; });
}

export function allSegmentsCleared(w: World): boolean {
  return w.run.segmentsCleared >= w.run.order.length;
}

export function makeRecord(w: World, outcome: RunRecord['outcome']): RunRecord {
  const p = w.players[0], run = w.run;
  const r: RunRecord = {
    outcome, difficulty: run.difficulty, seed: run.seed, level: p.level, kills: run.kills, deaths: run.deaths, seconds: Math.round(run.seconds),
    segmentsCleared: run.segmentsCleared, year: run.year, weapon: gearName(p.weapon), where: w.floor.def.title, at: null,
    value: 0, champions: run.champions, chests: run.chests, breakthroughs: run.breakthroughs, lands: run.order.map((i) => SEGMENTS[i].id), imprint: null,
  };
  r.value = lifeValue(r);
  return r;
}

/** D59, D47 — ascension. The finished incarnation is recorded (with its difficulty and its worth) and you arrive in the Heavenly Realm. */
export function ascend(w: World): void {
  if (!allSegmentsCleared(w) || w.run.ascended) return;
  w.run.ascended = true;
  w.records.push(makeRecord(w, 'ascended'));
  loadFloor(w, { kind: 'heaven' });
  w.events.push({ type: 'ascended' });
}

/** D48 — from the Heavenly Realm, back down into the world you left (and up again). Nothing is recorded twice. */
export function revisit(w: World): void {
  if (w.loc.kind !== 'heaven' || !w.run.ascended) return;
  enterTown(w);
}
export function toHeaven(w: World): void {
  if (!w.run.ascended) return;
  loadFloor(w, { kind: 'heaven' });
}

/**
 * D48, D50 — a new incarnation: a new world (the same lands in a new order), a new mortal body.
 * You must clear it and ascend again. The true form's boon makes you stronger than your first time,
 * and you may bring an echo of one thing the true form holds.
 */
export function rebirth(w: World, difficulty: DifficultyId, echo = -1): void {
  const looks = w.players.map((p) => p.look);
  let seed = rngOf(w).int(1, 0x7ffffffe);
  if (seed === w.run.seed) seed++;
  beginLife(w, seed, difficulty, w.players.length, looks);
  const it = w.vault[echo];
  if (it) {
    const p = w.players[0], copy = echoOf(it, newId(w));
    if (isArmor(copy)) wear(p, copy); else p.offhand = copy;
  }
  w.events.push({ type: 'save' });
}

/** D51 — copy one thing you carry (or have stored) to the true form. Once per life that ascended. */
export function imprint(w: World, p: Player, from: 'weapon' | 'offhand' | 'robe' | 'boots' | 'storage', index: number): boolean {
  if (!w.run.ascended || w.run.imprinted) return false;
  const it: Item | null | undefined = from === 'storage' ? w.run.storage[index] : p[from];
  if (!it) return false;
  const copy = JSON.parse(JSON.stringify(it)) as Item;
  copy.id = newId(w);
  copy.durability = GEAR_TUNING.maxDurability;
  w.vault.push(copy);
  w.run.imprinted = true;
  for (let i = w.records.length - 1; i >= 0; i--) if (w.records[i].seed === w.run.seed && w.records[i].outcome === 'ascended') { w.records[i].imprint = itemName(it); break; }
  w.events.push({ type: 'imprint', name: itemName(it) });
  w.events.push({ type: 'save' });
  return true;
}

/** Place every enemy the floor will ever have. Nothing respawns. */
export function populate(w: World, rng: Rng): void {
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
        const e = place(type, s.x, s.y, i, n, 46, level + (rng.chance(POPULATION.eliteChance) ? 1 : 0));
        // the first packs that find a place are led by a champion: a mini boss
        if (i === 0 && centers.length <= (def.champions ?? 0)) makeChampion(e);
      }
      break;
    }
  }
}
