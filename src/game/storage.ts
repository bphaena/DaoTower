// Where the save lives (D5): this browser's local storage. The rules for WHAT is saved are in
// src/sim/save.ts; this file only reads and writes it. In V4 this is the file that changes to talk
// to a server instead (D58).
//
// Every copy of the game has its own save slot, so the beta link, the main link and each old
// version never touch each other's saves.

import { emptySave, migrate, toSave, type SaveData } from '../sim/save';
import { DEFAULT_LOOK } from '../data/looks';
import { cleanLook } from '../sim/sim';
import type { PlayerLook, World } from '../sim/types';

const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env ?? {};
/** dev (npm run dev), beta, main, or v1, v2... */
export const CHANNEL = env.VITE_CHANNEL || 'dev';
export const BUILT = env.VITE_BUILT || '';
export const SAVE_KEY = `daotower-save-${CHANNEL}`;

export function loadSave(): SaveData {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return emptySave();
    return migrate(JSON.parse(raw)) ?? emptySave();
  } catch { return emptySave(); }
}

/** Write the world to the save slot. Returns false if the browser refused (private window, storage full). */
export function writeSave(w: World): boolean {
  try {
    // finished journeys get the real-world time they ended
    for (const r of w.records) if (r.at === null) r.at = Date.now();
    localStorage.setItem(SAVE_KEY, JSON.stringify(toSave(w)));
    return true;
  } catch { return false; }
}

/** The look you last chose, so a new game starts with it. */
const LOOK_KEY = `daotower-look-${CHANNEL}`;
export function loadLook(): PlayerLook {
  try { return cleanLook(JSON.parse(localStorage.getItem(LOOK_KEY) ?? 'null')); } catch { return { ...DEFAULT_LOOK }; }
}
export function saveLook(look: PlayerLook): void {
  try { localStorage.setItem(LOOK_KEY, JSON.stringify(look)); } catch { /* it just won't be remembered */ }
}
