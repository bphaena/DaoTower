// THE TEST ROOM's rules (the table of scenarios: src/data/testroom.ts). A world of its own that is never saved.

import { TILE, type DifficultyId } from '../data/balance';
import { LAND_ELEMENTS, type Element } from '../data/elements';
import { MASTERY } from '../data/mastery';
import { PRACTICE } from '../data/skilltable';
import { SCENARIOS, type ScenarioArmor, type ScenarioDef } from '../data/testroom';
import { newId, rngOf } from './core';
import { spawnEnemy } from './enemies';
import { freshBinds } from './binds';
import { addToPack } from './inventory';
import { smithXpFor } from './smithing';
import { makeArmor, makeGear, overallRarity, refreshMaxHp, traitsOf } from './gear';
import type { Armor, Player, PlayerLook, World } from './types';
import { isKingdom, roadsOf, settlementAt, towerOf, type Overworld, type Party } from './overworld';
import { beginSiege } from './siege';
import { sendParty } from './parties';
import { blankWorld, clearMoment, loadFloor, makePlayer } from './world';

export const scenarioOf = (w: World): ScenarioDef | undefined => SCENARIOS.find((s) => s.id === w.test);

/** A throwaway world with one cultivator standing in a scenario. Unknown name: the first one. */
export function createTestWorld(seed: number, scenario: string, look?: PlayerLook, difficulty: DifficultyId = 'normal'): World {
  const sc = SCENARIOS.find((s) => s.id === scenario) ?? SCENARIOS[0];
  const w = blankWorld(seed, difficulty, []);
  w.test = sc.id;
  w.players = [makePlayer(w, 0, look)];
  loadFloor(w, { kind: 'test' });
  setUp(w, sc);
  return w;
}

function dress(w: World, p: Player, sc: ScenarioDef): void {
  p.level = sc.level; p.xp = 0; p.boon = sc.boon ?? 0;
  const arm = (d: ScenarioDef['weapon']) => {
    if (!d) return null;
    const g = makeGear(newId(w), d.base, d.rarity);
    // its traits: one for each slot, part by part, each at its part's tier
    let i = 0;
    for (const q of g.parts ?? []) { const ts = traitsOf(q); for (let s = 0; s < ts.length; s++) { const id = d.traits?.[i++]; ts[s] = id ? { id, tier: q.rarity } : null; } traitsOf(q); }
    // the ability each part holds, if the scenario says
    if (d.skills) (g.parts ?? []).forEach((q, k) => { const s = d.skills![k]; q.skill = s ? { id: s } : null; });
    // the element of each part, if the scenario says (one: all of them)
    if (d.els?.length) (g.parts ?? []).forEach((q, k) => { q.els = { [d.els![Math.min(k, d.els!.length - 1)]]: 1 }; });
    // what each part is made of, if the scenario says (one: all of them): the material carries the element
    if (d.mats?.length) (g.parts ?? []).forEach((q, k) => {
      const land = d.mats![Math.min(k, d.mats!.length - 1)], els = land ? LAND_ELEMENTS[land] ?? [] : [];
      q.land = land;
      const share: Partial<Record<Element, number>> = {};
      for (const el of els) share[el] = 1 / els.length;
      q.els = els.length ? share : undefined;
    });
    if (sc.bond) g.aff = MASTERY.affLevels[Math.min(MASTERY.affLevels.length, sc.bond) - 1] ?? 0;
    return g;
  };
  p.weapon = arm(sc.weapon);
  p.offhand = arm(sc.offhand);
  const dress = (d: ScenarioArmor | null): Armor | null => {
    if (!d) return null;
    const a = makeArmor(newId(w), d.base, d.rarity);
    a.art = d.art;
    a.parts!.forEach((q, k) => {
      if (d.tiers) q.rarity = d.tiers[Math.min(k, d.tiers.length - 1)];
      if (!d.mats) return;
      const land = d.mats[Math.min(k, d.mats.length - 1)], els = land ? LAND_ELEMENTS[land] ?? [] : [];
      q.land = land;
      const share: Partial<Record<Element, number>> = {};
      for (const el of els) share[el] = 1 / els.length;
      q.els = els.length ? share : undefined;
    });
    a.rarity = overallRarity(a.parts!);
    return a;
  };
  p.robe = dress(sc.robe);
  p.boots = dress(sc.boots);
  p.prof = {};
  for (const g of [p.weapon, p.offhand]) if (g) p.prof[g.baseId] = MASTERY.profLevels[Math.min(MASTERY.profLevels.length, sc.prof) - 1] ?? 0;
  p.practice = {}; p.binds = freshBinds();
  for (const [row, level] of Object.entries(sc.practice ?? {})) p.practice[row] = PRACTICE.levels[Math.min(PRACTICE.levels.length, level) - 1] ?? 0;
  p.spares = (sc.spares ?? []).map((d) => arm(d)!); p.pack = {}; p.gems = sc.gems ?? 0;
  p.parts = []; p.purity = {}; p.lessons = 0;
  w.kept.smith[p.id] = sc.smith ? smithXpFor(sc.smith) : -1;
  p.belt = p.belt.map(() => null);
  for (const [id, n] of Object.entries(sc.pack ?? {})) addToPack(p, id, n, sc.purity?.[id] ?? 1);
  p.heat = {}; p.leans = {}; p.fed = {};
  p.skillRest = {}; p.skillUsed = {}; p.artCd = 0; p.kickCd = 0; p.dashCd = 0; p.dashN = 1; p.fireCd = 0; p.switchT = 0;
  p.dead = false;
  refreshMaxHp(p);
  p.hp = p.maxHp;
  clearMoment(p);
}

function enemies(w: World, sc: ScenarioDef): void {
  const f = w.floor, rng = rngOf(w);
  const all = sc.enemies.flatMap((e) => Array.from({ length: e.n }, () => e.type));
  all.forEach((type, i) => {
    const x = (f.w * TILE) * ((i + 1) / (all.length + 1)) + rng.range(-20, 20), y = TILE * 3.5 + rng.range(-16, 16);
    spawnEnemy(w, type, x, y, sc.enemyLevel);
  });
}

/**
 * STAGED ON A ROAD, for a scene of the test room and for the automated check: a party of the world's own kind, made
 * as every party is (`sendParty`), where it can be met at once.
 * A band: lying on the road between a wild place and a settlement beside it (the place is given a camp if it has
 * none). Answers where to walk from and to.
 */
export function stageBand(o: Overworld, guards: number, level?: number): { from: number; to: number; party: Party } | null {
  const wild = o.nodes.find((n) => !settlementAt(o, n.id) && n.id !== towerOf(o) && roadsOf(o, n.id).some((r) => settlementAt(o, r.to)));
  if (!wild) return null;
  const from = roadsOf(o, wild.id).find((r) => settlementAt(o, r.to))!.to;
  wild.camp ??= { size: 36, since: o.day };
  wild.camp.watch = from;
  o.parties = (o.parties ?? []).filter((p) => !(p.from === wild.id && p.of.kind === 'place'));
  const party = sendParty(o, 'band', { kind: 'place', id: wild.id }, [wild.id, from], o.day - 1, { kind: 'place', id: from }, guards, { days: 30, level });
  return party ? { from, to: wild.id, party } : null;
}
/**
 * A party of a settlement (a caravan, a carriage, a patrol) setting out along a road on a day. Given a load, it is
 * staged as loaded and under way with these guards (its first stop behind it): its town's stores are not asked, as
 * they would be for a caravan of the world's own, which stays at home when nothing is worth the road.
 */
export function stageParty(o: Overworld, kind: string, from: number, to: number, left: number, guards: number, cargo?: number[], level?: number): Party | null {
  const s = settlementAt(o, from);
  const p = s ? sendParty(o, kind, { kind: 'settlement', id: s.id }, [from, to], left, { kind: 'place', id: to }, guards, { cargo: cargo ? [...cargo] : undefined, level, n: 4 }) : null;
  if (p && cargo) { p.at = 1; p.got = [0, 0, 0, 0]; }
  return p;
}

/** A SCENE ON A ROAD (ScenarioDef.road): met by the same rules as in a life (src/sim/roads.ts). A band asks its toll; anybody else has just left a settlement, and was stopped by you. */
function roadScene(w: World, sc: ScenarioDef): void {
  const o = w.overworld, R = sc.road!;
  o.parties = [];
  const town = settlementAt(o, o.home) ?? o.settlements[0];
  let from = town.node, to = roadsOf(o, town.node)[0].to, party: Party | null = null;
  const band = R.kind === 'band' ? stageBand(o, R.guards, sc.enemyLevel) : null;
  if (band) ({ from, to, party } = band);
  else party = stageParty(o, R.kind === 'band' ? 'patrol' : R.kind, from, to, o.day, R.guards, R.cargo, sc.enemyLevel);
  loadFloor(w, { kind: 'road', from, to, party: party ? party.id : -1, left: 1, back: 1, rest: [], pace: 1 });
  if (band && w.floor.meet) w.floor.meet.ask = 'toll';
}

/**
 * A SCENE AT A GATE (ScenarioDef.siege): the test world's home town, with the host of the nearest kingdom's biggest
 * place at the gate of its first road. Fought by the same rules as in a life (src/sim/siege.ts), at the scene's
 * own strength; how it ends is settled in the test world, which is thrown away.
 */
function siegeScene(w: World): void {
  const o = w.overworld, d = settlementAt(o, o.home) ?? o.settlements[0];
  o.parties = [];
  delete w.battle;
  const a = o.settlements.filter((s) => s !== d && isKingdom(o, s.faction)).sort((x, y) => y.people - x.people || x.id - y.id)[0];
  if (a) d.siege = { by: { kind: 'settlement', id: a.id }, day: o.day, from: roadsOf(o, d.node)[0].to, h: { c: 'war', k: a.faction, roads: 1, test: 1 } };
  loadFloor(w, { kind: 'overworld', nodeId: d.node });
}

function setUp(w: World, sc: ScenarioDef): void {
  if (sc.road) roadScene(w, sc); // (it lays the road's own map, with the party met standing on it)
  if (sc.siege) siegeScene(w); // (and this one a town's own map)
  const f = w.floor, met = sc.road ? [...w.enemies] : [];
  w.enemies = met; w.allies = []; w.projectiles = []; w.pickups = []; w.shockwaves = []; w.zones = []; w.beams = [];
  w.players.forEach((p, i) => {
    dress(w, p, sc);
    p.x = f.spawn.x + (i - (w.players.length - 1) / 2) * 40; p.y = f.spawn.y;
  });
  enemies(w, sc);
  if (sc.siege) beginSiege(w, { total: sc.siege.host, level: sc.enemyLevel });
  w.testT = 0;
  // (stopped on a road: the question is on the screen at once)
  if (w.floor.meet?.ask) for (const q of w.players) q.menu = { kind: 'meet', propId: -1 };
}

/** Everyone fell: the room starts over, and nothing is lost. */
export function restartTestRoom(w: World): void {
  const sc = scenarioOf(w);
  if (!sc) return;
  setUp(w, sc);
  w.events.push({ type: 'respawn', mode: 'kept' });
}

/** The room's enemies come back a little after the last of them falls. */
export function stepTestRoom(w: World, dt: number): void {
  const sc = scenarioOf(w);
  if (!sc || sc.road || sc.siege) return; // (nobody comes back onto a road, and no second host to a gate: the scene is picked again)
  if (w.enemies.some((e) => !e.dead)) { w.testT = 0; return; }
  w.testT = (w.testT ?? 0) + dt;
  if (w.testT >= sc.again) { enemies(w, sc); w.testT = 0; }
}
