// Where the save lives (D5; Phase 4 of the overworld, piece 0: the owner, archive N143). THIS IS THE ONLY FILE THAT
// TOUCHES THE BROWSER'S STORAGE. The rules for WHAT is saved are in src/sim/save.ts; the rules for where a save is
// kept and when it is written are in src/game/savestore.ts (which knows of no browser); a save as a file is
// src/sim/savefile.ts. This file hands those the browser's two stores, IndexedDB and localStorage, and its files.
// In V4 this is the file that changes to talk to a server instead (D58).
//
// THE SAVE IS IN INDEXEDDB (it was in localStorage, which holds about 5 MB and no more). It is read once, before the
// title appears (`initStorage`, awaited by src/game/main.ts), and then lives in memory: `loadSave` answers at once.
//
// Every copy of the game has its own save slot, so the beta link, the main link and each old
// version never touch each other's saves.

import { emptySave, migrate, toSave, type SaveData } from '../sim/save';
import { fileName, fileOf, holdsOf, readFile, takeWorld, type FileRead, type Holds } from '../sim/savefile';
import { DEFAULT_LOOK } from '../data/looks';
import { cleanLook } from '../sim/sim';
import type { PlayerLook, World } from '../sim/types';
import { SaveStore, type Deep, type Mode, type Quick, type Rec } from './savestore';

const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env ?? {};
/** dev (npm run dev), beta, main, or v1, v2... */
export const CHANNEL = env.VITE_CHANNEL || 'dev';
export const BUILT = env.VITE_BUILT || '';
export const SAVE_KEY = `daotower-save-${CHANNEL}`;

// ------------------------------------------------------------------ the browser's two stores
const DB = 'daotower', TABLE = 'saves';
/** IndexedDB, as the deep store. Null: this browser has none. */
function deepStore(): Deep | null {
  let idb: IDBFactory | undefined;
  try { idb = globalThis.indexedDB; } catch { idb = undefined; }
  if (!idb) return null;
  const factory = idb;
  let opened: Promise<IDBDatabase> | null = null;
  const open = (): Promise<IDBDatabase> => (opened ??= new Promise<IDBDatabase>((yes, no) => {
    const req = factory.open(DB, 1);
    req.onupgradeneeded = () => { if (!req.result.objectStoreNames.contains(TABLE)) req.result.createObjectStore(TABLE); };
    req.onsuccess = () => yes(req.result);
    req.onerror = () => no(req.error ?? new Error('IndexedDB would not open'));
    req.onblocked = () => no(new Error('IndexedDB is blocked'));
  }));
  const run = <T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> => open().then((db) => new Promise<T>((yes, no) => {
    const tx = db.transaction(TABLE, mode), req = fn(tx.objectStore(TABLE));
    // (a write is done when its transaction is, not when its request is)
    if (mode === 'readonly') req.onsuccess = () => yes(req.result); else tx.oncomplete = () => yes(req.result);
    tx.onerror = () => no(tx.error ?? new Error('IndexedDB refused'));
    tx.onabort = () => no(tx.error ?? new Error('IndexedDB gave up'));
  }));
  return {
    get: (key) => run<Rec | undefined>('readonly', (s) => s.get(key) as IDBRequest<Rec | undefined>),
    set: (key, rec) => run('readwrite', (s) => s.put(rec, key)).then(() => undefined),
    del: (key) => run('readwrite', (s) => s.delete(key)).then(() => undefined),
  };
}
/** localStorage, as the quick store. Null: this browser has none. */
function quickStore(): Quick | null {
  try { const ls = globalThis.localStorage; return ls ? { getItem: (k) => ls.getItem(k), setItem: (k, v) => ls.setItem(k, v), removeItem: (k) => ls.removeItem(k) } : null; } catch { return null; }
}

let store = new SaveStore(SAVE_KEY, null, quickStore());
let ready = false;
/**
 * READ THE SAVE, ONCE, before the title appears. A browser that will not answer within a few seconds is done
 * without: the game starts all the same, saving as it did before Phase 4.
 */
export async function initStorage(): Promise<void> {
  if (ready) return;
  const mine = new SaveStore(SAVE_KEY, deepStore(), quickStore());
  const slow = new Promise<'slow'>((yes) => setTimeout(() => yes('slow'), 4000));
  const how = await Promise.race([mine.init().then(() => 'ok' as const, () => 'bad' as const), slow]);
  if (how === 'ok') store = mine; else { store = new SaveStore(SAVE_KEY, null, quickStore()); await store.init(); }
  ready = true;
  // a tab that is hidden or closed: whatever is not yet written is left where the next sitting finds it
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') store.flush(); });
  if (typeof window !== 'undefined') window.addEventListener('pagehide', () => store.flush());
}
/** Where this browser keeps the save: 'deep' (IndexedDB), 'quick' (the old way: it refused IndexedDB), 'none' (it keeps nothing). */
export const storageMode = (): Mode => store.mode;
/** For the title: a line to say when the save is not where it should be (empty: all is well). */
export function storageLine(): string {
  return store.mode === 'none' ? 'THIS BROWSER KEEPS NO SAVE (a private window?). Use EXPORT SAVE to keep your game.'
    : store.mode === 'quick' ? 'This browser refused the large save store (a private window?): saving the old way, up to about 5 MB.' : '';
}

export function loadSave(): SaveData {
  try {
    const raw = store.read();
    if (!raw) return emptySave();
    return migrate(JSON.parse(raw)) ?? emptySave();
  } catch { return emptySave(); }
}

/** Write the world to the save slot. Returns false if the browser refused (private window, storage full). */
export function writeSave(w: World): boolean {
  try {
    // finished journeys get the real-world time they ended
    for (const r of w.records) if (r.at === null) r.at = Date.now();
    return store.write(JSON.stringify(toSave(w)));
  } catch { return false; }
}

// ------------------------------------------------------------------ a save as a file (src/sim/savefile.ts)
/** What the save in this browser holds, in words, and how large it is. */
export function saveHolds(): Holds { const raw = store.read() ?? ''; return holdsOf(loadSave(), raw.length); }
/** EXPORT SAVE: the whole save goes out as a file, daotower-<date>.daotower. Returns the file's name ('' if the browser would not). */
export function exportSave(): string {
  try {
    const when = new Date(), name = fileName(when), text = fileOf(loadSave(), BUILT, CHANNEL, when.toISOString().slice(0, 10));
    const url = URL.createObjectURL(new Blob([text], { type: 'application/octet-stream' })), a = document.createElement('a');
    a.href = url; a.download = name; a.style.display = 'none';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    lastFile = { name, text };
    return name;
  } catch { return ''; }
}
/** For the automated browser check: the last file EXPORT SAVE made. */
let lastFile: { name: string; text: string } | null = null;
export const lastExport = (): { name: string; text: string } | null => lastFile;
/** READ A FILE somebody chose: what it holds, or why it is refused. Nothing is changed. */
export const readImport = (text: string): FileRead => readFile(text);
/** REPLACE MY SAVE with a file's. The save it replaced is kept as the one UNDO. False: the browser would not keep it. */
export function replaceSave(save: SaveData): boolean {
  const was = store.read();
  if (!store.write(JSON.stringify(save))) return false;
  store.keep(was ?? JSON.stringify(emptySave()));
  return true;
}
/** TAKE ONE WORLD of a file's into your save. Answers '' when done, or why not, in words. The save as it was is kept as the one UNDO. */
export function takeOneWorld(theirs: SaveData, seed: number): string {
  const got = takeWorld(loadSave(), theirs, seed);
  if (!got.ok) return got.why;
  return replaceSave(got.save) ? '' : 'This browser would not keep the save.';
}
/** Is there an import to undo? */
export const canUndo = (): boolean => store.kept() !== null;
/** UNDO the last import: the save it replaced is the save again, and there is nothing more to undo. */
export function undoImport(): boolean {
  const was = store.kept();
  if (was === null || !store.write(was)) return false;
  store.keep(null);
  return true;
}
/** For the automated browser check: the save as it is kept, as text. */
export const saveText = (): string => store.read() ?? '';
/** For the automated browser check: is a write still on its way to the store? */
export const savePending = (): boolean => store.pending;

/** The name last given with a piece of feedback, so it need not be typed again. */
const NAME_KEY = 'daotower-feedback-name';
export function loadName(): string { try { return localStorage.getItem(NAME_KEY) ?? ''; } catch { return ''; } }
export function saveName(name: string): void { try { localStorage.setItem(NAME_KEY, name); } catch { /* it just won't be remembered */ } }

/** The look you last chose, so a new game starts with it. */
const LOOK_KEY = `daotower-look-${CHANNEL}`;
export function loadLook(): PlayerLook {
  try { return cleanLook(JSON.parse(localStorage.getItem(LOOK_KEY) ?? 'null')); } catch { return { ...DEFAULT_LOOK }; }
}
export function saveLook(look: PlayerLook): void {
  try { localStorage.setItem(LOOK_KEY, JSON.stringify(look)); } catch { /* it just won't be remembered */ }
}
