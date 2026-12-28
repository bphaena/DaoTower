// A SAVE AS A FILE (Phase 4 of the overworld, piece 0; the owner, archive N143: "one-click Export / Import of a
// `.daotower` file"; question 11 of docs/OVERWORLD_PHASE4.md, approved N149: "a file is the whole save; importing
// offers REPLACE or TAKE ONE WORLD, with one UNDO").
//
// A `.daotower` file is plain text: the whole save as src/sim/save.ts writes it, with the build that wrote it and
// the day it was written. READING ONE IS READING AN OLD SAVE: it goes through `migrate` and the cleaners like any
// other, so a file from an older build is brought up to date, and a file from a NEWER build, or one that will not
// read, is refused in words and changes nothing. Nothing here touches a browser: src/game/storage.ts does.

import { SAVE } from '../data/balance';
import { WORLDS, YEAR_DAYS } from '../data/overworld';
import { dateOf } from './clock';
import type { ShelvedWorld } from './overworld';
import { migrate, type SaveData } from './save';
import { isWhole } from './worlds';

/** The first words of every file, so that a file of something else is known at once. */
export const FILE_MARK = 'DAO SPIRIT TOWER SAVE';
/** A file larger than this is not read (a save is held under 2 MB: docs/OVERWORLD_PHASE4.md, section 5). */
export const FILE_MOST = 24_000_000;

/** The text of a `.daotower` file. `when`: the day it is written, as text. */
export function fileOf(save: SaveData, build: string, channel: string, when: string): string {
  return JSON.stringify({ file: FILE_MARK, format: 1, build, channel, when, save });
}
/** The name a file is given: daotower-2026-12-27.daotower. */
export const fileName = (when: Date): string => `daotower-${when.getFullYear()}-${String(when.getMonth() + 1).padStart(2, '0')}-${String(when.getDate()).padStart(2, '0')}.daotower`;

/** One world of a save, in words. */
export interface WorldLine { seed: number; text: string; whole: boolean }
/** What a save holds, in words, for whoever is about to replace theirs with it. */
export interface Holds { life: string; worlds: WorldLine[]; records: number; vault: number; bytes: number }

const worldLine = (o: ShelvedWorld): WorldLine => {
  const year = dateOf(Math.max(0, o.day)).year, whole = isWhole(o);
  const home = whole ? o.settlements.find((s) => s.home)?.name : undefined;
  return { seed: o.seed, whole, text: `World ${o.seed}, year ${year}${home ? `, home ${home}` : ''}${whole ? '' : ' (remembered by its seed and date)'}` };
};
/** What a save holds. */
export function holdsOf(save: SaveData, bytes = JSON.stringify(save).length): Holds {
  const run = save.run as { players?: { level?: number; name?: string }[]; year?: number } | null;
  const lead = run?.players?.[0];
  const life = !run ? 'No life in progress' : `A life in progress${lead?.name ? `: ${lead.name}` : ''}${typeof lead?.level === 'number' ? `, level ${lead.level}` : ''}`;
  return { life, worlds: (save.worlds ?? []).map(worldLine), records: save.records.length, vault: save.vault.length, bytes };
}

export type FileRead = { ok: true; save: SaveData; build: string; when: string; holds: Holds } | { ok: false; why: string };
/** READ A FILE. Never throws; whatever is wrong with it is said in words, and nothing is changed by reading. */
export function readFile(text: string): FileRead {
  if (typeof text !== 'string' || !text.trim()) return { ok: false, why: 'That file is empty.' };
  if (text.length > FILE_MOST) return { ok: false, why: 'That file is far too large to be a save of this game.' };
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { return { ok: false, why: 'That file cannot be read: it is not a save of this game, or it was cut short.' }; }
  const f = raw as { file?: unknown; build?: unknown; when?: unknown; save?: unknown } | null;
  if (!f || typeof f !== 'object' || f.file !== FILE_MARK || !f.save || typeof f.save !== 'object') return { ok: false, why: 'That file is not a save of this game.' };
  const version = (f.save as { version?: unknown }).version;
  if (typeof version === 'number' && version > SAVE.version) return { ok: false, why: 'That save was written by a newer build of the game than this one. Open it in the newest build.' };
  let save: SaveData | null = null;
  try { save = migrate(f.save); } catch { save = null; }
  if (!save) return { ok: false, why: 'That save cannot be read by this build. Nothing was changed.' };
  return { ok: true, save, build: typeof f.build === 'string' ? f.build.slice(0, 40) : '', when: typeof f.when === 'string' ? f.when.slice(0, 40) : '', holds: holdsOf(save, text.length) };
}

export type Took = { ok: true; save: SaveData } | { ok: false; why: string };
/**
 * TAKE ONE WORLD out of a file's save into your own: it goes onto your shelf of worlds behind the one you are living
 * in, whole. A world you already have (by its seed) is not taken: yours is never written over by this.
 */
export function takeWorld(mine: SaveData, theirs: SaveData, seed: number): Took {
  const world = (theirs.worlds ?? []).find((o) => o.seed === seed);
  if (!world) return { ok: false, why: 'That world is not in the file.' };
  const have = mine.worlds ?? [];
  if (have.some((o) => o.seed === seed)) return { ok: false, why: `You already have world ${seed}. To take the file's, REPLACE MY SAVE.` };
  if (have.length >= WORLDS.kept + WORLDS.remembered) return { ok: false, why: 'Your save remembers as many worlds as it can.' };
  const copy = JSON.parse(JSON.stringify(mine)) as SaveData, at = copy.run && have.length ? 1 : 0;
  copy.worlds = [...have.slice(0, at), JSON.parse(JSON.stringify(world)) as ShelvedWorld, ...have.slice(at)];
  // (through the cleaners once more, as any save is on being read)
  const clean = migrate(copy);
  return clean ? { ok: true, save: clean } : { ok: false, why: 'That world cannot be read by this build. Nothing was changed.' };
}
/** A world's age, for the save box. */
export const yearsOf = (o: ShelvedWorld): number => Math.floor(Math.max(0, o.day) / YEAR_DAYS);
