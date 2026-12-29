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
import { CLOCK } from '../data/overworld';
import { PARTY_KINDS } from '../data/parties';
import { MUSTER } from '../data/muster';
import { ambushAt, shortOf } from './muster';
import { isKingdom, roadsFrom, roadsOf, settlementAt, towerOf, type Overworld, type Party } from './overworld';
import { hostsOn, launchHost } from './battle';
import { passTime } from './calendar';
import { beginSiege } from './siege';
import { sendParty, stopsOf } from './parties';
import { blankWorld, clearMoment, loadFloor, makePlayer } from './world';
import { enterRoom, roomsAt } from './rooms';
import { takenBy } from './defeat';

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
  const wilds = o.nodes.filter((n) => !settlementAt(o, n.id) && n.id !== towerOf(o) && roadsOf(o, n.id).some((r) => settlementAt(o, r.to)));
  const townOf = (n: { id: number }): number => roadsOf(o, n.id).find((r) => settlementAt(o, r.to))!.to;
  // (THE FIRST OF THEM WHOSE ROAD IS LONG ENOUGH TO COME UP: on a short road the spot a scene begins at, `SCENE.short`
  // tiles before the band, is the road's end, in the band's sight: it stood in the road before a step was taken,
  // in about one test world of fifteen. Found by the browser check, Reset Pass 1.)
  const roomy = (n: { id: number }): boolean => {
    const amb = ambushAt(o, townOf(n), n.id), s = amb && shortOf(o, townOf(n), n.id, amb, SCENE.short);
    return !!amb && !!s && Math.hypot(s.x - amb.x, s.y - amb.y) >= SCENE.short * MUSTER.clear * TILE;
  };
  const wild = wilds.find(roomy) ?? wilds[0];
  if (!wild) return null;
  const from = townOf(wild);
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

/** A party of the settlement at `a`, UNDER WAY to `b`: so many tiles short of that road's ambush place today (by the day it is said to have left). */
export function stageComing(o: Overworld, kind: string, a: number, b: number, ahead: number, guards: number, cargo?: number[], level?: number): Party | null {
  const amb = ambushAt(o, a, b), road = roadsOf(o, a).find((r) => r.to === b);
  if (!amb || !road) return null;
  const days = road.days * (PARTY_KINDS[kind]?.pace ?? 1);
  return stageParty(o, kind, a, b, o.day - days * Math.max(0.02, amb.f - ahead / amb.tiles), guards, cargo, level);
}
/**
 * A HOST ON THE REAL ROAD: the nearest other kingdom's host is sent on the home with no muster, the days run until it
 * is `ahead` tiles short of the ambush place of the last road it comes by, and the party of players is set down at
 * that place. (For the tests and the browser check: a host of the world's own is met the same way, by walking out.)
 */
export function stageHostOnRoad(w: World, ahead = 20): { party: Party; by: string; day: number; from: number; x: number; y: number } | null {
  const o = w.overworld, d = settlementAt(o, o.home), far = roadsFrom(o, o.home);
  const a = d ? o.settlements.filter((s) => s !== d && isKingdom(o, s.faction) && s.faction !== d.faction).sort((x, y) => far[x.node] - far[y.node] || y.people - x.people || x.id - y.id)[0] : undefined;
  // (the host this sends, and no other that may be marching on the place already)
  const were = new Set((o.parties ?? []).map((p) => p.id));
  if (!d || !a || !launchHost(o, a, d, { c: 'war', k: a.faction, roads: far[a.node], test: 1 }, 0)) return null;
  const h = hostsOn(o, d).find((x) => !were.has(x.p.id)), st = h ? stopsOf(o, h.p) : null, n = st ? st.nodes.length : 0;
  if (!h || !st || n < 2) return null;
  const from = st.nodes[n - 2], amb = ambushAt(o, from, o.home);
  if (!amb) return null;
  loadFloor(w, { kind: 'land', near: from }, [], amb);
  passTime(w, Math.max(0, st.days[n - 2] + (st.days[n - 1] - st.days[n - 2]) * Math.max(0.01, amb.f - ahead / amb.tiles) - o.day));
  return { party: h.p, by: a.name, day: h.day, from, x: amb.x, y: amb.y };
}

/**
 * A SCENE ON A ROAD (ScenarioDef.road), ON THE REAL LAND of the test world (the continuous world, piece 3): the road
 * out of its home town, at that road's ambush place, met by the same rules as in a life (src/sim/roads.ts,
 * src/sim/muster.ts). A band lies in its trees a little way ahead of you, and steps out as you come. Anybody else is
 * a little way down the road and coming toward you: you stand at the ambush place, and it is yours to use.
 * Answers where the party of players stands.
 */
function roadScene(w: World, sc: ScenarioDef): { x: number; y: number } | null {
  const o = w.overworld, R = sc.road!;
  o.parties = [];
  w.testDay = 0;
  const town = settlementAt(o, o.home) ?? o.settlements[0];
  let from = town.node, to = roadsOf(o, town.node)[0].to;
  const band = R.kind === 'band' ? stageBand(o, R.guards, sc.enemyLevel) : null;
  if (band) ({ from, to } = band);
  const amb = ambushAt(o, from, to);
  if (!amb) { loadFloor(w, { kind: 'overworld', nodeId: town.node }); return null; }
  if (!band) stageComing(o, R.kind, from, to, SCENE.ahead, R.guards, R.cargo, sc.enemyLevel); // (under way already, a little short of the ambush place)
  // (a band: you come up the road from the town, and it is ahead; anybody else: you are at the ambush place, and they come)
  const spot = band ? shortOf(o, from, to, amb, SCENE.short) ?? amb : amb;
  loadFloor(w, { kind: 'land', near: from }, [], spot);
  return spot;
}
/** A scene on a road: how far short of a band's ambush place you begin, and how far short of you somebody else is as it begins (tiles). */
const SCENE = { short: 15, ahead: 10 };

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

/**
 * A SCENE IN A ROOM (ScenarioDef.place; Phase 4, piece 7): a settlement of the test world that has such a room (its
 * home first, then the biggest), with the people who are really in it, by the same rules as in a life
 * (src/sim/presence.ts, dialogue.ts, hire.ts, schools.ts, defeat.ts). What comes of it stays in the test world,
 * which is thrown away.
 */
function placeScene(w: World, sc: ScenarioDef): void {
  const o = w.overworld, c = o.cast, room = sc.place!.room;
  o.parties = [];
  if (c) { delete c.held; delete c.taken; delete c.member; delete c.tried; delete c.bout; delete c.mark; }
  const s = [...o.settlements].filter((x) => roomsAt(o, x.node).includes(room)).sort((a, b) => Number(b.node === o.home) - Number(a.node === o.home) || b.people - a.people || a.id - b.id)[0];
  loadFloor(w, { kind: 'overworld', nodeId: s ? s.node : o.home });
  if (!s) return;
  w.testPeople = true;
  enterRoom(w, room);
}

function setUp(w: World, sc: ScenarioDef): void {
  delete w.testDay; delete w.testPeople; delete w.parley; delete w.spar;
  if (sc.place) placeScene(w, sc); // (and this one inside a room of a place, among its people)
  const spot = sc.road ? roadScene(w, sc) : null; // (it lays the land round a road of the test world, with the party staged on it)
  if (sc.siege) siegeScene(w); // (and this one round its home town)
  const f = w.floor, at = spot ?? f.spawn;
  w.enemies = []; w.allies = []; w.projectiles = []; w.pickups = []; w.shockwaves = []; w.zones = []; w.beams = [];
  w.players.forEach((p, i) => {
    dress(w, p, sc);
    p.x = at.x + (i - (w.players.length - 1) / 2) * 40; p.y = at.y;
  });
  enemies(w, sc);
  if (sc.siege) beginSiege(w, { total: sc.siege.host, level: sc.enemyLevel });
  // (the cell: taken as the watch takes anyone, once you are dressed and carry the scene's purse)
  if (sc.place?.held && w.testPeople) takenBy(w, { who: 'f0:0' }, 'cell');
  w.testT = 0;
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
  // (a scene on a road: the test world's clock stands still, and the roads' people walk by the scene's own: src/sim/muster.ts)
  if (sc?.road && w.players.some((p) => p.menu === null)) w.testDay = (w.testDay ?? 0) + (dt * Math.max(0, w.cheats.time)) / CLOCK.daySeconds.overworld;
  if (!sc || sc.road || sc.siege || sc.place) return; // (nobody comes back onto a road, and no second host to a gate: the scene is picked again)
  if (w.enemies.some((e) => !e.dead)) { w.testT = 0; return; }
  w.testT = (w.testT ?? 0) + dt;
  if (w.testT >= sc.again) { enemies(w, sc); w.testT = 0; }
}
