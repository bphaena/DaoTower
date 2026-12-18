// Saving (D5). Turns a world into plain data and back. Pure: this file never touches the browser,
// so in V4 the same data can be moved to a server (D58). Where it is stored is src/game/storage.ts.
//
// What is kept: the records of every finished journey, and the journey in progress: who you are, what
// you carry, your storage, the shop, where you are. A journey saved inside the tower continues from
// the start of the floor you were on.

import { DIFFICULTIES, SAVE, type DifficultyId } from '../data/balance';
import { SEGMENTS } from '../data/floors';
import { WEAPON_BASES } from '../data/weapons';
import { blankWorld, loadFloor, makePlayer, type FloorDrop } from './sim';
import type { Gear, Location, Run, RunRecord, World } from './types';

export interface SavedPlayer {
  weapon: Gear | null; offhand: Gear | null;
  hp: number; maxHp: number; gems: number; level: number; xp: number; kills: number;
}
export interface SavedRun {
  run: Run;
  loc: Location;
  players: SavedPlayer[];
  drops: FloorDrop[]; // gear a death left on the current floor (Hard)
  nextId: number;
}
export interface SaveData {
  version: number;
  records: RunRecord[];
  run: SavedRun | null; // null = no journey in progress
}

const copy = <T>(v: T): T => JSON.parse(JSON.stringify(v));

export function emptySave(): SaveData {
  return { version: SAVE.version, records: [], run: null };
}

export function toSave(w: World): SaveData {
  const records = copy(w.records).slice(-SAVE.maxRecords);
  if (w.status !== 'playing') return { version: SAVE.version, records, run: null };
  return {
    version: SAVE.version,
    records,
    run: copy({
      run: w.run,
      loc: w.loc,
      players: w.players.map((p) => ({ weapon: p.weapon, offhand: p.offhand, hp: p.dead ? p.maxHp : p.hp, maxHp: p.maxHp, gems: p.gems, level: p.level, xp: p.xp, kills: p.kills })),
      drops: w.pickups.filter((k) => k.keep && k.gear && !k.dead).map((k) => ({ x: k.x, y: k.y, gear: k.gear! })),
      nextId: w.nextId,
    }),
  };
}

/** Bring older save formats up to date. Returns null if the data cannot be used. */
export function migrate(raw: unknown): SaveData | null {
  if (!raw || typeof raw !== 'object') return null;
  const d = raw as Partial<SaveData>;
  if (typeof d.version !== 'number' || d.version > SAVE.version || d.version < 1) return null;
  // (when the format changes: step d from each old version to the next one here)
  const records = Array.isArray(d.records) ? d.records.filter((r) => r && typeof r === 'object' && r.difficulty in DIFFICULTIES) : [];
  let run = d.run ?? null;
  if (run && !validRun(run)) run = null;
  return { version: SAVE.version, records, run };
}

function validGear(g: Gear | null): boolean {
  return g === null || (typeof g === 'object' && g.baseId in WEAPON_BASES && Array.isArray(g.slots) && !!g.rolls);
}
function validRun(s: SavedRun): boolean {
  if (!s.run || !(s.run.difficulty in DIFFICULTIES) || typeof s.run.seed !== 'number') return false;
  if (!Array.isArray(s.players) || s.players.length < 1) return false;
  if (!s.players.every((p) => p && validGear(p.weapon) && validGear(p.offhand) && p.maxHp > 0)) return false;
  if (!Array.isArray(s.run.storage) || !Array.isArray(s.run.shop)) return false;
  const loc = s.loc;
  if (!loc) return false;
  if (loc.kind === 'tower') return !!SEGMENTS[loc.segment]?.floors[loc.floor];
  return loc.kind === 'town' || loc.kind === 'heaven';
}

/**
 * Rebuild the world of the journey in progress, or null if there is none.
 * fightSeed seeds the fight randomness for this sitting (floor layouts come from the saved world seed).
 */
export function fromSave(data: SaveData, fightSeed: number): World | null {
  const s = data.run;
  if (!s) return null;
  const c = copy(s);
  const w = blankWorld(fightSeed, c.run.difficulty as DifficultyId, copy(data.records));
  w.run = c.run;
  w.nextId = Math.max(1, c.nextId | 0);
  c.players.forEach((sp, i) => {
    const p = makePlayer(w, i);
    Object.assign(p, sp);
    p.hp = Math.max(1, Math.min(p.maxHp, p.hp));
    w.players.push(p);
  });
  loadFloor(w, c.loc, c.drops ?? []);
  return w;
}
