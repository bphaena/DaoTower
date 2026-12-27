// Worlds and where you are in them: starting a life, the order of the lands, building a floor and
// filling it with enemies, going to the overworld, your house and the Heavenly Realm, ascending, being reborn.

import { DROPS, PARRY, PLAYER, TILE, type DifficultyId } from '../data/balance';
import { HEAVEN_FLOOR, HOUSE_FLOOR, SEGMENTS, TIME, type FloorDef, type SegmentDef } from '../data/floors';
import { DEFAULT_LOOK, LOOK_SIZES } from '../data/looks';
import { GEAR_TUNING } from '../data/weapons';
import { TEST_FLOOR } from '../data/testroom';
import { populateFloor } from './areas';
import { blocked, newId, openGround, restockShop, rngOf } from './core';
import { echoOf, gearName, isArmor, itemName, makeGear, refreshMaxHp, wear } from './gear';
import { groveSeed } from './grove';
import { hideoutSeed } from './hideout';
import { trialSeed } from './trials';
import { noCheats } from './testrules';
import { freshBinds } from './binds';
import { restStrain, restedStrain } from './strain';
import { type Pack } from './inventory';

import { buildFloor } from './map';
import { buildPlace, placeDef, placeSeed } from './nodes';
import { buildRoad, noteRoad, populateRoad, roadDef } from './roads';
import { leaveSiege } from './siege';
import { wantedLine } from './wanted';
import { Rng } from './rng';
import { lifeValue, trueForm } from './trueform';
import { lessonEarned } from './smithing';
import { dateOf } from './clock';
import { openOverworld } from './worlds';
import { settlementAt, towerOf } from './overworld';
import { stockPlace } from './shops';
import { layDrop, stashDrops, takeLeft } from './left';
import { CONTINENT } from '../data/continent';
import { arrivalSpot, blankLand, enterLand, landMode, layWindow, locAt, noteLand } from './window';
import { hereFloor } from './here';
import { noteFloor, recallFloor } from './refill';
import { noteWild, populateWild } from './wild';
import { T_FLOOR, type PropKind, type FloorDrop, type Item, type Kept, type Location, type Player, type ShelvedWorld, type PlayerLook, type Run, type RunRecord, type World } from './types';
import { wikiFloor, wikiWorld } from './wiki';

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
    seed, order: landOrder(seed), incarnation, boon, imprinted: false, house: [], champions: 0, chests: 0, areas: 0, gathered: 0, reach: null,
    difficulty, segmentsCleared: 0, year: TIME.startYear, storage: [], shop: [], ascended: false,
    kills: 0, deaths: 0, seconds: 0, refines: 0, breakthroughs: 0, parries: 0, gemsEarned: 0,
  };
}

/** An empty world with no floor yet. Used by createWorld and by loading a save. */
export function blankWorld(seed: number, difficulty: DifficultyId, records: RunRecord[], vault: Item[] = [], kept: Kept = { smith: [] }, worlds: ShelvedWorld[] = [], worldSeed = seed): World { // worldSeed: the world lived in, when the fights' dice have a seed of their own (a loaded save)
  const w: World = {
    seed, time: 0, nextId: 1, loc: { kind: 'overworld', nodeId: 0 }, floor: null as never, run: newRun(seed, difficulty), records, vault, kept,
    overworld: null as never, shelf: worlds, // (the world's lasting state is taken off the shelf, or made, just below)
    players: [], enemies: [], allies: [], cheats: noCheats(), projectiles: [], pickups: [], shockwaves: [], zones: [], beams: [],
    events: [], status: 'playing', deathT: 0, endT: 0,
  };
  openOverworld(w, worldSeed);
  return w;
}

export interface NewWorld { records?: RunRecord[]; vault?: Item[]; kept?: Kept; worlds?: ShelvedWorld[]; playerCount?: number; look?: PlayerLook } // worlds: the lasting state of every world this save has known (src/sim/clock.ts)

/**
 * A brand new life: one cultivator per player, standing in the overworld.
 * If earlier lives ascended, the true form they built gives this one its boon (D50).
 */
export function createWorld(seed: number, difficulty: DifficultyId = 'normal', o: NewWorld = {}): World {
  const w = blankWorld(seed, difficulty, o.records ?? [], o.vault ?? [], o.kept ?? { smith: [] }, o.worlds ?? []);
  beginLife(w, seed, difficulty, o.playerCount ?? 1, o.look ? [o.look] : []);
  return w;
}

/** Start a life in world `seed`: fresh run, fresh cultivators, the true form's boon applied. */
export function beginLife(w: World, seed: number, difficulty: DifficultyId, playerCount: number, looks: PlayerLook[]): void {
  const tf = trueForm(w.records);
  w.run = newRun(seed, difficulty, tf.boon, tf.lives + 1);
  // the world this life is lived in: as the last life in it left it, or new (a world keeps its history across lives)
  w.run.year = dateOf(openOverworld(w, seed).day).year;
  w.run.made = w.overworld.made;
  w.players = [];
  for (let i = 0; i < playerCount; i++) {
    const p = makePlayer(w, i, looks[i]);
    p.gems += tf.startGems;
    w.players.push(p);
  }
  restockShop(w);
  enterHome(w);
}

export function makePlayer(w: World, id: number, look?: PlayerLook): Player {
  const p: Player = {
    id, x: 0, y: 0, aim: -Math.PI / 2, moving: false,
    dashT: 0, dashCd: 0, dashN: 1, dashX: 0, dashY: 0, parryT: 0, parryCd: 0, parryMult: PARRY.chainStart, parryChainT: 0, parryCaught: false, parryNext: PARRY.chainStart, parryFlash: 0, slowT: 0, weakT: 0, tickT: 0,
    weapon: makeGear(newId(w), PLAYER.startWeapon, 0), offhand: null, switchT: 0, burstLeft: 0, burstT: 0, charge: 0, bloom: 0,
    robe: null, boots: null, artCd: 0, look: cleanLook(look),
    reloadT: 0, drawing: false, fireCd: 0, kickCd: 0, prof: {}, machines: [], offer: null, heat: {}, leans: {}, fed: {}, parts: [], purity: {}, lessons: 0, spares: [], holdE: null, skillRest: {}, practice: {}, binds: freshBinds(), flurryT: 0, fireHeld: false, swingBuf: 0, rootT: 0, ...restedStrain(), swingT: 0, riposteT: 0,
    hp: PLAYER.maxHp, maxHp: PLAYER.maxHp, gems: PLAYER.startGems, level: 1, xp: 0, boon: w.run.boon,
    boostT: 0, boostStacks: 0, invuln: 0, hurtT: 0, dead: false, deathX: 0, deathY: 0, menu: null, kills: 0, pack: {}, blood: {}, blood2: {}, form: null, bloodAsk: null, formT: 0, formCd: 0, webT: 0, belt: [null, null, null], beltCd: 0, buffs: { might: 0, swift: 0, guard: 0 },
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
  const a = loc.kind === 'tower' ? (loc.segment + 1) * 0x9e3779b1 + (loc.floor + 1) * 0x85ebca6b : loc.kind === 'road' ? 0x7b1c3d5f + Math.min(loc.from, loc.to) * 0x27d4eb2f + Math.max(loc.from, loc.to) * 0x165667b1 : loc.kind === 'house' ? 0x40053e11 : 0x7ea7beef;
  return loc.kind === 'overworld' ? placeSeed(seed, loc.nodeId) : ((seed ^ a) >>> 0) || 1;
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
  if (loc.kind === 'overworld') return placeDef(w.overworld, loc.nodeId);
  if (loc.kind === 'land') return placeDef(w.overworld, loc.near); // (never built from: the land's map has words of its own, src/sim/window.ts)
  if (loc.kind === 'road') return roadDef(w.overworld, loc);
  if (loc.kind === 'house') return HOUSE_FLOOR;
  if (loc.kind === 'heaven') return HEAVEN_FLOOR;
  if (loc.kind === 'test') return TEST_FLOOR;
  const level = floorLevel(w.run, loc.segment, loc.floor);
  const def = segmentAt(w.run, loc.segment).floors[loc.floor];
  return { ...def, level, bossLevel: level, hideout: hideoutSeed(w.run.seed, loc, def), trial: trialSeed(w.run.seed, loc, def), grove: groveSeed(w.run.seed, loc, def) };
}

/** Something a death left lying on this floor (Hard), so a loaded save can put it back. */
export type { FloorDrop } from './types';

/** Build the floor at `loc` and put the party at its start. */
export function loadFloor(w: World, loc: Location, drops: FloorDrop[] = [], at?: { x: number; y: number }): void {
  // ON THE LAND (the continuous world: src/sim/window.ts) a place is not a map of its own: the party is set down on the
  // land where the place lies (or at the spot `at`, from a save), and the map is laid round it. Without the land, a
  // spot between the places is the square of the nearest.
  const land = landMode(w) && (loc.kind === 'overworld' || loc.kind === 'land');
  if (loc.kind === 'land' && !land) loc = { kind: 'overworld', nodeId: w.overworld.nodes[loc.near] ? loc.near : w.overworld.home };
  // the floor being left: what a death dropped there stays where it lies, written down with the life (src/sim/left.ts)
  // and, of a floor of the tower, what was taken from it and who was beaten on it (noteTaken, src/sim/refill.ts)
  // (and of a road's map: what happened in the meeting, written back to the party met: src/sim/roads.ts)
  // (and of a battle at a gate: walking out of it leaves it to the weights. A place made again under the party's feet
  // while it is fought keeps both sides where they stand: src/sim/siege.ts)
  const fought = w.battle && loc.kind === 'overworld' && loc.nodeId === w.battle.node ? { e: w.enemies, a: w.allies } : null;
  if (w.floor) { if (!fought) leaveSiege(w); noteRoad(w); noteTaken(w); noteFloor(w); noteWild(w); noteLand(w); stashDrops(w); }
  const def = floorDefAt(w, loc);
  const rng = new Rng(floorSeed(w.run.seed, loc));
  // how far this climb has got: a floor below that has been cleared before (owner, 2026-12-18: a way back down)
  let again = false, taken: Taken | undefined;
  if (loc.kind === 'tower') {
    const r = w.run.reach;
    if (!r || r.segment !== loc.segment) w.run.reach = { segment: loc.segment, floor: loc.floor };
    else if (loc.floor > r.floor) { r.floor = loc.floor; delete r.taken; lessonEarned(w); } // (a floor higher than ever in this land: the one below is cleared, and a smith owes a lesson for it)
    else { again = loc.floor < r.floor; if (!again) taken = r.taken; } // (the floor you had reached, come back to: what you took from it is still taken)
  }
  // (in the overworld the climb is remembered: you can walk out of a land part way and come back to the floor you had
  // reached (leaveTower). A land that is finished forgets it: landDone.)
  // (on the land: where the party will stand decides which place it is in, if any)
  const spot = !land ? null : at ?? arrivalSpot(w, loc.kind === 'overworld' ? loc.nodeId : (loc as { near: number }).near);
  if (land) loc = locAt(w, spot!.x, spot!.y);
  w.loc = loc;
  // (a place of the overworld is drawn from the world's lasting state: src/sim/nodes.ts. Nothing lasting is kept on it)
  w.floor = land ? blankLand(w, loc as Extract<Location, { kind: 'overworld' | 'land' }>, spot!) : loc.kind === 'overworld' ? buildPlace(w.overworld, loc.nodeId, rng, { next: () => newId(w) }) : loc.kind === 'road' ? buildRoad(w.overworld, loc, rng, { next: () => newId(w) }) : buildFloor(def, rng, { next: () => newId(w) }, loc.kind === 'house' ? w.run.house : []);
  w.enemies = fought ? fought.e : []; w.allies = fought ? fought.a : []; w.projectiles = []; w.pickups = []; w.shockwaves = []; w.zones = []; w.beams = [];
  w.deathT = 0;
  const f = w.floor;
  w.players.forEach((p, i) => {
    p.x = f.spawn.x + (i - (w.players.length - 1) / 2) * 40; p.y = f.spawn.y;
    clearMoment(p);
  });
  // (the land's map is laid round where they stand, with every place it touches, its beasts, and what a death left there)
  if (land) {
    layWindow(w, f, Math.floor(spot!.x / (TILE * CONTINENT.chunk)), Math.floor(spot!.y / (TILE * CONTINENT.chunk)));
    enterLand(w);
    // (a saved spot where something stands now, the land having been made a little differently since: the nearest open ground)
    for (const p of w.players) if (blocked(f, p.x, p.y, PLAYER.radius)) { const g = openGround(f, p.x, p.y); p.x = g.x; p.y = g.y; }
  }
  f.mercyT = DROPS.mercyQiEvery;
  // a floor you come back down to: its guardian, its enemies (stronger: AWAKENED in src/data/blood.ts) and its
  // things to gather are back; its chests were emptied the first time
  f.again = again;
  f.dealt = taken?.rooms;
  if (def.kind === 'fight') { populateFloor(w, rng); recallFloor(w); }
  else f.objectiveDone = true;
  populateRoad(w); // (a road's map: the people of the party met there, in truce: src/sim/roads.ts)
  populateWild(w, rng); // (a wild place of the overworld: its beasts, and the bandits of its camp: src/sim/wild.ts)
  if (again || taken) {
    for (const q of f.props) if (q.kind === 'chest' && (again || taken!.chests.includes(spotOf(q)))) { q.open = true; q.locked = false; }
    // its vault was emptied the first time too: it stands open and cleared, with no XP, no count and no event (outside
    // review, 2026-12-20, bug 8), the way a puzzle room does here (trials.ts). Its champion then carries no key.
    for (const a of f.areas) if (a.activity === 'vault' && (again || taken!.rooms.includes(a.id))) {
      a.doorOpen = true; a.state = 'cleared';
      for (const i of a.door) f.tiles[i] = T_FLOOR; // tiles-ok: a vault's door, on a floor of the tower
    }
  }
  // (on the land what a death left is laid with the map, wherever it lies on it: src/sim/left.ts)
  for (const d0 of [...drops, ...(w.test || land ? [] : takeLeft(w, loc))]) {
    // (what fell on a road lies where you walk into the place you left: a road's map is never the same twice)
    layDrop(w, d0.x < 0 ? { ...d0, x: f.spawn.x, y: f.spawn.y + 30 } : d0);
  }
  wikiFloor(w); // the wiki: this land and this floor are known from now on
  wikiWorld(w); // ...and, in the overworld, this kind of ground and the kinds of thing that stand on it
  if (loc.kind === 'overworld') stockPlace(w); // (a town's or a city's shop fills its shelves for the season: src/sim/shops.ts)
  w.events.push({ type: 'floor' });
  w.events.push({ type: 'save' });
}

/** Forget everything short-lived about a player (when arriving somewhere, or coming back from a death). */
export function clearMoment(p: Player): void {
  p.menu = null; p.dashT = 0; p.parryT = 0; p.parryMult = p.parryNext = PARRY.chainStart; p.parryChainT = 0; p.parryCaught = false; p.slowT = 0; p.weakT = 0; p.charge = 0; p.bloom = 0; p.burstLeft = 0;
  p.reloadT = 0; p.drawing = false; p.parryCd = Math.min(p.parryCd, 0); p.swingT = 0; p.riposteT = 0; p.rootT = 0; p.swingBuf = 0; p.flurryT = 0; restStrain(p);
}

/**
 * Into a place of the overworld (Phase 1, piece 4): the party stands where you arrive there (a settlement's square),
 * or, with `at`, before the first thing of that kind (the waystone you stepped through, the gate you came out of).
 * A place that is not on the map leads home.
 */
export function enterPlace(w: World, nodeId: number, at?: PropKind, to?: number): void {
  loadFloor(w, { kind: 'overworld', nodeId: w.overworld.nodes[nodeId] ? nodeId : w.overworld.home });
  if (at) standAt(w, at, to);
  // a price on your head is said as you arrive where it is kept (the owner's rule C: told in the world; src/sim/wanted.ts)
  const said = w.loc.kind === 'overworld' ? wantedLine(w.overworld, settlementAt(w.overworld, w.loc.nodeId), true) : null;
  if (said) w.events.push({ type: 'notice', text: said, color: 0xff6a5a });
}
/**
 * Stand the party just below the first thing of this kind on the floor (if there is one), and inside the floor's
 * edge whichever wall the thing is in. `to`: the road's gate that leads to that place (the gate you came in by).
 */
export function standAt(w: World, kind: PropKind, to?: number): void {
  // (the place's own map: on the land its corner lies where the place lies)
  const f = hereFloor(w), q = f.props.find((x) => x.kind === kind && (to === undefined || x.to === to));
  if (!q) return;
  const X = f.ox * TILE, Y = f.oy * TILE;
  const side = q.x < X + TILE || q.x > X + (f.w - 1) * TILE; // (in the west or east edge: stand beside it, not below it)
  const lo = TILE * 1.5, x = Math.max(X + lo, Math.min(X + (f.w - 1.5) * TILE, q.x)), y = Math.max(Y + lo, Math.min(Y + (f.h - 1.5) * TILE, side ? q.y : q.y + TILE));
  w.players.forEach((p, i) => { p.x = Math.max(X + lo, Math.min(X + (f.w - 1.5) * TILE, x + (i - (w.players.length - 1) / 2) * 40)); p.y = y; });
}
/** D8 — back to your home in the overworld. (D25's year for each land cleared is gone: "let the clock alone move time", owner, archive N114. The clock is src/sim/clock.ts.) */
export function enterHome(w: World): void {
  enterPlace(w, w.overworld.home);
}
/** A land's ruler has fallen and you go home: the climb is forgotten, and the shop has better stock (Q11), as it always had when you came home from a land. */
export function homeFromLand(w: World): void {
  landDone(w);
  restockShop(w);
  enterHome(w);
}

/**
 * Out of the tower from the pad you arrived on, part way up a land (owner, 2026-12-22, archive N100: "at the entry to
 * any floor you can go to the floor below or the overworld"; "no time passes until you beat the last floor"). How far
 * you had climbed is kept (`run.reach`), and the tower gate takes you back to that floor, which is then as a floor
 * you arrive on for the first time.
 */
export function leaveTower(w: World): void {
  if (w.loc.kind !== 'tower') return;
  noteTaken(w);
  // out of the gate: you stand before it, in the Tower's own place (a world with no Tower on its map: home)
  const t = towerOf(w.overworld);
  if (t >= 0) enterPlace(w, t, 'towerGate'); else enterHome(w);
}
type Taken = NonNullable<NonNullable<Run['reach']>['taken']>;
const spotOf = (q: { x: number; y: number }): string => `${Math.round(q.x)},${Math.round(q.y)}`;
/**
 * Leaving the highest floor you have reached, down or out: what you took from it is written down (the chests you
 * opened, a vault or a puzzle room you emptied), so that coming back finds them as you left them. A floor is built
 * again each time you arrive on it, and without this a walk to the pad and back would fill its chests again for
 * nothing. Its monsters and its things to gather are back, as on any floor you return to.
 */
function noteTaken(w: World): void {
  const r = w.run.reach;
  if (w.loc.kind !== 'tower' || !r || r.segment !== w.loc.segment || r.floor !== w.loc.floor) return;
  const taken = {
    chests: w.floor.props.filter((q) => q.kind === 'chest' && q.open).map(spotOf),
    rooms: w.floor.areas.filter((a) => a.state === 'cleared' && (a.activity === 'vault' || !!a.trial)).map((a) => a.id),
  };
  if (taken.chests.length || taken.rooms.length) r.taken = taken; else delete r.taken; // (nothing taken: nothing written)
}
/** The floor of this land the tower gate leads to: the one you had reached if you left it part way, else its first. */
export const gateFloor = (run: Run, segment: number): number => (run.reach && run.reach.segment === segment ? Math.max(0, Math.min(segmentAt(run, segment).floors.length - 1, run.reach.floor)) : 0);
/** A land is finished (its ruler fell and you left by its portal), or the life moves on: the climb is forgotten, so the next one starts fresh. */
export function landDone(w: World): void { w.run.reach = null; }

/** Can you walk back down from here? Only inside a land, and not from its first floor. */
export function canGoDown(w: World): boolean {
  return w.loc.kind === 'tower' && w.loc.floor > 0;
}
/** The arrival pad of a floor leads back to the floor below, which you arrive at the start of. */
export function goDown(w: World): void {
  if (w.loc.kind === 'tower' && w.loc.floor > 0) { noteTaken(w); loadFloor(w, { kind: 'tower', segment: w.loc.segment, floor: w.loc.floor - 1 }); }
}

export function enterTower(w: World, segment: number, floor: number): void {
  loadFloor(w, { kind: 'tower', segment, floor });
}

/** D10 — into your house, and back out to its front door. */
export function enterHouse(w: World): void {
  loadFloor(w, { kind: 'house' });
}
export function leaveHouse(w: World): void {
  enterPlace(w, w.overworld.home, 'home');
}

export function allSegmentsCleared(w: World): boolean {
  return w.run.segmentsCleared >= w.run.order.length;
}

export function makeRecord(w: World, outcome: RunRecord['outcome']): RunRecord {
  const p = w.players[0], run = w.run;
  const r: RunRecord = {
    outcome, difficulty: run.difficulty, seed: run.seed, level: p.level, kills: run.kills, deaths: run.deaths, seconds: Math.round(run.seconds),
    segmentsCleared: run.segmentsCleared, year: run.year, weapon: gearName(p.weapon), where: w.floor.def.title, at: null,
    value: 0, champions: run.champions, chests: run.chests, areas: run.areas, breakthroughs: run.breakthroughs, lands: run.order.map((i) => SEGMENTS[i].id), imprint: null,
  };
  r.value = lifeValue(r);
  return r;
}

/** D59, D47 — ascension. The finished incarnation is recorded (with its difficulty and its worth) and you arrive in the Heavenly Realm. */
export function ascend(w: World): void {
  if (!allSegmentsCleared(w) || w.run.ascended) return;
  w.run.ascended = true;
  landDone(w);
  w.records.push(makeRecord(w, 'ascended'));
  loadFloor(w, { kind: 'heaven' });
  w.events.push({ type: 'ascended' });
}

/** D48 — from the Heavenly Realm, back down into the world you left (and up again). Nothing is recorded twice. */
export function revisit(w: World): void {
  if (w.loc.kind !== 'heaven' || !w.run.ascended) return;
  enterHome(w);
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
